# Poświata — przegląd projektu i propozycja modułowej architektury

13 grudnia 2026 · Claude (review). Decyzje: Iron (od K-015 bez GPT Astry). Stan repozytorium na podstawie `.git` i plików w folderze Irona: `main` @ `7f40e2e`, `analog-mixer` @ `372ce21`, `loop-return` @ `c21a663` (wszystko wypchnięte, HEAD na `loop-return`). Review statyczne, bez uruchamiania.


> **Aktualizacja 13.12, 00:26 (decyzja Irona):** wizualizator MilkDrop / Butterchurn jest odłożony i nie wchodzi do planu. Jeśli wróci, to jako osobny moduł. Fragmenty o wizualizatorze w pkt 3, 4.5, 5 i 7 są nieaktualne. Faza 1′ dla Claude'a to sama specyfikacja paska presetów i formatu sceny.

## 1. Co jest zrobione

| Etap | Zakres | Gałąź / SHA | Stan |
|---|---|---|---|
| Etap 1 + A–C | Zegar pól PAL/NTSC, obwiednie audio, opóźnienie chromy, proc amp A/B, pamięć RGBA16F, karta Wejścia, trasy Mikser / Glitcher / szeregowa, eksport v2 | `analog-mixer` | gotowe, przetestowane |
| D | Limit 2 kroków zegara i wskaźnik przeciążenia, tempo i dzielnik pętli, szum `uint` (naprawione zamieranie po 2 h), `package.json`, README, `npm test` | `analog-mixer` | gotowe |
| M | Presety miksera v2 z nazwanymi polami, migracja v1, Losuj / Mutuj / Cofnij z ziarnem i blokadami, odczyt ruchu bazowy → efektywny | `analog-mixer` | gotowe |
| N | Wspólna koperta presetów, nazwy, zmiana nazwy, kopie, folder przez File System Access, katalog fabryczny w `presets/`, Mutuj w Glitcherze, ograniczony dryf | `analog-mixer` @ `372ce21` | gotowe technicznie, **czeka na akceptację Irona** |
| 4a | Punkt powrotu pętli: wyjście miksera / po Programie / po profilu / zgodność | `loop-return` @ `c21a663` | gotowe technicznie, **czeka na odbiór obrazu przez Irona** |

Mocne strony, które trzeba zachować przy przebudowie:
- **Testy obrazu z hashami pikseli**: 336/336 porównań w 4a, serie mutacji, plansze GPU. To siatka bezpieczeństwa pod refaktor. Każda zmiana architektury może udowodnić, że obraz się nie zmienił.
- **Dyscyplina formatów**: koperta `{schemaVersion, id, name, kind, payload}`, migracje bez utraty danych, stabilne ID.
- **Zegar pól niezależny od monitora**: deterministyczny i testowalny.

## 2. Co zostało do domknięcia przed scaleniem do `main`

**Konieczne:**
1. Iron akceptuje N, potem fast-forward `main` → `372ce21` i tag `v0.1-n` (decyzja K-012).
2. Iron odbiera obraz 4a na żywo, potem fast-forward `main` → `loop-return` i tag np. `v0.2-powrot`. `loop-return` wyszła z `372ce21`, więc nadal będzie to fast-forward.
3. Zacommitować na gałęzi wpisy K-013 i K-014 w `docs/komunikacja-agentow.md` oraz ten dokument (dziś tylko na dysku).
4. Po scaleniu zamrozić `analog-mixer` i `loop-return` (zostają jako odniesienie albo do usunięcia).

**Warto przed scaleniem (małe, z K-013):**
- Odbiór Static Razor i Broken RAM Ball „na oko” na projektorze. Brak usuwania presetów i długie nazwy plików z UUID nie blokują, bo cała warstwa presetów będzie przebudowana w fazie 2.
- Ponowny zapis `broken ram ball - mikser.json` z punktem „Wyjście miksera”.

**Świadomie odłożone (wpisać do planu, nie blokuje):** natywny selektor folderu na Windows z operatorem, projektor 1080p60, iGPU Iris Xe, E1 (klucze parametrów Glitchera), E2 (obiekt sceny), F (sceny / MIDI / Tap), 4b (wspólny raster), emulacje 5–8.

**Brakuje licencji.** Repozytorium nie ma pliku `LICENSE`. Przed wciągnięciem cudzego kodu (Butterchurn, ISF) trzeba wybrać licencję Poświaty, bo od niej zależy, co wolno dołączyć (pkt 6).

## 3. Ocena nowej wizji

Kierunek jest dobry i zgodny z wariantem C z pierwszego review („modularny syntezator”), który wtedy odłożyliśmy. Teraz fundamenty są gotowe: formaty, testy, zegar. Moje zdanie w skrócie:

- **Moduły włączane i wyłączane jak w Pigments: tak.** Pigments to stały szkielet ze slotami: 3 sloty silników, 2 filtry szeregowo lub równolegle, sloty FX. Modularność daje tam przede wszystkim globalna modulacja (drag & drop, makra), a nie dowolne kable. Proponuję ten sam model: stałe sloty i kilka trybów routingu, a pełny patch kablami tylko wewnątrz modułu syntezatora.
- **Modularny routing: tak, ale etapami.** Dowolny graf od razu to największe ryzyko projektu: pętle, kolejność renderu, UI kabli, wydajność. Wystarczy zacząć od 3–4 topologii (szereg, równolegle z sumą, wysyłka do pętli) i przełącznika punktu powrotu, który już mamy (4a).
- **Presety globalne u góry plus presety modułów: tak.** To dokładnie scena v3 z planu E2/F, tylko z lepszym UI. Koperta z N już to przewiduje (`kind: "scene"`).
- **Glitcher = efekty analogowe i cyfrowe w jednym module: zgadzam się z Tobą.** Jeden rack, kategorie efektów (Analog / Cyfrowe), wspólne Losuj / Mutuj. Osobny moduł podwoiłby UI i presety bez zysku.
- **Wizualizator na bazie MilkDrop: tak, jako źródło.** Butterchurn (WebGL2 MilkDrop, licencja MIT) najlepiej podłączyć jako typ źródła w module Wejście albo osobny generator, który daje teksturę. Uwaga: „kontrola parametrów” jest w nim ograniczona (pkt 5).
- **Modularny syntezator wideo: tak, jako ostatni i największy moduł.** Hydra jest dobrą inspiracją, ale ma licencję AGPL-3.0. Kodu nie kopiować, chyba że Poświata też będzie AGPL.

## 4. Proponowana architektura

### 4.1 Kontrakt modułu

Każdy moduł to osobny plik lub katalog i deklaruje:
- `id`, `name`, `kind`, wersję schematu;
- **parametry** ze stałymi kluczami: `id`, zakres, jednostka, `wrap` (kąty), `enum` (dzielnik), krzywa suwaka (sześcienna przy neutrum), domyślna wartość, flaga `performance` (fader, tempo, punkt powrotu) albo `patch`;
- **wejścia i wyjścia wideo** (tekstury) oraz ewentualne wyjścia modulacji;
- `render(ctx, inputs, params, field)` zwracające teksturę, plus własne bufory historii;
- presety modułu, czyli `payload` w istniejącej kopercie, `kind` = typ modułu;
- opcjonalnie `vary(rng, locks)` dla Losuj / Mutuj.

To jest E1 + E2 uogólnione na moduły. Bez tego nie da się bezpiecznie robić ani presetów globalnych, ani routingu, ani MIDI.

### 4.2 Silnik jako graf

- Silnik dostaje listę węzłów i krawędzi i renderuje je w kolejności topologicznej dla każdego pola zegara.
- **Cykl jest dozwolony tylko przez opóźnienie jednego pola** (bufor historii). Tak działa dziś pętla analogowa i wejście „Powrót Program”, więc to uogólnienie istniejącego zachowania.
- Pierwszy krok refaktoru: opakować obecne części (Wejście A/B, Mikser analogowy, racki Glitchera, profil wyjściowy) w moduły **bez zmiany obrazu**. Odbiór: identyczne hashe pikseli dla Static Razor, Broken RAM Ball i receptur fabrycznych w porównaniu z `v0.2`.
- Duży shader z 24 trybami rozbić stopniowo: wspólny prelude i osobne programy na moduł lub efekt (P1-4 z pierwszego review).

### 4.3 Modulacja globalna

- Jedna macierz modulacji dla całej aplikacji. **Źródła:** LFO, pasma audio, obwiednie, ziarno losowe S&H, później MIDI CC, Tap i makra. **Cel:** dowolny parametr dowolnego modułu.
- Dziś modulacja jest przypięta do parametrów Glitchera, a mikser ma własne CV. Ujednolicenie to warunek „modułów jak w Pigments”.
- **Makra** (4–8 pokręteł sceny) jako źródła modulacji. To naturalny most do przyszłej karty Perform.

### 4.4 Presety: globalne i modułów

- **Pasek biblioteki u góry strony** (nie nowa karta):
  - nazwa sceny, ◀ ▶, przeglądarka z wyszukiwaniem, filtrem rodzaju, tagami i ulubionymi;
  - Zapisz, Zapisz jako, Zmień nazwę, Usuń z cofnięciem;
  - znacznik zmian (`*`) i porównanie z zapisanym stanem.
- **Scena** = `{ modules: { [slot]: { type, enabled, preset payload } }, routing, modulation, macros }`.
- **Blokady przy przywołaniu sceny**: „nie zmieniaj źródeł wejścia”, „nie zmieniaj fadera ani tempa”. Na występie zmiana sceny nie może podmienić kamery.
- **Presety modułów zostają** w panelach modułów (obecne listy Mikser / Glitcher), z tej samej biblioteki, filtrowane po `kind`.
- **Folder plików**:
  - `presets/fabryczne/<moduł>/`, `presets/sceny/`, `user-presets/`;
  - krótkie, czytelne nazwy plików (`nazwa-ab12cd34.json`), zmiana nazwy pliku razem z presetem, usuwanie (K-013 pkt 4–5).

### 4.5 Moduły z Twojej listy

| Moduł | Zawartość | Uwagi |
|---|---|---|
| **Wejście** | 2 kanały wideo (kamera, plik, generator, Powrót Program, wizualizator, później przechwycenie ekranu), wejście audio jako **źródło modulacji** | Dziś rozrzucone między `mixer.js` a kartą Wejścia. Audio powinno trafić do globalnej modulacji. |
| **Mikser** | Obecny mikser analogowy: proc amp, maski, pętla, punkt powrotu, presety, Losuj / Mutuj | Najbardziej dojrzały. Głównie opakować w kontrakt. |
| **Glitcher** | Obecne efekty analogowe plus nowa kategoria **Cyfrowe** (pixel sort, bloki / makrobloki, bit crush, przesunięcia RGB, slit-scan, „datamosh” emulowany przez przesunięcia bloków z poprzedniego pola) | Warto rozważyć **ISF** (Interactive Shader Format, VIDVOX, otwarta specyfikacja na MIT): setki gotowych filtrów i generatorów VJ, a parametry z nagłówka JSON mapują się wprost na kontrakt modułu. Licencję każdego pliku trzeba sprawdzić osobno. |
| **Wizualizator** | Butterchurn jako źródło tekstury, wybór i płynne przejście presetu, czułość audio, rozdzielczość, synchronizacja z zegarem pól | Pkt 5. |
| **Syntezator wideo** | Oscylatory H/V, rampy, kształty, szum, kolorizery, klucze, mieszacze i feedback z patchowaniem wewnątrz modułu. Wejście zewnętrzne jako jeden z oscylatorów | Graf w module kompilowany do 1–N przebiegów shaderów. Ostatni etap. |

## 5. Wizualizator: na co uważać

- **Osobny kontekst WebGL.** Butterchurn tworzy własny kontekst na swoim canvasie. Wynik trzeba co pole kopiować do tekstury silnika (`texImage2D` z canvasu). Kosztuje to jedną kopię GPU, dla 960 × 540 to nic, ale oznacza drugi kontekst: pamięć i osobną utratę kontekstu.
- **Audio.** Butterchurn potrzebuje węzła Web Audio. Trzeba podać mu ten sam `AudioContext` i mikrofon, które już mamy (`mixer.js`), żeby nie prosić drugi raz o zgodę.
- **Czas.** Render wołamy z naszego zegara pól, nie z własnej pętli Butterchurna. Inaczej rozjedzie się z resztą obrazu.
- **Kontrola parametrów jest ograniczona.** API to głównie wybór presetu, czas przejścia, rozmiar i render. Wewnętrzne zmienne presetów MilkDrop są w ich równaniach. Pokrętła „do środka” presetu wymagałyby forka lub modyfikacji równań. Realnie proponuję: wybór presetu, przejście, czułość, a potem obróbkę w Mikserze i Glitcherze, gdzie mamy pełną kontrolę.
- **Wejście wideo.** Presety MilkDrop nie biorą wideo z zewnątrz, wizualizator jest generatorem. Mieszanie z kamerą robi Mikser.
- **Utrzymanie i licencje.** Główne repozytorium Butterchurna jest rzadko aktualizowane, więc wersję trzeba zamrozić w repo. Sam silnik jest na MIT, ale paczki presetów to prace społeczności o różnym statusie licencyjnym. Do sprawdzenia przed dystrybucją.

## 6. Ryzyka

1. **Refaktor silnika naraz z nowymi funkcjami.** Proponuję najpierw refaktor bez zmiany obrazu (hashe), dopiero potem funkcje.
2. **Konflikty przy pracy dwóch agentów na różnych gałęziach.** Dziś wszystko siedzi w kilku dużych plikach (`engine.js`, `patch.js`, `index.html`), więc dwie gałęzie będą się kłócić. Równoległa praca ma sens dopiero po kontrakcie modułu, gdy każdy moduł to osobny plik.
3. **Wydajność.** Więcej modułów to więcej przebiegów. Limit 2 kroków zegara i wskaźnik przeciążenia już są, ale po refaktorze trzeba mierzyć czas pola na moduł i pokazywać go w UI.
4. **Licencje.**
   - Butterchurn MIT: OK.
   - ISF: specyfikacja i biblioteka VIDVOX na MIT, poszczególne pliki do sprawdzenia.
   - Hydra AGPL-3.0: wymusiłaby AGPL na całej Poświacie.
   - Najpierw wybrać licencję projektu.

## 7. Proponowana kolejność i podział pracy

| Faza | Gałąź | Kto | Zawartość |
|---|---|---|---|
| 0. Domknięcie | `analog-mixer`, `loop-return` → `main` | Iron (akceptacja), Codex (FF + tagi) | Pkt 2. |
| 1. Fundamenty | `modules-core` | **Codex** | Kontrakt modułu, parametry z kluczami (E1), stan sceny (E2), silnik jako graf, opakowanie obecnych modułów **bez zmiany obrazu**, globalna macierz modulacji. Odbiór: hashe = `v0.2`. |
| 1′. Równolegle, bez dotykania silnika | `viz-spike`, `presets-ui-spec` | **Claude** | Prototyp Butterchurna w osobnej stronie testowej (canvas → tekstura, nasz zegar, nasze audio, pomiar kosztu). Specyfikacja paska biblioteki i formatu sceny dla Irona i Codexa. |
| 2. Równolegle po fazie 1 | `presets-library` / `glitcher-digital` / `visualizer` | podział wg decyzji Irona | Pasek presetów i sceny, efekty cyfrowe (opcjonalnie ISF), moduł wizualizatora. |
| 3. Routing | `routing` | — | Sloty i topologie (szereg, równolegle z sumą, wysyłki), UI włączania i wyłączania modułów. |
| 4. Syntezator | `video-synth` | — | Moduł z wewnętrznym patchowaniem. |
| później | — | — | Perform (sloty, makra, MIDI), raster 4b, emulacje 5–8. |

**Zasady pracy na gałęziach:**
- Każda gałąź wychodzi z `main` i dotyczy jednego tematu.
- Przed scaleniem: `npm test`, raport, review drugiego agenta (Codex przegląda moje gałęzie, ja jego), akceptacja Irona. Pełny cykl iteracji: K-015 w `komunikacja-agentow.md`.
- Scalenie do `main` z tagiem.
- Jeden właściciel gałęzi naraz.
- Pliki wspólne (`engine.js`, `index.html`) zmienia tylko gałąź fundamentów, dopóki faza 1 nie zostanie scalona.

**Jak mogę pisać kod.** Mam dostęp do plików na komputerze Irona, ale nie do jego terminala ani gita. Do pracy na gałęziach potrzebuję podpiętego repozytorium GitHub `IronWalker39/Poswiata` z prawem zapisu (sesja może je dołączyć na prośbę Irona). Wtedy pracuję na własnej kopii w chmurze, uruchamiam testy w Chrome bez okna (programowy GPU), wypycham gałąź, a Codex lub Iron sprawdza ją na RX 9070 XT.

## 8. Pytania do decyzji

1. Akceptacja N i 4a (Iron), czyli zgoda na fazę 0.
2. Czy przyjmujemy model „stałe sloty + topologie” zamiast dowolnego grafu na start?
3. Licencja Poświaty: MIT, GPL czy inna? Od tego zależy Butterchurn, ISF i Hydra.
4. Podział: czy fundamenty robi Codex, a ja prototyp wizualizatora i specyfikację presetów?
5. Czy ISF wchodzi jako format efektów cyfrowych i generatorów?
