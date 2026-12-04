# B-UX-01 + B-AUTH-01 — Centrum synchronizacji

Baza: `22283a3`. Gałąź: `feature/local-sync-export`. Wydanie testowe: **1.0.28**.

## Siedem etapów

1. Testy pustej kolejki jadłospisu i pominiętego sygnału zależności.
2. Rejestr istniejących pojedynczych usług i blokady zasobów, bez drugich importerów.
3. Czysta projekcja statusów i kolejki decyzji, bez interpretacji tekstów komunikatów jako stanu biznesowego.
4. Zbiorcza sekwencja Autoryzacja → Przepisy → Jadłospis → Treningi → Eksport, częściowe powodzenie i limit oczekiwania.
5. Cztery kompaktowe karty, warunkowa uwaga, skróty, zwijane działania i ustawienia. Ostrzeżenie B-AUTH-01 dostępne poza Centrum.
6. Ograniczona lokalna historia i kopiowanie diagnostyki z whitelisty.
7. Regresja hosta, Androida, zrzuty stanów i przygotowanie wspólnego wydania z istniejącą konfiguracją Pickera.

## Architektura i bezpieczeństwo

`sync-center-runtime.js` jest rejestrem i magistralą aktualizacji, nie drugim silnikiem danych. Moduły rejestrują już istniejące instancje usług. Centrum korzysta z tych samych metod co dotychczasowe przyciski i harmonogramy.

`sync-center-model.js` projektuje osobno autoryzację, konfigurację/dostęp źródła, lokalne plany, potwierdzoną aktualność, decyzje, kolejkę eksportu, trwające operacje i błędy. Offline, pauza eksportu i nierozstrzygnięte decyzje wykluczają globalne Wszystkie dane aktualne. Dziennik, Więcej i Centrum korzystają z tej samej projekcji. Samo połączenie Google ani lokalny plan nie oznaczają zgodności z arkuszem.

Agregator jest w RAM. Rejestry i treści nadal należą do obecnych usług: IndexedDB dla lokalnych planów/definicji, istniejące localStorage dla ustawień i kolejki, natywne SharedPreferences dla trzech powiązań oraz polityki B-AUTH-01. Bez zmian backupu v10, namespace, stabilnych identyfikatorów i historii wykonania.

Blokada food jest wspólna dla przepisów i jadłospisu. Treningi i RAW DATA mają niezależne blokady. Nie utrzymujemy globalnej transakcji przez wszystkie moduły. Zapisy zwykłych wpisów dziennika pozostają dostępne.

## Przepisy → jadłospis

Sukces transakcji przepisów emituje jedno zdarzenie o rzeczywistej zmianie biblioteki, również po imporcie z pliku i zatwierdzeniu aktualizacji. No-op nie emituje zmiany. Sygnały podczas odczytu jadłospisu są zapamiętywane i grupowane. Po zakończeniu bieżącej operacji następuje jedno zaległe uzgodnienie; kolejne wymaga nowej zmiany biblioteki.

W zbiorczym przebiegu ponowienie pozostaje odłożone, aby etap jadłospisu nastąpił po przepisach. Jeśli etap nie został wykonany, zachowany sygnał wraca po zakończeniu przebiegu. Odłożone żądania zajętego adaptera czekają na zwolnienie, bez sekundowej pętli odczytów.

Wyłączony import automatyczny nadal oznacza tylko sprawdzenie/podgląd. Sam import przepisu nie upoważnia do zastosowania jadłospisu. Pusta kolejka nie generuje informacji o wymaganym podglądzie.

## Synchronizuj wszystko

Jedna aktywna obietnica obsługuje wielokrotne kliknięcia. Wywołania nie włączają automatyzacji. Przy wyłączonej automatyzacji eksport przygotowuje podgląd zamiast zapisu. Konflikty, chronione usunięcia, wycofania i wymagane potwierdzenia pozostają w obecnych mechanizmach.

Etap ma limit 90 sekund. Jego przekroczenie oznacza niepotwierdzony wynik, nie pewne niepowodzenie czy rollback. Sygnał przerwania i generacja konta są sprawdzane przed późnym rozpoczęciem zapisu. Blokada zasobu nie jest siłowo zdejmowana przed rzeczywistym zakończeniem operacji. Niezależne zasoby mogą być obsłużone dalej; zajęte źródło żywieniowe nie zatrzymuje bezterminowo RAW DATA.

Zapis już rozpoczęty pozostaje pod kontrolą istniejącej transakcji albo natywnego pending/receipt. Nie wykonujemy ślepego ponowienia POST ani cofania poprawnych wcześniejszych etapów. Zmiana konta przerywa kolejne etapy. Ukrycie aplikacji i brak internetu przerywają zamiar zbiorczy. Bez WorkManagera.

## Statusy, wersje i decyzje

Decyzje wynikają z podglądów usług: konflikt produktu, aktualizacja przepisu, brak wymaganej wersji przepisu, aktualizacja jadłospisu, konflikt treningowy i podgląd eksportu. Import i zamknięcie podglądu aktualizują projekcję.

Przestarzałe liczniki po restarcie nie są prezentowane jako potwierdzone. Podglądy źródłowe tracą ważność po zmianie kontekstu autoryzacji. Historyczne lokalne plany pozostają dostępne. Wersja otrzymanego bloku treningowego jest oddzielona od wersji zastosowanych jednostek. Wersja schematu nie jest przedstawiana jako wersja pakietu przepisów.

## Historia i diagnostyka

Klucz sync-history:v1 w istniejącym magazynie meta IndexedDB. Maksymalnie 200 zdarzeń i 30 dni widocznej historii, z przycinaniem przy dopisywaniu. Historia nie steruje ponowieniami i nie zastępuje kolejki, receipt ani baseline. Nie rozszerza backupu.

Whitelistę stanowią: czas, moduł, wynik/rodzaj operacji, liczba zmian albo null, bezpieczny kod błędu i potrzebne działanie. Rejestrujemy rzeczywiste sprawdzenia, importy, zapisy i niepowodzenia, nie renderowanie ani lokalne odczyty statusu. Świadome odłączenie jest odróżniane od awarii autoryzacji.

Diagnostyka nie kopiuje konta/e-maila, ID arkuszy, hashy publikacji, treści przepisów, pomiarów, notatek, tokenów ani odpowiedzi Google. Zawiera stan modułów, czasy, liczbę decyzji i bezpieczną historię. Przy niedostępnym schowku udostępnia zaznaczony tekst do ręcznego skopiowania.

## B-AUTH-01

Zachowano istniejący sterownik i natywny Google SDK. Centrum nie dodaje drugiego odzyskiwania konta. Tokeny pozostają w RAM. Świadome odłączenie nie jest cofane automatycznie.

Pierwsze połączenie po aktualizacji z 1.0.27 może wymagać wyboru konta: stare wydanie nie utrwalało tej tożsamości. Wybierz wcześniej używane konto. Trzy dotychczasowe powiązania pozostają w pamięci aplikacji; nie zmieniaj ich ani nie twórz nowych arkuszy dla testu.

Rzeczywisty SDK, force-stop i restart telefonu wymagają odbioru na urządzeniu. Testy JVM i transportu symulowanego nie potwierdzają działania rzeczywistej usługi Google.

Raport: [sync-center-test-report.md](sync-center-test-report.md). Odbiór: [sync-center-phone-acceptance.md](sync-center-phone-acceptance.md). Porównanie wyglądu: [sync-center-visual-comparison.md](sync-center-visual-comparison.md).
