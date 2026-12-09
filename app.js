import { SUPABASE_URL, SUPABASE_KEY, VAPID_PUBLIC_KEY } from './config.js';
const $=id=>document.getElementById(id);
const areas=['Vagina','Anus','Brust rechts','Brust links','Hals'];

let db,user,role,chosenDate=null,month,rows=[],channel,timer,loading=false,generation=0;
const formatDate=d=>new Intl.DateTimeFormat('de-DE',{dateStyle:'full',timeZone:'Europe/Berlin'}).format(new Date(d+'T12:00:00Z'));
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day};
const iso=(y,m,d)=>[y,String(m+1).padStart(2,'0'),String(d).padStart(2,'0')].join('-');
function msg(s=''){$('msg').textContent=s;$('msg').hidden=!s}
function view(id){for(const x of ['login','booking','success','doctor'])$(x).hidden=x!==id;$('logout').hidden=id==='login';msg()}
function selected(){return Array.from($('choices').querySelectorAll('input:checked'),x=>x.value)}
for(const area of areas){const l=document.createElement('label');l.className='choice';const c=document.createElement('input');c.type='checkbox';c.value=area;const t=document.createElement('span');t.textContent=area;const mark=document.createElement('span');mark.className='mark';mark.setAttribute('aria-hidden','true');mark.textContent='+';c.onchange=()=>{mark.textContent=c.checked?'✓':'+';$('next1').disabled=!selected().length};l.append(c,t,mark);$('choices').append(l)}
function step(n){for(let i=1;i<=3;i++){$('step'+i).hidden=i!==n;document.querySelectorAll('.progress i')[i-1].classList.toggle('active',i<=n)}$('stepCount').textContent='0'+n+' / 03';msg();if(n===3){renderCalendar();$('review').textContent=selected().join(' · ')+' · Behandlungsdruck '+$('pressure').value+'/10'}}
function renderCalendar(){const [y,m]=month;const start=(new Date(y,m,1).getDay()+6)%7;const count=new Date(y,m+1,0).getDate();$('monthLabel').textContent=new Intl.DateTimeFormat('de-DE',{month:'long',year:'numeric'}).format(new Date(y,m,1));$('prev').disabled=iso(y,m,1)<=today().slice(0,7)+'-01';const root=$('days');root.replaceChildren();if(chosenDate&&chosenDate<today())chosenDate=null;for(let i=0;i<start;i++)root.append(document.createElement('span'));for(let d=1;d<=count;d++){const date=iso(y,m,d);const b=document.createElement('button');b.type='button';b.textContent=d;b.disabled=date<today();b.classList.toggle('today',date===today());b.classList.toggle('selected',date===chosenDate);b.setAttribute('aria-label',formatDate(date));b.setAttribute('aria-pressed',String(date===chosenDate));b.onclick=()=>{chosenDate=date;renderCalendar();root.querySelector('[aria-pressed="true"]')?.focus()};root.append(b)}$('dateSummary').textContent=chosenDate?'Wunschtermin: '+formatDate(chosenDate):'Noch kein Tag ausgewählt.';$('send').disabled=!chosenDate}
function moveMonth(delta){const d=new Date(month[0],month[1]+delta,1);month=[d.getFullYear(),d.getMonth()];renderCalendar()}
function reset(){ $('request').reset();for(const m of document.querySelectorAll('.mark'))m.textContent='+';$('score').textContent='5';$('next1').disabled=true;chosenDate=null;const [y,m]=today().split('-').map(Number);month=[y,m-1];step(1)}
$('next1').onclick=()=>{if(selected().length)step(2)};$('next2').onclick=()=>step(3);$('back2').onclick=()=>step(1);$('back3').onclick=()=>step(2);$('pressure').oninput=()=>{$('score').textContent=$('pressure').value};$('prev').onclick=()=>moveMonth(-1);$('nextMonth').onclick=()=>moveMonth(1);$('again').onclick=()=>{reset();view('booking')};
function stop(){generation++;clearInterval(timer);if(channel&&db)db.removeChannel(channel);channel=null;rows=[];loading=false;$('entries').replaceChildren();$('newCount').textContent='–';$('totalCount').textContent='–'}
function node(tag,content,cls){const e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e}
function renderEntries(){if(role!=='doctor')return;$('newCount').textContent=rows.filter(a=>a.status==='new').length;$('totalCount').textContent=rows.length;const filter=$('filter').value;const filtered=rows.filter(a=>filter==='all'||(filter==='new'&&a.status==='new')||(filter==='future'&&a.appointment_date>=today()));const root=$('entries');root.replaceChildren();if(!filtered.length){root.append(node('p','Keine Terminanfragen in dieser Ansicht.'));return}for(const a of filtered){const card=node('article','','entry');const head=node('div','','entryhead');head.append(node('h2',formatDate(a.appointment_date)),node('span',a.status==='new'?'Neu':'Gesehen','pill '+(a.status==='new'?'new':'')));const chips=node('div','','chips');for(const area of a.areas)chips.append(node('span',area));const meter=node('div','','meter');const fill=node('i','');fill.style.width=a.pressure*10+'%';meter.append(fill);card.append(head,chips,node('div','Behandlungsdruck · '+a.pressure+'/10','pressure'),meter,node('p','Eingegangen: '+new Date(a.created_at).toLocaleString('de-DE',{timeZone:'Europe/Berlin'})));if(a.status==='new'){const b=node('button','✓ Als gesehen markieren','soft');b.onclick=async()=>{b.disabled=true;const {error}=await db.from('appointments').update({status:'seen'}).eq('id',a.id);if(error){msg('Status konnte nicht geändert werden.');b.disabled=false}else await load()};card.append(b)}root.append(card)}}
async function load(){if(role!=='doctor'||loading)return;const g=generation;loading=true;try{const {data,error}=await db.from('appointments').select('id,areas,pressure,appointment_date,created_at,status').order('appointment_date',{ascending:true}).order('created_at',{ascending:false});if(g!==generation)return;if(error)throw error;rows=data;renderEntries();$('live').textContent='● Aktualisiert '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'})}catch{if(g===generation)msg('Anfragen konnten nicht geladen werden. Bitte aktualisieren.')}finally{if(g===generation)loading=false}}
async function init(){stop();const {data,error}=await db.auth.getUser();user=data?.user;role=null;if(!user||error){view('login');return}const result=await db.from('profiles').select('role').eq('id',user.id).maybeSingle();role=result.data?.role;if(!['doctor','patient'].includes(role)){view('login');$('logout').hidden=false;msg('Dieses Konto ist noch nicht freigeschaltet.');return}if(role==='doctor'){view('doctor');initPush();await load();channel=db.channel('doctor-appointments').on('postgres_changes',{event:'*',schema:'public',table:'appointments'},()=>load()).subscribe();timer=setInterval(load,15000)}else{reset();view('booking')}}
$('auth').onsubmit=async e=>{e.preventDefault();if(!db)return;const b=$('loginBtn');b.disabled=true;msg();try{const {error}=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;$('password').value='';await init()}catch{msg('Anmeldung fehlgeschlagen. Bitte Zugangsdaten prüfen.')}finally{b.disabled=false}};
$('request').onsubmit=async e=>{e.preventDefault();if(role!=='patient'||!user||$('step3').hidden||!selected().length||!chosenDate||chosenDate<today())return;const b=$('send');if(b.disabled)return;b.disabled=true;msg();try{const {error}=await db.from('appointments').insert({patient_id:user.id,areas:selected(),pressure:Number($('pressure').value),appointment_date:chosenDate});if(error)throw error;$('confirmationDate').textContent='Wunschtermin: '+formatDate(chosenDate);view('success')}catch{msg('Die Anfrage konnte nicht gespeichert werden. Bitte erneut versuchen.')}finally{b.disabled=false}};
$('logout').onclick=async()=>{stop();role=null;user=null;reset();view('login');$('auth').reset();try{await db.auth.signOut()}catch{msg('Abmeldung konnte nicht abgeschlossen werden. Bitte erneut versuchen.');$('logout').hidden=false}};
$('refresh').onclick=load;$('filter').onchange=renderEntries;
try{ if(SUPABASE_URL.includes('YOUR-PROJECT')||SUPABASE_KEY.includes('YOUR-'))throw new Error('config');const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');db=createClient(SUPABASE_URL,SUPABASE_KEY);await init()}catch{msg('Die Praxis ist noch nicht verbunden. Bitte config.js und Internetverbindung prüfen.');$('loginBtn').disabled=true}

async function initPush(){
 const status=$('pushStatus'),button=$('pushEnable'),disable=$('pushDisable');
 const doctorId=user.id;
 button.disabled=true;disable.hidden=true;
 if(!VAPID_PUBLIC_KEY||VAPID_PUBLIC_KEY.includes('YOUR')){status.textContent='Push noch nicht eingerichtet.';return}
 if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){
  status.textContent='Auf dem iPhone: Praxis zum Home-Bildschirm hinzufügen und von dort öffnen.';return
 }
 try{
  await navigator.serviceWorker.register('./sw.js',{scope:'./'});
  const reg=await navigator.serviceWorker.ready;
  if(role!=='doctor'||user?.id!==doctorId)return;
  const refresh=async()=>{
   const sub=await reg.pushManager.getSubscription();
   const {data,error}=await db.from('push_subscriptions').select('endpoint').eq('doctor_id',doctorId).maybeSingle();
   if(role!=='doctor'||user?.id!==doctorId)return;
   if(error){status.textContent='Push-Datenbank noch nicht bereit. Anleitung prüfen.';return}
   const active=!!sub&&data?.endpoint===sub.endpoint&&Notification.permission==='granted';
   status.textContent=active?'Mitteilungen sind für dieses Gerät aktiviert.':'Mitteilungen für dieses iPhone erlauben.';
   button.disabled=active||Notification.permission==='denied';disable.hidden=!active;
   if(Notification.permission==='denied')status.textContent='Mitteilungen sind blockiert. Bitte in den iPhone-Einstellungen erlauben.';
  };
  button.onclick=async()=>{
   if(role!=='doctor'||user?.id!==doctorId)return;
   button.disabled=true;
   try{
    // Permission must be requested directly from the user gesture on iOS.
    if(await Notification.requestPermission()!=='granted')throw new Error('permission');
    const key=Uint8Array.from(atob(VAPID_PUBLIC_KEY.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(VAPID_PUBLIC_KEY.length/4)*4,'=')),c=>c.charCodeAt(0));
    let sub=await reg.pushManager.getSubscription();
    if(sub&&sub.options.applicationServerKey&&new Uint8Array(sub.options.applicationServerKey).some((n,i)=>n!==key[i])){await sub.unsubscribe();sub=null}
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
    if(role!=='doctor'||user?.id!==doctorId)return;
    const {error}=await db.from('push_subscriptions').upsert({doctor_id:doctorId,endpoint:sub.endpoint,subscription:sub.toJSON()},{onConflict:'doctor_id'});
    if(error)throw error;
    await refresh();
   }catch{status.textContent='Aktivierung fehlgeschlagen. Einstellungen und Anleitung prüfen.';button.disabled=false}
  };
  disable.onclick=async()=>{
   if(role!=='doctor'||user?.id!==doctorId)return;
   disable.disabled=true;
   try{const {error}=await db.from('push_subscriptions').delete().eq('doctor_id',doctorId);if(error)throw error;const sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe();await refresh()}catch{status.textContent='Deaktivierung fehlgeschlagen. Bitte erneut versuchen.'}finally{disable.disabled=false}
  };
  await refresh();
 }catch{status.textContent='Push ist auf diesem Gerät momentan nicht verfügbar.'}
}
