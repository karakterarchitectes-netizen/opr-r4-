(()=>{
'use strict';
/* ================= outils ================= */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const STAT={a_lever:'À lever',encours:'En cours',levee:'Levée'};
const fmtD=t=>t?new Date(t).toLocaleDateString('fr-FR'):'';
const fmtDT=t=>t?fmtD(t)+' '+new Date(t).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}):'';
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const isoFr=s=>s?s.split('-').reverse().join('/'):'';
function toast(t,ms=3500){const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',ms)}
const DEFAULT_LOTS=[['01','Démolition - Gros œuvre',''],['02','Charpente - Couverture - Étanchéité',''],['03','Menuiseries extérieures',''],['04','Cloisons - Doublages - Faux plafonds',''],['05','Menuiseries intérieures',''],['06','Revêtements de sols et murs',''],['07','Peinture - Nettoyage',''],['08','Plomberie - CVC',''],['09','Électricité CFO / CFA',''],['10','Ascenseurs',''],['11','VRD - Espaces verts','']];

/* ================= base locale ================= */
let db;
const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const st=(n,m)=>db.transaction(n,m).objectStore(n);
/* Les images sont stockées en ArrayBuffer (et non en Blob) : sur iPad, un Blob conservé
   dans IndexedDB peut devenir illisible après fermeture de l'appli. */
const BF={projects:['cover','fond'],plans:['blob']};
async function packBlob(b){if(!(b instanceof Blob))return b;try{return{ab:await b.arrayBuffer(),t:b.type||'image/jpeg'}}catch(e){return b}}
async function toStore(n,o){const c={...o};for(const f of BF[n]||[])c[f]=await packBlob(c[f]);if(n==='obs'&&Array.isArray(c.photos))c.photos=await Promise.all(c.photos.map(packBlob));return c}
const unB=x=>x&&x.ab instanceof ArrayBuffer?new Blob([x.ab],{type:x.t||'image/jpeg'}):x;
function hyd(n,o){if(!o)return o;for(const f of BF[n]||[])o[f]=unB(o[f]);if(n==='obs'&&Array.isArray(o.photos))o.photos=o.photos.map(unB);return o}
const getAll=n=>req(st(n,'readonly').getAll()).then(a=>a.map(x=>hyd(n,x)));
const byProj=(n,p)=>req(st(n,'readonly').index('projectId').getAll(p)).then(a=>a.map(x=>hyd(n,x)));
const get=(n,id)=>req(st(n,'readonly').get(id)).then(x=>hyd(n,x));
const SYNCED=['projects','plans','obs'];
const put=async(n,o,keep)=>{const sy=SYNCED.includes(n);if(sy&&!keep)o._mod=Date.now();const v=(BF[n]||n==='obs')?await toStore(n,o):o;const r=await req(st(n,'readwrite').put(v));if(sy&&!keep&&typeof Sync!=='undefined')Sync.soon();return r};
/* copie des photos dans la photothèque de l'appareil (via le menu de partage : « Enregistrer les images ») */
const canShareImgs=()=>!!(navigator.share&&navigator.canShare&&navigator.canShare({files:[new File([new Blob(['x'],{type:'image/jpeg'})],'t.jpg',{type:'image/jpeg'})]}));
function photoFiles(blobs,prefix){return blobs.map((b,i)=>new File([b],`${prefix}_${String(i+1).padStart(2,'0')}.jpg`,{type:b.type||'image/jpeg'}))}
async function shareToPhotos(files,msgEl){try{await navigator.share({files});if(msgEl)msgEl.textContent='Photos envoyées vers la photothèque (si « Enregistrer les images » a été choisi).';return true}catch(e){if(msgEl)msgEl.textContent=e&&e.name==='AbortError'?'Enregistrement annulé.':'Enregistrement impossible ici.';return false}}
function offerSave(files,after){if(!files.length||!canShareImgs())return;const host=document.querySelector(after);if(!host)return;let box=host.parentElement.querySelector('.phsave');
  if(!box){box=document.createElement('div');box.className='phsave';box.style.cssText='display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:8px';host.after(box)}
  const nm='KARAKTER_'+today()+'_'+Date.now().toString(36);const F=photoFiles(files,nm);
  box.innerHTML=`<button type="button" class="btn red">📥 Enregistrer ${F.length>1?'ces '+F.length+' photos':'cette photo'} dans Photos</button><span style="font-size:12.5px;color:var(--mute)">puis choisir « Enregistrer l'image »</span>`;
  box.querySelector('button').onclick=async()=>{if(await shareToPhotos(F,box.querySelector('span')))box.querySelector('button').disabled=true}}
async function saveAllPhotos(pid,msg){const all=(await byProj('obs',pid)).filter(o=>(o.photos||[]).length).sort((a,b)=>(a.n||0)-(b.n||0));const F=[];
  for(const o of all)o.photos.forEach((b,i)=>F.push(new File([b],`${o.kind==='rem'?'Remarque':'Obs'+String(o.n).padStart(3,'0')}_${i+1}.jpg`,{type:b.type||'image/jpeg'})));
  if(!F.length){msg.textContent='Aucune photo dans ce projet.';return}let k=0;const step=async()=>{const part=F.slice(k,k+20);if(!part.length){msg.textContent='Terminé.';return}
    const ok=await shareToPhotos(part,null);k+=part.length;msg.innerHTML='';if(!ok&&k===part.length){msg.textContent='Enregistrement annulé ou impossible.';return}
    if(k<F.length){const b=document.createElement('button');b.className='btn red';b.textContent=`Lot suivant (${Math.min(20,F.length-k)} photos, ${F.length-k} restantes)`;b.onclick=step;msg.append(b)}else msg.textContent=`${F.length} photo(s) proposées à l'enregistrement.`};
  msg.textContent=`${F.length} photo(s) à enregistrer, par lots de 20.`;const b=document.createElement('button');b.className='btn red';b.style.marginLeft='8px';b.textContent='Commencer';b.onclick=step;msg.append(b)}
/* restauration de photos (fichier préparé à partir d'un rapport) : complète seulement les photos manquantes ou illisibles */
async function photoOk(b){try{if(!b)return false;const x=await b.slice(0,64).arrayBuffer();return x.byteLength>0}catch(e){return false}}
async function restorePhotos(z){
  const R=JSON.parse(await z.file('restore.json').async('string'));const ps=await getAll('projects');
  const p=ps.find(x=>x.id===R.project)||ps.find(x=>/ecquevilly/i.test(x.nom));if(!p){toast('Projet à restaurer introuvable sur cet appareil');return}
  dlg(`<div class="dh"><h2>Restauration des photos</h2></div><div class="db"><div id="rsMsg">Analyse…</div></div><div class="df"><button class="btn" data-close>Fermer</button></div>`);
  const obs=(await byProj('obs',p.id)).filter(o=>o.kind!=='rem');let done=0,kept=0,none=0;
  for(const [n,files] of Object.entries(R.photos||{})){const o=obs.find(x=>String(x.n)===n);if(!o){none++;continue}
    let good=0;for(const b of o.photos||[])if(await photoOk(b))good++;
    if(good>0&&good>=(o.photos||[]).length){kept++;continue}
    const blobs=[];for(const fp of files){const zf=z.file(fp);if(zf)blobs.push(new Blob([await zf.async('arraybuffer')],{type:'image/jpeg'}))}
    if(!blobs.length)continue;o.photos=blobs;o.v=(o.v||0)+1;await put('obs',o);done++;$('#rsMsg').textContent=`Restauration… ${done}`}
  $('#rsMsg').textContent=`${done} photo(s) remise(s) sous leur pastille · ${kept} observation(s) avaient déjà une photo lisible (inchangées) · ${none} numéro(s) introuvable(s) dans « ${p.nom} ».`;
}
/* diagnostic : chaque photo est-elle encore lisible ? */
async function checkPhotos(pid){const raw=await req(st('obs','readonly').index('projectId').getAll(pid));let obs=0,ref=0,ok=0,bad=0,empty=0;
  for(const o of raw){if(o.kind==='rem'&&!(o.photos||[]).length)continue;obs++;const ph=o.photos||[];if(!ph.length)empty++;
    for(const b of ph){ref++;try{if(b&&b.ab instanceof ArrayBuffer){if(b.ab.byteLength>0)ok++;else bad++}else{const x=await b.slice(0,64).arrayBuffer();if(x.byteLength>0)ok++;else bad++}}catch(e){bad++}}}
  return{obs,ref,ok,bad,empty}}
/* conversion unique des images déjà enregistrées */
async function migrateBlobs(){if((await req(st('meta','readonly').get('ab1'))))return;
  for(const n of ['projects','plans','obs']){const raw=await req(st(n,'readonly').getAll());for(const o of raw){const v=await toStore(n,o);await req(st(n,'readwrite').put(v))}}
  await req(st('meta','readwrite').put({k:'ab1',v:1}))}
const del=async(n,id)=>{await req(st(n,'readwrite').delete(id));if(SYNCED.includes(n)){await addTomb(n,id);if(typeof Sync!=='undefined')Sync.soon()}};
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('karakter-chantier',1);
  r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('projects',{keyPath:'id'});d.createObjectStore('plans',{keyPath:'id'}).createIndex('projectId','projectId');d.createObjectStore('obs',{keyPath:'id'}).createIndex('projectId','projectId');d.createObjectStore('meta',{keyPath:'k'})};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
const URLS=new Map();
function burl(key,blob){if(!blob)return '';if(!URLS.has(key))URLS.set(key,URL.createObjectURL(blob));return URLS.get(key)}
function dropUrl(prefix){for(const [k,u] of URLS)if(k.startsWith(prefix)){URL.revokeObjectURL(u);URLS.delete(k)}}


/* projet d'exemple : Ecquevilly + reprise de l'ancienne version */
const ECQ_CONTACTS=[["Architecte","Rafik KARA TERKI","KARAKTER architectes","karakterarchitectes@gmail.com","01 43 50 13 28"],["Maître d'ouvrage","Cédric DIDIERLAURENT","HANDI VAL DE SEINE","cedric.didierlaurent@hvs78.org",""],["Directrice d'établissement","Carole VAN LAETHEM","HANDI VAL DE SEINE","carole.vanlaethem@hvs78.org",""],["Coordonnateur services techniques","Jean-Laurent DENIS","HANDI VAL DE SEINE","jeanlaurent.denis@hvs78.org","06 99 96 56 51"],["Responsable technique","Grégory DUVIVIER","HANDI VAL DE SEINE","gregory.duvivier@hvs78.org",""],["Assistant à maîtrise d'ouvrage","Christophe VAN HULLE","CUBIK","contact@cubik-amo.fr",""],["OPC","Paolo SERVOLO","CUBIK","travaux@cubik-amo.fr",""],["BET Électricité","Pierre MARRY","BET IPEB","pierre.marry@ipeb.fr",""],["BET Fluides","Benoit ROLAND","BET IPEB","benoit.roland@ipeb.fr",""],["BET Structure","Ahmed EL FERKOUSS","INFRANEO","a.elferkouss@infraneo.com",""],["Bureau de contrôle","Oumaima ANATI IDRISSI","SOCOTEC","oumaima.janatiidrissi@socotec.com",""],["CSPS","Capucine MOUTON","SOCOTEC","capucine.mouton@socotec.com","06 66 50 27 45"],
["Lot 01","Abbas FAKHAR","GPR PARISIEN","contact@gprparisien.com","01 39 80 92 51","01"],["Lot 02","","DOUMER COUVERTURE","admin@doumer.fr","01 87 66 66 82","02"],["Lot 03","Guillaume DELAPACE","CUILLER FRÈRES","gdelaplace@cuiller.fr","06 09 34 36 26","03"],["Lot 04","Frédéric BLIN","MARCEL BLIN","technique@m-blin.fr","02 32 39 46 98","04"],["Lot 05","Philippe BOUGARD","REVNOR","accueil.revnor@orange.fr","01 30 63 31 51","05"],["Lot 06","Nelson BRITES","BRITES DÉCOR","nelson.brites@brites-decor.com","01 60 27 29 29","06"],["Lot 07","Aymerick BENSAI","TECHNIVOLUTION","aybensai@technivolution.com","01 60 02 89 52","07"],["Lot 08","Julien GONCALVES","DESORMEAUX Électricité","julien.goncalves@desormeaux-electricite.fr","02 35 69 65 56","08"],["Lot 09","Loic CRAQUELIN","KONE Agence de Trappes","Loic.Craquelin2@kone.com","06 78 76 60 41","09"]];
const LOTCOL=['#7b4a2a','#d71920','#e8641b','#e8c21b','#8cc63f','#1f8a4c','#1a9bd7','#1d4f91','#6b2c91','#c2185b','#546e7a','#00897b'];
async function seed(){
  await seedV1();
  if(!(await get('meta','int2'))){const p=await get('projects','ecq');
    if(p&&((p.intervenants||[]).length===0||(p.intervenants||[]).length===17)){
      p.intervenants=ECQ_CONTACTS.map(a=>({id:uid('i'),role:a[0],contact:a[1],societe:a[2],email:a[3],tel:a[4],lots:a[5]||''}));
      p.lots=(p.lots||[]).map((l,i)=>{const c=p.intervenants.find(x=>x.lots===l[0]);return [l[0],l[1],c?c.societe:l[2],c?c.id:'',LOTCOL[i%LOTCOL.length]]});
      p.redacteur='KARAKTER architectes';p.typeConstr="Maison d'accueil spécialisée";if(!p._mod)p._mod=1;await put('projects',p,true)}
    await put('meta',{k:'int2',v:1})}
}
async function seedV1(){
  if(await get('meta','seeded'))return;
  try{
    const lots=[['01','Démolition - Gros œuvre','GPR PARISIEN'],['02','Couverture','DOUMER'],['03','Menuiseries extérieures','CUILLER FRÈRES'],['04','Cloisons - Doublages - Faux plafonds - Menuiseries int.','MARCEL BLIN'],['05','Revêtements de sols et murs','REVNOR'],['06','Peinture - Nettoyage','BRITES DÉCOR'],['07','CVC - Plomberie - Désenfumage','TECHNIVOLUTION'],['08','Électricité CFO / CFA','DESORMEAUX'],['09','Ascenseurs','KONE']];
    const [blob,rooms]=await Promise.all([fetch('plan.webp').then(r=>r.blob()),fetch('rooms_ecq.json').then(r=>r.json())]);
    await put('projects',{_mod:1,id:'ecq',nom:'HVS / MAS Léon Herz / Ecquevilly',adresse:'2 rue du Parc, 78920 Ecquevilly',moa:'HANDI VAL DE SEINE',visite:'OPR',date:'2026-12-18',lots,pieces:[],cree:Date.now()},true);
    await put('plans',{_mod:1,id:'ecq-r4',projectId:'ecq',nom:'R+4',blob,w:7224,h:1395,rooms,ordre:1},true);
    try{const old=await new Promise((res)=>{const r=indexedDB.open('opr-r4',1);r.onupgradeneeded=()=>{r.result.createObjectStore('obs',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)});
      if(old&&old.objectStoreNames.contains('obs')){const list=await req(old.transaction('obs','readonly').objectStore('obs').getAll());
        for(const o of list)await put('obs',{id:o.id,projectId:'ecq',planId:'ecq-r4',n:o.n,x:o.x,y:o.y,piece:o.piece,lot:o.lot,texte:o.texte,photos:o.photo?[o.photo]:[],statut:o.statut||'a_lever',cree:o.cree,leve:o.leve||null});old.close()}}catch(e){}
    await put('meta',{k:'seeded',v:1});
  }catch(e){console.warn(e)}
}
const fsafe=t=>String(t).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Za-z0-9 _-]/g,'').trim().replace(/\s+/g,'_');
function norm(p){if(!p)return p;p.lots=(p.lots||[]).map((l,i)=>[l[0]||'',l[1]||'',l[2]||'',l[3]||'',l[4]||LOTCOL[i%LOTCOL.length]]);p.intervenants=p.intervenants||[];p.reports=(p.reports||[]).map(normV);p.pieces=p.pieces||[];return p}
function normV(v){v.objet=v.objet||v.type||'Réunion de chantier';v.phase=v.phase||(v.type==='OPR'?'OPR':'Suivi de chantier');v.notes=v.notes??v.remarques??'';v.presences=v.presences||{};v.convoques=v.convoques||{};v.penalites=v.penalites||{};v.diffusion=v.diffusion||{};v.prochaine=v.prochaine||{date:'',heure:'09:00',conv:{}};v.prochaine.conv=v.prochaine.conv||{};if(v.inclObs==null)v.inclObs=true;if(v.inclRem==null)v.inclRem=true;return v}
const contactOf=(p,id)=>(p.intervenants||[]).find(i=>i.id===id);
const cLabel=c=>c?[c.contact,c.societe].filter(Boolean).join(' - '):'';

/* ================= navigation ================= */
const view=$('#view');let leaveView=null;
const IC={info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',plans:'<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',visites:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',obs:'<path d="M12 22s7-6.5 7-12a7 7 0 1 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',rem:'<path d="M4 6h10M4 11h7M4 16h6"/><path d="M14 18l1-4 6-6 3 3-6 6z"/>',home:'<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]}</svg>`;
function setTop(title,sub,btns=''){$('#tTitle').textContent=title;$('#tSub').textContent=sub||'';$('#topBtns').innerHTML=btns}
function setTabs(pid,on){const t=$('#tabs');if(!pid){t.hidden=true;return}t.hidden=false;
  t.innerHTML=`<a href="#/" class="rh">${svg('home')}<span>Projets</span></a>`+[['reglages','info','Informations'],['plans','plans','Plans'],['visites','visites','Visites'],['obs','obs','Observations'],['rem','rem','Remarques']].map(([k,i,l])=>`<a href="#/p/${esc(pid)}/${k}" class="${on===k?'on':''}">${svg(i)}<span>${l}</span></a>`).join('')}
async function route(){
  if(leaveView){const f=leaveView;leaveView=null;try{await f()}catch(e){}}
  const h=location.hash.replace(/^#\/?/,'').split('/');
  try{
    if(h[0]==='p'&&h[1]){const p=norm(await get('projects',h[1]));if(!p){location.hash='#/';return}CUR_P=p;
      if(h[2]==='plan'&&h[3]){setTabs(p.id,'plans');return planView(p,h[3],h[4])}
      let tab=h[2]||'visites';if(tab==='rapport')tab='visites';
      setTop(p.nom,p.adresse||'','');setTabs(p.id,tab);
      if(tab==='obs')return obsView(p);if(tab==='visites')return visitesView(p,h[3]);if(tab==='rem')return remView(p);if(tab==='reglages')return settingsView(p);return plansView(p)}
    return homeView()
  }catch(e){console.error(e);view.innerHTML='<div class="empty">Erreur : '+esc(e.message)+'</div>'}
}
addEventListener('hashchange',route);

/* ================= accueil : projets ================= */
async function homeView(){
  setTop('Projets','KARAKTER · suivi de chantier et OPR','<button class="btn" id="bImp">Importer</button> <button class="btn red" id="bNew">+ Projet</button>');setTabs(null);
  const [ps,plans,obs]=await Promise.all([getAll('projects'),getAll('plans'),getAll('obs')]);
  ps.sort((a,b)=>(b.cree||0)-(a.cree||0));
  view.innerHTML=`<div class="wrap"><div class="plist">${ps.map(p=>{norm(p);const pl=plans.filter(x=>x.projectId===p.id).sort((a,b)=>(a.ordre||0)-(b.ordre||0))[0];const o=obs.filter(x=>x.projectId===p.id&&x.kind!=='rem');const r=obs.filter(x=>x.projectId===p.id&&x.kind==='rem'&&!x.termine);const op=o.filter(x=>x.statut!=='levee').length;const lv=p.reports.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||''))[0];
    const th=p.cover?burl('cov'+p.id+(p.cover.size||''),p.cover):pl?burl('plan'+pl.id,pl.blob):'';
    return `<button class="prow" data-p="${esc(p.id)}"><span class="pth" style="background-image:url('${th}')"></span><span class="pinfo"><b>${esc(p.nom)}</b><span class="pills"><span class="pill n">${lv?'Dernière visite '+isoFr(lv.date):'Aucune visite'}</span><span class="pill">${op} obs. à lever</span><span class="pill n">${r.length} remarque(s) en cours</span></span></span><span class="chev">›</span></button>`}).join('')||'<div class="empty">Aucun projet. Touchez « + Projet ».</div>'}</div></div>`;
  view.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>location.hash='#/p/'+b.dataset.p);
  $('#bNew').onclick=()=>projectDialog();$('#bImp').onclick=importZip;
}
function projectDialog(){
  dlg(`<div class="dh"><h2>Nouveau projet</h2></div><div class="db">
  <div><label class="l">Nom du projet *</label><input type="text" id="pNom" placeholder="Ex. : MOA / Opération / Commune"></div>
  <div><label class="l">Adresse</label><input type="text" id="pAdr"></div>
  <div class="row"><div><label class="l">Maître d'ouvrage</label><input type="text" id="pMoa"></div><div><label class="l">Type de construction</label><input type="text" id="pType" placeholder="Logements, ERP, bureaux…"></div></div>
  <div class="m" style="font-size:13px;color:var(--mute)">Ensuite, dans Informations : contacts et lots de travaux ; dans Plans : les plans (image ou PDF) ; dans Visites : une visite par réunion.</div>
  </div><div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="ok">Créer le projet</button></div>`);
  $('#ok').onclick=async()=>{const nom=$('#pNom').value.trim();if(!nom){$('#pNom').focus();return}
    const moa=$('#pMoa').value.trim();const me={id:uid('i'),role:'Architecte',contact:'',societe:'KARAKTER architectes',email:'karakterarchitectes@gmail.com',tel:'01 43 50 13 28',lots:''};
    const p={id:uid('p'),nom,adresse:$('#pAdr').value.trim(),moa,typeConstr:$('#pType').value.trim(),visite:'Suivi de chantier',lots:DEFAULT_LOTS.map((l,i)=>[l[0],l[1],'','',LOTCOL[i%LOTCOL.length]]),pieces:[],reports:[],redacteur:'KARAKTER architectes',cree:Date.now(),
      intervenants:[me,...(moa?[{id:uid('i'),role:"Maître d'ouvrage",contact:'',societe:moa,email:'',tel:'',lots:''}]:[])]};
    await put('projects',p);closeDlg();location.hash='#/p/'+p.id+'/reglages'};
}
/* ================= dialogues ================= */
const D=$('#dlg');
function dlg(html){D.innerHTML=html;D.querySelectorAll('[data-close]').forEach(b=>b.onclick=closeDlg);if(!D.open)D.showModal()}
function closeDlg(){if(D.open)D.close()}
D.addEventListener('close',()=>{if(D.onclosed){const f=D.onclosed;D.onclosed=null;f()}});
function confirmBox(title,text,ok='Supprimer'){return new Promise(res=>{const d=document.createElement('dialog');d.innerHTML=`<div class="dh"><h2>${esc(title)}</h2></div><div class="db">${esc(text)}</div><div class="df"><button class="btn" id="cN">Annuler</button><button class="btn red" id="cY">${esc(ok)}</button></div>`;document.body.append(d);
  let v=false;d.querySelector('#cN').onclick=()=>d.close();d.querySelector('#cY').onclick=()=>{v=true;d.close()};d.addEventListener('close',()=>{d.remove();res(v)});d.showModal()})}

/* ================= onglet plans ================= */
async function plansView(p){
  const [plans,obs]=await Promise.all([byProj('plans',p.id),byProj('obs',p.id)]);plans.sort((a,b)=>(a.ordre||0)-(b.ordre||0));
  view.innerHTML=`<div class="wrap"><div class="grid">${plans.map(pl=>{const o=obs.filter(x=>x.planId===pl.id);const op=o.filter(x=>x.statut!=='levee').length;
    return `<button class="card" data-pl="${esc(pl.id)}"><div class="thumb" style="background-image:url('${burl('plan'+pl.id,pl.blob)}')"></div><h3>${esc(pl.nom)}</h3><div class="pills"><span class="pill">${op} à lever</span><span class="pill g">${o.length-op} levée(s)</span></div></button>`}).join('')}
  <button class="card add" id="bAddPlan">+ Ajouter un plan<br><span style="font-weight:400;font-size:13px">image (JPG, PNG) ou PDF</span></button></div></div>`;
  view.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>location.hash=`#/p/${p.id}/plan/${b.dataset.pl}`);
  $('#bAddPlan').onclick=()=>planDialog(p,plans.length);
}
function planDialog(p,n){
  dlg(`<div class="dh"><h2>Ajouter un plan</h2></div><div class="db">
  <div><label class="l">Nom du plan</label><input type="text" id="plNom" placeholder="Ex. : RDC, R+1, Façade nord…"></div>
  <div><label class="l">Fichier du plan (image ou PDF)</label><input type="file" id="plFile" accept="image/*,application/pdf"></div>
  <div id="pgRow" hidden><label class="l">Page du PDF</label><input type="text" id="plPage" value="1" inputmode="numeric"></div>
  <div id="plMsg" style="font-size:13px;color:var(--mute)">Pour un PDF, la page choisie est convertie en image haute définition, utilisable ensuite sans réseau.</div>
  </div><div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="ok">Ajouter</button></div>`);
  $('#plFile').onchange=()=>{const f=$('#plFile').files[0];$('#pgRow').hidden=!(f&&f.type==='application/pdf');if(f&&!$('#plNom').value)$('#plNom').value=f.name.replace(/\.[^.]+$/,'')};
  $('#ok').onclick=async()=>{const f=$('#plFile').files[0];if(!f){toast('Choisissez un fichier');return}
    const b=$('#ok');b.disabled=true;b.textContent='Conversion…';
    try{let blob,w,h;
      if(f.type==='application/pdf'){({blob,w,h}=await pdfToImage(f,parseInt($('#plPage').value)||1))}
      else{const im=await loadImg(f);const s=Math.min(1,7000/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);blob=await canvasBlob(c,'image/jpeg',.88);w=c.width;h=c.height}
      await put('plans',{id:uid('pl'),projectId:p.id,nom:$('#plNom').value.trim()||'Plan '+(n+1),blob,w,h,rooms:[],ordre:n+1});closeDlg();route()}
    catch(e){$('#plMsg').textContent='Échec : '+e.message;b.disabled=false;b.textContent='Ajouter'}};
}
async function pdfToImage(file,page,max=6000){
  const lib=window.pdfjsLib;if(!lib)throw new Error('lecteur PDF indisponible');lib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
  const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;const pg=await doc.getPage(Math.min(Math.max(1,page),doc.numPages));
  const v1=pg.getViewport({scale:1});const s=Math.min(max/Math.max(v1.width,v1.height),8);const v=pg.getViewport({scale:s});
  const c=document.createElement('canvas');c.width=Math.round(v.width);c.height=Math.round(v.height);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:x,viewport:v}).promise;const blob=await canvasBlob(c,'image/jpeg',.88);return{blob,w:c.width,h:c.height}}
const canvasBlob=(c,t,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('image trop grande pour cet appareil')),t,q));
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('image illisible'));i.src=typeof src==='string'?src:URL.createObjectURL(src)});
async function shrink(f,max=1600){try{const im=await loadImg(f);const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return await canvasBlob(c,'image/jpeg',.82)}catch(e){return f}}

/* ================= vue plan (annotation) ================= */
async function planView(p,plid,openId){
  const pl=await get('plans',plid);if(!pl){location.hash='#/p/'+p.id;return}
  setTop(p.nom,'Plan '+pl.nom,`<a class="btn" href="#/p/${esc(p.id)}/plans">← Plans</a>`);
  const IW=pl.w,IH=pl.h;let OBS=[],ALL=[],k=1,tx=0,ty=0,fitK=1,adding=false,tmp=null;
  view.innerHTML=`<div class="planv"><section id="vp"><div id="stage"><img src="${burl('plan'+pl.id,pl.blob)}" width="${IW}" height="${IH}" alt=""><div id="pins"></div></div>
  <div class="hint">Touchez le plan à l'emplacement de l'observation</div>
  <div class="tools"><button class="btn" id="zin" aria-label="Zoomer">+</button><button class="btn" id="zout" aria-label="Dézoomer">−</button><button class="btn" id="zfit" aria-label="Plan entier">⤢</button></div>
  <button class="btn red fab" id="add">+ Observation</button></section>
  <aside class="side"><div class="f"><select id="fLot"><option value="">Tous les lots</option>${p.lots.map(l=>`<option value="${esc(l[0])}">${esc(l[0])} ${esc(l[2]||l[1])}</option>`).join('')}</select><select id="fSt"><option value="">Tous statuts</option><option value="ouv">À lever + en cours</option>${Object.entries(STAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>${pl.rooms&&pl.rooms.length?`<select id="fRoom" style="grid-column:1/3"><option value="">Aller à une pièce…</option>${[...pl.rooms].sort((a,b)=>a.n.localeCompare(b.n,'fr',{numeric:true})).map(r=>`<option>${esc(r.n)}</option>`).join('')}</select>`:''}</div><ul class="olist" id="list"></ul></aside></div>`;
  const vp=$('#vp'),stage=$('#stage');
  const apply=()=>{stage.style.transform=`translate(${tx}px,${ty}px) scale(${k})`;stage.style.setProperty('--ik',(1/k).toFixed(4))};
  const clampK=v=>Math.min(Math.max(v,fitK*.8),Math.max(3,fitK*40));
  const fit=()=>{const r=vp.getBoundingClientRect();fitK=Math.min(r.width/IW,r.height/IH);k=fitK;tx=(r.width-IW*k)/2;ty=(r.height-IH*k)/2;apply()};
  const zoomTo=(x,y,w,h)=>{const r=vp.getBoundingClientRect();k=clampK(Math.min(r.width/w,r.height/h));tx=r.width/2-x*k;ty=r.height/2-y*k;apply()};
  const zoomAt=(f,px,py)=>{const nk=clampK(k*f);tx=px-(px-tx)*nk/k;ty=py-(py-ty)*nk/k;k=nk;apply()};
  const win=Math.max(IW,IH)*.1;
  const ptrs=new Map();let down=null,last=null;
  vp.addEventListener('pointerdown',e=>{if(e.target.closest('.pin,.btn'))return;vp.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});if(ptrs.size===1)down={x:e.clientX,y:e.clientY,t:Date.now(),moved:false};last=null});
  vp.addEventListener('pointermove',e=>{if(!ptrs.has(e.pointerId))return;const p0=ptrs.get(e.pointerId),dx=e.clientX-p0.x,dy=e.clientY-p0.y,r=vp.getBoundingClientRect();
    if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>8)down.moved=true;
    if(ptrs.size===1){tx+=dx;ty+=dy;p0.x=e.clientX;p0.y=e.clientY;apply()}
    else if(ptrs.size===2){const [a,b]=[...ptrs.values()];const d1=Math.hypot(a.x-b.x,a.y-b.y);p0.x=e.clientX;p0.y=e.clientY;const [c,d]=[...ptrs.values()];const d2=Math.hypot(c.x-d.x,c.y-d.y);
      const mx=(c.x+d.x)/2-r.left,my=(c.y+d.y)/2-r.top;if(last){tx+=mx-last.x;ty+=my-last.y}last={x:mx,y:my};if(d1>0)zoomAt(d2/d1,mx,my);if(down)down.moved=true}});
  const up=e=>{if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);last=null;
    if(ptrs.size===0&&down&&!down.moved&&Date.now()-down.t<600&&adding){const r=vp.getBoundingClientRect();const x=(e.clientX-r.left-tx)/k,y=(e.clientY-r.top-ty)/k;if(x>=0&&y>=0&&x<=IW&&y<=IH){tmp={x,y};setAdd(false);render();obsDialog(p,pl,null,tmp,ALL,()=>{tmp=null;render()},load)}}
    if(ptrs.size===0)down=null};
  vp.addEventListener('pointerup',up);vp.addEventListener('pointercancel',up);
  vp.addEventListener('wheel',e=>{e.preventDefault();const r=vp.getBoundingClientRect();zoomAt(e.deltaY<0?1.2:1/1.2,e.clientX-r.left,e.clientY-r.top)},{passive:false});
  $('#zin').onclick=()=>{const r=vp.getBoundingClientRect();zoomAt(1.5,r.width/2,r.height/2)};
  $('#zout').onclick=()=>{const r=vp.getBoundingClientRect();zoomAt(1/1.5,r.width/2,r.height/2)};
  $('#zfit').onclick=fit;
  const setAdd=v=>{adding=v;vp.classList.toggle('adding',v);$('#add').textContent=v?'Annuler':'+ Observation'};
  $('#add').onclick=()=>setAdd(!adding);
  if($('#fRoom'))$('#fRoom').onchange=()=>{const r=pl.rooms.find(x=>x.n===$('#fRoom').value);if(r)zoomTo(r.x,r.y,win*1.1,win*.8)};
  $('#fLot').onchange=render;$('#fSt').onchange=render;
  const ro=new ResizeObserver(()=>{if(Math.abs(k-fitK)<1e-9)fit();else{const r=vp.getBoundingClientRect();fitK=Math.min(r.width/IW,r.height/IH)}});ro.observe(vp);
  leaveView=()=>ro.disconnect();
  fit();
  function vis(o){const fl=$('#fLot').value,fs=$('#fSt').value;return(!fl||o.lot===fl)&&(!fs||(fs==='ouv'?o.statut!=='levee':o.statut===fs))}
  function render(){
    const pins=$('#pins');if(!pins)return;pins.textContent='';
    for(const o of OBS){const b=document.createElement('button');b.className=`pin ${o.statut}${vis(o)?'':' dim'}`;pinStyle(b,p,o);b.style.left=o.x+'px';b.style.top=o.y+'px';b.textContent=o.n;b.onclick=()=>detail(o.id);pins.append(b)}
    if(tmp){const b=document.createElement('div');b.className='pin tmp';b.style.left=tmp.x+'px';b.style.top=tmp.y+'px';b.textContent='+';pins.append(b)}
    const list=$('#list');list.innerHTML=listHTML(OBS.filter(vis),p);
    list.querySelectorAll('[data-o]').forEach(li=>li.onclick=()=>{const o=OBS.find(x=>x.id===li.dataset.o);zoomTo(o.x,o.y,win,win*.75);detail(o.id)});
  }
  async function load(){ALL=(await byProj('obs',p.id)).filter(o=>o.kind!=='rem');OBS=ALL.filter(o=>o.planId===pl.id).sort((a,b)=>a.n-b.n);render()}
  function detail(id){const o=OBS.find(x=>x.id===id);if(o)detailDialog(p,pl,o,ALL,load)}
  await load();
  if(openId){const o=OBS.find(x=>x.id===openId);if(o){zoomTo(o.x,o.y,win,win*.75);detail(o.id)}}
}
function listHTML(list,p,showPlan,plans){
  if(!list.length)return '<div class="empty">Aucune observation. Touchez « + Observation » puis l\'endroit sur le plan.</div>';
  return list.map(o=>`<li data-o="${esc(o.id)}"><span class="no ${o.statut}" style="background:${pinColor(p,o)};color:${inkOn(pinColor(p,o))}">${o.n}</span><div><div class="m">${esc(o.piece||'')}${showPlan&&plans?' · '+esc((plans.find(x=>x.id===o.planId)||{}).nom||'Hors plan'):''} · Lot ${esc(o.lot)} · ${STAT[o.statut]}</div><div class="t">${esc(o.texte)}</div></div>${o.photos&&o.photos[0]?`<img loading="lazy" alt="" src="${burl('ph'+o.id+'_0_'+(o.v||0),o.photos[0])}">`:'<span></span>'}</li>`).join('')}
const lotEnt=(p,c)=>{const l=p.lots.find(x=>x[0]===c);if(l&&l[3]){const k=(p.intervenants||[]).find(i=>i.id===l[3]);if(k)return k.societe||k.contact}if(l&&l[2])return l[2];const i=(p.intervenants||[]).find(i=>i.role==='Entreprise'&&(i.lots||'').split(/[,;\s]+/).some(x=>x===c||x.padStart(2,'0')===c));return i?i.societe:''};
const lotName=(p,c)=>{if(c==='00'&&!(p.lots||[]).some(x=>x[0]==='00'))return 'Généralités';const l=p.lots.find(x=>x[0]===c);const e=lotEnt(p,c);return l?`Lot ${l[0]} – ${l[1]}${e?' · '+e:''}`:'Lot '+c};
function nearestRoom(pl,x,y){if(!pl.rooms||!pl.rooms.length)return '';return pl.rooms.reduce((b,r)=>{const d=(r.x-x)**2+(r.y-y)**2;return d<b.d?{r,d}:b},{r:null,d:Infinity}).r.n}

/* ---------- saisie / modification d'une observation ---------- */
function obsDialog(p,pl,o,pos,ALL,onCancel,onSaved){
  let photos=o?[...(o.photos||[])]:[];let saved=false;
  const pieces=[...new Set([...((pl&&pl.rooms)||[]).map(r=>r.n),...(p.pieces||[]),...ALL.map(x=>x.piece).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
  const phrases=[...new Set(ALL.map(x=>x.texte).filter(Boolean))];
  const lastLot=localStorage.getItem('lastLot_'+p.id);
  dlg(`<div class="dh"><h2>${o?'Modifier l\'observation '+o.n:pl?'Nouvelle observation':'Nouvelle observation hors plan'}</h2></div><div class="db">
  <div class="row"><div><label class="l">Pièce / localisation</label><input type="text" id="oPiece" list="dlPieces" value="${esc(o?o.piece:(pl&&pos?nearestRoom(pl,pos.x,pos.y):''))}"><datalist id="dlPieces">${pieces.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div>
  <div><label class="l">Lot</label><select id="oLot">${p.lots.map(l=>`<option value="${esc(l[0])}">${esc(l[0])} – ${esc(l[1])}${l[2]?' ('+esc(l[2])+')':''}</option>`).join('')}</select></div></div>
  <div><label class="l">Observation</label><textarea id="oTxt" placeholder="Ex. : reprendre la gaine derrière le WC">${esc(o?o.texte:'')}</textarea><div class="pills" id="sugg" style="margin-top:6px"></div></div>
  <div><label class="l">Photos</label><div class="photos" id="phs"></div><input type="file" id="oPh" accept="image/*" multiple style="margin-top:8px"></div>
  <div><label class="l">Statut</label><div class="seg" id="oSt">${Object.entries(STAT).map(([k,v])=>`<button type="button" data-s="${k}">${v}</button>`).join('')}</div></div>
  <div id="oErr" style="color:var(--red);font-size:13px"></div></div>
  <div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="oSave">Enregistrer</button></div>`);
  $('#oLot').value=o?o.lot:(lastLot&&p.lots.some(l=>l[0]===lastLot)?lastLot:(p.lots[0]||[''])[0]);
  let statut=o?o.statut:'a_lever';const segs=()=>D.querySelectorAll('#oSt button').forEach(b=>b.classList.toggle('on',b.dataset.s===statut));segs();
  D.querySelectorAll('#oSt button').forEach(b=>b.onclick=()=>{statut=b.dataset.s;segs()});
  const drawPh=()=>{$('#phs').innerHTML=photos.map((b,i)=>`<div class="ph"><img src="${URL.createObjectURL(b)}" alt=""><button class="x" data-i="${i}" aria-label="Retirer">×</button></div>`).join('');D.querySelectorAll('#phs .x').forEach(x=>x.onclick=()=>{photos.splice(+x.dataset.i,1);drawPh()})};drawPh();
  $('#oPh').onchange=async()=>{const fs=[...$('#oPh').files];for(const f of fs)photos.push(await shrink(f));$('#oPh').value='';drawPh();offerSave(fs,'#oPh')};
  const sug=()=>{const t=$('#oTxt').value.trim().toLowerCase();const m=(t?phrases.filter(x=>x.toLowerCase().includes(t)&&x.toLowerCase()!==t):phrases).slice(-6).reverse();
    $('#sugg').innerHTML=m.map(x=>`<button type="button" class="pill n" style="border:0;cursor:pointer;min-height:30px">${esc(x)}</button>`).join('');$('#sugg').querySelectorAll('button').forEach(b=>b.onclick=()=>{$('#oTxt').value=b.textContent;sug()})};
  $('#oTxt').oninput=sug;sug();
  D.onclosed=()=>{if(!saved&&onCancel)onCancel()};
  $('#oSave').onclick=async()=>{const texte=$('#oTxt').value.trim();if(!texte&&!photos.length){$('#oErr').textContent='Saisissez une observation ou ajoutez une photo.';return}
    const b=$('#oSave');b.disabled=true;
    try{const lot=$('#oLot').value;localStorage.setItem('lastLot_'+p.id,lot);
      if(o){Object.assign(o,{piece:$('#oPiece').value.trim(),lot,texte,photos,modifie:Date.now(),v:(o.v||0)+1});if(statut!==o.statut){o.leve=statut==='levee'?Date.now():null;o.statut=statut}await put('obs',o)}
      else{const all=await byProj('obs',p.id);const n=all.reduce((m,x)=>Math.max(m,x.n||0),0)+1;
        await put('obs',{id:uid('o'),projectId:p.id,planId:pl?pl.id:null,n,x:pos?Math.round(pos.x):null,y:pos?Math.round(pos.y):null,piece:$('#oPiece').value.trim(),lot,texte,photos,statut,cree:Date.now(),leve:statut==='levee'?Date.now():null})}
      saved=true;closeDlg();if(onCancel)onCancel();await onSaved();toast(o?'Observation modifiée':'Observation enregistrée')}
    catch(e){$('#oErr').textContent='Échec : '+e.message;b.disabled=false}};
}
/* ---------- fiche d'une observation ---------- */
function detailDialog(p,pl,o,ALL,reload){
  const ph=(o.photos||[]);let cur=0;
  dlg(`<div class="dh"><span class="no ${o.statut}" style="width:40px;height:40px;background:${pinColor(p,o)};color:${inkOn(pinColor(p,o))}">${o.n}</span><h2>${esc(o.piece||'Observation')}</h2><button class="btn" data-close aria-label="Fermer">✕</button></div><div class="db">
  ${ph.length?`<img class="big" id="dBig" alt="Photo"><div class="photos" id="dTh">${ph.length>1?ph.map((b,i)=>`<img data-i="${i}" src="${burl('ph'+o.id+'_'+i+'_'+(o.v||0),b)}" alt="" style="width:64px;height:64px;cursor:pointer">`).join(''):''}</div>`:'<div class="empty" style="padding:10px">Pas de photo</div>'}
  <div style="font-size:16px;overflow-wrap:anywhere">${esc(o.texte)}</div>
  <div style="font-size:13px;color:var(--mute)">${esc(lotName(p,o.lot))}<br>${esc(pl?pl.nom:'Hors plan')} · relevée le ${fmtDT(o.cree)}${o.leve?' · levée le '+fmtDT(o.leve):''}</div>
  <div class="seg" id="dSt">${Object.entries(STAT).map(([k,v])=>`<button type="button" data-s="${k}" class="${o.statut===k?'on':''}">${v}</button>`).join('')}</div></div>
  <div class="df"><button class="btn left" id="dDel">Supprimer</button><button class="btn" id="dEdit">Modifier</button><button class="btn" data-close>Fermer</button></div>`);
  const show=i=>{cur=i;$('#dBig').src=burl('ph'+o.id+'_'+i+'_'+(o.v||0),ph[i])};if(ph.length)show(0);
  D.querySelectorAll('#dTh img').forEach(im=>im.onclick=()=>show(+im.dataset.i));
  D.querySelectorAll('#dSt button').forEach(b=>b.onclick=async()=>{if(o.statut===b.dataset.s)return;o.statut=b.dataset.s;o.leve=o.statut==='levee'?Date.now():null;await put('obs',o);D.querySelectorAll('#dSt button').forEach(x=>x.classList.toggle('on',x===b));{const e=D.querySelector('.dh .no');e.className='no '+o.statut;e.style.background=pinColor(p,o);e.style.color=inkOn(pinColor(p,o))}await reload()});
  $('#dEdit').onclick=()=>{closeDlg();setTimeout(()=>obsDialog(p,pl,o,o,ALL,null,reload),0)};
  $('#dDel').onclick=async()=>{closeDlg();if(await confirmBox(`Supprimer l'observation ${o.n} ?`,'La pastille et ses photos seront supprimées. Les autres numéros ne changent pas.')){await del('obs',o.id);await reload();toast('Observation supprimée')}};
}

/* ================= onglet observations ================= */
async function obsView(p){
  const [plans,obs0]=await Promise.all([byProj('plans',p.id),byProj('obs',p.id)]);const obs=obs0.filter(o=>o.kind!=='rem').sort((a,b)=>a.n-b.n);
  view.innerHTML=`<div class="wrap"><div class="panel row" style="margin-bottom:12px">
   <div><label class="l">Recherche</label><input type="text" id="q" placeholder="mot, pièce…"></div>
   <div><label class="l">Plan</label><select id="fp"><option value="">Tous</option>${plans.map(x=>`<option value="${esc(x.id)}">${esc(x.nom)}</option>`).join('')}<option value="__hp">Hors plan</option></select></div>
   <div><label class="l">Lot</label><select id="fl"><option value="">Tous</option>${p.lots.map(l=>`<option value="${esc(l[0])}">${esc(l[0])} ${esc(l[2]||l[1])}</option>`).join('')}</select></div>
   <div><label class="l">Statut</label><select id="fs"><option value="">Tous</option><option value="ouv">À lever + en cours</option>${Object.entries(STAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div></div>
   <div class="row" style="margin-bottom:10px;align-items:center"><div class="pills" id="cnt" style="flex:3 1 300px"></div><button class="btn red" id="hp" style="flex:0 0 auto">+ Observation hors plan</button></div><ul class="olist panel" style="padding:0" id="list"></ul></div>`;
  const draw=()=>{const q=$('#q').value.trim().toLowerCase(),fp=$('#fp').value,fl=$('#fl').value,fs=$('#fs').value;
    const L=obs.filter(o=>(!fp||(fp==='__hp'?!o.planId:o.planId===fp))&&(!fl||o.lot===fl)&&(!fs||(fs==='ouv'?o.statut!=='levee':o.statut===fs))&&(!q||(o.texte+' '+o.piece).toLowerCase().includes(q)));
    $('#cnt').innerHTML=`<span class="pill n">${L.length} observation(s)</span><span class="pill">${L.filter(o=>o.statut==='a_lever').length} à lever</span><span class="pill" style="background:#fff1db;color:var(--amber)">${L.filter(o=>o.statut==='encours').length} en cours</span><span class="pill g">${L.filter(o=>o.statut==='levee').length} levée(s)</span>`;
    $('#list').innerHTML=listHTML(L,p,true,plans);$('#list').querySelectorAll('[data-o]').forEach(li=>li.onclick=()=>{const o=obs.find(x=>x.id===li.dataset.o);if(o.planId)location.hash=`#/p/${p.id}/plan/${o.planId}/${o.id}`;else detailDialog(p,null,o,obs,route)})};
  ['q','fp','fl','fs'].forEach(i=>$('#'+i).oninput=draw);draw();
  $('#hp').onclick=()=>obsDialog(p,null,null,null,obs,null,async()=>route());
}


/* ================= informations : projet, contacts, lots ================= */
const ROLES=["Architecte","Maître d'ouvrage","Assistant à maîtrise d'ouvrage","OPC","BET Structure","BET Fluides","BET Électricité","Économiste","Bureau de contrôle","CSPS","Coordinateur SSI","Directeur d'établissement","Utilisateur / exploitant","Concessionnaire"];
function settingsView(p){
  let C=JSON.parse(JSON.stringify(p.intervenants)),L=JSON.parse(JSON.stringify(p.lots));let cover=p.cover||null,fond=p.fond||null,dirty=false;
  view.innerHTML=`<div class="wrap">
  <div class="sec2">Informations du projet</div><div class="panel infog">
   <div style="display:grid;gap:12px">
    <div><label class="l">Nom *</label><input type="text" id="sNom" value="${esc(p.nom)}"></div>
    <div><label class="l">Adresse</label><input type="text" id="sAdr" value="${esc(p.adresse||'')}"></div>
    <div class="row"><div><label class="l">Type de construction</label><input type="text" id="sType" value="${esc(p.typeConstr||'')}"></div><div><label class="l">N° d'affaire</label><input type="text" id="sNum" value="${esc(p.numero||'')}"></div><div><label class="l">Rédacteur des rapports</label><input type="text" id="sRed" value="${esc(p.redacteur||'KARAKTER architectes')}"></div></div>
    <label class="sw"><input type="checkbox" id="sLiv" ${p.livre?'checked':''}><span></span> Projet livré</label>
   </div>
   <div class="covbox" id="sCov" title="Photo du projet"></div></div>
  <div class="sec2">Contacts du projet <button class="btn red round" id="addC" aria-label="Ajouter un contact">+</button></div>
  <div class="panel tbl"><table class="t" id="tC"><thead><tr><th>Rôle</th><th>Contact</th><th>Société</th><th>E-mail</th><th>Téléphone</th><th></th></tr></thead><tbody></tbody></table></div>
  <div class="sec2">Lots de travaux <button class="btn red round" id="addL" aria-label="Ajouter un lot">+</button></div>
  <div class="panel tbl"><table class="t" id="tL"><thead><tr><th>Couleur</th><th>#</th><th>Lot de travaux</th><th>Entreprise (contact)</th><th></th></tr></thead><tbody></tbody></table></div>
  <div class="sec2">Pièces proposées à la saisie</div><div class="panel"><textarea id="sPieces" rows="3" placeholder="Une pièce par ligne (facultatif)">${esc(p.pieces.join('\n'))}</textarea></div>
  <div class="sec2">Fond de page des rapports</div><div class="panel row" style="align-items:center"><div style="flex:3 1 240px;font-size:14px;color:var(--mute)" id="fondTxt"></div><input type="file" id="sFond" accept="application/pdf,image/*" style="flex:1 1 200px"><button class="btn" id="fondDef" style="flex:0 0 auto">Fond KARAKTER</button></div>
  <div class="savebar"><span id="dirty"></span><button class="btn red" id="sSave">Enregistrer</button></div>
  <div class="sec2">Plans</div><div class="panel" id="sPlans"></div>
  <div class="sec2">Vérification des photos</div><div class="panel row" style="align-items:center"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)" id="phDiag">Contrôle que chaque photo enregistrée sur cet appareil est lisible.</div><button class="btn" id="phChk" style="flex:0 0 auto">Vérifier</button></div>
  <div class="panel row" style="align-items:center;margin-top:8px"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)" id="phAllMsg">Copier toutes les photos du projet dans la photothèque de l'iPad (sauvegarde de sécurité).</div><button class="btn" id="phAll" style="flex:0 0 auto">Enregistrer dans Photos</button></div>
  <div class="sec2">Sauvegarde</div><div class="panel row"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)">Le .zip contient tout le projet (plans, visites, observations, remarques, photos) : sauvegarde, transfert vers une autre tablette (« Importer » sur l'accueil) ou envoi pour traitement.</div><button class="btn" id="sExp">Exporter le projet (.zip)</button></div>
  <div class="sec2">Zone sensible</div><div class="panel row"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)">Supprime le projet et toutes ses données de cette tablette.</div><button class="btn" id="sDel" style="color:var(--red)">Supprimer le projet</button></div></div>`;
  const mark=()=>{dirty=true;$('#dirty').textContent='Modifications non enregistrées'};
  view.querySelectorAll('input,textarea').forEach(i=>i.addEventListener('input',mark));
  const drawCov=()=>{$('#sCov').innerHTML=cover?`<img src="${URL.createObjectURL(cover)}" alt=""><button class="x" id="covX" aria-label="Retirer la photo">×</button>`:`<label class="covadd">Ajouter une photo du projet<input type="file" id="covIn" accept="image/*" hidden></label>`;
    if($('#covX'))$('#covX').onclick=()=>{cover=null;mark();drawCov()};if($('#covIn'))$('#covIn').onchange=async()=>{const f=$('#covIn').files[0];if(f){cover=await shrink(f,1800);mark();drawCov()}}};drawCov();
  const drawFond=()=>{$('#fondTxt').textContent=fond?'Fond personnalisé importé pour ce projet.':'Fond KARAKTER (logo en tête, coordonnées en pied de page).'};drawFond();
  $('#sFond').onchange=async()=>{const f=$('#sFond').files[0];if(!f)return;try{fond=f.type==='application/pdf'?(await pdfToImage(f,1,1400)).blob:await shrink(f,1800);mark();drawFond()}catch(e){toast('Fond illisible : '+e.message)}};
  $('#fondDef').onclick=()=>{fond=null;mark();drawFond()};
  const roleDL=`<datalist id="dlRole">${ROLES.map(r=>`<option value="${esc(r)}">`).join('')}</datalist>`;
  function drawC(){const tb=$('#tC tbody');tb.innerHTML=C.map((c,i)=>`<tr data-i="${i}"><td><input type="text" data-f="role" list="dlRole" value="${esc(c.role)}"></td><td><input type="text" data-f="contact" value="${esc(c.contact)}"></td><td><input type="text" data-f="societe" value="${esc(c.societe)}"></td><td><input type="text" data-f="email" inputmode="email" value="${esc(c.email)}"></td><td><input type="text" data-f="tel" inputmode="tel" value="${esc(c.tel)}"></td><td class="act"><button class="ib" data-up aria-label="Monter">↑</button><button class="ib" data-dn aria-label="Descendre">↓</button><button class="ib del" data-del aria-label="Supprimer">🗑</button></td></tr>`).join('')+(C.length?'':'<tr><td colspan="6" class="empty">Aucun contact</td></tr>');
    if(!$('#dlRole'))tb.closest('table').insertAdjacentHTML('afterend',roleDL);
    tb.querySelectorAll('tr[data-i]').forEach(r=>{const i=+r.dataset.i,c=C[i];r.querySelectorAll('[data-f]').forEach(f=>f.oninput=()=>{c[f.dataset.f]=f.value;mark();if(f.dataset.f!=='email'&&f.dataset.f!=='tel')drawLsel()});
      r.querySelector('[data-up]').onclick=()=>{if(i>0){[C[i-1],C[i]]=[C[i],C[i-1]];mark();drawC()}};r.querySelector('[data-dn]').onclick=()=>{if(i<C.length-1){[C[i+1],C[i]]=[C[i],C[i+1]];mark();drawC()}};
      r.querySelector('[data-del]').onclick=async()=>{if(await confirmBox('Retirer '+(cLabel(c)||'ce contact')+' ?','Il ne figurera plus dans les présences des prochaines visites.','Retirer')){C.splice(i,1);L.forEach(l=>{if(l[3]===c.id)l[3]=''});mark();drawC();drawL()}}})}
  const opts=sel=>`<option value="">—</option>`+C.map(c=>`<option value="${esc(c.id)}" ${c.id===sel?'selected':''}>${esc(cLabel(c)||c.role)}</option>`).join('');
  function drawLsel(){$('#tL').querySelectorAll('select[data-c]').forEach(s=>{const i=+s.closest('tr').dataset.i;s.innerHTML=opts(L[i][3])})}
  function drawL(){const tb=$('#tL tbody');tb.innerHTML=L.map((l,i)=>`<tr data-i="${i}"><td style="width:60px"><input type="color" data-k="4" value="${esc(l[4])}" aria-label="Couleur"></td><td style="width:70px"><input type="text" data-k="0" value="${esc(l[0])}"></td><td><input type="text" data-k="1" value="${esc(l[1])}"></td><td><select data-c>${opts(l[3])}</select></td><td class="act"><button class="ib del" data-del aria-label="Supprimer">🗑</button></td></tr>`).join('')+(L.length?'':'<tr><td colspan="5" class="empty">Aucun lot</td></tr>');
    tb.querySelectorAll('tr[data-i]').forEach(r=>{const l=L[+r.dataset.i];r.querySelectorAll('[data-k]').forEach(f=>f.oninput=()=>{l[+f.dataset.k]=f.value;mark()});r.querySelector('[data-c]').onchange=e=>{l[3]=e.target.value;const c=contactOf({intervenants:C},l[3]);l[2]=c?c.societe:'';mark()};
      r.querySelector('[data-del]').onclick=async()=>{if(await confirmBox('Supprimer le lot '+l[0]+' ?','Les observations et remarques de ce lot restent, sans lot associé.')){L.splice(+r.dataset.i,1);mark();drawL()}}})}
  drawC();drawL();
  $('#addC').onclick=()=>{C.push({id:uid('i'),role:'',contact:'',societe:'',email:'',tel:'',lots:''});mark();drawC();const r=$('#tC tbody').lastElementChild;r.querySelector('input').focus()};
  $('#addL').onclick=()=>{const n=L.reduce((m,l)=>Math.max(m,parseInt(l[0])||0),0)+1;L.push([String(n).padStart(2,'0'),'','','',LOTCOL[L.length%LOTCOL.length]]);mark();drawL();$('#tL tbody').lastElementChild.querySelector('[data-k="1"]').focus()};
  const save=async()=>{for(const l of L){const c=C.find(x=>x.id===l[3]);if(c){l[2]=c.societe;c.lots=l[0]}}
    Object.assign(p,{nom:$('#sNom').value.trim()||p.nom,adresse:$('#sAdr').value.trim(),typeConstr:$('#sType').value.trim(),numero:$('#sNum').value.trim(),redacteur:$('#sRed').value.trim(),livre:$('#sLiv').checked,cover,fond,intervenants:C.filter(c=>c.role||c.contact||c.societe),lots:L.filter(l=>l[0]||l[1]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]),'fr',{numeric:true})),pieces:$('#sPieces').value.split('\n').map(s=>s.trim()).filter(Boolean)});
    p.moa=(p.intervenants.find(i=>/ouvrage/i.test(i.role)&&!/assist/i.test(i.role))||{}).societe||p.moa||'';
    await put('projects',p);dropUrl('cov'+p.id);dirty=false;$('#dirty').textContent='';toast('Projet enregistré');setTop(p.nom,p.adresse||'')};
  $('#sSave').onclick=save;
  leaveView=()=>dirty?save():null;
  $('#sExp').onclick=()=>exportZip(p);
  $('#phAll').onclick=()=>{if(!canShareImgs()){$('#phAllMsg').textContent='Cet appareil ou ce navigateur ne permet pas l\'enregistrement direct dans Photos : utilisez l\'export .zip.';return}saveAllPhotos(p.id,$('#phAllMsg'))};
  $('#phChk').onclick=async()=>{const r=await checkPhotos(p.id);$('#phDiag').textContent=`${r.obs} observation(s) ou remarque(s) avec photos attendues · ${r.ref} photo(s) enregistrée(s) : ${r.ok} lisible(s), ${r.bad} illisible(s) · ${r.empty} observation(s) sans aucune photo.`};
  $('#sDel').onclick=async()=>{if(!await confirmBox('Supprimer le projet « '+p.nom+' » ?','Toutes les visites, observations, remarques et photos de ce projet seront effacées de la tablette.'))return;dirty=false;
    for(const o of await byProj('obs',p.id))await del('obs',o.id);for(const pl of await byProj('plans',p.id))await del('plans',pl.id);await del('projects',p.id);location.hash='#/';toast('Projet supprimé')};
  (async()=>{const plans=(await byProj('plans',p.id)).sort((a,b)=>(a.ordre||0)-(b.ordre||0));
    $('#sPlans').innerHTML=plans.length?`<table class="t">${plans.map(pl=>`<tr><td><input type="text" data-n="${esc(pl.id)}" value="${esc(pl.nom)}"></td><td style="width:1%"><button class="btn" data-d="${esc(pl.id)}">Supprimer</button></td></tr>`).join('')}</table>`:'<div class="empty">Aucun plan</div>';
    $('#sPlans').querySelectorAll('[data-n]').forEach(i=>i.onchange=async()=>{const pl=plans.find(x=>x.id===i.dataset.n);pl.nom=i.value.trim()||pl.nom;await put('plans',pl);toast('Plan renommé')});
    $('#sPlans').querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{const pl=plans.find(x=>x.id===b.dataset.d);const n=(await byProj('obs',p.id)).filter(o=>o.planId===pl.id);
      if(!await confirmBox('Supprimer le plan « '+pl.nom+' » ?',n.length+' observation(s) de ce plan seront aussi supprimées.'))return;for(const o of n)await del('obs',o.id);await del('plans',pl.id);dropUrl('plan'+pl.id);route()})})();
}
/* ================= export / import ================= */
const ext=b=>(b&&b.type||'').includes('png')?'png':(b&&b.type||'').includes('webp')?'webp':'jpg';
async function exportZip(p){
  dlg(`<div class="dh"><h2>Export du projet</h2></div><div class="db"><div id="exMsg">Préparation de l'export…</div></div><div class="df"><button class="btn" data-close>Fermer</button></div>`);
  try{
  const z=new JSZip();const plans=await byProj('plans',p.id),obs=await byProj('obs',p.id);
  const pj={...p};delete pj.cover;delete pj.fond;if(p.cover){z.file('cover.jpg',p.cover);pj.coverFile='cover.jpg'}if(p.fond){z.file('fond.jpg',p.fond);pj.fondFile='fond.jpg'}
  const P={format:'karakter-chantier-1',export:new Date().toISOString(),project:pj,plans:[],obs:[]};
  for(const pl of plans){const f=`plans/${pl.id}.${ext(pl.blob)}`;z.file(f,pl.blob);const c={...pl};delete c.blob;c.file=f;P.plans.push(c)}
  for(const o of obs.sort((a,b)=>a.n-b.n)){const c={...o};c.photos=(o.photos||[]).map((b,i)=>{const f=`photos/${String(o.n).padStart(3,'0')}_${i+1}.jpg`;z.file(f,b);return f});P.obs.push(c)}
  z.file('projet.json',JSON.stringify(P,null,1));
  const csv=['N;Plan;Piece;Lot;Entreprise;Observation;Statut;Relevee le;Levee le'].concat(P.obs.map(o=>{const l=p.lots.find(x=>x[0]===o.lot)||[];return [o.n,(plans.find(x=>x.id===o.planId)||{nom:'Hors plan'}).nom,o.piece,o.lot,l[2]||'',o.texte,STAT[o.statut],fmtD(o.cree),fmtD(o.leve)].map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')}));
  z.file('observations.csv','﻿'+csv.join('\n'));
  const blob=await z.generateAsync({type:'blob',compression:'STORE'},m=>{const e=$('#exMsg');if(e)e.textContent=`Préparation de l'export… ${Math.round(m.percent)} %`});
  deliver(blob,`${fsafe(p.nom)}_${today()}.zip`,'application/zip');
  }catch(e){console.error(e);const m=$('#exMsg');if(m)m.textContent='Échec de l\'export : '+(e&&e.message||e)+'. Faites une capture de ce message.';else toast('Échec de l\'export : '+(e&&e.message||e),10000)}
}
function deliver(blob,name,type){
  const url=URL.createObjectURL(blob);const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  dlg(`<div class="dh"><h2>Fichier prêt</h2></div><div class="db"><div><b>${esc(name)}</b> (${blob.size>1048576?(blob.size/1048576).toFixed(1)+' Mo':Math.round(blob.size/1024)+' Ko'})</div>
  ${navigator.share?'<button class="btn red" id="shr">Partager / Enregistrer dans Fichiers</button>':''}
  <a class="btn ${navigator.share?'':'red'}" id="dl" href="${url}" download="${esc(name)}">Télécharger</a>
  <div id="shMsg" style="font-size:13px;color:var(--mute)">${ios?'Sur iPad : touchez « Partager », puis « Enregistrer dans Fichiers », Mail, AirDrop ou OneDrive.':''}</div></div><div class="df"><button class="btn" data-close>Fermer</button></div>`);
  if($('#shr'))$('#shr').onclick=async()=>{const m=$('#shMsg');
    for(const t of [type,'application/octet-stream']){const f=new File([blob],name,{type:t});
      try{await navigator.share({files:[f]});m.textContent='Fichier partagé.';return}
      catch(e){if(e&&e.name==='AbortError'){m.textContent='Partage annulé.';return}m.textContent='Partage refusé ('+(e&&e.name||'erreur')+'), nouvel essai…'}}
    m.textContent='Le partage ne fonctionne pas ici : utilisez « Télécharger ».'};
}
function importZip(){
  const i=document.createElement('input');i.type='file';i.accept='.zip,application/zip';
  i.onchange=async()=>{const f=i.files[0];if(!f)return;try{const z=await JSZip.loadAsync(f);
    if(z.file('restore.json'))return restorePhotos(z);
    const P=JSON.parse(await z.file('projet.json').async('string'));
    if(!P.project)throw new Error('fichier non reconnu');
    if(await get('projects',P.project.id)&&!await confirmBox('Remplacer le projet « '+P.project.nom+' » ?','Ce projet existe déjà sur cette tablette. Il sera remplacé par le contenu du fichier.','Remplacer'))return;
    for(const o of await byProj('obs',P.project.id))await del('obs',o.id);for(const pl of await byProj('plans',P.project.id)){await del('plans',pl.id);dropUrl('plan'+pl.id)}
    if(P.project.coverFile&&z.file(P.project.coverFile)){P.project.cover=new Blob([await z.file(P.project.coverFile).async('blob')],{type:'image/jpeg'})}delete P.project.coverFile;if(P.project.fondFile&&z.file(P.project.fondFile)){P.project.fond=new Blob([await z.file(P.project.fondFile).async('blob')],{type:'image/jpeg'})}delete P.project.fondFile;await put('projects',P.project);
    for(const pl of P.plans){const b=await z.file(pl.file).async('blob');const c={...pl,blob:new Blob([b],{type:'image/'+(pl.file.endsWith('png')?'png':pl.file.endsWith('webp')?'webp':'jpeg')})};delete c.file;await put('plans',c)}
    for(const o of P.obs){const ph=[];for(const fp of o.photos||[]){const b=await z.file(fp).async('blob');ph.push(new Blob([b],{type:'image/jpeg'}))}await put('obs',{...o,photos:ph})}
    toast('Projet importé');location.hash='#/p/'+P.project.id;route()}catch(e){toast('Import impossible : '+e.message)}};
  i.click();
}


/* ================= remarques (compte rendu par lot) ================= */
const RSTAT=['À faire','Urgent','Rappel','En cours','Pour information','Fait'];
const chapters=p=>p.lots.some(l=>l[0]==='00')?p.lots:[['00','Généralités'],...p.lots];
const chapName=(p,c)=>c==='00'?'Généralités':lotName(p,c);
const remOpen=r=>!r.termine;
function remDialog(p,r,defaults,onSaved){
  const isNew=!r;r=r||{id:uid('m'),projectId:p.id,kind:'rem',planId:null,lot:'00',texte:'',assigne:'',pose:today(),limite:'',termine:'',rstat:'À faire',style:'normal',photos:[],cree:Date.now(),...defaults};
  let photos=[...(r.photos||[])];
  dlg(`<div class="dh"><h2>${isNew?'Nouvelle remarque':'Remarque'}</h2><button class="btn" data-close aria-label="Fermer">✕</button></div><div class="db">
  <div><label class="l">Description</label><textarea id="mT" rows="4">${esc(r.texte)}</textarea></div>
  <div class="row"><div><label class="l">Chapitre (lot)</label><select id="mL">${chapters(p).map(l=>`<option value="${esc(l[0])}" ${l[0]===r.lot?'selected':''}>${esc(l[0])} - ${esc(l[1])}</option>`).join('')}</select></div>
  <div><label class="l">Assigné à</label><select id="mA"><option value="">—</option>${p.intervenants.map(c=>`<option value="${esc(c.id)}" ${c.id===r.assigne?'selected':''}>${esc(cLabel(c)||c.role)}</option>`).join('')}</select></div></div>
  <div class="row"><div><label class="l">Date de pose</label><input type="date" id="mP" value="${esc(r.pose)}"></div><div><label class="l">Date limite (pour le)</label><input type="date" id="mD" value="${esc(r.limite)}"></div></div>
  <div class="row"><div><label class="l">Statut</label><select id="mS">${RSTAT.map(s=>`<option ${s===r.rstat?'selected':''}>${s}</option>`).join('')}</select></div><div><label class="l">Style</label><select id="mY"><option value="normal">Normal</option><option value="important" ${r.style==='important'?'selected':''}>Important (en rouge)</option></select></div></div>
  <div class="row" style="align-items:center"><label class="sw"><input type="checkbox" id="mF" ${r.termine?'checked':''}><span></span> Terminé</label><div><label class="l">Terminée le</label><input type="date" id="mFd" value="${esc(r.termine)}"></div></div>
  <div><label class="l">Photos</label><div class="photos" id="mPh"></div><input type="file" id="mIn" accept="image/*" multiple style="margin-top:8px"></div></div>
  <div class="df">${isNew?'':'<button class="btn left" id="mDel" style="color:var(--red)">Supprimer</button>'}<button class="btn" data-close>Annuler</button><button class="btn red" id="mOk">Enregistrer</button></div>`);
  const dp=()=>{$('#mPh').innerHTML=photos.map((b,i)=>`<div class="ph"><img src="${URL.createObjectURL(b)}" alt=""><button class="x" data-i="${i}" aria-label="Retirer">×</button></div>`).join('');D.querySelectorAll('#mPh .x').forEach(x=>x.onclick=()=>{photos.splice(+x.dataset.i,1);dp()})};dp();
  $('#mIn').onchange=async()=>{const fs=[...$('#mIn').files];for(const f of fs)photos.push(await shrink(f));$('#mIn').value='';dp();offerSave(fs,'#mIn')};
  $('#mF').onchange=()=>{if($('#mF').checked&&!$('#mFd').value)$('#mFd').value=today();if(!$('#mF').checked)$('#mFd').value='';if($('#mF').checked)$('#mS').value='Fait'};
  $('#mS').onchange=()=>{if($('#mS').value==='Fait'){$('#mF').checked=true;if(!$('#mFd').value)$('#mFd').value=today()}};
  setTimeout(()=>{if(isNew)$('#mT').focus()},50);
  $('#mOk').onclick=async()=>{const t=$('#mT').value.trim();if(!t){$('#mT').focus();return}
    Object.assign(r,{texte:t,lot:$('#mL').value,assigne:$('#mA').value,pose:$('#mP').value||today(),limite:$('#mD').value,rstat:$('#mS').value,style:$('#mY').value,termine:$('#mF').checked?($('#mFd').value||today()):'',photos,v:(r.v||0)+1});
    if(!r.assigne){const l=p.lots.find(x=>x[0]===r.lot);if(l&&l[3])r.assigne=l[3]}
    await put('obs',r);closeDlg();toast('Remarque enregistrée');onSaved&&onSaved()};
  if($('#mDel'))$('#mDel').onclick=async()=>{closeDlg();if(await confirmBox('Supprimer cette remarque ?',r.texte.slice(0,120))){await del('obs',r.id);onSaved&&onSaved()}};
}
function remTable(p,list,opts={}){
  if(!list.length)return '<div class="empty">Aucune remarque.</div>';
  const by={};for(const r of list)(by[r.lot]=by[r.lot]||[]).push(r);
  return Object.keys(by).sort((a,b)=>a.localeCompare(b,'fr',{numeric:true})).map(c=>{const l=p.lots.find(x=>x[0]===c);
    return `<div class="rgrp"><div class="rhd"><span class="dot" style="background:${esc(l?l[4]:'#888')}"></span>${esc(c==='00'&&!l?'Généralités':(l?`${parseInt(l[0])||l[0]} - ${l[1]}`:'Lot '+c).toUpperCase())}${l&&l[2]?` <span class="ent">${esc(l[2])}</span>`:''}</div>
    ${by[c].sort((a,b)=>(a.pose||'').localeCompare(b.pose||'')).map(r=>`<div class="rrow ${r.style==='important'?'imp':''} ${r.termine?'done':''}" data-m="${esc(r.id)}"><span class="rd">${isoFr(r.pose)}</span><span class="rt">${esc(r.texte)}${(r.photos||[]).length?` <span class="pill n">📷 ${r.photos.length}</span>`:''}${r.assigne&&contactOf(p,r.assigne)?`<br><small>→ ${esc(cLabel(contactOf(p,r.assigne)))}</small>`:''}</span><span class="rl">${r.limite?isoFr(r.limite):''}</span><span class="rs">${r.termine?'Fait le '+isoFr(r.termine):esc(r.rstat)}</span></div>`).join('')}</div>`}).join('');
}
async function remView(p){
  view.innerHTML=`<div class="wrap"><div class="row" style="align-items:end;margin-bottom:12px">
   <div><label class="l">Recherche</label><input type="text" id="q"></div>
   <div><label class="l">Chapitre</label><select id="fl"><option value="">Tous</option>${chapters(p).map(l=>`<option value="${esc(l[0])}">${esc(l[0])} - ${esc(l[1])}</option>`).join('')}</select></div>
   <div><label class="l">Afficher</label><select id="fs"><option value="ouv">En cours</option><option value="">Toutes</option><option value="fait">Terminées</option></select></div>
   <button class="btn red" id="add" style="flex:0 0 auto">+ Remarque</button></div>
   <div class="panel" style="padding:0" id="list"></div></div>`;
  let R=[];
  const draw=()=>{const q=$('#q').value.toLowerCase(),fl=$('#fl').value,fs=$('#fs').value;
    const L=R.filter(r=>(!fl||r.lot===fl)&&(!fs||(fs==='ouv'?remOpen(r):!remOpen(r)))&&(!q||r.texte.toLowerCase().includes(q)));
    $('#list').innerHTML=remTable(p,L);$('#list').querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>remDialog(p,R.find(x=>x.id===e.dataset.m),null,load))};
  const load=async()=>{R=(await byProj('obs',p.id)).filter(o=>o.kind==='rem');draw()};
  ['q','fl','fs'].forEach(i=>$('#'+i).oninput=draw);$('#add').onclick=()=>remDialog(p,null,{lot:$('#fl').value||'00'},load);await load();
}

/* ================= visites (réunions, OPR…) ================= */
const PHASES=['Suivi de chantier','OPR','Levée de réserves','Réception','GPA','Études'];
const PRES={P:'Présent',A:'Absent',E:'Excusé',R:'Retard','':'—'};
async function newVisite(p){
  const V=p.reports.slice().sort((a,b)=>(a.date||'').localeCompare(b.date||''));const last=V[V.length-1];
  const n=p.reports.reduce((m,r)=>Math.max(m,r.n||0),0)+1;
  const v=normV({id:uid('r'),n,date:last&&last.prochaine&&last.prochaine.date?last.prochaine.date:today(),objet:last?last.objet:'Réunion de chantier',phase:last?last.phase:'Suivi de chantier',planId:last?last.planId:'',notes:'',
    convoques:last?Object.fromEntries(Object.entries(last.prochaine.conv||{}).filter(([k,x])=>x&&x.on).map(([k])=>[k,true])):{},presences:{},penalites:{},diffusion:last?{...last.diffusion}:Object.fromEntries(p.intervenants.map(i=>[i.id,true])),prochaine:{date:'',heure:last?last.prochaine.heure:'09:00',conv:{}},signatures:false,inclObs:true,inclRem:true,cree:Date.now()});
  p.reports.push(v);await put('projects',p);return v;
}
async function visitesView(p,vid){
  const V=()=>p.reports.slice().sort((a,b)=>(b.date||'').localeCompare(a.date||'')||b.n-a.n);
  if(!vid&&V().length&&innerWidth>820){location.replace(`#/p/${p.id}/visites/${V()[0].id}`);return}
  const plans=(await byProj('plans',p.id)).sort((a,b)=>(a.ordre||0)-(b.ordre||0));
  view.innerHTML=`<div class="split"><aside class="vlist"><div class="vlh"><b>Visites</b><button class="btn red" id="vNew">+ Visite</button></div><div id="vItems"></div></aside><section class="vdet" id="vDet"></section></div>`;
  const items=()=>{$('#vItems').innerHTML=V().map(v=>`<a class="vit ${v.id===vid?'on':''}" href="#/p/${esc(p.id)}/visites/${esc(v.id)}"><b>${isoFr(v.date)}</b><span>${esc(v.objet)} · n°${v.n}</span><small>${esc((plans.find(x=>x.id===v.planId)||{}).nom||'')}${v.phase?' · '+esc(v.phase):''}</small></a>`).join('')||'<div class="empty">Aucune visite.<br>Touchez « + Visite » pour créer la première réunion.</div>'};items();
  $('#vNew').onclick=async()=>{const v=await newVisite(p);location.hash=`#/p/${p.id}/visites/${v.id}`};
  const v=p.reports.find(x=>x.id===vid);const det=$('#vDet');
  if(!v){det.innerHTML=V().length?'<div class="empty">Choisissez une visite.</div>':'';if(innerWidth<=820)det.hidden=true;return}
  if(innerWidth<=820)$('.vlist').hidden=true;
  let tm;const save=()=>{clearTimeout(tm);tm=setTimeout(async()=>{await put('projects',p);items()},400)};
  const I=p.intervenants;
  det.innerHTML=`<a class="btn ghost back" href="#/p/${esc(p.id)}/visites/">← Visites</a>
  <div class="row"><div><label class="l">Date de la visite *</label><input type="date" id="vD" value="${esc(v.date)}"></div><div><label class="l">Objet de la visite</label><input type="text" id="vO" list="dlObj" value="${esc(v.objet)}"><datalist id="dlObj"><option value="Réunion de chantier"><option value="OPR"><option value="Visite de chantier"><option value="Levée de réserves"><option value="Réception"></datalist></div><div style="flex:0 0 90px"><label class="l">N°</label><input type="text" id="vN" inputmode="numeric" value="${v.n}"></div></div>
  <div class="row"><div><label class="l">Zone de la visite</label><select id="vZ"><option value="">Tout le projet</option>${plans.map(x=>`<option value="${esc(x.id)}" ${x.id===v.planId?'selected':''}>${esc(x.nom)}</option>`).join('')}</select></div><div><label class="l">Phase de la visite</label><select id="vP">${PHASES.map(x=>`<option ${x===v.phase?'selected':''}>${x}</option>`).join('')}</select></div></div>
  <div><label class="l">Notes (en tête du rapport)</label><textarea id="vNo" rows="3">${esc(v.notes)}</textarea></div>
  <details class="acc" ${Object.keys(v.presences).length?'':'open'}><summary>Gérer les présences</summary><div class="tbl"><table class="t pres"><thead><tr><th>Contacts du projet</th><th>Convoqué</th><th>Présence</th><th>Pénalité</th><th>Diffusion</th></tr></thead><tbody>${I.map(c=>`<tr data-c="${esc(c.id)}"><td><b>${esc(c.contact||c.societe)}</b><br><small>${esc(c.role)}${c.contact&&c.societe?' · '+esc(c.societe):''}</small></td><td><label class="sw"><input type="checkbox" data-k="conv" ${v.convoques[c.id]?'checked':''}><span></span></label></td><td><select data-k="pres">${Object.entries(PRES).map(([k,l])=>`<option value="${k}" ${(v.presences[c.id]||'')===k?'selected':''}>${l}</option>`).join('')}</select></td><td><input type="text" data-k="pen" inputmode="decimal" value="${esc(v.penalites[c.id]||'')}" placeholder="0" style="width:80px"></td><td><label class="sw"><input type="checkbox" data-k="diff" ${v.diffusion[c.id]?'checked':''}><span></span></label></td></tr>`).join('')||`<tr><td colspan="5" class="empty">Ajoutez les contacts dans <a href="#/p/${esc(p.id)}/reglages">Informations</a>.</td></tr>`}</tbody></table></div>
   <div class="row" style="margin-top:8px"><button class="btn" id="allP" style="flex:0 0 auto">Tous les convoqués présents</button><button class="btn" id="addCt" style="flex:0 0 auto">+ Nouveau contact</button></div></details>
  <details class="acc"><summary>Remarques de la visite <span class="pill n" id="remN"></span></summary><div id="vRem"></div><div class="row" style="margin-top:8px"><button class="btn red" id="vAddR" style="flex:0 0 auto">+ Remarque</button><a class="btn" href="#/p/${esc(p.id)}/rem" style="flex:0 0 auto">Toutes les remarques</a></div></details>
  <details class="acc"><summary>Observations sur plan</summary><div id="vObs" style="font-size:14px;color:var(--mute)"></div><label class="sw" style="margin-top:8px"><input type="checkbox" id="vIO" ${v.inclObs?'checked':''}><span></span> Inclure les observations (plans repérés, photos) dans le rapport</label></details>
  <details class="acc"><summary>Signatures</summary><label class="sw"><input type="checkbox" id="vSig" ${v.signatures?'checked':''}><span></span> Ajouter un cadre de signatures (maître d'ouvrage, maître d'œuvre, entreprises présentes)</label></details>
  <details class="acc"><summary>Convocations à la prochaine réunion</summary><div class="row"><div><label class="l">Date de la prochaine visite</label><input type="date" id="nD" value="${esc(v.prochaine.date)}"></div><div><label class="l">Heure</label><input type="time" id="nH" value="${esc(v.prochaine.heure||'09:00')}"></div></div>
   <div class="tbl"><table class="t"><thead><tr><th>Contacts du projet</th><th>Convoqué</th><th>Heure</th></tr></thead><tbody>${I.map(c=>{const x=v.prochaine.conv[c.id]||{};return `<tr data-c="${esc(c.id)}"><td><b>${esc(c.contact||c.societe)}</b><br><small>${esc(c.role)}</small></td><td><label class="sw"><input type="checkbox" data-n="on" ${x.on?'checked':''}><span></span></label></td><td><input type="time" data-n="h" value="${esc(x.heure||'')}" style="width:120px"></td></tr>`}).join('')}</tbody></table></div><div class="row" style="margin-top:8px"><button class="btn" id="convSame" style="flex:0 0 auto">Convoquer les mêmes qu'aujourd'hui</button></div></details>
  <div class="panel" style="margin-top:14px;display:grid;gap:10px"><b>Rapport de la visite</b>
   <div class="row"><div><label class="l">Lot</label><select id="rL"><option value="">Tous les lots</option>${p.lots.map(l=>`<option value="${esc(l[0])}">${esc(l[0])} - ${esc(l[1])}${l[2]?' ('+esc(l[2])+')':''}</option>`).join('')}</select></div></div>
   <div class="row"><button class="btn red" id="rGo">Générer le rapport</button><button class="btn" id="rAll">Un PDF par entreprise</button></div><div id="rMsg" style="font-size:13px;color:var(--mute)"></div></div>
  <div style="text-align:right;margin:18px 0 30px"><button class="btn ghost" id="vDel" style="color:var(--red)">Supprimer la visite</button></div>`;
  const bind=(id,k,f=x=>x)=>{$(id).oninput=$(id).onchange=()=>{v[k]=f($(id).value);save()}};
  bind('#vD','date');bind('#vO','objet');bind('#vN','n',x=>parseInt(x)||v.n);bind('#vZ','planId');bind('#vP','phase');bind('#vNo','notes');
  $('#nD').onchange=()=>{v.prochaine.date=$('#nD').value;save()};$('#nH').onchange=()=>{v.prochaine.heure=$('#nH').value;save()};
  $('#vIO').onchange=()=>{v.inclObs=$('#vIO').checked;save()};$('#vSig').onchange=()=>{v.signatures=$('#vSig').checked;save()};
  det.querySelectorAll('.pres tr[data-c]').forEach(tr=>{const id=tr.dataset.c;tr.querySelector('[data-k=conv]').onchange=e=>{v.convoques[id]=e.target.checked;save()};tr.querySelector('[data-k=pres]').onchange=e=>{v.presences[id]=e.target.value;save()};tr.querySelector('[data-k=pen]').oninput=e=>{v.penalites[id]=e.target.value;save()};tr.querySelector('[data-k=diff]').onchange=e=>{v.diffusion[id]=e.target.checked;save()}});
  det.querySelectorAll('tr[data-c] [data-n]').forEach(inp=>{const id=inp.closest('tr').dataset.c;inp.onchange=()=>{const x=v.prochaine.conv[id]=v.prochaine.conv[id]||{};if(inp.dataset.n==='on'){x.on=inp.checked;if(x.on&&!x.heure){x.heure=v.prochaine.heure||'09:00';inp.closest('tr').querySelector('[data-n=h]').value=x.heure}}else x.heure=inp.value;save()}});
  $('#allP').onclick=()=>{for(const c of I)if(v.convoques[c.id]&&!v.presences[c.id])v.presences[c.id]='P';save();route()};
  $('#convSame').onclick=()=>{for(const c of I)if(v.presences[c.id]==='P'||v.convoques[c.id])v.prochaine.conv[c.id]={on:true,heure:v.prochaine.heure||'09:00'};save();setTimeout(route,450)};
  $('#addCt').onclick=()=>{dlg(`<div class="dh"><h2>Nouveau contact</h2></div><div class="db"><div class="row"><div><label class="l">Rôle</label><input type="text" id="cR" list="dlRole2"><datalist id="dlRole2">${ROLES.map(r=>`<option value="${esc(r)}">`).join('')}</datalist></div><div><label class="l">Contact</label><input type="text" id="cC"></div></div><div class="row"><div><label class="l">Société</label><input type="text" id="cS"></div><div><label class="l">E-mail</label><input type="text" id="cE"></div><div><label class="l">Téléphone</label><input type="text" id="cT"></div></div></div><div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="cOk">Ajouter</button></div>`);
    $('#cOk').onclick=async()=>{const c={id:uid('i'),role:$('#cR').value.trim(),contact:$('#cC').value.trim(),societe:$('#cS').value.trim(),email:$('#cE').value.trim(),tel:$('#cT').value.trim(),lots:''};if(!c.contact&&!c.societe)return;p.intervenants.push(c);v.convoques[c.id]=true;v.presences[c.id]='P';v.diffusion[c.id]=true;await put('projects',p);closeDlg();route()}};
  /* remarques de la visite : toutes celles en cours à cette date + celles terminées depuis la visite précédente */
  const prevDate=()=>{const pr=p.reports.filter(x=>x.id!==v.id&&(x.date||'')<(v.date||'')).sort((a,b)=>b.date.localeCompare(a.date))[0];return pr?pr.date:''};
  const loadRem=async()=>{const all=(await byProj('obs',p.id));const R=visitRems(all,v,prevDate());$('#remN').textContent=R.length;$('#vRem').innerHTML=remTable(p,R);$('#vRem').querySelectorAll('[data-m]').forEach(e=>e.onclick=()=>remDialog(p,all.find(x=>x.id===e.dataset.m),null,loadRem));
    const O=all.filter(o=>o.kind!=='rem'&&(!v.planId||o.planId===v.planId));$('#vObs').textContent=`${O.length} observation(s)${v.planId?' sur cette zone':''} : ${O.filter(o=>o.statut==='a_lever').length} à lever, ${O.filter(o=>o.statut==='encours').length} en cours, ${O.filter(o=>o.statut==='levee').length} levée(s).`};
  $('#vAddR').onclick=()=>remDialog(p,null,{pose:v.date||today(),visiteId:v.id},loadRem);await loadRem();
  const nm=lot=>`${fsafe(p.nom)}_${fsafe(v.objet)}_n${v.n}${lot?'_lot'+lot:''}_${v.date||today()}.pdf`;
  $('#rGo').onclick=async()=>{await put('projects',p);const m=$('#rMsg');m.textContent='Génération du rapport…';try{const lot=$('#rL').value;const {blob}=await buildVisitReport(p,v,lot,prevDate());m.textContent='';deliver(blob,nm(lot),'application/pdf')}catch(e){console.error(e);m.textContent='Échec : '+e.message}};
  $('#rAll').onclick=async()=>{await put('projects',p);const z=new JSZip();let c=0;const m=$('#rMsg');
    try{for(const l of p.lots){m.textContent='Lot '+l[0]+'…';const {blob,n}=await buildVisitReport(p,v,l[0],prevDate(),true);if(n){z.file(nm(l[0]),blob);c++}}
      if(!c){m.textContent='Aucune remarque ni observation par lot pour cette visite.';return}m.textContent='';deliver(await z.generateAsync({type:'blob'}),`${fsafe(v.objet)}_n${v.n}_par_entreprise.zip`,'application/zip')}catch(e){m.textContent='Échec : '+e.message}};
  $('#vDel').onclick=async()=>{if(!await confirmBox(`Supprimer la visite n°${v.n} du ${isoFr(v.date)} ?`,'Les remarques et observations sont conservées.'))return;p.reports=p.reports.filter(x=>x.id!==v.id);await put('projects',p);location.hash=`#/p/${p.id}/visites/`};
  leaveView=()=>{clearTimeout(tm);put('projects',p)};
}
function visitRems(all,v,prev){const D=v.date||'9999';return all.filter(o=>o.kind==='rem'&&(o.pose||'')<=D&&(!o.termine||(o.termine<=D&&(!prev||o.termine>prev))))}

/* ================= rapport de visite (PDF sur fond de page) ================= */
const pdfTxt=s=>String(s??'').replace(/œ/g,'oe').replace(/Œ/g,'OE').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/–|—/g,'-').replace(/…/g,'...').replace(/→/g,'->').replace(/[^\x00-\xFF\n]/g,'');
async function imgData(src,max,q=.82){const im=await loadImg(src);const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);return{d:c.toDataURL('image/jpeg',q),r:c.width/c.height}}
const FONDS={};let WLOGO=null;
async function buildVisitReport(p,v,lot,prev,onlyIf){
  const {jsPDF}=window.jspdf;const plans=(await byProj('plans',p.id)).sort((a,b)=>(a.ordre||0)-(b.ordre||0));const all=await byProj('obs',p.id);
  const R=visitRems(all,v,prev).filter(r=>!lot||r.lot===lot).sort((a,b)=>a.lot.localeCompare(b.lot,'fr',{numeric:true})||(a.pose||'').localeCompare(b.pose||''));
  const O=v.inclObs?all.filter(o=>o.kind!=='rem'&&(!v.planId||o.planId===v.planId||!o.planId)&&(!lot||o.lot===lot)&&(o.statut!=='levee'||(o.leve&&fmtISO(o.leve)<=(v.date||'9')&&(!prev||fmtISO(o.leve)>prev)))).sort((a,b)=>a.lot.localeCompare(b.lot,'fr',{numeric:true})||a.n-b.n):[];
  if(onlyIf&&!R.length&&!O.length)return{n:0};
  const key=p.fond?'p'+p.id+(p.fond.size||''):'def';if(!FONDS[key])FONDS[key]=await imgData(p.fond?burl('fond'+key,p.fond):'fond.jpg',1400,.85);const FD=FONDS[key];
  const doc=new jsPDF({unit:'mm',format:'a4'});const W=210,M=16,TOP=34,BOT=264;const RED=[215,25,32];const col=s=>s==='levee'?[31,138,76]:s==='encours'?[199,119,0]:RED;
  const bg=()=>doc.addImage(FD.d,'JPEG',0,0,210,297);
  const titre=`${v.objet} n°${v.n} du ${isoFr(v.date)}`;
  const head=()=>{doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(110);doc.text(pdfTxt(p.nom),M,14);doc.text(pdfTxt(titre+(lot?' - '+lotName(p,lot):'')),M,18)};
  const np=()=>{doc.addPage();bg();head();return TOP};
  const H2=(t,y)=>{if(y+16>BOT)y=np();doc.setFillColor(...RED);doc.rect(M,y,2,6,'F');doc.setFont('helvetica','bold');doc.setFontSize(11.5);doc.setTextColor(20);doc.text(pdfTxt(t),M+5,y+4.6);return y+10};
  /* page de garde : fond rouge, logo KARAKTER blanc */
  {if(!WLOGO){const im=await loadImg('logo_w.png');const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);WLOGO={d:c.toDataURL('image/png'),r:im.naturalWidth/im.naturalHeight}}
   doc.setFillColor(...RED);doc.rect(0,0,210,297,'F');const lh=46;doc.addImage(WLOGO.d,'PNG',(210-lh*WLOGO.r)/2,40,lh*WLOGO.r,lh);
   doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(24);const nl=doc.splitTextToSize(pdfTxt(p.nom),170);doc.text(nl,105,118,{align:'center'});let cy=118+nl.length*10;
   doc.setFont('helvetica','normal');doc.setFontSize(12);if(p.adresse){doc.text(pdfTxt(p.adresse),105,cy,{align:'center'});cy+=8}
   doc.setDrawColor(255);doc.setLineWidth(.6);doc.line(70,cy+6,140,cy+6);cy+=22;
   doc.setFont('helvetica','bold');doc.setFontSize(20);doc.text(pdfTxt(`${v.objet.toUpperCase()} N°${v.n}`),105,cy,{align:'center'});cy+=10;
   doc.setFont('helvetica','normal');doc.setFontSize(13);doc.text(pdfTxt(`du ${new Date((v.date||today())+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}`),105,cy,{align:'center'});cy+=8;
   const zn=(plans.find(x=>x.id===v.planId)||{}).nom;doc.setFontSize(11);doc.text(pdfTxt([v.phase,zn?'Zone '+zn:'',lot?lotName(p,lot):''].filter(Boolean).join('  -  ')),105,cy,{align:'center'});
   if(p.cover){const c=await imgData(p.cover,1600);const w=130,h=Math.min(w/c.r,80);const w2=h*c.r;doc.addImage(c.d,'JPEG',105-w2/2,cy+12,w2,h)}
   doc.setFontSize(9);doc.text(pdfTxt(`${p.redacteur||'KARAKTER architectes'} - 19, rue Docteur Soubise - 92260 Fontenay-aux-Roses`),105,282,{align:'center'});
   doc.setLineWidth(.2);doc.addPage()}
  bg();head();
  /* informations du projet */
  let y=TOP+2;doc.setFont('helvetica','bold');doc.setFontSize(18);doc.setTextColor(20);const tl=doc.splitTextToSize(pdfTxt(p.nom),W-2*M);doc.text(tl,M,y+6);y+=tl.length*7+3;
  doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(80);doc.text(pdfTxt([p.adresse,p.typeConstr].filter(Boolean).join('  -  ')),M,y+2);y+=8;
  doc.setFillColor(...RED);doc.rect(M,y,W-2*M,16,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(14);doc.text(pdfTxt(`${v.objet.toUpperCase()} N°${v.n}`),M+5,y+7);
  doc.setFont('helvetica','normal');doc.setFontSize(9.5);const zone=(plans.find(x=>x.id===v.planId)||{}).nom;doc.text(pdfTxt([`du ${isoFr(v.date)}`,v.phase,zone?'Zone : '+zone:'',lot?lotName(p,lot):''].filter(Boolean).join('   |   ')),M+5,y+12.8);y+=21;
  if(p.cover){const c=await imgData(p.cover,1400);const h=50,w=Math.min(W-2*M,h*c.r);doc.addImage(c.d,'JPEG',M,y,w,w/c.r);y+=w/c.r+5}
  doc.setFontSize(8.5);doc.setTextColor(90);doc.text(pdfTxt(`Rédacteur : ${p.redacteur||'KARAKTER architectes'}${p.numero?'  -  Affaire '+p.numero:''}`),M,y+2);y+=7;
  /* intervenants */
  y=H2('Intervenants',y);
  const I=p.intervenants.filter(c=>!lot||v.convoques[c.id]||v.presences[c.id]||c.lots===lot||!/^lot/i.test(c.role));
  const cw=[40,52,52,18,16];const hd=['Role','Contact / societe','E-mail & telephone','Presence','Conv.*'];
  const thead=()=>{doc.setFillColor(238,238,238);doc.rect(M,y,W-2*M,6.5,'F');doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(40);let x=M+1.5;hd.forEach((h,k)=>{doc.text(h,x,y+4.4);x+=cw[k]});y+=7.5};thead();
  doc.setFontSize(7.8);
  for(const c of I){const a=doc.splitTextToSize(pdfTxt(c.role),cw[0]-2),b=doc.splitTextToSize(pdfTxt([c.contact,c.societe].filter(Boolean).join('\n')),cw[1]-2),d=doc.splitTextToSize(pdfTxt([c.email,c.tel].filter(Boolean).join('\n')),cw[2]-2);
    const h=Math.max(a.length,b.length,d.length,1)*3.4+2.4;if(y+h>BOT){y=np();thead();doc.setFontSize(7.8)}
    let x=M+1.5;doc.setFont('helvetica','normal');doc.setTextColor(40);doc.text(a,x,y+3);x+=cw[0];doc.setFont('helvetica','bold');doc.text(b.slice(0,1),x,y+3);doc.setFont('helvetica','normal');doc.text(b.slice(1),x,y+6.4);x+=cw[1];doc.text(d,x,y+3);x+=cw[2];
    const pr=v.presences[c.id]||'';doc.setTextColor(...(pr==='P'?[31,138,76]:pr==='A'?RED:[110,110,110]));doc.text(pdfTxt(pr?PRES[pr]:(v.convoques[c.id]?'Convoque':'-')),x,y+3);x+=cw[3];
    const nx=v.prochaine.conv[c.id];doc.setTextColor(40);doc.text(nx&&nx.on?(nx.heure||'X'):'',x,y+3);
    y+=h;doc.setDrawColor(225);doc.line(M,y-.8,W-M,y-.8)}
  doc.setFontSize(7);doc.setTextColor(120);doc.text('* Convoque a la prochaine reunion'+(v.prochaine.date?` du ${isoFr(v.prochaine.date)}`:'')+(v.prochaine.heure?` (heure indiquee)`:''),M,y+3);y+=8;
  /* notes */
  if(v.notes&&v.notes.trim()){y=H2('Notes',y);doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.setTextColor(30);for(const ln of doc.splitTextToSize(pdfTxt(v.notes.trim()),W-2*M)){if(y+5>BOT)y=np();doc.text(ln,M,y+3);y+=4.6}y+=5}
  /* remarques par lot */
  if(v.inclRem&&R.length){y=H2('Remarques',y);let cur=null;
    for(const r of R){doc.setFontSize(9);const lines=doc.splitTextToSize(pdfTxt(r.texte),112);const ph=(r.photos||[]).slice(0,3);const h=lines.length*4.2+(r.assigne?4:0)+(ph.length?30:0)+3;
      if(r.lot!==cur){if(y+h+10>BOT)y=np();cur=r.lot;const l=p.lots.find(x=>x[0]===r.lot);doc.setFillColor(238,238,238);doc.rect(M,y,W-2*M,6.5,'F');if(l){doc.setFillColor(...hexRgb(l[4]));doc.rect(M,y,2.2,6.5,'F')}
        doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(20);doc.text(pdfTxt(r.lot==='00'&&!l?'GENERALITES':(l?`${parseInt(l[0])||l[0]} - ${l[1]}`.toUpperCase():'LOT '+r.lot)),M+4,y+4.5);if(l&&l[2]){doc.setFont('helvetica','normal');doc.text(pdfTxt(l[2]),W-M-2,y+4.5,{align:'right'})}y+=8.5;
        doc.setFont('helvetica','bold');doc.setFontSize(6.8);doc.setTextColor(120);doc.text('Note du',M+1,y);doc.text('Description',M+22,y);doc.text('Pour le',M+137,y);doc.text('Statut',M+158,y);y+=2.5}
      if(y+h>BOT)y=np();
      const imp=r.style==='important',done=!!r.termine;doc.setFont('helvetica',imp?'bold':'normal');doc.setFontSize(9);doc.setTextColor(...(done?[110,110,110]:imp?RED:[30,30,30]));
      doc.text(isoFr(r.pose),M+1,y+3.5);doc.text(lines,M+22,y+3.5);doc.text(r.limite?isoFr(r.limite):'',M+137,y+3.5);
      doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(...(done?[31,138,76]:(r.rstat==='Urgent'||imp)?RED:[60,60,60]));doc.text(pdfTxt(done?'Fait le '+isoFr(r.termine):r.rstat),M+158,y+3.5);
      let yy=y+3.5+lines.length*4.2;if(r.assigne&&contactOf(p,r.assigne)){doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(110);doc.text(pdfTxt('-> '+cLabel(contactOf(p,r.assigne))),M+22,yy);yy+=4}
      let px=M+22;for(let k=0;k<ph.length;k++){try{const d=await imgData(burl('ph'+r.id+'_'+k+'_'+(r.v||0),ph[k]),700,.78);const bh=27,bw=Math.min(40,bh*d.r);doc.addImage(d.d,'JPEG',px,yy-1,bw,bw/d.r);px+=bw+3}catch(e){}}
      y+=h;doc.setDrawColor(230);doc.line(M,y-1,W-M,y-1)}
    y+=4}
  /* observations sur plan */
  if(O.length){const imgs={};
    for(const pl of plans){const L=O.filter(o=>o.planId===pl.id);if(!L.length)continue;const im=await loadImg(burl('plan'+pl.id,pl.blob));imgs[pl.id]=im;
      const s=Math.min(1,2600/Math.max(pl.w,pl.h));const c=document.createElement('canvas');c.width=Math.round(pl.w*s);c.height=Math.round(pl.h*s);const x2=c.getContext('2d');x2.fillStyle='#fff';x2.fillRect(0,0,c.width,c.height);x2.drawImage(im,0,0,c.width,c.height);
      const rr=Math.max(9,c.width*.007);for(const o of L)pinOn(x2,o.x*s,o.y*s,rr,o);const iw=W-2*M;const ih=Math.min(iw*c.height/c.width,150);const iw2=ih*c.width/c.height;
      if(y+ih+14>BOT)y=np();y=H2('Observations - plan '+pl.nom,y);doc.addImage(c.toDataURL('image/jpeg',.85),'JPEG',M+(iw-iw2)/2,y,iw2,ih);doc.setDrawColor(180);doc.rect(M+(iw-iw2)/2,y,iw2,ih);y+=ih+5}
    if(y+30>BOT)y=np();else if(!plans.some(pl=>O.some(o=>o.planId===pl.id)))y=H2('Observations',y);let cur=null;
    for(const o of O){const pl=plans.find(x=>x.id===o.planId);doc.setFontSize(9.5);const ph=(o.photos||[])[0];const hasLoc=pl&&imgs[pl.id]&&o.x!=null;const tx0=M+11+(hasLoc?49:0)+(ph?53:0);
      const lines=doc.splitTextToSize(pdfTxt(o.texte||''),W-M-tx0);const H=Math.max(hasLoc||ph?39:0,lines.length*4.4+16);
      if(o.lot!==cur){if(y+H+11>BOT)y=np();cur=o.lot;doc.setFillColor(238,238,238);doc.rect(M,y,W-2*M,6.5,'F');doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(20);doc.text(pdfTxt(lotName(p,o.lot)),M+2,y+4.5);y+=9}
      if(y+H>BOT)y=np();
      {const pc=pinColor(p,o);doc.setFillColor(...hexRgb(pc));doc.circle(M+4.5,y+4.5,4,'F');doc.setTextColor(...hexRgb(inkOn(pc)))}doc.setFontSize(8.5);doc.setFont('helvetica','bold');doc.text(String(o.n),M+4.5,y+5.7,{align:'center'});
      let x0=M+11;
      if(hasLoc){const im=imgs[pl.id];const ww=Math.max(pl.w,pl.h)*.09,hh=ww*.7;const c=document.createElement('canvas');c.width=420;c.height=294;const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,420,294);cx.drawImage(im,o.x-ww/2,o.y-hh/2,ww,hh,0,0,420,294);pinOn(cx,210,147,14,o);doc.addImage(c.toDataURL('image/jpeg',.8),'JPEG',x0,y,46,32.2);doc.setDrawColor(180);doc.rect(x0,y,46,32.2);x0+=49}
      if(ph){try{const d=await imgData(burl('ph'+o.id+'_0_'+(o.v||0),ph),700,.8);const bh=34,bw=Math.min(50,bh*d.r);doc.addImage(d.d,'JPEG',x0,y,bw,bw/d.r)}catch(e){}x0+=53}
      doc.setTextColor(95);doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.text(pdfTxt([o.piece,pl?pl.nom:'Hors plan'].filter(Boolean).join(' - ')),x0,y+3);
      doc.setTextColor(20);doc.setFontSize(9.5);doc.text(lines,x0,y+8);const yy=y+8+lines.length*4.4;
      doc.setFontSize(7.5);doc.setTextColor(...col(o.statut));doc.setFont('helvetica','bold');doc.text(pdfTxt(STAT[o.statut]+(o.leve?' le '+fmtD(o.leve):'')),x0,yy+1);doc.setFont('helvetica','normal');doc.setTextColor(120);doc.text('Releve le '+fmtD(o.cree),x0,yy+5);
      y+=H;doc.setDrawColor(225);doc.line(M,y-2.5,W-M,y-2.5)}}
  /* prochaine réunion */
  if(v.prochaine.date){y+=3;if(y+22>BOT)y=np();doc.setDrawColor(...RED);doc.setLineWidth(.5);doc.rect(M,y,W-2*M,16);doc.setLineWidth(.2);doc.setFont('helvetica','bold');doc.setFontSize(10.5);doc.setTextColor(...RED);
    doc.text(pdfTxt(`Prochaine réunion : ${new Date(v.prochaine.date+'T12:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}${v.prochaine.heure?' à '+v.prochaine.heure.replace(':','h'):''}`),M+4,y+6.5);
    doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(70);const cv=p.intervenants.filter(c=>(v.prochaine.conv[c.id]||{}).on).map(c=>c.societe||c.contact);doc.text(doc.splitTextToSize(pdfTxt(cv.length?'Convoqués : '+[...new Set(cv)].join(', '):''),W-2*M-8).slice(0,1),M+4,y+12);y+=20}
  /* signatures */
  if(v.signatures){if(y+60>BOT)y=np();y=H2('Signatures',y);const S=p.intervenants.filter(c=>v.presences[c.id]==='P'&&(!lot||!/^lot/i.test(c.role)||c.lots===lot));const L=S.length?S:p.intervenants.slice(0,4);const bw=(W-2*M-6)/2;
    L.forEach((c,k)=>{const bx=M+(k%2)*(bw+6);if(k%2===0&&k>0)y+=34;if(y+32>BOT){y=np()}doc.setDrawColor(160);doc.rect(bx,y,bw,30);doc.setFont('helvetica','bold');doc.setFontSize(8.5);doc.setTextColor(30);doc.text(pdfTxt(c.role),bx+3,y+5);doc.setFont('helvetica','normal');doc.setTextColor(90);doc.text(pdfTxt(cLabel(c)),bx+3,y+9.5)});y+=36}
  const n=doc.getNumberOfPages();for(let i=2;i<=n;i++){doc.setPage(i);doc.setFontSize(7.5);doc.setTextColor(110);doc.text(`${i}/${n}`,W-M,282,{align:'right'})}
  return{blob:doc.output('blob'),n:R.length+O.length};
}
const fmtISO=t=>{const d=new Date(t);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const hexRgb=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return[136,136,136];const n=parseInt(m[1],16);return[n>>16,(n>>8)&255,n&255]};
/* couleur des pastilles : couleur du lot, gris quand la réserve est levée */
const GREY_LEVEE='#9aa0a6';
let CUR_P=null;
function lotColor(p,c){const l=((p||CUR_P||{}).lots||[]).find(x=>x[0]===c);return l&&l[4]?l[4]:'#d71920'}
const pinColor=(p,o)=>o.statut==='levee'?GREY_LEVEE:lotColor(p,o.lot);
const inkOn=h=>{const [r,g,b]=hexRgb(h);return (r*299+g*587+b*114)/1000>165?'#1a1a1a':'#ffffff'};
function pinStyle(el,p,o){const c=pinColor(p,o);el.style.background=c;el.style.color=inkOn(c);if(o.statut==='encours')el.style.boxShadow='0 0 0 3px #ffb020,0 2px 6px rgba(0,0,0,.35)'}
function pinOn(x,cx,cy,r,o){const pc=pinColor(null,o);x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=pc;x.fill();x.lineWidth=Math.max(2,r*.18);x.strokeStyle=o.statut==='encours'?'#ffb020':'#fff';x.stroke();
  x.fillStyle=inkOn(pc);x.font=`bold ${Math.round(r*1.05)}px Helvetica,Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(String(o.n),cx,cy+r*.05)}


/* ================= compte et synchronisation (Supabase) ================= */
const KC_DEFAULT={url:'https://oofxnqbuxsrrkygmbexy.supabase.co',key:'sb_publishable_SaTN75JXF2SmED7n7fxtCw_gom1GNZh'};
const Sync=(()=>{
  let cli=null,busy=false,tmr=null,state='';
  const cfg=()=>{if(KC_DEFAULT.url&&KC_DEFAULT.key)return KC_DEFAULT;try{const c=JSON.parse(localStorage.getItem('kc_cfg')||'null');return c&&c.url&&c.key?c:KC_DEFAULT}catch(e){return KC_DEFAULT}};
  const setCfg=c=>{try{localStorage.setItem('kc_cfg',JSON.stringify(c))}catch(e){}cli=null};
  function client(){const c=cfg();if(!c.url||!c.key||!window.supabase)return null;if(!cli){cli=window.supabase.createClient(c.url,c.key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'kc_auth'}})}return cli}
  async function user(){const c=client();if(!c)return null;try{const {data}=await c.auth.getSession();return data&&data.session?data.session.user:null}catch(e){return null}}
  const meta=async k=>((await get('meta',k))||{}).v;const setMeta=(k,v)=>req(st('meta','readwrite').put({k,v}));
  function show(t,cls){state=t;const e=$('#syncSt');if(e){e.textContent=t;e.className='pill '+(cls||'n');e.hidden=!t}}
  function pack(store,o){const d={...o};delete d._sync;const files=[],P={};
    const one=(f)=>{if(d[f] instanceof Blob){const b=d[f];const path=`${store}/${o.id}/${f}_${b.size}.${ext(b)}`;P[f]=path;files.push({path,blob:b})}delete d[f]};
    if(store==='projects'){one('cover');one('fond')}
    if(store==='plans')one('blob');
    if(store==='obs'){P.photos=(o.photos||[]).map((b,i)=>{const path=`photos/${o.id}/${i}_${b.size}.jpg`;files.push({path,blob:b});return path});delete d.photos}
    d._p=P;return{d,files}}
  async function unpack(c,store,data,loc,up){const r=JSON.parse(JSON.stringify(data||{}));const P=r._p||{};const LP=(loc&&loc._p)||{};
    const dl=async path=>{const {data:b,error}=await c.storage.from('files').download(path);if(error)throw new Error('photo/plan introuvable ('+path+')');up.add(path);return b};
    for(const f of ['cover','fond','blob']){if(!P[f])continue;r[f]=(LP[f]===P[f]&&loc[f])?loc[f]:await dl(P[f])}
    if(store==='obs'){r.photos=[];for(const path of P.photos||[]){const j=(LP.photos||[]).indexOf(path);r.photos.push(j>=0&&loc.photos&&loc.photos[j]?loc.photos[j]:await dl(path))}
      /* sécurité : ne jamais retirer des photos présentes sur l'appareil */
      if(loc&&(loc.photos||[]).length>r.photos.length){r.photos=loc.photos;r._p={...P,photos:LP.photos||[]};r._restored=1}}
    return r}
  async function pull(c,up){let since=await meta('lastPull')||'1970-01-01T00:00:00Z',n=0;
    for(;;){const {data,error}=await c.from('items').select('*').gt('updated_at',since).order('updated_at').limit(300);if(error)throw error;
      for(const it of data){since=it.updated_at;const store=it.store,id=it.id.slice(store.length+1);const loc=await get(store,id);
        if(it.deleted){if(loc&&(loc._mod||0)<=it.mod){await req(st(store,'readwrite').delete(id));n++}continue}
        if(loc&&(loc._mod||0)>=it.mod)continue;
        if(loc&&loc._sync!==loc._mod)continue; /* modification locale pas encore envoyée : on la garde, elle partira au prochain envoi */
        show('Réception… '+(n+1));const rec=await unpack(c,store,it.data,loc,up);rec._mod=it.mod;rec._sync=it.mod;if(rec._restored){delete rec._restored;rec._mod=Date.now()}await put(store,rec,true);n++}
      await setMeta('lastPull',since);if(data.length<300)break}
    return n}
  async function push(c,up){let n=0;
    for(const store of SYNCED){for(const o of await getAll(store)){if(o._sync&&o._sync===o._mod)continue;if(!o._mod)o._mod=2;
      const {d,files}=pack(store,o);show('Envoi… '+(n+1));
      for(const f of files){if(up.has(f.path))continue;const {error}=await c.storage.from('files').upload(f.path,f.blob,{upsert:true,contentType:f.blob.type||'image/jpeg'});if(error)throw error;up.add(f.path)}
      const {error}=await c.from('items').upsert({id:store+':'+o.id,store,project_id:store==='projects'?o.id:o.projectId,mod:o._mod,deleted:false,data:d});if(error)throw error;
      const cur=await get(store,o.id);if(cur&&(cur._mod===o._mod||!cur._mod)){cur._mod=o._mod;cur._sync=o._mod;await put(store,cur,true)}n++}}
    const tombs=await meta('tombs')||[];
    for(const t of tombs){if(await get(t.store,t.id))continue;const {error}=await c.from('items').upsert({id:t.store+':'+t.id,store:t.store,mod:t.t,deleted:true,data:null});if(error)throw error;n++}
    if(tombs.length)await setMeta('tombs',[]);return n}
  async function run(manual){
    if(busy||!db)return;const c=client();if(!c){show('');return}
    if(!navigator.onLine){show('Hors ligne','n');return}
    const u=await user();if(!u){show('Non connecté','n');if(manual)accountDialog();return}
    busy=true;show('Synchronisation…','n');
    try{if(!(await meta('modInit'))){for(const s of SYNCED)for(const o of await getAll(s))if(!o._mod){o._mod=2;await put(s,o,true)}await setMeta('modInit',1)}
      const up=new Set(await meta('uploaded')||[]);
      const a=await pull(c,up);const b=await push(c,up);await setMeta('uploaded',[...up]);await setMeta('lastSync',Date.now());
      show('Synchronisé '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}),'g');
      if(manual)toast(`Synchronisation terminée : ${a} reçu(s), ${b} envoyé(s)`);
      if(a&&!D.open&&!document.querySelector('dialog[open]')&&!(document.activeElement&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)))route()}
    catch(e){console.error(e);show('Erreur de synchro','r');if(manual)toast('Synchronisation impossible : '+(e.message||e),8000)}
    finally{busy=false}}
  function soon(){clearTimeout(tmr);tmr=setTimeout(()=>run(false),4000)}
  return{run,soon,client,user,cfg,setCfg,meta,get state(){return state}};
})();
async function addTomb(store,id){const t=(((await get('meta','tombs'))||{}).v)||[];t.push({store,id,t:Date.now()});await req(st('meta','readwrite').put({k:'tombs',v:t}))}
async function accountDialog(){
  const c=Sync.cfg(),u=await Sync.user();const last=await Sync.meta('lastSync');
  if(!c.url||!c.key){
    dlg(`<div class="dh"><h2>Serveur de synchronisation</h2></div><div class="db"><div style="font-size:14px;color:var(--mute)">Saisissez une seule fois les informations du projet Supabase (Project Settings → API).</div>
    <div><label class="l">URL du projet</label><input type="text" id="aU" placeholder="https://xxxx.supabase.co" value="${esc(c.url)}"></div>
    <div><label class="l">Clé « anon public »</label><input type="text" id="aK" value="${esc(c.key)}"></div></div>
    <div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="aOk">Enregistrer</button></div>`);
    $('#aOk').onclick=()=>{const url=$('#aU').value.trim().replace(/\/+$/,''),key=$('#aK').value.trim();if(!/^https:\/\/.+/.test(url)||key.length<20){toast('URL ou clé invalide');return}Sync.setCfg({url,key});accountDialog()};return}
  if(!u){
    dlg(`<div class="dh"><h2>Connexion</h2></div><div class="db"><div style="font-size:14px;color:var(--mute)">Connectez-vous avec le compte KARAKTER pour retrouver les projets sur tous vos appareils.</div>
    <div><label class="l">E-mail</label><input type="text" id="aE" inputmode="email" autocomplete="username" value="${esc(localStorage.getItem('kc_mail')||'')}"></div>
    <div><label class="l">Mot de passe</label><input type="password" id="aP" autocomplete="current-password" style="width:100%;min-height:44px;border:1px solid var(--line);border-radius:9px;padding:0 12px;font-size:16px"></div>
    <div id="aErr" style="color:var(--red);font-size:13px"></div></div>
    <div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="aIn">Se connecter</button></div>`);
    $('#aIn').onclick=async()=>{if(!navigator.onLine){$('#aErr').textContent='Pas de réseau : la connexion se fait une seule fois avec du réseau.';return}
      const b=$('#aIn');b.disabled=true;const {error}=await Sync.client().auth.signInWithPassword({email:$('#aE').value.trim(),password:$('#aP').value});b.disabled=false;
      if(error){$('#aErr').textContent='Connexion refusée : '+error.message;return}try{localStorage.setItem('kc_mail',$('#aE').value.trim())}catch(e){}closeDlg();toast('Connecté');Sync.run(true)};return}
  dlg(`<div class="dh"><h2>Compte</h2></div><div class="db"><div>Connecté : <b>${esc(u.email)}</b></div>
  <div style="font-size:14px;color:var(--mute)">Dernière synchronisation : ${last?fmtDT(last):'jamais'}<br>Les modifications sont envoyées automatiquement dès qu'il y a du réseau. Hors ligne, tout reste enregistré sur l'appareil et part à la prochaine connexion.</div>
  <button class="btn red" id="aSy">Synchroniser maintenant</button></div>
  <div class="df"><button class="btn left" id="aOut">Se déconnecter</button><button class="btn" data-close>Fermer</button></div>`);
  $('#aSy').onclick=()=>{closeDlg();Sync.run(true)};
  $('#aOut').onclick=async()=>{closeDlg();if(!await confirmBox('Se déconnecter ?','Les données restent sur cet appareil ; la synchronisation s\'arrête jusqu\'à la prochaine connexion.','Se déconnecter'))return;await Sync.client().auth.signOut();Sync.run(false);toast('Déconnecté')};
}
/* ================= démarrage ================= */
const netUp=()=>{$('#net').hidden=navigator.onLine;if(navigator.onLine&&typeof Sync!=='undefined')Sync.run(false)};setInterval(()=>Sync.run(false),180000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)Sync.run(false)});$('#bAcc').onclick=()=>accountDialog();addEventListener('online',netUp);addEventListener('offline',netUp);netUp();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('Nouvelle version installée : fermez et rouvrez l\'appli.',8000);had=true})}
(async()=>{try{db=await openDB();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();await seed();try{await migrateBlobs()}catch(e){console.warn(e)}route();setTimeout(()=>Sync.run(false),1500)}catch(e){view.innerHTML='<div class="empty">Stockage indisponible sur ce navigateur : '+esc(e.message)+'</div>'}})();
})();
