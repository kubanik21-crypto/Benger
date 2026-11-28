# Etap 5D — raport zmian i testów, Benger 1.0.26

Gałąź: `feature/local-sync-export`. Baza: `69e13f2` (podpisany Benger 1.0.25).

Commity funkcjonalne:

- `d78a409` — oddzielny transport natywny/JS, Picker treningów, ręczny koordynator i wspólny podgląd importu.
- `d8e3f0f` — izolacja źródeł, granice Unicode, kompletność i dokumentacja publikowania.
- Commit wydania `[picker-test-apk]` — 1.0.26, wyższy versionCode, końcowe testy Pickera i natywnego odczytu rzeczywistego formatu przykładowej publikacji.

Lista modułów i architektura: [training-sheets-5d.md](training-sheets-5d.md). Instrukcja dla czatu Treningi: [training-sheets-publishing.md](training-sheets-publishing.md). Przykład jest syntetyczny i nie zastępuje realnego grudniowego pliku.

## Zmiana zachowania

W **Więcej → Plany treningowe** Android otrzymuje osobne źródło **Benger – Training Plans / BENGER_TRAINING_PLANS**, wybierane przez działający system-browser Picker. Wybrany plik jest weryfikowany; identyfikator nie jest wpisany na stałe. Sprawdzenie pobiera i waliduje MANIFEST/CHUNK, a przycisk podglądu otwiera istniejące `prepareImport/applyImport`.

Sprawdzanie nie zapisuje planu i nie tworzy wykonania. Zapis wymaga zatwierdzenia. Aktualizacje, lokalne konflikty, chronione rozpoczęte/wykonane jednostki, receipts i backup v10 nadal obsługuje importer 5B. Usunięcie publikacji, DRAFT, offline i odłączenie źródła nie kasują danych lokalnych. Nie dodano automatycznego sprawdzania, timerów API, nowego backendu ani zakresu OAuth.

## Wyniki lokalne

| Kontrola | Wynik | Zakres dowodu |
|---|---|---|
| Pełne `npm test` | **1954/1954** | Node, syntetyczne dane; 29 nowych testów źródła treningowego |
| Pełne `npm run test:browser` | **404/404** | Chromium i rzeczywisty IndexedDB, w tym dwa nowe przepływy transportu treningów |
| Końcowy test stron Pickera | **5/5** | Trzy dotychczasowe plus dwa nowe dla strony treningów; syntetyczny SDK i zaszyfrowany handshake |
| Android `testDebugUnitTest` | **73/73** | 8 klas JVM, protokół/callback i pełny odczyt syntetycznej publikacji z dokładnym SHA-256 |
| Android lint Release i Debug | **Sukces** | 0 Error/Fatal; 35 Warning; nowe ostrzeżenia deklaracji intent-filter usunięto bez zmiany obsługiwanych hostów |
| Android `assembleRelease` | **Sukces** | Lokalny niepodpisany build kontrolny 1.0.26 / 28658509 |
| Android `assembleDebugAndroidTest` | **Sukces** | Kompilacja testowego APK, bez uruchamiania instrumentacji na telefonie |
| Składnia zmienionych JS/MJS i `git diff --check` | **Sukces** | Kontrola składni i patcha |

Pierwsze pełne uruchomienie Chromium porównało plik serwera z plikiem edytowanym w trakcie testu. Powtórzenie zakończyło się 404/404. Dwa nowe testy strony treningowego Pickera dodano i uruchomiono dodatkowo po tym przebiegu; pełne CI wydania obejmuje **406** testów Chromium na dokładnym commicie artefaktu. CI ponownie uruchamia również pełne Node i testy Androida przed przekazaniem ZIP.

## Szczególnie sprawdzone scenariusze

- Poprawne READY, DRAFT bez pobieralnego planu, brak zakładki, złe nagłówki, formuły, niewłaściwy MIME i źródło.
- Brak/duplikat fragmentu, błędny SHA, niezgodność namespace/packageId/dat/liczby jednostek, zmiana metadanych podczas odczytu.
- 20000 UTF-16, błędne 20001, nieprzecinanie par surogatów, polskie znaki, etykiety o maksymalnej długości Unicode zgodnej ze schematem JSON.
- 2 MiB/pakiet, 4 MiB łącznie, 20 publikacji, 3000 wierszy, kontrola rzeczywistej ostatniej kolumny i odrzucanie niepustych danych poza A:N.
- Symulowany blok **40 jednostek / 11 własnych definicji**: **11 strength / 8 cardio / 21 Mobility**. File → Sheets daje identyczne rekordy i no-op; Sheets → istniejący importer → ponowny plik również zachowuje tożsamość.
- Zmiana konta w trakcie pobierania, utrata tożsamości przed zatwierdzeniem, rozłączenie i ponowne połączenie, brak internetu i pusty zakres publikacji.
- Aktualizacja przyszłych jednostek przez istniejące uzgadnianie base/local/remote; lokalne zmiany pozostają zachowane, a nierozstrzygnięte różnice nadal są pending.
- Brak startup reads/timerów Google źródła treningów, podwójne kliknięcie generuje jeden odczyt, dane kolejki nie trafiają do localStorage ani backupu.
- Oddzielne mostki i preferencje; brak zmiany walidatora żywienia i limitu RAW DATA 5000. Dotychczasowe testy żywienia, Smart Sync, kalendarza, przypomnień, backupu v10 i historycznych danych pozostają w pełnej regresji.

## Granice walidacji i odbiór fizyczny

Chromium używa **symulowanego mostka Google**, a strona Pickera — syntetycznego SDK/tokenów testowych. Testy JVM nie wykonują rzeczywistego OAuth i REST Google. Nie dysponowano oryginalnym 40-jednostkowym plikiem użytkownika. Żaden rzeczywisty arkusz nie został odczytany ani zmodyfikowany w testach. Nie utworzono zastępczego realnego planu ani nowego arkusza produkcyjnego.

Dlatego odbiór na telefonie musi potwierdzić: faktyczny Picker i powrót, wskazanie prywatnego źródła, odczyt oryginalnego oryginalnego pakietu jako no-op, aktualizację przyszłej jednostki oraz realizację zapisanych planów offline. Instrukcja znajduje się w dokumencie architektury. Nie trzeba ręcznie odtwarzać wszystkich starych funkcji.

## Zgodność aktualizacji i dystrybucja

Zweryfikowano dostępny podpisany punkt odniesienia **1.0.25 / 28642247 / 69e13f2**, applicationId `io.github.kubanik21crypto.benger`. Istniejący klucz i certyfikat poprzedniego APK mają zgodny SHA-256:

`56ab7cec22d03e1a368ec28aa4d01c67e15973675f0fdf28bb8f4d4ba1f3ecf2`.

Nie wygenerowano klucza. Wydanie 1.0.26 wymaga code **większego niż 28642247**. Dokładny code, commit i SHA samego APK są w `metadata.json` właściwego artefaktu CI. Lokalny build kontrolny nie ma sekretu Pickera i **nie jest przeznaczony do instalacji**.

Właściwy ZIP powstaje w dotychczasowym GitHub Actions z włączonym OAuth/Pickerem projektu `481332161595`. Klucz API jest dostępny tylko w kroku kompilacji. Prywatny klucz podpisujący pozostaje poza GitHub. Po pobraniu i przekazaniu oryginalnego ZIP do tej sesji możliwe jest podpisanie go dotychczasowym kluczem, sprawdzenie sumy, certyfikatu, aplikacji, code i niezmienności payloadu.

**Nie instaluj UNSIGNED. Nie odinstalowuj aplikacji i nie czyść danych.** Regularna aktualizacja nie przywraca backupu i nie zmienia jego formatu. Powiązania RAW DATA/żywienia, historia, ustawienia i automatyzacje żywienia/RAW DATA pozostają zachowane. Samo źródło treningów działa ręcznie.

Nie scalono z main i nie wdrożono produkcji. Google Cloud i rzeczywiste arkusze pozostają bez zmian. BUG-02 Phone Link pozostaje osobny i nieblokujący.
