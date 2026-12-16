/* flcalc.js — plate flange weight and cost from plate rate per kg (shared with the Flange Rate app, same storage key flrate1) */
var FLC=(function(){
const NPS={'1/2"':21.3,'3/4"':26.7,'1"':33.4,'1¼"':42.2,'1½"':48.3,'2"':60.3,'2½"':73,'3"':88.9,'4"':114.3,'5"':141.3,'6"':168.3,'8"':219.1,'10"':273,'12"':323.8,'14"':355.6,'16"':406.4,'18"':457,'20"':508,'24"':610};
const HOLE={12:14,16:18,20:22,22:24,24:26};
const ansi=a=>a.map(([sz,od,pcd,n,h,t])=>({sz,pipe:NPS[sz],od,pcd,n,h,t}));
const BSZ=['1/2"','3/4"','1"','1¼"','1½"','2"','2½"','3"','4"','5"','6"','8"','10"','12"'];
const DN=[15,20,25,32,40,50,65,80,100,125,150,200,250,300];
const ENP={15:21.3,20:26.9,25:33.7,32:42.4,40:48.3,50:60.3,65:76.1,80:88.9,100:114.3,125:139.7,150:168.3,200:219.1,250:273,300:323.9};
const bs=(od,pcd,n,b,t)=>BSZ.map((sz,i)=>({sz,pipe:NPS[sz],od:od[i],pcd:pcd[i],n:n[i],h:HOLE[b[i]],t:t[i]}));
const pn=(od,pcd,n,b,t)=>DN.map((d,i)=>({sz:'DN'+d+' · '+BSZ[i],pipe:ENP[d],od:od[i],pcd:pcd[i],n:n[i],h:HOLE[b[i]],t:t[i]}));
const dOD=[95,102,114,121,133,152,165,184,216,254,279,337,406,457],dPCD=[67,73,83,87,98,114,127,146,178,210,235,292,356,406];
const fOD=[95,102,121,133,140,165,184,203,229,279,305,368,432,489],fPCD=[67,73,87,98,105,127,145,165,191,235,260,324,381,438],fN=[4,4,4,4,4,4,8,8,8,8,12,12,12,16];
const pOD=[95,105,115,140,150,165,185,200,220,250,285,340],pPCD=[65,75,85,100,110,125,145,160,180,210,240,295];
const D={
a150:{name:'ANSI #150',rows:ansi([['1/2"',90,60.3,4,15.7,9.6],['3/4"',100,69.9,4,15.7,11.2],['1"',110,79.4,4,15.7,12.7],['1¼"',115,88.9,4,15.7,14.3],['1½"',125,98.4,4,15.7,15.9],['2"',150,120.7,4,19.1,17.5],['2½"',180,139.7,4,19.1,20.7],['3"',190,152.4,4,19.1,22.3],['4"',230,190.5,8,19.1,22.3],['5"',255,215.9,8,22.4,22.3],['6"',280,241.3,8,22.4,23.9],['8"',345,298.5,8,22.4,27],['10"',405,362,12,25.4,28.6],['12"',485,431.8,12,25.4,30.2],['14"',535,476.3,12,28.4,33.4],['16"',595,539.8,16,28.4,35],['18"',635,577.9,16,31.8,38.1],['20"',700,635,20,31.8,41.3],['24"',815,749.3,20,35.1,46.1]])},
a300:{name:'ANSI #300',rows:ansi([['1/2"',95,66.7,4,15.7,12.7],['3/4"',115,82.6,4,19.1,14.3],['1"',125,88.9,4,19.1,15.9],['1¼"',135,98.4,4,19.1,17.5],['1½"',155,114.3,4,22.4,19.1],['2"',165,127,8,19.1,20.7],['2½"',190,149.2,8,22.4,23.9],['3"',210,168.3,8,22.4,27],['4"',255,200,8,22.4,30.2],['5"',280,235,8,22.4,33.4],['6"',320,269.9,12,22.4,35],['8"',380,330.2,12,25.4,39.7],['10"',445,387.4,16,28.4,46.1],['12"',520,450.8,16,31.8,49.3],['14"',585,514.4,20,31.8,52.4],['16"',650,571.5,20,35.1,55.6],['18"',710,628.6,24,35.1,58.8],['20"',775,685.8,24,35.1,62],['24"',915,812.8,24,41.1,68.3]])},
tD:{name:'Table D',rows:bs(dOD,dPCD,[4,4,4,4,4,4,4,4,4,8,8,8,8,12],[12,12,12,12,12,16,16,16,16,16,16,16,20,20],[5,5,5,6,6,8,8,10,10,13,13,13,16,20])},
tE:{name:'Table E',rows:bs(dOD,dPCD,[4,4,4,4,4,4,4,4,8,8,8,8,12,12],[12,12,12,12,12,16,16,16,16,16,20,20,20,22],[6,6,7,8,9,10,10,11,13,14,18,19,22,25])},
tF:{name:'Table F',rows:bs(fOD,fPCD,fN,[12,12,16,16,16,16,16,16,16,20,20,20,22,22],[10,10,10,13,13,16,16,16,19,22,22,25,29,32])},
tH:{name:'Table H',rows:bs([114,114,121,133,140,165,184,203,229,279,305,368,432,489],[83,83,87,98,105,127,145,165,191,235,260,324,381,438],fN,[16,16,16,16,16,16,16,16,16,20,20,20,22,22],[13,13,14,17,17.5,19,19,22,25,29,29,32,35,41])},
pn10:{name:'PN10',rows:pn([...pOD,395,445],[...pPCD,350,400],[4,4,4,4,4,4,4,8,8,8,8,8,12,12],[12,12,12,16,16,16,16,16,16,16,20,20,20,20],[14,16,16,18,18,20,20,20,22,22,24,24,26,26])},
pn16:{name:'PN16',rows:pn([...pOD,405,460],[...pPCD,355,410],[4,4,4,4,4,4,4,8,8,8,8,12,12,12],[12,12,12,16,16,16,16,16,16,16,20,20,24,24],[14,16,16,18,18,20,20,20,22,22,24,26,29,32])},
cu:{name:'Custom',rows:[]}
};

const I2DN={'1/2"':15,'3/4"':20,'1"':25,'1¼"':32,'1½"':40,'2"':50,'2½"':65,'3"':80,'4"':100,'5"':125,'6"':150,'8"':200,'10"':250,'12"':300,'14"':350,'16"':400,'18"':450,'20"':500,'24"':600};
Object.keys(D).forEach(k=>D[k].rows.forEach(r=>{r.dn=r.sz.startsWith('DN')?parseInt(r.sz.slice(2)):I2DN[r.sz];r.inch=r.sz.startsWith('DN')?r.sz.split(' · ')[1]:r.sz}));
delete D.cu;
const MAT={SS304:['ss304',7.93],SS316:['ss316',7.98],MS:['ms',7.85]};
const STDTXT={a150:'ASME B16.5 Class 150 Drilling',a300:'ASME B16.5 Class 300 Drilling',tD:'BS 10 Table D',tE:'BS 10 Table E',tF:'BS 10 Table F',tH:'BS 10 Table H',pn10:'EN 1092-1 PN10',pn16:'EN 1092-1 PN16'};
const num=v=>{const n=parseFloat(v);return isFinite(n)?n:0};
const DEF={r:{ss304:240,ss316:340,ms:70},sr:{ss304:'',ss316:'',ms:''},basis:'sq',allow:0,labKg:0,labPc:0};
function raw(){try{return JSON.parse(localStorage.getItem('flrate1')||'null')}catch(e){return null}}
function get(){const s=raw()||{};return Object.assign({},DEF,s,{r:Object.assign({},DEF.r,s.r||{}),sr:Object.assign({},DEF.sr,s.sr||{})})}
function ready(){const s=raw();return !!(s&&s.r)}
function put(ch){let s=raw()||JSON.parse(JSON.stringify(DEF));Object.assign(s,ch);s.ts=Date.now();try{localStorage.setItem('flrate1',JSON.stringify(s))}catch(e){}}
function hoseMode(){try{return localStorage.getItem('ghq_flsrc')||'plate'}catch(e){return'plate'}}
function setHoseMode(m){try{localStorage.setItem('ghq_flsrc',m);localStorage.setItem('ghq_flsrc_ts',String(Date.now()))}catch(e){}}
function stdOfCls(c){return c===150||c==='150'?'a150':c===300||c==='300'?'a300':/^[DEFH]$/.test(c)?'t'+c:null}
function rowIdx(std,dn){const S=D[std];return S?S.rows.findIndex(r=>r.dn===+dn):-1}
function dims(std,i,thk,blind){const r=D[std].rows[i];return{sz:r.sz,inch:r.inch,dn:r.dn,od:r.od,pcd:r.pcd,n:r.n,h:r.h,tStd:r.t,t:num(thk)>0?num(thk):r.t,id:blind?0:Math.round((r.pipe+1)*10)/10}}
/* cost per piece, no margin: raw weight x plate rate - scrap kg x scrap rate + labour */
function cost(std,i,mat,o){o=o||{};const S=get(),m=MAT[mat];if(!m||!D[std]||i<0||!D[std].rows[i])return{ok:false};
  const d=dims(std,i,o.thk,o.blind),a=num(S.allow),ob=d.od+2*a;
  const fin=Math.max(0,Math.PI/4*(d.od**2-d.id**2)-d.n*Math.PI/4*d.h**2);
  const A=S.basis==='sq'?ob*ob:S.basis==='ci'?Math.PI/4*ob*ob:fin;
  const gw=A*d.t*m[1]*1e-6,fw=fin*d.t*m[1]*1e-6,rate=num(S.r[m[0]]);
  if(!(rate>0))return{ok:false,d,gw,fw};
  const sc=S.basis!=='fi'?(gw-fw)*num(S.sr[m[0]]):0;
  const c=gw*rate+gw*num(S.labKg)+num(S.labPc)-sc;
  return{ok:true,cost:c,gw,fw,sc,d}}
return{D,MAT,STDTXT,get,put,ready,hoseMode,setHoseMode,stdOfCls,rowIdx,dims,cost};
})();
