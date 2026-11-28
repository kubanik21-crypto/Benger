# Etap 5D — publikowanie planów treningowych w Google Sheets

Importer planów pozostaje `benger.training-plan` v1. Ten dokument opisuje wyłącznie transport. Pełna semantyka: [training-plan-import-spec.md](training-plan-import-spec.md), [schemat](training-plan-import.schema.json), [importer lokalny](training-plan-import-5b.md).

## Skoroszyt i dostęp

Utwórz prywatny skoroszyt **Benger – Training Plans**, a w nim zakładkę **BENGER_TRAINING_PLANS**. Nie publikuj do internetu. Nie dodawaj tej zakładki do RAW DATA ani skoroszytu żywieniowego. Benger nie tworzy skoroszytu, nie modyfikuje jego komórek i nie zmienia udostępniania. ChatGPT/publikujący musi dysponować uprawnieniem edycji, a użytkownik wybiera gotowy plik w obecnym Google Picker.

W aplikacji pozostają trzy niezależne powiązania: RAW DATA, żywienie, treningi. Nie zmieniaj dwóch wcześniejszych. Używany jest dotychczasowy projekt **Benger Personal**, dotychczasowy OAuth Android, **drive.file**, ten sam Picker i klucz. Nie są potrzebne zmiany Google Cloud ani nowe zakresy. Samo wpisanie URL w czacie nie przyznaje aplikacji dostępu — użytkownik musi wybrać plik w Pickerze.

## Dokładne kolumny A:N

Pierwszy wiersz, bez scalania komórek, dodatkowej kolumny i formuł:

```text
schema_version | package_id | record_type | status | published_at | block_from | block_to | namespace | label | session_count | chunk_count | chunk_index | payload_json | content_sha256
```

| Pole | MANIFEST | CHUNK |
|---|---|---|
| schema_version | liczba 1 | liczba 1 |
| package_id | dokładny packageId JSON | ten sam |
| record_type | MANIFEST | CHUNK |
| status | DRAFT / READY | puste |
| published_at | UTC ISO z Z, nie wcześniej niż createdAt | puste |
| block_from / block_to | dokładnie block.from / block.to | puste |
| namespace / label | dokładnie wartości JSON | puste |
| session_count | liczba sessions.length (1–128) | puste |
| chunk_count | liczba fragmentów (1–210) | puste |
| chunk_index | puste | liczba 1…chunk_count |
| payload_json | puste | dokładny fragment tekstu JSON |
| content_sha256 | SHA-256, 64 małe znaki hex | puste |

Liczby muszą być liczbami w komórkach, nie napisami ani formułami. Puste pola pozostają puste. Dane publikuj jako literały (`valueInputOption=RAW` albo równoważne `userEnteredValue`), bez automatycznego rozpoznawania formuł. Formatowanie i wielkość czcionki nie mają znaczenia.

## Pierwsza publikacja

1. Najpierw zweryfikuj **cały** blok JSON zgodnie z kontraktem v1 i aktualnym katalogiem ćwiczeń. To pełny snapshot skończonego bloku, nie lista zmian i nie wykonane treningi.
2. Dla bloku wcześniej zaimportowanego do telefonu użyj **dokładnie oryginalnego pliku**. Zachowaj jego namespace, packageId, block.id, wersję, zakres i liczbę jednostek/definicji. Nie rekonstruuj treści z opisu ani podsumowania. **Nie formatuj ponownie JSON**, nie zmieniaj końcowego newline, odstępów ani kodowania. Ten sam packageId z innymi bajtami jest konfliktem receipt. Przy użyciu Pythona odczytaj `read_bytes().decode("utf-8")`, aby nie normalizować końców linii; nie serializuj obiektu ponownie.
3. Zapisz jeden MANIFEST ze statusem **DRAFT**. Benger pomija DRAFT, także gdy publikacja jest jeszcze niekompletna.
4. Podziel dokładny tekst na fragmenty po maks. **20000 jednostek UTF-16** (nie 20000 punktów Unicode i nie bajtów). Nie przecinaj pary surogatów; fragment nie może kończyć się wysokim ani zaczynać niskim surogatem. Indeksy są ciągłe, od 1.
5. Oblicz SHA-256 z UTF-8 **połączonego dokładnego tekstu**, bez BOM. Suma nie dotyczy tablicy komórek ani ponownej serializacji obiektu. JSON nie zawiera własnej sumy.
6. Wpisz CHUNK oraz wszystkie pola manifestu; payload znajduje się wyłącznie w kolumnie M w wierszach CHUNK. Status CHUNK pozostaje pusty.
7. **Odczytaj komórki z arkusza z powrotem**, uporządkuj CHUNK po indeksie, połącz i sprawdź zgodność bajtów z plikiem źródłowym, SHA, liczbę fragmentów, liczbę jednostek i wszystkie metadane manifestu. Zweryfikuj strukturę i semantykę odtworzonego JSON.
8. Dopiero jako **ostatnią operację** zmień pojedynczą komórkę statusu MANIFEST z DRAFT na READY. Nie poprawiaj później opublikowanej treści w miejscu.
9. Użytkownik wybiera skoroszyt w **Więcej → Plany treningowe → Połącz z Google Sheets**, wraca do Bengera, naciska **Sprawdź aktualizacje**, otwiera podgląd. Import jest zawsze ręcznie zatwierdzany. Przy identycznym grudniowym pakiecie powinien zobaczyć **pakiet bez zmian**.

Importer ponownie odczytuje metadane po pobraniu fragmentów. Zmiana manifestu w trakcie odczytu blokuje wynik. SHA dodatkowo blokuje zmienione fragmenty. Benger nie interpretuje braku publikacji ani odłączenia źródła jako usunięcia lokalnego planu.

## Publikowanie aktualizacji i retencja

- Nowy pakiet otrzymuje nowy packageId, wyższą block.version i nową published_at. Zachowaj namespace i block.id. Zmienione jednostki/definicje otrzymują wyższe wersje; niezależne od daty tożsamości pozostają stabilne.
- Zmiana pojedynczego tygodnia nadal oznacza **pełny snapshot bloku**. Niezmienione jednostki zachowują ID i wersję. Zmiana daty nie zmienia session.id. Nie podmieniaj danych pod starym packageId.
- Starsze READY mogą pozostać w tabeli; aplikacja wybiera najwyższą poprawną wersję każdego bloku, zanim otworzy istniejący importer. Sprzeczne publikacje tej samej wersji blokują odczyt. Nie usuwaj wcześniejszych publikacji, zanim użytkownik nie potwierdzi odbioru nowej.
- Dla bezpieczeństwa niezmienne archiwum publikacji przechowuj poza aktywną zakładką, np. w osobnych prywatnych plikach. Dopiero po potwierdzonym odbiorze można usunąć całe stare grupy MANIFEST+CHUNK z aktywnej zakładki. Nigdy nie usuwaj pojedynczego CHUNK z pozostawieniem READY. Nie nadpisuj wcześniejszych wierszy nowym pakietem.
- Wycofanie przyszłej jednostki wynika wyłącznie z nowego pełnego snapshotu zatwierdzonego w importerze, nie z usunięcia wierszy arkusza. Pusty blok nie jest anulowaniem planu.

## Limity i walidacja

- Do **2 MiB UTF-8** na pakiet; istniejące limity v1 i lokalnej bazy pozostają aktywne.
- Do **3000 wierszy** razem z nagłówkiem, **20 publikacji** łącznie z DRAFT, **256 fragmentów READY** i **4 MiB UTF-8 treści READY** w aktywnym źródle.
- Do 20000 UTF-16 na fragment, maks. 210 fragmentów jednego pakietu. Transport natywny ogranicza odpowiedź i łączny transfer fragmentów do 8 MiB. To limit ochronny, nie powód do obcinania danych.
- Nieznane typy wierszy, dodatkowe kolumny, formuły, bool, duplikaty manifestów/indeksów, brak fragmentu, błędny SHA lub niezgodność manifestu z JSON blokują publikację. Błędny pakiet nie uruchamia importu innej retained wersji w ciemno.
- Dane muszą być poprawnym Unicode. Nie zmieniaj gramatur/ciężarów, jednostek ani null na zero w celu zmieszczenia pliku.

## Narzędzie referencyjne i przykład

`training-sheets-contract.js` eksportuje czyste, lokalne funkcje `publishTrainingRows`, `readTrainingPublications` i `trainingSourceGrid`. Nie zapisują niczego do Google. Z repozytorium można przygotować tabelę `grid`:

```js
import {readFile,writeFile} from 'node:fs/promises';
import {publishTrainingRows,readTrainingPublications} from './training-sheets-contract.js';
const raw=await readFile('/bezpieczna/sciezka/plan.json','utf8');
const grid=publishTrainingRows(raw,{status:'DRAFT',publishedAt:new Date().toISOString()});
// Przed READY obowiązuje odczyt prawdziwych komórek z powrotem i walidacja:
const ready=structuredClone(grid);ready[1][3]='READY';
const checked=readTrainingPublications(ready);
if(checked.issues.length||checked.publications[0]?.raw!==raw)throw Error('Błąd publikacji');
await writeFile('/bezpieczna/sciezka/publikacja-grid.json',JSON.stringify({tab:'BENGER_TRAINING_PLANS',grid},null,2));
```

Przykład syntetyczny: [training-sheets-ready.json](examples/training-plans/training-sheets-ready.json). Jego etykieta i namespace są przykładowe; **nie jest rzeczywistym planem użytkownika**. Nie publikuj go do właściwego arkusza zamiast grudniowego pliku. Istniejący przykład `sheets-publication.json` z 5A również pozostaje materiałem kontraktowym.

## Instrukcja do przekazania czatowi Treningi

> Przygotuj prywatny skoroszyt Benger – Training Plans i zakładkę BENGER_TRAINING_PLANS zgodnie z tym dokumentem. Publikuj dokładne pliki training-plan v1 jako MANIFEST/CHUNK, najpierw DRAFT, z odczytem zwrotnym, SHA-256 UTF-8 i READY na końcu. Pierwszą publikacją ma być oryginalny pakiet już zaimportowany do telefonu, bez żadnej zmiany bajtów. Nie rekonstruuj go z opisu. Zachowuj stabilne namespace/block/session/item IDs i wersje. Aktualizacja jest pełnym snapshotem. Nie modyfikuj RAW DATA, źródła żywieniowego, historii wykonań ani wcześniejszych READY. Utrzymuj limity aktywnej zakładki przez archiwizację całych odebranych pakietów. Nie publikuj przykładowych danych jako rzeczywistego planu. Jeśli nie masz oryginalnego pliku, poproś użytkownika o niego; nie twórz zamiennika pod tym samym ID.
