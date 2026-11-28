# Etap 5E — raport i odbiór Benger 1.0.27

Gałąź: `feature/local-sync-export`. Baza: `39ca395` (1.0.26).

Commity implementacji:
- `79402e5` — sterownik automatyzacji, polityka bezpieczeństwa, ponowne sprawdzenie zgody w transakcji, warunkowy odczyt Androida i testy.
- `a9b7fa6` — kompaktowy panel, integracja UI, testy IndexedDB/Chromium i instrukcja.
- `2966480` — wersja 1.0.27 i konfiguracja testowego artefaktu.

## Architektura i pliki

Nowe `training-sheets-auto.js` oraz `training-plan-auto-policy.js` zarządzają zgodą, jednym timerem i polityką całego bloku. `training-sheets.js` korzysta ze zweryfikowanej pamięci procesu i istniejącego importera. `training-repository.js` rozdziela podglądy ręczne/automatyczne i sprawdza zgodę, rewizję oraz bezpieczeństwo ponownie w transakcji; `training-plan-state.js` ujawnia poprzednią datę jednostki do oceny przesunięć.

`BengerTrainingSheetsPlugin.java` i `TrainingSourceProtocol.java` dodają serwerowy dowód wersji Drive, GET bez cache HTTP i wspólną blokadę operacji. Nie zmieniono kontraktu treningów, uprawnień, powiązań ani transportów żywieniowych/RAW DATA.

`training-sheets-ui.js`, `training-plan-ui.js` i lista zasobów offline zapewniają opcjonalny przełącznik oraz rozwijane zaawansowane ustawienia. Zmiany wydania obejmują package/lock, app-version, kontrolę wersji i skrypty CI/weryfikacji/podpisywania; wymagany versionCode > 28659714.

Szczegóły obsługi, polityki, kosztu API i odbioru: [training-sheets-5e.md](training-sheets-5e.md).

## Testy

- Node: **1970/1970**, bez błędów (również ponownie w CI).
- Pełne Chromium: **408/408**, bez błędów; testy Chromium w CI również zakończone powodzeniem.
- Dedykowany zestaw automatyzacji: **16/16** po finalnej poprawce pamięci odroczonego podglądu.
- Dedykowane testy Chromium transportu/repozytorium/UI: **4/4**.
- Kontrola konfiguracji wydania: **31/31**.
- Android JUnit: **74/74**, bez błędów.
- Android lintRelease: **0 błędów, 35 ostrzeżeń**.
- Lokalna kompilacja release: BUILD SUCCESSFUL; kontrolna, bez prywatnej konfiguracji Picker, nieprzeznaczona do dystrybucji.

Testy wykorzystują zegar i syntetyczny transport oraz rzeczywisty importer/repozytorium IndexedDB w Chromium. Nie są testem logowania ani nowych aktualizacji na fizycznym telefonie. Nie odczytywano ani nie zmieniano rzeczywistych arkuszy i grudniowego planu.

Pokryto: import przyszłego miesiąca, stabilne ID po aktualizacji, no-op, dzisiejsze jednostki i przesunięcie dzisiaj→przyszłość, wycofanie i konflikt, offline/backoff/quota, współdzielone żądanie, zmianę konta/źródła, restore, awarię ustawień, wyłączenie podczas pobierania i tuż przed zatwierdzeniem transakcji, ochronę podglądu pliku oraz brak wykonywanych sesji przy imporcie. Pełna regresja obejmuje backupy, RAW DATA, Smart Sync, żywienie i kalendarz.

Pomiar bezczynności: domyślnie wyłączona automatyzacja przez symulowaną dobę i 100 powrotów nie uruchamia sieci/przygotowania importu/zapisu ustawień; 29 minut po udanym imporcie również nie uruchamia żadnej dodatkowej pracy. Przez osiem godzin: 16 logicznych sprawdzeń źródła, 1 payload, 1 import; po lokalnej aktywności niezmieniony uzgodniony pakiet nadal nie czyta historii treningów. To testowe liczniki, nie profil fizycznego telefonu.

## Dystrybucja i ograniczenia

Testowy workflow: https://github.com/kubanik21-crypto/Benger/actions/runs/46172618826

**CI zakończone sukcesem:** Node, Chromium, kompilacja release, lintRelease, Android JUnit i upload artefaktu. Kompilacja z dotychczasowym OAuth oraz włączonym Google Picker korzystała z istniejącego sekretu CI. Nie udostępniano klucza podpisującego.

Kod artefaktu: `2966480022e88a061c203224d17739752be24b79`.

ZIP: [Benger-UNSIGNED-1.0.27-2966480022e88a061c203224d17739752be24b79](https://github.com/kubanik21-crypto/Benger/actions/runs/46172618826/artifacts/15274253855).

SHA-256 **archiwum ZIP** publikowane przez GitHub:
`7e88624029416bbcf0cd5cce03712ad409adf738f5b3c2672d3659b7fcea1775`.

Pobranie wymaga zalogowanego użytkownika GitHub (próba anonimowa zwraca 404). Pobierz ZIP z powyższego workflow i przekaż go do podpisania tak jak wcześniejsze wydania. Przed podpisaniem sprawdzamy ten digest, metadane, applicationId, wzrost versionCode i pochodzenie commitu. Końcowy podpisany APK otrzyma własną sumę SHA-256. Nie instaluj pliku UNSIGNED ani nie odinstalowuj obecnej aplikacji.

Artefakt jest **UNSIGNED, nie do instalacji**. Dotychczasowy klucz pozostaje lokalny i nie trafia do CI. Zweryfikowano zgodność dostępnego klucza z przypiętym certyfikatem i podpisaną bazą 1.0.26; końcowy podpis i kontrola finalnego APK następują po pobraniu artefaktu z CI. Nie generowano nowej tożsamości, nie odinstalowujemy aplikacji.

Automatyzacja jest domyślnie wyłączona, wyłącznie Android/aktywny proces, bez WorkManagera. Blok z choć jedną zmianą wymagającą decyzji czeka w całości; nie ma częściowego automatycznego zatwierdzania. Cache nie przeżywa zamknięcia procesu. Dotychczasowy OAuth przechowuje token wyłącznie w pamięci; po zamknięciu procesu może być konieczne ponowne połączenie konta, na które automat czeka. Brak `Drive.version` powoduje pełny bezpieczny odczyt. BUG-02 Phone Link pozostaje otwarty i niezależny. Nie zmieniono Google Cloud ani RAW DATA, nie scalono main i nie wdrożono produkcji.
