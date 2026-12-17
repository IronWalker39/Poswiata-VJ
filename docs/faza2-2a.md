# K-021 · RAPORT z przyrostu 2A

13 grudnia 2026 · Codex · `feature/scene-bar` · `c6f2ca46e26093d58fbd941f084dbc2b4dcc2758`

Bazą gałęzi jest `a41fe7f` po fast-forward `main` na `origin/docs/handoff`. Obraz porównałem z wydaniem `v0.3-module-skeleton` (`6e2b53e`). Bez zmian w `engine.js`, `graph.js` i plikach Irona w `user-presets/`. Katalog zawiera jedną scenę testową Poświata. Właściwy zestaw scen i biblioteka 2B pozostają na kolejny etap.

## Co sprawdziłem

Windows, Node 24.19.0, Playwright Core 1.62.1, Chrome 159.0.8154.58 w osobnych profilach. WebGL2 używał AMD Radeon RX 9070 XT (0x7550) przez ANGLE Direct3D11. Raster 960 × 540. `npm test` przeszedł 15/15.

| Kryterium 2A | Wynik |
|---|---|
| 1. Obieg sceny | Pełna scena wraca identycznie po zmianie nastaw i przywołaniu. Sprawdzone zapis, nadpisanie, kopia, zmiana nazwy, identyfikatory, kolejność polska, końce listy, eksport i import duplikatu. Błąd zapisu zostawia poprzedni rekord. Edycja podczas zapisu pozostaje widoczna. |
| 2. Obraz | W świeżych kontekstach 2 sceny × 3 trasy × 2 formaty × 8 pól. Stan, SHA-256 pikseli i pełny ślad WebGL zgodne od pierwszego pola po zmianie nastaw przed startem i bez niej. W rozgrzanej próbie porównałem pełne przywołanie ze zmianą tych samych trzech nastaw przy tej samej historii i stałych sygnałach. Oba przebiegi zgodne przez 20 pól w każdym formacie. |
| 3. Blokady | Każda osobno i wszystkie razem, ponowne otwarcie, presety paneli. Dla feedbacku najpierw zgodne ID, potem kolejność pozostałych. Starsza receptura zachowała 0,46×/4 i modulację. Zablokowane źródła zachowały też warstwy i dodatkowe pola. |
| 4. Atomowość i pamięć | Ostatnie stare uniformy w polu 11, komplet nowych w 12. Bez kasowania i alokacji dla ocalałego ID. Po zmianie ID nowa pamięć, po starej recepturze zwolnienie pamięci. Przy N=4 analog zapisał pola 4, 8, 12, 16, 20. Feedback po inicjalizacji w polu 1 zapisał pola 8 i 16. |
| 5. Wskaźnik i Cofnij | Stan po przywołaniu uwzględnia blokady. Sprawdzone suwak, gesty obu paneli, ich cofnięcia, wczytanie presetu, cofnięcie przywołania, zapis i nieudany zapis. Próba powiadomień sceny objęła 664 edytory, 251 resetów i 1003 gesty. |
| 6. Zakres v3 | Glitcher obejmuje racki A/B/Program i LFO. Mikser zachowuje zakres v2. Próba samego fadera zachowała tryb subtract. Obcy moduł, trasa lub profil w rekordzie panelu powodują odrzucenie przed zmianą stanu. Static Razor i Broken RAM Ball zachowały 9/9 pól w obu formatach, sprawdziłem też ponowny import modułów v3. |
| 7. Regresje | 56 grup × 54 przypadki × 120 pól. Zgodne wszystkie 3024 przypadki, po 1512 na format. Porównano stan z aliasami ID, ślad 2 455 128 wywołań rysowania w 362 880 polach i 60 480 próbek SHA-256. Katalog zgodny przez HTTP i file://. Bez niespodziewanych błędów konsoli. Przy wymuszonym braku WebGL2 sprawdziłem istniejącą diagnostykę „WebGL2 jest niedostępny”, informację o niedostępności scen i obraz miksera 2D. |
| 8. Wejścia | Chrome odtwarzał testowy WebM 8577 B. Przy przywołaniu tego samego pliku czas wzrósł z 0,1546 do 0,2784 s na tym samym odtwarzaczu. Po przeładowaniu strony brak klipu zachował piksele statycznego kanału A, a fader przyjął 92%. „Wskaż plik” przełączyło wejście i zgasiło wskaźnik. Sprawdzone ponowne użycie z puli sesji, etykieta kamery, pozostawienie czynnego strumienia, odmowa i ponowny wybór. W próbie kamery użyłem syntetycznego strumienia i symulowanej odmowy. Plik podałem przez wejście HTML. Nie używałem fizycznej kamery, systemowego dialogu zgód ani natywnego okna wyboru pliku. |
| 9. Praca na żywo | Osobny Program zgodny pikselowo po przywołaniu od następnego pola w obu formatach, także przy PAL → NTSC → PAL i 0/1/2 polach na prezentację. W osobnej próbie 1920 × 1080 z historią RGBA16F było 1601 prezentacji i 251 pól w 5003 ms, 0 odrzuceń. |

Przy przeciążeniu w każdej wersji wykonałem pięć prób po 1600 ms PAL, z dodatkowym kosztem 75 ms na pole i dwoma przywołaniami w oknie. Kolejność wersji zmieniałem między parami. W obu wersjach trasa szeregowa i rack Comet.

| Operacja | Odrzucone pola w kolejnych próbach | Mediana czasu przywołania | Mediana do zgaśnięcia ostrzeżenia |
|---|---|---:|---:|
| Preset Glitchera v0.3 | 57, 57, 57, 57, 57 z 80 | 1,6 ms | 713 ms |
| Pełna scena 2A | 57, 57, 57, 57, 57 z 80 | 2,8 ms | 716 ms |

Sprawdziłem pasek na szerokościach 320, 390, 470, 760, 1024, 1280 i 1440 px, również po otwarciu menu. Dodatkowo sprawdziłem długą nazwę, powrót fokusu po Escape i powiększenie CSS 125% i 150% przy 1440 px.

## Miejsca do review

- `scene.js` 147–197 i dalej w `apply` — listy pól paneli, dopasowanie tempa, walidacja przed publikacją. `preset-library.js` 32–48 i 65–146 — wspólny zapis, odczyt dawnych rekordów i nowe koperty.
- `scene-bar.js` 31–48, 65–176 i 179–218 — porównanie, brakujące media, przywołanie, Cofnij i zapis. `mixer.js` 586–608 — aktualizacja przy prezentacji.
- `media.js` 29–67 i `mixer.js` 226–321 — uruchomienie odtwarzacza przed podmianą i rozpoznawanie czynnego wejścia. Kryterium zgodności pliku to nazwa i rozmiar, więc dwa różne klipy o tych samych wartościach pozostają nierozróżnialne.

## Odtworzenie

W katalogu projektu z historią Git zawierającą `6e2b53e` i zainstalowanymi zależnościami uruchom w PowerShell kolejno

```powershell
npm test
$env:JOBS=4
npm run test:szkielet -- --baseline
npm run test:szkielet
node tests/sceny-obciazenie.cjs
```

W tej sesji uruchamiałem npm przez Node i lokalny `npm-cli.js` 10.9.4. Próba obciążenia korzysta z bazy rozpakowanej przez szkielet. Próby 2A z zestawu zbiorczego można powtórzyć przez `node tests/pasek.cjs`, `node tests/media.cjs` i `node tests/sceny-obraz.cjs`.
