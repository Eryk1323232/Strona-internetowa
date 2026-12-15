/* ════════════════════════════════════════════════════════════════════════
   PIENIĄDZE → okienko „Finanse” (ładuje się po js/16-pieniadze.js, przed routerem)
   ════════════════════════════════════════════════════════════════════════
   Dwa konta: 'glowne' (Konto główne) i 'oszcz' (Oszczędnościowe).

   FIN.cfg  – ustawienia (chmura: kolekcja „finCfg”, dokument „cfg”)
     od   „stan na dzień” — od tej daty liczą się wszystkie operacje
     sg   saldo konta głównego w dniu „od”       so  saldo oszczędnościowego w dniu „od”
     zak  wliczaj Zakłady (wpłata u bukmachera = wydatek, wypłata = wpływ na koncie głównym)
     sub  wliczaj Subskrypcje (każda płatność = wydatek z konta głównego, także te zaplanowane)
   FIN.ops  – operacje wpisane ręcznie (chmura: kolekcja „finOps”)
     t  'wyd' wydatek · 'wpl' wpływ · 'prz' przelew między kontami
     k  konto (przy przelewie — konto, z którego idą pieniądze; trafiają na drugie)
     d  data   a  kwota (dodatnia)   kat  kategoria   n  opis   c  kolejność dodania
   FIN.stale – stałe wpływy i opłaty co miesiąc (chmura: kolekcja „finStale”), np. stypendium, akademik
     n nazwa  t 'wpl' wpływ / 'wyd' opłata  a kwota  dz dzień miesiąca (31 → ostatni dzień krótszych miesięcy)
     k konto  kat kategoria  od pierwszy miesiąc (data)  do ostatni dzień obowiązywania ('' = bez końca)
     Zmiana kwoty zmienia też minione miesiące — gdy stawka się zmienia, ustaw „do” starej pozycji i dodaj nową.
   finAuto()  – operacje dopisywane automatycznie ze stałych, Zakładów i Subskrypcji (tylko do odczytu).
   finCalc()  – salda, „zostaje do końca miesiąca”, średnie dzienne/tygodniowe/miesięczne.
   Przelew między kontami: przycisk „Przelej” na kafelku konta (szybkie kwoty FIN_SZYBKIE, „Całość”, inna kwota, „Cofnij”).
   SKARBONKA — wydzielona część konta oszczędnościowego (nie jest osobnym kontem w banku):
     op.sk = +1 pieniądze trafiają do skarbonki, −1 wychodzą ze skarbonki, 0 — nie dotyczy.
     • przelew główne → oszczędn. z zaznaczonym „do skarbonki” (sk +1)
     • przelew oszczędn. → główne z zaznaczonym „ze skarbonki” (sk −1)
     • t 'skb' — przełożenie wewnątrz oszczędnościowego (wolne ↔ skarbonka), saldo konta się nie zmienia
     F.skarb = cfg.ss (stan skarbonki w dniu „od”) + suma sk×a;  F.wolne = oszczędn. − skarbonka.
     „Razem” i karta Pieniędzy liczą główne + WOLNE oszczędności (skarbonka osobno).
     cfg.skCele — lista celów [{id, n nazwa, k kwota}] w kolejności ważności. Skarbonka jest jedna: pieniądze zapełniają
     cele po kolei (finSkCele: pierwszy cel do pełna, nadwyżka idzie na następny). W Arkuszu lista leci jako tekst JSON.
     (Dawne pola skCel / skNa — jeden cel — są zamieniane na pierwszą pozycję listy.)
   Kategorie: FIN_KAT_WYD (wydatki) i FIN_KAT_WPL (wpływy) niżej.
   Strona główna: widżet „Szybki wydatek” (widgetFin) — wpis trafia do FIN.ops, czyli prosto do Finansów.
   Operacje z przyszłą datą = zaplanowane: nie zmieniają salda dziś, ale liczą się w „zostaje”.
   ════════════════════════════════════════════════════════════════════════ */

const FIN_KONTA = {glowne:'Konto główne', oszcz:'Oszczędnościowe'};
const FIN_KR = {glowne:'Główne', oszcz:'Oszczędn.'};
const FIN_TYP = {wyd:'Wydatek', wpl:'Wpływ', prz:'Przelew', skb:'Skarbonka', wyr:'Wyrównanie'};
const FIN_KAT_WYD = ['Jedzenie','Transport','Mieszkanie','Studia','Zakupy','Rozrywka','Inne'];   /* kategorie wydatków — dopisz/usuń tutaj */
const FIN_KAT_WPL = ['Stypendium','Praca','Od rodziców','Inne'];
/* lista <option> kategorii dla rodzaju operacji; nietypowa kategoria ze starszego wpisu zostaje na liście */
const finKatOpts = (t, cur='') => { const L=t==='wpl'?FIN_KAT_WPL:FIN_KAT_WYD; return (cur&&!L.includes(cur)?[cur,...L]:L).map(x=>`<option value="${esc(x)}"${x===cur?' selected':''}>${esc(x)}</option>`).join(''); };
const FIN_OKRES = {d:['Dziennie','dzień',1], t:['Tygodniowo','tydzień',7], m:['Miesięcznie','miesiąc',30]};   /* [2] używane tylko dla d/t — miesiąc liczy finAvg z pełnych miesięcy */
const finIso = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const finR = v => Math.round((+v||0)*100)/100;
function finCeleNorm(v){ let L=v.skCele; if(typeof L==='string'){ try{ L=JSON.parse(L); }catch(e){ L=null; } }
  if(!Array.isArray(L)) L=finR(v.skCel)>0?[{id:'c1', n:v.skNa, k:v.skCel}]:[];   /* stary pojedynczy cel */
  return L.filter(c=>c&&finR(c.k)>0).slice(0,12).map((c,i)=>({id:String(c.id||'c'+(i+1)), n:String(c.n||'').slice(0,40), k:finR(c.k), l:finLink(c.l)})); }
/* link przy celu (np. do produktu w sklepie): tylko http(s) */
const finLink = v => { const t=String(v||'').trim(); if(!t) return ''; const u=/^https?:\/\//i.test(t)?t:'https://'+t; try{ const x=new URL(u); return /^https?:$/.test(x.protocol)&&x.hostname.includes('.')?x.href.slice(0,500):''; }catch(e){ return ''; } };
const finLinkBtn = (l, cls='') => l?`<a class="fin-link ${cls}" href="${esc(l)}" target="_blank" rel="noopener noreferrer" title="${esc(l)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 9.5a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-.9.9M9.5 6.5a3 3 0 0 0-4.2 0L3 8.8a3 3 0 0 0 4.2 4.2l.9-.9"/></svg>${esc(new URL(l).hostname.replace(/^www\./,''))}</a>`:'';
const finCfgNorm = (v={}) => ({od:finIso(v.od)?v.od:todayISO(), sg:finR(v.sg), so:finR(v.so), ss:Math.max(0,finR(v.ss)), skCele:finCeleNorm(v), slowa:finSlowaNorm(v.slowa), wy:finWyNorm(v.wy), zak:v.zak!==false, sub:v.sub!==false, u:+v.u||0});
/* słowa → kategorie (szybkie dodawanie w wyszukiwarce, js/36): [{w słowo/fraza małymi literami, kat}]; w Arkuszu jako tekst JSON */
function finSlowaNorm(L){ if(typeof L==='string'){ try{ L=JSON.parse(L); }catch(e){ L=[]; } } if(!Array.isArray(L)) return [];
  const byl=new Set(); return L.map(x=>({w:String(x&&x.w||'').trim().toLowerCase().slice(0,40), kat:String(x&&x.kat||'').slice(0,40)})).filter(x=>x.w&&x.kat&&!byl.has(x.w)&&byl.add(x.w)).slice(0,200); }
/* wyjazdy (js/58): [{id, n nazwa, od, do, b budżet (0 = bez), x [id wpisów pominiętych], p [id wcześniejszych wydatków dołączonych ręcznie]}]; w Arkuszu jako tekst JSON */
function finWyNorm(L){ if(typeof L==='string'){ try{ L=JSON.parse(L); }catch(e){ L=[]; } } if(!Array.isArray(L)) return [];
  return L.filter(w=>w&&finIso(w.od)).slice(0,60).map((w,i)=>{ const od=w.od, d=finIso(w.do)&&w.do>=od?w.do:od;
    return {id:String(w.id||'w'+(i+1)), n:String(w.n||'Wyjazd').slice(0,50), od, do:d, b:Math.max(0,finR(w.b)), x:(Array.isArray(w.x)?w.x:[]).map(String).slice(0,500), p:(Array.isArray(w.p)?w.p:[]).map(String).slice(0,200)}; }); }
/* cele z podziałem skarbonki po kolei: ma = ile z celu już jest, pct, brak */
function finSkCele(skarb){ let rest=Math.max(0,skarb); return FIN.cfg.skCele.map(c=>{ const ma=Math.min(rest,c.k); rest=finR(rest-ma); return {...c, ma, brak:finR(c.k-ma), pct:Math.min(100,ma/c.k*100)}; }); }
const finONorm = (id,v={}) => { const t=FIN_TYP[v.t]?v.t:'wyd', k=t==='skb'?'oszcz':(FIN_KONTA[v.k]?v.k:'glowne'), s=+v.sk||0;
  const sk=t==='wyr'||t==='skb'?(s<0?-1:1):t==='prz'?(k==='glowne'&&s>0?1:k==='oszcz'&&s<0?-1:0):0;
  return {id, t, k, d:finIso(v.d)?v.d:todayISO(), a:Math.abs(finR(v.a)), kat:String(v.kat||'').slice(0,40), n:String(v.n||'').slice(0,80), c:+v.c||0, sk}; };

const finSNorm = (id,v={}) => ({id, n:String(v.n||'Stała pozycja').slice(0,50), t:v.t==='wpl'?'wpl':'wyd', a:Math.abs(finR(v.a)), dz:Math.min(31,Math.max(1,Math.round(+v.dz||1))),
  k:FIN_KONTA[v.k]?v.k:'glowne', kat:String(v.kat||'').slice(0,40), od:finIso(v.od)?v.od:todayISO(), do:finIso(v.do)?v.do:'', o:+v.o||0});
let FIN = {ops:[], stale:[], cfg:finCfgNorm({})};
try{ const o=JSON.parse(store.get('finOps','null')); if(Array.isArray(o)) FIN.ops=o.map(x=>finONorm(x.id,x)); }catch(e){}
try{ const c=JSON.parse(store.get('finCfg','null')); if(c) FIN.cfg=finCfgNorm(c); }catch(e){}
try{ const s=JSON.parse(store.get('finStale','null')); if(Array.isArray(s)) FIN.stale=s.map(x=>finSNorm(x.id,x)); }catch(e){}
const saveFin = () => { store.set('finOps', JSON.stringify(FIN.ops)); store.set('finCfg', JSON.stringify(FIN.cfg)); store.set('finStale', JSON.stringify(FIN.stale)); };
const finPushS = x => { const {id,...d}=x; cloud(db=>db.collection('finStale').doc(id).set(d)); };
const finPushO = x => { const {id,...d}=x; cloud(db=>db.collection('finOps').doc(id).set(d)); };
const finPushCfg = () => cloud(db=>db.collection('finCfg').doc('cfg').set({...FIN.cfg, skCele:JSON.stringify(FIN.cfg.skCele), slowa:JSON.stringify(FIN.cfg.slowa), wy:JSON.stringify(FIN.cfg.wy)}));

let finM = false;                                   /* czy okienko jest otwarte */
let finOkres = FIN_OKRES[store.get('finOkres','d')] ? store.get('finOkres','d') : 'd';
let finK = store.get('finK','all');                 /* filtr historii: all / glowne / oszcz */
let finTyp = store.get('finTyp','wyd')==='wpl' ? 'wpl' : 'wyd';   /* formularz: wydatek / wpływ (przelewy — przyciskiem na kafelku konta) */
let finPrz = null;      /* otwarty panel przelewu: 'glowne' albo 'oszcz' (konto, z którego przelewasz) */
let finPrzMsg = null;   /* ostatni przelew {id, txt} — do cofnięcia */
let finMies = todayISO().slice(0,7);                /* miesiąc pokazany w historii */

/* ——— daty ——— */
const finD = iso => { const [y,m,d]=iso.split('-').map(Number); return new Date(y,m-1,d); };
const finISO = dt => `${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,'0')}-${String(dt.getDate()).padStart(2,'0')}`;
const finDni = (a,b) => Math.round((finD(b)-finD(a))/864e5);           /* ile dni od a do b */
const finEom = iso => { const x=finD(iso); return finISO(new Date(x.getFullYear(), x.getMonth()+1, 0)); };
const finMName = ym => { const [y,m]=ym.split('-').map(Number); return new Date(y,m-1,1).toLocaleDateString('pl-PL',{month:'long', year:'numeric'}); };

/* ——— płatności subskrypcji w przedziale dat (ta sama logika co subCalc w js/15-subskrypcje.js) ——— */
function finSubDaty(s, odIso, doIso){
  if(typeof subNth!=='function') return [];
  const od=finD(odIso), dd=finD(doIso), koniec=s.tryb==='anul'&&s.do?finD(s.do):null, out=[];
  let start=s.od; const odc=[];
  for(const p of s.przerwy){ if(p.od<start){ if(p.do&&p.do>start) start=p.do; continue; }
    odc.push([start,p.od]); if(!p.do){ start=null; break; } start=p.do; }
  if(start) odc.push([start,null]);
  odc.forEach(([a,b])=>{ const kon=b?finD(b):null;
    for(let k=0;k<5000;k++){ const dt=subNth(s,k,a); if((kon&&dt>=kon)||(koniec&&dt>=koniec)||dt>dd) break; if(dt>=od) out.push(finISO(dt)); } });
  return out;
}
/* operacje z Zakładów i Subskrypcji (konto główne) */
/* daty stałej pozycji w przedziale: co miesiąc w dniu dz (albo ostatnim dniu krótszego miesiąca) */
function finStaleDaty(s, odIso, doIso){
  const out=[], st=finD(s.od); let y=st.getFullYear(), m=st.getMonth();
  for(let i=0;i<600;i++,m++){ if(m>11){ m=0; y++; }
    const d=finISO(new Date(y, m, Math.min(s.dz, new Date(y,m+1,0).getDate())));
    if(d>doIso || (s.do && d>s.do)) break;
    if(d>=s.od && d>=odIso) out.push(d); }
  return out;
}
function finAuto(odIso, doIso){
  const L=[];
  FIN.stale.forEach(s=>{ if(s.a<=0) return; finStaleDaty(s, odIso, doIso).forEach(d=>L.push({id:'stale-'+s.id+'-'+d, auto:'stale', t:s.t, k:s.k, d, a:s.a, kat:s.kat||(s.t==='wpl'?'Stałe wpływy':'Stałe opłaty'), n:s.n, c:0})); });
  if(FIN.cfg.zak && typeof BK==='object') BK.ops.forEach(o=>{ if(o.d<odIso||o.d>doIso) return;
    L.push({id:'auto-'+o.id, auto:'zak', t:o.t==='wp'?'wyd':'wpl', k:'glowne', d:o.d, a:o.a, kat:'Zakłady', n:`${o.t==='wp'?'Wpłata':'Wypłata'} · ${bkNazwa(o.k)}`, c:o.c}); });
  if(FIN.cfg.sub && typeof SUB==='object') SUB.forEach(s=>{ const p=pxEval(s.p); if(isNaN(p)||p<=0) return;
    finSubDaty(s, odIso, doIso).forEach(d=>L.push({id:'auto-'+s.id+'-'+d, auto:'sub', t:'wyd', k:'glowne', d, a:finR(p), kat:'Subskrypcje', n:s.n, c:0})); });
  return L;
}

/* ——— liczenie ——— */
function finCalc(){
  const C=FIN.cfg, td=todayISO(), eom=finEom(td), od=C.od;
  const kon=finD(eom)>finD(td)?eom:td, max=FIN.ops.reduce((m,o)=>o.d>m?o.d:m, kon);
  const all=[...FIN.ops, ...finAuto(od, max>kon?max:kon)];
  const saldo={glowne:C.sg, oszcz:C.so}, poMies={glowne:0, oszcz:0}, przMies={glowne:0, oszcz:0};
  const ruch=(o,s)=>{ if(o.t==='wpl') s[o.k]+=o.a; else if(o.t==='wyd') s[o.k]-=o.a; else if(o.t==='prz'){ s[o.k]-=o.a; s[o.k==='glowne'?'oszcz':'glowne']+=o.a; } else if(o.t==='wyr') s[o.k]+=o.sk*o.a; };   /* 'skb' nie zmienia sald kont */
  const liczone=all.filter(o=>o.d>=od && o.d<=td), plan=all.filter(o=>o.d>td && o.d<=eom);
  liczone.forEach(o=>ruch(o,saldo));
  /* „w tym miesiącu” na kartach kont: tylko prawdziwe wpływy i wydatki; przelewy własne osobno (przMies) */
  liczone.filter(o=>o.t!=='wyr' && o.d.startsWith(td.slice(0,7))).forEach(o=>ruch(o, o.t==='prz'?przMies:poMies));
  const po={...saldo}; plan.forEach(o=>ruch(o,po));
  const planSub=plan.filter(o=>o.auto==='sub').reduce((s,o)=>s+o.a,0);
  const planStale=plan.filter(o=>o.auto==='stale'&&o.k==='glowne').reduce((s,o)=>s+(o.t==='wpl'?o.a:-o.a),0);
  const planInne=po.glowne-saldo.glowne+planSub-planStale;
  const dniDoKonca=finDni(td,eom)+1;
  /* średnie: wydatki i wpływy bez przelewów (od dnia „od” do dziś), dzielone przez PEŁNE miesiące kalendarzowe
     — od miesiąca dnia „od” do bieżącego włącznie. Np. 3000 zł wydane 1 listopada → 3000 zł / miesiąc, 100 zł / dzień (30 dni). */
  const przeplyw=liczone.filter(o=>o.t!=='prz');
  let mies=0, dni=0; for(let y=+od.slice(0,4), m=+od.slice(5,7); y*12+m <= +td.slice(0,4)*12+ +td.slice(5,7); m++){ if(m>12){ m=1; y++; } mies++; dni+=new Date(y,m,0).getDate(); }
  mies=Math.max(1,mies); dni=Math.max(1,dni);
  const wyd=przeplyw.filter(o=>o.t==='wyd').reduce((s,o)=>s+o.a,0), wpl=przeplyw.filter(o=>o.t==='wpl').reduce((s,o)=>s+o.a,0);
  /* skarbonka */
  const skL=liczone.filter(o=>o.sk && o.t!=='wyr'), skarb=finR(C.ss+skL.reduce((a,o)=>a+o.sk*o.a,0)), wolne=finR(saldo.oszcz-skarb);
  const skMies=finR(skL.filter(o=>o.d.startsWith(td.slice(0,7))).reduce((a,o)=>a+o.sk*o.a,0));
  return {all, liczone, plan, saldo, poMies, przMies, po, skL, skarb, wolne, skMies, razem:finR(saldo.glowne+wolne), zostaje:po.glowne, planSub, planStale, planInne, dniDoKonca, eom, td, od, dni, mies, wyd, wpl};
}
/* opis okresu średnich, np. „listopad 2026 · 30 dni” albo „wrz 2026 – lis 2026 · 3 mies. · 91 dni” */
function finZakres(F){ const M=(iso,o)=>new Date(iso.slice(0,7)+'-01T12:00').toLocaleDateString('pl-PL',o);
  return F.mies===1 ? `${M(F.td,{month:'long', year:'numeric'})} · ${F.dni} dni` : `${M(F.od,{month:'short', year:'numeric'})} – ${M(F.td,{month:'short', year:'numeric'})} · ${F.mies} mies. · ${F.dni} dni`; }
const finSign = v => (v>0.004?'+':v<-0.004?'−':'')+fmt(Math.abs(v),2);
const finCls = v => v>0.004?'bk-plus':v<-0.004?'bk-minus':'';
/* średnia: miesięcznie = suma / liczba miesięcy, dziennie = suma / dni tych miesięcy, tygodniowo = dziennie × 7 */
const finAvg = (tot,F,k) => k==='m' ? tot/F.mies : tot/F.dni*FIN_OKRES[k][2];

/* ——— wykres: wydatki i wpływy w kolejnych dniach / tygodniach / miesiącach ——— */
function finKoszyki(F){
  const td=finD(F.td), B=[];
  if(finOkres==='d') for(let i=29;i>=0;i--){ const x=new Date(td); x.setDate(x.getDate()-i); const iso=finISO(x); B.push({a:iso, b:iso, l:i%7===0?`${x.getDate()}.${String(x.getMonth()+1).padStart(2,'0')}`:'', t:x.toLocaleDateString('pl-PL',{weekday:'short', day:'numeric', month:'short'})}); }
  else if(finOkres==='t'){ const pn=new Date(td); pn.setDate(pn.getDate()-((pn.getDay()+6)%7));
    for(let i=11;i>=0;i--){ const a=new Date(pn); a.setDate(a.getDate()-7*i); const b=new Date(a); b.setDate(b.getDate()+6);
      B.push({a:finISO(a), b:finISO(b), l:`${a.getDate()}.${String(a.getMonth()+1).padStart(2,'0')}`, t:`${dPL(finISO(a)).slice(0,5)} – ${dPL(finISO(b)).slice(0,5)}`}); } }
  else for(let i=11;i>=0;i--){ const a=new Date(td.getFullYear(), td.getMonth()-i, 1), b=new Date(a.getFullYear(), a.getMonth()+1, 0);
    B.push({a:finISO(a), b:finISO(b), l:a.toLocaleDateString('pl-PL',{month:'short'}), t:finMName(finISO(a).slice(0,7))}); }
  B.forEach(k=>{ const L=F.liczone.filter(o=>o.t!=='prz' && o.d>=k.a && o.d<=k.b); k.wyd=L.filter(o=>o.t==='wyd').reduce((s,o)=>s+o.a,0); k.wpl=L.filter(o=>o.t==='wpl').reduce((s,o)=>s+o.a,0); });
  return B;
}
function finChart(F){
  const B=finKoszyki(F), W=820,H=240,L=56,R=16,T=16,Bm=30;
  const hi0=Math.max(1,...B.map(k=>Math.max(k.wyd,k.wpl))), raw=hi0/4, mag=Math.pow(10,Math.floor(Math.log10(raw))), step=[1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=raw), hi=Math.ceil(hi0/step)*step;
  const Y=v=>T+(hi-v)/hi*(H-T-Bm), cw=(W-L-R)/B.length, bw=Math.max(2,Math.min(16,cw*0.34));
  let g=''; for(let v=0; v<=hi+step/2; v+=step) g+=`<line x1="${L}" x2="${W-R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="${v?'bk-grid':'fin-base'}"/><text x="${L-8}" y="${(Y(v)+3.5).toFixed(1)}" text-anchor="end">${fmt(v, step<1?2:0)}</text>`;
  const avg=finAvg(F.wyd,F,finOkres), ay=Y(Math.min(avg,hi)).toFixed(1);
  const bars=B.map((k,i)=>{ const x=L+cw*i+cw/2;
    return `<rect class="fin-bw" x="${(x-bw-1).toFixed(1)}" y="${Y(k.wyd).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y(0)-Y(k.wyd)).toFixed(1)}"/>`
      + `<rect class="fin-bp" x="${(x+1).toFixed(1)}" y="${Y(k.wpl).toFixed(1)}" width="${bw.toFixed(1)}" height="${(Y(0)-Y(k.wpl)).toFixed(1)}"/>`
      + (k.l?`<text x="${x.toFixed(1)}" y="${H-10}" text-anchor="middle">${esc(k.l)}</text>`:'')
      + `<rect class="fin-hit" x="${(L+cw*i).toFixed(1)}" y="${T}" width="${cw.toFixed(1)}" height="${H-T-Bm}" tabindex="0" data-ft="${esc(k.t)}" data-fw="${fmt(k.wyd,2)}" data-fp="${fmt(k.wpl,2)}" data-fb="${esc(finSign(k.wpl-k.wyd))}" aria-label="${esc(k.t)}: wydatki ${fmt(k.wyd,2)} zł, wpływy ${fmt(k.wpl,2)} zł"/>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Wydatki i wpływy">${g}${bars}
    ${avg>0?`<line x1="${L}" x2="${W-R}" y1="${ay}" y2="${ay}" class="fin-avg"/><text class="lbl fin-avgl" x="${L+6}" y="${(+ay-6).toFixed(1)}" text-anchor="start">śr. wydatki ${fmt(avg,2)} zł</text>`:''}</svg>`;
}

/* ——— okienko ——— */
function finModalHtml(){
  const F=finCalc(), C=FIN.cfg, k=(a,id,f)=>esc(a+'|'+id+'|'+f);
  const close=`<button type="button" class="tr-x" data-finact="close" aria-label="Zamknij">✕</button>`;
  const nieUst=!C.u;
  const naDzien=F.zostaje/F.dniDoKonca;
  const cells=`<div class="grid g4 px-cells fin-cells fin-cells5">
    ${['glowne','oszcz'].map(kk=>{ const v=kk==='oszcz'?F.wolne:F.saldo[kk]; return `<div class="cell fin-acc${finPrz===kk?' open':''}"><span class="label">${FIN_KONTA[kk]}${kk==='oszcz'&&F.skarb>0.004?` <span class="fin-razsk" title="Całe konto: wolne + skarbonka">(${fmt(F.saldo.oszcz,2)} zł)</span> · wolne`:''}</span><span class="big ${v<-0.004?'bk-minus':''}">${fmt(v,2)}<small>zł</small></span>${kk==='oszcz'&&F.skarb>0.004?`<p class="fin-skw">na koncie ${fmt(F.saldo.oszcz,2)} zł, w tym skarbonka ${fmt(F.skarb,2)} zł</p>`:''}<p>${finSign(F.poMies[kk])} zł w tym miesiącu</p>${Math.abs(F.przMies[kk])>0.004?`<p class="fin-przm">przelewy własne: ${finSign(F.przMies[kk])} zł</p>`:''}${finPrzHtml(kk,F)}${finWyrHtml(kk,F)}</div>`; }).join('')}
    ${finSkCell(F)}
    <div class="cell"><span class="label">Razem</span><span class="big">${fmt(F.razem,2)}<small>zł</small></span><p>${F.skarb>0.004?'oba konta, bez skarbonki':'oba konta'}${nieUst?' · ustaw salda w „Konta” niżej':''}</p></div>
    <div class="cell fin-zost${F.zostaje<-0.004?' over':''}"><span class="label">Zostaje do ${dPL(F.eom).slice(0,5)}</span><span class="big">${fmt(F.zostaje,2)}<small>zł</small></span>
      <p>${F.zostaje>0?`≈ ${fmt(naDzien,2)} zł na dzień (${F.dniDoKonca} ${F.dniDoKonca===1?'dzień':'dni'})`:'na koncie głównym zabraknie pieniędzy'}${Math.abs(F.planStale)>0.004?` · ${finSign(F.planStale)} stałe`:''}${F.planSub?` · −${fmt(F.planSub,2)} subskrypcje`:''}${Math.abs(F.planInne)>0.004?` · ${finSign(F.planInne)} zaplanowane`:''}</p></div></div>`;

  /* średnie */
  const avgCell=(lab,tot,cls)=>{ const v=finAvg(tot,F,finOkres), tip=Object.keys(FIN_OKRES).map(q=>`${FIN_OKRES[q][0]}: ${fmt(finAvg(tot,F,q),2)} zł`).join('\n');
    return `<div class="cell" title="${esc(tip)}"><span class="label">${lab}</span><span class="big ${cls}">${fmt(Math.abs(v),2)}<small>zł / ${FIN_OKRES[finOkres][1]}</small></span><p>${Object.keys(FIN_OKRES).filter(q=>q!==finOkres).map(q=>`${fmt(finAvg(tot,F,q),2)} zł / ${FIN_OKRES[q][1]}`).join(' · ')}</p></div>`; };
  const bil=F.wpl-F.wyd, bilAvg=finAvg(bil,F,finOkres);
  const avg=`<div class="fin-avgbar"><div class="seg fin-seg" role="tablist">${Object.entries(FIN_OKRES).map(([q,w])=>`<button type="button" data-fino="${q}" aria-selected="${finOkres===q}">${w[0]}</button>`).join('')}</div><span class="fin-from" title="Suma wydatków / wpływów od ${dPL(F.od)} podzielona przez pełne miesiące (${F.dni} dni). Tydzień = 7 dni.">${finZakres(F)}</span></div>
    <div class="grid g3 px-cells fin-avgcells">${avgCell('Średnie wydatki',F.wyd,'')}${avgCell('Średnie wpływy',F.wpl,'')}
      <div class="cell"><span class="label">Średni bilans</span><span class="big ${finCls(bilAvg)}">${finSign(bilAvg)}<small>zł / ${FIN_OKRES[finOkres][1]}</small></span><p>${bilAvg>=0?'odkładasz':'wydajesz więcej, niż zarabiasz'}</p></div></div>
    <div class="chart fin-chart">${finChart(F)}<div class="w-tip fin-tip" id="finTip" hidden></div></div>
    <div class="fin-leg"><span class="w">wydatki</span><span class="p">wpływy</span><span class="a">średnia wydatków</span></div>`;

  /* formularz */
  const add=`<form class="fin-add" data-t="${finTyp}">
    <div class="bk-typ fin-typ" role="radiogroup" aria-label="Rodzaj operacji">${['wyd','wpl'].map(v=>`<label class="t-${v}"><input type="radio" name="t" value="${v}"${finTyp===v?' checked':''}><span>${FIN_TYP[v]}</span></label>`).join('')}</div>
    <input name="a" placeholder="Kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota" required>
    <select name="kat" class="fin-kat" aria-label="Kategoria">${finKatOpts(finTyp)}</select>
    <input name="n" placeholder="Opis (opcjonalnie)" autocomplete="off" aria-label="Opis" maxlength="80">
    <select name="k" class="fin-konto" aria-label="Konto">${Object.entries(FIN_KONTA).map(([v,n])=>`<option value="${v}"${v===store.get('finKonto','glowne')?' selected':''}>${n}</option>`).join('')}</select>
    <input name="d" type="date" value="${todayISO()}" aria-label="Data" required>
    <button type="submit">Dodaj</button><span class="tr-err" id="finErr"></span></form>`;

  /* historia wybranego miesiąca, pogrupowana po dniach */
  const H=F.all.filter(o=>o.d.startsWith(finMies) && (finK==='all' || o.k===finK || o.t==='prz')).sort((a,b)=>b.d.localeCompare(a.d)||b.c-a.c);
  const dni={}; H.forEach(o=>(dni[o.d]=dni[o.d]||[]).push(o));
  const znak=o=>o.t==='wpl'?1:o.t==='wyd'?-1:o.t==='wyr'?o.sk:o.t==='skb'?0:(finK==='all'?0:(o.k===finK?-1:1));
  const wiersz=o=>{ const pre=o.d<C.od, fut=o.d>F.td, s=znak(o), cls=`fin-r-${o.t}${pre?' fin-pre':''}${fut?' fin-fut':''}${o.auto?' fin-auto':''}`;
    const konto=o.t==='skb'?(o.sk>0?'Oszczędn. → Skarbonka':'Skarbonka → Oszczędn.'):o.t==='prz'?(o.sk>0?'Główne → Skarbonka':o.sk<0?'Skarbonka → Główne':`${FIN_KR[o.k]} → ${FIN_KR[o.k==='glowne'?'oszcz':'glowne']}`):FIN_KR[o.k];
    const ruchW=o.t==='prz'||o.t==='skb', wyrW=o.t==='wyr';
    const kw=`<span class="bk-amt"><em aria-hidden="true">${s>0?'+':s<0?'−':'⇄'}</em>`;
    if(o.auto) return `<tr class="${cls}" title="${o.auto==='zak'?'Z okienka Zakłady — zmieniasz tam':o.auto==='sub'?'Z Subskrypcji — zmieniasz tam':'Stała pozycja — zmieniasz w „Stałe wpływy i opłaty”'}"><td><span class="fin-tag fin-tag-${o.auto}">${esc(o.kat)}</span></td><td class="fin-n">${esc(o.n)}${fut?' <small>zaplanowane</small>':''}</td><td class="fin-kc">${konto}</td><td class="n">${kw}<b>${fmt(o.a,2)}</b></span></td><td></td></tr>`;
    return `<tr class="${cls}"${pre?' title="Przed dniem „stan na” — nie liczy się do salda"':''}>
      <td>${wyrW?`<span class="fin-tag fin-tag-wyr" title="Ręczne wyrównanie do stanu w banku — nie liczy się do wydatków ani wpływów">Wyrównanie</span>`:ruchW?`<span class="fin-tag${o.sk?' fin-tag-sk':''}">${o.t==='skb'?'Skarbonka':'Przelew'}</span>`:`<select class="td-sel bk-sel fin-katsel" data-fn="${k('o',o.id,'kat')}" aria-label="Kategoria">${finKatOpts(o.t, o.kat||'Inne')}</select>`}</td>
      <td class="fin-n"><input class="g-in g-txt" data-fn="${k('o',o.id,'n')}" value="${esc(o.n)}" placeholder="opis" aria-label="Opis" maxlength="80">${fut?'<small>zaplanowane</small>':''}</td>
      <td class="fin-kc">${ruchW||wyrW?konto:`<select class="td-sel bk-sel" data-fn="${k('o',o.id,'k')}" aria-label="Konto">${Object.entries(FIN_KR).map(([v,n])=>`<option value="${v}"${v===o.k?' selected':''}>${n}</option>`).join('')}</select>`}</td>
      <td class="n">${kw}<input class="g-in g-num bk-a" inputmode="decimal" data-fn="${k('o',o.id,'a')}" value="${fmt(o.a,2).replace(/ /g,'')}" aria-label="Kwota"></span></td>
      <td class="n"><input type="date" class="fin-dt" data-fn="${k('o',o.id,'d')}" value="${esc(o.d)}" aria-label="Zmień datę" title="Zmień datę"><button type="button" class="g-del" data-findel="${esc(o.id)}" aria-label="Usuń operację">×</button></td></tr>`; };
  const histBody=Object.keys(dni).map(d=>{ const L=dni[d], w=L.filter(o=>o.t==='wyd').reduce((s,o)=>s+o.a,0), p=L.filter(o=>o.t==='wpl').reduce((s,o)=>s+o.a,0);
    const nazwa=finD(d).toLocaleDateString('pl-PL',{weekday:'long', day:'numeric', month:'long'});
    return `<tr class="fin-day"><td colspan="5"><b>${d===F.td?'Dziś · ':''}${esc(nazwa)}</b><span>${w?`<i class="bk-minus">−${fmt(w,2)}</i>`:''}${p?`<i class="bk-plus">+${fmt(p,2)}</i>`:''}</span></td></tr>${L.map(wiersz).join('')}`; }).join('');
  const mW=H.filter(o=>o.t==='wyd' && o.d<=F.td && o.d>=C.od && (finK==='all'||o.k===finK)).reduce((s,o)=>s+o.a,0), mP=H.filter(o=>o.t==='wpl' && o.d<=F.td && o.d>=C.od && (finK==='all'||o.k===finK)).reduce((s,o)=>s+o.a,0);
  const hist=`<div class="fin-hbar"><div class="fin-mnav"><button type="button" data-finm="-1" aria-label="Poprzedni miesiąc">‹</button><b>${esc(finMName(finMies))}</b><button type="button" data-finm="1" aria-label="Następny miesiąc"${finMies>=F.td.slice(0,7)?' disabled':''}>›</button></div>
      <div class="bk-chips">${[['all','Oba konta'],['glowne',FIN_KONTA.glowne],['oszcz',FIN_KONTA.oszcz]].map(([v,n])=>`<button type="button" class="bk-chip" data-fink="${v}" aria-selected="${finK===v}">${n}</button>`).join('')}</div></div>
    <p class="fin-msum">Wydatki <b class="bk-minus">${fmt(mW,2)} zł</b> · wpływy <b class="bk-plus">${fmt(mP,2)} zł</b> · bilans <b class="${finCls(mP-mW)}">${finSign(mP-mW)} zł</b></p>
    ${H.length?`<div class="tbl-wrap px-wrap"><table class="px-t bk-t fin-t"><thead><tr><th>Kategoria</th><th>Opis</th><th class="fin-kc">Konto</th><th class="n">Kwota</th><th></th></tr></thead><tbody>${histBody}</tbody></table></div>`:'<p class="nt-none">Brak operacji w tym miesiącu.</p>'}`;

  /* kategorie wydatków w wybranym miesiącu */
  const KT={}; H.filter(o=>o.t==='wyd' && o.d>=C.od && (finK==='all'||o.k===finK)).forEach(o=>{ const n=o.kat||'Bez kategorii'; KT[n]=(KT[n]||0)+o.a; });
  const kt=Object.entries(KT).sort((a,b)=>b[1]-a[1]), ktMax=kt.length?kt[0][1]:1, ktSum=kt.reduce((s,x)=>s+x[1],0);
  const kat=kt.length?`<div class="fin-kat-l">${kt.map(([n,v])=>`<div class="fin-kr"><span class="fin-kn">${esc(n)}</span><span class="fin-kv">${fmt(v,2)} zł <small>${Math.round(v/ktSum*100)}%</small></span><span class="bk-bar"><i style="width:${(v/ktMax*100).toFixed(1)}%"></i></span></div>`).join('')}</div>`:'<p class="nt-none">Brak wydatków.</p>';

  /* konta i ustawienia */
  const ust=`<div class="tbl-wrap px-wrap"><table class="px-t bk-t fin-ust"><thead><tr><th>Konto</th><th class="n">Saldo w dniu „stan na”</th><th class="n">Saldo dziś</th><th class="n">Po zaplanowanych</th></tr></thead><tbody>
      ${Object.entries(FIN_KONTA).map(([v,n])=>`<tr><td class="px-prod"><b>${n}</b>${v==='oszcz'?'<small class="fin-sub">razem ze skarbonką</small>':''}</td><td class="n"><input class="g-in g-num bk-a" inputmode="decimal" data-fn="${k('c','x',v==='glowne'?'sg':'so')}" value="${fmt(v==='glowne'?C.sg:C.so,2).replace(/ /g,'')}" aria-label="Saldo początkowe: ${n}"></td><td class="n px-calc px-share">${fmt(F.saldo[v],2)}</td><td class="n px-calc">${fmt(F.po[v],2)}</td></tr>`).join('')}
      <tr class="fin-skrow"><td class="px-prod"><b>↳ Skarbonka</b><small class="fin-sub">część oszczędnościowego</small></td><td class="n"><input class="g-in g-num bk-a" inputmode="decimal" data-fn="${k('c','x','ss')}" value="${fmt(C.ss,2).replace(/ /g,'')}" aria-label="Stan skarbonki w dniu „stan na”" title="Ile już było odłożone w skarbonce w dniu „stan na”"></td><td class="n px-calc px-share">${fmt(F.skarb,2)}</td><td class="n px-calc">${fmt(F.skarb,2)}</td></tr>
    </tbody></table></div>
    <div class="fin-opts"><label class="fin-od"><span class="label">Stan na dzień</span><input type="date" data-fn="${k('c','x','od')}" value="${esc(C.od)}" aria-label="Stan na dzień"></label>
      <label class="fin-chk"><input type="checkbox" data-fn="${k('c','x','zak')}"${C.zak?' checked':''}><span>Wliczaj Zakłady — wpłaty u bukmachera jako wydatki, wypłaty jako wpływy na koncie głównym</span></label>
      <label class="fin-chk"><input type="checkbox" data-fn="${k('c','x','sub')}"${C.sub?' checked':''}><span>Wliczaj Subskrypcje — każda płatność jako wydatek z konta głównego, także zaplanowane do końca miesiąca</span></label></div>`;

  return `<div class="tr-top"><div><span class="label">Pieniądze</span><h2>Finanse</h2></div>${close}</div>
    ${cells}
    <section class="bk-sec">${add}</section>
    ${typeof finWyHtml==='function'?`<section class="bk-sec fin-wy"><h3>Wyjazdy</h3>${finWyHtml(F)}</section>`:''}
    <section class="bk-sec fin-skarb"><h3>Skarbonka</h3>${finSkHtml(F)}</section>
    <section class="bk-sec"><h3>Stałe wpływy i opłaty</h3>${finStaleHtml(F)}</section>
    <section class="bk-sec"><h3>Średnie</h3>${avg}</section>
    <div class="bk-two">
      <section class="bk-sec"><h3>Historia</h3>${hist}</section>
      <section class="bk-sec"><h3>Kategorie</h3>${kat}</section>
    </div>
    <section class="bk-sec"><h3>Słowa → kategorie</h3>${finSlowaHtml()}</section>
    <section class="bk-sec"><h3>Konta</h3>${ust}</section>`;
}
/* ——— słowa przypisane do kategorii (szybkie dodawanie w wyszukiwarce) ——— */
function finSlowaHtml(){
  const L=FIN.cfg.slowa, opt=[...new Set([...FIN_KAT_WYD,...FIN_KAT_WPL])].map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');
  return `<p class="fin-sl-info">Wpis w wyszukiwarce (Ctrl+K), np. „mpk 4,20”, trafia do przypisanej kategorii. Sama kwota bez opisu, np. „12 zł”, idzie do <b>Jedzenia</b>. Słowo łapie też dłuższe formy: „pizz” złapie pizzę i pizzerię.</p>
    ${L.length?`<div class="fin-sl">${L.map(x=>`<span class="fin-slc"><b>${esc(x.w)}</b><i>→</i>${esc(x.kat)}<button type="button" data-finsl="${esc(x.w)}" aria-label="Usuń ${esc(x.w)}">×</button></span>`).join('')}</div>`:''}
    <form class="fin-sladd"><input name="w" placeholder="Słowo, np. mpk" maxlength="40" autocomplete="off" aria-label="Słowo" required><select name="kat" aria-label="Kategoria">${opt}</select><button type="submit">Przypisz</button></form>`;
}
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('form.fin-sladd')) return; e.preventDefault();
  const w=String(f.w.value).trim().toLowerCase(), kat=f.kat.value; if(!w) return;
  finUpdCfg(c=>{ c.slowa=[{w,kat}, ...c.slowa.filter(x=>x.w!==w)]; });
  setTimeout(()=>{ const i=$('form.fin-sladd [name="w"]'); i&&i.focus(); },0); });
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('[data-finsl]'); if(!b) return; const w=b.dataset.finsl; finUpdCfg(c=>{ c.slowa=c.slowa.filter(x=>x.w!==w); }); });
/* ——— przelew między kontami (przycisk na kafelku konta) ——— */
const FIN_SZYBKIE = [50, 100, 200, 500];   /* kwoty na jedno kliknięcie */
/* skarbonka przy przelewie: główne → oszcz. „do skarbonki” (finPrzSk), oszcz. → główne „ze skarbonki” (finPrzSkO) */
const finPrzSk = kk => kk==='glowne' ? (store.get('finPrzSk','0')==='1'?1:0) : kk==='oszcz' ? (store.get('finPrzSkO','0')==='1'?-1:0) : (store.get('finSkKier','in')==='out'?-1:1);
const finPrzMax = (kk,F) => { const sk=finPrzSk(kk); return Math.max(0, kk==='glowne'?F.saldo.glowne : kk==='oszcz'?(sk?F.skarb:F.wolne) : (sk>0?F.wolne:F.skarb)); };
function finPrzHtml(kk, F){
  const na=kk==='glowne'?'oszcz':'glowne', dokad=kk==='glowne'?'na oszczędnościowe':'na główne', sk=finPrzSk(kk);
  const msg=finPrzMsg&&finPrzMsg.k===kk?`<div class="fin-pmsg">${esc(finPrzMsg.txt)}${finPrzMsg.id?`<button type="button" data-finundo="${esc(finPrzMsg.id)}">Cofnij</button>`:''}</div>`:'';
  if(finPrz!==kk) return `${msg}<button type="button" class="fin-pbtn" data-finprz="${kk}">${kk==='glowne'?'Przelej '+dokad+' →':'← Przelej '+dokad}</button>`;
  const mx=finPrzMax(kk,F);
  const chk=kk==='glowne'?`<label class="fin-skchk"><input type="checkbox" data-finsk="finPrzSk"${sk?' checked':''}><span>do skarbonki</span></label>`
    : (F.skarb>0.004||sk)?`<label class="fin-skchk"><input type="checkbox" data-finsk="finPrzSkO"${sk?' checked':''}><span>ze skarbonki (${fmt(F.skarb,2)} zł)</span></label>`:'';
  return `${msg}<div class="fin-pbox"><span class="fin-ph">${sk<0?'Skarbonka':FIN_KR[kk]} → ${sk>0?'Skarbonka':FIN_KR[na]}${kk==='oszcz'&&!sk&&F.skarb>0.004?` · wolne ${fmt(F.wolne,2)} zł`:''}</span>${chk}
    <div class="fin-pq">${FIN_SZYBKIE.map(q=>`<button type="button" data-finq="${q}" data-from="${kk}"${q>mx+0.004?' disabled':''}>${fmt(q)} zł</button>`).join('')}<button type="button" data-finq="all" data-from="${kk}"${mx<0.01?' disabled':''}>Całość</button></div>
    <form class="fin-pform" data-from="${kk}"><input name="a" placeholder="Inna kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota przelewu"><button type="submit">Przelej</button><button type="button" class="fin-pcancel" data-finprz="">✕</button></form>
    <span class="tr-err" id="finPErr"></span></div>`;
}
/* ——— wyrównanie: wpisujesz stan z banku, różnica trafia jako operacja „Wyrównanie” (t 'wyr', kierunek w sk ±1) ———
   nie jest wydatkiem ani wpływem: nie zmienia średnich, wykresu, kategorii ani skarbonki — tylko saldo konta */
const finWyrSaldo = (kk,F) => finR(F.saldo[kk]);   /* oszczędnościowe — całe konto, razem ze skarbonką (tak jak w banku) */
function finWyrHtml(kk, F){
  if(finPrz!=='w:'+kk) return `<button type="button" class="fin-pbtn fin-wbtn" data-finprz="w:${kk}" title="Kwota na stronie nie zgadza się z bankiem? Wpisz stan z banku">⚖ Wyrównaj z bankiem</button>`;
  const cur=finWyrSaldo(kk,F);
  return `<div class="fin-pbox fin-wbox"><span class="fin-ph">Wyrównanie · ${FIN_KR[kk]}</span>
    <p class="fin-wcur">Na stronie: <b>${fmt(cur,2)} zł</b>${kk==='oszcz'&&F.skarb>0.004?' (razem ze skarbonką)':''}</p>
    <form class="fin-pform fin-wform" data-k="${kk}" data-cur="${cur}"><input name="a" placeholder="Stan w banku" inputmode="decimal" autocomplete="off" aria-label="Stan konta w banku"><button type="submit">Wyrównaj</button><button type="button" class="fin-pcancel" data-finprz="">✕</button></form>
    <p class="fin-wdiff" id="finWDiff">Wpisz, ile dokładnie masz teraz na koncie w banku.</p></div>`;
}
function finWyrownaj(kk, bank){
  const F=finCalc(), d=finR(bank-finWyrSaldo(kk,F)), e=$('#finWDiff');
  if(isNaN(bank)){ if(e) e.textContent='Wpisz kwotę z banku.'; return; }
  if(Math.abs(d)<0.005){ finPrz=null; finPrzMsg={id:'', k:kk, txt:'Kwoty się zgadzają — nic do wyrównania.'}; return finRender(); }
  const o=finONorm(uid('fo'),{t:'wyr', k:kk, d:todayISO(), a:Math.abs(d), sk:d<0?-1:1, kat:'', n:'Wyrównanie do stanu w banku', c:Date.now()});
  FIN.ops=[...FIN.ops,o]; finPrz=null; finPrzMsg={id:o.id, k:kk, txt:`Wyrównano ${FIN_KR[kk].toLowerCase()} o ${d>0?'+':'−'}${fmt(Math.abs(d),2)} zł — teraz ${fmt(finR(bank),2)} zł.`};
  saveFin(); finRefresh(); finPushO(o);
  setTimeout(()=>{ if(finPrzMsg&&finPrzMsg.id===o.id){ finPrzMsg=null; if(finM) finRender(); } }, 12000);
}
document.addEventListener('input', e=>{ const f=e.target.closest&&e.target.closest('form.fin-wform'); if(!f) return;
  const v=bkNum(e.target.value), p=$('#finWDiff'); if(!p) return; const d=finR(v-(+f.dataset.cur));
  p.textContent=!String(e.target.value).trim()||isNaN(v)?'Wpisz, ile dokładnie masz teraz na koncie w banku.':Math.abs(d)<0.005?'Zgadza się co do grosza.':`Różnica: ${d>0?'+':'−'}${fmt(Math.abs(d),2)} zł — ${d>0?'w banku jest więcej':'w banku jest mniej'}.`;
  p.classList.toggle('plus', d>0.004); p.classList.toggle('minus', d<-0.004); });
document.addEventListener('submit', e=>{ const f=e.target.closest&&e.target.closest('form.fin-wform'); if(!f) return; e.preventDefault(); e.stopImmediatePropagation(); finWyrownaj(f.dataset.k, bkNum(f.a.value)); }, true);
function finPrzelej(from, a){
  const F=finCalc(), mx=finR(finPrzMax(from,F)), sk=finPrzSk(from), err=t=>{ const e=$('#finPErr'); if(e) e.textContent=t; };
  if(isNaN(a)||a<=0) return err('Wpisz kwotę większą od zera.');
  if(a>mx+0.004) return err(from==='sk'?(sk>0?`Wolnych oszczędności jest tylko ${fmt(mx,2)} zł.`:`W skarbonce jest tylko ${fmt(mx,2)} zł.`)
    : from==='oszcz'&&!sk&&F.skarb>0.004?`Wolnych oszczędności jest ${fmt(mx,2)} zł (skarbonka: ${fmt(F.skarb,2)} zł — zaznacz „ze skarbonki”).`
    : sk<0?`W skarbonce jest tylko ${fmt(mx,2)} zł.`:`Na koncie jest tylko ${fmt(mx,2)} zł.`);
  const o=finONorm(uid('fo'),{t:from==='sk'?'skb':'prz', k:from==='sk'?'oszcz':from, d:todayISO(), a:finR(a), kat:'', n:'', c:Date.now(), sk});
  const txt=from==='sk'?(sk>0?`Odłożono ${fmt(o.a,2)} zł do skarbonki.`:`Wyjęto ${fmt(o.a,2)} zł ze skarbonki do wolnych oszczędności.`)
    : `Przelano ${fmt(o.a,2)} zł ${from==='glowne'?(sk?'do skarbonki (na oszczędnościowe)':'na oszczędnościowe'):(sk?'ze skarbonki na główne':'na główne')}.`;
  FIN.ops=[...FIN.ops,o]; finPrz=null; finPrzMsg={id:o.id, k:from, txt};
  saveFin(); finRefresh(); finPushO(o);
  setTimeout(()=>{ if(finPrzMsg&&finPrzMsg.id===o.id){ finPrzMsg=null; if(finM) finRender(); } }, 12000);
}

/* ——— stałe wpływy i opłaty ——— */
function finStaleHtml(F){
  const k=(id,f)=>esc('s|'+id+'|'+f), td=F.td;
  const nast=s=>{ const L=finStaleDaty(s, td, finISO(new Date(finD(td).getFullYear()+1, finD(td).getMonth(), finD(td).getDate()))); return L[0]||''; };
  const L=[...FIN.stale].sort((a,b)=>(a.t===b.t?0:a.t==='wpl'?-1:1)||a.dz-b.dz||a.o-b.o);
  const akt=s=>!s.do||s.do>=td;
  const rows=L.map(s=>{ const nx=nast(s), on=akt(s);
    return `<tr class="fin-r-${s.t}${on?'':' fin-off'}">
      <td class="px-prod"><input class="g-in g-txt fin-sn" data-fn="${k(s.id,'n')}" value="${esc(s.n)}" aria-label="Nazwa" maxlength="50"></td>
      <td><select class="td-sel bk-sel bk-t t-${s.t==='wpl'?'wy':'wp'}" data-fn="${k(s.id,'t')}" aria-label="Rodzaj"><option value="wpl"${s.t==='wpl'?' selected':''}>Wpływ</option><option value="wyd"${s.t==='wyd'?' selected':''}>Opłata</option></select></td>
      <td class="n"><span class="bk-amt"><em aria-hidden="true">${s.t==='wpl'?'+':'−'}</em><input class="g-in g-num bk-a" inputmode="decimal" data-fn="${k(s.id,'a')}" value="${fmt(s.a,2).replace(/\u00a0/g,'')}" aria-label="Kwota"></span></td>
      <td class="fin-dz"><input class="g-in g-num g-q" inputmode="numeric" data-fn="${k(s.id,'dz')}" value="${s.dz}" aria-label="Dzień miesiąca">. dnia</td>
      <td><select class="td-sel bk-sel" data-fn="${k(s.id,'k')}" aria-label="Konto">${Object.entries(FIN_KR).map(([v,n])=>`<option value="${v}"${v===s.k?' selected':''}>${n}</option>`).join('')}</select></td>
      <td><select class="td-sel bk-sel fin-katsel" data-fn="${k(s.id,'kat')}" aria-label="Kategoria">${finKatOpts(s.t, s.kat||(s.t==='wpl'?'Stypendium':'Mieszkanie'))}</select></td>
      <td><input type="date" class="g-in g-date" data-fn="${k(s.id,'od')}" value="${esc(s.od)}" aria-label="Od"></td>
      <td><input type="date" class="g-in g-date" data-fn="${k(s.id,'do')}" value="${esc(s.do)}" aria-label="Do (puste = bez końca)" title="Puste = bez końca"></td>
      <td class="sub-term">${nx?`<b>${dPL(nx)}</b><small>${finDni(td,nx)===0?'dziś':finDni(td,nx)===1?'jutro':`za ${finDni(td,nx)} dni`}</small>`:'<small>zakończona</small>'}</td>
      <td class="n"><button type="button" class="g-del" data-findels="${esc(s.id)}" aria-label="Usuń pozycję">×</button></td></tr>`; }).join('');
  const sumT=t=>L.filter(s=>s.t===t&&akt(s)).reduce((a,s)=>a+s.a,0), wp=sumT('wpl'), wy=sumT('wyd');
  const add=`<tr class="px-add"><td colspan="10"><form class="fin-adds">
      <input name="n" placeholder="+ np. Stypendium, Akademik" aria-label="Nazwa" autocomplete="off" maxlength="50" required>
      <select name="t" aria-label="Rodzaj"><option value="wyd">Opłata</option><option value="wpl">Wpływ</option></select>
      <input name="a" placeholder="Kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota" required>
      <label class="fin-dzl">dnia <input name="dz" inputmode="numeric" value="${finD(td).getDate()}" aria-label="Dzień miesiąca" autocomplete="off"></label>
      <select name="k" aria-label="Konto">${Object.entries(FIN_KONTA).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select>
      <button type="submit">Dodaj</button><span class="tr-err" id="finErrS"></span></form></td></tr>`;
  return `<div class="tbl-wrap px-wrap"><table class="px-t bk-t fin-st"><thead><tr><th>Nazwa</th><th>Rodzaj</th><th class="n">Kwota</th><th>Kiedy</th><th>Konto</th><th>Kategoria</th><th>Od</th><th>Do</th><th>Następna</th><th></th></tr></thead>
    <tbody>${rows}${add}</tbody>
    ${L.length?`<tfoot><tr class="px-sum"><td colspan="10">Co miesiąc: wpływy <b class="bk-plus">+${fmt(wp,2)}</b> · opłaty <b class="bk-minus">−${fmt(wy,2)}</b> · zostaje <b class="${finCls(wp-wy)}">${finSign(wp-wy)} zł</b></td></tr></tfoot>`:''}</table></div>`;
}
/* ——— skarbonka ——— */
const finIleL = (n,a,b,c) => n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c;
function finSkCell(F){ const L=finSkCele(F.skarb), nr=L.findIndex(c=>c.brak>0.004), c=nr<0?L[L.length-1]:L[nr];   /* bieżący = pierwszy nieosiągnięty */
  return `<div class="cell fin-acc fin-skc${finPrz==='sk'?' open':''}"><span class="label">Skarbonka${c&&c.n?' · '+esc(c.n):''}</span><span class="big">${fmt(F.skarb,2)}<small>zł</small></span>
    ${c?`<div class="fin-skbar" title="${fmt(c.pct,0)} % celu"><i style="width:${c.pct.toFixed(1)}%"></i></div><p>${nr<0?`<span class="ic-ok">${icn('cel')} ${L.length>1?'wszystkie cele osiągnięte':'cel osiągnięty'}</span>`:`${L.length>1?`cel ${nr+1} z ${L.length} · `:''}${fmt(c.pct,0)} % z ${fmt(c.k,0)} zł · brakuje ${fmt(c.brak,2)} zł`}</p>`:''}
    <p>${finSign(F.skMies)} zł w tym miesiącu</p>${finSkPanel(F)}${c&&c.l?finLinkBtn(c.l,'fin-link-tile'):''}</div>`; }
function finSkPanel(F){
  const msg=finPrzMsg&&finPrzMsg.k==='sk'?`<div class="fin-pmsg">${esc(finPrzMsg.txt)}<button type="button" data-finundo="${esc(finPrzMsg.id)}">Cofnij</button></div>`:'';
  if(finPrz!=='sk') return `${msg}<button type="button" class="fin-pbtn" data-finprz="sk">Odłóż / wyjmij</button>`;
  const sk=finPrzSk('sk'), mx=finPrzMax('sk',F);
  return `${msg}<div class="fin-pbox"><div class="seg fin-skseg" role="tablist"><button type="button" data-finskk="in" aria-selected="${sk>0}">Odłóż</button><button type="button" data-finskk="out" aria-selected="${sk<0}">Wyjmij</button></div>
    <span class="fin-ph">${sk>0?`z wolnych oszczędności (${fmt(F.wolne,2)} zł) → skarbonka`:`skarbonka → wolne oszczędności`}</span>
    <div class="fin-pq">${FIN_SZYBKIE.map(q=>`<button type="button" data-finq="${q}" data-from="sk"${q>mx+0.004?' disabled':''}>${fmt(q)} zł</button>`).join('')}<button type="button" data-finq="all" data-from="sk"${mx<0.01?' disabled':''}>Całość</button></div>
    <form class="fin-pform" data-from="sk"><input name="a" placeholder="Inna kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota"><button type="submit">${sk>0?'Odłóż':'Wyjmij'}</button><button type="button" class="fin-pcancel" data-finprz="">✕</button></form>
    <span class="tr-err" id="finPErr"></span></div>`;
}
function finSkHtml(F){
  const C=FIN.cfg, k=(id,f)=>esc('c|'+id+'|'+f), L=[...F.skL].sort((a,b)=>b.d.localeCompare(a.d)||b.c-a.c);
  const wplaty=L.filter(o=>o.sk>0), suma=wplaty.reduce((a,o)=>a+o.a,0), pierwsza=wplaty.length?wplaty[wplaty.length-1].d:'';
  const tyg=pierwsza?Math.max(1,(finDni(pierwsza,F.td)+1)/7):1, netto=F.skarb-C.ss, tempo=pierwsza?netto/tyg:0;
  const Cele=finSkCele(F.skarb), osiag=Cele.filter(c=>c.brak<=0.004).length, celSuma=Cele.reduce((a,c)=>a+c.k,0), celBrak=Cele.reduce((a,c)=>a+c.brak,0);
  let narast=0; const kiedy=c=>{ narast+=c.brak; if(c.brak<=0.004||tempo<=0.004) return ''; const t=Math.ceil(narast/tempo), d=finD(F.td); d.setDate(d.getDate()+t*7);
    return `za ok. ${t} ${finIleL(t,'tydzień','tygodnie','tygodni')} (${d.toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'})})`; };
  const opis=o=>o.t==='skb'?(o.sk>0?'Odłożone z wolnych oszczędności':'Wyjęte do wolnych oszczędności'):(o.sk>0?'Przelew z konta głównego':'Przelew na konto główne');
  return `<p class="fin-skinfo">Wydzielona część konta oszczędnościowego — nie wlicza się do „Razem” ani do wolnych oszczędności. Wpłacasz przelewem z głównego z zaznaczonym <b>„do skarbonki”</b> albo przyciskiem <b>Odłóż</b> na kafelku Skarbonki (z pieniędzy, które już są na oszczędnościowym).</p>
    <div class="grid g4 px-cells fin-skstat">
      <div class="cell"><span class="label">Odłożone</span><span class="big">${fmt(F.skarb,2)}<small>zł</small></span><p>${wplaty.length} ${finIleL(wplaty.length,'wpłata','wpłaty','wpłat')} · razem ${fmt(suma,2)} zł</p></div>
      <div class="cell"><span class="label">W tym miesiącu</span><span class="big ${finCls(F.skMies)}">${finSign(F.skMies)}<small>zł</small></span><p>${esc(finMName(F.td.slice(0,7)))}</p></div>
      <div class="cell"><span class="label">Średnio</span><span class="big">${fmt(Math.max(0,tempo),2)}<small>zł / tydz.</small></span><p>${pierwsza?`od ${dPL(pierwsza)} · ≈ ${fmt(Math.max(0,tempo)*52/12,0)} zł / mies.`:'policzę po pierwszej wpłacie'}</p></div>
      <div class="cell"><span class="label">Cele</span><span class="big">${osiag}<small>/ ${Cele.length}</small></span><p>${Cele.length?(celBrak>0.004?`do wszystkich brakuje ${fmt(celBrak,2)} zł z ${fmt(celSuma,0)} zł`:`<span class="ic-ok">${icn('cel')} wszystko uzbierane</span>`):'dodaj cel poniżej'}</p></div></div>
    <div class="fin-cele"><h4>Cele skarbonki</h4>
      ${Cele.length?`<ul class="fin-cl">${Cele.map((c,i)=>{ const kt=kiedy(c); return `<li class="fin-ci${c.brak<=0.004?' ok':''}"><span class="fin-cnr">${i+1}</span>
        <div class="fin-cm"><div class="fin-cr"><input class="g-in g-txt fin-cn" data-skcel="${esc(c.id)}|n" value="${esc(c.n)}" placeholder="na co? np. wakacje" maxlength="40" aria-label="Nazwa celu ${i+1}">
            <span class="fin-ck"><input class="g-in g-num" inputmode="decimal" data-skcel="${esc(c.id)}|k" value="${fmt(c.k,2).replace(/[\s\u00a0]/g,'').replace(/,00$/,'')}" aria-label="Kwota celu ${i+1}"><span>zł</span></span></div>
          <div class="fin-cl-row"><input class="g-in g-txt fin-cln" data-skcel="${esc(c.id)}|l" value="${esc(c.l)}" placeholder="wklej link, np. do sklepu (opcjonalnie)" inputmode="url" autocomplete="off" aria-label="Link celu ${i+1}">${finLinkBtn(c.l)}</div>
          <div class="fin-skbar"><i style="width:${c.pct.toFixed(1)}%"></i></div>
          <p>${c.brak<=0.004?`<span class="ic-ok">${icn('cel')} osiągnięty</span>`:`${fmt(c.ma,2)} z ${fmt(c.k,2)} zł (${fmt(c.pct,0)} %) · brakuje ${fmt(c.brak,2)} zł${kt?' · w tym tempie '+kt:''}`}</p></div>
        <div class="fin-cb"><button type="button" class="uk-ik" data-skcelact="up|${esc(c.id)}" aria-label="Cel ${i+1} wyżej" title="Wyżej (ważniejszy)"${i?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button>
          <button type="button" class="uk-ik" data-skcelact="down|${esc(c.id)}" aria-label="Cel ${i+1} niżej" title="Niżej"${i<Cele.length-1?'':' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>
          <button type="button" class="del" data-skcelact="del|${esc(c.id)}" aria-label="Usuń cel ${esc(c.n||i+1)}">×</button></div></li>`; }).join('')}</ul>`:'<p class="nt-none">Brak celów — dodaj pierwszy, a na kafelku Skarbonki pojawi się pasek postępu.</p>'}
      ${Cele.length<12?`<form class="fin-cadd" data-nodraft><input name="n" class="g-in g-txt" placeholder="Nowy cel, np. laptop" maxlength="40" aria-label="Nazwa nowego celu" autocomplete="off"><input name="k" class="g-in g-num" inputmode="decimal" placeholder="kwota zł" aria-label="Kwota nowego celu" autocomplete="off"><button type="submit" class="wz-add">Dodaj cel</button></form>`:''}
      ${Cele.length>1?'<p class="fin-chint">Skarbonka zapełnia cele po kolei — najpierw pierwszy, nadwyżka idzie na następny. Strzałkami ustawiasz, który jest ważniejszy.</p>':''}</div>
    ${L.length?`<ul class="fin-skl">${L.slice(0,8).map(o=>`<li><span class="fin-skd">${esc(dPL(o.d).slice(0,5))}</span><span class="fin-skn">${opis(o)}</span><b class="${o.sk>0?'bk-plus':'bk-minus'}">${o.sk>0?'+':'−'}${fmt(o.a,2)} zł</b></li>`).join('')}${L.length>8?`<li class="fin-skmore">+ ${L.length-8} starszych — w Historii (oznaczone „Skarbonka”)</li>`:''}</ul>`:'<p class="nt-none">Jeszcze nic nie odłożono.</p>'}`;
}

function finRender(){
  let sc=$('#finScrim'), md=$('#finModal');
  if(!finM || !$('#bkPage')){ sc&&sc.remove(); md&&md.remove(); finM=false; if(!bkM) document.body.classList.remove('tr-lock'); return; }
  const a=document.activeElement, key=a&&a.dataset&&a.dataset.fn, inAdd=a&&a.closest&&a.closest('form.fin-add,form.fin-adds'), fname=inAdd&&a.name, fcls=inAdd&&inAdd.className;
  const keep={}; const fa=$('form.fin-add'); if(fa) ['kat','n','k','d'].forEach(n=>keep[n]=fa[n].value);
  const y=md?md.scrollTop:0, fresh=!md;
  if(fresh){ sc=document.createElement('div'); sc.id='finScrim'; sc.className='tr-scrim'; document.body.appendChild(sc);
    md=document.createElement('div'); md.id='finModal'; md.className='tr-modal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Finanse'); document.body.appendChild(md); }
  document.body.classList.add('tr-lock'); md.innerHTML=`<div class="tr-panel bk-panel fin-panel">${finModalHtml()}</div>`; md.scrollTop=fresh?0:y;
  const nf=$('form.fin-add'); if(nf && !fresh) Object.entries(keep).forEach(([n,v])=>{ if(nf[n]&&v!=null) nf[n].value=v; });
  if(key){ const el=md.querySelector(`[data-fn="${CSS.escape(key)}"]`); if(el && el.type!=='checkbox') el.focus(); }
  else if(inAdd){ const el=md.querySelector(`form.${fcls} [name="${fname}"]`); el&&el.focus(); }
  else if(fresh){ const f=md.querySelector('form.fin-add [name="a"]'); if(f && matchMedia('(pointer:fine)').matches) setTimeout(()=>f.focus(),30); }
}
function finCard(){ const F=finCalc();
  return `<span class="bk-cbil">${fmt(F.razem,2)} zł</span><span class="calc-count">główne ${fmt(F.saldo.glowne,2)} · oszczędn. ${fmt(F.wolne,2)}${F.skarb>0.004?` · skarbonka ${fmt(F.skarb,2)}`:''}</span><span class="calc-count ${F.zostaje<-0.004?'bk-minus':''}">zostaje do ${dPL(F.eom).slice(0,5)}: ${fmt(F.zostaje,2)} zł</span>`; }
function finRefresh(){ const c=$('#finCard'); if(c) c.innerHTML=finCard(); const w=$('#wfData'); if(w) w.innerHTML=finWidgetData(); if(finM) finRender(); }

/* ——— STRONA GŁÓWNA: widżet „Szybki wydatek” (wywoływany w pStart, js/03) ———
   Ten sam zapis co formularz w Finansach (FIN.ops + chmura), zawsze z dzisiejszą datą.
   Pod formularzem: ile dziś wydane, ile zostaje do końca miesiąca i dzisiejsze wpisy (× = usuń). */
function widgetFin(){ return `<article class="widget w-fin" id="wFin">${finWidgetInner()}</article>`; }
function finWidgetInner(){
  const konto=store.get('finKonto','glowne');
  return `<div class="w-head"><span class="label">Szybki wydatek</span><a class="w-sub wf-open" href="#pieniadze">Pieniądze →</a></div>
    <form class="fin-qadd" autocomplete="off">
      <input name="a" placeholder="Kwota" inputmode="decimal" aria-label="Kwota wydatku" required>
      <select name="kat" aria-label="Kategoria">${finKatOpts('wyd', store.get('finQKat','Jedzenie'))}</select>
      <input name="n" placeholder="Opis (opcjonalnie)" aria-label="Opis" maxlength="80">
      <select name="k" aria-label="Konto">${Object.entries(FIN_KR).map(([v,n])=>`<option value="${v}"${v===konto?' selected':''}>${n}</option>`).join('')}</select>
      <button type="submit">Dodaj</button><span class="tr-err" id="finQErr"></span></form>
    <div id="wfData">${finWidgetData()}</div>`;
}
/* część odświeżana po każdej zmianie (formularz zostaje nietknięty, żeby nie gubić wpisywanej kwoty) */
function finWidgetData(){
  const F=finCalc(), td=F.td;
  const dzis=FIN.ops.filter(o=>o.t==='wyd' && o.d===td).sort((a,b)=>b.c-a.c);
  const dzisSuma=F.liczone.filter(o=>o.t==='wyd' && o.d===td).reduce((s,o)=>s+o.a,0);
  return `${typeof finWyWidget==='function'?finWyWidget():''}<div class="wf-sum"><div><span class="label">Dziś wydane</span><b class="${dzisSuma?'bk-minus':''}">${fmt(dzisSuma,2)} zł</b></div>
      <div><span class="label">Zostaje do końca miesiąca</span><b class="${finCls(F.zostaje)}">${fmt(F.zostaje,2)} zł</b><small>${fmt(F.zostaje/F.dniDoKonca,2)} zł / dzień</small></div></div>
    ${dzis.length?`<ul class="wf-list">${dzis.map(o=>`<li><span class="fin-tag">${esc(o.kat||'Inne')}</span><span class="wf-n">${esc(o.n)}</span><span class="wf-k">${FIN_KR[o.k]}</span><b>−${fmt(o.a,2)}</b><button type="button" class="g-del" data-findel="${esc(o.id)}" aria-label="Usuń wydatek">×</button></li>`).join('')}</ul>`:''}`;
}

/* ——— zapis zmian ——— */
function finUpdO(id, fn){ const x=FIN.ops.find(o=>o.id===id); if(!x) return; const n={...x}; fn(n); const f=finONorm(id,n); FIN.ops=FIN.ops.map(o=>o.id===id?f:o); saveFin(); finRefresh(); finPushO(f); }
function finUpdS(id, fn){ const x=FIN.stale.find(o=>o.id===id); if(!x) return; const n={...x}; fn(n); const f=finSNorm(id,n); FIN.stale=FIN.stale.map(o=>o.id===id?f:o); saveFin(); finRefresh(); finPushS(f); }
function finUpdCfg(fn){ const n={...FIN.cfg}; fn(n); n.u=Date.now(); FIN.cfg=finCfgNorm(n); saveFin(); finRefresh(); finPushCfg(); }

document.addEventListener('submit', e=>{
  const f=e.target;
  if(f.matches('form.fin-pform')){ e.preventDefault(); return finPrzelej(f.dataset.from, bkNum(f.a.value)); }
  if(f.matches('form.fin-adds')){ e.preventDefault();
    const a=bkNum(f.a.value), dz=Math.round(bkNum(f.dz.value)), n=f.n.value.trim();
    if(!n){ f.n.focus(); return; } if(isNaN(a)||a<=0){ $('#finErrS').textContent='Wpisz kwotę większą od zera.'; f.a.focus(); return; }
    if(isNaN(dz)||dz<1||dz>31){ $('#finErrS').textContent='Dzień miesiąca: 1–31.'; f.dz.focus(); return; }
    /* pierwszy raz: w tym miesiącu (liczy się, jeśli dzień już minął — i jest po dniu „stan na”) */
    const t0=finD(todayISO()), od=finISO(new Date(t0.getFullYear(), t0.getMonth(), 1));
    const x=finSNorm(uid('fs'),{n, t:f.t.value, a, dz, k:f.k.value, kat:'', od, do:'', o:Date.now()});
    FIN.stale=[...FIN.stale,x]; saveFin(); finRefresh(); finPushS(x);
    setTimeout(()=>{ const i=$('form.fin-adds [name="n"]'); i&&i.focus(); },0); return; }
  if(f.matches('form.fin-qadd')){ e.preventDefault();
    const a=bkNum(f.a.value); if(isNaN(a)||a<=0){ $('#finQErr').textContent='Wpisz kwotę większą od zera.'; f.a.focus(); return; }
    store.set('finKonto',f.k.value); store.set('finQKat',f.kat.value);
    const o=finONorm(uid('fo'),{t:'wyd', k:f.k.value, d:todayISO(), a, kat:f.kat.value, n:f.n.value.trim(), c:Date.now()});
    f.a.value=''; f.n.value=''; $('#finQErr').textContent='';
    FIN.ops=[...FIN.ops,o]; saveFin(); finRefresh(); finPushO(o);
    setTimeout(()=>{ const i=$('form.fin-qadd [name="a"]'); i&&i.focus(); },0); return; }
  if(!f.matches('form.fin-add')) return; e.preventDefault();
  const a=bkNum(f.a.value), t=f.t.value==='wpl'?'wpl':'wyd';
  if(isNaN(a)||a<=0){ $('#finErr').textContent='Wpisz kwotę większą od zera.'; f.a.focus(); return; }
  finTyp=t; store.set('finTyp',t); store.set('finKonto',f.k.value);
  const o=finONorm(uid('fo'),{t, k:f.k.value, d:f.d.value||todayISO(), a, kat:f.kat.value, n:f.n.value.trim(), c:Date.now()});
  FIN.ops=[...FIN.ops,o]; if(o.d.slice(0,7)!==finMies && o.d<=todayISO()) finMies=o.d.slice(0,7);
  f.a.value=''; f.n.value='';
  saveFin(); finRefresh(); finPushO(o);
  setTimeout(()=>{ const i=$('form.fin-add [name="a"]'); i&&i.focus(); },0);
});
document.addEventListener('change', e=>{
  const el=e.target;
  if(el.dataset && el.dataset.skcel){ const [id,f]=el.dataset.skcel.split('|'), v=el.value;   /* edycja celu skarbonki */
    return void setTimeout(()=>finUpdCfg(c=>{ c.skCele=c.skCele.map(x=>{ if(x.id!==id) return x; if(f==='n') return {...x, n:String(v).trim()}; if(f==='l') return {...x, l:finLink(v)}; const n=bkNum(v); return (!isNaN(n)&&n>0)?{...x, k:n}:x; }); }),0); }
  if(el.name==='t' && el.closest('form.fin-add')){ finTyp=el.value; store.set('finTyp',finTyp); const fm=el.closest('form'); fm.dataset.t=finTyp; fm.kat.innerHTML=finKatOpts(finTyp); return; }
  if(el.dataset && el.dataset.finsk){ store.set(el.dataset.finsk, el.checked?'1':'0'); return finRender(); }
  const key=el.dataset&&el.dataset.fn; if(!key) return;
  const [kind,id,f]=key.split('|'), v=el.type==='checkbox'?el.checked:el.value;
  setTimeout(()=>{
    if(kind==='s') finUpdS(id, x=>{ if(f==='a'){ const n=bkNum(v); if(!isNaN(n)&&n>0) x.a=n; } else if(f==='dz'){ const n=Math.round(bkNum(v)); if(n>=1&&n<=31) x.dz=n; }
      else if(f==='od'){ if(finIso(v)) x.od=v; } else if(f==='do'){ x.do=finIso(v)?v:''; } else if(f==='t'){ x.t=v; const L=v==='wpl'?FIN_KAT_WPL:FIN_KAT_WYD; if(!L.includes(x.kat)) x.kat=''; } else if(f==='n'){ if(String(v).trim()) x.n=String(v).trim(); } else x[f]=String(v).trim(); });
    else if(kind==='c') finUpdCfg(c=>{ if(f==='ss'){ const n=String(v).trim()?bkNum(v):0; if(!isNaN(n)&&n>=0) c[f]=n; return; } if(f==='sg'||f==='so'){ const n=String(v).trim()?bkNum(v):0; if(!isNaN(n)) c[f]=n; } else if(f==='od'){ if(finIso(v)) c.od=v; } else c[f]=!!v; });
    else finUpdO(id, o=>{ if(f==='a'){ const n=bkNum(v); if(!isNaN(n)&&n>0) o.a=n; } else if(f==='d'){ if(finIso(v)) o.d=v; } else if(f==='kat'||f==='n'){ o[f]=String(v).trim(); } else if(f==='k'){ o.k=v; } });
  },0);
});
document.addEventListener('click', e=>{
  if(e.target.id==='finScrim' || e.target.id==='finModal'){ finM=false; return finRender(); }
  const hit=e.target.closest&&e.target.closest('rect.fin-hit'); if(hit) return finTipShow(hit);
  const act=e.target.closest('[data-finact]'); if(act){ finM=act.dataset.finact==='open'; finPrz=null; finPrzMsg=null; if(finM) finMies=todayISO().slice(0,7); return finRender(); }
  const pb=e.target.closest('[data-finprz]'); if(pb){ finPrz=pb.dataset.finprz||null; finRender(); if(finPrz) setTimeout(()=>{ const i=$('form.fin-pform [name="a"]'); i&&matchMedia('(pointer:fine)').matches&&i.focus(); },0); return; }
  const sb=e.target.closest('[data-finskk]'); if(sb){ store.set('finSkKier', sb.dataset.finskk); return finRender(); }
  const qb=e.target.closest('[data-finq]'); if(qb){ const from=qb.dataset.from; return finPrzelej(from, qb.dataset.finq==='all'?finR(finPrzMax(from,finCalc())):+qb.dataset.finq); }
  const ub=e.target.closest('[data-finundo]'); if(ub){ const id=ub.dataset.finundo; FIN.ops=FIN.ops.filter(o=>o.id!==id); finPrzMsg=null; saveFin(); finRefresh(); cloud(db=>db.collection('finOps').doc(id).delete()); return; }
  const ob=e.target.closest('[data-fino]'); if(ob){ finOkres=ob.dataset.fino; store.set('finOkres',finOkres); return finRender(); }
  const kb=e.target.closest('[data-fink]'); if(kb){ finK=kb.dataset.fink; store.set('finK',finK); return finRender(); }
  const mb=e.target.closest('[data-finm]'); if(mb){ const [y,m]=finMies.split('-').map(Number), x=new Date(y, m-1+(+mb.dataset.finm), 1); finMies=finISO(x).slice(0,7); return finRender(); }
  const bs=e.target.closest('[data-findels]');
  if(bs){ if(!bs.dataset.finarm){ bs.dataset.finarm='1'; bs.textContent='Usuń?'; bs.classList.add('armed'); bs.title='Usunie też tę pozycję z minionych miesięcy — żeby zakończyć, ustaw datę „Do”';
      setTimeout(()=>{ if(bs.isConnected){ delete bs.dataset.finarm; bs.textContent='×'; bs.classList.remove('armed'); } },3000); return; }
    const id=bs.dataset.findels; FIN.stale=FIN.stale.filter(x=>x.id!==id); saveFin(); finRefresh(); cloud(db=>db.collection('finStale').doc(id).delete()); return; }
  const b=e.target.closest('[data-findel]'); if(!b) return;
  if(!b.dataset.finarm){ b.dataset.finarm='1'; b.textContent='Usuń?'; b.classList.add('armed');
    setTimeout(()=>{ if(b.isConnected){ delete b.dataset.finarm; b.textContent='×'; b.classList.remove('armed'); } },3000); return; }
  const id=b.dataset.findel; FIN.ops=FIN.ops.filter(o=>o.id!==id); saveFin(); finRefresh(); cloud(db=>db.collection('finOps').doc(id).delete());
});
document.addEventListener('keydown', e=>{
  if(!finM) return;
  if(e.key==='Escape'){ e.stopPropagation(); finM=false; finRender(); return; }
  if(e.key==='Enter' && e.target.matches && e.target.matches('#finModal input[data-fn]')){ e.preventDefault(); e.target.blur(); }
}, true);

/* dymek na wykresie */
function finTipShow(r0){ const box=r0.closest('.fin-chart'), tip=box&&box.querySelector('.fin-tip'); if(!tip) return;
  const r=r0.getBoundingClientRect(), b=box.getBoundingClientRect();
  tip.innerHTML=`<b class="${r0.dataset.fb[0]==='−'?'bk-minus':''}">${r0.dataset.fb} zł</b><span>${r0.dataset.ft}</span><i class="bk-minus">wydatki ${r0.dataset.fw} zł</i><i class="bk-plus">wpływy ${r0.dataset.fp} zł</i>`;
  tip.hidden=false; let x=r.left+r.width/2-b.left+box.scrollLeft; const w=tip.offsetWidth/2+6; x=Math.min(Math.max(x,w),box.scrollWidth-w);
  tip.style.left=x+'px'; tip.style.top=(r.top-b.top+40)+'px'; tip.classList.remove('below'); }
const finTipHide = () => { const t=$('#finTip'); if(t) t.hidden=true; };
document.addEventListener('mouseover', e=>{ if(!finM) return; const c=e.target.closest&&e.target.closest('rect.fin-hit'); if(c) finTipShow(c); else if(e.target.closest&&!e.target.closest('.fin-tip')) finTipHide(); });
document.addEventListener('focusin', e=>{ if(e.target.matches&&e.target.matches('rect.fin-hit')) finTipShow(e.target); });
document.addEventListener('focusout', e=>{ if(e.target.matches&&e.target.matches('rect.fin-hit')) finTipHide(); });

/* cele skarbonki: dodawanie, kolejność, usuwanie */
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('.fin-cadd')) return; e.preventDefault();
  const k=bkNum(f.elements.k.value); if(isNaN(k)||k<=0){ f.elements.k.focus(); return; }
  const n=f.elements.n.value.trim(); finUpdCfg(c=>{ c.skCele=[...c.skCele, {id:uid('c'), n, k}]; }); const q=$('.fin-cadd [name=n]'); q&&q.focus({preventScroll:true}); });
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('[data-skcelact]'); if(!b||b.disabled) return; const [a,id]=b.dataset.skcelact.split('|');
  if(a==='del'){ if(!b.dataset.pewne){ b.dataset.pewne='1'; b.textContent='Usunąć?'; b.classList.add('armed'); setTimeout(()=>{ if(b.isConnected){ delete b.dataset.pewne; b.textContent='×'; b.classList.remove('armed'); } },3000); return; }
    return finUpdCfg(c=>{ c.skCele=c.skCele.filter(x=>x.id!==id); }); }
  finUpdCfg(c=>{ const L=[...c.skCele], i=L.findIndex(x=>x.id===id), j=i+(a==='up'?-1:1); if(i<0||j<0||j>=L.length) return; [L[i],L[j]]=[L[j],L[i]]; c.skCele=L; }); });
