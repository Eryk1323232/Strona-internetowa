# Orbita — prywatna strona Eryka

Do v138 strona nazywała się „Pracownia”. Foldery na Dysku Google („Pracownia – …”), pamięć `pracownia-…` i znacznik kopii zapasowej zostają pod starą nazwą, bo kod szuka po nich danych.

Strona do codziennego użytku: studia (To-Do, notatki, kalkulatory, dyski), World of Tanks i sprawy prywatne (pieniądze, listy zakupowe, siłownia, posiadówki).
Czysty HTML + CSS + JavaScript — bez instalowania czegokolwiek i bez „budowania”.

## Jak uruchomić

- **Na komputerze:** otwórz `index.html` dwuklikiem w przeglądarce.
- **Na GitHub Pages (jeden link):**
  1. Wrzuć zawartość tego folderu do repozytorium (tak, żeby `index.html` był w głównym katalogu).
  2. W repozytorium: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, gałąź `main`, folder `/ (root)` → **Save**.
  3. Po minucie strona będzie pod adresem `https://<twoja-nazwa>.github.io/<nazwa-repozytorium>/`.

## Gdzie co jest

```
index.html              szkielet: menu, górny pasek, lista plików css/js (kolejność ma znaczenie)
css/                    wygląd; kolory i rama strony: css/23-wyglad-pillio.css
js/                     podstrony i funkcje; pełna lista: docs/mapa-kodu.md
kalkulatory/masa.html   kalkulator MASA Web (zmieniony tylko wygląd, obliczenia jak w oryginale)
apps-script/Kod.gs      kod do wklejenia w Arkusz Google → Rozszerzenia → Apps Script
kontrakt-danych.md      zakładki i kolumny w Arkuszu
sw.js                   działanie jako aplikacja i bez internetu
AGENTS.md, .agents/     zasady i umiejętności dla agenta AI (Google Antigravity)
docs/                   mapa kodu i stan projektu
narzedzia/sprawdz.mjs   kontrola przed wdrożeniem: node narzedzia/sprawdz.mjs
```

Każdy plik ma na górze opis, co zawiera i jak go zmieniać.

## Najczęstsze zmiany

- **Po każdej zmianie:** podbij `SET_WERSJA` w `js/24-ustawienia.js`, inaczej strona może długo pokazywać starą wersję.
- **Kolor akcentu / tła:** `css/23-wyglad-pillio.css` → zmienne `--accent`, `--bg`, `--mark` itd.; gotowe motywy: `js/61-motywy.js`.
- **Nowa podstrona:** opis krok po kroku na górze `js/13-router.js` (link w `index.html`, wpis w `ROUTES`, funkcja `pNazwa()`).
- **Nowa pozycja w menu:** `index.html`, sekcja `<nav>`.
- **Domyślne dane (np. plan treningowy na start):** `js/01-dane.js`.

## Ważne: gdzie zapisują się dane

W Twoim **Arkuszu Google** przez Google Apps Script (`apps-script/Kod.gs`). Adres Web App i hasło wpisujesz
na stronie w ⚙ → Synchronizacja, osobno na każdym urządzeniu. Nie wpisuj ich do plików, bo repozytorium jest publiczne.
Bez połączenia dane zapisują się tylko w przeglądarce (localStorage).

Jak działa zapis do Arkusza (`js/12-synchronizacja.js`):
- każda zmiana trafia do kolejki w przeglądarce i w ciągu ~1 s leci w tle do Arkusza,
- bez internetu zmiany czekają w kolejce i wysyłają się same, gdy sieć wróci,
- co 30 s i po powrocie do karty strona pobiera dane z Arkusza (zmiany z telefonu widać na laptopie),
- w Arkuszu każda kolekcja to osobna karta (waga, todo, exp, notatki…); można je przeglądać i poprawiać ręcznie,
- jedna komórka mieści max 50 000 znaków, więc długie notatki i tabele (ponad 45 000) skrypt zapisuje w plikach na Dysku („Orbita – Duże dane”), a w komórce zostaje odnośnik,
- raz dziennie cała baza zapisuje się spakowana na Dysku („Orbita – Kopie”): 14 ostatnich dni i 6 wcześniejszych miesięcy.
