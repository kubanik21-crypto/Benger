# B-AUTH-01 — odzyskiwanie autoryzacji Google i widoczność synchronizacji

## Wynik audytu SDK i przyczyna

Używany jest `com.google.android.gms:play-services-auth:22.0.0`, natywny `AuthorizationClient`, zakres wyłącznie `drive.file`. Sprawdzono rzeczywiste interfejsy `AuthorizationRequest.Builder`, `AuthorizationClient` i `AuthorizationResult` w lokalnej zależności AAR (`javap`), a także istniejący kod integracji.

SDK udostępnia `authorize(request)`, przypięcie `setAccount(Account)` i `hasResolution()`. Aplikacja sama uruchamia PendingIntent zgody. Pozwala to ponowić żądanie dla zapamiętanego konta bez własnego backendu, refresh tokena i nowych uprawnień. Gdy wynik wymaga interakcji, ścieżka automatyczna zatrzymuje się i nie uruchamia okna. Wymaga to potwierdzenia na urządzeniu z Google Play services — testy hosta nie dowodzą wyniku rzeczywistej usługi Google.

Odnośnik do kontraktu Google: https://developers.google.com/identity/authorization/android/authorize-access

`GoogleAuthSession.java` przechowuje token i konto tylko w RAM, wygasza sesję najpóźniej po 45 minutach i usuwa ją przy zniszczeniu procesu. Dotychczas jedynym sposobem uzyskania nowego tokena było kliknięcie Połącz i wybór konta. Smart Sync zachowywał kolejkę, ale przechodził w stan oczekiwania na autoryzację, ukryty w ustawieniach. Nie istniała bezobsługowa ścieżka odtworzenia sesji po restarcie.

## Nowa architektura

- `GoogleAuthRecovery.java`: polityka natywna; konto, zgoda na odzyskiwanie, blokada interakcji, oczekujące cofnięcie zgody, terminy i licznik ponowień. Brak pól przechowujących credentials.
- `BengerGoogleAuthPlugin.java`: `recover()` bez interakcji i `reconnect()` po kliknięciu użytkownika; oba używają wyłącznie zapamiętanego konta. Istniejące `connect()` nadal służy świadomemu wyborowi/zmianie konta. Zachowano porównanie konta z odpowiedzią SDK, dokładny zakres i generacje unieważniające stare callbacki/lease.
- `google-auth.js`: jawna projekcja DTO bez tokenów; obserwacja `authorizationChanged`. `getStatus()` nadal jest pasywny, bez sieci.
- `google-auth-recovery.js`: jeden timer w aktywnej aplikacji i jedna współdzielona operacja. Start, powrót, odzyskanie sieci, wygaśnięcie sesji i natywne unieważnienie tokena uruchamiają ocenę potrzeby odzyskania. Ważna sesja nie powoduje kolejnych żądań SDK.
- `google-connection-ui.js`: panel na początku głównego obszaru aplikacji, widoczny także w Dzienniku. Wyświetla utratę połączenia, oczekujące zmiany, przycisk Połącz ponownie i osobne czasy zapisu/sprawdzenia. PWA nie tworzy panelu ani nie uruchamia autoryzacji.

Po poprawnej świadomej autoryzacji zapisywana jest zgoda na późniejsze odzyskiwanie tego samego konta. Przy aktualizacji z poprzedniej wersji, jeśli konto zdążyło zniknąć z RAM, potrzebne jest **jedno ręczne połączenie**. Nie próbujemy odgadywać konta z hashy powiązań arkuszy ani wybierać pierwszego konta telefonu.

Po zmianie konta stare uprawnienie do automatycznego odzyskiwania zostaje wyłączone przed otwarciem wyboru konta. Anulowanie wyboru nie przywraca poprzedniej sesji. Odłączenie zapisuje wyłączenie odzyskiwania przed operacją sieciową; stan oczekującej revocation przetrwa restart, także gdy odłączenie nastąpiło offline.

## Pamięć, prywatność i trwałość

W prywatnym pliku Android SharedPreferences `benger-google-recovery-v1` zapisujemy whitelistę: `version`, `account`, `allowed`, `interaction`, `revokePending`, `failures`, `nextAttempt`. Nazwa konta jest daną osobową potrzebną do jednoznacznego `setAccount`; nie jest tokenem i nie trafia do localStorage/IndexedDB ani raportów.

Access token pozostaje wyłącznie w `GoogleAuthSession` w RAM aplikacji. Nie zapisujemy refresh tokena, server auth code, sekretów ani odpowiedzi SDK. Google Play services zarządza własnym systemowym stanem konta; aplikacja nie kopiuje tych poświadczeń. DTO i błędy są filtrowane, bez surowych wyjątków SDK. Dotychczasowe `allowBackup=false` i reguły wykluczające wszystkie sharedpref zarówno z backupu systemowego, jak i transferu urządzenia pozostają bez zmian. JSON backupu v10 nie obejmuje autoryzacji.

Nieudany zapis natywnej polityki blokuje odzyskiwanie i wydawanie lease w tym procesie oraz pokazuje błąd pamięci. Przy awarii trwałego zapisu nie deklarujemy udanego trwałego odłączenia; wymagane jest odzyskanie sprawności pamięci i weryfikacja po restarcie. Jak każda trwała zgoda, jej zapis zależy od działającej pamięci urządzenia.

## Ponowienia i brak pętli

Natywna polityka zachowuje termin ponowienia również po przerwaniu procesu. Minimalny odstęp kolejnej próby to minuta; błędy przejściowe mają narastający backoff do 30 minut. Sterownik JS dodatkowo ogranicza ponowienia (2, 4, 8, 16, 30 minut) i nie uruchamia timera offline lub w tle. Bardzo krótki TTL nie tworzy pętli sekundowej. Automatyczne żądanie SDK ma 30-sekundowy watchdog; późna odpowiedź jest odrzucana po zakończeniu/przejściu do nowszej generacji.

Wymagana zgoda, niezgodne konto lub inne błędy wymagające człowieka blokują automatyczne próby do jawnego działania. Ważny token jest ponownie oceniany przy jego wygaśnięciu, nie co kilka sekund. Brak WorkManagera i nowych usług działających po zamknięciu procesu. Będące już w toku żądanie może zakończyć się w pamięci, ale nie uruchamia nowego zadania po zamknięciu aplikacji.

## RAW DATA, kolejka i trzy powiązania

Zachowano istniejący rejestr intencji, trwałą kolejkę, pending operation, receipt i uzgadnianie snapshotów. Nie zastępujemy ich nowym dziennikiem ani mechanizmem odtwarzania backupu. Zmiany lokalne podczas braku konta/internetu dalej zapisują się lokalnie i pozostają dirty. Wznowienie konta nie usuwa intencji ani nie zeruje historii.

Po starcie, powrocie i odzyskaniu konta RAW DATA wykonuje jednorazową weryfikację rzeczywistego arkusza, nawet jeśli hash lokalnego źródła się nie zmienił. `verifyRemote` omija wyłącznie lokalny skrót, bez wyłączania żadnej kontroli bezpieczeństwa. Zakres nadal obejmuje wszystkie daty z lokalnego snapshotu, zdalnych tabel i baseline, więc nie ogranicza się do bieżącego dnia. Nie ma ponownego POST przy już potwierdzonym zapisie. W razie konfliktu, innego konta, utraty uprawnień do pliku lub restore zachowano ręczne zabezpieczenia.

Po restarcie kolejka wstrzymana wyłącznie przez brak autoryzacji sprawdza ponownie dostępność sesji. To obejmuje przypadek, w którym natywne odzyskanie zakończyło się jeszcze przed zainicjalizowaniem panelu synchronizacji. Holds konfliktów/restore nie są automatycznie zdejmowane.

Trzy powiązania pozostają niezależne: RAW DATA, źródło żywieniowe i źródło treningowe. Nie zmieniono ich identyfikatorów, arkuszy, ustawień ani polityk importu. Wspólny odzyskany lease dotyczy tego samego wybranego konta. Błędy dostępu do pliku (np. 403), usunięty arkusz czy konflikt nie są traktowane jako zgoda na zmianę źródła lub nadpisanie historii.

### Czasy

`lastWrite` oznacza ostatni skutecznie potwierdzony zapis (także odzyskany po utraconej odpowiedzi). Starsze kolejki zachowują `lastSuccess` jako kompatybilny punkt odniesienia. `lastCheck` oznacza rzeczywiste sprawdzenie synchronizacji, które nie wymagało nowego zapisu. Czysto lokalny skrót `checked:false` nie podnosi tego czasu. Ręczne potwierdzone zapisy aktualizują czas przez natywne binding. Czasy są lokalnymi czasami potwierdzenia, nie audytowanymi znacznikami serwera Google.

## Testy i ograniczenia

Wyniki końcowe: [b-auth-01-test-report.md](b-auth-01-test-report.md).

Testy rekonstrukcji procesu i restartu telefonu są symulacjami odtworzenia trwałej polityki przy pustym RAM. Nie wykonano force-stop, restartu rzeczywistego telefonu ani wygaśnięcia/cofnięcia rzeczywistej zgody Google w tym środowisku. Nie zmieniano Google Cloud, rzeczywistych arkuszy ani planów użytkownika.

Do odbioru na urządzeniu po przygotowaniu podpisanej aktualizacji:
1. Pobierz backup v10 i sprawdź zachowanie trzech źródeł. Po raz pierwszy połącz właściwe konto, aby utrwalić zgodę i tożsamość.
2. Wymuś zatrzymanie Bengera w ustawieniach Androida i otwórz go ponownie. Potem powtórz po restarcie telefonu. Oczekuj odzyskania tego samego konta lub czytelnego przycisku ponownego połączenia.
3. Wyłącz sieć, dodaj rzeczywiste dane, zamknij/otwórz aplikację i przywróć sieć. Oczekuj zachowanej kolejki i pełnego uzgodnienia po odzyskaniu sesji. Sprawdź oddzielne czasy oraz brak podwójnych wpisów.
4. Pozostaw aplikację aktywną do wygaśnięcia 45-minutowej sesji. SDK powinien odnowić dostęp bez okna, jeżeli Google nadal pozwala.
5. Świadomie odłącz konto, zamknij proces i uruchom ponownie. Konto nie może połączyć się automatycznie.
6. Rzeczywiste cofnięcie zgody Google i zmianę konta sprawdza operator urządzenia: oczekiwany jest komunikat/interakcja, brak przełączenia konta przez automat oraz brak wysyłania kolejki poprzedniego konta do innego profilu. Te działania nie zostały wykonane na koncie użytkownika przez agenta.

Nie zmieniono applicationId, certyfikatu, OAuth, zakresów, formatu backupu, kontraktów RAW DATA ani importów. Nie dodano backendu, płatnej usługi ani nowego uprawnienia. Bez scalania main i wdrożenia produkcyjnego. Kompilacja w środowisku jest kontrolna; nowego wydania instalacyjnego nie publikowano w ramach tego zadania.
