# B-FOOD-01 — raport testów i wydania

Data: 7 grudnia 2026. Branch `feature/local-sync-export`. Baza `3892ab4`. Aplikacja **1.0.29**. Feature `9bede0e`, kompilacja `91480ea`.

## Testy

| Zestaw | Wynik |
| --- | --- |
| Pełny Node | **1998/1998**, 0 błędów |
| Nowe modele B-FOOD-01 | **6/6**, zawarte w pełnym Node |
| Nowe scenariusze przeglądarkowe | **3/3**, zawarte w pełnym Chromium |
| Rozszerzona regresja jadłospisu | **3/3** w przebiegu skupionym |
| Pełny Chromium | W trakcie — wynik zostanie uzupełniony |
| Android JVM | **80/80**, 0 błędów |
| Android lint debug / release | **0 błędów, 35 ostrzeżeń** w każdym wariancie |
| Android debug + APK testów instrumentacyjnych | Skompilowane; brak urządzenia do uruchomienia instrumentacji |
| Lokalny release | **BUILD SUCCESSFUL**, kontrolny unsigned bez klucza Pickera; NIE do dystrybucji |
| GitHub Actions, rzeczywisty Picker | W trakcie: run `47795310875` |

Pierwsza kontrolna kompilacja release została uruchomiona bez parametru unsigned i zatrzymała się na braku konfiguracji podpisu (`storeFile`). Ponowiono ją prawidłowo jako kontrolny unsigned. Nie wygenerowano nowego klucza ani nie zmieniono certyfikatu.

## Pokrycie

Nowe testy sprawdzają zmianę gramatury, separator dziesiętny, −5/+5, zamianę makaronu na ryż z pustą nową ilością i resetem stanu, dodawanie/usuwanie, ponowną edycję, skalowanie zmodyfikowanej porcji, anulowanie bez zdarzenia Dziennika, no-op, niekompletne makro, pusty skład, konflikt oraz błąd zapisu. Sprawdzają zachowanie ID/createdAt/daty/posiłku/wersji i wariantu, działanie po usunięciu bazowego przepisu oraz backup z replace/merge i pracę offline po przeładowaniu. Dodatkowy końcowy przebieg 6/6 potwierdził jawnie roundtrip backupu v10, merge i odtworzenie edytowanego snapshotu w formacie v8.

Test RAW DATA potwierdza 1 zaktualizowany rekord Posiłki, 0 nowych, aktualizację podsumowania dnia, ten sam klucz i niezmieniony schemat v1. Test UI jadłospisu sprawdza poprawną zgodność, zmianę samych składników i nieustaloną zgodność bez snapshotu. Test zamiany porównuje bazowy przepis przed/po i nie zapisuje zmian w planie.

Pełna regresja zawiera Centrum synchronizacji, B-AUTH-01, Smart Sync, kolejki, importer żywieniowy/treningowy i backupy. To dane syntetyczne i transporty testowe; nie oznacza to rzeczywistego testu odświeżenia tokena Google na telefonie. Nie modyfikowano rzeczywistych arkuszy ani planów.

## Zrzuty

Cztery zrzuty z Chromium, syntetyczny profil 390 CSS px: stan początkowy, zmiana gramatury i makro, zamiana produktu, ciemny motyw. Kontrola braku poziomego overflow: 320, 390 i 430 px. Nie są to zrzuty z fizycznego telefonu.

## Wydanie

ApplicationId pozostaje `io.github.kubanik21crypto.benger`. Minimalny poprzedni versionCode: **29188341** z podpisanego 1.0.28. Skrypt CI wymaga wyższego kodu i zachowuje OAuth/Picker w projekcie `481332161595`. Pierwszy przebieg Actions `47794397865` anulowano po doprecyzowaniu ograniczenia jednostek pickera, aby nie budować nieaktualnego wydania. Końcowy przebieg to `47795310875` na `91480ea`. Klucz Pickera wyłącznie z istniejącego sekretu Actions. Dotychczasowy mechanizm: niepodpisany ZIP CI, kontrola artefaktu, lokalny podpis istniejącym certyfikatem. Niepodpisany plik nie jest aktualizacją do instalacji.

Brak nowych uprawnień, kosztów, backendu, zmian RAW DATA, zmian backupu, merge do main i wdrożenia produkcyjnego.

Instrukcja oraz ograniczenia: [consumed-ingredients-b-food-01.md](consumed-ingredients-b-food-01.md).
