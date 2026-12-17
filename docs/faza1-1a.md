# K-020 · Przyrost 1A

Bazą gałęzi `feature/module-skeleton` jest `e6b772a`. Wzorzec obrazu pochodzi z `5ae518c` (`v0.2-powrot`). [Weryfikacja](faza1-weryfikacja.md) i odpowiedź Claude’a w K-020 określają zakres. Ten przyrost kończy się przed przełączeniem silnika na graf.

## Przepływ danych

- `modules.js` opisuje 13 instancji, gniazda, reguły walidacji, wartości domyślne i deklaracje parametrów. `effect-keys.js` utrwala pozycje parametrów starszych racków. Kolejność kontrolek i kolejność kluczy w JSON nie odpowiadają za dobór slotów.
- `scene.js` przechowuje stan, sprawdza cały dokument przed publikacją, obsługuje zakresy `full` i `partial`, blokady przywołania, Cofnij oraz zachowanie nieznanych modułów i parametrów. `scene.apply` zwraca listę pominiętych nazw. Adresy modulacji w zapisie to `audio.level`, `audio.bass`, `audio.mid`, `audio.treble`, `lfo.lfo1`, `lfo.lfo2`. Pojedynczy przebieg pola wykonuje się synchronicznie, bez oczekiwania na pliki lub zdarzenia w trakcie odczytu.
- `scene.set("mikser", "crossfade", 45)` odświeża powiązane kontrolki. `scene.setEffect("rackProgram", id, "decay", 0.97)` zmienia wartość instancji. `scene.serialize()` daje ładunek v3, `scene.apply(data, {locks})` go przywołuje. Interfejs pozostaje przy formatach v2 i dotychczasowej kopercie biblioteki. Nie dodano zapisu sceny w UI.
- `patch.js`, `mixer-presets.js` i `analog.js` przygotowują częściowe zmiany zgodnie z zachowaniem konkretnego importu. `scene.importLegacy` uzupełnia tylko te grupy, które poprzedni panel zmieniał. `presets/fabryczne/glitcher/` zawiera 30 receptur. `npm run presets` generuje dwie listy w skrypcie dostępnym przez `file://`.
- Adapter zachowuje tożsamość obiektu efektu wymaganą przez dotychczasowy silnik. Komórki parametrów widoczne pod kluczami i w uporządkowanej tablicy są tymi samymi obiektami. ID instancji nie zużywa generatora gestów i nie wchodzi do v2. Pełne Losuj zwalnia pamięć podmienianych efektów nawet przy natychmiastowym Cofnij. Mutuj i Losuj wartości zachowują pamięć. Bypass zwalnia pamięć, przełączenie trasy ją zostawia. Import Glitchera czyści także powrót Programu.
- W 1A silnik nadal wykonuje dotychczasową sekwencję. Walidator cyklu jest sprawdzany na grafach testowych. Wykonanie grafu i bypass całych modułów należą do 1B.

## Klucze parametrów

Typy modułów i warstwy

| Typ | Klucze |
|---|---|
| `audio` | — |
| `lfo` | `rate1`, `phase1`, `gain1`, `shape1`, `rate2`, `phase2`, `gain2`, `shape2` |
| `zrodlo` | `source`, `generator`, `overlay`, `hue`, `speed`, `scale`, `angle`, `sides` |
| `glitcherRack` | — |
| `procAmp` | `hue`, `saturation`, `contrast`, `black` |
| `mikser` | `glitch`, `scan`, `crossfade`, `blend`, `mask`, `invert`, `size`, `softness`, `x`, `y`, `stripes`, `speed` |
| `petla` | `returnLevel`, `gain`, `zoom`, `rotation`, `shiftX`, `shiftY`, `hueStep`, `black`, `blur`, `amount`, `threshold`, `softness`, `resonance`, `chroma1H`, `burst`, `rate`, `hueDepth`, `resonanceDepth`, `returnTap`, `eraseSource`, `cvSource`, `speed`, `divider` |
| `profilWyjscia` | `profile`, `lumaBlur`, `chromaBlur`, `chromaDelay`, `leakage`, `noise`, `tracking`, `scanlines`, `black`, `saturation` |
| `wyjscie` | — |
| `warstwa` | `type`, `motion`, `visible`, `x`, `y`, `size`, `aspect`, `angle`, `alpha`, `travelX`, `travelY`, `breathe`, `tilt`, `rate`, `spin`, `pulse`, `color` |

Trasa to `route`. Profil na poziomie `signal.profile` jest wyprowadzany z nastawy modułu wyjściowego. Rozbieżne profile są odrzucane. Moduły źródeł zawierają listę `layers`, a racki listę `effects`. Kolor warstwy jest ciągiem RGB w zapisie szesnastkowym. Moduły audio i wyjścia nie mają w tej fazie zapisywalnych parametrów liczbowych.

110 parametrów efektów w kolejności dotychczasowych slotów

| Efekt | Klucze |
|---|---|
| `color` | `hue`, `saturation`, `contrast`, `brightness` |
| `transform` | `zoom`, `rotation`, `x`, `y` |
| `kaleido` | `segments`, `phase`, `zoom` |
| `wave` | `waveX`, `waveY`, `frequency`, `speed` |
| `rgb` | `shiftX`, `shiftY` |
| `pixel` | `columns`, `rows` |
| `poster` | `levels`, `solarization`, `threshold` |
| `edge` | `intensity`, `radius`, `mix` |
| `analog` | `jitter`, `grain`, `scanlines`, `bandHeight` |
| `feedback` | `amount`, `decay`, `zoom`, `rotation`, `shiftX`, `shiftY`, `hueStep`, `addition`, `black`, `contrast`, `saturation`, `traceThreshold`, `speed`, `divider` |
| `mirror` | `tilesX`, `tilesY`, `phaseX`, `phaseY` |
| `blur` | `radius`, `angle`, `mix` |
| `displace` | `shiftX`, `shiftY`, `source` |
| `ram` | `mix`, `coverage`, `addressXor`, `lumaXor`, `cbXor`, `crXor`, `blockSize`, `writeRate`, `freeze`, `randomRate` |
| `composite` | `syncError`, `verticalShift`, `burstPhase`, `chromaDelay`, `saturation`, `syncRecovery`, `leakage`, `speed` |
| `keyer` | `level`, `threshold`, `softness`, `invert`, `source`, `fill`, `hue`, `saturation`, `brightness`, `mode`, `keyHue` |
| `wipe` | `level`, `size`, `softness`, `pattern`, `x`, `y`, `rotation`, `stripes`, `source`, `invert` |
| `enhancer` | `gain`, `black`, `resonance`, `spacing`, `fold`, `threshold`, `leakage`, `mix`, `invert` |
| `injection` | `frequency`, `amplitude`, `phase`, `drift`, `waveform`, `luma`, `chroma`, `sync`, `standard` |

## Klasyfikacja stanu

| Obszar | Nastawy sceny | Stan wykonawczy, preferencje i obsługa poza sceną |
|---|---|---|
| Wejścia A/B | Rodzaj źródła, generator i jego parametry, nakładka, warstwy z widocznością, geometrią, kolorem i ruchem | Wybór urządzenia, uchwyty, strumienie, plik, adres obiektu, gotowość odtwarzacza, fazy, czas syntezatora i przeciąganie na podglądzie |
| Audio i LFO | Przebieg, szybkość, przesunięcie fazy i poziom każdego LFO | Mikrofon, czułość, analizator, obwiednie, bieżąca faza, restart i rysowanie wykresu |
| Mikser | Fader, tryb, rodzaj i parametry maski, proc amp A/B, awaryjne suwaki 2D | Podgląd, stan dostępu do GPU i aktualny tryb wykonania |
| Pętla | Ruch, wzmocnienie i sygnał, kasowanie, CV, prędkość, dzielnik, punkt powrotu | Historia, faza CV, liczniki impulsu i kasowania, przytrzymanie oraz czyszczenie. Impuls przy zerowym powrocie zapisuje także wartość 0,84 w nastawach |
| Glitcher | Tory, kolejność i ID efektów, bypass, parametry, aktywne przypisania i głębokości modulacji | Bufory RAM i feedbacku, takty zapisu, mierniki. Otwarcie kart i nieaktywna głębokość pozostają w adapterze v2 |
| Program | Trasa, profil i dziewięć nastaw profilu | Ostatnie pole, powrót, raster, zegar, licznik odrzuceń, wskaźnik przeciążenia, okno i pełny ekran |
| Obsługa | Metadane dokumentu v3 obejmują opcjonalne tagi i notatki | Zakładki, wybory list, pola nazw, koperta i magazyn biblioteki, kierunek chromy v1, ziarna, blokady gestów i przywołania, pamięć Cofnij, komunikaty, kliknięcia i skróty |

## Powtarzanie prób

Windows, Node 24.19.0, npm 10.9.4 i Playwright Core 1.62.1. Chrome 159.0.8154.58 bez okna, AMD Radeon RX 9070 XT (0x7550) przez ANGLE Direct3D 11. Oba warianty działały przez `file://`. Potrzebna jest historia Git z bazą. Po `npm ci` polecenia w PowerShell są następujące.

```powershell
$env:JOBS = 3
npm run test:szkielet -- --baseline
npm run test:szkielet
npm test
```

Przy wznawianiu można dodać `--resume` po separatorze npm. Dla próby jednej grupy wystarczy np. `npm run test:szkielet -- --resume 28`. Oba uruchomienia powinny korzystać z tego samego GPU, sterownika i wydania Chrome. Ślady oraz skróty są w `test-results/szkielet/`. Każda grupa ma oddzielny plik bazowy i wynik. Pierwsza różnica w danych powoduje powtórzenie konkretnego przypadku ze szczegółowym śladem obu wersji.

## A–B. Obraz i przebiegi

Zgodnie z review Claude’a 56 grup obejmuje po siedem konfiguracji trasy i powrotu na każdy profil i format. To Mikser i Mikser → Glitcher z trzema punktami oraz Glitcher z jednym, bo sam Glitcher omija pętlę. Profile to Cyfrowy, PAL, NTSC i VHS. Każda grupa zawiera 54 porównania.

| Rodzaj | Liczba par | Zakres |
|---|---:|---|
| Macierz receptur | 2408 | 8 miksów, 4 pętle, 30 receptur Glitchera i Broken RAM Ball Miksera |
| Zgodność importu | 280 | Broken RAM Ball Miksera bez nadpisywania punktu, Static Razor w obu konwencjach, Broken RAM Ball i Glitch Corner Glitchera |
| Źródła i maska | 56 | Kształty i maska A, powrót Programu, kopia A i A jako powrót |
| Gesty | 280 | Losuj i Mutuj w Mikserze oraz Losuj, Losuj wartości i Mutuj w Glitcherze. Osiem gestów na serię z ziarnami 710, 720, …, 780. Cofnij w polu 90 |

`tests/szkielet.cjs` pobiera kopie plików z Git. Obie aplikacje działają z wyłączonym RAF, zegarem 50 lub 60000/1001 pól/s, ustalonymi wartościami sygnałów audio i odrębnymi planszami A i B. Program jest liczony w rastrze 960 × 540 przez 120 pól na przypadek. Osobna seria pozostawia źródła aplikacji włączone. Zapis parametrów z obu paneli porównywany jest po wczytaniu i po gestach. W macierzy trasa i profil są następnie ustawiane zgodnie z grupą.

`tests/slad-webgl.cjs` rejestruje wszystkie pola, w tym alokacje, ładowanie wejść, rysowanie, kopie pamięci, czyszczenie, zwalnianie i prezentacje. Obserwator zastępuje uchwyty tekstur kolejnością alokacji, formatem i rozmiarem. Porównuje trzy wiązania tekstur, cel i wartości uniformów przy każdym rysowaniu. SHA-256 całego śladu jest sprawdzane osobno dla każdego przypadku. Piksele Programu są odczytywane jako RGBA8 z ekranu w polach 1–8 i co dziesiąte do 120 włącznie. Format historii jest potwierdzany niezależnie.

Wcześniejszą próbę przerwał błąd stosu podczas edycji plików. W końcowym teście aplikacja kandydata jest kopiowana do osobnego katalogu oznaczonego SHA-256 jej zawartości. Wszystkie grupy końcowego wyniku pochodzą z jednego zestawu plików.

| Historia | Zgodne przypadki | Pola ze śladem | Wywołania rysowania na wersję | Zgodne skróty pikseli |
|---|---:|---:|---:|---:|
| RGBA16F | 1512/1512 | 181 440 | 1 227 564 | 30 240/30 240 |
| RGBA8 | 1512/1512 | 181 440 | 1 227 564 | 30 240/30 240 |
| Razem | 3024/3024 | 362 880 | 2 455 128 | 60 480/60 480 |

Niezależna kontrola odczytała po 56 plików obu stron, porównała identyfikatory prób, wszystkie wyniki i potwierdziła zgodność kopii z plikami aplikacji przygotowanymi do commita. Skrót plików aplikacji na stanowisku testowym wynosił `5e19b42158e65cd10d0be4cf3b7bc3a0917d3b155c43f2ee121f983628a2229e`. Zależy także od zakończeń linii w katalogu roboczym.

## C–D. Scena i kontrakt

`node tests/scena.cjs` przeszedł. Zmiany z interfejsu i przez API dały te same argumenty silnika i tę samą scenę. Zmiana samego DOM bez zdarzenia nie zmieniła obrazu przekazywanego do silnika. Test obejmuje stabilny zapis i odczyt, przywołanie częściowe, blokady, cofnięcie, odrzucenie uszkodzonej sceny bez częściowych zmian i zachowanie danych przyszłych wersji. Osobno sprawdzono dawne tablice, zakres v1 i v2, domyślne pola Miksera, kolejność i przywołanie 30 fabrycznych racków.

W próbie E1 dodatkowe pole bez slotu początkowo powodowało błąd podczas odbudowy karty. Po poprawce dostaje własną komórkę z wartością domyślną. Po odwróceniu listy deklaracji i wstawieniu pola w środku odczyt dotychczasowego obrotu oraz jego pozycja w tablicy v2 pozostały prawidłowe. Niezależna lista reguł sprawdza klasyfikację 110 parametrów. Maski XOR są całkowite i chronione podczas Losuj wartości oraz Mutuj. Dzielnik feedbacku nie ma modulacji.

Potwierdzono poprawne wartości początkowe 13 instancji, odrzucenie cyklu bez opóźnienia i przyjęcie cyklu z opóźnieniem pola. Przy nagrzanych pamięciach test liczył alokacje i zwolnienia RAM, feedbacku oraz powrotu Programu. Sprawdzono zimny start i prezentacje po 0, 1 i 2 polach.

## E. Aplikacja

Dodatkowo porównano zrzuty kart Wejścia, Mikser i Glitcher po 12 polach z recepturami `mix-strobe` i `comet`. Przy 1440 × 2600 wszystkie trzy pliki PNG zgodziły się z bazą. Przy 1440 × 960 zdarzyła się różnica dwóch pikseli w nagłówku Wejść, odtworzona również między dwiema próbami samej bazy. Druga próba bazowa zgodziła się z kandydatem. Przy zrzucie całej przewijanej strony wystąpiła też pojedyncza różnica na brzegu widoku LFO. Pomiar pikseli Programu nie zależy od zrzutów przeglądarki.

`npm test` przeszedł 12/12, łącznie z trasą w obu formatach, planszami, testami szumu i startem 2D przez `file://` przy wyłączonym WebGL2. W teście przeciążenia wykonano 25 pól i odrzucono 62 w 1895 ms. Ostrzeżenie pojawiło się, po zdjęciu obciążenia zgasło. W następnych 2202 ms wykonano 112 pól i odrzucono 6. Na bazie K-020 liczby wykonanych i odrzuconych pól były takie same. Okno Program 1920 × 1080 przy rastrze 960 × 540 pokazało 250 pól w 5002 ms, bez odrzuceń. Próby sceny i macierzy nie zgłosiły błędów strony ani konsoli w końcowym przebiegu.

Review 1A należy wykonać na `feature/module-skeleton` względem `e6b772a`. Kod i testy są w `61db15684b098682b4ee830b903c9cabe08b89d3`. Nie rozpoczęto 1B.
