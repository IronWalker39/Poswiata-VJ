# Publikacja Poświaty jako otwartego źródła

Iron, 2026-12-17 (K-034): licencja **MIT**. Praca toczy się dalej w **prywatnym** repo `IronWalker39/Poswiata`. Do osobnego **publicznego** repo trafiają tylko pełne wersje: gałąź `main` i tagi wydań, z oczyszczoną historią. Pierwsza publikacja po wydaniu `v0.9-digital`.

## Zasady

- Publiczne repo dostaje wyłącznie `main` i tagi. Gałęzie robocze, `docs/handoff`, próby `test/*` zostają prywatne.
- Historia w repo prywatnym się nie zmienia; agenci pracują jak dotąd, bez ponownego pobierania repo.
- Przy każdej publikacji historia `main` jest przepisywana `git filter-repo` z tymi samymi plikami zamian. Wynik jest deterministyczny (sprawdzone 2026-12-17: dwa przebiegi dają te same SHA), więc publiczny `main` przesuwa się zwykłym fast-forward, bez wypychania siłowego.
- **Pliki zamian i mapy autorów leżą poza repozytorium**, w folderze `publikacja` obok folderów roboczych na komputerze Irona (zasada 11: imię ani prywatny adres nigdy w gicie). W repo jest tylko ten opis.
- Przed wypchnięciem skrypt sprawdza opisy commitów, autorów i pliki całej historii; jeśli coś zostało, przerywa i nic nie wypycha.

## Jednorazowo (Iron)

1. Utwórz na GitHubie **puste** publiczne repo (bez README i licencji), domyślnie `IronWalker39/Poswiata-VJ`. Inna nazwa: parametr `-Publiczne` skryptu.
2. W github.com/settings/emails włącz „Keep my email addresses private”, skopiuj adres `…@users.noreply.github.com` i wpisz go w `publikacja\mailmap.txt` w miejsce `IRON_NOREPLY@users.noreply.github.com`.
3. Ustaw ten adres jako adres commitów: `git config --global user.email "<adres noreply>"`. Nowe commity (Irona i agentów pracujących na jego koncie) nie będą już zawierały prywatnego maila.
4. Python i filter-repo: `winget install Python.Python.3.12`, potem `py -m pip install git-filter-repo`.

## Każda publikacja

Po wydaniu wersji (tag na `main`), w folderze `publikacja`:

```
powershell -ExecutionPolicy Bypass -File .\publikuj.ps1 -BezWypychania   # próba, bez wypychania
powershell -ExecutionPolicy Bypass -File .\publikuj.ps1                  # publikacja
```

Publikację uruchamia Iron albo agent na wyraźne polecenie Irona (publikacja treści publicznej wymaga jego zgody za każdym razem).

## W repo przed pierwszą publikacją

- `LICENSE` (MIT, „Copyright (c) 2026 Iron”) i sekcja „Licencja” w `README.md`.
- `THIRD_PARTY.md` z listą cudzego kodu i zasobów (dziś brak; reguła: tylko licencje liberalne).
- Stare tagi `v0.1`–`v0.8` nie mają pliku licencji; zostają opublikowane jako historia, licencja obowiązuje od `v0.9-digital`.
