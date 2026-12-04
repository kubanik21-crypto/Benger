# Kontrola wyglądu Centrum

**Układ opisany w wymaganiach: zweryfikowany w Chromium. Porównanie pikselowe z zaakceptowaną makietą: ZABLOKOWANE — obraz nie został dołączony do dostępnej wiadomości ani znaleziony w załącznikach zadania.**

Nie oznaczamy zgodności z niewidzianą makietą jako passed. Implementacja używa istniejącego design systemu Bengera. Ponowne dołączenie obrazu umożliwi rzetelne porównanie i ewentualną korektę.

| Wymaganie | Stan |
| --- | --- |
| Nagłówek i cztery kompaktowe karty | Przepisy, Jadłospis, Plan treningowy, Eksport danych |
| Warunkowa Wymagana uwaga | Autoryzacja, decyzje, błędy i offline |
| Połącz ponownie | Istniejący B-AUTH-01, bez automatycznej zmiany konta |
| Ikony i czytelne oznaczenia | Bootstrap Icons 1.13.2, MIT; status tekstowy obok koloru |
| Synchronizuj wszystko | Jeden przebieg i częściowe podsumowanie |
| Zwijane szczegóły, automatyzacja, historia, diagnostyka | Dostępne w Centrum |
| Spójność kolorów z aplikacją | Obecne tokeny: tło ciemne #102019, powierzchnia #192d24, akcent #a0ddbb; jasny wariant z obecnych tokenów |
| Dokładne odstępy, ikony i kolory makiety | Nie można porównać bez oryginalnego obrazu |

Sześć zrzutów pochodzi z responsywnego Chromium i danych syntetycznych, bez rzeczywistych planów i pomiarów. Stany: zgodny, brak autoryzacji z lokalnymi planami, decyzja produktu, częściowe powodzenie, offline, jasny motyw. Nie są z fizycznego telefonu. Testowane szerokości: 320, 360, 390, 430 i 768 CSS px.

Pliki w środowisku: `/workspace/releases/benger-sync-center-1.0.28/screenshots/`. Ikony są dołączone lokalnie z licencją w vendor/sync-icons/LICENSE.txt; nie wymagają CDN ani połączeń telefonu.
