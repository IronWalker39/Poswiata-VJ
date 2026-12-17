# Tor modułów · K-022

## Stan i wykonanie

W `graph.js` funkcja `definition` tworzy ten sam szereg dla wszystkich układów. Wyłącznie punkt powrotu oraz wybór maski wpływają na klucz planu. `layouts` określa wyłączone moduły. `scene.js` wyprowadza nazwę układu z ośmiu flag. Zmiana układu zatwierdza je razem. Przy wczytywaniu pełnej sceny v3 nazwa gotowego układu odtwarza jego flagi, również dla scen sprzed fazy 3. W `custom` decydują zapisane flagi. Bez pola `enabled` moduł domyślnie działa. Panel pozostawia bieżące flagi, również gdy w jego pliku są inne.

W `engine.js` obejście przekazuje teksturę z gniazda wskazanego przez kontrakt. Pominięta Pętla nie pobiera ani nie nadpisuje historii. Po włączeniu obowiązuje ten sam numer pola i dzielnik. Powrót z `output` oraz wejście Powrót Program używają wyjścia modułu profilu także wtedy, gdy moduł przekazuje wejście bez obróbki.

## Ograniczenia przed patchbayem

- Oba źródła korzystają z jednego powrotu Programu. Kompilator odrzuca dwa różne źródła tej zwłoki. Silnik kopiuje poprzedni obraz przed nadpisaniem tekstur, jeśli źródło go potrzebuje.
- Istnieje jeden bufor historii Pętli z własnym dzielnikiem. Dla niezależnych połączeń zwrotnych trzeba przydzielać bufor i rytm zapisu na krawędź oraz określić czas życia bufora przy przepinaniu.
- Flaga `delayed` należy do kontraktu gniazda. Kompilator weryfikuje ją względem `edge.delay` i odrzuca cykle bez zwłoki. Obsługa tych dwóch znanych powrotów w silniku pozostaje wyspecjalizowana.
- `zrodloA.frame → zrodloB.copy` przenosi klatkę CPU. Dla źródła Program ma wartość `null`. Tekstura obrazu nie przechowuje już klatki CPU. Aplikacja nie odczytuje obrazu z GPU do CPU w celu skopiowania A.

## Próby

`node tests/tor-modulow.cjs` sprawdza flagi, zapis, gesty, nawigację oraz 2D. `node tests/obejscia.cjs` porównuje zwykłe obejścia z niezależnym zastąpieniem danego węzła przekazaniem wejścia, bez wykorzystywania flagi obejścia. Dodatkowo porównuje gotowe układy z ręcznym ustawieniem przełączników oraz rozróżnia zachowaną i wyczyszczoną pamięć po pauzie Pętli. Próba odniesienia do wydania 0.4 jest osobna i wymaga historii Git. Polecenia zawiera [README](../README.md).
