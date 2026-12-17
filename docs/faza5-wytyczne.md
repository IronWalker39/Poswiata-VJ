# Faza 5: Rozdzielczość

Autor: Claude, 2026-12-16. Wątek K-025. Podstawa: `main` = `f7deaf7` (`v0.6-input`).

## 0. Decyzje Irona i stan dzisiejszy

- **Cel:** 1080p, 2K (2560 × 1440, monitor Irona iiyama GB2791QSU) i 4K (3840 × 2160).
- **Charakter:** „Chciałbym zachować ten analogowy charakter, ale też mieć możliwość robienia ostrych jak brzytwa efektów cyfrowych.”
- **Kolejność:** najpierw próba obrazowa, potem decyzja Irona o sposobie łączenia charakterów, dopiero potem właściwa implementacja ([plan](plan.md)).
- **Sprzęt:** dedykowana karta, odniesieniem wydajności jest RX 9070 XT.

**Dziś:**
- Raster pracy to wymiary płótna `#output` (`index.html` 277, 960 × 540). Silnik bierze je stamtąd (`engine.js` 480–483: `viewport` i `size`).
- Wszystkie trzy wyświetlenia powiększa przeglądarka, bez kontroli nad filtrem:
  - monitor (`style.css` 108, `object-fit:contain`);
  - osobne okno Program, czyli kopia 2D 960 × 540 rozciągnięta CSS-em (`mixer.js` 535–537);
  - pełny ekran.
- Źródła (kształty, generator, klatki wideo, kamera, obraz) są rysowane na płótnach 2D 960 × 540 i co pole wgrywane do GPU (`engine.js` 605).
- **Parametry w pikselach rastra** (`engine.js` 29, 33, 49, 60, 66, 90; `analog.js` 24): Promień px, Wysokość pasów px, Rozmiar bloku px, Opóźnienie chromy px, Odstęp ech px, Rozmycie linii px, a także Kolumny 4–960 i Wiersze 4–540.
- **Shadery liczące w liniach i pikselach rastra:** `engine.js` 263–447 (`uv*size`, `1.0/size`). Chodzi o linie skanowania, przesunięcia chromy, fazę podnośnej, echa i krawędzie. Przy większym rastrze robią się drobniejsze.

## A. Próba obrazowa (zrobiona, K-025)

### A.1 Cel

Iron ma zobaczyć na swoim monitorze 2K (i na 1080p, jeśli może), jak te same sceny wyglądają w różnych wariantach. Potem wybiera sposób łączenia: przełącznik „Analog SD / Cyfra”, rozdzielczość per moduł albo mieszankę. Próba to **prototyp do oglądania**, a nie kod produkcyjny. Gałąź `test/resolution-trial` z `main`, bez scalania.

### A.2 Warianty

Każdy wariant renderuje te same pola, z tym samym ziarnem i tym samym czasem, do pliku w rozdzielczości docelowej:

| Wariant | Raster pracy | Na wyjście | Co pokazuje |
|---|---|---|---|
| **1 · Dziś** | 960 × 540 | powiększenie dwuliniowe, jak dziś robi przeglądarka | punkt odniesienia |
| **2 · SD miękko** | 960 × 540 | powiększenie wysokiej jakości (np. bicubic lub Lanczos w shaderze) | czy lepszy filtr wystarczy |
| **3 · SD piksele** | 960 × 540 dla 1080p i 4K; **1280 × 720** dla 1440p | najbliższy sąsiad, krotność całkowita (×2, ×4, ×2) | twarde piksele SD; przy 1440p na bazie 1280 × 720, bo 960 × 540 daje ×2,67 i nierówne linie |
| **4 · Natywnie** | rozdzielczość wyjścia | bez skalowania | ostrość „cyfrowa”, analog z drobniejszymi liniami |
| **5 · Mieszanka** | tor do Pętli włącznie w 960 × 540, potem powiększenie jak w 2, **Glitcher Program i Obróbka wyjścia w rozdzielczości wyjścia** | — | analogowa pętla plus ostre efekty cyfrowe na końcu toru |

W wariantach 4 i 5 parametry w pikselach (lista w pkt 0) są w próbie mnożone przez `wysokość rastra / 540`. Wtedy „Promień 2 px” w 1080p daje 4 px, a rozmiar zjawiska względem kadru zostaje ten sam. Kolumny i Wiersze pikselizacji są przeliczane tak samo. Linie liczone przez `uv*size.y` zostają natywne, bo to właśnie jest pytanie próby: czy drobniejsze linie się podobają. Jeśli Codex uzna, że w którymś efekcie to jawnie psuje porównanie, opisuje to w raporcie.

### A.3 Materiał

- **Trzy sceny odniesienia:** Broken RAM Ball, Broken Matrix, Crossfade Swing, każda po 6 s (300 pól PAL / 360 NTSC), bez audio (jak `test:odniesienie`).
- **Jeden mocny efekt cyfrowy:** scena testowa z Kształtami na A, a w Glitcherze Program „Kontury” (Promień 1 px, Miks 1), „Separacja RGB” (X 0,004) i „Pikselizacja” wyłączona. Dodatkowo druga wersja z „Pikselizacją” 240 × 135. Krawędzie i rozjazd kolorów najlepiej pokazują ostrość. Codex może podmienić efekt na mocniejszy, jeśli te dwa nie różnicują wariantów, i opisuje wybór.
- **Rozdzielczości wyjścia:** 2560 × 1440 (monitor Irona) i 1920 × 1080; 3840 × 2160 tylko dla wariantów 4 i 5, jedna scena, do pomiaru kosztu.

### A.4 Sposób renderu

- Offline, pole po polu z zatrzymanym zegarem, tak jak w testach (deterministycznie), a nie w czasie rzeczywistym. Źródła 2D mogą być wolne w 4K, a próba dotyczy wyglądu.
- Zapis do PNG i kodowanie wizualnie bezstratne (np. H.264 `-crf 10` lub `-qp 0`, `yuv444p` jeśli odtwarzacz Irona to obsłuży; inaczej `yuv420p` z `-crf 10`), 50 / 59,94 kl./s jak profil.
- Wyniki na dysku Irona w `test-results/k025/`, **nie w repo**. W repo tylko skrypt próby i krótki opis.

### A.5 Przeglądarka porównań

Prosta strona `tools/porownanie.html` (na gałęzi próby, otwierana przez `file://`) dla Irona:
- wybór sceny i rozdzielczości;
- klawisze **1–5** przełączają wariant w tym samym momencie klipu (zsynchronizowane `currentTime`), **Spacja** pauza, **←/→** klatka;
- pełny ekran (**F**), skala 1:1 bez dodatkowego skalowania przeglądarki (`image-rendering:pixelated` dla podglądu 1:1 albo wideo w natywnym rozmiarze);
- podpis aktywnego wariantu w rogu, który można ukryć (**H**).

### A.6 Pomiar kosztu

Dla każdego wariantu i rozdzielczości na RX 9070 XT, w czasie rzeczywistym (zwykły zegar, nie offline): średni i 99. percentyl czasu pola GPU (`EXT_disjoint_timer_query_webgl2`, jeśli dostępne, inaczej czas `render` + `finish`) oraz liczba pominiętych pól w 10 s. Osobno czas rysowania źródeł 2D przy rastrze 1080p i 4K. Wynik w tabeli w raporcie. Bez optymalizacji, to ma pokazać, gdzie będą wąskie gardła.

### A.7 Raport

`RAPORT` w K-025: lista plików, tabela kosztów, krótki opis różnic, które Codex widzi (bez rekomendacji artystycznej, to decyzja Irona), oraz uwagi techniczne do części B. „Teraz” na Irona: obejrzeć i wybrać.

## B. Implementacja

**Decyzja Irona (2026-12-16, po próbie K-025):** „podoba mi się opcja z przełączaniem między natywną rozdzielczością a skalowaniem” i „tak zróbmy, i tak trzeba przetestować którąś z opcji, a cofnąć zawsze możemy”. Przyjęte wnioski Claude'a:
- dwa tryby rastra jako **ustawienie programu, nie sceny**: **SD** (960 × 540, powiększanie na wyjściu) i **Natywny** (rozdzielczość wyjścia);
- w SD filtr wyjścia **Miękko** (Catmull–Rom, wariant 2, domyślnie) albo **Piksele** (najbliższy sąsiad, wariant 3); dzisiejszy dwuliniowy (wariant 1) odpada;
- **Mieszanka (wariant 5) odłożona** do „Odłożonych” w planie; fundament ma jej nie wykluczać;
- **scena wygląda tak samo w obu trybach, tylko ostrzej**: parametry względne wobec kadru, także liczba linii i liczba komórek pikselizacji.

### B.0 Kontrakt między koderami

Żeby Codex (silnik) i Claude Code (interfejs) pracowali równolegle, obie strony trzymają się tego API od pierwszego commita. Claude Code może do czasu scalenia B.1 używać atrapy o tym samym kształcie.

```js
engine.raster()                 // → { mode:"sd"|"native", filter:"soft"|"pixels", width, height, outputWidth, outputHeight }
engine.setRaster({ mode, filter }) // → Promise; może przeładować silnik (bufory, pamięć pętli od zera); odrzuca nieznane wartości
engine.on("raster", fn)         // po każdej zmianie, także po zmianie rozmiaru wyjścia w trybie Natywnym
engine.stats()                  // → { gpuMs, gpuP99Ms, budgetMs, skipped, windowS } z ostatnich ok. 2 s; gpu* = null, gdy brak EXT_disjoint_timer_query_webgl2
```

Ustawienie trzyma `localStorage` pod kluczem `poswiata-raster` (jak `poswiata-audio-setup`), domyślnie `{ mode:"sd", filter:"soft" }`. Odczyt i zapis klucza robi strona interfejsu (B.2), silnik tylko przyjmuje `setRaster`.

### B.1 Silnik (Codex, `feature/raster-modes`)

1. **Raster pracy z ustawienia, nie z `index.html`.** SD: 960 × 540. Natywny: rozmiar obszaru, na który idzie obraz Programu w pikselach urządzenia (okno Program, pełny ekran albo monitor w stronie z `devicePixelRatio`), zaokrąglony do parzystych, przy proporcji innej niż 16:9 z czarnymi pasami. Zmiana rozmiaru wyjścia w trybie Natywnym przelicza raster dopiero po ustaniu zmian (np. 300 ms), nie w każdej klatce przeciągania okna.
2. **Parametry względne.** Wszystko, co dziś jest w pikselach rastra (lista w pkt 0 oraz trzy nastawy profilu z `patch.js` 9–11, wskazane przez Codexa w K-025), liczone w jednostkach „px przy 540 liniach” i mnożone przez `wysokość / 540` w shaderze albo w uniformach. Wartości w scenach się nie zmieniają (dalej znaczą „px przy 540 liniach”), więc stare sceny działają bez migracji.
3. **Linie niezależne od rastra.** Efekty liczone dziś przez `uv*size.y` (linie skanowania, faza nośnej, echa liniowe, przeplot) używają stałej liczby linii 540, a nie wysokości rastra. W trybie Natywnym te same linie są rysowane ostro w wyższej rozdzielczości. Przy SD wynik bit w bit jak dziś.
4. **Pikselizacja:** Kolumny i Wiersze to liczba komórek w kadrze, bez mnożenia (inaczej niż w próbie K-025). W trybie Natywnym komórki są proporcjonalnie większe w pikselach, ten sam podział kadru.
5. **Skalowanie.** Wyjście SD: Catmull–Rom albo najbliższy sąsiad w przebiegu wyjściowym, krotność całkowita, gdy wyjście na to pozwala, czarne pasy przy innej proporcji. Wejścia (klip, kamera, ekran, obraz) do rastra pracy: zmniejszanie z uśrednianiem (mipmapy lub filtr pudełkowy), nie próbkowanie punktowe. Powroty (Program, pętla) w jednym rastrze, bez zmiany.
6. **Wyjście bez rozciągania CSS.** Monitor w stronie, okno Program i pełny ekran dostają obraz w swoich pikselach urządzenia; okno Program bez kopii 2D 960 × 540 (`mixer.js` 535–537). Sposób (`OffscreenCanvas`, drugi kontekst, `ImageBitmap`) wybiera Codex w `PROPOZYCJA`, jeśli ma wpływ na wydajność.
7. **Pomiar:** `engine.stats()` z B.0; przy okazji odstępy RAF i czas wysyłania tekstur, o które prosił raport K-025.
8. **Źródła 2D** (generator, kształty) zostają na płótnie 2D w rastrze pracy, chyba że pomiar w 4K Natywnym pokaże, że wysyłanie tekstur zjada zapas. Wtedy `PROPOZYCJA`.

Pliki: `engine.js`, `analog.js`, `patch.js`, `modules.js` (tylko jednostki), `mixer.js` (okno Program, wejścia), `media.js`, testy. **Bez `index.html` i `style.css`** (należą do B.2).

### B.2 Interfejs (Claude Code, `feature/raster-ui`)

1. **Ustawienie w sekcji „Tor wyjściowy”** po prawej, pod profilem: „Raster: [SD · 960 × 540] [Natywny · 2560 × 1440]” (przełącznik dwóch przycisków, rozmiar natywny z `engine.raster()`), a pod nim, tylko w SD, „Skalowanie: [Miękko] [Piksele]”. Zapis do `poswiata-raster`, odczyt przy starcie i wywołanie `engine.setRaster`.
2. **Potwierdzenie:** zmiana trybu czyści pamięć pętli i feedbacku, więc przy zmianie pokazuje się komunikat w polu statusu sekcji („Zmieniono raster: pamięć pętli wyczyszczona”), bez okna modalnego. W trakcie przeładowania przyciski nieaktywne.
3. **Wskaźnik czasu pola** w nagłówku WYJŚCIE obok profilu, np. „1440p · 5,0 ms”: w kolorze opisów `#a9aa99`, gdy jest zapas, a w **różu `--pink`**, gdy P99 przekracza 80 % budżetu albo są pominięte pola. Podpowiedź (`title`) z pełnymi liczbami z `engine.stats()`. Bez danych GPU pokazuje sam raster.
4. Ekrany odniesienia (laptop 1280 × 650 przy 1,5 i 2560 × 1440), bez przewijania w poziomie.

Pliki: `index.html`, `style.css`, nowy `raster-settings.js`, testy UI. **Bez `engine.js`** (atrapa API w teście do czasu B.1).

### B.3 Odbiór

1. **SD bez zmian:** `npm run test:odniesienie` względem `v0.6-input`, 12/12 śladów i 1440/1440 pól.
2. **Natywny:** trzy sceny odniesienia w 1080p i 1440p jako nowe odniesienie, zrzuty pól 60 i 240 obok SD powiększonego do tej samej wysokości. Iron ocenia, czy „wygląda tak samo, tylko ostrzej”. Po jego OK skróty pikseli zapisane jako odniesienie natywne.
3. **Linie i pikselizacja:** w Natywnym liczba linii skanowania i komórek pikselizacji w kadrze równa SD (test liczy przejścia jasności w pionie i komórki w poziomie).
4. **Wydajność:** `engine.stats()` dla Broken RAM Ball w SD, 1440p i 4K Natywnym; brak pominięć w 1440p; 4K jako informacja.
5. **Okno Program i pełny ekran:** obraz w pikselach urządzenia, bez rozciągania (porównanie z wycinkiem 1:1).
6. **UI:** przełącznik, zapis w `localStorage`, komunikat, wskaźnik w trzech stanach, oba ekrany.
7. `npm test` bez regresji.

### B.4 Poprawka po pierwszym odbiorze: wybór rozdzielczości (K-025)

Na `feature/resolution` tryb Natywny brał rozmiar małego podglądu na stronie (u Irona 738 × 416, mniej niż SD), a po przejściu na pełny ekran przebudowywał bufory i zmieniał obraz. **DECYZJA Irona:** rozdzielczość pełnego trybu wybiera się ręcznie, bo wyjściem bywa zewnętrzny projektor, a nie ekran, na którym jest podgląd.

1. **Ustawienie (Tor wyjściowy):** „Raster: [SD · 960 × 540] [Pełny]”. Przy SD jak dotąd wiersz „Skalowanie: Miękko / Piksele”. Przy Pełnym w tym samym miejscu wiersz „Rozdzielczość: 1280 × 720 / 1920 × 1080 / 2560 × 1440 / 3840 × 2160”. Domyślnie 1920 × 1080. Napis „Natywny” znika z interfejsu.
2. **Raster pracy nie zależy od okien.** Okno Program, pełny ekran i podgląd na stronie tylko wyświetlają gotowy obraz: pomniejszony albo powiększony (Miękko), wyśrodkowany, z czarnymi pasami, gdy proporcje ekranu są inne niż 16:9 (np. projektor 1280 × 800). Zmiana rozmiaru okna ani wejście w pełny ekran nie przebudowują buforów i nie zmieniają obrazu.
3. **Podgląd na stronie** przy dużym pomniejszeniu nie może migotać: uśrednianie przy zmniejszaniu (np. poziomy 2 × 2 jak przy wejściach), wybór metody należy do Codexa.
4. **API B.0 (zmiana):** `engine.raster()` → `{ mode:"sd"|"native", filter, size:"720p"|"1080p"|"1440p"|"2160p", width, height, outputWidth, outputHeight }`; `engine.setRaster({ mode, filter, size })`. `width`/`height` to raster pracy, `output*` to rozmiar wyświetlania głównego wyjścia (tylko do miernika). Zdarzenie `raster` po zmianie ustawienia i po zmianie rozmiaru wyjścia. Klucz `poswiata-raster` dostaje `size`; stary zapis bez `size` daje 1080p.
5. **Bez zmian:** SD (bit w bit jak `v0.6-input`), 540 linii, liczba komórek pikselizacji, `texelPitch` w rezonansie, sprawdzenie `MAX_TEXTURE_SIZE` (rozmiar niedostępny na GPU: przycisk wyszarzony z opisem).
6. **Kolejność na `feature/resolution`:** najpierw Codex (silnik, API, `tests/raster.cjs`), potem Claude Code (interfejs, `tests/raster-ui.cjs` z poprawką z REVIEW). Każdy uruchamia tylko te dwa testy i `npm run test:odniesienie`; Codex dodatkowo `--cost` dla 1080p, 1440p i 2160p. Potem odbiór Irona.

## C. Kolejność

1. Codex: weryfikacja części A, próba na `test/resolution-trial`, `RAPORT` w K-025. Bez kodu produkcyjnego na `main`.
2. Iron ogląda i wybiera wariant.
3. Część B: Codex (B.1) i Claude Code (B.2) równolegle, każdy na swojej gałęzi. Każdy najpierw sprawdza swoją część; jeśli coś jest niewykonalne albo zmienia obraz SD, `PROPOZYCJA` w K-025 i stop, inaczej od razu implementacja. Review Claude'a, odbiór Irona (B.3), scalenie B.1, potem B.2, wydanie `v0.7-resolution`.
