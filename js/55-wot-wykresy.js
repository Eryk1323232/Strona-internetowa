/* ════════════════════════════════════════════════════════════════
   WORLD OF TANKS → zakładka „Wykresy”
   1) Zarobione kredyty  — tydzień (dni) · miesiąc (dni, tygodnie zaznaczone) · rok (miesiące)
   2) Dni konta premium  — zmiana puli dzień po dniu: bez dokupienia −1, +1 dzień = 0 itd. (te same zakresy)
   3) Zbadane czołgi X i XI — rok, miesiące
   SKĄD DANE (Wargaming nie podaje historii zarobków ani dat badań, więc strona zbiera ją sama):
   • WW.dni[RRRR-MM-DD] = {kr, pe} — ostatni w danym dniu stan kredytów (GK, odczyt z API co godzinę) i koniec premium.
     Zapis przy każdym odczycie GK / zmianie daty premium, z każdego urządzenia.
     Zarobek dnia = stan − stan z poprzedniego odczytu + kredyty wydane w „Zakupach” (odhaczone tego dnia).
     Dni bez odczytu: 0, a cała zmiana liczy się w dniu najbliższego odczytu.
     Premium: pozostałe dni w każdym dniu (koniec premium „przenoszony” z ostatniego odczytu) → różnica dzień do dnia.
   • WW.bad = [{id, n, t (10|11), d, r (ręczny), x (usunięty)}] — nowe czołgi X/XI w Garażu (pierwsze pojawienie się,
     bez premium/specjalnych) + wpisane ręcznie. WW.znane = id czołgów już widzianych (pierwszy odczyt nie liczy się jako badanie).
   Zapis: localStorage 'wotWykresy' + Arkusz cfg/wotWykresy {j}; scalanie z chmurą (dni — nowszy odczyt, bad — po id).
   ════════════════════════════════════════════════════════════════ */
const wwNorm = v => ({ dni:(v&&typeof v.dni==='object'&&v.dni)||{}, znane:Array.isArray(v&&v.znane)?v.znane.map(String):null, bad:Array.isArray(v&&v.bad)?v.bad.filter(b=>b&&b.id&&b.d):[] });
let WW = wwNorm((()=>{ try{ return JSON.parse(store.get('wotWykresy','null')); }catch(e){ return null; } })());
let wwT=0;
function wwSave(chmura=true){ store.set('wotWykresy', JSON.stringify(WW)); if(!chmura) return; clearTimeout(wwT);
  wwT=setTimeout(()=>cloud(db=>db.collection('cfg').doc('wotWykresy').set({j:JSON.stringify(WW), u:Date.now()})), 2000); }
function wwZChmury(j){ let c; try{ c=wwNorm(JSON.parse(j)); }catch(e){ return; } let zm=false;
  Object.entries(c.dni).forEach(([d,x])=>{ const m=WW.dni[d]; if(!m || (x.t||0)>(m.t||0)){ WW.dni[d]=x; zm=true; } });
  if(c.znane){ const s=new Set(WW.znane||[]); c.znane.forEach(i=>{ if(!s.has(i)){ s.add(i); zm=true; } }); WW.znane=[...s]; }
  c.bad.forEach(b=>{ const i=WW.bad.findIndex(x=>x.id===b.id); if(i<0){ WW.bad.push(b); zm=true; } else if(b.x && !WW.bad[i].x){ WW.bad[i]=b; zm=true; } });
  if(zm){ wwSave(false); wwRys(); } }

/* ——— zbieranie ——— */
function wwSnap(){
  const kr=GK?gkNum(GK['Kredyty']):null, p=typeof gkPremium==='function'?gkPremium():null, pe=p?isoOf(p.d):'';
  if(kr===null && !pe) return;
  const d=todayISO(), o=WW.dni[d]||{}, n={kr:kr!==null?kr:o.kr, pe:pe||o.pe||'', t:Date.now()};
  if(o.kr===n.kr && o.pe===n.pe) return;
  WW.dni[d]=n; wwSave(); }
function wwGaraz(){
  if(typeof GA==='undefined' || !GA.length) return;
  const ids=GA.map(x=>String(x.id));
  if(!WW.znane){ WW.znane=ids; return wwSave(); }   /* pierwszy odczyt: to, co już jest, nie jest „nowo zbadane” */
  const s=new Set(WW.znane); let zm=false;
  GA.forEach(x=>{ const id=String(x.id); if(s.has(id)) return; s.add(id); zm=true;
    if(x.tier>=10 && !(typeof gaPrem==='function'&&gaPrem(x)) && !WW.bad.some(b=>b.id==='g'+id)) WW.bad.push({id:'g'+id, n:x.n, t:Math.min(11,x.tier), d:todayISO()}); });
  if(zm){ WW.znane=[...s]; wwSave(); wwRys(); } }
/* podpięcie pod odczyty z chmury (funkcje z js/44 i js/42) */
if(typeof gkZChmury==='function'){ const _g=gkZChmury; gkZChmury=function(d){ _g(d); wwSnap(); wwRys(); }; }
if(typeof gkPremFromCloud==='function'){ const _p=gkPremFromCloud; gkPremFromCloud=function(d){ _p(d); wwSnap(); }; }
if(typeof gkUstawPrem==='function'){ const _u=gkUstawPrem; gkUstawPrem=function(d){ _u(d); wwSnap(); wwRys(); }; }
if(typeof gaZChmury==='function'){ const _z=gaZChmury; gaZChmury=function(d){ _z(d); wwGaraz(); }; }
setTimeout(()=>{ wwSnap(); wwGaraz(); }, 0);

/* ——— przeliczenia ——— */
const wwDniOd = (a,b) => Math.round((isoDate(b)-isoDate(a))/864e5);
function wwWydane(d){ return (typeof WZ!=='undefined'?WZ:[]).filter(x=>x.done&&x.w==='kr'&&x.dk===d).reduce((a,x)=>a+x.cz*x.il,0); }
/* {RRRR-MM-DD: zarobek} dla dni z odczytem kredytów (poza pierwszym) */
function wwZarobki(){ const D=Object.keys(WW.dni).filter(d=>WW.dni[d].kr!=null).sort(), out={};
  for(let i=1;i<D.length;i++){ out[D[i]]=WW.dni[D[i]].kr-WW.dni[D[i-1]].kr+wwWydane(D[i]); } return out; }
/* {RRRR-MM-DD: zmiana puli premium} od pierwszego odczytu do dziś */
function wwPremium(){ const D=Object.keys(WW.dni).filter(d=>WW.dni[d].pe).sort(), out={}; if(!D.length) return out;
  const dzis=todayISO(); let pe=WW.dni[D[0]].pe, j=0;
  const rem=(d,pe)=>Math.max(0, wwDniOd(d,pe));
  let prev=rem(D[0],pe);
  for(let d=isoAdd(D[0],1); d<=dzis; d=isoAdd(d,1)){ while(j+1<D.length && D[j+1]<=d){ j++; pe=WW.dni[D[j]].pe; }
    const r=rem(d,pe); out[d]=r-prev; prev=r; } return out; }

/* ——— zakresy ——— */
const WW_MC=['sty','lut','mar','kwi','maj','cze','lip','sie','wrz','paź','lis','gru'], WW_MCP=['styczeń','luty','marzec','kwiecień','maj','czerwiec','lipiec','sierpień','wrzesień','październik','listopad','grudzień'];
const WW_DN=['nd','pn','wt','śr','cz','pt','sb'];
let wwZ = (()=>{ try{ return {kr:'tydz', pr:'tydz', ...JSON.parse(store.get('wotWykresyZ','{}'))}; }catch(e){ return {kr:'tydz',pr:'tydz'}; } })();
let wwOff = {kr:0, pr:0, bad:0};
function wwZakres(z, off){ const t=isoDate(todayISO());
  if(z==='tydz'){ const pn=new Date(t); pn.setDate(t.getDate()-((t.getDay()+6)%7)+off*7); const dni=[...Array(7)].map((_,i)=>{ const x=new Date(pn); x.setDate(pn.getDate()+i); return isoOf(x); });
    return {typ:'dni', dni, tyt:`${dni[0].slice(8)}.${dni[0].slice(5,7)} – ${dni[6].slice(8)}.${dni[6].slice(5,7)}.${dni[6].slice(0,4)}`}; }
  if(z==='mies'){ const m=new Date(t.getFullYear(), t.getMonth()+off, 1), n=new Date(m.getFullYear(), m.getMonth()+1, 0).getDate();
    return {typ:'dni', dni:[...Array(n)].map((_,i)=>isoOf(new Date(m.getFullYear(), m.getMonth(), i+1))), tyt:`${WW_MCP[m.getMonth()]} ${m.getFullYear()}`, mies:true}; }
  const r=t.getFullYear()+off; return {typ:'mies', rok:r, tyt:String(r)}; }

/* ——— wykres słupkowy (SVG) ——— */
const wwK = v => { const a=Math.abs(v), s=v<0?'−':''; return a>=1e6?s+(a/1e6).toFixed(a>=1e7?1:2).replace('.',',')+' mln':a>=1e4?s+Math.round(a/1e3)+' tys.':s+fmt(a,0); };
function wwWykres(B, o={}){
  /* B: [{lab, v (null = brak danych), tip, wk (nr tygodnia — pasy w miesiącu)}] */
  const W=1000, H=o.h||240, pl=8, pr=8, pt=26, pb=o.wk?40:26;
  const vals=B.map(b=>b.v).filter(v=>v!=null), mx=Math.max(0,(o.zak||[0,0])[1],...vals), mn=Math.min(0,(o.zak||[0,0])[0],...vals), zak=(mx-mn)||1;
  const y=v=>pt+(mx-v)/zak*(H-pt-pb), bw=(W-pl-pr)/B.length, sz=Math.max(4,Math.min(34,bw*.62));
  let svg='';
  if(o.wk){ let st=0; B.forEach((b,i)=>{ if(i===B.length-1||B[i+1].wk!==b.wk){ const x0=pl+st*bw, x1=pl+(i+1)*bw, T=B.slice(st,i+1), s=T.reduce((a,c)=>a+(c.v||0),0), ma=T.some(c=>c.v!=null);
      if(b.wk%2) svg+=`<rect x="${x0}" y="${pt-18}" width="${x1-x0}" height="${H-pt+18}" class="ww-wkb"/>`;
      if(ma) svg+=`<text x="${(x0+x1)/2}" y="${H-6}" class="ww-wkl" text-anchor="middle">tydzień: ${o.wkTxt?o.wkTxt(s):(s>0?'+':'')+wwK(s)}</text>`; st=i+1; } }); }
  svg+=`<line x1="${pl}" x2="${W-pr}" y1="${y(0)}" y2="${y(0)}" class="ww-zero"/>`;
  B.forEach((b,i)=>{ const cx=pl+i*bw+bw/2;
    svg+=`<text x="${cx}" y="${H-pb+15}" class="ww-lab${b.dz?' dz':''}" text-anchor="middle">${esc(b.lab)}</text>`;
    if(b.v==null){ svg+=`<g class="ww-hit" data-tip="${esc(b.tip||b.lab+': brak odczytu')}"><rect x="${cx-bw/2}" y="${pt}" width="${bw}" height="${H-pt-pb}" fill="transparent"/><circle cx="${cx}" cy="${y(0)}" r="2" class="ww-brak"/></g>`; return; }
    const y0=y(Math.max(0,b.v)), h=Math.max(b.v?2:0, Math.abs(y(b.v)-y(0))), neg=b.v<0;
    svg+=`<g class="ww-hit" data-tip="${esc(b.tip)}"><rect x="${cx-bw/2}" y="${pt-18}" width="${bw}" height="${H-pt-pb+18}" fill="transparent"/>
      <rect x="${cx-sz/2}" y="${neg?y(0):y0}" width="${sz}" height="${h}" rx="${Math.min(4,sz/3)}" class="ww-bar${neg?' neg':''}${b.dz?' dz':''}"/>
      ${o.wart&&b.v?`<text x="${cx}" y="${neg?y(b.v)+15:y0-5}" class="ww-val" text-anchor="middle">${esc(o.wart(b.v))}</text>`:''}</g>`; });
  return `<div class="ww-scroll"><svg class="ww-svg" viewBox="0 0 ${W} ${H}" style="min-width:${B.length>20?720:360}px" role="img" aria-label="${esc(o.aria||'Wykres')}">${svg}</svg></div>`;
}
function wwSeria(src, Z, wartDnia){
  const dzis=todayISO();
  if(Z.typ==='dni') return Z.dni.map((d,i)=>{ const v=d>dzis?null:(d in src?src[d]:null), x=isoDate(d);
    return {lab:Z.mies?String(x.getDate()):`${WW_DN[x.getDay()]} ${x.getDate()}`, v, dz:d===dzis, wk:Z.mies?Math.floor((i+((isoDate(Z.dni[0]).getDay()+6)%7))/7):0,
      tip:`${WW_DN[x.getDay()]} ${x.getDate()} ${WW_MC[x.getMonth()]}: ${v==null?(d>dzis?'jeszcze nie było':'brak odczytu'):wartDnia(v)}`}; });
  return WW_MC.map((m,i)=>{ const pre=`${Z.rok}-${String(i+1).padStart(2,'0')}`, D=Object.keys(src).filter(d=>d.startsWith(pre)), v=D.length?D.reduce((a,d)=>a+src[d],0):null;
    return {lab:m, v, dz:pre===dzis.slice(0,7), tip:`${WW_MCP[i]} ${Z.rok}: ${v==null?'brak danych':wartDnia(v)}${D.length?` (${D.length} ${D.length===1?'dzień':'dni'} z danymi)`:''}`}; });
}
const wwFiltr = (k) => `<div class="ww-hd"><div class="seg ww-seg" role="group">${[['tydz','Tydzień'],['mies','Miesiąc'],['rok','Rok']].map(([z,n])=>`<button type="button" data-wwz="${k}:${z}" aria-pressed="${wwZ[k]===z}">${n}</button>`).join('')}</div>
  <div class="ww-nav"><button type="button" class="ww-ar" data-wwo="${k}:-1" aria-label="Wcześniej">‹</button><b>${esc(wwZakres(wwZ[k],wwOff[k]).tyt)}</b><button type="button" class="ww-ar" data-wwo="${k}:1" aria-label="Później"${wwOff[k]>=0?' disabled':''}>›</button></div></div>`;

function wwHtml(){
  const dni=Object.keys(WW.dni).sort(), od=dni[0];
  /* 1) kredyty */
  const zr=wwZarobki(), Zk=wwZakres(wwZ.kr,wwOff.kr), Bk=wwSeria(zr, Zk, v=>`${v<0?'':'+'}${fmt(v,0)} kr`), vk=Bk.filter(b=>b.v!=null);
  const sumK=vk.reduce((a,b)=>a+b.v,0), naj=vk.reduce((a,b)=>!a||b.v>a.v?b:a,null);
  /* 2) premium */
  const pr=wwPremium(), Zp=wwZakres(wwZ.pr,wwOff.pr), Bp=wwSeria(pr, Zp, v=>v===0?'0 (bez zmian puli)':`${v>0?'+':''}${v} ${Math.abs(v)===1?'dzień':'dni'}`), vp=Bp.filter(b=>b.v!=null), sumP=vp.reduce((a,b)=>a+b.v,0);
  const pNow=typeof gkPremium==='function'?gkPremium():null, pRem=pNow?Math.max(0,wwDniOd(todayISO(),isoOf(pNow.d))):0;
  /* 3) czołgi X/XI */
  const rok=new Date().getFullYear()+wwOff.bad, BB=WW.bad.filter(b=>!b.x&&b.d.startsWith(String(rok)));
  const Bx=WW_MC.map((m,i)=>{ const L=BB.filter(b=>+b.d.slice(5,7)===i+1); return {lab:m, x:L.filter(b=>b.t===10).length, xi:L.filter(b=>b.t>=11).length, L}; });
  const mxB=Math.max(1,...Bx.map(b=>b.x+b.xi));
  const kol=(b,i)=>{ const h=n=>n/mxB*100; return `<div class="ww-col" data-tip="${esc(WW_MCP[i]+': '+(b.x+b.xi?b.L.map(x=>x.n+' ('+(x.t>=11?'XI':'X')+')').join(', '):'brak'))}"><span class="ww-cv">${b.x+b.xi||''}</span><div class="ww-stack">${b.xi?`<i class="xi" style="height:${h(b.xi)}%"></i>`:''}${b.x?`<i class="x" style="height:${h(b.x)}%"></i>`:''}</div><span class="ww-cl">${b.lab}</span></div>`; };
  const pusto = od?'':`<p class="ww-info">Historia zbiera się od dziś: strona zapisuje stan kredytów i konta premium przy każdym odczycie z gry (co godzinę). Pierwsze słupki zobaczysz jutro.</p>`;
  return `<div class="ww">
    ${pusto}
    <section class="ww-karta">
      <div class="ww-top"><div><h3>Zarobione kredyty</h3><p class="ww-sub">${vk.length?`razem <b class="${sumK<0?'neg':''}">${sumK<0?'':'+'}${fmt(sumK,0)}</b> · średnio ${wwK(sumK/vk.length)} / ${Zk.typ==='mies'?'miesiąc':'dzień'}${naj&&naj.v>0?` · najlepszy: ${esc(naj.lab)} (${wwK(naj.v)})`:''}`:'brak danych w tym okresie'}</p></div>${wwFiltr('kr')}</div>
      ${wwWykres(Bk,{wart:Bk.length<=12?wwK:null, wk:!!Zk.mies, aria:'Zarobione kredyty'})}
      <p class="ww-pom">Zarobek dnia = zmiana stanu konta + kredyty wydane w zakładce Zakupy (odhaczone tego dnia). Zakupy poza listą obniżają wynik dnia.</p>
    </section>
    <section class="ww-karta">
      <div class="ww-top"><div><h3>Dni konta premium</h3><p class="ww-sub">${vp.length?`bilans okresu <b class="${sumP<0?'neg':''}">${sumP>0?'+':''}${sumP} ${Math.abs(sumP)===1?'dzień':'dni'}</b>`:'brak danych w tym okresie'}${pNow?` · zostało ${pRem} ${pRem===1?'dzień':'dni'}`:''}</p></div>${wwFiltr('pr')}</div>
      ${wwWykres(Bp,{wart:Bp.length<=12?(v=>(v>0?'+':'')+v):null, wk:!!Zp.mies, wkTxt:s=>(s>0?'+':'')+s, zak:Zp.typ==='mies'?[-31,7]:[-3,3], aria:'Zmiana dni premium'})}
      <p class="ww-pom">Każdy dzień bez dokupienia to −1. Dzień, w którym zyskałeś 1 dzień premium, wychodzi na 0, a 7 dni daje +6.</p>
    </section>
    <section class="ww-karta">
      <div class="ww-top"><div><h3>Zbadane czołgi X i XI</h3><p class="ww-sub">${rok}: <b>${BB.length}</b> · X: ${BB.filter(b=>b.t===10).length} · XI: ${BB.filter(b=>b.t>=11).length}</p></div>
        <div class="ww-hd"><div class="ww-leg"><span><i class="x"></i>X</span><span><i class="xi"></i>XI</span></div><div class="ww-nav"><button type="button" class="ww-ar" data-wwo="bad:-1" aria-label="Poprzedni rok">‹</button><b>${rok}</b><button type="button" class="ww-ar" data-wwo="bad:1" aria-label="Następny rok"${wwOff.bad>=0?' disabled':''}>›</button></div></div></div>
      <div class="ww-cols">${Bx.map(kol).join('')}</div>
      <details class="ww-lista"><summary>Lista i dopisywanie ręczne (${BB.length})</summary>
        ${BB.length?`<ul>${[...BB].sort((a,b)=>a.d<b.d?1:-1).map(b=>`<li><span class="ww-t">${b.t>=11?'XI':'X'}</span><b>${esc(b.n)}</b><span class="ww-d">${b.d.slice(8)}.${b.d.slice(5,7)}</span>${b.r?'':'<span class="ww-auto" title="Wykryte samo: nowy czołg w Garażu">auto</span>'}<button type="button" class="ww-del" data-wwdel="${esc(b.id)}" aria-label="Usuń">×</button></li>`).join('')}</ul>`:''}
        <form class="ww-add"><input name="n" placeholder="Nazwa czołgu" required maxlength="40"><select name="t"><option value="10">X</option><option value="11">XI</option></select><input name="d" type="date" value="${todayISO()}" required><button type="submit">Dodaj</button></form>
        <p class="ww-pom">Nowe czołgi X/XI w Garażu (bez premium i specjalnych) dopisują się same w dniu, w którym pojawią się w grze. Wcześniejsze badania tego roku dopisz ręcznie.</p>
      </details>
    </section>
    <div class="ww-tip" id="wwTip" hidden></div>
  </div>`;
}
function wwRys(){ const b=$('#wwBox'); if(b) b.innerHTML=wwHtml(); }

document.addEventListener('click', e=>{ if(!e.target.closest||!e.target.closest('.ww')) return;
  const z=e.target.closest('[data-wwz]'); if(z){ const [k,v]=z.dataset.wwz.split(':'); wwZ[k]=v; wwOff[k]=0; store.set('wotWykresyZ', JSON.stringify(wwZ)); return wwRys(); }
  const o=e.target.closest('[data-wwo]'); if(o){ const [k,v]=o.dataset.wwo.split(':'); wwOff[k]=Math.min(0, wwOff[k]+(+v)); return wwRys(); }
  const d=e.target.closest('[data-wwdel]'); if(d){ const b=WW.bad.find(x=>x.id===d.dataset.wwdel); if(b){ b.x=true; wwSave(); wwRys(); const l=$('.ww-lista'); if(l) l.open=true; } }
});
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('.ww-add')) return; e.preventDefault();
  const n=f.n.value.trim(); if(!n||!f.d.value) return; WW.bad.push({id:uid('wb'), n, t:+f.t.value, d:f.d.value, r:1}); wwSave(); wwRys(); const l=$('.ww-lista'); if(l) l.open=true; });
/* podpowiedź po najechaniu / dotknięciu słupka */
document.addEventListener('pointerover', e=>{ const h=e.target.closest&&e.target.closest('.ww [data-tip]'), t=$('#wwTip'); if(!t) return;
  if(!h){ t.hidden=true; return; } t.textContent=h.dataset.tip; t.hidden=false;
  const r=h.getBoundingClientRect(), w=t.offsetWidth; t.style.left=Math.max(8,Math.min(innerWidth-w-8, r.left+r.width/2-w/2))+'px'; t.style.top=Math.max(8, r.top-t.offsetHeight-8)+'px'; });
