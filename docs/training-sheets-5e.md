# Etap 5E — automatyczny import planów treningowych

## Obsługa na Androidzie

Więcej → Plany treningowe → Ustawienia zaawansowane → „Automatycznie sprawdzaj i importuj bezpieczne przyszłe plany”. Domyślnie wyłączone; dotychczasowe powiązanie źródła wystarcza. Bez nowego wyboru w Pickerze, uprawnień, usług ani konfiguracji Google Cloud. Wyłączenie działa również podczas pobierania. Ręczne „Sprawdź aktualizacje” pozostaje dostępne niezależnie od zgody.

Główny panel pokazuje status, ostatnie sprawdzenie i oczekujące aktualizacje. Źródło, odłączanie, import lokalnego JSON, katalog oraz szczegóły techniczne są w ustawieniach zaawansowanych. PWA zachowuje import pliku bez kontrolek Google.

## Zegar i błędy

Jeden timer podczas aktywnego procesu. Przy starcie i powrocie sprawdzenie następuje, jeśli od ostatniej próby minęło 30 minut (lub upłynął backoff). Powrót wcześniej nie wykonuje odczytu sieciowego. Ręczny przycisk pomija odstęp. Zachowano istniejący model OAuth: token jest tylko w pamięci natywnej. Po zamknięciu procesu może być wymagane ponowne połączenie konta; automat czeka na dostępną sesję i nie loguje użytkownika samodzielnie. Równoczesne żądania współdzielą jedną operację.

Błędy przejściowe: 1, 2, 4, 8, 16, następnie 30 minut. Limit Google lub pakiet odrzucony przez walidator po odczycie: 30 minut. Błędy samego odczytu podlegają powyższemu narastającemu odstępowi. Brak autoryzacji/uprawnień czeka na działanie użytkownika. Znany brak internetu nie uruchamia timera ponowień. Zmiana konta albo źródła wymaga ponownego włączenia. Przywracanie backupu wyłącza automatykę. Nie ma WorkManagera ani zadań po zamknięciu procesu. Ukrycie/pauza blokuje zatwierdzanie pobranego w międzyczasie planu.

## Bezpieczne zatwierdzanie

`training-plan-auto-policy.js` ocenia wynik istniejącego uzgadniania base/local/remote. Automatycznie stosowane są wyłącznie dodania i aktualizacje przyszłych jednostek, bez lokalnych zmian, konfliktów i wycofań. Data sprzed przeniesienia również musi być przyszła. Nie można przesunąć dzisiejszej jednostki do przyszłości i ominąć potwierdzenia. Niezgodna strefa czasowa wymaga decyzji człowieka.

Zachowano atomowość całego bloku: choćby jedna niebezpieczna zmiana wstrzymuje cały blok do podglądu. Nie realizujemy częściowego automatycznego zatwierdzania. Wersja odebrana/zastosowana i ochrona historii pozostają w istniejącym modelu 5B. Zmiana metadanych bloku obejmującego dzisiejsze lub wcześniejsze jednostki również wstrzymuje automatykę.

Repozytorium ponownie sprawdza rewizję, datę, politykę i ważność zgody wewnątrz transakcji IndexedDB. Oddzielne pamięci podglądu ręcznego i automatycznego zapobiegają unieważnieniu otwartego pliku przez automat. Otwarte okno podglądu wstrzymuje sprawdzanie i zatwierdzanie. Identyczny pakiet nie uruchamia zapisu importu. Plany nie tworzą wykonanych sesji, serii, kalorii ani danych RAW DATA.

## Odczyty i pamięć podręczna

Android pobiera serwerową `Drive files.version` dla powiązanego pliku. Dowód wersji jest hashem identyfikatora źródła i wersji; ponowny odczyt wersji chroni przed zmianą w czasie żądania. Dopiero identyczny dowód i istniejąca zweryfikowana pamięć tego samego konta/źródła/powiązania pozwalają ominąć Sheets. Nie polegamy na samym manifeście publikacji. Brak poprawnej wersji Drive powoduje pełny odczyt.

Pełny odczyt zachowuje wszystkie zabezpieczenia 5D: nagłówki, READY, limity, kompletność, raw SHA-256, kontrakt i ponowną kontrolę źródła. Cache JSON i podglądu jest wyłącznie w pamięci procesu. Nie zostaje umieszczony w localStorage ani backupie. Zmieniony lokalny stan powoduje ponowne uzgodnienie oczekującego pakietu; już uzgodniony, niezmieniony pakiet nie wymaga ponownego czytania historii treningów. Ręczne sprawdzenie zawsze przygotowuje świeży podgląd.

Ustawienia `*.training-sheets-auto.v1` zawierają wyłącznie zgodę, tożsamość powiązania, terminy, licznik i kod błędu. Nie ma tokenów ani treści planów. Uszkodzony odczyt wyłącza automatykę; nieudany zapis ustawień wstrzymuje ją i próbuje usunąć wyłącznie własną zgodę. Backup v10, RAW DATA i dwa pozostałe powiązania pozostają niezależne.

## Przewidywane wywołania Google API

Przy znanej szerokości arkusza pełny odczyt: 2 × Drive + 2 × metadane Sheets + N odczytów fragmentów (po 25 w partii), czyli zwykle 5 GET. Niezmieniona publikacja: 2 × Drive, 0 × Sheets. Pierwsze odczytanie starego powiązania może potrzebować dodatkowego odczytu metadanych szerokości. Lokalne `getStatus` nie wywołuje Google API.

Przykład: 2 godziny aktywnego procesu, cztery sprawdzenia, jeden pełny odczyt — około **11 GET dziennie**. Osiem godzin, 16 sprawdzeń — około **35 GET**. Zamknięcie procesu usuwa cache i kolejne otwarcie wymaga pełnego odczytu, jeśli sprawdzenie jest już należne. Dodatkowe ręczne żądania, zmienione publikacje i błędy zwiększają wynik. Bez `Drive.version` każde należne sprawdzenie czyta pełne źródło. Automat nie wykonuje zapisów Google.

## Odbiór bez zmiany grudniowego planu

1. W istniejącej aplikacji pobierz backup v10. Zainstaluj podpisaną aktualizację, bez odinstalowywania. Nie instaluj artefaktu UNSIGNED.
2. Sprawdź zachowanie trzech powiązań, lokalnych danych i domyślnie wyłączonego przełącznika treningowego.
3. Ręcznie sprawdź istniejącą publikację. Oczekiwane: „Plan aktualny”, bez nowych jednostek i wykonania.
4. Włącz automatykę w rozwijanych ustawieniach. Poczekaj na pierwsze sprawdzenie. Powrót przed 30 minutami nie powinien wywołać kolejnego ani powodować migania statusu.
5. W trybie samolotowym korzystaj z zapisanych planów; po odzyskaniu sieci możliwe jest należne sprawdzenie. Wyłącz przełącznik i sprawdź brak dalszych automatycznych prób.
6. Rzeczywiste przyszłe aktualizacje będą oceniane podczas grudniowych treningów. Nie zmieniaj zaakceptowanego planu dla testów. Scenariusze zmian, wycofań, dzisiejszych jednostek i konfliktów pokrywają testy syntetyczne.

Ograniczenia: bez fizycznego testu nowej wersji na telefonie i bez testowania realnych zmian Google. BUG-02 Phone Link pozostaje osobny. Automatyzacja nie działa na PWA ani po zamknięciu aplikacji. Nie zmieniono kontraktu publikowania dla czatu Treningi.
