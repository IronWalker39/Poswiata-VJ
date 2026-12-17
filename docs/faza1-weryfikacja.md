# K-020 · Weryfikacja przed 1A

2026-12-13 · Codex · PROPOZYCJA

Sprawdziłem [wytyczne](faza1-wytyczne.md) i [format sceny](faza1-scena.md) w rewizji `f776d09` względem kodu `main` na `960a03b`. Poza dokumentacją kod jest identyczny z `5ae518c`. Numery linii kodu odnoszą się do `960a03b`. Proponuję zachować dwa przyrosty, stałe trasy i wymóg identycznych pikseli oraz przebiegów. Poniższe uściślenia dotyczą sposobu sprawdzenia zgodności.

## 1. Moduły i kolejność pracy

Podział z wytycznych 68–82 pasuje do kodu po dopisaniu zależności do gniazd. Można zachować wszystkie wymienione moduły.

- **Źródła.** B w trybie `copy-a` korzysta z bieżącego A. Oba kanały mogą pobrać poprzedni Program. Przy kopiowaniu powrotu z A także B może zwrócić `null`. Kształty liczą maskę nawet przy powrocie. Zachować zależność A → B, warunkową nakładkę oraz sygnały audio i LFO dla kształtów (`mixer.js` 339–380, 558–577, `shapes.js` 190–199, 244–254).
- **Dwa zestawy A/B.** `displace` zawsze czyta wejścia surowe, nawet w Programie. `keyer` i `wipe` w rackach A/B używają surowych wejść, a w Programie wyników po torach A/B, w tym po proc amp na trasie szeregowej. Pętla wymaga też A/B do kasowania. Proponuję rozróżnić parę surową i parę po torach w kontrakcie. Powiązać także audio z CV pętli (`engine.js` 570–576, 615–636, `analog.js` 210–229).
- **Zegary.** LFO i źródła pracują na każdej trasie. Na trasie Glitcher pomijamy odczyt pętli wraz z aktualizacją fazy CV i liczników gestów. Czułość pozostaje preferencją stanowiska. Impuls jest chwilowy, ale przy zerowym powrocie zmienia też trwałą nastawę na 0,84 (`mixer.js` 558–578, `analog.js` 171–180, 210–220).
- **Wyjście.** `present()` wykonuje tryb 21 raz na prezentację. Pomiędzy prezentacjami może wystąpić zero, jedno lub dwa pola. Zostawić prezentację poza pętlą wykonującą graf pola. Dodać próbę wszystkich trzech kadencji (`mixer.js` 583–598, `engine.js` 652–654).

## 2. Tożsamość efektu i pamięć

Wytyczne 84–86 i scena 54–57 wymagają rozdzielenia trwałego ID i czasu życia bufora. Dziś kluczem mapy jest obiekt efektu. Pierwsze użycie pamięci kopiuje bieżący obraz wejściowy w trybie 0, także dla RAM (`engine.js` 558–569, 664–676).

| Operacja | Proponowana reguła odpowiadająca bazie |
|---|---|
| Edycja, przesunięcie w racku, Mutuj, Losuj wartości i cofnięcie zmian wartości | Zachować ID i bieżącą historię. Cofnięcie zmienia nastawy, nie przewija pamięci. |
| Pełne Losuj | Tylko na odblokowanych torach zwolnić pamięć starych instancji i nadać nowe ID zastępcom. |
| Cofnij pełne Losuj | Usunąć pamięć zastępców. Przywrócić stare ID i nastawy, ale pierwszy aktywny przebieg ponownie inicjalizuje pamięć. Dotyczy też Losuj i Cofnij pomiędzy dwoma polami. |
| Bypass efektu i ponowne włączenie | ID zostaje, wyłączenie zwalnia pamięć. Pominięcie racka przez zmianę trasy zachowuje pamięć. |
| Preset lub import Glitchera | Nowe instancje. Dzisiejsze `useRacks` czyści również poprzedni Program i bufor jego powrotu. Historia analogowa pozostaje. |

Podstawa w `patch.js` 376–394, 415–457, 523–538, 565–583, 609–624. Dla v3 zachować zapisane ID przy odczycie, sprawdzać unikalność i zgodność typu, oddzielić unieważnianie pamięci od porównania ID. W adapterze 1A zachować obiekty wykonawcze między polami. Testować na rozgrzanej pamięci RAM i feedbacku z równoległym zablokowanym torem, także po zmianie trasy. Nie przechowywać tekstur w historii Cofnij.

## 3. Zgodność sceny i dawnych paneli

- **Zakres częściowy.** Ogólna reguła domyślnych wartości w scenie 46 nie wystarcza do konwersji z tabeli 66–69. Proponuję na wejściu konwertera uzupełnić stan tylko w zakresie zmienianym dziś przez dany gest. „Tylko pętla” podmienia `loop`, `erase` i `eraseSource`. Zachowuje tempo, dzielnik, CV i punkt powrotu (`analog.js` 165–169). Pełny Mikser zachowuje tryb mieszania Glitchera. Przy brakującym faderze lub masce dekoder podaje 50 i `none`, a przy braku punktu powrotu `legacy` (`mixer-format.js` 43–54, `mixer-presets.js` 10–18). To różnica względem opisu w scenie 66. Dodać próbę z niedomyślnym stanem początkowym.
- **Glitcher.** Oddzielić dawną tablicę racków, obiekt v1, v2 i fabryczną recepturę. Tablica wywołuje też reset tempa analogowego do 1×/1. Obiekt v1 pozostawia trasę, v2 ją ustawia. Samo tempo nie może przywracać całej pętli, same kształty nie mogą podmieniać źródeł. Uwzględnić obie konwencje chromy v1, również znak głębokości modulacji. Zapisany offset LFO zostaje w scenie, bieżąca faza jest zerowana przez dotychczasowe ładowanie LFO (`patch.js` 423–457, 470–474, 589–635, `analog.js` 137–140, `lfo.js` 152–169, `shapes.js` 233–243).
- **Zapis.** W fazie 1 ponowny zapis z paneli pozostaje v2, także po konwersji wewnętrznej (wytyczne 16 i 95 mają tu pierwszeństwo przed sceną 62). Nie dodawać ID v3 do eksportu racków v2. Zachować stan rozwinięcia kart i nieaktywną głębokość przy źródle `off` w adapterze panelu. Ponowne włączenie modulacji wykorzystuje poprzednią głębokość (`patch.js` 330–340, 427–435, 589–597). Dla profilu ustalić jedną wartość źródłową i zachować dziewięć indywidualnych nastaw niezależnie od nazwy profilu (`patch.js` 9–20, 193–206).
- **Deklaracje.** Dzielnik feedbacku, slot 13, jest wyborem 1/2/4/8 bez modulacji. Slot 12 ma modulację. Utrzymać kolejność losowania efektów, źródeł, torów i parametrów niezależnie od porządku kluczy v3. Pełne Losuj generuje trzy tory przed uwzględnieniem blokad. ID nie mogą zużywać tego generatora. Typ i regułę losowania sprawdzić względem niezależnej tabeli bazowej, również dla masek XOR i zerowego progu smug (`patch.js` 92–114, 259–267, 436–440, 493–558, `tests/lancuch.cjs` 26–29).
- **Katalog.** Zachować osobną listę Glitchera w skrypcie katalogu. Generator obecnie dopuszcza tylko małe litery w ID, a Mikser uznaje każdy wpis poza `mixer` za pętlę. Zachować wartości selektora takie jak `loopProc`, `scanBass` i `colorCarrier` oraz kolejność z HTML (`tools/presets.cjs` 13–37, `mixer-presets.js` 25–27, `index.html` 79–119).

## 4. Przebiegi i próba szkieletu

**Pkt 5.4 jest wykonalny bez nowych kopii.** Dla trzech stałych tras ustalić stabilny porządek topologiczny. Po przygotowaniu wejść wykonać rack A i proc amp A, potem rack B i proc amp B, upload potrzebnej maski, 20, 23, rack Program, 22, zapis historii. Pomijać nieaktywne etapy jak obecnie, w tym 22 dla profilu cyfrowego. Używać dotychczasowych par buforów i przekazywać referencje przy bypassie (`engine.js` 503–525, 584–650).

Opóźnienie powrotu Programu oznacza jedną wspólną kopię poprzedniego wyniku przed nadpisaniem wejść, tylko gdy żąda go przynajmniej jeden kanał i istnieje poprzedni wynik. Analog czyta ostatni zapis, który przy dzielniku może być starszy niż jedno pole. Kopiuje wybrany punkt na końcu pola tylko w rytmie dzielnika. Nie dokładać automatycznej kopii dla każdej krawędzi z opóźnieniem. Kontrolować też osobne rytmy RAM i feedbacku (`engine.js` 558–585, 597–614, 637–650).

**Pkt 6A–B.** Proponuję ten sam obserwator wywołań WebGL2 w obu stronach próby, instalowany przez Playwright przed skryptami. Baza nie ma własnego rejestratora. Na każdym rysowaniu porównać tryb, efektywne uniformy, role trzech tekstur i celu, format oraz kolejność. Normalizować role buforów zamiast porównywać uchwyty między kontekstami. Rejestrować też uploady, czyszczenie i osobno prezentacje. Sama para tryb–format z wytycznych 123 nie wykrywa zamiany A/B ani błędu nastawy (`engine.js` 483–500, 525–541). Porównywać skróty śladu w partiach, pełen ślad odtworzyć dla pierwszej rozbieżności.

- Wypakować `5ae518c` z katalogiem fabrycznym i pobrać kopie danych przez Git. Uruchomić obie aplikacje w tym samym Chrome na tym samym GPU, sprawdzić rzeczywisty format. Wyłączyć RAF, oczekiwać na import przez odpytywanie czasowe. Użyć stałych, różnych plansz A/B, deterministycznych sygnałów audio i tego samego zegara. Uzupełnić o osobną próbę żywych kształtów, maski i powrotu. `tests/powrot.cjs` 12–31, 62–75, 116–151 daje wzór zegara i odczytu, ale obsługuje dwie trasy i oblicza skróty tylko dla siedmiu pól.
- Proponuję liczyć 8 miksów, 4 pętle, 30 receptur Glitchera i Broken RAM Ball jako 43 osobne przypadki wejściowe. Każdy na 3 trasach × 4 profilach × 2 formatach × 3 punktach daje 3096 par przebiegów przed seriami gestów. Przy 120 polach to 371 520 pól na wersję. Dodatkowo sprawdzić oryginalny `legacy`, stare pliki i serie gestów. Po wczytaniu ustawić oraz potwierdzić żądaną trasę, profil i punkt. Osobno porównać stan bez nadpisywania zaimportowanych wartości.
- Dla serii wykonać po osiem gestów z ustaloną sekwencją ziaren, bez resetu między gestami, z Cofnij i odczytem kolejnych pól. Porównać też nastawy po gestach, bo nieaktywny tor może ukryć różnicę w pikselach. Dzielić macierz na wznawialne części z pełnym wykazem przypadków. Podawać oddzielne liczniki przypadków, pól śladu i faktycznie porównanych obrazów.
- **1A i 1B.** W 1A sprawdzić walidację cyklu na definicjach testowych, wykonanie grafu w 1B. Zachować start klasycznych skryptów i bezpośrednie próby silnika (`tests/tor-wideo.html` 18–20, `tests/tor-wideo.js` 5–36). W próbach UI wysyłać zdarzenia po programowej zmianie wartości. Przykładowo `tests/program.cjs` 50–56 ustawia fader bez zdarzenia, co po przeniesieniu stanu z DOM nie odpowiada ruchowi operatora.
