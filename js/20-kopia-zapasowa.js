/* ════════════════════════════════════════════════════════════════════════
   KOPIA ZAPASOWA — przycisk w nagłówku (obok skrzynki)
   ════════════════════════════════════════════════════════════════════════
   • „Pobierz kopię” — jeden plik .json ze WSZYSTKIMI danymi strony (finanse, treningi, plany,
     notatki, To-Do, CV, WoT, posiadówki, subskrypcje…). Bez hasła do Arkusza i bez szkiców.
   • „Kopia ze zdjęciami (.zip)” — to samo + wszystkie zdjęcia z notatek i badań (folder zdjecia/ w archiwum).
   • Przycisk świeci na czerwono, gdy od ostatniej kopii minęło 7 dni (KOPIA_DNI).
     Świeża kopia na Dysku też go gasi. Data ostatniej kopii idzie do Arkusza (cfg → kopia), więc kopia z komputera gasi przycisk też na telefonie.
   • KOPIE NA DYSKU (folder „Orbita – Kopie”, Kod.gs od wersji 5): kopiaDnia() raz dziennie prosi skrypt o kopię całej bazy.
     Zostaje 14 ostatnich dni i po jednej z 6 wcześniejszych miesięcy. „Zobacz” = podgląd (PODGLAD.k, js/12), „Przywróć” zamienia
     dane w Arkuszu na te z kopii (skrypt najpierw zapisuje obecny stan). Zdjęć w nich nie ma: leżą na Dysku osobno.
   • „Wgraj kopię” — PODGLĄD w tej karcie: strona pokazuje dane z pliku (np. sprzed 2 lat),
     nic nie trafia do chmury ani nie nadpisuje obecnych danych. „Zakończ podgląd” wraca do aktualnych.
     (Mechanizm podglądu: PODGLAD w js/02-narzedzia.js, wyłączenie chmury w js/12-synchronizacja.js.)
   ════════════════════════════════════════════════════════════════════════ */
let KOPIA_DNI = 7;   /* zmieniane w Ustawieniach → Dane i kopie (store „kopiaDni”, 0 = bez przypomnień) */
const KOPIA_POMIN = k => /^(arkusz|aiKlucz|szkic:|kopiaT$|podglad)/.test(k);   /* hasło do Arkusza, klucz API Gemini (asystent), kolejka, szkice formularzy */
const kopiaT = () => { try{ return +localStorage.getItem('kopiaT')||0; }catch(e){ return 0; } };
const kopiaDue = () => { KOPIA_DNI=+store.get('kopiaDni','7')||0; return !PODGLAD && KOPIA_DNI>0 && Date.now()-Math.max(kopiaT(),+store.get('kopiaDyskT','0')) > KOPIA_DNI*864e5; };
const kopiaDzien = t => new Date(t).toLocaleDateString('pl-PL',{day:'numeric', month:'long', year:'numeric'});

/* sprzątanie po usuniętych funkcjach (dziennik badań, „ostatnio odwiedzane”, gra Kulki) — żeby nie wracały w kopiach */
['prState','prFiltr','prWyB','prWyW','prWyP','recentPages','kulki','kulkiX','kulkiZet','kulkiUl','kulkiDzw','kulkiTryb','kulkiSklep','gierkiRek'].forEach(k=>{ try{ localStorage.removeItem(k); }catch(e){} });
function kopiaDane(){ const d={}; try{ Object.keys(localStorage).forEach(k=>{ if(!KOPIA_POMIN(k)) d[k]=localStorage.getItem(k); }); }catch(e){} if(store.get('notesDuze','')) d.notesState=JSON.stringify(N); return d; }
async function kopiaPobierz(zeZdjeciami){
  const d=kopiaDane(), t=Date.now(), json=JSON.stringify({app:'Pracownia', v:1, t, d}, null, 1);
  let plik=`Orbita-kopia-${todayISO()}.json`, blob=new Blob([json], {type:'application/json'}), dopisek='';
  if(zeZdjeciami && typeof zdjUzywane==='function'){   /* .zip: kopia.json + zdjecia/<id>.jpg (js/34-zip.js, js/37-skrypt-i-zdjecia.js) */
    const Z=[...zdjUzywane()], pliki=[{name:'kopia.json', data:json}]; let brak=0;
    for(let i=0;i<Z.length;i++){ kopiaRender(`Pobieram zdjęcia… ${i+1} / ${Z.length}`);
      const b=await ntzBlob(Z[i]); if(!b){ brak++; continue; }
      pliki.push({name:`zdjecia/${Z[i]}.${/png/.test(b.type)?'png':'jpg'}`, data:new Uint8Array(await b.arrayBuffer())}); }
    blob=zipStworz(pliki); plik=`Orbita-kopia-${todayISO()}.zip`;
    dopisek=` Zdjęcia: ${pliki.length-1}${brak?`, niedostępne: ${brak} (brak połączenia z Dyskiem?)`:''}.`; }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=plik; document.body.appendChild(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  try{ localStorage.setItem('kopiaT', String(t)); }catch(e){}
  cloud(db=>db.collection('cfg').doc('kopia').set({t}));   /* data kopii wspólna dla telefonu i komputera */
  kopiaBtn(); kopiaRender(`Zapisano plik „${plik}” (${Object.keys(d).length} zestawów danych).${dopisek}`);
  if(typeof setOpen!=='undefined' && setOpen && typeof setRender==='function') setRender();
}
async function kopiaWgraj(file){
  if(/\.zip$/i.test(file.name)){   /* kopia ze zdjęciami: zdjęcia do pamięci przeglądarki, dane do podglądu */
    try{ const P=await zipCzytaj(await file.arrayBuffer()), kj=P.find(x=>x.name==='kopia.json'); if(!kj) return kopiaRender('W tym pliku ZIP nie ma kopii tej strony.', true);
      for(const x of P){ const m=/^zdjecia\/([\w-]+)\.(jpg|png)$/.exec(x.name); if(m && typeof ntzPut==='function') await ntzPut(m[1], new Blob([x.data],{type:m[2]==='png'?'image/png':'image/jpeg'})); }
      return kopiaOtworz(new TextDecoder().decode(kj.data), file.name); }
    catch(e){ return kopiaRender('Nie udało się odczytać pliku ZIP.', true); } }
  const r=new FileReader();
  r.onload=()=>kopiaOtworz(r.result, file.name);
  r.onerror=()=>kopiaRender('Nie udało się odczytać pliku.', true);
  r.readAsText(file);
}
function kopiaOtworz(tekst, nazwa){ const file={name:nazwa}, r={result:tekst};
  { let j=null; try{ j=JSON.parse(r.result); }catch(e){}
    const zDysku=j&&j.v===2&&j.k&&typeof j.k==='object';   /* kopia z Dysku: kolekcje z Arkusza */
    if(!j || j.app!=='Pracownia' /* dawna nazwa strony, znacznik formatu kopii: nie zmieniać */ || !(zDysku||(j.d && typeof j.d==='object'))) return kopiaRender('To nie jest plik kopii tej strony.', true);
    try{ sessionStorage.setItem('podglad', JSON.stringify({t:+j.t||0, plik:file.name, d:j.d||{}, ...(zDysku?{k:j.k}:{})})); }
    catch(e){ return kopiaRender('Plik jest za duży, żeby go otworzyć w podglądzie.', true); }
    location.reload(); }
}
/* data ostatniej kopii z innego urządzenia (z Arkusza) — bierzemy nowszą */
function kopiaFromCloud(t){ t=+t||0; if(t<=kopiaT()) return; try{ localStorage.setItem('kopiaT', String(t)); }catch(e){} kopiaBtn(); if(kopiaOpen) kopiaRender(); }
function kopiaKoniec(){ try{ sessionStorage.removeItem('podglad'); }catch(e){} location.reload(); }

/* ——— kopie na Dysku ——— */
let kopiaL=null, kopiaM=null, kopiaDMsg='';   /* lista kopii · zajęte miejsce · komunikat */
const kopiaMozna = () => !PODGLAD && !!skPolaczenie() && !!gdb && gdb.wersja()>=5;
/* raz dziennie, po udanej synchronizacji (woła js/12); skrypt sam pilnuje, żeby z kilku urządzeń powstała jedna */
let kopiaPyta=0;
function kopiaDnia(){ if(kopiaPyta||!(gdb&&gdb.wersja&&gdb.wersja()>=5)||PODGLAD||new Date(+store.get('kopiaDyskT','0')).toDateString()===new Date().toDateString()) return;
  kopiaPyta=setTimeout(async()=>{ try{ await skGet('kopiaDnia'); store.set('kopiaDyskT',String(Date.now())); kopiaBtn(); kopiaPyta=0; }catch(e){ console.warn('Kopia na Dysku:',e); setTimeout(()=>{ kopiaPyta=0; },6e5); } }, 8000); }
async function kopiaWczytaj(){ if(!kopiaMozna()) return; kopiaDMsg=kopiaL?'':'Wczytuję listę…'; kopiaRender();
  try{ const [l,m]=await Promise.all([skGet('kopieLista'),skGet('miejsce').catch(()=>null)]); kopiaL=l; kopiaM=m; kopiaDMsg=''; }catch(e){ kopiaDMsg='Nie udało się połączyć z Dyskiem.'; } kopiaRender(); }
const kopiaNazwa = x => new Date(x.kiedy).toLocaleDateString('pl-PL',{weekday:'short',day:'numeric',month:'long',year:'numeric'})+', '+new Date(x.kiedy).toLocaleTimeString('pl-PL',{hour:'2-digit',minute:'2-digit'})+(/przed-przywroceniem/.test(x.nazwa)?' (przed przywróceniem)':'');
async function kopiaAkcja(a, id, b){
  if(a==='dwroc'&&!b.dataset.pewne){ b.dataset.pewne='1'; b.textContent='Na pewno?'; b.classList.add('armed'); setTimeout(()=>{ if(b.isConnected){ delete b.dataset.pewne; b.textContent='Przywróć'; b.classList.remove('armed'); } },4000); return; }
  kopiaDMsg={dteraz:'Robię kopię…',dzob:'Otwieram kopię…',dpob:'Pobieram…',dwroc:'Przywracam dane. Nie zamykaj strony…'}[a]; kopiaRender();
  try{
    if(a==='dteraz'){ kopiaL=await skGet('kopiaTeraz'); store.set('kopiaDyskT',String(Date.now())); kopiaBtn(); kopiaDMsg='Kopia jest na Dysku.'; }
    else if(a==='dwroc'){ gdb.porzuc(); const w=await skPost({akcja:'kopiaPrzywroc', id}); kopiaDMsg=`Przywrócono (${w.wpisy} wpisów). Odświeżam stronę…`; kopiaRender(); return setTimeout(()=>location.reload(),1200); }
    else { const w=await skGet('kopiaPobierz',{id}); if(a==='dzob'){ kopiaDMsg=''; return kopiaOtworz(w.tekst, w.nazwa); }
      const l=document.createElement('a'); l.href=URL.createObjectURL(new Blob([w.tekst],{type:'application/json'})); l.download=w.nazwa.replace(/\.gz$/,''); document.body.appendChild(l); l.click(); setTimeout(()=>{ URL.revokeObjectURL(l.href); l.remove(); },1500); kopiaDMsg=''; }
  }catch(e){ kopiaDMsg='Nie udało się: '+e.message; } kopiaRender(); }
function kopiaDyskHtml(){
  if(PODGLAD||!skPolaczenie()) return '';
  if(!kopiaMozna()) return !(gdb&&gdb.wersja())?'':`<div class="kp-card"><span class="label">Kopie na Dysku Google</span><b>Codzienna kopia czeka na skrypt</b><p>Zaktualizuj skrypt Google: Ustawienia → Synchronizacja. Potem strona sama zapisze kopię raz dziennie.</p></div>`;
  const mb=zdjMB, M=kopiaM, suma=M?M.foldery.reduce((s,f)=>s+f.rozm,0):0, gb=v=>fmt(v/2**30,1)+' GB';
  return `<div class="kp-card"><span class="label">Kopie na Dysku Google</span><b class="kp-when">${kopiaL?(kopiaL.length?kopiaNazwa(kopiaL[0]):'jeszcze żadnej'):'robią się same raz dziennie'}</b>
    <p>Cała baza z Arkusza, spakowana. Zostaje 14 ostatnich dni i po jednej kopii z 6 wcześniejszych miesięcy.</p>
    <button type="button" class="kp-sec" data-kp="dteraz">Zrób kopię teraz</button>
    ${kopiaL&&kopiaL.length?`<details class="kp-dl"><summary>Wszystkie kopie (${kopiaL.length}, ${mb(kopiaL.reduce((s,x)=>s+x.rozmiar,0))})</summary>${kopiaL.map(x=>`<div class="kp-d"><span><b>${esc(kopiaNazwa(x))}</b><small>${mb(x.rozmiar)}</small></span><div>${[['dzob','Zobacz'],['dpob','Pobierz'],['dwroc','Przywróć']].map(([a,t])=>`<button type="button" class="td-btn" data-kp="${a}" data-id="${esc(x.id)}">${t}</button>`).join('')}</div></div>`).join('')}<p>„Przywróć” zamienia obecne dane na te z kopii. Obecny stan zapisze się wcześniej jako osobna kopia.</p></details>`:''}
    ${M?`<div class="kp-m"><span>Strona zajmuje na Dysku <b>${mb(suma)}</b></span>${M.foldery.filter(f=>f.ile).map(f=>`<small>${esc(f.opis)}: ${mb(f.rozm)}</small>`).join('')}${M.limit>0?`<i aria-hidden="true"><u style="width:${Math.min(100,M.uzyte/M.limit*100).toFixed(1)}%"></u></i><small>Całe konto Google (razem z Gmailem i Zdjęciami): ${gb(M.uzyte)} z ${gb(M.limit)}</small>`:''}</div>`:''}
    ${kopiaDMsg?`<p class="kp-msg" role="status">${esc(kopiaDMsg)}</p>`:''}</div>`;
}

/* ——— panel (wygląd jak skrzynka: z prawej na komputerze, od dołu na telefonie) ——— */
let kopiaOpen=false;
function kopiaRender(msg, err){
  let sc=$('#kpScrim'), pn=$('#kpPanel');
  if(!kopiaOpen){ sc&&sc.remove(); pn&&pn.remove(); document.body.classList.remove('sk-lock'); return; }
  if(!pn){ sc=document.createElement('div'); sc.id='kpScrim'; sc.className='sk-scrim'; sc.dataset.kp='close'; document.body.appendChild(sc);
    pn=document.createElement('aside'); pn.id='kpPanel'; pn.className='sk-panel kp-panel'; pn.setAttribute('role','dialog'); pn.setAttribute('aria-label','Kopia zapasowa'); document.body.appendChild(pn); }
  document.body.classList.add('sk-lock');
  const t=kopiaT(), due=kopiaDue();
  const otw=pn.querySelector('.kp-dl[open]'), bd=pn.querySelector('.kp-body'), y=bd?bd.scrollTop:0;
  pn.innerHTML=`<div class="sk-head"><div><span class="label">Dane strony</span><h2>Kopia zapasowa</h2></div><button type="button" class="sk-close" data-kp="close" aria-label="Zamknij">✕</button></div>
    <div class="kp-body">
      ${PODGLAD?`<div class="kp-card kp-pv"><b>Teraz oglądasz kopię</b><p>${esc(PODGLAD.plik||'plik')}${PODGLAD.t?' · z '+kopiaDzien(PODGLAD.t):''}. Zmiany w podglądzie nie są nigdzie zapisywane.</p><button type="button" class="kp-main" data-kp="end">Zakończ podgląd</button></div>`:''}
      <div class="kp-card${due?' due':''}">
        <span class="label">Kopia na urządzenie</span>
        <b class="kp-when">${t?kopiaDzien(t):'jeszcze nie zrobiona'}</b>
        <p>${due?(t?`Minęło ${Math.floor((Date.now()-t)/864e5)} dni — czas na nową.`:'Zrób pierwszą kopię.'):''} Plik zawiera wszystkie dane strony: finanse, treningi, plany, notatki, To-Do, CV, gry i resztę.</p>
        <button type="button" class="kp-main" data-kp="get"${PODGLAD?' disabled title="Najpierw zakończ podgląd"':''}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.5 8 10l3.5-3.5M2.5 13.5h11"/></svg>Pobierz kopię</button>
        <button type="button" class="kp-sec" data-kp="getzip"${PODGLAD?' disabled':''} title="Plik .zip: dane + wszystkie zdjęcia z notatek i badań">Kopia ze zdjęciami (.zip)</button>
      </div>
      ${kopiaDyskHtml()}
      <div class="kp-card">
        <span class="label">Wgraj dane</span>
        <b>Podgląd starej kopii</b>
        <p>Otwiera plik kopii (np. sprzed dwóch lat) tylko w tej karcie: przeglądasz i analizujesz stare dane, a obecne zostają nietknięte i nic nie trafia do Arkusza.</p>
        <label class="kp-file"><input type="file" accept=".json,.zip,application/json,application/zip" data-kp="file"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13V5M4.5 8.5 8 5l3.5 3.5M2.5 2.5h11"/></svg>Wgraj kopię…</label>
      </div>
      ${msg?`<p class="kp-msg${err?' err':''}" role="status">${esc(msg)}</p>`:''}
      <p class="kp-note">Kopia na Dysku i Arkusz są na tym samym koncie Google. Raz na miesiąc pobierz też plik na komputer.</p>
    </div>`;
  if(otw){ const d=pn.querySelector('.kp-dl'); if(d) d.open=true; } pn.querySelector('.kp-body').scrollTop=y;
}
/* przycisk w nagłówku: kropka = minął tydzień */
function kopiaBtn(){ const b=$('#kpBtn'); if(!b) return; const due=kopiaDue(); b.classList.toggle('due',due);
  b.title=PODGLAD?'Podgląd kopii — kliknij, by zakończyć':due?'Kopia zapasowa — minął tydzień, zrób nową':'Kopia zapasowa'; }
(function(){
  const tools=document.querySelector('.hdr-tools'); if(!tools) return;
  tools.insertAdjacentHTML('afterbegin', `<button type="button" class="sk-btn kp-btn${PODGLAD?' pv':''}" id="kpBtn" data-kp="open" aria-label="Kopia zapasowa">
    <svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8V6"/><path d="M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8"/></svg>
    <span class="kp-dot" aria-hidden="true"></span></button>`);
  kopiaBtn();
  if(PODGLAD){   /* pasek u góry, cały czas widoczny */
    document.body.insertAdjacentHTML('afterbegin', `<div class="kp-bar" role="status"><span><b>Podgląd kopii</b> ${PODGLAD.t?'z '+kopiaDzien(PODGLAD.t):''} — zmiany nie są zapisywane</span><button type="button" data-kp="end">Zakończ podgląd</button></div>`);
    document.body.classList.add('kp-on'); }
})();
document.addEventListener('click', e=>{
  const b=e.target.closest('[data-kp]'); if(!b || b.dataset.kp==='file') return;
  const a=b.dataset.kp;
  if(a==='open'){ kopiaOpen=true; kopiaRender(); return kopiaWczytaj(); }
  if(/^d(teraz|zob|pob|wroc)$/.test(a)) return kopiaAkcja(a, b.dataset.id, b);
  if(a==='close'){ kopiaOpen=false; return kopiaRender(); }
  if(a==='get') return kopiaPobierz();
  if(a==='getzip') return kopiaPobierz(true);
  if(a==='end') return kopiaKoniec();
});
document.addEventListener('change', e=>{ if(e.target.dataset && e.target.dataset.kp==='file' && e.target.files[0]) kopiaWgraj(e.target.files[0]); });
document.addEventListener('keydown', e=>{ if(kopiaOpen && e.key==='Escape'){ kopiaOpen=false; kopiaRender(); } });
