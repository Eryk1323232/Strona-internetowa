# Stan projektu

Stan na 1.01.2027, wersja v153. Dopisuj tu ważne decyzje, a pomysły usuwaj po zrobieniu.

## Podstrony

| Dział | Podstrony |
|---|---|
| (góra menu) | Strona główna, Kalendarz |
| Daily | Pieniądze (okienka: Finanse, Zakłady, Subskrypcje, Posiadówki), Listy zakupowe, CV |
| Studia | To-Do, Notatki, Kalkulatory, Dyski, Praca |
| Gry | World of Tanks |
| Inne | Siłownia |

Na każdej stronie są też: wyszukiwarka z szybkim dodawaniem (Ctrl+K), skrzynka telefon ↔ komputer, kopia zapasowa, licznik skupienia, czat z Gemini i ustawienia.

## Decyzje

- Strona zostaje aplikacją PWA. Osobną aplikację na Androida Eryk na razie odrzucił.
- Rozwiązania mają być darmowe.
- To-Do: tylko własne listy, bez widoków wbudowanych jak w Microsoft To Do.
- Strona główna i okienka: styl „Pillio” (jasna lawenda, białe zaokrąglone karty, menu boczne). Na telefonie Eryk woli ciemne i czarne motywy.
- Subskrypcje: obecny wygląd się podoba, bez przeróbek.
- `kalkulatory/masa.html`: zmieniony był tylko wygląd. Obliczeń nie ruszaj bez wyraźnej prośby i porównania wyników przed i po.
- Gemini na stronie działa na darmowym kluczu wpisanym w przeglądarce.
- Dysk Google Eryka jest mały: długie dane nadpisują ten sam plik, kopie są spakowane i mają limit sztuk, statystyki liczą się w przeglądarce.

## Usunięte celowo (nie przywracaj)

- podstrona Gry z grą Kulki i podstrona Pozostałe (v153; Posiadówki są w Pieniądzach)
- WoT: zakładka „Wykresy” i dni premium (liczyły źle, API nie podaje obecnego WoT Premium), poziom XI w obligacjach
- podstrona Farming Simulator
- starsze wyglądy: kremowy i czarny „Skyline”

## Znane nieścisłości

- Część komentarzy wspomina rzeczy, których już nie ma (np. `js/21`, Farming Simulator w `js/04`, czcionki w `css/01`). Prawdę mówi kod.

## Pomysły (nieuzgodnione, nie rób bez prośby)

- strona przedmiotu, fiszki, zeszyt zadań i kalkulator belek na nowy semestr (matematyka, mechanika)
- kosz na 30 dni dla teczek, tabel, finansów i treningów
- krótsza animacja startowa
