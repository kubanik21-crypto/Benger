# Etap 5D — ręczny import treningów z Google Sheets

Baza: `69e13f2`, Benger 1.0.25. Gałąź: `feature/local-sync-export`. Wersja testowa: **1.0.26**. Ten etap dodaje transport źródła treningowego, bez drugiego importera, zapisu do źródła ani automatyzacji 5E.

Publikowanie dla czatu Treningi: [training-sheets-publishing.md](training-sheets-publishing.md). Przykład: [training-sheets-ready.json](examples/training-plans/training-sheets-ready.json). Kontrakt JSON v1, modele wykonania i backup v10 pozostają zgodne z 5B.

## Architektura i zmienione moduły

| Moduł | Rola |
|---|---|
| `TrainingSourceProtocol.java` | Osobny, typowany kontrakt źródła, identyfikator z Pickera, wyłącznie BENGER_TRAINING_PLANS, nagłówki A:N, limity komórek, zakresów i UTF-16 |
| `BengerTrainingSheetsPlugin.java` | Natywne powiązanie per konto, lokalny status, Picker, GET pliku/arkusza, dwufazowy odczyt metadanych i payloadów, odłączenie |
| `BrowserPickerReturn.java` | Nowy `parseTraining`; dotychczasowy `parse` nadal wymaga dokładnego źródła żywieniowego i starego hosta |
| `google-training-picker.html`, `MainActivity.java`, `AndroidManifest.xml` | Osobny host powrotu `training-picker-return`, zarejestrowany plugin i istniejący system-browser Picker |
| `training-sheets-contract.js` | MANIFEST/CHUNK, SHA-256 dokładnego UTF-8, kompletność, Unicode, zgodność manifestu z istniejącym training-plan v1; generator tabeli bez zapisu do Google |
| `training-sheets.js` | Typowany adapter mostka i ręczny koordynator: status, wybór, sprawdzenie, odłączenie, kolejka pobranych publikacji i kontrola tożsamości źródła |
| `training-sheets-ui.js` | Kompaktowa sekcja źródła w Plany treningowe; brak nowej zakładki głównej |
| `training-plan-ui.js`, `training-ui.js` | Jeden wspólny podgląd dla pliku i Google, ponowna kontrola źródła przed zatwierdzeniem; ochrona przed zatwierdzeniem podczas innego zapisu |
| `scripts/public-assets.mjs`, `app-version.js`, `sw-assets.js` | Publikowane moduły offline i wersja 1.0.26 |
| `training-sheets*.test.js`, `TrainingSourceProtocolTest.java` | Testy kontraktu, koordynatora, rzeczywistego IndexedDB/UI z symulowanym mostkiem i natywnego protokołu |
| `package*.json`, `release.test.js`, `scripts/android/*`, workflow Android | Dołączenie testów, wersja i bezpieczny artefakt do dotychczasowego podpisania |

`RecipeSourceProtocol.java`, źródło żywieniowe, RAW DATA, OAuth, modele treningowe i format backupu nie są przebudowane. Zmiana wspólnego parsera powrotu Pickera deleguje stary przepływ do dotychczasowej ścisłej kontroli, a nowy host obsługuje oddzielnie. Testy starego parsera pozostają aktywne.

```mermaid
flowchart LR
  S[Prywatny Training Plans] --> N[Natywny GET i lease konta]
  N --> V[MANIFEST / CHUNK / SHA-256 / kontrakt v1]
  V --> P[Istniejące prepareImport]
  P --> U[Wspólny podgląd i zgoda użytkownika]
  U --> A[Istniejące applyImport: transakcja treningowa]
  A --> C[Istniejący kalendarz i realizacja offline]
  C --> R[Tylko rzeczywiste ukończenie: dotychczasowe RAW DATA]
```

## Niezależność źródeł, OAuth i prywatność

Trzecie powiązanie jest zapisane w osobnych natywnych SharedPreferences `benger-training-source-v1`, pod hashem konta. Zawiera tylko `id`, `name`, losową rewizję powiązania i `lastCheck`. Nie nadpisuje preferencji RAW DATA ani źródła żywieniowego. Wybranie skoroszytu żywieniowego albo aktualnie powiązanego RAW DATA jest blokowane. Wybór innego poprawnego arkusza nie ma na stałe zakodowanego ID.

Binding jest zatwierdzany dopiero po sprawdzeniu pliku przez Drive API, MIME, trashed, wymaganej zakładki i nagłówków. API zwraca rzeczywistą nazwę pliku; aplikacja nie ufa etykiecie z callbacku. Odłączenie usuwa wyłącznie powiązanie treningowego źródła bieżącego konta. Lokalny blok, ćwiczenia, historia i pozostałe dwa źródła pozostają bez zmian. Globalne rozłączenie konta Google nadal dotyczy wspólnej autoryzacji wszystkich źródeł, ale nie kasuje planów.

Konfiguracja pozostaje **Benger Personal / 481332161595 / drive.file**. Nowa strona Pickera korzysta z tego samego hosta loopback, portu, klucza i zaszyfrowanego, krótkotrwałego handshake co istniejący Picker. Nie wymaga zmian Google Cloud. Nowy callback przenosi tylko ID, MIME, typ wyniku i dowód sesji, bez tokenów.

Warstwa JavaScript aplikacji nie dostaje tokenów. Natywny mostek oddaje wyłącznie dozwolone pola statusu oraz dane publikacji. Odrzuca nieoczekiwane pola, w tym potencjalne pola z poświadczeniami. Istniejący, izolowany Google Picker potrzebuje krótkotrwałych danych w pamięci strony przeglądarki, tak jak w działającym mechanizmie 4B; nie trafiają one do JS Bengera, adresów uruchomienia/powrotu, localStorage, backupów ani logów. Nie dodano nowego mechanizmu logowania ani przechowywania tokenów.

Powiązanie i data sprawdzenia pozostają natywnie; payload kolejki pobrań jest wyłącznie w pamięci do zamknięcia procesu/zmiany źródła lub konta. Dopiero zatwierdzony import zapisuje plan w istniejącym repozytorium i backupie v10. Dane konfiguracji Google nie są dodawane do backupu.

## Odczyt i odporność na zmianę publikacji

1. Lokalny status sprawdza aktywne konto i rewizję powiązania; nie odpytuje arkusza.
2. Ręczny przycisk sprawdzenia weryfikuje konto i wybrane źródło. Native transport używa wyłącznie stałych, konstruowanych przez adapter endpointów Google, GET, bez przekierowań, z timeoutami i limitami odpowiedzi.
3. Pierwszy odczyt pobiera metadane A:L, N oraz nagłówek M1. Wymiary arkusza pozwalają rozszerzyć kontrolę kolumn od N do rzeczywistej ostatniej kolumny. Niepuste kolumny poza A:N są odrzucane; puste domyślne kolumny są dozwolone. Nie obcinamy nadmiarowej treści w ciemno.
4. Tylko wiersze CHUNK jednego manifestu READY mogą zostać pobrane. Zakresy M są pobierane paczkami po najwyżej 25 wskazanych wierszy. DRAFT nie jest importowany; powtórzony manifest nie pozwala pobrać jego payloadu.
5. Powtórny odczyt metadanych, wraz z wymiarami, musi zgadzać się z pierwszym kompletnym odczytem. Zmiana, utrata konta lub rewizji bindingu unieważnia wynik. Sam hash treści zabezpiecza również podmianę payloadu przy niezmienionym manifeście.
6. JS weryfikuje wszystkie nagłówki, typy, indeksy, sumy i metadane wobec odtworzonego JSON. Brakujący lub nieprawidłowy pakiet nie jest wykonywany. Najwyższa poprawna publikacja danego bloku trafia do istniejącego `prepareImport`; starsze zatrzymane publikacje nie wywołują downgrade.
7. Dopiero kliknięcie podglądu otwiera wspólny importer. Przed `applyImport` sprawdzane jest nadal to samo konto, źródło i rewizja. Istniejący importer ponownie sprawdza lokalny stan bazy, datę, wersje, konflikty i chronione wykonania. To on wykonuje jedyną transakcję danych treningowych.

Nie ma drugiej bazy sesji, kalendarza ani implementacji zapisu z Google. Receipts nadal dotyczą oryginalnego packageId i raw SHA. Plik oraz arkusz przekazują identyczne bajty do tego samego importera. Nie wolno ponownie formatować istniejącego grudniowego pliku pod tym samym packageId.

Pusty arkusz, wyłącznie DRAFT, brak publikacji, błąd odczytu albo odłączenie źródła nie są wycofaniem lokalnego bloku. Wycofanie przyszłych jednostek nadal wymaga nowego pełnego bloku i zatwierdzenia podglądu.

## Zakres ręczny i zachowanie offline

Nie dodano cyklicznych timerów odczytu, WorkManagera ani automatycznych pobrań na start/powrót/online. Zdarzenie zmiany autoryzacji odświeża tylko lokalny status i unieważnia pobrane podglądy. Timeout i krótki callback powrotu Pickera należą wyłącznie do istniejącego cyklu wyboru pliku; nie odpytują arkusza cyklicznie.

`createTrainingSheets` oddziela ręczny koordynator od UI i transportu, aby etap 5E mógł dodać kontrolowany harmonogram bez drugiego importera. W 5D wywołanie Google następuje po świadomym wyborze/sprawdzeniu. Nie powstaje pętla podobna do BUG-03.

Zaimportowany blok i jego snapshoty są dostępne offline bez Google. Utrata połączenia lub autoryzacji blokuje odczyt źródła, a nie realizację planu. Tak jak wcześniej, natywna sesja OAuth może wymagać ponownego połączenia po zamknięciu procesu; binding i lokalne plany pozostają zapisane. Nie rozszerzono synchronizacji wykonania ani schematu RAW DATA.

## Instrukcja konfiguracji i odbioru na telefonie

1. Zachowaj aktualny backup. Zainstaluj podpisany testowy APK 1.0.26 jako **aktualizację** istniejącego Bengera. Nie odinstalowuj i nie czyść danych. Nie przywracaj backupu tylko z powodu aktualizacji.
2. Czat Treningi przygotowuje prywatny skoroszyt i publikuje oryginalny plik grudniowy według instrukcji publikowania. Musi zachować dokładne bajty oryginalnego pakietu, a nie odtworzyć go z podsumowania. Skoroszyt musi mieć poprawne nagłówki przed wyborem.
3. W istniejących Ustawieniach połącz to samo konto Google co w przeglądarce telefonu. Przejdź **Więcej → Plany treningowe → Połącz z Google Sheets**.
4. W przeglądarce wybierz **Benger – Training Plans**, zatwierdź powrót do Bengera. Anulowanie nie zmienia poprzedniego powiązania.
5. Naciśnij **Sprawdź aktualizacje**. Dla tego samego grudniowego pliku oczekiwane są **Plan aktualny / pakiet bez zmian**, nadal jeden blok oraz niezmieniona liczba jednostek i definicji. Nie wolno tworzyć nowego wykonania. Jeśli jest konflikt receipt, sprawdź dokładność publikacji pliku zamiast wymuszania nowego importu lub usuwania danych.
6. Dla nowej wersji otwórz **Podgląd zmian** i zweryfikuj przyszłe jednostki, zachowane lokalne zmiany oraz chronioną historię. Zatwierdź świadomie. Rozpoczęte i wykonane sesje nadal pozostają chronione; pending nie oznacza pełnego zastosowania nowej wersji.
7. Sprawdź brak internetu i odłączenie źródła: odczyt źródła ma zgłosić brak internetu, ale grudniowy plan, historia, RAW DATA oraz źródło żywienia mają pozostać bez zmian. Ponownie połącz źródło przez Picker, jeśli chcesz nadal z niego korzystać.
8. Nie trzeba ręcznie powtarzać wszystkich poprzednich funkcji. Odbiór fizyczny dotyczy nowego Pickera/callbacku, rzeczywistego odczytu, no-op grudnia, aktualizacji i offline. BUG-02 Phone Link nadal jest osobnym, nieblokującym zagadnieniem.

## Ograniczenia i dowody testowe

- Nie modyfikowano rzeczywistych arkuszy, Google Cloud ani realnego planu użytkownika. Nie dysponowano oryginalnym 40-jednostkowym JSON w tej sesji. Test 40/11 wykorzystuje wyłącznie dane syntetyczne, także w wariancie 11 strength / 8 cardio / 21 Mobility. Nie jest dowodem fizycznego odczytu rzeczywistego pliku grudniowego.
- Testy Chromium używają prawdziwego UI i IndexedDB, ale **symulowanego mostka Google**. Natywne testy JVM dotyczą protokołu/callbacku; kompilacja testowego Android APK nie jest testem instrumentacyjnym wykonanym na urządzeniu.
- Podgląd pobranej publikacji nie jest trwałą kolejką do przyszłej automatyzacji. Po zamknięciu procesu trzeba ponownie sprawdzić źródło. Zatwierdzony plan pozostaje trwały i offline.
- Nie ma automatycznego utworzenia arkusza, automatycznej publikacji przez Bengera, automatycznego importu ani działania w tle. Nie dodano płatnych usług, backendu lub uprawnień.
- Wersja backupu pozostaje v10. Zasady kwarantanny po przywróceniu starszego backupu, ochrony historii i nieobsługiwania v10 przez 1.0.24 pozostają takie jak w 5B.
