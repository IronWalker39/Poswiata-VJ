# Poświata jako instrument wideo

Analiza gałęzi `analog-mixer`, rewizja `0d3b26a` z lokalną zmianą nazwy na Poświata. 10 grudnia 2026.

**Zacząłbym od zegara sygnału i miejsca wpięcia pętli.** Obecne shadery już potrafią wygenerować przekonujące uszkodzenie pamięci, rezonujące kontury i narastający feedback. Ta sama konfiguracja daje jednak inne tempo zaniku przy innym odświeżaniu monitora. Dopóki to się dzieje, trudno porównywać presety ze sprzętem i powtórzyć na projektorze obraz przygotowany przy biurku.

## Co już robi silnik

Poświata ma dwa wejścia, generatory, warstwy kształtów, kamerę lub grabber, powrót Program, korekcję wejść, keying, wipe, modulację audio i dwa LFO. Glitcher oferuje osobne łańcuchy A, B i Program. W trybie miksera te łańcuchy zastępują korekcja wejść i osobna pętla wyjściowa. Wybranie zakładki zmienia więc także wynik na żywo. Źródła A/B są doprowadzone do wspólnego obrazu 960 × 540.

| Droga powrotu | Co zostaje zapamiętane | Co daje w praktyce |
|---|---|---|
| Efekt „Feedback klatkowy” | Wynik tego konkretnego efektu | Kolejność dwóch efektów decyduje, czy zniekształcenie powtarza się w każdym obiegu. |
| Wejście „Powrót Program” | Poprzedni Program po profilu wyjścia, gdy bufor powrotu jest aktywny | Na B można przetwarzać wyjście i podawać je przez crossfader z powrotem do miksu. |
| Pętla w zakładce miksera | Program po profilu wyjścia | W trybie PAL do pętli wracają również dodane linie, szum i podniesiona czerń. Zmiana profilu wpływa na dynamikę narastania. |

Odpowiadają za to `createVideoEngine().render`, `runChain` i tryby 10, 20, 22, 23 w [engine.js](../engine.js), wybór aktywnego toru w [mixer.js](../mixer.js) i ustawienia w [analog.js](../analog.js).

## Cztery próby na obecnych shaderach

Skompilowałem bez zmian vertex shader i fragment shader z `engine.js` i uruchomiłem je poza interfejsem przeglądarki przez OpenGL ES 3 / ANGLE D3D11 na Radeonie RX 9070 XT. Pomiar wykonałem w buforach RGBA8 z filtrowaniem liniowym, z odczytem pikseli po renderze. Plansza pomiarowa miała 64 × 32, a ilustracja 320 × 180. Liczba wywołań była zadana w eksperymencie. Wyniki opisują matematykę efektów, niezależnie od wydajności okna czy grabbera.

| Próba | Ustawienie | Wynik |
|---|---|---|
| Zanik pętli | Biały start, następnie czerń. Powrót 100%, gain 0,98, neutralna geometria, wyłączony profil wyjścia. | Po jednej symulowanej sekundzie: **138/255 przy 30**, **73 przy 60**, **24 przy 120** i **24 przy 320** przejściach. W tym teście zaokrąglenie RGBA8 zatrzymuje dalszy zanik przy 24. |
| Opóźnienie koloru | Granica dwóch pól na x=32, opóźnienie +8 px, pozostałe zakłócenia wyzerowane. Pozycja to pierwszy piksel spełniający R−B > 60. | Efekt Composite przeniósł granicę na **x=24**, profil wyjściowy na **x=40**. Identycznie podpisane regulatory działają w przeciwnych kierunkach. |
| Barwa w proc ampie | Wejście RGB (166, 100, 100), obrót o 120°, kontrast i nasycenie 1. | Wyjście (100, 166, 100). Luma według współczynników SD wzrosła z **119,73 do 138,74** bez obcięcia kanałów. Obrót barwy zmienia również jasność klucza lub powrotu. |
| Odstrojenie oscylatora | PAL, 15 661 Hz, dryf 0, stałe szare wejście. Porównanie t=0 i t=20 ms. | **0 zmienionych bajtów** w całym obrazie, mimo wyraźnego wzoru. Odstrojenie zmienia nachylenie w obrębie obrazu. Za ruch między obrazami odpowiada osobny parametr dryfu. |

![Na górze ta sama plansza przechodzi przez maskę adresową i maskę danych. Na dole zanik planszy po sekundzie zależnie od liczby przejść pętli.](poswiata-proby-gpu.png)

Górny rząd to efekty Poświaty przy pełnym pokryciu, z zawartością planszy w buforze RAM. Przełączenie bitów adresu przemieszcza fragmenty geometrii. Przełączenie bitu Cb zachowuje układ sceny i radykalnie zmienia paletę. To już jest dobry punkt wyjścia do modelowania konkretnych modyfikacji.

## Co odróżnia poszczególne instrumenty

| Urządzenie lub technika | Co obserwuje artysta | Przełożenie na Poświatę |
|---|---|---|
| **Pasywny dirty mixer Karla Klompa** | Dwa wejścia composite mają własny timing. Kiedy zmienia się proporcja sygnałów, odbiornik może stracić stabilny obraz, przesunąć go albo złapać fazę drugiego wejścia. Efekt zależy również od odbiornika. [Opis układu](https://glitchart.wiki/What_is_a_dirty_video_mixer) · [demonstracja](https://www.youtube.com/watch?v=8p4_-LpFQXI) | Niezależne fazy A i B, wspólny crossfader, potem jeden odbiornik ze stanem synchronizacji. Wspólny zegar wejść powinien pozwolić wykonać spokojne przejście. |
| **Panasonic WJ-AVE5** | Urządzenie przyjmuje sygnał analogowy, synchronizuje źródła i używa pamięci cyfrowej do still, strobe, mosaic i paint. Modyfikacja opisana przez kimiastrid działa na szynie B. Autor udokumentował 210 kombinacji połączeń i korzystał również z powrotu wyjścia na wejście. [Instrukcja użytkownika](https://www.manualslib.com/manual/4600952/Panasonic-Wj-Ave5.html?page=3) · [sekcja cyfrowa w serwisówce](https://www.manualslib.com/manual/4174406/Panasonic-Wj-Ave5.html?page=14) · [dokumentacja moda i zrzuty](https://github.com/kimiastrid/Panasonic-WJ-AVE5-circuit-bend) | Zostawić czyste A, na B umieścić pamięć i wybrany bend. Dopiero potem mix/wipe. Jeden przełącznik ma przestawiać obraz w powtarzalny sposób również w trakcie występu. |
| **Edirol V-4** | Dwa niezależne synchronizatory, osobne efekty dla A/B, T-bar, podgląd, sterowanie przejściami i efektami według BPM i przez MIDI. [Instrukcja V-4, s. 10](https://proav.roland.com/assets/media/pdf/v4_manual_e1.pdf#page=10) | Fabryczny charakter najłatwiej uzyskać przez stabilne przełączanie źródeł, efekty na szynach i rytmiczny gest. Obecny preset `v4` zestawia dwa efekty RAM z feedbackiem. Warto nazwać go wariantem modyfikowanym i zachować obok profilu fabrycznego. |
| **Kamera skierowana na monitor** | Ostrość, powiększenie, obrót i dopływ światła zmieniają strukturę po każdym obiegu. Pojedynczy impuls może uruchomić całą kompozycję. [J. P. Crutchfield, eksperymenty i modele](https://csc.ucdavis.edu/~cmg/papers/Crutchfield.PhysicaD1984.pdf) | Dodać wariant optyczny z ostrością, ekspozycją, krzywą odpowiedzi i poświatą o czasie zaniku w ms. Istniejące narzędzia impulsu, obrotu i zoomu pasują do tej techniki. |
| **Sandin Image Processor i synteza LZX** | U Sandina klasyfikator dzieli poziomy szarości na osiem przedziałów, z których można złożyć kolor. LZX DWO3 pozwala swobodnie przestrajać oscylator albo synchronizować go z H/V. Z ramp, komparatorów i mnożenia powstają maski i obrazy. [Sandin IP](https://www.videohistoryproject.org/descriptions-image-processor) · [LZX DWO3](https://lzxindustries.net/modules/dwo3) · [moduły LZX](https://lzxindustries.net/modules) | Obwiednia steruje parametrem na całym ekranie. Rampa i oscylator w shaderze mogą sterować nim w każdym punkcie linii. Dodać oba rodzaje modulacji, klasyfikator luminancji i paletę dla jego wyjść. |
| **Rutt/Etra i Vasulkowie** | W pracy *Explanation* generowany sygnał odchyla raster i kształtuje obraz testowy. Szczegóły procesu widać na regularnej siatce. [Opis pracy i materiał filmowy](https://www.fondation-langlois.org/html/e/video.php?NumObjet=11080&NumPage=479) | Wprowadzić wariant scan processor, w którym Y′ odchyla wierzchołki rysowanych linii. Obecny `displace` pobiera teksturę spod przesuniętych współrzędnych. Raster z osobnych linii może się zagęszczać, przecinać i odsłaniać tło. |
| **Fairlight CVI i Hydra** | CVI ma pamięć pola i stencil chroniący fragment przed nadpisaniem. Hydra traktuje wejścia i wyjścia jak sygnały, które wykonawca może łączyć na żywo. [Instrukcja CVI, model działania](https://og.kervella.org/synth/fairlight_cmi/docs/CVI_User_Manual.pdf#page=22) · [demonstracja w archiwum NFSA](https://www.nfsa.gov.au/collection/item/fairlight-computer-video-instrument-demonstration) · [Hydra](https://github.com/hydra-synth/hydra) | Udostępnić osobno maskę zapisu i poziom odczytu pamięci. Można wtedy „malować czasem” – sylwetka zamraża kolejne kawałki ruchomego źródła, a reszta kadru pozostaje żywa. |

## W jakiej kolejności zmieniałbym kod

### 1. Wspólny zegar sygnału i jawne punkty powrotu

W [mixer.js](../mixer.js) funkcja `scheduleFrame` zamawia kolejne wywołanie przez `requestAnimationFrame`. W [engine.js](../engine.js) każde `render` aktualizuje historie efektów, pętli analogowej i Program. Wprowadziłbym zegar pól z numerem, parzystością i czasem. Dla PAL 625/50 jedno pole trwa 20 ms, dla NTSC-M 525/59,94 około 16,68 ms. Prezentacja ostatniego gotowego obrazu może działać z odświeżaniem ekranu. Wyższe Hz monitora nie powinny dopisywać dodatkowych stanów do pamięci. [ITU-R BT.1700](https://www.itu.int/rec/R-REC-BT.1700/en) · [parametry dekodera TI, tab. 2-2](https://www.ti.com/lit/ds/symlink/tvp5147m1.pdf#page=25)

Pętli klatkowej przypisałbym pełną klatkę, pamięci pola jeden takt pola, a opóźnieniu 1H poprzednią linię w kolejności skanowania. Na ekranie 60 Hz silnik wykona 50 kroków PAL na sekundę. Na ekranie 30 Hz przy ciągłym ruchu część prezentacji musi uwzględnić dwa kroki. Po powrocie z długiej pauzy trzeba ograniczyć nadrabianie i jawnie wznowić zegar. Osobno warto przeliczyć wygładzanie audio w `updateBands` i `pulse` na attack/release w ms, ze współczynnikiem `1 − exp(−dt/τ)`.

Udostępniłbym powrót sprzed wyjścia, po wirtualnym kablu composite i po monitorze z kamerą. Działa to podobnie do insertu w pętli delayu. W Glitcherze korekcja przed efektem feedbacku barwi materiał wejściowy. Korekcja za efektem barwi gotowe echo. Kiedy natomiast B pobiera „Powrót Program” i dostaje obrót barwy o 3°, pierwsze echo wraca z obrotem o 3°, drugie przeszło już przez korekcję dwukrotnie. Takie połączenie można dziś zbudować z istniejących elementów.

Wewnętrzną historię modelu analogowego warto sprawdzić w RGBA16F tam, gdzie sprzęt pozwala renderować do takiego bufora. To usuwa z tego miejsca ośmiobitowy próg zaokrąglenia zaobserwowany w próbie. Kwantyzację w cyfrowej pamięci AVE5 zostawiłbym zamierzoną. Jednocześnie zachowałbym dotychczasowe brzmienie wizualne zapisanych presetów przez wersjonowanie modelu czasu i toru.

### 2. Jeden opis rastra dla composite, oscylatora i klucza

Tryb 15 pobiera opóźniony kolor z `x + delay`, a tryb 22 z `x − delay`. Przyjąłbym konwencję, że dodatnie opóźnienie przenosi kolor w prawo za krawędź luminancji. Oba efekty powinny pobierać chromę z wcześniejszego miejsca linii. To mała poprawka z jednoznacznym testem. Od razu przypisałbym parametrom opóźnienia jednostki czasu albo próbki referencyjnego rastra SD. [Analog Devices o opóźnieniu chromy względem lumy](https://www.analog.com/en/resources/design-notes/visual-impact-of-video-parameters-in-video-systemspart-2.html)

W trybie 22 faza fali nośnej wynika dziś z `1.57 × x` w pikselach wyjścia, a sąsiednia linia w pętli to przesunięcie o jeden piksel tekstury. Nominalne częstotliwości linii PAL i NTSC są już w trybie 19. Należy współdzielić parametry standardu, czas aktywnej części linii, parzystość pola i fazę odniesienia. PAL B/G wykorzystuje podnośną 4,43361875 MHz, NTSC-M około 3,579545 MHz. Referencyjny raster można renderować wewnętrznie i skalować na dowolny ekran, z opcją prawidłowych proporcji 4:3 i podglądem przeplotu w ruchu. [ITU-R BT.1700](https://www.itu.int/rec/R-REC-BT.1700/en) · [Texas Instruments](https://www.ti.com/lit/ds/symlink/tvp5147m1.pdf#page=25)

Proc amp wejściowy używa obecnie tego samego obrotu RGB co artystyczny efekt „Kolor”. W torze SD proponuję wydzielić Y′ i dwie składowe różnicowe koloru, obracać i skalować tę parę, a poziom czerni i wzmocnienie stosować do Y′. Dla klucza z danego toru brać tę samą Y′. Dzisiaj funkcja `luma` i `encodeVideo` mają różne współczynniki. Wariant dokładniejszy może kiedyś kodować i dekodować przebieg composite z rzeczywistą fazą burst, przełączaniem składowej V między liniami w PAL oraz filtrem separującym Y/C. Najpierw porównałbym planszę barwną i czarno-biały klin z prostszym modelem. [Serwisówka AVE5, tor Y i różnic koloru](https://manualzz.com/doc/4136524/panasonic-wj-ave5-digital-av-mixer-service-manual) · [ITU-R BT.1700](https://www.itu.int/rec/R-REC-BT.1700/en)

### 3. Dwa źródła z własnym zegarem i odbiornik, który może stracić synchronizację

W trybie 20 pobranie z A i B następuje w tym samym punkcie wspólnego rastra. Tryb 15 skaluje jitter i roll przez `1 − odtwarzanie synchronizacji`. Warto dodać tryb dirty mix z niezależnym odchyleniem częstotliwości i fazy obu wejść. Po zmieszaniu odbiornik wybiera punkt odniesienia H/V. Historię fazy i próg utraty lub odzyskania synchronizacji należy zachować między polami. Regulacja balansu, różnicy zegarów i siły synchronizacji wystarczy na pierwszy prototyp. Dla zsynchronizowanych wejść środek crossfadera ma pozostać stabilny. Dla rozstrojonych można przejechać przez obszar zerwania, a po dojściu do B zobaczyć odzyskanie stabilności. [Dirty mixer](https://glitchart.wiki/What_is_a_dirty_video_mixer) · [obserwacje BPMC z AVE5](https://archive.glitchart.com/panasonic-wj-ave5-tbc/)

Osobną decyzją jest sposób reagowania odbiornika. W wariancie CRT można kontynuować rysowanie z przesunięciem. Model z synchronizatorem ramki może powtórzyć wcześniejsze pole albo zachować część uszkodzonej zawartości. Model liniowego TBC koryguje położenie linii przez zapis i odczyt we właściwym takcie. Dla VHS przygotowałbym osobne zachowania związane ze skośnym obrazem u góry i przełączaniem głowic u dołu. Każde da się odróżnić na pionowej białej kresce. [AV Artifact Atlas, time-base error](https://www.avartifactatlas.com/artifacts/time_base_error.html) · [Canadian Conservation Institute, przykłady usterek VHS](https://www.canada.ca/en/conservation-institute/services/conservation-preservation-publications/technical-bulletins/digitization-vhs-video-tapes.html)

### 4. Pierwszy profil sprzętowy oprzeć na WJ-AVE5

Obecny efekt RAM ma stałą siatkę 256 × 240, próbkuje teksturę liniowo, przełącza bity przez XOR i potrafi zamrozić zawartość. Losowanie obszaru interwencji jest osobnym parametrem. W [patch.js](../patch.js) preset `ave5` składa się z Composite na B i modulowanego wipe na Program. Presety `mx12` i `v4` używają RAM. Właśnie dlatego do badań wybrałbym konkretny mod AVE5 z opublikowaną dokumentacją szyny B.

Pierwszy zestaw obejmowałby stały bit danych, stały bit adresu oraz wstrzymanie zapisu pola. Dla pamięci wybrałbym próbkowanie całkowitoliczbowe, jawny układ adresów i osobny zapis/odczyt. Wymuszenie bitu na zero scala wartości lub adresy różniące się tym bitem. XOR zamienia je miejscami. Te operacje dają różne geometrie już na planszy ponumerowanych kolumn. Poszczególnym przełącznikom przypisałbym nazwy konkretnych modów dopiero po porównaniu ze zrzutami i identyfikacji sygnału w serwisówce. Statyczny zrzut pozwala porównać geometrię i kolor. Do potwierdzenia strobe, opóźnienia i momentu odzyskania obrazu potrzebne jest nagranie. [Dokumentacja modyfikacji](https://github.com/kimiastrid/Panasonic-WJ-AVE5-circuit-bend) · [serwisówka, generatory impulsów pamięci](https://www.manualslib.com/manual/4174406/Panasonic-Wj-Ave5.html?page=14)

### 5. Modulacja, którą można grać na żywo

* **Dwa oscylatory wideo.** Każdy dostaje tryb swobodny, reset początkiem linii H i reset początkiem pola V. Akumulator fazy liczy czas skanowania oraz upływ między polami. Dla trybu swobodnego strojenie przechodzi płynnie przez synchronizm. Osobny offset fazy pozwala przesunąć wzór bez rozstrajania. Częstotliwość warto podawać w Hz i wielokrotnościach H/V. [DWO3](https://lzxindustries.net/modules/dwo3)
* **Modulacja obrazem.** W trybie 13 przesunięcia X i Y biorą dziś odpowiednio składowe R i G surowego wejścia. Dodałbym wybór Y′, rampy H/V i punktu poboru po efektach kanału. Pierwszy patch to siatka na A, kamera na B, jasność B steruje odchyleniem pionowym siatki. Drugi to fala trójkątna przez komparator, z basem przesuwającym próg. Wzór może powstać także przy obu kamerach wyłączonych. [Vasulka, *Explanation*](https://www.fondation-langlois.org/html/e/video.php?NumObjet=11080&NumPage=479)
* **Gesty sceniczne.** Przyda się T-bar dla dissolve/wipe o pełnych końcach A i B, przycisk chwilowego bendu oraz Tap/MIDI Clock dla ruchu w taktach. Dziś w zwykłych maskach tryb 20 mnoży maskę przez crossfader. Przy B=100% wciąż zostaje część A poza maską, co działa jako nakładka. Osobny tryb przejścia powinien prowadzić próg wipe przez cały kadr. Na początek wystarczą mapowania MIDI dla T-bara, siły powrotu i strojenia oscylatora. [V-4, podgląd, T-bar i BPM](https://proav.roland.com/assets/media/pdf/v4_manual_e1.pdf#page=10)
* **Pamięć scen.** Eksport JSON zachowuje łańcuchy, maskę, LFO, kształty i profil wyjścia, ale pomija ustawienia panelu analogowego. Lokalny „Mój preset” przechowuje same łańcuchy. Do powtarzalnego występu zapisałbym również parametry pętli, typy routingu, standard, zegar i scenę. Wczytanie starszego pliku powinno odtwarzać jego dotychczasowy model. Zawartość pamięci obrazu można odtwarzać startowym impulsem albo zapisywać jako opcjonalny snapshot.

## Trzy patche do zagrania już w tej wersji

1. **Spirala z pojedynczego impulsu.** W mikserze ustaw oba wejścia na czarny sygnał, wyjście na cyfrowe i wybierz „Czysty miks” w ustawieniach pętli. Daj powrót 0,95, zoom 1,015, obrót 1°, przesunięcie X 0,005 i małe rozmycie. Naciśnij „Impuls do pętli”. Podnoś wzmocnienie od 1,00 przez 1,05 do 1,10. W jednolitym obszarze małosygnałowe wzmocnienie na obieg to w przybliżeniu powrót × wzmocnienie, więc próg podtrzymania wypada tu w pobliżu 1,053. Rozmycie, transformacja i clip zmieniają zachowanie krawędzi. Warto obserwować moment, w którym kolejne obroty zaczynają zostawać na ekranie.
2. **Czysta kamera kontra uszkodzona pamięć.** W Glitcherze podaj kamerę lub klip na A, wybierz „Kopia wejścia A” na B i dodaj na B sam RAM bend. Ustaw pełne pokrycie i miks, maskę adresu 2176 i maski danych 0. Przejedź crossfaderem z A do B, przytrzymaj obraz parametrem „Stop-klatka RAM”, po czym wróć na A. Przy drugim przebiegu wyzeruj maskę adresu i ustaw Cb na 128. Pierwszy gest składa na nowo położenia części obrazu, drugi zmienia kolor. Górny rząd ilustracji pokazuje oba przypadki.
3. **Oscylator i bas jako dwa różne sygnały.** Na A ustaw czarny sygnał, fader na A. W Glitcherze dodaj efekt injection w torze Program, wybierz PAL, sinus, 15 625 Hz, dryf 0, amplitudę 0,2 i podanie do luminancji. Przestrajaj powoli do 15 660 Hz, obserwując zmianę nachylenia. Następnie włącz wejście audio, przypisz „Bas” do amplitudy z dodatnią głębokością i dodaj niewielki dryf. Bas steruje widocznością wzoru. O rozkładzie pasów decyduje znacznie szybszy oscylator.

## Jak sprawdzić gotową zmianę

| Materiał i ruch operatora | Kryterium |
|---|---|
| Biały impuls na czerni, odtwarzanie jednej sekundy z prezentacją 30/60/120/320 Hz | W tym samym momencie symulacji identyczny stan cyfrowej pamięci pól, taka sama jasność i liczba obrotów pętli. |
| Pionowa granica koloru, opóźnienie +8 próbek | Oba tory przesuwają granicę koloru o osiem próbek w tę samą stronę. Krawędź Y′ zostaje na miejscu. |
| Szare pole oraz niesaturująca barwna próbka, obrót hue | Szare pole zostaje szare. Y′ barwnej próbki przed obcięciem pozostaje w granicach błędu kwantyzacji. |
| Ruchomy biały słupek, blokada jednego pola, zapis obu pól | Widać, z którego momentu pochodzi każda grupa linii. Podczas ruchu można odróżnić freeze pola od freeze klatki. |
| Dwie kraty A/B, najpierw wspólne zegary, potem odstrojone | Źródła osobno są czytelne, wynik w środku przejścia zależy od ich fazy, po wybraniu jednej szyny odbiornik ponownie się synchronizuje. |
| Ponumerowane kolumny i rampa szarości na B, jeden bend, A czyste | Można wskazać, które kolumny się powielają i które poziomy znikają. Powtórzenie ustawienia odtwarza tę samą mapę. |
| Oscylator swobodny i H-lock, następnie drobne odstrojenie | Po powrocie do tych samych współrzędnych i parzystości pola faza swobodna wynika z upływu czasu. Reset H stabilizuje początek każdej linii. |

Za pierwszy etap uznałbym załatwienie zegara, znaku opóźnienia chromy i korekcji Y′. Pierwszym nowym instrumentem byłby dirty mixer z przełączanym odbiornikiem, a pierwszą emulacją nazwanego modelu – AVE5 z modyfikacją szyny B. Liczby w tej analizie są pomiarami shaderów Poświaty. Zgodność z konkretnym egzemplarzem miksera wymaga jeszcze zestawienia jego nagrania z tym samym wzorcem podanym do programu.
