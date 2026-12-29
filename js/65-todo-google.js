/* ════════════════════════════════════════════════════════════════
   TO-DO → GOOGLE KALENDARZ
   Każde niezrobione zadanie z terminem ma swoje wydarzenie w głównym Kalendarzu Google (kierunek: strona → Google).
   Zadanie pamięta: g id wydarzenia, gc kalendarz, gs podpis tego, co wysłano („dzień|godzina|tytuł”).
   tgSync() porównuje podpis ze stanem zadania i wyrównuje różnice, więc nie ma osobnej kolejki dodawania (przetrwa brak internetu):
     nowe / zmienione → nowe wydarzenie (stare do usunięcia) · zrobione albo bez terminu → usuwa wydarzenie, jeśli jest dopiero przed nami.
     Skasowane zadania zgłaszają tdUsun/tdDelList (js/05) przez tgSkasowane → kolejka 'tgUsun'.
   Przed dodaniem sprawdza ten dzień w Google: identyczne wydarzenie jest podpinane, a nie dublowane (dwa urządzenia naraz, zerwana odpowiedź).
   Uruchamia się po każdym saveTodo(), ale dopiero po pierwszym pobraniu zadań z Arkusza (tgGotowe).
   Przypomnienie: wybór z Kalendarza (store 'gkPrzyp'); domyślnie 30 min przed, gdy zadanie ma godzinę.
   ════════════════════════════════════════════════════════════════ */
let tgGotowe=false, tgTrwa=false, tgPonow=false, tgBlad='', tgT=0;
let tgDoUs=(()=>{ try{ const o=JSON.parse(store.get('tgUsun','[]')); return Array.isArray(o)?o:[]; }catch(e){ return []; } })();   /* [{id,cal}] wydarzenia do usunięcia */
const tgTytul = t => t.t.trim().slice(0,300);
const tgPodpis = t => `${t.due}|${t.tm}|${tgTytul(t)}`;
const tgPrzed = gs => { const [d,tm]=gs.split('|'); return d>todayISO() || (d===todayISO() && (!tm || new Date(d+'T'+tm)>new Date())); };
const tgChce = t => !!t.due && !t.done && !!tgTytul(t) && (t.due>=todayISO() || !!t.g);
const tgRozni = t => tgChce(t) ? t.gs!==tgPodpis(t) : !!t.g && (!t.due || (t.done && tgPrzed(t.gs)));
const tgZapUs = () => store.set('tgUsun', JSON.stringify(tgDoUs));
function tgPlan(ms=1500){ if(!tgGotowe) return; clearTimeout(tgT); tgT=setTimeout(tgSync, ms); }
function tgSkasowane(L){ const N=L.filter(t=>t.g && tgPrzed(t.gs)).map(t=>({id:t.g, cal:t.gc})); if(N.length){ tgDoUs.push(...N); tgZapUs(); } }
function tgZap(id, p){ if(!T.tasks.some(t=>t.id===id)) return false; T.tasks=T.tasks.map(t=>t.id===id?{...t,...p}:t); store.set('todoState', JSON.stringify(T)); cloud(db=>db.collection('todo').doc(id).update(p)); return true; }
const tgSiec = e => /fetch|network|load failed/i.test(String(e&&e.message));

async function tgSync(){
  if(tgTrwa){ tgPonow=true; return; } if(!tgGotowe || !gkPolaczony() || gkStary || (!tgDoUs.length && !T.tasks.some(tgRozni))) return;
  tgTrwa=true; tgBlad=''; tdDrawerRender();
  const praca=async()=>{
    const dni={};
    const usun=async()=>{ while(tgDoUs.length){ const u=tgDoUs[0]; try{ await gkGet('gkUsun',{id:u.id, cal:u.cal}); }catch(e){ if(tgSiec(e)||gkStary) throw e; }   /* inny błąd = nie ma już czego usuwać */
      GKAL.ev=GKAL.ev.filter(x=>x.id!==u.id); tgDoUs.shift(); tgZapUs(); } };
    await usun();
    for(const id of T.tasks.filter(tgRozni).map(t=>t.id)){
      const t=T.tasks.find(x=>x.id===id); if(!t||!tgRozni(t)) continue; const stare=t.g?{id:t.g, cal:t.gc}:null;
      if(!tgChce(t)){ tgZap(id,{g:'',gc:'',gs:''}); tgDoUs.push(stare); tgZapUs(); continue; }
      const gs=tgPodpis(t), n=tgTytul(t), start=new Date(t.due+'T'+(t.tm||'12:00')).getTime(), zajete=new Set(T.tasks.map(x=>x.g).filter(Boolean));
      if(!dni[t.due]) dni[t.due]=(await gkGet('gkLista',{od:new Date(t.due+'T00:00').getTime(), do:new Date(isoAdd(t.due,1)+'T00:00').getTime()})).map(gkNorm);
      let e=dni[t.due].find(x=>x.own&&x.prim&&!x.rec&&x.n===n&&x.d===t.due&&x.tm===t.tm&&!zajete.has(x.id));
      if(!e){ const pr=store.get('gkPrzyp',''); e=gkNorm(await gkGet('gkDodaj',{t:n, cd:t.tm?'0':'1', s:start, e:t.tm?start+36e5:start, przyp:pr||(t.tm?'30':'')})); GKAL.ev=GKAL.ev.filter(x=>x.key!==e.key).concat(e); }
      if(!tgZap(id,{g:e.id, gc:e.cal, gs})) tgDoUs.push({id:e.id, cal:e.cal});   /* zadanie skasowano w trakcie wysyłania */
      if(stare) tgDoUs.push(stare); tgZapUs();
    }
    await usun();
  };
  try{ if(navigator.locks) await navigator.locks.request('tgSync', praca); else await praca(); }
  catch(e){ tgBlad=gkBladTekst(e); if(!gkStary) tgPlan(60000); }
  gkZapisz(); tgTrwa=false; tdDrawerRender(); gkPoZmianie();
  if(tgPonow){ tgPonow=false; tgPlan(); }
}
/* wydarzenie, które jest odbiciem zadania — Kalendarz pokazuje wtedy samo zadanie */
const tgOdbicie = e => !!e.id && T.tasks.some(t=>t.g===e.id && t.due===e.d && t.tm===e.tm);
/* linijka w szczegółach zadania (pod terminem) */
function tgStanHtml(t){
  if(!t.due || t.done || (t.due<todayISO()&&!t.g)) return '';
  const [k,n]=!gkPolaczony()?['','Google Kalendarz: niepołączony']:gkStary?['zle','Google Kalendarz: zaktualizuj skrypt w Ustawieniach']:!tgRozni(t)?['ok','Jest w Google Kalendarzu']:tgBlad?['zle','Google Kalendarz: '+tgBlad]:['','Wysyłam do Google Kalendarza…'];
  return `<p class="tdd-gk ${k}">${esc(n)}</p>`;
}
addEventListener('online', ()=>tgPlan());
document.addEventListener('visibilitychange', ()=>{ if(document.visibilityState==='visible') tgPlan(5000); });
