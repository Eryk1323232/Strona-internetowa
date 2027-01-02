/* ════════════════════════════════════════════════════════════════════════
   SYNCHRONIZACJA Z CHMURĄ
   ════════════════════════════════════════════════════════════════════════
   Dane idą do Arkusza Google przez Google Apps Script (apps-script/Kod.gs), jeśli podano
   adres i hasło: ⚙ → Synchronizacja, js/00-ustawienia.js (ARKUSZ_URL, ARKUSZ_KLUCZ)
   albo link ?arkusz=…&klucz=…. Bez tego wszystko zapisuje się tylko w przeglądarce (localStorage).

   Wszystkie podstrony zapisują dane tym samym poleceniem:
     cloud(db => db.collection('nazwa').doc(id).set({...}) / .update({...}) / .delete())
   i nasłuchują zmian przez db.collection('nazwa').onSnapshot(...).
   arkuszDb() niżej obsługuje te polecenia (zapis w kolejce, odczyt co 30 s).
   ════════════════════════════════════════════════════════════════════════ */

/* ——— adres i hasło Arkusza: z linku (?arkusz=…&klucz=…), z pamięci przeglądarki albo z js/00-ustawienia.js ——— */
function arkuszUstawienia(){
  try{
    /* link na drugie urządzenie: #polacz?arkusz=…&klucz=… (część po # nie trafia na żaden serwer); starszy zapis ?arkusz=… też działa */
    if(location.hash.startsWith('#polacz?')){ const h=new URLSearchParams(location.hash.slice(8)); if(h.get('arkusz')){ store.set('arkuszUrl',h.get('arkusz')); store.set('arkuszKlucz',h.get('klucz')||''); } history.replaceState(null,'',location.pathname+location.search+'#start'); }
    const q=new URLSearchParams(location.search);
    if(q.has('arkusz')){
      if(q.get('arkusz')==='off'){ localStorage.removeItem('arkuszUrl'); localStorage.removeItem('arkuszKlucz'); }
      else { store.set('arkuszUrl', q.get('arkusz')); store.set('arkuszKlucz', q.get('klucz')||''); }
      q.delete('arkusz'); q.delete('klucz');
      history.replaceState(null,'', location.pathname+(q.toString()?'?'+q:'')+location.hash);   /* hasło znika z paska adresu */
    }
  }catch(e){}
  const url=store.get('arkuszUrl','') || (typeof ARKUSZ_URL==='string'?ARKUSZ_URL:'');
  const klucz=store.get('arkuszKlucz','') || (typeof ARKUSZ_KLUCZ==='string'?ARKUSZ_KLUCZ:'');
  return /^https:\/\/script\.google(usercontent)?\.com\//.test(url) ? {url:url.trim(), klucz} : null;
}

/* czy wysłać dane z przeglądarki do pustej kolekcji? Tylko przy pierwszym połączeniu tego urządzenia;
   później pusta karta znaczy „wszystko usunięto”, a nie „wyślij moje stare dane”
   (inaczej usunięte wpisy wracałyby z innego urządzenia). */
const wyslijLokalne = () => !!(gdb && gdb.pierwszyRaz);

/* ——— „baza” na Arkuszu Google ———
   • zapisy trafiają do kolejki (zapamiętanej w przeglądarce — przetrwają brak internetu i odświeżenie),
     wysyłane paczką w tle po ok. 1 s; Arkusz w odpowiedzi odsyła aktualny stan wszystkich danych,
   • co 30 s (i po powrocie do karty) strona pobiera stan z Arkusza — zmiany z telefonu widać na laptopie,
   • dopóki coś czeka w kolejce, pobrane dane są „nakładane” na niewysłane zmiany, więc nic nie mignie wstecz,
   • bez zmian w Arkuszu odpowiedź to sam znacznik (od = stempel), pełne dane co najmniej co 30 min; po zapisie tak samo (przyjete), jeśli nikt inny nic nie zmienił,
   • długie wartości (notatka, tabela) skrypt trzyma w plikach na Dysku; tu przychodzi odnośnik {$plik, s: skrót}, a treść
     jest pobierana raz i pamiętana pod skrótem (pamięć „orbita-duze”),
   • zmiana, której Arkusz nie przyjął, jest odkładana i nie zatrzymuje pozostałych. Do skryptu starszego niż 5
     za długa wartość w ogóle nie idzie: tamten najpierw czyścił kartę, więc po błędzie znikały z niej wszystkie wpisy. */
const DUZE_CACHE = 'orbita-duze', DUZE_MAX = 45000;   /* DUZE_MAX = KOMORKA_MAX w Kod.gs */
/* skrót treści — ta sama funkcja co w Kod.gs */
function duzeSkrot(t){ let a=0xdeadbeef, b=0x41c6ce57;
  for(let i=0;i<t.length;i++){ const c=t.charCodeAt(i); a=Math.imul(a^c,2654435761); b=Math.imul(b^c,1597334677); }
  a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909); b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
  return (4294967296*(2097151&b)+(a>>>0)).toString(36); }
const duzeTekst = v => typeof v==='string'?v:v&&typeof v==='object'?'json:'+JSON.stringify(v):'';   /* tak samo zapisuje Kod.gs */
const duzeWart = t => { if(t.startsWith('json:')){ try{ return JSON.parse(t.slice(5)); }catch(e){} } return t; };
function arkuszDb(url, klucz){
  const QK='arkuszKolejka', subs={}, last={};
  let dane=null, kolejka=[], wLocie=new Set(), timer=null, blad=false, startOk=false;
  let serwer=(typeof skryptStan!=='undefined'&&skryptStan&&skryptStan.v)||0, stempel='', ostPelne=0, ileNaraz=300, nrZap=0, nrOst=0, wstrz='', czeka=false;
  const odlozone=new Map(), duze=new Map();   /* zmiana → powód odmowy · skrót → treść */
  try{ kolejka=JSON.parse(store.get(QK,'[]'))||[]; }catch(e){ kolejka=[]; }
  kolejka.forEach(o=>{ if(o.c==='notatki'&&o.d&&o.d.h) o.d.h=ntOdchudz(String(o.d.h)); });   /* wzory bez kodu wyświetlania (js/06) */
  const zapiszKolejke=()=>store.set(QK, JSON.stringify(kolejka));

  const adres = extra => url+(url.includes('?')?'&':'?')+'klucz='+encodeURIComponent(klucz)+'&t='+Date.now()+(extra||'');
  const json = async r => { const j=await r.json(); if(!j.ok){ const e=new Error(j.blad||'Błąd Arkusza'); e.serwer=true; throw e; } serwer=+j.wer||Math.min(serwer,4); return j; };
  /* POST nie przeszedł → zapis przez GET, ale tylko do końca tej sesji: jednorazowa przerwa w sieci nie może na stałe
     przełączyć przeglądarki na GET (długie notatki nie mieszczą się w adresie i wysyłka staje z „Failed to fetch”) */
  let tylkoGet = false; try{ localStorage.removeItem('arkuszTylkoGet'); }catch(e){}
  /* zapis przez GET: zmiany w adresie, w paczkach po ~6 000 znaków (limit długości adresu) */
  async function wyslijGetem(ops){
    let w=null, paczka=[], poz=0; const odrzucone=[];
    const wyslijPaczke = async () => { if(!paczka.length) return;
      const op=encodeURIComponent(JSON.stringify(paczka));
      const j = op.length>7000   /* jedna duża zmiana (np. długa notatka) — w adresie się nie zmieści, więc tylko POST */
        ? await json(await fetch(url, {method:'POST', body:JSON.stringify({klucz, w:5, ops:paczka})}))
        : await json(await fetch(adres('&w=5&ops='+op)));
      if(j.zapisano!==paczka.length) throw new Error('Kod.gs w Arkuszu jest starszy niż strona — wklej nowy Kod.gs i wdróż nową wersję');
      (j.odrzucone||[]).forEach(x=>odrzucone.push({...x, i:x.i+poz})); poz+=paczka.length; w=j; paczka=[]; };
    for(const o of ops){
      if(paczka.length && encodeURIComponent(JSON.stringify([...paczka,o])).length>6000) await wyslijPaczke();
      paczka.push(o);
    }
    await wyslijPaczke();
    return {...w, odrzucone};
  }
  /* po zmianie hasła w Kod.gs (js/37) to urządzenie samo przechodzi na nowe */
  async function wywolaj(body){
    try{ return await wyw(body); }
    catch(e){ const n=store.get('arkuszKluczNowy',''); if(!n||!/Złe hasło/.test(e.message)) throw e; const st=klucz; klucz=n;
      try{ const w=await wyw(body); store.set('arkuszKlucz',n); localStorage.removeItem('arkuszKluczNowy'); if(setOpen) setRender(); return w; }catch(e2){ klucz=st; throw e2; } }
  }
  async function wyw(body){   /* → {dane, stempel, bezZmian?, przyjete?, odrzucone?} */
    if(!body) return json(await fetch(adres('&w=5'+(dane&&!blad&&!wstrz&&stempel&&Date.now()-ostPelne<18e5?'&od='+encodeURIComponent(stempel):''))));
    if(!tylkoGet){
      try{ return await json(await fetch(url, {method:'POST', body:JSON.stringify({klucz, w:5, ops:body, ...(dane&&!blad&&!wstrz&&stempel?{od:stempel}:{})})})); }   /* text/plain — bez zapytań „preflight” */
      catch(e){ if(!(e instanceof TypeError)) throw e; }          /* „Failed to fetch” — spróbuj przez GET */
    }
    const d=await wyslijGetem(body);
    tylkoGet=true;
    return d;
  }
  /* odnośniki do plików na Dysku → treść (z pamięci albo z Dysku) */
  async function rozwin(d){
    const L=[]; Object.values(d||{}).forEach(docs=>docs.forEach(x=>Object.keys(x.data).forEach(h=>{ const v=x.data[h]; if(v&&typeof v==='object'&&v.$plik) L.push([x.data,h,v]); })));
    let c=null; if(L.length) try{ c=await caches.open(DUZE_CACHE); }catch(e){}
    const kl=s=>location.origin+'/__duze/'+s;
    for(const [o,h,v] of L){
      let t=duze.get(v.s);
      if(t===undefined && c){ const m=await c.match(kl(v.s)).catch(()=>null); if(m) t=await m.text(); }
      if(t===undefined){
        try{ t=(await json(await fetch(adres('&akcja=duzyPobierz&id='+encodeURIComponent(v.$plik))))).dane.tekst; }
        catch(e){ if(!/Nie ma takiego pliku/.test(e.message)) throw e; o[h]='Nie ma pliku z tą treścią na Dysku Google. Sprawdź kosz Dysku albo kopię zapasową.'; continue; } }
      if(!duze.has(v.s)){ duze.set(v.s,t); if(c) c.put(kl(v.s), new Response(t)).catch(()=>{}); }
      o[h]=duzeWart(t);
    }
    const maja=new Set(L.map(x=>x[2].s)); [...duze.keys()].forEach(k=>{ if(!maja.has(k)) duze.delete(k); });
    if(c) c.keys().then(K=>K.forEach(k=>{ if(!maja.has(k.url.split('/').pop())) c.delete(k); })).catch(()=>{});
    return d;
  }
  /* stan z Arkusza + niewysłane zmiany z kolejki */
  function nalozone(ops){
    const m={};
    Object.entries(dane||{}).forEach(([c,docs])=>{ m[c]=new Map(docs.map(d=>[d.id,{...d.data}])); });
    (ops||kolejka).forEach(o=>{ const mm=m[o.c]||(m[o.c]=new Map());
      if(o.op==='delete') mm.delete(o.id); else if(o.op==='set') mm.set(o.id,{...o.d}); else mm.set(o.id,{...(mm.get(o.id)||{}), ...o.d}); });
    return m;
  }
  function migawka(m,c){ const docs=[...(m[c]||new Map()).entries()].map(([id,v])=>({id, data:()=>v})); return {empty:!docs.length, docs, size:docs.length}; }
  /* powiadom podstrony — tylko o kolekcjach, które naprawdę się zmieniły */
  function rozeslij(wszystko){
    if(!dane) return; const m=nalozone(); czeka=false;
    Object.keys(subs).forEach(c=>{ const snap=migawka(m,c), sig=JSON.stringify(snap.docs.map(d=>[d.id,d.data()]));
      if(!wszystko && last[c]===sig) return; last[c]=sig;
      subs[c].forEach(([cb])=>{ try{ if(cb(snap)==='czeka'){ czeka=true; delete last[c]; } }catch(e){ delete last[c]; console.error(e); window.arkuszBlad=`błąd przy wczytywaniu „${c}”: ${e&&e.message||e}`; } }); });
  }
  const zgloszenie = e => { window.arkuszBlad=(/Złe hasło/.test(e&&e.message)?'Hasło do danych się zmieniło. Na urządzeniu, które działa: Ustawienia → Synchronizacja → „Kopiuj link na drugie urządzenie”, i otwórz go tutaj.':String(e&&e.message||e))+(kolejka.length?` (czeka na wysłanie: ${kolejka.length})`:''); };
  function zgloszBlad(e){ console.warn('Arkusz Google:', e); blad=true; zgloszenie(e); Object.values(subs).flat().forEach(([,err])=>{ try{ err&&err(e); }catch(_){} }); }
  /* kolekcja, której pole jest właśnie edytowane, odkłada nowe dane ('czeka'); wchodzą po wyjściu z pola */
  document.addEventListener('focusout', ()=>{ if(czeka) setTimeout(()=>{ if(czeka) rozeslij(); },400); });
  /* szybka odpowiedź może przyjść, zanim wczytają się dalsze pliki js — wtedy poczekaj, bo dane nie miałyby gdzie trafić */
  const gotowa = document.readyState==='loading' ? new Promise(r=>document.addEventListener('DOMContentLoaded',r)) : null;
  async function sukces(w, nr, paczka){
    await gotowa;
    if(w.bezZmian){ if(nr>nrOst) nrOst=nr; if(czeka) rozeslij(); return; }
    if(w.przyjete){ nrOst=Math.max(nr,nrOst); const m=nalozone(paczka); dane=Object.fromEntries(Object.entries(m).map(([c,mm])=>[c,[...mm].map(([id,data])=>({id,data}))])); stempel=w.stempel||''; window.arkuszBlad=''; return rozeslij(); }
    const d=await rozwin(w.dane); if(nr<nrOst) return; nrOst=nr;   /* spóźniona odpowiedź nie cofa nowszej */
    stempel=w.stempel||''; ostPelne=Date.now(); window.arkuszBlad='';
    /* Arkusz ma już jakiekolwiek dane (z innego urządzenia albo z importu) → niczego z przeglądarki nie dosyłaj */
    if(!startOk && Object.values(d||{}).some(a=>a.length)) db.pierwszyRaz=false;
    const byl=wstrz; wstrz=powodStop();
    dane=d; store.set('arkuszPolaczono', url); const odswiezWszystko=blad||!startOk||(byl&&!wstrz); blad=false; startOk=true; rozeslij(odswiezWszystko); db.pierwszyRaz=false;
    if(wstrz){ zgloszenie(wstrz); const s=syncState!=='err'&&Object.values(subs)[0]; if(s&&s[0][1]) s[0][1](); } typeof kopiaDnia==='function'&&kopiaDnia(); }

  /* zmiany, które na razie nie pójdą: odrzucone przez Arkusz albo za długie dla starego skryptu */
  const zaDluga = o => serwer<5 && Object.values(o.d||{}).some(v=>duzeTekst(v).length>49000);
  const nazwaOp = o => { const n=o.d&&(o.d.t||o.d.n); return n&&typeof n==='string'?`„${n.slice(0,40)}”`:`wpis w „${o.c}”`; };
  function powodStop(){ const z=kolejka.find(zaDluga); if(z) return `${nazwaOp(z)} nie mieści się w Arkuszu i jest tylko na tym urządzeniu. Zaktualizuj skrypt: Ustawienia → Synchronizacja.`;
    const o=kolejka.find(x=>odlozone.has(x)); return o?`Arkusz nie przyjął zmiany ${nazwaOp(o)}: ${odlozone.get(o)}`:''; }
  function odloz(o, powod){ const p=kolejka.find(x=>x!==o&&x.c===o.c&&x.id===o.id&&kolejka.indexOf(x)>kolejka.indexOf(o));
    if(p){ kolejka=kolejka.filter(x=>x!==o); if(p.op==='update'&&o.op!=='delete'){ p.op=o.op; p.d={...o.d,...p.d}; } return; }   /* jest już nowsza zmiana tego wpisu */
    odlozone.set(o, powod); setTimeout(()=>{ odlozone.delete(o); if(kolejka.includes(o)) wyslij(); }, 120000); }
  async function wyslij(){
    clearTimeout(timer); timer=null;
    if(wLocie.size) return;
    const paczka=kolejka.filter(o=>!odlozone.has(o)&&!zaDluga(o)).slice(0,ileNaraz); if(!paczka.length) return;
    wLocie=new Set(paczka); const nr=++nrZap;
    try{
      paczka.forEach(o=>Object.values(o.d||{}).forEach(v=>{ const t=duzeTekst(v); if(t.length>DUZE_MAX) duze.set(duzeSkrot(t),t); }));   /* tego, co sami wysyłamy, nie trzeba potem pobierać */
      const w=await wywolaj(paczka), zle=new Map((w.odrzucone||[]).map(x=>[paczka[x.i],x.blad]));
      kolejka=kolejka.filter(o=>!wLocie.has(o)||zle.has(o)); zle.forEach((b,o)=>o&&odloz(o,b)); zapiszKolejke(); wLocie=new Set(); ileNaraz=300;
      await sukces(w,nr,paczka); if(kolejka.some(o=>!odlozone.has(o)&&!zaDluga(o))) wyslij(); }
    catch(e){ const byly=wLocie.size; wLocie=new Set();
      /* odmowa Arkusza (nie brak sieci): szukaj winnej zmiany, dzieląc paczkę na pół */
      if(byly && e.serwer && !/hasło|KLUCZ/.test(e.message)){ if(paczka.length>1) ileNaraz=Math.ceil(paczka.length/2); else { odloz(paczka[0],e.message); ileNaraz=300; } zapiszKolejke(); zgloszBlad(e); timer=setTimeout(wyslij, 2000); return; }
      zgloszBlad(e); timer=setTimeout(wyslij, 15000); }   /* ponów za 15 s */
  }
  async function pobierz(){
    if(wLocie.size||kolejka.some(o=>!odlozone.has(o)&&!zaDluga(o))) return wyslij();
    const nr=++nrZap;
    try{ await sukces(await wywolaj(null),nr); if(kolejka.length) wyslij(); }catch(e){ zgloszBlad(e); }   /* po aktualizacji skryptu ruszą też wstrzymane */
  }
  /* dodanie zmiany do kolejki; kolejne zmiany tego samego wpisu łączą się w jedną */
  function dodaj(op){
    const i=kolejka.findIndex(o=>!wLocie.has(o) && o.c===op.c && o.id===op.id);
    if(i<0) kolejka.push(op);
    else if(op.op==='update') kolejka[i] = kolejka[i].op==='delete' ? {...op, op:'set'} : {...kolejka[i], d:{...kolejka[i].d, ...op.d}};
    else kolejka[i]=op;
    zapiszKolejke(); clearTimeout(timer); timer=setTimeout(wyslij, 900);
    return Promise.resolve();
  }
  const czysc = d => JSON.parse(JSON.stringify(d||{}));   /* bez undefined, funkcji itp. */

  const FK='arkuszPolaczono', pierwszyRaz = store.get(FK,'')!==url;
  const db = {
    arkusz:true,
    wersja:()=>serwer,   /* wersja Kod.gs z ostatniej odpowiedzi */
    odswiez:()=>pobierz(),
    porzuc:()=>{ kolejka=[]; zapiszKolejke(); },   /* przed przywróceniem kopii */
    pierwszyRaz,   /* to urządzenie łączy się z tym Arkuszem pierwszy raz */
    collection:c=>({
      doc:id=>({
        set:d=>dodaj({op:'set', c, id:String(id), d:czysc(d)}),
        update:d=>dodaj({op:'update', c, id:String(id), d:czysc(d)}),
        delete:()=>dodaj({op:'delete', c, id:String(id)})
      }),
      onSnapshot:(cb,err)=>{ (subs[c]=subs[c]||[]).push([cb,err]);
        if(dane){ const snap=migawka(nalozone(),c); last[c]=JSON.stringify(snap.docs.map(d=>[d.id,d.data()])); cb(snap); }
        return ()=>{ subs[c]=subs[c].filter(x=>x[0]!==cb); }; }
    }),
    start(){
      pobierz();
      setInterval(()=>{ if(document.visibilityState==='visible') pobierz(); }, 30000);
      document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') pobierz(); });
      window.addEventListener('online', wyslij);
      window.addEventListener('pagehide', ()=>{ if(kolejka.length && !wLocie.size && navigator.sendBeacon)   /* zamknięcie karty — wyślij resztę */
        navigator.sendBeacon(url, new Blob([JSON.stringify({klucz, ops:kolejka.filter(o=>!odlozone.has(o)&&!zaDluga(o))})],{type:'text/plain'})); });
    }
  };
  return db;
}

/* podgląd kopii z Dysku (js/20): kolekcje z pliku zamiast Arkusza, zapis nic nie robi */
const podgladDb = k => { const nic=()=>Promise.resolve(); return { arkusz:true, pierwszyRaz:false, collection:c=>({ doc:()=>({set:nic,update:nic,delete:nic}),
  onSnapshot:cb=>{ const docs=(k[c]||[]).map(x=>({id:x.id, data:()=>x.data||{}})); cb({empty:!docs.length, docs, size:docs.length}); } }) }; };

(async()=>{
  if(PODGLAD && !PODGLAD.k) return;                /* podgląd kopii z pliku — bez chmury */
  if(PODGLAD && document.readyState==='loading') await new Promise(r=>addEventListener('DOMContentLoaded',r));   /* dane są od razu, więc poczekaj na resztę plików js */
  const ark = PODGLAD || arkuszUstawienia();
  if(!ark) return;                                 /* brak Arkusza — zapis tylko w przeglądarce */
  syncState='wait';
  const timer = setTimeout(()=>{ if(syncState==='wait'){ syncState='err'; if(!window.arkuszBlad) window.arkuszBlad='Arkusz nie odpowiedział w ciągu 25 s'; refreshAll(); } }, 25000);
  const fail = ()=>{ clearTimeout(timer); syncState='err'; refreshAll(); };
  const ok = ()=>{ clearTimeout(timer); syncState='cloud'; saveLocal(); refreshAll(); };
  try{
    gdb = PODGLAD ? podgladDb(PODGLAD.k) : arkuszDb(ark.url, ark.klucz);
    if(!gdb){ clearTimeout(timer); syncState='local'; refreshAll(); return; }
    /* pierwsze połączenie z pustą kolekcją (np. świeży Arkusz) → wyślij to, co jest w przeglądarce */
    let gaF=true, maF=true, cfF=true, exF=true, obF=true;
    gdb.collection('garaz').onSnapshot(s=>{ if(gaF&&s.empty&&wyslijLokalne()&&Object.keys(S.garage).length){ gaF=false; Object.keys(S.garage).forEach(id=>cloud(db=>db.collection('garaz').doc(id).set({g:true, n:id}))); return ok(); } gaF=false; const g={}; s.docs.forEach(d=>{const v=d.data(); if(v&&v.g) g[d.id]=true;}); S.garage=g; ok(); }, fail);
    gdb.collection('mag').onSnapshot(s=>{ if(maF&&s.empty&&wyslijLokalne()&&Object.keys(S.mag).length){ maF=false; Object.entries(S.mag).forEach(([id,q])=>cloud(db=>db.collection('mag').doc(id).set({q, n:id}))); return ok(); } maF=false; const m={}; s.docs.forEach(d=>{const v=d.data(); if(v&&typeof v.q==='number') m[d.id]=v.q;}); S.mag=m; ok(); }, fail);
    gdb.collection('cfg').onSnapshot(s=>{ if(cfF&&s.empty&&wyslijLokalne()){ cfF=false;
        cloud(db=>db.collection('cfg').doc('zetony').set({free:S.tok.free, ulep:S.tok.ulep}));
        if(store.get('uklad','')) cloud(db=>db.collection('cfg').doc('uklad').set({j:store.get('uklad',''), u:Date.now()}));
        if(store.get('quickNote','')) cloud(db=>db.collection('cfg').doc('szybkie').set({t:store.get('quickNote',''), u:Date.now()}));
        return ok(); } cfF=false; s.docs.forEach(d=>{ if(d.id==='szybkie'){ quickNoteFromCloud((d.data()||{}).t); } if(d.id==='uklad' && typeof ukZChmury==='function') ukZChmury((d.data()||{}).j); if(d.id==='zakupyHist' && typeof zkHZChmury==='function') zkHZChmury((d.data()||{}).j); if(d.id==='magAlias') mzAlZChmury((d.data()||{}).j); if(d.id==='mxUsuniete') mxUsunieteZChmury((d.data()||{}).j);  if(d.id==='kolAppId' && typeof kolIdZChmury==='function') kolIdZChmury(d.data()||{}); if(d.id==='kolRecz' && typeof kolRZChmury==='function') kolRZChmury((d.data()||{}).j); if(d.id==='skupienie' && typeof foZChmury==='function') foZChmury((d.data()||{}).j); if(d.id==='cwPartie' && typeof sstZChmury==='function') sstZChmury((d.data()||{}).j); if(d.id==='kopia' && typeof kopiaFromCloud==='function'){ kopiaFromCloud((d.data()||{}).t); } if(d.id==='cwiczenia' && typeof cwlFromCloud==='function'){ cwlFromCloud((d.data()||{}).l); } if(d.id==='wotGarazUrl' && typeof gaUrlFromCloud==='function'){ gaUrlFromCloud((d.data()||{}).u); }  if(d.id==='zetony'){const v=d.data()||{}; if(Array.isArray(v.free)&&Array.isArray(v.ulep)) S.tok={free:[...v.free],ulep:[...v.ulep]};} }); ok(); }, fail);
    gdb.collection('exp').onSnapshot(s=>{ if(exF&&s.empty&&wyslijLokalne()&&S.exp.length){ exF=false; fixExp(); S.exp.forEach(r=>{ const {id,...doc}=r; cloud(db=>db.collection('exp').doc(id).set(doc)); }); return ok(); } exF=false; if(!s.empty){ S.exp=s.docs.map(d=>{const v=d.data()||{}; return {id:d.id, nac:String(v.nac), br:+v.br||0, o:+v.o||0, n:String(v.n), mod:+v.mod||0, cz:+v.cz||0, zn:+v.zn||0, pos:+v.pos||0, modOk:!!v.modOk, czOk:!!v.czOk};});
      fixExp().forEach(r=>{ const {id,...doc}=r; cloud(db=>db.collection('exp').doc(id).set(doc)); }); } else fixExp(); ok(); }, fail);
    gdb.collection('oblig').onSnapshot(s=>{ if(obF&&s.empty&&wyslijLokalne()&&S.oblig.length){ obF=false; S.oblig.forEach(r=>{ const {id,...doc}=r; cloud(db=>db.collection('oblig').doc(id).set(doc)); }); return ok(); } obF=false; if(!s.empty){ S.oblig=s.docs.map(d=>{const v=d.data()||{}; return {id:d.id, tier:String(v.tier), n:String(v.n), p:+v.p||0, o:+v.o||0};}); } ok(); }, fail);
    let dkF=true;
    gdb.collection('dyski').onSnapshot(s=>{ if(dkF&&s.empty&&wyslijLokalne()&&DK.length){ dkF=false; DK.forEach(d=>{ const {id,...v}=d; cloud(db=>db.collection('dyski').doc(id).set(v)); }); return ok(); }
      dkF=false; DK=s.docs.map(d=>dkNorm(d.id,d.data())); saveDk(); ok(); }, fail);
    /* WoT → Garaż (js/42-wot-garaz.js): TYLKO odczyt zakładek, które zapisuje projekt Apps Script „WoT Garaż”.
       Stara ręczna lista (kolekcja 'wotGaraz') zostaje w Arkuszu, ale nie jest już wczytywana. */
    gdb.collection('Garaż').onSnapshot(s=>{ gaZChmury(s.docs); ok(); }, fail);
    gdb.collection('Garaż_status').onSnapshot(s=>{ gaStZChmury(s.docs); ok(); }, fail);
    let moeRF=true, pkRF=true;   /* lista czołgów do zmarkowania (js/59-wot-moe.js) */
    gdb.collection('wotWydatki').onSnapshot(s=>{ if(pkRF&&s.empty&&wyslijLokalne()&&PK_L.length){ pkRF=false; PK_L.forEach(pkZapisz); return ok(); } pkRF=false; pkZChmury(s.docs); ok(); }, fail);
    gdb.collection('wotMoe').onSnapshot(s=>{ if(moeRF&&s.empty&&wyslijLokalne()&&MOE_L.length){ moeRF=false; MOE_L.forEach(moeZapisz); return ok(); } moeRF=false; moeZChmury(s.docs); ok(); }, fail);
    let grRF=true;   /* czołgi dodane ręcznie na stronie (js/42-wot-garaz.js) */
    gdb.collection('wotGarazReczne').onSnapshot(s=>{ if(grRF&&s.empty&&wyslijLokalne()&&GA_R.length){ grRF=false; GA_R.forEach(gaRZapisz); return ok(); } grRF=false; gaRZChmury(s.docs); ok(); }, fail);
    gdb.collection('wotGarazCeny').onSnapshot(s=>{ gaCenyZChmury(s.docs); ok(); }, fail);   /* ceny sprzedaży wpisane na stronie */
    gdb.collection('Garaż_konto').onSnapshot(s=>{ gkZChmury(s.docs); ok(); }, fail);   /* zasoby konta → panel obok tytułu (js/44-wot-zasoby.js) */
    let zkF=true;   /* Daily → Listy zakupowe (js/54-zakupy.js) */
    gdb.collection('zakupy').onSnapshot(s=>{ if(zkF&&s.empty&&wyslijLokalne()&&ZK.length){ zkF=false; ZK.forEach(zkPush); if(Object.keys(ZK_H).length) saveZkH(); return ok(); }
      zkF=false; zkZChmury(s.docs); ok(); }, fail);
    let pfF=true;   /* Praca → Pliki (js/51-praca-pliki.js) */
    gdb.collection('prPliki').onSnapshot(s=>{ if(pfF&&s.empty&&wyslijLokalne()&&PF.length){ pfF=false; PF.forEach(pfPush); return ok(); }
      pfF=false; PF=s.docs.map(d=>pfNorm(d.id,d.data())).filter(x=>x.zid); savePf(); pfRefresh(); ok(); }, fail);
    [['T','prTeczki',()=>PT],['B','prTabele',()=>PTB]].forEach(([t,col,L])=>{ let first=true;   /* Praca → Teczki (js/60-praca-teczki.js) */
      gdb.collection(col).onSnapshot(s=>{ if(first&&s.empty&&wyslijLokalne()&&L().length){ first=false; L().forEach(x=>ptWyslij(t+'|'+x.id)); return ok(); }
        first=false; ptZChmury(t,s.docs); ok(); }, fail); });
    let tyF=true;   /* WoT → Tryby (js/45-wot-tryby.js) */
    gdb.collection('wotTryby').onSnapshot(s=>{ if(tyF&&s.empty&&wyslijLokalne()&&TY.length){ tyF=false; TY.forEach(tyPush); return ok(); }
      tyF=false; TY=s.docs.map(d=>tyNorm(d.id,d.data())); saveTy(); tyRefresh(); ok(); }, fail);
    let wzF=true;   /* WoT → Zakupy (js/41-wot-zakupy.js) */
    gdb.collection('wotZakupy').onSnapshot(s=>{ if(wzF&&s.empty&&wyslijLokalne()&&WZ.length){ wzF=false; WZ.forEach(wzPush); return ok(); }
      wzF=false; WZ=s.docs.map(d=>wzNorm(d.id,d.data())); saveWz(); wzRefresh(); ok(); }, fail);
    Object.keys(MXC).forEach(k=>{ let first=true; const col=MXC[k].col;
      gdb.collection(col).onSnapshot(s=>{ if(first&&s.empty&&wyslijLokalne()&&MXS[k].length){ first=false; MXS[k].forEach(m=>{ const {id,...d}=m; cloud(db=>db.collection(col).doc(id).set(d)); }); return ok(); }
        first=false; MXS[k]=s.docs.map(d=>mxNorm(d.id,d.data())); saveMx(k); if(!(mxM&&mxM.mode==='edit')) mxRefresh(); ok(); }, fail); });
    let trF=true;
    gdb.collection('treningi').onSnapshot(s=>{ if(trF&&s.empty&&wyslijLokalne()&&TR.length){ trF=false; TR.forEach(t=>{ const {id,...doc}=t; cloud(db=>db.collection('treningi').doc(id).set(doc)); }); return ok(); }
      trF=false; TR=s.docs.map(d=>trNorm(d.id,d.data())); saveTr(); if(!(trM&&trM.mode==='log')) planRefresh(); typeof trBarRefresh==='function'&&trBarRefresh(); ok(); }, fail);
    let pxF=true;
    gdb.collection('posiadowki').onSnapshot(s=>{ if(pxF&&s.empty&&wyslijLokalne()&&PX.length){ pxF=false; PX.forEach(pxPush); return ok(); }
      pxF=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.xk) return 'czeka'; PX=s.docs.map(d=>pxNorm(d.id,d.data())); savePos(); ok(); }, fail);
    let sbF=true;
    gdb.collection('subskrypcje').onSnapshot(s=>{ if(sbF&&s.empty&&wyslijLokalne()&&SUB.length){ sbF=false; SUB.forEach(subPush); return ok(); }
      sbF=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.sk) return 'czeka'; SUB=s.docs.map(d=>subNorm(d.id,d.data())); saveSub(); ok(); }, fail);
    let bkF1=true, bkF2=true;   /* Pieniądze → Zakłady (bukmacherka) */
    gdb.collection('bukKonta').onSnapshot(s=>{ if(bkF1&&s.empty&&wyslijLokalne()&&BK.konta.length){ bkF1=false; BK.konta.forEach(bkPushK); return ok(); }
      bkF1=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.bk) return 'czeka'; BK.konta=s.docs.map(d=>bkKNorm(d.id,d.data())); saveBk(); ok(); }, fail);
    gdb.collection('bukOps').onSnapshot(s=>{ if(bkF2&&s.empty&&wyslijLokalne()&&BK.ops.length){ bkF2=false; BK.ops.forEach(bkPushO); return ok(); }
      bkF2=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.bk) return 'czeka'; BK.ops=s.docs.map(d=>bkONorm(d.id,d.data())); saveBk(); ok(); }, fail);
    let bkF3=true;
    gdb.collection('bukCfg').onSnapshot(s=>{
      if(bkF3&&s.empty&&wyslijLokalne()&&bkLimit){ bkF3=false; saveLimit(); return ok(); }
      bkF3=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.bk) return 'czeka'; const d=s.docs.find(x=>x.id==='limit'); bkLimit=d?Math.max(0,+(d.data()||{}).v||0):0; store.set('bukLimit',String(bkLimit)); ok(); }, fail);
    let fnF1=true, fnF2=true;   /* Pieniądze → Finanse */
    gdb.collection('finOps').onSnapshot(s=>{ if(fnF1&&s.empty&&wyslijLokalne()&&FIN.ops.length){ fnF1=false; FIN.ops.forEach(finPushO); return ok(); }
      fnF1=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.fn) return 'czeka'; FIN.ops=s.docs.map(d=>finONorm(d.id,d.data())); saveFin(); ok(); }, fail);
    gdb.collection('finCfg').onSnapshot(s=>{ if(fnF2&&s.empty&&wyslijLokalne()&&FIN.cfg.u){ fnF2=false; finPushCfg(); return ok(); }
      fnF2=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.fn) return 'czeka'; const d=s.docs.find(x=>x.id==='cfg'); if(d) FIN.cfg=finCfgNorm(d.data()); saveFin(); ok(); }, fail);
    let fnF3=true;
    gdb.collection('finStale').onSnapshot(s=>{ if(fnF3&&s.empty&&wyslijLokalne()&&FIN.stale.length){ fnF3=false; FIN.stale.forEach(finPushS); return ok(); }
      fnF3=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.fn) return 'czeka'; FIN.stale=s.docs.map(d=>finSNorm(d.id,d.data())); saveFin(); ok(); }, fail);
    let plF=true;
    gdb.collection('plany').onSnapshot(s=>{ if(plF&&s.empty&&wyslijLokalne()&&PL.length){ plF=false; PL.forEach(plPush); return ok(); }
      plF=false; const a=document.activeElement; if(a&&a.dataset&&a.dataset.pk) return 'czeka'; PL=s.docs.map(d=>plNorm(d.id,d.data())); savePlans(); ok(); }, fail);
    let gF={w:true,z:true};
    [['waga','w'],['zakupy','z']].forEach(([col,k])=>gdb.collection(col).onSnapshot(s=>{
      if(gF[k]&&s.empty&&wyslijLokalne()&&G[k].length){ gF[k]=false; G[k].forEach(r=>cloud(db=>db.collection(col).doc(r.id).set(gDoc(r)))); return ok(); }
      gF[k]=false; G={...G,[k]:s.docs.map(d=>{ const v=d.data()||{}; return k==='w'?{id:d.id,d:String(v.d||''),v:+v.v||0}:{id:d.id,n:String(v.n||''),shop:String(v.shop||''),q:+v.q||0,p:+v.p||0,url:String(v.url||''),c:+v.c||0}; })}; saveGym(); ok(); }, fail));
    let ntF=true;
    gdb.collection('notatki').onSnapshot(s=>{ if(ntF&&s.empty&&wyslijLokalne()&&N.length){ ntF=false; N.forEach(n=>ntPush(n)); return ok(); }
      ntF=false; const loc=ntPending&&N.find(n=>n.id===ntPending);
      N=s.docs.map(d=>ntNorm(d.id,d.data())); if(loc) N=N.map(n=>n.id===loc.id?loc:n); saveNotes(); ok(); }, fail);
    let ntF2=true;   /* puste foldery notatek */
    gdb.collection('notatkiCfg').onSnapshot(s=>{ if(ntF2&&s.empty&&wyslijLokalne()&&NT_FOLD.length){ ntF2=false; ntSaveFold(); return ok(); }
      ntF2=false; const d=s.docs.find(x=>x.id==='foldery'); if(d){ const L=(d.data()||{}).L; if(Array.isArray(L)){ NT_FOLD=L.map(String); store.set('ntFoldery',JSON.stringify(NT_FOLD)); } } ok(); }, fail);
    let cvF=true;   /* CV (O mnie) */
    gdb.collection('cv').onSnapshot(s=>{ if(cvF&&s.empty&&wyslijLokalne()&&store.get('cvDane','')){ cvF=false; cvPush(); return ok(); }
      cvF=false; const d=s.docs.find(x=>x.id==='dane'); const a=document.activeElement; if(!d || (a&&a.dataset&&a.dataset.cvf)) return ok();
      CV=cvNorm(d.data()); cvSaveLocal(); ok(); }, fail);
    let tdF1=true, tdF2=true;
    gdb.collection('todoListy').onSnapshot(s=>{ if(tdF1&&s.empty&&wyslijLokalne()&&T.lists.length){ tdF1=false; T.lists.forEach(l=>cloud(db=>db.collection('todoListy').doc(l.id).set(tdLDoc(l)))); return ok(); }
      tdF1=false; T.lists=s.docs.map(d=>tdLNorm(d.id,d.data())); saveTodo(); ok(); }, fail);
    gdb.collection('todo').onSnapshot(s=>{ if(tdF2&&s.empty&&wyslijLokalne()&&T.tasks.length){ tdF2=false; T.tasks.forEach(t=>cloud(db=>db.collection('todo').doc(t.id).set(tdDoc(t)))); tgGotowe=true; tgPlan(); return ok(); }
      tdF2=false; T.tasks=s.docs.map(d=>tdNorm(d.id,d.data())); tgGotowe=true; saveTodo(); ok(); }, fail);
    if(PODGLAD) return render();
    if(gdb.start) gdb.start();   /* Arkusz Google: pierwsze pobranie danych */
  }catch(e){ console.warn('Synchronizacja:', e); clearTimeout(timer); syncState='local'; refreshAll(); }
})();
