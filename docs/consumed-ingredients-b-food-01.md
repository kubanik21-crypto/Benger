# B-FOOD-01 — edycja składników spożytego posiłku

Baza audytu: `3892ab4`. Gałąź: `feature/local-sync-export`. Wersja testowa: **1.0.29**. Implementacja: `9bede0e`; przygotowanie wydania: `bb5d9bf`; końcowy kod kompilacji: `0af2a1e`.

## Zmiana zachowania

Dziennik → zapisany posiłek z przepisu → Rzeczywista porcja i składniki → **Edytuj składniki**. Edycja zaczyna się od ostatniego zapisanego `mealSnapshot`. Nie pobiera aktualnego przepisu, wariantu ani świeżych wartości istniejących składników z katalogu.

Wiersz zawiera nazwę, stan produktu, ilość z polskim separatorem, jednostkę, −5/+5 oraz ikony zamiany ↔ i usuwania × z etykietami dostępności. Podsumowanie kcal/B/T/W i różnica względem poprzedniego zapisu są aktualizowane na żywo. Ilość musi być dodatnia; zmniejszanie o 5 jest zablokowane, gdy dałoby wartość niedodatnią. Usuwanie ma osobną ikonę. Zapis nie wymaga dodatkowego potwierdzenia. Anuluj, Escape i zamknięcie przez nawigację porzucają kopię roboczą.

Zmienione składniki nie zmieniają automatycznie podanej wielkości całego posiłku ani historycznej wydajności przepisu. Nie sumujemy g i ml ani nie wyliczamy masy po gotowaniu. Późniejsze Zmień ilość skaluje już zmodyfikowany snapshot wraz z jego wartościami.

## Architektura

- `recipe-execution.js`: `editConsumedIngredients()` waliduje historyczny snapshot i przelicza kompletny nowy skład; `consumedMealMatchesPlan()` porównuje rzeczywiste składniki oraz pochodzenie; pomocnicze etykiety stanu i ostrożne aliasy prezentacyjne.
- `recipe-execution-ui.js`: osobny tryb istniejącego UI wykonania, `openConsumedIngredientEditor()`. Nie ma w nim zapisu do przepisu bazowego ani wariantu. Kopia robocza, walidacja, pojedynczy zapis, powrót fokusu i zamykanie pickera przy anulowaniu.
- `recipe-ingredient-picker.js`: istniejący picker produktów, opcjonalny tryb wymagający nowej ilości, jawny `massState`, bez przenoszenia gramatury zastępowanego produktu. Stary stan nie jest dziedziczony przez inny produkt. Usuwany jest nieaktualny opis ilości zastępowanego składnika; oryginalny tekst źródłowy pozostaje śladem pochodzenia.
- `app.js`: przycisk przy rzeczywistym składzie oraz zapis pod istniejącym ID przez `updateNutritionEntries()`. Przed zapisem ponowny odczyt i porównanie chronionego wpisu. Inne rekordy zachowane.
- `meal-plan-ui.js`: status uwzględnia składniki, ich ilości, wartości, jednostki i stan. Przy braku prawidłowego snapshotu: **Spożyty · zgodność z planem nieustalona**.
- `style.css`: kompaktowy dialog, przyciski dotykowe, widoczny zapis, jasny/ciemny motyw i małe ekrany.

Nie zmienia się `recipeId`, `recipeVersion`, nazwa/pochodzenie przepisu, wariant, `recipeYieldSnapshot`, ID wpisu, `createdAt`, data ani rodzaj posiłku. Zachowanie ID utrzymuje powiązanie z jadłospisem. Biblioteka przepisów, jadłospis, ich wersje i inne dni nie są zapisywane przez edytor.

## Jednostki, nieznane wartości, nazwy

Nowy produkt jest wybierany istniejącą wyszukiwarką i repozytorium. W tym trybie dostępne są tylko jednostki g/ml; nie zapisuje się przeliczników domowych do ustawień produktu. Dotyczy to także ilości rozpoznanej w tekście wyszukiwania: fraza z łyżkami nie omija wymogu rzeczywistej ilości w g/ml. Użytkownik podaje nową rzeczywistą ilość. Widoczny stan: surowy/suchy, ugotowany albo nieokreślony. Nie istnieje automatyczny przelicznik suche → ugotowane ani ml → g.

Brak makroskładnika nie staje się zerem. Niekompletne obliczenia nie pozwalają zapisać zmiany. Już istniejące, świadomie wyłączone z obliczeń składniki pozostają wyłączone i są tak oznaczane. Pustego składu nie można zapisać jako posiłku.

Krótkie polskie nazwy są jedynie prezentacją dla trzech dokładnych, jednoznacznych nazw USDA (suchy makaron oraz biały ryż suchy/ugotowany). Oryginalna nazwa jest nadal widoczna pod aliasem. Nie ma automatycznego tłumaczenia niejednoznacznych produktów; nazwa, ID i źródło w danych pozostają oryginalne.

## Trwałość i Smart Sync

Format `mealSnapshot` pozostaje v1, backup pozostaje v10; bez migracji i nowej bazy. Używane są obecne `copyDiaryEntry`, walidacja snapshotu, kalkulator makro i zapis całej listy Dziennika. Nieudany zapis nie zatwierdza kopii roboczej. Wpis zmieniony/usunięty podczas edycji blokuje zapis; nie ma cichego nadpisania.

Po udanym zapisie obecne zdarzenia Dziennika uruchamiają przeliczenie bilansu i trwałą kolejkę Smart Sync. Ten sam klucz Posiłki jest aktualizowany, również dla starszej daty. Nie zmieniono schematu RAW DATA, OAuth, źródeł Google, Centrum synchronizacji ani polityki odzyskiwania konta. Anulowanie i niezmieniony zapis nie emitują zmiany Dziennika. Wyszukiwanie może pobrać/cache'ować produkt wyłącznie po świadomym działaniu w pickerze; nie oznacza to zapisu spożycia ani synchronizacji RAW DATA.

Obecny magazyn Dziennika to localStorage: kontrola konfliktu ma istniejącą semantykę optymistyczną. Nie wprowadzamy ani nie deklarujemy pełnej transakcji pomiędzy równocześnie piszącymi kartami.

## Starsze wpisy

Bez `mealSnapshot` pozostaje Zmień ilość. Wyświetlamy informację o braku archiwalnego składu. Nie rekonstruujemy go z bieżącego przepisu. Opcjonalne ręczne odtwarzanie historycznego składu nie zostało dodane — nie jest konieczne do bezpiecznej obsługi starszych wpisów i rozszerzałoby zakres.

## Krótki odbiór na telefonie

1. Zrób backup obecnego Bengera. Instaluj podpisane APK jako Aktualizuj, bez odinstalowania. Nie instaluj UNSIGNED.
2. Otwórz zapisany posiłek z Rzeczywistą porcją i składnikami. Zmień jeden składnik, np. 80 → 100,5 g. Sprawdź bieżące makro i różnicę, potem zapisz.
3. Otwórz ponownie: powinno być 100,5 g. Zmień ilość i anuluj — zapisane wartości muszą pozostać bez zmian.
4. Przy rzeczywistej potrzebie zamiany makaronu na ryż wybierz konkretny produkt, wskaż stan i nową ilość. Dodaj/usuń składnik tylko zgodnie z rzeczywistym spożyciem.
5. Zmień wielkość całej porcji. Zmodyfikowany skład ma skalować się proporcjonalnie.
6. Sprawdź bilans, status zmiany względem jadłospisu i Centrum synchronizacji. Przy włączonym Smart Sync oczekuj aktualizacji istniejącego rekordu, bez drugiego wpisu.
7. Sprawdź zapis offline i późniejsze uzgodnienie po powrocie sieci. Nie zmieniaj planów ani przepisów bazowych na potrzeby odbioru.

Konflikty, błędy pamięci, brak makro i usunięcie przepisu bazowego sprawdzono syntetycznie; nie trzeba niszczyć rzeczywistych danych dla testu. Fizyczna instalacja i działanie prawdziwego Google SDK wymagają odbioru użytkownika. B-BP-01 poza zakresem.
