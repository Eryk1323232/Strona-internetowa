/* ════════════════════════════════════════════════════════════════
   MOTYWY I TŁO (Ustawienia → Wygląd)
   • Kolor: MT_KOLORY — z odcienia (h) i nasycenia (s) liczona jest cała paleta, osobno jasna i ciemna.
     „Lawenda” to wygląd podstawowy z css/23 (nic nie nadpisuje). cz:1 = czarne tło w trybie ciemnym (ekrany AMOLED).
     Nowy motyw = jeden wiersz w MT_KOLORY; akcenty mają mieć kontrast min. 4,5 do białego (jasny) i czarnego (ciemny).
   • Tło: gotowe gradienty i wzory (MT_TLA), własny gradient albo zdjęcie. Style tła: css/50-motywy.css.
   Zapis tylko w tej przeglądarce (telefon i komputer mogą wyglądać inaczej): store 'motywKolor', 'motywTlo';
   zdjęcie w pamięci 'pracownia-tlo'. Gotowy CSS trzyma store 'mtCss' — skrypt w <head> wstawia go przed
   narysowaniem strony, żeby nie mignęły stare kolory.
   ════════════════════════════════════════════════════════════════ */
const MT_KOLORY = {
  lawenda:{n:'Lawenda', a:'#5B5BD6', h:237},
  ocean:{n:'Ocean', h:212, s:1, a:'#1F6FC4', d:'#74B4F5'},
  turkus:{n:'Turkus', h:184, s:.9, a:'#0B7A80', d:'#58CDD0'},
  las:{n:'Las', h:146, s:.7, a:'#2B7D4B', d:'#74CF97'},
  bursztyn:{n:'Bursztyn', h:38, s:1, a:'#97620B', d:'#F0B752'},
  zachod:{n:'Zachód', h:16, s:1, a:'#BE4A22', d:'#FF9A73'},
  malina:{n:'Malina', h:338, s:1, a:'#B9326B', d:'#F58BB4'},
  grafit:{n:'Grafit', h:225, s:.12, a:'#3F4654', d:'#C9CFDB', cz:1}
};
const mtMesh = (p,a,b,c) => `radial-gradient(at 15% 12%,${a} 0,transparent 55%),radial-gradient(at 88% 18%,${b} 0,transparent 52%),radial-gradient(at 55% 95%,${c} 0,transparent 60%),linear-gradient(${p},${p})`;
const MT_TLA = {
  zorza:['Zorza', mtMesh('#8FA8F5','#7EE8C9','#B79CF7','#6FC3F5')],
  zachod:['Zachód słońca', 'linear-gradient(165deg,#5B4B9A 0%,#C9638F 45%,#F59A6B 75%,#FBD08A 100%)'],
  laguna:['Laguna', mtMesh('#5DB7D6','#A6F0E0','#4C84D9','#7FE0C8')],
  brzoskwinia:['Brzoskwinia', mtMesh('#FBC7B0','#FFE3B8','#F7A6B9','#FAD3C6')],
  las:['Las o świcie', 'linear-gradient(170deg,#DCE9C9 0%,#8FBF9A 45%,#3E7D6B 100%)'],
  noc:['Nocne niebo', mtMesh('#141B3C','#33307A','#1C4D74','#4A2466')],
  neon:['Neon', mtMesh('#4B2BB5','#FF5FA8','#2FC6F0','#8A3FF0')],
  beton:['Beton', mtMesh('#AEB4BC','#D5D9DE','#8F97A1','#C3C8CE')],
  milimetrowy:['Papier milimetrowy', 'linear-gradient(var(--mt-kr) 1px,transparent 1px) 0 0/100px 100px,linear-gradient(90deg,var(--mt-kr) 1px,transparent 1px) 0 0/100px 100px,linear-gradient(var(--mt-kr2) 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,var(--mt-kr2) 1px,transparent 1px) 0 0/20px 20px,linear-gradient(var(--bg),var(--bg))'],
  kropki:['Kropki', 'radial-gradient(var(--mt-kr) 1.6px,transparent 2px) 0 0/22px 22px,linear-gradient(var(--bg),var(--bg))']
};
const MT_PRZEZR = {1:[90,'Mało'], 2:[78,'Średnio'], 3:[64,'Mocno']};   /* krycie paneli w % (im mniej, tym lepiej widać tło) */
const MT_ROZM = {0:'Bez', 8:'Lekkie', 22:'Mocne'};
const MT_CACHE='pracownia-tlo', MT_KLUCZ='./__tlo';
let mtFoto='';      /* adres obrazka w pamięci tej karty */
const mtKolor = () => { const k=store.get('motywKolor','lawenda'); return MT_KOLORY[k]?k:'lawenda'; };
function mtTlo(){ let v={}; try{ v=JSON.parse(store.get('motywTlo','{}'))||{}; }catch(e){}
  const hex=x=>/^#[0-9a-f]{6}$/i.test(x||''), k=Array.isArray(v.k)?v.k:[];
  return {typ:MT_TLA[v.typ]||v.typ==='wlasny'||v.typ==='foto'?v.typ:'', k:['#6EC3EA','#8E7BEF','#F7A6B9'].map((d,i)=>hex(k[i])?k[i]:d), kat:Math.max(0,Math.min(360,Math.round(+v.kat)||(v.kat===0?0:135))),
    w:MT_PRZEZR[v.w]?+v.w:2, r:v.r in MT_ROZM?+v.r:0}; }
const mtWlasny = t => `linear-gradient(${t.kat}deg,${t.k.join(',')})`;

/* paleta z odcienia: te same jasności co w wyglądzie podstawowym */
function mtPaleta(M, ciemny){
  const c=(s,l,dh=0)=>`hsl(${(M.h+dh+360)%360} ${Math.round(s*M.s)}% ${l}%)`, h=M.h;
  if(!ciemny) return `--page-bg:linear-gradient(160deg,${c(75,93.5)} 0%,${c(78,96)} 45%,${c(66,91,10)} 100%);--bg:${c(38,96.8)};--ink:${c(26,14)};--muted:${c(11,47)};--line:${c(26,91)};--line-soft:${c(26,94.5)};--soft:${c(34,95.6)};--accent:${M.a};--accent-ink:#fff;--band:${c(85,95.5)};--band-2:${c(72,95.5,40)};background-color:${c(75,94)}`;
  const z=M.cz;
  return `--page-bg:${z?'linear-gradient(#000,#000)':`linear-gradient(160deg,${c(28,7.5)} 0%,${c(30,12.5)} 50%,${c(33,9.5)} 100%)`};--shell:${z?'rgba(18,18,20,.8)':`hsl(${h} ${Math.round(24*M.s)}% 14.5% / .72)`};--bg:${z?'#000':c(26,10.3)};--surface:${z?'#121316':c(24,14.5)};--ink:${c(38,95)};--muted:${c(15,64)};--line:${z?'#2A2C32':c(21,21.5)};--line-soft:${z?'#202227':c(21,17.5)};--soft:${z?'#1D1F24':c(26,19)};--accent:${M.d};--accent-ink:#11121C;--band:${c(36,21)};--band-2:${c(26,19,40)};background-color:${z?'#000':c(28,8)}`;
}
function mtCss(){
  const K=mtKolor(), M=MT_KOLORY[K], t=mtTlo(); let css='';
  const oba=(j,d)=>`:root{${j}}@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${d}}}:root[data-theme="dark"]{${d}}`;
  if(K!=='lawenda') css+=oba(mtPaleta(M,false), mtPaleta(M,true));
  if(t.typ && t.typ!=='foto') css+=`:root{--tlo:${t.typ==='wlasny'?mtWlasny(t):MT_TLA[t.typ][1]}}`;
  if(t.typ) css+=`:root{--mt-kryj:${MT_PRZEZR[t.w][0]}%;--mt-blur:${t.typ==='foto'?t.r:0}px}`;
  return css;
}
function mtZastosuj(){
  const t=mtTlo(), css=mtCss(), r=document.documentElement; store.set('mtCss',css); store.set('mtTyp',t.typ);
  let s=$('#mtStyl'); if(!s){ s=document.createElement('style'); s.id='mtStyl'; document.head.appendChild(s); } if(s.textContent!==css) s.textContent=css;
  t.typ?r.setAttribute('data-tlo',t.typ):r.removeAttribute('data-tlo');
  if(t.typ==='foto') mtFotoWczytaj(); else r.style.removeProperty('--tlo');
  /* pasek przeglądarki / aplikacji w kolorze tła */
  const kol=getComputedStyle(r).getPropertyValue('--bg').trim(); document.querySelectorAll('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',kol));
}

/* ——— własne zdjęcie: zmniejszone do 2560 px, zapisane tylko na tym urządzeniu ——— */
async function mtFotoWczytaj(){
  if(!mtFoto){ try{ const x=await (await caches.open(MT_CACHE)).match(MT_KLUCZ); if(x) mtFoto=URL.createObjectURL(await x.blob()); }catch(e){} }
  if(mtTlo().typ!=='foto') return; if(!mtFoto) return mtZapisz({typ:''});   /* zdjęcia już nie ma, np. po wyczyszczeniu przeglądarki */
  document.documentElement.style.setProperty('--tlo',`url("${mtFoto}") center/cover no-repeat`);
}
async function mtFotoDodaj(f){
  const info=x=>{ const m=$('#mtMsg'); if(m) m.textContent=x; };
  if(!/^image\//.test(f.type)) return info('To nie jest zdjęcie.'); info('Przygotowuję zdjęcie…');
  try{ const b=await createImageBitmap(f), sk=Math.min(1,2560/Math.max(b.width,b.height)), c=document.createElement('canvas'); c.width=Math.round(b.width*sk); c.height=Math.round(b.height*sk);
    const g=c.getContext('2d'); g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(b,0,0,c.width,c.height); b.close();
    const bl=await new Promise((ok,zle)=>c.toBlob(x=>x?ok(x):zle(),'image/jpeg',.86)); await (await caches.open(MT_CACHE)).put(MT_KLUCZ,new Response(bl,{headers:{'Content-Type':'image/jpeg'}}));
    if(mtFoto) URL.revokeObjectURL(mtFoto); mtFoto=URL.createObjectURL(bl); mtZapisz({typ:'foto'});
  }catch(e){ info('Nie udało się wczytać tego zdjęcia. Spróbuj pliku JPG albo PNG.'); }
}
async function mtFotoUsun(){ try{ await (await caches.open(MT_CACHE)).delete(MT_KLUCZ); }catch(e){} if(mtFoto) URL.revokeObjectURL(mtFoto); mtFoto=''; mtZapisz({typ:''}); }
function mtZapisz(zm, bezRys){ store.set('motywTlo',JSON.stringify({...mtTlo(),...zm})); mtZastosuj(); if(!bezRys && setOpen && setKat==='wyglad') setRender(); }

/* ——— Ustawienia → Wygląd ——— */
function mtUstawieniaHtml(){
  const K=mtKolor(), t=mtTlo();
  const kaf=(id,n,styl,tresc='')=>`<button type="button" class="mt-t" data-mttlo="${id}" aria-pressed="${t.typ===id}"><span class="mt-p" style="${esc(styl)}">${tresc}</span><span>${n}</span></button>`;
  const seg=(co,val,O)=>`<div class="seg set-seg" role="radiogroup">${O.map(([v,n])=>`<button type="button" role="radio" data-mt="${co}" data-v="${v}" aria-checked="${+v===val}" aria-selected="${+v===val}">${n}</button>`).join('')}</div>`;
  const plus='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
  return `<div class="set-block"><b>Kolor</b><div class="mt-k">${Object.entries(MT_KOLORY).map(([k,m])=>`<button type="button" class="mt-kb" data-mtkolor="${k}" aria-pressed="${K===k}"><i style="background:linear-gradient(135deg,hsl(${m.h} ${Math.round(75*(m.s??1))}% 90%) 50%,${m.a} 50%)"></i>${m.n}</button>`).join('')}</div></div>
    <div class="set-block"><b>Tło</b><div class="mt-g">${kaf('','Z motywu','background:var(--page-bg)')}${Object.entries(MT_TLA).map(([k,[n,g]])=>kaf(k,n,'background:'+g)).join('')}${kaf('wlasny','Własny gradient','background:'+mtWlasny(t))}
        ${mtFoto?kaf('foto','Moje zdjęcie',`background:url('${mtFoto}') center/cover`):`<label class="mt-t"><input type="file" accept="image/*" data-mtplik hidden><span class="mt-p mt-plus">${plus}</span><span>Własne zdjęcie</span></label>`}</div>
      <p class="set-note" id="mtMsg" role="status"></p></div>
    ${t.typ==='wlasny'?setRow('Kolory gradientu','',t.k.map((c,i)=>`<input type="color" class="mt-c" data-mtc="${i}" value="${c}" aria-label="Kolor ${i+1}">`).join(''))+setRow('Kierunek','',`<input type="range" class="mt-r" data-mtkat min="0" max="360" step="5" value="${t.kat}" aria-label="Kierunek gradientu">`):''}
    ${t.typ==='foto'?setRow('Zdjęcie','',`<label class="set-sec"><input type="file" accept="image/*" data-mtplik>Zmień</label><button type="button" class="td-btn" data-mt="usunfoto">Usuń</button>`)+setRow('Rozmycie zdjęcia','',seg('r',t.r,Object.entries(MT_ROZM))):''}
    ${t.typ?setRow('Widoczność tła','Im mocniej widać tło, tym trudniej czyta się tekst bez karty pod spodem',seg('w',t.w,Object.entries(MT_PRZEZR).map(([k,x])=>[k,x[1]]))):''}`;
}
document.addEventListener('click', e=>{ const z=s=>e.target.closest&&e.target.closest(s); let b;
  if(b=z('[data-mtkolor]')){ store.set('motywKolor',b.dataset.mtkolor); mtZastosuj(); return setRender(); }
  if(b=z('[data-mttlo]')) return mtZapisz({typ:b.dataset.mttlo});
  if(b=z('[data-mt]')) return b.dataset.mt==='usunfoto'?mtFotoUsun():mtZapisz({[b.dataset.mt]:+b.dataset.v}); });
document.addEventListener('input', e=>{ const d=e.target.dataset; if(!d) return;
  if(d.mtc!==undefined){ const k=mtTlo().k; k[+d.mtc]=e.target.value; mtZapisz({k},true); } else if('mtkat' in d) mtZapisz({kat:+e.target.value},true); else return;
  const p=$('.mt-t[data-mttlo="wlasny"] .mt-p'); if(p) p.style.background=mtWlasny(mtTlo()); });
document.addEventListener('change', e=>{ if(e.target.dataset && 'mtplik' in e.target.dataset && e.target.files[0]) mtFotoDodaj(e.target.files[0]); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', mtZastosuj);
mtZastosuj();
if(mtTlo().typ!=='foto') caches&&caches.open&&caches.open(MT_CACHE).then(c=>c.match(MT_KLUCZ)).then(async x=>{ if(x&&!mtFoto) mtFoto=URL.createObjectURL(await x.blob()); }).catch(()=>{});   /* kafelek „Moje zdjęcie” w Ustawieniach */
