# K-021 · RAPORT z domknięcia 2A i biblioteki 2B

14 grudnia 2026 · Codex · `feature/scene-bar`

| Rewizja | Zakres |
|---|---|
| `a6bc828` | `git fetch --prune` i fast-forward z `8756e8f`. Cztery commity dokumentacji z `origin/docs/handoff`. |
| `e74048a` | Uwagi z review 2A, zabezpieczenie odnośników i usuwanie scen. |
| `19a9a38` | Scalenie `7967fb9` z `origin/feature/factory-scenes`, poprawiona trasa sceny 06, regeneracja katalogu i próba obrazu. |
| `ff5f06c` | Biblioteka 2B, pula sesji, testy i README. |

Windows, Node.js 24.19.0, Playwright Core 1.62.1, Chrome 159.0.8154.58 w osobnych profilach, WebGL2 na AMD Radeon RX 9070 XT (0x7550) przez ANGLE Direct3D11. Próby UI przez `file://`, porównanie katalogów także przez HTTP. Pracowałem na kopiach i danych testowych. Oryginały w `user-presets/` pozostały bez zmian. Gałąź czeka na review Claude’a i odbiór Irona.

## 2A i review scen

- W `scene-bar.js` 33–37, 131–182 i 185–251 zapis i eksport pobierają oczekiwane wejście dla niezrealizowanych odnośników. Zmieniłem fader z 92 na 81 przy braku klipu, zapisałem i odtworzyłem ten sam klip z puli w kolejnej sesji. Zapis zachował komunikat o braku. Sprawdziłem również ostrzeżenie o długim otwieraniu i ponowne użycie nazwy i rozmiaru klipu przez dwa kanały. Usunięcie własnej sceny i szybkie przywrócenie zachowały ID, dane, bieżące nastawy i brak powiadomień silnika. Po usunięciu w pierwszej karcie druga nie mogła nadpisać rekordu, a po odświeżeniu nie widziała go na liście.
- Gałąź Claude’a zawierała siedem nowych plików JSON i wygenerowany skrypt. Na początku wczytałem skrypt z `7967fb9` w teście przez podmianę zasobu w Playwright. W `presets/fabryczne/sceny/06-fosfor-i-spirala.json` pole `route` miało wartość `mixer`, choć opis i raport wymagają trasy Mikser → Glitcher. Rack Fosfor CRT pozostawał poza torem. W scaleniu ustawiłem `serial`. Przez 40 pól liczba przebiegów feedbacku wzrosła z 0 do 40 w każdym formacie. Średnia RGB miniatury w polu 40 zmieniła się z 54,19 do 110,32 w RGBA16F i z 55,35 do 111,78 w RGBA8. Jest to wyraźnie jaśniejsza scena do oceny na żywo.
- Po `npm run presets` przetestowałem wszystkie osiem scen w obu formatach, po 40 pól z pustego startu. Siedem nowych scen odtworzyło pełny zapis, bez ostrzeżeń i wskaźnika zmiany. Obejrzałem osiem miniatur z RGBA16F. Test zapisuje oba zestawy do `test-results/factory-*.png`. SHA-256 dwunastu receptur Miksera pozostaje `0474af5822951bbe09f23e64762015ed172bf553c5580e036c7840a9384c16f7`.

## Kryteria 2B

1. **Widoki.** `library-view.js` 30–145 przygotowuje indeks po zmianie biblioteki. Wyszukiwanie obejmuje nazwy i tagi z normalizacją polskich liter, w tym ł. Sprawdziłem sześć widoków, ostatnich 20 różnych pozycji, gwiazdkę, kliknięcie tagu, moduły, sortowanie, strzałki w wynikach oraz zamykanie przez Esc i kliknięcie poza panelem. Pomiary szerokości przy 320, 390, 760, 1024 i 1440 px, również oględziny zrzutów. Lista wyświetla najpierw 32 wiersze, resztę dokłada przy przewijaniu.
2. **Kosz.** `preset-library.js` 85–96 i 186–262. Usunięcie i przywrócenie scen oraz obu rodzajów presetów, pozostawienie wpisu po 30 dniach i wygaśnięcie po 31 dniach z podstawionym zegarem. Sprawdziłem anulowanie i akceptację jednego potwierdzenia opróżnienia. Wpis uszkodzony i rekord przyszłej wersji przetrwały obie operacje. Po opróżnieniu i przeładowaniu dawny wpis Glitchera nie wrócił z migracji.
3. **Kopie.** `preset-library.js` 94–146. Pobrałem JSON i zaimportowałem do pustego profilu, potem ponownie. Sprawdziłem nowszy i starszy zapis, remis z różną zawartością, zmienioną kolejność kluczy, przywrócenie wersji konfliktowej i ponowny import. Przy remisie oryginalne ID zostaje przy lokalnym wpisie. Rozpoznana przegrywająca wersja dostaje nowe ID i `conflictOf`. Kolizje z nieobsługiwanym rekordem są pomijane z licznikiem. Kopia zawiera wpisy lokalne wraz z koszem i ulubionymi. Ostatnie użycie i blokady są preferencjami stanowiska. Klipy zostają w sesji.
4. **Czas.** Własne 500 scen utworzonych cyklicznie z 30 receptur, po dwa tagi, 1 608 354 znaki JSON. Test przy 1440 × 900. Czas ładowania całej strony z przygotowaniem biblioteki wyniósł 193,1 ms. Pierwsze otwarcie przy działającym Programie po 3 polach zajęło 12,1 ms. Po 5 rozgrzewkach w 30 próbach mediana / p95 wyniosły 6,3 / 6,4 ms dla otwarcia i 6,2 / 6,5 ms dla filtrowania. Pomiar od zdarzenia do kolejnej klatki po wyświetleniu wyników. Zapytania `lodz` i `grupa 3` dały odpowiednio 500 i 100 pozycji, a przewinięcie pełnej listy udostępniło wszystkie 508 wierszy. We wcześniejszej próbie wywołanej od razu po przeładowaniu, podczas startu Programu, pierwsze otwarcie zajęło 46,4 ms.
5. **Limit pamięci.** Wymuszony błąd `Storage.setItem` podczas importu kopii oraz zapisu sceny i modułu. Dane pozostały bez zmian, interfejs proponował eksport.
6. **Dwie karty.** `preset-library.js` 64–84 i 166–184. Jednoczesne dodanie dwóch wpisów oraz konflikt edycji tego samego ID. Obie próby przeszły z Web Locks i po ich wyłączeniu, gdy dostęp serializowała transakcja IndexedDB. Druga karta odrzuciła próbę nadpisania nowszego wpisu.
7. **Pula.** `media.js` 5–81. Wczytanie dwóch plików naraz, zmiana sceny między nimi, usunięcie grającego klipu bez zatrzymania kanału i brak tego pliku przy kolejnym powrocie. Przeglądarka dekodowała testowy WebM. Kamera i odmowa dostępu były symulowane. Nie używałem fizycznego grabbera, mikrofonu ani systemowego okna wyboru pliku. Zgodnie z umową różne pliki o identycznej nazwie i rozmiarze mają ten sam klucz.

## Próby końcowe

- `npm test` przeszedł 17/17, w tym testy wejść, przywołania na żywo, importu starszych plików, paneli, paska, biblioteki i katalogu. Zestaw zbiorczy działał równolegle z macierzą. Pomiary czasowe z raportu powtórzyłem osobno po zakończeniu macierzy.
- `tests/szkielet.cjs` względem `6e2b53e` przeszedł 56/56 grup. Wszystkie 3024 przypadki zgodne, po 1512 na format. Zgodne stany, ślady WebGL i próbki pikseli. Łącznie 362 880 pól, 2 455 128 wywołań rysowania i 60 480 próbek SHA-256. Bez zmian w `engine.js` i `graph.js`.
- Osobne okno Program 1920 × 1080 z rastrem 960 × 540 w RGBA16F wykonało 1601 prezentacji i 250 pól w 5000 ms, 0 odrzuconych pól. Próba zmiany źródła w trybie 2D przeszła.
- Przy 75 ms dodatkowego obciążenia na pole i dwóch przywołaniach w 1600 ms każda z pięciu par dała po 57 odrzuconych pól na 80 w obu wersjach. Mediana czasu przywołania presetu Glitchera w v0.3 wyniosła 1,6 ms, pełnej sceny w 2B 2,6 ms. Mediany czasu do zgaśnięcia ostrzeżenia odpowiednio 714 i 716 ms.

Polecenia do odtworzenia w PowerShell przy zainstalowanych zależnościach i lokalnej historii z `6e2b53e`

```powershell
npm run presets
npm test
node tests/biblioteka-czas.cjs
$env:JOBS=4
npm run test:szkielet -- --baseline
npm run test:szkielet
node tests/sceny-obciazenie.cjs
node tests/program.cjs
```

W tej sesji uruchamiałem npm przez Node i lokalny `npm-cli.js` 10.9.4. Użyłem istniejącej bazy szkieletu z 2A. Test sprawdził zgodność SHA wydania, przeglądarki, GPU, kodu obserwatora i scenariuszy przed porównaniem każdej grupy.
