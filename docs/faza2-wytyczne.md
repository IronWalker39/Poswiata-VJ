# Faza 2: pasek scen i biblioteka

Wytyczne Claude'a do K-021, 2026-12-13. Baza: `main` = `f721950` (wydanie `v0.3-module-skeleton` = `6e2b53e`).
Specyfikacja formatu i zachowania: [faza1-scena.md](faza1-scena.md). Ten dokument ustala zakres, podział i odbiór. Gdzie się różnią, obowiązuje ten dokument.

**Zweryfikowane przez Codexa:** [faza2-weryfikacja.md](faza2-weryfikacja.md). Claude przyjmuje wszystkie doprecyzowania. Tam, gdzie weryfikacja różni się od tego dokumentu (dwie próby obrazu zamiast pkt 6 2A.2, zakres paneli jako lista dozwolonych pól, wspólna reguła blokady tempa, Cofnij, wskaźnik „zmieniona”, magazyn i kosz), obowiązuje weryfikacja.

## 1. Decyzje Irona (2026-12-13)

1. **Preset Glitchera zapisuje tylko racki A, B i Program oraz LFO.** Trasa, maska, fader, tryb, kształty, tempo pętli i profil wyjścia należą do sceny. Stare presety Glitchera dalej przywracają dokładnie to, co dziś (konwerter z fazy 1).
2. **Przywołanie sceny domyślnie przywraca wszystko,** także źródła A/B. Obok są przełączniki blokad: Fader, Maska, Tempo, Źródła. Wszystkie domyślnie wyłączone. Stan przełączników to preferencja stanowiska, nie scena.

Iron: „najwyżej będziemy zmieniać”. Obie reguły trzymaj w jednym miejscu kodu (zakres presetu panelu, domyślne blokady), żeby zmiana była jednym wierszem.

## 2. Zakres

Faza 2 dodaje pierwszy widoczny element nowej architektury. **Silnik obrazu się nie zmienia** (`engine.js`, `graph.js` bez zmian poza ewentualnymi poprawkami błędów zgłoszonymi osobno). Obraz istniejących presetów i gestów zostaje identyczny z `v0.3-module-skeleton`.

Poza zakresem: zapis do folderu, Perform, makra, MIDI i skróty klawiszowe, patchbay, włączanie modułów z UI, nowe moduły.

## 3. Przyrost 2A: pasek scen i rekordy v3 (Codex)

Gałąź `feature/scene-bar` z `main`. W tej iteracji tylko ona zmienia pliki wspólne (`index.html`, `style.css`, `patch.js`, `mixer.js`, `mixer-presets.js`, `preset-library.js`, `scene.js`, `tools/presets.cjs`).

### 3.1 Pasek

W `<header>`, między logo a statusem, zawsze widoczny, także na wąskim ekranie (zawija się pod logo). Klasa `.bar` jest już zajęta w `style.css`, więc użyj `#scene-bar`.

```
[‹] [ Nazwa sceny ▾ ] [›]  ● zmieniona  [Zapisz] [Jako kopię] [⋯]   Blokady: [Fader] [Maska] [Tempo] [Źródła]   [Cofnij]
```

| Element | Zachowanie |
|---|---|
| Nazwa ▾ | Lista scen: najpierw Fabryczne w kolejności katalogu, potem Moje alfabetycznie (`localeCompare` z `pl`). Wybór od razu przywołuje scenę. W 2A to może być `<select>`; panel biblioteki przychodzi w 2B. Pole nazwy do edycji obok lub w `⋯ → Zmień nazwę`. |
| ‹ › | Poprzednia i następna scena w tej samej kolejności, bez zawijania na końcach. Przywołanie bez potwierdzenia. |
| ● zmieniona | Widoczne, gdy `scene.serialize()` różni się od stanu zaraz po ostatnim przywołaniu lub zapisie. Porównanie po zdarzeniu `scene.on("*")`, najwyżej raz na klatkę animacji. Bez sceny bazowej (świeży start) wskaźnik pokazuje „bez zapisu”. |
| Zapisz | Nadpisuje bieżącą scenę użytkownika. Dla sceny fabrycznej albo bez sceny działa jak „Jako kopię”. Zapisuje pełną scenę (`scope: "full"`) z `scene.serialize()`, bez stanu wykonawczego. |
| Jako kopię | Nowy rekord z nową nazwą (domyślnie „Nazwa (kopia)”). |
| ⋯ | Zmień nazwę, Eksportuj plik (koperta `.json`), Importuj plik. Import duplikatu `id` zapisuje kopię z nowym `id` i informuje o tym w komunikacie. |
| ⋯ → Usuń scenę | Decyzja Irona 2026-12-14, przeniesione z 2B do 2A. Tylko sceny użytkownika; dla fabrycznej i „bez zapisu” przycisk wyłączony. Bez okna potwierdzenia. Rekord dostaje `deleted` z datą (ten sam format co kosz w 2B), znika z listy i z ‹ ›. Obraz i stan sceny się nie zmieniają, pasek przechodzi w „bez zapisu”. Komunikat „Usunięto »Nazwa«.” ma przycisk **Przywróć**, który zdejmuje `deleted` i ponownie wybiera scenę bez przywoływania jej. Widok kosza, przywracanie starszych usunięć i trwałe kasowanie zostają w 2B. |
| Blokady | `scene.apply(payload, { locks })` z `{ fader, maska, tempo, zrodla }`. Zapamiętane w `localStorage` pod osobnym kluczem preferencji. Działają też przy wczytaniu presetów panelu. |
| Cofnij | Przywraca stan sprzed ostatniego przywołania sceny lub presetu panelu (jeden krok). Nie zastępuje Cofnij przy Losuj / Mutuj w panelach. Wyłączony, gdy nie ma czego cofnąć. |

Komunikaty paska (zapisano, błąd zapisu, kopia przy imporcie) w jednym polu `role="status"`, jak w panelach.

### 3.2 Rekordy

- Scena: koperta z N, `kind: "scene"`, ładunek według faza1-scena.md pkt 2.
- Preset panelu: koperta z `kind: "module"` i ładunkiem sceny `scope: "partial"` z polem `panel: "glitcher" | "mixer"`.
  - **Glitcher:** moduły `rackA`, `rackB`, `rackProgram`, `lfo` (decyzja 1).
  - **Mikser:** dokładnie dzisiejszy zakres rekordu `mixer` v2 (kanały A/B, pętla, kasowanie, CV, maska z ustawieniami, fader). Zmiana zakresu Miksera to osobna decyzja Irona.
- Panele zapisują i eksportują już tylko `kind: "module"`. Czytają dalej stare rekordy `mixer` i `glitcher` przez konwertery z fazy 1, bez ich przepisywania. Stary rekord przechodzi na v3 dopiero przy zapisie przez użytkownika.
- Fabryczne sceny: `presets/fabryczne/sceny/*.json`, generowane przez `tools/presets.cjs` do `presets/fabryczne.js` jako `sceneCatalog`, `id` z prefiksem `factory-scene-`. Tylko do odczytu. W 2A wystarczy jedna scena testowa; właściwy zestaw dostarcza Claude (pkt 5).

### 3.3 Przywołanie

Zgodnie z faza1-scena.md pkt 3: atomowo przed następnym polem, pamięć pętli i feedbacku zostaje (ocalałe instancje efektów po `id`), nowe instancje dostają nową pamięć. Stare presety Glitchera zachowują dzisiejsze czyszczenie pamięci (ścieżka `legacy`). Przywołanie sceny `full` ustawia też trasę i profil wyjścia. Profil zmienia częstotliwość pól, więc zegar pól przechodzi na nowy profil od następnego pola.

### 3.4 Pliki wideo i kamery w scenie

Decyzja Irona 2026-12-13 („najwyżej będziemy zmieniać”). Strona działa przez `file://`, więc przeglądarka nie podaje pełnej ścieżki pliku i nie otworzy pliku bez wskazania przez użytkownika. Scena nie zawiera więc wideo ani ścieżki, tylko odnośnik.

1. **Odnośnik w `zrodloA/B`:** dla źródła `file` pole `media: { name, size, lastModified }`, dla kamery `device: { label }`. To nastawy sceny. Uchwyt pliku, adres `blob:` i strumień kamery zostają stanem wykonawczym.
2. **Brak restartu.** Jeśli przywoływana scena ma na kanale to samo źródło, które już gra (ten sam plik według `name` i `size`, ta sama kamera), przywołanie go nie zatrzymuje i nie przewija. Dziś zmiana źródła zawsze woła `release()` (`mixer.js` 231–245). Nowa ścieżka przywołania musi to ominąć.
3. **Brak pliku lub kamery:** kanał zostaje przy bieżącym obrazie, bez czarnej klatki. Reszta sceny wczytuje się normalnie. Pasek pokazuje komunikat, np. „Scena »Nazwa«: brak pliku »klip.mp4« w kanale A”, z przyciskiem **Wskaż plik** (wybór pliku, potem przełączenie kanału). Dla kamery komunikat podaje nazwę urządzenia i przycisk wyboru kamery. Wskaźnik „zmieniona” uwzględnia, że kanał nie odpowiada scenie.
4. **Pula plików (2B):** pliki otwarte w sesji zostają w pamięci (adresy `blob:` zwalniane dopiero przy usunięciu z puli lub zamknięciu strony). „Wczytaj klipy” pozwala dodać wiele plików naraz. Przywołanie sceny szuka pliku w puli po `name` i `size`, a gdy go nie ma, działa pkt 3. W 2A pula ma tylko pliki wskazane w kanałach i przez „Wskaż plik”.
5. **Później, poza fazą 2:** folder klipów w bibliotece z trwałym dostępem (File System Access w Chrome), żeby pliki odnajdowały się po restarcie po jednej zgodzie.

## 4. Przyrost 2B: biblioteka (Codex)

Ta sama gałąź, po review 2A.

- **Panel biblioteki** rozwijany spod nazwy sceny (nie zakładka, nie okno modalne). Zamyka go Esc i kliknięcie poza panelem.
- **Wyszukiwanie** po nazwie i tagach od pierwszego znaku, bez rozróżniania wielkości liter i polskich znaków diakrytycznych.
- **Widoki:** Wszystkie, Ulubione, Fabryczne, Moje, Ostatnio używane (ostatnie 20 przywołań), Kosz. Filtr „Moduł: Mikser / Glitcher” pokazuje presety paneli.
- **Tagi:** pole przy zapisie i w `⋯`. Kliknięcie tagu zawęża listę.
- **Sortowanie:** nazwa, data zmiany, ostatnie użycie. ‹ › chodzą po bieżącym widoku z filtrem i sortowaniem.
- **Wiersz:** gwiazdka ulubionych, nazwa, tagi, zakres (pełna / częściowa: które moduły), data zmiany.
- **Kosz:** Usuń przenosi rekord do kosza (`deleted` z datą w kopercie), bez okna potwierdzenia. Przywróć z kosza. Rekordy starsze niż 30 dni i „Opróżnij kosz” usuwają na stałe, z jednym potwierdzeniem dla „Opróżnij”. To samo działa w panelach Miksera i Glitchera (domyka brak usuwania z K-013).
- **Kopia całej biblioteki:** Eksportuj wszystko i Importuj kopię (scalanie po `id`, przy konflikcie nowszy `updated` wygrywa, a starszy trafia do kosza).
- **Pula plików** według pkt 3.4.4: lista klipów w sesji, wczytywanie wielu plików naraz, usuwanie z puli.
- **Magazyn:** jak dziś, `poswiata-library-v1` z `navigator.locks`. Przy przekroczeniu limitu komunikat z propozycją eksportu; nic nie znika. Uszkodzone rekordy są pomijane w widoku i nigdy nie są kasowane automatycznie.

## 5. Część Claude'a: fabryczne sceny

Gałąź `feature/factory-scenes` z `feature/scene-bar` po odbiorze 2A, wyłącznie pliki `presets/fabryczne/sceny/*.json` i regenerowany `presets/fabryczne.js` (przez `npm run presets` z kodu Codexa). Zestaw 6–8 scen z opisem i tagami, zbudowany z katalogu Miksera, pętli i receptur Glitchera oraz z presetów Irona `broken matrix`, `crossfade swing` (lokalne, nieśledzone) i Broken RAM Ball (`user-presets/broken ram ball - mikser.json`, już w repozytorium); zgoda Irona 2026-12-13: „to nasze sceny”. Oryginałów z `user-presets/` nie dodaję do gałęzi. Sceny powstają jako nowe pliki w katalogu fabrycznym, więc lokalne kopie Irona zostają nietknięte i przełączanie gałęzi ich nie nadpisze. Każda scena przechodzi walidację `scene.apply`, a jej obraz sprawdzam na zrzutach. Codex robi review tej gałęzi i próbę na RX 9070 XT.

## 6. Odbiór

**2A**
1. Zapis, przywołanie, ‹ ›, Jako kopię, Zmień nazwę, eksport i import sceny. Obieg `zapisz → zmień wszystko → przywołaj` daje identyczne `serialize()` z wyjątkiem metadanych.
2. **Obraz po przywołaniu:** scena `full` przywołana po dowolnym stanie, z wyczyszczoną pamięcią pętli i feedbacku, daje te same skróty pikseli i ten sam ślad WebGL co ta sama scena przywołana po świeżym starcie (harness `tests/szkielet.cjs`, kilka scen × 3 trasy × 2 formaty).
3. **Blokady:** dla każdej blokady osobno i wszystkich naraz zablokowana grupa zostaje bit w bit (porównanie `serialize()` grupy), a reszta przyjmuje wartości sceny.
4. **Atomowość:** ślad WebGL pola tuż przed i tuż po przywołaniu pokazuje komplet starych albo komplet nowych uniformów, nigdy mieszankę.
5. **Wskaźnik „zmieniona”:** gaśnie po przywołaniu i zapisie, zapala się po każdej zmianie z UI, Losuj, Mutuj i wczytaniu presetu panelu, gaśnie po Cofnij do stanu sceny.
6. **Presety paneli:** nowy preset Glitchera zawiera tylko `rackA`, `rackB`, `rackProgram` i `lfo`, a jego przywołanie nie zmienia trasy, maski, fadera, trybu, kształtów, pętli ani profilu. Preset Miksera ma ten sam zakres co v2. Stare rekordy `mixer` i `glitcher` oraz katalog dają obraz identyczny z `v0.3-module-skeleton` (`tests/szkielet.cjs` z bazą `6e2b53e`, cała macierz).
7. **Bez regresji:** `npm test` zielony; macierz `szkielet` względem `6e2b53e` zgodna dla istniejących przypadków; brak błędów konsoli; start przez `file://` i fallback 2D.
8. **Usuwanie scen:** usunięcie sceny użytkownika nie zmienia obrazu ani `serialize()`, usuwa ją z listy i z ‹ ›, zostawia rekord z `deleted` w magazynie. Przywróć odtwarza ją z tym samym `id` i treścią. Scena fabryczna nie daje się usunąć. Usunięcie w jednej karcie znika z listy drugiej po odświeżeniu, bez nadpisania.
9. **Pliki i kamery (pkt 3.4):** scena z tym samym plikiem nie zatrzymuje ani nie przewija odtwarzania (`currentTime` rośnie dalej). Brak pliku zostawia bieżący obraz kanału bit w bit, pokazuje komunikat z nazwą pliku i kanału, a „Wskaż plik” przełącza kanał. Zapisana scena zawiera `media` bez ścieżki i bez adresu `blob:`.
10. **Na żywo:** przywołanie sceny przy przeciążeniu nie gubi więcej pól niż zmiana presetu Glitchera dziś (test `obciazenie`). Przywołanie z otwartym oknem Program aktualizuje je od następnego pola.

**2B**
1. Wyszukiwanie, widoki, tagi, sortowanie, ulubione i ‹ › po widoku.
2. Kosz: usuń, przywróć, wygaśnięcie po 30 dniach (zegar wstrzyknięty w teście), opróżnij z potwierdzeniem, także w panelach.
3. Kopia całej biblioteki: eksport, import do pustej i do pełnej biblioteki, konflikty po `updated`.
4. 500 scen: otwarcie panelu i filtrowanie bez zauważalnego opóźnienia (cel: poniżej 50 ms na RX 9070 XT, zmierzone w teście).
5. Przekroczenie limitu `localStorage` (zasymulowane) nie gubi danych i pokazuje komunikat.
6. Dwie karty naraz nie nadpisują sobie zmian (blokada i wykrycie zmiany rekordu jak dziś).
7. Pula plików: kilka klipów naraz, przywołanie scen przełącza między nimi bez pytania, plik spoza puli działa jak w 2A.9.

## 7. Kolejność

1. Codex weryfikuje ten dokument (`PROPOZYCJA` w K-021), Iron akceptuje.
2. Codex: 2A, raport, review Claude'a.
3. Claude: fabryczne sceny na `feature/factory-scenes`, review Codexa. Równolegle Codex: 2B.
4. Review 2B, odbiór Irona na żywo, scalenie do `main`, tag `v0.4-scene-bar`.
