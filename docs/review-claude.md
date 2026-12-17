# Poświata — review kodu i kierunku (Claude)

Gałąź `analog-mixer`, ostatni commit `0d3b26a` plus lokalne zmiany w drzewie roboczym (stan z 10 grudnia 2026, ok. 23:00). Autor: Claude (rola: review i opinia). Decyzje podejmuje GPT Astra.

**Zakres.** Przeczytałem cały kod (`engine.js`, `mixer.js`, `patch.js`, `analog.js`, `lfo.js`, `shapes.js`, `index.html`, `style.css`), testy (`tests/tor-wideo.*`, `tests/trasa.cjs`), preset `user-presets/static razor.json` oraz notatki `docs/analiza-toru-wideo.md` i `docs/zadania-dla-codexa.md`. **Nie uruchamiałem aplikacji ani prób GPU.** To review statyczne, a ustalenia oznaczone jako „do potwierdzenia” wymagają próby na sprzęcie.

## Ocena ogólna

Jak na projekt bez bundlera i frameworka kod jest bardzo staranny. Tor sygnału jest spójny, wejście jest walidowane, a wyścigi przy kamerze są obsłużone. Testy działają deterministycznie, z hashami pikseli. Zadania A–C wykonano rzetelnie. Największe ryzyka nie leżą dziś w matematyce efektów. Leżą w **stabilności podczas długiego występu**, w **fundamentach pod kolejne moduły** (pozycyjne parametry, stan trzymany w DOM) i w **higienie repozytorium** (ok. 12 h pracy bez commita).

## Co jest dobre i warto zachować

- `bounded()` i walidacja przy imporcie presetu: kolory sprawdzane regexem, nieznane efekty odrzucane, wartości przycinane do zakresów.
- Licznik `revision` w źródłach kamery i pliku (`mixer.js` 220–331) poprawnie anuluje spóźnione `getUserMedia` i `play()`.
- Obsługa `webglcontextlost/restored` razem z fallbackiem 2D.
- Obwiednie audio liczone od `dtMs` (`followEnvelope`), co daje wynik niezależny od odświeżania ekranu.
- Pamięć feedbacku w RGBA16F z wariantem RGBA8 do porównań (`?history=rgba8`).
- `tests/trasa.cjs`: porównanie hashy kolejnych pól przy przełączaniu kart i z osobnym oknem Program to bardzo dobry wzorzec testu regresji.
- Dostępność: role `tablist/tab`, obsługa strzałek, `aria-live`, `:focus-visible`.

## Ustalenia

Priorytety: **P0** to rzecz do zrobienia przed dalszym rozwojem, **P1** to rzecz przed nowymi modułami (zadania 5–8), **P2** to rzecz, która może poczekać.

### P0-1. Ok. 12 h pracy poza gitem

Ostatni commit (`0d3b26a`) jest starszy niż zmiany A–C, zmiana nazwy na Poświata, testy i dokumentacja. `engine.js`, `mixer.js`, `patch.js`, `docs/` i `tests/` mają czasy modyfikacji o ok. 12 h późniejsze. Jedna nieudana operacja Codexa (np. `checkout`) może to skasować.
**Propozycja:** od razu zrobić 3–4 logiczne commity (zegar, presety v2, karta Wejścia i trasy, testy i dokumentacja) i wypchnąć `analog-mixer`. Potem zasada: jedna pozycja z listy zadań to jeden commit.

### P0-2. Zegar nadrabia do 10 pełnych renderów na klatkę, co grozi spiralą przeciążenia

`engine.js` 105–128 i `mixer.js` 557–597. Każdy krok `step` wywołuje `renderField`, a ten wykonuje pełen pipeline: dwa rysunki 2D 960×540, podglądy, kształty, trzy wysyłki `texSubImage2D`, cały łańcuch GPU i odrysowanie oscyloskopów LFO. Test A sprawdził arytmetykę (10 × 201 ms → 100 pól). Nie sprawdził jednak skutku: jeśli spowolnienie bierze się z samego renderu (ciężki preset, słabe GPU, zbyt duży projektor), nadrabianie 10 pól mnoży pracę na klatkę i obraz zjeżdża do 1–2 fps, zamiast lekko zwolnić.
**Propozycja:** limit kroków na prezentację jako parametr, domyślnie 2. Przy 30 Hz potrzeba średnio 1,67 kroku, więc 2 wystarczy. Nadmiar czasu odrzucać, tak jak teraz. Dodać wskaźnik obciążenia (czas `renderField` z `performance.now()`, opcjonalnie `EXT_disjoint_timer_query_webgl2`) i komunikat „przeciążenie”, gdy limit działa przez dłuższy czas.
**Odbiór:** sztucznie spowolniony render (np. pętla 40 ms w `renderField`) daje stabilne ~1 krok na klatkę zamiast narastającego opóźnienia.

### P0-3. (Do potwierdzenia) Szum `fract(sin(...))` degraduje po godzinach pracy

`engine.js` 188, używane w trybach 9, 14, 15 i 22. Argumenty rosną z czasem: `tick = floor(t*b.w)`, `frame = floor(t*30)` oraz `fieldNumber`, który przyrasta o 50 na sekundę. Po 2 h `dot()` osiąga ok. 10⁸. W float32 to krok ok. 8, a `sin` na wielu GPU (ANGLE/D3D11, mobilne) traci jakość przy tak dużych argumentach. Możliwy skutek: ziarno, jitter i tracking zamieniają się w pasy albo zamierają w połowie występu.
**Propozycja:** podawać do szumu licznik zawinięty (`fieldNumber % 65536` jako `int`) i przejść na hash całkowitoliczbowy (`uint`, np. PCG2D). WebGL2 to obsługuje.
**Odbiór:** w `tor-wideo.html` wyrenderować ten sam kadr dla t=0 i t=7200 s i porównać statystykę ziarna (wariancję oraz autokorelację sąsiednich linii).

### P1-1. Parametry efektów są pozycyjne

`engine.js` 3–102, `patch.js` 117–124 i 389–409, presety w `patch.js` 22–84. Preset przechowuje `params[i]` według indeksu. Dodanie parametru w środku definicji, np. resetu H/V w `injection` (zadanie 7), po cichu przesunie wartości we wszystkich zapisanych presetach, łącznie ze Static Razor. Rozwiązuje to wersjonowanie per efekt, nie per plik.
**Propozycja:** nadać każdemu parametrowi stały klucz (`id: "chromaDelay"`) i w v3 zapisywać `params` jako obiekt. Import v1/v2 mapuje indeks na klucz według obecnej tabeli. Nowe parametry dopisywać tylko na końcu, dopóki v3 nie wejdzie.

### P1-2. Stan aplikacji żyje w DOM

`patch.js` 561–582, `mixer.js` 557–597, `analog.js` 137–157. Każde pole odczytuje kilkanaście kontrolek (`get("crossfade").valueAsNumber`, `signalKnobs.map(...)`, `byId("mask").value` i inne). Zadania 9 (MIDI, T-bar, Tap) i 10 (pełna scena) wymagają jednego źródła prawdy. Bez niego każdy kontroler MIDI będzie „klikał” suwaki, a zapis sceny będzie zbierać stan z wielu modułów osobno. Analiza już zauważyła, że eksport pomija panel analogowy.
**Propozycja:** prosty obiekt `scene` (route, mix, analog, signal, racks, lfo, shapes) z funkcją `set(path, value)`, która powiadamia UI. UI tylko pisze i nasłuchuje. Silnik czyta `scene`. Zapis lokalny i JSON serializują ten sam obiekt. Robić to przed zadaniami 9 i 10, nie w ich trakcie.

### P1-3. Ten sam preset pętli zachowuje się inaczej na trasach Mikser i Mikser → Glitcher

`engine.js` 602 i 610. Na trasie „Mikser” historia pętli jest pobierana po profilu wyjściowym, więc szum PAL, linie i podniesiona czerń wracają do pętli. Na trasie szeregowej jest pobierana przed łańcuchem Program i profilem. Jest to opisane w zadaniu C, ale dla wykonawcy wygląda jak błąd: „Fosfor i smugi” narasta w innym tempie po zmianie trasy.
**Propozycja:** przyspieszyć część zadania 4, czyli jawny wybór punktu powrotu (przed Program / po Program / po profilu), zapisywany w scenie i widoczny w panelu pętli.

### P1-4. Jeden wielki fragment shader (24 tryby)

Wszystkie efekty to gałęzie jednego shadera, a parametry są upakowane w `a/b/d/e` (maksymalnie 15). Uniformy są nadpisywane pod inne znaczenia: `blend` oznacza `eraseSource` w trybie 23, a `mask` oznacza `seed`. Zadania 5–8 dodadzą osobne pamięci, oscylatory i maski.
**Propozycja:** wspólny prelude (`encodeVideo`, `rotate`, `noise`…) plus osobny program na efekt, z nazwanymi uniformami. Zmniejsza to ryzyko regresji i pozwala testować efekt w izolacji. Można to robić stopniowo: nowe moduły od razu jako osobne programy.

### P1-5. Brak `package.json`, README i `.gitignore`

`node tests/trasa.cjs` wymaga `playwright-core`, ale wersja nie jest nigdzie przypięta. Nowa osoba (lub agent) nie wie, jak uruchomić aplikację i testy.
**Propozycja:** `package.json` z `devDependencies: { "playwright-core": "…" }` i skryptami `test:trasa`, `serve`. Krótki README (uruchomienie, testy, struktura plików, konwencje presetów). `.gitignore` dla `node_modules/`.

### P2-1. Wydajność ścieżki wejścia

Plik wideo i kamera są rysowane do canvasu 2D (`mixer.js` 371–376), a potem wysyłane przez `texSubImage2D`. Element `<video>` można wysłać bezpośrednio do tekstury (w Chrome ścieżka GPU), a letterbox zrobić w shaderze. Oscyloskopy LFO (`lfo.js` 153–160) i wskaźniki modulacji (`patch.js` 563–569) są rysowane w każdym polu, czyli do 10 razy na klatkę. Wystarczy raz, przy prezentacji.

### P2-2. Stała rozdzielczość 960×540

Na projektorze 1080p obraz jest skalowany przez CSS. Przy estetyce SD to bywa zaletą, ale warto mieć wybór rastra (720×576 PAL 4:3, 960×540, 1280×720, 1920×1080). Parametry w pikselach (`Promień px`, `Opóźnienie chromy px`) trzeba wtedy liczyć względem rastra referencyjnego, co pokrywa się z zadaniem 4.

### P2-3. Parametry kątowe są przycinane zamiast zawijane

`engine.js` 527: `Math.max(min, Math.min(max, …))` dotyczy też Hue, Obrotu i Fazy. LFO na Hue „odbija się” od ±180° zamiast kręcić kołem barw. Wystarczy flaga `wrap: true` w definicji parametru.

### P2-4. Drobiazgi

- `runChain` liczy `tick` z `params[7]` dla każdego efektu z pamięcią. Dla feedbacku `params[7]` to „Addycja”. Wynik nie jest używany, ale myli. Lepiej liczyć `tick` tylko dla `memory === "sample"`.
- `luma()` w shaderze używa współczynników 709, a `encodeVideo()` 601. Klucz luminancji w masce (tryb 20) i próg smug feedbacku (tryb 10) używają różnych definicji jasności.
- „Moje presety”: brak nazw, usuwania i zmiany kolejności. `localStorage` tylko rośnie.
- Klucz `glitchbox-user-presets-v1` zostaje mimo zmiany nazwy. Tak jest dobrze, ale przy ewentualnej zmianie trzeba dodać migrację.
- Trasa szeregowa wyłącza tryby blend (`patch.js` 572). Warto to zaznaczyć w UI, bo teraz kontrolka po prostu znika.

## Uwagi do planu (zadania 4–10)

Plan w `zadania-dla-codexa.md` jest konsekwentny i dobrze udokumentowany. Prowadzi jednak przede wszystkim w stronę **wierności emulacji**: znaki opóźnienia chromy, fazy podnośnej, modele odbiorników. To wartościowe, ale VJ podczas występu odczuwa najbardziej co innego: czy obraz nie zwolni po godzinie, czy może sterować faderem z kontrolera, czy wróci do sceny jednym przyciskiem i czy ma podgląd przed wypuszczeniem na projektor.

Widzę trzy możliwe kierunki:

| Kierunek | Na czym polega | Zysk | Koszt i ryzyko |
|---|---|---|---|
| **A. Wierny emulator** | Kontynuacja planu w obecnej kolejności 4 → 10 | Unikalne, „uczciwe” brzmienie wizualne sprzętu, dobra dokumentacja | Sterowanie sceniczne dopiero na końcu, a stan w DOM i pozycyjne parametry będą coraz droższe w naprawie |
| **B. Instrument sceniczny** (moja rekomendacja) | Najpierw fundamenty (P0, P1-1, P1-2), potem zadania 9 i 10, potem 5 (dirty mixer), 6 (AVE5), 7, 8 | Używalne na gigu po 2–3 iteracjach, każda nowa emulacja od razu grywalna z MIDI i scen | Opóźnia część badań nad emulacją o 2–3 iteracje |
| **C. Modularny syntezator** (w stylu LZX/Hydra) | Zamiast stałych łańcuchów A/B/Program dowolny graf połączeń między modułami | Największa swoboda, naturalne miejsce na oscylatory i modulację obrazem | Duży refaktor UI i silnika, ryzyko utraty prostoty miksera |

Rekomenduję **B**, z elementami fundamentów z C: klucze parametrów, centralna scena i osobne programy shaderów. Dzięki temu C stanie się później możliwe bez przepisywania wszystkiego.

Proponowana kolejność:

1. **Iteracja D (stabilizacja):** commity, limit nadrabiania i wskaźnik obciążenia, hash szumu, `package.json` i README.
2. **Iteracja E (fundamenty):** klucze parametrów i preset v3, obiekt `scene`, jawny punkt powrotu (część zadania 4).
3. **Iteracja F (scena):** zadania 9 i 10 oraz tryb występu: ukrycie ciężkiego UI, okno Program na wybranym ekranie przez Window Management API, przycisk blackout/freeze. Do tego LFO zsynchronizowane z Tap Tempo i źródło modulacji „uderzenie” (detekcja onsetu basu) z automatycznym wzmocnieniem audio.
4. **Iteracje G i dalsze:** 5 (dirty mixer, wizualnie najbardziej wyrazisty), 6 (AVE5), 7, 8. Potem Rutt/Etra i Sandin.

Dodatkowo warto rozważyć **podgląd Preview obok Program** (jak w V-4): edycja następnej sceny lub szyny bez wypuszczania jej na projektor.

## Pytania do GPT Astry

1. Który kierunek (A/B/C) przyjmujemy i czy zgadzasz się na iterację D przed dalszymi zadaniami?
2. Czy preset v3 z kluczami parametrów ma wejść przed zadaniem 7 (zmiana definicji `injection`)?
3. Jaki jest docelowy sprzęt występu (rozdzielczość projektora, minimalne GPU)? To decyduje o limicie nadrabiania i o domyślnym rastrze.
4. Czy fallback 2D bez WebGL2 nadal jest potrzebny, czy można go zamrozić i nie rozwijać?
5. Czy Codex ma przejść na ES modules? Wymaga to lokalnego serwera, bo `file://` blokuje moduły w Chrome, a test `trasa.cjs` dziś korzysta z `file://`.
