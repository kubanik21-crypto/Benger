# B-FOOD-01 — raport testów i wydania

Data: 7 grudnia 2026. Branch `feature/local-sync-export`. Baza `3892ab4`. Aplikacja **1.0.29**. Feature `9bede0e`, kompilacja `0af2a1e`.

## Testy

| Zestaw | Wynik |
| --- | --- |
| Pełny Node | **1998/1998**, 0 błędów |
| Nowe modele B-FOOD-01 | **6/6**, zawarte w pełnym Node |
| Nowe scenariusze przeglądarkowe | **3/3**, zawarte w pełnym Chromium |
| Rozszerzona regresja jadłospisu | **3/3** w przebiegu skupionym |
| Pełny Chromium | **415/415**, 0 błędów |
| Android JVM | **80/80**, 0 błędów |
| Android lint debug / release | **0 błędów, 35 ostrzeżeń** w każdym wariancie |
| Android debug + APK testów instrumentacyjnych | Skompilowane; brak urządzenia do uruchomienia instrumentacji |
| Lokalny release | **BUILD SUCCESSFUL**, kontrolny unsigned bez klucza Pickera; NIE do dystrybucji |
| GitHub Actions, rzeczywisty Picker | **SUCCESS**, run `47796849980`: Node, Chromium, SDK, release/lint, JVM i publikacja artefaktu |

Pierwsza kontrolna kompilacja release została uruchomiona bez parametru unsigned i zatrzymała się na braku konfiguracji podpisu (`storeFile`). Ponowiono ją prawidłowo jako kontrolny unsigned (BUILD SUCCESSFUL); po końcowym doprecyzowaniu pickera przygotowano ponownie zasoby i zbudowano release/lint z wynikiem BUILD SUCCESSFUL. Nie wygenerowano nowego klucza ani nie zmieniono certyfikatu.

## Pokrycie

Nowe testy sprawdzają zmianę gramatury, separator dziesiętny, −5/+5, zamianę makaronu na ryż z pustą nową ilością i resetem stanu, dodawanie/usuwanie, ponowną edycję, skalowanie zmodyfikowanej porcji, anulowanie bez zdarzenia Dziennika, no-op, niekompletne makro, pusty skład, konflikt oraz błąd zapisu. Sprawdzają zachowanie ID/createdAt/daty/posiłku/wersji i wariantu, działanie po usunięciu bazowego przepisu oraz backup z replace/merge i pracę offline po przeładowaniu. Dodatkowy końcowy przebieg 6/6 potwierdził jawnie roundtrip backupu v10, merge i odtworzenie edytowanego snapshotu w formacie v8. Końcowy pełny Node ponownie przeszedł 1998/1998. Po ograniczeniu jednostek pickera oraz dodatkowej kontroli frazy „2 łyżki…” wykonano ponownie trzy scenariusze Chromium: 3/3; pełny Node dla końcowego commitu również przeszedł 1998/1998.

Test RAW DATA potwierdza 1 zaktualizowany rekord Posiłki, 0 nowych, aktualizację podsumowania dnia, ten sam klucz i niezmieniony schemat v1. Test UI jadłospisu sprawdza poprawną zgodność, zmianę samych składników i nieustaloną zgodność bez snapshotu. Test zamiany porównuje bazowy przepis przed/po i nie zapisuje zmian w planie.

Pełna regresja zawiera Centrum synchronizacji, B-AUTH-01, Smart Sync, kolejki, importer żywieniowy/treningowy i backupy. To dane syntetyczne i transporty testowe; nie oznacza to rzeczywistego testu odświeżenia tokena Google na telefonie. Nie modyfikowano rzeczywistych arkuszy ani planów.

## Zrzuty

Cztery zrzuty z Chromium, syntetyczny profil 390 CSS px: stan początkowy, zmiana gramatury i makro, zamiana produktu, ciemny motyw. Kontrola braku poziomego overflow: 320, 390 i 430 px. Nie są to zrzuty z fizycznego telefonu.

## Wydanie

ApplicationId pozostaje `io.github.kubanik21crypto.benger`. Minimalny poprzedni versionCode: **29188341** z podpisanego 1.0.28. Skrypt CI wymaga wyższego kodu i zachowuje OAuth/Picker w projekcie `481332161595`. Pierwszy przebieg Actions `47794397865` anulowano po doprecyzowaniu ograniczenia jednostek pickera, aby nie budować nieaktualnego wydania. Przebieg `47795310875` przeszedł Node i Chromium, ale został anulowany podczas kompilacji po domknięciu parsowania jednostek domowych w wyszukiwarce. Końcowy przebieg to `47796849980` na `0af2a1e`. Klucz Pickera wyłącznie z istniejącego sekretu Actions. Dotychczasowy mechanizm: niepodpisany ZIP CI, kontrola artefaktu, lokalny podpis istniejącym certyfikatem. Niepodpisany plik nie jest aktualizacją do instalacji.

Brak nowych uprawnień, kosztów, backendu, zmian RAW DATA, zmian backupu, merge do main i wdrożenia produkcyjnego.

Instrukcja oraz ograniczenia: [consumed-ingredients-b-food-01.md](consumed-ingredients-b-food-01.md).

## Zmienione pliki aplikacji i testów

- `.github/workflows/android.yml`
- `app-version.js`
- `app.js`
- `consumed-ingredients.browser.test.js`
- `consumed-ingredients.test.js`
- `meal-plan-ui.js`
- `meal-plan.browser.test.js`
- `package-lock.json`
- `package.json`
- `recipe-execution-ui.js`
- `recipe-execution.js`
- `recipe-ingredient-picker.js`
- `release.test.js`
- `scripts/android/build-unsigned-picker-apk.mjs`
- `scripts/android/sign-imported-apk.mjs`
- `scripts/android/verify-apk-build.mjs`
- `scripts/android/verify-apk-build.test.mjs`
- `style.css`
- `sw-assets.js`

## Końcowy artefakt i podpisanie

[Strona kompilacji i pobranie z sekcji Artifacts](https://github.com/kubanik21-crypto/Benger/actions/runs/47796849980).

- Nazwa: `Benger-UNSIGNED-1.0.29-0af2a1e3acf6ca95a9a09b43c0231081ee1af492`.
- Artifact ID: `16050263486`, rozmiar ZIP: **9 184 047 bajtów**.
- SHA-256 archiwum według GitHub Actions: `b7f78dad298585bb796f33b8a5e79ca0aac37118ec9d603a09b2f406f0eb1e0d`.
- Commit aplikacji: `0af2a1e3acf6ca95a9a09b43c0231081ee1af492`.
- Kompilacja weryfikuje versionName 1.0.29, versionCode większy od 29188341, applicationId i flagi OAuth/Picker. Nie jest to jeszcze podpisane APK.

Lokalny certyfikat istniejącego klucza został ponownie porównany z podpisanym APK 1.0.28: zgodny. Nie generowano nowego klucza. Końcowego APK nie można jeszcze podpisać, ponieważ normalne `gh run download` przekierowuje do magazynu artefaktów blokowanego przez zarządzaną politykę sieci środowiska (Forbidden). Nie obchodzono ograniczenia ani nie zmieniano konfiguracji środowiska.

Użytkownik może pobrać ZIP z sekcji Artifacts na stronie powyżej i dołączyć go w rozmowie. Następny krok: kontrola sumy ZIP/metadanych, podpis istniejącym kluczem, kontrola certyfikatu, wyrównania, tożsamości i wyższego versionCode konkretnego APK oraz porównanie jego zawartości z oryginalnym artefaktem. Dopiero wtedy plik będzie aktualizacją do instalacji. **Nie instalować UNSIGNED, nie odinstalowywać aplikacji.**

Brak fizycznego testu telefonu. Instrukcja odbioru znajduje się w drugim dokumencie. Raport i zrzuty nie zawierają danych rzeczywistego użytkownika.
