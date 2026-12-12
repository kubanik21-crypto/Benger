# B-SYNC-02 — odbiór istniejącej zablokowanej instalacji

**Nie czyść danych, cache aplikacji, pending, baseline ani kolejki. Nie odinstalowuj Bengera i nie twórz nowego arkusza.**

1. W istniejącym Bengerze zachowaj zwykły backup danych. Nie przywracaj go na potrzeby testu: restore jest inną operacją i celowo wstrzymuje automatyzację.
2. Zainstaluj podpisaną wersję 1.0.30 jako **Aktualizuj**, na obecnej instalacji posiadającej blokadę. ZIP UNSIGNED służy wyłącznie do podpisania. applicationId i dotychczasowy certyfikat muszą pozostać zgodne.
3. Otwórz Centrum synchronizacji. Sprawdź konto i istniejące powiązanie RAW DATA. W razie zwykłego wygaśnięcia zgody użyj Połącz ponownie z **tym samym** kontem; nie wybieraj nowych źródeł i nie zmieniaj Cloud.
4. W karcie Eksport danych kliknij **Odzyskaj synchronizację**. Zachowaj dokładny komunikat. Możliwe jest potwierdzenie wcześniejszego zapisu albo dowiedzione zamknięcie odciętej operacji bez jej efektu.
5. Jeśli wcześniej była włączona automatyzacja i nie ma niezależnej blokady, poczekaj na uzgodnienie kolejki. Sprawdź nowy potwierdzony zapis, liczbę rekordów i dane z **10–12 grudnia**, nie tylko bieżący dzień. Nie twórz sztucznych planów ani treningów.
6. Sprawdź, że dotychczasowa historia z 9 grudnia i wcześniejsza pozostała, istniejące rekordy aktualizują się pod tymi samymi ID i nie powstały duplikaty. Wyłączona automatyzacja nie włącza się samoczynnie; użyj zwykłego podglądu/akceptacji eksportu.
7. Zamknij i ponownie uruchom aplikację. Jeśli połączenie zostało przerwane podczas odzyskiwania, ponownie kliknij ten sam przycisk. Nie resetuj stanu. Powtórzenie używa utrwalonego dziennika i nie duplikuje naprawy ani eksportu.
8. Przy stanie niejednoznacznym lub komunikacie o dodatkowej strukturze pliku zachowaj backup i **Kopiuj bezpieczną diagnostykę**. Przekaż komunikat i diagnostykę do analizy. Nie usuwaj zakładek/kolumn ani danych „na próbę”.

Kryterium odbioru to aktualizacja **już zablokowanej** instalacji i odzyskanie jej istniejącego pending. Czysta instalacja nie potwierdza tego scenariusza. Test rzeczywistej aktualizacji/Google musi wykonać użytkownik; testy automatyczne używają syntetycznego rekordu 1.0.29, trwałej kolejki i symulacji atomowego serwera. Nie wymagamy pełnego ręcznego powtarzania starych funkcji.
