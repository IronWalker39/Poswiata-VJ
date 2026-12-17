# Poświata

Otwórz `index.html` dwuklikiem w Chrome. Mikser działa lokalnie przez `file://`. Wybierz źródła na karcie **Wejścia**, a układ modułów na pasku **TOR** pod nagłówkiem. Kamera i mikrofon wymagają zgody przeglądarki.

## Tor modułów

Na pasku **TOR** wybierz **Mikser**, **Glitcher** lub **Szereg**. Okrągły przycisk włącza moduł (zielony) lub go omija (różowy, blok wyszarzony). Kliknij nazwę modułu, aby otworzyć cały panel jego grupy i wyróżnić wybraną sekcję. Z klawiatury użyj Tab i Spacji. **Własny** pojawia się, gdy ustawienie przełączników różni się od trzech gotowych układów. Scena zapamiętuje cały tor. Presety paneli i gesty Losuj i Mutuj zachowują go.

- **Mikser** wyłącza trzy racki. **Glitcher** wyłącza oba moduły Kanał i Pętlę. **Szereg** włącza wszystkie moduły.
- Wyłączony moduł **Mikser** przepuszcza A. Tryb mieszania działa w każdym układzie z włączonym modułem Mikser.
- Wyłączenie **Obróbki wyjścia** pomija filtr. Zegar pozostaje zależny od profilu, a faktyczna częstotliwość pól jest widoczna w nagłówku monitora **WYJŚCIE**.
- W trybie 2D działa tylko przełącznik Miksera. Pozostałe moduły potrzebują WebGL2.

## Sceny

Pasek w nagłówku przywołuje całą scenę wraz z trasą, profilem, wejściami, Mikserem, trzema rackami i LFO. W menu **⋯** wpisz nazwę lub wybierz import i eksport JSON. **Zapisz** aktualizuje bieżącą scenę użytkownika. Przy starcie i po wyborze sceny fabrycznej tworzy własny zapis. Strzałki przechodzą przez bieżącą listę wyników. **Cofnij** na pasku przywraca nastawy sprzed ostatniego przywołania, również z panelu. Cofanie gestów Losuj i Mutuj jest osobne.

Blokady na pasku zostawiają wybrane nastawy przy przywołaniach scen i presetów. Przeglądarka pamięta te preferencje. Scena zapamiętuje nazwę, rozmiar i datę klipu lub etykietę kamery. Po ponownym otwarciu strony wskaż brakujące media w komunikacie pod paskiem. W międzyczasie kanał zachowuje dotychczasowe wejście.

## Biblioteka i klipy

Kliknij nazwę sceny w nagłówku. Wpisz fragment nazwy lub tagu, np. `tasma` znajdzie **Taśmę VHS**. Kliknij tag, aby zawęzić wyniki. Pole **Sceny** przełącza listę na presety Miksera, Glitchera albo wszystkie typy. Gwiazdka oznacza ulubione. **Ostatnio używane** pokazuje do 20 ostatnio przywołanych pozycji. Kliknij nazwę wyniku lub naciśnij Enter w wyszukiwarce, aby przywołać pierwszy wynik. Esc i kliknięcie poza biblioteką zamykają panel.

- **Tagi** wpisz po przecinku w menu **⋯** przed zapisem sceny albo w polu obok nazwy presetu. Użyj **Zapisz** lub **Zapisz preset**.
- **Usuń scenę** w menu **⋯** przenosi własną scenę do kosza bez zmiany obrazu. Przycisk **Przywróć** w komunikacie ponownie wybiera ten zapis. Presety możesz również usunąć w ich panelach. W widoku **Kosz** możesz przywrócić wpis lub opróżnić cały kosz po potwierdzeniu. Przy uruchomieniu aplikacja usuwa z kosza wpisy starsze niż 30 dni.
- **Eksportuj wszystko** pobiera JSON z lokalnymi zapisami, tagami, ulubionymi i koszem. **Importuj kopię** scala po identyfikatorach. Nowsza wersja zostaje pod dawnym ID, a starsza trafia do kosza pod nowym ID. Przy remisie lokalna wersja zachowuje ID. Ustawienia stanowiska, historia ostatnich przywołań i sam materiał wideo pozostają poza kopią.
- **Wczytaj klipy** pozwala zaznaczyć wiele nagrań. Podczas tej sesji sceny rozpoznają pliki po nazwie i rozmiarze. Kliknięcie **×** przy klipie usuwa go z puli. Kanały, które już z niego korzystają, grają dalej. Jeśli w scenie brakuje klipu, możesz zapisać zmiany i wskazać plik później. Ręczna zmiana źródła zastępuje oczekiwane wejście.

## Uruchomienie prób

Zainstaluj Node.js 22 lub nowszy z npm oraz Google Chrome. W katalogu projektu uruchom:

```sh
npm ci
npm test
```

Zestaw działa kolejno na Windows i pozostałych systemach. Obejmuje bibliotekę i gesty miksera, trasę szeregową w domyślnym formacie historii i RGBA8, plansze GPU, szum, przeciążenie, osobne okno Program i podstawowy miks 2D. Poszczególne próby uruchomisz przez `npm run test:mikser`, `test:trasa`, `test:gpu`, `test:szum` lub `test:obciazenie` (każdą nazwę poprzedź `npm run`).

Test trasy uruchamia aplikację przez `file://` w oddzielnym profilu. Sprawdza eksport i ponowne wczytanie obu paneli na kopiach v3. Domyślnie używa zainstalowanego Chrome. Aby wybrać inną instalację, ustaw zmienną środowiskową `CHROME_PATH` na pełną ścieżkę do przeglądarki.

`npm run test:trasa -- --rgba8` sprawdza interfejs z wymuszoną pamięcią RGBA8. `node tests/program.cjs` mierzy pracę z oknem Program 1920 × 1080 oraz sprawdza podstawowy miks 2D.

Polecenie `npm run serve` udostępnia mikser pod **http://127.0.0.1:8080**. Port można zmienić zmienną `PORT`. Plansze pomiarowe można też otworzyć bezpośrednio w [tests/tor-wideo.html](tests/tor-wideo.html), a parametr `?history=rgba8` wymusza pamięć 8-bitową.

## Zgodność modułów i obrazu

`npm test` obejmuje kontrakt modułów, stan sceny, zakresy paneli v3 i pamięć efektów. Sam ten zestaw uruchomisz przez `node tests/scena.cjs`. Panele zapisują moduły v3. Glitcher obejmuje racki A/B/Program i LFO. Mikser obejmuje oba kanały, pętlę, fader i maskę. Oba panele zachowują układ toru. Program czyta wyłącznie v3. Stare wpisy pozostają w pamięci, a do ich otwierania służy wydanie `v0.4-scene-bar`. Próby paska, wejść i obrazu uruchomisz też osobno przez `node tests/pasek.cjs`, `node tests/media.cjs` i `node tests/sceny-obraz.cjs`.

Zestaw obejmuje też `node tests/biblioteka.cjs` i `node tests/sceny-fabryczne.cjs`. Osobne polecenie `node tests/biblioteka-czas.cjs` mierzy czas otwierania i filtrowania 500 scen podczas pracy Programu. Na czas pomiaru zamknij pozostałe próby GPU.

Do próby zgodności z wydaniem `v0.4-scene-bar` potrzebujesz lokalnej historii Git z `51b04e9`. Uruchom `npm run test:odniesienie`. Test porównuje ślady WebGL i SHA-256 każdego ze 120 pól dla scen Broken RAM Ball, Broken Matrix i Crossfade Swing w dwóch formatach historii, na świeżej stronie oraz po trzech parach Losuj → Cofnij. Wyniki trafiają do `test-results/<SHA wydania>/`. Opcja `-- --baseline` zapisuje samą bazę, a `-- --reuse` używa gotowej bazy w tej samej wersji Chrome na tym samym GPU.

Po utworzeniu bazy `node tests/sceny-obciazenie.cjs` porównuje odrzucone pola podczas przywołania tej samej sceny w v0.4 i bieżącej aplikacji. Na czas pomiaru pozostaw GPU wolne od innych prób.

## Gra presetami miksera

Wybierz pełny miks, aby przywołać również fader, maskę i tempo. Grupa **Tylko pętla** stosuje ustawienia powrotu i kasowania. Dwie wartości przy ruchu pokazują ruch bazowy i średni efektywny na sekundę.

**Losuj** buduje nowy miks. **Mutuj** wprowadza lokalne zmiany w aktualnym. Blokady domyślnie chronią fader, maskę i tempo. Każde kliknięcie pokazuje użyte ziarno. Wpisz wcześniejszą liczbę, aby włączyć stałe ziarno i powtórzyć gest z tych samych nastaw i blokad. **Cofnij** przywraca pola zmienione ostatnim gestem. **Zapisz preset** dodaje bieżący miks do biblioteki przeglądarki.

## Powtórzenie pomiarów obrazu

`npm run test:wariacje` renderuje po 100 pól PAL dla ośmiu miksów i ziaren 1–32 na dwóch ruchomych planszach. PNG oraz `pomiary.json` trafiają do `test-results/wariacje-m3/`. Aby porównać M0 na tym samym GPU, w PowerShell wykonaj:

```powershell
git archive --format=zip -o test-results/m0.zip 83e29c2
Expand-Archive -LiteralPath test-results/m0.zip -DestinationPath test-results/m0 -Force
npm run test:wariacje -- --m0
```

## Nazwane presety

Wpisz nazwę w panelu Miksera lub Glitchera. **Zapisz preset** aktualizuje wybrany zapis lub tworzy nowy. **Zmień nazwę** zachowuje jego ID i treść. **Zapisz kopię** tworzy osobny zapis bieżących nastaw. Presety mogą mieć takie same nazwy.

Oba panele zapisują presety lokalnie w przeglądarce. Użyj **Eksportuj**, aby pobrać JSON, i **Importuj**, aby wczytać plik v3. Po zmianie tego samego wpisu w drugiej karcie zapisz swoje ustawienia jako kopię lub odśwież stronę, aby wczytać jej wersję.

Źródła katalogu scen, miksów, pętli i receptur Glitchera znajdują się w `presets/fabryczne/`. Po edycji JSON uruchom `npm run presets` i dołącz wygenerowany skrypt do commita. `node tests/katalog.cjs` porównuje katalogi HTTP i file:// oraz sprawdza każdą recepturę po przywołaniu. `node tests/scena.cjs` sprawdza kolejność i odczyt 30 receptur Glitchera.

W Glitcherze **Losuj** buduje rack od nowa na odblokowanych torach. Z zaznaczoną blokadą **Zablokuj łańcuch efektów** zachowuje efekty, ich kolejność, bypass i przełączniki trybów, a losuje od nowa tylko wartości. Ilość, zanik i ruch feedbacku są losowane z bezpiecznych zakresów. Blokady **Modulacja** i **Tempo feedbacku** działają przy Mutuj i przy Losuj z zablokowanym łańcuchem. `node tests/lancuch.cjs` sprawdza ten gest. **Mutuj** zmienia nastawy działających instancji. Domyślne blokady chronią tempo i przypisania modulacji. Po odblokowaniu modulacji gest może zmieniać głębokość istniejących przypisań. Status pokazuje operację, ziarno i aktywne blokady. `npm run test:mutacje` porównuje M i N w 32 seriach po 20 gestów na kartę i zapisuje pomiary w `test-results/serie-mutacji.json`.

## Punkt powrotu pętli

W sekcji **Pętla wyjściowa** wybierz, który obraz mikser zapisze w pamięci na następną iterację. **Wyjście miksera** pobiera obraz przed efektami Program. **Po efektach Program** wprowadza do pętli również ich wynik przy włączonym racku Program. **Po profilu wyjściowym** powtarza w pętli także działanie wybranego profilu. Zmiana punktu zachowuje dotychczasowy ślad. Dzielnik ustala, w których polach następuje zapis.

Nowy miks i pełne receptury fabryczne startują na wyjściu miksera. Wyłączenie pętli wstrzymuje zapis i zachowuje jej pamięć. Dzielnik nadal liczy pola zegara sygnału. Osobne wejście **Powrót Program** zawsze podaje poprzednie końcowe pole.

## Licencja

Poświata jest udostępniona na licencji MIT, szczegóły w pliku `LICENSE`; cudzy kod i zasoby opisuje `THIRD_PARTY.md`.
