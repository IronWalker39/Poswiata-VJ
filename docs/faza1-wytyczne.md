# Faza 1 — szkielet modułów bez zmiany obrazu

Wytyczne Claude'a do K-020, 2026-12-13. Baza: `main` = `960a03b` = obraz `v0.2-powrot` (`5ae518c`).
Zweryfikowane przez Codexa: [faza1-weryfikacja.md](faza1-weryfikacja.md). Claude przyjmuje wszystkie doprecyzowania. **Tam, gdzie weryfikacja różni się od tego dokumentu (zależności źródeł, reguły pamięci w pkt 3.1, konwertery, obserwator WebGL w pkt 6), obowiązuje weryfikacja.**

Format sceny, presetów modułów i paska presetów globalnych opisuje osobny dokument: [faza1-scena.md](faza1-scena.md). Faza 1 wdraża z niego tylko warstwę danych (zapis i odczyt sceny, konwersję starych presetów), bez nowego interfejsu.

## 1. Cel i granice

**Cel.** Każda część programu jest opisana tym samym kontraktem modułu. Stan całego instrumentu żyje w jednym obiekcie sceny, a nie w DOM. Silnik wykonuje graf modułów zamiast ręcznie zapisanej kolejności przebiegów. To realizuje dawne E1 (trwałe klucze, K-004) i E2 (wspólny obiekt sceny) z [planu](zadania-dla-codexa.md) i przygotowuje gniazda pod przyszły patchbay.

**Granice. Faza 1 nie zmienia niczego, co widać lub słychać:**
- obraz każdego presetu, trasy, profilu i formatu pamięci jest identyczny co do piksela z `v0.2-powrot` (pkt 6);
- interfejs wygląda i działa tak samo: te same kontrolki, panele, trasy, przyciski, teksty i zachowanie Losuj / Mutuj / Cofnij;
- te same ziarna Losuj i Mutuj dają te same wyniki (ta sama sekwencja losowań);
- panele presetów Miksera i Glitchera zapisują i eksportują dotychczasowe formaty (`mixer` v2, `glitcher` v2). Nowy format sceny działa w tej fazie tylko w kodzie i testach;
- brak nowej zakładki i nowych elementów interfejsu.

**Stałe ograniczenia (K-001):** klasyczne skrypty bez ES modules, start dwuklikiem przez `file://`, fallback 2D zachowuje podstawowy miks.

**Gałąź i pliki wspólne.** Całą fazę 1 robi Codex na `feature/module-skeleton` (z `main`). W tej iteracji tylko ta gałąź zmienia `engine.js`, `index.html`, `patch.js`, `mixer.js`, `analog.js`, `mixer-presets.js` i `preset-library.js`. Claude pracuje równolegle wyłącznie w `docs/`.

## 2. Kontrakt modułu

Nowy plik `modules.js` (klasyczny skrypt, globalny rejestr). Definicja typu modułu:

```js
registerModuleType({
  type: "mikser",              // trwały identyfikator typu, ASCII
  version: 1,                  // wersja stanu modułu; zmiana = migrator
  name: "Mikser",              // podpis w UI
  inputs:  [ { id: "a", kind: "obraz" }, { id: "b", kind: "obraz" }, { id: "maska", kind: "maska", optional: true } ],
  outputs: [ { id: "obraz", kind: "obraz" } ],
  params: [ /* deklaracje parametrów, pkt 2.1 */ ],
  bypass: "a",                 // które wejście przechodzi na wyjście, gdy moduł wyłączony; null = nie da się wyłączyć
  createState(), validateState(raw), migrateState(raw, fromVersion),
  // część wykonawcza:
  createRuntime(engine), render(runtime, state, inputs, context) // zwraca { obraz: target }
});
```

Rodzaje gniazd w fazie 1: `obraz` (tekstura w rastrze roboczym), `maska` (tekstura RGBA8 z maską kształtów), `sygnal` (liczba na pole, np. bas, LFO). Kształt API to propozycja; Codex może go zmienić, jeśli zachowa te informacje.

### 2.1 Deklaracja parametru

```js
{ key: "decay", label: "Zanik", type: "ciagly", min: 0, max: 1, default: .97, step: .001,
  unit: "", cyclic: false, slot: 1,
  flags: { modulowany: true, losowanie: "zmieniaj", performance: false } }
```

| Pole | Znaczenie |
|---|---|
| `key` | Trwały klucz, ASCII camelCase, angielski jak w mikserze v2 (`returnLevel`, `hueStep`). Nigdy nie zmienia się po wydaniu. Zmiana podpisu nie zmienia klucza. |
| `type` | `ciagly`, `calkowity`, `wybor`, `przelacznik`. Dla `wybor` obowiązkowe `options: [{ value, label }]`; wartość zapisana w scenie to `value`, nie indeks wyświetlania. |
| `slot` | Pozycja w uniformach shadera (dziś indeks w tablicy `params`). Tylko silnik zna sloty; scena i UI posługują się kluczami. |
| `cyclic` | Kąty pełnoobrotowe, gdzie zawijanie odpowiada funkcji kontrolki (plan, E1). W fazie 1 tylko deklaracja, bez zmiany zachowania. |
| `flags.modulowany` | Czy parametr może być celem modulacji. Dziś każdy parametr efektu Glitchera ma modulację, więc domyślnie `true` dla efektów. |
| `flags.losowanie` | `zmieniaj` (Losuj i Mutuj zmieniają), `zachowaj` (Mutuj i „Losuj wartości” nie ruszają, np. przełączniki i maski XOR RAM), `osobno` (parametry tempa i dzielnika z własną regułą). |
| `flags.performance` | Kandydat do przyszłej zakładki Perform i makr. W fazie 1 tylko deklaracja. |

**Ten sam typ dla wszystkich.** Zastępuje heurystykę `step===1 && hi-lo<=4` w `patch.js` (`varyGlitch`) oraz w `tests/lancuch.cjs` (uwaga Codexa z K-017). Warunek: klasyfikacja wszystkich obecnych parametrów musi się pokryć z heurystyką, żeby sekwencja losowań się nie zmieniła. Dowodem jest test, który dla każdego parametru porównuje deklarowany typ i `flags.losowanie` z wynikiem dawnej heurystyki i reguł specjalnych (`feedback` 2–6, 11, 12, 13; RAM 2–5). Rozbieżność, która wynika z błędu heurystyki, zgłoś jako `PROPOZYCJA` i nie poprawiaj w tej fazie.

Klucze dla 19 efektów Glitchera, pól miksera, pętli, kanałów A/B, profilu wyjścia, LFO i kształtów nadaje Codex. Pola miksera i pętli zachowują klucze z `mixer-format.js` (v2). Listę kluczy dołącz do raportu, a Claude sprawdzi ją w review.

## 3. Moduły fazy 1

Podział obecnego programu (stan `engine.js` 593–651 @ `960a03b`):

| Id instancji | Typ | Wejścia → wyjścia | Co obejmuje dziś |
|---|---|---|---|
| `zrodloA`, `zrodloB` | `zrodlo` | — → `obraz`, `maska` | Kanał A/B: generator, kamera, plik, warstwy kształtów, nakładka. Uchwyty kamer i plików to stan wykonawczy, nie scena. |
| `audio` | `audio` | — → `sygnal` ×4 (`bass`, `mid`, `treble`, `level`) | Obwiednie audio i czułość. |
| `lfo` | `lfo` | — → `sygnal` × liczba oscylatorów | Oscylatory z `lfo.js`. |
| `rackA`, `rackB`, `rackProgram` | `glitcherRack` | `obraz` (+ `a`, `b` jako źródła pomocnicze) → `obraz` | Łańcuchy efektów Glitchera. Stan = lista instancji efektów (pkt 3.1). |
| `kanalA`, `kanalB` | `procAmp` | `obraz` → `obraz` | Przebieg 24 (barwa, nasycenie, kontrast, czerń) z panelu miksera. |
| `mikser` | `mikser` | `a`, `b`, `maska` → `obraz` | Przebieg 20, tryb, maska, fader. |
| `petla` | `petla` | `obraz`, `powrot` (opóźnione) → `obraz` | Przebieg 23, kasowanie, CV, tempo, dzielnik, punkt powrotu. |
| `profil` | `profilWyjscia` | `obraz` → `obraz` | Przebieg 22, profil Cyfrowy / PAL / NTSC / VHS. |
| `wyjscie` | `wyjscie` | `obraz` → ekran | Przebieg 21, okno zewnętrzne, pełny ekran. |

Codex może scalić lub podzielić moduły inaczej, jeśli uzasadni to w `PROPOZYCJA`. Nie zmieniaj natomiast kolejności przebiegów ani formatów tekstur.

### 3.1 Instancje efektów w racku

Efekt w racku dostaje trwałe `id` instancji. Pamięć efektów (`histories`) jest dziś kluczowana obiektem efektu. Nowa reguła musi dawać ten sam wynik: nowe `id` (więc nowa, zainicjowana pamięć) przy wstawieniu efektu, przy pełnym Losuj i przy wczytaniu presetu Glitchera; to samo `id` przy zmianie parametrów, Mutuj, „Losuj wartości” i Cofnij. Pamięć jest stanem wykonawczym modułu, nie sceną.

## 4. Obiekt sceny (E2)

Jedno źródło stanu: `scene` z modułami według [faza1-scena.md](faza1-scena.md) pkt 2. Wymagania:

1. **UI czyta i pisze przez scenę.** Kontrolka zmienia wartość przez `scene.set(moduleId, key, value)` i odświeża się po zdarzeniu ze sceny. DOM nie jest źródłem prawdy. Silnik czyta wyłącznie scenę (koniec z `get("crossfade").valueAsNumber` w `patch.js` 665–686).
2. **Trzy rodzaje stanu:** nastawy w scenie; stan wykonawczy (bufory GPU, uchwyty urządzeń, faza LFO, gesty chwilowe jak „Impuls do pętli”, „Wytnij z pętli” i „Wyczyść pętlę”, licznik pól); preferencje stanowiska poza sceną (wybór kamery, czułość mikrofonu, okno zewnętrzne, konwencja chromy przy imporcie v1). Klasyfikację wszystkich obecnych kontrolek dołącz do raportu.
3. **Zmiana na granicy pola.** Zmiany z UI, presetów i Losuj trafiają do sceny natychmiast, ale silnik odczytuje jeden spójny stan na początku każdego pola. Pole nigdy nie widzi połowy wczytanego presetu.
4. **Zapis i odczyt.** `scene.serialize()` i `scene.apply(data, { scope, locks })` w formacie z faza1-scena.md, z konwerterami starych rekordów (`mixer` v1/v2, `glitcher` v1/v2, katalog fabryczny). Dotychczasowe panele presetów nadal zapisują stare formaty, ale wczytują je przez konwerter → `scene.apply`, żeby była jedna ścieżka.
5. **Receptury Glitchera** z `patch.js` przenieś do `presets/fabryczne/glitcher/*.json` z kluczami (plan, E1) i generuj je do `presets/fabryczne.js` tym samym skryptem co mikser i pętlę. Lista w UI i jej kolejność bez zmian.

## 5. Silnik jako graf

`engine.render` dostaje graf: węzły (instancje modułów z ich stanem) i krawędzie (gniazdo wyjścia → gniazdo wejścia). Silnik ustala kolejność topologicznie i wywołuje `render` każdego włączonego modułu.

1. **Trasy jako gotowe grafy.** Obecne trasy `mixer`, `glitch` i `serial` stają się trzema stałymi definicjami grafu w kodzie. Wybór trasy w UI wybiera definicję. Użytkownik nie edytuje grafu w tej fazie.
2. **Cykle tylko przez opóźnienie pola.** Krawędź może mieć `delay: 1`: odbiorca dostaje obraz źródła z poprzedniego pola. Tak działają dwa istniejące mechanizmy:
   - powrót Programu do kanału (dziś `frame === null` → `programReturn` z `previousProgram`);
   - pamięć pętli z punktem powrotu `mixer` / `program` / `output` / `legacy` (dziś `writeAnalog` i `returnTap`, `engine.js` 644–650), łącznie z dzielnikiem zapisu.
   Graf bez opóźnienia w cyklu jest odrzucany przy walidacji z czytelnym błędem.
3. **Wyłączanie modułu.** Moduł z `enabled: false` przepuszcza wejście z `bypass` bez przebiegu. W fazie 1 nic w UI tego nie włącza poza tym, co już istnieje (włączanie efektów w racku). Domyślnie wszystko jest włączone, więc obraz się nie zmienia.
4. **Te same przebiegi.** Dla każdej konfiguracji silnik wykonuje dokładnie tę samą sekwencję przebiegów (`mode`, parametry, tekstury źródłowe i formaty celów) co `v0.2-powrot`, w tym kopie historii. Odstępstwo, które nie zmienia pikseli, ale dodaje przebieg, też jest błędem (wydajność na Iris Xe).
5. **Sygnały.** `audio` i `lfo` są modułami z wyjściami `sygnal`. Modulacja parametrów efektów działa jak dziś (`{ base, source, depth }` w `runChain`), z tym że źródło to adres gniazda sygnału. Globalnej macierzy modulacji i makr w fazie 1 nie ma.

## 6. Odbiór

**A. Obraz identyczny z `v0.2-powrot`.** Nowy test `tests/szkielet.cjs` na wzór `tests/powrot.cjs`: wypakowuje aplikację z `5ae518c` (`git show`) i porównuje ją z kandydatem na tej samej maszynie, z deterministycznym zegarem pól i stałymi klatkami źródeł. Macierz:
- trasy `mixer`, `glitch`, `serial`;
- profile `digital`, `pal`, `ntsc`, `vhs`;
- pamięć `RGBA16F` i `RGBA8`;
- wszystkie presety fabryczne miksera, pętli i Glitchera, preset `user-presets/broken ram ball - mikser.json` oraz punkty powrotu `mixer` / `program` / `output`;
- serie Losuj, Losuj z blokadą łańcucha i Mutuj (po 8 kroków ze stałym ziarnem) oraz Cofnij;
- co najmniej 120 pól na przypadek, żeby objąć pamięć, dzielniki zapisu i zegary szumu.

Kryterium: identyczne skróty pikseli w każdym przypadku. Raportuj liczbę porównań jak w 4a (np. „N/N”). Próba na RX 9070 XT obowiązkowa; Claude powtórzy ją na SwiftShader.

**B. Ta sama sekwencja przebiegów.** W trybie testowym silnik zapisuje listę `mode` i formatów celów na pole. Lista kandydata ma być równa liście bazowej dla każdego przypadku z A. Ten test działa także na wolnym GPU.

**C. Scena.** Ustawienie tej samej wartości z UI i programowo daje ten sam odczyt silnika i tę samą serializację (odbiór E2). `serialize → apply → serialize` jest stałe. Każdy stary rekord (`mixer` v1 i v2, `glitcher` v1 i v2 z obiema konwencjami chromy, katalog fabryczny) wczytany przez konwerter daje ten sam obraz co wczytany w `v0.2-powrot` (część A). Przestawienie kolejności parametrów w definicji i dodanie parametru w środku nie zmienia odczytanych wartości (odbiór E1).

**D. Kontrakt.** Test deklaracji z pkt 2.1 (typy i `losowanie` zgodne z dawną heurystyką). Walidacja grafu odrzuca cykl bez opóźnienia. Każdy moduł ma `createState` zgodne z wartościami domyślnymi UI.

**E. Reszta.** `npm test` zielony na RX 9070 XT. Brak błędów w konsoli. Fallback 2D startuje przez `file://` po wyłączeniu WebGL2. Test przeciążenia (`obciazenie`) bez pogorszenia.

## 7. Kolejność pracy i raport

Proponuję dwa przyrosty na tej samej gałęzi, każdy z testem A–B przed następnym:
1. **1A:** `modules.js`, deklaracje parametrów z kluczami i typami, obiekt sceny, przepięcie UI i `patch.js` na scenę, konwertery, receptury Glitchera do katalogu. Silnik jeszcze dostaje dane w dawnym kształcie (adapter ze sceny).
2. **1B:** graf w silniku, trasy jako definicje, krawędzie z opóźnieniem, wyłączanie modułów.

Po 1A i po 1B: commit, push, `RAPORT` w K-020 z SHA, wynikami A–E, listą kluczy i klasyfikacją stanu. Claude robi review po każdym przyroście. Scalenie do `main` po obu przyrostach i odbiorze Irona (fast-forward, tag `v0.3-module-skeleton`).

## 8. Poza fazą 1

Pasek presetów globalnych i biblioteka (faza 2, według faza1-scena.md), edycja grafu i patchbay, globalna macierz modulacji i makra, Perform, rozbudowany moduł Wejścia (dwa kanały wideo i audio do modulacji), efekty cyfrowe i ISF, syntezator. Otwarte punkty K-013 i K-016 zostają na później.
