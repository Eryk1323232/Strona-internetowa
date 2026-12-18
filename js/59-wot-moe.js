/* ════════════════════════════════════════════════════════════════
   WoT → MOE: lista czołgów do zmarkowania (nad kalkulatorem MOE z js/04).
   Wpis: {id, n nazwa, tier, nac, cel 1–3 (ile MOE chcę), mam 0–3 (ile już mam), w1/w2/w3 wymagany łączony dmg (65/85/95%), o kolejność}.
   Dodawanie/edycja w okienku (tr-modal); nazwa podpowiada się z Garażu i Kolekcjonera (uzupełnia tier i nację).
   Klik w ikonkę MOE przy czołgu = „mam tyle MOE” (drugi klik w tę samą = o jedno mniej).
   Garaż (js/42) pokazuje ikonkę przez moeIkonaDla(nazwa). Chmura: kolekcja 'wotMoe' (js/12).
   ════════════════════════════════════════════════════════════════ */
const MOE_NAC = ['ZSRR','Niemcy','USA','Francja','Wielka Brytania','Chiny','Japonia','Czechosłowacja','Szwecja','Polska','Włochy','Międzynarodowe'];
const MOE_PROG = [0,65,85,95];
const moeNorm = (id,v={}) => { const n=k=>{ const x=Math.round(+String(v[k]??'').replace(/[^\d.]/g,'')); return x>0?x:0; };
  const cel=Math.max(1,Math.min(3,+v.cel||3));
  return {id:String(id), n:String(v.n||'').trim().slice(0,40), tier:Math.max(1,Math.min(11,+v.tier||10)), nac:String(v.nac||'').slice(0,30), cel, mam:Math.max(0,Math.min(3,+v.mam||0)), w1:n('w1'), w2:n('w2'), w3:n('w3'), o:+v.o||0}; };
let MOE_L=[]; try{ MOE_L=(JSON.parse(store.get('wotMoe','[]'))||[]).map(x=>moeNorm(x.id,x)).filter(x=>x.n); }catch(e){ MOE_L=[]; }
let moeOtw = store.get('moeOtw','1')!=='0', moeOk=null, moeUsun='';
let moeGr = (()=>{ try{ return {todo:true, done:false, ...JSON.parse(store.get('moeGr','{}'))}; }catch(e){ return {todo:true, done:false}; } })();   /* które grupy rozwinięte */
const saveMoe = () => store.set('wotMoe', JSON.stringify(MOE_L));
const moeZapisz = x => cloud(db=>db.collection('wotMoe').doc(x.id).set({n:x.n, tier:x.tier, nac:x.nac, cel:x.cel, mam:x.mam, w1:x.w1, w2:x.w2, w3:x.w3, o:x.o}));
function moeZChmury(docs){ MOE_L=docs.map(d=>moeNorm(d.id,d.data())).filter(x=>x.n); saveMoe(); moeRys(); if(typeof gaRefresh==='function') gaRefresh(); }

/* ikonka: lufa z 1–3 paskami (pełne = zdobyte, kontur = jeszcze nie) */
function moeSvg(ile, mam, rozm=22){
  const pasy=[0,1,2].slice(0,Math.max(ile,1)).map(i=>{ const x=12+i*6.5, on=i<mam;
    return `<rect x="${x}" y="1.5" width="4" height="13" rx="1.2" fill="${on?'var(--moe-on)':'var(--surface)'}" stroke="${on?'var(--moe-ring)':'var(--moe-off)'}" stroke-width="1.2"/>`; }).join('');
  return `<svg class="moe-svg" viewBox="0 0 34 16" width="${Math.round(rozm*34/16)}" height="${rozm}" aria-hidden="true"><path d="M1 6.2h29.5a1.8 1.8 0 0 1 0 3.6H1z" fill="var(--moe-lufa)"/><rect x="1" y="4.6" width="4" height="6.8" rx="1" fill="var(--moe-lufa)"/>${pasy}</svg>`;
}
const moeIle = (n,a,b,c) => n===1?a:n>=2&&n<=4?b:c;
/* dla Garażu: ikonka zdobytych MOE przy czołgu o tej nazwie */
function moeIkonaDla(nazwa){ const x=MOE_L.find(m=>m.n.toLowerCase()===String(nazwa||'').toLowerCase()); if(!x||!x.mam) return '';
  return `<span class="moe-ga" title="${x.mam} ${moeIle(x.mam,'znaczek','znaczki','znaczków')} biegłości (MOE)${x.mam<x.cel?` · cel ${x.cel}`:''}">${moeSvg(x.mam,x.mam,14)}</span>`; }

/* podpowiedzi nazw: Garaż + ręczne + Kolekcjoner */
function moeZnane(){ const m=new Map(), dod=(n,tier,nac)=>{ if(n&&!m.has(n.toLowerCase())) m.set(n.toLowerCase(),{n,tier:+tier||0,nac:nac||''}); };
  (typeof gaLista==='function'?gaLista():[]).forEach(x=>dod(x.n,x.tier,x.nac));
  (typeof KOL!=='undefined'&&KOL&&KOL.v?KOL.v:[]).forEach(x=>dod(x.n,x.tier,x.nac)); return m; }
const moeNacNorm = s => { s=String(s||'').trim(); const f=MOE_NAC.find(n=>n.toLowerCase()===s.toLowerCase()); if(f) return f;
  const S={'G.B':'Wielka Brytania','NIEMCY':'Niemcy','FRANCJA':'Francja','CHINY':'Chiny','JAPONIA':'Japonia','CZECHY':'Czechosłowacja','POLSKA':'Polska','SZWECJA':'Szwecja','WŁOCHY':'Włochy'}; return S[s.toUpperCase()]||s; };

function moeListaHtml(){
  const L=[...MOE_L].sort((a,b)=>(a.mam>=a.cel)-(b.mam>=b.cel)||b.tier-a.tier||a.o-b.o), gotowe=L.filter(x=>x.mam>=x.cel).length;
  const wiersz=x=>{ const done=x.mam>=x.cel, nast=Math.min(3,x.mam+1), req=[x.w1,x.w2,x.w3];
    const ik=[1,2,3].map(i=>`<button type="button" class="moe-k${i<=x.mam?' on':''}${i===x.cel?' cel':''}${i>x.cel?' poza':''}" data-moek="${esc(x.id)}|${i}" title="${i<=x.mam?`Mam ${i} MOE — kliknij, żeby cofnąć`:`Zaznacz: mam ${i} MOE`}" aria-pressed="${i<=x.mam}">${moeSvg(i,i<=x.mam?i:0,16)}<small>${i}</small></button>`).join('');
    const wym=req.some(Boolean)?`<span class="moe-wym">${req.map((v,i)=>v?`<span class="${i+1<=x.mam?'ok':i+1===nast&&!done?'nast':''}">${i+1} MOE (${MOE_PROG[i+1]}%) <b>${fmt(v,0)}</b></span>`:'').filter(Boolean).join('')}</span>`
      :`<span class="moe-wym brak">wymagania: nie wpisano</span>`;
    return `<div class="moe-r${done?' done':''}">
      <span class="ga-tier">${GA_RZ[x.tier]||x.tier}</span>
      <div class="moe-nm"><b>${esc(x.n)}</b><small>${esc(x.nac||'—')} · cel: ${x.cel} MOE${done?' · <em>zrobione</em>':''}</small>${wym}</div>
      <div class="moe-ks">${ik}</div>
      <div class="moe-akc">${!done&&req[nast-1]?`<button type="button" class="td-btn" data-moelicz="${esc(x.id)}" title="Wstaw progi do kalkulatora poniżej">Licz</button>`:''}<button type="button" class="td-btn" data-moeed="${esc(x.id)}">Edytuj</button><button type="button" class="ga-rdel${moeUsun===x.id?' armed':''}" data-moedel="${esc(x.id)}" title="${moeUsun===x.id?'Kliknij jeszcze raz, żeby usunąć':'Usuń z listy'}">${moeUsun===x.id?'Usunąć?':'×'}</button></div></div>`; };
  return `<details class="moe-box"${moeOtw?' open':''}><summary><span><b>Czołgi do zmarkowania</b><small>${L.length?`${L.length} ${moeIle(L.length,'czołg','czołgi','czołgów')} · zrobione ${gotowe}`:'pusta lista'}</small></span><span class="moe-c" aria-hidden="true">▾</span></summary>
    <div class="moe-in">${L.length?[['todo','Do zrobienia',L.filter(x=>x.mam<x.cel)],['done','Zrobione',L.filter(x=>x.mam>=x.cel)]].filter(g=>g[2].length).map(([k,n,G])=>
      `<details class="moe-gr" data-moegr="${k}"${moeGr[k]?' open':''}><summary><span>${n}</span><small>${G.length}</small><span class="moe-c" aria-hidden="true">▾</span></summary><div class="moe-l">${G.map(wiersz).join('')}</div></details>`).join('')
      :'<p class="nt-none">Dodaj czołg, na którym robisz znaczki biegłości.</p>'}
    <button type="button" class="wz-add" data-moeadd>+ Dodaj czołg</button></div></details>`;
}
function moeRys(){ const b=$('#moeLista'); if(b) b.innerHTML=moeListaHtml(); }

/* ——— okienko dodawania / edycji ——— */
function moeOkno(id){
  let sc=$('#moeScrim'), md=$('#moeModal');
  if(id===null){ sc&&sc.remove(); md&&md.remove(); moeOk=null; document.body.classList.remove('tr-lock'); return; }
  moeOk={id}; const x=id?MOE_L.find(m=>m.id===id):null;
  if(!md){ sc=document.createElement('div'); sc.id='moeScrim'; sc.className='tr-scrim'; document.body.appendChild(sc);
    md=document.createElement('div'); md.id='moeModal'; md.className='tr-modal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Czołg do zmarkowania'); document.body.appendChild(md); }
  const Z=moeZnane(), v=x||{n:'',tier:10,nac:'',cel:3,mam:0,w1:'',w2:'',w3:''};
  const nac=[...new Set([...MOE_NAC, v.nac].filter(Boolean))];
  md.innerHTML=`<div class="tr-panel moe-p"><div class="tr-top"><div><span class="label">World of Tanks · MOE</span><h2>${x?'Edytuj czołg':'Dodaj czołg do zmarkowania'}</h2></div><button type="button" class="tr-x" data-moex aria-label="Zamknij">✕</button></div>
    <form class="moe-f" autocomplete="off">
      <label class="wz-f moe-fn"><span class="label">Nazwa czołgu</span><input name="n" list="moeZnane" value="${esc(v.n)}" placeholder="np. Kranvagn" maxlength="40" required></label>
      <datalist id="moeZnane">${[...Z.values()].sort((a,b)=>b.tier-a.tier||a.n.localeCompare(b.n,'pl')).slice(0,800).map(z=>`<option value="${esc(z.n)}">${GA_RZ[z.tier]||''} · ${esc(moeNacNorm(z.nac))}</option>`).join('')}</datalist>
      <label class="wz-f"><span class="label">Tier</span><select name="tier">${GA_RZ.slice(1).map((r,i)=>`<option value="${i+1}"${v.tier===i+1?' selected':''}>${r}</option>`).join('')}</select></label>
      <label class="wz-f"><span class="label">Nacja</span><select name="nac"><option value="">—</option>${nac.map(n=>`<option${n===v.nac?' selected':''}>${esc(n)}</option>`).join('')}</select></label>
      <fieldset class="moe-seg"><legend class="label">Ile MOE chcesz zrobić</legend>${[1,2,3].map(i=>`<label><input type="radio" name="cel" value="${i}"${v.cel===i?' checked':''}><span>${moeSvg(i,i,18)}<b>${i} MOE</b><small>${MOE_PROG[i]}%</small></span></label>`).join('')}</fieldset>
      <fieldset class="moe-seg moe-mam"><legend class="label">Ile już masz</legend>${[0,1,2,3].map(i=>`<label><input type="radio" name="mam" value="${i}"${v.mam===i?' checked':''}><span>${i?moeSvg(i,i,16):'<i class="moe-0">—</i>'}<b>${i}</b></span></label>`).join('')}</fieldset>
      <div class="moe-wf"><span class="label">Wymagany łączony dmg (opcjonalnie, np. z tomato.gg)</span>
        ${[1,2,3].map(i=>`<label class="wz-f"><span class="label">${i} MOE · ${MOE_PROG[i]}%</span><input name="w${i}" inputmode="numeric" value="${v['w'+i]?grp(String(v['w'+i])):''}" placeholder="dmg"></label>`).join('')}</div>
      <div class="wzo-bot"><span class="tr-err" id="moeErr"></span><button type="submit" class="wz-add">${x?'Zapisz':'Dodaj'}</button></div>
    </form></div>`;
  document.body.classList.add('tr-lock'); const f=md.querySelector('input[name=n]'); f&&!x&&setTimeout(()=>f.focus(),30);
}

/* ——— kalkulator: wstawia progi bieżącego celu ——— */
function moeDoKalk(id){ const x=MOE_L.find(m=>m.id===id); if(!x) return; const nast=Math.min(3,x.mam+1), w=[0,x.w1,x.w2,x.w3];
  let a=nast-1, b=nast; if(!w[a]){ a=[1,2,3].find(i=>i!==b&&w[i])||0; } if(a>b) [a,b]=[b,a];
  const set=(k,val)=>{ const el=$('#'+k); if(el) el.value=val; };
  set('m1p',a?MOE_PROG[a]:0); set('m1v',a?w[a]:0); set('m2p',MOE_PROG[b]); set('m2v',w[b]);
  if(typeof moeCalc==='function') moeCalc(); const c=$('.calc'); c&&c.scrollIntoView({behavior:'smooth',block:'start'}); }

document.addEventListener('click', e=>{
  const t=e.target; if(!t.closest) return;
  if(t.closest('[data-moeadd]')) return moeOkno('');
  const ed=t.closest('[data-moeed]'); if(ed) return moeOkno(ed.dataset.moeed);
  if(t.closest('[data-moex]')||t.id==='moeScrim'||t.id==='moeModal') return moeOkno(null);
  const lc=t.closest('[data-moelicz]'); if(lc) return moeDoKalk(lc.dataset.moelicz);
  const k=t.closest('[data-moek]'); if(k){ const [id,i]=k.dataset.moek.split('|'), x=MOE_L.find(m=>m.id===id); if(!x) return;
    x.mam = x.mam>=+i ? +i-1 : +i; saveMoe(); moeZapisz(x); moeRys(); if(typeof gaRefresh==='function') gaRefresh(); return; }
  const d=t.closest('[data-moedel]'); if(d){ const id=d.dataset.moedel;
    if(moeUsun!==id){ moeUsun=id; moeRys(); setTimeout(()=>{ if(moeUsun===id){ moeUsun=''; moeRys(); } },3000); return; }
    MOE_L=MOE_L.filter(m=>m.id!==id); moeUsun=''; saveMoe(); cloud(db=>db.collection('wotMoe').doc(id).delete()); moeRys(); if(typeof gaRefresh==='function') gaRefresh(); }
});
document.addEventListener('toggle', e=>{ const g=e.target.dataset&&e.target.dataset.moegr; if(g){ moeGr[g]=e.target.open; store.set('moeGr',JSON.stringify(moeGr)); return; } if(e.target.classList&&e.target.classList.contains('moe-box')){ moeOtw=e.target.open; store.set('moeOtw',moeOtw?'1':'0'); } }, true);
/* wybór znanego czołgu z podpowiedzi → tier i nacja same */
document.addEventListener('input', e=>{ const el=e.target; if(!el.matches||!el.matches('.moe-f input[name=n]')) return;
  const z=moeZnane().get(el.value.trim().toLowerCase()); if(!z) return; const f=el.form;
  if(z.tier) f.tier.value=String(z.tier); const n=moeNacNorm(z.nac); if(n){ if(![...f.nac.options].some(o=>o.value===n)) f.nac.add(new Option(n,n)); f.nac.value=n; } });
document.addEventListener('blur', e=>{ const el=e.target; if(el.matches&&el.matches('.moe-f input[name^=w]')&&el.value.trim()) el.value=grp(String(Math.round(+el.value.replace(/[^\d]/g,'')||0))); }, true);
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('form.moe-f')) return; e.preventDefault();
  const n=f.n.value.trim(); if(!n){ $('#moeErr').textContent='Wpisz nazwę czołgu.'; return; }
  const id=moeOk&&moeOk.id, inny=MOE_L.find(m=>m.n.toLowerCase()===n.toLowerCase()&&m.id!==id);
  if(inny){ $('#moeErr').textContent='Ten czołg już jest na liście.'; return; }
  const v={n, tier:f.tier.value, nac:f.nac.value, cel:(f.querySelector('[name=cel]:checked')||{}).value, mam:(f.querySelector('[name=mam]:checked')||{}).value,
    w1:f.w1.value.replace(/\D/g,''), w2:f.w2.value.replace(/\D/g,''), w3:f.w3.value.replace(/\D/g,''), o:id?(MOE_L.find(m=>m.id===id)||{}).o:Date.now()};
  const x=moeNorm(id||uid('moe'), v);
  MOE_L = id ? MOE_L.map(m=>m.id===id?x:m) : [...MOE_L, x];
  saveMoe(); moeZapisz(x); moeOkno(null); moeOtw=true; store.set('moeOtw','1'); moeRys(); if(typeof gaRefresh==='function') gaRefresh(); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape'&&$('#moeModal')){ e.preventDefault(); moeOkno(null); } });
