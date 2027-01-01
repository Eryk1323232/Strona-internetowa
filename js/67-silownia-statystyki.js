/* ════════════════════════════════════════════════════════════════
   SIŁOWNIA → STATYSTYKI: serie na partię, objętość, progres, kalendarz treningów
   Wszystko liczy się w przeglądarce z zapisanych treningów (TR, js/07) i nic z tego nie idzie do Arkusza;
   wynik jest pamiętany (sstDane), dopóki treningi się nie zmienią.
   Seria = wpisane powtórzenia. Objętość = ciężar × powtórzenia. Tydzień od poniedziałku.
   Partia ćwiczenia: odgadnięta z nazwy (SST_REG) albo wybrana ręcznie (SST_M {klucz nazwy: partia}, store 'cwPartie', chmura cfg/cwPartie).
   Brak progresu: od rekordu szac. 1RM (pgDane, js/28) minęło co najmniej SST_STOI dni i SST_SESJE treningów z tym ćwiczeniem.
   ════════════════════════════════════════════════════════════════ */
const SST_P = ['Klatka','Plecy','Barki','Biceps','Triceps','Przedramiona','Czworogłowe','Dwugłowe uda','Pośladki','Łydki','Brzuch','Inne'];
const SST_REG = [   /* pierwsze pasujące wygrywa; nazwy bez polskich znaków (szK) */
  ['Łydki',/lydk|wspieci/], ['Brzuch',/brzuch|plank|deska|allah|skretosk|unoszenie nog|crunch|ab wheel|spiecia/], ['Przedramiona',/przedrami|nadgarst|obracanie hantl/],
  ['Triceps',/triceps|francusk|prostowanie (re|ra)|pushdown|dipy|skull/], ['Dwugłowe uda',/\brdl\b|rumunsk|uginanie nog|nordic|prostych nogach|good ?morning|dzien dobry/],
  ['Pośladki',/hip ?thrust|poslad|glute|odwodzen|kickback/], ['Czworogłowe',/siad|squat|suwnic|prostowanie nog|wykrok|zakrok|bulgar|hack|leg press|wypychanie nog/],
  ['Biceps',/biceps|uginanie|curl|modlitewn|mlotk/], ['Barki',/bark|wznosy|ohp|zolniersk|nad glow|face ?pull|arnold/],
  ['Plecy',/martwy|wiosl|sciagan|podciag|wyciag gorn|szrug|shrug|prostownik|row\b|drazk|pull/], ['Klatka',/lawk|lawce|wycisk|klat|rozpiet|butterfly|pompk|bench|krzyzow|brama/]];
const SST_STOI = 28, SST_SESJE = 4, SST_TYG = 12;
const sstCzytaj = j => { try{ const v=JSON.parse(j||'{}'); return v&&typeof v==='object'&&!Array.isArray(v)?v:{}; }catch(e){ return {}; } };
let SST_M = sstCzytaj(store.get('cwPartie','{}')), sstTyg=0, sstDzien='', sstPam=null;   /* sstTyg: 0 = bieżący tydzień, 1 = poprzedni… */
function sstZChmury(j){ SST_M=sstCzytaj(j); store.set('cwPartie',JSON.stringify(SST_M)); sstPam=null; sstRefresh(); }
const sstPartia = n => { const k=trKey(n); if(SST_P.includes(SST_M[k])) return SST_M[k]; const t=szK(n); return (SST_REG.find(([,r])=>r.test(t))||['Inne'])[0]; };
const sstPon = iso => { const d=new Date(iso+'T12:00'); return isoAdd(iso, -((d.getDay()+6)%7)); };
const sstIle = (n,a,b,c) => `${n} ${finIleL(n,a,b,c)}`;

function sstDane(){
  const td=todayISO(); if(sstPam&&sstPam.TR===TR&&sstPam.td===td) return sstPam;
  const dni=new Map(), cw=new Map();
  TR.forEach(t=>{ if(!/^\d{4}-\d{2}-\d{2}$/.test(t.d)) return; let D=null;
    t.ex.forEach(e=>{ const S=e.sets.filter(s=>s.r>0); if(!S.length||!e.n.trim()) return;
      if(!D){ D=dni.get(t.d)||{s:0,v:0,p:{},n:[]}; dni.set(t.d,D); if(!D.n.includes(t.dn||'Trening')) D.n.push(t.dn||'Trening'); }
      const p=sstPartia(e.n), v=S.reduce((a,s)=>a+s.w*s.r,0); D.s+=S.length; D.v+=v; D.p[p]=(D.p[p]||0)+S.length; cw.set(trKey(e.n),e.n.trim()); }); });
  return sstPam={TR, td, dni, cw};
}
/* suma od dnia (włącznie) przez ile dni */
function sstSuma(od, ile=7){ const {dni}=sstDane(), do_=isoAdd(od,ile), W={s:0,v:0,t:0,p:{}};
  dni.forEach((D,d)=>{ if(d<od||d>=do_) return; W.s+=D.s; W.v+=D.v; W.t++; Object.entries(D.p).forEach(([p,n])=>{ W.p[p]=(W.p[p]||0)+n; }); }); return W; }
const sstProc = (a,b) => Math.abs(a-b)<b*.005?'tyle samo co':`${a>=b?'+':'−'}${fmt(Math.abs(a-b)/b*100,0)}% niż`;
const sstKg = v => v>=10000?fmt(v/1000,1)+' t':fmt(v,0)+' kg';

function sstHtml(){
  const {dni,cw}=sstDane(), td=todayISO();
  if(!dni.size) return `<div class="nt-blank"><p>Statystyki pojawią się po pierwszym zapisanym treningu.</p></div>`;
  const pierw=[...dni.keys()].sort()[0], biez=sstPon(td), mx=Math.max(0,Math.round((new Date(biez)-new Date(sstPon(pierw)))/6048e5)); sstTyg=Math.min(Math.max(0,sstTyg),mx);
  const pn=isoAdd(biez,-7*sstTyg), W=sstSuma(pn), trwa=!sstTyg, dz=trwa?Math.round((new Date(td)-new Date(biez))/864e5)+1:7, P=sstSuma(isoAdd(pn,-7),dz);
  const ileT=Math.min(4,mx-sstTyg), sr4=ileT>0?sstSuma(isoAdd(pn,-7*ileT),7*ileT):null, sr=p=>sr4?(sr4.p[p]||0)/ileT:0;
  const por=(a,b)=>b?`${sstProc(a,b)} ${trwa&&dz<7?'tydzień temu o tej porze':'tydzień wcześniej'}`:'tydzień wcześniej nic nie było';
  const kaf=(n,v,o)=>`<div class="cell"><span class="label">${n}</span><span class="big">${v}</span><p>${o}</p></div>`;
  const nawig=`<div class="sst-nav"><button type="button" class="uk-ik" data-sstt="1" aria-label="Poprzedni tydzień"${sstTyg>=mx?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><b>${trwa?'Ten tydzień':sstTyg===1?'Poprzedni tydzień':'Tydzień'}<small>${dPL(pn).slice(0,5)} – ${dPL(isoAdd(pn,6)).slice(0,sstTyg?10:5)}</small></b><button type="button" class="uk-ik" data-sstt="-1" aria-label="Następny tydzień"${trwa?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div>`;
  /* serie na partię */
  const L=SST_P.filter(p=>W.p[p]||sr(p)>0), mxS=Math.max(1,...L.map(p=>Math.max(W.p[p]||0,sr(p))));
  const partie=`<section class="sst-k"><h3>Serie na partię</h3>${L.map(p=>{ const n=W.p[p]||0, s=sr(p); return `<div class="sst-p"><span>${p}</span><i><u style="width:${n/mxS*100}%"></u>${s?`<em style="left:${Math.min(99.5,s/mxS*100)}%"></em>`:''}</i><b>${n}</b><small>${s?'śr. '+fmt(s,Number.isInteger(s)?0:1):''}</small></div>`; }).join('')||'<p class="sst-o">W tym tygodniu nie było treningu.</p>'}${sr4?`<p class="sst-o">Kreska i „śr.” to średnia z ${ileT===1?'poprzedniego tygodnia':`${ileT} poprzednich tygodni`}. Każda seria liczy się do jednej, głównej partii.</p>`:''}</section>`;
  /* objętość w kolejnych tygodniach */
  const T=Array.from({length:Math.min(SST_TYG,mx+1)},(_,i)=>{ const d=isoAdd(biez,-7*i); return {i, d, ...sstSuma(d)}; }).reverse(), mxV=Math.max(1,...T.map(x=>x.v));
  const obj=`<section class="sst-k"><h3>Objętość w tygodniach</h3><div class="sst-w">${T.map(x=>`<button type="button" data-ssti="${x.i}" aria-pressed="${x.i===sstTyg}" title="${dPL(x.d)}: ${sstKg(x.v)}, ${sstIle(x.s,'seria','serie','serii')}" aria-label="Tydzień od ${dPL(x.d)}: ${sstKg(x.v)}"><em>${x.v?fmt(x.v/1000,1):''}</em><i style="height:${x.v?Math.max(3,x.v/mxV*100):0}%"></i><small>${dPL(x.d).slice(0,5)}</small></button>`).join('')}</div><p class="sst-o">W tonach (ciężar × powtórzenia). Kliknij słupek, żeby zobaczyć tamten tydzień.</p></section>`;
  return `${nawig}<div class="grid g4 sum-strip">${kaf('Serie',W.s,por(W.s,P.s))}${kaf('Objętość',sstKg(W.v),por(W.v,P.v))}${kaf('Treningi',W.t,sr4?`średnio ${fmt(sr4.t/ileT,sr4.t%ileT?1:0)} na tydzień`:'pierwszy tydzień')}${kaf('Najwięcej serii',L.length&&W.s?'<em class="sst-naj">'+esc([...L].sort((a,b)=>(W.p[b]||0)-(W.p[a]||0))[0])+'</em>':'—',W.s?`${Math.round(Math.max(...L.map(p=>W.p[p]||0))/W.s*100)}% wszystkich serii`:'brak treningów')}</div>
    <div class="sst-dwa">${partie}${obj}</div>${sstKal(dni,td)}${sstProgres(td)}
    <details class="pg-rek" id="sstPart"><summary>Partie ćwiczeń (${cw.size})</summary><p class="pg-note">Partię strona zgaduje z nazwy. Popraw, jeśli któraś jest zła.</p><div class="sst-cw">${[...cw.values()].sort((a,b)=>a.localeCompare(b,'pl')).map(n=>`<label><span>${esc(n)}</span><select data-sstp="${esc(trKey(n))}">${SST_P.map(p=>`<option${p===sstPartia(n)?' selected':''}>${p}</option>`).join('')}</select></label>`).join('')}</div></details>`;
}
/* kalendarz: kolumna = tydzień, intensywność = objętość dnia na tle Twoich treningów */
function sstKal(dni, td){
  const ile=26, biez=sstPon(td), od=isoAdd(biez,-7*(ile-1)), V=[...dni].filter(([d])=>d>=od).map(([,D])=>D.v||D.s).sort((a,b)=>a-b), st=v=>{ if(!V.length) return 1; const r=V.filter(x=>x<=v).length/V.length; return r>.75?4:r>.5?3:r>.25?2:1; };
  let k='', m='', ost=''; for(let t=0;t<ile;t++){ const pn=isoAdd(od,7*t), ms=pn.slice(5,7); m+=`<span>${ms!==ost&&+pn.slice(8)<=7?new Date(pn+'T12:00').toLocaleDateString('pl-PL',{month:'short'}):''}</span>`; if(+pn.slice(8)<=7) ost=ms;
    for(let i=0;i<7;i++){ const d=isoAdd(pn,i), D=dni.get(d); k+=d>td?'<i class="x"></i>':D?`<button type="button" class="s${st(D.v||D.s)}" data-sstd="${d}" aria-pressed="${d===sstDzien}" aria-label="${dPL(d)}: ${sstIle(D.s,'seria','serie','serii')}"></button>`:`<i${d===td?' class="dz"':''}></i>`; } }
  const D=dni.get(sstDzien), n=[...dni.keys()].filter(d=>d>=od).length;
  return `<section class="sst-k"><h3>Kalendarz treningów</h3><div class="sst-kal"><div class="sst-m">${m}</div><div class="sst-d">${k}</div></div>
    <div class="sst-leg"><span>${D?`<b>${dPL(sstDzien)}</b> ${esc(D.n.join(', '))}: ${sstIle(D.s,'seria','serie','serii')}, ${sstKg(D.v)}`:`${sstIle(n,'dzień','dni','dni')} z treningiem w pół roku. Kliknij dzień, żeby zobaczyć szczegóły.`}</span><span aria-hidden="true">lżej <i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i> ciężej</span></div></section>`;
}
/* progres w ćwiczeniach robionych w ostatnich 6 tygodniach */
function sstProgres(td){
  const dn=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5), waga=gW().filter(w=>w.d<=td).pop();
  const L=[...pgDane().values()].filter(x=>x.ses.length>=3&&dn(x.ses[x.ses.length-1].d,td)<=42).map(x=>{ const S=x.ses, teraz=S[S.length-1], od=isoAdd(teraz.d,-56), baza=S.find(s=>s.d>=od)||S[0], poRek=S.filter(s=>s.d>x.pr.d).length, odRek=dn(x.pr.d,td);
    return {n:x.n, e:teraz.e1, pr:x.pr, zm:baza===teraz?0:(teraz.e1-baza.e1)/baza.e1*100, odRek, poRek, stoi:odRek>=SST_STOI&&poRek>=SST_SESJE}; }).sort((a,b)=>b.stoi-a.stoi||(a.stoi?b.odRek-a.odRek:b.zm-a.zm));
  if(!L.length) return `<section class="sst-k"><h3>Progres w ćwiczeniach</h3><p class="sst-o">Potrzebne są co najmniej 3 treningi z tym samym ćwiczeniem w ostatnich tygodniach.</p></section>`;
  const st=L.filter(x=>x.stoi).length;
  return `<section class="sst-k"><h3>Progres w ćwiczeniach</h3><p class="sst-o">${st?`Bez nowego rekordu od co najmniej ${SST_STOI/7} tygodni: <b>${st}</b>. Są na górze listy.`:`Żadne ćwiczenie nie stoi w miejscu dłużej niż ${SST_STOI/7} tygodnie.`}</p>
    <div class="tbl-wrap"><table class="sst-t"><thead><tr><th>Ćwiczenie</th><th class="n">Szac. 1RM</th><th class="n">8 tygodni</th>${waga?'<th class="n">× masy ciała</th>':''}<th class="n">Rekord</th></tr></thead><tbody>${L.map(x=>`<tr><td><button type="button" class="pg-go" data-pg="${esc(x.n)}">${esc(x.n)}</button>${x.stoi?' <span class="sst-stoi">stoi</span>':''}</td><td class="n"><b>${fmt(x.e,1)} kg</b></td><td class="n ${x.zm>0.5?'pg-up':x.zm<-0.5?'pg-down':''}">${x.zm>0?'+':x.zm<0?'−':''}${fmt(Math.abs(x.zm),1)}%</td>${waga?`<td class="n">${fmt(x.e/waga.v,2)}</td>`:''}<td class="n">${x.odRek<7?'w tym tygodniu':`${sstIle(Math.floor(x.odRek/7),'tydzień','tygodnie','tygodni')} temu`}</td></tr>`).join('')}</tbody></table></div></section>`;
}
function sstRefresh(){ const b=$('#gymSt'); if(!b||b.contains(document.activeElement)&&document.activeElement.matches('select')) return; const o=$('#sstPart'), op=o&&o.open, k=b.querySelector('.sst-kal'), x=k?k.scrollLeft:1e5; b.innerHTML=sstHtml(); if(op) $('#sstPart').open=true; sstPrzewin(x); }
/* na telefonie kalendarz od razu na bieżącym tygodniu */
function sstPrzewin(x=1e5){ const k=$('#gymSt .sst-kal'); if(k) k.scrollLeft=x; }
new MutationObserver(()=>{ const k=$('#gymSt .sst-kal'); if(k&&!k.dataset.ok){ k.dataset.ok=1; if(!k.scrollLeft) k.scrollLeft=1e5; } }).observe($('#page'),{childList:true});
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('#gymSt [data-sstt],#gymSt [data-ssti],#gymSt [data-sstd]'); if(!b) return; const d=b.dataset;
  if(d.sstt) sstTyg+=+d.sstt; else if(d.ssti!==undefined) sstTyg=+d.ssti; else sstDzien=sstDzien===d.sstd?'':d.sstd;
  b.blur(); sstRefresh(); });
document.addEventListener('change', e=>{ const k=e.target.dataset&&e.target.dataset.sstp; if(!k) return; SST_M={...SST_M,[k]:e.target.value}; const j=JSON.stringify(SST_M); store.set('cwPartie',j); cloud(db=>db.collection('cfg').doc('cwPartie').set({j})); sstPam=null; e.target.blur(); sstRefresh(); });
