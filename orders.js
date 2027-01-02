/* Orders and work orders (team mode only).
   An order comes from a PO file (WhatsApp / email), a written order or a won quotation. Saving it makes a work order
   at once. The work order has NO rates: the factory sees it, ticks items and moves it step by step to "Material ready".
   The PO file, rates and value are kept apart (ghq_pos) and the server sends them only to the owner and to members
   he allows ("Sees PO"). Ready -> Dispatch -> Bill for Tally (XML file that Tally imports, and an Excel/CSV copy). */
(function(){
if(!window.ERP||!ERP.on)return;
const LS=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const LSset=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const addD=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fd=s=>{if(!s)return '';try{return typeof fmtDate==='function'?fmtDate(s):s}catch(e){return s}};
const r2=n=>Math.round((+n||0)*100)/100;
const rs=n=>'Rs '+(typeof inr0==='function'?inr0(+n||0):Math.round(+n||0).toLocaleString('en-IN'));
const me=()=>ERP.me||{name:'',role:''};
const role=()=>me().role;
const own=()=>role()==='owner';
const fac=()=>!ERP.can('wo');
const acc=()=>ERP.can('ac');
const seeOrd=()=>ERP.can('wo')||ERP.can('ws')||ERP.can('ac');
const canPO=()=>own()||(!!ERP.canPO&&ERP.can('po'));
const boss=()=>own()||ERP.can('wo');
const WO=()=>Object.assign({steps:['Material issued','Cutting','Assembly / Crimping','Welding','Pressure testing','Packing'],prefix:'WO-',tally:{sales:'Sales',cgst:'CGST',sgst:'SGST',igst:'IGST',freight:'Freight',gst:18}},ERP.wo||{});
const steps=()=>WO().steps.length?WO().steps:['Production'];
const orders=()=>LS('ghq_orders',[]);
const pos=()=>LS('ghq_pos',[]);
const poOf=id=>pos().find(p=>p.id===id)||null;
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const ST={new:['New','#475467','#eef2f6'],prod:['In production','#175cd3','#e6efff'],hold:['Hold','#b54708','#fff0e0'],ready:['Material ready','#1c7a4a','#e3f5ea'],
  dispatched:['Dispatched','#00204f','#e3e9f5'],billed:['Billed','#6941c6','#f1ecff'],cancelled:['Cancelled','#b42318','#fde8e6']};
const stLabel=o=>o.st==='prod'?(steps()[o.step]||'In production'):ST[o.st][0];
const badge=o=>{const x=ST[o.st]||ST.new;return '<span class="dk-b" style="color:'+x[1]+';background:'+x[2]+'">'+E(stLabel(o))+'</span>'};
const openSt=o=>['new','prod','hold','ready'].includes(o.st);
const late=o=>openSt(o)&&o.st!=='ready'&&o.due&&o.due<today();

function save(o,txt,ev){
  o.ts=Date.now();if(txt)o.log=(o.log||[]).concat([{t:o.ts,by:me().name,txt,ev:ev||''}]);
  const all=orders().filter(x=>x.id!==o.id);all.push(o);LSset('ghq_orders',all);render(true);ERP.run().catch(()=>{});
}
function savePO(p){p.ts=Date.now();const all=pos().filter(x=>x.id!==p.id);all.push(p);LSset('ghq_pos',all)}

// ---------- styles ----------
const css=`
body.or-on .bar{display:none!important}
#pOrd .or-top{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px}
#pOrd .or-top h2{margin:0;font-size:18px;color:var(--navy)}
#pOrd .or-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin-bottom:14px}
#pOrd .kp{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;box-shadow:var(--shadow);text-align:left;cursor:pointer;font:inherit;color:var(--ink)}
#pOrd .kp small{display:block;color:var(--muted);font-size:12px;font-weight:600}
#pOrd .kp b{display:block;font-size:22px;line-height:1.2;margin-top:4px;color:var(--navy)}
#pOrd .kp.alert b{color:var(--bad)} #pOrd .kp.warn b{color:var(--warn)} #pOrd .kp.good b{color:var(--ok)}
#pOrd .chips{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:10px;scrollbar-width:none}
#pOrd .chips button{flex:none;border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:99px;padding:6px 12px;font:600 12px var(--f-body);cursor:pointer}
#pOrd .chips button.on{background:var(--navy);color:var(--navy-ink);border-color:var(--navy)}
#pOrd .chips i{font-style:normal;opacity:.7;margin-left:4px}
#pOrd .srch{width:100%;margin-bottom:10px}
#pOrd .row2{display:flex;gap:12px;align-items:center;padding:11px 4px;border-bottom:1px solid var(--line);cursor:pointer;width:100%;background:none;border-left:0;border-right:0;border-top:0;text-align:left;font:inherit;color:var(--ink)}
#pOrd .row2:hover{background:var(--soft)}
#pOrd .row2 .t{flex:1;min-width:0} #pOrd .row2 .t b{font-size:14px}
#pOrd .row2 .t .s{font-size:12px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pOrd .row2 .a{text-align:right;font-size:12px;white-space:nowrap;color:var(--muted)}
#pOrd .bell{position:relative} #pOrd .bell i{position:absolute;top:-6px;right:-6px;background:var(--bad);color:#fff;font:700 11px var(--f-body);border-radius:99px;padding:1px 6px;font-style:normal}
#dkDlg .or-its{display:grid;gap:8px}
#pOrd .wo-x{border:1px solid var(--line);border-left:4px solid var(--navy);border-radius:10px;background:var(--panel);padding:14px;margin:6px 0 12px;display:grid;gap:12px}
#pOrd .row2.open{background:var(--soft)}
#pOrd .wo-x h3{margin:0;font-size:16px;color:var(--navy)}
#pOrd .wo-x .hd{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
#pOrd .wo-x .kv{display:grid;grid-template-columns:120px 1fr;gap:6px 10px;font-size:13.5px;margin:0}
#pOrd .wo-x .kv dt{color:var(--muted)} #pOrd .wo-x .kv dd{margin:0;overflow-wrap:anywhere}
#pOrd .wo-x .acts{display:flex;gap:8px;flex-wrap:wrap} #pOrd .wo-x .acts .btn{flex:1 1 140px}
#pOrd .wo-x .frm{border:1px solid var(--line);border-radius:10px;padding:12px;display:grid;gap:10px;background:var(--soft)}
#pOrd .wo-x label{display:grid;gap:4px;font-size:12.5px;color:var(--muted);font-weight:600}
#pOrd .wo-x .frm input,#pOrd .wo-x .frm select,#pOrd .wo-x .frm textarea{font:inherit;font-size:16px;padding:9px 10px;border:1px solid var(--line);border-radius:8px;background:var(--field);color:var(--ink);width:100%}
#pOrd .wo-x .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#pOrd .wo-x .tl{margin:0;padding:0;list-style:none;display:grid;gap:8px;max-height:220px;overflow:auto}
#pOrd .wo-x .tl li{font-size:12.5px;border-left:3px solid var(--line);padding-left:10px}
#pOrd .wo-x .tl li b{color:var(--ink)} #pOrd .wo-x .tl li span{color:var(--muted)}
#pOrd .wo-x .warnbox{background:#fff1db;color:#8a4b00;border-radius:8px;padding:9px 11px;font-size:13px;font-weight:600}
#pOrd .wo-x .okbox{background:#e3f5ea;color:#1c7a4a;border-radius:8px;padding:9px 11px;font-size:13px;font-weight:600}
#pOrd .wo-x .err{color:var(--bad);font-size:13px;margin:0;min-height:1em}
#pOrd .wo-x .rt{width:100%;border-collapse:collapse;font-size:13px} #pOrd .wo-x .rt td,#pOrd .wo-x .rt th{border-bottom:1px solid var(--line);padding:6px 4px;text-align:left;vertical-align:top}
#pOrd .wo-x .rt td:last-child,#pOrd .wo-x .rt th:last-child{text-align:right;white-space:nowrap}
#pOrd .wo-x .sec{font-size:12.5px;font-weight:700;color:var(--navy);margin:0 0 6px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
#pOrd .wo-x .sec span{font-weight:600;color:var(--muted)}
#pOrd .ln{display:flex;flex-wrap:wrap;gap:8px}
#pOrd .ln button,#pOrd .ln .fin{border:1.5px solid #00204f;background:#fff;color:#00204f;border-radius:9px;padding:8px 13px;min-height:38px;font:700 13px var(--f-body);cursor:pointer;display:inline-flex;gap:6px;align-items:center;box-shadow:0 1px 0 rgba(0,32,79,.18),0 2px 5px rgba(0,32,79,.08);transition:transform .08s,box-shadow .08s,background .08s}
#pOrd .ln button:hover:not(:disabled){background:#eaf1fb;transform:translateY(-1px);box-shadow:0 3px 8px rgba(0,32,79,.2)}
#pOrd .ln button:active:not(:disabled){transform:translateY(1px);box-shadow:none}
#pOrd .ln button i,#pOrd .ln .fin i{font-style:normal;background:#00204f;color:#fff;border-radius:99px;padding:1px 7px;font-size:11.5px;font-weight:700}
#pOrd .ln .past{background:#e3f5ea;border-color:#1c7a4a;color:#14603a} #pOrd .ln .past::before{content:"\\2713";font-weight:800}
#pOrd .ln .past:hover:not(:disabled){background:#d2eedd}
#pOrd .ln .cur{background:#c93f08;border-color:#c93f08;color:#fff;box-shadow:0 2px 8px rgba(201,63,8,.4)} #pOrd .ln .cur::before{content:"\\25CF";font-size:10px}
#pOrd .ln .cur:hover:not(:disabled){background:#b23606}
#pOrd .ln .cur i{background:#fff;color:#c93f08}
#pOrd .ln .okc{background:#1c7a4a;border-color:#1c7a4a;color:#fff;box-shadow:0 2px 8px rgba(28,122,74,.4)} #pOrd .ln .okc:hover:not(:disabled){background:#14603a}
#pOrd .ln .fin{cursor:default;border-style:dashed;border-color:#7b8794;color:#5b6573;background:#f4f6f8;box-shadow:none} #pOrd .ln .fin.cur{background:#1c7a4a;border:1.5px solid #1c7a4a;color:#fff} #pOrd .ln .fin.cur::before{content:"\\2713"}
#pOrd .ln .fin i{background:#5b6573}
#pOrd .ln button:disabled{opacity:.5;cursor:not-allowed;box-shadow:none}
#pOrd .ln.sm{gap:6px} #pOrd .ln.sm button{padding:6px 10px;min-height:34px;font-size:12.5px}
#pOrd .lgd{display:flex;flex-wrap:wrap;gap:12px;font-size:11.5px;color:var(--muted);font-weight:600;align-items:center}
#pOrd .lgd b{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:5px;vertical-align:-1px;border:1.5px solid #00204f;background:#fff}
#pOrd .lgd b.g{background:#1c7a4a;border-color:#1c7a4a} #pOrd .lgd b.o{background:#c93f08;border-color:#c93f08}
#pOrd .it2{border:1px solid var(--line);border-radius:10px;padding:10px;display:grid;gap:8px;background:var(--soft)}
#pOrd .it2 .top{display:flex;gap:10px;justify-content:space-between;align-items:flex-start}
#pOrd .it2 .d{white-space:pre-wrap;font-size:13.5px;min-width:0;overflow-wrap:anywhere;flex:1}
#pOrd .it2 .q{font-weight:700;white-space:nowrap;font-size:13.5px}
#pOrd .it2.ok .d{color:var(--muted)}
#pOrd .it2 .now{font-size:12px;color:var(--muted);font-weight:600}
@media (max-width:520px){#pOrd .wo-x .kv{grid-template-columns:100px 1fr}#pOrd .wo-x .two{grid-template-columns:1fr}}
#dkDlg .or-it{border:1px solid var(--line);border-radius:10px;padding:8px;display:grid;gap:6px;background:var(--panel)}
#dkDlg .or-it .rw{display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:6px;align-items:end}
#dkDlg .or-it .rw.np{grid-template-columns:1fr 1fr auto}
#dkDlg .or-it textarea{min-height:54px}
#dkDlg .wi{display:flex;flex-direction:row;gap:10px;align-items:flex-start;border-bottom:1px solid var(--line);padding:8px 0}
#dkDlg .wi input{width:22px;height:22px;flex:none;margin-top:2px}
#dkDlg .wi .d{flex:1;white-space:pre-wrap;font-size:13.5px;min-width:0;overflow-wrap:anywhere}
#dkDlg .wi .q{font-weight:700;white-space:nowrap;font-size:13.5px}
#dkDlg .wi.ok .d{color:var(--muted);text-decoration:line-through}
#dkDlg .okbox{background:#e3f5ea;color:#1c7a4a;border-radius:8px;padding:9px 11px;font-size:13px;font-weight:600}
#dkDlg .rt{width:100%;border-collapse:collapse;font-size:13px} #dkDlg .rt td,#dkDlg .rt th{border-bottom:1px solid var(--line);padding:6px 4px;text-align:left;vertical-align:top}
#dkDlg .rt td:last-child,#dkDlg .rt th:last-child{text-align:right;white-space:nowrap}
@media (max-width:520px){#dkDlg .or-it .rw{grid-template-columns:1fr 1fr}#dkDlg .or-it .rw .x{grid-column:span 2}}
`;

// ---------- page ----------
let filt='open',q='',openId=null;
function setup(){
  if(document.getElementById('pOrd'))return;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  const nav=document.querySelector('nav.tabs');if(!nav)return;
  const tb=document.createElement('button');tb.setAttribute('role','tab');tb.id='tabOrd';tb.dataset.tab='ord';tb.setAttribute('aria-selected','false');tb.innerHTML='&#128230; Orders';
  const dk=document.getElementById('tabDesk');dk?dk.after(tb):nav.insertBefore(tb,nav.firstChild);
  const sec=document.createElement('section');sec.id='pOrd';sec.className='hide';
  sec.innerHTML='<div class="or-top"><h2 id="orTitle">Orders and work orders</h2><div class="row" style="gap:8px;flex-wrap:wrap"><button class="btn pri" id="orNew">+ New order</button><button class="btn bell" id="orBell">&#128276; Alerts</button><button class="btn" id="orSet">&#9881; Steps and Tally</button></div></div>'+
    '<div id="orAsk"></div><div class="or-kpis" id="orKpis"></div>'+
    '<div class="panel"><div class="chips" id="orChips"></div><input class="srch" id="orQ" type="search" placeholder="Search: party, WO number, PO number…"><div id="orList"></div></div>';
  const first=document.getElementById('pNew');first.parentNode.insertBefore(sec,first);
  const show=on=>{
    sec.classList.toggle('hide',!on);document.body.classList.toggle('or-on',on);tb.setAttribute('aria-selected',String(on));
    if(on){if(typeof window.dkShow==='function'){const d=document.getElementById('pDesk');if(d&&!d.classList.contains('hide'))window.dkShow(false)}
      document.querySelectorAll('nav.tabs button').forEach(b=>{if(b!==tb)b.setAttribute('aria-selected','false')});
      ['pNew','pSaved','pParties','pMail','pFiles','pRates','pCost','pDesk'].forEach(id=>{const p=document.getElementById(id);if(p)p.classList.add('hide')});document.body.classList.remove('dk-on');render()}};
  tb.onclick=()=>show(true);
  nav.querySelectorAll('button').forEach(b=>{if(b!==tb)b.addEventListener('click',()=>show(false))});
  if(typeof window.selTab==='function'&&!window.selTab._or){const o=window.selTab;window.selTab=function(){const r=o.apply(this,arguments);show(false);return r};window.selTab._or=1}
  window.ordShow=show;
  document.getElementById('orNew').onclick=()=>editOrder(null,{});
  document.getElementById('orBell').onclick=alerts;
  document.getElementById('orSet').onclick=settings;
  document.getElementById('orQ').oninput=e=>{q=e.target.value.toLowerCase();list()};
  document.getElementById('orChips').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;filt=b.dataset.f;chips();list()};
  document.getElementById('orKpis').onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;filt=b.dataset.f;chips();list()};
  sec.addEventListener('click',e=>{const r=e.target.closest('[data-open]');if(r)view(r.dataset.open,true)});
  tb.classList.toggle('hide',!seeOrd());
  setTimeout(()=>{if(seeOrd()&&!ERP.can('q')&&!ERP.can('qa')&&!ERP.can('fl'))show(true)},80);
}
function render(force){
  if(!document.getElementById('pOrd'))return;
  if(!force){const fb=document.getElementById('dkFrm');if(fb&&fb.innerHTML.trim()){kpis();chips();return}} // a form is open inside the work order: do not wipe it
  document.getElementById('orNew').classList.toggle('hide',fac());
  document.getElementById('orSet').classList.toggle('hide',!own());
  document.getElementById('orTitle').textContent=fac()?'Work orders':'Orders and work orders';
  const n=news().filter(x=>x.t>(+localStorage.getItem('ghq_ntf_seen')||0)).length;
  document.getElementById('orBell').innerHTML='&#128276; Alerts'+(n?'<i>'+n+'</i>':'');
  const ask=document.getElementById('orAsk');
  ask.innerHTML='Notification' in window&&Notification.permission==='default'?'<div class="panel" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span class="note" style="margin:0">Get a phone alert when material is ready or a new work order comes.</span><button class="btn sm pri" id="orAlOn">Turn on alerts</button></div>':'';
  const b=document.getElementById('orAlOn');if(b)b.onclick=()=>Notification.requestPermission().then(render);
  kpis();chips();list();
}
const inF=(o,f)=>f==='all'||(f==='open'&&openSt(o))||(f==='late'&&late(o))||(f==='month'&&o.st==='dispatched'&&String((o.disp||{}).date||'').slice(0,7)===today().slice(0,7))||o.st===f;
function kpis(){
  const A=orders(),c=f=>A.filter(o=>inF(o,f)).length;
  const k=(f,l,v,cl)=>'<button class="kp '+(cl||'')+'" data-f="'+f+'"><small>'+l+'</small><b>'+v+'</b></button>';
  document.getElementById('orKpis').innerHTML=k('new','New, not started',c('new'),c('new')?'warn':'')+k('prod','In production',c('prod'))+k('hold','On hold',c('hold'),c('hold')?'alert':'')+
    k('late','Late',c('late'),c('late')?'alert':'')+k('ready','Material ready',c('ready'),c('ready')?'good':'')+(fac()?'':k('month','Dispatched this month',c('month')));
}
function chips(){
  const A=orders(),L=[['open','Open'],['new','New'],['prod','In production'],['hold','Hold'],['ready','Ready'],['dispatched','Dispatched'],['billed','Billed'],['cancelled','Cancelled'],['all','All']];
  if(['late','month'].includes(filt))L.unshift([filt,filt==='late'?'Late':'Dispatched this month']);
  document.getElementById('orChips').innerHTML=L.map(([f,l])=>'<button data-f="'+f+'" class="'+(filt===f?'on':'')+'">'+l+'<i>'+A.filter(o=>inF(o,f)).length+'</i></button>').join('');
}
function list(){
  let L=orders().filter(o=>inF(o,filt));
  if(q)L=L.filter(o=>[o.no,o.customer,o.poNo,o.note,(o.items||[]).map(i=>i.d).join(' ')].join(' ').toLowerCase().includes(q));
  L.sort((a,b)=>(openSt(b)-openSt(a))||String(a.due||'9').localeCompare(String(b.due||'9'))||(b.ts-a.ts));
  document.getElementById('orList').innerHTML=L.length?L.slice(0,200).map(o=>{
    const done=(o.items||[]).filter(i=>i.ok).length,n=(o.items||[]).length;
    const sub=[o.poNo?'PO '+o.poNo:'',n+' item'+(n===1?'':'s')+(done?' ('+done+' done)':''),o.st==='hold'&&o.hold?'Hold: '+o.hold:''].filter(Boolean).join(' · ');
    return '<button class="row2'+(o.id===openId?' open':'')+'" data-open="'+E(o.id)+'"><span class="t">'+badge(o)+' <b>'+E(o.no)+' · '+E(o.customer)+'</b><div class="s">'+E(sub)+'</div></span><span class="a">'+(o.due?'<span class="'+(late(o)?'dk-late':'')+'">'+(late(o)?'Late: ':'By ')+fd(o.due)+'</span>':'')+'</span></button>'+(o.id===openId?'<div class="wo-x" id="woX"></div>':'')}).join(''):'<p class="note" style="margin:0">'+(fac()?'No work orders here.':'No orders here. Tap "+ New order" to add a PO.')+'</p>';
  const ox=openId&&orders().find(x=>x.id===openId);if(ox)fillPanel(ox);
}

// ---------- dialog helpers (the dialog and its styles come from flow.js) ----------
function dlg(html){let d=document.getElementById('dkDlg');if(!d){d=document.createElement('dialog');d.id='dkDlg';document.body.appendChild(d)}d.oninput=d.onchange=d.onclick=null;d.innerHTML='<div class="in">'+html+'</div>';if(!d.open)d.showModal();d.scrollTop=0;return d}
const X='<button class="btn sm" data-x style="flex:none">&#10005;</button>';
const bindX=d=>d.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>d.close());
const v=id=>((document.getElementById(id)||{}).value||'').trim();
function hist(log){return log&&log.length?'<div><div class="note" style="font-weight:700;margin-bottom:6px">History</div><ul class="tl">'+log.slice().reverse().map(l=>'<li><b>'+E(l.by)+'</b> <span>'+new Date(l.t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+'</span><br>'+E(l.txt)+'</li>').join('')+'</ul></div>':''}

// ---------- reading a PO ----------
function quoteLines(s){ // items of a saved quotation, with net rate (after its discount)
  const keep=Q;
  try{Q=JSON.parse(s.json);Q.items=Q.items||[];const L=itemLines(),t=totals(),dc=+Q.disc||0;
    return {items:L.map(l=>({d:(l.desc||[]).join('\n'),q:+l.qty||0,u:l.unitTxt||'nos',r:l.unit!=null?r2(l.unit*(1-dc/100)):0})),freight:+t.trans||0,gst:Q.gstMode||'',customer:Q.name||s.customer}}
  catch(e){return {items:[],freight:0,gst:'',customer:s.customer}}finally{Q=keep}
}
function itemText(it){
  try{if(it.kind==='hyd'&&typeof hyDesc==='function')return hyDesc(it).join('\n');
    if(it.kind==='uhm'&&typeof uhDesc==='function')return uhDesc(it).join('\n');
    return descLines(Object.assign(blankHose(),it)).join('\n')}
  catch(e){return 'DN '+(it.dn||'')+' hose x '+(it.len||'')+' m'}
}
function fileData(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(new Error('read'));r.readAsDataURL(f)})}
async function aiPO(f){
  const model=(CFG.set&&CFG.set.aiModel)||'gemini-flash-latest';
  const img=(f.type||'').startsWith('image/');
  const data=img?await imgToB64(f,2000):(await fileData(f)).split(',')[1];
  const prompt='This file is a purchase order (PO) sent by a customer to Gujarat Hose & Pipe Fittings Co. (the supplier). Read it carefully (it may be a photo, rotated, or a scanned page). '+
    'Return ONLY one JSON object with keys: po_no, po_date (YYYY-MM-DD), customer (the buyer company that sent the PO), gstin (buyer GSTIN), delivery_date (YYYY-MM-DD or ""), '+
    'quotation_ref (our quotation or offer number if the PO mentions it, else ""), items (array of {description: full item text as written, with size, length, material and ends; qty: number; unit: nos/mtr/set/kg; rate: unit price number or 0}), '+
    'freight (number or 0), notes (short delivery or special instructions). Use "" or 0 when something is not written. Never invent anything.';
  const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),45000);
  let r;try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(cmdAiKey()),{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:img?'image/jpeg':'application/pdf',data}}]}],generationConfig:{temperature:0,maxOutputTokens:4000,responseMimeType:'application/json'}}),signal:ctl.signal})}finally{clearTimeout(to)}
  if(!r.ok)throw new Error('AI error '+r.status);
  const j=await r.json();const out=(((j.candidates||[])[0]||{}).content||{parts:[]}).parts.map(p=>p.text||'').join('').replace(/```[a-z]*/gi,'').trim();
  const o=JSON.parse(out);if(!o||typeof o!=='object')throw new Error('bad answer');return o;
}
function findQuote(text){
  const t=String(text||'').toUpperCase();
  return (saved||[]).filter(s=>s.no&&String(s.no).length>=3).sort((a,b)=>String(b.no).length-String(a.no).length).find(s=>t.includes(String(s.no).toUpperCase()))||null;
}
function findParty(text){
  const t=String(text||'').toLowerCase();let best='';
  let names=[];try{names=(typeof allParties==='function'?allParties():parties).map(p=>p.name).filter(Boolean)}catch(e){}
  names.concat((saved||[]).map(s=>s.customer)).forEach(n=>{if(n&&n.length>3&&t.includes(n.toLowerCase())&&n.length>best.length)best=n});
  return best;
}
async function readPO(f,say){ // -> {poNo,poDate,customer,due,note,items:[{d,q,u,r}],freight,quote}
  let out={items:[]};
  const ai=typeof cmdAiOn==='function'&&cmdAiOn();
  if(ai){
    say('AI is reading the PO…');
    try{const a=await aiPO(f);
      out={poNo:String(a.po_no||''),poDate:/^\d{4}-\d{2}-\d{2}$/.test(a.po_date||'')?a.po_date:'',customer:String(a.customer||''),due:/^\d{4}-\d{2}-\d{2}$/.test(a.delivery_date||'')?a.delivery_date:'',
        note:String(a.notes||''),freight:+a.freight||0,ref:String(a.quotation_ref||''),
        items:(Array.isArray(a.items)?a.items:[]).map(i=>({d:String(i.description||'').trim(),q:+i.qty||0,u:String(i.unit||'nos').toLowerCase().slice(0,10),r:+i.rate||0})).filter(i=>i.d)};
    }catch(e){out={items:[]};say('AI could not read it ('+(e.message||e)+'). Reading the text instead…')}
  }
  let text='';
  if(!ai||!out.items.length){
    say('Reading the PO on this phone…');
    text=await fileToText(f,say);
    const pm=text.match(/\b(?:P\.?\s?O\.?|purchase\s*order|order)\s*(?:no|number|#)?\.?\s*[:\-]?\s*([A-Z0-9][A-Z0-9\/\-]{2,30})/i);if(pm&&!out.poNo)out.poNo=pm[1];
    const dm=text.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](20\d{2})\b/);if(dm&&!out.poDate)out.poDate=dm[3]+'-'+dm[2].padStart(2,'0')+'-'+dm[1].padStart(2,'0');
    if(!out.customer)out.customer=findParty(text);
    if(!out.items.length){try{out.items=parseInquiry(text).items.map(it=>({d:itemText(it),q:+it.qty||1,u:'nos',r:0}))}catch(e){}}
  }
  const qt=findQuote((out.ref||'')+' '+text+' '+out.poNo);
  if(qt){out.quote=qt.id;if(!out.customer)out.customer=qt.customer}
  return out;
}

// ---------- new / edit order ----------
function quoteOpts(sel){
  const L=(saved||[]).slice().sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,150);
  return '<option value="">— none —</option>'+L.map(s=>'<option value="'+E(s.id)+'"'+(s.id===sel?' selected':'')+'>'+E(s.no+' · '+s.customer+(canPO()?' · '+rs(s.total):''))+'</option>').join('');
}
function editOrder(o,pre){
  const P=o?poOf(o.id):null;
  const st={items:o?(o.items||[]).map((i,k)=>({d:i.d,q:i.q,u:i.u,ok:i.ok,r:P&&P.rates?+P.rates[k]||0:0})):[],file:P?P.file:null,freight:P?+P.freight||0:0,gst:P?P.gst||'':'',quote:o?o.quote||'':''};
  const cp=canPO();
  const d=dlg('<div class="hd"><h3>'+(o?'Edit order '+E(o.no):'New order')+'</h3>'+X+'</div>'+
    (o?'':'<div class="frm"><b style="font-size:14px">1. Add the PO</b><div class="acts"><label class="btn pri" style="text-align:center;cursor:pointer">&#128206; Upload PO (photo or PDF)<input type="file" id="oFile" accept="image/*,application/pdf" hidden></label></div>'+
      '<label>Or take items from a quotation<select id="oQt">'+quoteOpts(pre.quote||'')+'</select></label><p class="note" id="oMsg" style="margin:0">From WhatsApp or email: save the PO photo or PDF on the phone, then upload it here. The app reads it and fills the work order. For a written or phone order, just type the items below.</p></div>')+
    '<label>Party / company *<input id="oC" value="'+E(o?o.customer:pre.customer||'')+'"></label>'+
    '<div class="two"><label>PO number<input id="oP" value="'+E(o?o.poNo:'')+'"></label><label>PO date<input type="date" id="oPD" value="'+E(P?P.poDate:today())+'"></label></div>'+
    '<div class="two"><label>Order came by<select id="oS">'+['PO file','WhatsApp','Email','Phone','By hand','Quotation won'].map(x=>'<option'+((o?o.src:pre.quote?'Quotation won':'PO file')===x?' selected':'')+'>'+x+'</option>').join('')+'</select></label><label>Delivery by<input type="date" id="oD" value="'+E(o?o.due:addD(today(),7))+'"></label></div>'+
    '<div><div class="note" style="font-weight:700;margin-bottom:6px">Items for the work order'+(cp?' (rates stay private)':'')+'</div><div class="or-its" id="oIts"></div><button class="btn sm" id="oAdd" style="margin-top:8px">+ Add item</button></div>'+
    '<label>Note for factory<textarea id="oN" placeholder="e.g. Pack in wooden box. Urgent: send first 2 nos by Friday.">'+E(o?o.note:'')+'</textarea></label>'+
    (cp?'<div class="two"><label>Freight / transport (Rs)<input id="oF" inputmode="decimal" value="'+E(st.freight||'')+'"></label><label>GST<select id="oG"><option value="">CGST + SGST</option><option value="i">IGST</option><option value="sez">No GST (SEZ / export)</option></select></label></div>':'')+
    '<p class="err" id="oErr"></p><div class="row" style="gap:8px"><button class="btn" data-x>Cancel</button><button class="btn pri" id="oOk">'+(o?'Save changes':'Save and make work order')+'</button></div>');
  bindX(d);
  if(cp)d.querySelector('#oG').value=st.gst;
  const its=d.querySelector('#oIts');
  const draw=()=>{its.innerHTML=st.items.length?st.items.map((i,k)=>'<div class="or-it" data-k="'+k+'"><textarea data-f="d" placeholder="Item description (size, length, material, ends)">'+E(i.d)+'</textarea><div class="rw'+(cp?'':' np')+'"><label>Qty<input data-f="q" inputmode="decimal" value="'+E(i.q||'')+'"></label><label>Unit<input data-f="u" value="'+E(i.u||'nos')+'"></label>'+(cp?'<label>Rate (Rs)<input data-f="r" inputmode="decimal" value="'+E(i.r||'')+'"></label>':'')+'<button class="btn sm x" data-del="'+k+'">Remove</button></div></div>').join(''):'<p class="note" style="margin:0">No items yet.</p>'};
  its.oninput=e=>{const w=e.target.closest('[data-k]'),f=e.target.dataset.f;if(!w||!f)return;const it=st.items[+w.dataset.k];it[f]=f==='q'||f==='r'?+e.target.value||0:e.target.value};
  its.onclick=e=>{const b=e.target.closest('[data-del]');if(b){st.items.splice(+b.dataset.del,1);draw()}};
  d.querySelector('#oAdd').onclick=()=>{st.items.push({d:'',q:1,u:'nos',r:0});draw();const t=its.querySelectorAll('textarea');if(t.length)t[t.length-1].focus()};
  const msg=t=>{const m=d.querySelector('#oMsg');if(m)m.innerHTML=t};
  const useQuote=id=>{const s=(saved||[]).find(x=>x.id===id);if(!s)return;const L=quoteLines(s);st.quote=id;st.items=L.items;st.freight=L.freight;st.gst=L.gst;
    d.querySelector('#oC').value=L.customer||s.customer;if(cp){d.querySelector('#oF').value=L.freight||'';d.querySelector('#oG').value=L.gst==='i'||L.gst==='sez'?L.gst:''}draw()};
  const qs=d.querySelector('#oQt');
  if(qs)qs.onchange=()=>{if(qs.value){useQuote(qs.value);msg('Items taken from quotation '+E(((saved||[]).find(x=>x.id===qs.value)||{}).no)+'. Check them.')}else st.quote=''};
  if(pre.quote)useQuote(pre.quote);
  const fi=d.querySelector('#oFile');
  if(fi)fi.onchange=async()=>{const f=fi.files[0];if(!f)return;
    if(f.size>10e6){msg('<span style="color:var(--bad)">This file is bigger than 10 MB. Send a smaller photo or PDF.</span>');return}
    st.rawFile=f;d.querySelector('#oOk').disabled=true;
    try{const r=await readPO(f,t=>msg(E(t)));
      if(r.customer)d.querySelector('#oC').value=r.customer;if(r.poNo)d.querySelector('#oP').value=r.poNo;if(r.poDate)d.querySelector('#oPD').value=r.poDate;if(r.due)d.querySelector('#oD').value=r.due;
      if(r.note)d.querySelector('#oN').value=r.note;if(cp&&r.freight)d.querySelector('#oF').value=r.freight;
      if(r.quote&&!r.items.length){useQuote(r.quote);qs.value=r.quote}
      else{st.items=r.items;if(r.quote){st.quote=r.quote;qs.value=r.quote}draw()}
      const qn=r.quote?((saved||[]).find(x=>x.id===r.quote)||{}).no:'';
      msg('<b>&#10003; '+E(f.name)+'</b> read. '+(st.items.length?st.items.length+' item(s) filled. ':'No items found: type them below. ')+(qn?'This PO matches quotation '+E(qn)+'. ':'')+'Check everything, then save.');
    }catch(e){msg('<span style="color:var(--bad)">Could not read the file ('+E(e.message||e)+').</span> The file will still be attached. Type the items below.')}
    finally{d.querySelector('#oOk').disabled=false}};
  draw();
  d.querySelector('#oOk').onclick=async()=>{
    const err=t=>d.querySelector('#oErr').textContent=t;
    const cust=v('oC');if(!cust)return err('Enter the party name.');
    const items=st.items.filter(i=>String(i.d||'').trim());if(!items.length)return err('Add at least one item.');
    if(items.some(i=>!(+i.q>0)))return err('Every item needs a quantity.');
    const btn=d.querySelector('#oOk');btn.disabled=true;
    let file=st.file;
    if(st.rawFile){err('Uploading the PO file…');
      try{let data;if((st.rawFile.type||'').startsWith('image/'))data='data:image/jpeg;base64,'+await imgToB64(st.rawFile,2000);else data=await fileData(st.rawFile);
        const j=await ERP.call({action:'poUp',name:st.rawFile.name||'PO',data});file=j.file}
      catch(e){btn.disabled=false;return err(e.code==='bad-file'?'This file type cannot be saved. Use a photo (JPG/PNG) or a PDF.':'No internet. The PO file could not be uploaded. Try again.')}}
    const isNew=!o;
    const x=o?Object.assign({},o):{id:uid('O'),no:'NEW',date:today(),st:'new',step:0,hold:'',by:me().name,log:[]};
    Object.assign(x,{customer:cust,poNo:v('oP'),due:v('oD'),src:v('oS'),note:v('oN'),quote:st.quote||'',hasPO:!!file,items:items.map(i=>({d:String(i.d).trim(),q:+i.q,u:i.u||'nos',ok:!!i.ok}))});
    const rates=items.map(i=>+i.r||0),freight=cp?+v('oF')||0:st.freight;
    const sub=items.reduce((a,i,k)=>a+(+i.q)*rates[k],0);
    const p=Object.assign({},P||{},{id:x.id,poNo:x.poNo,poDate:v('oPD'),customer:cust,rates,freight,gst:cp?d.querySelector('#oG').value:st.gst,value:r2(sub+freight),file,quote:x.quote});
    savePO(p);
    save(x,isNew?'Work order made'+(x.src?' ('+x.src+(x.poNo?' '+x.poNo:'')+')':''):'Order edited',isNew?'new':'');
    if(isNew&&x.quote)markWon(x,p);
    d.close();toast(isNew?'Work order made. The factory can see it now.':'Order saved');
  };
}
function markWon(o,p){ // the quotation of this order becomes "won" on the dashboard
  const fl=LS('ghq_flows',[]),f=Object.assign({id:o.quote,stage:'draft',log:[]},fl.find(x=>x.id===o.quote)||{});
  if(f.stage==='won'&&f.order===o.id)return;
  f.stage='won';f.next='';f.order=o.id;f.po={no:o.poNo,date:p.poDate||today(),value:p.value||0};f.ts=Date.now();
  f.log=(f.log||[]).concat([{t:f.ts,by:me().name,txt:'Won: work order made'+(o.poNo?' · PO '+o.poNo:'')}]);
  LSset('ghq_flows',fl.filter(x=>x.id!==f.id).concat([f]));if(typeof window.flowRender==='function')window.flowRender();
}

// ---------- work order ----------
function bar(o){
  const S=steps(),cls=k=>o.st==='cancelled'?'lost':['ready','dispatched','billed'].includes(o.st)?'won':o.st==='new'?'':k<=o.step?'on':'';
  return '<div><div class="steps">'+S.concat(['Ready']).map((s,k)=>'<div class="'+cls(k)+'"></div>').join('')+'</div><div class="sl"><span>'+E(S[0])+'</span><span>'+E(o.st==='prod'||o.st==='hold'?S[o.step]:'')+'</span><span>Ready</span></div></div>';
}
function view(id,toggle){ // opens the work order INSIDE the list (no popup)
  if(toggle&&openId===id){openId=null;render(true);return}
  const o=orders().find(x=>x.id===id);if(!o)return;
  openId=id;if(!inF(o,filt))filt='all';
  const b=document.getElementById('dkDlg');if(b&&b.open)b.close();
  render(true);
  const r=document.querySelector('#orList [data-open="'+id+'"]');if(r&&r.scrollIntoView)r.scrollIntoView({block:'nearest'});
}
function fillPanel(o){
  const box=document.getElementById('woX');if(!box)return;
  const id=o.id,P=canPO()?poOf(id):null,S=steps(),n=S.length,closed=['billed','cancelled'].includes(o.st),noStep=!(ERP.can('ws')||!fac()),itLock=closed||o.st==='dispatched'||noStep,stLock=!['new','prod','hold'].includes(o.st)||noStep;
  const qt=o.quote?(saved||[]).find(s=>s.id===o.quote):null,its=o.items||[];
  const info=[['Date',fd(o.date)],['Delivery by',o.due?fd(o.due)+(late(o)?' (late)':''):''],['PO number',o.poNo],['Came by',o.src],['Made by',o.by],['Quotation',qt?qt.no:''],
    ['Dispatch',o.disp?[fd(o.disp.date),o.disp.via,o.disp.lr?'LR '+o.disp.lr:''].filter(Boolean).join(' · '):''],['Bill',o.bill?o.bill.no+' · '+fd(o.bill.date):'']].filter(r=>r[1]);
  const B=(a,l,c)=>'<button class="btn '+(c||'')+'" data-a="'+a+'">'+l+'</button>';
  let acts='';
  if(!closed&&o.st!=='dispatched'&&(ERP.can('ws')||!fac())){
    if(o.st==='new')acts+=B('start','&#9654; Start work: '+E(S[0]),'pri');
    if(o.st==='prod')acts+=o.step<n-1?B('next','Next: '+E(S[o.step+1]),'pri')+B('ready','&#9989; Material ready','acc'):B('ready','&#9989; Material ready','acc pri');
    if(o.st==='hold')acts+=B('resume','Resume work','pri');
    if(['new','prod'].includes(o.st))acts+=B('hold','Hold');
  }
  if(!fac()||acc()){
    if(o.st==='ready'&&acc())acts+=B('disp','&#128666; Dispatch','pri');
    if(o.st==='dispatched'&&canPO()&&acc())acts+=B('bill','&#129534; Make bill for Tally','pri');
    if(o.st==='billed'&&canPO()&&acc())acts+=B('bill','Tally file again');
    if(!closed&&!fac())acts+=B('edit','Edit order');
    if(boss()&&!closed)acts+=B('cancel','Cancel order');
    if(o.st==='cancelled'&&boss())acts+=B('reopen','Open again');
  }
  if(P&&P.file)acts+=B('po','&#128196; View PO');
  acts+=B('pdf','&#11015; Download work order (PDF)','acc')+B('print','&#128424; Print')+B('wa','WhatsApp status');
  // whole work order line-up
  const cnt=S.map((s,k)=>its.filter(i=>!i.ok&&i.s===k).length),doneN=its.filter(i=>i.ok).length,fin=['ready','dispatched','billed'].includes(o.st);
  const whole='<div class="ln">'+S.map((s,k)=>{const c=o.st==='new'||o.st==='cancelled'?'':fin?'past':k<o.step?'past':k===o.step?'cur':'';
    return '<button data-w="'+k+'" class="'+c+'"'+(stLock?' disabled':'')+'>'+E(s)+(cnt[k]?' <i>'+cnt[k]+'</i>':'')+'</button>'}).join('')+
    '<span class="fin'+(fin?' cur':'')+'">Ready'+(doneN?' <i>'+doneN+' done</i>':'')+'</span></div>';
  // item wise line-up
  const itemsH=its.map((i,k)=>{
    const cur=i.ok?n:(i.s==null||i.s<0?-1:i.s);
    const now=i.ok?'Done':cur<0?'Not started':S[cur];
    return '<div class="it2'+(i.ok?' ok':'')+'"><div class="top"><span class="d"><b>'+(k+1)+'.</b> '+E(i.d)+'</span><span class="q">'+E(i.q)+' '+E(i.u||'nos')+'</span></div>'+
      '<div class="ln sm">'+S.map((s,m)=>'<button data-i="'+k+'" data-s="'+m+'" class="'+(cur===m?'cur':m<cur?'past':'')+'"'+(itLock?' disabled':'')+'>'+E(s)+'</button>').join('')+
      '<button data-i="'+k+'" data-s="done" class="'+(i.ok?'okc':'')+'"'+(itLock?' disabled':'')+'>&#10003; Done</button></div><div class="now">Now: '+E(now)+'</div></div>'}).join('');
  const rates=P&&P.rates?'<div class="frm"><b style="font-size:13px">PO rates (only you and allowed people see this)</b><table class="rt"><tr><th>Item</th><th>Qty × Rate</th></tr>'+its.map((i,k)=>'<tr><td>'+E(String(i.d).split('\n')[0].slice(0,70))+'</td><td>'+E(i.q)+' × '+rs(P.rates[k]||0)+'</td></tr>').join('')+(P.freight?'<tr><td>Freight</td><td>'+rs(P.freight)+'</td></tr>':'')+'<tr><th>PO value (before GST)</th><th>'+rs(P.value||0)+'</th></tr></table></div>':'';
  box.innerHTML='<div class="hd"><div>'+badge(o)+'<h3 style="margin-top:6px">'+E(o.no)+' · '+E(o.customer)+'</h3></div><button class="btn sm" data-x style="flex:none">&#10005; Close</button></div>'+
    (o.st==='hold'?'<div class="warnbox">On hold: '+E(o.hold||'')+'</div>':'')+(o.st==='ready'?'<div class="okbox">Material is ready. Office can dispatch it.</div>':'')+
    '<div><div class="sec">Whole work order<span>'+doneN+' of '+its.length+' items done</span></div>'+whole+'<div class="lgd" style="margin-top:8px"><span><b class="g"></b>Finished</span><span><b class="o"></b>Running now</span><span><b></b>Tap to select a step</span></div></div>'+
    '<div class="acts">'+acts+'</div><div id="dkFrm"></div>'+
    '<div><div class="sec">Item wise<span>Tap a step to show where the pipe is now</span></div><div style="display:grid;gap:8px">'+itemsH+'</div></div>'+
    (o.note?'<div class="frm" style="white-space:pre-wrap;font-size:13.5px"><b>Note for factory:</b> '+E(o.note)+'</div>':'')+
    '<dl class="kv">'+info.map(r=>'<dt>'+r[0]+'</dt><dd>'+E(r[1])+'</dd>').join('')+'</dl>'+rates+hist(o.log);
  box.onclick=e=>{
    if(e.target.closest('[data-x]'))return view(id,true);
    const x=orders().find(y=>y.id===id);if(!x)return;
    const w=e.target.closest('[data-w]');
    if(w&&!w.disabled){const k=+w.dataset.w;Object.assign(x,{st:x.st==='hold'?'hold':'prod',step:k});return save(x,'Step changed to: '+S[k])}
    const b=e.target.closest('[data-i]');
    if(b&&!b.disabled){const it=x.items[+b.dataset.i];if(!it)return;let t;
      if(b.dataset.s==='done'){it.ok=!it.ok;if(it.ok)it.s=n-1;t=(it.ok?'Done: ':'Not done: ')}
      else{const m=+b.dataset.s;if(!it.ok&&it.s===m){delete it.s;t='Not started: '}else{it.ok=false;it.s=m;t=S[m]+': '}}
      if(x.st==='new')Object.assign(x,{st:'prod',step:0});
      return save(x,t+String(it.d).split('\n')[0].slice(0,60)+' ('+it.q+' '+(it.u||'nos')+')')}
    const a=e.target.closest('[data-a]');if(a)act(a.dataset.a,x);
  };
}
function frm(html,onok,okl){
  const box=document.getElementById('dkFrm');box.innerHTML='<div class="frm">'+html+'<p class="err" id="fErr"></p><div class="row" style="gap:8px"><button class="btn" id="fC">Cancel</button><button class="btn pri" id="fOk">'+(okl||'Save')+'</button></div></div>';
  box.querySelector('#fC').onclick=()=>box.innerHTML='';
  box.querySelector('#fOk').onclick=()=>{const m=onok();if(m)box.querySelector('#fErr').textContent=m};
  box.scrollIntoView({block:'nearest'});
}
const HOLD=['Material not in stock','Waiting for customer reply','Drawing / size not clear','Machine problem','Payment pending','Other work first'];
function act(a,o){
  if(!o)return;const S=steps();
  const done=(chg,txt,ev)=>{Object.assign(o,chg);save(o,txt,ev);toast(txt)};
  if(a==='start')return done({st:'prod',step:0},'Work started: '+S[0]);
  if(a==='next')return done({st:'prod',step:o.step+1},'Now at: '+S[o.step+1]);
  if(a==='ready'){Object.assign(o,{st:'ready',hold:''});o.items.forEach(i=>{i.ok=true;i.s=steps().length-1});save(o,'Material ready','ready');toast('Material ready. Owner, office and sales get an alert.');tellWa(o,'Material READY');return}
  if(a==='resume')return done({st:'prod',hold:''},'Work resumed at: '+(S[o.step]||S[0]));
  if(a==='hold')return frm('<label>Why on hold?<select id="fR">'+HOLD.map(r=>'<option>'+r+'</option>').join('')+'</select></label><label>More details<input id="fT" placeholder="e.g. 80NB flange will come on Monday"></label>',()=>{const r=v('fR')+(v('fT')?' – '+v('fT'):'');done({st:'hold',hold:r},'Hold: '+r,'hold')},'Put on hold');
  if(a==='step')return frm('<label>Step now<select id="fS">'+S.map((s,k)=>'<option value="'+k+'"'+(k===o.step?' selected':'')+'>'+E(s)+'</option>').join('')+'</select></label>',()=>{const k=+v('fS');done({st:o.st==='hold'?'hold':'prod',step:k},'Step changed to: '+S[k])});
  if(a==='disp')return frm('<div class="two"><label>Dispatch date<input type="date" id="fD" value="'+today()+'"></label><label>Transport / vehicle<input id="fV" placeholder="e.g. VRL, GJ01AB1234, by hand"></label></div><div class="two"><label>LR / docket no<input id="fL"></label><label>Invoice no (if made)<input id="fI"></label></div>',()=>{done({st:'dispatched',disp:{date:v('fD'),via:v('fV'),lr:v('fL'),inv:v('fI')}},'Dispatched '+[v('fV'),v('fL')?'LR '+v('fL'):''].filter(Boolean).join(' · '),'dispatched')},'Save dispatch');
  if(a==='cancel')return frm('<label>Why cancel?<input id="fT"></label>',()=>{if(!v('fT'))return 'Write the reason.';done({st:'cancelled'},'Cancelled: '+v('fT'),'cancel')},'Cancel order');
  if(a==='reopen')return done({st:'new'},'Order opened again');
  if(a==='edit'){editOrder(o,{});return}
  if(a==='bill'){bill(o);return}
  if(a==='print'){printWO(o);return}
  if(a==='pdf'){woPdf(o);return}
  if(a==='wa'){tellWa(o,stLabel(o).toUpperCase());return}
  if(a==='po'){showPO(o);return}
}
function tellWa(o,what){
  const t=what+': '+o.no+' – '+o.customer+(o.poNo?' (PO '+o.poNo+')':'')+'\n'+(o.items||[]).map(i=>'• '+String(i.d).split('\n')[0].slice(0,60)+' – '+i.q+' '+(i.u||'nos')).join('\n')+(o.st==='hold'&&o.hold?'\nReason: '+o.hold:'');
  window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank');
}
async function showPO(o){
  const P=poOf(o.id);if(!P||!P.file)return;toast('Opening PO…');
  try{const j=await ERP.call({action:'poGet',fid:P.file.id});const b=await (await fetch(j.data)).blob();const u=URL.createObjectURL(b);const w=window.open(u,'_blank');if(!w){const a=document.createElement('a');a.href=u;a.download=P.file.name||'PO';a.click()}}
  catch(e){toast(e.code==='not-allowed'?'You are not allowed to see PO files.':'No internet. Try again.')}
}
function printWO(o){
  const co=(typeof CFG!=='undefined'&&CFG.co&&CFG.co.name)||'Gujarat Hose & Pipe Fittings Co.';
  const h='<!doctype html><html><head><meta charset="utf-8"><title>'+E(o.no)+'</title><style>body{font:13px Arial,sans-serif;margin:24px;color:#111}h1{font-size:18px;margin:0;color:#00204f}table{width:100%;border-collapse:collapse;margin-top:12px}td,th{border:1px solid #999;padding:6px;text-align:left;vertical-align:top}th{background:#eef2f6}.k{display:grid;grid-template-columns:130px 1fr;gap:4px 10px;margin-top:10px}.s{margin-top:40px;display:flex;justify-content:space-between}</style></head><body>'+
    '<h1>'+E(co)+'</h1><div style="font-size:16px;font-weight:700;margin-top:6px">WORK ORDER '+E(o.no)+'</div><div class="k"><b>Party</b><span>'+E(o.customer)+'</span><b>Date</b><span>'+fd(o.date)+'</span><b>Delivery by</b><span>'+fd(o.due)+'</span><b>PO number</b><span>'+E(o.poNo||'')+'</span></div>'+
    '<table><tr><th style="width:36px">Sr</th><th>Description</th><th style="width:80px">Qty</th><th style="width:60px">Done</th></tr>'+(o.items||[]).map((i,k)=>'<tr><td>'+(k+1)+'</td><td style="white-space:pre-wrap">'+E(i.d)+'</td><td>'+E(i.q)+' '+E(i.u||'nos')+'</td><td>'+(i.ok?'&#10003;':'')+'</td></tr>').join('')+'</table>'+
    (o.note?'<p><b>Note:</b> '+E(o.note)+'</p>':'')+'<div class="s"><span>Made by: ________</span><span>Checked by: ________</span><span>Tested by: ________</span></div><script>onload=()=>print()<\/script></body></html>';
  const w=window.open('','_blank');if(w){w.document.write(h);w.document.close()}else toast('Allow pop-ups to print.');
}

function woDoc(o,J){
  const doc=new J({unit:'mm',format:'a4'}),W=210,LM=14,RM=14,CW=W-LM-RM,NAVY=[0,32,79],ORG=[255,122,10],BLUE=[74,155,212],GREY=[91,101,115],INK=[20,24,32],S=steps(),n=S.length;
  const cfg=typeof CFG!=='undefined'&&CFG.co?CFG.co:{};
  let y=0;
  const bands=()=>{doc.setFillColor(...NAVY);doc.rect(0,0,W,5,'F');doc.setFillColor(...BLUE);doc.rect(0,5,W,.9,'F');doc.setFillColor(...ORG);doc.rect(0,5.9,W,1.1,'F')};
  const head=first=>{bands();
    try{if(typeof IMG!=='undefined'&&IMG.logo){const LW=first?60:36;doc.addImage(IMG.logo,'PNG',LM,10,LW,LW*439/1600)}}catch(e){}
    doc.setFont('helvetica','bold');doc.setFontSize(first?16:11);doc.setTextColor(...NAVY);doc.text('WORK ORDER',W-RM,first?18:15,{align:'right'});
    doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(...GREY);doc.text(o.no+(first?'':'  |  '+o.customer),W-RM,first?24:20,{align:'right'});
    y=first?32:26;doc.setDrawColor(...NAVY);doc.setLineWidth(.5);doc.line(LM,y,W-RM,y);doc.setDrawColor(...ORG);doc.setLineWidth(.9);doc.line(LM,y,LM+26,y);y+=7};
  head(true);
  const rows=[['Work order no',o.no],['Date',fd(o.date)],['Delivery by',fd(o.due)],['PO number',o.poNo||''],['Step now',stLabel(o)]].filter(r=>r[1]);
  doc.setFontSize(9.5);doc.setFont('helvetica','normal');doc.setTextColor(...GREY);doc.text('Party:',LM,y);doc.setFont('helvetica','bold');doc.setTextColor(...INK);doc.text(String(o.customer||'').slice(0,80),LM+28,y);y+=6;
  rows.forEach((r,k)=>{const x=LM+(k%2)*(CW/2),yy=y+Math.floor(k/2)*6;doc.setFont('helvetica','normal');doc.setTextColor(...GREY);doc.text(r[0]+':',x,yy);doc.setFont('helvetica','bold');doc.setTextColor(...INK);doc.text(String(r[1]).slice(0,42),x+28,yy)});
  y+=Math.ceil(rows.length/2)*6+3;
  if(o.st==='hold'&&o.hold){doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(176,71,8);doc.text('On hold: '+o.hold,LM,y);y+=6}
  const sw=CW/n;
  (o.items||[]).forEach((it,k)=>{
    doc.setFont('helvetica','normal');doc.setFontSize(9.5);
    const lines=[];String(it.d).split('\n').forEach(t=>doc.splitTextToSize(t,CW-46).forEach(l=>lines.push(l)));
    const h=lines.length*4.5+14.5;
    if(y+h>278){doc.addPage('a4','p');head(false)}
    doc.setDrawColor(201,206,214);doc.setLineWidth(.25);doc.setFillColor(248,249,251);doc.rect(LM,y,CW,h,'FD');doc.setFillColor(...ORG);doc.rect(LM,y,1.3,h,'F');
    doc.setFont('helvetica','bold');doc.setFontSize(9.5);doc.setTextColor(...NAVY);doc.text((k+1)+'.',LM+4,y+5.5);
    doc.setFont('helvetica','normal');doc.setTextColor(...INK);lines.forEach((l,m)=>doc.text(l,LM+10,y+5.5+m*4.5));
    doc.setFont('helvetica','bold');doc.text(String(it.q)+' '+(it.u||'nos'),W-RM-3,y+5.5,{align:'right'});
    const cur=it.ok?n:(it.s==null||it.s<0?-1:it.s),by=y+lines.length*4.5+8;
    S.forEach((st,m)=>{const x=LM+4+m*((CW-8)/n);
      doc.setDrawColor(...NAVY);doc.setLineWidth(.3);doc.setFillColor(255,255,255);doc.rect(x,by-3,3.6,3.6,'FD');
      if(m<cur||it.ok){doc.setDrawColor(28,122,74);doc.setLineWidth(.6);doc.line(x+.7,by-1.1,x+1.6,by-.2);doc.line(x+1.6,by-.2,x+3,by-2.6)}
      else if(m===cur){doc.setFillColor(...ORG);doc.rect(x+.9,by-2.1,1.8,1.8,'F')}
      doc.setFont('helvetica',m===cur?'bold':'normal');doc.setFontSize(6.6);doc.setTextColor(...(m===cur?NAVY:GREY));
      doc.splitTextToSize(st,(CW-8)/n-6).slice(0,2).forEach((l,q)=>doc.text(l,x+5,by-.6+q*2.8))});
    y+=h+3});
  if(o.note){if(y>268){doc.addPage('a4','p');head(false)}doc.setFont('helvetica','bold');doc.setFontSize(9);doc.setTextColor(...INK);doc.text('Note:',LM,y+3);doc.setFont('helvetica','normal');
    doc.splitTextToSize(o.note,CW-14).forEach((l,m)=>{doc.text(l,LM+12,y+3+m*4.2)});y+=Math.ceil(doc.splitTextToSize(o.note,CW-14).length)*4.2+5}
  if(y>266){doc.addPage('a4','p');head(false)}
  y=Math.max(y+8,272);doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(...GREY);
  ['Made by: ________','Checked by: ________','Tested by: ________'].forEach((t,k)=>doc.text(t,LM+k*(CW/3),y));
  const pc=doc.getNumberOfPages?doc.getNumberOfPages():1;
  for(let k=1;k<=pc;k++){doc.setPage&&doc.setPage(k);doc.setFontSize(7.5);doc.setTextColor(...GREY);doc.text((cfg.name||'Gujarat Hose & Pipe Fittings Co.')+'  |  Work order '+o.no+'  |  Page '+k+' of '+pc,W/2,290,{align:'center'})}
  return doc;
}
function woPdf(o){
  const J=window.jspdf&&window.jspdf.jsPDF;
  if(!J){toast('PDF library not loaded yet. Open the app once with internet. You can use Print now.');return}
  try{const doc=woDoc(o,J);const name=String(o.no||'WO').replace(/[^A-Za-z0-9 ._-]/g,'')+' Work order.pdf';
    if(typeof savePdfFile==='function')savePdfFile(doc.output('arraybuffer'),name);else doc.save(name);
    toast('Work order downloaded')}
  catch(e){toast('Could not make the PDF. Use Print.')}
}
window.__woDoc=woDoc;

// ---------- bill for Tally ----------
const xe=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function tallyXml(b){
  const L=b.led,amt=n=>r2(n).toFixed(2),le=(name,val,dr)=>'<ALLLEDGERENTRIES.LIST><LEDGERNAME>'+xe(name)+'</LEDGERNAME><ISDEEMEDPOSITIVE>'+(dr?'Yes':'No')+'</ISDEEMEDPOSITIVE><AMOUNT>'+(dr?'-':'')+amt(val)+'</AMOUNT></ALLLEDGERENTRIES.LIST>';
  return '<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA><TALLYMESSAGE xmlns:UDF="TallyUDF">'+
    '<VOUCHER VCHTYPE="Sales" ACTION="Create" OBJVIEW="Accounting Voucher View"><DATE>'+b.date.replace(/-/g,'')+'</DATE><VOUCHERTYPENAME>Sales</VOUCHERTYPENAME><VOUCHERNUMBER>'+xe(b.no)+'</VOUCHERNUMBER>'+
    '<REFERENCE>'+xe(b.poNo||'')+'</REFERENCE><PARTYLEDGERNAME>'+xe(b.party)+'</PARTYLEDGERNAME><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW><NARRATION>'+xe(b.narr)+'</NARRATION>'+
    le(b.party,b.total,true)+le(L.sales,b.sub,false)+(b.freight?le(L.freight,b.freight,false):'')+
    (b.mode==='i'?le(L.igst,b.igst,false):b.mode==='sez'?'':le(L.cgst,b.half,false)+le(L.sgst,b.half,false))+
    '</VOUCHER></TALLYMESSAGE></REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>';
}
function down(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
function bill(o){
  const P=poOf(o.id)||{rates:[],freight:0,gst:''},T=Object.assign({sales:'Sales',cgst:'CGST',sgst:'SGST',igst:'IGST',freight:'Freight',gst:18},WO().tally||{});
  const B=o.bill||{};
  const d=dlg('<div class="hd"><h3>Bill for Tally · '+E(o.no)+'</h3>'+X+'</div><p class="note" style="margin:0">Check the rates. The app makes a file that Tally can import (Gateway of Tally › Import › Vouchers), and an Excel (CSV) copy. The party and ledger names must be the same as in your Tally.</p>'+
    '<div class="two"><label>Bill / invoice no *<input id="bN" value="'+E(B.no||(o.disp&&o.disp.inv)||'')+'"></label><label>Bill date<input type="date" id="bD" value="'+E(B.date||today())+'"></label></div>'+
    '<label>Party ledger name (as in Tally)<input id="bP" value="'+E(B.party||o.customer)+'"></label>'+
    '<div id="bIts" class="or-its">'+(o.items||[]).map((i,k)=>'<div class="or-it"><div style="font-size:13px;white-space:pre-wrap">'+E(String(i.d).split('\n').slice(0,2).join('\n'))+'</div><div class="rw np"><label>Qty<input data-q="'+k+'" inputmode="decimal" value="'+E(i.q)+'"></label><label>Rate (Rs)<input data-r="'+k+'" inputmode="decimal" value="'+E((B.rates||P.rates||[])[k]||'')+'"></label><span></span></div></div>').join('')+'</div>'+
    '<div class="two"><label>Freight (Rs)<input id="bF" inputmode="decimal" value="'+E(B.freight!=null?B.freight:P.freight||'')+'"></label><label>GST<select id="bG"><option value="">CGST + SGST</option><option value="i">IGST</option><option value="sez">No GST</option></select></label></div>'+
    '<div class="two"><label>GST %<input id="bR" inputmode="decimal" value="'+E(T.gst)+'"></label><label>Sales ledger<input id="bL" value="'+E(T.sales)+'"></label></div>'+
    '<div id="bSum" class="frm" style="font-size:13.5px"></div><p class="err" id="bErr"></p>'+
    '<div class="acts"><button class="btn pri" id="bX">&#11015; Tally file (XML)</button><button class="btn" id="bC">&#11015; Excel (CSV)</button></div>');
  bindX(d);d.querySelector('#bG').value=B.mode!=null?B.mode:(P.gst==='i'||P.gst==='sez'?P.gst:'');
  const calc=()=>{
    const qty=(o.items||[]).map((_,k)=>+d.querySelector('[data-q="'+k+'"]').value||0),rate=(o.items||[]).map((_,k)=>+d.querySelector('[data-r="'+k+'"]').value||0);
    const sub=r2(qty.reduce((a,x,k)=>a+x*rate[k],0)),freight=+v('bF')||0,mode=d.querySelector('#bG').value,g=mode==='sez'?0:+v('bR')||0,taxable=sub+freight;
    const half=r2(taxable*g/200),igst=r2(taxable*g/100),total=r2(taxable+(mode==='i'?igst:mode==='sez'?0:2*half));
    d.querySelector('#bSum').innerHTML='Items '+rs(sub)+(freight?' · Freight '+rs(freight):'')+' · '+(mode==='i'?'IGST '+rs(igst):mode==='sez'?'No GST':'CGST '+rs(half)+' + SGST '+rs(half))+'<br><b>Bill total '+rs(total)+'</b>';
    return {no:v('bN'),date:v('bD')||today(),party:v('bP')||o.customer,poNo:o.poNo||'',qty,rates:rate,sub,freight,mode,g,half,igst,total,
      led:Object.assign({},T,{sales:v('bL')||T.sales}),narr:o.no+(o.poNo?' / PO '+o.poNo:'')+' / '+(o.items||[]).map((i,k)=>String(i.d).split('\n')[0].slice(0,40)+' x '+qty[k]).join('; ').slice(0,400)};
  };
  d.oninput=calc;d.onchange=calc;calc();
  const finish=b=>{const x=orders().find(y=>y.id===o.id);if(!x)return;
    const first=x.st!=='billed';x.bill={no:b.no,date:b.date,party:b.party,rates:b.rates,freight:b.freight,mode:b.mode};x.st='billed';
    save(x,first?'Bill '+b.no+' made for Tally ('+rs(b.total)+')':'',first?'billed':'');
    const p=poOf(o.id);if(p){p.bill={no:b.no,date:b.date,total:b.total};savePO(p)}};
  d.querySelector('#bX').onclick=()=>{const b=calc();if(!b.no)return d.querySelector('#bErr').textContent='Enter the bill number.';if(!b.sub)return d.querySelector('#bErr').textContent='Enter the rates.';
    down('Tally '+b.no.replace(/[^\w-]+/g,'_')+'.xml',tallyXml(b),'application/xml');finish(b);toast('Tally file saved in Downloads')};
  d.querySelector('#bC').onclick=()=>{const b=calc();if(!b.no)return d.querySelector('#bErr').textContent='Enter the bill number.';
    const q=s=>'"'+String(s==null?'':s).replace(/"/g,'""')+'"';
    const rows=[['Bill no','Date','Party','Item','Qty','Unit','Rate','Amount']].concat((o.items||[]).map((i,k)=>[b.no,fd(b.date),b.party,String(i.d).replace(/\n/g,' '),b.qty[k],i.u||'nos',b.rates[k],r2(b.qty[k]*b.rates[k])]));
    if(b.freight)rows.push(['','','','Freight','','','',b.freight]);
    if(b.mode==='i')rows.push(['','','','IGST '+b.g+'%','','','',b.igst]);else if(b.mode!=='sez')rows.push(['','','','CGST '+(b.g/2)+'%','','','',b.half],['','','','SGST '+(b.g/2)+'%','','','',b.half]);
    rows.push(['','','','Total','','','',b.total]);
    down('Bill '+b.no.replace(/[^\w-]+/g,'_')+'.csv','\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n'),'text/csv');finish(b);toast('Excel file saved in Downloads')};
}

// ---------- steps and Tally names (owner) ----------
function settings(){
  const w=WO(),T=Object.assign({sales:'Sales',cgst:'CGST',sgst:'SGST',igst:'IGST',freight:'Freight',gst:18},w.tally||{});
  const d=dlg('<div class="hd"><h3>Work order steps and Tally</h3>'+X+'</div>'+
    '<label>Production steps, in order (one per line). "Material ready" comes after the last step.<textarea id="sS" style="min-height:140px">'+E(steps().join('\n'))+'</textarea></label>'+
    '<label>Work order number starts with<input id="sP" value="'+E(w.prefix||'WO-')+'"></label>'+
    '<div class="note" style="font-weight:700">Tally ledger names (must be the same as in Tally)</div>'+
    '<div class="two"><label>Sales ledger<input id="tS" value="'+E(T.sales)+'"></label><label>Freight ledger<input id="tF" value="'+E(T.freight)+'"></label></div>'+
    '<div class="two"><label>CGST ledger<input id="tC" value="'+E(T.cgst)+'"></label><label>SGST ledger<input id="tG" value="'+E(T.sgst)+'"></label></div>'+
    '<div class="two"><label>IGST ledger<input id="tI" value="'+E(T.igst)+'"></label><label>GST %<input id="tR" inputmode="decimal" value="'+E(T.gst)+'"></label></div>'+
    '<p class="err" id="sErr"></p><div class="row" style="gap:8px"><button class="btn" data-x>Cancel</button><button class="btn pri" id="sOk">Save</button></div>');
  bindX(d);
  d.querySelector('#sOk').onclick=async()=>{const S=d.querySelector('#sS').value.split('\n').map(x=>x.trim()).filter(Boolean);if(!S.length)return d.querySelector('#sErr').textContent='Write at least one step.';
    d.querySelector('#sErr').textContent='Saving…';
    try{const j=await ERP.call({action:'wo',wo:{steps:S,prefix:v('sP'),tally:{sales:v('tS'),freight:v('tF'),cgst:v('tC'),sgst:v('tG'),igst:v('tI'),gst:+v('tR')||18}}});
      ERP.wo=j.wo;LSset('ghq_erp_wo',j.wo);d.close();render();toast('Saved')}catch(e){d.querySelector('#sErr').textContent='No internet. Try again.'}};
}

// ---------- alerts ----------
const FOR={new:['factory','owner'],cancel:['factory','owner','office'],hold:['owner','office','sales'],ready:['owner','office','sales'],dispatched:['owner','sales'],billed:['owner']};
function news(){
  const out=[],r=role(),n=me().name;
  orders().forEach(o=>(o.log||[]).forEach(l=>{if(!l.ev||l.by===n||!(FOR[l.ev]||[]).includes(r))return;if(r==='sales'&&l.ev!=='ready'&&o.by!==n)return;out.push({t:l.t,o,ev:l.ev,txt:l.txt})}));
  return out.sort((a,b)=>b.t-a.t);
}
const EVT={new:'New work order',cancel:'Cancelled',hold:'On hold',ready:'Material ready',dispatched:'Dispatched',billed:'Billed'};
function alerts(){
  const L=news().slice(0,60),seen=+localStorage.getItem('ghq_ntf_seen')||0;
  const d=dlg('<div class="hd"><h3>Alerts</h3>'+X+'</div>'+(L.length?L.map(x=>'<button class="row2" data-o="'+E(x.o.id)+'" style="display:flex;gap:10px;width:100%;text-align:left;background:'+(x.t>seen?'var(--soft)':'none')+';border:0;border-bottom:1px solid var(--line);padding:10px 4px;font:inherit;color:var(--ink);cursor:pointer"><span style="flex:1"><b>'+EVT[x.ev]+' · '+E(x.o.no)+'</b><br><span class="note">'+E(x.o.customer)+' · '+E(x.txt)+'</span></span><span class="note">'+new Date(x.t).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})+'</span></button>').join(''):'<p class="note">No alerts yet.</p>'));
  bindX(d);localStorage.setItem('ghq_ntf_seen',String(Date.now()));render();
  d.onclick=e=>{const b=e.target.closest('[data-o]');if(b)view(b.dataset.o)};
}
function tell(){
  const told=+localStorage.getItem('ghq_ntf_told')||0,now=Date.now();
  if(!told){localStorage.setItem('ghq_ntf_told',String(now));return}
  const L=news().filter(x=>x.t>told);if(!L.length)return;
  localStorage.setItem('ghq_ntf_told',String(now));
  const x=L[0],title=EVT[x.ev]+': '+x.o.no,body=x.o.customer+' · '+x.txt+(L.length>1?' (+'+(L.length-1)+' more)':'');
  toast(title+' – '+x.o.customer);
  try{if('Notification' in window&&Notification.permission==='granted'){
    const opt={body,tag:'ghq-'+x.o.id,icon:'icon-192.png'};
    if(navigator.serviceWorker&&navigator.serviceWorker.ready)navigator.serviceWorker.ready.then(r=>r.showNotification(title,opt)).catch(()=>new Notification(title,opt));else new Notification(title,opt)}}catch(e){}
}

ERP.readPO=readPO;
window.ordNew=pre=>{if(window.ordShow)window.ordShow(true);editOrder(null,pre||{})};
window.ordRender=fromSync=>{try{if(fromSync)tell()}catch(e){}render()};
document.addEventListener('DOMContentLoaded',()=>{setup();render()});
})();
