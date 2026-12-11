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
const getAll=n=>req(st(n,'readonly').getAll());
const byProj=(n,p)=>req(st(n,'readonly').index('projectId').getAll(p));
const get=(n,id)=>req(st(n,'readonly').get(id));
const put=(n,o)=>req(st(n,'readwrite').put(o));
const del=(n,id)=>req(st(n,'readwrite').delete(id));
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open('karakter-chantier',1);
  r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('projects',{keyPath:'id'});d.createObjectStore('plans',{keyPath:'id'}).createIndex('projectId','projectId');d.createObjectStore('obs',{keyPath:'id'}).createIndex('projectId','projectId');d.createObjectStore('meta',{keyPath:'k'})};
  r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
const URLS=new Map();
function burl(key,blob){if(!blob)return '';if(!URLS.has(key))URLS.set(key,URL.createObjectURL(blob));return URLS.get(key)}
function dropUrl(prefix){for(const [k,u] of URLS)if(k.startsWith(prefix)){URL.revokeObjectURL(u);URLS.delete(k)}}

/* projet d'exemple : Ecquevilly + reprise de l'ancienne version */
const ECQ_INT=[["Maître d'ouvrage","HANDI VAL DE SEINE","Jean-Laurent DENIS","","jeanlaurent.denis@hvs78.org"],["AMO","CUBIK AMO","","","contact@cubik-amo.fr"],["Maître d'œuvre","KARAKTER architectes","","01 43 50 13 28","karakterarchitectes@gmail.com"],["BET","IPEB (fluides)","","",""],["BET","INFRANEO (structure)","","",""],["Bureau de contrôle","SOCOTEC","","",""],["CSPS","SOCOTEC","Capucine MOUTON","06 66 50 27 45","capucine.mouton@socotec.com"],["Autre","GAYET SSI (coordination SSI)","","",""],
["Entreprise","GPR PARISIEN","Abbas FAKHAR","01 39 80 92 51","contact@gprparisien.com","01"],["Entreprise","DOUMER COUVERTURE","Bertrand JOLIBOIS","01 87 66 66 82","admin@doumer.fr","02"],["Entreprise","CUILLER FRÈRES","","","fsalive@cuiller.fr","03"],["Entreprise","MARCEL BLIN","Frédéric BLIN","02 32 39 46 98","technique@m-blin.fr","04"],["Entreprise","REVNOR","Philippe BOUGARD","01 30 63 31 51","accueil.revnor@orange.fr","05"],["Entreprise","BRITES DÉCOR","Nelson BRITES","01 60 27 29 29","nelson.brites@brites-decor.com","06"],["Entreprise","TECHNIVOLUTION","Aymerick BENSAI","01 60 02 89 52","technivolution@technivolution.com","07"],["Entreprise","DESORMEAUX Électricité","Julien GONCALVES","02 35 69 65 56","julien.goncalves@desormeaux-electricite.fr","08"],["Entreprise","KONE","Loic CRAQUELIN","06 78 76 60 41","Loic.Craquelin2@kone.com","09"]];
async function seed(){
  await seedV1();
  if(!(await get('meta','int1'))){const p=await get('projects','ecq');if(p&&!(p.intervenants||[]).length){p.intervenants=ECQ_INT.map(a=>({id:uid('i'),role:a[0],societe:a[1],contact:a[2],tel:a[3],email:a[4],lots:a[5]||''}));p.redacteur='KARAKTER architectes';await put('projects',p)}await put('meta',{k:'int1',v:1})}
}
async function seedV1(){
  if(await get('meta','seeded'))return;
  try{
    const lots=[['01','Démolition - Gros œuvre','GPR PARISIEN'],['02','Couverture','DOUMER'],['03','Menuiseries extérieures','CUILLER FRÈRES'],['04','Cloisons - Doublages - Faux plafonds - Menuiseries int.','MARCEL BLIN'],['05','Revêtements de sols et murs','REVNOR'],['06','Peinture - Nettoyage','BRITES DÉCOR'],['07','CVC - Plomberie - Désenfumage','TECHNIVOLUTION'],['08','Électricité CFO / CFA','DESORMEAUX'],['09','Ascenseurs','KONE']];
    const [blob,rooms]=await Promise.all([fetch('plan.webp').then(r=>r.blob()),fetch('rooms_ecq.json').then(r=>r.json())]);
    await put('projects',{id:'ecq',nom:'MAS Léon Herz - Ecquevilly',adresse:'2 rue du Parc, 78920 Ecquevilly',moa:'HANDI VAL DE SEINE',visite:'OPR',date:'2026-12-18',lots,pieces:[],cree:Date.now()});
    await put('plans',{id:'ecq-r4',projectId:'ecq',nom:'Niveau R+4 (ind. I)',blob,w:7224,h:1395,rooms,ordre:1});
    /* reprise des observations saisies avec la première version */
    try{const old=await new Promise((res)=>{const r=indexedDB.open('opr-r4',1);r.onupgradeneeded=()=>{r.result.createObjectStore('obs',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null)});
      if(old&&old.objectStoreNames.contains('obs')){const list=await req(old.transaction('obs','readonly').objectStore('obs').getAll());
        for(const o of list)await put('obs',{id:o.id,projectId:'ecq',planId:'ecq-r4',n:o.n,x:o.x,y:o.y,piece:o.piece,lot:o.lot,texte:o.texte,photos:o.photo?[o.photo]:[],statut:o.statut||'a_lever',cree:o.cree,leve:o.leve||null});old.close()}}catch(e){}
    await put('meta',{k:'seeded',v:1});
  }catch(e){console.warn(e)}
}

const fsafe=t=>String(t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 _-]/g,'').trim().replace(/\s+/g,'_');
function norm(p){if(!p)return p;p.lots=p.lots||[];p.intervenants=p.intervenants||[];p.reports=p.reports||[];p.pieces=p.pieces||[];return p}
/* ================= navigation ================= */
const view=$('#view');let leaveView=null;
function setTop(title,sub,btns=''){$('#tTitle').textContent=title;$('#tSub').textContent=sub||'';$('#topBtns').innerHTML=btns}
function setTabs(pid,on){const t=$('#tabs');if(!pid){t.hidden=true;return}t.hidden=false;
  t.innerHTML=[['plans','Plans'],['obs','Observations'],['rapport','Rapports'],['reglages','Projet']].map(([k,l])=>`<a href="#/p/${esc(pid)}/${k}" class="${on===k?'on':''}">${l}</a>`).join('')}
async function route(){
  if(leaveView){leaveView();leaveView=null}
  const h=location.hash.replace(/^#\/?/,'').split('/');
  try{
    if(h[0]==='p'&&h[1]){const p=norm(await get('projects',h[1]));if(!p){location.hash='#/';return}
      if(h[2]==='plan'&&h[3])return planView(p,h[3],h[4]);
      const tab=h[2]||'plans';
      setTop(p.nom,[p.adresse,p.visite&&(p.visite+(p.date?' du '+isoFr(p.date):''))].filter(Boolean).join(' · '),'<a class="btn" href="#/">← Projets</a>');
      setTabs(p.id,tab);
      if(tab==='obs')return obsView(p);if(tab==='rapport')return h[3]?reportEdit(p,h[3]):reportsList(p);if(tab==='reglages')return settingsView(p);return plansView(p)}
    return homeView()
  }catch(e){console.error(e);view.innerHTML='<div class="empty">Erreur : '+esc(e.message)+'</div>'}
}
addEventListener('hashchange',route);

/* ================= accueil : projets ================= */
async function homeView(){
  setTop('Projets','KARAKTER · visites de chantier et OPR','<button class="btn" id="bImp">Importer</button>');setTabs(null);
  const [ps,plans,obs]=await Promise.all([getAll('projects'),getAll('plans'),getAll('obs')]);
  ps.sort((a,b)=>(b.cree||0)-(a.cree||0));
  view.innerHTML=`<div class="wrap"><div class="grid">${ps.map(p=>{const pl=plans.filter(x=>x.projectId===p.id).sort((a,b)=>(a.ordre||0)-(b.ordre||0))[0];const o=obs.filter(x=>x.projectId===p.id);const op=o.filter(x=>x.statut!=='levee').length;
    return `<button class="card" data-p="${esc(p.id)}"><div class="thumb" style="background-image:url('${p.cover?burl('cov'+p.id+(p.cover.size||''),p.cover):pl?burl('plan'+pl.id,pl.blob):''}');${p.cover?'background-size:cover':''}"></div><h3>${esc(p.nom)}</h3><div class="meta">${esc(p.adresse||'')}</div><div class="pills"><span class="pill n">${esc(p.visite||'Visite')}${p.date?' '+isoFr(p.date):''}</span><span class="pill">${op} à lever</span><span class="pill g">${o.length-op} levée(s)</span></div></button>`}).join('')}
    <button class="card add" id="bNew">+ Nouveau projet</button></div></div>`;
  view.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>location.hash='#/p/'+b.dataset.p);
  $('#bNew').onclick=()=>projectDialog();
  $('#bImp').onclick=importZip;
}
function lotsToText(l){return l.map(x=>x.join(' | ')).join('\n')}
function textToLots(t){return t.split('\n').map(s=>s.trim()).filter(Boolean).map((s,i)=>{const a=s.split('|').map(x=>x.trim());return [a[0]||String(i+1).padStart(2,'0'),a[1]||'',a[2]||'']})}
function projectDialog(){
  dlg(`<div class="dh"><h2>Nouveau projet</h2></div><form class="db" id="f">
  <div><label class="l">Nom du projet</label><input type="text" id="pNom" required placeholder="Ex. : Groupe scolaire - Étampes"></div>
  <div><label class="l">Adresse</label><input type="text" id="pAdr"></div>
  <div class="row"><div><label class="l">Maître d'ouvrage</label><input type="text" id="pMoa"></div><div><label class="l">Type de visite</label><select id="pVis"><option>OPR</option><option>Visite de chantier</option><option>Levée de réserves</option><option>Réception</option><option>GPA</option></select></div><div><label class="l">Date</label><input type="date" id="pDate" value="${today()}"></div></div>
  <div><label class="l">Lots (un par ligne : numéro | intitulé | entreprise)</label><textarea id="pLots" rows="8">${esc(lotsToText(DEFAULT_LOTS))}</textarea></div>
  <div class="m" style="font-size:13px;color:var(--mute)">Ensuite : ajoutez les plans (image ou PDF) dans l'onglet Plans, et les intervenants (AMO, BET, entreprises…) dans l'onglet Projet.</div>
  </form><div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="ok">Créer le projet</button></div>`);
  $('#ok').onclick=async()=>{const nom=$('#pNom').value.trim();if(!nom){$('#pNom').focus();return}
    const p={id:uid('p'),nom,adresse:$('#pAdr').value.trim(),moa:$('#pMoa').value.trim(),visite:$('#pVis').value,date:$('#pDate').value,lots:textToLots($('#pLots').value),pieces:[],reports:[],redacteur:'KARAKTER architectes',cree:Date.now(),
      intervenants:[...($('#pMoa').value.trim()?[{id:uid('i'),role:"Maître d'ouvrage",societe:$('#pMoa').value.trim(),contact:'',tel:'',email:'',lots:''}]:[]),{id:uid('i'),role:"Maître d'œuvre",societe:'KARAKTER architectes',contact:'',tel:'01 43 50 13 28',email:'karakterarchitectes@gmail.com',lots:''}]};
    await put('projects',p);closeDlg();location.hash='#/p/'+p.id+'/plans'};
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
async function pdfToImage(file,page){
  const lib=window.pdfjsLib;if(!lib)throw new Error('lecteur PDF indisponible');lib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
  const doc=await lib.getDocument({data:await file.arrayBuffer()}).promise;const pg=await doc.getPage(Math.min(Math.max(1,page),doc.numPages));
  const v1=pg.getViewport({scale:1});const s=Math.min(6000/Math.max(v1.width,v1.height),8);const v=pg.getViewport({scale:s});
  const c=document.createElement('canvas');c.width=Math.round(v.width);c.height=Math.round(v.height);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:x,viewport:v}).promise;const blob=await canvasBlob(c,'image/jpeg',.88);return{blob,w:c.width,h:c.height}}
const canvasBlob=(c,t,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('image trop grande pour cet appareil')),t,q));
const loadImg=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('image illisible'));i.src=typeof src==='string'?src:URL.createObjectURL(src)});
async function shrink(f,max=1600){try{const im=await loadImg(f);const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);c.getContext('2d').drawImage(im,0,0,c.width,c.height);return await canvasBlob(c,'image/jpeg',.82)}catch(e){return f}}

/* ================= vue plan (annotation) ================= */
async function planView(p,plid,openId){
  const pl=await get('plans',plid);if(!pl){location.hash='#/p/'+p.id;return}
  setTop(p.nom,pl.nom,`<a class="btn" href="#/p/${esc(p.id)}/plans">← Plans</a>`);setTabs(p.id,'plans');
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
    for(const o of OBS){const b=document.createElement('button');b.className=`pin ${o.statut}${vis(o)?'':' dim'}`;b.style.left=o.x+'px';b.style.top=o.y+'px';b.textContent=o.n;b.onclick=()=>detail(o.id);pins.append(b)}
    if(tmp){const b=document.createElement('div');b.className='pin tmp';b.style.left=tmp.x+'px';b.style.top=tmp.y+'px';b.textContent='+';pins.append(b)}
    const list=$('#list');list.innerHTML=listHTML(OBS.filter(vis),p);
    list.querySelectorAll('[data-o]').forEach(li=>li.onclick=()=>{const o=OBS.find(x=>x.id===li.dataset.o);zoomTo(o.x,o.y,win,win*.75);detail(o.id)});
  }
  async function load(){ALL=await byProj('obs',p.id);OBS=ALL.filter(o=>o.planId===pl.id).sort((a,b)=>a.n-b.n);render()}
  function detail(id){const o=OBS.find(x=>x.id===id);if(o)detailDialog(p,pl,o,ALL,load)}
  await load();
  if(openId){const o=OBS.find(x=>x.id===openId);if(o){zoomTo(o.x,o.y,win,win*.75);detail(o.id)}}
}
function listHTML(list,p,showPlan,plans){
  if(!list.length)return '<div class="empty">Aucune observation. Touchez « + Observation » puis l\'endroit sur le plan.</div>';
  return list.map(o=>`<li data-o="${esc(o.id)}"><span class="no ${o.statut}">${o.n}</span><div><div class="m">${esc(o.piece||'')}${showPlan&&plans?' · '+esc((plans.find(x=>x.id===o.planId)||{}).nom||'Hors plan'):''} · Lot ${esc(o.lot)} · ${STAT[o.statut]}</div><div class="t">${esc(o.texte)}</div></div>${o.photos&&o.photos[0]?`<img loading="lazy" alt="" src="${burl('ph'+o.id+'_0_'+(o.v||0),o.photos[0])}">`:'<span></span>'}</li>`).join('')}
const lotEnt=(p,c)=>{const l=p.lots.find(x=>x[0]===c);if(l&&l[2])return l[2];const i=(p.intervenants||[]).find(i=>i.role==='Entreprise'&&(i.lots||'').split(/[,;\s]+/).some(x=>x===c||x.padStart(2,'0')===c));return i?i.societe:''};
const lotName=(p,c)=>{const l=p.lots.find(x=>x[0]===c);const e=lotEnt(p,c);return l?`Lot ${l[0]} – ${l[1]}${e?' · '+e:''}`:'Lot '+c};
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
  $('#oPh').onchange=async()=>{for(const f of $('#oPh').files)photos.push(await shrink(f));$('#oPh').value='';drawPh()};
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
  dlg(`<div class="dh"><span class="no ${o.statut}" style="width:40px;height:40px">${o.n}</span><h2>${esc(o.piece||'Observation')}</h2><button class="btn" data-close aria-label="Fermer">✕</button></div><div class="db">
  ${ph.length?`<img class="big" id="dBig" alt="Photo"><div class="photos" id="dTh">${ph.length>1?ph.map((b,i)=>`<img data-i="${i}" src="${burl('ph'+o.id+'_'+i+'_'+(o.v||0),b)}" alt="" style="width:64px;height:64px;cursor:pointer">`).join(''):''}</div>`:'<div class="empty" style="padding:10px">Pas de photo</div>'}
  <div style="font-size:16px;overflow-wrap:anywhere">${esc(o.texte)}</div>
  <div style="font-size:13px;color:var(--mute)">${esc(lotName(p,o.lot))}<br>${esc(pl?pl.nom:'Hors plan')} · relevée le ${fmtDT(o.cree)}${o.leve?' · levée le '+fmtDT(o.leve):''}</div>
  <div class="seg" id="dSt">${Object.entries(STAT).map(([k,v])=>`<button type="button" data-s="${k}" class="${o.statut===k?'on':''}">${v}</button>`).join('')}</div></div>
  <div class="df"><button class="btn left" id="dDel">Supprimer</button><button class="btn" id="dEdit">Modifier</button><button class="btn" data-close>Fermer</button></div>`);
  const show=i=>{cur=i;$('#dBig').src=burl('ph'+o.id+'_'+i+'_'+(o.v||0),ph[i])};if(ph.length)show(0);
  D.querySelectorAll('#dTh img').forEach(im=>im.onclick=()=>show(+im.dataset.i));
  D.querySelectorAll('#dSt button').forEach(b=>b.onclick=async()=>{if(o.statut===b.dataset.s)return;o.statut=b.dataset.s;o.leve=o.statut==='levee'?Date.now():null;await put('obs',o);D.querySelectorAll('#dSt button').forEach(x=>x.classList.toggle('on',x===b));D.querySelector('.dh .no').className='no '+o.statut;await reload()});
  $('#dEdit').onclick=()=>{closeDlg();setTimeout(()=>obsDialog(p,pl,o,o,ALL,null,reload),0)};
  $('#dDel').onclick=async()=>{closeDlg();if(await confirmBox(`Supprimer l'observation ${o.n} ?`,'La pastille et ses photos seront supprimées. Les autres numéros ne changent pas.')){await del('obs',o.id);await reload();toast('Observation supprimée')}};
}

/* ================= onglet observations ================= */
async function obsView(p){
  const [plans,obs]=await Promise.all([byProj('plans',p.id),byProj('obs',p.id)]);obs.sort((a,b)=>a.n-b.n);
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

/* ================= onglet projet (infos, intervenants, lots) ================= */
const ROLES=["Maître d'ouvrage","AMO","Maître d'œuvre","BET","Bureau de contrôle","CSPS","OPC","Entreprise","Concessionnaire","Exploitant / utilisateur","Autre"];
function settingsView(p){
  let INT=JSON.parse(JSON.stringify(p.intervenants||[])),LOTS=JSON.parse(JSON.stringify(p.lots||[]));let cover=p.cover||null;
  view.innerHTML=`<div class="wrap">
  <h2 class="sec" style="margin-top:0">Informations</h2><div class="panel" style="display:grid;gap:12px">
  <div class="row"><div style="flex:2 1 300px"><label class="l">Nom du projet</label><input type="text" id="sNom" value="${esc(p.nom)}"></div><div><label class="l">N° d'affaire</label><input type="text" id="sNum" value="${esc(p.numero||'')}"></div></div>
  <div><label class="l">Adresse</label><input type="text" id="sAdr" value="${esc(p.adresse||'')}"></div>
  <div class="row"><div><label class="l">Type de visite par défaut</label><select id="sVis">${['OPR','Visite de chantier','Levée de réserves','Réception','GPA','Réunion de chantier'].map(v=>`<option ${v===(p.visite||'')?'selected':''}>${v}</option>`).join('')}</select></div><div><label class="l">Date</label><input type="date" id="sDate" value="${esc(p.date||'')}"></div><div><label class="l">Rédacteur</label><input type="text" id="sRed" value="${esc(p.redacteur||'KARAKTER architectes')}"></div></div>
  <div><label class="l">Photo du projet (couverture des rapports)</label><div class="row" style="align-items:center"><div class="photos" id="sCov" style="flex:0 0 auto"></div><input type="file" id="sCovIn" accept="image/*"></div></div></div>
  <h2 class="sec">Intervenants</h2><div class="panel"><div id="sInt"></div><button class="btn" id="addInt" style="margin-top:10px">+ Ajouter un intervenant</button></div>
  <h2 class="sec">Lots</h2><div class="panel"><div id="sLots"></div><button class="btn" id="addLot" style="margin-top:10px">+ Ajouter un lot</button></div>
  <h2 class="sec">Pièces proposées à la saisie</h2><div class="panel"><textarea id="sPieces" rows="4" placeholder="Une pièce par ligne (facultatif)">${esc((p.pieces||[]).join('\n'))}</textarea></div>
  <div style="position:sticky;bottom:0;padding:12px 0;background:var(--paper)"><button class="btn red" id="sSave" style="width:100%">Enregistrer le projet</button></div>
  <h2 class="sec">Plans</h2><div class="panel" id="sPlans"></div>
  <h2 class="sec">Sauvegarde</h2><div class="panel row"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)">Le fichier .zip contient le projet, ses plans, ses observations, ses rapports et ses photos : sauvegarde, transfert vers une autre tablette (bouton « Importer » de l'accueil) ou envoi pour produire des fiches.</div><button class="btn" id="sExp">Exporter le projet (.zip)</button></div>
  <h2 class="sec">Zone sensible</h2><div class="panel row"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)">Supprime le projet, ses plans, ses observations et ses photos de cette tablette. Exportez-le d'abord si besoin.</div><button class="btn" id="sDel" style="color:var(--red)">Supprimer le projet</button></div></div>`;
  const drawCov=()=>{$('#sCov').innerHTML=cover?`<div class="ph"><img src="${URL.createObjectURL(cover)}" alt=""><button class="x" id="covX" aria-label="Retirer">×</button></div>`:'';if($('#covX'))$('#covX').onclick=()=>{cover=null;drawCov()}};drawCov();
  $('#sCovIn').onchange=async()=>{const f=$('#sCovIn').files[0];if(f)cover=await shrink(f,1800);drawCov()};
  const ents=()=>INT.filter(i=>i.role==='Entreprise'&&i.societe).map(i=>i.societe);
  function drawInt(){
    $('#sInt').innerHTML=INT.length?INT.map((it,i)=>`<div class="irow" data-i="${i}" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) 46px;gap:8px;padding:10px 0;border-bottom:1px solid var(--line);align-items:end">
      <div><label class="l">Rôle</label><select data-f="role">${ROLES.map(r=>`<option ${r===it.role?'selected':''}>${esc(r)}</option>`).join('')}</select></div>
      <div><label class="l">Société</label><input type="text" data-f="societe" value="${esc(it.societe||'')}"></div>
      <div><label class="l">Représentant</label><input type="text" data-f="contact" value="${esc(it.contact||'')}"></div>
      <div style="grid-row:1/3;grid-column:4;align-self:center"><button class="btn" data-del aria-label="Retirer" style="width:46px;padding:0">✕</button></div>
      <div><label class="l">Téléphone</label><input type="text" data-f="tel" inputmode="tel" value="${esc(it.tel||'')}"></div>
      <div><label class="l">E-mail</label><input type="text" data-f="email" inputmode="email" value="${esc(it.email||'')}"></div>
      <div><label class="l">Lot(s)</label><input type="text" data-f="lots" placeholder="ex. 03, 04" value="${esc(it.lots||'')}"></div></div>`).join(''):'<div class="empty">Aucun intervenant</div>';
    $('#sInt').querySelectorAll('.irow').forEach(r=>{const it=INT[+r.dataset.i];r.querySelectorAll('[data-f]').forEach(f=>f.oninput=()=>{it[f.dataset.f]=f.value;if(f.dataset.f==='role'||f.dataset.f==='societe')drawLots()});r.querySelector('[data-del]').onclick=()=>{INT.splice(+r.dataset.i,1);drawInt();drawLots()}})}
  function drawLots(){
    $('#sLots').innerHTML=`<datalist id="dlEnt">${ents().map(e=>`<option value="${esc(e)}">`).join('')}</datalist>`+(LOTS.length?LOTS.map((l,i)=>`<div class="lrow" data-i="${i}" style="display:grid;grid-template-columns:70px minmax(0,2fr) minmax(0,1.4fr) auto;gap:8px;padding:6px 0;align-items:center">
      <input type="text" data-f="0" value="${esc(l[0])}" aria-label="N°"><input type="text" data-f="1" value="${esc(l[1])}" aria-label="Intitulé"><input type="text" data-f="2" list="dlEnt" value="${esc(l[2]||'')}" placeholder="Entreprise" aria-label="Entreprise"><button class="btn" data-del aria-label="Retirer">✕</button></div>`).join(''):'<div class="empty">Aucun lot</div>');
    $('#sLots').querySelectorAll('.lrow').forEach(r=>{const l=LOTS[+r.dataset.i];r.querySelectorAll('[data-f]').forEach(f=>f.oninput=()=>{l[+f.dataset.f]=f.value});r.querySelector('[data-del]').onclick=()=>{LOTS.splice(+r.dataset.i,1);drawLots()}})}
  drawInt();drawLots();
  $('#addInt').onclick=()=>{INT.push({id:uid('i'),role:'Entreprise',societe:'',contact:'',tel:'',email:'',lots:''});drawInt();const r=$('#sInt').lastElementChild;if(r)r.scrollIntoView({block:'center'})};
  $('#addLot').onclick=()=>{const n=LOTS.reduce((m,l)=>Math.max(m,parseInt(l[0])||0),0)+1;LOTS.push([String(n).padStart(2,'0'),'','']);drawLots()};
  $('#sSave').onclick=async()=>{
    for(const it of INT){if(it.role==='Entreprise'&&it.societe&&it.lots)for(const c of it.lots.split(/[,;\s]+/).filter(Boolean)){const l=LOTS.find(x=>x[0]===c.padStart(2,'0')||x[0]===c);if(l&&!l[2])l[2]=it.societe}}
    Object.assign(p,{nom:$('#sNom').value.trim()||p.nom,numero:$('#sNum').value.trim(),adresse:$('#sAdr').value.trim(),visite:$('#sVis').value,date:$('#sDate').value,redacteur:$('#sRed').value.trim(),cover,intervenants:INT.filter(i=>i.societe||i.contact),lots:LOTS.filter(l=>l[0]||l[1]),pieces:$('#sPieces').value.split('\n').map(s=>s.trim()).filter(Boolean)});
    p.moa=(p.intervenants.find(i=>i.role==="Maître d'ouvrage")||{}).societe||p.moa||'';
    await put('projects',p);dropUrl('cov'+p.id);toast('Projet enregistré');route()};
  $('#sExp').onclick=()=>exportZip(p);
  $('#sDel').onclick=async()=>{if(!await confirmBox('Supprimer le projet « '+p.nom+' » ?','Toutes les observations, rapports et photos de ce projet seront effacés de la tablette.'))return;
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
  toast('Préparation de l\'export…',8000);
  const z=new JSZip();const plans=await byProj('plans',p.id),obs=await byProj('obs',p.id);
  const pj={...p};delete pj.cover;if(p.cover){z.file('cover.jpg',p.cover);pj.coverFile='cover.jpg'}
  const P={format:'karakter-chantier-1',export:new Date().toISOString(),project:pj,plans:[],obs:[]};
  for(const pl of plans){const f=`plans/${pl.id}.${ext(pl.blob)}`;z.file(f,pl.blob);const c={...pl};delete c.blob;c.file=f;P.plans.push(c)}
  for(const o of obs.sort((a,b)=>a.n-b.n)){const c={...o};c.photos=(o.photos||[]).map((b,i)=>{const f=`photos/${String(o.n).padStart(3,'0')}_${i+1}.jpg`;z.file(f,b);return f});P.obs.push(c)}
  z.file('projet.json',JSON.stringify(P,null,1));
  const csv=['N;Plan;Piece;Lot;Entreprise;Observation;Statut;Relevee le;Levee le'].concat(P.obs.map(o=>{const l=p.lots.find(x=>x[0]===o.lot)||[];return [o.n,(plans.find(x=>x.id===o.planId)||{nom:'Hors plan'}).nom,o.piece,o.lot,l[2]||'',o.texte,STAT[o.statut],fmtD(o.cree),fmtD(o.leve)].map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')}));
  z.file('observations.csv','﻿'+csv.join('\n'));
  const blob=await z.generateAsync({type:'blob'});
  deliver(blob,`${fsafe(p.nom)}_${today()}.zip`,'application/zip');
}
function deliver(blob,name,type){
  const f=new File([blob],name,{type});const url=URL.createObjectURL(blob);
  dlg(`<div class="dh"><h2>Fichier prêt</h2></div><div class="db"><div>${esc(name)} (${Math.round(blob.size/1024)} Ko)</div>
  <a class="btn red" href="${url}" download="${esc(name)}" target="_blank" rel="noopener">Ouvrir / télécharger</a>${navigator.canShare&&navigator.canShare({files:[f]})?'<button class="btn" id="shr">Partager (mail, AirDrop, Fichiers…)</button>':''}</div><div class="df"><button class="btn" data-close>Fermer</button></div>`);
  if($('#shr'))$('#shr').onclick=()=>navigator.share({files:[f],title:name}).catch(()=>{});
}
function importZip(){
  const i=document.createElement('input');i.type='file';i.accept='.zip,application/zip';
  i.onchange=async()=>{const f=i.files[0];if(!f)return;try{const z=await JSZip.loadAsync(f);const P=JSON.parse(await z.file('projet.json').async('string'));
    if(!P.project)throw new Error('fichier non reconnu');
    if(await get('projects',P.project.id)&&!await confirmBox('Remplacer le projet « '+P.project.nom+' » ?','Ce projet existe déjà sur cette tablette. Il sera remplacé par le contenu du fichier.','Remplacer'))return;
    for(const o of await byProj('obs',P.project.id))await del('obs',o.id);for(const pl of await byProj('plans',P.project.id)){await del('plans',pl.id);dropUrl('plan'+pl.id)}
    if(P.project.coverFile&&z.file(P.project.coverFile)){P.project.cover=new Blob([await z.file(P.project.coverFile).async('blob')],{type:'image/jpeg'})}delete P.project.coverFile;await put('projects',P.project);
    for(const pl of P.plans){const b=await z.file(pl.file).async('blob');const c={...pl,blob:new Blob([b],{type:'image/'+(pl.file.endsWith('png')?'png':pl.file.endsWith('webp')?'webp':'jpeg')})};delete c.file;await put('plans',c)}
    for(const o of P.obs){const ph=[];for(const fp of o.photos||[]){const b=await z.file(fp).async('blob');ph.push(new Blob([b],{type:'image/jpeg'}))}await put('obs',{...o,photos:ph})}
    toast('Projet importé');location.hash='#/p/'+P.project.id;route()}catch(e){toast('Import impossible : '+e.message)}};
  i.click();
}

/* ================= rapports ================= */
const PRES={P:'Présent',A:'Absent',E:'Excusé','':'—'};
function reportsList(p){
  const R=(p.reports||[]).slice().sort((a,b)=>b.n-a.n);
  view.innerHTML=`<div class="wrap"><div class="grid">${R.map(r=>`<button class="card" data-r="${esc(r.id)}"><h3>Rapport n°${r.n} - ${esc(r.type)}</h3><div class="meta">${isoFr(r.date)}${r.lot?' · Lot '+esc(r.lot):' · Tous lots'}</div><div class="meta">${esc((r.remarques||'').slice(0,90))}</div></button>`).join('')}
   <button class="card add" id="rNew">+ Nouveau rapport</button></div>
   <div class="panel" style="margin-top:16px;font-size:14px;color:var(--mute)">Chaque rapport est numéroté et conservé : vous le régénérez à tout moment, les statuts des observations étant mis à jour. Il comprend une page de garde, la feuille de présence des intervenants, les remarques générales, la synthèse par lot, les plans repérés, les observations (sur plan et hors plan) et, si besoin, un cadre de signatures.</div></div>`;
  view.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>location.hash=`#/p/${p.id}/rapport/${b.dataset.r}`);
  $('#rNew').onclick=async()=>{const n=(p.reports||[]).reduce((m,r)=>Math.max(m,r.n),0)+1;const last=(p.reports||[]).slice().sort((a,b)=>b.n-a.n)[0];
    const r={id:uid('r'),n,type:p.visite||'Visite de chantier',date:today(),lot:'',statut:'ouv',presences:last?{...last.presences}:{},diffusion:last?{...last.diffusion}:Object.fromEntries((p.intervenants||[]).map(i=>[i.id,true])),remarques:'',signatures:(p.visite||'')==='OPR',cree:Date.now()};
    p.reports=[...(p.reports||[]),r];await put('projects',p);location.hash=`#/p/${p.id}/rapport/${r.id}`};
}
function reportEdit(p,rid){
  const r=(p.reports||[]).find(x=>x.id===rid);if(!r){location.hash=`#/p/${p.id}/rapport`;return}
  r.presences=r.presences||{};r.diffusion=r.diffusion||{};
  const I=p.intervenants||[];
  view.innerHTML=`<div class="wrap"><a class="btn ghost" href="#/p/${esc(p.id)}/rapport" style="padding-left:0">← Tous les rapports</a>
  <div class="panel" style="display:grid;gap:12px;margin-top:6px">
   <div class="row"><div style="flex:0 0 110px"><label class="l">N°</label><input type="text" id="rN" value="${r.n}" inputmode="numeric"></div><div><label class="l">Type</label><select id="rTy">${['OPR','Visite de chantier','Levée de réserves','Réception','GPA','Réunion de chantier'].map(v=>`<option ${v===r.type?'selected':''}>${v}</option>`).join('')}</select></div><div><label class="l">Date</label><input type="date" id="rD" value="${esc(r.date)}"></div></div>
   <div class="row"><div><label class="l">Lot</label><select id="rL"><option value="">Tous les lots</option>${p.lots.map(l=>`<option value="${esc(l[0])}" ${l[0]===r.lot?'selected':''}>${esc(l[0])} – ${esc(l[1])}${l[2]?' ('+esc(l[2])+')':''}</option>`).join('')}</select></div>
   <div><label class="l">Observations reprises</label><select id="rS"><option value="ouv" ${r.statut==='ouv'?'selected':''}>À lever + en cours</option><option value="" ${!r.statut?'selected':''}>Toutes</option><option value="levee" ${r.statut==='levee'?'selected':''}>Levées</option></select></div>
   <div style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="rSig" ${r.signatures?'checked':''} style="width:24px;height:24px"><label for="rSig" style="font-weight:600">Cadre de signatures (PV)</label></div></div></div>
  <h2 class="sec">Présence et diffusion</h2><div class="panel">${I.length?`<table class="t"><tr><th>Intervenant</th><th>Présence</th><th style="width:1%">Diffusion</th></tr>${I.map(i=>`<tr><td><b>${esc(i.societe)}</b><br><span style="font-size:12px;color:var(--mute)">${esc(i.role)}${i.lots?' · lot '+esc(i.lots):''}${i.contact?' · '+esc(i.contact):''}</span></td><td><div class="seg" data-i="${esc(i.id)}">${['P','A','E',''].map(k=>`<button type="button" data-k="${k}" class="${(r.presences[i.id]||'')===k?'on':''}">${k?PRES[k]:'—'}</button>`).join('')}</div></td><td style="text-align:center"><input type="checkbox" data-d="${esc(i.id)}" ${r.diffusion[i.id]?'checked':''} style="width:24px;height:24px"></td></tr>`).join('')}</table>`:`<div class="empty">Aucun intervenant : ajoutez-les dans l'onglet <a href="#/p/${esc(p.id)}/reglages">Projet</a>.</div>`}</div>
  <h2 class="sec">Remarques générales</h2><div class="panel"><textarea id="rRem" rows="7" placeholder="Ex. : Les OPR se sont déroulées en présence de… Les réserves ci-après sont à lever avant le …">${esc(r.remarques||'')}</textarea></div>
  <div class="row" style="margin-top:14px"><button class="btn red" id="rGo">Enregistrer et générer le PDF</button><button class="btn" id="rAll">Un PDF par entreprise (.zip)</button><button class="btn" id="rDel" style="color:var(--red);flex:0 0 auto">Supprimer</button></div><div id="rMsg" style="font-size:13px;color:var(--mute);margin-top:8px"></div></div>`;
  view.querySelectorAll('.seg[data-i]').forEach(s=>s.querySelectorAll('button').forEach(b=>b.onclick=()=>{r.presences[s.dataset.i]=b.dataset.k;s.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))}));
  view.querySelectorAll('[data-d]').forEach(c=>c.onchange=()=>{r.diffusion[c.dataset.d]=c.checked});
  const save=async()=>{Object.assign(r,{n:parseInt($('#rN').value)||r.n,type:$('#rTy').value,date:$('#rD').value,lot:$('#rL').value,statut:$('#rS').value,signatures:$('#rSig').checked,remarques:$('#rRem').value});await put('projects',p)};
  const nm=lot=>`${fsafe(p.nom)}_Rapport${r.n}${lot?'_lot'+lot:''}_${r.date||today()}.pdf`;
  $('#rGo').onclick=async()=>{await save();const m=$('#rMsg');m.textContent='Génération…';try{const {blob}=await buildReport(p,r,r.lot);m.textContent='';deliver(blob,nm(r.lot),'application/pdf')}catch(e){console.error(e);m.textContent='Échec : '+e.message}};
  $('#rAll').onclick=async()=>{await save();const z=new JSZip();let c=0;const m=$('#rMsg');
    try{for(const l of p.lots){m.textContent='Lot '+l[0]+'…';const {blob,n}=await buildReport(p,r,l[0],true);if(n){z.file(nm(l[0]),blob);c++}}
      if(!c){m.textContent='Aucune observation pour ce choix.';return}m.textContent='';deliver(await z.generateAsync({type:'blob'}),`Rapport${r.n}_par_entreprise_${r.date||today()}.zip`,'application/zip')}catch(e){m.textContent='Échec : '+e.message}};
  $('#rDel').onclick=async()=>{if(!await confirmBox('Supprimer le rapport n°'+r.n+' ?','Les observations ne sont pas supprimées.'))return;p.reports=p.reports.filter(x=>x.id!==r.id);await put('projects',p);location.hash=`#/p/${p.id}/rapport`};
}
const pdfTxt=s=>String(s??'').replace(/œ/g,'oe').replace(/Œ/g,'OE').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/–|—/g,'-').replace(/…/g,'...').replace(/[^\x00-\xFF\n]/g,'');
let LOGO=null;
async function imgData(src,max,q=.82){const im=await loadImg(src);const s=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*s);c.height=Math.round(im.naturalHeight*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);return{d:c.toDataURL('image/jpeg',q),r:c.width/c.height}}
async function buildReport(p,r,lot,onlyIfObs){
  const {jsPDF}=window.jspdf;const plans=(await byProj('plans',p.id)).sort((a,b)=>(a.ordre||0)-(b.ordre||0));
  const obs=(await byProj('obs',p.id)).filter(o=>(!lot||o.lot===lot)&&(!r.statut||(r.statut==='ouv'?o.statut!=='levee':o.statut===r.statut))).sort((a,b)=>a.lot.localeCompare(b.lot,'fr',{numeric:true})||a.n-b.n);
  if(onlyIfObs&&!obs.length)return{n:0};
  if(!LOGO){const im=await loadImg('logo.png');const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);LOGO={d:c.toDataURL('image/png'),r:im.naturalWidth/im.naturalHeight}}
  const doc=new jsPDF({unit:'mm',format:'a4'});const W=210,M=12,BOT=278;const RED=[215,25,32];const col=s=>s==='levee'?[31,138,76]:s==='encours'?[199,119,0]:RED;
  const title=`Rapport n°${r.n} - ${r.type} du ${isoFr(r.date)}`;
  const head=()=>{doc.addImage(LOGO.d,'PNG',M,8,14*LOGO.r,14);doc.setDrawColor(...RED);doc.setLineWidth(.4);doc.rect(M+16,8,W-2*M-16,14);
    doc.setFont('helvetica','bold');doc.setFontSize(10.5);doc.setTextColor(20);doc.text(pdfTxt(p.nom),M+19,13.5);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(95);
    doc.text(pdfTxt(title+(lot?'  |  '+lotName(p,lot):'')),M+19,19)};
  const newPage=()=>{doc.addPage();head();return 30};
  const H2=(t,y)=>{doc.setFillColor(...RED);doc.rect(M,y,2,6,'F');doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(20);doc.text(pdfTxt(t),M+5,y+4.6);return y+10};
  /* ---- page de garde ---- */
  doc.addImage(LOGO.d,'PNG',M,12,24*LOGO.r,24);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(95);doc.text(pdfTxt(p.redacteur||'KARAKTER architectes'),W-M,16,{align:'right'});if(p.numero)doc.text(pdfTxt('Affaire '+p.numero),W-M,21,{align:'right'});
  doc.setFont('helvetica','bold');doc.setFontSize(22);doc.setTextColor(20);doc.text(doc.splitTextToSize(pdfTxt(p.nom),W-2*M),M,52);
  doc.setFont('helvetica','normal');doc.setFontSize(11);doc.setTextColor(80);doc.text(pdfTxt(p.adresse||''),M,66);
  doc.setFillColor(...RED);doc.rect(M,74,W-2*M,22,'F');doc.setTextColor(255);doc.setFont('helvetica','bold');doc.setFontSize(18);doc.text(pdfTxt(`${r.type.toUpperCase()}  -  RAPPORT N°${r.n}`),M+6,84);
  doc.setFont('helvetica','normal');doc.setFontSize(11);doc.text(pdfTxt(`du ${isoFr(r.date)}${lot?'   |   '+lotName(p,lot):''}`),M+6,91.5);
  let cy=104;const cov=p.cover?await imgData(p.cover,1600):(plans[0]?await imgData(plans[0].blob,2200):null);
  if(cov){const w=W-2*M,h=Math.min(w/cov.r,120);const w2=h*cov.r;doc.addImage(cov.d,'JPEG',M+(w-w2)/2,cy,w2,h);cy+=h+8}
  doc.setFontSize(9);doc.setTextColor(60);
  const tot=obs.length,al=obs.filter(o=>o.statut==='a_lever').length,ec=obs.filter(o=>o.statut==='encours').length,lv=obs.filter(o=>o.statut==='levee').length;
  doc.text(pdfTxt(`${tot} observation(s) dans ce rapport : ${al} a lever, ${ec} en cours, ${lv} levee(s).`),M,Math.min(cy,262));
  /* ---- présence / diffusion ---- */
  let y=newPage();y=H2('Intervenants - presence et diffusion',y);
  const I=(p.intervenants||[]).filter(i=>!lot||i.role!=='Entreprise'||(i.lots||'').split(/[,;\s]+/).some(c=>c===lot||c.padStart(2,'0')===lot));
  const cw=[38,52,62,20,14];const hdr=['Role','Societe / representant','Contact','Presence','Diff.'];
  doc.setFillColor(238,238,238);doc.rect(M,y,W-2*M,7,'F');doc.setFont('helvetica','bold');doc.setFontSize(8);doc.setTextColor(40);let x=M+2;hdr.forEach((h,k)=>{doc.text(h,x,y+4.8);x+=cw[k]});y+=8;
  doc.setFont('helvetica','normal');
  for(const i of I){const c1=doc.splitTextToSize(pdfTxt(i.role+(i.role==='Entreprise'&&i.lots?' (lot '+i.lots+')':'')),cw[0]-3),c2=doc.splitTextToSize(pdfTxt([i.societe,i.contact].filter(Boolean).join('\n')),cw[1]-3),c3=doc.splitTextToSize(pdfTxt([i.tel,i.email].filter(Boolean).join('\n')),cw[2]-3);
    const h=Math.max(c1.length,c2.length,c3.length,1)*3.6+3;if(y+h>BOT)y=newPage();
    doc.setTextColor(40);x=M+2;doc.text(c1,x,y+3.5);x+=cw[0];doc.setFont('helvetica','bold');doc.text(c2.slice(0,1),x,y+3.5);doc.setFont('helvetica','normal');doc.text(c2.slice(1),x,y+7.1);x+=cw[1];doc.text(c3,x,y+3.5);x+=cw[2];
    const pr=r.presences[i.id]||'';doc.setTextColor(...(pr==='P'?[31,138,76]:pr==='A'?RED:[110,110,110]));doc.text(pdfTxt(pr?PRES[pr]:'-'),x,y+3.5);x+=cw[3];doc.setTextColor(40);doc.text(r.diffusion[i.id]?'X':'',x+3,y+3.5);
    y+=h;doc.setDrawColor(225);doc.line(M,y-1,W-M,y-1)}
  if(!I.length){doc.setTextColor(120);doc.text('Aucun intervenant renseigne.',M+2,y+4);y+=8}
  /* ---- remarques ---- */
  y+=6;if(r.remarques&&r.remarques.trim()){if(y+20>BOT)y=newPage();y=H2('Remarques generales',y);doc.setFont('helvetica','normal');doc.setFontSize(9.5);doc.setTextColor(30);
    for(const line of doc.splitTextToSize(pdfTxt(r.remarques.trim()),W-2*M)){if(y+5>BOT)y=newPage();doc.text(line,M,y+3);y+=4.6}y+=6}
  /* ---- synthèse ---- */
  if(y+20>BOT)y=newPage();y=H2('Synthese par lot',y);doc.setFontSize(8.5);
  const lotsIn=[...new Set(obs.map(o=>o.lot))];
  for(const l of lotsIn){const L=obs.filter(o=>o.lot===l);if(y+6>BOT)y=newPage();doc.setTextColor(40);doc.setFont('helvetica','normal');doc.text(pdfTxt(lotName(p,l)),M,y+3);doc.text(`${L.filter(o=>o.statut==='a_lever').length} a lever  /  ${L.filter(o=>o.statut==='encours').length} en cours  /  ${L.filter(o=>o.statut==='levee').length} levee(s)`,W-M,y+3,{align:'right'});y+=5.5}
  if(!lotsIn.length){doc.setTextColor(120);doc.text('Aucune observation pour ce rapport.',M,y+3);y+=6}
  /* ---- plans repérés ---- */
  const imgs={};
  for(const pl of plans){const L=obs.filter(o=>o.planId===pl.id);if(!L.length)continue;const im=await loadImg(burl('plan'+pl.id,pl.blob));imgs[pl.id]=im;
    const s=Math.min(1,2600/Math.max(pl.w,pl.h));const c=document.createElement('canvas');c.width=Math.round(pl.w*s);c.height=Math.round(pl.h*s);const x2=c.getContext('2d');x2.fillStyle='#fff';x2.fillRect(0,0,c.width,c.height);x2.drawImage(im,0,0,c.width,c.height);
    const rr=Math.max(9,c.width*.007);for(const o of L)pinOn(x2,o.x*s,o.y*s,rr,o);
    const iw=W-2*M;let ih=Math.min(iw*c.height/c.width,170);const iw2=ih*c.width/c.height;
    y+=4;if(y+ih+12>BOT)y=newPage();y=H2('Plan : '+pl.nom,y);doc.addImage(c.toDataURL('image/jpeg',.85),'JPEG',M+(iw-iw2)/2,y,iw2,ih);doc.setDrawColor(180);doc.rect(M+(iw-iw2)/2,y,iw2,ih);y+=ih+4}
  /* ---- observations ---- */
  y+=4;if(y+40>BOT)y=newPage();y=H2('Observations',y);let curLot=null;
  for(const o of obs){const pl=plans.find(x=>x.id===o.planId);
    doc.setFontSize(9.5);const ph=(o.photos||[])[0];const hasLoc=pl&&imgs[pl.id]&&o.x!=null;const tx0=M+11+(hasLoc?49:0)+(ph?53:0);
    const lines=doc.splitTextToSize(pdfTxt(o.texte||''),W-M-tx0);const H=Math.max(hasLoc||ph?40:0,lines.length*4.4+18);
    if(o.lot!==curLot){if(y+H+11>BOT)y=newPage();curLot=o.lot;doc.setFillColor(238,238,238);doc.rect(M,y,W-2*M,7,'F');doc.setFont('helvetica','bold');doc.setFontSize(9.5);doc.setTextColor(20);doc.text(pdfTxt(lotName(p,o.lot)),M+2,y+4.8);y+=10}
    if(y+H>BOT)y=newPage();
    doc.setFillColor(...col(o.statut));doc.circle(M+4.5,y+4.5,4,'F');doc.setTextColor(255);doc.setFontSize(8.5);doc.setFont('helvetica','bold');doc.text(String(o.n),M+4.5,y+5.7,{align:'center'});
    let x0=M+11;
    if(hasLoc){const im=imgs[pl.id];const ww=Math.max(pl.w,pl.h)*.09,hh=ww*.7;const c=document.createElement('canvas');c.width=420;c.height=294;const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,420,294);cx.drawImage(im,o.x-ww/2,o.y-hh/2,ww,hh,0,0,420,294);pinOn(cx,210,147,14,o);doc.addImage(c.toDataURL('image/jpeg',.8),'JPEG',x0,y,46,32.2);doc.setDrawColor(180);doc.rect(x0,y,46,32.2);x0+=49}
    if(ph){try{const d=await imgData(burl('ph'+o.id+'_0_'+(o.v||0),ph),700,.8);const bh=36,bw=Math.min(50,bh*d.r),bh2=bw/d.r;doc.addImage(d.d,'JPEG',x0,y,bw,bh2)}catch(e){}x0+=53}
    doc.setTextColor(95);doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.text(pdfTxt([o.piece,pl?pl.nom:'Hors plan'].filter(Boolean).join(' - ')),x0,y+3);
    doc.setTextColor(20);doc.setFontSize(9.5);doc.text(lines,x0,y+8);
    const yy=y+8+lines.length*4.4;doc.setFontSize(7.5);doc.setTextColor(...col(o.statut));doc.setFont('helvetica','bold');doc.text(pdfTxt(STAT[o.statut]+(o.leve?' le '+fmtD(o.leve):'')),x0,yy+1);
    doc.setFont('helvetica','normal');doc.setTextColor(120);doc.text('Releve le '+fmtD(o.cree)+((o.photos||[]).length>1?'  -  '+o.photos.length+' photos':''),x0,yy+5);
    y+=H;doc.setDrawColor(225);doc.line(M,y-2.5,W-M,y-2.5)}
  /* ---- photos supplémentaires ---- */
  const extra=obs.filter(o=>(o.photos||[]).length>1);
  if(extra.length){y=newPage();y=H2('Photos complementaires',y);let xx=M;
    for(const o of extra)for(let k=1;k<o.photos.length;k++){const d=await imgData(burl('ph'+o.id+'_'+k+'_'+(o.v||0),o.photos[k]),900,.8);const bw=57,bh=bw/d.r>45?45:bw/d.r;if(xx+bw>W-M){xx=M;y+=bh+10}if(y+bh+8>BOT){y=newPage();xx=M}
      doc.addImage(d.d,'JPEG',xx,y,Math.min(bw,bh*d.r),bh);doc.setFontSize(7.5);doc.setTextColor(60);doc.text(`Obs. n°${o.n} - photo ${k+1}`,xx,y+bh+3.5);xx+=bw+5}}
  /* ---- signatures ---- */
  if(r.signatures){y=newPage();y=H2('Signatures',y);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(40);
    doc.text(doc.splitTextToSize(pdfTxt(`Les soussignes reconnaissent l'exactitude du present rapport n°${r.n} du ${isoFr(r.date)}${lot?' pour le '+lotName(p,lot):''}.`),W-2*M),M,y+2);y+=10;
    const S=[["Le maitre d'ouvrage",(p.intervenants||[]).find(i=>i.role==="Maître d'ouvrage")],["Le maitre d'oeuvre",(p.intervenants||[]).find(i=>i.role==="Maître d'œuvre")]];
    if(lot){const e=(p.intervenants||[]).find(i=>i.role==='Entreprise'&&(i.lots||'').split(/[,;\s]+/).some(c=>c===lot||c.padStart(2,'0')===lot));S.push(["L'entreprise",e||{societe:(p.lots.find(l=>l[0]===lot)||[])[2]}])}else S.push(["Les entreprises",null]);
    const bw=(W-2*M-8)/2;S.forEach(([t,i],k)=>{const bx=M+(k%2)*(bw+8),by=y+Math.floor(k/2)*48;doc.setDrawColor(150);doc.rect(bx,by,bw,42);doc.setFont('helvetica','bold');doc.text(pdfTxt(t),bx+3,by+5);doc.setFont('helvetica','normal');doc.setTextColor(95);doc.text(pdfTxt(i?[i.societe,i.contact].filter(Boolean).join(' - '):''),bx+3,by+10);doc.text('Date et signature :',bx+3,by+16);doc.setTextColor(40)})}
  const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor(...RED);doc.setLineWidth(.4);doc.line(M,284,W-M,284);doc.setFontSize(7);doc.setTextColor(110);
    doc.text('KARAKTER - 19, rue Docteur Soubise - 92260 Fontenay-aux-Roses - karakterarchitectes@gmail.com',M,288);doc.text(`${pdfTxt(title)}  -  page ${i}/${n}`,W-M,288,{align:'right'})}
  return{blob:doc.output('blob'),n:obs.length};
}
function pinOn(x,cx,cy,r,o){x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=o.statut==='levee'?'#1f8a4c':o.statut==='encours'?'#c77700':'#d71920';x.fill();x.lineWidth=Math.max(2,r*.18);x.strokeStyle='#fff';x.stroke();
  x.fillStyle='#fff';x.font=`bold ${Math.round(r*1.05)}px Helvetica,Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(String(o.n),cx,cy+r*.05)}

/* ================= démarrage ================= */
const netUp=()=>{$('#net').hidden=navigator.onLine};addEventListener('online',netUp);addEventListener('offline',netUp);netUp();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('Nouvelle version installée : fermez et rouvrez l\'appli.',8000);had=true})}
(async()=>{try{db=await openDB();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();await seed();route()}catch(e){view.innerHTML='<div class="empty">Stockage indisponible sur ce navigateur : '+esc(e.message)+'</div>'}})();
})();
