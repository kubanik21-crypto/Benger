# Poprawka: niepełne tygodnie żywieniowe — 1.0.31

Zakres publikacji pozostaje siedmiodniowy. Usunięto wymóg obecności posiłków w każdym dniu; formalny schemat przyjmuje teraz 1–56 posiłków, zgodnie z walidatorem. Nie zmieniono wersji kontraktu ani magazynu danych.

Przejrzano validateMealPlan/parseMealPlan, odczyt i publikację manifestów, repozytorium i walidację zapisanego stanu, automatyczny importer, interfejs oraz natywny RecipeSourceProtocol/BengerRecipeSheetsPlugin. Dwa ograniczenia wymagające poprawki występowały w walidatorze i JSON Schema. Warstwa Androida sprawdza transport i kompletność fragmentów, nie obecność siedmiu dni żywieniowych.

Zachowano SHA-256, manifest i liczbę fragmentów/posiłków, granice dat, limity, referencje do wersji przepisów, konflikty i ochronę spożycia. Publikacja aktualizacji pozostaje pełnym snapshotem planu, nie łatką. Brak posiłków w danym dniu nie tworzy wpisu spożycia.

Testy syntetyczne: 3 niekolejne dni / 9 posiłków w siedmiodniowym zakresie, zapis i identyczny replay bez mutacji; pełny tydzień; pojedynczy posiłek; odrzucenie pustego planu, posiłków przed/po zakresie oraz zakresów 6 i 8 dni. Test Chromium potwierdza import publikacji, brak duplikatów i zachowanie 9 pozycji po przeładowaniu IndexedDB. Dotychczasowe testy checksum, niepełnych fragmentów, wersjonowania, backupów i ochrony historii pozostają aktywne.

APK: 1.0.31, applicationId i konfiguracja Google bez zmian. Artefakt CI jest niepodpisany i wymaga dotychczasowego klucza. Ostateczny podpis musi być zgodny z 1.0.30; nigdy nie odinstalowywać aplikacji. Test telefonu: zaktualizować instalację, sprawdzić istniejącą publikację, zobaczyć 9 posiłków w 3 dniach i puste pozostałe dni; ponowić sprawdzenie i potwierdzić brak duplikatów. Nie zmieniano rzeczywistych arkuszy ani danych użytkownika podczas testów.

## Wyniki odbioru technicznego

- Implementacja: `1eef62c`; APK: `d0d2737ba26affe4c1475a4369eebc2f7eb5cda0`; doprecyzowanie dokumentacji: `c874ed7`.
- Node: 2011/2011; testy importera: 22/22; Chromium importera: 4/4; Android JVM: 88/88.
- Dodatkowa walidacja formalnym JSON Schema: pełny tydzień, 3 dni / 9 posiłków i pojedynczy posiłek poprawne; pusty plan odrzucony.
- Pełna regresja Node/Chromium, kompilacja release, lintRelease i testDebugUnitTest w GitHub Actions zakończone sukcesem: https://github.com/kubanik21-crypto/Benger/actions/runs/50473395569 .
- Artefakt: `Benger-UNSIGNED-1.0.31-d0d2737ba26affe4c1475a4369eebc2f7eb5cda0`, ZIP 9188897 bajtów.
- SHA-256 ZIP według GitHub API: `eb6cffdaa53c8652521a235e97ec9a8fa87b0fc4fa107f9f78f39fac00a84d62`.
- Pobranie artefaktu do środowiska zablokowane odpowiedzią Forbidden; podpis i końcowa weryfikacja nowego APK czekają na przekazanie ZIP przez użytkownika. Niepodpisany APK nie jest instalowalną aktualizacją. Nie przeprowadzono testu fizycznego telefonu.
