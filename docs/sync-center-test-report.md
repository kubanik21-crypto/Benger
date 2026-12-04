# B-UX-01 + B-AUTH-01 — raport implementacji i testów

Data: 4 grudnia 2026. Gałąź: `feature/local-sync-export`. Baza `22283a3`. Wersja testowa **1.0.28**.

## Zmiany i commity

- `be6093e`: rejestr istniejących usług, projekcja potwierdzonych stanów, koordynator i zachowanie zaległych sygnałów zależności przepisów/jadłospisu.
- `68692e6`: kompaktowe Centrum, cztery karty, uwaga i ponowne połączenie, historia, bezpieczna diagnostyka, skróty oraz testy jednostkowe i przeglądarkowe.
- `c2673ce`: wersja 1.0.28, zabezpieczenia aktualizacji i konfiguracja wspólnego wydania z odzyskiwaniem autoryzacji.
- `1cc593e`: prywatnościowa diagnostyka błędów kompilacji CI i komplet syntetycznych zrzutów stanów.

Główne nowe pliki: `sync-center-model.js`, `sync-center-runtime.js`, `sync-center-coordinator.js`, `sync-center-ui.js`, `sync-history.js`, `sync-center.test.js`, `sync-center.browser.test.js`. Zmodyfikowano adaptery istniejących importerów, eksportu, powłoki Dziennika/Więcej, CSS, listę zasobów offline, testy regresji oraz konfigurację wydania. Szczegóły architektury: [sync-center-ux-01.md](sync-center-ux-01.md).

Nie ma nowych silników importu, tabel wykonanych treningów, zakresów OAuth ani zmian formatów backupu. PWA nie wykonuje nowych wywołań Google. Historia diagnostyczna jest osobnym lokalnym metadanym i nie trafia do backupu.

## Wyniki automatyczne

| Zestaw | Wynik | Charakter |
| --- | --- | --- |
| Pełny Node po ostatniej zmianie helpera CI | **1992/1992**, 0 błędów | Syntetyczne modele i symulowane transporty |
| Pełny Chromium | **412/412**, 0 błędów | Przeglądarka, lokalne IndexedDB i syntetyczne źródła |
| Końcowe zrzuty Centrum | **3/3**, 0 błędów | Stany kart, prywatność diagnostyki, PWA, trwałość historii |
| Android JVM | **80/80**, 0 błędów | Testy natywne bez rzeczywistego konta Google |
| Android lint | **0 błędów, 35 ostrzeżeń** | Debug, pełny raport Gradle |
| Lokalna kompilacja release | **BUILD SUCCESSFUL** | Kompilacja kontrolna, nie plik do dystrybucji |
| Lokalna kompilacja z włączonym Pickerem | **BUILD SUCCESSFUL** | Klucz syntetyczny; wyłącznie kontrola kompilacji, NIE do instalacji |

Pierwsze pełne uruchomienie Chromium ujawniło, że dotychczasowa syntetyczna sesja testowa z 2 grudnia jest już historyczna. Poprawiono wyłącznie daty przykładu testowego względem lokalnej daty przeglądarki; nie osłabiono ochrony historii w kodzie produkcyjnym. Końcowy pełny przebieg przeszedł.

## Pokrycie istotnych przypadków

Nowe testy obejmują 256 kombinacji konfiguracji i potwierdzonej aktualności, pustą kolejkę decyzji, konflikty produktów, brak przepisu, offline, pauzę eksportu, single-flight, kolejność etapów, częściowe powodzenie, limit oczekiwania, blokadę późnego zapisu i zmianę konta. Dwadzieścia sygnałów zależności podczas zajętej operacji daje jedno ponowne uzgodnienie, nie dwadzieścia wywołań.

Bezczynność nie uruchamia nowego zegara ani API w Centrum. Regresja Smart Sync zachowuje testy liczników lokalnych odczytów i wywołań transportu w stanie bez zmian. Porównanie syntetycznych 60 sekund bezczynności: historyczna pętla 41 prób / 41 pełnych odczytów / 41 obliczeń SHA-256 / 82 zapisy localStorage; obecny mechanizm 0 / 0 / 0 / 0. Wywołania Google w obu przypadkach: 0 odczytów i 0 zapisów. Historia nie rejestruje renderowania i odczytów lokalnego statusu. Ograniczenia 200 zdarzeń/30 dni oraz whitelisty są testowane. Test IndexedDB potwierdza przeżycie przeładowania i brak historii diagnostycznej w backupie.

Regresja obejmuje istniejące odzyskiwanie autoryzacji, trwałą kolejkę, uzgadnianie po przerwie, brak duplikatów, importy żywieniowe/treningowe, RAW DATA oraz backupy. To testy symulowane: nie potwierdzają działania prawdziwego Google SDK po restarcie fizycznego telefonu.

## Kompilacja z rzeczywistą konfiguracją Pickera

Wydanie ma zachować applicationId `io.github.kubanik21crypto.benger`, projekt OAuth/Picker `481332161595` i dotychczasowy certyfikat. Minimalny poprzedni versionCode to `28663084`; skrypt CI oblicza wyższy numer. Klucz Pickera jest pobierany wyłącznie z istniejącego sekretu GitHub Actions. Nie został pobrany do rozmowy ani zapisany w repozytorium.

Zgodność lokalnego klucza podpisującego z certyfikatem bazowego podpisanego APK 1.0.27 została sprawdzona. Nie generowano nowego klucza. Dopiero sprawdzenie i podpisanie konkretnego końcowego APK pozwala oznaczyć go jako aktualizację do instalacji.

Pierwszy przebieg Actions `47407174464` przeszedł Node i Chromium, ale zakończył błędem kroku kompilacji Androida. Odczyt szczegółowych logów przekierowuje do hosta blokowanego przez politykę sieci środowiska; dodano diagnostykę zwracającą wyłącznie stałe kategorie błędów i ograniczone nazwy zadań Gradle. Ponowiony przebieg: `47411475577`, commit `1cc593e`. **Ponowiony przebieg zakończony SUCCESS**: Node, Chromium, konfiguracja Android SDK, release/lint, JVM i publikacja niepodpisanego artefaktu. Pierwotnej przyczyny wcześniejszego błędu nie potwierdzono; nie wystąpiła przy ponowieniu.

Artefakt: [Benger-UNSIGNED-1.0.28-1cc593e.zip](https://github.com/kubanik21-crypto/Benger/actions/runs/47411475577/artifacts/15881409303), 9 179 903 bajty. SHA-256 ZIP według GitHub Actions: `3b205a9bd2cf4b169c69e2a6dd556e295c1904813e935613ed4dc8c678e21d32`. To suma archiwum CI, nie podpisanego APK. Kod kompilacji: `1cc593ee7d25737febfffd4f92260ab3ed80e7e5`; późniejsze commity dokumentacji nie zmieniają aplikacji.

**Podpisanie końcowego pliku pozostaje zablokowane dostępem do artefaktu.** Normalne `gh run download` przekierowuje do magazynu artefaktów, którego adres odrzuca zarządzana polityka sieci środowiska (Forbidden). Nie zmieniano polityki ani nie obchodzono ograniczenia. Użytkownik może pobrać ZIP z powyższego linku i dołączyć go do rozmowy dotychczasowym sposobem. Wtedy możliwa będzie kontrola sumy/metadanych, podpis dotychczasowym kluczem i sprawdzenie konkretnego APK. **Nie instalować UNSIGNED, nie odinstalowywać obecnego Bengera.**

## Ograniczenia i odbiór

- Brak fizycznego testu telefonu, zamknięcia procesu, restartu Androida, cofnięcia zgody i prawdziwego odświeżenia tokena. Wymagają krótkiego odbioru użytkownika.
- Brak dostarczonego obrazu zaakceptowanej makiety. Są zrzuty sześciu stanów i kontrola opisanych wymagań, ale nie można potwierdzić dokładnego podobieństwa do niewidzianego wzorca.
- Limit etapu nie cofa zapisu już przyjętego przez Google; istniejący pending/receipt nadal rozstrzyga wynik. Nie wykonujemy ślepego ponowienia zapisu.
- Bez działania po zamknięciu aplikacji, WorkManagera, nowych uprawnień, usług i zmian rzeczywistych arkuszy. Nie zmieniono planów użytkownika, nie scalono z main i nie wdrożono produkcji. B-BP-01 poza zakresem.

Instrukcja: [sync-center-phone-acceptance.md](sync-center-phone-acceptance.md). Wygląd i zrzuty: [sync-center-visual-comparison.md](sync-center-visual-comparison.md).

## Pełna lista zmienionych plików

- `.github/workflows/android.yml`
- `app-version.js`
- `app.js`
- `daily-shell.js`
- `docs/sync-center-phone-acceptance.md`
- `docs/sync-center-test-report.md`
- `docs/sync-center-ux-01.md`
- `docs/sync-center-visual-comparison.md`
- `google-connection-ui.js`
- `google-sheets-ui.js`
- `google-sheets.js`
- `meal-plan-import.js`
- `meal-plan-ui.js`
- `meal-plan.js`
- `more-shell.browser.test.js`
- `more-shell.js`
- `package-lock.json`
- `package.json`
- `recipe-file-import-ui.js`
- `recipe-file-import.js`
- `recipe-sheets-import.js`
- `recipe-sheets-ui.js`
- `release.test.js`
- `scripts/android/build-unsigned-picker-apk.mjs`
- `scripts/android/safe-build-diagnostic.mjs`
- `scripts/android/sign-imported-apk.mjs`
- `scripts/android/verify-apk-build.mjs`
- `scripts/android/verify-apk-build.test.mjs`
- `scripts/public-assets.mjs`
- `server.js`
- `sheets-auto.js`
- `style.css`
- `sw-assets.js`
- `sync-center-coordinator.js`
- `sync-center-model.js`
- `sync-center-runtime.js`
- `sync-center-ui.js`
- `sync-center.browser.test.js`
- `sync-center.test.js`
- `sync-history.js`
- `tests/browser-harness.mjs`
- `training-plan-ui.js`
- `training-plan.browser.test.js`
- `training-repository.js`
- `training-sheets-auto.js`
- `training-sheets-ui.js`
- `training-sheets.js`
- `vendor/sync-icons/LICENSE.txt`
- `vendor/sync-icons/activity.svg`
- `vendor/sync-icons/arrow-repeat.svg`
- `vendor/sync-icons/calendar-week.svg`
- `vendor/sync-icons/cloud-arrow-up.svg`
- `vendor/sync-icons/exclamation-triangle.svg`
- `vendor/sync-icons/journal-text.svg`
