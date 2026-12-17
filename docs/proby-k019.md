# K-019 · Próby przed promocją

Wersja z review `4d7b3eb`, kod aplikacji `b8b18ce`, testy `f2041b8`. Windows, Node 24.19.0, npm 10.9.4, Playwright Core 1.62.1, Chrome 159.0.8154.58 bez okna. WebGL2 zgłosił AMD Radeon RX 9070 XT (0x7550) przez ANGLE Direct3D 11 dla obu formatów historii.

## Odtworzenie

Po `npm ci` uruchom w katalogu repozytorium z pełną historią Git i zainstalowanym Chrome

```powershell
npm test
npm run test:mutacje
node tests/powrot.cjs --baseline
node tests/powrot.cjs --candidate
1..10 | ForEach-Object {
  node tests/nazwy.cjs
  if ($LASTEXITCODE) { throw "Błąd w próbie $_" }
}
```

Próbę `npm run test:pliki` wykonano oddzielnie na `5706a99`, przed usunięciem funkcji w pkt 1a. W tymczasowym profilu Chrome przeszły zapis w OPFS, restart, konflikt, kopia, utrata i odnowienie uprawnień. Test podstawia wybór katalogu. Nie wybierano folderu w oknie systemowym. Na kandydacie skrypt już nie istnieje. `tests/katalog.cjs` sprawdza poprawność wygenerowanego katalogu, odrzucanie błędnych danych i zgodność file:// z HTTP. `tests/nazwy.cjs` sprawdza też pełny import i eksport obu typów w nowym kontekście.

## Wyniki w Chrome

Przeszło 11 z 11 uruchomień w `npm test`. Dodatkowo po poprawce synchronizacji `nazwy.cjs` przeszedł 10 razy z rzędu. Biblioteka pokazała po dwie pozycje w obu panelach. Po przeładowaniu można było przywołać kopie po ID. Wpisywanie nazwy nie zatrzymało Programu i nie włączyło pełnego ekranu.

| Próba | Wynik |
|---|---|
| `trasa` i `trasa --rgba8` | Zgodne 9/9 pól Static Razor, także w osobnym Programie. Broken RAM Ball 9/9 w obu formatach. Wejście B zwróciło poprzednie końcowe pole PAL, również w RGBA16F. |
| `obciazenie` | Przy narzuconym koszcie 75 ms na pole wykonano 25 pól i odrzucono 62 w 1899 ms. Ostrzeżenie włączone. Po zdjęciu obciążenia wykonano 112 pól i odrzucono 6 w 2202 ms. Ostrzeżenie zgasło. |
| `program` | Osobne okno 1920 × 1080 przy rastrze 960 × 540, 250 pól w 5002 ms, 0 odrzuconych. Zmiana źródła w trybie 2D przeszła. |
| `lancuch` | Przy ziarnie 4242 zmieniły się 52 z 53 parametrów ciągłych. Test zachowania struktury, przełączników, bypassu, modulacji, tempa, zakresów ruchu, powtarzalności i cofnięcia przeszedł. |
| Podpis powrotu | Przełączenie Mikser → Glitcher i powrót zmieniają dopisek przy zachowanym wyborze „Po efektach Program”. Szerokość zawartości i dostępna szerokość etykiety po zawinięciu wyniosły 310/310 px dla okna 1280 px i 444/444 px dla 1920 px. |

W dodatkowej próbie blokady łańcucha na pustych rackach dodano po jednym feedbacku do A i Programu. Dla każdego z ziaren 1–32 włączono stałe ziarno i blokadę łańcucha z domyślną ochroną modulacji i tempa. Po Losuj, Cofnij i ponownym Losuj porównano stany i zmierzono pole 100 przez `tests/wariacje.cjs` na dwóch planszach. Na pierwszej Y′ wynosiła 0,4585–0,9229 i minimalne σ 0,0237. Na drugiej Y′ wynosiła 0,4624–0,9226 i minimalne σ 0,0246. W 64 próbach ani razu Y′ nie wyszła poza 0,03–0,97 i σ nie spadło poniżej 0,02. To dodatkowy pomiar poza `npm test`.

## Zgodność obrazu

`tests/powrot.cjs` odtworzył 48 przebiegów N z `372ce21` i 240 przebiegów kandydata po 150 pól. Porównano trasy Mikser oraz Mikser → Glitcher, profile Cyfrowy, PAL, NTSC i VHS oraz historie RGBA16F i RGBA8. Skróty pól 1, 2, 4, 8, 50, 149 i 150 zgadzają się z lokalnym pomiarem 4a we wszystkich 1680 przypadkach. Tryb zgodności zachował 336/336 wzorców N. Dziewiąte pole Static Razor przed i po zmianie podpisów miało te same SHA-256 w obrębie każdego formatu.

| Materiał | SHA-256 |
|---|---|
| Static Razor, RGBA16F | `6be464e002ff9d0b3d7a4c12f5ffc62e47db24e7574c6b52c6d29cd4d0df1150` |
| Static Razor, RGBA8 | `71c500707a23dcd1af5e20b27ab4728bad9034368489c38abcc8ea1a16dd5c26` |
| N, 336 skrótów | `e221d21c2707a37907db00b191e2373ba05ac3c82e324ea4de3c568bccff14d4` |
| Kandydat, 1680 skrótów | `ae0e9d70c2af55d38090267c35ced02c68caa3d1228f4785a84416c2fd9c501b` |

Dwa ostatnie wyniki to SHA-256 tekstu z kolejnych skrótów szesnastkowych bez separatora. Na tym samym GPU i w tej samej wersji Chrome można je sprawdzić po obu próbach powrotu.

```powershell
node -e "const crypto=require('node:crypto'); for(const name of ['N','4a']){const rows=require('./test-results/powrot/'+name+'.json').rows;console.log(name,rows.length,crypto.createHash('sha256').update(rows.flatMap(r=>r.sha).join('')).digest('hex'))}"
```

## Serie mutacji

`npm run test:mutacje` zapisał 1024 wiersze w `test-results/serie-mutacji.json`. Oznaczenie N w logu odnosi się do bieżącej aplikacji. Baza M pochodzi z `6ef72cd`. Po 1, 5, 10 i 20 gestach bezwzględny obrót pętli Miksera przekraczał 90°/s w 0, 5, 8 i 12 z 32 serii M. W kandydacie liczba przekroczeń na każdym etapie wynosiła zero.

W tabeli podano średnie z 32 serii na dwóch planszach po 20 gestach. Ruch to średnia bezwzględna różnica Y′ między polami 99 i 100. W M Glitcher nie miał jeszcze Mutuj, więc pomiar kontrolny dla danej planszy jest stały.

| Panel i wersja | Y′ | σ | Ruch | Poza progami Y′ lub σ |
|---|---:|---:|---:|---:|
| Mikser M | 0,45944 | 0,10707 | 0,03341 | 4/64 |
| Mikser kandydata | 0,48940 | 0,12004 | 0,03658 | 0/64 |
| Glitcher M | 0,48044 | 0,07594 | 0,01314 | 0/64 |
| Glitcher kandydata | 0,46600 | 0,07595 | 0,01209 | 0/64 |
