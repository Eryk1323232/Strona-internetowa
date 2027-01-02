/* ════════════════════════════════════════════════════════════════════════
   PRACOWNIA — zapis danych strony w Arkuszu Google (Google Apps Script)
   ════════════════════════════════════════════════════════════════════════
   Wklej CAŁY ten plik do: Arkusz Google → Rozszerzenia → Apps Script.
   Zmień KLUCZ na własne hasło (to samo wpisz w js/00-ustawienia.js).
   Potem: Wdróż → Nowe wdrożenie → Aplikacja internetowa
          (Wykonuj jako: Ja, Kto ma dostęp: Każdy) → skopiuj adres /exec.

   Jak wyglądają dane w arkuszu:
   • każda kolekcja strony = osobna karta (np. „waga”, „todo”, „exp”, „notatki”),
   • wiersz = jeden wpis, kolumna A = id, kolumna B = kiedy zmieniono,
     dalej pola wpisu (np. d = data, v = waga),
   • listy i obiekty (np. ćwiczenia w planie) są w komórce jako „json:[…]”.
   Możesz dane przeglądać i poprawiać ręcznie — strona pobierze zmiany
   w ciągu ~30 s. Nie zmieniaj tylko nazw kart i nagłówków w wierszu 1.

   SKRZYNKA (ikonka w prawym górnym rogu strony) — przesyłanie plików i tekstu
   między telefonem a komputerem. Pliki NIE trafiają do Arkusza, tylko do folderu
   „Pracownia – Skrzynka” na Twoim Dysku Google; po 7 dniach same idą do kosza.
   ZDJĘCIA z Notatek i Wyników trafiają do folderu „Pracownia – Zdjęcia notatek” (bez usuwania).
   Najwygodniej: na stronie ⚙ → Synchronizacja → „Kopiuj nowy Kod.gs” (wstawia od razu Twoje hasło).
   Po wklejeniu nowej wersji tego pliku: Wdróż → Zarządzaj wdrożeniami → ołówek →
   Wersja: Nowa wersja → Wdróż, i zgódź się na dostęp do Dysku (Google zapyta raz).

   DŁUGIE DANE — od wersji 5. Tekst dłuższy niż KOMORKA_MAX (długa notatka, duża tabela z Pracy) leży w pliku
   w folderze „Orbita – Duże dane”, a w komórce zostaje tylko odnośnik: plik:<id pliku>:<skrót>:<długość>.
   KOPIE — od wersji 5. Raz dziennie, przy pierwszym otwarciu strony, cała baza zapisuje się jako spakowany
   plik w folderze „Orbita – Kopie”. Zostaje ostatnie 14 dni i po jednej kopii z 6 poprzednich miesięcy.

   GOOGLE KALENDARZ (zakładka Kalendarz i widżet na stronie głównej) — od wersji 4.
   Wydarzenia dodane na stronie trafiają od razu do Twojego głównego Kalendarza Google
   (z przypomnieniem na telefon, jeśli je wybierzesz), a wydarzenia z Kalendarza Google
   widać na stronie. Po wklejeniu tej wersji Google raz zapyta o dostęp do Kalendarza —
   jeśli nie zapyta przy wdrażaniu: wybierz u góry funkcję „test” → Uruchom → Zezwól.
   ════════════════════════════════════════════════════════════════════════ */

const WERSJA_SKRYPTU = 6;              // strona sprawdza ten numer (⚙ → Synchronizacja) — nie zmieniaj
const KLUCZ = 'zmien-mnie';            // ← TU wpisz swoje hasło (min. 16 znaków; „Kopiuj nowy Kod.gs” na stronie wstawia je samo)
const SKRZYNKA_FOLDER = 'Pracownia – Skrzynka';   // folder na Dysku Google
const KOMORKA_MAX = 45000;              // dłuższy tekst nie mieści się w komórce (limit Google: 50 000), więc idzie do pliku na Dysku
const FOLDER_DUZE = 'Orbita – Duże dane';          // pliki z długimi notatkami i tabelami; nie usuwaj ich ręcznie
const FOLDER_KOPIE = 'Orbita – Kopie';             // automatyczne kopie całej bazy (spakowane)
const SKRZYNKA_DNI = 7;                            // po ilu dniach pliki ze skrzynki idą do kosza

/* ——— strona pobiera dane (GET) ———
   w=5     strona umie czytać odnośniki do plików (starsza dostaje pełną treść)
   od=…    znacznik ostatnio pobranego stanu; gdy nic się nie zmieniło, odpowiedź to samo { bezZmian: true } */
function doGet(e) {
  const p = (e && e.parameter) || {}, dod = { wer: WERSJA_SKRYPTU };
  /* skrzynka: ?akcja=lista | pobierz&id=… | usun&id=… | wyczysc | wyslij&tekst=… */
  if (p.akcja) return odpowiedz(() => { sprawdzKlucz(p.klucz); return skrzynka(p.akcja, p); });
  return odpowiedz(() => {
    sprawdzKlucz(p.klucz);
    if (p.ops) {   /* zapis przez GET (?ops=[…]) — gdy przeglądarka nie przepuszcza POST */
      const ops = JSON.parse(p.ops);
      dod.odrzucone = zapiszOperacje(ops); dod.zapisano = ops.length;
    }
    dod.stempel = stempel();              // przed odczytem: zmiana w trakcie najwyżej pobierze się drugi raz
    if (!p.ops && p.od && dod.stempel && p.od === dod.stempel) { dod.bezZmian = true; return null; }
    return wszystkieDane(+p.w >= 5);
  }, dod);
}

/* ——— strona wysyła zmiany (POST): {klucz, ops:[{op:'set'|'update'|'delete', c:'kolekcja', id, d:{…}}]} ——— */
function doPost(e) {
  const dod = { wer: WERSJA_SKRYPTU };
  return odpowiedz(() => {
    const body = JSON.parse(e.postData.contents);
    sprawdzKlucz(body.klucz);
    if (body.akcja) return skrzynka(body.akcja, body);   /* skrzynka: wysłanie pliku (base64) albo tekstu */
    const przed = body.od ? stempel() : '';
    dod.odrzucone = zapiszOperacje(body.ops || []);
    dod.stempel = stempel();
    /* od = stan, który strona już ma. Gdy między nim a tym zapisem nic innego się nie zmieniło, wystarczy potwierdzenie (od wersji 6) */
    if (przed && przed === body.od && !dod.odrzucone.length && +dod.stempel.split('_')[1] === +przed.split('_')[1] + 1) { dod.przyjete = true; return null; }
    return wszystkieDane(+body.w >= 5);   // w odpowiedzi aktualny stan — strona od razu go ma
  }, dod);
}

function odpowiedz(fn, dodatki) {
  let wynik;
  try { wynik = { ok: true, dane: fn() }; if (dodatki) Object.assign(wynik, dodatki); }
  catch (err) { wynik = { ok: false, blad: String(err && err.message || err) }; }
  return ContentService.createTextOutput(JSON.stringify(wynik)).setMimeType(ContentService.MimeType.JSON);
}
/* znacznik stanu: kiedy zmieniono Arkusz (także ręcznie) + licznik zapisów tego skryptu */
function stempel() {
  try { return DriveApp.getFileById(SpreadsheetApp.getActive().getId()).getLastUpdated().getTime() + '_' + (PropertiesService.getScriptProperties().getProperty('zm') || 0); }
  catch (e) { return ''; }
}

function sprawdzKlucz(k) {
  if (!KLUCZ || KLUCZ === 'zmien-mnie') throw new Error('Ustaw własny KLUCZ w Kod.gs i wdróż ponownie.');
  if (k !== KLUCZ) throw new Error('Złe hasło (KLUCZ).');
}

/* ——— zamiana wartości: strona ↔ komórka ——— */
function doKomorki(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return 'json:' + JSON.stringify(v);
  return v;                               // liczba, tekst, prawda/fałsz
}
function zKomorki(v, odnosniki) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  if (typeof v !== 'string') return v;
  const f = odnosnik(v);
  if (f) {
    if (odnosniki) return { $plik: f.id, s: f.s, n: f.n };
    try { v = trescPliku(f.id); } catch (e) { if (!/Nie ma takiego pliku/.test(e.message)) throw e; return v; }
  }
  if (v.indexOf('json:') === 0) { try { return JSON.parse(v.slice(5)); } catch (e) { return v; } }
  return v;
}

/* ——— DŁUGIE DANE: pliki na Dysku, w komórce odnośnik „plik:<id>:<skrót>:<długość>” ——— */
function odnosnik(v) {
  const m = typeof v === 'string' && v.length < 200 && /^plik:([\w-]{10,}):([0-9a-z]+):(\d+)$/.exec(v);
  return m ? { id: m[1], s: m[2], n: +m[3] } : null;
}
/* skrót treści — ta sama funkcja jest na stronie (js/12), dzięki temu strona nie pobiera tego, co sama wysłała */
function skrot(t) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
function folder(nazwa) {
  const it = DriveApp.getFoldersByName(nazwa);
  while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) return f; }
  return DriveApp.createFolder(nazwa);
}
function plikZFolderu(id, nazwa) {        // tylko pliki z naszego folderu, żadne inne z Dysku
  let x; try { x = DriveApp.getFileById(String(id)); } catch (e) { throw new Error('Nie ma takiego pliku na Dysku'); }
  const r = x.getParents();
  if (x.isTrashed() || !r.hasNext() || r.next().getName() !== nazwa) throw new Error('Nie ma takiego pliku na Dysku');
  return x;
}
const trescPliku = id => plikZFolderu(id, FOLDER_DUZE).getBlob().getDataAsString('UTF-8');
/* zapis długiej wartości: ten sam plik jest nadpisywany, żeby na Dysku nie przybywało śmieci */
function doPliku(tekst, staraKomorka, nazwa) {
  const st = odnosnik(staraKomorka), s = skrot(tekst);
  if (st && st.s === s) return staraKomorka;
  let plik = null;
  if (st) { try { plik = plikZFolderu(st.id, FOLDER_DUZE); plik.setContent(tekst); } catch (e) { plik = null; } }
  if (!plik) plik = folder(FOLDER_DUZE).createFile(nazwa, tekst, 'text/plain');
  return 'plik:' + plik.getId() + ':' + s + ':' + tekst.length;
}

/* ——— odczyt wszystkich kart z nagłówkiem „id” w A1 ——— */
function wszystkieDane(odnosniki) {
  const wynik = {};
  SpreadsheetApp.getActive().getSheets().forEach(sh => {
    const w = sh.getDataRange().getValues(), nag = w[0];
    if (nag[0] !== 'id') return;
    wynik[sh.getName()] = w.slice(1).filter(r => r[0] !== '').map(r => {
      const d = {};
      for (let j = 2; j < nag.length; j++) if (nag[j] !== '' && r[j] !== '') d[nag[j]] = zKomorki(r[j], odnosniki);
      return { id: String(r[0]), data: d };
    });
  });
  return wynik;
}

/* ——— zapis paczki zmian ———
   Każda karta jest czytana raz, a zapisywane są tylko zmienione wiersze. Nic nie jest czyszczone przed zapisem:
   najpierw wpisują się nowe dane, dopiero potem znikają nadmiarowe wiersze. Zła zmiana (np. brak miejsca na Dysku)
   nie zatrzymuje pozostałych. Zwraca odrzucone: [{ i: numer w paczce, blad }] */
function zapiszOperacje(ops, bezKopii) {
  const blokada = LockService.getScriptLock();
  blokada.waitLock(30000);                // dwa urządzenia naraz nie nadpiszą sobie danych
  try {
    if (!bezKopii && ops.filter(o => o.op === 'delete').length >= 25) kopiaPrzedUsunieciem();
    const ss = SpreadsheetApp.getActive(), karty = {}, odrzucone = [], doKosza = {};
    const karta = c => {
      if (karty[c]) return karty[c];
      if (!/^[A-Za-z0-9_\-]{1,60}$/.test(c)) throw new Error('Zła nazwa kolekcji: ' + c);
      let sh = ss.getSheetByName(c);
      if (!sh) { sh = ss.insertSheet(c); sh.getRange(1, 1, 1, 2).setValues([['id', '_zmieniono']]); sh.setFrozenRows(1); }
      const w = sh.getDataRange().getValues(), mapa = new Map();
      if (w[0][0] !== 'id' && w.some(r => r.some(v => v !== ''))) throw new Error('Karta „' + c + '” ma zmieniony nagłówek (w A1 powinno być id).');
      const nag = w[0][0] === 'id' ? w[0].map(String) : ['id', '_zmieniono'];
      const wiersze = w[0][0] === 'id' ? w.slice(1) : [];
      wiersze.forEach(r => { if (r[0] !== '') mapa.set(String(r[0]), r); });
      /* całość: trzeba przepisać wszystkie wiersze (coś usunięto albo w karcie są puste lub zdublowane wiersze) */
      return (karty[c] = { sh, nag, mapa, bylo: w.length, calosc: mapa.size !== wiersze.length || w[0][0] !== 'id', nowyNag: w[0][0] !== 'id', zm: new Set() });
    };
    const pliki = r => (r || []).map(odnosnik).filter(Boolean).map(f => f.id);
    const teraz = new Date();
    ops.forEach((o, i) => {
      try {
        const k = karta(String(o.c)), id = String(o.id), stary = k.mapa.get(id);
        if (o.op === 'delete') { if (stary) { pliki(stary).forEach(f => { doKosza[f] = 1; }); k.mapa.delete(id); k.zm.delete(id); k.calosc = true; } return; }
        const d = o.d || {}, obiekt = {}, bylo = {};
        if (stary) k.nag.forEach((h, j) => { if (j >= 2 && stary[j] !== undefined && stary[j] !== '') bylo[h] = stary[j]; });
        if (o.op === 'update') Object.assign(obiekt, bylo);
        Object.keys(d).forEach(h => {
          let v = doKomorki(d[h]);
          if (typeof v === 'string' && v.length > KOMORKA_MAX) v = doPliku(v, bylo[h], [o.c, id, h].join('.') + '.txt');
          obiekt[h] = v;
        });
        Object.keys(obiekt).forEach(h => { if (k.nag.indexOf(h) < 0) { k.nag.push(h); k.nowyNag = true; } });   // nowe pole → nowa kolumna
        const wiersz = k.nag.map((h, j) => j === 0 ? id : j === 1 ? teraz : (h in obiekt ? obiekt[h] : ''));
        const zost = pliki(wiersz); pliki(stary).forEach(f => { if (zost.indexOf(f) < 0) doKosza[f] = 1; });
        zost.forEach(f => { delete doKosza[f]; });
        k.mapa.set(id, wiersz); k.zm.add(id);
      } catch (err) { odrzucone.push({ i: i, blad: String(err && err.message || err) }); }
    });
    Object.keys(karty).forEach(c => zapiszKarte(karty[c]));
    SpreadsheetApp.flush();
    Object.keys(doKosza).forEach(f => { try { plikZFolderu(f, FOLDER_DUZE).setTrashed(true); } catch (e) {} });
    const wl = PropertiesService.getScriptProperties(); wl.setProperty('zm', String((+wl.getProperty('zm') || 0) + 1));
    return odrzucone;
  } finally {
    blokada.releaseLock();
  }
}
/* usuwanie wielu wpisów naraz (25+): najpierw kopia całości, najwyżej raz na godzinę */
function kopiaPrzedUsunieciem() {
  const wl = PropertiesService.getScriptProperties();
  if (Date.now() - (+wl.getProperty('kopiaUsun') || 0) < 36e5) return;
  try { zrobKopie('-przed-usunieciem', true); wl.setProperty('kopiaUsun', String(Date.now())); } catch (e) { Logger.log('Kopia przed usunięciem: ' + e); }
}
function zapiszKarte(k) {
  const szer = k.nag.length, ids = [...k.mapa.keys()], ile = ids.length + 1;
  if (!k.calosc && !k.zm.size) return;
  if (k.sh.getMaxRows() < ile) k.sh.insertRowsAfter(k.sh.getMaxRows(), ile - k.sh.getMaxRows());
  if (k.sh.getMaxColumns() < szer) k.sh.insertColumnsAfter(k.sh.getMaxColumns(), szer - k.sh.getMaxColumns());
  const pole = (v, j) => v === undefined ? '' : v instanceof Date && j !== 1 ? zKomorki(v) : v;
  const pisz = (od, L) => {               // od = numer wiersza w Arkuszu, L = wiersze
    const dane = L.map(r => k.nag.map((_, j) => pole(r[j], j))), z = k.sh.getRange(od, 1, dane.length, szer);
    z.setNumberFormats(dane.map(r => r.map((v, j) => j === 1 ? 'yyyy-mm-dd hh:mm' : typeof v === 'string' ? '@' : 'General')));
    z.setValues(dane);                    // teksty jako tekst — „7” nie zamieni się w liczbę, data w datę
  };
  if (k.nowyNag) { const z = k.sh.getRange(1, 1, 1, szer); z.setValues([k.nag]); z.setFontWeight('bold'); }
  if (k.calosc) {
    if (ids.length) pisz(2, ids.map(id => k.mapa.get(id)));
    if (k.bylo > ile) k.sh.getRange(ile + 1, 1, k.bylo - ile, k.sh.getMaxColumns()).clearContent();
    return;
  }
  /* tylko zmienione wiersze; sąsiednie jednym zapisem */
  for (let i = 0; i < ids.length; i++) {
    if (!k.zm.has(ids[i])) continue;
    const od = i, L = [];
    while (i < ids.length && k.zm.has(ids[i])) L.push(k.mapa.get(ids[i++]));
    pisz(od + 2, L);
  }
}

function listaKopii() {
  const L = [], it = folder(FOLDER_KOPIE).getFiles();
  while (it.hasNext()) { const x = it.next(); if (!x.isTrashed() && /\.json\.gz$/.test(x.getName())) L.push({ id: x.getId(), nazwa: x.getName(), rozmiar: x.getSize(), kiedy: x.getDateCreated().getTime() }); }
  return L.sort((a, b) => b.kiedy - a.kiedy);
}
function zrobKopie(dopisek, zawsze) {
  const wl = PropertiesService.getScriptProperties(), tz = Session.getScriptTimeZone();
  const k = wszystkieDane(false), s = skrot(JSON.stringify(k));
  if (!zawsze && wl.getProperty('kopiaSkrot') === s && listaKopii().length) return false;
  const nazwa = 'Orbita-kopia-' + Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd-HHmm') + (dopisek || '') + '.json.gz';
  const b = Utilities.gzip(Utilities.newBlob(JSON.stringify({ app: 'Pracownia', v: 2, t: Date.now(), k: k }), 'application/json', 'kopia.json'), nazwa);
  folder(FOLDER_KOPIE).createFile(b);
  wl.setProperty('kopiaSkrot', s);
  /* porządek: 14 ostatnich dni z kopiami i po jednej (najnowszej) z 6 wcześniejszych miesięcy */
  const dni = {}, mies = {};
  listaKopii().forEach(x => {
    const d = Utilities.formatDate(new Date(x.kiedy), tz, 'yyyy-MM-dd'), m = d.slice(0, 7);
    if (dni[d] || Object.keys(dni).length < 14) { dni[d] = 1; return; }
    if (!mies[m] && Object.keys(mies).length < 6) { mies[m] = 1; return; }
    DriveApp.getFileById(x.id).setTrashed(true);
  });
  return true;
}

/* ——— KOPIE CAŁEJ BAZY: folder „Orbita – Kopie”, pliki .json.gz ———
   kopiaDnia     robi kopię, jeśli dziś jeszcze jej nie było (strona pyta raz dziennie); bez zmian w danych nie tworzy nowego pliku
   kopiaTeraz    kopia na życzenie
   kopieLista    → [{ id, nazwa, rozmiar, kiedy }]
   kopiaPobierz  id → { nazwa, tekst }   ({app, v:2, t, k:{kolekcja:[{id, data}]}})
   kopiaPrzywroc id → najpierw kopia obecnego stanu, potem dane z wybranej kopii wracają do Arkusza
   miejsce       → ile zajmuje Dysk i foldery strony */
function kopie(akcja, p) {
  const wl = PropertiesService.getScriptProperties(), tz = Session.getScriptTimeZone();
  const dzis = () => Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const rozpakuj = id => { const x = plikZFolderu(id, FOLDER_KOPIE), b = x.getBlob(); b.setContentType('application/x-gzip'); return { nazwa: x.getName(), tekst: Utilities.ungzip(b).getDataAsString('UTF-8') }; };
  const zrob = zrobKopie, lista = listaKopii;
  if (akcja === 'kopieLista') return lista();
  if (akcja === 'kopiaPobierz') return rozpakuj(p.id);
  if (akcja === 'miejsce') {
    const f = [[FOLDER_DUZE, 'Długie notatki i tabele'], [FOLDER_KOPIE, 'Kopie bazy'], ['Pracownia – Zdjęcia notatek', 'Zdjęcia i pliki PDF'], [SKRZYNKA_FOLDER, 'Skrzynka']].map(([n, opis]) => {
      const it = folder(n).getFiles(); let ile = 0, rozm = 0; while (it.hasNext()) { const x = it.next(); ile++; rozm += x.getSize(); } return { opis: opis, ile: ile, rozm: rozm }; });
    return { limit: DriveApp.getStorageLimit(), uzyte: DriveApp.getStorageUsed(), foldery: f };
  }
  const blokada = LockService.getScriptLock(); blokada.waitLock(30000);
  try {
    if (akcja === 'kopiaDnia') {
      if (wl.getProperty('kopiaDzien') === dzis()) return { nowa: false };
      const nowa = zrob(''); wl.setProperty('kopiaDzien', dzis()); return { nowa: nowa };
    }
    if (akcja === 'kopiaTeraz') { zrob('', true); wl.setProperty('kopiaDzien', dzis()); return lista(); }
    if (akcja === 'kopiaPrzywroc') p.dane = JSON.parse(rozpakuj(p.id).tekst);
    else throw new Error('Nieznana akcja kopii: ' + akcja);
    if (!p.dane || p.dane.app !== 'Pracownia' || !p.dane.k) throw new Error('To nie jest kopia strony');
    zrob('-przed-przywroceniem', true);
  } finally { blokada.releaseLock(); }
  const teraz = wszystkieDane(true), ops = [];
  Object.keys(p.dane.k).forEach(c => {
    if (!/^[A-Za-z0-9_\-]{1,60}$/.test(c)) return;   /* Garaż z Wargaming odświeża się sam */
    const L = p.dane.k[c], jest = {}; L.forEach(x => { jest[x.id] = 1; });
    (teraz[c] || []).forEach(x => { if (!jest[x.id]) ops.push({ op: 'delete', c: c, id: x.id }); });
    L.forEach(x => ops.push({ op: 'set', c: c, id: x.id, d: x.data }));
  });
  const zle = zapiszOperacje(ops, true);
  if (zle.length) throw new Error('Nie udało się przywrócić ' + zle.length + ' wpisów: ' + zle[0].blad);
  return { wpisy: ops.length };
}

/* ——— SKRZYNKA: pliki i teksty w folderze na Dysku Google ———
   opis pliku (description) = {"od":"nazwa urządzenia","tekst":true|false} */
const folderSkrzynki = () => folder(SKRZYNKA_FOLDER);
function plikZeSkrzynki(fol, id) {
  const x = DriveApp.getFileById(String(id));
  const rodzice = x.getParents();
  if (!rodzice.hasNext() || rodzice.next().getId() !== fol.getId()) throw new Error('Tego pliku nie ma w skrzynce.');
  return x;
}
function skrzynka(akcja, p) {
  if (akcja === 'wersja') return { wersja: WERSJA_SKRYPTU };
  if (String(akcja).indexOf('zdjeci') === 0) return zdjecia(akcja, p);   /* zdjęcia z Notatek — osobny, stały folder */
  if (akcja === 'duzyPobierz') return { tekst: trescPliku(p.id) };   /* długa notatka albo tabela */
  if (/^(kopi|miejsce)/.test(String(akcja))) return kopie(akcja, p);   /* kopie bazy i zajęte miejsce */
  if (String(akcja).indexOf('gk') === 0) return googleKalendarz(akcja, p);   /* Google Kalendarz */
  const fol = folderSkrzynki();
  if (akcja === 'lista') {
    const wynik = [], granica = Date.now() - SKRZYNKA_DNI * 864e5, it = fol.getFiles();
    while (it.hasNext()) {
      const x = it.next();
      if (x.getDateCreated().getTime() < granica) { x.setTrashed(true); continue; }
      let m = {}; try { m = JSON.parse(x.getDescription() || '{}'); } catch (e) {}
      wynik.push({ id: x.getId(), nazwa: x.getName(), typ: x.getMimeType(), rozmiar: x.getSize(), kiedy: x.getDateCreated().getTime(),
        od: m.od || '', tekst: m.tekst ? x.getBlob().getDataAsString('UTF-8').slice(0, 20000) : null });
    }
    return wynik.sort((a, b) => b.kiedy - a.kiedy);
  }
  if (akcja === 'wyslij') {
    const tekst = p.tekst !== undefined && p.tekst !== null;
    const blob = tekst ? Utilities.newBlob(String(p.tekst), 'text/plain', 'Tekst.txt')
                       : Utilities.newBlob(Utilities.base64Decode(String(p.dane || '')), String(p.typ || 'application/octet-stream'), String(p.nazwa || 'plik').slice(0, 180));
    const x = fol.createFile(blob);
    x.setDescription(JSON.stringify({ od: String(p.od || '').slice(0, 40), tekst: tekst }));
    return { id: x.getId() };
  }
  if (akcja === 'pobierz') {
    const x = plikZeSkrzynki(fol, p.id), b = x.getBlob();
    return { nazwa: x.getName(), typ: x.getMimeType(), dane: Utilities.base64Encode(b.getBytes()) };
  }
  if (akcja === 'usun') { plikZeSkrzynki(fol, p.id).setTrashed(true); return {}; }
  if (akcja === 'wyczysc') { const it = fol.getFiles(); while (it.hasNext()) it.next().setTrashed(true); return {}; }
  throw new Error('Nieznana akcja skrzynki: ' + akcja);
}

/* ——— ZDJĘCIA Z NOTATEK: folder „Pracownia – Zdjęcia notatek” (bez automatycznego usuwania) ———
   zdjecie        (POST) zid, typ, dane(base64) → zapisuje plik o nazwie zid (drugi raz ten sam zid = bez zmian)
   zdjeciePobierz (GET)  zid → { typ, dane(base64) }
   zdjecieUsun    (POST) zid → do kosza (Dysk trzyma kosz 30 dni)
   zdjeciaLista   (GET)  → [{ zid, rozmiar, kiedy }] */
const folderZdjec = () => folder('Pracownia – Zdjęcia notatek');
function zdjecia(akcja, p) {
  if (akcja === 'zdjeciaLista') {   /* wszystkie zdjęcia w folderze: do sprzątania nieużywanych i kopii zapasowej */
    const wynik = [], it0 = folderZdjec().getFiles();
    while (it0.hasNext()) { const x = it0.next(); wynik.push({ zid: x.getName(), rozmiar: x.getSize(), kiedy: x.getDateCreated().getTime() }); }
    return wynik;
  }
  const zid = String(p.zid || '');
  if (!/^[\w-]{1,60}$/.test(zid)) throw new Error('Złe id zdjęcia');
  const fol = folderZdjec(), it = fol.getFilesByName(zid), plik = it.hasNext() ? it.next() : null;
  if (akcja === 'zdjecie') {
    if (plik) return { id: plik.getId() };
    const x = fol.createFile(Utilities.newBlob(Utilities.base64Decode(String(p.dane || '')), String(p.typ || 'image/jpeg'), zid));
    return { id: x.getId() };
  }
  if (akcja === 'zdjeciePobierz') {
    if (!plik) throw new Error('Nie ma takiego zdjęcia');
    return { typ: plik.getMimeType(), dane: Utilities.base64Encode(plik.getBlob().getBytes()) };
  }
  if (akcja === 'zdjecieUsun') { if (plik) plik.setTrashed(true); return {}; }
  throw new Error('Nieznana akcja zdjęć: ' + akcja);
}

/* ——— GOOGLE KALENDARZ ———
   gkLista (GET) od, do — czas w ms → wydarzenia ze wszystkich kalendarzy zaznaczonych w Google Kalendarzu
   gkDodaj (GET) t — tytuł, s, e — początek/koniec w ms, cd=1 — cały dzień (s, e = południe pierwszego/ostatniego dnia),
                 przyp — '' = domyślne przypomnienie kalendarza, 'x' = bez, liczba = minut przed, gdzie, opis
                 → nowe wydarzenie w głównym kalendarzu
   gkUsun  (GET) id, cal → usuwa wydarzenie (tylko z Twoich kalendarzy, bez powtarzających się) */
function gkObiekt(ev, cal, tz) {
  const cd = ev.isAllDayEvent();
  return { id: ev.getId(), cal: cal.getId(), kn: cal.getName(), kol: cal.getColor(), t: ev.getTitle(), cd: cd,
    s: cd ? Utilities.formatDate(ev.getAllDayStartDate(), tz, 'yyyy-MM-dd') : ev.getStartTime().getTime(),
    e: cd ? Utilities.formatDate(ev.getAllDayEndDate(), tz, 'yyyy-MM-dd') : ev.getEndTime().getTime(),
    g: ev.getLocation(), own: cal.isOwnedByMe(), prim: cal.isMyPrimaryCalendar(), rec: ev.isRecurringEvent() };
}
function googleKalendarz(akcja, p) {
  const tz = Session.getScriptTimeZone();
  if (akcja === 'gkLista') {
    const od = new Date(+p.od), dO = new Date(+p.do);
    if (isNaN(od) || isNaN(dO) || dO - od > 400 * 864e5) throw new Error('Zły zakres dat');
    const wynik = [];
    CalendarApp.getAllCalendars().forEach(cal => {
      try {
        if (cal.isHidden() || !cal.isSelected()) return;
        cal.getEvents(od, dO).forEach(ev => { if (wynik.length < 2000) wynik.push(gkObiekt(ev, cal, tz)); });
      } catch (e) {}
    });
    return wynik;
  }
  if (akcja === 'gkDodaj') {
    const cal = CalendarApp.getDefaultCalendar(), t = String(p.t || '').trim().slice(0, 300);
    if (!t) throw new Error('Brak tytułu');
    const s = new Date(+p.s), e = new Date(+p.e || +p.s), opcje = {};
    if (isNaN(s)) throw new Error('Zła data');
    if (p.gdzie) opcje.location = String(p.gdzie).slice(0, 300);
    if (p.opis) opcje.description = String(p.opis).slice(0, 5000);
    let ev;
    if (String(p.cd) === '1') {
      const dk = new Date(e.getTime() + 864e5);          /* koniec całodniowego = dzień po ostatnim */
      ev = e > s ? cal.createAllDayEvent(t, s, dk, opcje) : cal.createAllDayEvent(t, s, opcje);
    } else ev = cal.createEvent(t, s, e > s ? e : new Date(s.getTime() + 36e5), opcje);
    const pr = String(p.przyp || '');
    if (pr === 'x') ev.removeAllReminders();
    else if (/^\d+$/.test(pr)) { ev.removeAllReminders(); ev.addPopupReminder(Math.min(+pr, 40320)); }
    return gkObiekt(ev, cal, tz);
  }
  if (akcja === 'gkUsun') {
    const cal = (p.cal && CalendarApp.getCalendarById(String(p.cal))) || CalendarApp.getDefaultCalendar();
    if (!cal.isOwnedByMe()) throw new Error('To nie jest Twój kalendarz');
    const ev = cal.getEventById(String(p.id || ''));
    if (!ev) return {};
    if (ev.isRecurringEvent()) throw new Error('Wydarzenie powtarzające się usuń w Google Kalendarzu');
    ev.deleteEvent();
    return {};
  }
  throw new Error('Nieznana akcja kalendarza: ' + akcja);
}

/* ——— test: w edytorze wybierz „test” i kliknij Uruchom — w Dzienniku zobaczysz listę kart ——— */
function test() {
  Logger.log(Object.keys(wszystkieDane(true)));
  Logger.log('Skrzynka: ' + skrzynka('lista', {}).length + ' plików');   // przy okazji Google poprosi o dostęp do Dysku
  Logger.log('Kalendarz: ' + CalendarApp.getDefaultCalendar().getName());   // … i do Kalendarza
}
