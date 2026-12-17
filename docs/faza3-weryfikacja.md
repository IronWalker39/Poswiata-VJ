# K-022 · Weryfikacja toru modułów przed fazą 3

14 grudnia 2026 · Codex · PROPOZYCJA dla Irona · odniesienia do `v0.4-scene-bar` (`51b04e9`)

**Zachować trzy trasy i dodać włączniki wewnątrz każdej z nich.** Tak przewiduje wariant awaryjny w [wytycznych, pkt 4](faza3-wytyczne.md). Same włączniki na grafie szeregowym nie odtwarzają historycznego powrotu Miksera. Utrata informacji o trasie zmienia też działanie trybów mieszania Glitchera. Można wyrównać obie różnice dodatkowymi regułami, ale wówczas tor i tak musi znać bazową trasę.

## 1. Próba bit w bit

Chrome 159.0.8154.58, Windows, AMD Radeon RX 9070 XT, ANGLE Direct3D11, WebGL2, `file://`, osobny profil. Próba tymczasowa bez zmian w aplikacji ani śledzonych testach. Na każdą stronę pary ładowałem świeży dokument. Porównałem pełny ślad WebGL, liczbę przebiegów i SHA-256 próbek pikseli RGBA 960 × 540. Na serię przypada 120 pól i 20 odczytów (1–8 i co 10 do 120). Stan nastaw i porównanie obrazów to osobne kryteria. Wyniki poniżej dotyczą obrazów i śladów.

| Porównanie | Zgodny ślad | Identyczne wszystkie próbki |
|---|---:|---:|
| Mikser, przypadki inne niż próba `legacy` | 168/168 | 168/168 |
| Mikser, `legacy`, profil Cyfrowy | 6/6 | 6/6 |
| Mikser, `legacy`, PAL / NTSC / VHS | 0/18 | 0/18 |
| Glitcher, podmiana grafu przy zachowaniu trybu mieszania | 64/64 | 64/64 |
| **Razem reprezentatywna część macierzy** | **238/256** | **238/256** |
| Dodatkowo Glitcher, Odejmowanie, zmiana również nazwy trasy na `serial` | 0/8 | 0/8 |

Liczba przebiegów była identyczna we wszystkich 264 parach. To za mało, żeby potwierdzić zgodność obrazu.

**Jak powtórzyć eksperyment.** Użyć `capture` z `tests/szkielet.cjs` 26–130 i obserwatora `tests/slad-webgl.cjs` 5–41. Bazą obu stron jest wydanie 0.4. Na drugiej stronie pary tylko na czas próby:

1. Zachować trasę interfejsu. W miejscu wyboru planu (`patch.js` 627–643) wybrać `PoswiataGraph.select("serial", tap, matte)`. Przed renderem przekazać płytką kopię mapy modułów ze zmienionym `enabled: false` dla `rackA/B/Program` przy Mikserze, a przy Glitcherze dla `kanalA/B` i `petla`. Zachować ID i obiekty efektów oraz wszystkie pozostałe wejścia.
2. Przejść kombinacje RGBA16F i RGBA8 × Cyfrowy, PAL, NTSC, VHS × (Mikser z trzema punktami powrotu oraz Glitcher). W każdej z 32 grup użyć `mix:mix-strobe`, `fx:mx1`, `fx:comet`, `legacy`, `old:v2`, `live`, `gesture:chain`, `gesture:mixer-mutate`. W `legacy` i `old:v2` sam test pomija ustawienie punktu z grupy (wiersze 78–82). Osiemnaście różnic `legacy` to sześć kombinacji profilu i formatu po trzy powtórzenia.
3. Dodatkowo na obu stronach wybrać `fx:clean` i `blend="subtract"`. Porównać Glitcher z układem Glitchera na trasie nazwanej już `serial`. Tu oprócz planu zmienia się wejście do warunku w `patch.js` 634. Powtórzyć dla czterech profili i obu formatów.

### Co powoduje różnicę

- **Powrót Miksera.** W `graph.js` 68, 90–103 wybór `legacy` zależy od obecności racka w grafie. Mikser pobiera obraz po profilu, a szereg bezpośrednio po Pętli. Bypass racka pozostawia go na liście węzłów. W PAL RGBA16F już w pierwszym polu zapis do tekstury nr 10 czytał odpowiednio teksturę 12 lub 11. Pierwsze różne piksele w polu 2, początek SHA-256 `5c287f88c638` wobec `41f52909ddec`. Różniło się 19/20 próbek w każdej z 18 par. Przy profilu Cyfrowym moduł przekazuje wejście bez przebiegu (`engine.js` 650–654). Diagnostyczne przestawienie **tylko** planu Mikser + legacy na punkt `output` przywróciło zgodność 18/18.
- **Odejmowanie.** W `patch.js` 634 trasa `glitch` wybiera operator, inne trasy przekazują 0. Również widoczność pola Tryb zależy od nazwy trasy (`mixer.js` 32–40). Przy zmianie nazwy na `serial` przebieg 20 dostał 0 zamiast 8. Różne już pole 1 PAL RGBA16F, `14d1cf2b0839` wobec `5c16cf5ca23b`. Różne 20/20 próbek w każdej z ośmiu par. Pozostawienie logicznej trasy `glitch` przy szeregowym planie przywróciło zgodność 8/8.
- **Maska i wejścia pomocnicze.** Nie wykryłem różnic w `live` z maską A, powrotem Programu i `copy-a` ani w `mx1` z wipe i kluczowaniem. W `graph.js` 74–96 źródła i maska pozostają podłączone. Wyłączony proc amp przekazuje wyjście racka bez zmiany tekstury (`engine.js` 676–691). To wyjaśnia zgodność przy podmianie samego grafu.

## 2. Proponowane reguły dla wykonawcy

**Trasa i zapis.** Zachować `route: mixer | glitch | serial` jako bazę i istniejące flagi `modules[id].enabled`. Wyświetlać np. „Własny · Mikser” po wyłączeniu modułu w trasie. Samo `custom` gubi informację potrzebną do powrotu i mieszania. Moduły spoza wybranej trasy oznaczyć „poza trasą”. Wybór gotowej trasy włącza komplet jej modułów. Pełna scena odtwarza zapisane flagi. Obecny walidator odrzuca `custom` i brak `enabled` w dostarczonym module. Brak całego modułu ma już wartość domyślną (`scene.js` 197–215, `modules.js` 83, 97–101). Przy migracji dopisać domyślne `true` tylko dla brakującego pola. Nie zamieniać jawnego `false` na `true`.

**Sterowanie.** `scene.set("mikser","enabled",false)` zgłasza błąd. Dwa wywołania `set` wewnątrz `batch` dały dwa powiadomienia. Dodać do sceny operację zatwierdzającą trasę i sprawdzone flagi razem z pojedynczą publikacją (`scene.js` 60–92). Zmianę trasy przekazać także widokom w `mixer.js` 32–40 i `analog.js` 110–122. Wskaźnik zmiany obejmuje flagi już dziś (`scene-bar.js` 27–42).

**Panele i gesty.** W próbie z ośmioma wyłączonymi modułami Losuj, Mutuj i ich cofnięcia zachowały flagi. Przywołanie modułu Glitchera z włączonymi rackami włączyło wszystkie trzy. Dla obu paneli v3 przy odczycie zachować bieżące flagi modułów jak dla Miksera (`scene.js` 151–177). Zachować osobne przełączniki efektów. Zachować historyczny wyjątek dla importu Glitchera v2, który przywraca trasę (`patch.js` 595–597). Inaczej stare pliki zmienią obraz. Sprawdzić również Losuj wartości i cofanie pełnego przywołania.

**Pamięć.** Zachować ostatni zapis pętli. W scenie Poświata z dzielnikiem 4 wyłączyłem Pętlę w polach 5–9, zmieniłem fader z A na B i włączyłem ją w polu 10. W obu formatach przebieg 23 wystąpił w polach 1–4 i 10–12. Zapisy tylko w 4 i 12, bez zwolnienia, alokacji ani czyszczenia. Po ręcznym czyszczeniu kontrolnym w polu 9 to samo pole 9 miało identyczny obraz, a pole 10 różniło się od próby z zachowaną pamięcią (RGBA16F `faef1915e5e3` wobec `1a960a675393`, RGBA8 `33759b13d023` wobec `623026e09bcc`). Zachować rytm numeru pola, jawne czyszczenie i brak zapisu przy bypassie (`engine.js` 682–714). Wyłączyć wybór punktu powrotu także poza trasą. Nie zerować zegara sygnału. Przy nieaktywnej pętli nie jest wywoływane `readLoop`, więc faza CV po powrocie korzysta z limitu 0,25 s (`analog.js` 213–225).

## 3. Pasek, graf i odbiór

- **Miejsce.** Zachować obszar obecnego wyboru nad obrazem (`index.html` 233–245). Przy wysokości okna 900 px zmierzyłem szerokości monitora 288, 358, 728, 310, 424 i 605 px dla okien odpowiednio 320, 390, 760, 761, 1024 i 1440 px. Przy 761 px wracają dwie kolumny (`style.css` 9–12, 32, 136–137). Układ zmieniać według szerokości monitora, np. poniżej 540 px lista, powyżej dwie gałęzie i wspólny odcinek w następnym wierszu. Sprawdzić szczególnie 760/761. Oddzielić przycisk edycji od przełącznika, zapewnić opis „wył.” i nazwę dla czytnika. Dla Miksera „tylko A”. Wejście do edycji ma pokazać i ustawić fokus na właściwej sekcji, też na telefonie.
- **Tor wyjściowy.** Zostawić przełącznik „Obróbka wyjścia” z informacją o działającym zegarze, np. „wył. · NTSC 59,94 pól/s”. Zegar zależy od profilu także po obejściu przebiegu 22 (`mixer.js` 586–596). Dla Cyfrowego zaznaczyć „bez obróbki”. Przy wyłączonym profilu punkt `output` i Powrót Programu mają pobierać faktyczny końcowy obraz.
- **2D.** Dostępny tylko Mikser. Po wyłączeniu rysować samo A, pominąć maskę, B, lokalny glitch i linie. Inne przełączniki pozostawić niedostępne z opisem wymagania WebGL2. Pasek musi działać poza ukrywanym `#route-label` i bez `patch` (`mixer.js` 55–78, 605–630).
- **Przygotowanie pod patchbay.** Przenieść wymóg opóźnienia na gniazda wejściowe `program` i `powrot`. Zachować kontrolę zgodności z `edge.delay` i odrzucanie cykli bez opóźnienia (`graph.js` 26–35, 38–55, 112–129). Rozdzielić typ klatki CPU od tekstury GPU na połączeniu A → kopia B. Powrót Programu ma klatkę CPU równą `null`, bez odczytu GPU do CPU (`engine.js` 609–618). Samo dodanie `delayed` nie zapewni osobnego bufora na krawędź. Dziś są wspólny powrót Programu i jedna historia pętli.
- **Odbiór po akceptacji.** Przestawić bazę `tests/szkielet.cjs` 7–8 z `6e2b53e` na wydanie `51b04e9`, odtworzyć bazę, porównać wszystkie 3024 przypadki z domyślnymi włącznikami oraz dodać osobne próby ośmiu obejść. Rozszerzyć `tests/scena.cjs` 165–246 o piksele względem wejścia bypassu, pamięć po wznowieniu i walidację połączeń CPU. Pusty rack i profil Cyfrowy już mają zero własnych przebiegów. Dla nich oczekiwać braku dodatkowej pracy. Pełna macierz względem 0.4, UI przełączników i wydajność gotowej implementacji pozostają do sprawdzenia po decyzji Irona.
