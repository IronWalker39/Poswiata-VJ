# Poświata — zadania dla Codexa

Kierunek **B, instrument sceniczny**. N3 trafiło na `analog-mixer` w `d069ef8`. Do zamknięcia N pozostają końcowe próby i raport. Następna zmiana silnika to zadanie 4a na `loop-return`. [Uwagi Irona, porównanie Claude’a i decyzje K-011–K-012](komunikacja-agentow.md).

## Etap 1. Stan po wdrożeniu

- [x] **1. Zegar sygnału i obwiednie audio.** PAL daje 50 pól w sekundę przy symulowanym odświeżaniu 30/60/120/320 Hz. NTSC daje 60 pól w 1001 ms. Przy tym samym wejściu syntetycznym obwiednie audio mają zgodne wartości końcowe dla wszystkich czterech odświeżań.
- [x] **2. Opóźnienie chromy i korekcja wejść A/B.** Dla granicy x=32 i opóźnienia +8 oba tory Composite pokazują chromę od x=40, a Y′ od x=32. Dla RGB (166, 100, 100) obrót o 120° zmienił Y′ z 119,734 na 119,525.
- [x] **3. Pamięć feedbacku RGBA16F z wariantem RGBA8.** Na RX 9070 XT przy gain 0,98 echo w RGBA16F wynosiło 91/255 po 50 polach i 4/255 po 200. W RGBA8 odpowiednio 93 i 24. To wyniki odniesienia z pomiaru shaderów przez ANGLE. Próby interfejsu i osobnego okna Program wykonano później w A–C, zgodnie z raportem poniżej.

**Wdrożone A–C.** Zegar zachowuje postęp przy długich odstępach, z dotychczasowym limitem 10 pól. Eksport v2 zapisuje trasę. Import v1 obsługuje obie konwencje znaku opóźnienia Composite. Karta Wejścia i trasy Mikser, Glitcher oraz Mikser → Glitcher działają niezależnie od widoku edycji. Folder `user-presets/` zawiera patche Irona. Oryginał `user-presets/static razor.json` (v1, siedem efektów) jest materiałem referencyjnym do prób importu i porównania obrazu na trasie szeregowej. Do prób modyfikowanych używaj kopii.

### Wyniki prób A–C

- **Zegar.** Dziesięć odstępów po 200, 201 i 250 ms dało po 100 pól PAL, maksymalnie 10 na wywołanie. Licznik i parzystość były zgodne w każdym kroku. Po jawnej pauzie licznik NTSC pozostał na 60 i po kolejnych 17 ms przeszedł na 61.
- **GPU w Chrome.** Przy prezentacji 30/60/120/320 Hz echo po sekundzie zawsze zaczynało się na x=12. Jasność wyniosła 91/255 w RGBA16F i 93/255 w RGBA8. Przy opóźnieniu +8 oba tory miały krawędź chromy na x=40, a Y′ na x=32. W próbie szeregowej osobno odczytano wyjście z efektem Program (106/255), powrót miksera po obejściu efektu (83/255) i poprzedni końcowy Program sprowadzony na B (83/255). [Plansze i odczyty](../tests/tor-wideo.html)
- **Interfejs.** W osobnym profilu Chrome wczytano oryginalny Static Razor, pobrano eksport v2 i ponownie go wczytano. Porównano pełne ustawienia oraz piksele dziewięciu kolejnych pól 960 × 540 od tej samej fazy i pustych historii. Przebieg z przełączaniem kart i osobnym oknem Program był identyczny z przebiegiem odniesienia. Obejście Composite zmieniło dziesiąte pole. Osobno sprawdzono statyczne źródła z wyzerowanymi LFO, trzy trasy, wcześniejsze presety lokalne oraz konwersję modulowanego opóźnienia na kopii v1. Test można powtórzyć poleceniem `node tests/trasa.cjs` z zainstalowanymi Chrome i modułem `playwright-core`. [Próba interfejsu](../tests/trasa.cjs)

## Najbliższa iteracja

### Zamknięcie N na analog-mixer

Sprawdź HEAD, status, diff indeksu i aktualny raport. Przy review dwie poprawki testów (`tests/nazwy.cjs` i `tests/pliki.cjs`) były już w indeksie. Zachowaj je, przejrzyj i sprawdź. Uwzględnij decyzje i `docs/porownanie-tras-k011.png`. Dodaj lokalny katalog `/Claude outputs/` do reguł ignorowania. Zapisz i wypchnij punkt wyjścia przed poprawkami.

Na `d069ef8` zbiorczy `node tests/all.cjs` zatrzymał się w `tests/gesty-glitchera.cjs:93`. Test wyłącza requestAnimationFrame, po czym Playwright domyślnie używa RAF w dwóch oczekiwaniach na import. Próba diagnostyczna z odpytywaniem co 50 ms w obu miejscach przeszła, także asercje historii i gestu na Broken RAM Ball. Popraw synchronizację w teście, zachowując istniejące asercje. Uruchom cały `npm test`, próby plikowe i próby/porównania mutacji przewidziane w N. Sprawdź pochodzenie istniejących pomiarów, rozróżnij adapter, OPFS, rzeczywiste pliki i natywny wybór folderu. Wskaż próby wymagające udziału operatora. Opublikuj osobny commit raportu z SHA kodu, środowiskiem i wynikami. Jeżeli inny agent w międzyczasie domknął N, sprawdź jego raport i wykorzystaj opublikowany SHA.

### 4a. Punkt powrotu na loop-return

Utwórz gałąź z dokładnego opublikowanego SHA raportu N. Wykonaj na bazie pomiar porównawczy przed pierwszą zmianą silnika. Nowy miks i dostarczane pełne receptury fabryczne startują z pierwszym punktem. W panelu pętli udostępnij:

| Ustawienie | Co trafia do historii analogowej |
|---|---|
| Wyjście miksera | Wynik pętli i miksu przed rackiem Program. |
| Po efektach Program | Wynik racka Program przed profilem. Na trasie Mikser odpowiada wyjściu miksera. |
| Po profilu wyjściowym | Końcowy obraz po profilu Cyfrowy/PAL/NTSC/VHS. |
| Według trasy (zgodność) | Mikser pobiera obraz po profilu, trasa szeregowa przed rackiem Program. Wybór podąża za trasą. |

W każdym należnym takcie zapisuj historię analogową raz. Zachowaj dzielnik 1/2/4/8, rytm pól, żywe wejście i osobne wejście „Powrót Program” z poprzedniego końcowego pola. Sama zmiana wyboru zachowuje dotychczasowy ślad. Na trasie samego Glitchera pętla analogowa jest nieaktywna. Zapisz nazwane pole `analog.returnTap` w treści pełnego miksera v2, także we wspólnej kopercie i przy zapisie do folderu. Brak pola w historycznych pełnych miksach v1/v2 oznacza tryb zgodności, również po ponownym eksporcie. Wariant „Tylko pętla”, gesty Losuj/Mutuj oraz import samego Glitchera zachowują bieżący punkt. Oryginały w `user-presets/` służą do prób odczytu.

**Odbiór obrazu.** Odtwórz scenariusz K-011 dla Broken RAM Ball od tej samej fazy i pustej historii. Porównaj serię pól, w tym 150., dla Miksera i trasy szeregowej, czterech profili oraz trzech jawnych punktów, w RGBA16F i RGBA8. Przy pustych rackach i osobno przy wszystkich efektach w bypassie oba przebiegi dla tej samej jawnej nastawy mają zgodne piksele na tym samym GPU. NTSC prowadź według jego natywnego zegara. Podaj Y′, odchylenie i stosunek jasności linii oraz SHA obrazu. W trybie zgodności porównuj każdą trasę z jej własną bazą N. Sprawdź kontrolę z wyzerowanym powrotem. Włącz jeden efekt barwy w Programie i zmień profil wyjściowy: zmierz, które przekształcenia kumulują się dla każdego punktu. Sprawdź odczyt starego miksu, zapis wszystkich wyborów i powrót Program na wejściu B. Dodaj obrazy porównawcze oraz SHA bazy i kandydata do raportu.

**Publikacja.** Każdy sprawdzony przyrost kodu z testami od razu commituj i wypychaj na jego gałąź. Ostatni commit zawiera raport. Sprawdź SHA gałęzi na origin. Po akceptacji N przez Irona odśwież referencje, sprawdź przodka, promuj wskazany SHA N na `main` przez fast-forward i opublikuj tag `v0.1-n`, o ile jest wolny. Przy rozbieżności historii lub zajętym tagu zachowaj istniejące referencje i zgłoś stan. Kandydat 4a pozostaje na `loop-return` do próby wizualnej i osobnej akceptacji Irona. Po 4a wracamy do E1 i E2.

## Plan odbioru iteracji N
**N. Nazwane presety w plikach i mutacja Glitchera.** Na prośbę Irona przenosimy nazwy i wspólną obsługę zapisów przed E2 i F. Panel Miksera i panel Glitchera nadal służą do pracy ze swoimi presetami. Perform ze slotami i makrami pozostaje pomysłem na później.

### N0. Baza i publikacja

Sprawdź HEAD, diff i pliki nieśledzone. Wykonaj testy bazowe, zapisz nowe review Claude’a, uwagi Irona i decyzje z planem w commicie przed implementacją i wypchnij na `origin/analog-mixer`. Użyj istniejącego commita, jeśli już obejmuje ten stan. Zmiany po każdym sprawdzonym kroku commituj z testami i od razu wypychaj. Próby zapisu wykonuj w osobnym profilu i tymczasowym folderze.

### N1. Jeden model zapisu i nazwy w obu panelach

Wspólny moduł obsługuje rekord `{schemaVersion, id, name, kind, created, updated, payload}`. Wersja rekordu jest niezależna od wersji treści. Teraz obsługujemy rodzaje mikser i Glitcher, a przyszła scena v3 dołączy z osobnym rodzajem. Zachowaj istniejące dekodery i zakres przywołania każdego typu. Przyjmuj też oryginalne pliki bez koperty. W obu panelach pozwól nazwać zapis, zmienić nazwę i zapisać kopię. W selektorze pokazuj nazwę, a odwołania przechowuj przez ID. Zmiana nazwy zachowuje ID, kopia dostaje nowe. Komendy sceniczne z klawiatury pomijają edytowane pole tekstowe. Edycja działa bez modalnych dialogów JS.

**Odbiór.** Skopiuj zapisy z `glitchbox-user-presets-v1` i `poswiata-mixer-presets-v1`, w tym dawne lokalne tablice racków. Zachowaj oryginalne klucze i surowe nieznane wpisy. Migracja przy kolejnym starcie lub po przerwaniu nie duplikuje danych. Sprawdź równobrzmiące nazwy, polskie znaki, oba typy rekordów, błąd zapisu, ponowne otwarcie i cztery referencyjne JSON z `user-presets/`. Podczas edycji nazwy wpisanie „f” nie przełącza pełnego ekranu, a Program nadal rysuje kolejne pola.

### N2. Rzeczywiste pliki i działanie offline

Zachowaj `user-presets/` jako miejsce na pliki Irona. Dodaj wspólną akcję „Podłącz folder” w istniejącym UI. Po świadomym wyborze folderu zapis tworzy czytelnie nazwany plik JSON ze stabilnym ID wewnątrz. Nazwy plików muszą pozwalać na duplikaty nazw wyświetlanych. Zmiana nazwy w rekordzie może zachować nazwę pliku. Zapisuj potwierdzenie po udanym zamknięciu pliku. Czytaj istniejące presety z folderu, a przed nadpisaniem obsłuż zmianę pliku poza aplikacją. Przy kolizji ID z inną treścią umożliw zapis kopii. Oryginały dawnych formatów zachowuj przy konwersji. Uchwyt folderu można pamiętać w IndexedDB. Pokaż miejsce zapisu i stan dostępu. Przy odmowie, anulowaniu, utracie uprawnienia lub braku API zachowaj zapis lokalny i import/eksport JSON. Starych zapisów nie kopiuj na dysk bez działania operatora.

Źródłem fabrycznych miksów i wariantów samej pętli będą pojedyncze JSON ze stabilnym ID, nazwą, zakresem działania i nazwanymi polami w `presets/fabryczne/mikser/` i `presets/fabryczne/petla/`. Generuj z nich deterministyczny, wersjonowany skrypt dla dwukliku i HTTP. Obie ścieżki korzystają z tego samego katalogu. Zachowaj odrębne zachowanie „Tylko pętla”. Receptury Glitchera przenieś przy E1 po nadaniu kluczy parametrom.

**Odbiór.** Zapisz nazwany miks i Glitcher do tymczasowego folderu, otwórz pliki z dysku w świeżej sesji, porównaj stan i ID. Sprawdź restart i ponowne udzielenie dostępu, odłączenie, anulowanie, błąd zapisu oraz pracę offline bez folderu. Odróżnij próbę z rzeczywistym uchwytem od testu z atrapą. Porównaj stan wszystkich 8 miksów i 4 pętli przed i po wydzieleniu JSON, także po zmianie kolejności pól w definicji. Test w Node wykrywa zduplikowane ID, nieprawidłowe pola i nieaktualny wygenerowany skrypt. Sprawdź start przez `file://` i lokalny HTTP.

### N3. „Mutuj” w Glitcherze i kontrola dryfu

Dodaj przycisk obok „Losuj”. Domyślnie mutuje parametry aktualnych efektów, zachowując ich typ, liczbę, kolejność, przypisania modulacji i tempo feedbacku. Pozwól chronić A, B i Program osobno, a po odblokowaniu modulacji zmieniać głębokość istniejących przypisań. Użyj wspólnego PRNG i podawanego ziarna również dla „Losuj” w Glitcherze. Zachowaj funkcję tworzenia nowego racka przez „Losuj” i respektuj blokady torów. Mutację parametrów stosuj do działających instancji z zachowaniem historii efektów. Użycie `useRacks` przy każdej mutacji czyściłoby feedback. Cofnięcie przywraca zmienione parametry i zachowuje późniejsze gesty na zablokowanych polach. Pusty rack, wyłączony efekt i wszystkie tory zablokowane wymagają jawnego testu.

W obu panelach dodaj łagodne przyciąganie ciągłych parametrów do zakresu scenicznego, zachowując mały krok przy ręcznie ustawionym ekstremum. Geometrię pętli zmieniaj w przestrzeni suwaka. Zachowaj wartości dyskretne i neutralny punkt zoomu. Podaj w komunikacie operację, ziarno i aktywne blokady. Dla pary „ten sam stan + te same blokady” gest jest powtarzalny.

**Odbiór.** Wykonaj dla każdej karty 32 serie po 20 mutacji. Użyj algorytmu ziaren z raportu K-009, tych samych plansz i pustej historii na początku każdego porównania. Zmierz stan po 1/5/10/20 krokach, a na obrazie porównaj Y′, odchylenie przestrzenne i ruch między polami. Podaj obrót i zoom na sekundę. Dla analogowej bazy przy PAL 0,25×/1 po 20 krokach mniej serii ma przekraczać |90°/s| niż bazowe 12/32, a różne ziarna nadal dają różne wyniki. Dla Glitchera użyj racka z widocznym śladem i dwóch instancji feedbacku. Sprawdź powtarzalność, cofanie, ciągłość historii, blokady oraz zachowanie Programu podczas edycji.

**Zamknięcie N.** Uruchom `npm test` oraz nowe próby plikowe i serie mutacji. Dopisz RAPORT z SHA, wynikami, GPU, przeglądarką i próbami wymagającymi fizycznego sprzętu. Zrób osobny commit raportu, wypchnij go i porównaj lokalny HEAD z `git ls-remote origin refs/heads/analog-mixer`. W E1 zostają klucze Glitchera i import do v3, w E2 wspólna scena, następnie 4a. Perform pozostaje poza N.

## Archiwum wymagań iteracji M

**Presety miksera przed migracją całej sceny (M0–M3).** Najpierw zabezpiecz bibliotekę, potem popraw zachowanie instrumentu przy zmianie presetu i losowaniu. M1 wydziela mikserową część E1. Reszta E oraz etapy F i G zachowują kolejność.

### M0. Opublikuj punkt odniesienia

Sprawdź gałąź, aktualny HEAD, diff i pliki nieśledzone. Uruchom `npm run test:mikser` i `npm run test:trasa`. Przed pierwszą poprawką zapisz i wypchnij na `origin/analog-mixer` sprawdzoną pracę nad presetami, testy, dokumentację i pliki projektu z `user-presets/`. Jeśli baza ma już commit, wykorzystaj jego SHA. W folderze są cztery różne dokumenty referencyjne: Static Razor (Glitcher v1), Broken RAM Ball i Glitch Corner (Glitcher v2) oraz „broken ram ball - mikser.json” (mikser v1). Dwa pliki z rozszerzeniem `.bmp` mają sygnaturę PNG i służą jako ilustracje. Zachowaj oryginały. Import, migrację i eksport testuj na kopiach lub w osobnym profilu.

### M1. Zachowaj bibliotekę przy zmianie formatu

- Zamroź mapy pozycji miksera v1 dla A/B, pętli, kasowania i CV, łącznie z historycznymi domyślnymi wartościami. Nowy fragment `kind: "poswiata-mixer", version: 2` używa stałych kluczy parametrów, tych samych, których później użyje sekcja miksera w scenie v3. Rozpoznawaj rodzaj i wersję przed zastosowaniem danych. Brakujące opcjonalne pola uzupełniaj według wersji, znane skończone liczby ograniczaj do zakresu kontrolki. Wartości spoza zakresu „Losuj” są prawidłowe przy imporcie, jeśli obsługuje je kontrolka. Niewłaściwy rodzaj pliku lub uszkodzona struktura daje komunikat i zachowuje bieżący miks.
- Oddziel listę widoczną w UI od rekordu zapisywanego na dysk. Zachowaj surowe wpisy innych wersji i nieznane pola także po zapisaniu kolejnego presetu. Jeśli cały stary magazyn jest nieczytelny, zachowaj jego treść i umożliw eksport bieżącego miksu. Zapis do localStorage musi poprzedzać potwierdzenie trwałego zapisu. Ponowne otwarcie lub migracja po raz drugi nie dubluje rekordów.
- **Odbiór.** W próbnym magazynie umieść poprawny v1, wersję przyszłą, rekord z dodatkowym polem oraz niepoprawny wpis. Wczytaj v1, dodaj nowy miks, przeładuj i porównaj wszystkie pierwotne rekordy. Sprawdź również krótszą tablicę znanego v1, uszkodzony JSON całego magazynu, błąd zapisu i odrzucenie pliku z niewłaściwej karty bez częściowej zmiany stanu. Wczytaj parę Broken RAM Ball na trasie szeregowej (najpierw Glitcher, potem Mikser), wyeksportuj fragment z nazwanymi polami, odtwórz go w świeżej sesji z tym samym patchem. Porównaj stan i kolejnych 9 pól od tej samej fazy przy identycznym wejściu i pustej historii. Dodanie pola w środku nowej definicji nie może przesunąć dawnego parametru.

### M2. Przywołanie presetów i odczyt tempa

| Operacja | Co stosuje | Zachowanie podczas gry |
|---|---|---|
| Jedna lista, grupa „Tylko pętla” (4 warianty) | Nastawy pętli i jej klucza | Zachowuje fader, maskę, tempo, dzielnik, A/B, CV i historię. |
| Pełny miks fabryczny, lokalny lub z pliku | A/B, pętla, kasowanie, CV, fader, maska z parametrami i tempo zapisane w miksie | Zachowuje racki Glitchera, blend, trasę, źródła, profil i historię. |
| Fabryczny Glitcher z feedbackiem | Racki z własnym tempem efektu 0,25–0,5× i N=1 | Prędkość dobierz do receptury na ruchomej planszy. Zachowuje tempo analogowego miksera. |
| Dawny patch Glitchera lub zapis lokalny | Obecna semantyka importu jego wersji | Jawne tempo odtwarza się dokładnie. Brak tempa w historycznym zapisie daje zgodność 1×/1. |

Przenieś stare cztery warianty do selektora miksera. Na panelu analogowym i przy feedbacku klatkowym pokaż obok bazowego ruchu średni ruch przy obecnych nastawach. Dla natywnej częstotliwości pętli `f`, prędkości `s` i dzielnika `N` przyrost kąta to `kąt × f × s / N`, przesunięcie to `100 × przesunięcie × f × s / N`, zoom to `zoom^(f × s / N)`. Odczyt opisuje nastawy, przyrost następuje w chwili zapisu. Odświeżaj go po zmianie standardu, tempa, dzielnika i wczytaniu presetu.

**Odbiór.** Ustaw w analogu 0,46×/4 i wybierz „Fosfor i smugi”. W nowej grupie zmieni się wygląd pętli, pozostanie 0,46×/4. Sprawdź fader, ustawienia maski i nieprzerwany ślad. Przy 0,6°/pole w PAL odczytaj bazowo 30°/s, przy 0,25×/1 efektywnie 7,5°/s, przy 0,25×/4 około 1,875°/s. Sprawdź też NTSC, efekt klatkowy, „Wir sprzężenia”, „Ogon komety”, import Static Razor i oba patche Glitchera v2. Test trasy po przeniesieniu receptur ma nadal sprawdzać ten sam przebieg w obu formatach historii.

### M3. Losowanie i mutacja do gry na żywo

Domyślne blokady chronią niezależnie fader, całą maskę i tempo analogowe (prędkość oraz dzielnik). Dotyczą „Losuj” i „Mutuj”. Ręczny import i wybór pełnego miksu korzystają z zapisanych nastaw. Losuj ruch w przestrzeni sześciennego suwaka wokół neutrum. Jako punkt startowy przyjmij |t| ≤ 0,4, powrót 0,4–0,95, gain 0,9–1,05 i kontrast kanału 0,7–1,4. Oceniaj efekt na sygnale. „Mutuj” zmienia odblokowane nastawy bieżącego miksu lokalnie, maks. o 10–20% skali kontrolki, z zachowaniem dozwolonych wartości dyskretnych. Ostatnie losowanie lub mutację można cofnąć. Obie operacje zachowują historię i wymagają osobnego „Zapisz”, aby trafić do biblioteki.

Użyj lokalnego generatora z widocznym ziarnem, które można ponownie podać. Rezultat ma być powtarzalny przy tym samym ziarnie, stanie wyjściowym i blokadach. **Odbiór.** Dla obu operacji sprawdź blokady osobno, identyczny wynik powtórzenia, cofnięcie i brak zapisu do biblioteki. Zastąp obecną asercję, która wymaga zmiany maski przy każdym losowaniu. Na dwóch ustalonych wejściach z detalem zmierz po 2 s PAL osiem receptur i 32 ustalone ziarna w trybie domyślnym, za każdym razem od pustej historii. Dla każdej planszy podaj ziarna ze średnią lumą poza 0,03–0,97 lub utratą kontrastu, porównaj z M0 i obejrzyj skrajne przypadki. Sama średnia luma nie rozróżnia czytelnego kadru od jednolitej szarości.

Sprawdź też cofanie podczas gry: zablokuj fader, wylosuj miks, przesuń fader ręcznie, następnie cofnij losowanie. Powinny wrócić pola zmienione przez losowanie, a fader ma pozostać tam, gdzie ustawił go operator. W teście ruchu podaj efektywny obrót i zoom na sekundę dla skrajnych ziaren z serii.

**Zamknięcie.** Dodaj działające na Windows `npm test` uruchamiające kolejno mikser, trasę w obu formatach historii, plansze GPU, szum, przeciążenie i osobny Program. W README opisz testy i zasadę dopisywania parametrów na końcu w formatach pozycyjnych. Zachowaj start przez `file://` i podstawowy miks 2D. Każdy sprawdzony przyrost z testami od razu commituj i wypychaj na `origin/analog-mixer`. Po końcowych próbach dodaj osobny commit z RAPORTEM w kanale agentów, wypchnij i porównaj `git rev-parse HEAD` z `git ls-remote origin refs/heads/analog-mixer`. W raporcie podaj SHA, użyty GPU, przeglądarkę, formaty historii, pomiary i próby wymagające innego sprzętu.

## Archiwum wymagań iteracji D

D0–D4 wykonano i opublikowano. Poniżej zachowujemy kryteria użyte przy [odbiorze D](proby-iteracji-d.md).

### D0. Lokalny commit bazowy (K-003)

Sprawdź gałąź, stan indeksu i pliki nieśledzone. Przed D1 zapisz w jednym commicie pracę A–C, nazwę Poświata, interfejs, testy, `docs/` i oryginalny preset użytkownika. Sprawdź listę ścieżek przed commitem. Jeżeli stan bazowy już zapisano, użyj jego SHA. Wypchnij bazę na `origin/analog-mixer` przed rozpoczęciem D1.

Po każdym sprawdzonym przyroście D1–D4 zrób commit kodu i jego testów, po czym od razu wykonaj `git push origin analog-mixer`. Większe zadanie dziel na samodzielnie działające kroki i publikuj każdy z nich. Po końcowych próbach zapisz RAPORT z SHA przyrostów i wynikami w osobnym commicie i również go wypchnij. Potwierdź zgodność lokalnego HEAD z SHA zwróconym przez `git ls-remote origin refs/heads/analog-mixer`. Przy rozbieżności pobierz zmiany i uzgodnij historię z zachowaniem cudzych commitów.

**Odbiór.** Podaj SHA i wynik `git show --stat`. Wskaż próby uruchomione dla tej rewizji, odnotuj ewentualne pozostałe pliki użytkownika. W razie braku zainstalowanych zależności wykonaj powtórkę bazową po D1, przed zmianą silnika.

### D1. Powtarzalne uruchamianie prób

Dodaj `package.json` z dokładną wersją `playwright-core` używaną w udanej próbie, lockfile, skrypty `test:trasa` i `serve`, krótki README oraz `.gitignore` dla zależności i generowanych wyników. Uwzględnij katalog `user-presets/` w repozytorium. README ma wskazać wymagany Node, sposób wyboru Chrome, start aplikacji dwuklikiem i opcjonalny lokalny HTTP.

**Odbiór.** Z czystą instalacją zależności przez `npm ci` uruchom `npm run test:trasa` oraz plansze `tests/tor-wideo.html` w RGBA16F (gdy dostępne) i z `?history=rgba8`. Sprawdź start przez `file://` oraz skrypt `serve`. Zachowaj wyniki sprzed D2–D4.

### D2. Dwa kroki zegara i widoczny stan przeciążenia

W `createSignalClock` ogranicz liczbę wywołań `renderField` do **2 na prezentację**. Zachowuj ułamkową resztę czasu. Pomiń nadmiar należnych pełnych pól bez tworzenia długu na przyszłe prezentacje. Numer, parzystość i czas symulacji przesuwaj o pola faktycznie wykonane. Oddziel jawną pauzę od liczby zgubionych pól. W panelu operatora pokazuj utrzymujące się przeciążenie na podstawie pominiętych pól w ruchomym oknie czasu. Sam fakt wykonania dwóch kroków jest normalny np. na ekranie 30 Hz. Wyjście Program ma pozostać czyste.

**Odbiór.** PAL, 10 odstępów po 200/201/250 ms: zawsze 20 wykonanych pól i maksymalnie 2 kroki na wywołanie; sprawdź liczbę odrzuconych pól i parzystość. Przy 30/60/120/320 Hz przez sekundę nadal 50 pól PAL, przy NTSC 60 pól w 1001 ms. Sprawdź pauzę/wznowienie. W próbie z wymuszonym spowolnieniem podaj osobno czas prezentacji, wykonane i pominięte pola. Wskaźnik ma się pojawić przy utrzymującym się przeciążeniu i zgasnąć po powrocie do normalnego rytmu.

### D3. Tempo pętli (K-005)

- **Sterowanie ruchem.** Osobne `s` w przedziale 0,1–2× dla analogowego powrotu i każdej instancji „Feedback klatkowy”. Po obliczeniu modulacji parametrów przelicz obrót, przyrost barwy i przesunięcia X/Y przez mnożenie przez `s`, a zoom przez `pow(zoom, s)`. Dla `s=1` zachowaj bieżące wartości. Powrót/mix, retencja, gain, addycja, czerń i klucz mają zachować swoje nastawy przy regulowaniu prędkości. Rozmycie linii, rezonans, opóźnienie chromy 1H i niestabilność burst nadal działają w swojej obecnej skali. Zegar sygnału, LFO i podgląd Program pracują w dotychczasowym tempie.
- **Strobe historii.** Osobne, dyskretne `N=1/2/4/8` dla każdej pętli. Zapis co N jej natywnych taktów: analog co N pól, feedback klatkowy co N pełnych klatek, z zachowaniem istniejącej parzystości. Pomiędzy zapisami przechowuj tę samą historię i nadal przepuszczaj aktualne wejście. Bez nadrabiania zaległych zapisów i bez mnożenia parametrów przez N. N=1 oznacza dotychczasowy rytm. Osobny „Powrót Program” zachowuje swoją funkcję.
- **Jednostki i start.** Pokaż bazowy obrót i zmianę barwy w °/s, przesunięcia w % wymiaru obrazu/s, a zoom jako mnożnik ×/s. Oznacz odczyty jako bazowe przy 1×/N=1. Przy `f` równym natywnym taktom pętli na sekundę są to odpowiednio `kąt × f`, `100 × przesunięcie × f` oraz `zoom^f`. Użyj aktualnego PAL/NTSC. Dodaj precyzyjny zakres przy neutrum (np. 0,1°/s w obie strony i zoom 1,001×/s). Zachowaj neutralne punkty i pełne zakresy. Domyślne `s=0,25; N=1` dla świeżej konfiguracji. Istniejące receptury, presety i testy bez tych pól otrzymują `s=1; N=1`. Przy PAL dotychczasowe 0,6° na pole daje 30°/s, a przy 0,25× daje 7,5°/s.
- **Zapis.** Do końca D obowiązuje v2. Nowe parametry efektu dopisz na końcu. Dla analogowego panelu dodaj opcjonalne nazwane pola tempa i dzielnika do zapisu JSON i lokalnego presetu. Odczyt starych plików i zapisów lokalnych musi stosować wartości zgodności. Oryginalne jednostki parametrów na krok pozostają w v2. W F prędkość będzie celem ciągłym MIDI/modulacji, dzielnik będzie wyborem skokowym.

**Odbiór.** Przy `s=1, N=1` porównaj przebieg z bazą A–C na tym samym GPU przed wymianą hasha. Na asymetrycznym znaczniku testuj oddzielnie zoom, obrót i przesunięcie (pozostała geometria neutralna, gain/powrót 1, filtry wyzerowane). Porównaj rozmiar, kąt lub położenie po 2 s przy 0,5× oraz po 1 s przy 1×. Podaj tolerancję położenia i błąd pomiaru; wielokrotna interpolacja tekstury może zmienić ostrość. Na płaskim impulsie bez transformacji porównaj zanik przy 0,1/0,5/1/2× dla N=1. Po inicjalizacji historii policz przez 4 s PAL zapisy N=4: **50 analogowych i 25 klatkowych**, niezależnie od 30/60/120/320 Hz prezentacji. Sprawdź dwa efekty z różnymi nastawami w tej samej scenie, trwałość ustawień po eksporcie oraz pierwsze wczytanie Static Razor v1.

### D4. Szum przy długim występie

W trybach 9, 14, 15 i 22 przejdź z `fract(sin(dot(...)))` na deterministyczny hash `uint` współrzędnych próbki i ograniczonego całkowitego ziarna czasu (np. tick modulo 65536). Zachowaj częstotliwość losowania właściwą dla efektu, także zatrzymane losowanie RAM przy 0 Hz. Ograniczaj wyłącznie licznik używany do losowania. Globalny czas, numer/parzystość pola, fazy oscylatorów i harmonogram zapisu historii zachowują ciągłość. To zmienia realizację ziarna; oczekiwana jest powtarzalność nowej wersji dla tego samego wejścia i seeda.

**Odbiór.** Przed zmianą i po niej wyrenderuj na tym samym GPU serię pól wokół t=0 i t=7200 s oraz po obu stronach zawinięcia. Dla płaskiej planszy z włączonym ziarnem podaj wariancję i korelację sąsiednich linii; sprawdź powtórzenie przy identycznym seedzie, zmianę przy kolejnych tickach i trwanie obrazu przy 0 Hz losowania RAM. Na kratce sprawdź jitter i tracking. Podaj, czy wcześniejsza degradacja wystąpiła na badanym sprzęcie. Prób import/eksport i zmiany karty dokonuj w obrębie tej samej implementacji szumu.

## Etap 2. Fundamenty instrumentu (iteracja E)

**Zmiana kolejności.** Z dawnego zadania 4 wydzielamy 4a i przenosimy do E, a zadania 10 i 9 z dawnego etapu 4 przesuwamy przed emulacje 5–8. Identyfikatory z pierwotnego planu pozostają do śledzenia.

- [ ] **E1. Stałe identyfikatory i preset v3 (K-004).** Parametry każdego typu efektu zapisuj pod trwałymi identyfikatorami, wraz z wartością, źródłem modulacji i głębokością. Zamroź mapy pozycji dla v1/v2, w tym opcjonalne pola z D3. Zachowaj również stare lokalne tablice i wybór konwencji chromy przy imporcie v1. **Odbiór.** Przestaw kolejność prezentacji parametrów, dodaj parametr w środku definicji, przepuść Static Razor v1 i scenę v2 przez eksport/import v3. Wartości i modulacja pozostają przypisane do właściwych funkcji. Do wydania v3 nowe pola wolno tylko dopisywać na końcu każdej tablicy pozycyjnej.
- [ ] **E2. Wspólny obiekt sceny.** Jedno źródło stanu dla routingu, parametrów miksera, analogu, profilu wyjścia, racków, LFO i kształtów. Wspólny zapis dla UI i przyszłego MIDI. Bufory GPU, aktywne uchwyty urządzeń i przejściowe liczniki pozostają stanem wykonawczym. **Odbiór.** Ustaw tę samą wartość z UI i programowo; odczyt silnika i serializacja są zgodne.

Po M1 wykorzystaj w sekcji miksera sceny v3 ten sam model nazwanych pól i te same migratory. Jedna sekcja jest właścicielem fadera, maski i tempa analogowego. W E1 oznacz dzielnik jako enum 1/2/4/8, a pełnoobrotowe kąty jako cykliczne tam, gdzie odpowiada to funkcji kontrolki. W E2 oddziel stałe nastawy, zapisywalne pozycje wykonawcze oraz ulotne bufory i gesty chwilowe. W F pełne odtworzenie sceny stosuje wszystkie zapisane pozycje. Przy przywołaniu scenicznym operator może zachować fader, maskę i tempo. Decyzję o niezależnym ziarnie szumu dla każdej instancji poprzedź sprawdzeniem odtwarzalności i migracji istniejących scen.
- **4a przeniesione przed E1** decyzją K-011. W E2 wspólna scena przejmuje istniejący wybór punktu powrotu z sekcji miksera.

## Etap 3. Sceny i sterowanie podczas występu (iteracja F)

- [ ] **10. Zapisuj pełną scenę VJ** (`patch.js`, `analog.js`, `mixer.js`). Ujednolić zapis lokalny i eksport JSON. Uwzględnij aktywny tor, standard, routing A/B, miejsce powrotu, ustawienia panelu analogowego, efekty, LFO, kształty i parametry nowych modułów. Dla kamery i pliku odtwórz wybór typu wejścia oraz obsłuż ponowne wskazanie materiału. **Próba:** skonfiguruj scenę z bendem na B i modulowanym powrotem, zapisz ją, zmień parametry i wczytaj ponownie. Przy tym samym wejściu syntetycznym i stanie początkowym lokalny preset i plik JSON odtwarzają ten sam wynik. Sprawdź również import istniejącego patcha v1.
- [ ] **9. Dodaj przejścia i sterowanie sceniczne** (`engine.js`, `mixer.js`, `analog.js`, `index.html`). Wprowadź tryb T-bara, w którym fader prowadzi próg wipe od pełnego A do pełnego B. Zachowaj maskę B jako odrębną funkcję nakładania. Dodaj chwilowy bend, Tap Tempo i mapowania MIDI dla fadera, powrotu i strojenia oscylatora. **Próba:** końce wipe odpowiadają pełnym A i B, puszczenie przycisku przywraca poprzedni stan bendu, a te same trzy parametry można zmieniać myszą i kontrolerem.

Najpierw domknij przywołanie pełnej sceny (10), potem przypisz gesty i kontrolery (9). W próbach uwzględnij także prędkość obu rodzajów pętli oraz skokowy dzielnik. Preview, blackout, wykrywanie uderzenia i automatyczny wybór ekranu są kandydatami po tych próbach.

## Etap 4. Raster i instrumenty (G i dalsze)

- [ ] **4b. Wspólny raster.** Współdziel czas linii, fazę podnośnej i 1H, użyj próbek rastra odniesienia przy skalowaniu obrazu na projektor. **Odbiór.** Zmiana wielkości prezentacji zachowuje fazę wzoru i położenie opóźnionej krawędzi w jednostkach rastra odniesienia.
- [ ] **5. Dodaj dirty mixer inspirowany Karlem Klompem** (`engine.js`, `mixer.js`, `analog.js`). Daj wejściom A/B niezależne fazy i odstrojenie, a odbiornikowi pamięć synchronizacji H/V. Crossfader ma wpływać na to, za którym wejściem podąża odbiornik. Udostępnij reakcję CRT i wariant z synchronizatorem zdolnym powtórzyć ostatnie pole. **Próba:** przepuść dwie pionowe kraty przez pełny ruch fadera. Przy wspólnym zegarze przejście jest stabilne. Przy rozstrojeniu i porównywalnych poziomach widać utratę synchronizacji, a po dojściu do B jej odzyskanie. Zarejestruj oba przebiegi dla tych samych plansz.
- [ ] **6. Zbuduj profil inspirowany zmodyfikowanym Panasonic WJ-AVE5** (`engine.js`, `patch.js`). Poprowadź czyste A oraz B przez pamięć pola przed mix/wipe. Wprowadź osobny zapis i odczyt, dokładne adresowanie próbek, freeze pola, wymuszenie bitu adresu i bitu danych. Zachowaj istniejący XOR jako osobną operację. **Próba:** na ponumerowanych kolumnach XOR zamienia pozycje, wymuszenie bitu adresu powiela kolumny, a bend danych zmienia wartości bez przesuwania geometrii. A pozostaje czyste. Porównaj przynajmniej jeden wariant z udokumentowanym zrzutem moda i opisz, które cechy udało się odtworzyć.
- [ ] **7. Rozwiń oscylatory rastrowe i modulację obrazem** (`engine.js`, tryby 13 i 19, `patch.js`). Dodaj dwa oscylatory z ciągłą fazą, trybem swobodnym oraz resetem H lub V. Pozwól podać przebieg na luminancję, chromę, próg klucza lub odchylenie rastra. Do źródeł modulacji przestrzennej dodaj Y′ kanału i rampy H/V. **Próba:** przy PAL i dryfie 0 przestrajanie z 15 625 do 15 661 Hz powoduje ruch fazy w trybie swobodnym. H-lock stabilizuje początek każdej linii. Bass sterujący amplitudą powinien zmieniać widoczność pasów bez rozstrajania oscylatora.
- [ ] **8. Dodaj maskę zapisu pamięci inspirowaną Fairlight CVI** (`engine.js`, `patch.js`). Pozwól chronić część bufora przed nadpisaniem, wybierać źródło maski, odwracać ją i czyścić pamięć. **Próba:** na zmieniającym się klipie sylwetka chroni fragment wcześniejszego obrazu. Poza nią obraz jest aktualny. Odwrócenie maski zamienia role obszarów, a czyszczenie usuwa wcześniejszy ślad.
- [ ] **4c. Pętla optyczna, po 5–8.** Wariant kamera–monitor z ostrością, ekspozycją i czasem zaniku poświaty. **Odbiór.** Impuls przy neutralnej geometrii pokazuje mierzalny zanik; zmiana ostrości w pętli stopniowo zmiękcza powracającą krawędź.

Dalsze pomysły do oceny po występie to scan processor Rutt/Etra i ośmioprogowy koloryzator Sandina.

## Warunki występu i utrzymanie

| Pytanie z review | Decyzja i sposób sprawdzenia |
|---|---|
| 3. Projektor i sprzęt | Cel projektowy: wyjście Program 1920 × 1080 przy odświeżaniu 60 Hz, symulacja PAL/NTSC, domyślny raster wewnętrzny 960 × 540. RX 9070 XT Irona to referencja. Dolny cel do walidacji to iGPU klasy Intel Iris Xe, WebGL2 i historia RGBA8. Minimalny sprzęt opisz jako potwierdzony dopiero po próbie Static Razor z osobnym oknem i pomiarze liczby pomijanych pól. Faktyczny model projektora jest nieznany. |
| 4. Fallback 2D | Utrzymać podstawowy miks, czytelny komunikat i naprawy regresji startu/utraty kontekstu. Nowe instrumenty rozwijamy w WebGL2. Sprawdzić podstawowy miks przy niedostępnym WebGL2. |
| 5. ES modules i start aplikacji | W D–F zostają klasyczne skrypty i działający dwuklik w `index.html`. Lokalny serwer HTTP jest dodatkową ścieżką rozwoju i testów. Migrację do ES modules rozpatrzyć osobno, gdy powstanie sposób dystrybucji zachowujący start offline przez `file://`. |

**Pozostałe ustalenia review.** Oddzielne programy shaderów z nazwanymi uniformami wprowadzać dla nowych modułów, gdy wymagają osobnego przebiegu lub bufora. Optymalizację przesyłania wideo i odrysowania wskaźników podejmować po pomiarach. Zawijanie kątów ocenić per parametr przy E1; operacje porządkowe presetów przy zadaniu 10. Uporządkowanie `tick`, definicji lumy i opisu trybu blend pozostaje listą P2.

## Prompt do wklejenia

```text
Pracuj w lokalnym repozytorium Poświaty. Przeczytaj decyzje K-011 i K-012 w docs/komunikacja-agentow.md i wykonaj „Najbliższą iterację” w docs/zadania-dla-codexa.md.

1. Domknij N na analog-mixer. Sprawdź aktualny HEAD, indeks, raporty i obie przygotowane zmiany testów. Zapisz i wypchnij punkt wyjścia. Napraw oczekiwanie na import w tests/gesty-glitchera.cjs przy wyłączonym RAF. Uruchom cały npm test oraz próby plikowe i mutacji z planu. Dołącz porównanie tras z docs/, zachowaj lokalny katalog „Claude outputs” poza Gitem. Zrób osobny commit raportu i wypchnij. Jeśli N już zamknięto, zweryfikuj opublikowaną rewizję i wykorzystaj jej SHA.

2. Z dokładnego SHA raportu N utwórz loop-return. Zmierz bazę przed zmianą. Zaimplementuj 4a: wyjście miksera, po efektach Program i po profilu wyjściowym. Nowe miksy startują na wyjściu miksera. Historyczny pełny preset bez pola analog.returnTap ładuje „Według trasy (zgodność)”. Zadbaj o zapis i odczyt, rytm dzielnika i osobne wejście „Powrót Program”.

3. Sprawdź Broken RAM Ball, obie trasy, cztery profile i oba formaty historii. Porównaj puste racki, pełny bypass i aktywny efekt Program według planu. Zbieraj piksele, metryki i obrazy odniesienia. Każdy sprawdzony przyrost commituj z testami i od razu wypychaj na właściwą gałąź. Na końcu wypchnij osobny raport i podaj zdalne SHA bazy oraz kandydata.

Main i tag v0.1-n są dla wersji N po wyraźnej akceptacji Irona. Loop-return pozostaje do osobnego odbioru obrazu.
```
