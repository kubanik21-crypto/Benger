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

Bezczynność nie uruchamia nowego zegara ani API w Centrum. Regresja Smart Sync zachowuje testy liczników lokalnych odczytów i wywołań transportu w stanie bez zmian. Historia nie rejestruje renderowania i odczytów lokalnego statusu. Ograniczenia 200 zdarzeń/30 dni oraz whitelisty są testowane. Test IndexedDB potwierdza przeżycie przeładowania i brak historii diagnostycznej w backupie.

Regresja obejmuje istniejące odzyskiwanie autoryzacji, trwałą kolejkę, uzgadnianie po przerwie, brak duplikatów, importy żywieniowe/treningowe, RAW DATA oraz backupy. To testy symulowane: nie potwierdzają działania prawdziwego Google SDK po restarcie fizycznego telefonu.

## Kompilacja z rzeczywistą konfiguracją Pickera

Wydanie ma zachować applicationId `io.github.kubanik21crypto.benger`, projekt OAuth/Picker `481332161595` i dotychczasowy certyfikat. Minimalny poprzedni versionCode to `28663084`; skrypt CI oblicza wyższy numer. Klucz Pickera jest pobierany wyłącznie z istniejącego sekretu GitHub Actions. Nie został pobrany do rozmowy ani zapisany w repozytorium.

Zgodność lokalnego klucza podpisującego z certyfikatem bazowego podpisanego APK 1.0.27 została sprawdzona. Nie generowano nowego klucza. Dopiero sprawdzenie i podpisanie konkretnego końcowego APK pozwala oznaczyć go jako aktualizację do instalacji.

Pierwszy przebieg Actions `47407174464` przeszedł Node i Chromium, ale zakończył błędem kroku kompilacji Androida. Odczyt szczegółowych logów przekierowuje do hosta blokowanego przez politykę sieci środowiska; dodano diagnostykę zwracającą wyłącznie stałe kategorie błędów i ograniczone nazwy zadań Gradle. Ponowiony przebieg: `47411475577`, commit `1cc593e`. Wynik wydania należy odczytać z zakończonego przebiegu; niepodpisany artefakt nie jest plikiem do instalacji.

## Ograniczenia i odbiór

- Brak fizycznego testu telefonu, zamknięcia procesu, restartu Androida, cofnięcia zgody i prawdziwego odświeżenia tokena. Wymagają krótkiego odbioru użytkownika.
- Brak dostarczonego obrazu zaakceptowanej makiety. Są zrzuty sześciu stanów i kontrola opisanych wymagań, ale nie można potwierdzić dokładnego podobieństwa do niewidzianego wzorca.
- Limit etapu nie cofa zapisu już przyjętego przez Google; istniejący pending/receipt nadal rozstrzyga wynik. Nie wykonujemy ślepego ponowienia zapisu.
- Bez działania po zamknięciu aplikacji, WorkManagera, nowych uprawnień, usług i zmian rzeczywistych arkuszy. Nie zmieniono planów użytkownika, nie scalono z main i nie wdrożono produkcji. B-BP-01 poza zakresem.

Instrukcja: [sync-center-phone-acceptance.md](sync-center-phone-acceptance.md). Wygląd i zrzuty: [sync-center-visual-comparison.md](sync-center-visual-comparison.md).
