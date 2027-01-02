# Stan projektu

Stan na 2.01.2027, wersja v154. Dopisuj tu ważne decyzje, a pomysły usuwaj po zrobieniu.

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
- Repozytorium jest publiczne: żadnych haseł ani prywatnych danych w kodzie (także w `js/01`). Hasło do danych ma min. 16 znaków, ustawia je js/37.
- CSP w `index.html`: wbudowane `<script>` działają tylko, gdy ich skrót jest na liście (pilnuje tego `sprawdz.mjs`). Bez `eval`, `new Function` i atrybutów `onclick`.

## Usunięte celowo (nie przywracaj)

- import zakładów z Excela i dane startowe z Excela (v154; są w Arkuszu)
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
