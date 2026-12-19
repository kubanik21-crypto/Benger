# Poprawka: niepełne tygodnie żywieniowe — 1.0.31

Zakres publikacji pozostaje siedmiodniowy. Usunięto wymóg obecności posiłków w każdym dniu; formalny schemat przyjmuje teraz 1–56 posiłków, zgodnie z walidatorem. Nie zmieniono wersji kontraktu ani magazynu danych.

Przejrzano validateMealPlan/parseMealPlan, odczyt i publikację manifestów, repozytorium i walidację zapisanego stanu, automatyczny importer, interfejs oraz natywny RecipeSourceProtocol/BengerRecipeSheetsPlugin. Dwa ograniczenia wymagające poprawki występowały w walidatorze i JSON Schema. Warstwa Androida sprawdza transport i kompletność fragmentów, nie obecność siedmiu dni żywieniowych.

Zachowano SHA-256, manifest i liczbę fragmentów/posiłków, granice dat, limity, referencje do wersji przepisów, konflikty i ochronę spożycia. Publikacja aktualizacji pozostaje pełnym snapshotem planu, nie łatką. Brak posiłków w danym dniu nie tworzy wpisu spożycia.

Testy syntetyczne: 3 niekolejne dni / 9 posiłków w siedmiodniowym zakresie, zapis i identyczny replay bez mutacji; pełny tydzień; pojedynczy posiłek; odrzucenie pustego planu, posiłków przed/po zakresie oraz zakresów 6 i 8 dni. Test Chromium potwierdza import publikacji, brak duplikatów i zachowanie 9 pozycji po przeładowaniu IndexedDB. Dotychczasowe testy checksum, niepełnych fragmentów, wersjonowania, backupów i ochrony historii pozostają aktywne.

APK: 1.0.31, applicationId i konfiguracja Google bez zmian. Artefakt CI jest niepodpisany i wymaga dotychczasowego klucza. Ostateczny podpis musi być zgodny z 1.0.30; nigdy nie odinstalowywać aplikacji. Test telefonu: zaktualizować instalację, sprawdzić istniejącą publikację, zobaczyć 9 posiłków w 3 dniach i puste pozostałe dni; ponowić sprawdzenie i potwierdzić brak duplikatów. Nie zmieniano rzeczywistych arkuszy ani danych użytkownika podczas testów.
