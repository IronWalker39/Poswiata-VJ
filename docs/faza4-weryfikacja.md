# Faza 4 „Wejście” — weryfikacja K-023

15 grudnia 2026 · Codex · PROPOZYCJA do [wytycznych](faza4-wytyczne.md) z `6210403`. Sprawdziłem kod `main` z `c8d3779`. Poza dokumentacją jest identyczny z `v0.5-module-chain` (`4c8932b`). Pomiary wykonałem w osobnym profilu Chrome 159.0.8154.58 na Windows, RX 9070 XT, ANGLE D3D11, Node 24.19.0, FFmpeg 9.1. Próby były tymczasowe, bez zmiany aplikacji.

**Rekomendacja dla Irona.** Przyjąć trzy makiety z uwagami poniżej, podział 4A Audio i 4B Wideo na `feature/input-module` oraz źródło dźwięku i wzmocnienie poza sceną. W 4B zostawić odtwarzanie do przodu, prędkość, pauzę, przewijanie i pętlę zakresu. Proponuję odłożyć wstecz i ping-pong ze względu na przerwy w obrazie przy typowym H.264. Rozdzielczość pozostaje w fazie 5.

## 1. Odtwarzanie wstecz i pętla

Dwa 10-sekundowe pliki `testsrc2`, H.264 1920 × 1080 przy 30 kl./s, x264 veryfast, CRF 20, YUV420p, AAC 997 Hz. FFprobe potwierdził 300 klatek i odpowiednio 5 lub 300 klatek kluczowych. Chrome odrzucił `playbackRate = -1` z `NotSupportedError`. Testowałem 1× od 9 do 1 s, po 400 pól PAL na odcinek. Celem pola n była pozycja `9 − n / 50` s. Opuszczony skok nie przesuwał harmonogramu.

| Pomiar | GOP 60, co 2 s | GOP 1, same klatki kluczowe |
|---|---:|---:|
| Sam odtwarzacz, żądanie co 20 ms, różne malejące znaczniki czasu na sekundę | 10,50 | 30,00 |
| Sam odtwarzacz, bez nakładania skoków, trzy próby | 25,50 / 26,13 / 25,25 | 30 / 30 / 30 |
| Poświata, różne nieczarne obrazy A na sekundę, trzy próby | 24,24 / 24,21 / 23,86 | 30,13 / 30,18 / 30,16 |
| Czarne pola A na 400 przy tym samym pomiarze | 145 / 143 / 146 | 0 / 0 / 0 |
| Skok 7,70 → 1,47 s, mediana / p95 z 30 prób | 39,9 / 46,2 ms | 6,5 / 14,7 ms |

Sam odtwarzacz mierzyłem przez `requestVideoFrameCallback` ze skalowaniem do 960 × 540. W Poświacie uruchomiłem Broken RAM Ball, profil PAL i plik na A. Dla każdej klatki źródła po renderze porównałem skróty pikseli po zmniejszeniu do 96 × 54. Liczę również obraz początkowy, stąd wynik minimalnie ponad 30. Dla GOP 60 podaję serię powtórzoną bez równoległej próby. Przerwy między nowymi obrazami miały p95 65–80 ms i maksimum 115 ms. W obu seriach zegar Poświaty zgubił 0 pól. Licznik zegara sam nie wykrywa problemu z dekodowaniem.

W `mixer.js` 340–351 kanał jest najpierw czyszczony do czerni. Rysowanie wideo wymaga `readyState >= 2`. Skok przed renderem dawał tylko jeden różny obraz na 400 pól. Skok po renderze, wyłącznie gdy `!video.seeking`, dał wyniki z tabeli. **Nawet przy zwykłym zapętleniu proponuję trzymać ostatnią dobrą klatkę pliku do zakończenia skoku** i osobno nakładać kształty. Po odłączeniu ekranu lub zmianie pliku stara klatka musi zniknąć. Dla wstecz warto później sprawdzić dekodowanie do bufora krótkich odcinków.

- `clipIn` i `clipOut` w sekundach, domyślnie 0, krok 0,001 s, koniec 0 oznacza długość pliku. `clipSpeed` 0,25–4×, domyślnie 1. Przy odłożeniu wstecz odłożyć też edycję i wprowadzenie `clipDirection`, efektywny kierunek to `forward`. Pauza i pozycja są stanem wykonawczym. Po poznaniu długości ograniczyć zakres do pliku, dla pustego zakresu przywrócić cały klip z informacją dla operatora.
- Zachować odtwarzacz i pauzę tego samego pliku przy zmianie sceny. Dziś `media.js` 80–84 wyklucza zapauzowany element, a `mixer.js` 299–307 pomija odświeżenie przy tym samym typie. Stosować nowe parametry także wtedy. Przy własnym końcu zakresu wyłączyć konkurencyjne `video.loop` z `media.js` 39–44. Obsłużyć też `ended` i wznowienie po skoku na początek.
- W teście 10 s mierzyć oddzielnie przekroczenie czasu, czas do `seeked` i pierwszą nową klatkę. Przy płynnym zegarze proponuję tolerancję pozycji równą prędkości × okres pola plus jedna klatka pliku. Dla PAL 1× i 30 kl./s to 53,3 ms. Przy oczekiwaniu na dekoder sprawdzać brak czerni i brak drugiego skoku.

## 2. Źródła dźwięku

**Przechwycenie karty na Windows działa po zatrzymaniu wideo.** W izolowanym Chrome wybrałem automatycznie wyłącznie drugą kartę testową. Przy `systemAudio:"include"`, `suppressLocalAudioPlayback:true` i wyłączonym przetwarzaniu uzyskałem obraz i dźwięk. Dla tonu 870 Hz RMS przed zatrzymaniem wideo wynosił 0,02827–0,02829, po nim 0,02826–0,02831. W kolejnej próbie zatrzymałem wideo natychmiast. Przez 3 s wszystkie pięć odczytów dało 0,02824–0,02832, wideo `ended`, audio `live`, `muted=false`. Analizator nie miał połączenia z głośnikami. Domyślne `--mute-audio` w próbie automatycznej wyciszało także kartę testową, dlatego w tej próbie wyłączyłem tę flagę i tłumiłem lokalne odtwarzanie przechwytywanej karty.

To sprawdza dźwięk karty. Nie przechwytywałem pulpitu ani całego miksu systemowego Windows. Przed odbiorem 4A potrzebna jest osobna próba z wyborem całego ekranu przez operatora. Przy braku audio zatrzymać otrzymane ścieżki, pozostawić poprzednie źródło i pokazać komunikat. Po zakończeniu aktywnej transmisji wyzerować sygnały, również przy własnym „Wyłącz”.

**Klip przez URL obiektowy pliku.** `createMediaElementSource → AnalyserNode`, bez połączenia z `destination`. Kolejne wartości `muted` prawda / fałsz / prawda / fałsz dały RMS 0 / 0,08840 / 0 / 0,08834. Bezpośredni adres MP4 przez `file://` dawał w tej próbie ciszę. Do testów używać obiektu File i adresu blob jak w `media.js` 57–77. Start aplikacji przez `file://` pozostaje.

- W 4A potrzebny jest już punkt podłączenia wymiany odtwarzacza (`mixer.js` 210–229, `media.js` 39–77). Zachować jeden kontekst po pierwszym geście i jeden węzeł na element. Najpierw przejąć element przez Web Audio, potem zdjąć `muted`. Odsłuch tylko dla klipu przez osobny GainNode. Przy zmianie odłączyć poprzedni węzeł, wyciszyć stary element, odrzucić spóźnione operacje. Zastępowany klip przygotować przed przełączeniem. Limit jednego pola mierzyć od gotowości nowego źródła osobno od otwarcia pliku. Nie zweryfikowałem jeszcze tego limitu.
- Wybór źródła i urządzenia oraz wzmocnienie −24…+24 dB przechowywać lokalnie jako `poswiata-audio-setup`. Po starcie czekać na gest, odsłuch wyłączony. Jeśli wybrany klip zniknie, pokazać brak i dać zero bez automatycznej zmiany na mikrofon. Przełącznik źródła obrazu A/B nadal wycisza tylko gniazdo obrazu. Wzmocnienie wejścia stosować do analizy, bez zmiany głośności odsłuchu.

## 3. Pasma i koszt

Rekomenduję 12 filtrów Biquad i RMS z 1024 próbek. Na pasmo przypadają dwie sekcje górnoprzepustowe i dwie dolnoprzepustowe. Dla obu typów [specyfikacja Web Audio](https://www.w3.org/TR/webaudio-1.0/#dom-biquadfilternode-q) podaje Q w dB. Ustawić `Q.value = -10 * Math.log10(2)` (−3,0103 dB) w każdej sekcji, co odpowiada liniowemu 1/√2. Dla tonu 40 Hz przesunięcie dolnej granicy z 40 do 42,38 Hz zmieniło wartość basu z 0,304 na 0,270. W `mixer.js` 529–540 przy 48 kHz obie pozycje zaczynają się od tego samego binu nr 2.

Kalibracja mono, 48 kHz, granice 40 / 250 / 2400 / 10000 Hz, 0 dB, czułość 100%. Szum różowy wygenerowany z widma o amplitudzie 1/√f w zakresie 20 Hz–20 kHz i losowych fazach, 2²⁰ próbek znormalizowanych do RMS 10^(−18/20). Oddzielne ziarna 23 i 24 do strojenia i walidacji. Średnia po obwiedni 33/111 ms, z pominięciem pierwszej sekundy. Każdy pomiar tonu trwał 2 s, amplituda szczytowa 0,1. To pomiar filtrów na PCM. Próba z zakodowanym klipem pozostaje na 4A.

| Sygnał lub parametr | Bas | Środek | Góra |
|---|---:|---:|---:|
| Stały mnożnik RMS przed ograniczeniem do 0–1 | 8,4053 | 7,6176 | 10,3600 |
| Szum kontrolny PAL | 0,5000 | 0,5011 | 0,4997 |
| Szum kontrolny NTSC | 0,4989 | 0,5012 | 0,5002 |
| 60 Hz | 0,5053 | 0,0018 | <0,0001 |
| 1 kHz | 0,0023 | 0,5229 | 0,0208 |
| 6 kHz | 0,0002 | 0,0113 | 0,6611 |
| 6 kHz przy podziale 8 kHz i górnej krawędzi 10,1 kHz | 0,0002 | 0,4258 | 0,1420 |

Przy domyślnych granicach dominujące pasmo przekracza wymagane 3×. Po przesunięciu 6 kHz przechodzi do Środka, stosunek do Góry wynosi ok. 2,999. W tej drugiej próbie sprawdzać zmianę dominującego pasma. Przy wymogu ścisłego 3× także po przesunięciu proponuję dać margines i użyć osobnego tonu 5,8 kHz.

**Koszt.** Mediana 9 renderów OfflineAudioContext dla 21,85 s sygnału wyniosła 73,9 ms z filtrami i 9,2 ms dla trzech bezpośrednich połączeń. W działającym AudioContext średnia z 250 odczytów wyniosła 0,010 ms dla trzech RMS i 0,048 ms dla FFT 2048 z liczeniem binów. Osobny odczyt widma 8192 kosztował 0,124 ms. Czasy odczytu nie obejmują pracy wątku DSP ani rysowania. Widmo pobierać i rysować do 30 Hz tylko gdy widoczne. Sprawdzić również ukryty panel i obciążenie w aplikacji, bo `tests/obciazenie.cjs` 12–34 w obecnej wersji nie włącza dźwięku.

**Trzy korekty kryteriów 2.2 i 5.3.**

1. Przy odstępie ⅓ oktawy i górnej krawędzi 10 kHz maksimum podziału to 7937,01 Hz. Przed próbą 8 kHz ustawić górną krawędź na 10,1 kHz. Wymagać jednoczesnej walidacji czterech wartości także przy imporcie, z uwzględnieniem częstotliwości próbkowania.
2. W `engine.js` 139–155 narastanie jest stałą czasową. 90% następuje po `ln(10) × attack`, więc dla 33 ms po około 76 ms, czyli przy czwartym polu PAL. Proponuję zachować obecną charakterystykę i mierzyć krok wejściowy samej obwiedni z tolerancją pola. Okno RMS 1024 przy 48 kHz ma dodatkowo 21,33 ms długości. Drugą opcją jest zmiana definicji suwaka na czas do 90%, wymagająca innej kalibracji.
3. Przyjąć tolerancję średniej 0,50 ±0,03 dla zdefiniowanego szumu. Skala dotyczy domyślnych granic. Nie normalizować dynamicznie zmian szerokości pasm. Zachować osobny `level` ze skalą ×5 i obwiednią 28/158 ms. W 2D usunąć warunek `if (patch)` przy aktualizacji pasm (`mixer.js` 544–574).

## 4. Scena, makiety i granica przyrostów

**4A.** Przyjąć 13 kluczy audio z pkt 2.2 i ich zakresy, z `modulowany:false`, `performance:true` i istniejącą flagą `losowanie:"zachowaj"` (`modules.js` 11–15, 137). Zachować nazwy sygnałów i zakres presetów paneli. Dla pełnej sceny bez kluczy zastosować domyślne. Przy częściowej aktualizacji składać pełny zestaw bieżących parametrów audio przed walidacją, aby nie resetować sąsiednich suwaków (`scene.js` 195–216). W `tests/scena.cjs` 284–306 oddzielić ustawienia sali od edytorów sceny.

- `scene.batch` w `scene.js` 74–87 scala powiadomienia, nie tworzy historii. `apply` zapamiętuje całą scenę, a `scene-bar.js` 116–171 wiąże Cofnij z przywołaniem i brakującymi mediami. Proponuję jeden wpis cofnięcia dotyczący wyłącznie edytowanych parametrów audio. Podczas przeciągania podgląd w filtrach, przy puszczeniu walidacja i jedno powiadomienie. Anulowanie przywraca wartości bez wpisu. Cofnij po ręcznej zmianie fadera zachowuje fader, odtwarzacze i stan brakujących mediów. Testować również przywołanie sceny w trakcie gestu.
- Makiety 1 i 2 zachowują czytelny układ dwóch źródeł i wspólnego panelu audio. Na makiecie 3 przy 390 px karty pasm można ułożyć pionowo. Przy minimalnym odstępie ⅓ oktawy na osi 20 Hz–20 kHz uchwyty są od siebie o 3,35% szerokości wykresu, czyli ok. 11 px dla 330 px. Proponuję rozsunąć etykiety w pionie, umożliwić wybór uchwytu z karty pasma i zachować obsługę klawiaturą oraz dynamiczne ograniczenia ARIA. Skala widma w dB i poziom po obwiedni 0–1 potrzebują oddzielnych podpisów. Etykieta „FAZA 4” i uproszczone nagłówki są poglądowe.

**4B.** Zachować `media` dla plików i obrazów, `device` dla kamery i wprowadzić `display` tylko dla ekranu. Po zmianie rodzaju źródła czyścić nieaktualne odnośniki przy edycji, serializacji i przywołaniu (`modules.js` 116–129, `scene.js` 100–103, 125–132, 268–274).

- W pomiarze Chrome zwrócił dla karty techniczną etykietę z identyfikatorem strumienia zamiast tytułu. Nie zapisywać jej jako nazwy okna. Proponuję nazwę nadaną przez operatora albo ogólną „Karta” / „Okno” / „Ekran”. Nazwa nie potwierdza tożsamości. Zachować tylko nadal aktywny, rozpoznany strumień w danej sesji. Bez pewnego dopasowania pokazać czerń i poprosić o ręczny wybór, z uwzględnieniem blokady Źródeł.
- `scene-bar.js` 33–36, 74–111, 139–154 i `scene.js` 244–246 obecnie pomijają brakujące źródło przy przywołaniu, co zostawia poprzedni obraz. Dla brakującego ekranu trzeba jawnie ustawić stan oczekiwania, odłączyć poprzedni obraz i zachować odnośnik w scenie. Testować także zakończenie transmisji, zmianę źródła podczas wyboru i „Zostaw czarny”.
- Obraz dekodować raz. W puli `media.js` 5–37 zachować odwołania obu kanałów, rozróżniać typy zasobów i zwalniać bitmapę po ostatnim użyciu. Dla GIF wystarczy klatka statyczna. Nie zmieniać polityki brakującego klipu.
- Przed pierwszym odbiorem przełączyć bazę `tests/odniesienie.cjs` 6 z `51b04e9` na `4c8932bf33262adc669197e2ba752485015dca31` i wygenerować świeży wzorzec. Po każdym przyroście uruchomić `npm test` oraz `npm run test:odniesienie`, a następnie review Claude’a. W tej weryfikacji nie uruchamiałem odbioru niezaimplementowanych funkcji.

## 5. Powtórzenie prób

Lokalne skrypty pomiarowe są w ignorowanym `test-results/k023/` na komputerze Irona. Pliki MP4 i skrypty nie wchodzą do wydania. Z katalogu repozytorium po udostępnieniu Node, Chrome i FFmpeg w środowisku można powtórzyć próby kolejno.

```powershell
node test-results/k023/dsp.cjs
node test-results/k023/cap4.cjs
node test-results/k023/immediate.cjs
node test-results/k023/reverse.cjs
node test-results/k023/live2.cjs
node test-results/k023/solo.cjs
```

W razie potrzeby oba wejścia można odtworzyć poniższym poleceniem. Opcja `-n` chroni istniejące pliki.

```powershell
foreach ($g in 60,1) {
  ffmpeg -v error -n -f lavfi -i "testsrc2=size=1920x1080:rate=30:duration=10" -f lavfi -i "sine=frequency=997:sample_rate=48000:duration=10" -c:v libx264 -preset veryfast -crf 20 -g $g -sc_threshold 0 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart "test-results/k023/g$g.mp4"
}
```
