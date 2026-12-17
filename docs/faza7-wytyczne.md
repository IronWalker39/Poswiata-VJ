# Faza 7: Efekty cyfrowe w Glitcherze

Autor: Claude, 2026-12-16. Wątek K-032. Podstawa: `main` = `8fd69ff` (`v0.8-modulation`).

## 0. Decyzje Irona (2026-12-16)

- **Zakres:** pixel sort, bloki i makrobloki, bitcrush, slit-scan, emulowany datamosh. Czytnik ISF później, w osobnej fazie.
- **Znacznik nowych efektów:** „rozróżnijmy nowe efekty innym kolorem niż stare, chciałbym szybko je identyfikować w łańcuchu, później to usuniemy”. Kolor: turkus `#2fd6c3`.
- **Historia klatek w pełnej rozdzielczości** także w 4K: „zobaczmy, jak będzie działał wariant B, najwyżej się z tego wycofamy”. Pomiar pamięci i kosztu jest częścią odbioru; jeśli 4K się nie sprawdzi, wracamy do historii ograniczonej do 1080p.

**Dziś:** efekty Glitchera to tryby jednego shadera (`engine.js` 4–103, `mode` 1–19), pętla łańcucha w `engine.js` (`runChain`), pamięć efektu tylko jako jeden bufor `output` (Feedback klatkowy) albo `sample` (RAM bend). Parametry w „px przy 540 liniach” od fazy 5, modulacja od fazy 6.

## A. Wspólne zasady

1. **Zgodność:** `npm run test:odniesienie` 12/12 śladów i 1440/1440 pól bez zmian. Istniejące tryby shadera nie mogą zmienić wyniku ani o bit; nowe efekty najlepiej we własnych programach albo gałęziach shadera, które nie dotykają starych.
2. **Jednostki:** rozmiary w px przy 540 liniach (jak w fazie 5), liczba bloków i komórek względem kadru. W SD i w Pełnym efekt wygląda tak samo, tylko ostrzej.
3. **Modulacja:** parametry ciągłe z flagą `modulowany` (faza 6). Wybory (kierunek, klucz, tryb dithera) bez modulacji. Wyzwalacze (np. I-klatka w datamoshu) jako parametr 0…1 z progiem 0,5, żeby dało się je wyzwalać S&H, Random albo makrem.
4. **Losuj / Mutuj:** nowe efekty biorą udział; parametry, które zmieniają ilość pamięci (głębokość historii slit-scan), mają `losowanie: "zachowaj"`.
5. **Determinizm:** szum i losowość z ziarna i numeru pola (jak `analog` i `ram`), żeby testy mogły porównywać skróty pikseli.
6. **Zasoby:** bufory efektu tworzone przy dodaniu, zwalniane przy usunięciu efektu, przy zmianie rastra (faza 5) i przy wczytaniu sceny. Błąd przydziału pamięci GPU nie wywraca programu: efekt przechodzi w bypass z komunikatem na karcie („Za mało pamięci GPU: zmniejsz głębokość”).
7. **Znacznik (tymczasowy):** typ efektu ma flagę `nowy: true`. Karta efektu z ramką i nazwą w `#2fd6c3`, na liście „Dodaj” prefiks „◆ ”, a moduł Glitchera w pasie TOR dostaje małą turkusową kropkę, gdy w jego łańcuchu jest nowy efekt. Usunięcie znacznika to jedna zmiana flagi i jednej reguły CSS.

## B. Efekty

### B.1 Bitcrush · głębia i dither
Bity 1–8 (wspólne) i rozjazd kanałów (R/G/B mniej lub więcej bitów), przestrzeń RGB albo YUV, dither: brak / Bayer 4×4 / Bayer 8×8 / szum, skala dithera w px przy 540, Miks. Jeden przebieg. Cel: ≤ 0,5 ms w 1440p.

### B.2 Makrobloki · błędy kodeka
Rozmiar bloku 8 / 16 / 32 px przy 540, prawdopodobieństwo uszkodzenia, przesunięcie bloków (maks. px), kwantyzacja (uproszczenie wnętrza bloku: od średniej bloku do pełnej treści), przesunięcie chromy w blokach 2× większych, **zamrożenie bloków** (blok bierze treść z poprzedniego wyjścia efektu, więc efekt ma pamięć `output`), tempo zmian w Hz, ziarno, Miks. Cel: ≤ 1 ms w 1440p.

### B.3 Pixel sort
Kierunek poziomo / pionowo, klucz jasność / barwa / nasycenie, próg dolny i górny (sortowane są tylko odcinki z kluczem w przedziale), maks. długość odcinka (px przy 540), kolejność rosnąco / malejąco, Miks. Metoda na GPU do wyboru kodera (np. sortowanie bitoniczne w odcinkach ograniczonej długości albo transpozycje parzyste-nieparzyste z postępem rozłożonym na pola, co samo daje „płynące” sortowanie). Jeśli wybrana metoda zmienia wygląd z pola na pole, parametr „Prędkość sortowania”. Cel: ≤ 4 ms w 1440p; w 4K informacyjnie.

### B.4 Slit-scan
Bufor pierścieniowy ostatnich N klatek wejścia efektu (`TEXTURE_2D_ARRAY`, RGBA8, raster pracy), **Głębokość 2–120 klatek** (`losowanie: "zachowaj"`), oś: poziomo / pionowo / promieniowo / mapa z luminancji wejścia A lub B, odwrócenie czasu, krzywa liniowa / sinus, przesunięcie (przewijanie osi w czasie, Hz), Miks. Na karcie szacowana pamięć („Historia: 120 × 2560 × 1440 · 1,77 GB”). Cel: ≤ 1 ms GPU w 1440p; pamięć zgodnie z wyliczeniem.

### B.5 Datamosh (emulowany)
Emulacja P-klatek bez I-klatek: szacowanie ruchu między bieżącym a poprzednim wejściem przez dopasowanie bloków (blok 8 / 16 / 32 px przy 540, zasięg szukania px) na zmniejszonym obrazie, a wynik to **poprzednie wyjście przesunięte o wektory** plus resztka nowego obrazu. Parametry: Mosh 0…1 (ile starego obrazu zostaje), blok wektorów, zasięg, wzmocnienie ruchu ×, pamięć wektorów (wektory z poprzednich pól), rozjazd chromy, **I-klatka** (wyzwalacz 0…1, > 0,5 = świeży obraz), Miks. Bufory: poprzednie wejście, poprzednie wyjście, tekstura wektorów. Cel: ≤ 3 ms w 1440p.

## C. Kolejność (Claude Code, `feature/digital-effects` z `main`)

Codex ma mało tokenów, więc całość robi Claude Code, w dwóch etapach z review pomiędzy nimi.

1. **Etap 1:** zasoby efektów (A.6), znacznik (A.7), Bitcrush, Makrobloki, Pixel sort. Najpierw sprawdzenie, czy nowe efekty da się dodać bez zmiany starych trybów (A.1); jeśli nie, `PROPOZYCJA` i stop. `RAPORT`, review Claude'a, Iron ogląda na gałęzi.
2. **Etap 2:** Slit-scan, Datamosh, pomiar: GPU śr./P99, pominięte pola i pamięć GPU (szacunek z rozmiarów buforów) dla SD, 1080p, 1440p i 2160p, z panelem Modulatory rozwiniętym, Broken RAM Ball + nowy efekt w Glitcherze Program. Test braku pamięci przez podstawienie przydziału. `RAPORT`, review, odbiór Irona.
3. Jeśli Codex będzie miał tokeny: niezależny pomiar etapu 2 jak w K-031.
4. Wydanie `v0.9-digital`.

## D. Testy

Nowy `tests/efekty-cyfrowe.cjs`:
- skróty pikseli każdego efektu przy stałym ziarnie i polu (SD i 1080p);
- bitcrush: liczba poziomów w kanale równa 2^bity;
- pixel sort: w każdym sortowanym odcinku klucz monotoniczny, poza przedziałem progów piksele bez zmian;
- makrobloki: przy prawdopodobieństwie 0 i kwantyzacji 0 obraz równy wejściu;
- slit-scan: syntetyczne klatki z numerem w kolorze, wiersz y bierze klatkę zgodną z krzywą;
- datamosh: nieruchome wejście daje stabilne wyjście, I-klatka daje wejście;
- zasoby: dodanie i usunięcie efektu, zmiana rastra, wczytanie sceny bez wycieku (liczba tekstur), komunikat przy podstawionym błędzie przydziału;
- znacznik: karta, lista „Dodaj” i kropka w TOR.

Do tego `npm run test:odniesienie`, `node tests/modulacja.cjs` (modulacja nowych parametrów) i zrzuty kart na obu ekranach odniesienia.
