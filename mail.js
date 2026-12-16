/* Gmail inside the app: read inquiry mails, make the quotation, create a Gmail DRAFT reply with the PDF attached.
   Nothing is ever sent automatically: the draft waits in Gmail for the owner to check and press Send.
   Needs internet and a Google OAuth client id (public id, not a secret). The access token is kept in memory only. */
const GM={tok:null,exp:0,msgs:[],cur:null,tc:null,next:null,page:0,tokens:[null],total:0,sel:new Set()};
const GM_DEF='in:inbox -category:promotions -category:social -category:updates -category:forums';
const GM_SCOPE='https://www.googleapis.com/auth/gmail.modify https://www.googleapis.com/auth/gmail.compose';
const GM_API='https://gmail.googleapis.com/gmail/v1/users/me/';
const GM_CID_DEF='1034911800961-prttipkekm6cklc8l67jrrttjmabudph.apps.googleusercontent.com'; /* public client id (not a secret): built in so sign-in never depends on the rates file loading */
function gmCid(){let v='';try{v=localStorage.getItem('ghq_gcid')||''}catch(e){}return (v||(typeof CFG!=='undefined'&&CFG.set&&CFG.set.gClientId)||GM_CID_DEF).trim()}
function gmLoadGis(){return new Promise((res,rej)=>{if(window.google&&google.accounts&&google.accounts.oauth2)return res();
  const e=document.createElement('script');e.src='https://accounts.google.com/gsi/client';e.async=true;e.onload=()=>res();e.onerror=()=>rej(new Error('Google sign-in could not load. Please connect to the internet.'));document.head.appendChild(e)})}
/* must be called straight from a tap (no await before it) so the Google popup is not blocked */
function gmToken(){
  if(GM.tok&&Date.now()<GM.exp)return Promise.resolve(GM.tok);
  return gmLoadGis().then(()=>new Promise((res,rej)=>{
    const cid=gmCid();if(!cid){rej(new Error('Google client id is not set yet.'));return}
    GM.tc=google.accounts.oauth2.initTokenClient({client_id:cid,scope:GM_SCOPE,callback:r=>{
      if(r&&r.access_token){GM.tok=r.access_token;GM.exp=Date.now()+((+r.expires_in||3600)-90)*1000;res(GM.tok)}
      else rej(new Error((r&&(r.error_description||r.error))||'Google sign-in was not completed.'))},
      error_callback:e=>rej(new Error('Google sign-in was closed or blocked'+(e&&e.type?' ('+e.type+')':'')+'.'))});
    GM.tc.requestAccessToken({prompt:GM.tok===null&&!GM.seen?'consent':''});GM.seen=true}));
}
async function gmApi(path,opt){
  const r=await fetch(GM_API+path,Object.assign({},opt||{},{headers:Object.assign({Authorization:'Bearer '+GM.tok},(opt&&opt.headers)||{})}));
  if(r.status===401){GM.tok=null;throw new Error('Gmail session ended. Tap "Connect Gmail" again.')}
  if(!r.ok){let m='';try{m=(await r.json()).error.message}catch(e){}throw new Error('Gmail said: '+(m||r.status))}
  return r.status===204?null:r.json();
}
/* ---- helpers ---- */
const b64uToBytes=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';const bin=atob(s);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u};
const bytesToStr=u=>{try{return new TextDecoder('utf-8').decode(u)}catch(e){return ''}};
function bytesToB64(u){let s='';const n=0x8000;for(let i=0;i<u.length;i+=n)s+=String.fromCharCode.apply(null,u.subarray(i,i+n));return btoa(s)}
const strToB64=s=>bytesToB64(new TextEncoder().encode(s));
const wrap76=s=>s.replace(/(.{76})/g,'$1\r\n');
function htmlToText(h){try{const d=new DOMParser().parseFromString(h,'text/html');d.querySelectorAll('style,script,head').forEach(x=>x.remove());
  d.querySelectorAll('br').forEach(x=>x.replaceWith('\n'));d.querySelectorAll('p,div,tr,li,h1,h2,h3,h4,table').forEach(x=>x.append('\n'));d.querySelectorAll('td,th').forEach(x=>x.append('\t'));
  return (d.body.textContent||'').replace(/ /g,' ').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n')}catch(e){return ''}}
function hdr(m,n){const h=((m.payload&&m.payload.headers)||[]).find(x=>x.name.toLowerCase()===n.toLowerCase());return h?h.value:''}
function parseFrom(f){const m=String(f||'').match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);if(m)return{name:m[1].trim(),email:m[2].trim()};const e=String(f||'').match(/[^\s<>,;]+@[^\s<>,;]+/);return{name:'',email:e?e[0]:String(f||'').trim()}}
function walk(p,out){if(!p)return out;out.push(p);(p.parts||[]).forEach(x=>walk(x,out));return out}
function mailBody(m){const parts=walk(m.payload,[]);let txt='',html='';
  parts.forEach(p=>{if(p.filename)return;const d=p.body&&p.body.data;if(!d)return;if(p.mimeType==='text/plain')txt+=bytesToStr(b64uToBytes(d))+'\n';else if(p.mimeType==='text/html')html+=bytesToStr(b64uToBytes(d))+'\n'});
  let t=txt.trim()||htmlToText(html).trim();
  // drop the quoted older mails below the new message
  const cut=t.search(/\n\s*(On .{5,120}wrote:|-{2,}\s*Original Message\s*-{2,}|From:\s.+\n\s*Sent:)/i);if(cut>20)t=t.slice(0,cut);
  t=t.split('\n').filter(l=>!/^\s*>/.test(l)).join('\n').trim();
  return t}
function mailAtts(m){return walk(m.payload,[]).filter(p=>p.filename&&p.body&&(p.body.attachmentId||p.body.data)).map(p=>({name:p.filename,type:p.mimeType||'',id:p.body.attachmentId,data:p.body.data,size:p.body.size||0}))}
const attOk=a=>/pdf|image\/(png|jpe?g|webp)|text\/plain/.test(a.type)||/\.(pdf|png|jpe?g|webp|txt)$/i.test(a.name);
async function attFile(mid,a){let d=a.data;if(!d){const r=await gmApi('messages/'+mid+'/attachments/'+a.id);d=r.data}
  const u=b64uToBytes(d);let ty=a.type;if(!ty||ty==='application/octet-stream'){ty=/\.pdf$/i.test(a.name)?'application/pdf':/\.png$/i.test(a.name)?'image/png':/\.jpe?g$/i.test(a.name)?'image/jpeg':'text/plain'}
  return new File([u],a.name,{type:ty})}
/* ---- screen ---- */
function gmMsg(t,bad){const e=$('gmMsg');if(!e)return;e.innerHTML=(bad?'<span style="color:var(--bad)">':'<span>')+t+'</span>'}
function gmRender(){
  const root=$('pMail');if(!root)return;const cid=gmCid();
  if(!cid){root.innerHTML='<div class="panel"><h2>Gmail</h2><p class="note">Connect your Gmail so the inquiry mails load here, and one tap makes the quotation and a Gmail <b>draft</b> reply with the PDF attached (nothing is sent until you press Send in Gmail).</p><p class="note"><b>One time setup:</b> paste the Google client id here (ask Claude for the steps). It is a public id, not a password.</p><label>Google client id<input id="gmCid" placeholder="1234567890-abc...apps.googleusercontent.com" autocomplete="off"></label><div class="row" style="margin-top:8px"><button class="btn pri" id="gmSaveCid">Save client id</button></div><div id="gmMsg" class="note" style="margin-top:8px"></div></div>';
    $('gmSaveCid').onclick=()=>{const v=$('gmCid').value.trim();if(!/\.apps\.googleusercontent\.com$/.test(v)){gmMsg('That does not look like a Google client id. It ends with .apps.googleusercontent.com',true);return}try{localStorage.setItem('ghq_gcid',v)}catch(e){}gmRender()};return}
  let q=(()=>{try{return localStorage.getItem('ghq_gq')}catch(e){return null}})()||GM_DEF;if(q==='in:inbox newer_than:30d')q=GM_DEF;
  root.innerHTML='<div class="panel"><h2>Gmail inquiries <span class="note" style="font-weight:400">('+esc(typeof APP_BUILD!=='undefined'?APP_BUILD:'')+')</span></h2><div class="row" style="margin-bottom:8px"><button class="btn pri" id="gmConnect">'+(GM.tok?'Reload mails':'Connect Gmail')+'</button>'+(GM.tok?'<button class="btn sm" id="gmOut">Disconnect</button>':'')+'</div>'+
    '<label>Search (Gmail search words)<input id="gmQ" value="'+esc(q)+'" placeholder="in:inbox newer_than:30d inquiry"></label><div class="row" style="flex-wrap:wrap;gap:6px;margin:6px 0"><button class="btn sm" data-gq="main">Main (no promotions)</button><button class="btn sm" data-gq="att">With attachment</button><button class="btn sm" data-gq="inq">Inquiry words</button><button class="btn sm" data-gq="all">Everything</button></div><p class="note" style="margin:4px 0 8px">You can also type your own: <i>from:sunrise</i>, <i>after:2026/11/01</i>, <i>older_than:2m</i></p><div id="gmMsg" class="note"></div><div id="gmList"></div></div><div id="gmView"></div>';
  $('gmConnect').onclick=()=>gmLoad();
  root.querySelectorAll('[data-gq]').forEach(b=>b.onclick=()=>{const k=b.dataset.gq;$('gmQ').value=k==='main'?GM_DEF:k==='att'?GM_DEF+' has:attachment':k==='inq'?GM_DEF+' (inquiry OR enquiry OR quotation OR quote OR rfq OR rate OR price OR hose OR flange)':'in:anywhere -in:spam -in:trash';gmLoad()});
  if($('gmOut'))$('gmOut').onclick=()=>{try{google.accounts.oauth2.revoke(GM.tok)}catch(e){}GM.tok=null;GM.msgs=[];GM.cur=null;gmRender()};
  $('gmQ').addEventListener('keydown',e=>{if(e.key==='Enter')gmLoad()});
  if(GM.msgs.length)gmList();
}
function gmList(){const L=$('gmList');if(!L)return;
  const from=GM.page*25+1,to=GM.page*25+GM.msgs.length;
  const bar='<div class="row" style="align-items:center;flex-wrap:wrap;gap:6px;margin:6px 0"><input type="checkbox" id="gmAll" style="width:20px;height:20px;flex:none;margin:0 4px 0 0" title="Select all">'+
    '<button class="btn sm" data-ga="read">Mark read</button><button class="btn sm" data-ga="unread">Mark unread</button><button class="btn sm" data-ga="star">&#9733; Star</button><button class="btn sm" data-ga="unstar">Unstar</button><button class="btn sm" data-ga="archive">Archive</button><button class="btn sm" data-ga="trash" style="color:var(--bad)">Delete</button>'+
    '<span style="flex:1"></span><span class="note" style="margin:0">'+(GM.msgs.length?from+'&ndash;'+to+(GM.next?'':' (last page)'):'0')+'</span><button class="btn sm" id="gmPrev" '+(GM.page?'':'disabled')+'>&lsaquo; Newer</button><button class="btn sm" id="gmNext" '+(GM.next?'':'disabled')+'>Older &rsaquo;</button></div>';
  const rows=GM.msgs.map((m,i)=>{const f=parseFrom(hdr(m,'From'));const L=m.labelIds||[];const un=L.includes('UNREAD'),st=L.includes('STARRED');
    return '<div class="saved" data-gi="'+i+'" style="cursor:pointer;gap:8px;align-items:flex-start;'+(un?'background:var(--panel2,rgba(120,140,200,.10))':'')+'"><input type="checkbox" data-gs="'+i+'" '+(GM.sel.has(m.id)?'checked':'')+' style="width:20px;height:20px;flex:none;margin:2px 0 0"><span data-gstar="'+i+'" style="font-size:18px;line-height:1.1;color:'+(st?'#e6a700':'var(--mut,#9aa)')+'">'+(st?'&#9733;':'&#9734;')+'</span><div style="min-width:0;flex:1"><div style="'+(un?'font-weight:700':'')+'">'+esc(f.name||f.email)+'</div><div style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'+(un?'font-weight:700':'')+'">'+esc(hdr(m,'Subject')||'(no subject)')+'</div><div class="note" style="margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(m.snippet||'')+'</div></div><span class="note" style="white-space:nowrap;'+(un?'font-weight:700':'')+'">'+esc(gmDate(hdr(m,'Date')))+'</span></div>'}).join('');
  L.innerHTML=GM.msgs.length?bar+rows:'<p class="note">No mails found for this search.</p>'+(GM.page?'<div class="row"><button class="btn sm" id="gmPrev">&lsaquo; Newer</button></div>':'');
  L.onclick=e=>{
    if(e.target.id==='gmAll'||e.target.closest('#gmAll'))return;
    const sc=e.target.closest('[data-gs]');if(sc){e.stopPropagation();const id=GM.msgs[+sc.dataset.gs].id;sc.checked?GM.sel.add(id):GM.sel.delete(id);return}
    const st=e.target.closest('[data-gstar]');if(st){const m=GM.msgs[+st.dataset.gstar];gmAct((m.labelIds||[]).includes('STARRED')?'unstar':'star',[m.id]);return}
    const ga=e.target.closest('[data-ga]');if(ga){gmAct(ga.dataset.ga);return}
    if(e.target.closest('#gmPrev')){gmLoad('prev');return}if(e.target.closest('#gmNext')){gmLoad('next');return}
    const r=e.target.closest('[data-gi]');if(r)gmOpenMail(+r.dataset.gi)};
  const all=$('gmAll');if(all)all.onchange=()=>{GM.sel=all.checked?new Set(GM.msgs.map(x=>x.id)):new Set();gmList()}}
function gmDate(s){const d=new Date(s);if(isNaN(d))return '';const t=new Date();return d.toDateString()===t.toDateString()?d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('en-GB',{day:'2-digit',month:'short'})+(d.getFullYear()!==t.getFullYear()?' '+d.getFullYear():'')}
async function gmLoad(dir){
  const p=gmToken();const q=($('gmQ')&&$('gmQ').value||GM_DEF).trim();try{localStorage.setItem('ghq_gq',q)}catch(e){}
  let page=GM.page;if(dir==='next')page++;else if(dir==='prev')page=Math.max(0,page-1);else if(dir!=='same'){page=0;GM.tokens=[null]}
  try{gmMsg('Connecting...');await p;gmMsg('Loading mails...');
    const l=await gmApi('messages?maxResults=25&q='+encodeURIComponent(q)+(GM.tokens[page]?'&pageToken='+encodeURIComponent(GM.tokens[page]):''));const ids=(l.messages||[]).map(x=>x.id);
    GM.next=l.nextPageToken||null;if(GM.next)GM.tokens[page+1]=GM.next;GM.page=page;GM.total=l.resultSizeEstimate||0;
    GM.msgs=(await Promise.all(ids.map(id=>gmApi('messages/'+id+'?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date').catch(()=>null)))).filter(Boolean);
    GM.sel=new Set();gmRender();gmMsg(GM.msgs.length?'Tap a mail to open it.':'')}
  catch(e){gmMsg(esc(e.message||String(e)),true)}
}
/* mark read/unread, star, archive, delete (to Trash: recoverable in Gmail for 30 days) */
async function gmAct(act,ids){
  const p=gmToken();ids=ids||[...GM.sel];if(!ids.length){toast('Tick the mails first');return}
  if(act==='trash'&&!confirm('Move '+ids.length+' mail(s) to Trash? You can get them back from the Trash in Gmail for 30 days.'))return;
  const mod={read:{removeLabelIds:['UNREAD']},unread:{addLabelIds:['UNREAD']},star:{addLabelIds:['STARRED']},unstar:{removeLabelIds:['STARRED']},archive:{removeLabelIds:['INBOX']},trash:{addLabelIds:['TRASH'],removeLabelIds:['INBOX']}}[act];
  try{await p;await gmApi('messages/batchModify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({ids},mod))});
    toast({read:'Marked as read',unread:'Marked as unread',star:'Starred',unstar:'Star removed',archive:'Archived',trash:'Moved to Trash'}[act]);
    if(['trash','archive'].includes(act)&&GM.cur&&ids.includes(GM.cur.id)){GM.cur=null;const v=$('gmView');if(v)v.innerHTML=''}
    await gmLoad('same')}catch(e){gmMsg(esc(e.message||String(e)),true)}
}
async function gmOpenMail(i){
  const p=gmToken();const v=$('gmView');if(!v)return;v.innerHTML='<div class="panel"><p class="note">Opening mail...</p></div>';
  try{await p;const m=await gmApi('messages/'+GM.msgs[i].id+'?format=full');GM.cur=m;gmShowMail();
    if((GM.msgs[i].labelIds||[]).includes('UNREAD')){GM.msgs[i].labelIds=GM.msgs[i].labelIds.filter(x=>x!=='UNREAD');gmApi('messages/'+m.id+'/modify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({removeLabelIds:['UNREAD']})}).catch(()=>{});gmList()}}catch(e){v.innerHTML='<div class="panel"><p class="note" style="color:var(--bad)">'+esc(e.message||e)+'</p></div>'}
}
function gmShowMail(){const m=GM.cur,v=$('gmView');const f=parseFrom(hdr(m,'Reply-To')||hdr(m,'From'));const fr=parseFrom(hdr(m,'From'));const body=mailBody(m);const at=mailAtts(m);
  GM.at=at.map(a=>Object.assign(a,{use:attOk(a)&&(a.size||0)<9e6}));
  v.innerHTML='<div class="panel"><h2 style="margin-bottom:4px">'+esc(hdr(m,'Subject')||'(no subject)')+'</h2><p class="note" style="margin:0 0 8px">From: '+esc(fr.name?fr.name+' <'+fr.email+'>':fr.email)+'</p>'+
    '<div style="max-height:180px;overflow:auto;white-space:pre-wrap;font-size:13px;border:1px solid var(--line);border-radius:8px;padding:8px;margin-bottom:8px">'+esc(body.slice(0,3000)||'(no text in the mail)')+'</div>'+
    (GM.at.length?'<div class="note" style="margin-bottom:4px">Attachments (tick the ones to read for the inquiry):</div>'+GM.at.map((a,k)=>'<div style="display:flex;flex-direction:row;gap:8px;align-items:center;margin:4px 0"><input type="checkbox" data-ak="'+k+'" '+(a.use?'checked':'')+(attOk(a)?'':' disabled')+' style="width:20px;height:20px;flex:none;margin:0"><span style="font-size:13px;word-break:break-all">'+esc(a.name)+(attOk(a)?'':' (cannot be read here)')+'</span></div>').join(''):'<p class="note">No attachments.</p>')+
    '<div class="row" style="margin-top:10px;flex-wrap:wrap;gap:8px"><button class="btn sm" id="gmVUnread">Mark unread</button><button class="btn sm" id="gmVStar">&#9733; Star</button><button class="btn sm" id="gmVDel" style="color:var(--bad)">Delete</button></div><div class="row" style="margin-top:8px;flex-wrap:wrap;gap:8px"><button class="btn acc" id="gmGo">Make quotation + Gmail draft (PDF attached)</button><button class="btn" id="gmQuoteOnly">Only make quotation</button></div><div id="gmRes" class="note" style="margin-top:8px"></div></div>';
  v.querySelectorAll('[data-ak]').forEach(c=>c.onchange=()=>{GM.at[+c.dataset.ak].use=c.checked});
  $('gmVUnread').onclick=()=>gmAct('unread',[m.id]);$('gmVStar').onclick=()=>gmAct('star',[m.id]);$('gmVDel').onclick=()=>gmAct('trash',[m.id]);
  $('gmGo').onclick=()=>gmMake(true);$('gmQuoteOnly').onclick=()=>gmMake(false);
  v.scrollIntoView({behavior:'smooth',block:'start'});
}
function gmRes(t,bad){const e=$('gmRes');if(e)e.innerHTML=(bad?'<span style="color:var(--bad)">':'<span>')+t+'</span>'}
async function gmMake(withDraft){
  const p=gmToken(); // token check first, straight from the tap
  const m=GM.cur;if(!m)return;const btns=['gmGo','gmQuoteOnly'].map($);btns.forEach(b=>b&&(b.disabled=true));
  try{
    await p;
    const subj=hdr(m,'Subject'),from=parseFrom(hdr(m,'Reply-To')||hdr(m,'From')),orig=parseFrom(hdr(m,'From'));
    // 1) read the mail text and the ticked attachments
    const srcs=[{t:mailBody(m),photo:false}];
    for(const a of GM.at.filter(x=>x.use)){gmRes('Reading attachment '+esc(a.name)+'...');try{const f=await attFile(m.id,a);const t=await fileToText(f,x=>gmRes(esc(x)),false);srcs.push({t,photo:/image/.test(a.type)||/pdf/.test(a.type)})}catch(e){gmRes('Could not read '+esc(a.name)+': '+esc(e.message||e),true)}}
    if(ocrWorker){try{ocrWorker.terminate()}catch(e){}ocrWorker=null}ocrProgress(null);
    // 2) new quotation with customer from the sender
    newQuote();
    const known=allParties().find(x=>x.email&&x.email.toLowerCase()===from.email.toLowerCase());
    if(known)applyParty(known);else{Q.name=(orig.name||'').replace(/\s*\(.*?\)\s*$/,'').trim()||from.email.split('@')[0];Q.email=from.email}
    Q.email=Q.email||from.email;Q.ref=subj||'';Q.mail={mid:m.id,tid:m.threadId};
    fillForm();
    const r={items:[],bad:[]};  // each source (mail text, every attachment) is read on its own so lines of different files never join
    for(const s of srcs){const t=s.t.split('\n').map(x=>x.trim()).filter(Boolean).join('\n');if(!t)continue;$('inqText').value=t;await inqAiPrep();const x=runInquiry(false,s.photo);r.items.push(...x.items);r.bad.push(...(x.bad||[]))}
    $('inqText').value=srcs.map(s=>s.t).join('\n\n').trim();
    renderSummary();draftSave();
    const priced=itemLines().filter(x=>x.unit!=null).length;
    if(!r.items.length){gmRes('<b>No hose lines could be read from this mail.</b> The inquiry text is filled in the "Inquiry to quotation" box on the New quotation tab. Check it and press the make button there.',true);selTab('new');return}
    let note=r.items.length+' item(s) read'+(known?'':'. Customer name and email came from the sender: please check')+(r.bad&&r.bad.length?'. <b>'+r.bad.length+' line(s) could not be read</b>':'')+'.';
    if(!withDraft){gmRes(note+' Quotation is ready on the New quotation tab.');selTab('new');return}
    if(!priced){gmRes(note+' <b>But no item has a price yet</b> (rate missing). Draft not created. Check the items on the New quotation tab.',true);selTab('new');return}
    // 3) PDF + Gmail draft
    gmRes(note+' Making the PDF...');
    const bytes=await buildPDF();const name='Quotation_'+(Q.name||'Customer').replace(/[^A-Za-z0-9 ]+/g,'').trim().replace(/\s+/g,' ').slice(0,30).trim()+'_'+Q.no.replace(/[^A-Za-z0-9]+/g,'-')+'.pdf';
    lastPdf={bytes,name};
    gmRes(note+' Creating the Gmail draft...');
    const id=await gmDraft(m,from.email,name,new Uint8Array(bytes));
    gmRes('<b>Draft created in Gmail</b> with the PDF attached, as a reply to this mail. Open Gmail &rarr; Drafts, check it and press Send. '+note+' <a href="https://mail.google.com/mail/u/0/#drafts" target="_blank" rel="noopener">Open Gmail drafts</a>');
    toast('Gmail draft created');Q.mail.draft=id;draftSave();
    selTab('new');
  }catch(e){gmRes(esc(e.message||String(e)),true)}
  finally{btns.forEach(b=>b&&(b.disabled=false))}
}
function mimeWord(s){return /^[\x20-\x7e]*$/.test(s)?s:'=?UTF-8?B?'+strToB64(s)+'?='}
async function gmDraft(m,to,fname,pdf){
  const mp=mailParts();let subj=hdr(m,'Subject')||'Quotation';if(!/^re:/i.test(subj))subj='Re: '+subj;
  const mid=hdr(m,'Message-ID')||hdr(m,'Message-Id'),refs=hdr(m,'References');
  const bd='ghq_'+Math.random().toString(36).slice(2);
  const body=mp.body.replace(/\n/g,'\r\n');
  const head=['To: '+to,'Subject: '+mimeWord(subj)];if(mid){head.push('In-Reply-To: '+mid);head.push('References: '+((refs?refs+' ':'')+mid))}
  head.push('MIME-Version: 1.0','Content-Type: multipart/mixed; boundary="'+bd+'"');
  const raw=head.join('\r\n')+'\r\n\r\n--'+bd+'\r\nContent-Type: text/plain; charset="UTF-8"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+wrap76(strToB64(body))+'\r\n--'+bd+'\r\nContent-Type: application/pdf; name="'+fname+'"\r\nContent-Disposition: attachment; filename="'+fname+'"\r\nContent-Transfer-Encoding: base64\r\n\r\n'+wrap76(bytesToB64(pdf))+'\r\n--'+bd+'--';
  const enc=btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const payload={message:{raw:enc,threadId:m.threadId}};
  if(Q.mail&&Q.mail.draft){try{const r=await gmApi('drafts/'+Q.mail.draft,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});return r.id}catch(e){}}
  const r=await gmApi('drafts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});return r.id;
}
function mailInit(){gmRender()}
