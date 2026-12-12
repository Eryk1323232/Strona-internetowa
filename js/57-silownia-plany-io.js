/* ════════════════════════════════════════════════════════════════
   SIŁOWNIA → plany treningowe: EKSPORT i IMPORT
   Eksport (w okienku edycji planu): PDF (druk), .txt (czytelny, do poprawiania i ponownego wczytania), .json (pełna kopia).
   Import (przycisk pod kartami planów): plik .txt / .md / .csv / .json albo wklejony tekst → podgląd → nowy plan.
   Format tekstowy (luźny — rozpoznaje różne zapisy):
     Plan: Upper-Lower
     Dzień 1: Upper (siła)        ← też „## Upper”, „Poniedziałek – Push”, „Day A:”, linia zakończona „:”
     - Wyciskanie leżąc | 4 | 6-8 | 1        ← nazwa | serie | powtórzenia | RIR
     - Wiosłowanie 3x8-10 RIR 2               ← „serie x powtórzenia”, RIR / @RIR / „@2”
     1. Przysiad — 4 × 5                      ← numeracja, myślniki, × albo x
     Martwy ciąg;3;5;2                        ← CSV (średnik / przecinek / tabulator)
   ════════════════════════════════════════════════════════════════ */
const PLIO_PRZYKLAD = `Plan: Push Pull Legs (przykład)

Dzień 1: Push (klatka, barki, triceps)
- Wyciskanie sztangi leżąc | 4 | 6-8 | 1
- Wyciskanie hantli skos dodatni | 3 | 8-10 | 1
- Wyciskanie żołnierskie | 3 | 6-8 | 2
- Wznosy bokiem | 3 | 12-15 | 0
- Prostowanie ramion na wyciągu | 3 | 10-12 | 1

Dzień 2: Pull (plecy, biceps)
- Podciąganie nachwytem 4x6-8 RIR 1
- Wiosłowanie sztangą 3x8-10 RIR 1
- Ściąganie drążka do klatki 3x10-12 RIR 1
- Face pull 3x15 RIR 0
- Uginanie ramion ze sztangą 3x8-10 RIR 1

Dzień 3: Legs (nogi)
1. Przysiad ze sztangą — 4 × 5-6 @2
2. Martwy ciąg rumuński — 3 × 8 @2
3. Wypychanie na suwnicy — 3 × 10-12 @1
4. Uginanie nóg leżąc — 3 × 12 @1
5. Wspięcia na palce — 4 × 15 @0`;

/* ——— parser ——— */
function plioParsuj(txt){
  txt=String(txt||'').replace(/\r/g,'').trim(); if(!txt) return null;
  if(/^[\[{]/.test(txt)){ try{ const j=JSON.parse(txt), p=Array.isArray(j)?j[0]:(j.plan||j); if(p&&Array.isArray(p.days)) return {n:String(p.n||p.name||'Wczytany plan'), days:p.days.map(d=>({n:String(d.n||d.name||'Dzień'), tag:String(d.tag||''), ex:(d.ex||d.exercises||[]).map(e=>Array.isArray(e)?{n:String(e[0]||''), s:String(e[1]??''), r:String(e[2]??''), rir:String(e[3]??'')}:{n:String(e.n||e.name||''), s:String(e.s??e.sets??''), r:String(e.r??e.reps??''), rir:String(e.rir??'')}).filter(e=>e.n)}))}; }catch(e){} }
  const P={n:'', days:[]}; let dz=null, kolMapa=null;
  const nowyDzien=(n,tag='')=>{ n=n.trim(); tag=tag.trim();
    const tm=/^(.*?)\s*\((.+)\)\s*$/.exec(n); if(tm){ n=tm[1]; tag=tag||tm[2]; }
    const dm=/^(?:dzień|dzien|day|trening|sesja)\s*[\wąćęłńóśźż]*\s*[:\-–—]\s*(.+)$/i.exec(n); if(dm) n=dm[1].trim();
    const sm=/^(.+?)\s+[-–—]\s+(.+)$/.exec(n); if(sm && !tag){ n=sm[1]; tag=sm[2]; }
    dz={n:n||('Dzień '+(P.days.length+1)), tag, ex:[]}; kolMapa=null; P.days.push(dz); };
  /* linia → komórki tabeli (|, ;, tabulator; tabela Markdown z | na brzegach) */
  const komorki = l => { const t=l.replace(/^\|/,'').replace(/\|$/,''); const k=t.split(/\s*[|;\t]\s*/).map(x=>x.trim()); return k.length>=2?k:null; };
  const czyNaglowekTabeli = k => k && k.some(x=>/^(ćwiczenie|cwiczenie|exercise|nazwa)$/i.test(x)) && !k.some(x=>/^\d/.test(x));
  const mapaZNaglowka = k => { const m={}; k.forEach((x,i)=>{ x=x.toLowerCase();
    if(/^(#|lp\.?|nr)$/.test(x)) m.lp=i; else if(/ćwicz|cwicz|exerc|nazwa/.test(x)) m.n=i; else if(/^seri|^sets?$/.test(x)) m.s=i;
    else if(/powt|reps?|zakres/.test(x)) m.r=i; else if(/rir|rpe/.test(x)) m.rir=i; }); return m.n!=null?m:null; };
  /* czy linia to ćwiczenie z parametrami (a nie nagłówek) */
  const czyDane = l => { const k=komorki(l); if(k) return czyNaglowekTabeli(k) || /\d|max/i.test(k.slice(1).join(' '));
    return /\d+\s*[x×]\s*(\d|max)/i.test(l) || /(?:rir|@)\s*:?\s*\d/i.test(l) || (l.split(',').length>=3 && /^\s*\d/.test(l.split(',')[1]||'')); };
  const czyMeta = l => /^\d+\s*(dni|dzień|dzien|treningi?|razy|x\s*w\s*tygodniu|tyg)/i.test(l) || /^(poziom|cel|czas|częstotliwość|uwagi?)\s*:/i.test(l);
  const linie=txt.split('\n').map(x=>x.replace(/\*\*/g,'').trim());
  const nastepna = i => { for(let j=i+1;j<linie.length;j++){ const x=linie[j]; if(x && !/^[-=_*|:\s]{3,}$/.test(x)) return x; } return ''; };
  for(let i=0;i<linie.length;i++){
    let l=linie[i]; if(!l || /^[-=_*|:\s]{3,}$/.test(l)) continue;   /* puste, linie oddzielające, separator tabeli Markdown */
    let m;
    if((m=/^(?:plan|nazwa planu|program)\s*[:\-–]\s*(.+)$/i.exec(l))){ P.n=m[1].trim(); continue; }
    if(czyMeta(l)) continue;
    const k=komorki(l);
    if(czyNaglowekTabeli(k)){ kolMapa=mapaZNaglowka(k); if(!dz) nowyDzien('Dzień 1'); kolMapa=mapaZNaglowka(k); continue; }
    if(!czyDane(l)){
      const h=l.replace(/^#{1,4}\s*/,'').replace(/:$/,'').trim(), nx=nastepna(i);
      /* nazwa planu: pierwszy nagłówek, po którym nie ma od razu ćwiczeń */
      if(!P.n && !P.days.length && (/^#\s/.test(l) || (nx && !czyDane(nx)))){ P.n=h; continue; }
      /* nagłówek dnia: „Dzień…”, „## …”, „…:”, dzień tygodnia albo linia, po której zaczynają się ćwiczenia */
      if(/^#{1,4}\s/.test(l) || /:$/.test(l) || /^(dzień|dzien|day|trening|sesja)\b/i.test(l) || /^(poniedziałek|wtorek|środa|czwartek|piątek|sobota|niedziela)\b/i.test(l) || !dz || (nx && czyDane(nx) && !czyDane(l) && dz.ex.length)){ nowyDzien(h); continue; }
    }
    /* ćwiczenie */
    let n='', s='', r='', rir='';
    if(k){ let c=k;
      if(kolMapa){ n=c[kolMapa.n]||''; s=kolMapa.s!=null?c[kolMapa.s]||'':''; r=kolMapa.r!=null?c[kolMapa.r]||'':''; rir=kolMapa.rir!=null?c[kolMapa.rir]||'':''; }
      else { if(/^\d+[.)]?$/.test(c[0]) && c.length>=3 && !/^\d/.test(c[1])) c=c.slice(1);   /* kolumna „#” z numerem */
        [n,s,r,rir]=[c[0],c[1]||'',c[2]||'',c[3]||'']; } }
    else if(l.split(',').length>=3 && /^\s*\d/.test(l.split(',')[1])){ const c=l.split(',').map(x=>x.trim()); [n,s,r,rir]=[c[0],c[1],c[2],c[3]||'']; }
    else { l=l.replace(/^(?:[-•*·]|\d+[.)])\s*/,'');
      m=/^(.*?)[\s—–:-]*(\d+)\s*[x×]\s*(\d+(?:\s*[-–]\s*\d+)?|max)(?:\s*(?:@\s*rir|rir|@)\s*:?\s*(\d+(?:[-–]\d+)?))?\s*$/i.exec(l);
      if(m){ n=m[1]; s=m[2]; r=m[3]; rir=m[4]||''; }
      else { n=l; const rm=/(?:@\s*rir|rir|@)\s*:?\s*(\d+)/i.exec(l); if(rm){ rir=rm[1]; n=l.slice(0,rm.index); } } }
    n=n.replace(/^(?:[-•*·]|\d+[.)])\s+/,'').replace(/[\s—–:-]+$/,'').trim();
    s=String(s).replace(/\D/g,''); r=String(r).replace(/\s/g,'').replace(/–/g,'-'); if(/^max$/i.test(r)) r='MAX'; rir=String(rir).replace(/[^\d-]/g,'');
    if(!n) continue;
    if(!dz) nowyDzien('Dzień 1');
    dz.ex.push({n:n.slice(0,80), s, r, rir});
  }
  P.days=P.days.filter(d=>d.ex.length);
  if(!P.days.length) return null;
  if(!P.n) P.n='Wczytany plan';
  return P;
}
function plioDodaj(P){
  const p=plNorm(uid('p'),{n:P.n.slice(0,60), o:Math.max(-1,...PL.map(x=>x.o))+1, days:P.days.map(d=>({id:uid('d'), n:d.n.slice(0,40), tag:d.tag.slice(0,40), ex:d.ex.map(e=>({id:uid('e'), ...e}))}))});
  PL=[...PL,p]; savePlans(); planRefresh(); plPush(p); return p;
}

/* ——— eksport ——— */
const plioTxt = p => `Plan: ${p.n}\n`+p.days.map((d,i)=>`\nDzień ${i+1}: ${d.n}${d.tag?` (${d.tag})`:''}\n`+d.ex.map(e=>`- ${e.n} | ${e.s} | ${e.r} | ${e.rir}`).join('\n')).join('\n')+'\n';
function plioPobierz(nazwa, tresc, typ){ const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([tresc],{type:typ})); a.download=nazwa; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500); }
const plioPlik = p => (p.n||'plan').replace(/[\\/:*?"<>|]+/g,'').replace(/\s+/g,'_').slice(0,50);
function plioPdf(p){
  const dni=p.days.map(d=>`<section><h2>${esc(d.n)}${d.tag?` <small>${esc(d.tag)}</small>`:''}</h2><table><thead><tr><th>#</th><th>Ćwiczenie</th><th>Serie</th><th>Powt.</th><th>RIR</th></tr></thead><tbody>
    ${d.ex.map((e,i)=>`<tr><td>${i+1}</td><td>${esc(e.n)}</td><td>${esc(e.s)}</td><td>${esc(e.r)}</td><td>${esc(e.rir)}</td></tr>`).join('')}</tbody></table></section>`).join('');
  pdfDrukuj(`<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><title>${esc(p.n)}</title><style>
    @page{size:A4;margin:16mm} body{font:11pt/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#111}
    h1{font-size:22pt;margin:0 0 4px} .meta{color:#666;margin:0 0 18px} section{break-inside:avoid;margin:0 0 18px}
    h2{font-size:14pt;margin:0 0 6px} h2 small{font-weight:400;color:#666;font-size:11pt}
    table{width:100%;border-collapse:collapse} th,td{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left} th{font-size:9pt;text-transform:uppercase;letter-spacing:.05em;color:#555}
    td:first-child,th:first-child{width:24px;color:#888} td:nth-child(n+3),th:nth-child(n+3){width:64px;text-align:center}</style></head>
    <body><h1>${esc(p.n)}</h1><p class="meta">${plCnt(p.days.length,'dzień','dni','dni')} · ${plCnt(p.days.reduce((a,d)=>a+d.ex.length,0),'ćwiczenie','ćwiczenia','ćwiczeń')} · ${dPL(todayISO())}</p>${dni}</body></html>`, p.n);
}

/* ——— okienko importu ——— */
let plioP=null;
function plioOkno(otw){
  let sc=$('#plioScrim'), md=$('#plioModal');
  if(!otw){ sc&&sc.remove(); md&&md.remove(); plioP=null; if(!$('#trModal')) document.body.classList.remove('tr-lock'); return; }
  if(!md){ sc=document.createElement('div'); sc.id='plioScrim'; sc.className='tr-scrim'; document.body.appendChild(sc);
    md=document.createElement('div'); md.id='plioModal'; md.className='tr-modal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-label','Import planu'); document.body.appendChild(md); }
  document.body.classList.add('tr-lock'); md.innerHTML=`<div class="tr-panel plio">${plioHtml()}</div>`;
}
function plioHtml(){
  const P=plioP;
  return `<div class="tr-top"><div><span class="label">Plany treningowe</span><h2>Import planu</h2></div><button type="button" class="tr-x" data-plio="x" aria-label="Zamknij">✕</button></div>
    <div class="plio-src"><label class="plio-plik"><input type="file" accept=".txt,.md,.csv,.json,text/plain,application/json" data-plio="plik" hidden>📄 Wybierz plik (.txt, .md, .csv, .json)</label>
      <button type="button" class="td-btn" data-plio="przyklad">Wstaw przykładowy plan</button><button type="button" class="td-btn" data-plio="wzor">Pobierz wzór .txt</button></div>
    <textarea class="plio-txt" placeholder="…albo wklej tu plan, np.:&#10;Plan: Mój plan&#10;Dzień 1: Push&#10;- Wyciskanie leżąc 4x6-8 RIR 1&#10;- Wznosy bokiem 3x12-15" spellcheck="false">${esc(P?P.zrodlo:'')}</textarea>
    <div class="plio-pod">${!P?'<p class="gr-hint">Strona rozpozna dni („Dzień 1: …”, „## Push”, „Poniedziałek – …”) i ćwiczenia w zapisie „4x6-8 RIR 1”, „4 × 6-8 @1”, „nazwa | 4 | 6-8 | 1” albo CSV.</p>'
      : !P.plan?'<p class="tr-err">Nie znalazłem w tym tekście żadnych ćwiczeń. Sprawdź format albo wstaw przykład.</p>'
      : `<label class="wz-f plio-nazwa"><span class="label">Nazwa planu</span><input data-plio="nazwa" value="${esc(P.plan.n)}" maxlength="60"></label>
        <div class="plio-dni">${P.plan.days.map(d=>`<div class="plio-d"><b>${esc(d.n)}${d.tag?` <small>${esc(d.tag)}</small>`:''}</b><ol>${d.ex.map(e=>`<li><span>${esc(e.n)}</span><em>${[e.s&&e.r?`${esc(e.s)} × ${esc(e.r)}`:esc(e.s||e.r), e.rir!==''?'RIR '+esc(e.rir):''].filter(Boolean).join(' · ')}</em></li>`).join('')}</ol></div>`).join('')}</div>`}</div>
    <div class="wzo-bot"><span class="wz-prev">${P&&P.plan?`${plCnt(P.plan.days.length,'dzień','dni','dni')} · ${plCnt(P.plan.days.reduce((a,d)=>a+d.ex.length,0),'ćwiczenie','ćwiczenia','ćwiczeń')}`:''}</span>
      <button type="button" class="wz-add" data-plio="ok"${P&&P.plan?'':' disabled'}>Dodaj plan</button></div>`;
}
function plioZTekstu(t, zachowajFokus){ plioP={zrodlo:t, plan:t.trim()?plioParsuj(t):null}; if(!t.trim()) plioP=null;
  const md=$('#plioModal'); if(!md) return; const ta=md.querySelector('.plio-txt'), pos=ta?ta.selectionStart:0;
  const tmp=document.createElement('div'); tmp.innerHTML=plioHtml();
  md.querySelector('.plio-pod').replaceWith(tmp.querySelector('.plio-pod')); md.querySelector('.wzo-bot').replaceWith(tmp.querySelector('.wzo-bot'));
  if(!zachowajFokus && ta){ ta.value=t; } }
document.addEventListener('click', e=>{
  if(e.target.closest&&e.target.closest('[data-plioopen]')) return plioOkno(true);
  const ex=e.target.closest&&e.target.closest('[data-plioexp]'); if(ex){ const p=PL.find(x=>x.id===ex.dataset.pid); if(!p) return; const k=ex.dataset.plioexp;
    if(k==='pdf') return plioPdf(p);
    if(k==='txt') return plioPobierz(plioPlik(p)+'.txt', plioTxt(p), 'text/plain;charset=utf-8');
    if(k==='json') return plioPobierz(plioPlik(p)+'.json', JSON.stringify({n:p.n, days:p.days.map(d=>({n:d.n, tag:d.tag, ex:d.ex.map(({n,s,r,rir})=>({n,s,r,rir}))}))},null,2), 'application/json'); }
  if(e.target.id==='plioScrim'||e.target.id==='plioModal') return plioOkno(false);
  const b=e.target.closest&&e.target.closest('#plioModal [data-plio]'); if(!b) return; const a=b.dataset.plio;
  if(a==='x') return plioOkno(false);
  if(a==='przyklad') return plioZTekstu(PLIO_PRZYKLAD);
  if(a==='wzor') return plioPobierz('wzor_planu.txt', PLIO_PRZYKLAD+'\n', 'text/plain;charset=utf-8');
  if(a==='ok' && plioP&&plioP.plan){ const p=plioDodaj(plioP.plan); plioOkno(false); if(typeof trM!=='undefined'){ trM={mode:'pedit', pid:p.id}; trRender(); } }
});
document.addEventListener('input', e=>{ const t=e.target; if(!t.closest||!t.closest('#plioModal')) return;
  if(t.matches('.plio-txt')) plioZTekstu(t.value, true);
  if(t.dataset.plio==='nazwa' && plioP&&plioP.plan) plioP.plan.n=t.value.trim()||'Wczytany plan'; });
document.addEventListener('change', e=>{ const t=e.target; if(!t.matches||!t.matches('#plioModal [data-plio="plik"]')||!t.files[0]) return;
  const f=t.files[0]; if(f.size>1e6){ alert('Plik jest za duży (max 1 MB).'); return; }
  f.text().then(x=>{ plioZTekstu(x); if(plioP&&plioP.plan&&plioP.plan.n==='Wczytany plan') plioP.plan.n=f.name.replace(/\.[^.]+$/,''), plioZTekstu(x); }); });
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && $('#plioModal')){ e.preventDefault(); plioOkno(false); } });
