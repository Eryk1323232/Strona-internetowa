/* ════════════════════════════════════════════════════════════════
   WORLD OF TANKS → zakładka „Kolekcjoner” (wygląd jak „Garaż”)
   Wszystkie czołgi drzewkowe z gry z ceną w kredytach i znacznikiem „mam / brakuje”.
   • Lista pojazdów: Wargaming API, encyklopedia (wot/encyclopedia/vehicles) — wołana PROSTO z przeglądarki,
     bez tokenu, tylko z application_id (ten sam co w projekcie „WoT Garaż”; wkleja się raz, zapis w przeglądarce
     'kolAppId' i w chmurze cfg/kolAppId). Odpowiedź (ok. 10 stron po 100) trzymana w 'kolPojazdy' — odświeżana
     przyciskiem albo sama, gdy ma ponad 7 dni.
   • Drzewkowe = nie premium i nie prezent (is_premium=false, is_gift=false). Uwaga: API nie oddziela pojazdów
     kolekcjonerskich (dawne drzewkowe ze sklepu) — one też tu trafią.
   • „Mam” = tank_id jest w zakładce Garaż (dane z Wargaming) albo nazwa zgadza się z czołgiem dodanym ręcznie.
   ════════════════════════════════════════════════════════════════ */
const KOL_NAC = { ussr:'ZSRR', germany:'Niemcy', usa:'USA', france:'Francja', uk:'Wielka Brytania', china:'Chiny', japan:'Japonia',
  czech:'Czechosłowacja', sweden:'Szwecja', poland:'Polska', italy:'Włochy', intunion:'Międzynarodowe' };
const KOL_TYP = { lightTank:'LT', mediumTank:'MT', heavyTank:'HT', 'AT-SPG':'TD', SPG:'SPG' };
const KOL_REG = { eu:'api.worldoftanks.eu', com:'api.worldoftanks.com', asia:'api.worldoftanks.asia' };
let kolAppId = store.get('kolAppId',''), kolReg = store.get('kolReg','eu');
let KOL = (()=>{ try{ return JSON.parse(store.get('kolPojazdy','null')); }catch(e){ return null; } })();   /* {t: czas, v:[{id,n,nac,tier,typ,c,ik}]} */
let kolF = (()=>{ try{ return {q:'', tier:'', nac:'', typ:'', st:'', sort:'tier', dir:-1, ...JSON.parse(store.get('kolFiltr','{}')), q:''}; }catch(e){ return {q:'',tier:'',nac:'',typ:'',st:'',sort:'tier',dir:-1}; } })();
let kolTrwa=false, kolMsg='', kolTOst=null;
/* ręczne „mam / nie mam”: {tank_id: true|false} — nadpisuje wynik z Garażu; zapis 'kolRecz' + cfg/kolRecz {j} */
let KOL_R = (()=>{ try{ return JSON.parse(store.get('kolRecz','{}'))||{}; }catch(e){ return {}; } })();
let kolRT=0;
const saveKolR = () => { store.set('kolRecz', JSON.stringify(KOL_R)); clearTimeout(kolRT); kolRT=setTimeout(()=>cloud(db=>db.collection('cfg').doc('kolRecz').set({j:JSON.stringify(KOL_R)})), 800); };
function kolRZChmury(j){ try{ const r=JSON.parse(j); if(r&&typeof r==='object'&&JSON.stringify(r)!==JSON.stringify(KOL_R)){ KOL_R=r; store.set('kolRecz', j); kolRys(); } }catch(e){} }
const saveKolF = () => store.set('kolFiltr', JSON.stringify({...kolF, q:''}));

async function kolPobierz(){
  if(!kolAppId || kolTrwa) return; kolTrwa=true; kolMsg=''; kolRys();
  try{
    const v=[]; let strona=1, ile=1;
    while(strona<=ile && strona<=30){
      const u=`https://${KOL_REG[kolReg]||KOL_REG.eu}/wot/encyclopedia/vehicles/?application_id=${encodeURIComponent(kolAppId)}&language=pl&limit=100&page_no=${strona}`
        +'&fields=tank_id,name,short_name,nation,tier,type,is_premium,is_gift,price_credit,images.small_icon';
      const j=await (await fetch(u)).json();
      if(j.status!=='ok') throw new Error(j.error?`${j.error.message||'błąd'}${j.error.field?' ('+j.error.field+')':''}`:'nieznany błąd');
      ile=(j.meta&&j.meta.page_total)||1;
      Object.values(j.data||{}).forEach(x=>{ if(x&&!x.is_premium&&!x.is_gift) v.push({id:String(x.tank_id), n:x.short_name||x.name, nac:KOL_NAC[x.nation]||x.nation, tier:+x.tier||0, typ:KOL_TYP[x.type]||x.type, c:+x.price_credit||0, ik:((x.images&&x.images.small_icon)||'').replace(/^http:\/\//,'https://')}); });
      strona++; }
    KOL={t:Date.now(), v}; store.set('kolPojazdy', JSON.stringify(KOL)); kolMsg=`Pobrano ${v.length} czołgów drzewkowych.`;
  }catch(e){ kolMsg='Nie udało się pobrać listy z Wargaming: '+(e.message||e)+(String(e.message).includes('INVALID_APPLICATION_ID')?' — sprawdź application_id.':''); }
  kolTrwa=false; kolRys(); setTimeout(()=>{ kolMsg=''; kolRys(); }, 8000);
}
function kolUstawId(v, reg){ kolAppId=String(v||'').trim().replace(/[^\w-]/g,''); kolReg=KOL_REG[reg]?reg:'eu'; store.set('kolAppId',kolAppId); store.set('kolReg',kolReg);
  cloud(db=>db.collection('cfg').doc('kolAppId').set({id:kolAppId, reg:kolReg})); if(kolAppId) kolPobierz(); else kolRys(); }
function kolIdZChmury(d){ if(d&&d.id&&d.id!==kolAppId){ kolAppId=String(d.id); kolReg=KOL_REG[d.reg]?d.reg:'eu'; store.set('kolAppId',kolAppId); store.set('kolReg',kolReg); if(!KOL) kolPobierz(); else kolRys(); } }

/* posiadane: tank_id z Garażu + nazwy czołgów dodanych ręcznie */
function kolMam(){ const id=new Set((typeof GA!=='undefined'?GA:[]).map(x=>String(x.id))), nz=new Set((typeof gaLista==='function'?gaLista():[]).map(x=>x.n.toLowerCase())); return x=>id.has(x.id)||nz.has(x.n.toLowerCase()); }
const kolTL = () => String(kolF.tier||'').split(',').map(Number).filter(t=>t>0).sort((a,b)=>a-b);
function kolLista(){ if(!KOL) return []; const mam=kolMam(); return KOL.v.map(x=>{ const a=mam(x), r=x.id in KOL_R; return {...x, a, r, m:r?!!KOL_R[x.id]:a}; }); }
function kolFiltruj(L, bezTier){ const q=kolF.q.trim().toLowerCase(), T=kolTL();
  return L.filter(x=>(!q||x.n.toLowerCase().includes(q)) && (bezTier||!T.length||T.includes(x.tier)) && (!kolF.nac||x.nac===kolF.nac) && (!kolF.typ||x.typ===kolF.typ) && (!kolF.st||(kolF.st==='mam'?x.m:!x.m))); }
function kolSortuj(L){ const k=kolF.sort, d=kolF.dir;
  return [...L].sort((a,b)=>{ let r= k==='n'?a.n.localeCompare(b.n,'pl') : k==='nac'?a.nac.localeCompare(b.nac,'pl') : k==='typ'?a.typ.localeCompare(b.typ) : k==='c'?a.c-b.c : k==='m'?(+a.m)-(+b.m) : a.tier-b.tier;
    if(!r) r=a.tier-b.tier||a.n.localeCompare(b.n,'pl'); return r*d; }); }

function kolTabelaHtml(){
  const W=kolSortuj(kolFiltruj(kolLista())), brak=W.filter(x=>!x.m), koszt=brak.reduce((a,x)=>a+x.c,0);
  const th=(k,n,cl='')=>`<th class="${cl} ga-sort${kolF.sort===k?' on':''}" data-kolsort="${k}" aria-sort="${kolF.sort===k?(kolF.dir<0?'descending':'ascending'):'none'}">${n}${kolF.sort===k?(kolF.dir<0?' ↓':' ↑'):''}</th>`;
  return `<p class="ga-licz">${W.length} ${gaOdm(W.length,'czołg','czołgi','czołgów')} · mam ${W.length-brak.length} · brakuje ${brak.length} · koszt brakujących: <b>${fmt(koszt,0)}</b></p>
    <div class="tbl-wrap ga-tw"><table class="ga-tab kol-tab"><thead><tr><th class="ga-ik"><span class="sr">Ikona</span></th>${th('tier','Tier','ga-t')}${th('n','Czołg')}${th('nac','Nacja','ga-nac')}${th('typ','Typ','ga-typ')}${th('c','Cena (kr)','n')}${th('m','W garażu','n')}</tr></thead>
    <tbody>${W.map(x=>`<tr class="${x.m?'kol-mam':''}">
      <td class="ga-ik">${x.ik?`<img src="${esc(x.ik)}" alt="" loading="lazy" width="62" height="16">`:''}</td>
      <td class="ga-t"><span class="ga-tier">${GA_RZ[x.tier]||'—'}</span></td>
      <td class="ga-nm"><b>${esc(x.n)}</b></td><td class="ga-nac">${esc(x.nac)}</td><td class="ga-typ">${esc(x.typ)}</td>
      <td class="n">${x.c?fmt(x.c,0):'—'}</td>
      <td class="n"><button type="button" class="kol-st${x.m?' mam':''}${x.r?' recz':''}" data-kolm="${esc(x.id)}" title="${x.r?`Ustawione ręcznie (z Garażu: ${x.a?'mam':'brakuje'}) — kliknij, żeby zmienić`:'Kliknij, żeby zmienić ręcznie'}">${x.m?'✓ mam':'brakuje'}${x.r?'<small>ręcznie</small>':''}</button></td></tr>`).join('')||`<tr><td colspan="7" class="wz-pusto">Brak czołgów w tym filtrze.</td></tr>`}</tbody></table></div>`;
}
function kolUstHtml(otw){
  return `<details class="ga-ust"${otw?' open':''}><summary>Połączenie z Wargaming API (application_id)</summary>
    <form class="kol-id-f ga-url-f-kol" autocomplete="off">
      <label class="wz-f ga-fq"><span class="label">application_id</span><input name="aid" value="${esc(kolAppId)}" placeholder="np. 0123456789abcdef0123456789abcdef"></label>
      <label class="wz-f"><span class="label">Serwer</span><select name="reg">${Object.keys(KOL_REG).map(r=>`<option value="${r}"${r===kolReg?' selected':''}>${r.toUpperCase()}</option>`).join('')}</select></label>
      <button type="submit" class="wz-add">Zapisz i pobierz</button></form>
    <p class="gr-hint">Ten sam identyfikator, którego używa projekt „WoT Garaż” (w kodzie Garaz.gs, zwykle stała z „application_id”), albo nowy z developers.wargaming.net → My applications. Lista czołgów nie wymaga logowania.</p></details>`;
}
function kolHtml(){
  if(!kolAppId) return `<div class="ga kol"><div class="ga-pusto"><h3 class="wz-h">Kolekcjoner</h3><p>Wszystkie czołgi drzewkowe z gry z cenami i tym, czy masz je w garażu. Do pobrania listy z Wargaming potrzebny jest <b>application_id</b> — wklej go poniżej (raz, zapisze się też na telefonie).</p></div>${kolUstHtml(true)}</div>`;
  if(!KOL) return `<div class="ga kol"><div class="ga-pusto"><h3 class="wz-h">${kolTrwa?'Pobieram listę czołgów…':'Brak listy czołgów'}</h3>${kolMsg?`<p class="ga-blad">${esc(kolMsg)}</p>`:''}${kolTrwa?'':'<button type="button" class="wz-add" data-kolodsw>Pobierz z Wargaming</button>'}</div>${kolUstHtml(false)}</div>`;
  const L=kolLista(), Lt=kolFiltruj(L,true), mamW=L.filter(x=>x.m).length, brak=L.filter(x=>!x.m), koszt=brak.reduce((a,x)=>a+x.c,0);
  const naT={}, mamT={}; Lt.forEach(x=>{ naT[x.tier]=(naT[x.tier]||0)+1; if(x.m) mamT[x.tier]=(mamT[x.tier]||0)+1; });
  const T=kolTL(), Wsz=kolFiltruj(L), brakF=Wsz.filter(x=>!x.m);
  const nacje=[...new Set(L.map(x=>x.nac))].sort((a,b)=>a.localeCompare(b,'pl')), typy=['LT','MT','HT','TD','SPG'].filter(t=>L.some(x=>x.typ===t));
  const opt=(v,n,c)=>`<option value="${esc(v)}"${String(v)===String(c)?' selected':''}>${esc(n)}</option>`;
  const filtr=kolF.q||kolF.tier||kolF.nac||kolF.typ||kolF.st;
  const proc=L.length?Math.round(mamW/L.length*100):0;
  return `<div class="ga kol">
    <div class="ga-st"><span class="ga-st-t">Lista z Wargaming: ${gaCzas(new Date(KOL.t).toISOString())} · ${L.length} czołgów drzewkowych</span>
      <button type="button" class="wz-add ga-odsw" data-kolodsw ${kolTrwa?'disabled':''}>${kolTrwa?'Pobieram…':'Odśwież listę'}</button>${kolMsg?`<span class="ga-msg">${esc(kolMsg)}</span>`:''}</div>
    <div class="grid g4 px-cells wz-cells">
      <div class="cell"><span class="label">Mam w garażu</span><span class="big wz-big">${mamW}<small> / ${L.length}</small></span><div class="kol-pas"><i style="width:${proc}%"></i></div><p>${proc}% drzewkowych</p></div>
      <div class="cell"><span class="label">Brakuje</span><span class="big wz-big">${brak.length}</span><p>${filtr?`${brakF.length} w filtrze`:'czołgów drzewkowych'}</p></div>
      <div class="cell"><span class="label">Koszt brakujących${filtr?' · filtr':''}</span><span class="big wz-big">${fmt((filtr?brakF:brak).reduce((a,x)=>a+x.c,0),0)}</span><p>kredyty, bez modułów</p></div>
      <div class="cell"><span class="label">Najtańszy brakujący</span>${(()=>{ const b=[...(filtr?brakF:brak)].filter(x=>x.c>0).sort((a,b)=>a.c-b.c)[0]; return b?`<span class="big wz-big kol-nt">${esc(b.n)}</span><p>${GA_RZ[b.tier]} · ${fmt(b.c,0)} kr</p>`:'<span class="big wz-big">—</span><p>&nbsp;</p>'; })()}</div></div>
    <div class="ga-tiery" role="group" aria-label="Posiadane / wszystkie na tier (kliknij, żeby filtrować)">
      ${[1,2,3,4,5,6,7,8,9,10,11].filter(t=>naT[t]).map(t=>`<button type="button" class="ga-tb${T.includes(t)?' on':''}" data-koltier="${t}" aria-pressed="${T.includes(t)}" title="Klik: dodaj/usuń tier · Shift+klik: zakres"><span>${GA_RZ[t]}</span><b>${mamT[t]||0}<small>/${naT[t]}</small></b></button>`).join('')}</div>
    <div class="ga-filtr">
      <label class="wz-f ga-fq"><span class="label">Nazwa</span><input type="search" data-kolf="q" value="${esc(kolF.q)}" placeholder="szukaj czołgu" autocomplete="off"></label>
      <label class="wz-f"><span class="label">Nacja</span><select data-kolf="nac">${opt('','Wszystkie',kolF.nac)}${nacje.map(n=>opt(n,n,kolF.nac)).join('')}</select></label>
      <label class="wz-f"><span class="label">Typ</span><select data-kolf="typ">${opt('','Wszystkie',kolF.typ)}${typy.map(n=>opt(n,n,kolF.typ)).join('')}</select></label>
      <div class="seg ga-rodz" role="group" aria-label="Posiadanie"><button type="button" data-kolst="" aria-pressed="${!kolF.st}">Wszystkie</button><button type="button" data-kolst="brak" aria-pressed="${kolF.st==='brak'}">Brakuje</button><button type="button" data-kolst="mam" aria-pressed="${kolF.st==='mam'}">Mam</button></div>
      ${filtr?'<button type="button" class="ga-wyczysc" data-kolwyczysc>Wyczyść filtry</button>':''}
    </div>
    <div id="kolTab">${kolTabelaHtml()}</div>
    <p class="gr-hint">„Mam” bierze się z zakładki Garaż (czołgi, którymi grałeś, i dodane ręcznie). Kliknięcie w „mam / brakuje” zmienia stan ręcznie. Bez ważnego tokenu Wargaming liczy też sprzedane. Ceny to ceny zakupu z gry, bez modułów i wyposażenia. W API pojazdy kolekcjonerskie nie są oddzielone od drzewkowych, więc też są na tej liście.</p>
    ${kolUstHtml(false)}</div>`;
}
function kolRys(){ const b=$('#kolBox'); if(b) b.innerHTML=kolHtml(); }
/* lista starsza niż 7 dni — odśwież sama przy otwarciu zakładki */
function kolWejscie(){ if(kolAppId && (!KOL || Date.now()-KOL.t>7*864e5) && !kolTrwa) setTimeout(kolPobierz, 50); return `<div id="kolBox">${kolHtml()}</div>`; }

document.addEventListener('click', e=>{ if(!e.target.closest||!e.target.closest('.kol')) return;
  if(e.target.closest('[data-kolodsw]')) return kolPobierz();
  const mb=e.target.closest('[data-kolm]'); if(mb){ const id=mb.dataset.kolm, x=kolLista().find(v=>v.id===id); if(!x) return;
    const nowe=!x.m; if(nowe===x.a) delete KOL_R[id]; else KOL_R[id]=nowe;   /* powrót do wyniku z Garażu = bez ręcznego znacznika */
    saveKolR(); return kolRys(); }
  const t=e.target.closest('[data-koltier]'); if(t){ const n=+t.dataset.koltier; let L=kolTL();
    if(e.shiftKey&&kolTOst){ const [a,b]=[Math.min(kolTOst,n),Math.max(kolTOst,n)]; L=[...new Set([...L,...Array.from({length:b-a+1},(_,i)=>a+i)])]; } else L=L.includes(n)?L.filter(x=>x!==n):[...L,n];
    kolTOst=n; kolF.tier=L.sort((a,b)=>a-b).join(','); saveKolF(); return kolRys(); }
  const s=e.target.closest('[data-kolst]'); if(s){ kolF.st=s.dataset.kolst; saveKolF(); return kolRys(); }
  const so=e.target.closest('[data-kolsort]'); if(so){ const k=so.dataset.kolsort; if(kolF.sort===k) kolF.dir*=-1; else { kolF.sort=k; kolF.dir=(k==='n'||k==='nac'||k==='typ')?1:-1; } saveKolF(); const tb=$('#kolTab'); if(tb) tb.innerHTML=kolTabelaHtml(); return; }
  if(e.target.closest('[data-kolwyczysc]')){ kolF={...kolF, q:'', tier:'', nac:'', typ:'', st:''}; saveKolF(); return kolRys(); }
});
document.addEventListener('input', e=>{ if(!e.target.matches||!e.target.matches('.kol [data-kolf="q"]')) return; kolF.q=e.target.value; const tb=$('#kolTab'); if(tb) tb.innerHTML=kolTabelaHtml(); });
document.addEventListener('change', e=>{ const t=e.target; if(!t.matches||!t.matches('.kol [data-kolf]')||t.dataset.kolf==='q') return; kolF[t.dataset.kolf]=t.value; saveKolF(); kolRys(); });
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('.kol-id-f')) return; e.preventDefault(); kolUstawId(f.aid.value, f.reg.value); });
