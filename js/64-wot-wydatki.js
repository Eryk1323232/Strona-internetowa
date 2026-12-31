/* ════════════════════════════════════════════════════════════════
   WoT → Wydatki: ile złotych poszło na grę.
   Wpis: {id, d data, a kwota w zł, n opis, kat jedna z PK_KAT, f id wydatku w Finansach ('' = nie ma go tam)}.
   Wargaming nie udostępnia stronie płatności, więc wpisy dodaje się ręcznie albo z Finansów:
     js/66 – ze zrzutu ekranu (Gemini czyta datę i kwotę, rodzaj wybiera użytkownik),
     pkZFinansow() – wydatki z Finansów, które wyglądają na WoT (PK_SLOWA), a nie ma ich jeszcze tutaj.
   Kratka „Także w Finansach” pilnuje powiązania: zaznaczona = wydatek jest i tam (zmiana kwoty i daty idzie w oba miejsca), odznaczona = znika stamtąd.
   Usunięcie wpisu tutaj nie rusza Finansów. Chmura: kolekcja 'wotWydatki' (js/12).
   ════════════════════════════════════════════════════════════════ */
const PK_KAT = ['Pakiet z czołgiem','Złoto','Konto premium','Przepustka','Skrzynie','Inne','Nie wiem'];
const PK_SLOWA = /(^|[^\p{L}])(wot|world of tanks|wargaming|czołg\p{L}*|przepustk\p{L}* bitewn\p{L}*)(?=[^\p{L}]|$)/iu;
const pkNorm = (id,v={}) => ({id:String(id), d:finIso(v.d)?v.d:todayISO(), a:Math.abs(finR(v.a)), n:String(v.n||'').slice(0,80), kat:PK_KAT.includes(v.kat)?v.kat:'Inne', f:String(v.f||'')});
let PK_L=[]; try{ PK_L=(JSON.parse(store.get('wotWydatki','[]'))||[]).map(x=>pkNorm(x.id,x)); }catch(e){ PK_L=[]; }
let pkRok='', pkOk=null;   /* wybrany rok wykresu ('' = najnowszy) · otwarte okienko {id} */
const pkZapisz = x => { const {id,...d}=x; cloud(db=>db.collection('wotWydatki').doc(id).set(d)); };
const pkSave = () => store.set('wotWydatki', JSON.stringify(PK_L));
function pkZChmury(docs){ PK_L=docs.map(d=>pkNorm(d.id,d.data())); pkSave(); pkRys(); }
const pkZl = v => fmt(v, Number.isInteger(finR(v))?0:2)+' zł';
const pkSuma = L => finR(L.reduce((s,x)=>s+x.a,0));
const PK_MIES = ['sty','lut','mar','kwi','maj','cze','lip','sie','wrz','paź','lis','gru'];
function pkZFinansow(){ const mam=new Set(PK_L.map(x=>x.f).filter(Boolean)); return FIN.ops.filter(o=>o.t==='wyd'&&!mam.has(o.id)&&PK_SLOWA.test(o.n)); }

function pkHtml(){
  const L=[...PK_L].sort((a,b)=>b.d.localeCompare(a.d)), zf=pkZFinansow(), td=todayISO(), R=td.slice(0,4);
  const baner=zf.length?`<div class="pk-fin"><span>W Finansach ${zf.length===1?'jest 1 wydatek':zf.length<5?`są ${zf.length} wydatki`:`jest ${zf.length} wydatków`} na WoT (${pkZl(pkSuma(zf))}), ${zf.length===1?'którego':'których'} tu nie ma.</span><button type="button" class="td-btn" data-pkfin>Dodaj tutaj</button></div>`:'';
  if(!L.length) return `<div id="pkBox">${baner}<div class="td-pusto start"><h2>Ile wydałeś na World of Tanks?</h2><p>Dodaj pierwszy zakup. Przy starszych możesz wpisać jedną kwotę za cały rok.</p><button type="button" class="tr-save" data-pkadd>+ Dodaj wydatek</button> <button type="button" class="td-btn pz-open" data-pzopen>Wczytaj ze zrzutu</button></div></div>`;
  const lata=[...new Set(L.map(x=>x.d.slice(0,4)))], rok=lata.includes(pkRok)?pkRok:lata[0], wR=L.filter(x=>x.d.startsWith(rok)), m=Array(12).fill(0); wR.forEach(x=>{ m[+x.d.slice(5,7)-1]+=x.a; });
  const mx=Math.max(...m), razem=pkSuma(L), p=L[L.length-1].d, mies=Math.max(1,(+R-+p.slice(0,4))*12+(+td.slice(5,7))-(+p.slice(5,7))+1), naj=L.reduce((a,b)=>b.a>a.a?b:a);
  const kaf=(n,v,o)=>`<div class="pk-k"><span>${n}</span><b>${v}</b><small>${o}</small></div>`;
  const kat=PK_KAT.map(k=>[k,pkSuma(L.filter(x=>x.kat===k))]).filter(k=>k[1]).sort((a,b)=>b[1]-a[1]);
  return `<div id="pkBox">${baner}
    <div class="pk-kaf">${kaf('Razem',pkZl(razem),`${L.length} ${tdIle(L.length,'zakup','zakupy','zakupów')} od ${dPL(p)}`)}${kaf('W tym roku',pkZl(pkSuma(L.filter(x=>x.d.startsWith(R)))),R)}${kaf('Średnio na miesiąc',pkZl(finR(razem/mies)),'od pierwszego zakupu')}${kaf('Największy zakup',pkZl(naj.a),esc(naj.n||naj.kat))}</div>
    <div class="pk-dwa"><section class="pk-s"><div class="pk-h"><h3>Miesiące ${rok}</h3>${lata.length>1?`<select class="td-sel" id="pkRok" aria-label="Rok">${lata.map(r=>`<option${r===rok?' selected':''}>${r}</option>`).join('')}</select>`:`<b>${pkZl(pkSuma(wR))}</b>`}</div>
        <div class="pk-w" role="img" aria-label="Wydatki w ${rok}: ${m.map((v,i)=>v?`${PK_MIES[i]} ${pkZl(finR(v))}`:'').filter(Boolean).join(', ')}">${m.map((v,i)=>`<div title="${PK_MIES[i]} ${rok}: ${pkZl(finR(v))}"><em>${v?fmt(v,0):''}</em><i style="height:${mx?Math.max(v?3:0,v/mx*100):0}%"></i><small>${PK_MIES[i]}</small></div>`).join('')}</div></section>
      <section class="pk-s"><div class="pk-h"><h3>Na co</h3></div>${kat.map(([k,v])=>`<div class="pk-kt"><span>${esc(k)}</span><b>${pkZl(v)}</b><i><u style="width:${v/kat[0][1]*100}%"></u></i></div>`).join('')}</section></div>
    <div class="pk-h pk-lh"><h3>Zakupy</h3><button type="button" class="td-btn pz-open" data-pzopen>Wczytaj ze zrzutu</button><button type="button" class="tr-save" data-pkadd>+ Dodaj wydatek</button></div>
    ${lata.map(r=>{ const Q=L.filter(x=>x.d.startsWith(r)); return `<div class="pk-r"><b>${r}</b><span>${pkZl(pkSuma(Q))}</span></div>${Q.map(x=>`<button type="button" class="pk-e" data-pked="${esc(x.id)}"><span>${dPL(x.d).slice(0,5)}</span><span><b>${esc(x.n||x.kat)}</b><small>${esc(x.kat)}${x.f&&FIN.ops.some(o=>o.id===x.f)?' · w Finansach':''}</small></span><b>${pkZl(x.a)}</b></button>`).join('')}`; }).join('')}</div>`;
}
function pkRys(){ const b=$('#pkBox'); if(b) b.outerHTML=pkHtml(); }

/* ——— okienko dodawania / edycji ——— */
function pkOkno(o){
  let sc=$('#pkScrim'), md=$('#pkModal'); pkOk=o;
  if(!o){ sc&&sc.remove(); md&&md.remove(); document.body.classList.remove('tr-lock'); return; }
  if(!md){ sc=document.createElement('div'); sc.id='pkScrim'; sc.className='tr-scrim'; md=document.createElement('div'); md.id='pkModal'; md.className='tr-modal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Wydatek na World of Tanks'); document.body.append(sc,md); document.body.classList.add('tr-lock'); }
  const x=PK_L.find(e=>e.id===o.id), v=x||{d:todayISO(),a:'',n:'',kat:PK_KAT[0],f:''}, wF=x?FIN.ops.some(q=>q.id===x.f):store.get('pkFin','0')==='1';
  md.innerHTML=`<form class="tr-panel pk-f" autocomplete="off"><div class="tr-top"><div><span class="label">World of Tanks</span><h2>${x?'Edytuj wydatek':'Dodaj wydatek'}</h2></div><button type="button" class="tr-x" data-pkx aria-label="Zamknij">✕</button></div>
    <label class="wz-f"><span class="label">Kwota w zł</span><input name="a" inputmode="decimal" value="${x?String(v.a).replace('.',','):''}" placeholder="np. 129,99"></label>
    <label class="wz-f"><span class="label">Data</span><input type="date" name="d" value="${v.d}" max="${todayISO()}"></label>
    <label class="wz-f pk-c"><span class="label">Co kupiłeś</span><input name="n" value="${esc(v.n)}" maxlength="80" placeholder="np. skrzynie świąteczne"></label>
    <div class="tdd-chipy pk-c" role="radiogroup" aria-label="Rodzaj">${PK_KAT.map(k=>`<label class="pk-ch"><input type="radio" name="kat" value="${k}"${v.kat===k?' checked':''}><span>${k}</span></label>`).join('')}</div>
    <label class="td-cd pk-c"><input type="checkbox" class="sq" name="f"${wF?' checked':''}> Także w Finansach (jako Rozrywka)</label>
    <div class="tr-foot pk-c">${x?`<button type="button" class="td-lnk zle" data-pkdel>Usuń</button>`:''}<span class="tr-err"></span><button type="submit" class="tr-save">${x?'Zapisz':'Dodaj'}</button></div></form>`;
  if(!x) md.querySelector('[name=a]').focus();
}
function pkZapiszForm(f){
  const g=f.elements, a=bkNum(g.a.value), err=t=>{ f.querySelector('.tr-err').textContent=t; };
  if(!(a>0)){ err('Wpisz kwotę'); return g.a.focus(); } if(!finIso(g.d.value)) return err('Wybierz datę');
  const st=PK_L.find(x=>x.id===pkOk.id), x=pkNorm(st?st.id:uid('pk'),{d:g.d.value, a, n:g.n.value.trim(), kat:g.kat.value, f:st?st.f:''}), op=FIN.ops.find(o=>o.id===x.f); let zmF=false;
  if(g.f.checked){
    if(op){ if(op.a!==x.a||op.d!==x.d){ const n=finONorm(op.id,{...op,a:x.a,d:x.d}); FIN.ops=FIN.ops.map(o=>o.id===n.id?n:o); finPushO(n); zmF=true; } }
    else{ const n=finONorm(uid('fo'),{t:'wyd', k:'glowne', d:x.d, a:x.a, kat:'Rozrywka', n:'WoT: '+(x.n||x.kat), c:Date.now()}); FIN.ops=[...FIN.ops,n]; x.f=n.id; finPushO(n); zmF=true; }
  } else if(op){ FIN.ops=FIN.ops.filter(o=>o!==op); x.f=''; cloud(db=>db.collection('finOps').doc(op.id).delete()); zmF=true; }
  if(!st) store.set('pkFin',g.f.checked?'1':'0');
  PK_L=st?PK_L.map(e=>e.id===x.id?x:e):[...PK_L,x]; pkRok=x.d.slice(0,4); pkSave(); pkZapisz(x); if(zmF){ saveFin(); finRefresh(); } pkOkno(null); pkRys();
}
document.addEventListener('click', e=>{
  if(!e.target.closest) return; if(e.target.id==='pkModal') return pkOkno(null);
  const q=s=>e.target.closest(`[data-${s}]`); let b;
  if(q('pkadd')) return pkOkno({id:''}); if(b=q('pked')) return pkOkno({id:b.dataset.pked}); if(q('pkx')) return pkOkno(null);
  if(b=q('pkdel')){ if(!b.dataset.pewne){ b.dataset.pewne='1'; b.textContent='Na pewno usunąć?'; return; } const id=pkOk.id; PK_L=PK_L.filter(x=>x.id!==id); pkSave(); cloud(db=>db.collection('wotWydatki').doc(id).delete()); pkOkno(null); return pkRys(); }
  if(q('pkfin')){ const N=pkZFinansow().map(o=>pkNorm(uid('pk'),{d:o.d,a:o.a,n:o.n.replace(/^WoT: /,''),kat:/czołg|pakiet/i.test(o.n)?'Pakiet z czołgiem':/złot/i.test(o.n)?'Złoto':/premium/i.test(o.n)?'Konto premium':/przepust/i.test(o.n)?'Przepustka':/skrzyn/i.test(o.n)?'Skrzynie':'Inne',f:o.id})); PK_L=[...PK_L,...N]; pkSave(); N.forEach(pkZapisz); pkRys(); }
});
document.addEventListener('submit', e=>{ if(e.target.matches('.pk-f')){ e.preventDefault(); pkZapiszForm(e.target); } });
document.addEventListener('change', e=>{ if(e.target.id==='pkRok'){ pkRok=e.target.value; pkRys(); } });
document.addEventListener('keydown', e=>{ if(e.key==='Escape'&&pkOk) pkOkno(null); });
