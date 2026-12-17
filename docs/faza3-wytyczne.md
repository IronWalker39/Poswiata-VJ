# Faza 3: tor modułów

Wytyczne Claude'a do K-022, 2026-12-14. Baza: `feature/scene-bar` (`5e2da2a`), po scaleniu fazy 2 do `main` jako `v0.4-scene-bar`. Plan faz: [plan.md](plan.md).

## 0. Decyzje Irona z 2026-12-14 (mają pierwszeństwo przed resztą dokumentu)

Po weryfikacji Codexa ([faza3-weryfikacja.md](faza3-weryfikacja.md)) Iron zdecydował:

> „Trochę nie interesują mnie stare presety. Ważne, aby zrobić dobry program. Potem będziemy robić presety. Ustalmy, że punktem odniesienia są te 3 presety, które zrobiłem. Reszta może zostać zwipeowana.”

1. **Odniesienie obrazu to tylko trzy sceny fabryczne:** Broken RAM Ball (`02`), Broken Matrix (`03`) i Crossfade Swing (`04`). Muszą dawać obraz identyczny z `v0.4-scene-bar`. Ich pliki wolno przepisać do nowego formatu lub nastaw (np. `returnTap: "legacy"` → `"mixer"`), jeśli obraz zostaje bit w bit.
2. **Bez zgodności wstecz dla reszty.** Katalog Miksera (8 miksów, 4 pętle), 30 receptur Glitchera i pozostałe sceny fabryczne zostają jako materiał startowy, ale **bez gwarancji wyglądu** i bez testu zgodności (decyzja Irona: „Zostawić bez gwarancji”). Stare formaty (`mixer` v1/v2, `glitcher` v1/v2, rekordy panelu sprzed v3) i ich konwertery wolno usunąć. Katalogi trzeba wtedy raz przepisać do v3 narzędziem. Stare rekordy w bibliotece przeglądarki mogą przestać się wczytywać; nie trzeba ich migrować.
3. **Zatem wariant docelowy z pkt 4, nie awaryjny:** jeden graf `serial`, trasy Mikser / Glitcher / Szereg to gotowe układy włączników, a „Własny” to dowolny inny układ. Dwie różnice z weryfikacji znikają z założenia:
   - **punkt powrotu `legacy` usunięty.** W szeregu jest równy `mixer`, więc Broken RAM Ball się nie zmienia. Zostają `mixer`, `program`, `output`;
   - **tryb mieszania (w tym Odejmowanie) działa niezależnie od trasy.** Pole Tryb jest zawsze widoczne (`mixer.js` 32–35), a `patch.js` 634 przestaje zależeć od nazwy trasy. Wszystkie trzy sceny odniesienia mają `blend: "fade"`, więc ich obraz się nie zmienia.
4. **Pętla po ponownym włączeniu zachowuje ostatni zapis** (rytm pól, bez czyszczenia, bez zapisu przy bypassie), zgodnie z weryfikacją pkt 2 „Pamięć”.
5. **Przełącznik „Obróbka wyjścia”** obchodzi przebieg 22, a zegar pól zostaje według profilu, a częstotliwość pól pokazuje nagłówek monitora Program (pkt 0b.6). Punkt `output` i powrót Programu biorą faktyczny końcowy obraz.
6. **Pozostałe uwagi weryfikacji przyjęte:** jedna operacja sceny dla trasy i włączników z jednym powiadomieniem; przywołania paneli v3 nie zmieniają włączników; pasek zależny od szerokości monitora (sprawdzić 760/761 px); w 2D tylko przełącznik Miksera; porządki pod patchbay jak w weryfikacji pkt 3.

**Odbiór zamiast macierzy `szkielet` względem starych wydań:**
- trzy sceny odniesienia: ślad WebGL i skróty pikseli identyczne z `v0.4-scene-bar` w RGBA16F i RGBA8, po 120 pól, przywołane na świeżej stronie oraz po serii Losuj → Cofnij;
- każdy układ i każdy pojedynczy włącznik: brak przebiegów wyłączonego modułu w śladzie, obraz równy wejściu `bypass`;
- trasy jako układy: wybór „Mikser” daje ten sam ślad co ręczne wyłączenie trzech racków, analogicznie dla „Glitcher”;
- `npm test` po usunięciu testów, które sprawdzały wyłącznie zgodność ze starymi formatami (lista usuniętych testów w raporcie).

## 0b. Wygląd toru po makietach (Iron, 2026-12-14, ma pierwszeństwo przed pkt 2)

Iron obejrzał implementację z `bb0bcff` („chyba nie do końca o to mi chodziło”) i cztery makiety ([płótno](https://claude.ai/artifact/Q4hJ41C77cVqyCw2QAECyT)). Wybrał **wariant A, sloty jak w Pigments**: [makieta-tor-glitcher.png](makieta-tor-glitcher.png) (klik w slot Glitchera: panel z rackami A, B, Program) i [makieta-tor-mikser.png](makieta-tor-mikser.png) (klik w Mikser: Kanał A, Kanał B, Mikser, Pętla). Wersja na płótnie z „+ Dodaj” i uchwytami ⋮⋮ jest nieaktualna (pkt 9). Silnik, scena i testy z `feature/module-chain` zostają; zmienia się interfejs.

1. **Miejsce:** pas „TOR” na całą szerokość pod nagłówkiem, nad obszarem edycji i monitorem Program, zawsze widoczny. Dwie gałęzie A i B (Glitcher, Kanał) schodzą się do wspólnego odcinka: Mikser → Pętla → Glitcher Program → Obróbka wyjścia → Wyjście. Źródła A/B jako etykiety w kolorach kanałów (`--lime`, `--pink`).
2. **Slot:** blok z nazwą modułu i okrągłym przyciskiem z ikoną włącznika ⏻ (rysowana SVG, nie znak, nie suwak). Wybrany slot ma obwódkę `--lime`.
2a. **Kliknięcie slotu otwiera panel całej grupy, nie pojedynczego modułu** (decyzja Irona, 2026-12-14): Glitcher A, Glitcher B i Glitcher Program otwierają panel Glitchera ze wszystkimi trzema rackami naraz (A, B, Program); Kanał A, Kanał B, Mikser i Pętla otwierają panel Miksera ze wszystkimi swoimi częściami; Obróbka wyjścia otwiera panel toru wyjściowego. Kliknięty element jest w panelu wyróżniony i przewinięty do widoku. Obecne zakładki mogą zostać jako drugi sposób przejścia do tych samych paneli.
3. **Stan włączony:** ikona `--lime` (`#d8fa61`).
4. **Wyłączony = bypass:** ikona zmienia kolor na róż z LFO 2 (`--pink`, `#fd89c6`, obwódka i tło przycisku w odcieniu różu), a **cały blok się wyszarza** (tło, obwódka, nazwa). **Bez napisów** „wył.”, „bypass” ani „poza trasą” przy ikonie (decyzja Irona: „ten napis bypass obok ikony włącznika usuwamy”). Stan dla czytnika ekranu i klawiatury niosą `aria-pressed` i `aria-label`, nie widoczny tekst.
5. **Mikser wyłączony:** tak samo jak inne, bez podpisu „tylko A”; to, że przechodzi gałąź A, opisuje podpowiedź (`title`).
6. **Obróbka wyjścia:** jak inne sloty. Częstotliwość pól (np. „PAL 50 pól/s”) zostaje w nagłówku monitora Program, a nie w slocie.
7. **Układy Mikser / Glitcher / Szereg:** mały wybór „Układ” po prawej stronie nagłówka pasa TOR, jak dziś; ręczna zmiana pokazuje „Własny”.
8. **Wąski ekran:** pas zawija się w kolejne rzędy albo przewija poziomo w obrębie pasa; nigdy nie poszerza strony.
9. **Moduły są stałe** (decyzja Irona, 2026-12-14): „nie dodawajmy możliwości dodawania modułów, niech będą stałe przynajmniej na ten moment… to będzie zbyt trudne do testów… być może później zrobimy wersję 2 z możliwością dodawania”. Bez „+ Dodaj”, uchwytów ⋮⋮, zmiany kolejności, „Zamień” i „Usuń ze slotu”. Te elementy makiety A nie wchodzą do programu.

10. **Podpis monitora:** nagłówek okna podglądu zmienia się z „PROGRAM” na „WYJŚCIE” (Iron: „podpisane jest jako Program, a to trochę mylące”). Dolny pasek monitora nie powtarza już słowa „WYJŚCIE”; zostają w nim przyciski „Osobne okno” i „Pełny ekran” oraz tor wyjściowy. Nazwa racka „Program” w Glitcherze zostaje.
11. **Makiety pokazują tylko układ tego, nad czym teraz pracujemy** (Iron, 2026-12-14). Czego na makiecie nie ma albo jest uproszczone, zostaje w programie bez zmian: pasek scen z biblioteką, blokadami i Cofnij, pełne ustawienia efektów i modulacji w panelu Glitchera, LFO, kształty, Wejścia, audio, presety paneli, Losuj / Mutuj. Wartości, nazwy efektów i paski na makietach są przykładowe. Codex zmienia wyłącznie: pas TOR, włączniki i ich stany, przejście ze slotu do panelu grupy, podpis monitora. Wszystko inne bez zmian.

12. **Źródła A i B jako bloki z włącznikiem** (Iron, 2026-12-14: „wejścia A i B powinny także być blokami z wyłącznikami i klikalne”). Etykiety „Źródło A” / „Źródło B” na początku pasa stają się slotami jak pozostałe: nazwa w kolorze kanału (`--lime` dla A, `--pink` dla B), ikona ⏻, ten sam wygląd bypassu. Kliknięcie otwiera panel Wejść z obydwoma kanałami naraz i wyróżnia kliknięty. Źródło nie ma czego „ominąć”, więc wyłączenie źródła **wycisza kanał**: gniazdo `obraz` daje czerń, a dalsza część toru działa normalnie. Proponuję, żeby maska kształtów (`maska`) i klatka do „kopii A” działały dalej, bo sterują Mikserem i kanałem B; Codex może to zmienić w `PROPOZYCJA`, jeśli tak jest prościej albo czytelniej. Wyciszenie nie zatrzymuje kamery ani odtwarzania pliku, więc ponowne włączenie jest natychmiastowe. `enabled` źródeł zapisuje się w scenie; trzy sceny odniesienia mają źródła włączone, więc ich obraz się nie zmienia. Układy Mikser / Glitcher / Szereg nie ruszają źródeł. Test `obejscia` dostaje oba źródła: wyciszone daje czarne wejście w śladzie, bez dodatkowych przebiegów.

## 1. Cel

Iron chciał „moduły, które można włączać i wyłączać do toru, trochę jak w Pigments”. Od fazy 1 silnik to umie: każdy moduł ma `enabled`, a wyłączony przepuszcza gniazdo `bypass` bez przebiegu. Brakuje interfejsu i reguł. Faza 3 dodaje:
1. **Pasek toru:** widoczny schemat kolejności modułów z włącznikiem przy każdym;
2. **trasy jako układy włączników:** Mikser, Glitcher i Szereg to gotowe ustawienia tych samych włączników zamiast trzech osobnych grafów, o ile da się to zrobić bit w bit (pkt 4);
3. **porządki w grafie pod patchbay** z review 1B (pkt 5).

**Poza zakresem:** zmiana kolejności modułów, nowe moduły, kable, globalna modulacja. Obraz istniejących scen, presetów i tras pozostaje identyczny z `v0.4-scene-bar`.

## 2. Pasek toru

Nad monitorem Program, pod nagłówkiem sekcji, w miejscu dzisiejszego wyboru „Trasa Programu”. Kolejność jak w grafie `serial`:

```
Źródło A ─ [Glitcher A] ─ [Kanał A] ┐
                                    ├─ [Mikser] ─ [Pętla] ─ [Glitcher Program] ─ [Tor wyjściowy] ─ Wyjście
Źródło B ─ [Glitcher B] ─ [Kanał B] ┘
Układ: [Szereg ▾]
```

| Element | Zachowanie |
|---|---|
| Moduł w nawiasach | Przełącznik (`role="switch"` albo `checkbox` z etykietą) zmienia `enabled` przez `scene.set`. Wyłączony jest wyszarzony, a linia sygnału przechodzi „pod nim”. Kliknięcie nazwy (osobny element) przełącza zakładkę edycji na panel modułu. |
| Źródła, Wyjście | Bez przełącznika: zawsze w torze. Audio i LFO nie są w pasku, bo nie niosą obrazu. |
| Mikser | Wyłączenie przepuszcza gniazdo `bypass` (dziś `a`), więc na wyjściu zostaje tylko gałąź A. Podpis przy wyłączonym: „tylko A”. |
| Tor wyjściowy | Wyłączenie przepuszcza obraz bez profilu. Częstotliwość pól nadal wynika z profilu (PAL / NTSC). Jeśli Codex uzna, że to myli, może zostawić profil bez przełącznika (`PROPOZYCJA`). |
| Układ ▾ | `Mikser`, `Glitcher`, `Szereg` i `Własny`. Wybór gotowego układu ustawia włączniki atomowo, jednym `scene.batch`. Ręczna zmiana włącznika, która nie pasuje do żadnego układu, pokazuje `Własny`. |
| Wąski ekran | Przy szerokości poniżej ok. 760 px schemat przechodzi w listę modułów z włącznikami w tej samej kolejności. |

Losuj, Mutuj i „Losuj wartości” nie zmieniają `enabled`. Blokady przywołania nie obejmują toru: scena przywraca włączniki zawsze. Jeśli Iron zechce blokadę „Tor”, to osobna decyzja.

## 3. Scena i zgodność

- `enabled` każdego modułu jest już w scenie v3. Scena zapisana przed fazą 3 ma `enabled: true` (albo brak pola, czyli wartość domyślną) i `route`. Po wczytaniu ustawia włączniki według układu z `route`, więc obraz się nie zmienia.
- Nowe sceny zapisują włączniki i `route` jako nazwę układu albo `"custom"`. Starszy program nie zna `"custom"`; to dopuszczalne, bo scena fabryczna i preset panelu nie używają układu własnego.
- Presety paneli nie zmieniają toru (zakres panelu z fazy 2).
- Punkt powrotu pętli (`returnTap`) działa tylko przy włączonej Pętli. Przy wyłączonej Pętli wybór punktu powrotu jest nieaktywny, z podpowiedzią.

## 4. Trasy jako układy: warunek bit w bit

Dziś `graph.js` 59–63 ma trzy listy węzłów, a `definition` (64–105) buduje inne krawędzie zależnie od obecności `petla` i `rackProgram`. Docelowo jest jeden graf (`serial`) i włączniki:

| Układ | Wyłączone moduły |
|---|---|
| Szereg | — |
| Mikser | `rackA`, `rackB`, `rackProgram` |
| Glitcher | `kanalA`, `kanalB`, `petla` |

**Warunek:** dla każdego układu ślad WebGL i piksele grafu `serial` z wyłączonymi modułami są identyczne z dzisiejszą trasą (pełna macierz `tests/szkielet.cjs` względem `v0.4-scene-bar`: profile, formaty, punkty powrotu, przypadki katalogu i gesty). Pierwszy krok Codexa to sprawdzić, czy to prawda. Podejrzewam co najmniej trzy różnice:
- krawędź maski kształtów i źródła `copy-a`;
- pomocnicze wejścia `rawA` / `rawB` i `a` / `b` racków, które w trasie Glitcher biorą wyjścia racków, a w szeregu wyjścia kanałów;
- zapis historii pętli dla punktu `legacy`.

Jeśli dowolny układ nie daje bit w bit, zostają trzy osobne definicje tras, a włączniki działają w obrębie wybranej trasy. „Układ” jest wtedy wyborem trasy, a „Własny” oznacza trasę z dodatkowo wyłączonym modułem. To też spełnia cel fazy. Codex opisuje wynik w `PROPOZYCJA` przed kodem UI.

## 5. Graf pod patchbay (z review 1B)

1. Gniazdo opóźnione jako właściwość kontraktu (`delayed: true` w `moduleType`) zamiast rozpoznawania po nazwie (`graph.js` 118, `compile`).
2. Klatka CPU źródła jako osobne wyjście modułu `zrodlo` zamiast `obraz.frame=frame` (`engine.js` 616).
3. Opis w `docs/` (krótki): które ograniczenia zostają do patchbaya (jeden powrót Programu, jedna historia pętli, bufor opóźnienia na krawędź).

Bez zmiany obrazu i bez nowych przebiegów.

## 6. Odbiór

1. **Układy:** wynik pkt 4. Albo trzy układy włączników są bit w bit zgodne z trasami (`szkielet` 3024/3024 względem `v0.4-scene-bar`), albo trasy zostają, a cała macierz z włącznikami domyślnymi jest zgodna.
2. **Wyłączenie modułu:** dla każdego modułu z przełącznikiem osobno ślad WebGL nie zawiera jego przebiegów, a obraz równa się obrazowi gniazda `bypass` (porównanie z przebiegiem odniesienia, w którym ten sam stan wejścia przechodzi bez modułu). Wyłączona Pętla nie zapisuje historii, a po ponownym włączeniu startuje z dotychczasową pamięcią albo wyczyszczoną; Codex wybiera zachowanie i opisuje je.
3. **Scena:** zapis i przywołanie z dowolnym zestawem włączników daje to samo `serialize()`. Sceny i presety sprzed fazy 3 (fabryczne, z biblioteki, stare rekordy) dają obraz identyczny z `v0.4-scene-bar`. Wskaźnik „zmieniona” reaguje na włączniki.
4. **Gesty:** Losuj, Mutuj i „Losuj wartości” nie zmieniają włączników. Cofnij po przywołaniu przywraca włączniki.
5. **UI:** pasek toru przy 320, 390, 760, 1024 i 1440 px; obsługa klawiaturą (Tab, Spacja); stan wyłączony czytelny także bez rozróżniania kolorów: wyszarzony blok różni się jasnością, nie tylko barwą ikony (bez napisów, pkt 0b.4).
6. **Wydajność:** wyłączenie modułu zmniejsza liczbę przebiegów na pole o jego przebiegi. Test `obciazenie` bez pogorszenia.
7. **Bez regresji:** `npm test`, brak błędów konsoli, `file://`, fallback 2D (w 2D włączniki obejmują tylko to, co 2D umie; reszta nieaktywna z podpowiedzią).

## 7. Podział i kolejność

1. Codex weryfikuje dokument, zaczynając od pkt 4 (próba bit w bit na obecnym kodzie). `PROPOZYCJA` w K-022. Iron akceptuje.
2. Codex: gałąź `feature/module-chain` z `main` po scaleniu fazy 2. Najpierw pkt 4 i 5 (silnik), potem pasek (pkt 2–3). Raport, review Claude'a, odbiór Irona, tag `v0.5-module-chain`.
3. Claude: wytyczne, review i aktualizacja [plan.md](plan.md). Kod tylko na wyraźny przydział.
