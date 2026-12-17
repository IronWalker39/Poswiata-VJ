# Logo: poświata i glitch po najechaniu

Autor: Claude, 2026-12-15. Wątek K-024. Decyzja Irona: zostaje obecne logo (limonkowy klocek ▥ i POŚWIATA, ten sam krój i kolory), z animacją jak w [podglądzie](makieta-logo-animacja.gif). „Logo powinno zostać klockiem, nie Ś.” Warianty A–D z tej samej rozmowy odrzucone.

## Zachowanie

| Stan | Wygląd |
|---|---|
| Spoczynek | Obecne logo z delikatną limonkową łuną wokół klocka i napisu. Bez ruchu. |
| Najechanie | Ok. 0,5 s glitchu: różowa i limonkowa kopia napisu rozsunięte w poziomie (zanikająco, od ok. 10 do 3 px), 1–3 cienkie pasy napisu przesunięte w bok, pas klocka ▥ przesunięty o kilka px. Łuna rośnie. |
| Kursor nad logo | Spokojnie: mocniejsza łuna i krótki zanikający powidok w prawo (2–3 limonkowe kopie o malejącej przezroczystości). Może dojść jeden pojedynczy, krótki „szarpnięty” pas w połowie. |
| Zjechanie | Łuna i powidok gasną w ok. 0,5 s do spoczynku. |

## Wymagania

- Ten sam krój systemowy co dziś (`h1` w `index.html` 30, `.logo` i `h1` w `style.css` 6–7). Bez nowej czcionki i bez obrazka zamiast tekstu.
- Najlepiej sam CSS na `.brand:hover`: `text-shadow` i `box-shadow` dla łuny, pseudoelementy z kopią napisu (np. `data-text`) i `clip-path: inset(...)` z `transform: translateX(...)` dla pasów, `@keyframes` dla glitchu. JS tylko, jeśli bez niego się nie da.
- Kopie i pasy absolutnie pozycjonowane: animacja nie zmienia wysokości nagłówka ani szerokości strony, nie przesuwa paska scen, nie łapie kliknięć (`pointer-events: none`), nie jest czytana przez czytnik ekranu (`aria-hidden`).
- `prefers-reduced-motion: reduce`: tylko zmiana łuny, bez glitchu i powidoku.
- Animacja nie może wpływać na zegar pól: tylko CSS na elementach nagłówka, bez pracy w pętli renderu.

## Odbiór

1. Zrzut spoczynku i 3–4 klatki animacji na dwóch ekranach odniesienia (laptop 1280 × 650 przy skali 1,5 i 2560 × 1440), wysłane Ironowi do oceny.
2. Nagłówek ma tę samą wysokość przed, w trakcie i po animacji; brak przewijania w poziomie.
3. Przy `prefers-reduced-motion` brak przesunięć.
4. `npm test` bez zmian, brak pominiętych pól podczas najeżdżania (krótki pomiar zegara z kursorem nad logo).
