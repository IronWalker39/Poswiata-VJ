# Odbiór iteracji D · 11 grudnia 2026

Windows, Chrome 159.0.8154.58 w trybie headless, WebGL2 przez ANGLE D3D11 na AMD Radeon RX 9070 XT. Node 24.19.0, npm 10.9.4 i playwright-core 1.62.1. Plansze i próby UI wykonano z historią RGBA16F i z wymuszonym RGBA8. Liczby jasności pochodzą z odczytu końcowego obrazu 8-bitowego.

| Przyrost | Opublikowana rewizja |
|---|---|
| D0 · baza A–C | `dc1e30f03480ac810b9b990d4fe646838189df4b` |
| D1 · testy i uruchamianie | `890fe10e9698c25521cd730fe5e1c7a3b3a8d895` |
| D2 · limit zegara | `a70c3d6bf0e150ed1f20304b64049327e6461d89` |
| D3 · tempo i dzielnik pętli | `4231563c04e1605045eaa1d09454fa01bd9613a3` |
| D4 · szum | `c31685262424ab0b592ef2ea905a2fe1c21bd22c` |

### Uruchomienie i baza

`git show --stat dc1e30f` względem `0d3b26a` wykazał 15 plików, 1447 dodanych i 120 usuniętych linii. Do bazy weszły kod A–C, dokumentacja, plansza PNG, testy i oryginalny Static Razor. Pozostałych nieśledzonych plików użytkownika nie było. SHA-256 źródłowego JSON przed i po próbach to `b1a40ef96ef7e5a18596ea53aa86beb0ad5049583343deb87fc8e5f812397cdd`.

Na D0 wykonano `node tests/trasa.cjs` przy użyciu dostępnej lokalnie biblioteki. Na D1 wykonano czyste `npm ci`, `npm run test:trasa` i `npm run test:gpu`. Aplikacja uruchomiła się przez adres pliku odpowiadający dwuklikowi oraz przez `npm run serve` na 127.0.0.1:8080. Przed D2 serie 10 × 200/201/250 ms dawały po 100 pól. Dziewiąte pole Static Razor z powrotem taśmy miało identyczny SHA-256 na D1 i D3 przy nastawach zgodności 1×/1: `162aaa5014f315b93cef5b88ef1918a756c5630807c9eab21b949f35abe66e61`.

### Zegar i tor sygnału

| Próba | Wynik |
|---|---|
| PAL, 10 odstępów po 200 / 201 / 250 ms | 20 wykonanych pól w każdej serii. Pominięto odpowiednio 80 / 80 / 105. Maksimum 2 kroki na prezentację. |
| Pojedyncze 211 ms i kolejnych 9 ms | 3 wykonane pola, 8 pominiętych, czas symulacji 60 ms. Reszta pozwoliła wykonać trzeci krok. Wskaźnik pozostał wygaszony. |
| Przeciążenie UI · dodatkowe 75 ms pracy na pole | Przez 1897 ms wykonano 25 pól i pominięto 62. Wskaźnik się zaświecił. W kolejnych 2200 ms po zwolnieniu obciążenia wykonano 112 pól, pominięto 6 na przejściu, wskaźnik zgasł. |
| PAL, prezentacja 30/60/120/320 Hz | W każdej próbie 50 pól/s, echo od x=12. Jasność po 50 i 200 polach to 91 i 4 w RGBA16F oraz 93 i 24 w RGBA8. Końcowa obwiednia audio 0,04223, pasmo 0,01106. |
| NTSC i pauza | 60 pól w 1001 ms. Przy wznowieniu nadal pole 60, po następnych 17 ms pole 61. |
| Opóźnienie +8, hue +120° | Krawędzie chromy i Y′ odpowiednio x=40 i x=32 w obu torach. Y′ próbki zmieniło się z 119,734 do 119,525. |

### Tempo i historia

Próbę wykonano na białym znaczniku poza środkiem kadru 96 × 64. Osobno ustawiano obrót 30°/s, zoom 1,3×/s lub przesunięcie X o 12% kadru/s. Mierzono odległość między środkami jasności po 1 s przy 1× i po 2 s przy 0,5×. Tolerancja wynosiła 1,5 px. Pozostałe składowe geometrii były neutralne, gain i powrót wynosiły 1.

| Pętla / historia | Obrót · px | Zoom · px | Przesunięcie · px |
|---|---:|---:|---:|
| Analog / RGBA16F | 0,044 | 0,097 | 0,204 |
| Analog / RGBA8 | 0,203 | 0,411 | 0,153 |
| Klatkowa / RGBA16F | 0,004 | 0,087 | 0,006 |
| Klatkowa / RGBA8 | 0,156 | 0,292 | 0,100 |

Na płaskim impulsie przy gain 0,98 i N=1 prędkości 0,1/0,5/1/2× dawały identyczne jasności po sekundzie. Analog osiągnął 91/255 lub 93/255 zależnie od historii, a feedback klatkowy 153/255 w obu formatach. Przy N=4 zliczono zmiany jasności odpowiadające **50 zapisom analogowym i 25 klatkowym w 4 s** przy każdej z czterech częstotliwości prezentacji.

### Szum i zawinięcie

Stary shader zmierzono na D3 przed zmianą kodu, nowy na D4. Na szarej planszy 128 × 96 porównano po cztery kolejne ticki dla każdej pozycji. Poniżej wariancja kanału R w poziomach 8-bitowych do kwadratu oraz współczynnik korelacji Pearsona pikseli sąsiadujących pionowo. Pomiar przy 7200 s używa przestawionego czasu symulacji. Tryb 9 losował z częstotliwością 30 Hz, wyjście 22 z częstotliwością 50 Hz. Serie przy zawinięciu obejmowały ticki 65532–65535 oraz 65536–65539.

| Tor | Seria | Stary · wariancja / korelacja | Nowy RGBA16F · wariancja / korelacja | Nowy RGBA8 · wariancja / korelacja |
|---|---|---:|---:|---:|
| 9 | Start | 827,728 / 0,01091 | 863,591 / 0,00314 | 863,596 / 0,00313 |
| 9 | 7200 s | 0 / nieokreślona | 862,159 / 0,00496 | 862,163 / 0,00495 |
| 9 | Przed zawinięciem | 0 / nieokreślona | 870,343 / 0,00060 | 870,355 / 0,00060 |
| 9 | Po zawinięciu | 0 / nieokreślona | 863,591 / 0,00314 | 863,596 / 0,00313 |
| 22 | Start | 206,882 / 0,01175 | 215,672 / 0,00297 | 215,670 / 0,00297 |
| 22 | 7200 s | 0 / nieokreślona | 216,195 / 0,01008 | 216,194 / 0,01011 |
| 22 | Przed zawinięciem | 417,262 / −0,21674 | 217,421 / 0,00055 | 217,417 / 0,00056 |
| 22 | Po zawinięciu | 417,163 / −0,21660 | 215,672 / 0,00297 | 215,670 / 0,00297 |

Degradacja starej wersji wystąpiła w obu formatach historii. Na kratce jitter trybu 9 po dwóch godzinach zmienił 0 z 12 288 pikseli pomiędzy kolejnymi tickami. Po zmianie zmienił 7905. Nowy jitter Composite, tracking wyjściowy i wzorzec RAM zmieniały się również po obu stronach zawinięcia. Identyczny seed na płaskiej planszy odtworzył obraz bajt w bajt. Losowanie RAM przy 0 Hz zachowało identyczny obraz od początku do 7200 s.

### Końcowa próba interfejsu

Po czystym `npm ci` wykonano `npm run test:gpu`, `npm run test:trasa`, `npm run test:trasa -- --rgba8`, `npm run test:szum`, `npm run test:obciazenie` i `node tests/program.cjs`. Wszystkie zakończyły się kodem 0. Pomiar starych statystyk wykonano przez `node tests/szum.cjs --baseline` z silnikiem rewizji D3.

Import Static Razor v1 ustawił zgodność 1×/1. Eksport v2, ponowny import i zapis lokalny odtworzyły ustawienia. Sprawdzono starszą konwencję chromy, dwa efekty z niezależnym tempem i dzielnikiem oraz zmianę bazowego odczytu ruchu PAL/NTSC. Przy zmianach kart i w osobnym Programie 9/9 pól było identycznych z przebiegiem odniesienia w każdym formacie. Bypass zmienił dziesiąte pole. W fallbacku 2D zmiana crossfadera zmieniła obraz.

Static Razor z osobnym oknem 1920 × 1080 i rastrem roboczym 960 × 540 wykonał 250 pól PAL przez 5002 ms i pominął 0. W tym czasie Chrome headless dostarczył 1601 wywołań prezentacji. Fizyczny projektor 1080p60 i iGPU klasy Iris Xe pozostają do sprawdzenia na odpowiednim sprzęcie.
