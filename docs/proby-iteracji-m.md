# Próby presetów miksera M0–M3

11 grudnia 2026. Windows, Chrome 159.0.8154.58, Playwright Core 1.62.1, Radeon RX 9070 XT przez ANGLE Direct3D 11. Testy startowały przez `file://` w oddzielnym profilu. Oryginały w `user-presets/` mają tę samą treść w M0 i M3.

| Etap | Opublikowana rewizja | Próba |
|---|---|---|
| M0 | `83e29c2` | `npm run test:mikser` i `npm run test:trasa` przed poprawkami |
| M1 | `ff6d6c1` | Mieszana biblioteka, błąd zapisu, migracja, odtworzenie pary Broken RAM Ball |
| M2 | `830ef45` | Trasa, zachowanie historii i odczyty obu pętli w RGBA16F i RGBA8 |
| M3 | `dcf42d3` | `npm test`, `npm run test:wariacje` i porównanie z archiwum M0 |

## Biblioteka i sterowanie

- W selektorze próbnej biblioteki pojawiły się cztery czytelne wpisy z sześciu. Po dodaniu siódmego i dwóch przeładowaniach wszystkie sześć pierwotnych rekordów było głęboko równe oryginałom, włącznie z przyszłą wersją, dodatkową pozycją pętli, obcym polem v2 i błędnym wpisem. Przy błędzie zapisu liczba wpisów pozostała stała. Uszkodzony JSON zachował pierwotną treść, a eksport bieżącego miksu działał.
- Krótka pętla v1 otrzymała historyczny zoom 1,015, powrót spoza zakresu ograniczono do 1. Przy imporcie Broken RAM Ball zachował ręczny gain 1,17. Wstawienie nowego parametru przed zoomem do próbnej definicji nie przesunęło zoomu ani obrotu z pliku v1. Próba importu Static Razor na karcie Mikser pozostawiła miks identyczny.
- Na trasie Mikser → Glitcher najpierw załadowano Glitcher Broken RAM Ball, potem mikser v1. Po ponownym uruchomieniu toru i imporcie miksera z nazwanego v2 stan i 9/9 pól były identyczne w obu formatach historii. Static Razor dał 9/9 również w oknie Program podczas zmiany kart. Oba patche Glitchera v2 przeszły import. Dawna biblioteka Glitchera odtworzyła 1×/1.
- Po 0,46×/4 → „Fosfor i smugi” odczyt pozostał 0,46×/4. Pozostały też fader, maska, A/B i CV. Dalszy obraz różnił się od kontrolnego powtórzenia z ręcznie wyczyszczoną pętlą. Pełny miks odtwarzał własne tempo również przy włączonych blokadach.
- Przy 0,6°/pole odczyt PAL wyniósł 30 → 7,5°/s przy 0,25×/1 oraz 30 → 1,875°/s przy 0,25×/4. NTSC dał 35,964 → 8,991°/s przy 0,25×/1. Osobno sprawdzono odczyty klatkowe wszystkich ośmiu fabrycznych feedbacków. „Wir sprzężenia” pracował przy 0,25×/1, „Ogon komety” przy 0,35×/1. Oba zachowały analogowe 0,46×/4. Na ruchomej planszy po 2 s Wir miał jasny pastelowy ślad (Y′ 0,912, σ 0,033). W Ogonie komety siatka była wyraźniejsza (Y′ 0,855, σ 0,106).
- Dla Losuj i Mutuj powtórzono gest z tym samym ziarnem i stanem, każdą blokadę z osobna oraz undo. Eksport wykazał identyczność powtórzeń. Ręczne przesunięcie chronionego fadera do 23% przetrwało cofnięcie. Liczba presetów pozostawała stała do ręcznego zapisu. Dla 32 mutacji sprawdzono lokalny zasięg ruchu w przestrzeni suwaka.

## Obraz po 2 s PAL

Dwa warianty szczegółowej planszy zawierają szachownicę, rampę barwną, ukośne pasy i siatkę. Oba kanały przesuwają się w przeciwnych kierunkach. Na drugiej planszy zamieniono źródła i częstotliwość pasów. Każda próba zaczyna się od nowego dokumentu z pustą historią. Trasa Mikser, raster 960 × 540, RGBA16F, próbka Programu 160 × 90. Dla M0 podano Mulberry32 wyłącznie na czas kliknięcia Losuj. M3 otrzymał to samo ziarno przez kontrolkę. W obu wersjach pozostawiono domyślne zachowanie gestu.

Y′ = (0,299R + 0,587G + 0,114B) / 255. Jasność to średnia pola 100, kontrast to odchylenie przestrzenne σ tego pola. Δ to średnia bezwzględna różnica lumy pól 99 i 100, obejmująca ruch źródeł i toru. Progi odbioru to średnia poza 0,03–0,97 lub σ poniżej 0,02.

| 32 ziarna | Zakres średniej Y′ | Zakres σ | Zakres Δ | Ziarna poza progami |
|---|---:|---:|---:|---|
| M0, plansza 1 | 0,125–0,742 | 0,0186–0,273 | 0,0051–0,2311 | 27, niski kontrast |
| M3, plansza 1 | 0,248–0,510 | 0,0388–0,201 | 0,0079–0,1703 | brak |
| M0, plansza 2 | 0,135–0,763 | 0,0209–0,261 | 0,0041–0,2246 | brak |
| M3, plansza 2 | 0,244–0,513 | 0,0363–0,195 | 0,0061–0,1570 | brak |

Ziarno 27 w M0 na pierwszej planszy dało Y′ 0,254 przy σ 0,0186. Siatka prawie zlała się z tłem. Po zmianie czytelne są oba kierunki wzoru. W M3 ziarna 5 i 6 dały przygaszony, miękki ślad, a 14 wyraźne drobne prążki. Żadna próba nie przekroczyła progów jasności.

![Porównanie pól Programu po dwóch sekundach dla sześciu ziaren na obu planszach](porownanie-m0-m3.png)

Od góry: M0 na planszach 1 i 2, następnie M3 na planszach 1 i 2. Kolejne kolumny pokazują ziarna 27, 5, 6, 12, 14 i 29.

| Skrajne ziarna ruchu | Efektywny obrót °/s | Efektywny zoom ×/s |
|---|---:|---:|
| M0 · 20 | −386,40 | 0,01734 |
| M0 · 12 | +442,90 | 0,000877 |
| M0 · 28 | +354,53 | 246,79 |
| M3 · 29 | −9,316 | 1,0034 |
| M3 · 12 | +6,024 | 0,8990 |
| M3 · 6 | −0,124 | 1,0870 |

Osiem pełnych miksów dało identyczne pliki PNG w M0 i M3 na obu planszach (16/16). Wartości poniżej to kolejno średnia Y′, σ i Δ.

| Miks | Plansza 1 | Plansza 2 |
|---|---:|---:|
| Czyste A/B | 0,488 / 0,127 / 0,042 | 0,488 / 0,127 / 0,043 |
| Rozbieg taśmy | 0,420 / 0,080 / 0,020 | 0,423 / 0,074 / 0,017 |
| Spirala fosforu | 0,428 / 0,074 / 0,020 | 0,430 / 0,065 / 0,018 |
| Negatyw w kluczu | 0,550 / 0,184 / 0,056 | 0,557 / 0,111 / 0,031 |
| Migawka na cztery | 0,392 / 0,055 / 0,008 | 0,408 / 0,056 / 0,009 |
| Rozmyty bursztyn | 0,466 / 0,241 / 0,080 | 0,468 / 0,241 / 0,085 |
| Bas wycina ślad | 0,459 / 0,160 / 0,040 | 0,526 / 0,133 / 0,030 |
| Przesuw chromy | 0,423 / 0,089 / 0,020 | 0,397 / 0,094 / 0,021 |

## Próby końcowe

`npm test` przeszedł na Windows. Echo po sekundzie przy 30/60/120/320 Hz wyniosło 91/255 w RGBA16F i 93/255 w RGBA8. Przy +8 krawędź chromy była na x=40, a lumy na x=32. Obrót barwy 120° zmienił Y′ ze 119,734 na 119,525 w skali 0–255. Przy PAL i N=4 w 4 s analog zapisał historię 50 razy, a feedback klatkowy 25 razy. RAM przy 0 Hz miał zero zmian. Po serii przeciążeń wskaźnik zgasł po powrocie do płynnego działania.

Osobne okno 1920 × 1080 z rastrem 960 × 540 wyświetliło w ciągu 5 s 250 pól bez pominięć. Sprawdzono reakcję podstawowego miksu 2D na fader przy niedostępnym WebGL2. Próby na Iris Xe i fizycznym wyjściu projektora 1080p60 wymagają dostępu do tych urządzeń. Instrukcje powtórzenia zestawu oraz porównania z M0 są w [README](../README.md).
