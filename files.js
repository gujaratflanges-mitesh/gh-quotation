/* Files tab: upload any file (PDF, drawing, photo, Excel...) from computer or phone and open it on the other device.
   Stored in the owner's own Google Drive, in the hidden app folder (same sign-in as Sync, no new permission). Nothing is public.
   Folders are a simple label on each file. */
const FL={files:[],busy:false,loaded:false,q:'',folder:''};
const FL_MAX=100*1024*1024;
function flEsc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function flSize(n){n=+n||0;return n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?Math.round(n/1024)+' KB':n+' B'}
function flDate(t){const d=new Date(t);return isNaN(d)?'':d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})+' '+d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}
function flIcon(f){const m=f.mimeType||'',n=(f.name||'').toLowerCase();
  if(/pdf/.test(m)||/\.pdf$/.test(n))return'PDF';if(/^image\//.test(m))return'IMG';if(/sheet|excel|csv/.test(m)||/\.(xlsx?|csv)$/.test(n))return'XLS';
  if(/word|document/.test(m)||/\.docx?$/.test(n))return'DOC';if(/dwg|dxf/.test(n))return'CAD';if(/zip|rar|7z/.test(n))return'ZIP';return'FILE'}
function flViewable(f){const m=f.mimeType||'';return /^image\//.test(m)||/pdf|text\/plain/.test(m)||/\.(pdf|png|jpe?g|gif|webp|txt)$/i.test(f.name||'')}
function flLive(){return SY.tok&&Date.now()<SY.exp}
function flView(){
  const box=document.getElementById('pFiles');if(!box)return;
  if(!box.dataset.init){box.dataset.init='1';box.innerHTML='<div class="panel"><h2>Files (computer &harr; phone)</h2>'+
    '<p class="note" style="margin:0 0 10px">Upload any file here (drawing, PDF, photo, Excel). It is kept in your own Google Drive (hidden app folder, private) and shows on every phone / computer where you sign in with the same Google account.</p>'+
    '<div id="flBar" class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap;align-items:flex-end"></div><div id="flList"></div></div>'}
  const bar=document.getElementById('flBar');
  if(!flLive()){bar.innerHTML='<button class="btn pri" id="flSign">&#9729; Sign in with Google to open Files</button><span class="note">Same Google sign-in as Sync. Tap once.</span>';
    document.getElementById('flSign').onclick=flSign;document.getElementById('flList').innerHTML='';return}
  const fo=[...new Set(FL.files.map(f=>(f.appProperties&&f.appProperties.folder)||'').filter(Boolean))].sort();
  bar.innerHTML='<label class="btn pri" style="cursor:pointer;display:inline-block;flex-direction:row">&#11014; Upload files<input type="file" id="flUp" multiple style="display:none"></label>'+
    '<label style="flex:0 1 170px">Put in folder (optional)<input id="flFolder" list="flFolders" placeholder="e.g. Drawings" value="'+flEsc(FL.folder)+'"></label><datalist id="flFolders">'+fo.map(x=>'<option value="'+flEsc(x)+'">').join('')+'</datalist>'+
    '<label style="flex:1 1 140px">Search<input id="flQ" placeholder="name or folder" value="'+flEsc(FL.q)+'"></label>'+
    '<button class="btn" id="flRef">Refresh</button>';
  document.getElementById('flUp').onchange=e=>flUpload([...e.target.files]).then(()=>{e.target.value=''});
  document.getElementById('flFolder').oninput=e=>{FL.folder=e.target.value.trim()};
  document.getElementById('flQ').oninput=e=>{FL.q=e.target.value;flRows()};
  document.getElementById('flRef').onclick=()=>flLoad(true);
  flRows();
}
function flRows(){
  const el=document.getElementById('flList');if(!el)return;
  if(!FL.loaded){el.innerHTML='<p class="note">Loading...</p>';return}
  const q=FL.q.trim().toLowerCase();
  const list=FL.files.filter(f=>!q||((f.name||'')+' '+((f.appProperties&&f.appProperties.folder)||'')).toLowerCase().includes(q));
  if(!list.length){el.innerHTML='<p class="note">'+(FL.files.length?'No file matches.':'No files yet. Tap Upload files.')+'</p>';return}
  const grp={};list.forEach(f=>{const k=(f.appProperties&&f.appProperties.folder)||'';(grp[k]=grp[k]||[]).push(f)});
  const keys=Object.keys(grp).sort((a,b)=>a===''?1:b===''?-1:a.localeCompare(b));
  el.innerHTML=keys.map(k=>'<div style="margin:10px 0 4px;font-weight:700;color:var(--navy)">&#128193; '+(k?flEsc(k):'No folder')+' <span class="note">('+grp[k].length+')</span></div>'+
    grp[k].map(f=>'<div class="flrow" data-id="'+flEsc(f.id)+'" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-radius:8px;padding:7px 9px;margin-bottom:6px;background:var(--panel)">'+
      '<span style="flex:0 0 38px;text-align:center;font:700 11px var(--f-body);background:var(--soft);border-radius:6px;padding:6px 0">'+flIcon(f)+'</span>'+
      '<span style="flex:1 1 180px;min-width:0"><b style="word-break:break-word">'+flEsc(f.name)+'</b><br><span class="note">'+flSize(f.size)+' &middot; '+flDate(f.modifiedTime)+'</span></span>'+
      (flViewable(f)?'<button class="btn sm" data-a="open">Open</button>':'')+'<button class="btn sm" data-a="dl">Download</button><button class="btn sm" data-a="ren">Rename</button><button class="btn sm" data-a="mv">Folder</button><button class="btn sm del" data-a="del">Delete</button></div>').join('')).join('');
  el.querySelectorAll('.flrow button').forEach(b=>b.onclick=()=>flAct(b.dataset.a,b.closest('.flrow').dataset.id));
}
function flSign(){syToken().then(()=>{try{localStorage.setItem('ghq_sync_on','true')}catch(e){}return flLoad(true)}).catch(e=>{toast(e.message||String(e));flView()})}
async function flLoad(show){
  if(!flLive()){flView();return}
  FL.loaded=false;flView();
  try{
    let all=[],pt='';
    do{const u='https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q='+encodeURIComponent("name != 'ghq_sync.json' and trashed=false")+'&orderBy=modifiedTime%20desc&pageSize=200&fields=nextPageToken,files(id,name,size,mimeType,modifiedTime,appProperties)'+(pt?'&pageToken='+encodeURIComponent(pt):'');
      const j=await (await syApi(u)).json();all=all.concat(j.files||[]);pt=j.nextPageToken||''}while(pt);
    FL.files=all;FL.loaded=true;flView();
  }catch(e){FL.loaded=true;flView();toast(e.message||String(e))}
}
async function flUpload(arr){
  if(!arr.length||FL.busy)return;FL.busy=true;let ok=0;
  try{
    for(const f of arr){
      if(f.size>FL_MAX){toast(f.name+' is bigger than 100 MB, skipped');continue}
      toast('Uploading '+f.name+' ('+(ok+1)+'/'+arr.length+')...');
      const meta={name:f.name,parents:['appDataFolder']};if(FL.folder)meta.appProperties={folder:FL.folder};
      const bd='ghqf'+Date.now()+Math.random().toString(36).slice(2);
      const body=new Blob(['--'+bd+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+bd+'\r\nContent-Type: '+(f.type||'application/octet-stream')+'\r\n\r\n',f,'\r\n--'+bd+'--']);
      await syApi('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+bd},body});ok++}
    toast(ok+' file'+(ok===1?'':'s')+' uploaded');await flLoad();
  }catch(e){toast(e.message||String(e))}finally{FL.busy=false}
}
async function flBlob(id){return await (await syApi('https://www.googleapis.com/drive/v3/files/'+id+'?alt=media')).blob()}
async function flAct(a,id){
  const f=FL.files.find(x=>x.id===id);if(!f)return;
  try{
    if(a==='open'){const w=window.open('','_blank');toast('Opening...');const b=await flBlob(id);const u=URL.createObjectURL(b.type?b:new Blob([b],{type:f.mimeType||''}));if(w)w.location.href=u;else{const l=document.createElement('a');l.href=u;l.target='_blank';document.body.appendChild(l);l.click();l.remove()}setTimeout(()=>URL.revokeObjectURL(u),120000)}
    else if(a==='dl'){toast('Downloading...');const b=await flBlob(id);const u=URL.createObjectURL(b);const l=document.createElement('a');l.href=u;l.download=f.name;document.body.appendChild(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)}
    else if(a==='ren'){const n=prompt('New file name',f.name);if(!n||!n.trim()||n.trim()===f.name)return;await flPatch(id,{name:n.trim()});toast('Renamed');await flLoad()}
    else if(a==='mv'){const cur=(f.appProperties&&f.appProperties.folder)||'';const n=prompt('Folder name (empty = no folder)',cur);if(n===null)return;await flPatch(id,{appProperties:{folder:n.trim()||null}});toast('Moved');await flLoad()}
    else if(a==='del'){if(!confirm('Delete "'+f.name+'" from Files on all devices?'))return;await syApi('https://www.googleapis.com/drive/v3/files/'+id,{method:'DELETE'});toast('Deleted');await flLoad()}
  }catch(e){toast(e.message||String(e))}
}
function flPatch(id,obj){return syApi('https://www.googleapis.com/drive/v3/files/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(obj)})}
/* called when the Files tab is opened */
function filesOpen(){
  if(flLive()){if(!FL.loaded||!FL.files.length)flLoad();else flView()}
  else{flView();/* silent sign-in may still be finishing: check again shortly */let n=0;const t=setInterval(()=>{n++;if(flLive()){clearInterval(t);flLoad()}else if(n>8){clearInterval(t)}},700)}
}
