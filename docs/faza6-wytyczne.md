# Faza 6: Globalna modulacja i makra

Autor: Claude, 2026-12-16. Wątek K-030. Podstawa: `main` = `d2ced89` (`v0.7-resolution`).

## 0. Decyzje Irona

- **Zakres** ([plan](plan.md), wiersz 6): dowolny sygnał do dowolnego parametru z flagą `modulowany`, **wprost z Mikserem** (crossfader, maska, proc amp A/B, Pętla). Nowe modulatory: Sample & Hold, Random, przebieg rysowany myszą.
- **K-030, 2026-12-16:** 4 stałe sloty modulatorów (typ do wyboru), 8 makr w scenie, do 2 źródeł na parametr z własną głębokością ±, przypisanie przez przeciągnięcie.
- **Makiety zaakceptowane („akceptuję”):** wszystko fioletowe `--violet` (pasma audio w swoich kolorach), makra jako pokrętła, na laptopie panel domyślnie zwinięty, po rozwinięciu przewija się kolumna WYJŚCIE.

Makiety: [monitor](makieta-faza6-1-monitor.png) · [panel](makieta-faza6-2-panel.png) · [parametr i przeciąganie](makieta-faza6-3-parametr.png) · [laptop](makieta-faza6-4-laptop.png).

**Dziś:** LFO 1 i LFO 2 w zakładce Glitcher (`lfo.js`), w efektach Glitchera jedno źródło na parametr przez listę „Modulacja parametrów” (`patch.js` 266–306, `scene.js` 16–39), osobne CV Pętli z własnym oscylatorem (`analog.js` 150–222). Parametry Miksera i proc amp nie są modulowane.

## A. Kontrakt (obaj koderzy od pierwszego commita)

### A.1 Źródła

Nazwy sygnałów, wartości w zakresie −1…1 (audio 0…1), liczone raz na pole:

| Źródło | Nazwa |
|---|---|
| Sloty modulatorów | `m1` `m2` `m3` `m4` |
| Pasma i głośność | `bass` `mid` `treble` `level` |
| Makra | `macro1` … `macro8` (0…1) |

### A.2 Scena v4

```js
modulators: {
  slots: [ // zawsze 4
    { type:"lfo"|"drawn"|"sh"|"random", rate /*Hz*/, phase /*°*/, level /*0–1*/,
      shape /*lfo: sine|triangle|ramp|reverse|square*/,
      points /*drawn: [[x 0–1, y −1–1], …] posortowane po x, 2–64 punktów*/, grid /*8|16|32|0*/,
      smooth /*0–1: drawn, sh, random*/, sample /*sh: "noise"|bass|mid|treble|m1…m4 (nie on sam)*/,
      seed /*sh, random: liczba całkowita*/ }
  ],
  macros: [ { name, value /*0–1*/ } ] // zawsze 8
}
// w każdym module, dla parametru z flagą modulowany:
modulation: { [paramKey]: [ { source, depth /*−1…1*/ } ] } // 0–2 wpisy, bez powtórzeń źródła
```

Wartość efektywna: `base + Σ sygnał·depth·(max − min)`, przycięta do zakresu; dla parametrów cyklicznych (np. Barwa °) zawijana. Odczyt i zapis wyłącznie przez `scene` (jedno Cofnij na gest: przeciągnięcie, zmiana głębokości, usunięcie).

### A.3 API dla interfejsu

```js
modulation.sources()                    // → [{ id, label, kind:"slot"|"audio"|"macro" }]
modulation.value(id)                    // bieżąca wartość źródła (podglądy, mierniki)
modulation.canModulate(moduleId, key)   // flaga modulowany i < 2 źródeł
modulation.assign(moduleId, key, source, depth = .25) // → Promise; odrzuca 3. źródło i duplikat
modulation.setDepth(moduleId, key, source, depth)
modulation.remove(moduleId, key, source)
modulation.effective(moduleId, key)     // bieżąca wartość po modulacji (kropka na suwaku)
modulation.range(moduleId, key)         // [min, max] osiągalne przy obecnych głębokościach (pas na suwaku)
modulation.on("change", fn)
```

Claude Code może do czasu scalenia 6.B używać atrapy o tym kształcie.

## B. Silnik i dane (Codex, `feature/modulation-engine`)

1. **Scena v4 i migracja v3 → v4** w `scene.js`: LFO 1/2 → sloty `m1`/`m2` (typ `lfo`, te same kształty, częstotliwości, fazy, poziomy), `m3`/`m4` domyślnie Random i S&H z poziomem 0, makra puste (`Makro 1…8`, 0). Modulacja efektów Glitchera → pierwszy wpis tablicy. **CV Pętli** → wpisy `modulation` na parametrach Pętli, które dziś obsługuje (`analog.js` 219–222); oscylator `osc` CV staje się wolnym slotem albo, gdy oba LFO są zajęte, przybliżeniem opisanym w `PROPOZYCJA`. Biblioteka i presety v3 wczytują się po migracji, zapis już w v4.
2. **Modulatory** w osobnym pliku (`modulators.js`): LFO jak dziś; rysowany z interpolacją monotoniczną i wygładzaniem; S&H próbkujący w rytm `rate`, z wygładzaniem jako zbocze; Random z ziarnem (deterministyczny przy tym samym ziarnie i czasie, jak `test:odniesienie`). Czas z zegara pola, nie z RAF. Restart fazy jak dziś.
3. **Ogólne stosowanie modulacji** dla każdego modułu: Mikser (crossfader, parametry maski, tryb bez modulacji), proc amp A/B, Pętla, Glitcher, Obróbka wyjścia. Flagę `modulowany` dostają parametry ciągłe; wybory, dzielniki, punkt powrotu i tempo nie.
4. **Zgodność:** `npm run test:odniesienie` 12/12 śladów i 1440/1440 pól dla trzech scen po migracji (to jest główne kryterium tej części). `presety-miksera`, `biblioteka`, `scena` bez regresji.
5. Testy: nowy `tests/modulacja.cjs` (migracja, 2 źródła, odrzucenie 3., zawijanie cyklicznych, determinizm S&H i Random, makra) i dopisanie `tests/raster.cjs` do `tests/all.cjs` (K-025).

Pliki: `scene.js`, `modules.js`, `graph.js`, `engine.js`, `analog.js`, `lfo.js` (logika), nowy `modulators.js`, `mixer.js` (przekazanie sygnałów), testy. **Bez** `index.html`, `style.css`, warstwy widoku.

## C. Interfejs (Claude Code, `feature/modulation-ui`)

1. **Panel „Modulatory”** jako zwijana sekcja pod „Tor wyjściowy”, styl jak w makiecie. Zwinięty: pasek z M1–M4 (mini przebiegi) i poziomami audio; na laptopie domyślnie zwinięty, na monitorze stan zapamiętany (ustawienie programu, nie sceny).
2. **Lista slotów** M1–M4: uchwyt ⠿, typ, przebieg na żywo z kreską fazy, częstotliwość. Klik wybiera slot, pod listą jego **edytor**: LFO (kształt, Hz, faza, poziom, Restart fazy), Rysowany (płótno z punktami: klik dodaje, przeciąganie przesuwa, dwuklik usuwa; siatka 8/16/32/wolna, Odbij, Wyczyść, Hz, faza, wygładzanie, poziom), S&H (co próbkuje, zegar, wygładzanie, poziom, ziarno), Random (tempo, schodki ↔ płynnie, poziom, ziarno).
3. **Audio** (4 źródła z miernikami) i **8 makr** (pokrętło, nazwa zmieniana dwuklikiem, kropka = używane).
4. **Przeciąganie** z uchwytu slotu, źródła audio, makra i mini przebiegu z paska zwiniętego. Cel obrysowany przerywaną fioletową linią z podpowiedzią „Upuść: M3 → Proc amp A · Nasycenie”. Parametry bez `modulowany` przygaszone na czas przeciągania. Trzecie źródło: komunikat, bez zmiany. Esc przerywa.
5. **Suwak z modulacją** (wspólny dekorator dla wszystkich suwaków modułów, także Glitchera): pas zakresu `range()`, kropka `effective()`, pod suwakiem pigułki źródeł z paskiem głębokości ± (przeciąganie zmienia, dwuklik zeruje, × usuwa), kolor pigułki według źródła (sloty i makra fiolet, pasma w swoich kolorach).
6. **Usunięcie starych widoków:** panele LFO 1/2 z zakładki Glitcher, listy „Modulacja parametrów” w efektach, wybór źródła CV w Pętli.
7. Zrzuty na obu ekranach odniesienia, bez przewijania w poziomie; na laptopie WYJŚCIE dalej widoczne bez przewijania strony przy zwiniętym panelu.
8. Przy okazji: `tests/raster-ui.cjs` 83–89 bez zależności od 150 ms (REVIEW K-025).

Pliki: `index.html`, `style.css`, nowe `modulation-panel.js` i `modulation-drag.js`, `patch.js` i `analog.js` (tylko warstwa widoku), `lfo.js` (widok przechodzi do panelu), testy UI. **Bez** logiki w `scene.js` i `engine.js`.

## D. Kolejność i odbiór

1. **Zmiana (Iron 2026-12-16):** całość robi Claude Code, kolejno B, review, potem C od gałęzi B. Pierwotnie: Codex (B) i Claude Code (C) równolegle na swoich gałęziach z `main`. Każdy najpierw sprawdza wykonalność swojej części; jeśli coś zmienia obraz trzech scen albo kontrakt A, `PROPOZYCJA` w K-030 i stop.
2. Review Claude'a, potem gałąź podglądu `feature/modulation` (B + C) do odbioru Irona, jak w fazie 5.
3. **Odbiór Irona:** trzy sceny wyglądają jak w `v0.7-resolution`; przeciąganie na crossfader, maskę, proc amp, Pętlę i efekt Glitchera; dwa źródła na parametrze; rysowany przebieg; S&H z basu; Random; makro sterujące kilkoma parametrami; zapis i wczytanie sceny; Cofnij.
4. Scalenie do `main`, wydanie `v0.8-modulation`.
