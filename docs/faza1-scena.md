# Scena, presety modułów i pasek presetów globalnych

Specyfikacja Claude'a do K-020, 2026-12-13. Część danych (pkt 2–5) wdraża Codex w fazie 1 bez nowego interfejsu ([faza1-wytyczne.md](faza1-wytyczne.md) pkt 4). Pasek i biblioteka (pkt 6–8) to faza 2, po scaleniu fazy 1.

## 1. Pojęcia

- **Scena** (preset globalny): stan całego instrumentu, czyli wszystkich modułów, trasy i profilu sygnału. Przywołanie sceny ustawia program „jak był”.
- **Preset modułu**: stan jednego modułu, np. samego Miksera albo samego racka Glitchera. Panele modułów zachowują własne presety, jak chciał Iron.
- **Scena częściowa**: scena, która zawiera tylko część modułów. Przywołanie zmienia tylko te moduły. Preset modułu to technicznie scena częściowa z jednym modułem, więc jest jeden format i jedna ścieżka wczytywania.
- **Stan wykonawczy i preferencje stanowiska** (bufory, pamięć pętli, faza LFO, wybór kamery, czułość mikrofonu, okno zewnętrzne) nigdy nie trafiają do sceny.

## 2. Format sceny v3

Rekord w bibliotece ma dotychczasową kopertę z N: `{ schemaVersion: 1, id, name, kind, created, updated, payload }`. Nowe rekordy mają `kind: "scene"`. Ładunek:

```json
{
  "format": "poswiata-scene",
  "version": 3,
  "scope": "full",
  "signal": { "profile": "pal" },
  "route": "serial",
  "modules": {
    "mikser": {
      "type": "mikser", "version": 1, "enabled": true,
      "params": { "crossfade": 45, "blend": "fade", "mask": "luma", "size": 0.235 }
    },
    "rackA": {
      "type": "glitcherRack", "version": 1, "enabled": true,
      "effects": [
        { "id": "e7f1", "type": "feedback", "enabled": true,
          "params": { "amount": 0.78, "decay": 0.97, "speed": 0.25 },
          "modulation": { "amount": { "source": "audio.bass", "depth": 0.2 } } }
      ]
    },
    "lfo": { "type": "lfo", "version": 1, "enabled": true, "params": { } }
  },
  "tags": ["ciepłe", "bas"],
  "notes": ""
}
```

Zasady:
1. **Klucze, nie pozycje.** `params` to mapa `klucz → wartość` według deklaracji z faza1-wytyczne.md pkt 2.1. Wartość `wybor` zapisujemy jako `value` opcji (`"fade"`, `"luma"`), nie numer.
2. **Modulacja osobno.** `modulation` istnieje tylko dla parametrów z ustawionym źródłem: `{ source: "<modul>.<gniazdo>", depth }`. Brak wpisu oznacza brak modulacji. Pole `base` z dzisiejszego `runChain` to po prostu wartość w `params`.
3. **`scope`:** `full` albo `partial`. W scenie `full` brakujący moduł lub parametr dostaje wartość domyślną z `createState`, żeby przywołanie było deterministyczne. W `partial` brakujący moduł zostaje nietknięty, a brakujący parametr obecnego modułu dostaje wartość domyślną.
4. **Wersje.** `version` sceny zmienia się tylko przy zmianie struktury koperty i ładunku. Każdy moduł ma własne `version` i migrator; nowy parametr z wartością domyślną nie wymaga podnoszenia wersji.
5. **Odporność.** Nieznany moduł lub parametr jest pomijany z komunikatem i zachowany przy ponownym zapisie (przyszłe wersje nie tracą danych w starszej). Wartości spoza zakresu są przycinane jak dziś w `decodeMixer`. Scena, która nie przechodzi walidacji, nie zmienia niczego (atomowo).
6. **`tags` i `notes`** służą tylko bibliotece (pkt 7), nie wpływają na obraz.
7. **`route`** w fazie 1 i 2 to jedna z tras `mixer`, `glitch`, `serial`. Gdy pojawi się patchbay, scena dostanie pole `graph` z węzłami i kablami, a `route` zostanie jako skrót dla gotowych grafów.

## 3. Przywołanie sceny

1. **Atomowo na granicy pola.** Cała scena trafia do obiektu sceny przed następnym polem. Pole nigdy nie widzi połowy zmiany.
2. **Pamięć zostaje** (od fazy 2, dla nowych scen). Przywołanie nie czyści pamięci pętli ani feedbacku, żeby przejście między scenami na żywo nie dawało czarnej klatki. Wyjątek: nowa instancja efektu dostaje nową pamięć (faza1-wytyczne.md pkt 3.1). Przycisk „Wyczyść pętlę” działa jak dziś. Stare presety Glitchera wczytane przez konwerter zachowują dzisiejsze czyszczenie pamięci feedbacku i powrotu Programu (`useRacks`), żeby obraz był zgodny z `v0.2-powrot`.
3. **Blokady przywołania** (pasek, pkt 6): `fader`, `maska`, `tempo` (prędkość i dzielnik pętli oraz tempo feedbacku) i `zrodla` (typ źródła i ustawienia kanałów A/B). Zablokowana grupa zostaje w obecnym stanie. Wynika to z decyzji K-008 i planu F. Blokady działają także dla presetów modułów.
4. **Cofnij przywołanie.** Jeden krok wstecz przywraca stan sprzed ostatniego przywołania, tak jak Cofnij po Losuj.
5. **Zmiana trasy** przy przywołaniu działa jak dziś przy wczytaniu presetu Glitchera v2 (zdarzenie `change` na trasie, odświeżenie podpisów punktu powrotu).

## 4. Konwersja starych rekordów

Stare rekordy w `poswiata-library-v1` zostają w bibliotece bez nadpisywania. Konwersja działa przy odczycie. Do v3 przechodzą dopiero przy ponownym zapisie przez użytkownika.

| Stary rekord | Wynik |
|---|---|
| `mixer` v1, v2 (panel Miksera, katalog `fabryczne/mikser`) | scena `partial`: `kanalA`, `kanalB`, `mikser`, `petla`. Brakujące pola dostają wartości z dekodera: fader 50, maska `none`, punkt powrotu `legacy`. Tryb mieszania Glitchera zostaje bez zmian. |
| tylko pętla (`fabryczne/petla`) | scena `partial`: zmienia tylko `loop`, `erase` i `eraseSource`. Tempo, dzielnik, CV i punkt powrotu zostają (`analog.js` 165–169, K-007). |
| `glitcher`: dawna tablica racków, obiekt v1, obiekt v2 (panel Glitchera, pliki `.json`) | scena `partial` z tym, co każdy wariant dziś przywraca. Tablica resetuje tempo analogowe do 1×/1, v1 zostawia trasę, v2 ją ustawia. Tempo nie przywraca całej pętli, kształty nie podmieniają źródeł. Obie konwencje chromy v1, łącznie ze znakiem głębokości modulacji. Offset LFO w scenie, faza zerowana jak dziś. Szczegóły: [faza1-weryfikacja.md](faza1-weryfikacja.md) pkt 3. |
| receptury Glitchera (katalog `fabryczne/glitcher`, faza 1) | scena `partial` z samymi rackami (z modulacją efektów), tak jak dziś `applyPreset` |

Zasada ogólna: konwerter odtwarza dokładnie zakres, który dany gest zmienia dziś, a nie ogólną regułę `partial` z pkt 2.3. Warunek odbioru konwersji: rekord przywołany przez konwerter daje ten sam obraz co w `v0.2-powrot` (faza1-wytyczne.md pkt 6C).

## 5. Fabryczne sceny

Katalog `presets/fabryczne/sceny/*.json` z polami jak wyżej i stałym `id` (`factory-scene-…`). Ten sam skrypt `tools/presets.cjs` generuje je do `presets/fabryczne.js`, więc działają przez `file://`. Pierwszy zestaw (6–8 scen) przygotuje Claude w fazie 2 na podstawie istniejących presetów i zrzutów od Irona. Fabryczne są tylko do odczytu; „Zapisz” tworzy kopię użytkownika.

## 6. Pasek presetów globalnych (faza 2)

Pasek na górze strony, nad zakładkami, zawsze widoczny. Bez nowej zakładki.

```
[ ‹ ] [ Broken RAM Ball            ▾ ] [ › ]  ● zmieniona   [Zapisz] [Jako kopię] [⋯]   Blokady: [Fader] [Maska] [Tempo] [Źródła]   [Cofnij]
```

- **Nazwa sceny z listą (▾)** otwiera bibliotekę jako rozwijany panel pod paskiem (pkt 7), nie jako zakładkę.
- **‹ ›** przechodzą do poprzedniej i następnej sceny w bieżącym widoku biblioteki (z filtrem i sortowaniem). Przywołanie od razu, bez potwierdzenia.
- **● zmieniona** pojawia się, gdy bieżący stan różni się od przywołanej sceny (porównanie serializacji, bez stanu wykonawczego).
- **Zapisz** nadpisuje scenę użytkownika; przy scenie fabrycznej działa jak „Jako kopię”. **⋯** zawiera: Zmień nazwę, Usuń, Eksportuj plik, Importuj plik.
- **Usuń** przenosi scenę do kosza w bibliotece (przywracalne do 30 dni lub do opróżnienia kosza), bez okna potwierdzenia, które przeszkadza na żywo. To zamyka brak usuwania z K-013 dla scen; panele modułów dostaną to samo.
- **Blokady** to przełączniki z pkt 3.3, zapamiętywane jako preferencja stanowiska, domyślnie wyłączone.
- **Cofnij** cofa ostatnie przywołanie (pkt 3.4).
- Klawiatura: pole nazwy nie przekazuje klawiszy dalej (jak dziś). Skróty i MIDI przyjdą z F.

## 7. Biblioteka

Rozwijany panel pod paskiem:
- **Wyszukiwanie** po nazwie i tagach, od pierwszej litery.
- **Widoki:** Wszystkie, Ulubione (gwiazdka), Fabryczne, Moje, Ostatnio używane, Kosz.
- **Tagi** z `tags` jako filtry (kliknięcie tagu zawęża listę). Tagi dopisuje się w polu przy zapisie.
- **Sortowanie:** nazwa, data zmiany, ostatnie użycie.
- **Kolumny wiersza:** nazwa, tagi, zakres (pełna / częściowa: które moduły), data zmiany.
- **Presety modułów** też są w bibliotece, z filtrem „Moduł: Mikser / Glitcher / Pętla”. Panele modułów pokazują swoje listy jak dziś, z tego samego magazynu.
- **Eksport i import:** pojedyncza scena jako `.json` (koperta) oraz cała biblioteka jako jeden plik kopii zapasowej. Import duplikatu `id` pyta: zastąp albo zapisz jako kopię.
- **Magazyn:** `localStorage` (`poswiata-library-v1`) z blokadą `navigator.locks` jak dziś. Przy przekroczeniu limitu komunikat z propozycją eksportu, bez utraty danych. Zapis do folderu wraca dopiero jako osobna funkcja biblioteki (decyzja Irona z fazy 0).

## 8. Odbiór fazy 2 (szkic)

1. Zapis, przywołanie, ‹ ›, kopia, zmiana nazwy, kosz i przywrócenie z kosza, import i eksport dla scen i presetów modułów.
2. Przywołanie sceny `full` po dowolnym stanie daje te same piksele co przywołanie po świeżym starcie (poza pamięcią pętli i feedbacku, test z wyczyszczoną pamięcią).
3. Blokady: przywołanie z każdą blokadą zostawia zablokowaną grupę bit w bit.
4. Przywołanie trwa jedno pole: brak pola z połową zmiany (test przebiegów jak w fazie 1 pkt 6B).
5. Stare rekordy po migracji zachowują obraz (jak w fazie 1) i nazwy. Biblioteka z 500 scenami otwiera się i filtruje bez zauważalnego opóźnienia.

## 9. Pytania do Irona (rozstrzygnięte 2026-12-13)

1. **Zakres presetu Glitchera:** od fazy 2 tylko racki A, B i Program oraz LFO. Pełny stan zapisują sceny. Stare presety Glitchera działają jak dotąd.
2. **Domyślne blokady przywołania:** wszystkie wyłączone, scena przywraca też źródła. Przełącznik „Źródła” blokuje ich podmianę.

Iron: „najwyżej będziemy zmieniać”. Szczegóły wdrożenia: [faza2-wytyczne.md](faza2-wytyczne.md).
