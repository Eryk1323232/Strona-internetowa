/* ════════════════════════════════════════════════════════════════
   PIENIĄDZE → WYJAZDY: osobne podsumowanie wydatków z wyjazdu (wakacje, wycieczka).
   Wyjazd = nazwa + daty od–do (+ budżet). Wszystkie wydatki z tych dni liczą się same — dodajesz je jak zwykle
   (szybki wydatek, wyszukiwarka, Finanse). Pojedynczy wpis można pominąć („nie z wyjazdu”),
   a wcześniejszy wydatek (bilet, nocleg) dołączyć ręcznie (w.p).
   Dane: FIN.cfg.wy (js/17, finWyNorm) → chmura razem z ustawieniami Finansów.
   Widok: sekcja „Wyjazdy” w okienku Finansów + pasek trwającego wyjazdu w widżecie „Szybki wydatek”.
   ════════════════════════════════════════════════════════════════ */
let finWyOtw = store.get('finWyOtw','');   /* który wyjazd rozwinięty ('' = trwający / najbliższy) */

const finWyOps = w => FIN.ops.filter(o=>o.t==='wyd' && ((o.d>=w.od && o.d<=w.do) || w.p.includes(o.id))).sort((a,b)=>a.d.localeCompare(b.d)||a.c-b.c);
function finWyStat(w){
  const td=todayISO(), L=finWyOps(w), ok=L.filter(o=>!w.x.includes(o.id)), suma=finR(ok.reduce((s,o)=>s+o.a,0));
  const dni=finDni(w.od,w.do)+1, stan=td<w.od?'przed':td>w.do?'po':'trwa', dzien=stan==='trwa'?finDni(w.od,td)+1:stan==='po'?dni:0;
  const dzis=finR(ok.filter(o=>o.d===td).reduce((s,o)=>s+o.a,0));
  return {L, ok, suma, dni, stan, dzien, dzis, zost:finR(w.b-suma), naDzien:w.b&&stan!=='po'?finR((w.b-suma)/Math.max(1,dni-Math.max(0,dzien-1))):0};
}
const finWyTeraz = () => { const td=todayISO(); return FIN.cfg.wy.find(w=>td>=w.od&&td<=w.do); };
const finWyDaty = w => w.od===w.do?dPL(w.od):`${dPL(w.od).slice(0,5)} – ${dPL(w.do)}`;

function finWyHtml(F){
  const td=todayISO(), L=FIN.cfg.wy.slice().sort((a,b)=>b.od.localeCompare(a.od));
  const dom=(L.find(w=>td>=w.od&&td<=w.do)||L.filter(w=>w.od>td).pop()||L[0]||{}).id;
  const otw=L.some(w=>w.id===finWyOtw)?finWyOtw:dom;
  const nowy=`<form class="fin-wyadd"><input name="n" placeholder="+ Nowy wyjazd, np. Zakopane" aria-label="Nazwa wyjazdu" maxlength="50" autocomplete="off" required>
    <label><span class="label">Od</span><input type="date" name="od" value="${td}" required></label>
    <label><span class="label">Do</span><input type="date" name="do" value="${isoAdd(td,3)}" required></label>
    <input name="b" placeholder="Budżet zł (opcj.)" inputmode="decimal" aria-label="Budżet" autocomplete="off">
    <button type="submit">Dodaj</button></form>`;
  if(!L.length) return `<p class="fin-wyhint">Dodaj wyjazd z datami — wszystkie wydatki z tych dni zbiorą się tu osobno, a na koncie liczą się jak zwykle.</p>${nowy}`;
  return `<div class="fin-wyl">${L.map(w=>finWyKarta(w, w.id===otw)).join('')}</div>${nowy}`;
}
function finWyKarta(w, open){
  const S=finWyStat(w), k=f=>esc(w.id+'|'+f);
  const stan=S.stan==='trwa'?`<span class="fin-wys trwa">trwa · dzień ${S.dzien} z ${S.dni}</span>`:S.stan==='przed'?`<span class="fin-wys">za ${finDni(todayISO(),w.od)} dni</span>`:`<span class="fin-wys po">zakończony</span>`;
  const head=`<button type="button" class="fin-wyh" data-finwyotw="${esc(w.id)}" aria-expanded="${open}"><b>${esc(w.n)}</b><span class="fin-wyd">${finWyDaty(w)}</span>${stan}<span class="fin-wysum">${fmt(S.suma,2)} zł${w.b?` <small>/ ${fmt(w.b,0)}</small>`:''}</span><span class="fin-wyc" aria-hidden="true">${open?'▴':'▾'}</span></button>`;
  if(!open) return `<article class="fin-wyk">${head}</article>`;
  const pct=w.b?Math.min(100,S.suma/w.b*100):0;
  const cells=`<div class="fin-wycells">
    <div><span class="label">Wydane</span><b class="bk-minus">${fmt(S.suma,2)} zł</b><small>${S.ok.length} ${finIleL(S.ok.length,'wpis','wpisy','wpisów')}${S.stan==='trwa'&&S.dzis?` · dziś ${fmt(S.dzis,2)} zł`:''}</small></div>
    <div><span class="label">Średnio na dzień</span><b>${fmt(S.dzien?S.suma/S.dzien:0,2)} zł</b><small>${S.dzien?`z ${S.dzien} ${finIleL(S.dzien,'dnia','dni','dni')}`:'jeszcze nie wyjechałeś'}</small></div>
    ${w.b?`<div class="${S.zost<-0.004?'over':''}"><span class="label">Z budżetu zostaje</span><b class="${finCls(S.zost)}">${fmt(S.zost,2)} zł</b><small>${S.stan!=='po'&&S.zost>0?`≈ ${fmt(S.naDzien,2)} zł na dzień do końca`:S.zost<-0.004?'budżet przekroczony':'z '+fmt(w.b,2)+' zł'}</small><span class="bk-bar fin-wybar"><i style="width:${pct.toFixed(1)}%"></i></span></div>`:''}</div>`;
  const KT={}; S.ok.forEach(o=>{ const n=o.kat||'Inne'; KT[n]=(KT[n]||0)+o.a; });
  const kt=Object.entries(KT).sort((a,b)=>b[1]-a[1]), mx=kt.length?kt[0][1]:1;
  const kat=kt.length?`<div class="fin-kat-l fin-wykat">${kt.map(([n,v])=>`<div class="fin-kr"><span class="fin-kn">${esc(n)}</span><span class="fin-kv">${fmt(v,2)} zł <small>${Math.round(v/S.suma*100)}%</small></span><span class="bk-bar"><i style="width:${(v/mx*100).toFixed(1)}%"></i></span></div>`).join('')}</div>`:'';
  const dniL={}; S.L.forEach(o=>(dniL[o.d]=dniL[o.d]||[]).push(o));
  const lista=S.L.length?`<div class="fin-wylist">${Object.keys(dniL).map(d=>{ const D=dniL[d], s=D.filter(o=>!w.x.includes(o.id)).reduce((a,o)=>a+o.a,0);
      return `<div class="fin-wyday"><span>${esc(finD(d).toLocaleDateString('pl-PL',{weekday:'short', day:'numeric', month:'short'}))}</span><b>${fmt(s,2)} zł</b></div>${D.map(o=>{ const pom=w.x.includes(o.id);
        const dol=w.p.includes(o.id)&&(o.d<w.od||o.d>w.do);
        return `<div class="fin-wyop${pom?' pom':''}"><span class="fin-tag">${esc(o.kat||'Inne')}</span><span class="fin-wyn">${esc(o.n)||'<i>bez opisu</i>'}</span><b>−${fmt(o.a,2)}</b>${dol?`<button type="button" class="td-btn" data-finwyp="${esc(w.id+'|'+o.id)}" title="Odłącz od wyjazdu">Odłącz</button>`:`<button type="button" class="td-btn" data-finwyx="${esc(w.id+'|'+o.id)}" title="${pom?'Wlicz z powrotem do wyjazdu':'Ten wydatek nie był na wyjeździe — nie licz go tutaj'}">${pom?'Wlicz':'Pomiń'}</button>`}</div>`; }).join('')}`; }).join('')}</div>`
    :`<p class="nt-none">${S.stan==='przed'?'Wydatki z dni wyjazdu pojawią się tu same.':'Brak wydatków w tych dniach.'}</p>`;
  /* dołączanie wcześniejszych wydatków (bilet, nocleg kupione przed wyjazdem) — ostatnie 90 dni przed startem */
  const kand=FIN.ops.filter(o=>o.t==='wyd' && o.d<w.od && o.d>=isoAdd(w.od,-90) && !w.p.includes(o.id)).sort((a,b)=>b.d.localeCompare(a.d)||b.c-a.c).slice(0,40);
  const dolacz=`<details class="fin-wydol"${store.get('finWyDol','')===w.id?' open':''}><summary>+ Dołącz wcześniejszy wydatek (bilet, nocleg…)</summary>${kand.length?`<div class="fin-wylist">${kand.map(o=>`<div class="fin-wyop"><span class="fin-tag">${esc(o.kat||'Inne')}</span><span class="fin-wyn"><small class="fin-wydt">${esc(dPL(o.d).slice(0,5))}</small> ${esc(o.n)||'<i>bez opisu</i>'}</span><b>−${fmt(o.a,2)}</b><button type="button" class="td-btn" data-finwyp="${esc(w.id+'|'+o.id)}">Dołącz</button></div>`).join('')}</div>`:'<p class="nt-none">Brak wydatków z 90 dni przed wyjazdem.</p>'}</details>`;
  const edyt=`${dolacz}<div class="fin-wyedit"><label><span class="label">Nazwa</span><input data-finwy="${k('n')}" value="${esc(w.n)}" maxlength="50"></label>
    <label><span class="label">Od</span><input type="date" data-finwy="${k('od')}" value="${esc(w.od)}"></label><label><span class="label">Do</span><input type="date" data-finwy="${k('do')}" value="${esc(w.do)}"></label>
    <label><span class="label">Budżet zł</span><input inputmode="decimal" data-finwy="${k('b')}" value="${w.b?fmt(w.b,2).replace(/ /g,''):''}" placeholder="brak"></label>
    <button type="button" class="td-btn" data-finwydel="${esc(w.id)}">Usuń wyjazd</button></div>`;
  return `<article class="fin-wyk open">${head}<div class="fin-wyb">${cells}${kat}${lista}${edyt}</div></article>`;
}
/* widżet „Szybki wydatek”: pasek trwającego wyjazdu */
function finWyWidget(){ const w=finWyTeraz(); if(!w) return ''; const S=finWyStat(w);
  return `<a class="wf-wy" href="#pieniadze" data-finwyjdz="${esc(w.id)}"><span class="label">Wyjazd · ${esc(w.n)} · dzień ${S.dzien}/${S.dni}</span><b>${fmt(S.suma,2)} zł</b><small>${S.dzis?`dziś ${fmt(S.dzis,2)} zł`:'dziś 0 zł'}${w.b?` · zostaje ${fmt(S.zost,2)} zł`:''}</small></a>`; }

const finWyUpd = (id, fn) => finUpdCfg(c=>{ c.wy=c.wy.map(w=>{ if(w.id!==id) return w; const n={...w, x:[...w.x], p:[...w.p]}; fn(n); return n; }); });
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('form.fin-wyadd')) return; e.preventDefault();
  const n=f.n.value.trim(), od=f.od.value, d=f.do.value, b=f.b.value.trim()?bkNum(f.b.value):0;
  if(!n||!finIso(od)) return; const w={id:uid('wy'), n, od, do:finIso(d)&&d>=od?d:od, b:isNaN(b)?0:b, x:[], p:[]};
  finWyOtw=w.id; store.set('finWyOtw',w.id); finUpdCfg(c=>{ c.wy=[...c.wy, w]; }); });
document.addEventListener('change', e=>{ const el=e.target, key=el.dataset&&el.dataset.finwy; if(!key) return;
  const [id,f]=key.split('|'), v=el.value.trim();
  setTimeout(()=>finWyUpd(id, w=>{ if(f==='n'){ if(v) w.n=v; } else if(f==='od'||f==='do'){ if(finIso(v)) w[f]=v; if(w.do<w.od) w.do=w.od; }
    else if(f==='b'){ const n=v?bkNum(v):0; if(!isNaN(n)&&n>=0) w.b=n; } }),0); });
document.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.matches && e.target.matches('input[data-finwy]')){ e.preventDefault(); e.target.blur(); } });
document.addEventListener('click', e=>{
  const h=e.target.closest&&e.target.closest('[data-finwyotw]'); if(h){ const id=h.dataset.finwyotw, cur=h.getAttribute('aria-expanded')==='true';
    finWyOtw=cur?'-':id; store.set('finWyOtw',finWyOtw); return finRender(); }
  const pp=e.target.closest&&e.target.closest('[data-finwyp]'); if(pp){ const [id,oid]=pp.dataset.finwyp.split('|'); store.set('finWyDol',id); return finWyUpd(id, w=>{ w.p=w.p.includes(oid)?w.p.filter(q=>q!==oid):[...w.p,oid]; w.x=w.x.filter(q=>q!==oid); }); }
  const x=e.target.closest&&e.target.closest('[data-finwyx]'); if(x){ const [id,oid]=x.dataset.finwyx.split('|'); return finWyUpd(id, w=>{ w.x=w.x.includes(oid)?w.x.filter(q=>q!==oid):[...w.x,oid]; }); }
  const j=e.target.closest&&e.target.closest('[data-finwyjdz]'); if(j){ e.preventDefault(); finWyOtw=j.dataset.finwyjdz; store.set('finWyOtw',finWyOtw); location.hash='#pieniadze'; finM=true; return setTimeout(()=>{ finRender(); const el=$('#finModal .fin-wy'); el&&el.scrollIntoView({block:'start'}); },60); }
  const d=e.target.closest&&e.target.closest('[data-finwydel]'); if(!d) return;
  if(!d.dataset.arm){ d.dataset.arm='1'; d.textContent='Na pewno? (wydatki zostają)'; d.classList.add('armed'); setTimeout(()=>{ if(d.isConnected){ delete d.dataset.arm; d.textContent='Usuń wyjazd'; d.classList.remove('armed'); } },3000); return; }
  const id=d.dataset.finwydel; finUpdCfg(c=>{ c.wy=c.wy.filter(w=>w.id!==id); });
});
document.addEventListener('toggle', e=>{ const d=e.target; if(!d.classList||!d.classList.contains('fin-wydol')) return; const id=d.closest('.fin-wyk')&&d.closest('.fin-wyk').querySelector('[data-finwyotw]').dataset.finwyotw; store.set('finWyDol', d.open?id:''); }, true);
