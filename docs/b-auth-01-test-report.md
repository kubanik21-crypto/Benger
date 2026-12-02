# B-AUTH-01 — raport implementacji i testów

Gałąź: `feature/local-sync-export`. Bazowe wydanie: 1.0.27. Core: `5fa5d64`.

## Zmiany

- Natywna polityka zachowuje tożsamość ostatnio wybranego konta i zgodę na odzyskiwanie, bez credentials: `GoogleAuthRecovery.java`, `BengerGoogleAuthPlugin.java`.
- `google-auth.js`, nowy `google-auth-recovery.js`: filtrowany DTO, odzyskiwanie/wznowienie konta, obserwacja unieważnienia, jeden timer i single flight, brak automatycznych okien zgody.
- `sheets-auto.js`, `google-sheets.js`: trwała kolejka zachowana, pełna weryfikacja po powrocie, obsługa pauzy autoryzacji po restarcie i osobne czasy zapisu/sprawdzenia bez zmian.
- `google-connection-ui.js`, `app.js`, `google-auth-ui.js`, `google-sheets-ui.js`: ostrzeżenie i Połącz ponownie na głównym ekranie, status zaległości i czasu, zaktualizowana informacja o przechowywaniu sesji.
- `scripts/public-assets.mjs`, `sw-assets.js`: komplet modułów w zasobach offline. `package.json`: nowy zestaw testów.
- Testy: `GoogleAuthRecoveryTest.java`, `google-auth-recovery.test.js`, rozszerzenia `google-auth.test.js`, `google-auth.browser.test.js`, `sheets-auto-integration.test.js`.

Szczegóły SDK, trwałości, ograniczeń i instrukcja odbioru: [b-auth-01.md](b-auth-01.md).

## Wyniki

| Zestaw | Wynik | Charakter |
| --- | --- | --- |
| `npm test` | **1981/1981** | Cały zestaw Node, transporty i SDK symulowane |
| `npm run test:browser` | **409/409** | Cały zestaw Chromium, rzeczywisty DOM/IndexedDB i symulacja mostu Android |
| `:app:testDebugUnitTest` | **80/80** | JUnit na JVM; nie instrumentacja telefonu |
| `:app:lintRelease` | **0 błędów, 35 ostrzeżeń** | Analiza Android |
| `:app:assembleRelease` | **BUILD SUCCESSFUL** | Kontrolny build unsigned, AUTH=true, Picker=false, offline Gradle |
| `git diff --check` | Poprawny | Kontrola zmian |

Kontrolnego APK nie opublikowano ani nie przedstawiono jako aktualizacji telefonu; nie zawiera prywatnej konfiguracji Picker potrzebnej do pełnego wydania. Nie zmieniono wersji dystrybucyjnej aplikacji ani mechanizmu podpisywania.

## Pokrycie scenariuszy

| Scenariusz | Weryfikacja wykonana |
| --- | --- |
| Zakończenie procesu / restart telefonu | Rekonstrukcja polityki z zachowanych pól przy pustym `GoogleAuthSession`; kolejka odtworzona z localStorage; rzeczywisty restart telefonu niewykonany |
| Wygaśnięcie tokena | Test monotonicznego TTL w Javie i zegara sterownika; jedno ponowienie SDK dla tego samego konta |
| Brak internetu | Brak timera/SDK w znanym offline, powrót uruchamia odzyskiwanie; dotychczasowe dane i kolejka zachowane |
| Kilkudniowe zaległości bez autoryzacji | Syntetyczne wpisy z kilku dat, odzyskany dostęp, 11 odrębnych wpisów w RAW DATA, niezmieniony historyczny wpis |
| SDK odzyskało sesję przed startem UI | Pauza wyłącznie autoryzacyjna nie blokuje kolejki bezterminowo; restore/conflict nadal chronione |
| Cofnięcie zgody | Wynik wymagający interakcji zatrzymuje automat; nie otwiera okna; fizycznego cofnięcia Google nie wykonywano |
| Odłączenie / anulowanie zmiany konta | Trwała blokada automatycznego odzyskiwania; dotychczasowe testy generacji i konta; bez powrotu do starego tokena |
| Duplikaty i przerwany zapis | Ponowny import/uzgadnianie no-op; istniejąca obsługa pending/receipt nie ponawia POST po potwierdzonym zapisie |
| Brak pętli | 100 powrotów przy ważnej sesji nie ponawia SDK; współdzielenie żądania; krótki TTL nie uruchamia sekundowej pętli; regresja testu bezczynności Smart Sync |
| Osobne czasy | No-op po rzeczywistym odczycie aktualizuje tylko czas sprawdzenia; skrót lokalny nie aktualizuje go; odzyskane potwierdzenie podnosi czas zapisu |
| Ochrona credentials | Ścisła whitelista zapisów natywnych i DTO; brak pól tokenów w trwałej polityce; wykluczenie sharedpref z obu rodzajów backupu systemowego |
| UI | Widoczność w głównym obszarze, przycisk, status zaległości, 320/390/430 px, brak zapisu credentials do localStorage |
| Żywienie / treningi / trzy źródła | Pełna regresja istniejących importerów, backupów, kalendarza i RAW DATA; brak zmian w kodzie powiązań źródeł |

## Stan odbioru

Kod jest gotowy do przygotowania osobnego testowego wydania i weryfikacji na fizycznym telefonie. Nie uznajemy testów hosta za potwierdzenie rzeczywistej silent authorization Google, systemowego force-stop ani restartu urządzenia. Po pierwszym połączeniu w nowej wersji wymagany jest odbiór tych scenariuszy według instrukcji. Ostateczna decyzja o konieczności interakcji należy do SDK Google.

Nie wykonywano operacji na rzeczywistych arkuszach, Google Cloud, koncie użytkownika ani grudniowych planach. Brak nowych zakresów, kosztownych usług, backendu, WorkManagera, scalania main i wdrożenia produkcji.
