/* ════════════════════════════════════════════════════════════════
   NOTATKI — szkicownik (przycisk ołówka w pasku; klik w rysunek w notatce = edycja)
   RYS = {el, hist, przy, narz, …} — el to lista elementów; elementy są niezmienne (zmiana = nowy obiekt), więc historia to kopie listy.
   Elementy (współrzędne „świata”): kreska {P:[{x,y,p}]} · linia/strzalka/os/wymiar/obc {a,b} · prost/elipsa/uklad {x,y,w,h}
     · wielokat {P} · podp/podr {x,y,s} · tekst {x,y,s,tx} · foto {x,y,w,h,src}. Wspólne: kol, gr, zakr, wyp ('' | 'tlo' | 'kreski'), tx (opis wymiaru, obciążenia).
   INTELIGENTNE KSZTAŁTY: rysRozpoznaj() zamienia kreskę na linię, strzałkę, prostokąt, trójkąt, elipsę. Tryb (store 'rysTryb'):
     'hold' — po przytrzymaniu na końcu kreski (pismo zostaje pismem), 'auto' — od razu, 'nie'.
     Końce linii przyciągają się do końców, środków i rogów innych elementów, a kąt do wielokrotności 15°.
   RYSIK: gdy strona zobaczy rysik, palec tylko przesuwa kartkę. Bez rysika: palec rysuje, dwa palce przesuwają i powiększają.
   ZAPIS: do notatki trafia obrazek (PNG, ze zdjęciem: JPEG) z zid zaczynającym się od „ry”. Na końcu pliku, za obrazkiem, dopisane są
     elementy w JSON (znacznik RYS_ZN) — dzięki temu rysunek da się edytować na każdym urządzeniu, a notatka i Arkusz nic o tym nie wiedzą.
     Po edycji powstaje nowy plik (nowy zid); stary usuwa sprzątanie zdjęć w Ustawieniach.
   „Pismo na tekst”: rysunek → Gemini (klucz z czatu AI, zapytanie mzZapytaj z js/62) → tekst wstawiany pod rysunkiem.
   ════════════════════════════════════════════════════════════════ */
const RYS_KOL=['#1b1d2a','#E5484D','#2F6FEB','#1E9E6A','#E8890C','#8E4EC6'], RYS_ZN='\n%%ORBITA-RYSUNEK%%';
const RYS_PAP=[['gladki','Gładki'],['kratka','Kratka'],['linie','Linie'],['kropki','Kropki'],['mm','Milimetrowy']];
const RYS_IK={
  reka:'<path d="M5 4l13 7.5-5.6 1.5-2.9 5.2z"/>', pioro:'<path d="M4 20l1-4.5L16.5 4a1.8 1.8 0 0 1 2.6 0l.9.9a1.8 1.8 0 0 1 0 2.6L8.5 19z"/>',
  zakr:'<path d="M9 14.5l-2.5 2.5V19.5H4M9 14.5l3.5 3.5 8-8.5-3.5-3.5zM13 20h7"/>', gumka:'<path d="M9 19.5l-4.7-4.7a1.5 1.5 0 0 1 0-2.1L12.5 4.5a1.5 1.5 0 0 1 2.1 0l5 5a1.5 1.5 0 0 1 0 2.1L11.7 19.5zM8.5 8.5l7 7M9 19.5h11"/>',
  tekst:'<path d="M5 6.5V4.5h14v2M12 4.5v15M9 19.5h6"/>', ksztalt:'<rect x="3.5" y="3.5" width="10" height="10" rx="1.5"/><circle cx="15" cy="15" r="5.5"/>', foto:'<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m4 17 5-4.5 3.5 3 3-2.5 5 4"/>',
  cofnij:'<path d="M8.5 5 4.5 9l4 4M4.5 9H14a5.5 5.5 0 0 1 0 11h-3"/>', ponow:'<path d="m15.5 5 4 4-4 4M19.5 9H10a5.5 5.5 0 0 0 0 11h3"/>', opcje:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  kosz:'<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>', kopia:'<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5h-9a2 2 0 0 0-2 2v8"/>', czytaj:'<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16M8 9.5h8M12 9.5v6"/>',
  linia:'<path d="M5 19 19 5"/>', strzalka:'<path d="M5 19 19 5M11 5h8v8"/>', prost:'<rect x="4" y="6" width="16" height="12"/>', elipsa:'<ellipse cx="12" cy="12" rx="8.5" ry="6.5"/>', trojkat:'<path d="M12 5 20 19H4z"/>', uklad:'<path d="M5 3.5V19h15.5M3 6l2-2.5L7 6M18 17l2.5 2L18 21"/>',
  os:'<path d="M3 12h6M11.5 12h1M15 12h6"/>', wymiar:'<path d="M4 12h16M5.5 7v10M18.5 7v10M3.5 14l4-4M16.5 14l4-4"/>', obc:'<path d="M4 5h16M5 5v12M12 5v12M19 5v12M3.5 14.5 5 17l1.5-2.5M10.5 14.5 12 17l1.5-2.5M17.5 14.5 19 17l1.5-2.5"/>', podp:'<path d="M12 5l6 10H6zM4 19h16"/>', podr:'<path d="M12 4l5.5 9h-11zM4 19.5h16"/><circle cx="9" cy="16" r="1.5"/><circle cx="15" cy="16" r="1.5"/>'
};
const RYS_KSZT=[['Podstawowe',[['linia','Linia'],['strzalka','Strzałka'],['prost','Prostokąt'],['elipsa','Elipsa'],['trojkat','Trójkąt'],['uklad','Osie x, y']]],['Budowlane',[['wymiar','Wymiar'],['os','Oś'],['obc','Obciążenie'],['podp','Podpora stała'],['podr','Podpora przesuwna']]]];
const RYS_DWA=new Set(['linia','strzalka','os','wymiar','obc']), RYS_RAM=new Set(['prost','elipsa','uklad','foto']);
const rysSvg = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${RYS_IK[k]}</svg>`;
let RYS=null;

/* ─── geometria i rozpoznawanie ─── */
const rysOdl = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
function rysRDP(P, eps){ if(P.length<3) return P; let dm=0, im=0; const a=P[0], b=P[P.length-1], L=rysOdl(a,b)||1;
  for(let i=1;i<P.length-1;i++){ const d=Math.abs((b.x-a.x)*(a.y-P[i].y)-(a.x-P[i].x)*(b.y-a.y))/L; if(d>dm){ dm=d; im=i; } }
  return dm>eps?[...rysRDP(P.slice(0,im+1),eps).slice(0,-1), ...rysRDP(P.slice(im),eps)]:[a,b]; }
/* kreska → kształt (albo null, gdy to zwykłe pismo/szkic) */
function rysRozpoznaj(P){
  if(P.length<4) return null;
  const xs=P.map(p=>p.x), ys=P.map(p=>p.y), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys), w=x1-x0, h=y1-y0, diag=Math.hypot(w,h);
  if(diag<24) return null;
  let dl=0; for(let i=1;i<P.length;i++) dl+=rysOdl(P[i],P[i-1]);
  const a=P[0], b=P[P.length-1], zamk=rysOdl(a,b)<Math.max(22,diag*0.22);
  if(!zamk){
    const ci=rysOdl(a,b); if(dl<ci*1.12){   /* prosta — przyciąganie do poziomu/pionu */
      let B={...b}; const kat=Math.abs(Math.atan2(b.y-a.y,b.x-a.x)); if(kat<0.09||kat>Math.PI-0.09) B.y=a.y; else if(Math.abs(kat-Math.PI/2)<0.09) B.x=a.x;
      return {t:'linia', a:{...a}, b:B}; }
    /* strzałka: prosty trzon + krótki „daszek” na końcu (2 załamania przy końcu) */
    const V=rysRDP(P, diag*0.05); if(V.length>=4 && V.length<=5){ const trzon=rysOdl(V[0],V[1]); let reszta=0; for(let i=2;i<V.length;i++) reszta+=rysOdl(V[i],V[i-1]);
      if(trzon>diag*0.6 && reszta<trzon*0.9 && V.slice(2).every(p=>rysOdl(p,V[1])<trzon*0.45)) return {t:'strzalka', a:{...V[0]}, b:{...V[1]}}; }
    return null; }
  /* zamknięty obrys: RDP osobno na dwóch połówkach (od startu do najdalszego punktu i z powrotem) */
  let far=0, fd=0; P.forEach((p,i)=>{ const d=rysOdl(p,a); if(d>fd){ fd=d; far=i; } });
  let V=[...rysRDP(P.slice(0,far+1), diag*0.07).slice(0,-1), ...rysRDP([...P.slice(far), a], diag*0.07).slice(0,-1)];
  V=V.filter((p,i)=>i===0||rysOdl(p,V[i-1])>diag*0.13); if(V.length>3 && rysOdl(V[0],V[V.length-1])<diag*0.13) V.pop();   /* sklej wierzchołki tuż obok siebie (początek/koniec kreski) */
  const cx=(x0+x1)/2, cy=(y0+y1)/2, rx=w/2||1, ry=h/2||1;
  /* dopasowanie elipsy wpisanej w ramkę */
  const odch=P.reduce((s,p)=>s+Math.abs(Math.hypot((p.x-cx)/rx,(p.y-cy)/ry)-1),0)/P.length;
  if(V.length===3 && odch>0.12) return {t:'wielokat', P:V.map(p=>({...p}))};
  if(V.length===4 && odch>0.085){   /* czworokąt: prawie prostopadły do osi → prostokąt z ramki */
    const osiowy=V.every((p,i)=>{ const q=V[(i+1)%4], k=Math.abs(Math.atan2(q.y-p.y,q.x-p.x))%(Math.PI/2); return k<0.22||k>Math.PI/2-0.22; });
    return osiowy?{t:'prost', x:x0, y:y0, w, h}:{t:'wielokat', P:V.map(p=>({...p}))}; }
  if(odch<0.11){ const kolo=Math.abs(w-h)<Math.max(w,h)*0.18, r=(rx+ry)/2; const X=kolo?r:rx, Y=kolo?r:ry; return {t:'elipsa', x:cx-X, y:cy-Y, w:2*X, h:2*Y}; }
  if((V.length===5||V.length===6) && odch>0.12) return {t:'wielokat', P:V.map(p=>({...p}))};
  return null;
}

const rysZaokr = v => Math.round(v*10)/10;
/* nowy element z każdym punktem przepuszczonym przez f({x,y}); sk = skala rozmiaru tekstu i podpór */
function rysMapuj(e, f, sk=1){ const n={...e}, q=p=>{ const r=f(p); return p.p===undefined?{x:r.x,y:r.y}:{x:r.x,y:r.y,p:p.p}; };
  if(e.P) n.P=e.P.map(q); if(e.a){ n.a=q(e.a); n.b=q(e.b); }
  if(RYS_RAM.has(e.t)){ const a=q({x:e.x,y:e.y}), b=q({x:e.x+e.w,y:e.y+e.h}); n.x=Math.min(a.x,b.x); n.y=Math.min(a.y,b.y); n.w=Math.abs(b.x-a.x); n.h=Math.abs(b.y-a.y); }
  else if(e.x!==undefined){ const a=q({x:e.x,y:e.y}); n.x=a.x; n.y=a.y; n.s=Math.max(8,e.s*sk); }
  return n; }
const rysCt = document.createElement('canvas').getContext('2d');
function rysTekstWym(tx, s){ rysCt.font=`500 ${s}px Inter,"Segoe UI",sans-serif`; const L=String(tx).split('\n'); return {w:Math.max(...L.map(l=>rysCt.measureText(l).width),4), h:L.length*s*1.3, L}; }
function rysRamka(e){   /* {x0,y0,x1,y1} bez grubości kreski */
  if(RYS_RAM.has(e.t)) return {x0:e.x,y0:e.y,x1:e.x+e.w,y1:e.y+e.h};
  if(e.t==='tekst'){ const m=rysTekstWym(e.tx,e.s); return {x0:e.x,y0:e.y,x1:e.x+m.w,y1:e.y+m.h}; }
  if(e.t==='podp'||e.t==='podr') return {x0:e.x-e.s*.75,y0:e.y,x1:e.x+e.s*.75,y1:e.y+e.s*1.25};
  const P=e.P||[e.a,e.b]; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; P.forEach(p=>{ x0=Math.min(x0,p.x); y0=Math.min(y0,p.y); x1=Math.max(x1,p.x); y1=Math.max(y1,p.y); });
  if(e.t==='obc'||e.t==='wymiar'){ const z=e.t==='obc'?46+20:26; x0-=8; x1+=8; y0-=z; y1+=8; } return {x0,y0,x1,y1}; }
const rysSuma = L => L.map(rysRamka).reduce((a,b)=>({x0:Math.min(a.x0,b.x0),y0:Math.min(a.y0,b.y0),x1:Math.max(a.x1,b.x1),y1:Math.max(a.y1,b.y1)}));
function rysObrys(e){   /* punkty obrysu — gumka i zaznaczanie */
  if(e.t==='kreska') return e.P; if(e.t==='wielokat') return [...e.P,e.P[0]]; if(e.a) return [e.a,e.b];
  if(e.t==='elipsa') return Array.from({length:33},(_,i)=>({x:e.x+e.w/2+e.w/2*Math.cos(i/16*Math.PI), y:e.y+e.h/2+e.h/2*Math.sin(i/16*Math.PI)}));
  const r=rysRamka(e); return [{x:r.x0,y:r.y0},{x:r.x1,y:r.y0},{x:r.x1,y:r.y1},{x:r.x0,y:r.y1},{x:r.x0,y:r.y0}]; }
function rysTrafia(e, p, r, srodek){
  const R=rysRamka(e); if(p.x<R.x0-r||p.x>R.x1+r||p.y<R.y0-r||p.y>R.y1+r) return false;
  if(/^(tekst|podp|podr|obc)$/.test(e.t) || (srodek&&(e.wyp||e.t==='foto'))) return true;
  const P=rysObrys(e), z=r+e.gr/2; if(P.length===1) return rysOdl(P[0],p)<z;
  for(let i=1;i<P.length;i++){ const a=P[i-1], b=P[i], l2=(b.x-a.x)**2+(b.y-a.y)**2||1, t=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.y-a.y)*(b.y-a.y))/l2)); if(Math.hypot(p.x-(a.x+t*(b.x-a.x)),p.y-(a.y+t*(b.y-a.y)))<z) return true; }
  return false; }
/* punkty, do których przyciągają się końce: rogi, końce, środki */
function rysPunktyP(e){ if(e.t==='kreska'||e.t==='foto'||e.t==='tekst') return []; if(e.a) return [e.a,e.b,{x:(e.a.x+e.b.x)/2,y:(e.a.y+e.b.y)/2}];
  if(e.t==='podp'||e.t==='podr') return [{x:e.x,y:e.y}];
  if(e.t==='wielokat') return e.P.flatMap((p,i)=>{ const q=e.P[(i+1)%e.P.length]; return [p,{x:(p.x+q.x)/2,y:(p.y+q.y)/2}]; });
  const {x,y,w,h}=e, S=[{x:x+w/2,y},{x:x+w,y:y+h/2},{x:x+w/2,y:y+h},{x,y:y+h/2},{x:x+w/2,y:y+h/2}]; return e.t==='elipsa'?S:[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h},...S]; }
function rysPrzyciagnij(p, od, bez){
  if(!RYS.przyc) return p; let nj=null, d=11/RYS.v.k; RYS.el.forEach(e=>{ if(e===bez) return; rysPunktyP(e).forEach(q=>{ const o=rysOdl(p,q); if(o<d){ d=o; nj=q; } }); });
  if(nj){ RYS.punkt=nj; return {x:nj.x,y:nj.y}; }
  if(od){ const k=Math.atan2(p.y-od.y,p.x-od.x), sk=Math.PI/12, n=Math.round(k/sk)*sk, l=rysOdl(p,od); if(Math.abs(k-n)<.05) return {x:od.x+l*Math.cos(n), y:od.y+l*Math.sin(n)}; }
  return p; }

/* ─── rysowanie na płótnie ─── */
const RYS_FOTO={};
function rysFoto(e){ let im=RYS_FOTO[e.src]; if(!im){ im=RYS_FOTO[e.src]=new Image(); im.onload=()=>rysMaluj(); im.src=e.src; } return im.complete&&im.naturalWidth?im:null; }
function rysWypelnij(c,e,sc){ if(!e.wyp) return; if(e.wyp==='tlo'){ c.globalAlpha=.16; c.fillStyle=e.kol; c.fill(sc); c.globalAlpha=1; return; }
  const r=rysRamka(e), h=r.y1-r.y0; c.save(); c.clip(sc); c.beginPath(); for(let x=r.x0-h;x<r.x1;x+=12){ c.moveTo(x,r.y1); c.lineTo(x+h,r.y0); } c.lineWidth=Math.max(.8,e.gr*.4); c.globalAlpha=.75; c.stroke(); c.restore(); }
function rysGrot(c,a,b,d){ const k=Math.atan2(b.y-a.y,b.x-a.x); c.moveTo(b.x-d*Math.cos(k-.42),b.y-d*Math.sin(k-.42)); c.lineTo(b.x,b.y); c.lineTo(b.x-d*Math.cos(k+.42),b.y-d*Math.sin(k+.42)); }
function rysOpis(c,e,x,y,k){ if(!e.tx) return; c.save(); c.translate(x,y); if(k>Math.PI/2+.01) k-=Math.PI; if(k<-Math.PI/2+.01) k+=Math.PI; c.rotate(k); c.fillStyle=e.kol; c.font='500 17px Inter,"Segoe UI",sans-serif'; c.textAlign='center'; c.textBaseline='bottom'; c.fillText(e.tx,0,-5); c.restore(); }
function rysElement(c, e){
  c.strokeStyle=e.kol; c.fillStyle=e.kol; c.lineWidth=e.gr; c.lineCap='round'; c.lineJoin='round'; c.globalAlpha=e.zakr?.32:1; c.setLineDash([]); c.beginPath();
  if(e.t==='kreska'){ const P=e.P;
    if(!e.zakr && P[0].p!==undefined){ let q=P[0]; for(let i=1;i<P.length;i++){ const m=i<P.length-1?{x:(P[i].x+P[i+1].x)/2,y:(P[i].y+P[i+1].y)/2}:P[i]; c.beginPath(); c.lineWidth=e.gr*(.35+1.3*P[i].p); c.moveTo(q.x,q.y); c.quadraticCurveTo(P[i].x,P[i].y,m.x,m.y); c.stroke(); q=m; } return; }
    c.moveTo(P[0].x,P[0].y); for(let i=1;i<P.length-1;i++) c.quadraticCurveTo(P[i].x,P[i].y,(P[i].x+P[i+1].x)/2,(P[i].y+P[i+1].y)/2); const k=P[P.length-1]; c.lineTo(k.x,k.y); c.stroke(); c.globalAlpha=1; return; }
  if(e.t==='foto'){ const im=rysFoto(e); if(im) c.drawImage(im,e.x,e.y,e.w,e.h); else { c.lineWidth=1; c.strokeRect(e.x,e.y,e.w,e.h); } return; }
  if(e.t==='tekst'){ const m=rysTekstWym(e.tx,e.s); c.font=rysCt.font; c.textAlign='left'; c.textBaseline='top'; m.L.forEach((l,i)=>c.fillText(l,e.x,e.y+i*e.s*1.3+e.s*.15)); return; }
  if(e.a){ const {a,b}=e, k=Math.atan2(b.y-a.y,b.x-a.x), sx=(a.x+b.x)/2, sy=(a.y+b.y)/2;
    if(e.t==='os') c.setLineDash([20,6,2,6].map(x=>x*Math.max(.7,e.gr/3)));
    if(e.t==='obc'){ const h=46, n=Math.max(2,Math.round(rysOdl(a,b)/34)); c.moveTo(a.x,a.y-h); c.lineTo(b.x,b.y-h); for(let i=0;i<=n;i++){ const x=a.x+(b.x-a.x)*i/n, y=a.y+(b.y-a.y)*i/n-2; c.moveTo(x,y-h+2); c.lineTo(x,y); rysGrot(c,{x,y:y-9},{x,y},9); } c.stroke(); rysOpis(c,e,sx,sy-h,k); return; }
    c.moveTo(a.x,a.y); c.lineTo(b.x,b.y); if(e.t==='strzalka') rysGrot(c,a,b,Math.max(12,e.gr*4)); c.stroke(); c.setLineDash([]);
    if(e.t==='wymiar'){ c.beginPath(); [a,b].forEach(p=>{ const u=k+Math.PI/2, v=k-Math.PI/4; c.moveTo(p.x-10*Math.cos(u),p.y-10*Math.sin(u)); c.lineTo(p.x+10*Math.cos(u),p.y+10*Math.sin(u)); c.moveTo(p.x-7*Math.cos(v),p.y-7*Math.sin(v)); c.lineTo(p.x+7*Math.cos(v),p.y+7*Math.sin(v)); }); c.stroke(); rysOpis(c,e,sx,sy,k); }
    return; }
  if(e.t==='podp'||e.t==='podr'){ const s=e.s, y=e.y+s*.85; c.moveTo(e.x,e.y); c.lineTo(e.x+s*.5,y); c.lineTo(e.x-s*.5,y); c.closePath();
    if(e.t==='podr'){ [-.28,.28].forEach(d=>{ c.moveTo(e.x+(d+.1)*s,y+s*.12); c.arc(e.x+d*s,y+s*.12,s*.1,0,6.2832); }); c.moveTo(e.x-s*.7,y+s*.25); c.lineTo(e.x+s*.7,y+s*.25); }
    else { c.moveTo(e.x-s*.7,y); c.lineTo(e.x+s*.7,y); for(let i=-3;i<=3;i++){ c.moveTo(e.x+i*s*.2+s*.08,y); c.lineTo(e.x+i*s*.2-s*.12,y+s*.22); } } c.stroke(); return; }
  if(e.t==='uklad'){ const x=e.x+Math.min(14,e.w*.1), y=e.y+e.h-Math.min(14,e.h*.1); c.moveTo(x,e.y+e.h); c.lineTo(x,e.y); rysGrot(c,{x,y:e.y+9},{x,y:e.y},12); c.moveTo(e.x,y); c.lineTo(e.x+e.w,y); rysGrot(c,{x,y},{x:e.x+e.w,y},12); c.stroke();
    c.font='italic 500 18px Inter,"Segoe UI",sans-serif'; c.textBaseline='top'; c.textAlign='left'; c.fillText('y',x+10,e.y-4); c.textBaseline='bottom'; c.textAlign='right'; c.fillText('x',e.x+e.w,y-8); return; }
  const sc=new Path2D(); if(e.t==='prost') sc.rect(e.x,e.y,e.w,e.h); else if(e.t==='elipsa') sc.ellipse(e.x+e.w/2,e.y+e.h/2,e.w/2,e.h/2,0,0,Math.PI*2); else { e.P.forEach((p,i)=>i?sc.lineTo(p.x,p.y):sc.moveTo(p.x,p.y)); sc.closePath(); }
  rysWypelnij(c,e,sc); c.stroke(sc);
}
function rysPapier(c, pap, R, k){   /* tło kartki w granicach R */
  if(pap==='gladki') return; const li=(kr,al,w,pion=true)=>{ if(kr*k<5) return; c.beginPath(); if(pion) for(let x=Math.ceil(R.x0/kr)*kr;x<R.x1;x+=kr){ c.moveTo(x,R.y0); c.lineTo(x,R.y1); } for(let y=Math.ceil(R.y0/kr)*kr;y<R.y1;y+=kr){ c.moveTo(R.x0,y); c.lineTo(R.x1,y); } c.strokeStyle=`rgba(80,100,190,${al})`; c.lineWidth=w; c.stroke(); };
  c.setLineDash([]); c.globalAlpha=1;
  if(pap==='kratka') li(25,.2,.8); else if(pap==='linie') li(38,.28,.9,false); else if(pap==='mm'){ li(10,.16,.5); li(50,.28,.8); li(100,.42,1); }
  else { if(25*k<8) return; c.fillStyle='rgba(80,100,190,.42)'; for(let x=Math.ceil(R.x0/25)*25;x<R.x1;x+=25) for(let y=Math.ceil(R.y0/25)*25;y<R.y1;y+=25) c.fillRect(x-1,y-1,2,2); } }

/* ─── płótna: #rysCv — gotowe elementy, #rysTop — to, co właśnie powstaje, i zaznaczenie ─── */
let rysKl=0;
function rysMaluj(){ if(!RYS||rysKl) return; rysKl=requestAnimationFrame(()=>{ rysKl=0; if(!RYS) return; const cv=$('#rysCv'), c=cv.getContext('2d'), {k,x,y}=RYS.v, d=RYS.d; c.setTransform(d,0,0,d,0,0); c.globalAlpha=1; c.fillStyle='#fff'; c.fillRect(0,0,RYS.W,RYS.H);
  c.setTransform(d*k,0,0,d*k,d*x,d*y); rysPapier(c,RYS.pap,{x0:-x/k,y0:-y/k,x1:(RYS.W-x)/k,y1:(RYS.H-y)/k},k); const uk=RYS.ukryte; RYS.el.forEach(e=>{ if(!uk||!uk.has(e)) rysElement(c,e); }); rysGora(); }); }
const rysZaz = () => RYS.el.filter(e=>RYS.zaz.has(e));
function rysUchwyty(L){ if(L.length===1&&L[0].a) return [['a',L[0].a],['b',L[0].b]]; const r=rysSuma(L); if(L.length===1&&/^pod/.test(L[0].t)) return [['se',{x:r.x1,y:r.y1}]]; return [['nw',{x:r.x0,y:r.y0}],['ne',{x:r.x1,y:r.y0}],['se',{x:r.x1,y:r.y1}],['sw',{x:r.x0,y:r.y1}]]; }
function rysGora(){ const cv=$('#rysTop'); if(!cv||!RYS) return; const c=cv.getContext('2d'), {k,x,y}=RYS.v, d=RYS.d; c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,cv.width,cv.height); c.setTransform(d*k,0,0,d*k,d*x,d*y);
  if(RYS.biez) [].concat(RYS.biez).forEach(e=>rysElement(c,e)); c.globalAlpha=1; c.setLineDash([]);
  const L=RYS.ruch?[].concat(RYS.biez||[]):rysZaz();
  if(L.length){ const r=rysSuma(L); c.strokeStyle='#5B5BD6'; c.lineWidth=1.4/k; if(!(L.length===1&&L[0].a)){ c.setLineDash([5/k,4/k]); c.strokeRect(r.x0-6/k,r.y0-6/k,r.x1-r.x0+12/k,r.y1-r.y0+12/k); c.setLineDash([]); }
    rysUchwyty(L).forEach(([,p])=>{ c.beginPath(); c.arc(p.x,p.y,6/k,0,6.2832); c.fillStyle='#fff'; c.fill(); c.stroke(); }); }
  if(RYS.ramka){ const r=RYS.ramka; c.fillStyle='rgba(91,91,214,.1)'; c.strokeStyle='#5B5BD6'; c.lineWidth=1/k; c.fillRect(r.x,r.y,r.w,r.h); c.strokeRect(r.x,r.y,r.w,r.h); }
  if(RYS.punkt){ c.beginPath(); c.arc(RYS.punkt.x,RYS.punkt.y,7/k,0,6.2832); c.strokeStyle='#E5484D'; c.lineWidth=2/k; c.stroke(); } }
function rysRozmiar(){ if(!RYS) return; const b=$('#rysPole').getBoundingClientRect(); RYS.W=b.width; RYS.H=b.height; RYS.d=Math.min(2.5,devicePixelRatio||1); ['#rysCv','#rysTop'].forEach(s=>{ const c=$(s); c.width=Math.round(RYS.W*RYS.d); c.height=Math.round(RYS.H*RYS.d); }); rysMaluj(); }
function rysDopasuj(){ if(!RYS.el.length){ RYS.v={k:1,x:RYS.W/2,y:RYS.H/2}; } else { const r=rysSuma(RYS.el), k=Math.min(1.5,Math.max(.1,Math.min((RYS.W-60)/(r.x1-r.x0+1),(RYS.H-190)/(r.y1-r.y0+1)))); RYS.v={k, x:RYS.W/2-(r.x0+r.x1)/2*k, y:RYS.H/2-20-(r.y0+r.y1)/2*k}; } rysZoomTxt(); rysMaluj(); }
function rysZoom(m, sx=RYS.W/2, sy=RYS.H/2){ const v=RYS.v, k=Math.min(8,Math.max(.1,v.k*m)); RYS.v={k, x:sx-(sx-v.x)*k/v.k, y:sy-(sy-v.y)*k/v.k}; rysZoomTxt(); rysMaluj(); }
const rysZoomTxt = () => { rysKursor(); const z=$('#rysZoomT'); if(z) z.textContent=Math.round(RYS.v.k*100)+'%'; };

/* ─── zmiany i historia ─── */
function rysUstaw(el){ RYS.hist.push(RYS.el); if(RYS.hist.length>200) RYS.hist.shift(); RYS.przod=[]; RYS.el=el; RYS.zm=true; rysMaluj(); rysPasek(); }
const rysDodaj = e => rysUstaw([...RYS.el,e]);
function rysKrok(z, na){ if(!RYS[z].length) return; RYS[na].push(RYS.el); RYS.el=RYS[z].pop(); RYS.zaz.clear(); RYS.zm=true; rysMaluj(); rysPasek(); }
function rysZmienZaz(f){ const nz=new Set(), el=RYS.el.map(e=>{ if(!RYS.zaz.has(e)) return e; const n=f(e); nz.add(n); return n; }); RYS.zaz=nz; rysUstaw(el); }
function rysUsunZaz(){ if(!RYS.zaz.size) return; const z=RYS.zaz; RYS.zaz=new Set(); rysUstaw(RYS.el.filter(e=>!z.has(e))); }
function rysPowiel(){ const K=rysZaz().map(e=>rysMapuj(e,p=>({x:p.x+22,y:p.y+22}))); if(!K.length) return; RYS.zaz=new Set(K); rysUstaw([...RYS.el,...K]); }

/* ─── paski ─── */
function rysPasek(){ if(!RYS) return; const R=RYS, z=R.zaz.size, ks=RYS_KSZT.flatMap(g=>g[1]).find(x=>x[0]===R.kszt);
  $('#rysCof').disabled=!R.hist.length; $('#rysPon').disabled=!R.przod.length;
  const n=(k,t,ik=k)=>`<button type="button" class="rys-n" data-rysn="${k}" aria-pressed="${R.narz===k}" title="${t}" aria-label="${t}">${rysSvg(ik)}</button>`;
  $('#rysNarz').innerHTML=n('reka','Zaznacz i przesuń (V)')+n('pioro','Pióro (P)')+n('zakr','Zakreślacz (H)')+n('gumka','Gumka (E)')+n('ksztalt',`Kształty: ${ks[1].toLowerCase()} (S)`,R.narz==='ksztalt'?R.kszt:'ksztalt')+n('tekst','Tekst (T)')+`<button type="button" class="rys-n" data-rysa="foto" title="Dodaj zdjęcie i rysuj po nim" aria-label="Dodaj zdjęcie">${rysSvg('foto')}</button>`;
  const kszt=R.narz==='ksztalt'?`<div class="rys-ksz">${RYS_KSZT.map(([t,L])=>`<span>${t}</span>${L.map(([k,l])=>`<button type="button" class="rys-n" data-rysks="${k}" aria-pressed="${R.kszt===k}" title="${l}" aria-label="${l}">${rysSvg(k)}</button>`).join('')}`).join('')}</div>`:'';
  const kol=R.narz!=='gumka'?`<div class="rys-kole">${RYS_KOL.map(c=>`<button type="button" class="rys-kol" data-rysk="${c}" style="--c:${c}" aria-pressed="${R.kol===c}" aria-label="Kolor ${c}"></button>`).join('')}<label class="rys-kol wl" style="--c:${R.kol}" title="Własny kolor" aria-label="Własny kolor"><input type="color" id="rysKolW" value="${R.kol}"></label></div>
    <input type="range" id="rysGr" min="1" max="14" step=".5" value="${R.gr}" aria-label="Grubość">`:'';
  const wyp=R.narz==='ksztalt'&&/^(prost|elipsa|trojkat)$/.test(R.kszt)||(z&&rysZaz().some(e=>/^(prost|elipsa|wielokat)$/.test(e.t)))?`<div class="rys-kole">${[['','Bez wypełnienia'],['tlo','Kolorowe tło'],['kreski','Kreskowanie przekroju']].map(([v,t])=>`<button type="button" class="rys-wyp w-${v||'nic'}" data-rysw="${v}" aria-pressed="${R.wyp===v}" title="${t}" aria-label="${t}"></button>`).join('')}</div>`:'';
  const zaz=z?`<div class="rys-kole"><button type="button" class="rys-n" data-rysa="powiel" title="Powiel (Ctrl+D)" aria-label="Powiel">${rysSvg('kopia')}</button><button type="button" class="rys-n" data-rysa="usun" title="Usuń (Delete)" aria-label="Usuń">${rysSvg('kosz')}</button></div>`:'';
  $('#rysOpc').innerHTML=kszt+`<div class="rys-w">${kol}${wyp}${zaz}</div>`; $('#rysOpc').hidden=!(kszt||kol||wyp||zaz);
  rysKursor(); }
/* własny kursor: systemowy krzyżyk ginął na białej kartce w kratkę. Kropka/kółko ma prawdziwą grubość narzędzia, ciemne kreski mają białą obwódkę.
   Przy rysiku/tablecie system pokazuje kursor różnie albo wcale, więc wtedy jego kursor jest wyłączony (.rys-pole.pen), a ten sam znak jeździ jako element #rysKur */
function rysKursor(){ const R=RYS, t=$('#rysTop'); if(!R||!t) return; const n=R.narz, k=R.v.k, zn=(d,w)=>`<path d="${d}" fill="none" stroke="#fff" stroke-width="${w+2.6}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#15151f" stroke-width="${w}" stroke-linecap="round"/>`;
  let S=32, c=16, w='', zap='crosshair';
  if(n==='reka'){ t.style.cursor='default'; $('#rysKur').innerHTML=''; R.kurS=0; return; }
  if(n==='tekst'){ w=zn('M12 6h2.5q1.5 0 1.5 1.5v17q0 1.5-1.5 1.5H12M20 6h-2.5q-1.5 0-1.5 1.5M16 24.5q0 1.5 1.5 1.5H20',1.6); zap='text'; }
  else if(n==='gumka'){ const q=Math.min(48,Math.max(5,9/Math.min(1.5,k)*k)); S=Math.max(32,Math.ceil(q*2+6)); c=S/2; w=`<circle cx="${c}" cy="${c}" r="${q}" fill="#fff" fill-opacity=".6" stroke="#fff" stroke-width="4"/><circle cx="${c}" cy="${c}" r="${q}" fill="none" stroke="#15151f" stroke-width="1.6"/>`; }
  else { const z=n==='zakr', q=Math.min(46,Math.max(1.6,(z?Math.max(14,R.gr*4):R.gr)*k/2)), o=q+4; S=Math.ceil((o+7)*2+4); S+=S%2; c=S/2;
    w=`<circle cx="${c}" cy="${c}" r="${q}" fill="${R.kol}" fill-opacity="${z?.35:1}" stroke="#fff" stroke-width="1.6"/>`+(z?`<circle cx="${c}" cy="${c}" r="${q}" fill="none" stroke="#15151f" stroke-width="1"/>`:'')+zn([[0,-1],[1,0],[0,1],[-1,0]].map(([x,y])=>`M${c+x*o} ${c+y*o}l${x*6} ${y*6}`).join(''),1.8); }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">${w}</svg>`; if(R.kurT===svg&&R.kurS) return;
  R.kurT=svg; R.kurS=S; t.style.cursor=`url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(c)} ${Math.round(c)}, ${zap}`; const i=$('#rysKur'); i.innerHTML=svg; i.firstChild.style.cssText=`width:${S}px;height:${S}px`; }
function rysKurRuch(e){ const i=$('#rysKur'); if(!i) return; const jest=e.pointerType==='pen'&&e.target.id==='rysTop'&&RYS.kurS; i.hidden=!jest; $('#rysPole').classList.toggle('pen',!!jest); if(jest){ const p=rysEkran(e); i.style.transform=`translate(${p.x-RYS.kurS/2}px,${p.y-RYS.kurS/2}px)`; } }
function rysOpcje(){ const p=$('#rysMenu'); if(!p.hidden){ p.hidden=true; return; } const w=(n,L,akt,at)=>`<b>${n}</b><div class="rys-seg">${L.map(([k,t])=>`<button type="button" ${at}="${k}" aria-pressed="${akt===k}">${t}</button>`).join('')}</div>`;
  p.innerHTML=w('Kartka',RYS_PAP,RYS.pap,'data-ryspap')+w('Wyrównuj kształty',[['hold','Po przytrzymaniu'],['auto','Od razu'],['nie','Nigdy']],RYS.tryb,'data-ryst')+w('Przyciąganie do punktów i kątów',[['1','Tak'],['0','Nie']],RYS.przyc?'1':'0','data-rysp'); p.hidden=false; }

/* ─── otwieranie i zapis ─── */
function rysOtworz(dane){
  if(RYS) return; const s=getSelection(), r=ntRich();
  RYS={el:dane?dane.el:[], pap:dane?dane.pap:store.get('rysPap','kratka'), zid:dane?dane.zid:'', hist:[], przod:[], zaz:new Set(), biez:null, narz:'pioro', kszt:store.get('rysKszt','prost'), kol:RYS_KOL[0], gr:3, wyp:'', tryb:store.get('rysTryb','hold'), przyc:store.get('rysPrzyc','1')==='1',
    v:{k:1,x:0,y:0}, pal:new Map(), rysik:false, zakres:(s.rangeCount&&r&&r.contains(s.anchorNode))?s.getRangeAt(0).cloneRange():(typeof ntLastRange!=='undefined'?ntLastRange:null)};
  const m=document.createElement('div'); m.id='rysModal'; m.className='rys'; m.setAttribute('role','dialog'); m.setAttribute('aria-modal','true'); m.setAttribute('aria-label','Rysunek');
  m.innerHTML=`<div class="rys-top"><button type="button" class="rys-t" data-rysa="zamknij">Anuluj</button>
      <div class="rys-kole"><button type="button" class="rys-n" id="rysCof" data-rysa="cofnij" title="Cofnij (Ctrl+Z)" aria-label="Cofnij">${rysSvg('cofnij')}</button><button type="button" class="rys-n" id="rysPon" data-rysa="ponow" title="Ponów (Ctrl+Y)" aria-label="Ponów">${rysSvg('ponow')}</button></div>
      <div class="rys-kole"><button type="button" class="rys-t cz" data-rysa="czytaj" title="Gemini odczyta pismo i wstawi tekst do notatki">${rysSvg('czytaj')}<span>Pismo na tekst</span></button><button type="button" class="rys-n" data-rysa="opcje" title="Kartka i kształty" aria-label="Kartka i kształty">${rysSvg('opcje')}</button><button type="button" class="rys-t ok" data-rysa="gotowe">Gotowe</button></div></div>
    <div class="rys-pole" id="rysPole"><canvas id="rysCv"></canvas><canvas id="rysTop"></canvas><i class="rys-kur" id="rysKur" aria-hidden="true" hidden></i><div class="rys-menu" id="rysMenu" hidden></div><div class="rys-info" id="rysInfo" role="status" hidden></div>
      <div class="rys-zoom"><button type="button" data-rysa="mniej" aria-label="Pomniejsz">−</button><button type="button" data-rysa="dopasuj" id="rysZoomT" title="Pokaż cały rysunek">100%</button><button type="button" data-rysa="wiecej" aria-label="Powiększ">+</button></div>
      <div class="rys-dol"><div class="rys-opc" id="rysOpc"></div><div class="rys-narz" id="rysNarz" role="toolbar" aria-label="Narzędzia"></div></div></div>`;
  document.body.appendChild(m); document.body.classList.add('tr-lock'); if(document.activeElement) document.activeElement.blur(); rysRozmiar(); rysPasek(); rysDopasuj();
}
function rysZamknij(){ const m=$('#rysModal'); m&&m.remove(); RYS=null; document.body.classList.remove('tr-lock'); }
let rysInfoT=0; function rysInfo(t, ms=2600){ const i=$('#rysInfo'); if(!i) return; i.textContent=t; i.hidden=!t; clearTimeout(rysInfoT); if(ms) rysInfoT=setTimeout(()=>{ i.hidden=true; },ms); }
/* obraz rysunku przycięty do zawartości */
async function rysObraz(dane){ const {el,pap}=dane; await Promise.all(el.filter(e=>e.t==='foto').map(e=>{ const im=RYS_FOTO[e.src]||(rysFoto(e),RYS_FOTO[e.src]); return im.complete?0:im.decode().catch(()=>0); }));
  const r=rysSuma(el), m=22, R={x0:r.x0-m,y0:r.y0-m,x1:r.x1+m,y1:r.y1+m}, w=R.x1-R.x0, h=R.y1-R.y0, k=Math.min(2,2600/Math.max(w,h)), cv=document.createElement('canvas'), c=cv.getContext('2d'); cv.width=Math.max(40,Math.round(w*k)); cv.height=Math.max(40,Math.round(h*k));
  c.fillStyle='#fff'; c.fillRect(0,0,cv.width,cv.height); c.setTransform(k,0,0,k,-R.x0*k,-R.y0*k); rysPapier(c,pap,R,k); el.forEach(e=>rysElement(c,e));
  return new Promise(ok=>cv.toBlob(ok, el.some(e=>e.t==='foto')?'image/jpeg':'image/png', .88)); }
const rysSciesnij = el => JSON.parse(JSON.stringify(el,(k,v)=>typeof v==='number'?(k==='p'?Math.round(v*100)/100:rysZaokr(v)):v));
async function rysPlik(dane){ const b=await rysObraz(dane); return new Blob([b, RYS_ZN+JSON.stringify({v:1, pap:dane.pap, el:rysSciesnij(dane.el)})],{type:b.type}); }
async function rysZPliku(blob){ const u=new Uint8Array(await blob.arrayBuffer()), z=new TextEncoder().encode(RYS_ZN); let i=u.length-z.length;
  szuk: for(;i>=0;i--){ for(let j=0;j<z.length;j++) if(u[i+j]!==z[j]) continue szuk; break; } if(i<0) return null;
  try{ const d=JSON.parse(new TextDecoder().decode(u.subarray(i+z.length))); return Array.isArray(d.el)?{el:d.el, pap:d.pap||'gladki'}:null; }catch(e){ return null; } }
async function rysGotowe(tekst){ const R=RYS; if(!R) return; if(!R.el.length||(!R.zm&&R.zid&&!tekst)) return rysZamknij();
  const blob=await rysPlik(R), zid=uid('ry'), stary=R.zid, zak=R.zakres; rysZamknij();
  const r=ntRich(); if(!r) return; const im=stary&&r.querySelector(`img[data-zid="${stary}"]`), txt=tekst?rysTxtHtml(tekst):'';
  if(im){ await ntzPut(zid,blob); NTZ_URL[zid]=URL.createObjectURL(blob); im.dataset.zid=zid; im.src=NTZ_URL[zid]; if(txt) (im.closest('div:not(#ntRich)')||im).insertAdjacentHTML('afterend',txt); ntSave(); ntFlush(); ntzKolejka.push(zid); ntzZapiszKolejke(); ntzWyslijKolejke(); return; }
  r.focus(); if(zak&&r.contains(zak.startContainer)){ const s=getSelection(); s.removeAllRanges(); s.addRange(zak); }
  await ntzWstawPlik(blob, zid, txt, 'Rysunek'); }
async function rysEdytuj(img){ const zid=img.dataset.zid, b=await ntzBlob(zid), d=b&&await rysZPliku(b); if(!d) return ntzMsg(b?'Tego rysunku nie da się edytować':'Rysunek jeszcze się nie pobrał. Spróbuj za chwilę'); rysOtworz({...d, zid}); }

/* ─── pismo na tekst (Gemini) ─── */
const rysTxtHtml = t => String(t).trim().split(/\n+/).map(l=>`<div>${esc(l.trim())}</div>`).join('');
async function rysCzytaj(){ if(!RYS.el.length) return rysInfo('Najpierw coś napisz'); if(!aiKlucz()) return rysInfo('Potrzebny jest klucz Gemini: wpisz go w czacie AI (prawy dolny róg)',5000);
  const R=RYS, b=$('[data-rysa=czytaj]'); if(R.stop) return; R.stop=new AbortController(); b.disabled=true; rysInfo('Odczytuję pismo…',0);
  try{ const j=await mzZapytaj(R, JSON.stringify({contents:[{role:'user',parts:[{inlineData:{mimeType:'image/png',data:await ntzB64(await new Response(await rysObraz({el:R.el,pap:'gladki'})).blob())}},{text:'Przepisz dokładnie odręczne pismo z obrazka, po polsku, z zachowaniem podziału na linie. Wzory zapisz w jednej linii zwykłym tekstem, np. x^2, a_1, 2/3. Pomiń rysunki i kształty. Zwróć sam przepisany tekst, bez komentarza. Jeśli nie ma pisma, zwróć słowo BRAK.'}]}], generationConfig:{temperature:0}}));
    if(RYS!==R) return; const t=((((j.candidates||[])[0]||{}).content||{}).parts||[]).map(p=>p.thought?'':p.text||'').join('').trim(); if(!t||t==='BRAK') throw new Error('Nie widzę tu pisma do odczytania');
    const p=$('#rysMenu'); p.innerHTML=`<b>Odczytany tekst</b><textarea id="rysTxt" rows="7">${esc(t)}</textarea><div class="rys-kole"><button type="button" class="rys-t" data-rysa="txtx">Zamknij</button><button type="button" class="rys-t" data-rysa="txtsam">Sam tekst</button><button type="button" class="rys-t ok" data-rysa="txtoba">Tekst i rysunek</button></div>`; p.hidden=false; rysInfo('',1);
  }catch(e){ if(RYS===R) rysInfo(/abort|stop/i.test(e.message)?'Przerwano':e.message,6000); } finally{ R.stop=null; b.disabled=false; } }
function rysSamTekst(t){ const R=RYS, zak=R.zakres, stary=R.zid; rysZamknij(); const r=ntRich(); if(!r) return; const im=stary&&r.querySelector(`img[data-zid="${stary}"]`);
  if(im){ (im.closest('div:not(#ntRich)')||im).insertAdjacentHTML('afterend',rysTxtHtml(t)); return ntSave(); } r.focus(); if(zak&&r.contains(zak.startContainer)){ const s=getSelection(); s.removeAllRanges(); s.addRange(zak); } document.execCommand('insertHTML',false,rysTxtHtml(t)); ntSave(); }

/* ─── pole tekstowe na płótnie: tekst, opis wymiaru i obciążenia ─── */
function rysPoleTxt(e, x, y){ rysTxtKoniec(); const s=e.t==='tekst'?e.s:17, k=RYS.v.k, t=document.createElement('textarea'); t.className='rys-txt'; t.rows=1; t.value=e.tx||''; t.placeholder=e.t==='tekst'?'Pisz…':e.t==='wymiar'?'np. 240 cm':'np. q = 5 kN/m';
  t.style.cssText=`left:${x*k+RYS.v.x}px;top:${y*k+RYS.v.y}px;font-size:${Math.max(12,s*k)}px;color:${e.kol}`; $('#rysPole').appendChild(t); RYS.txt={t,e}; const r=()=>{ t.style.height='auto'; t.style.height=t.scrollHeight+'px'; }; t.oninput=r; r(); t.focus();
  t.onkeydown=v=>{ v.stopPropagation(); if(v.key==='Escape'||(v.key==='Enter'&&(e.t!=='tekst'||v.ctrlKey))){ v.preventDefault(); rysTxtKoniec(); } }; t.onblur=()=>rysTxtKoniec(); if(RYS.el.includes(e)&&e.t==='tekst'){ RYS.ukryte=new Set([e]); rysMaluj(); } }
function rysTxtKoniec(){ const X=RYS&&RYS.txt; if(!X) return; RYS.txt=null; RYS.ukryte=null; const v=X.t.value.replace(/\s+$/,''), jest=RYS.el.includes(X.e); X.t.remove();
  if(v===(X.e.tx||'')){ rysMaluj(); return; } if(!v&&X.e.t==='tekst') return jest?rysUstaw(RYS.el.filter(q=>q!==X.e)):undefined; const n={...X.e,tx:v}; RYS.zaz.clear(); jest?rysUstaw(RYS.el.map(q=>q===X.e?n:q)):rysDodaj(n); }
function rysEdOpis(e){ if(e.t==='tekst') return rysPoleTxt(e,e.x,e.y), true; if(e.t==='wymiar'||e.t==='obc') return rysPoleTxt(e,(e.a.x+e.b.x)/2-30,(e.a.y+e.b.y)/2-(e.t==='obc'?74:28)), true; return false; }

/* ─── wskaźnik: mysz, palec, rysik ─── */
const rysEkran = e => { const r=$('#rysTop').getBoundingClientRect(); return {x:e.clientX-r.left,y:e.clientY-r.top}; };
const rysSwiat = p => ({x:(p.x-RYS.v.x)/RYS.v.k,y:(p.y-RYS.v.y)/RYS.v.k});
const rysStyl = () => ({kol:RYS.kol, gr:RYS.gr});
const rysR = () => 9/Math.min(1.5,RYS.v.k)*(RYS.dotyk?1.6:1);
function rysZRamki(t,a,b,rowno){ let w=b.x-a.x, h=b.y-a.y; if(rowno){ const m=Math.max(Math.abs(w),Math.abs(h)); w=m*Math.sign(w||1); h=m*Math.sign(h||1); } const x=Math.min(a.x,a.x+w), y=Math.min(a.y,a.y+h); w=Math.abs(w); h=Math.abs(h);
  if(t==='trojkat') return {t:'wielokat',P:[{x:x+w/2,y},{x:x+w,y:y+h},{x,y:y+h}],wyp:RYS.wyp,...rysStyl()}; return {t,x,y,w,h,...(t==='uklad'?{}:{wyp:RYS.wyp}),...rysStyl()}; }
function rysGumka(p){ const r=rysR(), el=RYS.el.filter(e=>!rysTrafia(e,p,r)); if(el.length!==RYS.el.length){ if(!RYS.gum){ RYS.gum=true; rysUstaw(el); } else { RYS.el=el; rysMaluj(); } } }
function rysKsztaltZ(P){ const k=rysRozpoznaj(P.map(p=>({x:p.x,y:p.y}))); if(!k) return null; const e={...k,...rysStyl()}; if(/^(prost|elipsa|wielokat)$/.test(e.t)) e.wyp=''; if(e.a){ e.a=rysPrzyciagnij(e.a); e.b=rysPrzyciagnij(e.b,e.a); } return e; }
const RYS_NAZ={linia:'linia',strzalka:'strzałka',prost:'prostokąt',elipsa:'elipsa',wielokat:'wielokąt'};
function rysStart(e){
  const s=rysEkran(e), p=rysSwiat(s), R=RYS; R.dotyk=e.pointerType==='touch'; R.punkt=null; $('#rysMenu').hidden=true; if(R.txt){ rysTxtKoniec(); if(R.narz==='tekst'){ R.akc={t:'nic'}; return; } }
  if(e.button===1||e.button===2||R.spacja||(R.dotyk&&R.rysik)){ R.akc={t:'pan',s,v:{...R.v}}; return; }
  if(R.narz==='gumka'||e.button===5||(e.buttons&32)){ R.akc={t:'gumka'}; R.gum=false; return rysGumka(p); }
  if(R.narz==='pioro'||R.narz==='zakr'){ const z=R.narz==='zakr'; R.akc={t:'kreska'}; R.biez={t:'kreska',P:[e.pointerType==='pen'&&!z?{...p,p:e.pressure||.5}:p],kol:R.kol,gr:z?Math.max(14,R.gr*4):R.gr,zakr:z}; return rysGora(); }
  if(R.narz==='tekst'){ const t=[...R.el].reverse().find(x=>/^(tekst|wymiar|obc)$/.test(x.t)&&rysTrafia(x,p,6)); R.akc={t:'tekst',p,e:t}; return; }
  if(R.narz==='ksztalt'){ const a=rysPrzyciagnij(p); R.akc={t:'ksztalt',a}; return rysGora(); }
  /* zaznaczanie */
  const Z=rysZaz(), uch=Z.length?rysUchwyty(Z).find(([,q])=>rysOdl(q,p)<(R.dotyk?18:11)/R.v.k):null;
  if(uch){ R.akc={t:'uchwyt',n:uch[0],p,Z,r:rysSuma(Z)}; return; }
  const w=Z.length&&(()=>{ const r=rysSuma(Z); return p.x>r.x0-6&&p.x<r.x1+6&&p.y>r.y0-6&&p.y<r.y1+6; })(), tr=[...R.el].reverse().find(x=>rysTrafia(x,p,rysR(),true));
  if(tr&&!R.zaz.has(tr)&&!(w&&!e.shiftKey&&Z.length>1)){ if(!e.shiftKey) R.zaz.clear(); R.zaz.add(tr); rysPasek(); rysGora(); } else if(!tr&&!w){ if(!e.shiftKey) R.zaz.clear(); R.akc={t:'ramka',p}; rysPasek(); return rysGora(); }
  R.akc={t:'ruch',p,Z:rysZaz()};
}
function rysRuch(e){
  const R=RYS, A=R.akc; if(!A) return; const s=rysEkran(e), p=rysSwiat(s); R.punkt=null;
  if(A.t==='pan'){ R.v={k:A.v.k,x:A.v.x+s.x-A.s.x,y:A.v.y+s.y-A.s.y}; return rysMaluj(); }
  if(A.t==='gumka') return rysGumka(p);
  if(A.t==='kreska'){ const ev=e.getCoalescedEvents?e.getCoalescedEvents():[], pen=R.biez.P&&R.biez.P[0].p!==undefined;
    if(A.kszt){ const K=A.kszt; if(K.a){ R.biez={...K,b:rysPrzyciagnij(p,K.a)}; A.kszt=R.biez; } else if(rysOdl(p,A.h)>6/R.v.k){ const r=rysRamka(A.k0), cx=(r.x0+r.x1)/2, cy=(r.y0+r.y1)/2, m=Math.max(.15,rysOdl(p,{x:cx,y:cy})/(rysOdl(A.h,{x:cx,y:cy})||1)); R.biez=A.kszt=rysMapuj(A.k0,q=>({x:cx+(q.x-cx)*m,y:cy+(q.y-cy)*m})); } return rysGora(); }
    (ev.length?ev:[e]).forEach(x=>{ const q=rysSwiat(rysEkran(x)), P=R.biez.P; if(rysOdl(P[P.length-1],q)>1.2/R.v.k) P.push(pen?{...q,p:x.pressure||.5}:q); });
    if(R.tryb==='hold'&&!R.biez.zakr){ if(!A.h||rysOdl(A.h,p)>5/R.v.k){ A.h=p; clearTimeout(A.tm); A.tm=setTimeout(()=>{ if(RYS!==R||R.akc!==A||!R.biez) return; const k=rysKsztaltZ(R.biez.P); if(k){ A.kszt=A.k0=R.biez=k; navigator.vibrate&&navigator.vibrate(12); rysInfo('Wyrównane: '+RYS_NAZ[k.t],1400); rysGora(); } },480); } }
    return rysGora(); }
  if(A.t==='ksztalt'){ const k=R.kszt; if(/^pod/.test(k)) R.biez={t:k,x:A.a.x,y:A.a.y,s:Math.max(34,rysOdl(A.a,p)),...rysStyl()}; else if(RYS_DWA.has(k)) R.biez={t:k,a:A.a,b:rysPrzyciagnij(p,A.a),...rysStyl()}; else R.biez=rysZRamki(k,A.a,rysPrzyciagnij(p),e.shiftKey); return rysGora(); }
  if(A.t==='ramka'){ R.ramka={x:Math.min(A.p.x,p.x),y:Math.min(A.p.y,p.y),w:Math.abs(p.x-A.p.x),h:Math.abs(p.y-A.p.y)}; return rysGora(); }
  if(A.t==='ruch'||A.t==='uchwyt'){ if(!R.ruch){ if(rysOdl(p,A.p)<3/R.v.k) return; R.ruch=true; R.ukryte=new Set(A.Z); rysMaluj(); }
    if(A.t==='ruch'){ let dx=p.x-A.p.x, dy=p.y-A.p.y; if(A.Z.length===1&&/^pod/.test(A.Z[0].t)){ const q=rysPrzyciagnij({x:A.Z[0].x+dx,y:A.Z[0].y+dy},null,A.Z[0]); dx=q.x-A.Z[0].x; dy=q.y-A.Z[0].y; } R.biez=A.Z.map(x=>rysMapuj(x,q=>({x:q.x+dx,y:q.y+dy}))); }
    else if(A.n==='a'||A.n==='b'){ const x=A.Z[0]; R.biez=[{...x,[A.n]:rysPrzyciagnij(p,A.n==='a'?x.b:x.a,x)}]; }
    else { const r=A.r, ox=A.n.includes('w')?r.x1:r.x0, oy=A.n.includes('n')?r.y1:r.y0, gx=A.n.includes('w')?r.x0:r.x1, gy=A.n.includes('n')?r.y0:r.y1; let fx=Math.abs(gx-ox)<1?1:(p.x-ox)/(gx-ox), fy=Math.abs(gy-oy)<1?1:(p.y-oy)/(gy-oy);
      fx=Math.max(.05,fx); fy=Math.max(.05,fy); if(e.shiftKey||A.Z.length>1||/^(tekst|foto|kreska|podp|podr)$/.test(A.Z[0].t)) fx=fy=Math.max(fx,fy); R.biez=A.Z.map(x=>rysMapuj(x,q=>({x:ox+(q.x-ox)*fx,y:oy+(q.y-oy)*fy}),Math.max(fx,fy))); }
    return rysGora(); } }
function rysStop(e){
  const R=RYS, A=R.akc, b=R.biez; R.akc=null; R.biez=null; R.punkt=null; if(!A) return; const p=rysSwiat(rysEkran(e));
  if(A.t==='kreska'){ clearTimeout(A.tm); if(A.kszt) return rysDodaj(A.kszt); if(b.P.length===1) b.P.push({...b.P[0],x:b.P[0].x+.1}); const k=R.tryb==='auto'&&!b.zakr?rysKsztaltZ(b.P):null; R.punkt=null; if(k) rysInfo('Wyrównane: '+RYS_NAZ[k.t]+'. Ctrl+Z przywraca kreskę',1800); if(k){ rysDodaj(b); return rysUstaw([...R.el.slice(0,-1),k]); } return rysDodaj(b); }
  if(A.t==='tekst') return A.e?void rysEdOpis(A.e):rysPoleTxt({t:'tekst',x:p.x,y:p.y-11,s:22,...rysStyl()},p.x,p.y-11);
  if(A.t==='ksztalt'){ const pod=/^pod/.test(R.kszt); if(!b&&!pod) return rysInfo('Przeciągnij, żeby narysować kształt'); const n=b||{t:R.kszt,x:A.a.x,y:A.a.y,s:40,...rysStyl()}; if(n.a&&rysOdl(n.a,n.b)<4) return rysGora(); rysDodaj(n); if(n.t==='wymiar'||n.t==='obc') rysEdOpis(n); return; }
  if(A.t==='ramka'){ const r=R.ramka; R.ramka=null; if(r) R.el.forEach(x=>{ const q=rysRamka(x); if(q.x0>=r.x&&q.x1<=r.x+r.w&&q.y0>=r.y&&q.y1<=r.y+r.h) R.zaz.add(x); }); rysPasek(); return rysGora(); }
  if(R.ruch){ R.ruch=false; R.ukryte=null; const M=new Map(A.Z.map((x,i)=>[x,b[i]])); R.zaz=new Set(b); return rysUstaw(R.el.map(x=>M.get(x)||x)); }
  rysMaluj(); }
function rysPorzuc(){ const R=RYS; if(R.akc&&R.akc.tm) clearTimeout(R.akc.tm); R.akc=null; R.biez=null; R.ruch=false; R.ukryte=null; R.ramka=null; R.punkt=null; rysMaluj(); }
document.addEventListener('pointerdown', e=>{ if(!RYS||e.target.id!=='rysTop') return; e.preventDefault(); try{ e.target.setPointerCapture(e.pointerId); }catch(x){} if(e.pointerType==='pen') RYS.rysik=true;
  RYS.pal.set(e.pointerId,rysEkran(e)); if(RYS.pal.size===2&&e.pointerType==='touch'){ rysPorzuc(); const [a,b]=[...RYS.pal.values()]; RYS.szcz={d:rysOdl(a,b)||1,s:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},v:{...RYS.v}}; return; } if(RYS.pal.size>1) return; rysStart(e); });
document.addEventListener('pointermove', e=>{ if(!RYS) return; rysKurRuch(e); if(e.target.id!=='rysTop') return; if(RYS.pal.has(e.pointerId)) RYS.pal.set(e.pointerId,rysEkran(e));
  if(RYS.szcz){ if(RYS.pal.size<2) return; const [a,b]=[...RYS.pal.values()], z=RYS.szcz, s={x:(a.x+b.x)/2,y:(a.y+b.y)/2}, k=Math.min(8,Math.max(.1,z.v.k*rysOdl(a,b)/z.d)); RYS.v={k,x:s.x-(z.s.x-z.v.x)*k/z.v.k,y:s.y-(z.s.y-z.v.y)*k/z.v.k}; rysZoomTxt(); return rysMaluj(); }
  if(RYS.akc) rysRuch(e); });
/* rysik odsunięty od tabletu */
document.addEventListener('pointerout', e=>{ if(RYS&&e.pointerType==='pen'&&e.target.id==='rysTop'){ $('#rysKur').hidden=true; $('#rysPole').classList.remove('pen'); } });
const rysPuszczony = e => { if(!RYS||!RYS.pal.has(e.pointerId)) return; RYS.pal.delete(e.pointerId); if(RYS.szcz){ if(!RYS.pal.size) RYS.szcz=null; return; } if(e.type==='pointercancel') rysPorzuc(); else rysStop(e); };
document.addEventListener('pointerup', rysPuszczony); document.addEventListener('pointercancel', rysPuszczony);
document.addEventListener('contextmenu', e=>{ if(RYS&&e.target.id==='rysTop') e.preventDefault(); });
document.addEventListener('dblclick', e=>{ if(!RYS||e.target.id!=='rysTop'||RYS.narz!=='reka') return; const p=rysSwiat(rysEkran(e)), x=[...RYS.el].reverse().find(q=>rysTrafia(q,p,rysR(),true)); if(x) rysEdOpis(x); });
document.addEventListener('wheel', e=>{ if(!RYS||e.target.id!=='rysTop') return; e.preventDefault(); if(e.ctrlKey||e.metaKey){ const s=rysEkran(e); rysZoom(Math.exp(-e.deltaY*(Math.abs(e.deltaY)<30?.012:.0022)),s.x,s.y); } else { const v=RYS.v; RYS.v={k:v.k,x:v.x-(e.shiftKey?e.deltaY:e.deltaX),y:v.y-(e.shiftKey?0:e.deltaY)}; rysMaluj(); } },{passive:false});
addEventListener('resize', ()=>rysRozmiar());
addEventListener('beforeunload', e=>{ if(RYS&&RYS.zm) e.preventDefault(); });

/* ─── przyciski i klawiatura ─── */
function rysDodajFoto(f){ if(!f||!/^image\//.test(f.type)) return; ntzZmniejsz(f).then(b=>ntzB64(b)).then(b64=>{ if(!RYS) return; const src='data:image/jpeg;base64,'+b64, im=new Image(); im.onload=()=>{ if(!RYS) return; RYS_FOTO[src]=im; const k=Math.min(1,900/im.naturalWidth,700/im.naturalHeight), w=im.naturalWidth*k, h=im.naturalHeight*k, s=rysSwiat({x:RYS.W/2,y:RYS.H/2-40}); rysUstaw([{t:'foto',x:s.x-w/2,y:s.y-h/2,w,h,src,kol:'#888',gr:1},...RYS.el]); if(RYS.el.length===1) rysDopasuj(); }; im.src=src; }).catch(e=>rysInfo(e.message)); }
const RYS_AKC={ cofnij:()=>rysKrok('hist','przod'), ponow:()=>rysKrok('przod','hist'), powiel:rysPowiel, usun:rysUsunZaz, mniej:()=>rysZoom(.8), wiecej:()=>rysZoom(1.25), dopasuj:rysDopasuj, opcje:rysOpcje, czytaj:rysCzytaj, gotowe:()=>{ rysTxtKoniec(); rysGotowe(); },
  txtx:()=>{ $('#rysMenu').hidden=true; }, txtsam:()=>rysSamTekst($('#rysTxt').value), txtoba:()=>rysGotowe($('#rysTxt').value), foto:()=>{ const i=document.createElement('input'); i.type='file'; i.accept='image/*'; i.onchange=()=>rysDodajFoto(i.files[0]); i.click(); },
  zamknij:b=>{ if(RYS.zm&&RYS.el.length&&!b.dataset.pewne){ b.dataset.pewne='1'; b.textContent='Odrzucić?'; b.classList.add('zle'); setTimeout(()=>{ if(b.isConnected){ delete b.dataset.pewne; b.textContent='Anuluj'; b.classList.remove('zle'); } },3000); return; } if(RYS.stop) RYS.stop.abort(); rysZamknij(); } };
document.addEventListener('click', e=>{
  if(!RYS){ const im=e.target.closest&&e.target.closest('#ntRich img.nt-img[data-zid^="ry"][src]'); if(im&&!im.closest('.nt-ed.ro')){ e.preventDefault(); rysEdytuj(im); } return; }
  const q=s=>e.target.closest(`[data-${s}]`), R=RYS; let b;
  if(b=q('rysn')){ const n=b.dataset.rysn; if(n!=='reka') R.zaz.clear(); R.narz=n; rysPasek(); return rysGora(); }
  if(b=q('rysks')){ R.kszt=b.dataset.rysks; store.set('rysKszt',R.kszt); return rysPasek(); }
  if(b=q('rysk')){ R.kol=b.dataset.rysk; if(R.zaz.size) return rysZmienZaz(x=>({...x,kol:R.kol})); return rysPasek(); }
  if(b=q('rysw')){ R.wyp=b.dataset.rysw; if(R.zaz.size) return rysZmienZaz(x=>/^(prost|elipsa|wielokat)$/.test(x.t)?{...x,wyp:R.wyp}:{...x}); return rysPasek(); }
  if(b=q('ryspap')){ R.pap=b.dataset.ryspap; store.set('rysPap',R.pap); if(R.el.length) R.zm=true; $('#rysMenu').hidden=true; return rysMaluj(); }
  if(b=q('ryst')){ R.tryb=b.dataset.ryst; store.set('rysTryb',R.tryb); $('#rysMenu').hidden=true; return; }
  if(b=q('rysp')){ R.przyc=b.dataset.rysp==='1'; store.set('rysPrzyc',b.dataset.rysp); $('#rysMenu').hidden=true; return; }
  if(b=q('rysa')) RYS_AKC[b.dataset.rysa](b); });
document.addEventListener('input', e=>{ if(!RYS) return; if(e.target.id==='rysGr') RYS.gr=+e.target.value; if(e.target.id==='rysKolW'){ RYS.kol=e.target.value; e.target.parentNode.style.setProperty('--c',RYS.kol); } rysKursor(); });
document.addEventListener('change', e=>{ if(!RYS) return; if(e.target.id==='rysGr'&&RYS.zaz.size) rysZmienZaz(x=>({...x,gr:RYS.gr})); if(e.target.id==='rysKolW'&&RYS.zaz.size) rysZmienZaz(x=>({...x,kol:RYS.kol})); });
document.addEventListener('paste', e=>{ if(!RYS||e.target.matches('textarea,input')) return; const f=[...(e.clipboardData.files||[])].find(x=>/^image\//.test(x.type)); if(f){ e.preventDefault(); rysDodajFoto(f); } });
document.addEventListener('keydown', e=>{ if(!RYS||(e.target.matches&&e.target.matches('textarea'))) return; const m=e.ctrlKey||e.metaKey, k=e.key.toLowerCase(), stop=()=>{ e.preventDefault(); e.stopPropagation(); };
  if(m&&k==='z'){ stop(); return e.shiftKey?RYS_AKC.ponow():RYS_AKC.cofnij(); } if(m&&k==='y'){ stop(); return RYS_AKC.ponow(); } if(m&&k==='d'){ stop(); return rysPowiel(); }
  if(m&&k==='a'){ stop(); RYS.narz='reka'; RYS.zaz=new Set(RYS.el); rysPasek(); return rysGora(); } if(m){ e.stopPropagation(); return; }
  if(k==='delete'||k==='backspace'){ stop(); return rysUsunZaz(); } if(k===' '){ stop(); RYS.spacja=true; return; }
  if(k==='escape'){ stop(); if(!$('#rysMenu').hidden) $('#rysMenu').hidden=true; else if(RYS.akc) rysPorzuc(); else if(RYS.zaz.size){ RYS.zaz.clear(); rysPasek(); rysGora(); } else RYS_AKC.zamknij($('[data-rysa=zamknij]')); return; }
  const N={v:'reka',p:'pioro',h:'zakr',e:'gumka',s:'ksztalt',t:'tekst'}[k]; if(N&&!e.altKey){ stop(); if(N!=='reka') RYS.zaz.clear(); RYS.narz=N; rysPasek(); rysGora(); } else if(k!=='tab') e.stopPropagation(); }, true);
document.addEventListener('keyup', e=>{ if(RYS&&e.key===' ') RYS.spacja=false; });
