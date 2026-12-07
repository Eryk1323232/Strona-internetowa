/* ════════════════════════════════════════════════════════════════
   DAILY → LISTY ZAKUPOWE (#zakupy)
   • Kilka list (np. „Biedronka”, „Rossmann”) — pigułki u góry; nazwa ✎, usuwanie (2 kliknięcia).
   • Szybkie dodawanie: „mleko, 2 jogurty, masło 7,99 zł” → trzy pozycje; ilość z przodu, z tyłu albo „x2”, cena z „zł”.
   • Każda pozycja: cena za sztukę/kg (× ilość = wartość; zapamiętana w historii), zmiana nazwy ołówkiem; sumy listy i koszyka, kwota paragonu podpowiadana z koszyka.
     Podpowiedzi z historii (datalist) i „Często kupujesz” — jedno kliknięcie dopisuje.
   • Pozycje same trafiają do działów jak w sklepie (ZK_DZ, słowa-klucze) — lista ułożona alejkami.
   • Klik w pozycję = w koszyku (na dół, przekreślone); „Wyczyść kupione”.
   • „Zapisz wydatek”: kwota z paragonu → wydatek w Finansach (konto główne, kategoria do wyboru).
   • „Udostępnij” — lista jako tekst (telefon: menu udostępniania, komputer: schowek).
   Dane: ZK [{id, n, o, it:[{id, n, q, k, d, c}], u}] — localStorage 'zakupy'; Arkusz: kolekcja 'zakupy', dokument = lista
   (pola n, o, j = JSON pozycji, u). Historia nazw: 'zakupyHist' + cfg/zakupyHist {j}.
   ════════════════════════════════════════════════════════════════ */
const ZK_DZ = [   /* kolejność = alejki w sklepie */
  ['Warzywa i owoce','ziemniak pomidor ogór cebul czosn marchew papryk sałat kapust brokuł kalafior pietruszk seler por cukini bakłaż jabł banan grusz cytryn pomarańcz mandaryn winogr trusk malin borówk kiwi awokado ananas arbuz śliwk brzoskw natk koperek szczypior rzodkiew pieczark grzyb burak dyni szpinak rukol imbir limonk'],
  ['Pieczywo','chleb bułk bagiet rogal chałk tortill pita grahamk kajzer pieczyw'],
  ['Nabiał i jajka','mleko jogurt kefir maślank śmietan ser twaróg serek masło margaryn jaj jajk mozzarell feta parmezan skyr budyń'],
  ['Mięso i ryby','kurczak pierś udk filet mięs mielon wieprz wołow schab karkówk boczek indyk ryb łosoś dorsz tuńczyk krewet żeberk polędwic'],
  ['Wędliny','szynk kiełbas parów salami wędlin kabanos pasztet mortadel'],
  ['Sypkie i makarony','makaron ryż kasz mąk cukier płatk owsian musli granol bułka tarta kuskus'],
  ['Konserwy, sosy, przyprawy','sól pieprz przypraw ketchup majonez musztard sos koncentrat passat olej oliw ocet konserw fasol groszek kukurydz ciecierzyc miód dżem nutell masło orzech'],
  ['Mrożonki','mrożon lody pizza frytk pierogi'],
  ['Słodycze i przekąski','czekolad baton ciast herbatnik wafl chips chrup orzesz paluszk żelk cukierk krakers popcorn'],
  ['Napoje','woda sok napój cola pepsi fanta sprite kawa herbat piwo wino energet izoton oranżad'],
  ['Chemia i higiena','papier ręcznik chusteczk mydło szampon żel pasta szczoteczk dezodor proszek płyn kapsułk zmywar gąbk worki folia domestos cif vanish pianka maszynk podpask tampon krem'],
  ['Inne','']
];
const ZK_KAT = ZK_DZ.map(x=>x[0]);
const zkK = s => ' '+String(s).toLowerCase().replace(/[^a-ząćęłńóśźż0-9 ]/g,' ').replace(/\s+/g,' ').trim();
function zkDzial(n){ const h=ZK_H[n.toLowerCase()]; if(h&&h.k) return h.k; const k=zkK(n);
  return (ZK_DZ.find(([d,sl])=>sl&&sl.split(' ').some(w=>k.includes(' '+w)))||['Inne'])[0]; }

/* cena pozycji (za całą pozycję, zł) — liczba albo null */
const zkCena = v => { if(v===null||v===undefined||v==='') return null; const n=typeof v==='number'?v:parseFloat(String(v).replace(/\s/g,'').replace(',','.').replace(/zł$/i,'')); return isFinite(n)&&n>=0?Math.round(n*100)/100:null; };
/* cena = za sztukę / kg / litr; wartość pozycji = cena × ilość („2”, „3 szt”, „1,5 kg”); przy g, dag, ml — cena za całość */
const zkMnoz = q => { const m=/^(\d+(?:[.,]\d+)?)\s*([a-ząćęłńóśźż.]*)/i.exec(String(q||'').trim()); if(!m) return 1; const n=parseFloat(m[1].replace(',','.')); return (/^(g|dag|ml)$/i.test(m[2])||!(n>0))?1:n; };
const zkWart = x => x.p===null?0:Math.round(x.p*zkMnoz(x.q)*100)/100;
const zkSuma = L => L.reduce((a,x)=>a+zkWart(x),0);
const zkZl = v => fmt(v,2)+' zł';
const zkINorm = x => ({ id:String(x.id||uid('zi')), n:String(x.n||'').trim().slice(0,80), q:String(x.q||'').trim().slice(0,20), p:zkCena(x.p), k:ZK_KAT.includes(x.k)?x.k:'Inne', d:!!x.d, c:+x.c||Date.now() });
const zkNorm = (id,v={}) => { let it=v.it; if(typeof v.j==='string'){ try{ it=JSON.parse(v.j); }catch(e){ it=[]; } }
  return { id:String(id), n:String(v.n||'Lista').slice(0,40), o:+v.o||0, it:(Array.isArray(it)?it:[]).map(zkINorm).filter(x=>x.n), u:+v.u||0 }; };
let ZK=[]; try{ const c=JSON.parse(store.get('zakupy','null')); if(Array.isArray(c)) ZK=c.map(x=>zkNorm(x.id,x)); }catch(e){}
if(!ZK.length) ZK=[zkNorm(uid('zl'),{n:'Zakupy', o:0})];
let ZK_H={}; try{ ZK_H=JSON.parse(store.get('zakupyHist','{}'))||{}; }catch(e){ ZK_H={}; }   /* {nazwa małymi: {n, c (ile razy), k, t}} */
let zkSel = store.get('zakupySel',''); if(!ZK.find(l=>l.id===zkSel)) zkSel=ZK[0].id;
let zkUi = { ed:'', ren:false, del:'', wyd:false, msg:'', kup:store.get('zakupyKup','1')==='1' };

const saveZk = () => store.set('zakupy', JSON.stringify(ZK));
const zkPush = l => { l.u=Date.now(); cloud(db=>db.collection('zakupy').doc(l.id).set({n:l.n, o:l.o, j:JSON.stringify(l.it), u:l.u})); };
let zkHT=0; const saveZkH = () => { store.set('zakupyHist', JSON.stringify(ZK_H)); clearTimeout(zkHT); zkHT=setTimeout(()=>cloud(db=>db.collection('cfg').doc('zakupyHist').set({j:JSON.stringify(ZK_H), u:Date.now()})), 1500); };
const zkL = () => ZK.find(l=>l.id===zkSel) || ZK[0];
const zkListy = () => [...ZK].sort((a,b)=>a.o-b.o||a.n.localeCompare(b.n,'pl'));
function zkZmien(l, fn){ fn(l); saveZk(); zkPush(l); zkRys(); }
function zkZChmury(docs){ const m=docs.map(d=>zkNorm(d.id,d.data())); if(!m.length) return; ZK=m; if(!ZK.find(l=>l.id===zkSel)) zkSel=zkListy()[0].id; saveZk(); zkRys(); }
function zkHZChmury(j){ try{ const h=JSON.parse(j); if(h&&typeof h==='object'){ ZK_H={...h, ...ZK_H}; Object.keys(h).forEach(k=>{ if(!ZK_H[k]||(h[k].t||0)>(ZK_H[k].t||0)) ZK_H[k]=h[k]; }); store.set('zakupyHist', JSON.stringify(ZK_H)); } }catch(e){} }

/* „2 jogurty”, „mleko x2”, „ziemniaki 1,5 kg”, „jajka 10 szt” → {n, q} */
function zkParsuj(t){
  t=t.trim().replace(/\s+/g,' '); if(!t) return null; let q='', p=null;
  const mc=/\s*(\d+(?:[.,]\d{1,2})?)\s*(?:zł|zl|pln)(?![a-ząćęłńóśźż])\.?/i.exec(t); if(mc){ p=zkCena(mc[1]); t=(t.slice(0,mc.index)+' '+t.slice(mc.index+mc[0].length)).trim().replace(/\s+/g,' '); if(!t) return null; }   /* „mleko 4,99 zł” → cena */
  const J='(?:kg|g|dag|l|ml|szt\\.?|op\\.?|opak\\.?|paczk[ai]?|but\\.?|x)';
  let m=new RegExp('^(\\d+(?:[.,]\\d+)?)\\s*('+J+')?\\s+(.+)$','i').exec(t)||new RegExp('^x\\s*(\\d+)\\s+(.+)$','i').exec(t);
  if(m){ if(m.length===4){ q=m[1]+(m[2]&&m[2].toLowerCase()!=='x'?' '+m[2]:''); t=m[3]; } else { q=m[1]; t=m[2]; } }
  else if((m=new RegExp('^(.+?)\\s+[x×]?\\s*(\\d+(?:[.,]\\d+)?)\\s*('+J+')?$','i').exec(t))){ t=m[1]; q=m[2]+(m[3]&&m[3].toLowerCase()!=='x'?' '+m[3]:''); }
  t=t.charAt(0).toUpperCase()+t.slice(1); return {n:t.slice(0,80), q:q.replace('.',','), p};
}
function zkDodaj(tekst){
  const l=zkL(), nowe=String(tekst).split(/(?<!\d),|,(?!\d)|[;\n]+/).map(zkParsuj).filter(Boolean); if(!nowe.length) return 0;
  zkZmien(l, l=>{ nowe.forEach(({n,q,p})=>{ const ist=l.it.find(x=>x.n.toLowerCase()===n.toLowerCase()), h=ZK_H[n.toLowerCase()]||{n, c:0};
      if(ist){ ist.d=false; if(q) ist.q=q; if(p!==null) ist.p=p; }   /* już jest — wraca z koszyka, ilość/cena nadpisana */
      else l.it.push(zkINorm({n, q, p:p!==null?p:(h.p??null), k:zkDzial(n)}));   /* bez ceny — ostatnia znana */
      ZK_H[n.toLowerCase()]={...h, n, c:(h.c||0)+1, k:h.k||zkDzial(n), t:Date.now(), ...(p!==null?{p}:{})}; }); });
  saveZkH(); return nowe.length;
}
const zkCzeste = l => { const jest=new Set(l.it.filter(x=>!x.d).map(x=>x.n.toLowerCase()));
  return Object.values(ZK_H).filter(h=>h.n&&!jest.has(h.n.toLowerCase())).sort((a,b)=>(b.c-a.c)||(b.t-a.t)).slice(0,14); };
const zkIle = n => n+' '+(n===1?'pozycja':(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?'pozycje':'pozycji');
const ZK_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2.5l2.2 10.5a2 2 0 0 0 2 1.5h7.6a2 2 0 0 0 2-1.6L21 8H6.2"/><circle cx="10" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/></svg>';

function zkHtml(){
  const l=zkL(), doK=l.it.filter(x=>!x.d), kup=l.it.filter(x=>x.d), cz=zkCzeste(l);
  const wDz=ZK_KAT.map(k=>[k, doK.filter(x=>x.k===k).sort((a,b)=>a.c-b.c)]).filter(([,L])=>L.length);
  const poz = x => `<li class="zk-it${x.d?' done':''}" data-zki="${esc(x.id)}">
      <button type="button" class="zk-ck" data-zkact="ck" aria-pressed="${x.d}" aria-label="${x.d?'Wyjmij z koszyka':'Do koszyka'}: ${esc(x.n)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg></button>
      ${zkUi.ed===x.id?`<form class="zk-edf"><input name="n" value="${esc(x.n)}" maxlength="80" aria-label="Nazwa produktu" required><button type="submit">OK</button></form>`
        :`<span class="zk-n" data-zkact="ck">${esc(x.n)}</span><button type="button" class="zk-ed" data-zkact="ed" aria-label="Zmień nazwę: ${esc(x.n)}" title="Zmień nazwę"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/></svg></button>`}
      <input class="zk-q" data-zkq value="${esc(x.q)}" placeholder="ilość" aria-label="Ilość: ${esc(x.n)}" autocomplete="off">
      <label class="zk-pw" title="Cena za sztukę (albo za kg / litr)"><input class="zk-p" data-zkp value="${x.p!==null?esc(fmt(x.p,2)):''}" placeholder="cena" inputmode="decimal" aria-label="Cena za sztukę: ${esc(x.n)}" autocomplete="off"><span>zł</span></label>
      <span class="zk-w" title="Ilość × cena">${x.p!==null&&zkMnoz(x.q)!==1?'= '+zkZl(zkWart(x)):''}</span>
      ${x.d?'':`<select class="zk-dz" data-zkdz aria-label="Dział: ${esc(x.n)}">${ZK_KAT.map(k=>`<option${k===x.k?' selected':''}>${esc(k)}</option>`).join('')}</select>`}
      <button type="button" class="zk-x" data-zkact="del" aria-label="Usuń ${esc(x.n)}">×</button></li>`;
  return `<div class="zk">
    <div class="zk-listy" role="tablist" aria-label="Listy zakupowe">
      ${zkListy().map(x=>{ const n=x.it.filter(i=>!i.d).length; return `<button type="button" role="tab" class="zk-pill" data-zkl="${esc(x.id)}" aria-selected="${x.id===l.id}">${esc(x.n)}${n?`<b>${n}</b>`:''}</button>`; }).join('')}
      <button type="button" class="zk-pill zk-nowa" data-zkact="nowa" title="Nowa lista, np. na inny sklep">+ Lista</button>
    </div>
    <div class="zk-karta">
      <div class="zk-hd">
        ${zkUi.ren?`<form class="zk-ren"><input name="n" value="${esc(l.n)}" maxlength="40" aria-label="Nazwa listy"><button type="submit">OK</button></form>`
          :`<h2>${esc(l.n)}</h2><span class="zk-sub">${doK.length?zkIle(doK.length)+' do kupienia':'wszystko kupione'}${zkSuma(doK)?` · ok. <b>${zkZl(zkSuma(doK))}</b>`:''}${kup.length?` · ${kup.length} w koszyku`:''}</span>`}
        <div class="zk-hb">
          <button type="button" class="zk-ib" data-zkact="share" title="Udostępnij / skopiuj listę"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button>
          <button type="button" class="zk-ib" data-zkact="ren" title="Zmień nazwę listy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z"/></svg></button>
          ${ZK.length>1?`<button type="button" class="zk-ib${zkUi.del===l.id?' armed':''}" data-zkact="dellist" title="${zkUi.del===l.id?'Kliknij jeszcze raz, żeby usunąć listę':'Usuń listę'}">${zkUi.del===l.id?'Usunąć?':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'}</button>`:''}
        </div>
      </div>
      <form class="zk-add" autocomplete="off"><input name="t" list="zkHist" placeholder="Dopisz: mleko, 2 jogurty, masło 7,99 zł" aria-label="Dopisz do listy" enterkeyhint="done"><button type="submit">Dodaj</button></form>
      <datalist id="zkHist">${Object.values(ZK_H).sort((a,b)=>b.c-a.c).slice(0,200).map(h=>`<option value="${esc(h.n)}">`).join('')}</datalist>
      ${zkUi.msg?`<p class="zk-msg">${esc(zkUi.msg)}</p>`:''}
      ${cz.length?`<div class="zk-cz"><span class="label">Często kupujesz</span><div>${cz.map(h=>`<button type="button" class="zk-chip" data-zkcz="${esc(h.n)}">+ ${esc(h.n)}</button>`).join('')}</div></div>`:''}
      ${wDz.length?wDz.map(([k,L])=>`<section class="zk-dzial"><h3>${esc(k)}</h3><ul>${L.map(poz).join('')}</ul></section>`).join('')
        :`<p class="zk-pusto">${l.it.length?'Wszystko w koszyku 🎉':'Lista jest pusta — dopisz coś wyżej albo kliknij „Często kupujesz”.'}</p>`}
      ${kup.length?`<section class="zk-dzial zk-kosz"><h3><button type="button" class="zk-kt" data-zkact="kup" aria-expanded="${zkUi.kup}">W koszyku (${kup.length})${zkSuma(kup)?' · '+zkZl(zkSuma(kup)):''} <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 6 4 4 4-4"/></svg></button><button type="button" class="zk-lnk" data-zkact="wyczysc">Wyczyść kupione</button></h3>${zkUi.kup?`<ul>${kup.map(poz).join('')}</ul>`:''}</section>`:''}
      ${(()=>{ const a=zkSuma(doK), b=zkSuma(kup), bez=l.it.filter(x=>x.p===null).length; if(!a&&!b) return '';
        return `<div class="zk-pods" aria-label="Podsumowanie kosztów"><div><span class="label">Do kupienia</span><b>${zkZl(a)}</b></div><div><span class="label">W koszyku</span><b>${zkZl(b)}</b></div><div class="raz"><span class="label">Razem</span><b>${zkZl(a+b)}</b></div>${bez?`<p>${bez} ${bez===1?'pozycja':'pozycje'} bez ceny — nie liczą się do sumy</p>`:''}</div>`; })()}
      <div class="zk-stopka">
        ${zkUi.wyd?`<form class="zk-wyd"><span class="label">Paragon</span><input name="a" inputmode="decimal" placeholder="kwota, np. 87,40" aria-label="Kwota z paragonu" required value="${zkSuma(kup)?esc(fmt(zkSuma(kup),2).replace(/\s/g,'')):''}">
          <select name="kat" aria-label="Kategoria">${(typeof FIN_KAT_WYD!=='undefined'?FIN_KAT_WYD:['Jedzenie']).map(k=>`<option${k==='Jedzenie'?' selected':''}>${esc(k)}</option>`).join('')}</select>
          <label class="zk-wcz"><input type="checkbox" class="sq" name="cz" checked> wyczyść kupione</label><button type="submit">Zapisz wydatek</button><button type="button" class="zk-lnk" data-zkact="wyd">Anuluj</button></form>`
          :`<button type="button" class="zk-wbtn" data-zkact="wyd">${ZK_IC} Po zakupach: zapisz wydatek</button>`}
      </div>
    </div></div>`;
}
function pZakupy(){ return `<h1>Listy <span class="acc">zakupowe</span></h1><div id="zkBox">${zkHtml()}</div>`; }
function zkRys(foc){ const b=$('#zkBox'); if(!b) return;
  const a=document.activeElement, wAdd=a&&a.matches&&a.matches('.zk-add input'), v=wAdd?a.value:'';
  b.innerHTML=zkHtml();
  if(foc||wAdd){ const i=b.querySelector('.zk-add input'); if(i){ i.value=foc?'':v; i.focus({preventScroll:true}); } } }
function zkMsg(t){ zkUi.msg=t; zkRys(); clearTimeout(zkMsg.t); zkMsg.t=setTimeout(()=>{ zkUi.msg=''; zkRys(); }, 5000); }
const zkTekst = l => `${l.n}:\n`+ZK_KAT.map(k=>l.it.filter(x=>!x.d&&x.k===k)).flat().map(x=>`• ${x.n}${x.q?' — '+x.q:''}`).join('\n');

/* ——— zdarzenia ——— */
document.addEventListener('click', e=>{
  if(!e.target.closest || !e.target.closest('.zk')) return;
  const pl=e.target.closest('[data-zkl]'); if(pl){ zkSel=pl.dataset.zkl; store.set('zakupySel',zkSel); zkUi={...zkUi, ren:false, del:'', wyd:false}; return zkRys(); }
  const cz=e.target.closest('[data-zkcz]'); if(cz){ zkDodaj(cz.dataset.zkcz); return; }
  const b=e.target.closest('[data-zkact]'); if(!b) return; const a=b.dataset.zkact, l=zkL();
  if(a!=='dellist') zkUi.del='';
  const it=b.closest('[data-zki]'), id=it&&it.dataset.zki;
  if(a==='ck' && id) return zkZmien(l, l=>{ const x=l.it.find(x=>x.id===id); if(x){ x.d=!x.d; if(x.d) x.c=Date.now(); } });
  if(a==='ed' && id){ zkUi.ed=id; zkRys(); const i=$('.zk-edf input'); i&&(i.focus(), i.select()); return; }
  if(a==='del' && id) return zkZmien(l, l=>{ l.it=l.it.filter(x=>x.id!==id); });
  if(a==='wyczysc') return zkZmien(l, l=>{ l.it=l.it.filter(x=>!x.d); });
  if(a==='kup'){ zkUi.kup=!zkUi.kup; store.set('zakupyKup', zkUi.kup?'1':'0'); return zkRys(); }
  if(a==='ren'){ zkUi.ren=true; zkRys(); const i=$('.zk-ren input'); i&&(i.focus(), i.select()); return; }
  if(a==='nowa'){ const n=zkNorm(uid('zl'),{n:'Nowa lista', o:Math.max(0,...ZK.map(x=>x.o))+1}); ZK=[...ZK,n]; zkSel=n.id; store.set('zakupySel',zkSel); saveZk(); zkPush(n); zkUi.ren=true; zkRys(); const i=$('.zk-ren input'); i&&(i.focus(), i.select()); return; }
  if(a==='dellist'){ if(zkUi.del!==l.id){ zkUi.del=l.id; zkRys(); setTimeout(()=>{ if(zkUi.del===l.id){ zkUi.del=''; zkRys(); } }, 4000); return; }
    ZK=ZK.filter(x=>x.id!==l.id); cloud(db=>db.collection('zakupy').doc(l.id).delete()); zkSel=zkListy()[0].id; store.set('zakupySel',zkSel); zkUi.del=''; saveZk(); return zkRys(); }
  if(a==='wyd'){ zkUi.wyd=!zkUi.wyd; zkRys(); if(zkUi.wyd){ const i=$('.zk-wyd input[name=a]'); i&&i.focus(); } return; }
  if(a==='share'){ const t=zkTekst(l);
    if(navigator.share && matchMedia('(pointer:coarse)').matches) return navigator.share({title:l.n, text:t}).catch(()=>{});
    (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>zkMsg('Skopiowano listę — możesz wkleić np. w Messengerze.'), ()=>zkMsg('Nie udało się skopiować.')); }
});
document.addEventListener('submit', e=>{ const f=e.target; if(!f.closest||!f.closest('.zk')) return; e.preventDefault(); const l=zkL();
  if(f.matches('.zk-add')){ const n=zkDodaj(f.t.value); if(n){ f.t.value=''; zkRys(true); } return; }
  if(f.matches('.zk-edf')){ const it=f.closest('[data-zki]'), id=it&&it.dataset.zki, n=f.n.value.trim(); zkUi.ed='';
    if(!id||!n) return zkRys(); const N=n.charAt(0).toUpperCase()+n.slice(1);
    return zkZmien(l, l=>{ const x=l.it.find(x=>x.id===id); if(x){ x.n=N.slice(0,80); } }); }
  if(f.matches('.zk-ren')){ const n=f.n.value.trim()||'Lista'; zkUi.ren=false; return zkZmien(l, l=>{ l.n=n.slice(0,40); }); }
  if(f.matches('.zk-wyd')){ const a=typeof bkNum==='function'?bkNum(f.a.value):parseFloat(String(f.a.value).replace(',','.'));
    if(!(a>0)){ f.a.focus(); return; }
    if(typeof finONorm!=='function'){ return zkMsg('Finanse nie są dostępne.'); }
    const o=finONorm(uid('fo'),{t:'wyd', k:'glowne', d:todayISO(), a, kat:f.kat.value, n:l.n, c:Date.now()});
    FIN.ops=[...FIN.ops,o]; saveFin(); if(typeof finRefresh==='function') finRefresh(); finPushO(o);
    zkUi.wyd=false; if(f.cz.checked){ l.it=l.it.filter(x=>!x.d); saveZk(); zkPush(l); }
    return zkMsg(`Zapisano wydatek ${fmt(a,2)} zł (${f.kat.value}) w Finansach.`); }
});
document.addEventListener('change', e=>{ const t=e.target; if(!t.closest||!t.closest('.zk')) return; const it=t.closest('[data-zki]'); if(!it) return; const l=zkL(), id=it.dataset.zki;
  if(t.matches('[data-zkp]')){ const raw=t.value.trim(), p=zkCena(raw); if(raw&&p===null){ t.classList.add('zle'); return; }
    return zkZmien(l, l=>{ const x=l.it.find(x=>x.id===id); if(!x) return; x.p=p; const h=ZK_H[x.n.toLowerCase()]; if(h&&p!==null){ h.p=p; saveZkH(); } }); }   /* cena zapamiętana na następny raz */
  if(t.matches('[data-zkq]')) zkZmien(l, l=>{ const x=l.it.find(x=>x.id===id); if(x) x.q=t.value.trim().slice(0,20); });
  if(t.matches('[data-zkdz]')) zkZmien(l, l=>{ const x=l.it.find(x=>x.id===id); if(!x) return; x.k=t.value; const h=ZK_H[x.n.toLowerCase()]; if(h){ h.k=t.value; saveZkH(); } });   /* dział zapamiętany na przyszłość */
});
document.addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.matches && e.target.matches('.zk [data-zkq],.zk [data-zkp]')) e.target.blur();
  if(e.key==='Escape' && zkUi.ed && e.target.closest && e.target.closest('.zk-edf')){ zkUi.ed=''; zkRys(); }
  if(e.key==='Escape' && zkUi.ren && e.target.closest && e.target.closest('.zk-ren')){ zkUi.ren=false; zkRys(); } });
