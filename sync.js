/* Sync of saved quotations and parties between phone and computer, through the owner's own Google Drive (hidden app folder).
   Uses the same Google sign-in as the Gmail tab. Nothing is public. Records are merged by id, newest change wins, deletions are remembered. */
const SY={busy:false,on:false,tok:null,exp:0,seen:false};
const SY_SCOPE='https://www.googleapis.com/auth/drive.appdata';
/* own Google sign-in for sync only (Drive app folder). Gmail permission is NOT needed for sync. Must start straight from a tap. */
function syToken(){
  if(SY.tok&&Date.now()<SY.exp)return Promise.resolve(SY.tok);
  return gmLoadGis().then(()=>new Promise((res,rej)=>{
    const cid=gmCid();if(!cid){rej(new Error('Google client id is not set yet.'));return}
    const tc=google.accounts.oauth2.initTokenClient({client_id:cid,scope:SY_SCOPE,callback:r=>{
      if(r&&r.access_token){SY.tok=r.access_token;SY.exp=Date.now()+((+r.expires_in||3600)-90)*1000;res(SY.tok)}
      else rej(new Error((r&&(r.error_description||r.error))||'Google sign-in was not completed.'))},
      error_callback:e=>rej(new Error('Google sign-in was closed or blocked'+(e&&e.type?' ('+e.type+')':'')+'.'))});
    tc.requestAccessToken({prompt:SY.seen||syLs('ghq_sync_on',false)?'':'consent'});SY.seen=true}));
}
function syLs(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function syTs(r){return +r.ts||(+String(r.id||'').replace(/\D/g,'').slice(0,13))||0}
function syTomb(id){const d=syLs('ghq_del',{});d[id]=Date.now();try{localStorage.setItem('ghq_del',JSON.stringify(d))}catch(e){}syAuto()}
function syMerge(remote){
  const del=Object.assign({},syLs('ghq_del',{}),(remote&&remote.del)||{});const cut=Date.now()-120*864e5;Object.keys(del).forEach(k=>{if(del[k]<cut)delete del[k]});
  const mergeList=(a,b)=>{const m=new Map();[...(a||[]),...(b||[])].forEach(r=>{if(!r||!r.id)return;const o=m.get(r.id);if(!o||syTs(r)>syTs(o))m.set(r.id,r)});
    return [...m.values()].filter(r=>!(del[r.id]&&del[r.id]>=syTs(r)))};
  const s=mergeList(saved,remote&&remote.saved).sort((x,y)=>syTs(y)-syTs(x));
  const p=mergeList(parties,remote&&remote.parties);
  const mi=mergeList(typeof mine!=='undefined'?mine:[],remote&&remote.mine);
  let flr=null;try{const lf=JSON.parse(localStorage.getItem('flrate1')||'null'),rf=remote&&remote.flr;flr=(rf&&rf.r&&(!lf||(rf.ts||0)>(lf.ts||0)))?rf:lf;if(flr&&flr!==lf)localStorage.setItem('flrate1',JSON.stringify(flr))}catch(e){}
  try{const rm=remote&&remote.flsrc;if(rm&&rm.m&&(rm.ts||0)>(+localStorage.getItem('ghq_flsrc_ts')||0)){localStorage.setItem('ghq_flsrc',rm.m);localStorage.setItem('ghq_flsrc_ts',String(rm.ts))}}catch(e){}
  return{saved:s,parties:p,mine:mi,del,flr};
}
async function syApi(url,opt){
  const r=await fetch(url,Object.assign({},opt||{},{headers:Object.assign({Authorization:'Bearer '+SY.tok},(opt&&opt.headers)||{})}));
  if(r.status===401){SY.tok=null;throw new Error('Google session ended. Tap Sync again.')}
  if(r.status===403){let m='';try{m=(await r.json()).error.message}catch(e){}SY.tok=null;SY.seen=false;throw new Error('Google Drive permission missing. '+(m||'')+' (Enable Drive API in Google Cloud and sign in again, allowing Drive app data.)')}
  if(!r.ok)throw new Error('Google Drive said '+r.status);
  return r;
}
async function syRun(){
  if(SY.busy)return;SY.busy=true;setSyBtn('Syncing...');
  try{
    const q=encodeURIComponent("name='ghq_sync.json'");
    const lj=await (await syApi('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q='+q+'&fields=files(id)&pageSize=5')).json();
    const id=lj.files&&lj.files[0]&&lj.files[0].id;let remote=null;
    if(id){try{remote=await (await syApi('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media')).json()}catch(e){if(/permission|ended/.test(e.message))throw e;remote=null}}
    const m=syMerge(remote);
    saved=m.saved;parties=m.parties;if(typeof mine!=='undefined'){mine=m.mine;try{localStorage.setItem('ghq_mine',JSON.stringify(mine));if(typeof fillMine==='function')fillMine()}catch(e){}}
    try{localStorage.setItem('ghq_saved',JSON.stringify(saved));localStorage.setItem('ghq_parties',JSON.stringify(parties));localStorage.setItem('ghq_del',JSON.stringify(m.del))}catch(e){}
    syRaiseNext(remote&&remote.nn);const renum=syFixNo();if(renum)toast('Quotation number changed to '+Q.no+' (the old number was already used on another device)');
    renderSaved();renderParties();
    const body=JSON.stringify({v:1,ts:Date.now(),nn:CFG.set.nextNo,saved:m.saved,parties:m.parties,mine:m.mine,del:m.del,flr:m.flr,flsrc:syFlsrc()});
    if(id)await syApi('https://www.googleapis.com/upload/drive/v3/files/'+id+'?uploadType=media',{method:'PATCH',headers:{'Content-Type':'application/json'},body});
    else{const bd='ghqb'+Date.now();const mp='--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({name:'ghq_sync.json',parents:['appDataFolder']})+'\r\n--'+bd+'\r\nContent-Type: application/json\r\n\r\n'+body+'\r\n--'+bd+'--';
      await syApi('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+bd},body:mp})}
    SY.on=true;try{localStorage.setItem('ghq_sync_on','1')}catch(e){}
    const t=new Date();setSyBtn('Synced '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0'),true);
    return {saved:saved.length,parties:parties.length};
  }finally{SY.busy=false}
}
function setSyBtn(t,ok){const b=document.getElementById('btnSync');if(!b)return;b.textContent='☁ '+t;b.classList.toggle('pri',!!ok)}
/* tap: sign in if needed, then sync. Must start straight from the tap so Google's popup is allowed */
function syTap(){
  syToken().then(()=>syRun()).then(r=>{if(r)toast('Synced: '+r.saved+' quotation(s), '+r.parties+' part'+(r.parties===1?'y':'ies'))}).catch(e=>{setSyBtn('Sync');toast(e.message||String(e))});
}
/* after every change: sync quietly if the Google sign-in is already active */
function syAuto(){if(SY.tok&&Date.now()<SY.exp&&!SY.busy)syRun().catch(()=>setSyBtn('Sync'))}
/* app open: if this device was synced before, try to sign in without any popup */
function syBoot(){
  if(!syLs('ghq_sync_on',false))return;
  try{gmLoadGis().then(()=>{const cid=gmCid();if(!cid)return;
    const tc=google.accounts.oauth2.initTokenClient({client_id:cid,scope:SY_SCOPE,prompt:'none',callback:r=>{if(r&&r.access_token){SY.tok=r.access_token;SY.exp=Date.now()+((+r.expires_in||3600)-90)*1000;SY.seen=true;syRun().catch(()=>setSyBtn('Sync'))}},error_callback:()=>{}});
    tc.requestAccessToken({prompt:'none'})}).catch(()=>{})}catch(e){}
}

/* ---- quotation numbers stay in one sequence on every device ---- */
function syNoOf(n){const m=String(n||'').match(/(\d+)$/);return m&&String(n).startsWith(CFG.set.noPrefix)?parseInt(m[1],10):0}
/* highest number used anywhere (saved quotations on all devices + remembered counter) -> next number */
function syRaiseNext(remoteNn){
  let mx=Math.max(CFG.set.nextNo-1,+remoteNn-1||0);(saved||[]).forEach(r=>{mx=Math.max(mx,syNoOf(r.no))});
  if(mx+1>CFG.set.nextNo){CFG.set.nextNo=mx+1}
  try{localStorage.setItem('ghq_next',String(CFG.set.nextNo))}catch(e){}
}
/* if the quotation on screen (not yet saved) has a number that another saved quotation already uses, give it the next free number */
function syFixNo(){
  if(!Q||Q.id)return false;const n=syNoOf(Q.no);if(!n)return false;
  if(!(saved||[]).some(r=>r.id!==Q.id&&String(r.no)===String(Q.no)))return false;
  Q.no=nextNo();const el=document.getElementById('qNo');if(el)el.value=Q.no;try{draftSave()}catch(e){}
  return true;
}
/* ---- manual backup: export / import all saved quotations and parties as one file (no Google needed) ---- */
function syFlsrc(){try{const m=localStorage.getItem('ghq_flsrc');return m?{m,ts:+localStorage.getItem('ghq_flsrc_ts')||0}:null}catch(e){return null}}
function syExport(){
  const data=JSON.stringify({v:1,app:'gh-quotation',ts:Date.now(),saved:saved,parties:parties,mine:(typeof mine!=='undefined'?mine:[]),del:syLs('ghq_del',{}),flr:syLs('flrate1',null),flsrc:syFlsrc()});
  const d=new Date();const nm='GH_Quotation_Data_'+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')+'.json';
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=nm;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},5000);
  toast('Data file downloaded: '+saved.length+' quotation(s), '+parties.length+' part'+(parties.length===1?'y':'ies'));
}
async function syImport(file){
  try{
    const j=JSON.parse(await file.text());if(!j||!(Array.isArray(j.saved)||Array.isArray(j.parties)))throw new Error('This is not a quotation data file.');
    const m=syMerge({saved:j.saved||[],parties:j.parties||[],mine:j.mine||[],del:j.del||{},flr:j.flr||null,flsrc:j.flsrc||null});
    saved=m.saved;parties=m.parties;if(typeof mine!=='undefined'){mine=m.mine;try{localStorage.setItem('ghq_mine',JSON.stringify(mine));if(typeof fillMine==='function')fillMine()}catch(e){}}
    try{localStorage.setItem('ghq_saved',JSON.stringify(saved));localStorage.setItem('ghq_parties',JSON.stringify(parties));localStorage.setItem('ghq_del',JSON.stringify(m.del))}catch(e){}
    syRaiseNext(j.nn);syFixNo();renderSaved();renderParties();toast('Imported. Now '+saved.length+' quotation(s), '+parties.length+' part'+(parties.length===1?'y':'ies'));syAuto();
  }catch(e){toast('Could not import: '+(e&&e.message||e))}
}
