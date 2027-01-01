# Mapa kodu

„Nazwy” to przedrostki globalnych funkcji i zmiennych. Nowy moduł musi mieć własny, niezajęty.
Style mają zwykle podobną nazwę, ale numer CSS nie musi się zgadzać z numerem JS.

## Podstawa

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/00-ustawienia.js` | adres i hasło Arkusza (w repozytorium puste) | `ARKUSZ_` |
| `js/01-dane.js` | dane startowe | `D`, `BUK_START` |
| `js/02-narzedzia.js` | wspólne funkcje, `store`, ikony | `$ fmt zl esc dPL icn` |
| `js/12-synchronizacja.js` | kolejka i odczyt Arkusza, długie dane z Dysku, podgląd kopii | `arkusz duze` |
| `js/13-router.js` | `ROUTES`, `render()`, motyw | – |
| `js/14-szkice-formularzy.js` | niezapisany tekst przeżywa odświeżenie | – |
| `js/24-ustawienia.js` | okienko ⚙, **`SET_WERSJA`** | `set` |
| `js/37-skrypt-i-zdjecia.js` | wersja `Kod.gs`, sprzątanie zdjęć | `skrypt zdj` |
| `js/43-uklad.js`, `js/52-uklad-menu.js` | własna kolejność i nazwy, położenie menu | `uk`, `mu` |
| `js/61-motywy.js` | kolory motywów i tła | `mt` |
| `sw.js` | pamięć PWA i pobieranie nowych wersji | – |
| `apps-script/Kod.gs` | strona Google: Arkusz, Dysk, Kalendarz | – |

`cloud()` i stan WoT (`S`) są w `js/04`, a `refreshAll` w `js/05`.

## Elementy wspólne

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/11-pasek-dolny.js` | dolny pasek, pogoda, `snipToast` | `sb wx` |
| `js/19-skrzynka.js` | przesyłanie telefon ↔ komputer | `sk` |
| `js/20-kopia-zapasowa.js` | kopia na urządzenie i na Dysk, podgląd, przywracanie | `kopia` |
| `js/22-wyszukiwarka.js`, `js/36-szybko-dodaj.js` | szukanie, „kawa 12 zł” | `sz`, `sd` |
| `js/27-wykresy.js` | wykres liniowy SVG, PNG | `wy` |
| `js/31-odswiez.js` | przycisk „Odśwież” | `odswiez` |
| `js/32-pdf.js`, `js/33-strony-a4.js` | wydruk, podział na strony | `pdf`, `a4` |
| `js/34-zip.js`, `js/35-docx.js` | archiwa i eksport do Worda | `zip`, `ntDocx dx` |
| `js/38-ukryj-kwoty.js` | rozmycie kwot | `kw kasa` |
| `js/39-widzet.js` | tryb `?widzet=1` | `wz`* |
| `js/40-animacje-okien.js` | animacje okienek | `ok` |
| `js/49-czat-ai.js` | czat Gemini | `ai` |
| `js/50-skupienie.js` | licznik nauki | `fo` |

\* Przedrostek `wz` mają dwa moduły: widżet (`js/39`) i zakupy WoT (`js/41`). `ko` też jest dzielony: kopia (`js/20`) i kolekcjoner (`js/56`). `gk` podobnie: Google Kalendarz (`js/53`) i zasoby konta WoT (`js/44`). Sprawdź nazwę przed dodaniem.

## Strona główna i Kalendarz

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/03-strona-glowna-i-cv.js`, `js/26-pulpit.js` | powitanie, widżety, karty na dziś | `pStart`, `hd home` |
| `js/25-kalendarz.js` | miesiąc z całej strony | `kal` |
| `js/53-google-kalendarz.js` | wydarzenia Google | `gk` |

## Daily

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/16-pieniadze.js` | karty paneli, Zakłady | `bk` |
| `js/17-finanse.js` | dwa konta, wydatki, stałe opłaty, skarbonki | `fin FIN` |
| `js/08-posiadowki.js` | rozliczanie posiadówek, wpisy w Finansach (`px-…`) | `px` |
| `js/58-finanse-wyjazdy.js` | wydatki z wyjazdów | `finWy` |
| `js/15-subskrypcje.js` | subskrypcje i odnowienia | `sub sb SUB` |
| `js/54-zakupy.js` | listy zakupowe | `zk` |
| `js/18-cv.js` | CV z eksportem do PDF | `cv` |

## Studia

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/05-todo.js`, `js/65-todo-google.js` | zadania, wysyłka do Kalendarza Google | `td`, `tg` |
| `js/06-notatki.js` | edytor, foldery, kosz | `nt N` |
| `js/48-notatki-word.js`, `js/53-notatki-rownania.js` | polecenia jak w Wordzie, wzory | `nt`, `eq` |
| `js/30-zdjecia-notatek.js` | zdjęcia na Dysku | `ntz ntImg` |
| `js/63-notatki-rysunek.js` | szkicownik pod tablet graficzny | `rys` |
| `js/09-kalkulatory.js` | kalkulatory, `pPraca()`, wyniki mieszanek | `mx mma` |
| `kalkulatory/masa.html` | samodzielny kalkulator MASA Web | osobna strona |
| `js/10-dyski.js` | linki do dysków | `dk` |
| `js/51-praca-pliki.js`, `js/60-praca-teczki.js` | pliki i teczki projektów | `pf`, `pt` |

## Gry

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/04-world-of-tanks.js` | lista zakładek, przepustka, obligacje, magazyn, expienie, kalkulator MOE | `wot S` |
| `js/41-wot-zakupy.js` | plan zakupów | `wz` |
| `js/42-wot-garaz.js` | garaż z Wargaming API | `ga` |
| `js/44-wot-zasoby.js` | kredyty, złoto, wolne XP | `gk GK` |
| `js/45-wot-tryby.js` | tryby i wydarzenia | `ty` |
| `js/56-wot-kolekcjoner.js` | czołgi, których brakuje | `kol` |
| `js/59-wot-moe.js` | lista czołgów do MOE | `moe` |
| `js/62-wot-magazyn-zrzut.js` | magazyn ze zrzutów (Gemini) | `mz` |
| `js/64-wot-wydatki.js`, `js/66-wot-wydatki-zrzut.js` | wydatki w zł, też ze zrzutów | `pk`, `pz` |

## Inne

| Plik | Co robi | Nazwy |
|---|---|---|
| `js/07-silownia.js` | plany, treningi, waga, zakupy | `tr pl gym` |
| `js/28-postepy.js` | rekordy i 1RM | `pg` |
| `js/67-silownia-statystyki.js` | serie na partię, objętość, progres, kalendarz | `sst` |
| `js/57-silownia-plany-io.js` | eksport i import planów | `pli` |
