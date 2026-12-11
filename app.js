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
async function seed(){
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

/* ================= navigation ================= */
const view=$('#view');let leaveView=null;
function setTop(title,sub,btns=''){$('#tTitle').textContent=title;$('#tSub').textContent=sub||'';$('#topBtns').innerHTML=btns}
function setTabs(pid,on){const t=$('#tabs');if(!pid){t.hidden=true;return}t.hidden=false;
  t.innerHTML=[['plans','Plans'],['obs','Observations'],['rapport','Rapports'],['reglages','Réglages']].map(([k,l])=>`<a href="#/p/${esc(pid)}/${k}" class="${on===k?'on':''}">${l}</a>`).join('')}
async function route(){
  if(leaveView){leaveView();leaveView=null}
  const h=location.hash.replace(/^#\/?/,'').split('/');
  try{
    if(h[0]==='p'&&h[1]){const p=await get('projects',h[1]);if(!p){location.hash='#/';return}
      if(h[2]==='plan'&&h[3])return planView(p,h[3],h[4]);
      const tab=h[2]||'plans';
      setTop(p.nom,[p.adresse,p.visite&&(p.visite+(p.date?' du '+isoFr(p.date):''))].filter(Boolean).join(' · '),'<a class="btn" href="#/">← Projets</a>');
      setTabs(p.id,tab);
      if(tab==='obs')return obsView(p);if(tab==='rapport')return reportView(p);if(tab==='reglages')return settingsView(p);return plansView(p)}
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
    return `<button class="card" data-p="${esc(p.id)}"><div class="thumb" style="background-image:url('${pl?burl('plan'+pl.id,pl.blob):''}')"></div><h3>${esc(p.nom)}</h3><div class="meta">${esc(p.adresse||'')}</div><div class="pills"><span class="pill n">${esc(p.visite||'Visite')}${p.date?' '+isoFr(p.date):''}</span><span class="pill">${op} à lever</span><span class="pill g">${o.length-op} levée(s)</span></div></button>`}).join('')}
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
  <div class="m" style="font-size:13px;color:var(--mute)">Vous ajouterez ensuite le ou les plans (image ou PDF) dans l'onglet Plans du projet.</div>
  </form><div class="df"><button class="btn" data-close>Annuler</button><button class="btn red" id="ok">Créer le projet</button></div>`);
  $('#ok').onclick=async()=>{const nom=$('#pNom').value.trim();if(!nom){$('#pNom').focus();return}
    const p={id:uid('p'),nom,adresse:$('#pAdr').value.trim(),moa:$('#pMoa').value.trim(),visite:$('#pVis').value,date:$('#pDate').value,lots:textToLots($('#pLots').value),pieces:[],cree:Date.now()};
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
  return list.map(o=>`<li data-o="${esc(o.id)}"><span class="no ${o.statut}">${o.n}</span><div><div class="m">${esc(o.piece||'')}${showPlan&&plans?' · '+esc((plans.find(x=>x.id===o.planId)||{}).nom||''):''} · Lot ${esc(o.lot)} · ${STAT[o.statut]}</div><div class="t">${esc(o.texte)}</div></div>${o.photos&&o.photos[0]?`<img loading="lazy" alt="" src="${burl('ph'+o.id+'_0_'+(o.v||0),o.photos[0])}">`:'<span></span>'}</li>`).join('')}
const lotName=(p,c)=>{const l=p.lots.find(x=>x[0]===c);return l?`Lot ${l[0]} – ${l[1]}${l[2]?' · '+l[2]:''}`:'Lot '+c};
function nearestRoom(pl,x,y){if(!pl.rooms||!pl.rooms.length)return '';return pl.rooms.reduce((b,r)=>{const d=(r.x-x)**2+(r.y-y)**2;return d<b.d?{r,d}:b},{r:null,d:Infinity}).r.n}

/* ---------- saisie / modification d'une observation ---------- */
function obsDialog(p,pl,o,pos,ALL,onCancel,onSaved){
  let photos=o?[...(o.photos||[])]:[];let saved=false;
  const pieces=[...new Set([...(pl.rooms||[]).map(r=>r.n),...(p.pieces||[]),...ALL.map(x=>x.piece).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
  const phrases=[...new Set(ALL.map(x=>x.texte).filter(Boolean))];
  const lastLot=localStorage.getItem('lastLot_'+p.id);
  dlg(`<div class="dh"><h2>${o?'Modifier l\'observation '+o.n:'Nouvelle observation'}</h2></div><div class="db">
  <div class="row"><div><label class="l">Pièce / localisation</label><input type="text" id="oPiece" list="dlPieces" value="${esc(o?o.piece:nearestRoom(pl,pos.x,pos.y))}"><datalist id="dlPieces">${pieces.map(x=>`<option value="${esc(x)}">`).join('')}</datalist></div>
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
        await put('obs',{id:uid('o'),projectId:p.id,planId:pl.id,n,x:Math.round(pos.x),y:Math.round(pos.y),piece:$('#oPiece').value.trim(),lot,texte,photos,statut,cree:Date.now(),leve:statut==='levee'?Date.now():null})}
      saved=true;closeDlg();if(onCancel)onCancel();await onSaved();toast(o?'Observation modifiée':'Observation enregistrée')}
    catch(e){$('#oErr').textContent='Échec : '+e.message;b.disabled=false}};
}
/* ---------- fiche d'une observation ---------- */
function detailDialog(p,pl,o,ALL,reload){
  const ph=(o.photos||[]);let cur=0;
  dlg(`<div class="dh"><span class="no ${o.statut}" style="width:40px;height:40px">${o.n}</span><h2>${esc(o.piece||'Observation')}</h2><button class="btn" data-close aria-label="Fermer">✕</button></div><div class="db">
  ${ph.length?`<img class="big" id="dBig" alt="Photo"><div class="photos" id="dTh">${ph.length>1?ph.map((b,i)=>`<img data-i="${i}" src="${burl('ph'+o.id+'_'+i+'_'+(o.v||0),b)}" alt="" style="width:64px;height:64px;cursor:pointer">`).join(''):''}</div>`:'<div class="empty" style="padding:10px">Pas de photo</div>'}
  <div style="font-size:16px;overflow-wrap:anywhere">${esc(o.texte)}</div>
  <div style="font-size:13px;color:var(--mute)">${esc(lotName(p,o.lot))}<br>${esc(pl.nom)} · relevée le ${fmtDT(o.cree)}${o.leve?' · levée le '+fmtDT(o.leve):''}</div>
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
   <div><label class="l">Plan</label><select id="fp"><option value="">Tous</option>${plans.map(x=>`<option value="${esc(x.id)}">${esc(x.nom)}</option>`).join('')}</select></div>
   <div><label class="l">Lot</label><select id="fl"><option value="">Tous</option>${p.lots.map(l=>`<option value="${esc(l[0])}">${esc(l[0])} ${esc(l[2]||l[1])}</option>`).join('')}</select></div>
   <div><label class="l">Statut</label><select id="fs"><option value="">Tous</option><option value="ouv">À lever + en cours</option>${Object.entries(STAT).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div></div>
   <div class="pills" id="cnt" style="margin-bottom:10px"></div><ul class="olist panel" style="padding:0" id="list"></ul></div>`;
  const draw=()=>{const q=$('#q').value.trim().toLowerCase(),fp=$('#fp').value,fl=$('#fl').value,fs=$('#fs').value;
    const L=obs.filter(o=>(!fp||o.planId===fp)&&(!fl||o.lot===fl)&&(!fs||(fs==='ouv'?o.statut!=='levee':o.statut===fs))&&(!q||(o.texte+' '+o.piece).toLowerCase().includes(q)));
    $('#cnt').innerHTML=`<span class="pill n">${L.length} observation(s)</span><span class="pill">${L.filter(o=>o.statut==='a_lever').length} à lever</span><span class="pill" style="background:#fff1db;color:var(--amber)">${L.filter(o=>o.statut==='encours').length} en cours</span><span class="pill g">${L.filter(o=>o.statut==='levee').length} levée(s)</span>`;
    $('#list').innerHTML=listHTML(L,p,true,plans);$('#list').querySelectorAll('[data-o]').forEach(li=>li.onclick=()=>{const o=obs.find(x=>x.id===li.dataset.o);location.hash=`#/p/${p.id}/plan/${o.planId}/${o.id}`})};
  ['q','fp','fl','fs'].forEach(i=>$('#'+i).oninput=draw);draw();
}

/* ================= onglet réglages ================= */
function settingsView(p){
  view.innerHTML=`<div class="wrap"><div class="panel" style="display:grid;gap:12px">
  <div><label class="l">Nom du projet</label><input type="text" id="sNom" value="${esc(p.nom)}"></div>
  <div><label class="l">Adresse</label><input type="text" id="sAdr" value="${esc(p.adresse||'')}"></div>
  <div class="row"><div><label class="l">Maître d'ouvrage</label><input type="text" id="sMoa" value="${esc(p.moa||'')}"></div><div><label class="l">Type de visite</label><input type="text" id="sVis" value="${esc(p.visite||'')}"></div><div><label class="l">Date</label><input type="date" id="sDate" value="${esc(p.date||'')}"></div></div>
  <div><label class="l">Lots (un par ligne : numéro | intitulé | entreprise)</label><textarea id="sLots" rows="10">${esc(lotsToText(p.lots))}</textarea></div>
  <div><label class="l">Pièces proposées à la saisie (une par ligne, facultatif)</label><textarea id="sPieces" rows="5">${esc((p.pieces||[]).join('\n'))}</textarea></div>
  <div class="row"><button class="btn red" id="sSave">Enregistrer</button></div></div>
  <h2 class="sec">Sauvegarde</h2><div class="panel row"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)">Le fichier .zip contient le projet, ses plans, ses observations et ses photos. Il permet de sauvegarder, de transférer le projet sur une autre tablette (bouton « Importer » de l'accueil) ou de me l'envoyer pour produire des fiches.</div><button class="btn" id="sExp">Exporter le projet (.zip)</button></div>
  <h2 class="sec">Plans</h2><div class="panel" id="sPlans"></div>
  <h2 class="sec">Zone sensible</h2><div class="panel row"><div style="flex:3 1 260px;font-size:14px;color:var(--mute)">Supprime le projet, ses plans, ses observations et ses photos de cette tablette. Exportez-le d'abord si besoin.</div><button class="btn" id="sDel" style="color:var(--red)">Supprimer le projet</button></div></div>`;
  $('#sSave').onclick=async()=>{Object.assign(p,{nom:$('#sNom').value.trim()||p.nom,adresse:$('#sAdr').value.trim(),moa:$('#sMoa').value.trim(),visite:$('#sVis').value.trim(),date:$('#sDate').value,lots:textToLots($('#sLots').value),pieces:$('#sPieces').value.split('\n').map(s=>s.trim()).filter(Boolean)});await put('projects',p);toast('Réglages enregistrés');route()};
  $('#sExp').onclick=()=>exportZip(p);
  $('#sDel').onclick=async()=>{if(!await confirmBox('Supprimer le projet « '+p.nom+' » ?','Toutes les observations et photos de ce projet seront effacées de la tablette.'))return;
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
  const P={format:'karakter-chantier-1',export:new Date().toISOString(),project:p,plans:[],obs:[]};
  for(const pl of plans){const f=`plans/${pl.id}.${ext(pl.blob)}`;z.file(f,pl.blob);const c={...pl};delete c.blob;c.file=f;P.plans.push(c)}
  for(const o of obs.sort((a,b)=>a.n-b.n)){const c={...o};c.photos=(o.photos||[]).map((b,i)=>{const f=`photos/${String(o.n).padStart(3,'0')}_${i+1}.jpg`;z.file(f,b);return f});P.obs.push(c)}
  z.file('projet.json',JSON.stringify(P,null,1));
  const csv=['N;Plan;Piece;Lot;Entreprise;Observation;Statut;Relevee le;Levee le'].concat(P.obs.map(o=>{const l=p.lots.find(x=>x[0]===o.lot)||[];return [o.n,(plans.find(x=>x.id===o.planId)||{}).nom,o.piece,o.lot,l[2]||'',o.texte,STAT[o.statut],fmtD(o.cree),fmtD(o.leve)].map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')}));
  z.file('observations.csv','﻿'+csv.join('\n'));
  const blob=await z.generateAsync({type:'blob'});
  deliver(blob,`${p.nom.replace(/[^\p{L}\p{N} _-]/gu,'').trim().replace(/\s+/g,'_')}_${today()}.zip`,'application/zip');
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
    await put('projects',P.project);
    for(const pl of P.plans){const b=await z.file(pl.file).async('blob');const c={...pl,blob:new Blob([b],{type:'image/'+(pl.file.endsWith('png')?'png':pl.file.endsWith('webp')?'webp':'jpeg')})};delete c.file;await put('plans',c)}
    for(const o of P.obs){const ph=[];for(const fp of o.photos||[]){const b=await z.file(fp).async('blob');ph.push(new Blob([b],{type:'image/jpeg'}))}await put('obs',{...o,photos:ph})}
    toast('Projet importé');location.hash='#/p/'+P.project.id;route()}catch(e){toast('Import impossible : '+e.message)}};
  i.click();
}

/* ================= rapports PDF ================= */
function reportView(p){
  view.innerHTML=`<div class="wrap"><div class="panel" style="display:grid;gap:12px">
  <div style="font-size:14px;color:var(--mute)">Le rapport reprend, pour chaque plan, le plan avec ses pastilles, puis les observations classées par lot : localisation, photo, texte et statut. Un rapport par lot sert à diffuser à chaque entreprise ses réserves.</div>
  <div class="row"><div><label class="l">Titre</label><input type="text" id="rT" value="${esc((p.visite||'Visite')+(p.date?' du '+isoFr(p.date):''))}"></div>
  <div><label class="l">Lot</label><select id="rL"><option value="">Tous les lots</option>${p.lots.map(l=>`<option value="${esc(l[0])}">${esc(l[0])} – ${esc(l[1])}${l[2]?' ('+esc(l[2])+')':''}</option>`).join('')}</select></div>
  <div><label class="l">Observations</label><select id="rS"><option value="ouv">À lever + en cours</option><option value="">Toutes</option><option value="levee">Levées</option></select></div></div>
  <div class="row"><button class="btn red" id="rGo">Générer le rapport PDF</button><button class="btn" id="rAll">Un PDF par lot (entreprises)</button></div><div id="rMsg" style="font-size:13px;color:var(--mute)"></div></div></div>`;
  const go=async(lot)=>{const m=$('#rMsg');m.textContent='Génération…';try{const {blob,n}=await buildReport(p,{titre:$('#rT').value.trim(),lot,statut:$('#rS').value});if(!n){m.textContent='Aucune observation pour ce choix.';return null}m.textContent='';return blob}catch(e){console.error(e);m.textContent='Échec : '+e.message;return null}};
  const nm=lot=>`Rapport_${p.nom.replace(/[^\p{L}\p{N} _-]/gu,'').trim().replace(/\s+/g,'_')}${lot?'_lot'+lot:''}_${today()}.pdf`;
  $('#rGo').onclick=async()=>{const lot=$('#rL').value;const b=await go(lot);if(b)deliver(b,nm(lot),'application/pdf')};
  $('#rAll').onclick=async()=>{const z=new JSZip();let c=0;for(const l of p.lots){$('#rMsg').textContent='Lot '+l[0]+'…';const {blob,n}=await buildReport(p,{titre:$('#rT').value.trim(),lot:l[0],statut:$('#rS').value});if(n){z.file(nm(l[0]),blob);c++}}
    if(!c){$('#rMsg').textContent='Aucune observation pour ce choix.';return}$('#rMsg').textContent='';deliver(await z.generateAsync({type:'blob'}),`Rapports_par_lot_${today()}.zip`,'application/zip')};
}
const pdfTxt=s=>String(s??'').replace(/œ/g,'oe').replace(/Œ/g,'OE').replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/–|—/g,'-').replace(/…/g,'...').replace(/[^\x00-\xFF]/g,'');
let LOGO=null;
async function buildReport(p,opt){
  const {jsPDF}=window.jspdf;const plans=(await byProj('plans',p.id)).sort((a,b)=>(a.ordre||0)-(b.ordre||0));
  let obs=(await byProj('obs',p.id)).filter(o=>(!opt.lot||o.lot===opt.lot)&&(!opt.statut||(opt.statut==='ouv'?o.statut!=='levee':o.statut===opt.statut))).sort((a,b)=>a.lot.localeCompare(b.lot,'fr',{numeric:true})||a.n-b.n);
  if(!obs.length)return{n:0};
  if(!LOGO){const im=await loadImg('logo.png');const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext('2d').drawImage(im,0,0);LOGO={d:c.toDataURL('image/png'),r:im.naturalWidth/im.naturalHeight}}
  const doc=new jsPDF({unit:'mm',format:'a4'});const W=210,M=12;const RED=[215,25,32];
  const head=()=>{doc.addImage(LOGO.d,'PNG',M,8,14*LOGO.r,14);doc.setDrawColor(...RED);doc.setLineWidth(.4);doc.rect(M+16,8,W-2*M-16,14);
    doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(20);doc.text(pdfTxt(p.nom),M+19,13.5);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(95);
    doc.text(pdfTxt([opt.titre||'Rapport',opt.lot?lotName(p,opt.lot):'Tous lots'].join('  |  ')),M+19,19)};
  const foot=()=>{const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setDrawColor(...RED);doc.setLineWidth(.4);doc.line(M,284,W-M,284);doc.setFontSize(7);doc.setTextColor(110);
    doc.text('KARAKTER - 19, rue Docteur Soubise - 92260 Fontenay-aux-Roses - karakterarchitectes@gmail.com',M,288);doc.text(`Page ${i}/${n}`,W-M,288,{align:'right'})}};
  head();let y=30;
  doc.setFontSize(9);doc.setTextColor(60);doc.text(pdfTxt([p.adresse,p.moa?'MOA : '+p.moa:'','Edite le '+fmtD(Date.now())].filter(Boolean).join('  -  ')),M,y);y+=6;
  /* synthèse par lot */
  const lots=[...new Set(obs.map(o=>o.lot))];doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(20);doc.text('Synthese',M,y);y+=4;
  doc.setFont('helvetica','normal');doc.setFontSize(8);
  for(const l of lots){const L=obs.filter(o=>o.lot===l);doc.text(pdfTxt(lotName(p,l)),M,y);doc.text(`${L.filter(o=>o.statut==='a_lever').length} a lever  /  ${L.filter(o=>o.statut==='encours').length} en cours  /  ${L.filter(o=>o.statut==='levee').length} levee(s)`,W-M,y,{align:'right'});y+=4.5}
  y+=3;
  const imgs={};
  for(const pl of plans){const L=obs.filter(o=>o.planId===pl.id);if(!L.length)continue;
    const im=await loadImg(burl('plan'+pl.id,pl.blob));imgs[pl.id]=im;
    const s=Math.min(1,2600/Math.max(pl.w,pl.h));const c=document.createElement('canvas');c.width=Math.round(pl.w*s);c.height=Math.round(pl.h*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);
    const r=Math.max(9,c.width*.007);for(const o of L)pinOn(x,o.x*s,o.y*s,r,o);
    const iw=W-2*M,ih=Math.min(iw*c.height/c.width,150);const iw2=ih*c.width/c.height;
    if(y+ih+8>280){doc.addPage();head();y=30}
    doc.setFont('helvetica','bold');doc.setFontSize(9);doc.text(pdfTxt('Plan : '+pl.nom),M,y);y+=2;
    doc.addImage(c.toDataURL('image/jpeg',.85),'JPEG',M+(iw-iw2)/2,y,iw2,ih);doc.setDrawColor(180);doc.rect(M+(iw-iw2)/2,y,iw2,ih);y+=ih+6}
  /* observations */
  let curLot=null;
  for(const o of obs){
    const pl=plans.find(x=>x.id===o.planId);const H=44;
    if(o.lot!==curLot){if(y+H+10>280){doc.addPage();head();y=30}curLot=o.lot;doc.setFillColor(238,238,238);doc.rect(M,y,W-2*M,7,'F');doc.setFont('helvetica','bold');doc.setFontSize(9.5);doc.setTextColor(20);doc.text(pdfTxt(lotName(p,o.lot)),M+2,y+4.8);y+=10}
    if(y+H>280){doc.addPage();head();y=30}
    doc.setFillColor(...(o.statut==='levee'?[31,138,76]:o.statut==='encours'?[199,119,0]:RED));doc.circle(M+4.5,y+4.5,4,'F');doc.setTextColor(255);doc.setFontSize(8.5);doc.setFont('helvetica','bold');doc.text(String(o.n),M+4.5,y+5.7,{align:'center'});
    let x0=M+11;
    if(pl&&imgs[pl.id]){const im=imgs[pl.id];const ww=Math.max(pl.w,pl.h)*.09,hh=ww*.7;const c=document.createElement('canvas');c.width=420;c.height=294;const cx=c.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,420,294);
      cx.drawImage(im,o.x-ww/2,o.y-hh/2,ww,hh,0,0,420,294);pinOn(cx,210,147,14,o);doc.addImage(c.toDataURL('image/jpeg',.8),'JPEG',x0,y,46,32.2);doc.setDrawColor(180);doc.rect(x0,y,46,32.2)}
    x0+=49;
    const ph=(o.photos||[])[0];if(ph){try{const im=await loadImg(burl('ph'+o.id+'_0_'+(o.v||0),ph));const c=document.createElement('canvas');const s=Math.min(1,700/Math.max(im.naturalWidth,im.naturalHeight));c.width=im.naturalWidth*s;c.height=im.naturalHeight*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);
      const bh=38,bw=Math.min(52,bh*c.width/c.height),bh2=bw*c.height/c.width;doc.addImage(c.toDataURL('image/jpeg',.8),'JPEG',x0,y,bw,bh2);x0+=bw+3}catch(e){}}else x0+=0;
    const tw=W-M-x0;doc.setTextColor(95);doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.text(pdfTxt([o.piece,pl&&pl.nom].filter(Boolean).join(' - ')),x0,y+3);
    doc.setTextColor(20);doc.setFontSize(9.5);const lines=doc.splitTextToSize(pdfTxt(o.texte||''),tw).slice(0,6);doc.text(lines,x0,y+8);
    doc.setFontSize(7.5);doc.setTextColor(...(o.statut==='levee'?[31,138,76]:o.statut==='encours'?[199,119,0]:RED));doc.setFont('helvetica','bold');doc.text(pdfTxt(STAT[o.statut]+(o.leve?' le '+fmtD(o.leve):'')),x0,y+8+lines.length*4.2+2);
    doc.setFont('helvetica','normal');doc.setTextColor(120);doc.text('Releve le '+fmtD(o.cree)+((o.photos||[]).length>1?'  -  '+o.photos.length+' photos':''),x0,y+8+lines.length*4.2+6);
    y+=H;doc.setDrawColor(225);doc.line(M,y-3,W-M,y-3)}
  foot();return{blob:doc.output('blob'),n:obs.length};
}
function pinOn(x,cx,cy,r,o){x.beginPath();x.arc(cx,cy,r,0,7);x.fillStyle=o.statut==='levee'?'#1f8a4c':o.statut==='encours'?'#c77700':'#d71920';x.fill();x.lineWidth=Math.max(2,r*.18);x.strokeStyle='#fff';x.stroke();
  x.fillStyle='#fff';x.font=`bold ${Math.round(r*1.05)}px Helvetica,Arial,sans-serif`;x.textAlign='center';x.textBaseline='middle';x.fillText(String(o.n),cx,cy+r*.05)}

/* ================= démarrage ================= */
const netUp=()=>{$('#net').hidden=navigator.onLine};addEventListener('online',netUp);addEventListener('offline',netUp);netUp();
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{});let had=!!navigator.serviceWorker.controller;navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)toast('Nouvelle version installée : fermez et rouvrez l\'appli.',8000);had=true})}
(async()=>{try{db=await openDB();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();await seed();route()}catch(e){view.innerHTML='<div class="empty">Stockage indisponible sur ce navigateur : '+esc(e.message)+'</div>'}})();
})();
