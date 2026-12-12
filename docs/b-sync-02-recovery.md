# B-SYNC-02 — trwała blokada RAW DATA

Gałąź `feature/local-sync-export`. Baza `f1892dd` / podpisany Benger 1.0.29. Poprawka `abf1373`; wydanie testowe **1.0.30**, commit przygotowania `5c38254`, końcowy kod kompilacji `239b2f0`.

## Przyczyna w kodzie

Dotychczasowe `recover()` potrafiło wyłącznie potwierdzić dokładny target poprzedniego zapisu. Gdy request nie został wykonany, odczyt zwracał poprzedni stan i zawsze kończył się `pending-operation`. Po kilku próbach trwała kolejka przechodziła w konflikt/pauzę. Ponowne „Sprawdź” nie mogło zakończyć tej operacji ani wznowić kolejki. Nie wprowadzamy resetu pending/baseline ani założenia, że kilka minut/godzin jest dowodem niewykonania requestu.

## Odzyskiwanie

Nowy przycisk **Odzyskaj synchronizację** znajduje się bezpośrednio w karcie Eksport danych Centrum synchronizacji i w istniejącym panelu RAW DATA. Naprawa nie tworzy nowego pliku Google, nie zmienia powiązania ani nie wymaga konfiguracji Cloud/OAuth/Picker.

1. Świeży pełny odczyt prywatnego, należącego do instalacji pliku. Jeśli dokładny target i identyfikator operacji są już widoczne, używamy dotychczasowego potwierdzenia, bez odtwarzania zapisu.
2. Jeżeli wynik nadal jest niepotwierdzony, natywnie powstaje trwały dziennik odcięcia, powiązany z kontem, profilem, urządzeniem, plikiem i konkretnym pending. Zawiera stare/nowe identyfikatory ośmiu zakładek i tymczasowe nazwy; nie zawiera tokenów ani kopii komórek.
3. Jedno atomowe `spreadsheets.batchUpdate`: przemianowanie starych zakładek, **serwerowe duplicateSheet**, przywracające te same osiem nazw pod nowymi ID, oraz usunięcie starych ID. Kopiowane są bieżące komórki na serwerze, nie lokalny snapshot. Po zakończeniu nadal istnieje ten sam plik i osiem tych samych nazw zakładek. Nie ma dodatkowych trwałych zakładek ani zmiany schematu RAW DATA.
4. Dotychczasowy zamknięty protokół zapisu dopuszczał tylko resize/updateCells pod starymi ID. Opóźniony request nie może wskazać nowych aktywnych zakładek. Jeśli poprzedni zapis wykonał się przed odcięciem, jego wynik zostaje skopiowany i może być rozpoznany. Jeśli po odcięciu nadal widać dokładny poprzedni stan, brak efektu jest dowiedziony, a spóźniony zapis nie może już zmienić aktywnych RAW DATA.
5. Świeży pełny odczyt, kontrola stanu oraz natywna weryfikacja dowodów. Tylko dokładny dawny target lub dokładna dawna baza pozwalają zakończyć pending. Inny stan pozostaje zablokowany i zachowany do analizy.

Nazwy i identyfikator **pliku** pozostają takie same. W gałęzi odcięcia zmieniają się wewnętrzne `sheetId`/`gid` zakładek; bezpośredni stary bookmark do konkretnego gid może przestać wskazywać zakładkę. Integracja Bengera odczytuje je po nazwach, więc nie wymaga ponownego wyboru pliku. Źródła żywieniowe i treningowe pozostają niezależne i nie są modyfikowane.

## Dowody i baseline

Po odcięciu JS normalizuje ID odczytanego stanu do starych ID i sprawdza istniejący `baseHash`/`targetHash`. Do native przekazuje dwa kanoniczne dowody w RAM: stan ze starymi ID i stan z aktualnymi ID. Native:

- sprawdza surowy SHA-256 dokładnych bajtów dowodu, aby nie zmieniać sposobu hashowania starego pending (różnice serializerów Java/JS, Unicode i liczb nie mogą być ignorowane);
- niezależnie porównuje zdekodowaną strukturę, typy i wartości obu dowodów ze świeżym pełnym odczytem; odrzuca m.in. zamianę null/0;
- sprawdza powiązanie konta/urządzenia/pliku/operacji, ticket, świeżą sygnaturę odczytu, inventory i native expectedValuesDigest dla targetu;
- dla potwierdzonego targetu przyjmuje jego inventory; dla dokładnej starej bazy zachowuje stare inventory i zmienia wyłącznie hash odniesienia wynikający z nowych ID;
- dopiero po dowodzie zapisuje zmiany baseline/pending/recovery wspólnie w istniejącym SharedPreferences. Nie usuwa baseline w ciemno.

Stan `not-applied` oznacza dowiedziony brak efektu w aktywnym RAW DATA oraz trwałe odcięcie przyszłego wpływu starego requestu. Sam snapshot nie jest audytem serwerowym, który dowodzi, czy ktoś wcześniej wykonał, a potem ręcznie odwrócił identyczne zmiany w Google. To nie jest potrzebne do bezpiecznego zamknięcia odciętej operacji.

## Przerwanie i restart

Dziennik odcięcia jest zatwierdzany przed POST. Ponowienie używa **tych samych** starych i nowych ID, nie generuje kolejnego zestawu. Taka operacja strukturalna jest co najwyżej jednokrotnie skuteczna: po pierwszym wykonaniu stare ID nie istnieją i nowy zestaw już istnieje, więc późniejsze identyczne żądanie nie może ponownie wykonać zmiany. Przed kolejnym żądaniem sprawdzamy, czy nowe zakładki już są aktywne.

Po zakończeniu wycofane ID pozostają w natywnej liście zabezpieczeń; następne naprawy nie mogą ich wylosować ponownie. Lista nie trafia do JS ani backupu. Ma ograniczony rozmiar i nie jest przycinana według wieku: wyczerpanie limitu oznacza bezpieczną odmowę, nie ponowne użycie ID.

Utrata odpowiedzi po odcięciu, nieudany zapis lokalnego potwierdzenia i restart procesu/telefonu nie wymagają kasowania danych. Nowy odczyt odtwarza etap z utrwalonego dziennika. Nie stosujemy porzucania operacji po upływie czasu. Nie rozluźniamy walidatora zwykłych zapisów, aby przyjmował arbitralny deleteSheet.

## Kolejka i zaległości

Pozostają istniejące klucze SharedPreferences i localStorage, format kolejki v1 i backupy do v10. Nie czyścimy intencji, source history ani danych Dziennika. Po dowiedzionym odzyskaniu może zostać zwolniona stara pauza weryfikacji. Zachowane są:

- stan włączenia automatyzacji i tożsamość konta;
- blokady po restore, błędzie trwałego zapisu i wyłączeniu automatyzacji natywnej;
- ochrona rollback, potwierdzeń usunięć i brakujących danych lokalnych;
- pełny zakres automatycznego uzgadniania, obejmujący zaległe dni, nie tylko dzisiaj.

Intencje są potwierdzane dopiero przez dotychczasowy skuteczny eksport. Naprawa bez efektu starego zapisu **nie** przesuwa czasu ostatniego zapisu. Wykryty target lub nowy skuteczny eksport aktualizuje potwierdzenie; sprawdzenie bez zmian pozostaje osobnym czasem. Pending, również nieprawidłowy/null w pamięci natywnej, wyklucza „Wszystkie dane aktualne”.

## Ograniczenia i diagnostyka

Tryb odcięcia wymaga prawidłowych ośmiu zarządzanych zakładek bez dodatkowych zakładek, wykresów, nazwanych zakresów i ochrony zakresów. Odmawiamy automatycznego przebudowania pliku, gdy mogłoby ono uszkodzić dodatkowe odwołania. Dodatkowe elementy nie są usuwane.

Rozbieżność zarówno z bazą, jak i targetem, uszkodzony dziennik, zmiana konta/operacji, odrzucenie przez Google, brak dostępu lub brak internetu nie powodują resetu. Komunikat podaje etap/przyczynę i zaleca pobranie backupu oraz skopiowanie **bezpiecznej diagnostyki** z Centrum. Diagnostyka zawiera flagę pending, etap odcięcia, ostatni wynik, bezpieczny kod błędu i czasy; bez identyfikatorów pliku/konta, surowych dowodów, tokenów i danych zdrowotnych. Nie udostępniamy przycisku „wymuś” ani instrukcji kasowania baseline/pending. Trudny stan wymaga analizy dowodów, a nie odinstalowania czy nowego arkusza.

Nie przeprowadzano testowych zapisów w rzeczywistym arkuszu użytkownika. Atomowość i odcięcie opierają się na kontrakcie Google Sheets batchUpdate i są sprawdzane niezależnymi modelami serwera oraz natywnymi testami protokołu, nie na rzeczywistym koncie Google.
