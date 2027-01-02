/* Szybka kontrola strony bez instalowania czegokolwiek:  node narzedzia/sprawdz.mjs
   Niczego nie zmienia. Kod wyjścia 1 = jest BŁĄD. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const czytaj = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const bledy = [], uwagi = [];
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };

const html = czytaj('index.html').replace(/<!--[\s\S]*?-->/g, '');   /* bez komentarzy */
const skrypty = [...html.matchAll(/<script src="(js\/[^"?]+)/g)].map(m => m[1]);
const style = [...html.matchAll(/<link rel="stylesheet" href="(css\/[^"?]+)/g)].map(m => m[1]);

/* 1. pliki z index.html istnieją, a wszystkie pliki z folderów są podłączone */
for (const [folder, lista, roz] of [['js', skrypty, '.js'], ['css', style, '.css']]) {
  const naDysku = fs.readdirSync(path.join(ROOT, folder)).filter(f => f.endsWith(roz)).map(f => `${folder}/${f}`);
  lista.filter(f => !naDysku.includes(f)).forEach(f => bledy.push(`index.html ładuje plik, którego nie ma: ${f}`));
  naDysku.filter(f => !lista.includes(f)).forEach(f => bledy.push(`plik nie jest podłączony w index.html: ${f}`));
  lista.filter((f, i) => lista.indexOf(f) !== i).forEach(f => bledy.push(`plik podłączony dwa razy: ${f}`));
}

/* 2. kolejność skryptów */
if (skrypty.slice(0, 3).some((f, i) => !f.startsWith(`js/0${i}-`))) bledy.push('js/00, js/01 i js/02 muszą być pierwsze');
if (skrypty.at(-2) !== 'js/13-router.js' || skrypty.at(-1) !== 'js/14-szkice-formularzy.js') bledy.push('na końcu mają być: js/13-router.js, js/14-szkice-formularzy.js');

/* 3. składnia i nazwy zdublowane między plikami */
const nazwy = new Map();
for (const f of [...skrypty.filter(f => fs.existsSync(path.join(ROOT, f))), 'sw.js', 'apps-script/Kod.gs']) {
  const kod = czytaj(f);
  try { new vm.Script(kod, { filename: f }); } catch (e) { bledy.push(`składnia ${f}: ${e.message} (${String(e.stack).split('\n')[0]})`); }
  if (!f.startsWith('js/')) continue;
  for (const m of kod.matchAll(/^(?:const|let|var|(?:async )?function\*?)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (nazwy.has(m[1]) && nazwy.get(m[1]) !== f) bledy.push(`nazwa „${m[1]}” jest w dwóch plikach: ${nazwy.get(m[1])} i ${f}`);
    nazwy.set(m[1], f);
  }
}

/* 3a. bezpieczeństwo: skróty wbudowanych skryptów w CSP, brak eval i haseł w kodzie */
for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) { const h = `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`; if (!html.includes(h)) bledy.push(`wbudowany <script> nie ma skrótu w CSP, dopisz: ${h}`); }
for (const f of skrypty.filter(f => fs.existsSync(path.join(ROOT, f)))) if (/\beval\(|\bFunction\(/.test(czytaj(f))) bledy.push(`${f}: eval/Function nie działa przy CSP`);
if (/AIza[\w-]{30}|macros\/s\/AK[\w-]{30}/.test(skrypty.map(czytaj).join('')) || !/ARKUSZ_KLUCZ = ''/.test(czytaj('js/00-ustawienia.js'))) bledy.push('w kodzie jest klucz, adres Arkusza albo hasło (repo jest publiczne!)');

/* 4. menu i router */
const trasy = [...(czytaj('js/13-router.js').match(/const ROUTES = \{([\s\S]*?)\n\};/)?.[1] || '').matchAll(/^\s*'([\w-]+)'\s*:/gm)].map(m => m[1]);
const menu = [...html.matchAll(/data-r="([\w-]+)"/g)].map(m => m[1]);
if (!trasy.length) bledy.push('nie znaleziono ROUTES w js/13-router.js');
menu.filter(k => !trasy.includes(k)).forEach(k => bledy.push(`menu prowadzi do „${k}”, a nie ma go w ROUTES`));
trasy.filter(k => k !== 'widzet' && !menu.includes(k)).forEach(k => uwagi.push(`podstrona „${k}” nie ma linku w menu`));

/* 5. wersje */
const wer = t => +(t?.match(/SET_WERSJA = 'v(\d+)'/)?.[1] || 0);
const wersja = wer(czytaj('js/24-ustawienia.js'));
if (!wersja) bledy.push('brak SET_WERSJA w js/24-ustawienia.js');
const glowna = wer(git('show', 'origin/main:js/24-ustawienia.js'));
const zmiany = [git('diff', '--name-only', 'origin/main'), git('ls-files', '--others', '--exclude-standard')].join('\n').split('\n')
  .filter(f => /^(js|css|img|kalkulatory|apps-script)\/|^index\.html$|^sw\.js$|\.webmanifest$/.test(f));
if (glowna && zmiany.length && wersja <= glowna) bledy.push(`zmieniły się pliki strony, a SET_WERSJA nie jest wyższa niż na GitHubie (v${glowna})`);
if (!glowna) uwagi.push('nie da się porównać wersji z GitHubem (brak origin/main)');
const sk = +(czytaj('apps-script/Kod.gs').match(/WERSJA_SKRYPTU = (\d+)/)?.[1] || 0), wym = +(czytaj('js/37-skrypt-i-zdjecia.js').match(/SKRYPT_WYMAGANY = (\d+)/)?.[1] || 0);
if (sk !== wym) bledy.push(`WERSJA_SKRYPTU (${sk}) i SKRYPT_WYMAGANY (${wym}) są różne`);

/* 6. sekrety: repozytorium jest publiczne */
const ust = czytaj('js/00-ustawienia.js');
if (/const ARKUSZ_(URL|KLUCZ)\s*=\s*'[^']+'/.test(ust)) bledy.push('js/00-ustawienia.js zawiera adres lub hasło Arkusza');
if (!/const KLUCZ = 'zmien-mnie'/.test(czytaj('apps-script/Kod.gs'))) bledy.push('Kod.gs zawiera prawdziwe hasło (KLUCZ)');
for (const f of [...skrypty, 'index.html', 'apps-script/Kod.gs'].filter(f => fs.existsSync(path.join(ROOT, f))))
  if (/AIza[\w-]{30,}|macros\/s\/AKfy[\w-]{20,}/.test(czytaj(f))) bledy.push(`klucz API albo adres Arkusza w pliku ${f}`);

uwagi.forEach(t => console.log('UWAGA  ' + t));
bledy.forEach(t => console.log('BŁĄD   ' + t));
console.log(bledy.length ? `\nBłędów: ${bledy.length}` : `OK  v${wersja}, skryptów: ${skrypty.length}, stylów: ${style.length}, podstron: ${trasy.length}`);
process.exit(bledy.length ? 1 : 0);
