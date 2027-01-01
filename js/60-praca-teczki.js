/* ════════════════════════════════════════════════════════════════
   PRACA → TECZKI — jedna teczka = jeden projekt / temat: tabele z danymi, pliki, notatka
   PT  teczki  {id, n nazwa, rok, term termin ('' = brak), nota, arch 0/1, o}      chmura: 'prTeczki'
   PTB tabele  {id, tk id teczki, n nazwa, kol [nagłówki], w [[komórki]], o}       chmura: 'prTabele'
   Pliki teczki to zwykłe wpisy PF z js/51 z polem tk (id teczki); bez tk = kafelek „Pliki”.
   Tabela: Enter = wiersz niżej, wklejenie z Excela rozkłada się na komórki, pod kolumną z liczbami suma i średnia.
   Limit wielkości tabeli i notatki: ptLimit(). Od Kod.gs 5 duża tabela leży w pliku na Dysku (PT_MAX znaków), ze starszym
   skryptem musi się zmieścić w komórce Arkusza.
   Zapis: od razu w przeglądarce, do chmury chwilę po ostatniej zmianie (ptBrud = czeka na wysłanie).
   ════════════════════════════════════════════════════════════════ */
const PT_MAX = 200000, ptLimit = () => gdb&&gdb.wersja&&gdb.wersja()<5?40000:PT_MAX;
const PT_WZORY = {
  bad:['Badania','Wyniki badań',['Próbka','Badanie','Wynik','Jednostka','Data','Uwagi']],
  pro:['Dane do projektu','Dane wejściowe',['Parametr','Wartość','Jednostka','Źródło']],
  godz:['Godziny pracy','Godziny',['Data','Od','Do','Godziny','Opis']],
  pus:['Pusta tabela','Tabela',['Nazwa','Wartość']]};
const ptNorm = (id,v={}) => ({id:String(id), n:String(v.n||'Teczka').slice(0,80), rok:Math.max(2000,Math.min(2100,Math.round(+v.rok)||new Date().getFullYear())),
  term:/^\d{4}-\d{2}-\d{2}$/.test(v.term||'')?v.term:'', nota:String(v.nota||'').slice(0,PT_MAX), arch:+v.arch?1:0, o:+v.o||0});
const ptbNorm = (id,v={}) => { const kol=(Array.isArray(v.kol)?v.kol:[]).map(x=>String(x??'').slice(0,60)); if(!kol.length) kol.push('Nazwa');
  return {id:String(id), tk:String(v.tk||''), n:String(v.n||'Tabela').slice(0,80), kol, w:(Array.isArray(v.w)?v.w:[]).map(r=>kol.map((_,i)=>String((r||[])[i]??''))), o:+v.o||0}; };
const ptWczytaj = (k,f) => { try{ const c=JSON.parse(store.get(k,'null')); return Array.isArray(c)?c.map(x=>f(x.id,x)):[]; }catch(e){ return []; } };
let PT=ptWczytaj('prTeczki',ptNorm), PTB=ptWczytaj('prTabele',ptbNorm);
let ptM=null, ptOdloz=false, ptMsgT='';     /* ptM: {id ('' = nowa teczka), tab:'dane'|'pliki'|'nota'|'ust'} */
const ptBrud=new Map();                      /* 'T|id' teczka / 'B|id' tabela → licznik opóźnionego wysłania */

const ptZapisz = () => { store.set('prTeczki',JSON.stringify(PT)); store.set('prTabele',JSON.stringify(PTB)); };
const ptWyslij = key => { const [t,id]=key.split('|'), x=(t==='T'?PT:PTB).find(y=>y.id===id); clearTimeout(ptBrud.get(key)); ptBrud.delete(key); if(!x) return;
  const {id:_,...v}=x; cloud(db=>db.collection(t==='T'?'prTeczki':'prTabele').doc(id).set(v)); };
const ptZmiana = (key,zaraz) => { ptZapisz(); clearTimeout(ptBrud.get(key)); if(zaraz) return ptWyslij(key); ptBrud.set(key,setTimeout(()=>ptWyslij(key),1500)); };
const ptWyslijWszystko = () => [...ptBrud.keys()].forEach(ptWyslij);
addEventListener('pagehide', ptWyslijWszystko);
document.addEventListener('visibilitychange', ()=>{ if(document.hidden) ptWyslijWszystko(); });
/* dane z chmury: to, co właśnie jest edytowane, zostaje z tego urządzenia */
function ptZChmury(t, docs){
  const f=t==='T'?ptNorm:ptbNorm, stare=t==='T'?PT:PTB, nowe=docs.map(d=>f(d.id,d.data())).map(x=>ptBrud.has(t+'|'+x.id)?stare.find(y=>y.id===x.id)||x:x);
  stare.forEach(x=>{ if(ptBrud.has(t+'|'+x.id) && !nowe.some(y=>y.id===x.id)) nowe.push(x); });
  const klucz=L=>JSON.stringify([...L].sort((a,b)=>a.id<b.id?-1:1)), zm=klucz(stare)!==klucz(nowe);
  if(t==='T') PT=nowe; else PTB=nowe; ptZapisz(); if(zm) ptOdswiez();
}
const ptTabele = id => PTB.filter(t=>t.tk===id).sort((a,b)=>a.o-b.o);
const ptPliki = id => pfLista().filter(x=>x.tk===id);
const ptIle = (n,a,b,c) => n+' '+(n===1?a:(n%10>=2&&n%10<=4&&(n%100<10||n%100>=20))?b:c);
const ptRokDom = () => { const d=new Date(); return d.getFullYear()+(d.getMonth()===11?1:0); };   /* w grudniu zakładamy już teczki na nowy rok */

/* ——— strona Praca ——— */
function ptTermin(t){ if(!t.term) return ''; const n=Math.round((new Date(t.term+'T12:00')-new Date(todayISO()+'T12:00'))/864e5);
  return `<span class="pt-term${!t.arch&&n<=7?' pilne':''}">Termin ${dPL(t.term)}${t.arch?'':n===0?', dziś':n===1?', jutro':n>0?`, za ${n} dni`:', minął'}</span>`; }
function ptKarta(t){ const nt=ptTabele(t.id).length, np=ptPliki(t.id).length;
  return `<button type="button" class="calc-card res pt-k${t.arch?' arch':''}" data-ptotw="${esc(t.id)}"><h2>${esc(t.n)}</h2><span class="calc-count">${ptIle(nt,'tabela','tabele','tabel')} · ${ptIle(np,'plik','pliki','plików')}${t.nota.trim()?' · notatka':''}</span>${ptTermin(t)}<span class="calc-open">Otwórz →</span></button>`; }
function ptStronaHtml(){
  const L=[...PT].sort((a,b)=>a.o-b.o), akt=L.filter(t=>!t.arch), arch=L.filter(t=>t.arch), lata=[...new Set(akt.map(t=>t.rok))].sort((a,b)=>b-a);
  const nowa='<button type="button" class="wz-add" data-ptnowa>+ Nowa teczka</button>';
  return `<div class="pt-bar"><h2>${lata.length?lata[0]:'Teczki'}</h2>${nowa}</div>
    ${lata.length?lata.map((r,i)=>`${i?`<h2 class="pt-h">${r}</h2>`:''}<div class="calc-cards pr-wyn">${akt.filter(t=>t.rok===r).map(ptKarta).join('')}</div>`).join('')
      :'<p class="pt-pusto">Załóż teczkę na projekt, przedmiot albo badania. Wpiszesz w niej dane do tabel, dorzucisz pliki i notatkę.</p>'}
    ${arch.length?`<details class="pt-arch"${store.get('ptArch','0')==='1'?' open':''}><summary>Zakończone (${arch.length})</summary><div class="calc-cards pr-wyn">${arch.map(ptKarta).join('')}</div></details>`:''}`;
}

/* ——— okienko teczki ——— */
const PT_NUM = s => { s=String(s).replace(/[\s\u00a0]/g,'').replace('−','-').replace(',','.'); return /^[-+]?\d+(\.\d+)?$/.test(s)?+s:null; };
/* zwykłe zaokrąglanie „od 5 w górę” (3,475 → 3,48), odporne na błędy ułamków dwójkowych */
const ptZaokr = (x,m) => fmt(Math.sign(x)*Math.round(+(Math.abs(x)*10**m).toFixed(6))/10**m, m);
function ptStopka(t){
  const S=t.kol.map((n,c)=>{ if(/^(nr|lp\.?|rok|data|od|do|id)$/i.test(n.trim())) return ''; const v=t.w.map(r=>r[c].trim()).filter(Boolean), x=v.map(PT_NUM);
    if(v.length<2||x.some(q=>q===null)) return ''; const r9=q=>Math.round(q*1e9)/1e9, s=r9(x.reduce((a,b)=>a+b,0)), m=Math.min(3,Math.max(...v.map(q=>(q.split(/[.,]/)[1]||'').length))); return `<span>suma <b>${fmt(s,m)}</b></span><span>średnia <b>${ptZaokr(s/x.length,Math.min(3,m+1))}</b></span>`; });
  return S.some(Boolean)?`<tr><td class="pt-lp"></td>${S.map(x=>`<td>${x}</td>`).join('')}<td class="pt-plus"></td></tr>`:'';
}
function ptTabHtml(t){ const k=(r,c)=>esc(`${t.id}|${r}|${c}`);
  return `<section class="pt-t" data-tid="${esc(t.id)}"><div class="pt-th"><input class="pt-tn" data-pttn="${esc(t.id)}" value="${esc(t.n)}" maxlength="80" aria-label="Nazwa tabeli">
      <button type="button" class="td-btn" data-ptcsv="${esc(t.id)}">Do Excela</button><button type="button" class="td-btn" data-ptdelt="${esc(t.id)}">Usuń tabelę</button></div>
    <div class="pt-sc"><table class="pt-tab"><thead><tr><th class="pt-lp"></th>${t.kol.map((n,c)=>`<th style="min-width:${Math.min(32,Math.max(14,n.length+9,...t.w.map(r=>r[c].length+4)))}ch"><div><input data-ptc="${k('h',c)}" value="${esc(n)}" maxlength="60" placeholder="Kolumna" aria-label="Nagłówek kolumny ${c+1}">${t.kol.length>1?`<button type="button" class="pt-x" data-ptdelk="${k('h',c)}" aria-label="Usuń kolumnę ${esc(n)}">×</button>`:''}</div></th>`).join('')}<th class="pt-plus"><button type="button" class="pt-x" data-ptaddk="${esc(t.id)}" aria-label="Dodaj kolumnę" title="Dodaj kolumnę">+</button></th></tr></thead>
      <tbody>${t.w.map((r,i)=>`<tr><td class="pt-lp">${i+1}</td>${r.map((v,c)=>`<td><input data-ptc="${k(i,c)}" value="${esc(v)}" maxlength="400" autocomplete="off" aria-label="${esc(t.kol[c]||'Kolumna')}, wiersz ${i+1}"></td>`).join('')}<td class="pt-plus"><button type="button" class="pt-x" data-ptdelw="${esc(t.id)}|${i}" aria-label="Usuń wiersz ${i+1}">×</button></td></tr>`).join('')}</tbody>
      <tfoot>${ptStopka(t)}</tfoot></table></div>
    <button type="button" class="mx-addrow" data-ptaddw="${esc(t.id)}">+ wiersz</button></section>`; }
function ptModalHtml(){
  const x=`<button type="button" class="tr-x" data-ptx aria-label="Zamknij">✕</button>`, t=PT.find(y=>y.id===ptM.id);
  const pola=(v,nowa)=>`<label class="wz-f pt-fn"><span class="label">Nazwa</span><input name="n" value="${esc(v.n)}" placeholder="np. Projekt z fundamentowania" maxlength="80" autocomplete="off" required></label>
      <label class="wz-f"><span class="label">Rok</span><input name="rok" type="number" min="2000" max="2100" value="${v.rok}" required></label>
      <label class="wz-f"><span class="label">Termin (opcjonalnie)</span><input name="term" type="date" value="${esc(v.term)}"></label>`;
  if(!t) return `<div class="tr-top"><div><span class="label">Praca</span><h2>Nowa teczka</h2></div>${x}</div>
    <form class="pt-f" data-nodraft>${pola({n:'',rok:ptRokDom(),term:''})}
      <fieldset class="pt-wz"><legend class="label">Pierwsza tabela</legend>${[...Object.entries(PT_WZORY).filter(([k])=>k!=='pus').map(([k,w])=>[k,w[0],w[2].join(', ')]),['','Bez tabeli','dodasz później']].map(([k,n,o],i)=>`<label><input type="radio" name="wz" value="${k}"${i?'':' checked'}><span><b>${n}</b><small>${esc(o)}</small></span></label>`).join('')}</fieldset>
      <div class="pt-fb"><button type="submit" class="wz-add">Załóż teczkę</button></div></form>`;
  const T=ptTabele(t.id), P=ptPliki(t.id), Z=[['dane','Dane',T.length],['pliki','Pliki',P.length],['nota','Notatka',0],['ust','Edytuj',0]];
  const tresc={
    dane:()=>`${T.map(ptTabHtml).join('')||'<p class="pt-pusto">Nie ma tu jeszcze żadnej tabeli.</p>'}
      <div class="pt-dod"><span class="label">Dodaj tabelę</span>${Object.entries(PT_WZORY).map(([k,w])=>`<button type="button" class="td-btn" data-ptaddt="${k}">${w[0]}</button>`).join('')}</div>
      <p class="pt-pom">Dane z Excela wkleisz wprost do tabeli: zaznacz komórkę, od której mają się zacząć, i Ctrl+V.</p>`,
    pliki:()=>`<div class="pt-pd"><label class="wz-add pf-dodaj"><input type="file" id="ptPlik" multiple hidden>+ Dodaj pliki</label></div>${P.length?pfListaHtml(P):'<div class="pf-pusto">Brak plików. Wybierz je przyciskiem albo przeciągnij tutaj.</div>'}`,
    nota:()=>`<textarea class="pt-nota" data-ptnota maxlength="${ptLimit()}" placeholder="Ustalenia, linki, co jeszcze zrobić…" aria-label="Notatka">${esc(t.nota)}</textarea>`,
    ust:()=>`<form class="pt-f" data-nodraft>${pola(t)}<div class="pt-fb"><button type="submit" class="wz-add">Zapisz</button></div></form>`};
  return `<div class="tr-top"><div><span class="label">Praca · ${t.rok}</span><h2>${esc(t.n)}</h2>${ptTermin(t)}</div>${x}</div>
    <div class="pt-pas"><div class="seg pt-seg" role="tablist" aria-label="Zawartość teczki">${Z.map(([k,n,c])=>`<button type="button" role="tab" data-pttab="${k}" aria-selected="${ptM.tab===k}">${n}${c?` ${c}`:''}</button>`).join('')}</div><span class="pt-akc"><button type="button" class="td-btn" data-ptarch>${t.arch?'Przywróć':'Zakończ'}</button><button type="button" class="td-btn" data-ptdel>Usuń teczkę</button></span></div>
    <p class="pf-msg" id="ptMsg" role="status">${esc(ptMsgT)}</p><div class="pt-tresc">${tresc[ptM.tab]()}</div>`;
}
function ptRender(fokus){
  let sc=$('#ptScrim'), md=$('#ptModal'); ptOdloz=false;
  if(!ptM){ sc&&sc.remove(); md&&md.remove(); ptMsgT=''; document.body.classList.remove('tr-lock'); return; }
  const y=md?md.scrollTop:0, sx={}; if(md) md.querySelectorAll('.pt-t').forEach(s=>sx[s.dataset.tid]=s.querySelector('.pt-sc').scrollLeft);
  if(!md){ sc=document.createElement('div'); sc.id='ptScrim'; sc.className='tr-scrim'; document.body.appendChild(sc);
    md=document.createElement('div'); md.id='ptModal'; md.className='tr-modal tr-wide'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Teczka'); document.body.appendChild(md); }
  document.body.classList.add('tr-lock'); md.innerHTML=`<div class="tr-panel pt-panel">${ptModalHtml()}</div>`; md.scrollTop=y;
  md.querySelectorAll('.pt-t').forEach(s=>{ if(sx[s.dataset.tid]) s.querySelector('.pt-sc').scrollLeft=sx[s.dataset.tid]; });
  if(fokus){ const el=md.querySelector(`[data-ptc="${CSS.escape(fokus)}"]`); el&&el.focus(); }
}
function ptStrona(){ const l=$('#ptLista'); if(l) l.innerHTML=ptStronaHtml(); }
/* zmiana z chmury albo w plikach: nie przerysowuj pola, w którym ktoś właśnie pisze */
function ptOdswiez(){ ptStrona(); if(!ptM) return; if(ptM.id && !PT.some(t=>t.id===ptM.id)){ ptM=null; return ptRender(); }
  if(document.querySelector('#ptModal .armed')){ clearTimeout(ptOdswiez.t); ptOdswiez.t=setTimeout(ptOdswiez,4000); return; }   /* trwa potwierdzanie usunięcia — nie podmieniaj przycisku */
  const a=document.activeElement; if(!ptM.id || (a&&a.closest&&a.closest('#ptModal')&&/^(INPUT|TEXTAREA)$/.test(a.tagName))){ ptOdloz=!!ptM.id; return; } ptRender(); }
document.addEventListener('focusout', e=>{ if(ptOdloz && e.target.closest && e.target.closest('#ptModal')) setTimeout(()=>{ if(ptOdloz) ptOdswiez(); },400); });
function ptInfo(t){ ptMsgT=t; const m=$('#ptMsg'); if(m) m.textContent=t; }
function ptZamknij(){ ptWyslijWszystko(); ptM=null; ptRender(); ptStrona(); }

/* ——— tabele ——— */
const ptMiesci = t => JSON.stringify(t.w).length+JSON.stringify(t.kol).length<=ptLimit();
const PT_PELNA = 'Tabela jest pełna. Dodaj drugą i wpisuj dalej w niej.';
function ptNowaTabela(tk, wz){ const w=PT_WZORY[wz]; if(!w) return; const t=ptbNorm(uid('tb'),{tk, n:w[1], kol:w[2], w:[[],[],[]], o:Math.max(0,...ptTabele(tk).map(x=>x.o))+1}); PTB=[...PTB,t]; ptZmiana('B|'+t.id,true); return t; }
function ptWiersz(t, c=0){ const pr=[...t.w,t.kol.map(()=>'')]; if(!ptMiesci({...t,w:pr})) return ptInfo(PT_PELNA); t.w=pr; ptZmiana('B|'+t.id); ptRender(`${t.id}|${t.w.length-1}|${c}`); }
function ptCsv(t){ const q=v=>/[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v, a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff'+[t.kol,...t.w.filter(r=>r.some(Boolean))].map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download=t.n.replace(/[\\/:*?"<>|]+/g,'').trim().replace(/\s+/g,'_')+'.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),2000); }
/* drugie kliknięcie potwierdza usunięcie */
function ptPewne(b, txt){ if(b.dataset.pewne) return true; const s=b.textContent; b.dataset.pewne='1'; b.textContent=txt; b.classList.add('armed'); setTimeout(()=>{ if(b.isConnected){ delete b.dataset.pewne; b.textContent=s; b.classList.remove('armed'); } },3500); return false; }

document.addEventListener('click', e=>{
  const z=s=>e.target.closest&&e.target.closest(s); let b;
  if(z('[data-ptnowa]')){ ptM={id:'',tab:'dane'}; ptRender(); const f=$('#ptModal [name=n]'); f&&setTimeout(()=>f.focus(),30); return; }
  if(b=z('[data-ptotw]')){ ptM={id:b.dataset.ptotw,tab:'dane'}; return ptRender(); }
  if(!ptM) return;
  if(e.target.id==='ptScrim'||e.target.id==='ptModal'||z('[data-ptx]')) return ptZamknij();
  if(!z('#ptModal')) return;
  if(b=z('[data-pttab]')){ ptM.tab=b.dataset.pttab; ptMsgT=''; ptRender(); $('#ptModal').scrollTop=0; return; }
  if(b=z('[data-ptaddt]')){ const t=ptNowaTabela(ptM.id,b.dataset.ptaddt); return ptRender(t&&t.id+'|0|0'); }
  const tab=id=>PTB.find(t=>t.id===id);
  if(b=z('[data-ptaddw]')){ const t=tab(b.dataset.ptaddw); return t&&ptWiersz(t); }
  if(b=z('[data-ptaddk]')){ const t=tab(b.dataset.ptaddk); if(!t) return; if(t.kol.length>=20) return ptInfo('Tabela może mieć najwyżej 20 kolumn.'); t.kol.push(''); t.w.forEach(r=>r.push('')); ptZmiana('B|'+t.id); return ptRender(`${t.id}|h|${t.kol.length-1}`); }
  if(b=z('[data-ptdelk]')){ const [id,,c]=b.dataset.ptdelk.split('|'), t=tab(id); if(!t||t.kol.length<2) return; if(t.w.some(r=>r[+c].trim()) && !ptPewne(b,'Usuń?')) return; t.kol.splice(+c,1); t.w.forEach(r=>r.splice(+c,1)); ptZmiana('B|'+id); return ptRender(); }
  if(b=z('[data-ptdelw]')){ const [id,i]=b.dataset.ptdelw.split('|'), t=tab(id); if(!t||!t.w[+i]) return; if(t.w[+i].some(v=>v.trim()) && !ptPewne(b,'Usuń?')) return; t.w.splice(+i,1); ptZmiana('B|'+id); return ptRender(); }
  if(b=z('[data-ptcsv]')){ const t=tab(b.dataset.ptcsv); return t&&ptCsv(t); }
  if(b=z('[data-ptdelt]')){ if(!ptPewne(b,'Na pewno usunąć?')) return; const id=b.dataset.ptdelt; PTB=PTB.filter(t=>t.id!==id); clearTimeout(ptBrud.get('B|'+id)); ptBrud.delete('B|'+id); ptZapisz(); cloud(db=>db.collection('prTabele').doc(id).delete()); return ptRender(); }
  const T=PT.find(t=>t.id===ptM.id); if(!T) return;
  if(z('[data-ptarch]')){ T.arch=T.arch?0:1; ptZmiana('T|'+T.id,true); return ptZamknij(); }
  if(b=z('[data-ptdel]')){ if(!ptPewne(b,'Usunąć razem z tabelami i plikami?')) return; const id=T.id;
    ptTabele(id).forEach(t=>{ clearTimeout(ptBrud.get('B|'+t.id)); ptBrud.delete('B|'+t.id); cloud(db=>db.collection('prTabele').doc(t.id).delete()); });
    clearTimeout(ptBrud.get('T|'+id)); ptBrud.delete('T|'+id); ptPliki(id).forEach(pfUsun);
    PT=PT.filter(t=>t.id!==id); PTB=PTB.filter(t=>t.tk!==id); ptZapisz(); cloud(db=>db.collection('prTeczki').doc(id).delete()); return ptZamknij(); }
});
document.addEventListener('input', e=>{ const d=e.target.dataset; if(!d||!ptM) return;
  if(d.ptc){ const [id,r,c]=d.ptc.split('|'), t=PTB.find(x=>x.id===id); if(!t) return; const stare=r==='h'?t.kol[+c]:t.w[+r][+c];
    const ustaw=v=>{ if(r==='h') t.kol[+c]=v; else t.w[+r][+c]=v; }; ustaw(e.target.value); if(!ptMiesci(t)&&e.target.value.length>stare.length){ ustaw(stare); e.target.value=stare; return ptInfo(PT_PELNA); }
    ptZmiana('B|'+id); const f=e.target.closest('table').tFoot; if(f) f.innerHTML=ptStopka(t); return; }
  if(d.pttn){ const t=PTB.find(x=>x.id===d.pttn); if(t){ t.n=e.target.value||'Tabela'; ptZmiana('B|'+t.id); } return; }
  if('ptnota' in d){ const t=PT.find(x=>x.id===ptM.id); if(t){ t.nota=e.target.value; ptZmiana('T|'+t.id); } } });
document.addEventListener('change', e=>{ if(e.target.id==='ptPlik' && e.target.files.length && ptM){ pfDodaj(e.target.files, ptM.id); e.target.value=''; } });
document.addEventListener('submit', e=>{ const f=e.target; if(!f.matches||!f.matches('form.pt-f')) return; e.preventDefault();
  const n=f.n.value.trim(); if(!n) return f.n.focus(); const v={n, rok:f.rok.value, term:f.term.value}, st=PT.find(t=>t.id===ptM.id);
  const t=ptNorm(st?st.id:uid('tk'), st?{...st,...v}:{...v, o:Math.min(0,...PT.map(x=>x.o))-1}); PT=st?PT.map(x=>x.id===t.id?t:x):[...PT,t]; ptZmiana('T|'+t.id,true);
  if(!st) ptNowaTabela(t.id, f.wz.value); ptM={id:t.id, tab:'dane'}; ptStrona(); ptRender(); });
/* wklejenie z Excela / Arkuszy: komórki rozdzielone tabulatorami i wierszami */
document.addEventListener('paste', e=>{ const d=e.target.dataset; if(!d||!d.ptc||!e.clipboardData) return;
  const txt=e.clipboardData.getData('text/plain').replace(/\r/g,'').replace(/\n+$/,''); if(!/[\t\n]/.test(txt)) return; e.preventDefault();
  const [id,r0,c0]=d.ptc.split('|'), t=PTB.find(x=>x.id===id); if(!t) return; const M=txt.split('\n').map(l=>l.split('\t').map(v=>v.trim().slice(0,400)));
  const n=JSON.parse(JSON.stringify(t)), ile=Math.min(20, +c0+Math.max(...M.map(r=>r.length))); while(n.kol.length<ile){ n.kol.push(''); n.w.forEach(r=>r.push('')); }
  if(r0==='h') M.shift().forEach((v,j)=>{ if(+c0+j<ile) n.kol[+c0+j]=v.slice(0,60); });
  const od=r0==='h'?0:+r0; M.forEach((r,i)=>{ while(n.w.length<=od+i) n.w.push(n.kol.map(()=>'')); r.forEach((v,j)=>{ if(+c0+j<ile) n.w[od+i][+c0+j]=v; }); });
  if(!ptMiesci(n)) return ptInfo('Wklejone dane nie mieszczą się w jednej tabeli. Podziel je na dwie.');
  Object.assign(t,n); ptZmiana('B|'+id); ptRender(d.ptc); });
document.addEventListener('keydown', e=>{ if(!ptM) return; const d=e.target.dataset||{};
  if(e.key==='Enter' && d.ptc && !e.isComposing){ e.preventDefault(); const [id,r,c]=d.ptc.split('|'), t=PTB.find(x=>x.id===id), nx=r==='h'?0:+r+1; if(!t) return;
    if(nx>=t.w.length) return ptWiersz(t,+c); const el=document.querySelector(`#ptModal [data-ptc="${CSS.escape(`${id}|${nx}|${c}`)}"]`); el&&(el.focus(),el.select()); return; }
  if(e.key==='Escape'){ e.stopPropagation(); if(e.target.closest&&e.target.closest('#ptModal input,#ptModal textarea')) return e.target.blur(); ptZamknij(); } }, true);
document.addEventListener('toggle', e=>{ if(e.target.classList&&e.target.classList.contains('pt-arch')) store.set('ptArch',e.target.open?'1':'0'); }, true);
