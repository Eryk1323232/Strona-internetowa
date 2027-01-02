/* ════════════════════════════════════════════════════════════════════════
   WERSJA SKRYPTU (Kod.gs) + PORZĄDEK W ZDJĘCIACH   (⚙ Ustawienia)
   ════════════════════════════════════════════════════════════════════════
   • Skrypt: strona pyta Apps Script o numer wersji (akcja „wersja”, WERSJA_SKRYPTU w Kod.gs).
     Gdy jest starszy niż SKRYPT_WYMAGANY — w ⚙ → Synchronizacja pojawia się instrukcja
     i przycisk „Kopiuj nowy Kod.gs” (plik apps-script/Kod.gs ze strony, z wpisanym od razu hasłem),
     a na kółku zębatym czerwona kropka. Sprawdzane raz dziennie i przy otwarciu ustawień.
   • Zdjęcia (⚙ → Dane i kopie): ile zdjęć jest w notatkach i badaniach, ile plików leży na Dysku,
     usuwanie nieużywanych (starszych niż 7 dni — żeby nie skasować zdjęcia dodanego przed chwilą
     na drugim urządzeniu; usunięte pliki są 30 dni w koszu Dysku Google).
   zdjUzywane() — zbiór id wszystkich zdjęć użytych na stronie (także w notatkach w koszu).
   ════════════════════════════════════════════════════════════════════════ */
const SKRYPT_WYMAGANY = 6;   /* 4 = Google Kalendarz, 5 = długie dane w plikach na Dysku i codzienna kopia, 6 = szybszy zapis i kopia przed usunięciem wielu wpisów */
let skryptStan = (()=>{ try{ return JSON.parse(store.get('skryptWer','null')); }catch(e){ return null; } })();   /* {v, t} */
let zdjStan = null, zdjMsg = '';
const skryptStary = () => !!(skryptStan && skryptStan.v < SKRYPT_WYMAGANY);

async function skryptSprawdz(wymus){
  if(typeof skGet!=='function' || !skPolaczenie() || (typeof PODGLAD!=='undefined'&&PODGLAD)) return;
  if(!wymus && skryptStan && skryptStan.v>=SKRYPT_WYMAGANY && Date.now()-skryptStan.t<864e5) return;
  if(wymus && store.get('arkuszKluczNowy','') && gdb && gdb.odswiez) await gdb.odswiez();   /* po wdrożeniu z nowym hasłem przejdź na nie od razu */
  let v=null;
  try{ v=+((await skGet('wersja'))||{}).wersja||0; }
  catch(e){ if(/Nieznana akcja/.test(e.message)) v=0; }   /* stary skrypt nie zna pytania o wersję */
  if(v===null) return;   /* brak internetu — nie zgadujemy */
  skryptStan={v, t:Date.now()}; store.set('skryptWer', JSON.stringify(skryptStan)); skryptKropka();
  if(typeof setOpen!=='undefined' && setOpen && typeof setKat!=='undefined' && setKat==='sync') setRender();
}
function skryptKropka(){ const b=document.getElementById('setBtn'); if(b){ b.classList.toggle('uwaga', skryptStary()); if(skryptStary()) b.title='Ustawienia — skrypt Apps Script wymaga aktualizacji'; } }
function skryptKartaHtml(){
  if(!skryptStan) return `<div class="set-skr"><i aria-hidden="true"></i><div><b>Skrypt Apps Script</b><span>Sprawdzam wersję…</span></div></div>`;
  if(!skryptStary()) return `<div class="set-skr ok"><i aria-hidden="true"></i><div><b>Skrypt Apps Script jest aktualny</b><span>Wersja ${skryptStan.v} · zdjęcia, skrzynka, Google Kalendarz, długie notatki i codzienna kopia działają w pełni.</span></div><button type="button" class="td-btn" data-setact="skryptspr">Sprawdź</button></div>`;
  return `<div class="set-skr zle"><i aria-hidden="true"></i><div><b>Skrypt Apps Script wymaga aktualizacji</b><span>Masz wersję ${skryptStan.v||'starą'}, strona potrzebuje ${SKRYPT_WYMAGANY}. ${skryptStan.v>=5?'Nowa robi zapis szybszym przy dużej ilości danych i sama robi kopię przed usunięciem wielu wpisów naraz.':skryptStan.v>=4?'Do tego czasu bardzo długie notatki zostają tylko na urządzeniu, na którym je napisano, i nie ma codziennej kopii na Dysku.':'Do tego czasu nie działa Google Kalendarz, a zdjęcia zostają tylko na urządzeniu, z którego je dodano.'}</span>
    <ol><li>Kliknij <b>Kopiuj nowy Kod.gs</b> — skopiuje się cały skrypt ${hasloSlabe()?'z nowym, mocnym hasłem':'z Twoim hasłem'} już w środku.</li>
    <li>Otwórz Arkusz → <b>Rozszerzenia → Apps Script</b>, zaznacz cały stary kod (Ctrl+A) i wklej nowy (Ctrl+V), zapisz (Ctrl+S).</li>
    <li><b>Wdróż → Zarządzaj wdrożeniami → ołówek → Wersja: „Nowa wersja” → Wdróż.</b> Adres zostaje ten sam.</li>
    ${skryptStan.v>=4?'':'<li>Google zapyta o dostęp do <b>Kalendarza</b> — kliknij Zezwól. (Jeśli nie zapyta: u góry wybierz funkcję <b>test</b> → Uruchom.)</li>'}</ol>
    <div class="set-acts"><button type="button" class="set-main" data-setact="skryptkopiuj">Kopiuj nowy Kod.gs</button><button type="button" class="td-btn" data-setact="skryptspr">Sprawdź ponownie</button></div><p class="set-note" id="skrMsg"></p></div></div>`;
}
/* ——— hasło do danych (KLUCZ) ———
   Nowe hasło trafia do kopiowanego Kod.gs i do 'arkuszKluczNowy'. Dopóki nowa wersja skryptu nie jest wdrożona, działa stare;
   potem js/12 sam przechodzi na nowe. Inne urządzenia łączy link #polacz?… */
const hasloSlabe = () => { const a=skPolaczenie(); return !!a && String(a.klucz).length<16; };
const hasloNowe = () => { let n=store.get('arkuszKluczNowy',''); if(!n){ const Z='abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'; n=[...crypto.getRandomValues(new Uint32Array(28))].map(x=>Z[x%Z.length]).join(''); store.set('arkuszKluczNowy',n); } return n; };
function hasloHtml(){ if(!skPolaczenie()) return ''; const sl=hasloSlabe(), cz=!!store.get('arkuszKluczNowy','');
  return `<div class="set-skr ${sl?'zle':'ok'}"><i aria-hidden="true"></i><div><b>${sl?'Hasło do danych jest za krótkie':'Hasło do danych'}</b><span>${cz?'Nowe hasło czeka na wdrożenie skryptu w Apps Script. Do tego czasu działa stare.':sl?'Ma mniej niż 16 znaków. Kliknij „'+(skryptStary()?'Kopiuj nowy Kod.gs':'Zmień hasło')+'”: skrypt skopiuje się z nowym, a to urządzenie samo na nie przejdzie po wdrożeniu.':'Ma co najmniej 16 znaków.'} Drugie urządzenie połączysz linkiem. Działa jak hasło: nie wysyłaj go nikomu.</span>
    <div class="set-acts">${skryptStary()?'':`<button type="button" class="${sl||cz?'set-main':'td-btn'}" data-setact="haslozmien">${cz?'Kopiuj Kod.gs z nowym hasłem':'Zmień hasło'}</button>`}<button type="button" class="td-btn" data-setact="haslolink"${cz?' disabled title="Najpierw wdróż skrypt z nowym hasłem"':''}>Kopiuj link na drugie urządzenie</button></div><p class="set-note" id="hasMsg"></p></div></div>`; }
async function hasloLink(){ const a=skPolaczenie(), m=document.getElementById('hasMsg'); try{ await navigator.clipboard.writeText(location.origin+location.pathname+'#polacz?'+new URLSearchParams({arkusz:a.url,klucz:a.klucz})); m.textContent='Skopiowano. Otwórz link na drugim urządzeniu, a potem skasuj wiadomość, w której go wysłałeś.'; }catch(e){ m.textContent='Nie udało się skopiować.'; } }
async function skryptKopiuj(btn, zmien){
  const msg=t=>{ const m=document.getElementById('skrMsg')||document.getElementById('hasMsg'); if(m) m.textContent=t; };
  try{ let kod=await (await fetch('apps-script/Kod.gs?t='+Date.now(), {cache:'no-store'})).text(); const a=skPolaczenie();
    if(!/WERSJA_SKRYPTU/.test(kod)) throw new Error('zly plik');
    const klucz=a&&(zmien||hasloSlabe()||store.get('arkuszKluczNowy','')?hasloNowe():a.klucz);
    if(klucz) kod=kod.replace(/const KLUCZ = '[^']*';/, ()=>"const KLUCZ = '"+String(klucz).replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"';");
    await navigator.clipboard.writeText(kod); msg('Skopiowano. Wklej w Apps Script w miejsce całego starego kodu, zapisz i wdróż: Wdróż → Zarządzaj wdrożeniami → ołówek → „Nowa wersja”.'); }
  catch(e){ msg('Nie udało się skopiować. Otwórz plik apps-script/Kod.gs w repozytorium i pamiętaj, żeby wpisać swoje hasło w linijce KLUCZ.'); }
}

/* ——— zdjęcia ——— */
function zdjUzywane(){
  const S=new Set();
  if(typeof N!=='undefined') N.forEach(n=>{ (String(n.h||'').match(/data-zid="[\w-]+"/g)||[]).forEach(m=>S.add(m.slice(10,-1))); });
  if(typeof MXS!=='undefined') Object.values(MXS).forEach(L=>L.forEach(m=>m.tests.forEach(t=>(t.z||[]).forEach(z=>S.add(z)))));
  if(typeof PF!=='undefined') PF.forEach(x=>S.add(x.zid));   /* PDF-y z Pracy → Pliki (js/51) */
  return S;
}
const zdjIle = (n,a,b,c) => n+' '+(n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c);
const zdjMB = b => b>=1048576?fmt(b/1048576,1)+' MB':fmt(Math.max(1,Math.round(b/1024)),0)+' kB';
async function zdjSprawdz(){
  zdjMsg='Sprawdzam Dysk…'; setRender();
  try{ const L=await skGet('zdjeciaLista'), U=zdjUzywane(), granica=Date.now()-7*864e5;
    const nieuz=L.filter(x=>!U.has(x.zid)), doUsun=nieuz.filter(x=>x.kiedy<granica), naDysku=new Set(L.map(x=>x.zid));
    zdjStan={ile:L.length, rozm:L.reduce((a,x)=>a+x.rozmiar,0), nieuz:nieuz.length, doUsun, rozmUsun:doUsun.reduce((a,x)=>a+x.rozmiar,0), brak:[...U].filter(z=>!naDysku.has(z)).length}; zdjMsg=''; }
  catch(e){ zdjStan=null; zdjMsg=/Nieznana akcja/.test(e.message)?'Najpierw zaktualizuj skrypt (Ustawienia → Synchronizacja).':'Nie udało się połączyć z Dyskiem.'; }
  setRender();
}
async function zdjSprzataj(){
  if(!zdjStan || !zdjStan.doUsun.length) return; const L=zdjStan.doUsun; let ok=0;
  for(let i=0;i<L.length;i++){ zdjMsg=`Usuwam… ${i+1} / ${L.length}`; setRender();
    try{ await skPost({akcja:'zdjecieUsun', zid:L[i].zid}); ok++; try{ (await caches.open(NTZ_CACHE)).delete(ntzKlucz(L[i].zid)); }catch(e){} }catch(e){} }
  await zdjSprawdz(); zdjMsg=`Przeniesiono do kosza Dysku: ${zdjIle(ok,'plik','pliki','plików')} (można je przywrócić przez 30 dni).`; setRender();
}
function zdjKartaHtml(){
  const U=zdjUzywane().size, pol=typeof skPolaczenie==='function'&&skPolaczenie(), s=zdjStan;
  return `<div class="set-block set-zdj"><b>Zdjęcia</b>
    <p>W notatkach i badaniach: <b>${zdjIle(U,'zdjęcie','zdjęcia','zdjęć')}</b>.${s?` Na Dysku Google: <b>${zdjIle(s.ile,'plik','pliki','plików')}</b>, ${zdjMB(s.rozm)}. Nieużywane: <b>${s.nieuz}</b>${s.nieuz>s.doUsun.length?` (w tym ${s.nieuz-s.doUsun.length} z ostatnich 7 dni — zostają)`:''}.${s.brak?` <span class="set-zle">Brakuje na Dysku: ${s.brak} — są tylko na urządzeniu, z którego je dodano.</span>`:''}`:''}</p>
    <div class="set-acts">${pol?`<button type="button" class="td-btn" data-setact="zdjspr">${s?'Sprawdź ponownie':'Sprawdź Dysk'}</button>`:'<span class="set-note">Podłącz Arkusz, żeby zdjęcia trafiały na Dysk.</span>'}
      ${s&&s.doUsun.length?`<button type="button" class="td-btn set-usun" data-setact="zdjusun">Usuń nieużywane (${s.doUsun.length} · ${zdjMB(s.rozmUsun)})</button>`:''}</div>
    ${zdjMsg?`<p class="set-note" role="status">${esc(zdjMsg)}</p>`:''}</div>`;
}
/* przyciski z ustawień (wołane z js/24-ustawienia.js) */
function szAkcjaUstawien(act, btn){
  if(act==='skryptspr'){ btn.disabled=true; btn.textContent='Sprawdzam…'; skryptSprawdz(true).then(()=>setRender()); return true; }
  if(act==='skryptkopiuj'){ skryptKopiuj(btn); return true; }
  if(act==='haslozmien'){ skryptKopiuj(btn,true); return true; }
  if(act==='haslolink'){ hasloLink(); return true; }
  if(act==='zdjspr'){ zdjSprawdz(); return true; }
  if(act==='zdjusun'){ if(!btn.dataset.pewne){ btn.dataset.pewne='1'; btn.textContent='Na pewno usunąć?'; btn.classList.add('armed'); return true; } zdjSprzataj(); return true; }
  return false;
}
skryptKropka();
setTimeout(()=>skryptSprawdz(false), 6000);
document.addEventListener('click', e=>{ if(e.target.closest && e.target.closest('#setBtn')) setTimeout(()=>skryptSprawdz(true), 50); });
