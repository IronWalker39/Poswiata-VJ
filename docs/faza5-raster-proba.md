# K-025 B.1 · Odbiór trybów rastra

Gałąź `feature/raster-engine` z `main` (`83c0bc4`). Commit `af37c3a` przenosi `d0f0672` przez cherry-pick. Silnik i nastawy rezonansu pozostają bez zmian. Po review zmienił się tylko sposób przechowywania wyników obrazowych i dokumentacja.

## Porównania do obejrzenia

**Po lewej SD Miękko, po prawej Natywny.** To samo pole, bez dźwięku, NTSC, RGBA16F. Każda połowa to środkowy wycinek 320 × 192 px, w skali 1:1. Przy powiększeniu 100% jeden piksel pliku odpowiada jednemu pikselowi wyjścia. Rozdzielczości w tabeli dotyczą pełnej klatki.

Wszystkie 12 wycinków porównano po dekodowaniu z tymi samymi prostokątami oryginałów. Piksele RGBA są identyczne. Największy PNG ma 379 151 B, komplet 3 080 304 B. Pełne pary (142 473 536 B) pozostają lokalnie w `test-results/raster/`. Ich sumy SHA-256 zgadzają się z pierwotnymi obrazami. Poniższe pomiary Y′ dotyczą pełnych kadrów.

| Scena | 1080p · pole 60 | 1080p · pole 240 | 1440p · pole 60 | 1440p · pole 240 |
|---|---|---|---|---|
| Broken RAM Ball | [1:1](raster-ball-1080-60-crop.png) | [1:1](raster-ball-1080-240-crop.png) | [1:1](raster-ball-1440-60-crop.png) | [1:1](raster-ball-1440-240-crop.png) |
| Broken Matrix | [1:1](raster-matrix-1080-60-crop.png) | [1:1](raster-matrix-1080-240-crop.png) | [1:1](raster-matrix-1440-60-crop.png) | [1:1](raster-matrix-1440-240-crop.png) |
| Crossfade Swing | [1:1](raster-swing-1080-60-crop.png) | [1:1](raster-swing-1080-240-crop.png) | [1:1](raster-swing-1440-60-crop.png) | [1:1](raster-swing-1440-240-crop.png) |

W Broken Matrix i Crossfade Swing rozkład świateł jest bliski SD. Na polu 240 w 1440p średnia jasność Y′ i odchylenie standardowe w skali 0–255 wyniosły odpowiednio 17 / 24 w obu wersjach Broken Matrix oraz 50 / 34 i 50 / 35 w Crossfade Swing.

**Broken RAM Ball.** W Natywnym środek kuli jest jaśniejszy, a ukośne pasy są gęstsze już na polu 60. Iron zaakceptował tę cechę w K-025 i pozostawił minimum rezonansu w tekselach rastra. Dla całego kadru 1440p średnia Y′ i odchylenie wynoszą 81 / 67 w SD oraz 94 / 78 w Natywnym. Na polu 60 jest to 85 / 66 i 88 / 74. Wczesny wariant wzmacniał sygnał aż do wybielenia obrazu. Przy zerowym rozmyciu różnica drugiego rzędu w rezonansie musi porównywać sąsiednie próbki tekstury. Dlatego techniczne minimum wynosi jeden rzeczywisty teksel. Nastawa rozmycia nadal jest względna. Minimalny odstęp kompiluję jako stałą, bo dzielenie w czasie wykonania zmieniało zaokrąglenia w SD (`engine.js` 175–182 i 448). Test w `tests/raster.cjs` 200–270 pilnuje jasności i kontrastu. Skróty Natywnego czekają na akceptację obrazu.

## Wydajność

Wyniki z pierwszego raportu B.1 dla tego samego kodu silnika. Po przeniesieniu na nową gałąź powtórzono `npm test` i sprawdzono wycinki bez ponownego pomiaru GPU.

Windows, Node 26.15.0, Chrome 159.0.8154.59 bez okna, RX 9070 XT, ANGLE D3D11, WebGL2 RGBA16F. Dwie kolejne serie po raporcie B.2 Claude Code, bez równoległych testów Chrome po stronie Codexa. Nie obserwowałem procesów drugiego kodera. Broken RAM Ball, jedno wyjście wielkości okna, 3 s rozgrzewki, potem pięć odczytów `engine.stats()` co 2 s. Budżet pola wynosi 16,683 ms. Średnia GPU jest średnią z pięciu okien, P99 w tabeli jest **najwyższym P99 z tych okien**. Pominięcia to przyrost licznika zegara przez około 10 s.

| Seria | Wyjście | GPU śr. ms | GPU P99 ms | RAF P99 ms | Wysłanie źródeł P99 ms | Pominięte |
|---|---|---:|---:|---:|---:|---:|
| A | SD → 1440p | 0,986 | 1,307 | 4,200 | 0,100 | 0 |
| A | 1440p | 4,956 | 5,384 | 4,300 | 0,100 | 0 |
| A | 2160p | 10,238 | 11,013 | 3,600 | 0,100 | 0 |
| B | SD → 1440p | 1,012 | 1,304 | 4,300 | 0,100 | 0 |
| B | 1440p | 4,964 | 5,382 | 4,300 | 0,100 | 0 |
| B | 2160p | 10,249 | 10,961 | 4,000 | 0,100 | 0 |

Zapytania `EXT_disjoint_timer_query_webgl2` mierzą pole i przebiegi prezentacji. Przy dwóch polach w jednym RAF prezentacja obciąża drugie. Bez rozszerzenia czasy GPU są `null`. Wysyłanie to czas CPU w wywołaniach `texSubImage2D` źródeł i maski, z ograniczoną precyzją zegara przeglądarki. Faktyczna praca GPU może zakończyć się później. Nie stwierdziłem utraty zapasu wymagającej przeniesienia generatorów i kształtów na GPU. Wynik 4K dotyczy tej sceny i jednego wyjścia.

## Implementacja i próby

- `engine.js` 773–957, `mixer.js` 541–600 i 749–780. API B.0 na `videoEngine` i `window.engine`. Okno Program wyznacza raster, pełny ekran monitora w stronie ma pierwszeństwo. Zmiana rozmiaru po 300 ms bez kolejnej zmiany. Zmiana rastra pracy czyści bufory historii. Sam filtr zachowuje historię. Sygnał ma 540 logicznych linii. Ułamek UV równy p / 540 daje p × wysokość / 540 pikseli. Liczba komórek pozostaje stała.
- Każde wyjście ma własny kontekst WebGL2 i bufor w pikselach urządzenia. SD Miękko używa Catmulla–Roma przy powiększaniu, SD Piksele całkowitej krotności i czarnych pasów, gdy jest miejsce. Przy 2560 × 1440 daje to środkowe 1920 × 1080. Mniejsze podglądy w trybie miękkim korzystają z mipmap. Fizyczny monitor niższy niż 540 pikseli nie pokaże wszystkich linii jednocześnie.
- `mixer.js` 248–266. Redukcja wejść przez kolejne uśrednianie 2 × 2 i końcowe dopasowanie. Kształty i maski zachowują współrzędne oraz fazy, ich płótna dostają raster pracy.
- `npm run test:odniesienie` wobec `v0.6-input` (`8aa0ecc`) dał 12/12 zgodnych śladów i 1440/1440 identycznych pól SD przed skalowaniem. `npm test` przeszedł 26/26, w tym obciążenie i Program. `node tests/raster.cjs` potwierdził 540 pasm profilu, 270 pasm zakłóceń analogowych i 240 kolumn w 540p, 1080p oraz 1440p. Sprawdził też filtrowanie wejścia 4:1, powiększenie ×2, pasy, zmianę rozmiaru, błędne wartości API, brak rozszerzenia, wygaśnięcie pominięć i zgodność całego obrazu Program oraz pełnego ekranu 1920 × 1080 przy DPR 1,5.
- Dodatkowo w izolowanym profilu podstawiłem w Playwright trzy pliki interfejsu B.2 z `bc1fd06` bez scalania gałęzi. W 1280 × 650 przy DPR 1,5 oraz 2560 × 1440 przy DPR 1 działały wybór Pikseli, przełączenie na Natywny, komunikat, zapis i odczyt po przeładowaniu, pomiar GPU i brak poziomego przewijania. Osobne próby stanów kolorystycznych wskaźnika wykonał Claude Code w B.2.

Po `npm ci` uruchom w katalogu projektu

```sh
npm test
npm run test:odniesienie
node tests/raster.cjs
node tests/raster.cjs --shots
node tests/raster.cjs --crops
node tests/raster.cjs --cost
```

`--shots` zapisuje pełne pary w ignorowanym przez Git `test-results/raster/`, np. `raster-ball-1440-240.png`. `--crops` czyta zapisane pary i tworzy w `docs/` tylko pliki z końcówką `-crop.png`. Jeśli pełne pary są już na dysku, wystarczy `--crops`. `--cost` zapisuje lokalne próbki w `test-results/raster-cost.json`. Pomiary wykonuj po zamknięciu innych testów sprzętowych.
