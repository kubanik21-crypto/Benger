# B-SYNC-02 — raport implementacji i testów

Data raportu zgłoszenia: 12 grudnia 2026. Branch `feature/local-sync-export`. Poprawka `abf1373`; kompilacja **1.0.30**, commit `239b2f0`.

## Wyniki

| Zestaw | Wynik |
| --- | --- |
| Pełny Node | **2009/2009**, 0 błędów |
| Nowe scenariusze Node | **11/11**, w pełnym zestawie |
| Skupione Chromium: odzyskiwanie, dotychczasowe Sheets UI, Centrum | **9/9** |
| Pełny Chromium | **418/418**, 0 błędów |
| Android JVM | **88/88**, 0 błędów, w tym 8 nowych testów protokołu |
| Android lint debug / release | **0 błędów, 35 ostrzeżeń** w każdym wariancie |
| Kompilacja Android debug, test APK i kontrolny unsigned release | **BUILD SUCCESSFUL**; instrumentacja nieuruchomiona na urządzeniu |
| CI z właściwym Pickerem | W trakcie: run `49022387374` |

## Najważniejsze testy

- Istniejący rekord pending v1 z 1.0.29, bez nowych pól czasu, i już utrwalona pauza/hold kolejki.
- Zachowanie lokalnych danych, ID, historii, inventory, rewizji i rzeczywistych intencji użytkownika przez samo odzyskanie.
- Wznowienie kolejki oraz eksport wszystkich czterech dni modelu, bez powtórzonych kluczy; intencje znikają dopiero po potwierdzonym eksporcie.
- Utracona odpowiedź skutecznego starego zapisu: potwierdzenie dokładnego targetu bez ponownego POST danych.
- Stary zapis opóźniony do chwili przed odcięciem: jego wynik jest skopiowany i rozpoznany; stary zapis po odcięciu nie ma żadnego docelowego aktywnego ID.
- Ponowne przerwanie świeżego eksportu już po naprawie, kolejne odzyskanie oraz trwałe wykluczenie wycofanych ID z następnych napraw.
- Przerwanie przed/po odcięciu, utrata potwierdzenia, serializacja dziennika i zimny restart: te same ID naprawy, najwyżej jedno skuteczne odcięcie.
- Rozbieżna treść, błędny/null pending, inne konto/profil/urządzenie/operacja, brak internetu i niezależne blokady restore/automation: brak kasowania stanu lub samoczynnego włączenia automatyzacji.
- Natywne dowody SHA-256 wiążą dokładne bajty JS i sprawdzają semantyczną zgodność ze świeżym odczytem. Osobny przypadek różnic Unicode/liczb między serializerami zapobiega pozornemu „naprawieniu” hasha przez zmianę algorytmu.
- Niepodnoszenie czasu ostatniego zapisu przy samym zamknięciu operacji bez efektu; nowy potwierdzony eksport ma osobny czas.
- Czytelny przycisk w głównej karcie, brak fałszywego statusu aktualności, diagnostyka bez danych prywatnych.

Modele serwera testują atomowość operacji niezależnie od produkcyjnego buildera. Nie oznacza to przeprowadzenia rzeczywistego przerwanego HTTP do Google ani fizycznej aktualizacji telefonu użytkownika. Ten ostatni przypadek jest obowiązkowym odbiorem opisanym w osobnym dokumencie.

Wstępne uruchomienie JVM ujawniło błędną ścieżkę fixture schematu w teście oraz użycie innego serializera przy konstruowaniu syntetycznych dowodów. Poprawiono testy do schematu przygotowanego przez build i dokładnego kodowania klienta; nie wyłączano walidacji produkcyjnej. Końcowy pełny JVM przeszedł.

## Zakres zmian

`GoogleSheetsRecovery.java` i testy JVM; `BengerGoogleSheetsPlugin.java`; `google-sheets.js`, `google-sheets-ui.js`; `sheets-auto.js`; model/UI/historia Centrum; syntetyczny fixture migracji i serwera, testy Node/Chromium; wersja, strażniki zgodności wydania i konfiguracja istniejącego builda.

Format danych Dziennika, backupu i RAW DATA bez zmian. Źródła żywieniowe i treningowe, OAuth/Picker, certyfikat oraz applicationId bez zmian. Bez nowego arkusza Google, backendu, dodatkowych uprawnień, WorkManagera, merge do main i produkcji. Rozwój innych funkcji wstrzymany; B-BP-01 poza zakresem.

Architektura i ograniczenia: [b-sync-02-recovery.md](b-sync-02-recovery.md). Odbiór istniejącego pending: [b-sync-02-phone-acceptance.md](b-sync-02-phone-acceptance.md).

Pierwszy przebieg CI `49021334208` zakończył się SUCCESS przed dodatkowym testem powtórnego przerwania i trwałej listy wycofanych ID. Został zastąpiony końcowym buildem `49022387374` na `239b2f0`; nie jest zalecanym plikiem do odbioru.
