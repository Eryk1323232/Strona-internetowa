/* ════════════════════════════════════════════════════════════════════════
   TO-DO (STUDIA) — tylko własne listy
   ════════════════════════════════════════════════════════════════════════
   T = {lists:[{id, n nazwa, o kolejność, k kolor 0–7, e ikona}], tasks:[tdNorm]}
   Zapis: przeglądarka 'todoState' + chmura: kolekcje todoListy {n,o,k,e} i todo.
   Zadanie bez istniejącej listy (l nieznane) → zakładka „Bez listy”; widać ją tylko wtedy, gdy coś w niej jest.
   Zadania dodawane z innych miejsc (szukajka, kalendarz, strona główna) idą do pierwszej listy: tdGdzie().
   Pole dodawania rozumie termin i ważność: „projekt jutro 10:00 !” (tdCzytaj → sdTermin z js/36).
   Termin: due (dzień) + tm (godzina); tm '' = cały dzień. Okienko terminu pod polem dodawania: tdTer {due, tm} (null = bierz z tekstu).
   Kolejność własna: pole p (mniejsze = wyżej), bez p liczy się data dodania (nowe na górze).
   tdApp() – cała strona · tdDrawerHtml() – szczegóły zadania · tdLe* – okienko listy · akcje: atrybut data-td.
   Na górze: isoOf(), todayISO(), isoAdd(), uid() – używane też w innych modułach.
   ════════════════════════════════════════════════════════════════════════ */
const p2 = n => String(n).padStart(2,'0');
const isoOf = x => x.getFullYear()+'-'+p2(x.getMonth()+1)+'-'+p2(x.getDate());
const todayISO = () => isoOf(new Date());
const isoDate = iso => { const [y,m,d]=iso.split('-').map(Number); return new Date(y,m-1,d); };
const isoAdd = (iso,n) => { const x=isoDate(iso); x.setDate(x.getDate()+n); return isoOf(x); };
const uid = p => p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

const TD_KOL = ['#5B5BD6','#2F80ED','#12A5A0','#2E9E68','#D99A1C','#EB6A3C','#E0527E','#8B5CF6'];
const TD_IK = {   /* ikony list */
  lista:'<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4.5 6h.01M4.5 12h.01M4.5 18h.01" stroke-width="2.6"/>',
  studia:'<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.8V16c1.6 1.6 3.4 2.3 5.5 2.3s3.9-.7 5.5-2.3v-4.2M21.5 9.5V15"/>',
  dom:'<path d="M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z"/>',
  praca:'<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M9 7.5V5.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3.5 12.5h17"/>',
  zakupy:'<path d="M3 4.5h2.4l2.3 10.6h10l2-7.6H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>',
  ksiazka:'<path d="M12 6.5C10 5 7.5 4.5 4 4.5v13c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2v-13c-3.5 0-6 .5-8 2zM12 6.5v13"/>',
  sport:'<path d="M7 12h10M7 7.5v9M17 7.5v9M4 9.5v5M20 9.5v5"/>',
  gra:'<path d="M7.5 7.5h9a5 5 0 0 1 4.9 5.9l-.5 2.8a2.3 2.3 0 0 1-4.1 1L15 15H9l-1.8 2.2a2.3 2.3 0 0 1-4.1-1l-.5-2.8a5 5 0 0 1 4.9-5.9z"/><path d="M8.5 10v3M7 11.5h3M15.5 11.5h.01"/>',
  auto:'<path d="M4 16.5v-4l2-5.5h12l2 5.5v4zM4 12.5h16"/><circle cx="7.5" cy="16.8" r="1.7"/><circle cx="16.5" cy="16.8" r="1.7"/>',
  podroz:'<path d="M10 13.5 3.5 11l1.3-1.3 6 .3 4.7-4.7a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L14 13.2l.3 6L13 20.5z"/>',
  serce:'<path d="M12 19.5 4.8 12.3a4.5 4.5 0 0 1 6.4-6.4l.8.8.8-.8a4.5 4.5 0 0 1 6.4 6.4z"/>',
  pomysl:'<path d="M9 16.5c0-2-3-3.5-3-7a6 6 0 0 1 12 0c0 3.5-3 5-3 7zM9.5 20h5"/>',
  kasa:'<rect x="3.5" y="6" width="17" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
  narzedzia:'<path d="M14.5 6.5a4 4 0 0 1 5-1.5l-2.7 2.7 1.5 1.5L21 6.5a4 4 0 0 1-5.5 5L8 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1 2-2z"/>',
  bez:'<path d="M4 13.5 6.5 5h11L20 13.5V19H4zM4 13.5h4.5l1.5 2.5h4l1.5-2.5H20"/>'
};
const TD_I = {
  plus:'<path d="M12 5v14M5 12h14"/>', kal:'<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
  gwiazda:'<path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4l-4.8 2.5.9-5.4-3.9-3.8 5.4-.8z"/>', kroki:'<path d="m4 7 1.5 1.5L8 6M4 15l1.5 1.5L8 14M11.5 7.5H20M11.5 15.5H20"/>',
  notatka:'<path d="M6 4h9l3.5 3.5V20H6zM9.5 11h6M9.5 15h6"/>', petla:'<path d="M5 11a7 7 0 0 1 12.3-3.5L19 9M19 5v4h-4M19 13a7 7 0 0 1-12.3 3.5L5 15M5 19v-4h4"/>',
  olowek:'<path d="M5 19l.8-3.8L15.7 5.3a1.6 1.6 0 0 1 2.3 0l.7.7a1.6 1.6 0 0 1 0 2.3L8.8 18.2z"/>', uchwyt:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="2.6"/>',
  kosz:'<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>', strzalka:'<path d="m9 6 6 6-6 6"/>'
};
const tdSvg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const REPS = [['','Nie powtarzaj'],['d','Codziennie'],['wd','Dni robocze'],['w','Co tydzień'],['m','Co miesiąc']];

const tdNorm = (id,v={}) => ({id, t:String(v.t||''), l:String(v.l||'zadania'), done:!!v.done, imp:!!v.imp, due:String(v.due||''), p:+v.p||0,
  tm:/^\d{2}:\d{2}$/.test(v.tm||'')?v.tm:'', note:String(v.note||''), steps:Array.isArray(v.steps)?v.steps.map(s=>({t:String(s&&s.t||''), d:!!(s&&s.d)})):[], rep:String(v.rep||''), c:+v.c||0, dn:+v.dn||0, g:String(v.g||''), gc:String(v.gc||''), gs:String(v.gs||'')});   /* g, gc, gs: wydarzenie w Google (js/65) */
const tdDoc = t => { const {id,...rest}=t; return rest; };
/* starsze listy nie mają koloru i ikony — dostają je według kolejności */
const tdLNorm = (id,v={}) => { v=v||{}; const o=+v.o||0; return {id, n:String(v.n||'Lista'), o, k:TD_KOL[v.k]&&v.k!==''?+v.k:Math.abs(Math.round(o))%TD_KOL.length, e:TD_IK[v.e]&&v.e!=='bez'?v.e:'lista'}; };
const tdLDoc = l => ({n:l.n, o:l.o, k:l.k, e:l.e});
let T = {lists:[], tasks:[]};
try{ const c=JSON.parse(store.get('todoState','null')); if(c && Array.isArray(c.tasks)) T={lists:(Array.isArray(c.lists)?c.lists:[]).map(l=>tdLNorm(l.id,l)), tasks:c.tasks.map(t=>tdNorm(t.id,t))}; }catch(e){}
const saveTodo = () => { store.set('todoState', JSON.stringify(T)); if(typeof tgPlan==='function') tgPlan(); };
let tdView = store.get('tdView',''), tdSel = null, tdNoteTimer = null, tdNowe = '', tdBezTerminu = false, tdTer = null, tdTerO = false;
let tdShowDone = store.get('tdDone','0')==='1', tdSort = store.get('tdUklad','due');   /* 'due' — wg terminu, 'wl' — własna kolejność */

const TD_BEZ = {id:'zadania', n:'Bez listy', o:1e9, k:-1, e:'bez'};
const tdLists = () => T.lists.slice().sort((a,b)=>a.o-b.o);
const tdLid = t => T.lists.some(l=>l.id===t.l) ? t.l : 'zadania';
const tdZak = () => { const L=tdLists(); return T.tasks.some(t=>tdLid(t)==='zadania') && !T.lists.some(l=>l.id==='zadania') ? [...L,TD_BEZ] : L; };
const tdLista = () => { const Z=tdZak(); return Z.find(l=>l.id===tdView) || Z[0] || null; };
const tdGdzie = () => (tdLists()[0]||TD_BEZ).id;
const tdKolor = l => l.k<0 ? 'var(--muted)' : TD_KOL[l.k];
const tdZ = id => T.tasks.filter(t=>tdLid(t)===id);
const tdP = t => t.p || -t.c;
const tdIle = (n,a,b,c) => n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c;
function dueLabel(iso){
  const t=todayISO();
  if(iso===t) return 'Dziś'; if(iso===isoAdd(t,1)) return 'Jutro'; if(iso===isoAdd(t,-1)) return 'Wczoraj';
  const x=isoDate(iso);
  return x.toLocaleDateString('pl-PL',{weekday:'short',day:'numeric',month:'short',...(x.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{})});
}
function tdNext(iso, rep){
  if(rep==='d') return isoAdd(iso,1);
  if(rep==='w') return isoAdd(iso,7);
  if(rep==='wd'){ let n=isoAdd(iso,1); while([0,6].includes(isoDate(n).getDay())) n=isoAdd(n,1); return n; }
  if(rep==='m'){ const x=isoDate(iso), d=x.getDate(); const y=new Date(x.getFullYear(), x.getMonth()+1, 1); y.setDate(Math.min(d, new Date(y.getFullYear(), y.getMonth()+1, 0).getDate())); return isoOf(y); }
  return iso;
}

/* najbliższa pełna godzina — podpowiedź po wyłączeniu „Cały dzień” */
const tdGodz = () => p2(Math.min(23,new Date().getHours()+1))+':00';
const tdKiedy = (due,tm) => dueLabel(due)+(tm?', '+tm:', cały dzień');
/* „projekt z dróg jutro 10:00 !” → {t, due, tm, imp} */
function tdCzytaj(txt){
  let s=' '+String(txt||'').trim()+' ', imp=false;
  s=s.replace(/\s!+(?=\s)/g,()=>{ imp=true; return ' '; });
  const k=typeof sdTermin==='function' && !tdBezTerminu ? sdTermin(s) : {s, due:'', tm:''};
  let t=k.s.replace(/\s+/g,' ').trim().replace(/\s+(o|w|we|na|do)$/i,''), due=k.due, tm=k.tm;
  if(!t){ t=s.trim(); due=''; tm=''; }
  if(tm&&!due) due=todayISO();
  return {t:t?t[0].toUpperCase()+t.slice(1):'', due, tm, imp};
}

/* — zmiany — */
function tdZapisz(t){ cloud(db=>db.collection('todo').doc(t.id).set(tdDoc(t))); }
function tdAdd(v, l){
  const t=tdNorm(uid('t'), {...v, l, c:Date.now()});
  T.tasks=[t,...T.tasks]; tdNowe=t.id; saveTodo(); tdRefresh(); tdNowe=''; tdZapisz(t);
}
function tdSet(id, patch){
  const t=T.tasks.find(x=>x.id===id); if(!t) return;
  patch={...patch};
  if('done' in patch) patch.dn = patch.done ? Date.now() : 0;
  if(patch.rep && !t.due && !patch.due) patch.due = todayISO();
  let next=null;
  if(patch.done && !t.done && t.rep){
    next={...t, id:uid('t'), done:false, dn:0, due:tdNext(t.due||todayISO(), t.rep), steps:t.steps.map(s=>({...s,d:false})), c:Date.now(), g:'', gc:'', gs:''};
    patch.rep='';
  }
  T.tasks=T.tasks.map(x=>x.id===id?{...x,...patch}:x);
  if(next) T.tasks=[next,...T.tasks];
  saveTodo(); tdRefresh();
  cloud(db=>db.collection('todo').doc(id).update(patch));
  if(next) tdZapisz(next);
}
/* odhaczenie z animacją; ostatnie zadanie na liście = konfetti */
function tdOdhacz(id, el){
  const t=T.tasks.find(x=>x.id===id); if(!t) return;
  const row=el&&el.closest('.td-row'), cicho=matchMedia('(prefers-reduced-motion:reduce)').matches;
  if(t.done || !row || cicho) return tdSet(id,{done:!t.done});
  if(row.classList.contains('robi')) return;
  row.classList.add('robi');
  if(!t.rep && tdZ(tdLid(t)).filter(x=>!x.done).length===1) tdKonfetti(el);
  setTimeout(()=>tdSet(id,{done:true}),420);
}
function tdKonfetti(el){
  const r=el.getBoundingClientRect(), b=document.createElement('div'); b.className='td-konf'; b.style.left=r.left+r.width/2+'px'; b.style.top=r.top+r.height/2+'px';
  b.innerHTML=[...Array(26)].map((_,i)=>{ const a=Math.random()*6.283, d=50+Math.random()*130; return `<i style="--x:${Math.round(Math.cos(a)*d)}px;--y:${Math.round(Math.sin(a)*d-50)}px;--r:${Math.round(Math.random()*540)}deg;background:${TD_KOL[i%TD_KOL.length]}"></i>`; }).join('');
  document.body.appendChild(b); setTimeout(()=>b.remove(),1300);
}
/* usuwanie od razu, z możliwością cofnięcia przez 6 s */
function tdUsun(ids, napis){
  const S=T.tasks.filter(t=>ids.includes(t.id)); if(!S.length) return;
  T.tasks=T.tasks.filter(t=>!ids.includes(t.id)); if(ids.includes(tdSel)) tdSel=null; tgSkasowane(S); saveTodo(); tdRefresh();
  S.forEach(t=>cloud(db=>db.collection('todo').doc(t.id).delete()));
  tdDymek(napis, ()=>{ S.forEach(t=>{ t.g=t.gc=t.gs=''; }); T.tasks=[...S,...T.tasks]; saveTodo(); tdRefresh(); S.forEach(tdZapisz); });
}
let tdDymT=0, tdCofnij=null;
function tdDymek(txt, cofnij){
  let d=$('#tdDymek'); if(!d){ d=document.createElement('div'); d.id='tdDymek'; d.className='td-dymek'; d.setAttribute('role','status'); document.body.appendChild(d); }
  tdCofnij=cofnij; d.innerHTML=`<span>${esc(txt)}</span><button type="button" data-td="cofnij">Cofnij</button>`;
  clearTimeout(tdDymT); tdDymT=setTimeout(()=>{ d.remove(); tdCofnij=null; },6000);
}
function tdListaZapisz(l){
  const jest=T.lists.some(x=>x.id===l.id);
  T.lists=jest?T.lists.map(x=>x.id===l.id?l:x):[...T.lists,l];
  tdView=l.id; store.set('tdView',tdView); saveTodo(); tdRefresh();
  cloud(db=>db.collection('todoListy').doc(l.id).set(tdLDoc(l)));
}
const tdNowaLista = (n,k,e) => tdListaZapisz({id:uid('l'), n, o:Math.max(-1,...T.lists.map(l=>l.o))+1, k, e});
function tdDelList(id){
  const ids=T.tasks.filter(t=>t.l===id).map(t=>t.id); tgSkasowane(T.tasks.filter(t=>t.l===id));
  T.lists=T.lists.filter(l=>l.id!==id); T.tasks=T.tasks.filter(t=>t.l!==id); if(ids.includes(tdSel)) tdSel=null;
  tdView=''; store.set('tdView',''); saveTodo(); tdRefresh();
  cloud(db=>db.collection('todoListy').doc(id).delete()); ids.forEach(g=>cloud(db=>db.collection('todo').doc(g).delete()));
}

/* — widok — */
const tdKolej = {due:(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.tm||'99').localeCompare(b.tm||'99')||(b.imp-a.imp)||tdP(a)-tdP(b), wl:(a,b)=>tdP(a)-tdP(b)};
function tdRow(t){
  const td=todayISO(), m=[];
  if(t.due) m.push(`<span class="${t.done?'':t.due<td||(t.due===td&&t.tm&&t.tm<p2(new Date().getHours())+':'+p2(new Date().getMinutes()))?'late':t.due===td?'now':''}">${tdSvg(TD_I.kal)}${esc(dueLabel(t.due))}${t.tm?', '+t.tm:''}</span>`);
  if(t.rep) m.push(`<span title="Powtarza się">${tdSvg(TD_I.petla)}${esc((REPS.find(r=>r[0]===t.rep)||['',''])[1].toLowerCase())}</span>`);
  if(t.steps.length) m.push(`<span>${tdSvg(TD_I.kroki)}${t.steps.filter(s=>s.d).length}/${t.steps.length}</span>`);
  if(t.note.trim()) m.push(`<span>${tdSvg(TD_I.notatka)}notatka</span>`);
  return `<div class="td-row${t.done?' done':''}${tdSel===t.id?' sel':''}${tdNowe===t.id?' nowe':''}" data-id="${esc(t.id)}"${t.done?'':' draggable="true"'}>
    <button type="button" class="td-ok" data-td="done" aria-pressed="${t.done}" aria-label="${t.done?'Oznacz jako niezrobione':'Zrobione'}"></button>
    <button type="button" class="td-body" data-td="open"><span class="td-t">${esc(t.t)}</span>${m.length?`<span class="td-meta">${m.join('')}</span>`:''}</button>
    <button type="button" class="td-star" data-td="imp" aria-pressed="${t.imp}" aria-label="${t.imp?'Usuń ważność':'Oznacz jako ważne'}">${tdSvg(TD_I.gwiazda)}</button>
    <span class="td-uchwyt" aria-hidden="true" title="Przeciągnij: zmień kolejność albo upuść na zakładkę">${tdSvg(TD_I.uchwyt)}</span></div>`;
}
function tdGrupy(open){
  const td=todayISO(), tm=isoAdd(td,1), wk=isoAdd(td,7), S=open.slice().sort(tdKolej.due);
  const G=[['late','Zaległe',t=>t.due&&t.due<td],['now','Dziś',t=>t.due===td],['','Jutro',t=>t.due===tm],['','Najbliższe 7 dni',t=>t.due>tm&&t.due<=wk],['','Później',t=>t.due>wk],['','Bez terminu',t=>!t.due]].map(([k,n,f])=>[k,n,S.filter(f)]).filter(g=>g[2].length);
  return G.map(([k,n,L])=>`${G.length===1&&n==='Bez terminu'?'':`<div class="td-gr ${k}"><b>${n}</b><span>${L.length}</span></div>`}${L.map(tdRow).join('')}`).join('');
}
const TD_START = [['Studia','studia',0],['Dom','dom',3],['Praca inżynierska','ksiazka',5],['Zakupy','zakupy',2],['Pomysły','pomysl',4]];
function tdApp(){
  const Z=tdZak(), L=tdLista();
  if(!L) return `<div class="td-pusto start"><span class="td-pik">${tdSvg(TD_IK.lista)}</span><h2>Zacznij od pierwszej listy</h2><p>Tu są tylko Twoje listy. Wybierz gotową albo zrób własną.</p>
    <div class="td-prop">${TD_START.map(([n,e,k],i)=>`<button type="button" style="--lk:${TD_KOL[k]}" data-td="start" data-i="${i}">${tdSvg(TD_IK[e])}${n}</button>`).join('')}<button type="button" data-td="nowa">${tdSvg(TD_I.plus)}Własna</button></div></div>`;
  const tabs=Z.map(l=>{ const a=tdZ(l.id), z=a.filter(t=>t.done).length, o=a.length-z, td=todayISO(), pil=a.some(t=>!t.done&&t.due&&t.due<=td);
    return `<button type="button" role="tab" class="td-tab" style="--lk:${tdKolor(l)}" data-td="lista" data-l="${esc(l.id)}" aria-selected="${l.id===L.id}"${l.k<0?'':' draggable="true"'}>
      <span class="td-ik">${tdSvg(TD_IK[l.e])}${pil?'<i class="td-pil" title="Coś na dziś albo zaległe"></i>':''}</span><span class="td-tn"><b>${esc(l.n)}</b><small>${o?`${o} do zrobienia`:a.length?'zrobione':'pusta'}</small></span></button>`; }).join('');
  const all=tdZ(L.id), open=all.filter(t=>!t.done), done=all.filter(t=>t.done).sort((a,b)=>b.dn-a.dn), pr=all.length?Math.round(done.length/all.length*100):0;
  const naj=open.filter(t=>t.due).sort(tdKolej.due)[0], td=todayISO(), zal=open.filter(t=>t.due&&t.due<td).length;
  const sub=!all.length?'Brak zadań':!open.length?'Wszystko zrobione':[`${open.length} ${tdIle(open.length,'zadanie','zadania','zadań')} do zrobienia`, zal?`<em>${zal} ${tdIle(zal,'zaległe','zaległe','zaległych')}</em>`:naj?`najbliższe: ${esc(dueLabel(naj.due).toLowerCase())}${naj.tm?' o '+naj.tm:''}`:''].filter(Boolean).join(' · ');
  const body=open.length?(tdSort==='due'?tdGrupy(open):open.sort(tdKolej.wl).map(tdRow).join(''))
    :`<div class="td-pusto"><span class="td-pik">${tdSvg(all.length?'<path d="m5 12.5 4.5 4.5L19 7.5"/>':TD_IK[L.e])}</span><p>${all.length?'Lista pusta. Możesz odpocząć.':'Wpisz pierwsze zadanie powyżej.'}</p></div>`;
  return `<div class="td-tabs" role="tablist" aria-label="Twoje listy">${tabs}<button type="button" class="td-tab nowa" data-td="nowa"><span class="td-ik">${tdSvg(TD_I.plus)}</span><span class="td-tn"><b>Nowa lista</b></span></button></div>
  <section class="td-karta" style="--lk:${tdKolor(L)}">
    <div class="td-glowa"><span class="td-kolo" style="--pr:${pr}" role="img" aria-label="Zrobione ${pr}%"><b>${pr}<small>%</small></b></span>
      <div class="td-gt"><h2>${esc(L.n)}</h2><p>${sub}</p></div>
      <div class="td-narz"><div class="seg" role="group" aria-label="Układ"><button type="button" data-td="uklad" data-v="due" aria-pressed="${tdSort==='due'}">Terminy</button><button type="button" data-td="uklad" data-v="wl" aria-pressed="${tdSort!=='due'}">Własna</button></div>
        ${L.k<0?'':`<button type="button" class="td-ib" data-td="edlista" aria-label="Edytuj listę" title="Nazwa, kolor, ikona">${tdSvg(TD_I.olowek)}</button>`}</div></div>
    ${L.k<0&&T.lists.length?`<div class="td-bez"><span>Te zadania nie mają swojej listy. Przenieś wszystkie do:</span>${tdLists().map(l=>`<button type="button" style="--lk:${tdKolor(l)}" data-td="przenies" data-l="${esc(l.id)}">${esc(l.n)}</button>`).join('')}</div>`:''}
    <form class="td-dodaj"><span class="td-dp" aria-hidden="true">${tdSvg(TD_I.plus)}</span><input name="t" placeholder="Dodaj zadanie, np. „projekt jutro 10:00 !”" aria-label="Nowe zadanie" autocomplete="off" maxlength="200">
      <button type="button" class="td-ib" data-td="kal" aria-label="Wybierz termin" title="Wybierz termin" aria-expanded="${tdTerO}">${tdSvg(TD_I.kal)}</button>
      <button type="submit">Dodaj</button></form>
    ${tdTerO&&tdTer?tdTerHtml():''}
    <div class="td-podg" aria-live="polite"></div>
    <div class="td-lista">${body}</div>
    ${done.length?`<div class="td-zrob"><button type="button" class="td-zt" data-td="zrobione" aria-expanded="${tdShowDone}">${tdSvg(TD_I.strzalka)}Zrobione <span>${done.length}</span></button>${tdShowDone?`<button type="button" class="td-lnk" data-td="czysc">Wyczyść zrobione</button>`:''}</div>${tdShowDone?`<div class="td-lista">${done.map(tdRow).join('')}</div>`:''}`:''}
  </section>`;
}
/* okienko terminu pod polem dodawania */
function tdTerHtml(){ const td=todayISO(), {due,tm}=tdTer;
  return `<div class="td-ter"><div class="tdd-chipy">${[[0,'Dziś'],[1,'Jutro'],[7,'Za tydzień']].map(([n,l])=>`<button type="button" class="tdd-chip" data-td="terd" data-v="${n}" aria-pressed="${due===isoAdd(td,n)}">${l}</button>`).join('')}<input type="date" class="tdd-pole" data-tdt="due" value="${esc(due)}" aria-label="Data"></div>
    <div class="tdd-chipy"><label class="td-cd"><input type="checkbox" class="sq" data-tdt="cd"${tm?'':' checked'}> Cały dzień</label>${tm?`<input type="time" class="tdd-pole" data-tdt="tm" value="${esc(tm)}" aria-label="Godzina">`:''}</div></div>`; }
/* podgląd tego, co strona zrozumiała z wpisanego tekstu */
function tdPodglad(){
  const f=$('.td-dodaj'), b=$('.td-podg'); if(!f||!b) return;
  const v=f.t.value.trim(); if(!v) tdBezTerminu=false;
  const c=tdCzytaj(v), {due,tm}=tdTer||c, H=[];
  if(due) H.push(`<span>${tdSvg(TD_I.kal)}${esc(tdKiedy(due,tm))}<button type="button" data-td="nietermin" aria-label="Usuń termin">✕</button></span>`);
  if(c.imp) H.push(`<span class="imp">${tdSvg(TD_I.gwiazda)}ważne</span>`);
  b.innerHTML=H.join('');
}

/* — szczegóły zadania — */
function tdDrawerHtml(t){
  const td=todayISO(), z=t.steps.filter(s=>s.d).length;
  const steps=t.steps.map((s,i)=>`<div class="tdd-step${s.d?' done':''}"><button type="button" class="td-ok sm" data-td="step" data-i="${i}" aria-pressed="${s.d}" aria-label="Krok zrobiony"></button>
    <input class="tdd-in tdd-stepin" data-i="${i}" value="${esc(s.t)}" aria-label="Krok ${i+1}" maxlength="200"><button type="button" class="tdd-x" data-td="delstep" data-i="${i}" aria-label="Usuń krok">✕</button></div>`).join('');
  const chip=(n,l)=>`<button type="button" class="tdd-chip" data-td="due" data-v="${n}" aria-pressed="${t.due===isoAdd(td,n)}">${l}</button>`;
  return `<div class="tdd-top"><button type="button" class="td-ok" data-td="done" aria-pressed="${t.done}" aria-label="Zrobione"></button><span>${t.done&&t.dn?'Zrobione '+new Date(t.dn).toLocaleDateString('pl-PL'):'Do zrobienia'}</span>
      <button type="button" class="td-star" data-td="imp" aria-pressed="${t.imp}" aria-label="Ważne" title="Ważne">${tdSvg(TD_I.gwiazda)}</button><button type="button" class="td-ib" data-td="close" aria-label="Zamknij">✕</button></div>
  <textarea class="tdd-title" rows="1" aria-label="Tytuł zadania" maxlength="200">${esc(t.t)}</textarea>
  <div class="tdd-sec"><h3>Kroki ${t.steps.length?`<span>${z}/${t.steps.length}</span>`:''}</h3>${t.steps.length?`<div class="tdd-pas"><i style="width:${z/t.steps.length*100}%"></i></div>`:''}
    ${steps}<form class="tdd-addstep"><span aria-hidden="true">${tdSvg(TD_I.plus)}</span><input class="tdd-in" name="s" placeholder="${t.steps.length?'Następny krok':'Podziel zadanie na kroki'}" aria-label="Nowy krok" autocomplete="off" maxlength="200"></form></div>
  <div class="tdd-sec"><h3>Termin ${t.due?`<span>${esc(tdKiedy(t.due,t.tm))}</span>`:''}</h3>
    <div class="tdd-chipy">${chip(0,'Dziś')}${chip(1,'Jutro')}${chip(7,'Za tydzień')}${t.due?'<button type="button" class="tdd-chip" data-td="nodue">Usuń termin</button>':''}</div>
    <input type="date" class="tdd-pole tdd-due" value="${esc(t.due)}" aria-label="Data">
    ${t.due?`<div class="tdd-godz"><label class="td-cd"><input type="checkbox" class="sq tdd-cd"${t.tm?'':' checked'}> Cały dzień</label>${t.tm?`<input type="time" class="tdd-pole tdd-tm" value="${esc(t.tm)}" aria-label="Godzina">`:''}</div>`:''}
    ${tgStanHtml(t)}
    <select class="tdd-pole tdd-rep" aria-label="Powtarzanie">${REPS.map(r=>`<option value="${r[0]}"${r[0]===t.rep?' selected':''}>${r[1]}</option>`).join('')}</select></div>
  ${T.lists.length?`<div class="tdd-sec"><h3>Lista</h3><div class="tdd-chipy">${tdLists().map(l=>`<button type="button" class="tdd-chip li" style="--lk:${tdKolor(l)}" data-td="dolisty" data-l="${esc(l.id)}" aria-pressed="${l.id===t.l}">${tdSvg(TD_IK[l.e])}${esc(l.n)}</button>`).join('')}</div></div>`:''}
  <div class="tdd-sec"><h3>Notatka</h3><textarea class="tdd-note" placeholder="Szczegóły, linki, numery sal…" aria-label="Notatka">${esc(t.note)}</textarea></div>
  <div class="tdd-foot"><span>Dodano ${new Date(t.c||Date.now()).toLocaleDateString('pl-PL')}</span><button type="button" class="td-lnk zle" data-td="del">${tdSvg(TD_I.kosz)}Usuń zadanie</button></div>`;
}
const tdWys = el => { el.style.height='auto'; el.style.height=el.scrollHeight+'px'; };
function tdDrawerRender(force){
  let dr=$('#tdDrawer'), sc=$('#tdScrim');
  const t=tdSel && T.tasks.find(x=>x.id===tdSel);
  if(!t || !$('#todoApp')){ dr&&dr.remove(); sc&&sc.remove(); tdSel=null; return; }
  let fresh=false;
  if(!dr){ sc=document.createElement('div'); sc.id='tdScrim'; sc.className='td-scrim'; document.body.appendChild(sc);
    dr=document.createElement('aside'); dr.id='tdDrawer'; dr.className='td-drawer'; dr.setAttribute('aria-label','Szczegóły zadania'); document.body.appendChild(dr); fresh=true; }
  const a=document.activeElement;
  if(!force && !fresh && dr.dataset.id===t.id && a && dr.contains(a) && a.matches('input:not([type=date]):not([type=checkbox]),textarea')) return;
  const st=dr.scrollTop, l=T.lists.find(x=>x.id===t.l)||TD_BEZ; dr.dataset.id=t.id; dr.style.setProperty('--lk',tdKolor(l)); dr.innerHTML=tdDrawerHtml(t); dr.scrollTop=fresh?0:st; tdWys(dr.querySelector('.tdd-title'));
}
function tdClose(){ const a=document.activeElement; if(a&&a.closest&&a.closest('#tdDrawer')) a.blur(); tdSel=null; tdRefresh(); }

/* — okienko listy: nazwa, kolor, ikona, usuwanie — */
let tdLe=null;
function tdLeRender(){
  let sc=$('#tdLeScrim'), md=$('#tdLeModal');
  if(!tdLe){ sc&&sc.remove(); md&&md.remove(); document.body.classList.remove('tr-lock'); return; }
  if(!md){ sc=document.createElement('div'); sc.id='tdLeScrim'; sc.className='tr-scrim'; md=document.createElement('div'); md.id='tdLeModal'; md.className='tr-modal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Lista');
    document.body.append(sc,md); document.body.classList.add('tr-lock'); }
  const ile=tdLe.id?T.tasks.filter(t=>t.l===tdLe.id).length:0;
  md.innerHTML=`<form class="tr-panel td-le" style="--lk:${TD_KOL[tdLe.k]}"><div class="tr-top"><h2>${tdLe.id?'Edytuj listę':'Nowa lista'}</h2><button type="button" class="tr-x" data-td="lex" aria-label="Zamknij">✕</button></div>
    <div class="td-len"><span class="td-ik">${tdSvg(TD_IK[tdLe.e])}</span><input name="n" value="${esc(tdLe.n)}" placeholder="Nazwa listy" aria-label="Nazwa listy" maxlength="60" autocomplete="off"></div>
    <div class="td-lek" role="group" aria-label="Kolor">${TD_KOL.map((c,i)=>`<button type="button" style="--lk:${c}" data-td="lek" data-v="${i}" aria-pressed="${i===tdLe.k}" aria-label="Kolor ${i+1}"></button>`).join('')}</div>
    <div class="td-lei" role="group" aria-label="Ikona">${Object.keys(TD_IK).filter(k=>k!=='bez').map(k=>`<button type="button" data-td="lei" data-v="${k}" aria-pressed="${k===tdLe.e}" aria-label="Ikona: ${k}">${tdSvg(TD_IK[k])}</button>`).join('')}</div>
    <div class="tr-foot">${tdLe.id?`<button type="button" class="td-lnk zle" data-td="ledel">${tdSvg(TD_I.kosz)}<span>Usuń listę</span></button>`:''}<span class="tr-err" data-ile="${ile}"></span><button type="submit" class="tr-save">${tdLe.id?'Zapisz':'Utwórz'}</button></div></form>`;
}
function tdLeOtworz(l){ tdLe=l?{...l}:{id:'', n:'', k:T.lists.length%TD_KOL.length, e:'lista'}; tdLeRender(); const i=$('#tdLeModal input'); if(i&&!l) i.focus(); }
function tdLeZamknij(){ tdLe=null; tdLeRender(); }

function tdRefresh(){
  const app=$('#todoApp');
  if(app){
    const f=$('.td-dodaj'), a=document.activeElement, w=f?{t:f.t.value, foc:a===f.t}:null, tx=$('.td-tabs')?$('.td-tabs').scrollLeft:0;
    app.innerHTML=tdApp();
    const g=$('.td-dodaj'); if(w&&g){ g.t.value=w.t; tdPodglad(); if(w.foc) g.t.focus(); }
    if($('.td-tabs')) $('.td-tabs').scrollLeft=tx;
    if($('#tdSync')) $('#tdSync').textContent=syncText();
  }
  tdDrawerRender();
}
function pTodo(){ return `<h1>To-<span class="acc">Do</span></h1><div class="td" id="todoApp">${tdApp()}</div><p class="sync" id="tdSync"></p>`; }

/* — zdarzenia — */
document.addEventListener('click', e=>{
  if(!e.target.closest) return;
  if(e.target.closest('#tdScrim')) return tdClose();
  if(e.target.id==='tdLeModal') return tdLeZamknij();
  const b=e.target.closest('[data-td]'); if(!b) return;
  const id=(b.closest('[data-id]')||{dataset:{}}).dataset.id, t=T.tasks.find(x=>x.id===id), i=+b.dataset.i;
  switch(b.dataset.td){
    case 'lista': tdView=b.dataset.l; store.set('tdView',tdView); tdRefresh(); { const n=$('.td-tab[aria-selected="true"]'); n&&n.scrollIntoView({block:'nearest',inline:'nearest'}); } break;
    case 'nowa': tdLeOtworz(null); break;
    case 'start': { const [n,ik,k]=TD_START[i]; tdNowaLista(n,k,ik); break; }
    case 'edlista': tdLeOtworz(tdLista()); break;
    case 'lex': tdLeZamknij(); break;
    case 'lek': case 'lei': { const pole=b.dataset.td==='lek'?'k':'e', y=$('#tdLeModal').scrollTop; tdLe.n=$('#tdLeModal input').value; tdLe[pole]=pole==='k'?+b.dataset.v:b.dataset.v; tdLeRender(); $('#tdLeModal').scrollTop=y; break; }
    case 'ledel': { const ile=+b.parentNode.querySelector('.tr-err').dataset.ile;
      if(!b.dataset.pewne){ b.dataset.pewne='1'; b.querySelector('span').textContent=ile?`Na pewno? Zniknie też ${ile} ${tdIle(ile,'zadanie','zadania','zadań')}`:'Na pewno?'; return; }
      const l=tdLe.id; tdLeZamknij(); tdDelList(l); break; }
    case 'uklad': tdSort=b.dataset.v; store.set('tdUklad',tdSort); tdRefresh(); break;
    case 'przenies': { const c=b.dataset.l, L=tdZ('zadania'); tdView=c; store.set('tdView',c); T.tasks=T.tasks.map(x=>L.includes(x)?{...x,l:c}:x); saveTodo(); tdRefresh(); L.forEach(x=>cloud(db=>db.collection('todo').doc(x.id).update({l:c}))); break; }
    case 'kal': { tdTerO=!tdTerO; if(tdTerO&&!tdTer){ const c=tdCzytaj($('.td-dodaj').t.value); tdTer={due:c.due||todayISO(), tm:c.tm}; } tdRefresh(); break; }
    case 'terd': tdTer={...tdTer, due:isoAdd(todayISO(),+b.dataset.v)}; tdRefresh(); break;
    case 'nietermin': { if(tdTer){ tdTer=null; tdTerO=false; } tdBezTerminu=true; tdRefresh(); $('.td-dodaj').t.focus(); break; }
    case 'zrobione': tdShowDone=!tdShowDone; store.set('tdDone',tdShowDone?'1':'0'); tdRefresh(); break;
    case 'czysc': { const L=tdZ(tdLista().id).filter(x=>x.done).map(x=>x.id); tdUsun(L,`Usunięto ${L.length} ${tdIle(L.length,'zrobione zadanie','zrobione zadania','zrobionych zadań')}`); break; }
    case 'cofnij': { const f=tdCofnij; tdCofnij=null; clearTimeout(tdDymT); $('#tdDymek').remove(); f&&f(); break; }
    case 'done': tdOdhacz(id,b); break;
    case 'imp': if(t) tdSet(id,{imp:!t.imp}); break;
    case 'open': if(t){ tdSel=id; tdRefresh(); } break;
    case 'close': tdClose(); break;
    case 'due': if(t) tdSet(id,{due:isoAdd(todayISO(),+b.dataset.v)}); break;
    case 'nodue': if(t) tdSet(id,{due:'',rep:'',tm:''}); break;
    case 'dolisty': if(t) tdSet(id,{l:b.dataset.l}); break;
    case 'step': if(t) tdSet(id,{steps:t.steps.map((s,j)=>j===i?{...s,d:!s.d}:s)}); break;
    case 'delstep': if(t) tdSet(id,{steps:t.steps.filter((s,j)=>j!==i)}); break;
    case 'del': if(t) tdUsun([id],'Usunięto zadanie'); break;
  }
});
document.addEventListener('submit', e=>{
  const f=e.target;
  if(f.matches('.td-dodaj')){ e.preventDefault(); const c=tdCzytaj(f.t.value), L=tdLista(); if(!c.t||!L) return; if(tdTer) Object.assign(c,tdTer);
    f.t.value=''; tdBezTerminu=false; tdTer=null; tdTerO=false; f.t.focus(); return tdAdd(c, L.id); }
  if(f.matches('.td-le')){ e.preventDefault(); const n=f.n.value.trim(); if(!n) return f.n.focus(); const l={...tdLe,n}; tdLeZamknij(); if(l.id) tdListaZapisz(l); else tdNowaLista(n,l.k,l.e); return; }
  if(f.matches('.tdd-addstep')){ e.preventDefault(); const v=f.s.value.trim(), t=T.tasks.find(x=>x.id===tdSel); if(!v||!t) return;
    f.s.value=''; f.s.blur(); tdSet(t.id,{steps:[...t.steps,{t:v,d:false}]}); const ni=$('.tdd-addstep input'); ni&&ni.focus(); }
});
document.addEventListener('change', e=>{
  const el=e.target;
  if(el.dataset.tdt){ const k=el.dataset.tdt; if(!tdTer) return;
    if(k==='cd') tdTer={...tdTer, tm:el.checked?'':tdGodz()}; else if(el.value) tdTer={...tdTer,[k]:el.value}; else if(k==='tm') tdTer={...tdTer,tm:''};
    if(k==='tm'&&el.value) return tdPodglad();   /* w trakcie wpisywania godziny pole musi zostać */
    tdRefresh(); if(k==='cd'&&tdTer.tm) $('[data-tdt="tm"]').focus(); return; }
  const dr=el.closest('#tdDrawer'); if(!dr) return;
  const id=dr.dataset.id, t=T.tasks.find(x=>x.id===id); if(!t) return;
  if(el.matches('.tdd-title')){ const v=el.value.replace(/\s+/g,' ').trim(); if(v&&v!==t.t) tdSet(id,{t:v}); else el.value=t.t; return; }
  if(el.matches('.tdd-stepin')){ const i=+el.dataset.i, v=el.value.trim();
    tdSet(id,{steps:v?t.steps.map((s,j)=>j===i?{...s,t:v}:s):t.steps.filter((s,j)=>j!==i)}); return; }
  if(el.matches('.tdd-due')) return tdSet(id,{due:el.value||'', ...(el.value?{}:{rep:'',tm:''})});
  if(el.matches('.tdd-cd')){ tdSet(id,{tm:el.checked?'':tdGodz()}); const g=$('.tdd-tm'); g&&g.focus(); return; }
  if(el.matches('.tdd-tm')){ tdSet(id,{tm:el.value||''}); const h=el.closest('.tdd-sec').querySelector('h3 span'); if(h) h.textContent=tdKiedy(t.due,el.value); return; }
  if(el.matches('.tdd-rep')) return tdSet(id,{rep:el.value});
  if(el.matches('.tdd-note')){ clearTimeout(tdNoteTimer); if(el.value!==t.note) tdSet(id,{note:el.value}); }
});
document.addEventListener('input', e=>{
  const el=e.target;
  if(el.matches('.td-dodaj [name=t]')) return tdPodglad();
  if(el.matches('.tdd-title')) return tdWys(el);
  if(!el.matches('.tdd-note')) return;
  const id=el.closest('#tdDrawer').dataset.id; clearTimeout(tdNoteTimer);
  tdNoteTimer=setTimeout(()=>{ const t=T.tasks.find(x=>x.id===id); if(t && el.isConnected && el.value!==t.note) tdSet(id,{note:el.value}); },900);
});
document.addEventListener('keydown', e=>{
  if(e.key==='Enter' && e.target.matches('.tdd-title, .tdd-stepin')){ e.preventDefault(); e.target.blur(); }
  if(e.key==='Escape'){ if(tdLe) tdLeZamknij(); else if(tdSel) tdClose(); }
});
/* przeciąganie (komputer): zadanie między zadania = kolejność, na zakładkę = zmiana listy; zakładka na zakładkę = kolejność list */
let tdDr=null;
const tdDrCzysc = () => document.querySelectorAll('.td-nad,.td-pod,.td-cel').forEach(x=>x.classList.remove('td-nad','td-pod','td-cel'));
document.addEventListener('dragstart', e=>{ const r=e.target.closest&&e.target.closest('.td-row,.td-tab'); if(!r) return;
  tdDr=r.matches('.td-row')?{t:r.dataset.id}:{l:r.dataset.l}; e.dataTransfer.effectAllowed='move'; e.dataTransfer.setData('text/plain',''); setTimeout(()=>r.classList.add('ciag'),0); });
document.addEventListener('dragend', ()=>{ tdDr=null; tdDrCzysc(); document.querySelectorAll('.ciag').forEach(x=>x.classList.remove('ciag')); });
document.addEventListener('dragover', e=>{ if(!tdDr) return; tdDrCzysc();
  const c=e.target.closest('.td-tab[data-l]'), r=tdDr.t&&e.target.closest('.td-row:not(.done)');
  if(c&&c.dataset.l!=='zadania'){ e.preventDefault(); if(tdDr.t) c.classList.add('td-cel'); else { const b=c.getBoundingClientRect(); c.classList.add(e.clientX<b.left+b.width/2?'td-nad':'td-pod'); } }
  else if(r&&r.dataset.id!==tdDr.t){ e.preventDefault(); const b=r.getBoundingClientRect(); r.classList.add(e.clientY<b.top+b.height/2?'td-nad':'td-pod'); } });
document.addEventListener('drop', e=>{ if(!tdDr) return; const c=e.target.closest('.td-tab[data-l]'), r=e.target.closest('.td-row:not(.done)'), D=tdDr;
  if(c&&c.dataset.l!=='zadania'){ e.preventDefault();
    if(D.t) return tdSet(D.t,{l:c.dataset.l});
    if(c.dataset.l===D.l) return; const L=tdLists().filter(l=>l.id!==D.l), i=L.findIndex(l=>l.id===c.dataset.l)+(c.classList.contains('td-pod')?1:0); L.splice(i,0,T.lists.find(l=>l.id===D.l));
    T.lists=L.map((l,o)=>({...l,o})); saveTodo(); tdRefresh(); T.lists.forEach(l=>cloud(db=>db.collection('todoListy').doc(l.id).set(tdLDoc(l)))); return; }
  if(D.t&&r&&r.dataset.id!==D.t){ e.preventDefault();
    const L=tdZ(tdLista().id).filter(t=>!t.done&&t.id!==D.t).sort(tdKolej[tdSort]||tdKolej.due), cel=T.tasks.find(t=>t.id===r.dataset.id);
    if(tdSort==='due'){ const t=T.tasks.find(x=>x.id===D.t); if(t&&t.due!==cel.due) return tdSet(D.t,{due:cel.due,...(cel.due?{}:{tm:'',rep:''})}); }   /* w układzie terminów: upuszczenie przy innym dniu zmienia termin */
    const i=L.indexOf(cel)+(r.classList.contains('td-pod')?1:0); L.splice(i,0,T.tasks.find(t=>t.id===D.t));
    const g=L[i-1], d=L[i+1], p=g&&d&&tdP(g)<tdP(d)?(tdP(g)+tdP(d))/2:g?tdP(g)+1:tdP(d)-1; tdSet(D.t,{p}); } });
const refreshAll = () => { typeof sbSyncRefresh==='function' && sbSyncRefresh(); refreshWot(); tdRefresh(); ntRefresh(); gymRefresh(); planRefresh(); pxRefresh(); trRefresh(); mxRefresh(); dkRefresh(); typeof subRefresh==='function' && subRefresh(); typeof bkRefresh==='function' && bkRefresh(); typeof finRefresh==='function' && finRefresh(); typeof cvRefresh==='function' && cvRefresh(); };
