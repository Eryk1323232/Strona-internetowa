/* ════════════════════════════════════════════════════════════════
   PIENIĄDZE → WYJAZDY: osobne podsumowanie wydatków z wyjazdu (wakacje, wycieczka).
   Wyjazd = nazwa + daty od–do (+ budżet). Wszystkie wydatki z tych dni liczą się same — dodajesz je jak zwykle
   (szybki wydatek, wyszukiwarka, Finanse). Pojedynczy wpis można pominąć („nie z wyjazdu”),
   a wcześniejszy wydatek (bilet, nocleg) dołączyć ręcznie (w.p).
   Dane: FIN.cfg.wy (js/17, finWyNorm) → chmura razem z ustawieniami Finansów.
   Widok: zakładka „Wyjazdy” w okienku Finansów + pasek trwającego wyjazdu w widżecie „Szybki wydatek”.
   ════════════════════════════════════════════════════════════════ */
let finWyOtw = '';   /* który wyjazd rozwinięty ('' = trwający, '-' = żaden) */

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
  const dom=(L.find(w=>td>=w.od&&td<=w.do)||{}).id;
  const otw=finWyOtw||dom;
  const nowy=`<form class="fin-wyadd"><input name="n" placeholder="+ Nowy wyjazd, np. Zakopane" aria-label="Nazwa wyjazdu" maxlength="50" autocomplete="off" required>
    <label><span class="label">Od</span><input type="date" name="od" value="${td}" required></label>
    <label><span class="label">Do</span><input type="date" name="do" value="${isoAdd(td,3)}" required></label>
    <input name="b" placeholder="Budżet zł (opcj.)" inputmode="decimal" aria-label="Budżet" autocomplete="off">
    <button type="submit">Dodaj</button></form>`;
  return `<p class="fin-pod">${L.length?'Wydatki z dni wyjazdu zbierają się tu same.':'Dodaj wyjazd z datami, a wydatki z tych dni zbiorą się tu osobno. Na koncie liczą się jak zwykle.'}</p>
    ${L.length?`<div class="fin-karta">${L.map(w=>finWyKarta(w, w.id===otw)).join('')}</div>`:''}${finDet('wyAdd','+ Nowy wyjazd',nowy,!L.length,'dod')}`;
}
function finWyKarta(w, open){
  const S=finWyStat(w), k=f=>esc(w.id+'|'+f);
  const stan=S.stan==='trwa'?`trwa, dzień ${S.dzien} z ${S.dni}`:S.stan==='przed'?`za ${finDni(todayISO(),w.od)} dni`:'zakończony';
  const head=`<button type="button" class="fin-row" data-finwyotw="${esc(w.id)}" aria-expanded="${open}"><span class="fin-rn"><b>${esc(w.n)}</b><small>${finWyDaty(w)} · ${stan}</small></span><span class="fin-ra">${fmt(S.suma,2)} zł${w.b?`<small>z ${fmt(w.b,0)} zł</small>`:''}</span></button>`;
  if(!open) return head;
  const pct=w.b?Math.min(100,S.suma/w.b*100):0;
  const info=[S.dzien?`średnio <b>${fmt(S.suma/S.dzien,2)} zł</b> na dzień`:'', S.stan==='trwa'?`dziś <b>${fmt(S.dzis,2)} zł</b>`:'',
    w.b?(S.zost<-0.004?`budżet przekroczony o <b class="bk-minus">${fmt(-S.zost,2)} zł</b>`:`z budżetu zostało <b>${fmt(S.zost,2)} zł</b>${S.stan!=='po'?` (${fmt(S.naDzien,2)} zł na dzień)`:''}`):''].filter(Boolean).join(' · ');
  const cells=`${info?`<p class="fin-msum">${info}</p>`:''}${w.b?`<span class="bk-bar fin-wybar${S.zost<-0.004?' over':''}"><i style="width:${pct.toFixed(1)}%"></i></span>`:''}`;
  const kat=S.ok.length?finKatLista(S.ok):'';
  const dniL={}; S.L.forEach(o=>(dniL[o.d]=dniL[o.d]||[]).push(o));
  const lista=S.L.length?`<div class="fin-wylist">${Object.keys(dniL).map(d=>{ const D=dniL[d], s=D.filter(o=>!w.x.includes(o.id)).reduce((a,o)=>a+o.a,0);
      return `<div class="fin-wyday"><span>${esc(finD(d).toLocaleDateString('pl-PL',{weekday:'short', day:'numeric', month:'short'}))}</span><b>${fmt(s,2)} zł</b></div>${D.map(o=>{ const pom=w.x.includes(o.id);
        const dol=w.p.includes(o.id)&&(o.d<w.od||o.d>w.do);
        return `<div class="fin-wyop${pom?' pom':''}"><span class="fin-tag">${esc(o.kat||'Inne')}</span><span class="fin-wyn">${esc(o.n)||'<i>bez opisu</i>'}</span><b>−${fmt(o.a,2)}</b>${dol?`<button type="button" class="td-btn" data-finwyp="${esc(w.id+'|'+o.id)}" title="Odłącz od wyjazdu">Odłącz</button>`:`<button type="button" class="td-btn" data-finwyx="${esc(w.id+'|'+o.id)}" title="${pom?'Wlicz z powrotem do wyjazdu':'Ten wydatek nie był na wyjeździe — nie licz go tutaj'}">${pom?'Wlicz':'Pomiń'}</button>`}</div>`; }).join('')}`; }).join('')}</div>`
    :`<p class="nt-none">${S.stan==='przed'?'Wydatki z dni wyjazdu pojawią się tu same.':'Brak wydatków w tych dniach.'}</p>`;
  /* dołączanie wcześniejszych wydatków (bilet, nocleg kupione przed wyjazdem) — ostatnie 90 dni przed startem */
  const kand=FIN.ops.filter(o=>o.t==='wyd' && o.d<w.od && o.d>=isoAdd(w.od,-90) && !w.p.includes(o.id)).sort((a,b)=>b.d.localeCompare(a.d)||b.c-a.c).slice(0,40);
  const dolacz=finDet('wyDol'+w.id,'+ Dołącz wcześniejszy wydatek',kand.length?`<div class="fin-wylist">${kand.map(o=>`<div class="fin-wyop"><span class="fin-tag">${esc(o.kat||'Inne')}</span><span class="fin-wyn"><small class="fin-wydt">${esc(dPL(o.d).slice(0,5))}</small> ${esc(o.n)||'<i>bez opisu</i>'}</span><b>−${fmt(o.a,2)}</b><button type="button" class="td-btn" data-finwyp="${esc(w.id+'|'+o.id)}">Dołącz</button></div>`).join('')}</div>`:'<p class="nt-none">Brak wydatków z 90 dni przed wyjazdem.</p>');
  const edyt=`<div class="fin-wyedit"><label><span class="label">Nazwa</span><input data-finwy="${k('n')}" value="${esc(w.n)}" maxlength="50"></label>
    <label><span class="label">Od</span><input type="date" data-finwy="${k('od')}" value="${esc(w.od)}"></label><label><span class="label">Do</span><input type="date" data-finwy="${k('do')}" value="${esc(w.do)}"></label>
    <label><span class="label">Budżet zł</span><input inputmode="decimal" data-finwy="${k('b')}" value="${w.b?fmt(w.b,2).replace(/ /g,''):''}" placeholder="brak"></label>
    <button type="button" class="td-btn" data-finwydel="${esc(w.id)}">Usuń wyjazd</button></div>`;
  return `${head}<div class="fin-wyb">${cells}${kat}<div class="fin-wydety">${finDet('wyLi'+w.id,`Lista wydatków (${S.L.length})`,lista)}${dolacz}${finDet('wyEd'+w.id,'Edytuj wyjazd',edyt)}</div></div>`;
}
/* widżet „Szybki wydatek”: pasek trwającego wyjazdu */
function finWyWidget(){ const w=finWyTeraz(); if(!w) return ''; const S=finWyStat(w);
  return `<a class="wf-wy" href="#pieniadze" data-finwyjdz="${esc(w.id)}"><span class="label">Wyjazd · ${esc(w.n)} · dzień ${S.dzien}/${S.dni}</span><b>${fmt(S.suma,2)} zł</b><small>${S.dzis?`dziś ${fmt(S.dzis,2)} zł`:'dziś 0 zł'}${w.b?` · zostaje ${fmt(S.zost,2)} zł`:''}</small></a>`; }

const finWyUpd = (id, fn) => finUpdCfg(c=>{ c.wy=c.wy.map(w=>{ if(w.id!==id) return w; const n={...w, x:[...w.x], p:[...w.p]}; fn(n); return n; }); });
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('form.fin-wyadd')) return; e.preventDefault();
  const n=f.n.value.trim(), od=f.od.value, d=f.do.value, b=f.b.value.trim()?bkNum(f.b.value):0;
  if(!n||!finIso(od)) return; const w={id:uid('wy'), n, od, do:finIso(d)&&d>=od?d:od, b:isNaN(b)?0:b, x:[], p:[]};
  finWyOtw=w.id; finDetSt.wyAdd=false; finUpdCfg(c=>{ c.wy=[...c.wy, w]; }); });
document.addEventListener('change', e=>{ const el=e.target, key=el.dataset&&el.dataset.finwy; if(!key) return;
  const [id,f]=key.split('|'), v=el.value.trim();
  setTimeout(()=>finWyUpd(id, w=>{ if(f==='n'){ if(v) w.n=v; } else if(f==='od'||f==='do'){ if(finIso(v)) w[f]=v; if(w.do<w.od) w.do=w.od; }
    else if(f==='b'){ const n=v?bkNum(v):0; if(!isNaN(n)&&n>=0) w.b=n; } }),0); });
document.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.matches && e.target.matches('input[data-finwy]')){ e.preventDefault(); e.target.blur(); } });
document.addEventListener('click', e=>{
  const h=e.target.closest&&e.target.closest('[data-finwyotw]'); if(h){ const id=h.dataset.finwyotw, cur=h.getAttribute('aria-expanded')==='true';
    finWyOtw=cur?'-':id; return finRender(); }
  const pp=e.target.closest&&e.target.closest('[data-finwyp]'); if(pp){ const [id,oid]=pp.dataset.finwyp.split('|'); return finWyUpd(id, w=>{ w.p=w.p.includes(oid)?w.p.filter(q=>q!==oid):[...w.p,oid]; w.x=w.x.filter(q=>q!==oid); }); }
  const x=e.target.closest&&e.target.closest('[data-finwyx]'); if(x){ const [id,oid]=x.dataset.finwyx.split('|'); return finWyUpd(id, w=>{ w.x=w.x.includes(oid)?w.x.filter(q=>q!==oid):[...w.x,oid]; }); }
  const j=e.target.closest&&e.target.closest('[data-finwyjdz]'); if(j){ e.preventDefault(); finWyOtw=j.dataset.finwyjdz; location.hash='#pieniadze'; finM=true; finTab='wyj'; return setTimeout(()=>{ finRender(); const md=$('#finModal'); if(md) md.scrollTop=0; },60); }
  const d=e.target.closest&&e.target.closest('[data-finwydel]'); if(!d) return;
  if(!d.dataset.arm){ d.dataset.arm='1'; d.textContent='Na pewno? (wydatki zostają)'; d.classList.add('armed'); setTimeout(()=>{ if(d.isConnected){ delete d.dataset.arm; d.textContent='Usuń wyjazd'; d.classList.remove('armed'); } },3000); return; }
  const id=d.dataset.finwydel; finUpdCfg(c=>{ c.wy=c.wy.filter(w=>w.id!==id); });
});
