/* Team server (Google Sheet of the owner). Turned on only on a device that opened a team link:
   .../gh-quotation/#erp=<script url>|<key>. Without a link the app works exactly as before (Drive sync).
   With a link: saved quotations, parties and my items sync by themselves; the price list comes from the
   private Sheet; quotation numbers are checked by the server; each person sees what his role allows. */
(function(){
const LS=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
// setup from link
try{
  const h=location.hash;
  if(h.indexOf('#erp=')===0){const [u,k]=decodeURIComponent(h.slice(5)).split('|');
    if(/^https:\/\/script\.google\.com\/.+\/exec$/.test(u||'')&&k){const old=LS('ghq_erp',null);LSset('ghq_erp',{url:u,key:k});if(!old||old.key!==k){['ghq_erp_me','ghq_erp_at','ghq_erp_sent'].forEach(x=>localStorage.removeItem(x))}}
    history.replaceState(null,'',location.pathname+location.search)}
}catch(e){}
const E=LS('ghq_erp',null);
window.ERP={on:!!(E&&E.url&&E.key),me:LS('ghq_erp_me',null),team:[],busy:false};
ERP.can=()=>true;
if(!ERP.on)return;
// what each person may do (ticks set by the owner in the Team screen)
const PERMS=[['q','Make quotations'],['qa','See all quotations (not only own)'],['fl','Follow-up and quotation flow'],['wo','Make and edit work orders'],['ws','See work orders and move stages'],['po','See PO files and PO rates'],['ac','Dispatch and Tally bill (accounts)'],['rt','Change rates (price list and flange rates)']];
const DEFP={office:['q','qa','fl','wo','ws','ac'],sales:['q','fl','wo','ws','ac'],factory:['ws']};
const permsOf=u=>Array.isArray(u&&u.p)?u.p:Array.isArray(u&&u.perms)?u.perms:((DEFP[u&&u.role]||[]).concat(u&&u.po&&u.role!=='factory'?['po']:[]));
ERP.can=k=>{const m=ERP.me;if(!m)return true;if(m.role==='owner')return true;return permsOf(m).indexOf(k)>=0};
ERP.perms=PERMS;
const ROLE={owner:'Owner',office:'Office',sales:'Sales',factory:'Factory'};

// the price list comes from the private Sheet, not from the public file
const _fetch=window.fetch.bind(window);
let firstDone;ERP.ready=new Promise(r=>{firstDone=r});setTimeout(()=>firstDone(),15000);
const ratesResp=()=>{const r=LS('ghq_erp_rates',null);return r?new Response(JSON.stringify(r),{status:200,headers:{'Content-Type':'application/json'}}):null};
window.fetch=function(u,o){
  try{const s=typeof u==='string'?u:(u&&u.url)||'';
    if(/(^|\/)rates\.json(\?|$)/.test(s.replace(location.origin,''))){
      const r=ratesResp();if(r)return Promise.resolve(r);
      return ERP.ready.then(()=>ratesResp()||_fetch(u,o));}}catch(e){}
  return _fetch(u,o);
};

async function call(body){
  const r=await _fetch(E.url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({key:E.key},body)),redirect:'follow'});
  const j=await r.json();if(!j.ok){const e=new Error(j.error||'error');e.code=j.error;throw e}return j;
}
ERP.call=call;ERP.run=()=>run();
ERP.wf=LS('ghq_erp_wf',null);ERP.needs=LS('ghq_erp_needs',{});
function mergeTs(a,b){const m=new Map();[...(a||[]),...(b||[])].forEach(r=>{if(!r||!r.id)return;const o=m.get(r.id);if(!o||(+r.ts||0)>(+o.ts||0))m.set(r.id,r)});return [...m.values()]}
ERP.mergeTs=mergeTs;
function applyMe(j){
  if(j.me){ERP.me=j.me;LSset('ghq_erp_me',j.me)}
  if(j.team)ERP.team=j.team;
  ui();
}
function applyRates(r){
  if(!r||!r.rates)return;
  const had=LS('ghq_erp_rates',null);LSset('ghq_erp_rates',r);
  if(had&&had.version===r.version)return;
  try{
    CFG={rates:clone(DEF_RATES),set:clone(DEF_SET),co:clone(DEF_CO),hyd:clone(DEF_HYD),bsp:clone(DEF_BSP),wp:clone(DEF_WP)};mergeCfg(r);devNext();
    localStorage.setItem('ghq_rates',JSON.stringify(r));localStorage.setItem('ghq_ver',String(r.version));
    RV={version:r.version,updated:r.updated||''};showVer(true);
    $('coName').textContent=CFG.co.name;renderRates();Q.items.forEach((_,n)=>updCalc(n));renderSummary();
    if(had)toast('Rates updated to version '+r.version);
  }catch(e){console.warn(e)}
}

// one sync: send what changed here, get what changed elsewhere
async function run(){
  if(ERP.busy)return;ERP.busy=true;SY.busy=true;setSyBtn('Syncing...');
  try{
    const at=+localStorage.getItem('ghq_erp_at')||0,last=+localStorage.getItem('ghq_erp_sent')||0,t0=Date.now();
    const sent=(saved||[]).filter(r=>!last||syTs(r)>last-10*60e3);
    const body={action:'sync',since:at,saved:sent,parties:parties,mine:typeof mine!=='undefined'?mine:[],del:syLs('ghq_del',{}),
      flr:syLs('flrate1',null),flsrc:syFlsrc(),nn:CFG.set.nextNo,prefix:CFG.set.noPrefix,flows:LS('ghq_flows',[]),inquiries:LS('ghq_inq',[]),orders:LS('ghq_orders',[]),pos:LS('ghq_pos',[])};
    const j=await call(body);
    applyMe(j);
    if(j.rates)applyRates(j.rates);
    else if(j.me&&j.me.role==='owner'){const cur=LS('ghq_rates',null);if(cur&&cur.rates){try{const k=await call({action:'rates',rates:cur});if(k.rates)LSset('ghq_erp_rates',k.rates)}catch(e){}}}
    takeOrders(j);
    if(j.me&&!(ERP.can('q')||ERP.can('qa')||ERP.can('fl'))){localStorage.setItem('ghq_erp_at',String(j.at||Date.now()));const t=new Date();setSyBtn('Synced '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0'),true);if(typeof window.ordRender==='function')window.ordRender(true);return {saved:0,parties:0}}
    // the Sheet may turn a date into a long date text: keep it as YYYY-MM-DD
    (j.saved||[]).forEach(r=>{if(r.date&&!/^\d{4}-\d{2}-\d{2}$/.test(r.date)){const d=new Date(r.date);if(!isNaN(d))r.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}});
    const m=syMerge({saved:j.saved||[],parties:j.parties||[],mine:j.mine||[],del:j.del||{},flr:j.flr||null,flsrc:j.flsrc||null});
    m.saved.forEach(r=>{if(r.date&&!/^\d{4}-\d{2}-\d{2}$/.test(r.date)){const d=new Date(r.date);if(!isNaN(d))r.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}});
    saved=m.saved;parties=m.parties;if(typeof mine!=='undefined'){mine=m.mine;LSset('ghq_mine',mine);if(typeof fillMine==='function')fillMine()}
    LSset('ghq_saved',saved);LSset('ghq_parties',parties);LSset('ghq_del',m.del);
    syRaiseNext(j.nn);const renum=syFixNo();if(renum)toast('Quotation number changed to '+Q.no+' (the old number was already used)');
    // the server may have given a quotation a new number (same number saved on two devices)
    if(Q&&Q.id){const s=saved.find(r=>r.id===Q.id);if(s&&s.no!==Q.no){Q.no=s.no;const el=$('qNo');if(el)el.value=Q.no;toast('This quotation got number '+Q.no+' (the old one was already used)')}}
    const del2=m.del||{};
    LSset('ghq_flows',mergeTs(LS('ghq_flows',[]),j.flows||[]));
    LSset('ghq_inq',mergeTs(LS('ghq_inq',[]),j.inquiries||[]).filter(r=>!(del2[r.id]&&del2[r.id]>=(+r.ts||0))));
    if(j.wf){ERP.wf=j.wf;LSset('ghq_erp_wf',j.wf)}if(j.needs){ERP.needs=j.needs;LSset('ghq_erp_needs',j.needs)}
    renderSaved();renderParties();if(typeof window.flowRender==='function')window.flowRender();if(typeof window.ordRender==='function')window.ordRender(true);
    localStorage.setItem('ghq_erp_at',String(j.at||Date.now()));localStorage.setItem('ghq_erp_sent',String(t0));
    const t=new Date();setSyBtn('Synced '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0'),true);
    return {saved:saved.length,parties:parties.length};
  }catch(e){
    setSyBtn(e.code==='wrong-key'?'Link stopped':'Offline');
    if(e.code==='wrong-key')toast('This team link does not work any more. Ask the owner for a new link.');
    throw e;
  }finally{ERP.busy=false;SY.busy=false;firstDone()}
}
// orders (work orders for everyone) and POs (only for people the owner allows)
ERP.wo=LS('ghq_erp_wo',null);ERP.canPO=LS('ghq_erp_canpo',false);
function takeOrders(j){
  if(j.orders)LSset('ghq_orders',mergeTs(LS('ghq_orders',[]),j.orders));
  if(j.wo){ERP.wo=j.wo;LSset('ghq_erp_wo',j.wo)}
  if(j.canPO!==undefined){ERP.canPO=!!j.canPO;LSset('ghq_erp_canpo',ERP.canPO)}
  if(j.pos)LSset('ghq_pos',ERP.canPO?mergeTs(LS('ghq_pos',[]),j.pos):[]);
}
// use the team server in place of Google Drive sync
SY.tok='erp';SY.exp=9e15;SY.seen=true;
window.syToken=()=>Promise.resolve('erp');
window.syRun=run;
window.syTap=()=>run().then(r=>{if(r)toast('Synced: '+r.saved+' quotation(s), '+r.parties+' part'+(r.parties===1?'y':'ies'))}).catch(e=>{if(e.code!=='wrong-key')toast('No internet. Your work is kept on this device and will go when online.')});
window.syBoot=()=>{run().catch(()=>{})};
setInterval(()=>{if(!document.hidden&&!ERP.busy)run().catch(()=>{})},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)run().catch(()=>{})});
addEventListener('online',()=>run().catch(()=>{}));

// ---------- screen: who am I, what may I see, team ----------
function ui(){
  const me=ERP.me;if(!document.getElementById('btnSync'))return;
  let chip=document.getElementById('erpWho');
  if(!chip){chip=document.createElement('span');chip.id='erpWho';chip.className='chip';chip.style.cssText='background:#e8f0fa;color:#00204f;font-weight:600';document.getElementById('btnSync').before(chip)}
  chip.textContent=me?me.name+' · '+ROLE[me.role]:'Team';
  const own=me&&me.role==='owner';
  const t1=document.getElementById('tabCost');if(t1)t1.classList.toggle('hide',!!me&&!own);
  const t2=document.getElementById('tabRates');if(t2)t2.classList.toggle('hide',!!me&&!own&&!ERP.can('rt'));
  let tb=document.getElementById('btnTeam');
  if(own&&!tb){tb=document.createElement('button');tb.id='btnTeam';tb.className='btn sm';tb.innerHTML='&#128101; Team';tb.onclick=openTeam;document.getElementById('btnSync').after(tb)}
  if(tb)tb.classList.toggle('hide',!own);
  const noQ=me&&!own&&!ERP.can('q')&&!ERP.can('qa');
  ['tabNew','tabSaved','tabParties','tabMail','tabFiles'].forEach(id=>{const t=document.getElementById(id);if(t)t.classList.toggle('hide',!!noQ)});
  const to=document.getElementById('tabOrd');if(to)to.classList.toggle('hide',!!me&&!own&&!(ERP.can('wo')||ERP.can('ws')||ERP.can('ac')));
  const td=document.getElementById('tabDesk');if(td)td.classList.toggle('hide',!!me&&!own&&!(ERP.can('fl')||ERP.can('q')));
}
document.addEventListener('DOMContentLoaded',ui);

// team dialog (owner)
const css='#erpDlg{border:0;border-radius:12px;padding:0;width:min(520px,96vw);max-height:92vh}#erpDlg::backdrop{background:rgba(0,0,0,.45)}#erpDlg .in{padding:16px;display:grid;gap:10px}#erpDlg .m{border:1px solid #dfe3e8;border-radius:10px;padding:10px;display:grid;gap:8px}#erpDlg .top{display:flex;justify-content:space-between;gap:8px}#erpDlg select,#erpDlg input{font:inherit;font-size:16px;padding:9px;border:1px solid #c3c9d0;border-radius:8px;width:100%}#erpDlg .r{display:flex;gap:8px;flex-wrap:wrap}#erpDlg .r>*{flex:1}';
function dlg(html){
  let d=document.getElementById('erpDlg');
  if(!d){const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);d=document.createElement('dialog');d.id='erpDlg';document.body.appendChild(d)}
  d.innerHTML='<div class="in">'+html+'</div>';if(!d.open)d.showModal();return d;
}
const esc2=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const RHELP='<p class="note" style="margin:0"><b>Office:</b> sees, makes and edits all quotations. No Cost or Rates tab.<br><b>Sales:</b> sees and makes only own quotations. No Cost or Rates tab.<br><b>Factory:</b> no quotations; sees work orders (no rates) and updates their progress.<br><b>Sees PO:</b> can open uploaded PO files and see order rates. Tick it only for people you trust.</p>';
function openTeam(){
  const d=dlg('<h2 style="margin:0">Team</h2>'+RHELP+'<div id="tmList" style="display:grid;gap:8px"><p class="note">Loading…</p></div><div class="r"><button class="btn pri" id="tmNew">+ New member</button><button class="btn" id="tmBin">&#128465; Recycle bin</button></div><button class="btn" id="tmClose">Close</button>');
  d.querySelector('#tmClose').onclick=()=>d.close();
  d.querySelector('#tmNew').onclick=()=>editUser(null);
  d.querySelector('#tmBin').onclick=openBin;
  call({action:'state'}).then(j=>{applyMe(j);drawTeam()}).catch(()=>{d.querySelector('#tmList').innerHTML='<p class="note">No internet. Try again.</p>'});
}
function teamLink(k){return location.origin+location.pathname+'#erp='+encodeURIComponent(E.url+'|'+k)}
function drawTeam(){
  const el=document.getElementById('tmList');if(!el)return;
  el.innerHTML=ERP.team.length?ERP.team.map((u,n)=>'<div class="m"><div class="top"><b>'+esc2(u.name)+(u.active?'':' (stopped)')+'</b><span class="note">'+ROLE[u.role]+' · '+permsOf(u).length+' of '+PERMS.length+' allowed'+'</span></div><div class="r">'+(u.active?'<button class="btn sm pri" data-wa="'+n+'">WhatsApp link</button>':'')+'<button class="btn sm" data-ed="'+n+'">Edit</button></div></div>').join(''):'<p class="note">No members yet.</p>';
  el.onclick=e=>{const w=e.target.closest('[data-wa]'),x=e.target.closest('[data-ed]');
    if(x)editUser(ERP.team[+x.dataset.ed]);
    if(w){const u=ERP.team[+w.dataset.wa];window.open('https://wa.me/?text='+encodeURIComponent('Gujarat Hose quotation app – '+u.name+' - your link. Open it in Chrome, then tap ⋮ > Add to Home screen. Do not share this link.\n'+teamLink(u.key)),'_blank')}};
}
function editUser(u){
  const d=dlg('<h2 style="margin:0">'+(u?'Edit member':'New member')+'</h2><label>Name<input id="tuName" value="'+esc2(u?u.name:'')+'"></label><label>Type<select id="tuRole"><option value="office">Office</option><option value="sales">Sales</option><option value="factory">Factory</option></select></label><div id="tuPerms" style="display:grid;gap:6px;border:1px solid #dfe3e8;border-radius:10px;padding:10px"><b style="font-size:14px">What this person may do</b>'+PERMS.map(p=>'<label style="display:flex;gap:8px;align-items:center;font-size:15px"><input type="checkbox" data-perm="'+p[0]+'" style="width:20px;height:20px"'+(permsOf(u||{role:'office'}).indexOf(p[0])>=0?' checked':'')+'> '+p[1]+'</label>').join('')+'<span class="note">Changing the Type above fills the usual ticks for that type. Then change any tick you want.</span></div>'+(u?'<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="tuAct" style="width:20px"'+(u.active?' checked':'')+'> Active</label>':'')+RHELP+'<p class="note" id="tuErr" style="color:#c62828"></p><div class="r"><button class="btn" id="tuCancel">Cancel</button><button class="btn pri" id="tuSave">Save</button></div>');
  if(u)d.querySelector('#tuRole').value=u.role;
  d.querySelector('#tuRole').onchange=e=>{const dp=DEFP[e.target.value]||[];d.querySelectorAll('[data-perm]').forEach(c=>{c.checked=dp.indexOf(c.dataset.perm)>=0})};
  d.querySelector('#tuCancel').onclick=openTeam;
  d.querySelector('#tuSave').onclick=async()=>{const name=d.querySelector('#tuName').value.trim();if(!name){d.querySelector('#tuErr').textContent='Enter a name.';return}
    d.querySelector('#tuErr').textContent='Saving…';
    try{const j=await call({action:'team',ukey:u?u.key:'',name,role:d.querySelector('#tuRole').value,perms:[...d.querySelectorAll('[data-perm]')].filter(c=>c.checked).map(c=>c.dataset.perm),po:!!d.querySelector('[data-perm="po"]:checked'),active:u?d.querySelector('#tuAct').checked:true});applyMe(j);openTeam()}
    catch(e){d.querySelector('#tuErr').textContent=e.code==='name-taken'?'This name is already used.':'No internet. Try again.'}};
}
function openBin(){
  const d=dlg('<h2 style="margin:0">Recycle bin</h2><p class="note" style="margin:0">Deleted quotations. Tap Restore to bring one back.</p><div id="bnList"><p class="note">Loading…</p></div><button class="btn" id="bnBack">Back</button>');
  d.querySelector('#bnBack').onclick=openTeam;
  const draw=j=>{const el=d.querySelector('#bnList');el.innerHTML=(j.bin||[]).length?j.bin.map(b=>'<div class="m"><div class="top"><b>'+esc2(b.no)+'</b><span class="note">Rs '+esc2(b.total)+'</span></div><div class="note">'+esc2(b.customer)+' · '+esc2(b.deleted)+'</div><button class="btn sm" data-rs="'+esc2(b.id)+'">Restore</button></div>').join(''):'<p class="note">Recycle bin is empty.</p>';
    el.onclick=async e=>{const x=e.target.closest('[data-rs]');if(!x)return;x.disabled=true;
      try{const k=await call({action:'team',restore:x.dataset.rs});const dl=syLs('ghq_del',{});delete dl[x.dataset.rs];LSset('ghq_del',dl);localStorage.setItem('ghq_erp_at','0');draw(k);run().catch(()=>{});toast('Quotation restored')}catch(er){x.disabled=false;toast('No internet. Try again.')}}};
  call({action:'team',bin:1}).then(draw).catch(()=>{d.querySelector('#bnList').innerHTML='<p class="note">No internet. Try again.</p>'});
}
})();
