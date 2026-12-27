/* ════════════════════════════════════════════════════════════════════════
   WORLD OF TANKS → zakładka „Zakupy” (planowane zakupy w grze, odhaczanie, wykres planu zakupów)
   ════════════════════════════════════════════════════════════════════════
   WZ – pozycje (chmura: kolekcja „wotZakupy”):
     kat  'czolg' | 'magazyn' | 'premium' | 'zloto' | 'inne'   (WZ_KAT)
     n nazwa · nacja · tier (czołg) · cb cena bazowa za sztukę · r zniżka % · cz cena po zniżce za sztukę
     il ilość · w waluta 'zl' | 'gold' | 'kr' · done kupione · dk data kupna · c kolejność
   Każda kategoria: cena bazowa + zniżka % → cena po zniżce = cena × (1 − zniżka) (0% = cena bazowa);
   magazyn / premium / złoto / inne mają też ilość → całość = cena po zniżce × ilość.
   Waluta wynika z kategorii (WZ_WAL_KAT): czołg i magazyn — kredyty, premium i złoto — zł; „Inne” — do wyboru.
   Domyślne zniżki: magazyn 50%, czołg wg tieru (WZ_ZN_TIER: I–V 50%, VI–VII 30%, VIII–X 15%) — wpisują się same, można zmienić.
   Kredyty wyświetlane są bez dopisku waluty (same liczby) — w całym World of Tanks.
   Magazyn: nazwa z listy zakładki „Magazyn” (D.mag wyposażenie + D.kons materiały, cena wpisuje się sama).
   Odhaczenie zakupu z magazynu dodaje kupione sztuki do stanu w zakładce „Magazyn” (setMag), odznaczenie — odejmuje.
   Odhaczone trafiają do zwijanej sekcji „Kupione”; wykres kołowy (chowany przyciskiem) pokazuje
   plan zakupów (to, co jeszcze do kupienia) wg kategorii, osobno dla każdej waluty.
   Dodawanie: przycisk „+ Dodaj zakup” → okienko (Czołg / Wyposażenie — wiele naraz / Inne), wzOkno niżej.
   Panel wstawia wotPanel('zak') w js/04-world-of-tanks.js; synchronizacja w js/12-synchronizacja.js.
   ════════════════════════════════════════════════════════════════════════ */
const WZ_KAT = { czolg:['Czołg','#6C5CE7'], magazyn:['Magazyn','#18A999'], premium:['Konto premium','#E2A93B'], zloto:['Złoto','#D9A400'], inne:['Inne','#8E94AB'] };
const WZ_WAL = { zl:['zł','zł'], gold:['złoto','złota'], kr:['kredyty','kr'] };
const WZ_NACJE = ['ZSRR','Niemcy','USA','Wielka Brytania','Francja','Chiny','Japonia','Czechosłowacja','Szwecja','Polska','Włochy','Międzynarodowe'];
const WZ_TIERY = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI'];
const WZ_WAL_KAT = { czolg:'kr', magazyn:'kr', premium:'zl', zloto:'zl' };   /* „inne” — waluta do wyboru */
const wzR = v => Math.round((+v||0)*100)/100;
const wzNorm = (id,v={}) => { const kat=WZ_KAT[v.kat]?v.kat:'inne', il=kat==='czolg'?1:Math.max(1,Math.round(+v.il||1)), cb=Math.max(0,wzR(v.cb));
  const r=Math.min(100,Math.max(0,+v.r||0)), cz=wzR(cb*(1-r/100)), w=WZ_WAL_KAT[kat]||(WZ_WAL[v.w]?v.w:'zl');
  return {id, kat, n:(kat==='magazyn'?magNowa:String)(String(v.n||'')).slice(0,80), nacja:String(v.nacja||''), tier:String(v.tier||''), cb, r, cz, il, w, done:!!v.done, dk:String(v.dk||''), c:+v.c||0}; };
let WZ=[]; try{ const c=JSON.parse(store.get('wotZakupy','null')); if(Array.isArray(c)) WZ=c.map(x=>wzNorm(x.id,x)); }catch(e){}
const saveWz = () => store.set('wotZakupy', JSON.stringify(WZ));
const wzPush = x => cloud(db=>{ const {id,...v}=x; return db.collection('wotZakupy').doc(id).set(v); });
const wzDel = id => cloud(db=>db.collection('wotZakupy').doc(id).delete());
const wzSuma = x => wzR(x.cz*x.il);
const WZ_ZN_MAG = 50;
const wzZnTier = t => { const n=({I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8,IX:9,X:10})[t]||parseInt(t)||0; return !n?'':n<=5?50:n<=7?30:15; };
const wzKw = (v,w) => w==='kr' ? fmt(v,0) : w==='zl' ? fmt(v, Number.isInteger(v)?0:2)+' zł' : fmt(v,0)+' '+WZ_WAL[w][1];
/* lista przedmiotów z zakładki „Magazyn” (js/04-world-of-tanks.js) */
const wzMagLista = () => [...D.mag.map(x=>({n:x[0], p:x[1], g:'Wyposażenie'})), ...D.kons.map(x=>({n:x[0], p:x[1], g:'Materiały eksploatacyjne'}))];
const wzMagJest = n => wzMagLista().some(x=>x.n===n);
const wzMagIle = n => { const d=D.mag.find(x=>x[0]===n); return magQty(n, d?d[2]:0)||0; };
function wzMagDodaj(x, znak){ if(x.kat!=='magazyn' || !wzMagJest(x.n)) return; setMag(x.n, Math.max(0, wzMagIle(x.n)+znak*x.il)); }

function wzWiersz(x){
  const sub = x.kat==='czolg' ? [x.nacja, x.tier&&'tier '+x.tier].filter(Boolean).join(' · ') : [x.il>1?`${x.il} × ${wzKw(x.cz,x.w)}`:'', x.kat==='magazyn'&&wzMagJest(x.n)?`w magazynie: ${wzMagIle(x.n)}`:''].filter(Boolean).join(' · ');
  return `<li class="wz-it${x.done?' done':''}"><label class="wz-chk"><input type="checkbox" class="sq wz-cb" data-id="${esc(x.id)}"${x.done?' checked':''} aria-label="Kupione"></label>
    <span class="wz-dot" style="background:${WZ_KAT[x.kat][1]}" title="${WZ_KAT[x.kat][0]}"></span>
    <div class="wz-b"><b>${esc(x.n||WZ_KAT[x.kat][0])}</b><small>${esc(WZ_KAT[x.kat][0])}${sub?' · '+esc(sub):''}${x.done&&x.dk?' · kupione '+esc(dPL(x.dk)):''}</small></div>
    <div class="wz-ceny">${x.r>0?`<s>${wzKw(wzR(x.cb*x.il),x.w)}</s><span class="wz-r">−${fmt(x.r, Number.isInteger(x.r)?0:1)}%</span>`:''}<b>${wzKw(wzSuma(x),x.w)}</b></div>
    <button type="button" class="del" data-wzdel="${esc(x.id)}" aria-label="Usuń">×</button></li>`;
}
/* wykres kołowy (donut) planu zakupów wg kategorii — dla jednej waluty */
function wzKolo(L, w){
  const S=Object.keys(WZ_KAT).map(k=>({k, v:wzR(L.filter(x=>x.kat===k&&x.w===w).reduce((a,x)=>a+wzSuma(x),0))})).filter(s=>s.v>0), tot=S.reduce((a,s)=>a+s.v,0);
  if(!tot) return '<p class="wz-pusto">Brak wydatków w tej walucie.</p>';
  const R=54, C=2*Math.PI*R; let off=0;
  const luki=S.map(s=>{ const dl=s.v/tot*C, gap=S.length>1?2:0, el=`<circle r="${R}" cx="70" cy="70" fill="none" stroke="${WZ_KAT[s.k][1]}" stroke-width="22" stroke-dasharray="${Math.max(0,dl-gap)} ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 70 70)"><title>${WZ_KAT[s.k][0]}: ${wzKw(s.v,w)}</title></circle>`; off+=dl; return el; }).join('');
  return `<div class="wz-kolo"><svg viewBox="0 0 140 140" role="img" aria-label="Plan zakupów wg kategorii">${luki}<text x="70" y="66" text-anchor="middle" class="wz-kt">do kupienia</text><text x="70" y="84" text-anchor="middle" class="wz-kv">${esc(wzKw(tot,w))}</text></svg>
    <ul class="wz-leg">${S.sort((a,b)=>b.v-a.v).map(s=>`<li><i style="background:${WZ_KAT[s.k][1]}"></i><span>${WZ_KAT[s.k][0]}</span><b>${wzKw(s.v,w)}</b><small>${fmt(s.v/tot*100,0)}%</small></li>`).join('')}</ul></div>`;
}
function wzHtml(){
  const plan=WZ.filter(x=>!x.done).sort((a,b)=>a.c-b.c), kup=WZ.filter(x=>x.done).sort((a,b)=>(b.dk||'').localeCompare(a.dk||'')||b.c-a.c);
  const wal=w=>L=>wzR(L.filter(x=>x.w===w).reduce((a,x)=>a+wzSuma(x),0));
  const sumy=L=>Object.keys(WZ_WAL).map(w=>[w,wal(w)(L)]).filter(([,v])=>v>0);
  const oszcz=sumy(WZ.map(x=>({...x, cz:wzR(x.cb-x.cz)})));
  const mies=todayISO().slice(0,7), kupM=kup.filter(x=>(x.dk||'').startsWith(mies));
  const kw=L=>L.length?L.map(([w,v])=>wzKw(v,w)).join('<br>'):'0';
  const walKup=[...new Set(plan.map(x=>x.w))], wybW=walKup.includes(store.get('wzWykW',''))?store.get('wzWykW',''):walKup[0];
  const wyk=store.get('wzWyk','1')==='1', otw=store.get('wzKupOtw','0')==='1';
  return `<div class="wz">
    <div class="grid g4 px-cells wz-cells">
      <div class="cell"><span class="label">Do kupienia</span><span class="big wz-big">${kw(sumy(plan))}</span><p>${plan.length} ${plan.length===1?'pozycja':plan.length%10>=2&&plan.length%10<=4&&(plan.length%100<10||plan.length%100>=20)?'pozycje':'pozycji'}</p></div>
      <div class="cell"><span class="label">Kupione w tym miesiącu</span><span class="big wz-big">${kw(sumy(kupM))}</span><p>${kupM.length} · wszystkich kupionych: ${kup.length}</p></div>
      <div class="cell"><span class="label">Oszczędzone na zniżkach</span><span class="big wz-big bk-plus">${kw(oszcz)}</span><p>plan + kupione</p></div>
      <div class="cell"><span class="label">Wydane razem</span><span class="big wz-big">${kw(sumy(kup))}</span><p>od początku listy</p></div></div>
    <button type="button" class="wz-add wz-nowy" data-wzokno>+ Dodaj zakup</button>
    <h3 class="wz-h">Plan zakupów</h3>
    ${plan.length?`<ul class="wz-l">${plan.map(wzWiersz).join('')}</ul>`:'<p class="wz-pusto">Nic nie zaplanowano — kliknij „+ Dodaj zakup”.</p>'}
    <section class="wz-wyk"><div class="wz-wh"><h3 class="wz-h">Plan zakupów wg kategorii</h3>
      ${walKup.length>1&&wyk?`<div class="seg wz-wsel">${walKup.map(w=>`<button type="button" data-wzwykw="${w}" aria-selected="${w===wybW}">${WZ_WAL[w][0]}</button>`).join('')}</div>`:''}
      <button type="button" class="td-btn wz-wtog" data-wzwyk="1" aria-expanded="${wyk}">${wyk?'Ukryj wykres':'Pokaż wykres'}</button></div>
      ${wyk?(plan.length?wzKolo(plan,wybW):'<p class="wz-pusto">Wykres pojawi się po dodaniu pierwszej pozycji do planu.</p>'):''}</section>
    <details class="wz-kup" id="wzKup"${otw?' open':''}><summary><span>Kupione <b>${kup.length}</b></span><span class="wz-ksum">${sumy(kup).map(([w,v])=>wzKw(v,w)).join(' · ')||''}</span></summary>
      ${kup.length?`<ul class="wz-l">${kup.map(wzWiersz).join('')}</ul>`:'<p class="wz-pusto">Odhaczone zakupy pojawią się tutaj.</p>'}</details>
</div>`;
}
function wzRefresh(){ if(typeof wotTab==='undefined'||wotTab!=='zak'||!$('#wotPanel')) return; const y=scrollY; $('#wotPanel').innerHTML=wzHtml(); scrollTo(0,y); }
function wzSet(id,patch){ const x=WZ.find(y=>y.id===id); if(!x) return; const n=wzNorm(id,{...x,...patch}); WZ=WZ.map(y=>y.id===id?n:y); saveWz(); wzPush(n); }

document.addEventListener('change', e=>{
  if(e.target.matches && e.target.matches('.wz-cb')){ const on=e.target.checked, x=WZ.find(y=>y.id===e.target.dataset.id); if(x && x.done!==on) wzMagDodaj(x, on?1:-1);   /* stan w zakładce Magazyn */
    wzSet(e.target.dataset.id,{done:on, dk:on?todayISO():''}); const li=e.target.closest('.wz-it'); if(li) li.classList.toggle('done',on); setTimeout(wzRefresh, 350); }
});
document.addEventListener('toggle', e=>{ if(e.target.id==='wzKup') store.set('wzKupOtw', e.target.open?'1':'0'); }, true);
document.addEventListener('click', e=>{
  if(!e.target.closest || !e.target.closest('.wz')) return;
  if(e.target.closest('[data-wzokno]')) return wzOkno('wybor');
  const d=e.target.closest('[data-wzdel]'); if(d){ const id=d.dataset.wzdel; if(!d.dataset.pewne){ d.dataset.pewne='1'; d.textContent='Usunąć?'; d.classList.add('armed'); setTimeout(()=>{ if(d.isConnected){ delete d.dataset.pewne; d.textContent='×'; d.classList.remove('armed'); } },2500); return; }
    WZ=WZ.filter(x=>x.id!==id); saveWz(); wzDel(id); return wzRefresh(); }
  if(e.target.closest('[data-wzwyk]')){ store.set('wzWyk', store.get('wzWyk','1')==='1'?'0':'1'); return wzRefresh(); }
  const ww=e.target.closest('[data-wzwykw]'); if(ww){ store.set('wzWykW', ww.dataset.wzwykw); return wzRefresh(); }
});
/* ════════ okienko „Dodaj zakup”: wybór Czołg / Wyposażenie / Inne ════════
   Czołg: nacja, tier (zniżka wpisuje się wg tieru), nazwa, cena bazowa, zniżka.
   Wyposażenie: lista z zakładki „Magazyn” do zaznaczania (szukajka, cena i stan przy każdej), jedna ilość i zniżka
   dla wszystkich zaznaczonych → każda zaznaczona pozycja trafia do planu osobno.
   Inne: konto premium / złoto / inne — nazwa, cena za szt., ilość, zniżka, waluta (przy „inne”). */
let wzOk=null;   /* {krok:'wybor'|'czolg'|'wyp'|'inne', zazn:Set} */
function wzOkno(krok){
  let sc=$('#wzScrim'), md=$('#wzModal');
  if(!krok){ sc&&sc.remove(); md&&md.remove(); wzOk=null; document.body.classList.remove('tr-lock'); return; }
  wzOk={krok, zazn:(wzOk&&wzOk.zazn)||new Set(), q:''};
  if(!md){ sc=document.createElement('div'); sc.id='wzScrim'; sc.className='tr-scrim'; document.body.appendChild(sc);
    md=document.createElement('div'); md.id='wzModal'; md.className='tr-modal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Dodaj zakup'); document.body.appendChild(md); }
  document.body.classList.add('tr-lock'); md.innerHTML=`<div class="tr-panel wzo">${wzOknoHtml()}</div>`; wzOkPodglad();
  const f=md.querySelector('input:not([type=checkbox]):not([type=hidden]),select'); f&&setTimeout(()=>f.focus(),30);
}
function wzOknoHtml(){
  const k=wzOk.krok, wstecz=k!=='wybor'?'<button type="button" class="td-btn tr-back" data-wzok="wybor">← Wróć</button>':'';
  const top=(t)=>`<div class="tr-top"><div>${wstecz}<span class="label">Zakupy w grze</span><h2>${t}</h2></div><button type="button" class="tr-x" data-wzok="x" aria-label="Zamknij">✕</button></div>`;
  const pole=(name,lab,ph,cls='',num=true,val='')=>`<label class="wz-f ${cls}"><span class="label">${lab}</span><input name="${name}"${num?' inputmode="decimal"':''} placeholder="${ph}"${val!==''?` value="${esc(String(val))}"`:''} autocomplete="off"></label>`;
  const stopka=(btn)=>`<div class="wzo-bot"><span class="wz-prev" id="wzoPrev"></span><span class="tr-err" id="wzoErr"></span><button type="submit" class="wz-add">${btn}</button></div>`;
  if(k==='wybor') return top('Co kupujesz?')+`<div class="wzo-wyb">
      <button type="button" data-wzok="czolg"><b>Czołg</b><span>nacja, tier, cena i zniżka</span></button>
      <button type="button" data-wzok="wyp"><b>Wyposażenie</b><span>zaznacz kilka przedmiotów z magazynu naraz</span></button>
      <button type="button" data-wzok="inne"><b>Inne</b><span>konto premium, złoto i reszta</span></button></div>`;
  if(k==='czolg') return top('Czołg')+`<form class="wzo-f" data-k="czolg" autocomplete="off"><div class="wz-pola">
      <label class="wz-f"><span class="label">Nacja</span><select name="nacja"><option value="">—</option>${WZ_NACJE.map(n=>`<option>${n}</option>`).join('')}</select></label>
      <label class="wz-f wz-fs"><span class="label">Tier</span><select name="tier"><option value="">—</option>${WZ_TIERY.map(t=>`<option>${t}</option>`).join('')}</select></label>
      ${pole('n','Nazwa','np. Progetto 46','wz-fn',false)}${pole('cb','Cena bazowa (kr)','0','wz-fp')}${pole('r','Zniżka %','0','wz-fs')}</div>
      <p class="gr-hint">Zniżka wpisuje się sama po wyborze tieru (I–V 50%, VI–VII 30%, VIII–X 15%). Możesz ją zmienić.</p>${stopka('Dodaj do planu')}</form>`;
  if(k==='wyp'){ const q=(wzOk.q||'').toLowerCase();
    const grupy=['Wyposażenie','Materiały eksploatacyjne'].map(g=>{ const L=wzMagLista().filter(x=>x.g===g && (!q||x.n.toLowerCase().includes(q))); if(!L.length) return '';
      return `<fieldset class="wzo-g"><legend>${g}</legend>${L.map(x=>`<label class="wzo-it${wzOk.zazn.has(x.n)?' on':''}"><input type="checkbox" class="sq" name="it" value="${esc(x.n)}"${wzOk.zazn.has(x.n)?' checked':''}><span class="wzo-n">${esc(x.n)}</span><small>w magazynie: ${wzMagIle(x.n)}</small><b>${fmt(x.p,0)}</b></label>`).join('')}</fieldset>`; }).join('');
    return top('Wyposażenie')+`<form class="wzo-f" data-k="wyp" autocomplete="off">
      <input type="search" class="wzo-q" placeholder="Szukaj przedmiotu…" value="${esc(wzOk.q||'')}" aria-label="Szukaj przedmiotu">
      <div class="wzo-lista">${grupy||'<p class="wz-pusto">Nic nie pasuje do wyszukiwania.</p>'}</div>
      <div class="wz-pola wzo-ilz">${pole('il','Ilość każdego (szt.)','1','wz-fs',true,1)}${pole('r','Zniżka %','0','wz-fs',true,WZ_ZN_MAG)}
        <button type="button" class="ga-wyczysc" data-wzok="odzn">Odznacz wszystko</button></div>
      ${stopka('Dodaj zaznaczone')}</form>`; }
  /* inne */
  return top('Inne')+`<form class="wzo-f" data-k="inne" autocomplete="off"><div class="wz-pola">
      <label class="wz-f"><span class="label">Rodzaj</span><select name="kat"><option value="premium">Konto premium</option><option value="zloto">Złoto</option><option value="inne">Inne</option></select></label>
      ${pole('n','Nazwa','np. 30 dni premium','wz-fn',false)}${pole('cb','Cena za szt.','0','wz-fp')}${pole('il','Ilość','1','wz-fs',true,1)}${pole('r','Zniżka %','0','wz-fs')}
      <label class="wz-f wz-fw" hidden><span class="label">Waluta</span><select name="w">${Object.entries(WZ_WAL).map(([v,[n]])=>`<option value="${v}"${v===store.get('wzWal_inne','zl')?' selected':''}>${n}</option>`).join('')}</select></label></div>
      ${stopka('Dodaj do planu')}</form>`;
}
/* podgląd kosztu na dole okienka */
function wzOkPodglad(){ const f=$('#wzModal .wzo-f'), o=$('#wzoPrev'); if(!f||!o) return; const g=n=>f.elements[n]?f.elements[n].value.trim():'';
  const r=Math.min(100,Math.max(0,bkNum(g('r'))||0)), il=Math.max(1,Math.round(bkNum(g('il'))||1)), k=f.dataset.k;
  if(k==='wyp'){ const L=wzMagLista().filter(x=>wzOk.zazn.has(x.n)); if(!L.length){ o.textContent='Nic nie zaznaczono.'; return; }
    const suma=L.reduce((a,x)=>a+wzR(x.p*(1-r/100))*il,0); o.innerHTML=`${L.length} ${L.length===1?'przedmiot':L.length<5?'przedmioty':'przedmiotów'} × ${il} szt. · razem <b>${wzKw(wzR(suma),'kr')}</b>`; return; }
  const cb=bkNum(g('cb')); if(!g('cb')||isNaN(cb)){ o.textContent=''; return; }
  const w=k==='czolg'?'kr':(WZ_WAL_KAT[g('kat')]||g('w')||'zl'), cz=wzR(cb*(1-r/100));
  o.innerHTML=k==='czolg'?`Po zniżce: <b>${wzKw(cz,w)}</b>${r?` (oszczędzasz ${wzKw(wzR(cb-cz),w)})`:''}`:`Po zniżce: <b>${wzKw(cz,w)}</b> / szt. · całość <b>${wzKw(wzR(cz*il),w)}</b>`; }
document.addEventListener('click', e=>{
  if(e.target.id==='wzScrim'||e.target.id==='wzModal') return wzOkno(null);
  const b=e.target.closest&&e.target.closest('#wzModal [data-wzok]'); if(!b) return; const a=b.dataset.wzok;
  if(a==='x') return wzOkno(null);
  if(a==='odzn'){ wzOk.zazn.clear(); $('#wzModal').querySelectorAll('input[name=it]').forEach(c=>{ c.checked=false; c.closest('.wzo-it').classList.remove('on'); }); return wzOkPodglad(); }
  if(a==='wybor') wzOk.zazn.clear();
  wzOkno(a);
});
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && wzOk){ e.preventDefault(); wzOkno(null); } });
document.addEventListener('input', e=>{ const f=e.target.closest&&e.target.closest('#wzModal .wzo-f'); if(!f) return;
  if(e.target.matches('.wzo-q')){ wzOk.q=e.target.value; const l=f.querySelector('.wzo-lista'), pos=e.target.selectionStart; const tmp=document.createElement('div'); tmp.innerHTML=wzOknoHtml(); l.innerHTML=tmp.querySelector('.wzo-lista').innerHTML; return; }
  wzOkPodglad(); });
document.addEventListener('change', e=>{ const f=e.target.closest&&e.target.closest('#wzModal .wzo-f'); if(!f) return; const t=e.target;
  if(t.name==='it'){ t.checked?wzOk.zazn.add(t.value):wzOk.zazn.delete(t.value); t.closest('.wzo-it').classList.toggle('on',t.checked); }
  if(t.name==='tier') f.elements.r.value=wzZnTier(t.value);   /* domyślna zniżka wg tieru */
  if(t.name==='kat'){ const fw=f.querySelector('.wz-fw'); if(fw) fw.hidden=t.value!=='inne'; }
  if(t.name==='w') store.set('wzWal_inne', t.value);
  wzOkPodglad(); });
document.addEventListener('submit', e=>{
  const f=e.target; if(!f.matches||!f.matches('#wzModal .wzo-f')) return; e.preventDefault();
  const g=n=>f.elements[n]?f.elements[n].value.trim():'', err=t=>{ const x=$('#wzoErr'); if(x) x.textContent=t; }, k=f.dataset.k;
  const r=g('r')?bkNum(g('r')):0; if(isNaN(r)||r<0||r>100) return err('Zniżka od 0 do 100%.');
  const il=g('il')?Math.round(bkNum(g('il'))):1; if(isNaN(il)||il<1) return err('Ilość musi być co najmniej 1.');
  let nowe=[]; const t0=Date.now();
  if(k==='wyp'){ const L=wzMagLista().filter(x=>wzOk.zazn.has(x.n)); if(!L.length) return err('Zaznacz co najmniej jeden przedmiot.');
    nowe=L.map((x,i)=>wzNorm(uid('wz'),{kat:'magazyn', n:x.n, cb:x.p, r, il, c:t0+i})); }
  else { const cb=bkNum(g('cb')); if(!g('cb')||isNaN(cb)||cb<0) return err('Wpisz cenę.');
    if(k==='czolg'){ if(!g('n')) return err('Wpisz nazwę czołgu.'); nowe=[wzNorm(uid('wz'),{kat:'czolg', n:g('n'), nacja:g('nacja'), tier:g('tier'), cb, r, c:t0})]; }
    else nowe=[wzNorm(uid('wz'),{kat:g('kat'), n:g('n'), cb, r, il, w:g('w')||'zl', c:t0})]; }
  WZ=[...WZ, ...nowe]; saveWz(); nowe.forEach(wzPush); wzOkno(null); wzRefresh();
});
