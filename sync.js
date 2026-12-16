/* Sync of saved quotations and parties between phone and computer, through the owner's own Google Drive (hidden app folder).
   Uses the same Google sign-in as the Gmail tab. Nothing is public. Records are merged by id, newest change wins, deletions are remembered. */
const SY={busy:false,on:false};
function syLs(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function syTs(r){return +r.ts||(+String(r.id||'').replace(/\D/g,'').slice(0,13))||0}
function syTomb(id){const d=syLs('ghq_del',{});d[id]=Date.now();try{localStorage.setItem('ghq_del',JSON.stringify(d))}catch(e){}syAuto()}
function syMerge(remote){
  const del=Object.assign({},syLs('ghq_del',{}),(remote&&remote.del)||{});const cut=Date.now()-120*864e5;Object.keys(del).forEach(k=>{if(del[k]<cut)delete del[k]});
  const mergeList=(a,b)=>{const m=new Map();[...(a||[]),...(b||[])].forEach(r=>{if(!r||!r.id)return;const o=m.get(r.id);if(!o||syTs(r)>syTs(o))m.set(r.id,r)});
    return [...m.values()].filter(r=>!(del[r.id]&&del[r.id]>=syTs(r)))};
  const s=mergeList(saved,remote&&remote.saved).sort((x,y)=>syTs(y)-syTs(x));
  const p=mergeList(parties,remote&&remote.parties);
  return{saved:s,parties:p,del};
}
async function syApi(url,opt){
  const r=await fetch(url,Object.assign({},opt||{},{headers:Object.assign({Authorization:'Bearer '+GM.tok},(opt&&opt.headers)||{})}));
  if(r.status===401){GM.tok=null;throw new Error('Google session ended. Tap Sync again.')}
  if(r.status===403){let m='';try{m=(await r.json()).error.message}catch(e){}GM.tok=null;GM.seen=false;throw new Error('Google Drive permission missing. '+(m||'')+' (Enable Drive API in Google Cloud and sign in again, allowing Drive app data.)')}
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
    saved=m.saved;parties=m.parties;
    try{localStorage.setItem('ghq_saved',JSON.stringify(saved));localStorage.setItem('ghq_parties',JSON.stringify(parties));localStorage.setItem('ghq_del',JSON.stringify(m.del))}catch(e){}
    renderSaved();renderParties();
    const body=JSON.stringify({v:1,ts:Date.now(),saved:m.saved,parties:m.parties,del:m.del});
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
  gmToken().then(()=>syRun()).then(r=>{if(r)toast('Synced: '+r.saved+' quotation(s), '+r.parties+' part'+(r.parties===1?'y':'ies'))}).catch(e=>{setSyBtn('Sync');toast(e.message||String(e))});
}
/* after every change: sync quietly if the Google sign-in is already active */
function syAuto(){if(GM.tok&&Date.now()<GM.exp&&!SY.busy)syRun().catch(()=>setSyBtn('Sync'))}
/* app open: if this device was synced before, try to sign in without any popup */
function syBoot(){
  if(!syLs('ghq_sync_on',false))return;
  try{gmLoadGis().then(()=>{const cid=gmCid();if(!cid)return;
    const tc=google.accounts.oauth2.initTokenClient({client_id:cid,scope:GM_SCOPE,prompt:'none',callback:r=>{if(r&&r.access_token){GM.tok=r.access_token;GM.exp=Date.now()+((+r.expires_in||3600)-90)*1000;GM.seen=true;syRun().catch(()=>setSyBtn('Sync'))}},error_callback:()=>{}});
    tc.requestAccessToken({prompt:'none'})}).catch(()=>{})}catch(e){}
}
