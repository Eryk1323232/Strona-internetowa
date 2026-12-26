/* ════════════════════════════════════════════════════════════════════════
   SERVICE WORKER — strona jako aplikacja (PWA)
   ════════════════════════════════════════════════════════════════════════
   Pliki strony otwierają się z pamięci, a z sieci idą tylko dwa małe zapytania: index.html i
   js/24-ustawienia.js (jest w nim SET_WERSJA).
   • Bez zmian w tych dwóch plikach → strona rusza od razu z pamięci.
   • Zmiana (nowa wersja) → najpierw pobiera się komplet plików, potem strona otwiera się już nowa.
     Dlatego przy KAŻDEJ zmianie na stronie trzeba podbić SET_WERSJA.
   • Zapomniane podbicie też nie szkodzi: co CO_ILE_H godzin (i godzinę po nowej wersji) wszystkie pliki są
     sprawdzane w tle — zmiana pokaże się przy następnym otwarciu. Przycisk „Odśwież” sprawdza je od razu.
   • Brak internetu albo bardzo wolna sieć → wersja z pamięci. Dane wpisane offline czekają w kolejce (js/12).
   • Czcionki Google: z pamięci. Arkusz (script.google.com) — zawsze z sieci.
   Czyszczone są tylko stare pamięci „pracownia-<numer>” (zdjęcia i skrzynka mają własne i zostają).
   ════════════════════════════════════════════════════════════════════════ */
const CACHE = 'pracownia-2', INDEX = './index.html', ZNACZNIK = './__sprawdzono', CO_ILE_H = 6, CZEKAJ_MS = 4000;
const BAZA = ['./manifest.webmanifest', './img/ikona-192.png', './img/logo-192.png', './img/logo-jasne-192.png', './img/favicon-64.png', './img/ikona-512.png'];

const swiezy = async u => { const r = await fetch(u, {cache: 'no-cache', credentials: 'same-origin'}); if (!r.ok) throw new Error(u + ' ' + r.status); return r; };
const plikiZ = html => [...html.matchAll(/(?:href|src)="((?:css|js)\/[^"]+)"/g)].map(m => './' + m[1]);
const plikWersji = html => plikiZ(html).find(u => /\/24-ustawienia\.js/.test(u));

/* komplet plików: do pamięci trafia dopiero, gdy pobrały się wszystkie (nigdy pół starej, pół nowej wersji) */
async function pobierzKomplet(html, indexRes) {
  const L = [...new Set([...BAZA, ...plikiZ(html)])], R = await Promise.all(L.map(swiezy)), c = await caches.open(CACHE);
  await Promise.all(L.map((u, i) => c.put(u, R[i])));
  await c.put(INDEX, indexRes);
  const maja = new Set(L.map(u => new URL(u, location).href));
  for (const k of await c.keys()) if (/\/(css|js)\/[^/]+\.(css|js)/.test(k.url) && !maja.has(k.url)) await c.delete(k);
}
async function sprawdzWszystko() {
  const r = await swiezy(INDEX), k = r.clone(); await pobierzKomplet(await r.text(), k);
  await (await caches.open(CACHE)).put(ZNACZNIK, new Response(String(Date.now())));
}
/* otwarcie strony */
async function strona(e) {
  const c = await caches.open(CACHE), stary = await c.match(INDEX);
  const nowy = (async () => {
    const r = await swiezy(INDEX), k = r.clone(), html = await r.text();
    if (stary) {
      const st = await stary.clone().text(), w = plikWersji(html), wSt = w && await c.match(w);
      if (st === html && wSt && await (await swiezy(w)).text() === await wSt.text()) return stary;
    }
    const wynik = k.clone(); await pobierzKomplet(html, k);
    await c.put(ZNACZNIK, new Response(String(Date.now() - (CO_ILE_H - 1) * 36e5)));   /* sprawdź jeszcze raz za godzinę — GitHub rozsyła nowe pliki z opóźnieniem */
    return wynik;
  })();
  if (!stary) return nowy;
  e.waitUntil(nowy.catch(() => {}));
  /* CZEKAJ_MS na odpowiedź serwera; potem wersja z pamięci, a nowa dociągnie się w tle */
  return Promise.race([nowy.catch(() => stary), new Promise(ok => setTimeout(() => ok(stary), CZEKAJ_MS))]).then(r => r.clone());
}
async function zPamieci(r) {
  const c = await caches.open(CACHE), m = await c.match(r); if (m) return m;
  try { const res = await fetch(new Request(r.url, {cache: 'no-cache', credentials: 'same-origin'})); if (res.ok) c.put(r.url, res.clone()); return res; }
  catch (err) { return (await c.match(r, {ignoreSearch: true})) || Response.error(); }
}
async function zSieci(r) {   /* kalkulator MASA, Kod.gs itp. */
  try { const res = await fetch(new Request(r.url, {cache: 'no-cache', credentials: 'same-origin'}));
    if (res.ok && r.cache !== 'no-store') { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r.url.split('#')[0], cp)); } return res; }
  catch (err) { return (await caches.match(r, {ignoreSearch: true})) || Response.error(); }
}

const usunStare = () => caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && /^pracownia-\d+$/.test(k)).map(k => caches.delete(k))));
self.addEventListener('install', e => { e.waitUntil(sprawdzWszystko().catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(usunStare().then(() => self.clients.claim()));
});
self.addEventListener('message', e => {
  const t = e.data && e.data.typ, odp = x => e.ports[0] && e.ports[0].postMessage(x);
  if (t === 'odswiez') e.waitUntil(sprawdzWszystko().then(() => odp(true), () => odp(false)));
  if (t === 'kontrola') e.waitUntil((async () => { await usunStare(); const z = await (await caches.open(CACHE)).match(ZNACZNIK);
    if (!z || Date.now() - (+await z.text()) > CO_ILE_H * 36e5) await sprawdzWszystko(); })().catch(() => {}));
});
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url), baza = new URL('./', location).pathname;
  if (u.origin === location.origin) {
    const p = u.pathname.startsWith(baza) ? u.pathname.slice(baza.length) : null;
    if (r.mode === 'navigate' && (p === '' || p === 'index.html')) return e.respondWith(strona(e));
    if (p !== null && r.cache !== 'no-store' && /^(css|js|img)\/|\.webmanifest$/.test(p)) return e.respondWith(zPamieci(r));
    return e.respondWith(zSieci(r));
  }
  if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname))
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); return res; })));
});
