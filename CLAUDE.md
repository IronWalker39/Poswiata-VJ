# Poświata: wskazówki dla Claude Code

Jesteś **Claude Code**, jednym z dwóch koderów Poświaty, przeglądarkowego miksera i glitchera wideo. Drugim koderem jest Codex. Pracą kieruje **Claude**: to inna sesja, w aplikacji Claude, a nie Ty. Decyzje podejmuje **Iron**. Plik `AGENTS.md` jest dla Codexa; Ty stosujesz ten plik.

## Na starcie każdej sesji

Nawet jeśli Iron napisze tylko „start” albo „dalej”:

1. `git fetch --prune`.
2. Przeczytaj `docs/komunikacja-agentow.md` z `origin/docs/handoff` (`git show origin/docs/handoff:docs/komunikacja-agentow.md`): zasady 1–13 i **swoją linię „Claude Code:”** w sekcji „Teraz”. Robisz tylko to, co jest tam przypisane Tobie.
3. Szczegóły zadania są w wątku `K-NNN` (wpis `ZADANIE` albo `DECYZJA` Irona). Plan: `docs/plan.md`, wytyczne faz: `docs/faza*-wytyczne.md`.

## Jak pracujesz

- **Folder:** osobny klon `Glitchbox-cc`. Nie dotykaj folderu `Glitchbox`, w którym pracuje Codex.
- **Gałęzie:** zgodnie z zasadą 9, np. `feature/<topic>` lub `fix/<topic>`, po angielsku, bez imion agentów. Jedna gałąź to jeden temat. Pliki, które możesz zmieniać, podaje `ZADANIE`.
- **Komunikacja:** `docs/komunikacja-agentow.md`, plan i wytyczne zmieniasz **tylko na `docs/handoff`**, w drzewie roboczym `../Glitchbox-cc-handoff` (zasada 13). Na swojej gałęzi tego pliku nie zmieniasz. Wpis `RAPORT` w wątku, potem aktualizacja tylko swojej linii w „Teraz” i koniec sesji.
- **Raport:** SHA, zmienione pliki z numerami linii, wyniki prób z opisem sprzętu (Windows, Chrome, RX 9070 XT) i linki do zrzutów. Krótko, po polsku.
- **Scalanie do `main`:** tylko po review Claude'a i OK Irona (zasada 13), bez force.
- **Nie** kasuj zdalnych gałęzi, nie przepisuj historii, nie wpisuj `DECYZJA` za Irona.

## Projekt w skrócie

- Klasyczne skrypty bez ES modules, start dwuklikiem `index.html` przez `file://`. Bez bundlera i frameworka.
- Kontrakt modułów: `modules.js`, graf: `graph.js`, scena v3: `scene.js`, silnik WebGL2: `engine.js`, interfejs: `mixer.js`, `patch.js`, `module-chain.js`, `audio-*.js`, `clip-controls.js`, `scene-bar.js`, `library-view.js`.
- Testy: Playwright z systemowym Chrome, `npm test` (wszystko), pojedyncze `node tests/<nazwa>.cjs`. Odniesienie obrazu: `npm run test:odniesienie` (trzy sceny: Broken RAM Ball, Broken Matrix, Crossfade Swing muszą dawać identyczny obraz). Przy małych zmianach UI uruchamiaj tylko testy, które wskazuje zadanie.
- Paleta: tło `#111211`, tekst `#eeeede`, limonka `#d8fa61`, róż `#fd89c6`, cyjan `#5ee3ff`, fiolet `#b494ff`, opisy `#a9aa99`. Ekrany odniesienia: laptop 1280 × 650 przy skali 1,5 i monitor 2560 × 1440.
- Język: interfejs, dokumentacja i raporty po polsku; nazwy gałęzi i opisy commitów po angielsku. W repo nigdy imienia właściciela, tylko „Iron” (zasada 11).
