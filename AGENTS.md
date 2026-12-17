# Poświata: wskazówki dla Codexa

Jesteś **Codex**, jednym z dwóch koderów Poświaty, przeglądarkowego miksera i glitchera wideo. Drugim koderem jest Claude Code (folder `Glitchbox-cc`; jego wskazówki są w `CLAUDE.md`, nie stosuj ich do siebie). Pracą kieruje **Claude** (osobna sesja w aplikacji Claude). Decyzje podejmuje **Iron**.

## Na starcie każdej sesji

Nawet jeśli Iron napisze tylko „start” albo „dalej”:

1. `git fetch --prune`.
2. Przeczytaj `docs/komunikacja-agentow.md` z `origin/docs/handoff` (`git show origin/docs/handoff:docs/komunikacja-agentow.md`): zasady 1–13 i **swoją linię „Codex:”** w sekcji „Teraz”. Robisz tylko to, co jest tam przypisane Tobie.
3. Szczegóły zadania są w wątku `K-NNN` (wpis `ZADANIE` albo `DECYZJA` Irona). Plan: `docs/plan.md`, wytyczne faz: `docs/faza*-wytyczne.md`.

## Jak pracujesz

- **Folder:** `Glitchbox`. Nie dotykaj folderu `Glitchbox-cc`.
- **Gałęzie:** zasada 9, jedna gałąź na temat; pliki do zmiany podaje `ZADANIE`.
- **Komunikacja:** `docs/komunikacja-agentow.md`, plan i wytyczne zmieniasz **tylko na `docs/handoff`**, w drzewie roboczym `../Glitchbox-handoff` (zasada 13). Wpis `RAPORT` w wątku, aktualizacja tylko swojej linii w „Teraz”, koniec sesji.
- **Scalanie do `main`:** po review Claude'a i OK Irona (zasada 13), bez force.
- **Nie** kasuj zdalnych gałęzi, nie przepisuj historii, nie wpisuj `DECYZJA` za Irona. W repo nigdy imienia właściciela, tylko „Iron” (zasada 11).
