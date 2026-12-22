# BUG-WIDGET-01 — kompaktowy widżet Androida

Gałąź `feature/local-sync-export`. Poprawka dotyczy prezentacji natywnego widżetu. Bez zmian bazy, modelu danych, kalkulacji, importów, eksportów, autoryzacji lub harmonogramów synchronizacji.

## Przyczyna

Provider wymagał minHeight=380 dp i minResizeHeight=220 dp. resizeMode już pozwalał na oba kierunki, ale minima uniemożliwiały dalsze zmniejszenie. Brakowało wskazania targetCellHeight/Width. Gdy mecz był wyłączony, zwykła pionowa zawartość nie wypełniała narzuconych 380 dp. Włączony mecz dodatkowo rozciągał obraz boiska przez layout_weight. Stary kompakt ukrywał cel, pasek postępu i trening oraz część informacji meczowych.

## Zmiana

| Właściwość | Przed | Po |
|---|---|---|
| minWidth / minHeight | 250 / 380 dp | 294 / 146 dp |
| minResizeWidth / minResizeHeight | 220 / 220 dp | 220 / 110 dp |
| targetCellWidth / targetCellHeight | brak | 4 / 2 |
| resizeMode | horizontal + vertical | bez zmian |
| updatePeriodMillis | 1800000 | bez zmian |
| Zawartość | część informacji ukryta lub skrócona | wszystkie dane, naturalna wysokość tekstu, przewijanie |
| Obraz boiska | w dużym widżecie wypełniał wolną wysokość | stałe 48 lub 80 dp, fitCenter |

Docelowo 4×2; można rozszerzyć do 5×2 zależnie od siatki launchera. Android 12+ uwzględnia targetCell*, starsze wersje korzystają z progów dp. Ostateczne przypisanie pól zależy od launchera i jego marginesów. Poprawka nie przesuwa samodzielnie elementów ekranu głównego.

Przy małej wysokości, długim tytule lub dużej czcionce treść jest **przewijana pionowo**. Nie udajemy, że komplet danych z opcjonalnym meczem zmieści się jednocześnie w dwóch rzędach przy każdej skali czcionki. Nie ma ellipsize, limitów linii ani ukrywania celu/treningu. Czcionki pozostają w sp, bez globalnego skalowania DPI. Szeroki niski widżet dzieli kalorie i trening na kolumny; węższy lub z dużą czcionką układa je pionowo. Przy powiększeniu rośnie obszar widoku, a nie wysokość tekstu lub grafiki.

Cztery istniejące przyciski (+ Posiłek, + Waga, ▶, ↻) są w stałym dolnym pasku, poza przewijaną treścią. Data nadal otwiera aplikację, trening otwiera dotychczasową ścieżkę, panel meczu otwiera istniejące zasady.

## Implementacja i bezpieczeństwo

Android RemoteViews nie obsługuje zwykłego ScrollView. Użyto wspieranego ListView z jednym wierszem zawierającym dotychczasowe dane. `BengerWidgetContentService` wyłącznie czyta istniejący prywatny cache i tworzy widok; nie wykonuje sieci, zapisów ani zadań cyklicznych. Nie jest backendem. Jest nieeksportowana i chroniona systemowym BIND_REMOTEVIEWS — brak nowego uses-permission i brak nowego uprawnienia użytkownika/OAuth.

Adapter ma osobny identyfikator dla każdego widgetId. Akcje w kolekcji korzystają z wymaganego przez Androida mutable PendingIntent template z ustalonym komponentem, pakietem i akcją; fill-in przenosi istniejący whitelisted widgetAction. Zewnętrzny komponent nie może zostać podstawiony. Dolne przyciski zachowują dotychczasowe immutable PendingIntents. Nie ma nowych akcji zmieniających dane. Stan klatek animacji pozostaje ulotny i jest czyszczony po aktualizacji/usunięciu widżetów.

Zachowano cache v1, walidację, daty, obliczenia oraz dotychczasowe 30-minutowe odświeżanie natywne. Zmiana rozmiaru odświeża wyłącznie prezentację. NotifyDataSetChanged dotyczy lokalnego adaptera UI, a nie Google Sheets/JS synchronizacji. Odtwarzanie rzutu zachowuje dotychczasową liczbę i tempo klatek.

## Testy

- Node: 2018/2018, w tym zachowanie wszystkich pól w obu układach, brak obcinania tekstu w XML, rozmiary i stała częstotliwość aktualizacji.
- Lokalne Android JVM: 89/89 (polityka rozmiarów/orientacji i skal czcionki oraz dotychczasowe testy).
- Lokalne assembleDebug, assembleDebugAndroidTest i lintDebug zakończone powodzeniem.
- Zestaw rzeczywistego pomiaru Android Views: 6 rozmiarów × 4 fontScale (1.0, 1.15, 1.3, 2.0) × mecz włączony/wyłączony = 48 scenariuszy. Sprawdza granice przycisków, brak ellipsis, widoczność danych, przewijanie do końca i limit wysokości boiska.
- Ten sam zestaw jest przygotowany jako instrumentation test oraz jako opcjonalny test Robolectric Android 35. Lokalny mirror Mavena zablokował pobranie runtime Robolectric (403), dlatego symulacja ma osobny job CI. Zależność jest tylko testowa i tylko przy `-PbengerWidgetRenderTests=true`; nie trafia do APK i nie obciąża zwykłych testów/buildów.
- Symulowany Android 35: **48/48**, potwierdzone w [CI 51051615378](https://github.com/kubanik21-crypto/Benger/actions/runs/51051615378). Pierwsze uruchomienia kontroli CI miały błędną bramkę uruchomienia/nazwę raportu; poprawiono konfigurację, nie osłabiano asercji.
- Pełna regresja Chromium oraz release build i lint: job `recipe-picker-test` zakończony powodzeniem w [CI 51049837459](https://github.com/kubanik21-crypto/Benger/actions/runs/51049837459). Osobny job renderowania w tym starszym runie zgłosił błąd ścieżki raportu, naprawiony i zweryfikowany w nowszym runie powyżej.
- Fizycznego Samsunga/One UI nie testowano w środowisku. Instrumentation test skompilowano, ale nie uruchomiono na urządzeniu.

## Odbiór One UI

1. Zainstaluj podpisaną aktualizację na obecnym Bengerze, bez odinstalowania aplikacji. Istniejący widżet może zachować wcześniej przydzielony duży obszar.
2. Przytrzymaj widżet i przeciągnij dolny uchwyt do dwóch rzędów. Sprawdź szerokość 4 oraz 5 pól, jeżeli siatka to umożliwia. Nie czyść danych launchera ani Bengera.
3. Porównaj datę/dzień, kcal, cel, postęp, trening i datę aktualizacji z aplikacją. Przy włączonej koszykówce sprawdź wynik, podpis, dni tygodnia i boisko.
4. Zwiększ czcionkę systemową: przewiń wszystkie dane do końca, sprawdź czytelność i cztery przyciski. Zwiększ i zmniejsz rozmiar; obraz nie powinien się pionowo rozciągać. Sprawdź również obrót i drugi widżet o innym rozmiarze.
5. Sprawdź skróty bez zapisywania fikcyjnych danych: formularze można anulować. Odświeżenie nadal korzysta z istniejącego mechanizmu; nie wymaga konfiguracji Google.
6. Jeśli One UI po aktualizacji nadal stosuje stare limity, usuń i dodaj ponownie **sam widżet**. To nie jest odinstalowanie aplikacji i nie usuwa jej historii.

## Wersja testowa i artefakt

- Benger **1.0.33**, applicationId `io.github.kubanik21crypto.benger` bez zmian.
- Implementacja widżetu: `0dc8bee`; źródło zbudowanego APK: `86394fdfdccd072de5f2d5cdc6472c6340f7deba`.
- Kolejne poprawki dotyczą wyłącznie uruchamiania/raportowania testów CI; kod aplikacji jest identyczny z artefaktem.
- Artefakt `Benger-UNSIGNED-1.0.33-86394fdfdccd072de5f2d5cdc6472c6340f7deba` jest dostępny w sekcji Artifacts powyższego runu kompilacji.
- SHA-256 archiwum ZIP według GitHub Actions: `7ac8e4eca8b1b284929630b9a08a347cf7f0537b2256ce45c61c61794d3fd6e0`.
- Jest to **niepodpisany** APK — nie należy go instalować. Pobieranie artefaktu do środowiska zostało zablokowane przez serwer artefaktów (Forbidden). Po dostarczeniu ZIP można zweryfikować jego integralność i podpisać istniejącym kluczem offline, bez tworzenia nowej tożsamości aplikacji.
- Skrypt podpisywania wymaga istniejącego certyfikatu oraz versionCode wyższego niż 30616250 (wersja 1.0.32); zachowuje dotychczasową konfigurację OAuth i Picker. Zgodność podpisu gotowego APK wymaga końcowej weryfikacji po podpisaniu.
- Bez merge do main i bez wdrożenia produkcyjnego.
