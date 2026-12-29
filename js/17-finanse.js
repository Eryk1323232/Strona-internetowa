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
   Okienko ma zakładki (FIN_TABS / finTab), jedna funkcja finTab… na zakładkę; wpisy to wiersze, klik otwiera pola edycji (finEd).
   Przelew między kontami: przycisk „Przelej” w wierszu konta (Przegląd) (szybkie kwoty FIN_SZYBKIE, „Całość”, inna kwota, „Cofnij”).
   SKARBONKA — wydzielona część konta oszczędnościowego (nie jest osobnym kontem w banku):
     op.sk = +1 pieniądze trafiają do skarbonki, −1 wychodzą ze skarbonki, 0 — nie dotyczy.
     • przelew główne → oszczędn. z zaznaczonym „do skarbonki” (sk +1)
     • przelew oszczędn. → główne z zaznaczonym „ze skarbonki” (sk −1)
     • t 'skb' — przełożenie wewnątrz oszczędnościowego (wolne ↔ skarbonka), saldo konta się nie zmienia
     F.skarb = cfg.ss (stan skarbonki w dniu „od”) + suma sk×a;  F.wolne = oszczędn. − skarbonka.
     „Razem” i karta Pieniędzy liczą główne + WOLNE oszczędności (skarbonka osobno).
     cfg.skCele — osobne skarbonki [{id, n nazwa, k ile zebrać, l link, b kwota początkowa}]; każda ma własne pieniądze:
     ma = b + operacje z op.cel === id. Reszta F.skarb to „Bez celu”. Przesunięcie między skarbonkami zmienia tylko b. W Arkuszu lista leci jako tekst JSON.
     Do v148 była jedna pula wypełniająca cele po kolei; finSkZamroz() przy pierwszej zmianie zapisuje tamten podział w b (cfg.skM=1).
     (Dawne pola skCel / skNa — jeden cel — są zamieniane na pierwszą pozycję listy.)
   PORTFEL — gotówka, wydzielona część konta głównego (jak skarbonka na oszczędnościowym, ale liczy się w „Razem” i „Zostaje”):
     op.pf = +1 gotówki przybywa, −1 ubywa, 0 — nie dotyczy. Wydatek/wpływ z kontem „Portfel” zapisuje się jako k 'glowne' + pf.
     • t 'got' — wypłata z bankomatu (pf +1) albo wpłata gotówki na konto (pf −1), saldo konta głównego się nie zmienia
     • t 'wyr' z pf — gotówka, której wcześniej nie było na stronie (zmienia saldo, nie jest wpływem)
     F.portfel = suma pf×a;  F.karta = główne − portfel (tyle powinno być w banku — z tym porównuje „Wyrównaj”).
     Panel finPfHtml(): wpisujesz, ile masz, a strona pyta, skąd różnica (finPfZapisz).
   Kategorie: FIN_KAT_WYD (wydatki) i FIN_KAT_WPL (wpływy) niżej.
   Strona główna: widżet „Szybki wydatek” (widgetFin) — wpis trafia do FIN.ops, czyli prosto do Finansów.
   Operacje z przyszłą datą = zaplanowane: nie zmieniają salda dziś, ale liczą się w „zostaje”.
   ════════════════════════════════════════════════════════════════════════ */

const FIN_KONTA = {glowne:'Konto główne', oszcz:'Oszczędnościowe'};
const FIN_KR = {glowne:'Główne', oszcz:'Oszczędn.'};
const FIN_TYP = {wyd:'Wydatek', wpl:'Wpływ', prz:'Przelew', skb:'Skarbonka', wyr:'Wyrównanie', got:'Gotówka'};
const FIN_KAT_WYD = ['Jedzenie','Transport','Mieszkanie','Studia','Zakupy','Rozrywka','Inne'];   /* kategorie wydatków — dopisz/usuń tutaj */
const FIN_KAT_WPL = ['Stypendium','Praca','Od rodziców','Inne'];
/* lista <option> kategorii dla rodzaju operacji; nietypowa kategoria ze starszego wpisu zostaje na liście */
const finKatOpts = (t, cur='') => { const L=t==='wpl'?FIN_KAT_WPL:FIN_KAT_WYD; return (cur&&!L.includes(cur)?[cur,...L]:L).map(x=>`<option value="${esc(x)}"${x===cur?' selected':''}>${esc(x)}</option>`).join(''); };
const FIN_OKRES = {d:['Dziennie','dzień',1], t:['Tygodniowo','tydzień',7], m:['Miesięcznie','miesiąc',30]};   /* [2] używane tylko dla d/t — miesiąc liczy finAvg z pełnych miesięcy */
const finIso = v => /^\d{4}-\d{2}-\d{2}$/.test(v);
const finR = v => Math.round((+v||0)*100)/100;
function finCeleNorm(v){ let L=v.skCele; if(typeof L==='string'){ try{ L=JSON.parse(L); }catch(e){ L=null; } }
  if(!Array.isArray(L)) L=finR(v.skCel)>0?[{id:'c1', n:v.skNa, k:v.skCel}]:[];   /* stary pojedynczy cel */
  return L.filter(c=>c&&finR(c.k)>0).slice(0,12).map((c,i)=>({id:String(c.id||'c'+(i+1)), n:String(c.n||'').slice(0,40), k:finR(c.k), l:finLink(c.l), b:finR(c.b)})); }
/* link przy celu (np. do produktu w sklepie): tylko http(s) */
const finLink = v => { const t=String(v||'').trim(); if(!t) return ''; const u=/^https?:\/\//i.test(t)?t:'https://'+t; try{ const x=new URL(u); return /^https?:$/.test(x.protocol)&&x.hostname.includes('.')?x.href.slice(0,500):''; }catch(e){ return ''; } };
const finLinkBtn = (l, cls='') => l?`<a class="fin-link ${cls}" href="${esc(l)}" target="_blank" rel="noopener noreferrer" title="${esc(l)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.5 9.5a3 3 0 0 0 4.2 0l2.3-2.3a3 3 0 0 0-4.2-4.2l-.9.9M9.5 6.5a3 3 0 0 0-4.2 0L3 8.8a3 3 0 0 0 4.2 4.2l.9-.9"/></svg>${esc(new URL(l).hostname.replace(/^www\./,''))}</a>`:'';
const finCfgNorm = (v={}) => ({od:finIso(v.od)?v.od:todayISO(), sg:finR(v.sg), so:finR(v.so), ss:Math.max(0,finR(v.ss)), skCele:finCeleNorm(v), skM:v.skM?1:0, slowa:finSlowaNorm(v.slowa), wy:finWyNorm(v.wy), zak:v.zak!==false, sub:v.sub!==false, u:+v.u||0});
/* słowa → kategorie (szybkie dodawanie w wyszukiwarce, js/36): [{w słowo/fraza małymi literami, kat}]; w Arkuszu jako tekst JSON */
function finSlowaNorm(L){ if(typeof L==='string'){ try{ L=JSON.parse(L); }catch(e){ L=[]; } } if(!Array.isArray(L)) return [];
  const byl=new Set(); return L.map(x=>({w:String(x&&x.w||'').trim().toLowerCase().slice(0,40), kat:String(x&&x.kat||'').slice(0,40)})).filter(x=>x.w&&x.kat&&!byl.has(x.w)&&byl.add(x.w)).slice(0,200); }
/* wyjazdy (js/58): [{id, n nazwa, od, do, b budżet (0 = bez), x [id wpisów pominiętych], p [id wcześniejszych wydatków dołączonych ręcznie]}]; w Arkuszu jako tekst JSON */
function finWyNorm(L){ if(typeof L==='string'){ try{ L=JSON.parse(L); }catch(e){ L=[]; } } if(!Array.isArray(L)) return [];
  return L.filter(w=>w&&finIso(w.od)).slice(0,60).map((w,i)=>{ const od=w.od, d=finIso(w.do)&&w.do>=od?w.do:od;
    return {id:String(w.id||'w'+(i+1)), n:String(w.n||'Wyjazd').slice(0,50), od, do:d, b:Math.max(0,finR(w.b)), x:(Array.isArray(w.x)?w.x:[]).map(String).slice(0,500), p:(Array.isArray(w.p)?w.p:[]).map(String).slice(0,200)}; }); }
/* skarbonki z kwotami: ma = ile w niej jest, pct, brak; wynik.bez = pieniądze bez celu */
const FIN_SK_OD = new Date(2026,11,28).getTime();   /* cele założone od tego dnia zaczynają od zera także przed przejściem na osobne kwoty */
function finSkCele(F){
  let rest=Math.max(0,F.skarb), suma=0; const nowy=id=>parseInt(id.slice(1,-4),36)>=FIN_SK_OD;
  const L=FIN.cfg.skCele.map(c=>{ let ma; if(FIN.cfg.skM) ma=finR(c.b+F.skL.reduce((a,o)=>o.cel===c.id?a+o.sk*o.a:a,0)); else { ma=nowy(c.id)?0:Math.min(rest,c.k); rest=finR(rest-ma); }
    suma+=ma; return {...c, ma, brak:Math.max(0,finR(c.k-ma)), pct:Math.max(0,Math.min(100,ma/c.k*100))}; });
  L.bez=finR(F.skarb-suma); return L; }
function finSkZamroz(){ if(FIN.cfg.skM) return; const L=finSkCele(finCalc()); FIN.cfg={...FIN.cfg, skM:1, skCele:L.map(({id,n,k,l,ma})=>({id,n,k,l,b:ma}))}; }
const finSkNazwa = id => { const c=id&&FIN.cfg.skCele.find(x=>x.id===id); return c?(c.n||'Bez nazwy'):''; };
const finONorm = (id,v={}) => { const t=FIN_TYP[v.t]?v.t:'wyd', k=t==='skb'?'oszcz':t==='got'?'glowne':(FIN_KONTA[v.k]?v.k:'glowne'), s=+v.sk||0;   /* k 'portfel' = główne + pf */
  const sk=t==='wyr'||t==='skb'?(s<0?-1:1):t==='prz'?(k==='glowne'&&s>0?1:k==='oszcz'&&s<0?-1:0):0, g=k==='glowne'&&(+v.pf||v.k==='portfel');
  const pf=t==='got'?(+v.pf<0?-1:1):!g?0:t==='wyd'?-1:t==='wpl'?1:t==='wyr'?sk:0;
  return {id, t, k, d:finIso(v.d)?v.d:todayISO(), a:Math.abs(finR(v.a)), kat:String(v.kat||'').slice(0,40), n:String(v.n||'').slice(0,80), c:+v.c||0, sk, pf, cel:sk&&t!=='wyr'?String(v.cel||''):''}; };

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
  const portfel=finR(liczone.reduce((a,o)=>a+(o.pf||0)*o.a,0)), karta=finR(saldo.glowne-portfel);
  return {all, liczone, plan, saldo, portfel, karta, poMies, przMies, po, skL, skarb, wolne, skMies, razem:finR(saldo.glowne+wolne), zostaje:po.glowne, planSub, planStale, planInne, dniDoKonca, eom, td, od, dni, mies, wyd, wpl};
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

/* ——— okienko: zakładki (finTab), a w nich czytelne wiersze; klik w wiersz (finEd) rozwija pola edycji ——— */
const FIN_TABS = [['prz','Przegląd'],['his','Historia'],['sta','Statystyki'],['stl','Stałe'],['ska','Skarbonki'],['wyj','Wyjazdy'],['ust','Ustawienia']];
let finTab='prz', finEd='';                         /* finEd: 'o|id' operacja, 's|id' stała pozycja, 'g|id' cel skarbonki */
const finDetSt={};                                  /* rozwijane bloki, które użytkownik otworzył/zamknął (do odświeżenia strony) */
const finDet = (key, tytul, tresc, def=false, cls='') => `<details class="fin-det ${cls}" data-findet="${esc(key)}"${(key in finDetSt?finDetSt[key]:def)?' open':''}><summary>${tytul}</summary><div class="fin-detb">${tresc}</div></details>`;
document.addEventListener('toggle', e=>{ const k=e.target.dataset&&e.target.dataset.findet; if(k) finDetSt[k]=e.target.open; }, true);
const finKw = v => (v<-0.004?'−':'')+fmt(Math.abs(v),2);
const finPole = v => fmt(v,2).replace(/[\s\u00a0]/g,'');
const finFl = (lab, pole, cls='') => `<label class="fin-fl ${cls}"><span class="label">${lab}</span>${pole}</label>`;
/* zPf: także „Portfel” (wpisy; stałe pozycje idą zawsze z konta) */
const finKontoOpts = (cur, zPf) => Object.entries(zPf?{glowne:FIN_KONTA.glowne, portfel:'Portfel (gotówka)', oszcz:FIN_KONTA.oszcz}:FIN_KONTA).map(([v,n])=>`<option value="${v}"${v===cur?' selected':''}>${n}</option>`).join('');

function finModalHtml(){
  const F=finCalc(), T={prz:finTabPrz, his:finTabHis, sta:finTabSta, stl:finStaleHtml, ska:finSkHtml, wyj:finWyHtml, ust:finTabUst};
  return `<div class="tr-top"><div><span class="label">Pieniądze</span><h2>Finanse</h2></div><button type="button" class="tr-x" data-finact="close" aria-label="Zamknij">✕</button></div>
    <div class="fin-tabs"><div class="seg" role="tablist" aria-label="Działy finansów">${FIN_TABS.map(([k,n])=>`<button type="button" role="tab" data-fintab="${k}" aria-selected="${finTab===k}">${n}</button>`).join('')}</div></div>
    <div class="fin-tresc" role="tabpanel">${T[finTab](F)}</div>`;
}

/* bilans dnia: wpływy i wydatki z listy operacji (bez przelewów, wypłat z bankomatu i wyrównań) */
const finBil = L => { const s=t=>finR(L.filter(o=>o.t===t).reduce((a,o)=>a+o.a,0)), p=s('wpl'), w=s('wyd'); return {p, w, b:finR(p-w)}; };
const finBilHtml = B => `<span class="fin-bil"><i class="bk-plus">+${fmt(B.p,2)}</i> <i class="bk-minus">−${fmt(B.w,2)}</i></span>`;

/* ——— wiersz operacji (Przegląd i Historia) ——— */
function finWiersz(o, F, zData){
  const k=f=>esc('o|'+o.id+'|'+f), pre=o.d<FIN.cfg.od, fut=o.d>F.td, ruch=o.t==='prz'||o.t==='skb'||o.t==='got';
  const s=o.t==='wpl'?1:o.t==='wyd'?-1:o.t==='wyr'?o.sk:ruch&&o.t==='prz'&&finTab==='his'&&finK!=='all'?(o.k===finK?-1:1):0;
  const trasa=o.t==='got'?(o.pf>0?'Konto → Portfel':'Portfel → Konto'):o.t==='skb'?(o.sk>0?`Oszczędnościowe → ${finSkNazwa(o.cel)||'Skarbonka'}`:`${finSkNazwa(o.cel)||'Skarbonka'} → Oszczędnościowe`):o.sk>0?`Główne → ${finSkNazwa(o.cel)||'Skarbonka'}`:o.sk<0?`${finSkNazwa(o.cel)||'Skarbonka'} → Główne`:`${FIN_KR[o.k]} → ${FIN_KR[o.k==='glowne'?'oszcz':'glowne']}`;
  const kat=ruch?(o.t==='skb'?'Skarbonka':o.t==='got'?'Gotówka':'Przelew'):o.t==='wyr'?(o.pf?'Doliczona gotówka':'Wyrównanie z bankiem'):(o.kat||'Inne');
  const tyt=o.t==='wyr'?kat:o.n||(ruch?trasa:kat);
  const pod=[zData?(o.d===F.td?'dziś':finD(o.d).toLocaleDateString('pl-PL',{day:'numeric',month:'short'})):'', tyt===kat?'':kat, !ruch&&o.k==='oszcz'?FIN_KONTA.oszcz:'', !ruch&&o.pf&&o.t!=='wyr'?'gotówka':'',
    o.auto==='zak'?'z Zakładów':o.auto==='sub'?'z Subskrypcji':o.auto?'stała pozycja':'', fut?'zaplanowane':'', pre?'przed dniem „stan na”, nie liczy się':''].filter(Boolean).join(' · ');
  const srodek=`<span class="fin-rn"><b>${esc(tyt)}</b>${pod?`<small>${esc(pod)}</small>`:''}</span><span class="fin-ra ${s>0?'bk-plus':''}">${s>0?'+':s<0?'−':''}${fmt(o.a,2)} zł</span>`;
  const cls=`${fut||pre?' przyg':''}${s?'':' ruch'}`;
  if(o.auto) return `<div class="fin-row stat${cls}">${srodek}</div>`;
  const open=finEd==='o|'+o.id;
  const pola=!open?'':`<div class="fin-edit">
      ${ruch||o.t==='wyr'?'':finFl('Kategoria',`<select data-fn="${k('kat')}">${finKatOpts(o.t, o.kat||'Inne')}</select>`)}
      ${o.t==='wyr'?'':finFl('Opis',`<input data-fn="${k('n')}" value="${esc(o.n)}" placeholder="bez opisu" maxlength="80">`)}
      ${finFl('Kwota',`<input class="g-num" inputmode="decimal" data-fn="${k('a')}" value="${finPole(o.a)}">`)}
      ${ruch||o.t==='wyr'?'':finFl('Konto',`<select data-fn="${k('k')}">${finKontoOpts(o.pf?'portfel':o.k,true)}</select>`)}
      ${finFl('Data',`<input type="date" data-fn="${k('d')}" value="${esc(o.d)}">`)}
      <button type="button" class="g-del fin-usun" data-findel="${esc(o.id)}" data-lab="Usuń">Usuń</button></div>`;
  return `<button type="button" class="fin-row${cls}" data-fined="o|${esc(o.id)}" aria-expanded="${open}">${srodek}</button>${pola}`;
}
const finKatLista = (L, max) => { const KT={}; L.forEach(o=>{ const n=o.kat||'Bez kategorii'; KT[n]=(KT[n]||0)+o.a; });
  const kt=Object.entries(KT).sort((a,b)=>b[1]-a[1]), sum=kt.reduce((s,x)=>s+x[1],0), mx=kt.length?kt[0][1]:1;
  return kt.length?`<div class="fin-kat-l">${kt.slice(0,max||99).map(([n,v])=>`<div class="fin-kr"><span class="fin-kn">${esc(n)}</span><span class="fin-kv">${fmt(v,2)} zł <small>${Math.round(v/sum*100)}%</small></span><span class="bk-bar"><i style="width:${(v/mx*100).toFixed(1)}%"></i></span></div>`).join('')}</div>`:'<p class="nt-none">Brak wydatków.</p>'; };

/* ——— Przegląd: ile zostaje, dodawanie, konta, ostatnie wpisy ——— */
function finTabPrz(F){
  const C=FIN.cfg, plan=[Math.abs(F.planStale)>0.004?`stałe ${finSign(F.planStale)} zł`:'', F.planSub?`subskrypcje −${fmt(F.planSub,2)} zł`:'', Math.abs(F.planInne)>0.004?`zaplanowane ${finSign(F.planInne)} zł`:''].filter(Boolean).join(' · ');
  const B=finBil(F.liczone.filter(o=>o.d===F.td));
  const hero=`<div class="fin-hero tri"><div class="${F.zostaje<-0.004?'over':''}"><span class="label">Zostaje do ${dPL(F.eom).slice(0,5)}</span><b class="fin-hk">${finKw(F.zostaje)} zł</b>
      <p>${F.zostaje>0?`około ${fmt(F.zostaje/F.dniDoKonca,2)} zł na dzień (${F.dniDoKonca} ${F.dniDoKonca===1?'dzień':'dni'})`:'na koncie głównym zabraknie pieniędzy'}</p>${plan?`<p class="fin-hp">po odliczeniu: ${plan}</p>`:''}</div>
    <div><span class="label">Bilans dnia</span><b class="fin-hk ${finCls(B.b)}">${finSign(B.b)} zł</b><p>${finBilHtml(B)}</p><button type="button" class="fin-wiecej" data-fintab="his">Poprzednie dni →</button></div>
    <div><span class="label">Razem</span><b class="fin-hk">${finKw(F.razem)} zł</b><p>${F.skarb>0.004?'oba konta, bez skarbonki':'oba konta'}</p>${C.u?'':'<p class="fin-hp">Ustaw salda początkowe w Ustawieniach.</p>'}</div></div>`;
  const add=`<form class="fin-add" data-t="${finTyp}">
    <div class="bk-typ fin-typ" role="radiogroup" aria-label="Rodzaj operacji">${['wyd','wpl'].map(v=>`<label class="t-${v}"><input type="radio" name="t" value="${v}"${finTyp===v?' checked':''}><span>${FIN_TYP[v]}</span></label>`).join('')}</div>
    <input name="a" placeholder="Kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota" required>
    <select name="kat" class="fin-kat" aria-label="Kategoria">${finKatOpts(finTyp)}</select>
    <input name="n" placeholder="Opis (opcjonalnie)" autocomplete="off" aria-label="Opis" maxlength="80">
    <select name="k" class="fin-konto" aria-label="Konto">${finKontoOpts(store.get('finKonto','glowne'),true)}</select>
    <input name="d" type="date" value="${todayISO()}" aria-label="Data" required>
    <button type="submit">Dodaj</button><span class="tr-err" id="finErr"></span></form>`;
  const btn=(id,n)=>`<button type="button" class="fin-pbtn${finPrz===id?' on':''}" data-finprz="${finPrz===id?'':id}" aria-expanded="${finPrz===id}">${n}</button>`;
  const konto=kk=>{ const osz=kk==='oszcz', v=osz?F.wolne:F.karta, pf=!osz&&Math.abs(F.portfel)>0.004;
    return `<div class="fin-kto"><div class="fin-kg"><span class="fin-rn"><b>${FIN_KONTA[kk]}${osz&&F.skarb>0.004?` <span class="fin-razsk" title="Całe konto w banku: wolne + skarbonka">(${fmt(F.saldo.oszcz,2)} zł)</span>`:''}${pf?` <span class="fin-razsk" title="Konto w banku + portfel">(${fmt(F.saldo.glowne,2)} zł)</span>`:''}</b>
        <small>${osz&&F.skarb>0.004?'wolne, bez skarbonki · ':''}${pf?'w banku, bez portfela · ':''}${finSign(F.poMies[kk])} zł w tym miesiącu${Math.abs(F.przMies[kk])>0.004?` · przelewy własne ${finSign(F.przMies[kk])} zł`:''}</small></span>
      <span class="fin-ks${v<-0.004?' bk-minus':''}">${finKw(v)} zł</span><span class="fin-kb">${btn(kk,'Przelej')}${btn('w:'+kk,'Wyrównaj')}</span></div>${finPrzHtml(kk,F)}${finWyrHtml(kk,F)}</div>`; };
  const Sk=finSkCele(F), c=Sk.find(x=>x.brak>0.004)||Sk[Sk.length-1];   /* pierwsza nieuzbierana */
  const skarb=`<div class="fin-kto"><div class="fin-kg"><span class="fin-rn"><b>${Sk.length>1?'Skarbonki':'Skarbonka'}</b><small>${c?`${esc(c.n||'Bez nazwy')}: ${fmt(c.ma,2)} z ${fmt(c.k,0)} zł${Sk.length>1?` i ${Sk.length-1} ${finIleL(Sk.length-1,'inna','inne','innych')}`:''} · `:''}${finSign(F.skMies)} zł w tym miesiącu</small>
        ${c?`<span class="fin-skbar"><i style="width:${c.pct.toFixed(1)}%"></i></span>`:''}</span>
      <span class="fin-ks">${finKw(F.skarb)} zł</span><span class="fin-kb">${btn('sk','Odłóż / wyjmij')}</span></div>${finSkMsg()}${finPrz==='sk'?finSkPanel(F,true):''}</div>`;
  const pfW=F.liczone.filter(o=>o.t==='wyd'&&o.pf&&o.d.startsWith(F.td.slice(0,7))).reduce((s,o)=>s+o.a,0);
  const portfel=`<div class="fin-kto"><div class="fin-kg"><span class="fin-rn"><b>Portfel</b><small>gotówka${pfW?` · wydane w tym miesiącu ${fmt(pfW,2)} zł`:''}</small></span>
      <span class="fin-ks${F.portfel<-0.004?' bk-minus':''}">${finKw(F.portfel)} zł</span><span class="fin-kb">${btn('pf','Ile mam')}</span></div>${finPfHtml(F)}</div>`;
  const mies=F.td.slice(0,7), M=F.liczone.filter(o=>o.d.startsWith(mies)), w=M.filter(o=>o.t==='wyd'), sW=w.reduce((s,o)=>s+o.a,0), sP=M.filter(o=>o.t==='wpl').reduce((s,o)=>s+o.a,0);
  const ost=F.liczone.slice().sort((a,b)=>b.d.localeCompare(a.d)||(b.c||0)-(a.c||0)).slice(0,6);
  return `${hero}${add}${typeof finWyWidget==='function'?finWyWidget():''}
    <div class="fin-karta">${konto('glowne')}${portfel}${konto('oszcz')}${skarb}</div>
    <div class="fin-cols"><section><div class="fin-sh"><h3>Ostatnie wpisy</h3><button type="button" class="fin-wiecej" data-fintab="his">Cała historia →</button></div>
        ${ost.length?`<div class="fin-karta">${ost.map(o=>finWiersz(o,F,true)).join('')}</div>`:'<p class="nt-none">Jeszcze nic tu nie ma.</p>'}</section>
      <section><div class="fin-sh"><h3>${esc(finMName(mies))}</h3><button type="button" class="fin-wiecej" data-fintab="sta">Statystyki →</button></div>
        <p class="fin-msum">Wydatki <b>${fmt(sW,2)} zł</b> · wpływy <b class="bk-plus">${fmt(sP,2)} zł</b></p>${finKatLista(w,5)}</section></div>`;
}

/* ——— Historia wybranego miesiąca (po dniach) + kategorie ——— */
function finTabHis(F){
  const C=FIN.cfg, naK=o=>finK==='all'||(finK==='portfel'?!!o.pf:o.k===finK), H=F.all.filter(o=>o.d.startsWith(finMies) && (naK(o) || (o.t==='prz'&&finK!=='portfel'))).sort((a,b)=>b.d.localeCompare(a.d)||b.c-a.c);
  const dni={}; H.forEach(o=>(dni[o.d]=dni[o.d]||[]).push(o));
  const lista=Object.keys(dni).map(d=>{ const L=dni[d], B=finBil(L);
    return `<div class="fin-dz"><b>${d===F.td?'Dziś, ':''}${esc(finD(d).toLocaleDateString('pl-PL',{weekday:'long', day:'numeric', month:'long'}))}</b>${B.p||B.w?`<span>${B.p&&B.w?finBilHtml(B)+' ':''}<strong class="${finCls(B.b)}">${finSign(B.b)} zł</strong></span>`:''}</div>${L.map(o=>finWiersz(o,F)).join('')}`; }).join('');
  const licz=H.filter(o=>o.d<=F.td && o.d>=C.od && naK(o)), sum=t=>licz.filter(o=>o.t===t).reduce((s,o)=>s+o.a,0), mW=sum('wyd'), mP=sum('wpl');
  const kat=H.filter(o=>o.t==='wyd' && o.d>=C.od && naK(o));
  return `<div class="fin-hbar"><div class="fin-mnav"><button type="button" data-finm="-1" aria-label="Poprzedni miesiąc">‹</button><b>${esc(finMName(finMies))}</b><button type="button" data-finm="1" aria-label="Następny miesiąc"${finMies>=F.td.slice(0,7)?' disabled':''}>›</button></div>
      <div class="bk-chips">${[['all','Wszystko'],['glowne','Główne'],['portfel','Portfel'],['oszcz',FIN_KONTA.oszcz]].map(([v,n])=>`<button type="button" class="bk-chip" data-fink="${v}" aria-selected="${finK===v}">${n}</button>`).join('')}</div></div>
    <p class="fin-msum">Wydatki <b>${fmt(mW,2)} zł</b> · wpływy <b class="bk-plus">${fmt(mP,2)} zł</b> · bilans <b class="${finCls(mP-mW)}">${finSign(mP-mW)} zł</b></p>
    <div class="fin-cols his"><section>${H.length?`<p class="fin-pod">Kliknij wpis, żeby go zmienić albo usunąć.</p><div class="fin-karta">${lista}</div>`:'<p class="nt-none">Brak operacji w tym miesiącu.</p>'}</section>
      <section>${finDet('hisKat','Kategorie',finKatLista(kat),matchMedia('(min-width:901px)').matches)}</section></div>`;
}

/* ——— Statystyki: średnie i wykres ——— */
function finTabSta(F){
  const jed=FIN_OKRES[finOkres][1], bilAvg=finAvg(F.wpl-F.wyd,F,finOkres);
  const cell=(lab,v,cls,znak)=>`<div><span class="label">${lab}</span><b class="fin-hk ${cls}">${znak?finSign(v):fmt(Math.abs(v),2)} zł</b><p>na ${jed}</p></div>`;
  return `<div class="fin-hbar"><div class="seg" role="tablist" aria-label="Okres">${Object.entries(FIN_OKRES).map(([q,w])=>`<button type="button" data-fino="${q}" aria-selected="${finOkres===q}">${w[0]}</button>`).join('')}</div><span class="fin-pod" title="Suma od ${dPL(F.od)} podzielona przez pełne miesiące (${F.dni} dni). Tydzień = 7 dni.">średnie z okresu: ${finZakres(F)}</span></div>
    <div class="fin-hero tri">${cell('Średnie wydatki',finAvg(F.wyd,F,finOkres),'')}${cell('Średnie wpływy',finAvg(F.wpl,F,finOkres),'')}${cell('Średni bilans',bilAvg,finCls(bilAvg),true)}</div>
    <div class="chart fin-chart">${finChart(F)}<div class="w-tip fin-tip" id="finTip" hidden></div></div>
    <div class="fin-leg"><span class="w">wydatki</span><span class="p">wpływy</span><span class="a">średnia wydatków</span></div>`;
}

/* ——— Ustawienia: salda początkowe, co wliczać, słowa → kategorie ——— */
function finTabUst(F){
  const C=FIN.cfg, k=f=>esc('c|x|'+f);
  const poz=(f,n,v,dzis,po,opis='')=>`<div class="fin-kto fin-us"><span class="fin-rn"><b>${n}</b><small>${opis?opis+' · ':''}dziś ${fmt(dzis,2)} zł${po!==null?` · po zaplanowanych ${fmt(po,2)} zł`:''}</small></span><span class="fin-kwp"><input class="g-num" inputmode="decimal" data-fn="${k(f)}" value="${finPole(v)}" aria-label="Saldo początkowe: ${n}"> zł</span></div>`;
  return `<section><h3>Salda początkowe</h3><p class="fin-pod">Ile było na kontach w wybranym dniu. Od tej daty strona liczy wszystkie wpisy.</p>
      <div class="fin-karta"><div class="fin-kto fin-us"><span class="fin-rn"><b>Stan na dzień</b></span><input type="date" data-fn="${k('od')}" value="${esc(C.od)}" aria-label="Stan na dzień"></div>
        ${poz('sg',FIN_KONTA.glowne,C.sg,F.saldo.glowne,F.po.glowne,Math.abs(F.portfel)>0.004?'razem z portfelem':'')}${poz('so',FIN_KONTA.oszcz,C.so,F.saldo.oszcz,F.po.oszcz,'razem ze skarbonką')}${poz('ss','Skarbonka',C.ss,F.skarb,null,'część oszczędnościowego')}</div></section>
    <section><h3>Wliczaj automatycznie</h3><div class="fin-opts">
      <label class="fin-chk"><input type="checkbox" data-fn="${k('zak')}"${C.zak?' checked':''}><span><b>Zakłady</b> wpłaty u bukmachera jako wydatki, wypłaty jako wpływy na koncie głównym</span></label>
      <label class="fin-chk"><input type="checkbox" data-fn="${k('sub')}"${C.sub?' checked':''}><span><b>Subskrypcje</b> każda płatność jako wydatek z konta głównego, także zaplanowane do końca miesiąca</span></label></div></section>
    <section><h3>Słowa i kategorie</h3>${finSlowaHtml()}</section>`;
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
let finSkWyb = null;      /* wybrana skarbonka: id, '' = bez celu, null = pierwsza nieuzbierana */
const finSkId = () => finSkWyb==='' || FIN.cfg.skCele.some(c=>c.id===finSkWyb) ? finSkWyb : ((L=>(L.find(c=>c.brak>0.004)||L[0]||{id:''}).id)(finSkCele(finCalc())));
/* druga strona ruchu w panelu skarbonki: '@wolne', '@glowne', '' (bez celu) albo id innej skarbonki */
const finSkMiejsca = F => { const L=finSkCele(F), id=finSkId(); return [['@wolne','Wolne oszczędności',F.wolne],['@glowne','Konto główne',F.karta],...(id!==''?[['','Bez celu',L.bez]]:[]),...L.filter(c=>c.id!==id).map(c=>[c.id,c.n||'Bez nazwy',c.ma])]; };
const finSkDrugi = F => { const v=store.get('finSkZr','@wolne'), M=finSkMiejsca(F).filter(m=>finPrzSk('sk')<0||m[0][0]==='@'||m[2]>0.004); return M.some(m=>m[0]===v)?v:'@wolne'; };
const finSkMa = (F,id) => id==='@wolne'?F.wolne:id==='@glowne'?F.karta:(L=>id===''?L.bez:(L.find(c=>c.id===id)||{ma:0}).ma)(finSkCele(F));
const finSkSel = F => { const L=finSkCele(F); return L.length?`<select class="fin-skw" data-finskw aria-label="Która skarbonka">${[...L.map(c=>[c.id,c.n||'Bez nazwy',c.ma]),['','Bez celu',L.bez]].map(([v,n,k])=>`<option value="${esc(v)}"${v===finSkId()?' selected':''}>${esc(n)} (${fmt(k,2)} zł)</option>`).join('')}</select>`:''; };
const finPrzMax = (kk,F) => { const sk=finPrzSk(kk); return Math.max(0, kk==='glowne'?F.karta : kk==='oszcz'?(sk?finSkMa(F,finSkId()):F.wolne) : sk>0?finSkMa(F,finSkDrugi(F)):finSkMa(F,finSkId())); };
function finPrzHtml(kk, F){
  const na=kk==='glowne'?'oszcz':'glowne', sk=finPrzSk(kk);
  const msg=finPrzMsg&&finPrzMsg.k===kk?`<div class="fin-pmsg"><span>${esc(finPrzMsg.txt)}</span>${finPrzMsg.id?`<button type="button" data-finundo="${esc(finPrzMsg.id)}">Cofnij</button>`:''}</div>`:'';
  if(finPrz!==kk) return msg;
  const mx=finPrzMax(kk,F);
  const chk=kk==='glowne'?`<label class="fin-skchk"><input type="checkbox" data-finsk="finPrzSk"${sk?' checked':''}><span>do skarbonki</span></label>${sk?finSkSel(F):''}`
    : (F.skarb>0.004||sk)?`<label class="fin-skchk"><input type="checkbox" data-finsk="finPrzSkO"${sk?' checked':''}><span>ze skarbonki (${fmt(F.skarb,2)} zł)</span></label>${sk?finSkSel(F):''}`:'';
  return `${msg}<div class="fin-pbox"><span class="fin-ph">${sk<0?'Skarbonka':FIN_KR[kk]} → ${sk>0?'Skarbonka':FIN_KR[na]}${kk==='oszcz'&&!sk&&F.skarb>0.004?` · wolne ${fmt(F.wolne,2)} zł`:''}</span>${chk}
    <div class="fin-pq">${FIN_SZYBKIE.map(q=>`<button type="button" data-finq="${q}" data-from="${kk}"${q>mx+0.004?' disabled':''}>${fmt(q)} zł</button>`).join('')}<button type="button" data-finq="all" data-from="${kk}"${mx<0.01?' disabled':''}>Całość</button></div>
    <form class="fin-pform" data-from="${kk}"><input name="a" placeholder="Inna kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota przelewu"><button type="submit">Przelej</button><button type="button" class="fin-pcancel" data-finprz="">✕</button></form>
    <span class="tr-err" id="finPErr"></span></div>`;
}
/* ——— wyrównanie: wpisujesz stan z banku, różnica trafia jako operacja „Wyrównanie” (t 'wyr', kierunek w sk ±1) ———
   nie jest wydatkiem ani wpływem: nie zmienia średnich, wykresu, kategorii ani skarbonki — tylko saldo konta */
const finWyrSaldo = (kk,F) => finR(kk==='glowne'?F.karta:F.saldo[kk]);   /* oszczędnościowe — całe konto, razem ze skarbonką (tak jak w banku) */
function finWyrHtml(kk, F){
  if(finPrz!=='w:'+kk) return '';
  const cur=finWyrSaldo(kk,F);
  return `<div class="fin-pbox fin-wbox"><span class="fin-ph">Wyrównanie · ${FIN_KR[kk]}</span>
    <p class="fin-wcur">Na stronie: <b>${fmt(cur,2)} zł</b>${kk==='oszcz'&&F.skarb>0.004?' (razem ze skarbonką)':''}${kk==='glowne'&&Math.abs(F.portfel)>0.004?' (bez portfela)':''}</p>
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
/* ——— portfel: wpisujesz, ile masz gotówki, a strona pyta, skąd różnica ——— */
function finPfHtml(F){
  const msg=finPrzMsg&&finPrzMsg.k==='pf'?`<div class="fin-pmsg"><span>${esc(finPrzMsg.txt)}</span><button type="button" data-finundo="${esc(finPrzMsg.id)}">Cofnij</button></div>`:'';
  if(finPrz!=='pf') return msg;
  return `${msg}<div class="fin-pbox"><span class="fin-ph">Wypłata z bankomatu</span>
    <div class="fin-pq">${FIN_SZYBKIE.map(q=>`<button type="button" data-finpf="got|${q}">+${q} zł</button>`).join('')}</div>
    <span class="fin-ph">Albo policz gotówkę · na stronie ${finKw(F.portfel)} zł</span>
    <form class="fin-pform fin-pff" data-cur="${F.portfel}"><input name="a" placeholder="Ile masz w portfelu" inputmode="decimal" autocomplete="off" aria-label="Ile masz teraz w portfelu"><button type="button" class="fin-pcancel" data-finprz="" aria-label="Zamknij">✕</button></form>
    <div class="fin-pfco" id="finPfCo"></div></div>`;
}
function finPfPytaj(){
  const f=$('form.fin-pff'), b=$('#finPfCo'); if(!f||!b) return; const v=bkNum(f.a.value), d=finR(v-(+f.dataset.cur));
  if(!f.a.value.trim()||isNaN(v)||v<0){ b.innerHTML=''; return; } if(Math.abs(d)<0.005){ b.innerHTML='<p>Zgadza się.</p>'; return; }
  const p=(t,n,o)=>`<button type="button" data-finpf="${t}|${Math.abs(d)}"><b>${n}</b><small>${o}</small></button>`, ile=fmt(Math.abs(d),2)+' zł';
  b.innerHTML=d>0?`<p>Masz o ${ile} więcej. Skąd?</p><div>${p('got','Wypłacone z konta','przenosi z banku do portfela')}${p('wpl','Dostałem','zapisuje wpływ')}${p('wyr','Dolicz','nie było tego na stronie, bez wpływu')}</div>`
    :`<p>Masz o ${ile} mniej. Co się stało?</p><div><span class="fin-pfw">${p('wyd','Wydałem','zapisuje wydatek')}<select id="finPfKat" aria-label="Kategoria">${finKatOpts('wyd',store.get('finQKat','Jedzenie'))}</select></span>${p('odd','Wpłacone na konto','przenosi z portfela do banku')}</div>`;
}
function finPfZapisz(typ, a){
  a=finR(a); if(!(a>0)) return; const kat=typ==='wyd'?$('#finPfKat').value:typ==='wpl'?'Inne':'', t=typ==='odd'?'got':typ, kw=fmt(a,2)+' zł';
  const o=finONorm(uid('fo'),{t, k:'portfel', d:todayISO(), a, kat, n:'', c:Date.now(), sk:t==='wyr'?1:0, pf:typ==='odd'?-1:1});
  FIN.ops=[...FIN.ops,o]; finPrz=null; finPrzMsg={id:o.id, k:'pf', txt:{got:`Wypłacono ${kw} z konta do portfela.`, odd:`Wpłacono ${kw} z portfela na konto.`, wyd:`Zapisano wydatek ${kw} (${kat}).`, wpl:`Zapisano wpływ ${kw}.`, wyr:`Doliczono ${kw} do portfela.`}[typ]};
  saveFin(); finRefresh(); finPushO(o);
  setTimeout(()=>{ if(finPrzMsg&&finPrzMsg.id===o.id){ finPrzMsg=null; if(finM) finRender(); } }, 12000);
}
document.addEventListener('input', e=>{ if(e.target.closest&&e.target.closest('form.fin-pff')) finPfPytaj(); });
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('[data-finpf]'); if(b){ const [t,a]=b.dataset.finpf.split('|'); finPfZapisz(t,+a); } });
document.addEventListener('submit', e=>{ if(e.target.matches&&e.target.matches('form.fin-pff')){ e.preventDefault(); e.stopImmediatePropagation(); } }, true);   /* Enter nic nie zapisuje: trzeba wybrać, skąd różnica */
function finPrzelej(from, a){
  const F=finCalc(), mx=finR(finPrzMax(from,F)), sk=finPrzSk(from), err=t=>{ const e=$('#finPErr'); if(e) e.textContent=t; };
  const cel=sk?finSkId():'', dr=from==='sk'?finSkDrugi(F):'', ile=fmt(finR(a||0),2)+' zł', nz=finSkNazwa(cel), naz=nz?`„${nz}”`:'skarbonki', sk0=from==='sk'&&dr==='@glowne'?(sk>0?'glowne':'oszcz'):from;
  if(isNaN(a)||a<=0) return err('Wpisz kwotę większą od zera.');
  if(a>mx+0.004) return err(sk<0||from==='sk'?`Jest tam tylko ${fmt(mx,2)} zł.`:from==='oszcz'&&F.skarb>0.004?`Wolnych oszczędności jest ${fmt(mx,2)} zł (skarbonki: ${fmt(F.skarb,2)} zł, zaznacz „ze skarbonki”).`
    : `Na koncie jest tylko ${fmt(mx,2)} zł${from==='glowne'&&F.portfel>0.004?' (bez portfela)':''}.`);
  if(from==='sk'&&dr[0]!=='@'){ const [z,na]=sk>0?[dr,cel]:[cel,dr]; finSkPrzesun(z,na,finR(a)); finPrz=null; finPrzMsg={id:`b|${na}|${z}|${finR(a)}`, k:'sk', txt:`Przesunięto ${ile}: ${finSkNazwa(z)||'bez celu'} → ${finSkNazwa(na)||'bez celu'}.`}; finRefresh(); return finPrzZnik(); }
  if(sk&&!FIN.cfg.skM){ finSkZamroz(); finPushCfg(); }
  const o=finONorm(uid('fo'),{t:sk0==='sk'?'skb':'prz', k:sk0==='sk'?'oszcz':sk0, d:todayISO(), a:finR(a), kat:'', n:'', c:Date.now(), sk, cel});
  const txt=from==='sk'||sk?(sk>0?`Odłożono ${ile} do ${naz}.`:`Wyjęto ${ile} z ${naz}${sk0==='sk'?' do wolnych oszczędności':' na konto główne'}.`):`Przelano ${ile} ${from==='glowne'?'na oszczędnościowe':'na główne'}.`;
  FIN.ops=[...FIN.ops,o]; finPrz=null; finPrzMsg={id:o.id, k:from, txt};
  saveFin(); finRefresh(); finPushO(o); finPrzZnik();
}
/* komunikat po przelewie znika po 12 s */
function finPrzZnik(){ const m=finPrzMsg; setTimeout(()=>{ if(finPrzMsg===m){ finPrzMsg=null; if(finM) finRender(); } }, 12000); }
const finSkPrzesun = (z, na, a) => finUpdCfg(c=>{ c.skCele=c.skCele.map(x=>x.id===z?{...x,b:finR(x.b-a)}:x.id===na?{...x,b:finR(x.b+a)}:x); });

/* ——— stałe wpływy i opłaty ——— */
function finStaleHtml(F){
  const td=F.td, rok=finISO(new Date(finD(td).getFullYear()+1, finD(td).getMonth(), finD(td).getDate()));
  const akt=s=>!s.do||s.do>=td, L=[...FIN.stale].sort((a,b)=>(akt(b)-akt(a))||(a.t===b.t?0:a.t==='wpl'?-1:1)||a.dz-b.dz||a.o-b.o);
  const rows=L.map(s=>{ const nx=finStaleDaty(s,td,rok)[0]||'', id='s|'+s.id, open=finEd===id, k=f=>esc(id+'|'+f), n=nx?finDni(td,nx):0;
    const pod=[`${s.dz}. dnia miesiąca`, s.kat||(s.t==='wpl'?'Stypendium':'Mieszkanie'), s.k==='oszcz'?FIN_KONTA.oszcz:'', nx?(n===0?'dziś':n===1?'jutro':`za ${n} dni`):'zakończona'].filter(Boolean).join(' · ');
    return `<button type="button" class="fin-row${akt(s)?'':' przyg'}" data-fined="${esc(id)}" aria-expanded="${open}"><span class="fin-rn"><b>${esc(s.n)}</b><small>${esc(pod)}</small></span><span class="fin-ra ${s.t==='wpl'?'bk-plus':''}">${s.t==='wpl'?'+':'−'}${fmt(s.a,2)} zł</span></button>${!open?'':`<div class="fin-edit">
      ${finFl('Nazwa',`<input data-fn="${k('n')}" value="${esc(s.n)}" maxlength="50">`)}
      ${finFl('Rodzaj',`<select data-fn="${k('t')}"><option value="wpl"${s.t==='wpl'?' selected':''}>Wpływ</option><option value="wyd"${s.t==='wyd'?' selected':''}>Opłata</option></select>`)}
      ${finFl('Kwota',`<input class="g-num" inputmode="decimal" data-fn="${k('a')}" value="${finPole(s.a)}">`)}
      ${finFl('Dzień miesiąca',`<input inputmode="numeric" data-fn="${k('dz')}" value="${s.dz}">`)}
      ${finFl('Konto',`<select data-fn="${k('k')}">${finKontoOpts(s.k)}</select>`)}
      ${finFl('Kategoria',`<select data-fn="${k('kat')}">${finKatOpts(s.t, s.kat||(s.t==='wpl'?'Stypendium':'Mieszkanie'))}</select>`)}
      ${finFl('Od',`<input type="date" data-fn="${k('od')}" value="${esc(s.od)}">`)}
      ${finFl('Do (puste = bez końca)',`<input type="date" data-fn="${k('do')}" value="${esc(s.do)}">`)}
      <button type="button" class="g-del fin-usun" data-findels="${esc(s.id)}" data-lab="Usuń">Usuń</button></div>`}`; }).join('');
  const sumT=t=>L.filter(s=>s.t===t&&akt(s)).reduce((a,s)=>a+s.a,0), wp=sumT('wpl'), wy=sumT('wyd');
  const add=`<form class="fin-adds">
      <input name="n" placeholder="np. Stypendium, Akademik" aria-label="Nazwa" autocomplete="off" maxlength="50" required>
      <select name="t" aria-label="Rodzaj"><option value="wyd">Opłata</option><option value="wpl">Wpływ</option></select>
      <input name="a" placeholder="Kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota" required>
      <label class="fin-dzl">dnia <input name="dz" inputmode="numeric" value="${finD(td).getDate()}" aria-label="Dzień miesiąca" autocomplete="off"></label>
      <select name="k" aria-label="Konto">${finKontoOpts('')}</select>
      <button type="submit">Dodaj</button><span class="tr-err" id="finErrS"></span></form>`;
  return `${L.length?`<p class="fin-msum">Co miesiąc: wpływy <b class="bk-plus">+${fmt(wp,2)} zł</b> · opłaty <b>−${fmt(wy,2)} zł</b> · zostaje <b class="${finCls(wp-wy)}">${finSign(wp-wy)} zł</b></p><div class="fin-karta">${rows}</div>`:'<p class="fin-pod">Wpisz to, co powtarza się co miesiąc: stypendium, akademik, telefon. Strona doliczy to sama.</p>'}
    ${finDet('staleAdd','+ Dodaj stałą pozycję',add,!L.length,'dod')}`;
}
/* ——— skarbonka ——— */
const finIleL = (n,a,b,c) => n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c;
const finSkMsg = () => finPrzMsg&&finPrzMsg.k==='sk'?`<div class="fin-pmsg"><span>${esc(finPrzMsg.txt)}</span><button type="button" data-finundo="${esc(finPrzMsg.id)}">Cofnij</button></div>`:'';
function finSkPanel(F, zWyborem){
  const sk=finPrzSk('sk'), mx=finPrzMax('sk',F), dr=finSkDrugi(F), M=finSkMiejsca(F).filter(m=>sk<0||m[0][0]==='@'||m[2]>0.004);
  return `<div class="fin-pbox"><div class="seg fin-skseg" role="tablist"><button type="button" data-finskk="in" aria-selected="${sk>0}">Odłóż</button><button type="button" data-finskk="out" aria-selected="${sk<0}">Wyjmij</button></div>
    ${zWyborem?finSkSel(F):''}
    <label class="fin-skz"><span>${sk>0?'Skąd':'Dokąd'}</span><select data-finskz aria-label="${sk>0?'Skąd':'Dokąd'}">${M.map(([v,n,k])=>`<option value="${esc(v)}"${v===dr?' selected':''}>${esc(n)}${sk>0?` (${fmt(k,2)} zł)`:''}</option>`).join('')}</select></label>
    <div class="fin-pq">${FIN_SZYBKIE.map(q=>`<button type="button" data-finq="${q}" data-from="sk"${q>mx+0.004?' disabled':''}>${fmt(q)} zł</button>`).join('')}<button type="button" data-finq="all" data-from="sk"${mx<0.01?' disabled':''}>Całość</button></div>
    <form class="fin-pform" data-from="sk"><input name="a" placeholder="Inna kwota" inputmode="decimal" autocomplete="off" aria-label="Kwota"><button type="submit">${sk>0?'Odłóż':'Wyjmij'}</button><button type="button" class="fin-pcancel" data-finprz="">✕</button></form>
    <span class="tr-err" id="finPErr"></span></div>`;
}
function finSkHtml(F){
  const C=FIN.cfg, k=(id,f)=>esc('c|'+id+'|'+f), L=[...F.skL].sort((a,b)=>b.d.localeCompare(a.d)||b.c-a.c);
  const wplaty=L.filter(o=>o.sk>0), suma=wplaty.reduce((a,o)=>a+o.a,0), pierwsza=wplaty.length?wplaty[wplaty.length-1].d:'';
  const tyg=pierwsza?Math.max(1,(finDni(pierwsza,F.td)+1)/7):1, tempo=pierwsza?(F.skarb-C.ss)/tyg:0;
  const Cele=finSkCele(F), osiag=Cele.filter(c=>c.brak<=0.004).length, celSuma=Cele.reduce((a,c)=>a+c.k,0), celBrak=Cele.reduce((a,c)=>a+c.brak,0);
  /* kiedy uzbierana: tempo wpłat do tej skarbonki */
  const kiedy=c=>{ const W=L.filter(o=>o.cel===c.id); if(!W.length||c.brak<=0.004) return ''; const tp=W.reduce((a,o)=>a+o.sk*o.a,0)/Math.max(1,(finDni(W[W.length-1].d,F.td)+1)/7); if(tp<=0.004) return '';
    const t=Math.ceil(c.brak/tp), d=finD(F.td); if(t>520) return ''; d.setDate(d.getDate()+t*7); return `za ok. ${t} ${finIleL(t,'tydzień','tygodnie','tygodni')} (${d.toLocaleDateString('pl-PL',{day:'numeric',month:'short',year:'numeric'})})`; };
  const opis=o=>{ const n=finSkNazwa(o.cel), z=n?`${n} · `:''; return esc(z+(o.t==='skb'?(o.sk>0?'z wolnych oszczędności':'do wolnych oszczędności'):(o.sk>0?'z konta głównego':'na konto główne'))); };
  const wpl=(id,n)=>{ const on=finPrz==='sk'&&finSkId()===id; return `<button type="button" class="fin-pbtn${on?' on':''}" data-finprz="${on?'':'sk'}" data-cel="${esc(id)}" aria-expanded="${on}">${n}</button>`; }, panel=id=>finPrz==='sk'&&finSkId()===id?finSkPanel(F):'';
  const strz=(a,c,i,d,off)=>`<button type="button" class="uk-ik" data-skcelact="${a}|${esc(c.id)}" aria-label="${esc(c.n||'Skarbonka')} ${a==='up'?'wyżej':'niżej'}"${off?' disabled':''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
  const cel=(c,i)=>{ const kt=kiedy(c), id='g|'+c.id, open=finEd===id, ok=c.brak<=0.004;
    return `<div class="fin-kto fin-ci${ok?' ok':''}"><div class="fin-kg"><span class="fin-rn"><b>${esc(c.n||'Bez nazwy')}</b><small>${ok?'uzbierane':`brakuje ${fmt(c.brak,2)} zł${kt?', '+kt:''}`}</small><span class="fin-skbar"><i style="width:${c.pct.toFixed(1)}%"></i></span></span>
        <span class="fin-ks sm">${fmt(c.ma,Number.isInteger(c.ma)?0:2)} zł <small>z ${fmt(c.k,0)} zł</small></span>
        <span class="fin-kb">${wpl(c.id,'Wpłać / wyjmij')}${finLinkBtn(c.l)}${Cele.length>1?strz('up',c,i,'M12 19V5M6 11l6-6 6 6',!i)+strz('down',c,i,'M12 5v14M6 13l6 6 6-6',i===Cele.length-1):''}<button type="button" class="fin-pbtn${open?' on':''}" data-fined="${esc(id)}" aria-expanded="${open}">Edytuj</button></span></div>${panel(c.id)}
      ${!open?'':`<div class="fin-edit">${finFl('Na co',`<input data-skcel="${esc(c.id)}|n" value="${esc(c.n)}" placeholder="np. wakacje" maxlength="40">`)}
        ${finFl('Kwota',`<input class="g-num" inputmode="decimal" data-skcel="${esc(c.id)}|k" value="${finPole(c.k).replace(/,00$/,'')}">`)}
        ${finFl('Link do sklepu',`<input data-skcel="${esc(c.id)}|l" value="${esc(c.l)}" placeholder="opcjonalnie" inputmode="url" autocomplete="off">`)}
        <button type="button" class="g-del fin-usun" data-skcelact="del|${esc(c.id)}"${Math.abs(c.ma)>0.004?' title="Pieniądze przejdą do „Bez celu”"':''}>Usuń</button></div>`}</div>`; };
  const bez=Cele.length&&Math.abs(Cele.bez)<0.005?'':`<div class="fin-kto"><div class="fin-kg"><span class="fin-rn"><b>Bez celu</b><small>odłożone, ale nieprzypisane do żadnej skarbonki</small></span><span class="fin-ks sm">${finKw(Cele.bez)} zł</span><span class="fin-kb">${wpl('',Cele.length?'Rozdziel':'Wpłać / wyjmij')}</span></div>${panel('')}</div>`;
  const dodaj=`<form class="fin-cadd" data-nodraft><input name="n" placeholder="Na co, np. laptop" maxlength="40" aria-label="Nazwa nowej skarbonki" autocomplete="off"><input name="k" inputmode="decimal" placeholder="Ile zebrać" aria-label="Ile chcesz zebrać" autocomplete="off"><button type="submit">Dodaj</button></form>`;
  return `<div class="fin-hero tri"><div><span class="label">Odłożone</span><b class="fin-hk">${fmt(F.skarb,2)} zł</b><p>${wplaty.length} ${finIleL(wplaty.length,'wpłata','wpłaty','wpłat')}, razem ${fmt(suma,2)} zł</p></div>
      <div><span class="label">W tym miesiącu</span><b class="fin-hk ${finCls(F.skMies)}">${finSign(F.skMies)} zł</b><p>średnio ${fmt(Math.max(0,tempo),2)} zł na tydzień</p></div>
      <div><span class="label">Uzbierane</span><b class="fin-hk">${osiag} z ${Cele.length}</b><p>${Cele.length?(celBrak>0.004?`brakuje ${fmt(celBrak,2)} zł z ${fmt(celSuma,0)} zł`:'wszystko uzbierane'):'załóż pierwszą skarbonkę'}</p></div></div>
    ${finSkMsg()}<div class="fin-karta">${Cele.map(cel).join('')}${bez}</div>
    ${Cele.length<12?finDet('celAdd','+ Nowa skarbonka',dodaj,!Cele.length,'dod'):''}
    ${finDet('skHist',`Wpłaty i wypłaty (${L.length})`, L.length?`<div class="fin-karta">${L.slice(0,30).map(o=>`<div class="fin-row stat"><span class="fin-rn"><b>${opis(o)}</b><small>${esc(dPL(o.d))}</small></span><span class="fin-ra ${o.sk>0?'bk-plus':''}">${o.sk>0?'+':'−'}${fmt(o.a,2)} zł</span></div>`).join('')}</div>`:'<p class="nt-none">Jeszcze nic nie odłożono.</p>')}
    ${finDet('skInfo','Jak działają skarbonki','<p class="fin-pod">To wydzielone części konta oszczędnościowego. Każda ma własną kwotę i zaczyna od zera. Wpłacasz z wolnych oszczędności, z konta głównego albo z innej skarbonki. Odłożone pieniądze nie wliczają się do „Razem”.</p>')}`;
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
  const tb=md.querySelector('.fin-tabs .seg'), ta=tb&&tb.querySelector('[aria-selected="true"]'); if(ta) tb.scrollLeft=ta.offsetLeft-tb.offsetLeft-(tb.clientWidth-ta.offsetWidth)/2;
  const ch=md.querySelector('.fin-chart'); if(ch) ch.scrollLeft=ch.scrollWidth;   /* na telefonie od razu najnowsze dni */
  const nf=$('form.fin-add'); if(nf && !fresh) Object.entries(keep).forEach(([n,v])=>{ if(nf[n]&&v!=null) nf[n].value=v; });
  if(key){ const el=md.querySelector(`[data-fn="${CSS.escape(key)}"]`); if(el && el.type!=='checkbox') el.focus(); }
  else if(inAdd){ const el=md.querySelector(`form.${fcls} [name="${fname}"]`); el&&el.focus(); }
  else if(fresh){ const f=md.querySelector('form.fin-add [name="a"]'); if(f && matchMedia('(pointer:fine)').matches) setTimeout(()=>f.focus(),30); }
}
function finCard(){ const F=finCalc();
  return `<span class="bk-cbil">${fmt(F.razem,2)} zł</span><span class="calc-count">główne ${fmt(F.karta,2)}${Math.abs(F.portfel)>0.004?` · portfel ${fmt(F.portfel,2)}`:''} · oszczędn. ${fmt(F.wolne,2)}${F.skarb>0.004?` · skarbonka ${fmt(F.skarb,2)}`:''}</span><span class="calc-count ${F.zostaje<-0.004?'bk-minus':''}">zostaje do ${dPL(F.eom).slice(0,5)}: ${fmt(F.zostaje,2)} zł</span>`; }
function finRefresh(){ const c=$('#finCard'); if(c) c.innerHTML=finCard(); const w=$('#wfData'); if(w) w.innerHTML=finWidgetData(); if(finM) finRender(); }

/* ——— STRONA GŁÓWNA: widżet „Szybki wydatek” (wywoływany w pStart, js/03) ———
   Ten sam zapis co formularz w Finansach (FIN.ops + chmura), zawsze z dzisiejszą datą.
   Pod formularzem: bilans dnia, ile zostaje do końca miesiąca i dzisiejsze wpisy (× = usuń). */
function widgetFin(){ return `<article class="widget w-fin" id="wFin">${finWidgetInner()}</article>`; }
function finWidgetInner(){
  const konto=store.get('finKonto','glowne');
  return `<div class="w-head"><span class="label">Szybki wydatek</span><a class="w-sub wf-open" href="#pieniadze">Pieniądze →</a></div>
    <form class="fin-qadd" autocomplete="off">
      <input name="a" placeholder="Kwota" inputmode="decimal" aria-label="Kwota wydatku" required>
      <select name="kat" aria-label="Kategoria">${finKatOpts('wyd', store.get('finQKat','Jedzenie'))}</select>
      <input name="n" placeholder="Opis (opcjonalnie)" aria-label="Opis" maxlength="80">
      <select name="k" aria-label="Konto">${Object.entries({glowne:FIN_KR.glowne, portfel:'Portfel', oszcz:FIN_KR.oszcz}).map(([v,n])=>`<option value="${v}"${v===konto?' selected':''}>${n}</option>`).join('')}</select>
      <button type="submit">Dodaj</button><span class="tr-err" id="finQErr"></span></form>
    <div id="wfData">${finWidgetData()}</div>`;
}
/* część odświeżana po każdej zmianie (formularz zostaje nietknięty, żeby nie gubić wpisywanej kwoty) */
function finWidgetData(){
  const F=finCalc(), td=F.td;
  const dzis=FIN.ops.filter(o=>o.t==='wyd' && o.d===td).sort((a,b)=>b.c-a.c);
  const B=finBil(F.liczone.filter(o=>o.d===td));
  return `${typeof finWyWidget==='function'?finWyWidget():''}<div class="wf-sum"><div><span class="label">Bilans dnia</span><b class="${finCls(B.b)}">${finSign(B.b)} zł</b><small>${finBilHtml(B)}</small></div>
      <div><span class="label">Zostaje do końca miesiąca</span><b class="${finCls(F.zostaje)}">${fmt(F.zostaje,2)} zł</b><small>${fmt(F.zostaje/F.dniDoKonca,2)} zł / dzień</small></div></div>
    ${dzis.length?`<ul class="wf-list">${dzis.map(o=>`<li><span class="fin-tag">${esc(o.kat||'Inne')}</span><span class="wf-n">${esc(o.n)}</span><span class="wf-k">${o.pf?'Portfel':FIN_KR[o.k]}</span><b>−${fmt(o.a,2)}</b><button type="button" class="g-del" data-findel="${esc(o.id)}" aria-label="Usuń wydatek">×</button></li>`).join('')}</ul>`:''}`;
}

/* ——— zapis zmian ——— */
function finUpdO(id, fn){ const x=FIN.ops.find(o=>o.id===id); if(!x) return; const n={...x}; fn(n); const f=finONorm(id,n); FIN.ops=FIN.ops.map(o=>o.id===id?f:o); saveFin(); finRefresh(); finPushO(f); }
function finUpdS(id, fn){ const x=FIN.stale.find(o=>o.id===id); if(!x) return; const n={...x}; fn(n); const f=finSNorm(id,n); FIN.stale=FIN.stale.map(o=>o.id===id?f:o); saveFin(); finRefresh(); finPushS(f); }
function finUpdCfg(fn){ finSkZamroz(); const n={...FIN.cfg}; fn(n); n.u=Date.now(); FIN.cfg=finCfgNorm(n); saveFin(); finRefresh(); finPushCfg(); }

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
  if(el.dataset && el.dataset.finskw!==undefined){ finSkWyb=el.value; return finRender(); }
  if(el.dataset && el.dataset.finskz!==undefined){ store.set('finSkZr', el.value); return finRender(); }
  if(el.dataset && el.dataset.finsk){ store.set(el.dataset.finsk, el.checked?'1':'0'); return finRender(); }
  const key=el.dataset&&el.dataset.fn; if(!key) return;
  const [kind,id,f]=key.split('|'), v=el.type==='checkbox'?el.checked:el.value;
  setTimeout(()=>{
    if(kind==='s') finUpdS(id, x=>{ if(f==='a'){ const n=bkNum(v); if(!isNaN(n)&&n>0) x.a=n; } else if(f==='dz'){ const n=Math.round(bkNum(v)); if(n>=1&&n<=31) x.dz=n; }
      else if(f==='od'){ if(finIso(v)) x.od=v; } else if(f==='do'){ x.do=finIso(v)?v:''; } else if(f==='t'){ x.t=v; const L=v==='wpl'?FIN_KAT_WPL:FIN_KAT_WYD; if(!L.includes(x.kat)) x.kat=''; } else if(f==='n'){ if(String(v).trim()) x.n=String(v).trim(); } else x[f]=String(v).trim(); });
    else if(kind==='c') finUpdCfg(c=>{ if(f==='ss'){ const n=String(v).trim()?bkNum(v):0; if(!isNaN(n)&&n>=0) c[f]=n; return; } if(f==='sg'||f==='so'){ const n=String(v).trim()?bkNum(v):0; if(!isNaN(n)) c[f]=n; } else if(f==='od'){ if(finIso(v)) c.od=v; } else c[f]=!!v; });
    else finUpdO(id, o=>{ if(f==='a'){ const n=bkNum(v); if(!isNaN(n)&&n>0) o.a=n; } else if(f==='d'){ if(finIso(v)) o.d=v; } else if(f==='kat'||f==='n'){ o[f]=String(v).trim(); } else if(f==='k'){ o.k=v; o.pf=0; } });
  },0);
});
document.addEventListener('click', e=>{
  if(e.target.id==='finScrim' || e.target.id==='finModal'){ finM=false; return finRender(); }
  const hit=e.target.closest&&e.target.closest('rect.fin-hit'); if(hit) return finTipShow(hit);
  const act=e.target.closest('[data-finact]'); if(act){ finM=act.dataset.finact==='open'; finPrz=null; finPrzMsg=null; finEd=''; if(finM){ finMies=todayISO().slice(0,7); finTab='prz'; } return finRender(); }
  const tz=e.target.closest('[data-fintab]'); if(tz){ finTab=tz.dataset.fintab; finEd=''; finPrz=null; finRender(); const md=$('#finModal'); if(md) md.scrollTop=0; return; }
  const ew=e.target.closest('[data-fined]'); if(ew){ finEd=finEd===ew.dataset.fined?'':ew.dataset.fined; return finRender(); }
  const pb=e.target.closest('[data-finprz]'); if(pb){ finPrz=pb.dataset.finprz||null; if(pb.dataset.cel!==undefined){ finSkWyb=pb.dataset.cel; if(finPrz){ const roz=finSkWyb===''&&FIN.cfg.skCele.length; store.set('finSkKier',roz?'out':'in'); store.set('finSkZr',roz?FIN.cfg.skCele[0].id:'@wolne'); } } finRender(); if(finPrz) setTimeout(()=>{ const i=$('form.fin-pform [name="a"]'); i&&matchMedia('(pointer:fine)').matches&&i.focus(); },0); return; }
  const sb=e.target.closest('[data-finskk]'); if(sb){ store.set('finSkKier', sb.dataset.finskk); store.set('finSkZr','@wolne'); return finRender(); }
  const qb=e.target.closest('[data-finq]'); if(qb){ const from=qb.dataset.from; return finPrzelej(from, qb.dataset.finq==='all'?finR(finPrzMax(from,finCalc())):+qb.dataset.finq); }
  const ub=e.target.closest('[data-finundo]'); if(ub){ const id=ub.dataset.finundo; if(id.startsWith('b|')){ const [,z,na,a]=id.split('|'); finPrzMsg=null; return finSkPrzesun(z,na,+a); } FIN.ops=FIN.ops.filter(o=>o.id!==id); finPrzMsg=null; saveFin(); finRefresh(); cloud(db=>db.collection('finOps').doc(id).delete()); return; }
  const ob=e.target.closest('[data-fino]'); if(ob){ finOkres=ob.dataset.fino; store.set('finOkres',finOkres); return finRender(); }
  const kb=e.target.closest('[data-fink]'); if(kb){ finK=kb.dataset.fink; store.set('finK',finK); return finRender(); }
  const mb=e.target.closest('[data-finm]'); if(mb){ const [y,m]=finMies.split('-').map(Number), x=new Date(y, m-1+(+mb.dataset.finm), 1); finMies=finISO(x).slice(0,7); return finRender(); }
  const bs=e.target.closest('[data-findels]');
  if(bs){ if(!bs.dataset.finarm){ bs.dataset.finarm='1'; bs.textContent='Usuń?'; bs.classList.add('armed'); bs.title='Usunie też tę pozycję z minionych miesięcy — żeby zakończyć, ustaw datę „Do”';
      setTimeout(()=>{ if(bs.isConnected){ delete bs.dataset.finarm; bs.textContent=bs.dataset.lab||'×'; bs.classList.remove('armed'); } },3000); return; }
    const id=bs.dataset.findels; FIN.stale=FIN.stale.filter(x=>x.id!==id); saveFin(); finRefresh(); cloud(db=>db.collection('finStale').doc(id).delete()); return; }
  const b=e.target.closest('[data-findel]'); if(!b) return;
  if(!b.dataset.finarm){ b.dataset.finarm='1'; b.textContent='Usuń?'; b.classList.add('armed');
    setTimeout(()=>{ if(b.isConnected){ delete b.dataset.finarm; b.textContent=b.dataset.lab||'×'; b.classList.remove('armed'); } },3000); return; }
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

/* skarbonki: dodawanie, kolejność, usuwanie */
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('.fin-cadd')) return; e.preventDefault();
  const k=bkNum(f.elements.k.value); if(isNaN(k)||k<=0){ f.elements.k.focus(); return; }
  const n=f.elements.n.value.trim(), id=uid('c'); finSkWyb=id; finPrz='sk'; finPrzMsg=null; store.set('finSkKier','in'); store.set('finSkZr','@wolne'); finDetSt.celAdd=false;   /* od razu otwarte „Odłóż” nowej skarbonki */
  finUpdCfg(c=>{ c.skCele=[...c.skCele, {id, n, k, b:0}]; }); });
document.addEventListener('click', e=>{ const b=e.target.closest&&e.target.closest('[data-skcelact]'); if(!b||b.disabled) return; const [a,id]=b.dataset.skcelact.split('|');
  if(a==='del'){ if(!b.dataset.pewne){ b.dataset.pewne='1'; b.textContent='Usunąć?'; b.classList.add('armed'); setTimeout(()=>{ if(b.isConnected){ delete b.dataset.pewne; b.textContent='Usuń'; b.classList.remove('armed'); } },3000); return; }
    return finUpdCfg(c=>{ c.skCele=c.skCele.filter(x=>x.id!==id); }); }
  finUpdCfg(c=>{ const L=[...c.skCele], i=L.findIndex(x=>x.id===id), j=i+(a==='up'?-1:1); if(i<0||j<0||j>=L.length) return; [L[i],L[j]]=[L[j],L[i]]; c.skCele=L; }); });
