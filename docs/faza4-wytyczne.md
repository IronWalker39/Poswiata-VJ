# Faza 4: Wejście

Autor: Claude, 2026-12-14. Wątek K-023. Podstawa: `main` = `c8d3779` (`v0.5-module-chain`).

## 0. Decyzje Irona (2026-12-14) i zakres

| Obszar | Wchodzi | Nie wchodzi |
|---|---|---|
| Źródło dźwięku | **wejście audio z wyborem urządzenia**, **dźwięk systemu** (karta lub ekran w Chrome), **dźwięk klipu A/B** | osobny plik audio jako podkład |
| Sygnały audio | **pasma z regulacją** (granice, czułość, reakcja, zapis w scenie), **podgląd pasm** jako czytelny splitter częstotliwości („chciałbym, aby był ładny frequency splitter”) | wykrywanie uderzeń, wykrywanie BPM (Tap tempo zostaje w fazie Perform, obecnie 8) |
| Wideo | **sterowanie klipem**, **przechwycenie ekranu**, **obraz statyczny** | kadr i lustro: „i tak są efektami, po co je dodawać” |

Makiety (tylko układ funkcji tej fazy, reszta programu bez zmian, jak pkt 0b.11 fazy 3):
- [makieta-wejscie-1.png](makieta-wejscie-1.png): Źródło A z klipem i sterowaniem, Źródło B z przechwyceniem ekranu, Audio z dźwiękiem systemu i splitterem;
- [makieta-wejscie-2.png](makieta-wejscie-2.png): Źródło A z obrazem, Źródło B po przywołaniu sceny bez wskazanego ekranu, Audio z dźwiękiem klipu, otwarta lista źródeł dźwięku, przeciąganie granicy pasma;
- ~~makieta 3 (390 px)~~: wycofana decyzją Irona z 2026-12-15, interfejs sprawdzamy na dwóch ekranach odniesienia (pkt 5.9).

**Bez zmian:** pas TOR, Mikser, Glitcher, Pętla, profil wyjścia, pasek scen, LFO, kształty i generator. Nazwy sygnałów `bass`, `mid`, `treble`, `level` zostają, więc przypisania modulacji w scenach, kształtach i CV Pętli działają dalej. Globalna macierz modulacji to faza 6 (po fazie 5 „Rozdzielczość”).

**Zasada zgodności:** trzy sceny odniesienia (Broken RAM Ball, Broken Matrix, Crossfade Swing) muszą dawać ten sam ślad WebGL i piksele co `v0.5-module-chain`. Nie używają dźwięku, klipu ani ekranu, więc nowe parametry z wartościami domyślnymi nie mogą zmienić ich obrazu.

## 1. Audio: źródła

Jeden aktywny tor analizy. Wybór „Źródło” w panelu Audio:

| Źródło | Jak | Uwagi |
|---|---|---|
| **Wejście audio** | `getUserMedia({audio:{deviceId, echoCancellation:false, noiseSuppression:false, autoGainControl:false}})`, lista `audioinput` jak przy kamerze (`media.js` `cameras`) | Dziś `mixer.js` 384 prosi o `audio:true`, czyli z domyślnym AGC i redukcją szumu Chrome'a. To spłaszcza dynamikę i psuje pasma; wyłączamy przetwarzanie. Etykieta urządzenia w statusie. |
| **Dźwięk systemu** | `getDisplayMedia({video:true, audio:{…bez przetwarzania}, systemAudio:"include"})`, ścieżkę wideo zatrzymać od razu, zostawić tylko audio | Chrome daje dźwięk karty albo całego ekranu (Windows). Jeśli użytkownik nie zaznaczy „Udostępnij dźwięk”, komunikat: „Wybrane okno nie udostępniło dźwięku. Wybierz kartę lub cały ekran i zaznacz udostępnianie dźwięku.” Zakończenie udostępniania (`ended`) pokazuje status i zeruje sygnały. **Do sprawdzenia przez Codexa:** czy zatrzymanie ścieżki wideo nie kończy ścieżki audio na Windows. |
| **Klip A / Klip B** | `createMediaElementSource(video)` odtwarzacza danego kanału | Pozycja aktywna tylko, gdy kanał ma źródło „Plik wideo”. Odtwarzacz przestaje być `muted` (Chrome przy `muted` podaje do węzła ciszę, do sprawdzenia), ale węzeł idzie tylko do analizy. **Odsłuch** (domyślnie wyłączony) dodaje wyjście na głośniki przez `GainNode`. Węzeł tworzymy raz na element; przy podmianie odtwarzacza (`sceneMedia.prepare`) analiza przechodzi na nowy element bez przerwy dłuższej niż jedno pole. |

- Odsłuch jest tylko dla klipu. Wejście audio i dźwięk systemu nigdy nie idą na głośniki (sprzężenie).
- `AudioContext` powstaje przy pierwszym geście użytkownika, jak dziś.
- **Źródło dźwięku i Wzmocnienie wejścia nie są w scenie** (propozycja Claude'a, do potwierdzenia przez Irona). To ustawienie sali i sprzętu, jak kamera: zapamiętane w `localStorage` (`poswiata-audio-setup`), bez uprawnień. Przywołanie sceny nie zmienia źródła dźwięku i nie prosi o zgodę. Po przeładowaniu strony źródło trzeba włączyć ponownie gestem (wymóg przeglądarki), ale lista podpowiada ostatni wybór.

## 2. Audio: pasma i splitter

### 2.1 Analiza

- **Trzy pasma i głośność**, jak dziś. Granice: dolna krawędź, Bas/Środek, Środek/Góra, górna krawędź. Domyślnie 40 Hz, 250 Hz, 2,4 kHz, 10 kHz, czyli dzisiejsze zakresy z `mixer.js` 532.
- **Pasma liczymy filtrami, nie z binów FFT** (propozycja). Dla każdego pasma `BiquadFilterNode`: górnoprzepustowy na dolnej granicy i dolnoprzepustowy na górnej, każdy podwójnie (Linkwitz-Riley 24 dB/okt.), potem RMS w dziedzinie czasu z osobnego `AnalyserNode` (`fftSize` 1024). Powód: przy dzisiejszym `fftSize` 2048 i 48 kHz jeden bin to 23,4 Hz, więc dolna granica 40 Hz i Bas są bardzo zgrubne, a przesuwanie granicy o 1/12 oktawy w basie nic by nie zmieniało. Filtry dają ciągłą zmianę granic i krótkie opóźnienie. Codex może zaproponować inaczej (`PROPOZYCJA`), jeśli koszt lub dokładność będą gorsze.
- **Widmo do rysowania** z osobnego `AnalyserNode` (`fftSize` 8192, `smoothingTimeConstant` ok. 0,6, zakres −72…0 dB). Służy tylko podglądowi.
- **Głośność** (`level`): RMS całego sygnału, jak dziś (`mixer.js` 545–551), ze stałą obwiednią `levelEnvelope`.
- **Kalibracja:** dziś pasma liczą się z bajtów widma w dB, więc wartości po zmianie metody będą inne. Codex dobiera skalę tak, żeby szum różowy −18 dBFS dawał w każdym paśmie wartość ok. 0,5 przy czułości 100 % i wzmocnieniu 0 dB, i podaje to w raporcie. Obraz scen odniesienia się nie zmienia, bo testy działają bez dźwięku.

### 2.2 Parametry (moduł `audio`, w scenie)

Moduł `audio` (`modules.js` 137) dostaje parametry z trwałymi kluczami:

| Klucz | Etykieta | Zakres | Domyślnie |
|---|---|---|---|
| `edgeLow` | Dolna krawędź | 20–200 Hz, skala log | 40 |
| `split1` | Bas / Środek | 60–1000 Hz, log | 250 |
| `split2` | Środek / Góra | 500–8000 Hz, log | 2400 |
| `edgeHigh` | Górna krawędź | 2000–20000 Hz, log | 10000 |
| `gainBass`, `gainMid`, `gainTreble` | Czułość | 0–200 % | 100 |
| `attackBass`, `attackMid`, `attackTreble` | Narastanie | 1–200 ms | 33 (dziś `bandEnvelope`) |
| `releaseBass`, `releaseMid`, `releaseTreble` | Opadanie | 10–600 ms | 111 |

- Kolejność granic jest wymuszana: między sąsiednimi granicami co najmniej 1/3 oktawy. Przeciągnięcie granicy na sąsiada zatrzymuje się, nie zamienia ich miejscami.
- Flagi: `losowanie: "nie"` dla wszystkich (Losuj i Mutuj nie ruszają audio), `modulowany: false`, `performance: true`.
- Dzisiejszy suwak „Czułość” (`index.html`, `range("sensitivity")`) zastępuje **Wzmocnienie wejścia** (−24…+24 dB, krok 0,5, domyślnie 0 dB = dzisiejsze 100 %). Jest poza sceną (pkt 1).
- Scena v3 bez tych kluczy przyjmuje domyślne. Preset Glitchera nie obejmuje audio (zakres paneli z fazy 2 bez zmian).

### 2.3 Splitter (wygląd według makiet)

- Widmo na osi logarytmicznej 20 Hz – 20 kHz, siatka co −12 dB, podpisy 30, 50, 100, 200, 500, 1k, 2k, 5k, 10k (przy wąskim panelu mniej podpisów).
- Pasma w kolorach: **Bas `--lime`**, **Środek `--text` (#eeeede)**, **Góra `--pink`**. Wypełnienie widma pod krzywą gradientem koloru pasma, tło pasma lekko przyciemnione w jego kolorze. Poza krawędziami szrafowanie, widmo szare.
- Cienka przerywana linia szczytów (peak hold ok. 1 s).
- **Poziom pasma po obwiedni** jako pozioma kreska w kolorze pasma na wysokości jego wartości. Ta sama wartość jako miernik na karcie pasma, z kreską szczytu.
- **Uchwyty granic:** pionowa linia z etykietą częstotliwości u góry („250 Hz”, „2,4 kHz”) i chwytem na środku. Krawędzie przerywane i ciemniejsze, granice między pasmami jasne. Przeciągany uchwyt i jego etykieta w `--lime`, z dymkiem zakresów obu sąsiednich pasm.
- **Klawiatura:** uchwyt to `role="slider"` z `aria-valuetext` („Bas / Środek: 250 Hz”). Strzałki ← → o 1/12 oktawy, z Shift o oktawę. Dwuklik na uchwycie przywraca jego wartość domyślną.
- **Karty pasm** pod widmem: nazwa z kropką koloru, zakres Hz, miernik, suwaki Czułość / Narastanie / Opadanie w kolorze pasma. Jeśli panel jest za wąski na trzy karty obok siebie, karty mogą przejść jedna pod drugą.
- **Jedna zmiana sceny na gest:** przeciąganie aktualizuje analizę na bieżąco, ale do sceny i historii Cofnij trafia raz, po puszczeniu (`scene.batch`), jak suwaki Miksera.
- **Wydajność:** widmo rysuje osobny canvas 2D, najwyżej 30 razy na sekundę i **tylko gdy panel Audio jest widoczny** (`IntersectionObserver` lub widoczność karty Wejścia). Analiza pasm biegnie zawsze, bo steruje obrazem. Rysowanie nie może dokładać pominiętych pól (`tests/obciazenie.cjs`).
- Nagłówek panelu: „AUDIO”, miernik Głośność, wiersz Źródło + status (kropka i nazwa urządzenia, karty lub klipu) + przycisk (Włącz / Wyłącz / Zmień…) + przełącznik Odsłuch (tylko dla klipu), pod nim Wzmocnienie wejścia.

## 3. Wideo

### 3.1 Sterowanie klipem (źródło „Plik wideo”)

Pod wyborem klipu z puli (makieta 1, Źródło A):

| Element | Działanie |
|---|---|
| Oś czasu | Pasek z pozycją odtwarzania i zaznaczonym zakresem pętli między `[` a `]`. Klik lub przeciągnięcie przewija. Pod paskiem: początek zakresu, bieżący czas / długość, koniec zakresu. |
| ⏮ | Skok na początek zakresu. |
| ❚❚ / ▶ | Pauza i wznowienie. Stan pauzy **nie jest w scenie** (gest na żywo). |
| `[ Początek`, `Koniec ]` | Ustawia granicę zakresu na bieżącej pozycji. Uchwyty na osi też można przeciągać. |
| Kierunek ▶ ◀ ⇄ | Widoczny jak na makiecie, ale w fazie 4 działa tylko ▶. ◀ i ⇄ są wyszarzone (`aria-disabled`), a klik pokazuje „Odtwarzanie wstecz i ping-pong jeszcze niedostępne.” (decyzja Irona 2026-12-15, K-023). |
| Prędkość | 0,25–4×, skala log, przyciąganie do 1×, `playbackRate` z zachowaną wysokością dźwięku. |

- **Scena** (parametry `zrodlo`): `clipIn`, `clipOut` (sekundy, `clipOut` 0 = do końca), `clipSpeed` (1), `clipDirection` (`forward`). Losuj i Mutuj ich nie ruszają.
- Przywołanie sceny z tym samym klipem nie restartuje odtwarzania (zasada z fazy 2), ale stosuje zakres, prędkość i kierunek. Jeśli bieżąca pozycja jest poza nowym zakresem, skok na jego początek.
- Pętla zakresu: gdy `currentTime ≥ clipOut`, skok na `clipIn` (sprawdzane co pole). Dokładność skoku zależy od klatek kluczowych pliku; w raporcie zmierzyć opóźnienie skoku na typowym H.264 1080p.
- **Wstecz i ping-pong:** Chrome nie obsługuje ujemnego `playbackRate` dla wideo, więc odtwarzanie wstecz wymaga przewijania co pole. Na plikach z długą grupą klatek (typowe H.264) może być skokowe. **Codex sprawdza to przed implementacją** (H.264 1080p30 z GOP 2 s oraz plik z samymi klatkami kluczowymi). Jeśli wstecz nie trzyma ok. 25 klatek/s na typowym pliku, przełącznik pokazuje tylko ▶ i ⇄ odpada, a wstecz zostaje do „Odłożonych” (`PROPOZYCJA` w K-023).

### 3.2 Przechwycenie ekranu (nowe źródło `screen`)

- Pozycja „Przechwycenie ekranu” na liście źródeł A i B. Przycisk „Wybierz ekran…” → `getDisplayMedia({video:{frameRate:60}, audio:false})`. Klatki trafiają do kanału tak samo jak z kamery (`mixer.js`, ta sama ścieżka rysowania 960 × 540).
- Status z nazwą okna lub karty, przycisk „Zatrzymaj”. Zakończenie udostępniania z paska Chrome'a: kanał przechodzi na czerń z komunikatem jak przy brakującym pliku.
- **Scena** zapisuje odnośnik `display:{label}` (jak `device:{label}` kamery, `modules.js` 124–127). Przeglądarka wymaga gestu przy każdym wyborze, więc przywołanie sceny **nigdy nie otwiera okna wyboru samo**. Jeśli kanał już przechwytuje okno o tej samej nazwie, zostaje bez zmian. W przeciwnym razie kanał daje czerń z komunikatem „Scena oczekuje okna „…”” i przyciskami „Wskaż ekran…” / „Zostaw czarny” (makieta 2, Źródło B). Kanał nie przełącza się sam na inne źródło.
- Blokada „Źródła” obejmuje przechwycenie jak kamerę.
- Przechwycenie samej Poświaty (jej okna lub karty) daje naturalne sprzężenie. Nie blokujemy tego, ale `RAPORT` ma sprawdzić, że nie rośnie liczba pominiętych pól.

### 3.3 Obraz statyczny (nowe źródło `image`)

- Pozycja „Obraz”, wybór pliku `image/*` (PNG, JPG, WebP, GIF) i ta sama pula sesji co klipy (`media.js`, klucz nazwa + rozmiar). Scena zapisuje `media:{name,size,lastModified}`; brak pliku po przeładowaniu daje ten sam komunikat i „Wskaż plik” co dla klipu.
- Dekodowanie raz (`createImageBitmap`) i rysowanie co pole jak klatki wideo, z tym samym dopasowaniem do 960 × 540. Animowany GIF może się animować, jeśli wychodzi to naturalnie z `drawImage`, ale nie jest wymagany.
- Nakładka kształtów działa jak przy innych źródłach.

### 3.4 Lista źródeł

Kolejność: Kształty, Syntezator animowany, Plik wideo, **Obraz**, Kamera / grabber, **Przechwycenie ekranu**, Czarny sygnał, Powrót Program, Kopia wejścia A (tylko B).

## 4. Pliki i podział

- **Faza w dwóch przyrostach** na jednej gałęzi `feature/input-module` (Codex) z `main`:
  - **4A Audio:** pkt 1 i 2. Nowy plik `audio-input.js` (źródła, filtry, obwiednie, setup w `localStorage`) i `audio-splitter.js` (widmo, uchwyty, karty). Z `mixer.js` znika kod mikrofonu i pasm (360–400, 529–554); `liveInputs.audio` woła nowy moduł.
  - **4B Wideo:** pkt 3. Zmiany w `media.js` (obraz w puli, przechwycenie), `mixer.js` (nowe typy, sterowanie klipem), `modules.js` (parametry i odnośnik `display`).
- Pliki wspólne (`engine.js`, `index.html`, `patch.js`) zmienia tylko ta gałąź.
- Po 4A: `RAPORT`, review Claude'a. Po 4B: `RAPORT`, review, odbiór Irona, scalenie fast-forward i tag `v0.6-input`.

## 5. Odbiór

1. **Sceny odniesienia:** `npm run test:odniesienie` względem `v0.5-module-chain`, 12/12 śladów i 1440/1440 pól.
2. **Źródła dźwięku:** w próbie przeglądarkowej (sztuczne urządzenie Chrome'a, klip testowy z dźwiękiem, przechwycenie karty z dźwiękiem z flagami automatycznego wyboru):
   - każde z trzech źródeł daje niezerowy `level`;
   - wejście audio ma wyłączone `echoCancellation`, `noiseSuppression`, `autoGainControl` (`getSettings()` ścieżki);
   - klip bez Odsłuchu nie jest połączony z `destination`, z Odsłuchem jest;
   - przełączanie źródła i podmiana klipu w kanale nie zostawiają starych węzłów ani ścieżek (licznik aktywnych ścieżek).
3. **Pasma:** klip z trzema tonami po kolei (60 Hz, 1 kHz, 6 kHz). Każdy ton podnosi głównie swoje pasmo (wartość pasma ≥ 3 × pozostałych). Przesunięcie `split2` z 2,4 na 8 kHz przenosi ton 6 kHz z Góry do Środka. Obwiednie: czas narastania do 90 % zgodny z `attack` ±1 pole.
4. **Splitter:** przeciągnięcie granicy to jedna zmiana sceny i jedno Cofnij; granice nie mijają się (min. 1/3 oktawy); klawiatura (←/→, Shift, dwuklik); widmo nie jest rysowane przy ukrytej karcie Wejścia; `obciazenie` bez pogorszenia.
5. **Scena audio:** zapis i przywołanie dają to samo `serialize()`; scena bez kluczy audio daje wartości domyślne; przywołanie sceny nie zmienia źródła dźwięku ani wzmocnienia; Losuj i Mutuj nie ruszają audio.
6. **Klip:** prędkość ustawia `playbackRate`; pozycja zostaje w zakresie `[clipIn, clipOut]` przez 10 s odtwarzania (z tolerancją opisaną w raporcie); przywołanie tej samej sceny z innym zakresem nie restartuje odtwarzacza; wynik próby wstecz / ping-pong.
7. **Ekran:** przechwycenie karty testowej daje jej piksele w kanale; scena zapisuje `display.label`; przywołanie bez aktywnego przechwycenia daje czerń z komunikatem, bez okna wyboru; zakończenie udostępniania daje czerń z komunikatem.
8. **Obraz:** piksele kanału zgodne z obrazem testowym po dopasowaniu; brak pliku po przeładowaniu jak przy klipie.
9. **UI:** dwa ekrany odniesienia: laptop 1280 × 650 przy skali 1,5 (1080p z 150% w Windows) oraz 2560 × 1440 przy skali 1. Na laptopie nic nie wychodzi poza ekran w poziomie, a monitor WYJŚCIE jest widoczny bez przewijania. Splitter i karty pasm jak na makietach; brak błędów konsoli. Węższych ekranów nie sprawdzamy, ale istniejących reguł CSS dla nich nie usuwamy.
10. **Bez regresji:** `npm test`, `file://`, fallback 2D (pasma i źródła działają, bo nie zależą od WebGL), osobne okno Program.

## 6. Kolejność

1. Codex weryfikuje wytyczne (zwłaszcza: filtry kontra FFT, ścieżka audio po zatrzymaniu wideo w `getDisplayMedia`, `muted` a `createMediaElementSource`, próba wstecz) i opisuje wynik w `PROPOZYCJA` w K-023. Bez kodu produkcyjnego.
2. Iron akceptuje makiety i wytyczne (w tym propozycję: źródło dźwięku i wzmocnienie poza sceną).
3. Codex: 4A, potem 4B. Claude: review po każdym przyroście. Kod Claude'a tylko na wyraźny przydział.
