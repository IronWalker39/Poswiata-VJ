# Plan rozwoju Poświaty

Stan na 2026-12-16. Utrzymuje Claude; zmiany kolejności decyduje Iron. Szczegóły każdej fazy są w jej wytycznych i wątku K-0xx.

Iron 2026-12-14: „zróbmy tak, jak będzie najefektywniej”. Kolejność ułożona według zależności: każda faza korzysta z poprzedniej, a widoczny efekt pojawia się w każdej.

| Faza | Zakres | Wątek / wersja | Stan |
|---|---|---|---|
| 0 | Domknięcie N i punktu powrotu, porządek gałęzi | K-019 · `v0.2-powrot` | wydana |
| 1 | Szkielet modułów, scena, silnik jako graf | K-020 · `v0.3-module-skeleton` | wydana |
| 2 | Pasek scen, biblioteka, sceny fabryczne, pula klipów | K-021 · `v0.4-scene-bar` | wydana |
| 3 | **Tor modułów:** pas TOR w stylu slotów (makieta A), włącznik ⏻ zielony / różowy bypass, trasy jako układy włączników na jednym grafie, przygotowanie grafu pod patchbay, usunięcie starych formatów | K-022 · [faza3-wytyczne.md](faza3-wytyczne.md) · `v0.5-module-chain` | wydana |
| 4 | **Wejście:** źródła dźwięku (wejście audio, dźwięk systemu, dźwięk klipu), pasma z regulacją i splitter częstotliwości, sterowanie klipem, przechwycenie ekranu, obraz statyczny | K-023 · [faza4-wytyczne.md](faza4-wytyczne.md) · `v0.6-input` | wydana |
| 5 | **Rozdzielczość:** raster jako ustawienie programu w „Tor wyjściowy”. **SD** 960 × 540 (obraz bit w bit jak w `v0.6-input`) ze skalowaniem Miękko (Catmull–Rom) albo Piksele (całkowita krotność). **Pełny** w wybranej ręcznie rozdzielczości 720p / 1080p / 1440p / 2160p, niezależnej od okien, bo wyjściem bywa projektor (Iron 2026-12-16). Parametry względne wobec 540 linii, stała liczba linii i komórek pikselizacji, każde wyjście w pikselach urządzenia, miernik rastra i czasu GPU. Koszt Broken RAM Ball na RX 9070 XT: ok. 3 / 5 / 10 ms dla 1080p / 1440p / 2160p | K-025 · [faza5-wytyczne.md](faza5-wytyczne.md) · `v0.7-resolution` | wydana |
| 6 | **Globalna modulacja i makra:** dowolny sygnał (pasma i głośność audio, LFO, makro) do dowolnego parametru z flagą `modulowany`, 4–8 makr w scenie. **Wprost obejmuje Mikser** (Iron 2026-12-15): crossfader, maska (rozmiar / próg, miękkość), proc amp Kanałów A/B i parametry Pętli, dziś bez modulacji albo z osobnym CV Pętli, które ma przejść na wspólny mechanizm. **Nowe modulatory** (Iron 2026-12-15): **Sample & Hold** (próbkuje wybrany sygnał, np. pasmo, LFO albo szum, w rytm zegara i trzyma wartość do następnego taktu), **Random** (losowe wartości w zadanym tempie, schodkami albo płynnie, z ziarnem zapisanym w scenie), **własne przebiegi LFO rysowane myszą** (edytor punktów z wygładzaniem, przebieg zapisany w scenie i w presetach). **Interfejs modulatorów** (Iron 2026-12-15, „jedno i drugie”): wspólny, zwijany panel „Modulatory” widoczny na każdej zakładce, bez nowej zakładki. Zwinięty to jeden pasek z małymi podglądami przebiegów (LFO, S&H, Random, pasma i głośność), rozwinięty pokazuje pełne ustawienia. Miejsce: prawa kolumna pod WYJŚCIEM, zwijana sekcja w tym samym stylu co „Tor wyjściowy” (Iron: „dajmy je po prawej stronie, tak jak tor wyjściowy”), na obu ekranach. Przed implementacją makiety obu ekranów. **K-030:** 4 stałe sloty (typ do wyboru), 8 makr, do 2 źródeł na parametr, przypisanie przeciągnięciem; makiety zaakceptowane. Wydane: kolory źródeł M1–M4 (pomarańcz, koral, niebieski, mięta), makra w 8 odcieniach fioletu, osobny pas zakresu na każde źródło; koszt w 1440p bez strat (K-031) | K-030 · [faza6-wytyczne.md](faza6-wytyczne.md) · `v0.8-modulation` | wydana, szlify później |
| 7 | **Efekty cyfrowe w Glitcherze:** pixel sort, bloki i makrobloki, bitcrush, slit-scan, emulowany datamosh (Iron 2026-12-16). Nowe efekty tymczasowo oznaczone turkusem `#2fd6c3`. Historia klatek w pełnej rozdzielczości także w 4K na próbę. Czytnik ISF przeniesiony do osobnej fazy | K-032 · [faza7-wytyczne.md](faza7-wytyczne.md) · `v0.9-digital` | implementacja, etap 1 |
| 8 | **Perform:** sloty scen pod ręką, makra, MIDI, Tap tempo | — | plan, po fazie 6 |
| 9 | **Patchbay:** kable między gniazdami modułów, bufory opóźnienia na krawędzi | — | plan, po fazie 3 |
| 10 | **Syntezator wideo:** oscylatory, rampy, klucze i feedback z patchowaniem w module | — | plan, na koniec |

**Paleta (Iron, 2026-12-15, „na ten moment”):** A „Neonowy CRT” ([podgląd](paleta.png)). Tło `#111211`, tekst `#eeeede`, limonka `#d8fa61` (włączone, Bas, LFO 1), róż `#fd89c6` (wyłączone, Góra, LFO 2), cyjan `#5ee3ff` (Głośność, audio), fiolet `#b494ff` i jego 8 odcieni (makra od fazy 6); sloty M1–M4: `#ffa24c` `#ff5f6d` `#5b8cff` `#57f0a8`, opisy `#a9aa99`.

**Sprzęt docelowy (Iron, 2026-12-14):** komputer z dedykowaną kartą graficzną, także jeśli będzie to laptop. Grafiki zintegrowane (np. Iris Xe) nie są celem: „Do takich rzeczy trzeba mieć hardware”. Odniesieniem wydajności jest RX 9070 XT.

**Rozdzielczość (Iron, 2026-12-14/15):** cel to 1080p, 2K (monitor Irona) i 4K. „Chciałbym zachować ten analogowy charakter, ale też mieć możliwość robienia ostrych jak brzytwa efektów cyfrowych.” Faza 5 zaczyna się od próby obrazowej: trzy sceny odniesienia i jeden mocny efekt cyfrowy w wersjach SD powiększone miękko, SD powiększone na twarde piksele i natywna rozdzielczość, jako krótkie klipy do obejrzenia na monitorze 2K i projektorze. Dopiero potem decyzja o sposobie łączenia. Uwaga techniczna: 960 × 540 skaluje się całkowicie do 1080p (×2) i 4K (×4), ale do 1440p o ×2,67; dla 2K trzeba sprawdzić np. bazę 1280 × 720 (×2) albo miękkie skalowanie, bo przy niecałkowitej krotności linie skanowania wychodzą nierówne.

**Ekrany odniesienia (Iron, 2026-12-15):** interfejs projektujemy i testujemy na dwóch ekranach: laptop 1280 × 650 przy skali 1,5 (1080p z 150% w Windows; „chciałbym, aby działało też OK na laptopie, które często mają wielkość na 150%”) oraz monitor Irona 2560 × 1440. Kryterium: na laptopie nic nie wychodzi poza ekran w poziomie, a monitor WYJŚCIE jest widoczny bez przewijania. Telefonu i wąskich ekranów nie projektujemy ani nie testujemy; istniejące reguły zostają. Optymalizacja CSS i wąskich ekranów na koniec, po fazie 9 („CSS zoptymalizować na koniec fazy 9”).

**Otwarte źródło (Iron, 2026-12-17, K-034):** licencja MIT. Praca w prywatnym repo; do publicznego trafiają tylko `main` i tagi wydań z oczyszczoną historią, pierwsza publikacja po `v0.9-digital` ([procedura](publikacja.md)). Cudzy kod tylko na licencjach liberalnych, wpis w `THIRD_PARTY.md`.

**Zasada zgodności (Iron, 2026-12-14):** odniesieniem obrazu są tylko sceny Irona: Broken RAM Ball, Broken Matrix i Crossfade Swing. Pozostałe presety i katalogi są materiałem bez gwarancji wyglądu, a stare formaty można usuwać. „Ważne, aby zrobić dobry program. Potem będziemy robić presety.”

**Dlaczego ta kolejność.** Faza 3 to głównie interfejs, bo silnik umie wyłączać moduły od fazy 1. Daje szybki, widoczny efekt i porządkuje graf przed patchbayem. Faza 4 dostarcza sygnały audio, których potrzebuje modulacja (6). Rozdzielczość (5) idzie przed efektami cyfrowymi (7), bo pixel sort, bloki i slit-scan bardzo zależą od rozmiaru piksela i lepiej od razu pisać je pod 1080p, 2K i 4K niż potem przerabiać. Faza 6 daje makra, bez których Perform (8) byłby tylko listą scen.

**Do sprawdzenia i szlify (Iron, 2026-12-16):**
- **Pixel sort (klasyczny, K-032):** sprawdzić klucz (przy „jasności” dziwny wygląd, „jakby zmieniał kierunek”) i kierunek „rosnąco” (dziś w pionie od dołu do góry), test klucza na syntetycznym obrazie, to samo w wersji legacy. „Fajny efekt wyszedł”, więc najpierw ocena Irona, co zostawić.
- Szlify fazy 6 po graniu (Iron: „będziemy szlifować później”).
- **Kandydat na kolejną fazę:** odtwarzanie klipu wstecz i ping-pong (K-023, K-033): próba Codexa potwierdziła wykonalność w `file://` przez WebCodecs (dekodowanie sprzętowe, własny demuks MP4/MOV, bez czarnych pól). Start: bufor do 3 s w 1080p i 1 s w 4K, limit ok. 2 GB; ryzyka to pamięć i strumieniowe uzupełnianie w 4K. Termin decyduje Iron.
- Karty efektów: wybory jako listy zamiast suwaków 0/1/2, etykiety bez łamania w środku słowa (K-032).

**Odłożone, bez terminu:**
- inna struktura Broken RAM Ball w rastrze Natywnym (K-025, decyzja Irona: zostaje, „daje nowe możliwości”); jeśli kiedyś przeszkodzi, parametr pętli „skala rezonansu” z wyborem SD / raster;
- tryb rastra „Mieszanka” (wariant 5 z K-025: tor do Pętli w SD, Glitcher Program i Obróbka w rozdzielczości wyjścia); fundament z fazy 5 ma go nie wykluczać;
- wykrywanie uderzeń i BPM z audio, osobny plik audio jako podkład (poza zakresem fazy 4, Iron 2026-12-14);
- wizualizator MilkDrop / Butterchurn (decyzja Irona, K-014);
- „wersja 2” toru: dodawanie modułów, kilka tego samego typu, zmiana kolejności (Iron, 2026-12-14: na razie moduły stałe, bo trudne do testów);
- folder klipów z trwałym dostępem (File System Access);
- przyciąganie Mutuj do środka (K-016);
- czyszczenie pętli przy zmianie punktu powrotu, `recallGlitch` i tempo starych presetów tablicowych (K-013);
- próba na fizycznym projektorze 1080p60;
- czytnik shaderów ISF (Iron 2026-12-16: później, osobna faza; tylko licencje liberalne, wpis w `THIRD_PARTY.md`);
