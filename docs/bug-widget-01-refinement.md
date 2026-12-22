# BUG-WIDGET-01 — dopracowanie po odbiorze 1.0.33

Na zdjęciu użytkownika szeroki opis treningu łamał się w połowie szerokości, a przyciski pozostawały przy dolnej krawędzi obszaru launchera, oddzielone pustym polem. Pierwsza poprawka minimalnej wysokości była skuteczna, ale nie rozwiązywała tej kwestii wizualnej.

## Zmiana 1.0.34

- Opis treningu w kompaktowym wariancie ma pełną szerokość, pod kaloriami i paskiem celu.
- Naturalnej wysokości karta grupuje dane i przyciski. Jej tło nie wypełnia sztucznie całego wysokiego obszaru przydzielonego przez launcher.
- Lista ma naturalną wysokość z możliwością zmniejszenia, gdy dane nie mieszczą się w dostępnym obszarze; wtedy pozostaje przewijana. Dolny pasek jest poza listą.
- Zachowane minima 146/110 dp, target 4×2, skalowanie poziome i pionowe, wszystkie dane, akcje i kolory. Brak globalnej zmiany czcionek.
- Kod danych, obliczeń, autoryzacji, importów/eksportów oraz częstotliwości aktualizacji nie został zmieniony.

## Weryfikacja

- Node 2018/2018; dodatkowe asercje naturalnej wysokości karty/listy oraz pełnej szerokości treningu.
- Android JVM 89/89, assembleDebug, lintDebug i assembleDebugAndroidTest zakończone powodzeniem.
- 96 scenariuszy na symulowanym Androidzie 35: 6 rozmiarów × 4 skale czcionki × mecz włączony/wyłączony × opis krótki/długi. Kontrola braku pustego viewportu pod treścią, dopasowania karty do przydzielonej wysokości, dostępu do danych i przewijania. [Wynik CI](https://github.com/kubanik21-crypto/Benger/actions/runs/51111426323).
- Test instrumentation skompilowano; fizycznego Samsunga/One UI nie testowano w środowisku.

## Odbiór

Zaktualizować aplikację bez odinstalowania; sprawdzić 4×2/5×2, krótki i długi opis treningu, większą czcionkę oraz opcjonalny mecz. Przy wysokim obszarze launchera wolne miejsce pozostaje poza kartą; przyciski mają przylegać do jej treści. Widget można zmniejszyć uchwytami. Brak potrzeby zmieniania danych lub konfiguracji Google. Po aktualizacji sprawdzić również przewijanie i cztery istniejące skróty.

Gałąź feature/local-sync-export, bez merge do main i wdrożenia produkcyjnego.

## Artefakt i wynik końcowy

Pełny [run 51111580417](https://github.com/kubanik21-crypto/Benger/actions/runs/51111580417) zakończony **success**: Node, Chromium, renderowanie 96 scenariuszy, release build i lint. Brak czerwonych etapów.

APK 1.0.34, commit `d1d38066279d06cffcbc04e86133f64a8d0e0ce9`. Artefakt `Benger-UNSIGNED-1.0.34-d1d38066279d06cffcbc04e86133f64a8d0e0ce9` w sekcji Artifacts. SHA-256 archiwum według API GitHuba: `d972038ccf80732e5eb96ad183febd84de1a0e0fcc636d3718f966ac515b3cdd`.

Artefakt jest niepodpisany — nie instalować. Wymaga dotychczasowego podpisu offline. Skrypt wymaga tego samego applicationId i certyfikatu oraz versionCode wyższego niż 30714984 z wersji 1.0.33. Nie wygenerowano nowego klucza. Konfiguracja Google zachowana.
