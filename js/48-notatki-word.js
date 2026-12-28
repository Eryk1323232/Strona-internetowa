/* ════════════════════════════════════════════════════════════════
   NOTATKI — „Word”: dodatkowe polecenia edytora (rysunek: js/63-notatki-rysunek.js)
   ntExecWord(cmd,val) — wołane z ntExec (js/06-notatki.js); zwraca true, gdy obsłużyło polecenie:
     indent / outdent  — poziomy listy (podpunkty; Tab / Shift+Tab), własna implementacja na <li>
     num               — numeracja wielopoziomowa 1. → 1.1. → 1.1.1. (klasa nt-num na liście głównej)
     color / hlc / size — kolor tekstu, zakreślenie, rozmiar (span style; czyści je ntStyl w js/06)
     justify*, subscript, superscript — wyrównanie i indeksy
     trow / tcol / trowx / tcolx — wiersze i kolumny tabeli
   ════════════════════════════════════════════════════════════════ */
const ntListaKorzen = L => { let k=L; while(k.parentElement && k.parentElement.closest('ul,ol') && ntRich().contains(k.parentElement.closest('ul,ol'))) k=k.parentElement.closest('ul,ol'); return k; };
function ntKursorZachowaj(fn){ const s=getSelection(), a=s.rangeCount?[s.anchorNode,s.anchorOffset,s.focusNode,s.focusOffset]:null; fn();
  if(a){ try{ s.setBaseAndExtent(a[0],a[1],a[2],a[3]); }catch(e){} } }
/* Rozmiar w punktach jak w Wordzie: execCommand(fontSize,7) tylko ZNAKUJE tekst (xxx-large), tu zamieniamy znacznik na font-size:Npt
   (także dla tekstu pisanego dalej po wybraniu rozmiaru bez zaznaczenia — woła to ntSave przy pisaniu) */
let ntPt=12;
function ntPtFix(){
  const r=ntRich(); if(!r) return;
  const zn=[...r.querySelectorAll('font[size="7"],span[style*="font-size"]')].filter(el=>el.tagName==='FONT'||/xxx-large|(^|[^\d.])48px/.test(el.getAttribute('style')||''));   /* Chrome: <font size=7> / xxx-large, Firefox: czasem 48px */ if(!zn.length) return;
  ntKursorZachowaj(()=>zn.forEach(el=>{
    let sp=el; if(el.tagName==='FONT'){ sp=document.createElement('span'); while(el.firstChild) sp.appendChild(el.firstChild); el.replaceWith(sp); }
    sp.style.fontSize=ntPt+'pt'; sp.removeAttribute('size');
    sp.querySelectorAll('[style*="font-size"]').forEach(x=>{ x.style.fontSize=''; if(x.tagName==='SPAN'&&!x.getAttribute('style')) x.replaceWith(...x.childNodes); }); }));
}
function ntLiPoziom(d){
  const li=ntClosest('li'); if(!li) return false; const L=li.parentElement;
  ntKursorZachowaj(()=>{
    if(d>0){ const pop=li.previousElementSibling; if(!pop) return;   /* pierwszy punkt nie ma pod kogo wejść */
      let sub=pop.lastElementChild; if(!sub || !/^(UL|OL)$/.test(sub.tagName)){ sub=document.createElement(L.tagName); if(L.classList.contains('nt-ck')) sub.className='nt-ck'; pop.appendChild(sub); }
      sub.appendChild(li); }
    else { const rodzic=L.parentElement; if(!rodzic || rodzic.tagName!=='LI') return;   /* już poziom główny */
      const dalsze=[]; let n=li.nextElementSibling; while(n){ dalsze.push(n); n=n.nextElementSibling; }
      if(dalsze.length){ let sub=[...li.children].find(c=>/^(UL|OL)$/.test(c.tagName)); if(!sub){ sub=document.createElement(L.tagName); sub.className=L.className; li.appendChild(sub); } dalsze.forEach(x=>sub.appendChild(x)); }
      rodzic.after(li); if(!L.children.length) L.remove(); } });
  return true;
}
/* „Strona obok”: cała notatka trafia na lewą stronę, obok powstaje pusta prawa (w wydruku to kolejna strona);
   kursor w stronach + przycisk = scal wszystko z powrotem; kursor poza nimi, gdy już są — dodaje kolejną stronę obok */
function ntKolumny(){
  const r=ntRich(), kol=ntClosest('table.nt-kol'), pusty=()=>{ const d=document.createElement('div'); d.innerHTML='<br>'; return d; },
    kursor=el=>{ const rg=document.createRange(); rg.selectNodeContents(el); rg.collapse(false); const s=getSelection(); s.removeAllRanges(); s.addRange(rg); };
  if(kol){
    const out=document.createDocumentFragment();
    kol.querySelectorAll(':scope>tbody>tr>td').forEach(c=>{ if(!c.textContent.trim() && !c.querySelector('img,li,table')) return;
      if([...c.children].some(x=>/^(DIV|P|UL|OL|H1|H2|H3|BLOCKQUOTE|PRE|TABLE)$/.test(x.tagName))) [...c.childNodes].forEach(n=>out.appendChild(n));
      else { const d=document.createElement('div'); [...c.childNodes].forEach(n=>d.appendChild(n)); out.appendChild(d); } });
    if(!out.childNodes.length) out.appendChild(pusty());
    const last=out.lastChild; kol.replaceWith(out); if(last&&last.nodeType===1) kursor(last); return true; }
  if(ntClosest('td,th')) return true;   /* zwykła tabela — bez zagnieżdżania */
  const ist=r.querySelector(':scope > table.nt-kol');
  if(ist){ const td=document.createElement('td'); td.appendChild(pusty()); ist.querySelector(':scope>tbody>tr').appendChild(td); kursor(td); return true; }
  const t=document.createElement('table'); t.className='nt-tbl nt-kol'; t.innerHTML='<tbody><tr><td></td><td></td></tr></tbody>';
  const [l,p]=t.querySelectorAll('td'); [...r.childNodes].forEach(n=>l.appendChild(n)); if(!l.childNodes.length) l.appendChild(pusty()); p.appendChild(pusty());
  r.appendChild(t); kursor(p); return true;
}
function ntTabela(cmd){
  const td=ntClosest('td,th'); if(!td) return true; const tr=td.parentElement, tb=tr.parentElement, i=[...tr.children].indexOf(td);
  if(cmd==='trow'){ const n=tr.cloneNode(true); [...n.children].forEach(c=>c.innerHTML='<br>'); tr.after(n); }
  else if(cmd==='tcol'){ [...tb.children].forEach(r=>{ const c=document.createElement(r.children[i]?r.children[i].tagName:'td'); c.innerHTML='<br>'; (r.children[i]||r.lastElementChild).after(c); }); }
  else if(cmd==='trowx'){ const t=td.closest('table'); if(tb.children.length<=1) t.remove(); else { const cel=(tr.nextElementSibling||tr.previousElementSibling).children[i]; tr.remove(); if(cel){ const s=getSelection(); s.selectAllChildren(cel); s.collapseToEnd(); } } }
  else if(cmd==='tcolx'){ const t=td.closest('table'); if(tr.children.length<=1) t.remove(); else { const cel=tr.children[i+1]||tr.children[i-1]; [...tb.children].forEach(r=>{ r.children[i]&&r.children[i].remove(); }); if(cel){ const s=getSelection(); s.selectAllChildren(cel); s.collapseToEnd(); } } }
  return true;
}
function ntExecWord(cmd, val){
  if(cmd==='cols') return ntKolumny();
  if(cmd==='eq'){ if(typeof ntEqOtworz==='function') ntEqOtworz(); return true; }
  if(cmd==='table'){ if(!val){ ntTabWybor(); return true; }
    const [w,k]=String(val).split('x').map(Number), row='<tr>'+'<td><br></td>'.repeat(k)+'</tr>';
    document.execCommand('insertHTML', false, `<table class="nt-tbl" data-nowa="1"><tbody>${row.repeat(w)}</tbody></table><div><br></div>`);
    const t=ntRich().querySelector('table[data-nowa]'); if(t){ t.removeAttribute('data-nowa'); const rg=document.createRange(); rg.selectNodeContents(t.querySelector('td')); rg.collapse(true); const sl=getSelection(); sl.removeAllRanges(); sl.addRange(rg); }
    return true; }
  if(cmd==='indent') return ntLiPoziom(1) || true;
  if(cmd==='outdent') return ntLiPoziom(-1) || true;
  if(cmd==='num'){ let ol=ntClosest('ol'); if(!ol){ ntExec('insertOrderedList'); ol=ntClosest('ol'); if(!ol) return true; } ntListaKorzen(ol).classList.toggle('nt-num'); return true; }
  if(cmd==='color'||cmd==='hlc'||cmd==='size'){ document.execCommand('styleWithCSS', false, true);
    if(cmd==='hlc') document.execCommand('hiliteColor', false, val);
    else if(cmd==='size'){ ntPt=+val||12; document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, 7); ntPtFix(); }
    else if(val==='auto'){ document.execCommand('foreColor', false, '#010203');   /* znacznik → zdejmujemy kolor */
      ntRich().querySelectorAll('span,font').forEach(e=>{ const c=e.style.color.replace(/\s/g,''); if(c==='rgb(1,2,3)'||e.getAttribute('color')==='#010203'){ e.style.color=''; e.removeAttribute('color'); if(!e.getAttribute('style')&&!e.attributes.length) e.replaceWith(...e.childNodes); else if(!e.getAttribute('style')) e.removeAttribute('style'); } }); }
    else document.execCommand('foreColor', false, val);
    document.execCommand('styleWithCSS', false, false); return true; }
  if(/^justify/.test(cmd)){ document.execCommand('styleWithCSS', false, true); document.execCommand(cmd); document.execCommand('styleWithCSS', false, false); return true; }
  if(/^t(row|col)x?$/.test(cmd)) return ntTabela(cmd);
  return false;
}

/* „Strona obok”: kliknięcie w puste miejsce połowy ustawia kursor na końcu jej tekstu */
document.addEventListener('mousedown', e=>{
  let td=e.target&&e.target.closest&&e.target.closest('#ntRich td');
  if(e.target&&(e.target.id==='ntRich'||(e.target.classList&&e.target.classList.contains('nt-paper')))){   /* kliknięcie pod podziałem → najbliższa połowa, nie osobny akapit pod spodem */
    const t=(ntRich()||document).querySelector(':scope > table.nt-kol'); if(!t||e.clientY<t.getBoundingClientRect().bottom) return;
    td=[...t.querySelectorAll(':scope>tbody>tr>td')].find(c=>{ const b=c.getBoundingClientRect(); return e.clientX<=b.right; })||t.querySelector(':scope>tbody>tr>td:last-child'); }
  else if(!td||!td.closest('table').classList.contains('nt-kol')||e.target!==td) return;
  if(!td) return;
  e.preventDefault(); let k=td.lastElementChild; if(!k){ k=document.createElement('div'); k.innerHTML='<br>'; td.appendChild(k); }
  const rg=document.createRange(); rg.selectNodeContents(k); rg.collapse(false); const s=getSelection(); s.removeAllRanges(); s.addRange(rg); ntRich().focus();
});

/* Tabela jak w Wordzie: siatka do wybrania liczby wierszy i kolumn (najedź, kliknij) */
function ntTabWybor(){
  const st=document.querySelector('.nt-tabsel'); if(st){ st.remove(); return; }
  const b=document.querySelector('[data-ntcmd="table"]'); if(!b) return;
  const W=8, K=10, p=document.createElement('div'); p.className='nt-tabsel';
  p.innerHTML=`<div class="nt-tsg">${Array.from({length:W*K},(_,i)=>`<i data-w="${Math.floor(i/K)+1}" data-k="${i%K+1}"></i>`).join('')}</div><p>Wstaw tabelę</p>`;
  document.body.appendChild(p); const R=b.getBoundingClientRect();
  p.style.left=Math.max(8,Math.min(R.left, innerWidth-p.offsetWidth-8))+'px'; p.style.top=(R.bottom+6)+'px';
  const pod=(w,k)=>{ p.querySelectorAll('i').forEach(c=>c.classList.toggle('on', +c.dataset.w<=w && +c.dataset.k<=k)); p.querySelector('p').textContent=w&&k?`Tabela ${w} × ${k}`:'Wstaw tabelę'; };
  p.addEventListener('mouseover', e=>{ const c=e.target.closest('i'); if(c) pod(+c.dataset.w,+c.dataset.k); });
  p.addEventListener('mousedown', e=>e.preventDefault());
  p.addEventListener('click', e=>{ const c=e.target.closest('i'); if(!c) return; p.remove(); ntExec('table', c.dataset.w+'x'+c.dataset.k); });
  setTimeout(()=>{ const z=e=>{ if(!e.target.closest('.nt-tabsel,[data-ntcmd="table"]')){ p.remove(); document.removeEventListener('mousedown',z); } }; document.addEventListener('mousedown',z); },0);
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ const p=document.querySelector('.nt-tabsel'); if(p) p.remove(); } });
