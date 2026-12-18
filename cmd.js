/* Instruction box: type a short instruction (English / Gujarati mix) and the app changes the items. Works offline, no AI service. */
let _cmdSnap=null;
function itemSummary(it){
  if(it.kind==='hose')return 'DN'+it.dn+' ('+ASME.NPS[it.dn]+') x '+fmtLen(it)+' | '+(it.lined?'PTFE | ':'')+mocLabel(it.moc)+' | '+it.braid+' | '+(typeof it.cls==='string'?'Table '+it.cls:'#'+it.cls)+(endsS(it).join('')!=='swsw'?' | '+endsS(it).join('+'):'')+' | '+it.qty+' nos';
  if(it.kind==='hyd')return hyDesc(it).join(' ')+' | '+it.qty+' nos';
  if(it.kind==='uhm')return 'UHMWPE hose '+(UH_LBL[it.sz]||'?')+' x '+fmtLen(it)+' | '+uhE(it.e1,it.fm)+(it.e1===it.e2?' both side':' + '+uhE(it.e2,it.fm))+' | '+it.qty+' nos';
  if(it.kind==='cam')return camDesc(it).join(', ')+' | '+it.qty+' nos';
  if(it.kind==='fl')return flDesc(it).slice(0,2).join(' | ')+' | '+it.qty+' nos';
  return (it.desc||'Item')+' | '+it.qty+' '+(it.unit||'nos');
}
const CMD_LEN={m:1,mtr:1,mtrs:1,meter:1,meters:1,metre:1,metres:1,mt:1,mm:.001,ft:.3048,feet:.3048,foot:.3048,inch:.0254,in:.0254};
function cmdUnit(u){u=(u||'').toLowerCase();if(/^(m|mt|mtr|mtrs|meters?|metres?)$/.test(u))return'm';if(u==='mm')return'mm';if(/^(ft|feet|foot)$/.test(u))return'ft';if(/^(in|inch|inches)$/.test(u))return'in';return''}

/* language normaliser: Gujarati / Hindi script, Hinglish spellings and ordinals -> the plain words the reader below knows */
const CMD_SCRIPT=[['પહેલી','pehli'],['પહેલું','pehli'],['પહેલા','pehli'],['પેલી','pehli'],['बीજી','bija'],['બીજી','bija'],['બીજું','bija'],['બીજા','bija'],['ત્રીજી','trija'],['ત્રીજું','trija'],['ત્રીજા','trija'],['ચોથી','chotho'],['ચોથું','chotho'],['પાંચમી','pachmi'],['पहली','pehli'],['पहला','pehli'],['दूसरी','dusri'],['दूसरा','dusra'],['तीसरी','tisri'],['तीसरा','tisra'],['चौथी','chothi'],['चौथा','chautha'],['કાઢી નાખો','kadhi nakho'],['કાઢી નાખ','kadhi nakho'],['હટાવો','kadhi nakho'],['हटाओ','kadhi nakho'],['हटा दो','kadhi nakho'],['निकाल दो','kadhi nakho'],['બંને બાજુ','banne baju'],['બન્ને બાજુ','banne baju'],['બંને તરફ','banne baju'],['दोनों तरफ','banne baju'],['दोनों साइड','banne baju'],['એક બાજુ','ek baju'],['એક તરફ','ek baju'],['एक तरफ','ek baju'],['एक साइड','ek baju'],['લંબાઈ','lambai'],['લંબાઇ','lambai'],['लंबाई','lambai'],['નંગ','nang'],['नग','nang'],['સાઇઝ','size'],['સાઈઝ','size'],['साइज','size'],['साईज','size'],['બધા','badha'],['બધી','badha'],['બધું','badha'],['सब','badha'],['सभी','badha'],['ડબલ','double'],['डबल','double'],['સિંગલ','single'],['सिंगल','single'],['ફૂટ','ft'],['फुट','ft'],['फीट','ft'],['મીટર','mtr'],['मीटर','mtr'],['મિલિમીટર','mm'],['મીમી','mm'],['रेट','rate'],['રેટ','rate'],['ભાવ','rate'],['भाव','rate'],['दाम','rate'],['કિંમત','rate'],['કિમત','rate'],['छेल्ली','chhelli'],['છેલ્લી','chhelli'],['છેલ્લું','chhelli'],['छेला','chhelli'],['आखिरी','chhelli'],['આઇટમ','item'],['આઈટમ','item'],['आइटम','item'],['ટ્રાન્સપોર્ટ','transport'],['ભાડું','transport'],['ट्रांसपोर्ट','transport'],['ડિસ્કાઉન્ટ','discount'],['ડિસ્કાઉંટ','discount'],['છૂટ','discount'],['डिस्काउंट','discount'],['छूट','discount'],['ઉમેરો','add'],['ઉમેર','add'],['जोड़ो','add'],['जोड़','add'],['નવું','navo'],['નવો','navo'],['नया','navo'],['કોપી','copy'],['कॉपी','copy'],['માં','ma'],['નું','nu'],['ની','ni'],['ના','na'],['में','ma'],['का','nu'],['की','ni'],['ટેગ','tag'],['टैग','tag'],['બ્રેડિંગ','braid'],['ब्रेडिंग','braid'],['જાળી','braid'],['ક્લાસ','class'],['क्लास','class'],['ફ્લેંજ','flange'],['ફ્લેન્જ','flange']];
const CMD_ORD={'pehla':1,'pehli':1,'pahela':1,'pahelu':1,'pehelu':1,'first':1,'1st':1,'pela':1,'pelu':1,'pelli':1,'bijo':2,'biji':2,'bija':2,'bijum':2,'beej':2,'dusra':2,'dusri':2,'second':2,'2nd':2,'trijo':3,'trija':3,'triji':3,'tisra':3,'tisri':3,'third':3,'3rd':3,'chotho':4,'chothi':4,'chautha':4,'chauthi':4,'fourth':4,'4th':4,'panchmo':5,'panchmi':5,'pachmi':5,'fifth':5,'5th':5};
function cmdNorm(line){
  let cut=line.search(/\b(?:tags?|desc|description|naam)\b\s*[:=\-]/i);let head=cut>=0?line.slice(0,cut):line,tail=cut>=0?line.slice(cut):'';
  const dg='૦૧૨૩૪૫૬૭૮૯',dv='०१२३४५६७८९';
  head=head.replace(/[૦-૯०-९]/g,c=>String(dg.includes(c)?dg.indexOf(c):dv.indexOf(c)));
  CMD_SCRIPT.forEach(([a,b])=>{head=head.split(a).join(' '+b+' ')});
  head=head.replace(/[઀-૿ऀ-ॿ]+/g,' ');
  let l=' '+head.toLowerCase()+' ';
  /* spelling variants */
  l=l.replace(/\b(?:fut|phut|foot|feet|feeto|fit|futt)\b/g,'ft').replace(/\b(?:mitar|meetar|metar|mtrs|mtr\.?|meters?|metres?)\b/g,'mtr').replace(/\b(?:milimeter|millimeter|millimeters|milimetre)\b/g,'mm')
   .replace(/\b(?:nag|nang|nango|numbers?|pieces?|piece|pc|adad)\b/g,'nos').replace(/\b(?:sab|sabhi|sagla|saghla|bdha|badhi|badhu|badhaa)\b/g,'badha')
   .replace(/\b(?:dabal|dubble|doubl|dbl)\b/g,'double').replace(/\b(?:sing[ae]l|sinle)\b/g,'single').replace(/\b(?:braiding|braids)\b/g,'braid')
   .replace(/\b(?:lambai|lambaai|lambo|lambi|lambu|lamba|lenght|lenth|length)\b/g,'length').replace(/\b(?:saiz|saaiz|sise|sijh|mapa|map)\b/g,'size')
   .replace(/\b(?:kimat|kimmat|kimt|kimmt|bhaav|bhav|dam|daam|price|rate)\b/g,'rate').replace(/\b(?:bhadu|bhada|bhadun|freight|cartage|transportation)\b/g,'transport').replace(/\b(?:chhut|chut|chhoot|disc|discnt)\b/g,'discount')
   .replace(/\b(?:dono|donon|dono\s*taraf|dono\s*side|be|bane|banne|banney|bey)\s+(?:taraf|side|baju|bau|bazu|tarf)\b/g,'both side').replace(/\b(?:ek|ak|1)\s+(?:taraf|baju|bazu|bau|tarf)\b/g,'ek baju')
   .replace(/\b(?:kadhi\s*nakh\w*|kadhi\s*nako|kadhi\s*do|kadh\s*do|kadho|hatao|hata\s*do|hatado|hatavo|hataavo|rem|rmv|cancel|bad\s*kar\w*)\b/g,'remove').replace(/\b(?:nakal|replica)\b/g,'copy').replace(/\b(?:chhelli|chelli|chhello|chello|chhella|aakhri|akhri|akhiri|last)\b/g,'last')
   .replace(/\b(?:aitam|itam|aaitam|itm)\b/g,'item').replace(/\b(?:vadhavo|umero)\b/g,'add');
  const OK=Object.keys(CMD_ORD).join('|');
  l=l.replace(/\b(\d+)\s*(?:st|nd|rd|th)\s+item\b/g,'item $1').replace(/\bitem\s+(?:no\.?|number|nang)\s*(\d+)/g,'item $1');
  l=l.replace(new RegExp('\\bitem\\s+('+OK+')\\b','g'),(m,w)=>'item '+CMD_ORD[w]).replace(new RegExp('\\b('+OK+')\\b(?:\\s+item\\b)?','g'),(m,w)=>'item '+CMD_ORD[w]);
  l=l.replace(/\b(\d+)\s+item\b/g,'item $1');
  return l.replace(/\s+/g,' ').trim()+(tail?' '+tail:'');
}
const CMD_FILL=new Set('kar karo kari karje karvu do dyo dijiye apo aapo api rakho rakhjo muko mukjo mukho change badlo badal badlavo set please plz to ne ni nu ma na no ke thi je che chhe hai hy hoy joie joiye aa a e ek ma size item nos the and of for is in on at it hu tame mare mane'.split(' '));
function cmdOps(line){ /* returns {ops, rest} read from one instruction (without the item target) */
  const o=line,l=line.toLowerCase().replace(/[“”]/g,'"').replace(/[‘’]/g,"'");
  const ops={};let r=' '+l+' ',m;
  const take=(re,fn)=>{const mm=r.match(re);if(mm){fn(mm);r=r.replace(mm[0],' ');return true}return false};
  take(/\btags?\s*[:=\-]?\s*([^;\n]+)$/,mm=>{const i=o.toLowerCase().search(/\btags?\b/);ops.tags=o.slice(i).replace(/^\s*tags?\s*[:=\-]?\s*/i,'').trim()});
  take(/\bspec\s*[:=\-]?\s*([a-z0-9\-]+)/,mm=>{ops.spec=mm[1].toUpperCase()});
  take(/\b(?:desc|description|naam)\s*[:=\-]\s*([^;\n]+)$/,mm=>{const i=o.toLowerCase().search(/\b(?:desc|description|naam)\b/);ops.desc=o.slice(i).replace(/^\s*\w+\s*[:=\-]\s*/,'').trim()});
  take(/\b(?:rate|price|bhav|kimmat|override)\s*[:=\-]?\s*(auto|\d+(?:\.\d+)?)/,mm=>{ops.rate=mm[1]==='auto'?'':mm[1]});
  take(/\bwp\s*[:=\-]?\s*(\d+)/,mm=>{ops.wp=mm[1]});
  take(/\b(?:qty|quantity|nos|nang|pcs)\s*[:=\-]?\s*(\d+)\b/,mm=>{ops.qty=+mm[1]})||take(/\b(\d+)\s*(?:nos?|pcs?|nang|pieces?)\b/,mm=>{ops.qty=+mm[1]});
  /* length: with or without unit */
  if(!take(/\b(?:length|len|lambai|oal|long)\s*[:=\-]?\s*(\d+(?:\.\d+)?)\s*(mtrs?|meters?|metres?|mt|m|mm|ft|feet|foot|inch|in)?\b/,mm=>{ops.len=parseFloat(mm[1]);ops.lu=cmdUnit(mm[2])}))
    take(/\b(\d+(?:\.\d+)?)\s*(mtrs?|meters?|metres?|mt|mm|ft|feet|foot)\b/,mm=>{ops.len=parseFloat(mm[1]);ops.lu=cmdUnit(mm[2])});
  if(!take(/\b(?:size|dn)\s*[:=\-]?\s*(\d{2,3})\b/,mm=>{ops.dn=+mm[1]}))
    if(!take(/\b(\d{2,3})\s*(?:nb|dn)\b/,mm=>{ops.dn=+mm[1]}))
      take(/\b(?:size\s*)?(\d+(?:\.\d+\/\d+|[ -]\d\/\d|\/\d+|\.\d+)?)\s*(?:"|''|inch(?:es)?\b)/,mm=>{ops.inch=mm[1].replace(/\s+/,' ')});
  take(/\btable\s*-?\s*([defh])\b/,mm=>{ops.cls=mm[1].toUpperCase()});
  take(/(?:#|\bclass|\bcl\.?)\s*(150|300)\b|\b(150|300)\s*#/,mm=>{ops.cls=+(mm[1]||mm[2])});
  if(take(/\b(?:bsp|female\s*thread(?:ed)?)\b/,()=>{ops.bsp=true}))take(/\b(?:ms|mild\s*steel)\b/,()=>{ops.bm='MS'});
  take(/\b(?:one|1)\s*side\b|\bek\s*baju\b/,()=>{ops.ends='one'});
  take(/\b(?:both|banne)\s*(?:side|baju)\b/,()=>{ops.ends='both'});
  take(/\b(party|customer)\s*(supply|supplies|flanges?)|flange\s*(party|customer)\s*(ni|nu|supply)/,()=>{ops.psup=true});
  take(/\bms\s*flanges?\b/,()=>{ops.fmat='MS'});
  if(take(/\b316l?\b/,()=>{ops.moc='SS316'}))0;else take(/\b304l?\b/,()=>{ops.moc='SS304'});
  if(!take(/\b(?:double|dwb)\b/,()=>{ops.braid='Double'}))take(/\b(?:single|swb)\b/,()=>{ops.braid='Single'});
  take(/\b(?:lining\s+only|ptfe\s+only|only\s+(?:ptfe|lining)|flaring\s+only)\b/,()=>{ops.lined=true;ops.lonly=true});
  if(!take(/\b(?:plain|unlined|without\s+ptfe|no\s+ptfe)\b/,()=>{ops.lined=false}))take(/\b(?:ptfe|lined|lining)\b/,()=>{ops.lined=true});
  take(/\b(r1|r2|r5|r6|r4|4sp|4sh)\b/,mm=>{ops.series=mm[1].toUpperCase().replace(/^4S[PH]$/,'4SP/4SH')});
  if(!Object.keys(ops).length&&(m=r.match(/^\s*(?:\w+\s+)?(\d+)\s*(?:nos)?\s*$/))&&!/\b(?:rate|size|length|tag)\b/.test(r))ops.qty=+m[1];
  return{ops,rest:r};
}
function cmdTargets(l,n){ /* returns {idx:[...], rest, note} */
  let r=' '+l+' ',m,idx=null,note='';
  if((m=r.match(/\b(?:badha|bdha|saghla|sagla|all|every)\b/))){idx=[...Array(n).keys()];r=r.replace(m[0],' ')}
  else if((m=r.match(/\b(?:item|items|sr|no\.?|number)\s*(\d+(?:\s*(?:,|and|&|ane|to|-)\s*\d+)*)/))){
    const parts=m[1].split(/\s*(?:,|and|&|ane)\s*/);idx=[];
    parts.forEach(p=>{const rg=p.match(/^(\d+)\s*(?:to|-)\s*(\d+)$/);if(rg){for(let k=+rg[1];k<=+rg[2];k++)idx.push(k-1)}else idx.push(parseInt(p,10)-1)});
    r=r.replace(m[0],' ');
  }else if((m=r.match(/^\s*(\d+)\s*(?:ma|nu|ni|na|no|number)\b/))){idx=[parseInt(m[1],10)-1];r=r.replace(m[0],' ')}
  else if((m=r.match(/\b(?:last|chhelli|chelli|chhello|chello)\b/))){idx=[n-1];r=r.replace(m[0],' ')}
  if(!idx){if(n===1)idx=[0];else{idx=[n-1];note='No item number given, so I used the last item ('+n+').'}}
  return{idx:idx.filter(i=>i>=0&&i<n),rest:r,note,bad:idx.filter(i=>!(i>=0&&i<n)).map(i=>i+1)};
}
function cmdApply(text){
  const log=[],lines=text.split(/\n|;|,(?=\s*(?:(?:transport|discount|sez|lut|igst|cgst|sgst|trader|end user|customer|party|e-?mail|address|gst(?:in)?\s*(?:no|number)|terms|payment|delivery|validity|ref(?:erence)?)\b|rate\s*\d+(?:\.\d+)?\s*%|\d+(?:\.\d+)?\s*%\s*(?:rate|vadhar|increase)))/i).map(x=>x.trim()).filter(Boolean);
  if(!lines.length)return['Type an instruction first.'];
  _cmdSnap=JSON.stringify(Q);
  const removeIdx=new Set();
  lines.forEach(rawLine=>{
    const line=cmdNorm(rawLine);const low=line.toLowerCase();let m;
    /* whole quotation instructions */
    if((m=rawLine.match(/^\s*(?:customer|party|name|naam)\s*[:=\-]?\s*(.+)$/i))&&!/\b(?:item|size|qty)\b/i.test(line)){Q.name=m[1].trim();fillForm();log.push('Customer name: '+Q.name);return}
    if((m=low.match(/\btransport\s*(?:free|nathi|nil|zero|0)\b/))){Q.trans=0;fillForm();log.push('Transportation: none');return}
    if((m=rawLine.match(/^\s*(?:e-?mail|mail|email\s*id)\s*[:=\-]?\s*([\w.+-]+@[\w.-]+\.[a-z]{2,})/i))){Q.email=m[1].toLowerCase();fillForm();log.push('Customer email: '+Q.email);return}
    if((m=rawLine.match(/^\s*(?:address|addr|pata|સરનામું)\s*[:=\-]?\s*(.+)$/i))){Q.addr=m[1].trim();fillForm();log.push('Customer address set');return}
    if((m=rawLine.match(/^\s*gst(?:in)?\s*(?:no\.?|number)?\s*[:=\-]?\s*([0-9A-Za-z]{15})\s*$/i))){Q.gst=m[1].toUpperCase();fillForm();log.push('Customer GSTIN: '+Q.gst);return}
    if((m=rawLine.match(/^\s*(?:ref(?:erence)?|inquiry\s*ref|subject)\s*[:=\-]?\s*(.+)$/i))){Q.ref=m[1].trim();fillForm();log.push('Reference: '+Q.ref);return}
    if((m=rawLine.match(/^\s*(?:terms|payment(?:\s*terms?)?|delivery|validity)\s*[:=\-]\s*(.+)$/i))){Q.terms=(Q.terms?Q.terms+'\n':'')+rawLine.trim();fillForm();log.push('Added to terms: '+rawLine.trim());return}
    if(((m=low.match(/\b(?:rate\s*(?:increase|inc|vadhar\w*|up)|increase|vadhar\w*|inc)\s*(?:rate)?\s*[:=\-]?\s*(\d+(?:\.\d+)?)\s*%?/))||(m=low.match(/(\d+(?:\.\d+)?)\s*%\s*(?:rate\s*)?(?:vadhar\w*|increase|inc|extra)/)))&&!/\bitem\b|\bbadha\b/.test(low)){Q.inc=parseFloat(m[1]);fillForm();log.push('Rate increase: '+Q.inc+'%');return}
    if((m=low.match(/\btransport(?:ation)?\s*[:=\-]?\s*(\d+(?:\.\d+)?)/))){Q.trans=parseFloat(m[1]);fillForm();log.push('Transportation: Rs '+Q.trans);return}
    if((m=low.match(/\bdiscount\s*[:=\-]?\s*(\d+(?:\.\d+)?)/))){Q.disc=parseFloat(m[1]);fillForm();log.push('Discount: '+Q.disc+'%');return}
    if(/^\s*(?:sez|lut)\b/.test(low)){Q.gstMode='sez';fillForm();log.push('GST type: SEZ (GST exempt, under LUT)');return}
    if(/^\s*igst\b/.test(low)){Q.gstMode='i';fillForm();log.push('GST type: IGST');return}
    if(/^\s*(?:cgst|sgst|cgst\s*\+\s*sgst)\b/.test(low)){Q.gstMode='cs';fillForm();log.push('GST type: CGST + SGST');return}
    if(/^\s*(?:end\s*user|trader)\b/.test(low)){Q.type=/end\s*user/.test(low)?'End User':'Trader';fillForm();log.push('Client type: '+Q.type);return}
    if((m=rawLine.match(/^\s*(?:add|navo|nava|ek\s*vadhu|vadhavo)\s+(.+)$/i))){if(!Q.type){reqCheck(['cType']);log.push('Select Client type (Trader / End user) first');return}
    const r=parseInquiry(m[1]);if(r.items.length){const blank=!Q.items.length;Q.items=Q.items.concat(r.items);log.push('Added '+r.items.length+' item(s): '+r.items.map(i=>itemSummary(i)).join(' ; '))}else log.push('Could not add: need a size and a length. Example: add 50nb 3m 5 nos');return}
    const T=cmdTargets(low,Q.items.length);
    if(!Q.items.length){log.push('There are no items yet.');return}
    if(T.bad.length)log.push('No item number '+T.bad.join(', ')+'.');
    if(T.note)log.push(T.note);
    /* remove / copy */
    if(/\b(?:remove|delete|del|kadhi\s*nakh\w*|kadho|hatavo|hataavo)\b/.test(T.rest)){T.idx.forEach(i=>removeIdx.add(i));log.push('Removed item '+T.idx.map(i=>i+1).join(', '));return}
    if(/\b(?:copy|duplicate|dup|nakal)\b/.test(T.rest)){T.idx.slice().reverse().forEach(i=>Q.items.splice(i+1,0,clone(Q.items[i])));log.push('Copied item '+T.idx.map(i=>i+1).join(', '));return}
    /* attributes: use the original text for tags/description */
    const {ops,rest:_rest}=cmdOps(line.replace(/\b(?:badha|bdha|saghla|sagla|all|every)\b/i,' ').replace(/\b(?:item|items|sr|no\.?|number)\s*\d+(?:\s*(?:,|and|&|ane|to|-)\s*\d+)*/i,' ').replace(/^\s*\d+\s*(?:ma|nu|ni|na|no)\b/i,' '));
    if(!Object.keys(ops).length){log.push('I did not understand: "'+rawLine.trim()+'" - try e.g. "item 2 size 50 length 3 mtr qty 5" (Gujarati/Hindi words also work).');return}
    const _ign=(_rest||'').split(/[^a-z]+/).filter(w=>w.length>2&&!CMD_FILL.has(w)&&!/^(?:badha|item|last|remove|copy|both|side|baju|mtr|ft|mm|inch|inches|braid|ptfe|lined|bsp|nos|length)$/.test(w));
    if(_ign.length)log.push('Note: could not use the word(s): '+_ign.join(', '));
    T.idx.forEach(i=>{const it=Q.items[i];if(!it)return;const ch=[];
      const isH=it.kind==='hose',isY=it.kind==='hyd',isO=it.kind==='other',isU=it.kind==='uhm';
      if(ops.qty!=null){it.qty=ops.qty;ch.push('qty '+ops.qty)}
      if(ops.len!=null&&(isH||isY||isU)){const u=ops.lu||luOf(it);it.lu=u;it.len=ops.len*LUF[u];ch.push('length '+fmtLen(it))}
      if(ops.dn!=null&&isH){if(DNS.includes(ops.dn)){it.dn=ops.dn;ch.push('size DN'+ops.dn)}else ch.push('size '+ops.dn+' is not in the list')}
      if(ops.inch!=null){if(isH){const d=INCH_DN[ops.inch];if(d){it.dn=d;ch.push('size DN'+d+' ('+ops.inch+'")')}else ch.push('size '+ops.inch+'" not available')}
        else if(isY){const s=hyNormSize(ops.inch);if(HY_SZ.includes(s)){it.hs=s+'"';ch.push('hose size '+s+'"')}}}
      if(ops.series&&isY){const HT=hyTables().HT;const row=HT.find(r=>r[0].includes(ops.series)&&(!it.hs||r[1]===it.hs))||HT.find(r=>r[0].includes(ops.series));if(row){it.ht=row[0];if(!it.hs)it.hs=row[1];ch.push('hose '+row[0])}}
      if(isY&&(ops.series||ops.inch!=null)){hySync(it)}
      if(ops.psup&&isH){it.p1=it.p2=true;delete it.psup;ch.push('party flange')}
      if(ops.fmat&&isH){it.fmat=ops.fmat;ch.push('MS flange')}
      if(ops.moc&&isH){it.moc=ops.moc;ch.push(mocLabel(ops.moc))}
      if(ops.moc&&isU){it.fm=ops.moc;ch.push('fittings '+ops.moc)}
      if(ops.braid&&isH){it.braid=ops.braid;ch.push(ops.braid+' braid')}
      if(ops.lined!=null&&isH){it.lined=ops.lined;it.lonly=!!ops.lonly;ch.push(ops.lined?'PTFE lined':'plain hose')}
      if(ops.cls&&isH){it.cls=ops.cls;ch.push(typeof ops.cls==='string'?'Table '+ops.cls:'#'+ops.cls)}
      if(ops.ends&&isH&&!ops.bsp){it.ends=ops.ends;delete it.e1;delete it.e2;ch.push(ops.ends==='one'?'one side swivel + fixed flange':'both side swivel')}
      if(ops.bsp&&isH){const cur=endsOf(it);if(ops.ends==='one'){it.e1='bsp';it.e2=cur[1]==='bsp'?'sw':cur[1]}else{it.e1='bsp';it.e2='bsp'}it.ends='both';if(!it.bm)it.bm='SS304';ch.push(ops.ends==='one'?'one side BSP female':'both side BSP female')}
      if(ops.bm&&isH){it.bm=ops.bm;ch.push('BSP set MS')}
      if(ops.tags!=null&&isH){it.tags=ops.tags;ch.push('tag '+ops.tags)}
      if(ops.spec!=null&&isH){it.spec=ops.spec;ch.push('spec '+ops.spec)}
      if(ops.wp!=null&&isY){it.wp=ops.wp;ch.push('WP '+ops.wp+' bar')}
      if(ops.desc!=null&&(isO||isY)){it.desc=ops.desc;ch.push('description')}
      if(ops.rate!=null){if(isH){it.override=ops.rate;ch.push(ops.rate===''?'rate auto':'rate override Rs '+ops.rate)}else{it.rate=ops.rate;ch.push(ops.rate===''?'rate auto':'rate Rs '+ops.rate)}}
      delete it.chk;
      log.push('Item '+(i+1)+': '+(ch.length?ch.join(', '):'nothing to change for this item type'));
    });
  });
  if(removeIdx.size)Q.items=Q.items.filter((_,i)=>!removeIdx.has(i));
  renderItems();renderSummary();draftSave();
  return log;
}

/* Optional online AI reader (Google Gemini free tier). The key is typed once on the device ("ai key: ....") and never stored in the repo.
   The AI only translates the instruction into the plain commands the normal reader already knows; the app then applies them. */
function cmdAiKey(){let k='';try{k=localStorage.getItem('ghq_aikey')||''}catch(e){}return (k||(typeof CFG!=='undefined'&&CFG.set&&CFG.set.aiKey)||'').trim()}
function cmdAiOn(){let off='';try{off=localStorage.getItem('ghq_aioff')||''}catch(e){}return !!cmdAiKey()&&!off&&navigator.onLine!==false}
async function geminiAsk(prompt,maxTok){
  const model=(CFG.set&&CFG.set.aiModel)||'gemini-flash-latest';
  const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),20000);
  let r;try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(cmdAiKey()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}],generationConfig:{temperature:0,maxOutputTokens:maxTok||300}}),signal:ctl.signal})}finally{clearTimeout(to)}
  if(!r.ok)throw new Error('AI error '+r.status);
  const j=await r.json();const out=(((j.candidates||[])[0]||{}).content||{parts:[]}).parts.map(p=>p.text||'').join('').replace(/```[a-z]*/gi,'').trim();
  if(!out)throw new Error('empty answer');
  return out;
}
async function imgToB64(f,maxPx){
  const url=URL.createObjectURL(f);
  try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('image'));i.src=url});
    const k=Math.min(1,maxPx/Math.max(img.naturalWidth,img.naturalHeight));const cv=document.createElement('canvas');cv.width=Math.round(img.naturalWidth*k);cv.height=Math.round(img.naturalHeight*k);
    cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);return cv.toDataURL('image/jpeg',.85).split(',')[1]}
  finally{URL.revokeObjectURL(url)}
}
async function geminiCardRead(f){
  const model=(CFG.set&&CFG.set.aiModel)||'gemini-flash-latest';
  const b64=await imgToB64(f,1800);
  const prompt='This photo is a business visiting card or a GST registration certificate (it may be rotated or upside down). Read all printed text carefully. Return ONLY one JSON object with keys: company (business name exactly as printed, in normal capitalisation), person (contact person name or ""), phones (array of phone/mobile numbers as printed), emails (array), website, address (full postal address as ONE line), gstin (15 character GSTIN exactly as printed, else ""). Use "" or [] when something is not printed. Do not guess or invent anything.';
  const ctl=new AbortController();const to=setTimeout(()=>ctl.abort(),30000);
  let r;try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+model+':generateContent?key='+encodeURIComponent(cmdAiKey()),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:'image/jpeg',data:b64}}]}],generationConfig:{temperature:0,maxOutputTokens:900,responseMimeType:'application/json'}}),signal:ctl.signal})}finally{clearTimeout(to)}
  if(!r.ok)throw new Error('AI error '+r.status);
  const j=await r.json();const out=(((j.candidates||[])[0]||{}).content||{parts:[]}).parts.map(p=>p.text||'').join('').replace(/```[a-z]*/gi,'').trim();
  const o=JSON.parse(out);if(!o||typeof o!=='object')throw new Error('bad answer');return o;
}
let _inqAi=null;
/* AI pass for the inquiry box: rewrites a messy inquiry (any language, OCR text) into one clean line per item that the normal reader understands */
async function inqAiPrep(){
  const src=($('inqText')||{}).value||'';_inqAi=null;
  if(!src.trim()||!cmdAiOn())return;
  const prompt='You clean up a customer inquiry for flexible hoses (text may be English, Gujarati, Hindi or Hinglish, or messy OCR text from a photo or PDF) and rewrite it as ONE LINE PER HOSE ITEM. Output only the lines.\n'+
   'Line format for SS corrugated hose: <size> SS corrugated hose <length> <mtr|mm|ft|inch> <qty> nos, then optional words: SS316 (default SS304), double braid, PTFE lined, class 300 (default 150), "BSP both side" or "BSP one side flange", tags: <tag nos>.\n'+
   'Line format for hydraulic hose: <size>" <R1|R2|R6|4SP|4SH> hydraulic hose <length> mtr <qty> nos, then optional fitting words such as BSP, JIC, SS304 BSP R2.\n'+
   'Use the size as the customer wrote it (inch like 2" or 1/2", or DN/NB like 50NB). Keep every number exactly as given and in the unit given. Never invent a size, length or quantity; if the quantity is missing leave it out. Skip lines that are not hose items (address, greetings, terms). If an item is neither, copy it as one plain line. Do not explain.\n\nInquiry:\n'+src.slice(0,6000);
  try{const out=await geminiAsk(prompt,1200);const lines=out.split('\n').map(x=>x.replace(/^\s*(?:[-*]|\d{1,2}[.)])\s+/,'').trim()).filter(Boolean).slice(0,60);if(lines.length)_inqAi={src,out:lines.join('\n')}}catch(e){_inqAi=null;window._inqAiErr=e.message||String(e)}
}
async function cmdAi(text){
  const model=(CFG.set&&CFG.set.aiModel)||'gemini-flash-latest';
  const items=Q.items.map((it,i)=>(i+1)+'. '+itemSummary(it)).join('\n')||'(no items yet)';
  const prompt='You convert a user\'s instruction (English, Gujarati, Hindi or Hinglish) for a hose quotation app into plain English commands, one per line, and output ONLY those lines.\n'+
   'Allowed command forms (item numbers are 1-based; use "badha" for all items):\n'+
   'item N size 50 | item N size 2" | item N length 3 mtr (units mtr, mm, ft, in) | item N qty 5 | item N 316 or 304 | item N double or single | item N ptfe or plain | item N class 150 or 300 | item N bsp both side / bsp one side | item N rate 1200 (rate auto to reset) | item N tag A1,A2 | item N wp 100 | item N spec NAME | item N remove | item N copy | add <inquiry text for a new item> | customer NAME | transport 500 | discount 5 | igst | cgst | trader | end user.\n'+
   'Replace "item N" with "badha" to change every item. If the user gives no item number and there are several items, use the last item. Never invent values. Do not explain.\n\nCurrent items:\n'+items+'\n\nInstruction:\n'+text;
  const out=await geminiAsk(prompt,300);
  return out.split('\n').map(x=>x.replace(/^\s*[-*\d.]+\s+(?=item|badha|add|customer|transport|discount)/i,'').trim()).filter(Boolean).slice(0,12).join('\n');
}
/* a pasted inquiry (list of hoses) typed into the instruction box is read exactly like the Inquiry box */
function cmdLooksInquiry(text){
  const rows=text.split(/\n/).map(x=>cmdNorm(x)).filter(Boolean);if(!rows.length)return false;
  if(rows.some(x=>/^\s*(?:items?\b|badha\b|remove\b|copy\b|add\b|navo\b|customer\b|party\b|transport\b|discount\b|sez\b|lut\b|igst\b|cgst\b|sgst\b|trader\b|end user\b|e-?mail\b|address\b|gst|terms\b|payment\b|delivery\b|validity\b|ref|rate\b|\d+\s*(?:ma|nu|ni)\b|last\b|tags?\b|\d+(?:\.\d+)?\s*%)/i.test(x)))return false;
  if(!(rows.length>=2||!Q.items.length||/hose|pipe|corrugat|bsp/i.test(text)))return false;
  let r;try{r=parseInquiry(text)}catch(e){return false}
  return r.items.length>0;
}
function cmdInit(){
  $('btnCmd').onclick=async()=>{
    const txt=$('cmdText').value,msg=$('cmdMsg');let log=null,pre='';
    if(txt.trim()&&cmdLooksInquiry(txt)){
      _cmdSnap=JSON.stringify(Q);msg.textContent='This looks like an inquiry, reading it like the Inquiry box...';
      $('inqText').value=txt;await inqAiPrep();const rr=runInquiry(false);
      msg.innerHTML='<div><b>Read as an inquiry:</b> '+rr.items.length+' item(s) added.</div>'+(rr.bad&&rr.bad.length?'<div>Could not read '+rr.bad.length+' line(s).</div>':'');
      if(rr.items.length)$('cmdText').value='';$('btnCmdUndo').classList.toggle('hide',!_cmdSnap);return}
    const mg=txt.match(/^\s*gst\s*key\s*[:=\-]?\s*(\S+)\s*$/i);
    if(mg){try{localStorage.setItem('ghq_gstkey',mg[1])}catch(e){}$('cmdText').value='';msg.textContent='GST lookup key saved on this device. Now use "Fetch party from GSTIN".';return}
    const mk=txt.match(/^\s*ai\s*key\s*[:=\-]?\s*(\S+)\s*$/i);
    if(mk){try{localStorage.setItem('ghq_aikey',mk[1])}catch(e){}$('cmdText').value='';msg.textContent='AI key saved on this device. Now instructions are read by AI when internet is on (offline: normal reader).';return}
    if(/^\s*ai\s*(off|on)\s*$/i.test(txt)){try{localStorage.setItem('ghq_aioff',/off/i.test(txt)?'1':'')}catch(e){}$('cmdText').value='';msg.textContent=/off/i.test(txt)?'AI reading off.':'AI reading on.';return}
    if(cmdAiOn()&&txt.trim()){
      msg.textContent='AI is reading your instruction...';$('btnCmd').disabled=true;
      try{const cmds=await cmdAi(txt);if(cmds){pre='AI understood: '+cmds.split('\n').join(' ; ');log=cmdApply(cmds)}}catch(e){pre='AI not available ('+(e.message||e)+'), used the normal reader.'}
      $('btnCmd').disabled=false;
    }
    if(!log)log=cmdApply(txt);
    if(pre)log=[pre].concat(log);
    msg.innerHTML=log.map(x=>'<div>'+esc(x)+'</div>').join('');
    if(log.length&&!/^(Type|I did not|There are)/.test(log[log.length>1&&pre?1:0]))$('cmdText').value='';
    $('btnCmdUndo').classList.toggle('hide',!_cmdSnap)};
  $('btnCmdUndo').onclick=()=>{if(!_cmdSnap)return;Q=JSON.parse(_cmdSnap);_cmdSnap=null;fillForm();renderItems();renderSummary();draftSave();$('cmdMsg').textContent='Last instruction undone.';$('btnCmdUndo').classList.add('hide')};
  $('btnCmdHelp').onclick=()=>$('cmdHelp').classList.toggle('hide');
  $('btnColAll').onclick=()=>{const any=Q.items.some(i=>!i.col);Q.items.forEach(i=>{i.col=any});renderItems();$('btnColAll').textContent=any?'Expand all':'Collapse all'};
}
