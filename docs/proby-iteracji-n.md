# Odbiór techniczny iteracji N

Na Windows w Chrome 159.0.8154.58, z Playwright Core 1.62.1 i Radeon RX 9070 XT (ANGLE D3D11), przeszły `npm test`, `npm run test:pliki`, `node tests/pliki-host.cjs` i `npm run test:mutacje`. Testy uruchomiono ponownie po poprawce obu oczekiwań na import w `tests/gesty-glitchera.cjs`. Odpytywanie co 50 ms działa przy zamrożonym RAF. Test zachowuje asercje obrazu i gestów.

| Przyrost | SHA |
|---|---|
| Baza N i plan | `cd88d48` |
| Wspólna biblioteka | `8c420ab` |
| Folder i katalog fabryczny | `4c3d830` |
| Próby plików systemowych | `2b8bc78` |
| Mutacja Glitchera i ograniczenie dryfu | `d069ef8` |
| Review, decyzje K-011/K-012 oraz regresje nazw i plików z indeksu | `0c93b29` |
| Sprawdzona synchronizacja | `d07b96c` |

### Obraz i sterowanie

Static Razor i para Broken RAM Ball odtworzyły po 9/9 pól na trasie szeregowej w RGBA16F i RGBA8. Osobne okno Program 1920 × 1080 pokazało 250 pól PAL bez pominięć w 5 s przy rastrze 960 × 540. Wpisanie „f” w nazwę zachowało odtwarzanie. Zmiana nazwy zachowała ID, kopia otrzymała nowe. Po przerwanej migracji dwa ponowne otwarcia zachowały dawny rack i przyszły rekord. Katalog 8 miksów i 4 pętli odtworzył skrót stanów M. Sprawdzono cztery referencyjne JSON, start przez plik i HTTP, pełny bypass, niezależne blokady, historię feedbacku oraz podstawowy miks 2D.

### Zapis plików

| Próba | Co wykonano | Wynik |
|---|---|---|
| Automatyczna w Chrome | Prawdziwy uchwyt katalogu OPFS w profilu tymczasowym. Test podstawił wynik selektora oraz odpowiedzi odmowy i utraty uprawnienia. Zapis, restart Chrome, odnowienie dostępu, odłączenie, konflikt ID, zewnętrzna edycja, zmiana nazwy, kopia i ponowny import. | Zgodne dane, ID i zachowane oryginały. |
| Automatyczna na dysku Windows | Adapter z testu przekazał zapis do Node. Dwa fizyczne pliki w folderze tymczasowym odczytano z dysku i otwarto w świeżej sesji. | Zgodny stan i ID obu rodzajów. |
| Natywny selektor Windows | Uruchomiono `node tests/folder-systemowy.cjs` w osobnym Chrome. Podczas tej i poprzedniej próby upłynęło 150 s oczekiwania na wskazanie folderu i zgodę operatora. Oba katalogi zawierały jedynie znacznik startowy. | Zapis przez natywny selektor pozostaje do próby z operatorem. |

### Serie mutacji

Nowy przebieg `tests/mutacje.cjs` porównał kod M z `6ef72cd` i kod N. Dla każdej karty i serii 1–32 generator Mulberry32 podawał kolejne 20 ziaren. Po 1/5/10/20 gestach test wczytywał stan od pustej historii i renderował dwie ruchome plansze po 100 pól PAL. ΔY′ to średnia bezwzględna różnica pól 99 i 100. W M Glitcher służył jako stała kontrola z dwoma feedbackami. Wyniki w tabeli obejmują obie plansze. Dwie wartości w kolumnie ruchu oznaczają feedback A i Program. Plik z tego uruchomienia `test-results/serie-mutacji.json` ma SHA-256 `418dd94f4cccbee5779f550dec0e618c4942e0c119a3a0ea46d75ddf3ae2a1f8`.

| Wersja | Panel | Krok | Średnia Y′ | σ | ΔY′ | Obrót °/s | Zoom ×/s |
|---|---|---:|---|---|---|---|---|
| M | mixer | 1 | 0.40667…0.53997 | 0.09285…0.15709 | 0.03068…0.05274 | 0.09926…43.72297 | 1.00849…2.10333 |
| M | mixer | 5 | 0.33461…0.62493 | 0.04425…0.17878 | 0.01455…0.05513 | -0.48942…150.00000 | 0.93626…6.39330 |
| M | mixer | 10 | 0.25494…0.59784 | 0.05350…0.18315 | 0.01602…0.06075 | -26.71793…150.00000 | 0.23818…6.39330 |
| M | mixer | 20 | 0.02277…0.76121 | 0.00190…0.18028 | 0.00166…0.05965 | -150.00000…150.00000 | 0.19559…6.39330 |
| M | glitcher | 1 | 0.47777…0.48311 | 0.07300…0.07887 | 0.01311…0.01317 | 4.50000…4.50000 / -5.25000…-5.25000 | 1.12669…1.12669 / 0.96310…0.96310 |
| M | glitcher | 5 | 0.47777…0.48311 | 0.07300…0.07887 | 0.01311…0.01317 | 4.50000…4.50000 / -5.25000…-5.25000 | 1.12669…1.12669 / 0.96310…0.96310 |
| M | glitcher | 10 | 0.47777…0.48311 | 0.07300…0.07887 | 0.01311…0.01317 | 4.50000…4.50000 / -5.25000…-5.25000 | 1.12669…1.12669 / 0.96310…0.96310 |
| M | glitcher | 20 | 0.47777…0.48311 | 0.07300…0.07887 | 0.01311…0.01317 | 4.50000…4.50000 / -5.25000…-5.25000 | 1.12669…1.12669 / 0.96310…0.96310 |
| N | mixer | 1 | 0.46642…0.50325 | 0.11966…0.13491 | 0.03927…0.04561 | 3.00111…9.47641 | 1.09768…1.23532 |
| N | mixer | 5 | 0.44596…0.51774 | 0.11464…0.13910 | 0.03710…0.04577 | 0.05476…8.37015 | 1.00313…1.13601 |
| N | mixer | 10 | 0.43638…0.52741 | 0.11067…0.13867 | 0.03451…0.04554 | -0.10561…5.88338 | 0.99866…1.17162 |
| N | mixer | 20 | 0.40094…0.52350 | 0.09809…0.13671 | 0.02681…0.04402 | -1.02702…0.91254 | 0.99628…1.02111 |
| N | glitcher | 1 | 0.44743…0.52667 | 0.07005…0.08572 | 0.01256…0.01357 | 1.11604…6.23029 / -6.76604…-1.75244 | 1.05287…1.15848 / 0.94860…0.99020 |
| N | glitcher | 5 | 0.40960…0.54336 | 0.06687…0.09613 | 0.01164…0.01404 | -0.01949…8.54623 / -3.43369…0.06537 | 1.00160…1.21193 / 0.96679…1.00108 |
| N | glitcher | 10 | 0.38850…0.51932 | 0.06360…0.08963 | 0.01091…0.01355 | -0.58341…2.07603 / -1.95242…0.18951 | 0.99927…1.03181 / 0.97809…1.01009 |
| N | glitcher | 20 | 0.36402…0.52987 | 0.06249…0.09170 | 0.01089…0.01392 | -0.72231…1.41088 / -1.65125…0.57164 | 0.99289…1.01395 / 0.99369…1.01396 |

Próg |90°/s| przekroczyło na Mikserze odpowiednio 0/5/8/12 serii w M i 0/0/0/0 w N. Po 20 krokach na każdej karcie N ziarna dały 32 różne wyniki. W pojedynczej mutacji Broken RAM Ball (ziarno 27) gain zmienił się z 1,17 na 1,15, a obrót z 0,80903 na 0,62723°/pole. Maski XOR pozostały na 41486/174/110/80. Fizyczne wyjście 1080p60 i pomiar na Iris Xe wymagają dostępu do tych urządzeń.
