# Performance & Simplification + SYNC-SIMPLIFY-01

Punkt odniesienia: 1.0.31, `e1f3434`. Gałąź: `feature/local-sync-export`. Jedna wspólna aktualizacja testowa; brak zmian w produkcji i rzeczywistych arkuszach.

## Audyt i rozdzielenie odpowiedzialności

| Proces | Stan przed | Stan po / powód |
|---|---|---|
| Przepisy `recipe-sheets-import.js` | Starcie, pageshow, native-resume, online, widoczność, auth; interwał 30 min niezależny od auto=false | Wyłącznie przycisk / ręczny batch. Brak timerów i nasłuchów lifecycle. Nowe przepisy również wymagają podglądu/akceptacji |
| Jadłospis `meal-plan-import.js` | Ten sam scheduler + retry z backoff + ponowienia po zmianie przepisów | Wyłącznie ręcznie. Zmiana przepisów unieważnia aktualność, grupuje lokalne powiadomienie, nie pobiera Google. Zmiana podczas odczytu pozostawia stan niezweryfikowany aż do następnego ręcznego sprawdzenia |
| Treningi `training-sheets-auto.js` | Interwał 30 min, wznowienie, online, retry i zgoda przypięta do źródła | Kontroler ręczny, bez schedulerów; dawna zgoda enabled=true zostaje wyłączona, znaczniki diagnostyczne zachowane. Odczyt lokalnego statusu przy inicjalizacji i zmianie konta pozostaje |
| RAW DATA `sheets-auto.js` | Trwała kolejka, debounce 1500 ms po zmianie, sprawdzenie awaryjne co 60 s, start/wznowienie/autoryzacja | **Bez zmian i bez wyłączania**. Brak pracy przy czystej kolejce; aktywność lifecycle konieczna do odzyskiwania zaległości. Wyłączenie zatrzymałoby raportowanie pomiędzy ręcznymi kliknięciami — nie zrobiono tego |
| Ręczny batch | Autoryzacja → przepisy → jadłospis → treningi → eksport; timeout etapu | Zachowany, dodatkowa blokada wspólnego runtime między różnymi instancjami kontrolera. Błąd importu nie blokuje eksportu; zachowane decyzje i blokady zasobów |
| Autoryzacja | Google SDK recovery, lokalny status, odświeżanie upływu sesji | Bez zmian. Tokeny nadal wyłącznie w RAM natywnym. Nie wyłączono B-AUTH-01 |
| Widżet | Historia i mecz liczone przed sprawdzeniem obecności widżetu; wymuszony refresh przy eksporcie/wznowieniu | Bez widżetu i przy koszykówce off brak odczytów źródeł przez moduł. Subskrypcje danych tylko dla aktywnego modułu; debounce 800 ms; flush czeka na zapis, nie wymusza czystych obliczeń |
| Koszykówka | Każdy widget sync uruchamia advance i renderuje historię 8 tygodni | Domyślnie off; świadome włączenie w Ustawienia → Widżet → Ustawienia widżetu i koszykówki. Historia zachowana. Brak advance, tabel, podglądów i animacji przy off |
| Timer treningu | setInterval 1 s przez cały czas działania aplikacji | Pojedynczy timeout wyłącznie na widocznej zakładce Trening z aktywną sesją/timerem. Wznowienie liczy czas z zapisanych timestampów; nie zmienia zapisów ani alarmów |
| Dashboard | Również zwinięte wykresy budowane po zmianach; serie synchronicznych zdarzeń rozpoczynały powtarzalne odczyty | Wykresy i rozbudowany raport na żądanie po rozwinięciu; grupowanie synchronicznych sygnałów odświeżenia |
| Historia żywienia | Każdy render dziennika budował wszystkie dni w ukrytej historii | Render na wejściu w Historię, po 50 dni z przyciskiem wcześniejszych. Wszystkie dane dostępne; bez zapisów i usuwania |
| Centrum synchronizacji | Każda publikacja identycznego stanu przebudowywała wszystkie karty/decisions | Deduplikacja projekcji widoku; zmiana dat, błędów i kolejki nadal publikuje stan. Historia rejestruje istotne operacje, nie render |
| Powiadomienia i przypomnienia | Reconcile na zmianach danych i lifecycle | Zachowane — wymagane dla przypomnień i trwałości timerów Androida |
| PWA/APK updates | Istniejący service worker / dystrybucja APK | Bez zmian, nie dotyczą aktualizacji danych |
| Garmin → Sheets | Zewnętrzny przepływ | Nietknięty |

## Dowody i pomiary

Artefakty pomiarów: `docs/performance/`. Dane wyłącznie syntetyczne. Reprodukcja: `node scripts/performance-sync-benchmark.mjs`, `node scripts/performance-browser-benchmark.mjs`. Archiwalne schedulery w `fixtures/performance-1.0.31/` są wyłącznie bazą porównania/testów; nie należą do whitelisty publicznych plików i nie trafiają do APK/PWA.

| Identyczny scenariusz | Przed | Po |
|---|---:|---:|
| Przepisy: 8 h aktywności, 12 wznowień generujących native-resume/pageshow/visibility + 16 ticków interwału | 53 zlecenia odczytu źródła | 0 |
| Scheduler przepisów: interwały / lifecycle listeners | 1 / 5 | 0 / 0 |
| Treningi: 8 h aktywności, włączona dawna automatyzacja | 17 odczytów transportu, 1 payload, 35 zapisów preferencji | 0 odczytów transportu, 0 payloadów, 0 zapisów preferencji |
| Treningi: lokalne wywołania statusu (nie Google HTTP) | 71 | 1 |
| Centrum: 50 identycznych aktualizacji statusu, Chromium | 1350 mutacji DOM | 24 przy pierwszej zmianie; 0 przy już ustalonym stanie |
| Historia: 400 dni, wejście na ekran | 400 przycisków dni | 50, wszystkie 400 dostępne przez kolejne strony |

Zlecenie transportu nie jest pojedynczym Google API requestem. Natywny odczyt przepisów/jadłospisu zwykle obejmuje 1 Drive GET + 2 metadane Sheets + ceil(fragmenty/25) payload GET; źródło treningowe ma dodatkowe potwierdzenia rewizji Drive. Po zmianie **samoczynne odczyty/importy tych trzech źródeł = 0** niezależnie od liczby wznowień. Ręczne odczyty zachowują dotychczasowe sprawdzanie integralności. Eksport nadal generuje zapytania potrzebne do uzgodnienia rzeczywistych zmian; zależą od danych, błędów i liczby zapisów. Brak obietnicy stałej liczby zapytań całej aplikacji.

Pomiar 50 aktualizacji obejmował również celowe oczekiwanie 50 ms, dlatego czasu 54/53 ms nie traktujemy jako miary przyspieszenia CPU. Redukcja DOM i liczby operacji jest potwierdzona, poprawa FPS/zużycia energii na fizycznym Androidzie pozostaje do odbioru.

## Trwałość i zachowane zabezpieczenia

Brak zmian modeli, backupu v10, formatu RAW DATA, OAuth, źródeł i kontraktów publikacji. Nie naruszono istniejących pending-operation/baseline ani mechanizmu odzyskiwania B-SYNC-02. Nie odroczono zapisów posiłków/serii ani nie dopisano cache rzeczywistych danych. Plan nadal nie jest spożyciem/wykonaniem. Importy lokalnych JSON i potwierdzane podglądy pozostają dostępne. Historyczne flagi auto mogą pozostać w danych backupu ze względu na zgodność; nowe kontrolery nie uruchamiają na ich podstawie automatyzacji. Żadne ustawienie eksportu RAW DATA nie jest migrowane/wyłączane.

Nowa preferencja lokalna widżetu dotyczy jedynie obliczeń i widoczności. Wyłączenie czyści wyłącznie odtwarzalny natywny cache widżetu, nie historię. Android nadal może odświeżać własny RemoteViews co 30 minut z cache; nie uruchamia to JavaScript ani Google API. Animacja areny była już uruchamiana wyłącznie ręcznie; jej odtwarzacz i zatrzymywanie po zamknięciu pozostają bez zmian.

## Ograniczenia i ryzyka

- Nowe plany i przepisy nie pojawią się same. Naciśnij „Synchronizuj wszystko”, a następnie zaakceptuj wymagane podglądy. Brak fałszywego komunikatu aktualności przed weryfikacją.
- Przy nierozwiniętych wykresach brak ukrytych SVG jest zamierzony; rozwinięcie odczytuje aktualne dane.
- Treningi wciąż korzystają z dotychczasowych atomowych snapshotów. Nie przebudowano modelu zapisu pełnej historii, aby nie ryzykować jej trwałości.
- Nie wykonano profilowania procesów ani pomiarów GPU/FPS, GC, RAM i energii na fizycznym telefonie. Nie ma połączenia ADB do urządzenia użytkownika. Brak podstaw do deklarowania usunięcia wszystkich zacięć.
- Kontrolne APK bez właściwego Picker sekretu nie są dystrybuowane. Pełny testowy artefakt powstaje dotychczasowym CI, podpis wymaga dotychczasowego certyfikatu.

## Odbiór telefonu

1. Wykonaj dotychczasowy backup; aktualizuj APK bez odinstalowania. Sprawdź historie, oba źródła importu i RAW DATA oraz stan konta.
2. Nie zmieniaj źródłowych planów testowo. Przełącz Dziennik/Trening/Przepisy/Progres 20 razy, przewiń Historię, wczytaj wcześniejsze dni. Porównaj z 1.0.31 przy tych samych danych i ustawieniach telefonu.
3. Dodaj/edytuj rzeczywisty posiłek i składniki, sprawdź kcal/B/T/W. Zapisz serię, skoryguj ją; sprawdź po restarcie i offline. Weryfikuj własne rzeczywiste wpisy — nie tworzyć fikcyjnej historii dla testu.
4. Po starcie/wznowieniu nie powinny migać statusy importów ani pojawiać się pobrane pakiety. Uruchom „Synchronizuj wszystko” dwa razy: jeden batch, czytelne wyniki i brak duplikatów.
5. Upewnij się, że rzeczywiste zmiany nadal są automatycznie eksportowane według wcześniej włączonych ustawień. Brak autoryzacji/internetu zachowuje kolejkę. Po odzyskaniu połączenia uzgodnij zaległości; nie resetuj pending-operation.
6. Koszykówka jest off. Sprawdź bez widżetu lub z wyłączonymi aktualizacjami widżetu; opcjonalnie włącz oba moduły w ustawieniach i sprawdź ponownie.
7. Sprawdź backup/restore na instalacji testowej lub wyłącznie z poprawnym zachowanym backupem; nie wykonuj niepotrzebnego replace produkcyjnej historii na potrzeby odbioru.
