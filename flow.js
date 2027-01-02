/* Sales workflow (team mode only): inquiries, approval, follow-up, won / lost / hold.
   Shows as the Dashboard tab. Data syncs through erp.js (Flows and Inquiries sheets). */
(function(){
if(!window.ERP||!ERP.on)return;
const LS=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ST={inquiry:['Inquiry','#475467','#eef2f6'],draft:['Draft','#5d6878','#eceff3'],approval:['Needs approval','#8a4b00','#fff1db'],approved:['Approved','#175cd3','#e6efff'],
  sent:['Sent','#00204f','#e3e9f5'],followup:['Follow-up','#6941c6','#f1ecff'],won:['Won','#1c7a4a','#e3f5ea'],lost:['Lost','#b42318','#fde8e6'],hold:['Hold','#b54708','#fff0e0']};
const ORDER=['inquiry','draft','approval','approved','sent','followup','hold','won','lost'];
const SRC=['Phone','WhatsApp','Email','IndiaMART','Visit','Reference','Tender','Other'];
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const addD=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fd=s=>{if(!s)return '';try{return typeof fmtDate==='function'?fmtDate(s):s}catch(e){return s}};
const rs=n=>'Rs '+(typeof inr0==='function'?inr0(+n||0):Math.round(+n||0).toLocaleString('en-IN'));
const me=()=>ERP.me||{name:'',role:''};
const own=()=>me().role==='owner';
const wf=()=>Object.assign({disc:10,amt:200000,sales:true,lost:['Price too high','Delivery time','Order went to others','Project cancelled','No reply']},ERP.wf||{});
const flows=()=>LS('ghq_flows',[]);
const inqs=()=>LS('ghq_inq',[]).filter(x=>x.status!=='deleted');
const flowOf=id=>flows().find(f=>f.id===id)||null;
const stageOf=id=>(flowOf(id)||{}).stage||'draft';
function discOf(s){try{return +JSON.parse(s.json).disc||0}catch(e){return 0}}
function needs(s){
  const f=flowOf(s.id);
  if(f&&f.appr&&Math.abs((+f.appr.total||0)-(+s.total||0))<1&&discOf(s)<=(+f.appr.disc||0)+.001)return false;
  if(ERP.needs&&ERP.needs[s.id]!==undefined&&!(f&&f.appr))return !!ERP.needs[s.id];
  const by=s.by||me().name;if(own()&&by===me().name)return false;
  const w=wf();
  return (w.disc>0&&discOf(s)>w.disc)||(w.amt>0&&+s.total>w.amt)||(w.sales&&me().role==='sales'&&by===me().name);
}
function saveFlow(f,txt){
  const all=flows().filter(x=>x.id!==f.id);f.ts=Date.now();f.log=(f.log||[]).concat(txt?[{t:f.ts,by:me().name,txt}]:[]);all.push(f);LSset('ghq_flows',all);
  render();ERP.run().catch(()=>{});
}
function saveInq(x,txt){
  const all=LS('ghq_inq',[]).filter(i=>i.id!==x.id);x.ts=Date.now();x.log=(x.log||[]).concat(txt?[{t:x.ts,by:me().name,txt}]:[]);all.push(x);LSset('ghq_inq',all);
  render();ERP.run().catch(()=>{});
}
function newFlow(id){return Object.assign({id,stage:'draft',log:[]},flowOf(id)||{})}

// ---------- styles ----------
const css=`
body.dk-on .bar{display:none!important}
#pDesk .panel{--pc:#00204f;--pcbg:rgba(0,32,79,.07)}
#pDesk .panel>h2{cursor:default}
#pDesk .dk-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
#pDesk .dk-top h2{margin:0;font-size:18px;color:var(--navy)}
#pDesk .dk-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:14px}
#pDesk .kp{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;box-shadow:var(--shadow);text-align:left;cursor:pointer;font:inherit;color:var(--ink)}
#pDesk .kp:hover{border-color:var(--navy)}
#pDesk .kp small{display:block;color:var(--muted);font-size:12px;font-weight:600}
#pDesk .kp b{display:block;font-size:22px;line-height:1.2;margin-top:4px;color:var(--navy)}
#pDesk .kp span{font-size:12px;color:var(--muted)}
#pDesk .kp.alert b{color:var(--bad)} #pDesk .kp.warn b{color:var(--warn)} #pDesk .kp.good b{color:var(--ok)}
#pDesk .dk-chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px;scrollbar-width:none}
#pDesk .dk-chips button{flex:none;border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:99px;padding:6px 12px;font:600 12px var(--f-body);cursor:pointer}
#pDesk .dk-chips button.on{background:var(--navy);color:var(--navy-ink);border-color:var(--navy)}
#pDesk .dk-chips i{font-style:normal;opacity:.7;margin-left:4px}
#pDesk .dk-search{width:100%;margin-bottom:10px}
#pDesk .row2{display:flex;gap:12px;align-items:center;padding:11px 4px;border-bottom:1px solid var(--line);cursor:pointer;width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left;font:inherit;color:var(--ink)}
#pDesk .row2:hover{background:var(--soft)}
#pDesk .row2 .t{flex:1;min-width:0}
#pDesk .row2 .t b{font-size:14px}
#pDesk .row2 .t .s{font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pDesk .row2 .a{text-align:right;font-weight:700;white-space:nowrap;font-size:14px}
#pDesk .row2 .a small{display:block;font-weight:600;font-size:11px}
.dk-b{display:inline-block;font:700 10.5px var(--f-body);letter-spacing:.02em;border-radius:99px;padding:2px 8px;white-space:nowrap;vertical-align:1px}
.dk-late{color:var(--bad)!important;font-weight:700}
#dkDlg{border:0;border-radius:14px;padding:0;width:min(560px,96vw);max-height:92vh;background:var(--panel);color:var(--ink)}
#dkDlg::backdrop{background:rgba(0,0,0,.45)}
#dkDlg .in{padding:18px;display:grid;gap:12px}
#dkDlg h3{margin:0;font-size:17px;color:var(--navy)}
#dkDlg .hd{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
#dkDlg .big{font-size:24px;font-weight:800;color:var(--navy)}
#dkDlg .kv{display:grid;grid-template-columns:120px 1fr;gap:6px 10px;font-size:13.5px;margin:0}
#dkDlg .kv dt{color:var(--muted)} #dkDlg .kv dd{margin:0;overflow-wrap:anywhere}
#dkDlg .steps{display:flex;gap:4px}
#dkDlg .steps div{flex:1;height:6px;border-radius:3px;background:var(--soft)}
#dkDlg .steps div.on{background:var(--navy)} #dkDlg .steps div.won{background:var(--ok)} #dkDlg .steps div.lost{background:var(--bad)}
#dkDlg .sl{display:flex;justify-content:space-between;font-size:10.5px;color:var(--muted);margin-top:4px}
#dkDlg .acts{display:flex;gap:8px;flex-wrap:wrap} #dkDlg .acts .btn{flex:1 1 140px}
#dkDlg .frm{border:1px solid var(--line);border-radius:10px;padding:12px;display:grid;gap:10px;background:var(--soft)}
#dkDlg label{display:grid;gap:4px;font-size:12.5px;color:var(--muted);font-weight:600}
#dkDlg input,#dkDlg select,#dkDlg textarea{font:inherit;font-size:16px;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--field);color:var(--ink);width:100%}
#dkDlg textarea{min-height:70px;resize:vertical}
#dkDlg .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#dkDlg .tl{margin:0;padding:0;list-style:none;display:grid;gap:8px;max-height:220px;overflow:auto}
#dkDlg .tl li{font-size:12.5px;border-left:3px solid var(--line);padding-left:10px}
#dkDlg .tl li b{color:var(--ink)} #dkDlg .tl li span{color:var(--muted)}
#dkDlg .warnbox{background:#fff1db;color:#8a4b00;border-radius:8px;padding:9px 11px;font-size:13px;font-weight:600}
#dkDlg .err{color:var(--bad);font-size:13px;margin:0;min-height:1em}
@media (max-width:520px){#dkDlg .kv{grid-template-columns:100px 1fr}#dkDlg .two{grid-template-columns:1fr}}
`;
const badge=st=>{const x=ST[st]||ST.draft;return '<span class="dk-b" style="color:'+x[1]+';background:'+x[2]+'">'+x[0]+'</span>'};

// ---------- page ----------
let filt='all',q='';
function setup(){
  if(document.getElementById('pDesk'))return;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const nav=document.querySelector('nav.tabs');if(!nav)return;
  const tb=document.createElement('button');tb.setAttribute('role','tab');tb.id='tabDesk';tb.dataset.tab='desk';tb.setAttribute('aria-selected','false');tb.innerHTML='&#128202; Dashboard';
  nav.insertBefore(tb,nav.firstChild);
  const sec=document.createElement('section');sec.id='pDesk';sec.className='hide';
  sec.innerHTML='<div class="dk-top"><h2>Sales dashboard</h2><div class="row" style="gap:8px"><button class="btn pri" id="dkNewInq">+ New inquiry</button><button class="btn" id="dkRules">&#9881; Approval rules</button></div></div>'+
    '<div class="dk-kpis" id="dkKpis"></div>'+
    '<div class="panel"><h2>Today&#39;s work</h2><div id="dkToday"></div></div>'+
    '<div class="panel"><h2>All inquiries and quotations</h2><div class="dk-chips" id="dkChips"></div><input class="dk-search" id="dkQ" type="search" placeholder="Search: party, number, amount…"><div id="dkList"></div></div>';
  const first=document.getElementById('pNew');first.parentNode.insertBefore(sec,first);
  // the app's own tab switcher knows its 7 tabs; hide/show the dashboard next to it
  const show=on=>{sec.classList.toggle('hide',!on);document.body.classList.toggle('dk-on',on);tb.setAttribute('aria-selected',String(on));if(on){document.querySelectorAll('nav.tabs button').forEach(b=>{if(b!==tb)b.setAttribute('aria-selected','false')});
    ['pNew','pSaved','pParties','pMail','pFiles','pRates','pCost'].forEach(id=>{const p=document.getElementById(id);if(p)p.classList.add('hide')});render()}};
  tb.onclick=()=>show(true);
  nav.querySelectorAll('button').forEach(b=>{if(b!==tb)b.addEventListener('click',()=>show(false))});
  window.dkShow=show;
  if(typeof window.selTab==='function'&&!window.selTab._dk){const o=window.selTab;window.selTab=function(t){const r=o.apply(this,arguments);sec.classList.add('hide');document.body.classList.remove('dk-on');tb.setAttribute('aria-selected','false');return r};window.selTab._dk=1}
  document.getElementById('dkNewInq').onclick=()=>editInq(null);
  document.getElementById('dkRules').onclick=rules;
  document.getElementById('dkQ').oninput=e=>{q=e.target.value.toLowerCase();list()};
  document.getElementById('dkChips').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;filt=b.dataset.f;list();chips()};
  document.getElementById('dkKpis').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;filt=b.dataset.f;chips();list();document.getElementById('dkList').scrollIntoView({behavior:'smooth',block:'start'})};
  sec.addEventListener('click',e=>{const r=e.target.closest('[data-open]');if(!r)return;const [k,id]=r.dataset.open.split(':');k==='i'?viewInq(id):viewQ(id)});
  if(!ERP.can('fl')&&!ERP.can('q')){tb.classList.add('hide')}
  // a team member lands on the dashboard first
  setTimeout(()=>{if(me().role&&(ERP.can('fl')||ERP.can('q')))show(true)},50);
}

function all(){
  const fl=flows(),fm={};fl.forEach(f=>fm[f.id]=f);
  const Q=(saved||[]).map(s=>({k:'q',id:s.id,s,f:fm[s.id]||null,stage:(fm[s.id]||{}).stage||'draft',need:needs(s),next:(fm[s.id]||{}).next||'',name:s.customer,amt:+s.total||0,date:s.date,by:s.by||''}));
  const I=inqs().filter(x=>x.status==='open').map(x=>({k:'i',id:x.id,x,stage:'inquiry',next:x.next||'',name:x.customer,amt:0,date:x.date,by:x.assign||x.by||''}));
  return I.concat(Q);
}
function render(){
  if(!document.getElementById('pDesk'))return;
  document.getElementById('dkRules').classList.toggle('hide',!own());
  kpis();today_();chips();list();
}
function kpis(){
  const A=all(),t=today(),m=t.slice(0,7);
  const openI=A.filter(x=>x.k==='i').length;
  const appr=A.filter(x=>x.k==='q'&&x.stage==='approval').length;
  const due=A.filter(x=>['sent','followup','inquiry'].includes(x.stage)&&x.next&&x.next<=t).length;
  const mq=A.filter(x=>x.k==='q'&&String(x.date).slice(0,7)===m);
  const won=A.filter(x=>x.stage==='won'),lost=A.filter(x=>x.stage==='lost');
  const wonM=won.filter(x=>String((x.f&&x.f.po&&x.f.po.date)||x.date).slice(0,7)===m);
  const wonVal=wonM.reduce((a,x)=>a+(+(x.f&&x.f.po&&x.f.po.value)||x.amt),0);
  const live=A.filter(x=>x.k==='q'&&['approved','sent','followup','hold'].includes(x.stage));
  const pct=won.length+lost.length?Math.round(won.length*100/(won.length+lost.length)):0;
  const k=(f,l,v,s,c)=>'<button class="kp '+(c||'')+'" data-f="'+f+'"><small>'+l+'</small><b>'+v+'</b><span>'+s+'</span></button>';
  document.getElementById('dkKpis').innerHTML=
    k('inquiry','Open inquiries',openI,'to be quoted',openI?'warn':'')+
    k('approval','Needs approval',appr,own()?'waiting for you':'with owner',appr?'warn':'')+
    k('due','Follow-ups due',due,'today or late',due?'alert':'')+
    k('live','Open quotations',live.length,rs(live.reduce((a,x)=>a+x.amt,0)))+
    k('month','Quotations this month',mq.length,rs(mq.reduce((a,x)=>a+x.amt,0)))+
    k('won','Orders this month',wonM.length,rs(wonVal)+' · win rate '+pct+'%','good');
}
function rowHtml(x){
  const t=today(),late=x.next&&x.next<t,dueT=x.next===t;
  const sub=x.k==='i'?[(x.x.source||''),fd(x.date),x.x.contact||'',(x.x.text||'').slice(0,60)].filter(Boolean).join(' · ')
    :[x.s.no,fd(x.date),x.by].filter(Boolean).join(' · ');
  const nx=x.next&&['sent','followup','inquiry','hold'].includes(x.stage)?'<small class="'+(late?'dk-late':'')+'">'+(late?'Late: ':dueT?'Today: ':'Follow-up: ')+fd(x.next)+'</small>':(x.need&&x.stage==='draft'?'<small style="color:var(--warn)">Needs approval</small>':'');
  return '<button class="row2" data-open="'+x.k+':'+E(x.id)+'"><span class="t">'+badge(x.stage)+' <b>'+E(x.name||'(no name)')+'</b><div class="s">'+E(sub)+'</div></span><span class="a">'+(x.k==='q'?rs(x.amt):'')+nx+'</span></button>';
}
function today_(){
  const A=all(),t=today(),jobs=[];
  A.forEach(x=>{
    if(x.next&&x.next<=t&&['sent','followup','inquiry'].includes(x.stage))jobs.push([x.next<t?0:1,x]);
    else if(x.stage==='approval'&&own())jobs.push([2,x]);
    else if(x.k==='i'&&!x.next&&x.date<=addD(t,-2))jobs.push([3,x]);
  });
  jobs.sort((a,b)=>a[0]-b[0]);
  document.getElementById('dkToday').innerHTML=jobs.length?jobs.slice(0,12).map(j=>rowHtml(j[1])).join(''):'<p class="note" style="margin:0">Nothing pending today. &#128077;</p>';
}
function chips(){
  const A=all(),c={all:A.length,due:0,live:0,month:0};const t=today(),m=t.slice(0,7);
  A.forEach(x=>{c[x.stage]=(c[x.stage]||0)+1;if(x.next&&x.next<=t&&['sent','followup','inquiry'].includes(x.stage))c.due++;if(x.k==='q'&&['approved','sent','followup','hold'].includes(x.stage))c.live++;if(x.k==='q'&&String(x.date).slice(0,7)===m)c.month++});
  const L=[['all','All']].concat(ORDER.map(s=>[s,ST[s][0]]));
  if(['due','live','month'].includes(filt))L.unshift([filt,{due:'Follow-ups due',live:'Open',month:'This month'}[filt]]);
  document.getElementById('dkChips').innerHTML=L.map(([k,l])=>'<button data-f="'+k+'" class="'+(filt===k?'on':'')+'">'+l+'<i>'+(c[k]||0)+'</i></button>').join('');
}
function list(){
  const A=all(),t=today(),m=t.slice(0,7);
  let L=A.filter(x=>filt==='all'||x.stage===filt||(filt==='due'&&x.next&&x.next<=t&&['sent','followup','inquiry'].includes(x.stage))||(filt==='live'&&x.k==='q'&&['approved','sent','followup','hold'].includes(x.stage))||(filt==='month'&&x.k==='q'&&String(x.date).slice(0,7)===m));
  if(q)L=L.filter(x=>[x.name,x.k==='q'?x.s.no:'',x.amt,x.by,x.k==='i'?x.x.text:'',x.k==='i'?x.x.contact:''].join(' ').toLowerCase().includes(q));
  L.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
  document.getElementById('dkList').innerHTML=L.length?L.slice(0,200).map(rowHtml).join(''):'<p class="note" style="margin:0">Nothing here.</p>';
}

// ---------- dialog helpers ----------
function dlg(html){let d=document.getElementById('dkDlg');if(!d){d=document.createElement('dialog');d.id='dkDlg';document.body.appendChild(d)}d.oninput=d.onchange=d.onclick=null;d.innerHTML='<div class="in">'+html+'</div>';if(!d.open)d.showModal();return d}
const X='<button class="btn sm" data-x style="flex:none">&#10005;</button>';
function bindX(d){d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>d.close())}
function tl(log){return log&&log.length?'<div><div class="note" style="font-weight:700;margin-bottom:6px">History</div><ul class="tl">'+log.slice().reverse().map(l=>'<li><b>'+E(l.by)+'</b> <span>'+new Date(l.t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+'</span><br>'+E(l.txt)+'</li>').join('')+'</ul></div>':''}
function steps(st){
  const S=['draft','approval','sent','followup','won'],i=st==='approved'?1:st==='hold'?3:S.indexOf(st);
  return '<div><div class="steps">'+S.map((s,k)=>'<div class="'+(st==='lost'?(k<=3?'lost':''):st==='won'?'won':(k<=i?'on':''))+'"></div>').join('')+'</div><div class="sl"><span>Draft</span><span>Approval</span><span>Sent</span><span>Follow-up</span><span>Won</span></div></div>';
}

// ---------- quotation details and actions ----------
function viewQ(id){
  const s=(saved||[]).find(x=>x.id===id);if(!s)return;
  const f=flowOf(id)||{id,stage:'draft',log:[]},st=f.stage||'draft',need=needs(s),o=own(),mine=s.by===me().name||!s.by;
  const canEdit=ERP.can('fl')&&(o||ERP.can('qa')||mine);
  const info=[['Number',s.no],['Date',fd(s.date)],['Made by',s.by||me().name],['Discount',discOf(s)+'%'],
    ['Approval',f.appr?('Owner · '+new Date(f.appr.at).toLocaleDateString('en-IN')+' · '+rs(f.appr.total)):(need?'Needed':'Not needed')],
    ['Follow-up',f.next?fd(f.next):''],['Inquiry',f.inq?((inqs().concat(LS('ghq_inq',[]))).find(i=>i.id===f.inq)||{}).customer||'':''],
    ['PO',f.po?[f.po.no,fd(f.po.date),f.po.value?rs(f.po.value):''].filter(Boolean).join(' · '):''],['Reason',f.reason||'']].filter(r=>r[1]);
  let acts='';
  const B=(a,l,c)=>'<button class="btn '+(c||'')+'" data-a="'+a+'">'+l+'</button>';
  if(canEdit){
    if(st==='draft'){acts+=need?B('ask','Ask for approval','pri'):B('sent','Mark as sent','pri');if(o&&need)acts+=B('approve','Approve','pri')}
    if(st==='approval'){acts+=o?B('approve','&#10003; Approve','pri')+B('reject','Send back'):B('remind','Remind owner on WhatsApp')}
    if(st==='approved')acts+=B('sent','Mark as sent','pri');
    if(st==='sent'||st==='followup')acts+=B('fu','Add follow-up','pri')+B('won','&#127881; Won (PO received)','acc')+B('lost','Lost')+B('hold','Hold');
    if(st==='hold')acts+=B('resume','Resume','pri')+B('lost','Lost');
    if(st==='lost')acts+=B('resume','Reopen');
    if(st==='won')acts+=B('edpo','Edit PO details');
  }
  const warn=need&&st!=='approval'&&!['won','lost'].includes(st)&&!f.appr?'<div class="warnbox">This quotation needs owner approval (discount '+discOf(s)+'% or amount '+rs(s.total)+').</div>':
    (f.appr&&Math.abs(f.appr.total-s.total)>=1?'<div class="warnbox">The quotation changed after approval. It needs approval again.</div>':'');
  const d=dlg('<div class="hd"><div>'+badge(st)+'<h3 style="margin-top:6px">'+E(s.customer)+'</h3></div>'+X+'</div><div class="big">'+rs(s.total)+'</div>'+steps(st)+warn+
    '<dl class="kv">'+info.map(r=>'<dt>'+r[0]+'</dt><dd>'+E(r[1])+'</dd>').join('')+'</dl>'+
    '<div class="acts">'+acts+B('open','Open quotation')+'</div><div id="dkFrm"></div>'+tl(f.log));
  bindX(d);
  d.querySelector('.acts').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;act(b.dataset.a,s,Object.assign({id,log:[]},f))};
}
function frm(html,onok,okl){
  const box=document.getElementById('dkFrm');box.innerHTML='<div class="frm">'+html+'<p class="err" id="dkErr"></p><div class="row" style="gap:8px"><button class="btn" id="dkC">Cancel</button><button class="btn pri" id="dkOk">'+(okl||'Save')+'</button></div></div>';
  box.querySelector('#dkC').onclick=()=>box.innerHTML='';
  box.querySelector('#dkOk').onclick=()=>{const m=onok();if(m)box.querySelector('#dkErr').textContent=m};
  const f=box.querySelector('input,select,textarea');if(f)f.focus();box.scrollIntoView({block:'nearest'});
}
const v=id=>(document.getElementById(id)||{}).value||'';
function act(a,s,f){
  const done=(st,txt,extra)=>{Object.assign(f,{stage:st},extra||{});saveFlow(f,txt);viewQ(s.id);toast(txt)};
  if(a==='open'){document.getElementById('dkDlg').close();openSaved(s.id,false);return}
  if(a==='ask'){done('approval','Asked for approval');return}
  if(a==='approve'){done('approved','Approved ('+rs(s.total)+', discount '+discOf(s)+'%)',{appr:{by:me().name,at:Date.now(),total:+s.total,disc:discOf(s)}});return}
  if(a==='remind'){window.open('https://wa.me/?text='+encodeURIComponent('Please approve quotation '+s.no+' ('+s.customer+', '+rs(s.total)+'). Open the Dashboard in the quotation app.'),'_blank');return}
  if(a==='reject'){frm('<label>What should change?<textarea id="fR" placeholder="e.g. Do not give more than 5% discount"></textarea></label>',()=>{if(!v('fR').trim())return 'Write the reason.';done('draft','Sent back: '+v('fR').trim(),{reason:v('fR').trim()})},'Send back');return}
  if(a==='sent'){frm('<div class="two"><label>Sent by<select id="fM"><option>Email</option><option>WhatsApp</option><option>By hand</option><option>Courier</option></select></label><label>Follow-up date<input type="date" id="fN" value="'+addD(today(),3)+'"></label></div>',()=>{done('sent','Sent to customer ('+v('fM')+')',{next:v('fN'),via:v('fM')})});return}
  if(a==='fu'){frm('<label>What did the customer say?<textarea id="fT" placeholder="e.g. Purchase manager will decide next week"></textarea></label><label>Next follow-up date<input type="date" id="fN" value="'+addD(today(),3)+'"></label>',()=>{if(!v('fT').trim())return 'Write a short note.';done('followup',v('fT').trim()+' · Next: '+fd(v('fN')),{next:v('fN')})});return}
  if(a==='won'&&typeof window.ordNew==='function'){document.getElementById('dkDlg').close();window.ordNew({quote:s.id});return}
  if(a==='won'||a==='edpo'){const p=f.po||{};frm('<div class="two"><label>PO number<input id="fP" value="'+E(p.no||'')+'"></label><label>PO date<input type="date" id="fD" value="'+E(p.date||today())+'"></label></div><label>PO amount (Rs)<input id="fV" inputmode="decimal" value="'+E(p.value||s.total)+'"></label>',()=>{done('won',(a==='won'?'Won':'PO edited')+': '+[v('fP'),fd(v('fD')),rs(v('fV'))].filter(Boolean).join(' · '),{next:'',po:{no:v('fP').trim(),date:v('fD'),value:+v('fV')||+s.total}})},a==='won'?'Save order':'Save');return}
  if(a==='lost'){frm('<label>Why lost?<select id="fR">'+wf().lost.map(r=>'<option>'+E(r)+'</option>').join('')+'</select></label><label>More details (optional)<input id="fT"></label>',()=>{const r=v('fR')+(v('fT').trim()?' – '+v('fT').trim():'');done('lost','Lost: '+r,{reason:r,next:''})},'Mark as lost');return}
  if(a==='hold'){frm('<label>Reason for hold<input id="fT" placeholder="e.g. Customer budget not approved yet"></label><label>Check again on<input type="date" id="fN" value="'+addD(today(),7)+'"></label>',()=>{if(!v('fT').trim())return 'Write the reason.';done('hold','Hold: '+v('fT').trim(),{reason:v('fT').trim(),next:v('fN')})},'Put on hold');return}
  if(a==='resume'){done(f.appr||!needs(s)?'sent':'draft','Resumed',{reason:'',next:addD(today(),2)});return}
}

// ---------- inquiries ----------
function partyNames(){try{return (typeof allParties==='function'?allParties():parties).map(p=>p.name).filter(Boolean)}catch(e){return []}}
function editInq(x){
  const t=me().role==='owner'?(ERP.team||[]).filter(u=>u.active&&u.role!=='factory').map(u=>u.name):[];
  const d=dlg('<div class="hd"><h3>'+(x?'Edit inquiry':'New inquiry')+'</h3>'+X+'</div>'+
    '<label>Party / company *<input id="iC" list="iCl" value="'+E(x?x.customer:'')+'" autocomplete="off"><datalist id="iCl">'+partyNames().map(n=>'<option value="'+E(n)+'">').join('')+'</datalist></label>'+
    '<div class="two"><label>Contact person<input id="iP" value="'+E(x?x.contact:'')+'"></label><label>Phone<input id="iF" inputmode="tel" value="'+E(x?x.phone:'')+'"></label></div>'+
    '<div class="two"><label>Email<input id="iE" inputmode="email" value="'+E(x?x.email:'')+'"></label><label>Source<select id="iS">'+SRC.map(s=>'<option'+(x&&x.source===s?' selected':'')+'>'+s+'</option>').join('')+'</select></label></div>'+
    '<label>Requirement<textarea id="iT" placeholder="e.g. 50NB SS hose 3 mtr 5 nos, 80NB PTFE lined 2 nos">'+E(x?x.text:'')+'</textarea></label>'+
    '<div class="two"><label>Reference / project<input id="iR" value="'+E(x?x.ref:'')+'"></label><label>Quote by<input type="date" id="iN" value="'+E(x?x.next:addD(today(),1))+'"></label></div>'+
    (t.length?'<label>Assign to<select id="iA"><option value="">Me (owner)</option>'+t.map(n=>'<option'+(x&&x.assign===n?' selected':'')+'>'+E(n)+'</option>').join('')+'</select></label>':'')+
    '<p class="err" id="iErr"></p><div class="row" style="gap:8px"><button class="btn" data-x>Cancel</button><button class="btn pri" id="iOk">Save</button></div>');
  bindX(d);
  d.querySelector('#iOk').onclick=()=>{const c=v('iC').trim();if(!c){d.querySelector('#iErr').textContent='Enter the party name.';return}
    const o=x?Object.assign({},x):{id:'I'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),status:'open',date:today(),by:me().name,log:[]};
    Object.assign(o,{customer:c,contact:v('iP').trim(),phone:v('iF').trim(),email:v('iE').trim(),source:v('iS'),text:v('iT').trim(),ref:v('iR').trim(),next:v('iN'),assign:v('iA')||o.assign||''});
    saveInq(o,x?'Inquiry edited':'Inquiry received ('+o.source+')');d.close();toast('Inquiry saved')};
}
function viewInq(id){
  const x=LS('ghq_inq',[]).find(i=>i.id===id);if(!x)return;
  const info=[['Date',fd(x.date)],['Source',x.source],['Contact',x.contact],['Phone',x.phone],['Email',x.email],['Reference',x.ref],['Assigned to',x.assign||''],['Quote by',fd(x.next)],['Added by',x.by]].filter(r=>r[1]);
  const d=dlg('<div class="hd"><div>'+badge('inquiry')+'<h3 style="margin-top:6px">'+E(x.customer)+'</h3></div>'+X+'</div>'+
    (x.text?'<div class="frm" style="white-space:pre-wrap;font-size:14px">'+E(x.text)+'</div>':'')+
    '<dl class="kv">'+info.map(r=>'<dt>'+r[0]+'</dt><dd>'+E(r[1])+'</dd>').join('')+'</dl>'+
    '<div class="acts"><button class="btn pri" data-a="mk">&#128221; Make quotation</button><button class="btn" data-a="fu">Add note</button><button class="btn" data-a="ed">Edit</button><button class="btn" data-a="lost">Lost</button>'+(x.phone?'<a class="btn" href="tel:'+E(x.phone)+'" style="text-align:center;text-decoration:none">&#128222; Phone</a>':'')+'</div><div id="dkFrm"></div>'+tl(x.log));
  bindX(d);
  d.querySelector('.acts').onclick=e=>{const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;
    if(a==='ed'){editInq(x);return}
    if(a==='mk'){d.close();try{newQuote()}catch(er){}Q.name=x.customer;Q.email=x.email||'';Q.ref=x.ref||('Inquiry '+fd(x.date)+(x.contact?' – '+x.contact:''));fillForm();
      const it=document.getElementById('inqText');if(it)it.value=x.text||'';LSset('ghq_erp_link',{inq:x.id,at:Date.now()});
      document.getElementById('tabNew').click();window.scrollTo({top:0});toast('Check the items and save the quotation');return}
    if(a==='fu'){frm('<label>Note<textarea id="fT"></textarea></label><label>Next follow-up date<input type="date" id="fN" value="'+addD(today(),2)+'"></label>',()=>{if(!v('fT').trim())return 'Write a short note.';x.next=v('fN');saveInq(x,v('fT').trim());viewInq(x.id)});return}
    if(a==='lost'){frm('<label>Why lost?<select id="fR">'+wf().lost.map(r=>'<option>'+E(r)+'</option>').join('')+'</select></label>',()=>{x.status='lost';x.reason=v('fR');saveInq(x,'Lost: '+v('fR'));d.close()},'Mark as lost');return}
  };
}
// after a quotation made from an inquiry is saved, link the two
function link(){
  const L=LS('ghq_erp_link',null);if(!L||!Q||!Q.id)return;
  if(Date.now()-L.at>6*3600e3){localStorage.removeItem('ghq_erp_link');return}
  const s=(saved||[]).find(x=>x.id===Q.id);if(!s)return;
  localStorage.removeItem('ghq_erp_link');
  const x=LS('ghq_inq',[]).find(i=>i.id===L.inq);
  const f=newFlow(s.id);f.inq=L.inq;saveFlow(f,'Quotation made from inquiry');
  if(x){x.status='quoted';x.quote=s.id;saveInq(x,'Quotation '+s.no+' made')}
}

// ---------- approval rules (owner) ----------
function rules(){
  const w=wf();
  const d=dlg('<div class="hd"><h3>Approval rules</h3>'+X+'</div><p class="note" style="margin:0">A quotation that matches these rules cannot be marked as sent without owner approval.</p>'+
    '<div class="two"><label>Discount more than (%)<input id="rD" inputmode="decimal" value="'+E(w.disc)+'"></label><label>Amount more than (Rs)<input id="rA" inputmode="decimal" value="'+E(w.amt)+'"></label></div>'+
    '<label style="display:flex;gap:8px;align-items:center;flex-direction:row"><input type="checkbox" id="rS" style="width:20px"'+(w.sales?' checked':'')+'> Every Sales quotation needs approval</label>'+
    '<label>Lost reasons (one per line)<textarea id="rL">'+E(w.lost.join('\n'))+'</textarea></label><p class="note" style="margin:0">Enter 0 to turn a rule off.</p>'+
    '<p class="err" id="rErr"></p><div class="row" style="gap:8px"><button class="btn" data-x>Cancel</button><button class="btn pri" id="rOk">Save</button></div>');
  bindX(d);
  d.querySelector('#rOk').onclick=async()=>{d.querySelector('#rErr').textContent='Saving…';
    try{const j=await ERP.call({action:'wf',wf:{disc:+v('rD')||0,amt:+v('rA')||0,sales:document.getElementById('rS').checked,lost:v('rL').split('\n').map(x=>x.trim()).filter(Boolean)}});
      ERP.wf=j.wf;LSset('ghq_erp_wf',j.wf);d.close();render();ERP.run().catch(()=>{});toast('Rules saved')}catch(e){d.querySelector('#rErr').textContent='No internet. Try again.'}};
}

window.flowRender=()=>{try{link()}catch(e){}render()};
document.addEventListener('DOMContentLoaded',()=>{setup();render()});
})();
