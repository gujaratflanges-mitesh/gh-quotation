/* SS hose with BSP female swivel nut at BOTH ends: AutoCAD-style sheet area, PART-1 (hose + weld nipples, dimensioned) and ASSEMBLY (with the hex nuts).
   Built from the owner's reference drawing (collar, neck, braid ring with chamfer, hex nut over the neck, aligned dimensions, leaders).
   Sizes (mm), DN20 / G3/4 is the owner's own drawing: braid 27, ring 33, neck 24, collar 28 x 6, bore 14, neck 24 long, ring end 62 from the collar face, nut AF 36.
   Other sizes follow the same proportions. Returns an SVG fragment in sheet units (mm, A3). */
const BSPMAJ={8:13.157,10:16.662,15:20.955,20:26.441,25:33.249,32:41.910,40:47.803,50:59.614,65:75.184,80:87.884,100:113.03,150:163.83};
function bspDims(dn){
  const maj=BSPMAJ[dn]||26.441,pod=(typeof ASME!=='undefined'&&ASME.PIPEOD&&ASME.PIPEOD[dn])||26.7;
  const braid=Math.round(pod),ring=braid+6,neck=ring-9,k=Math.max(1,ring/33);
  const collar=Math.max(Math.round(maj+1.5),neck+3),ct=Math.round(6*k),nl=Math.round(24*k),cham=+(4.6*k).toFixed(1),tot=Math.round(62*k);
  const af=Math.round(maj*1.36),bore=Math.max(6,neck-10);
  return{dn,maj,braid,ring,neck,collar,ct,nl,cham,tot,af,ac:af*1.1547,bore,thread:'G '+((typeof ASME!=='undefined'&&ASME.NPS[dn])||'').replace('"','')};
}
/* values in the same order as the letters A..H used on the drawing */
function bspRow(dn){const D=bspDims(dn);return[D.collar,D.bore,D.neck,D.ring,D.braid,D.ct,D.ct+D.nl,D.tot]}
function bspCadSVG(g,o){
  const esc2=t=>String(t==null?'':t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const sizes=[...new Set(g.items.map(i=>i.dn))].sort((a,b)=>a-b),single=sizes.length===1,D=bspDims(sizes[sizes.length-1]);
  const S=Math.min(.8,26/D.ac),FF='Times New Roman, Liberation Serif, Times, serif',BK='#111',CL='#c00';
  const f=v=>(+v).toFixed(2);
  const ln=(x1,y1,x2,y2,w,c,d)=>'<line x1="'+f(x1)+'" y1="'+f(y1)+'" x2="'+f(x2)+'" y2="'+f(y2)+'" stroke="'+(c||BK)+'" stroke-width="'+(w||.18)+'"'+(d?' stroke-dasharray="'+d+'"':'')+'/>';
  const tx=(x,y,t,sz,anc,rot,wt)=>'<text x="'+f(x)+'" y="'+f(y)+'" font-family="'+FF+'" font-size="'+(sz||2.7)+'" text-anchor="'+(anc||'middle')+'"'+(wt?' font-weight="'+wt+'"':'')+(rot?' transform="rotate('+rot+' '+f(x)+' '+f(y)+')"':'')+' fill="'+BK+'">'+esc2(t)+'</text>';
  const arr=(x,y,ang)=>{const a=ang*Math.PI/180,L=2.3,W=.42,dx=Math.cos(a),dy=Math.sin(a),bx=x-L*dx,by=y-L*dy;return '<polygon points="'+f(x)+','+f(y)+' '+f(bx-W*dy)+','+f(by+W*dx)+' '+f(bx+W*dy)+','+f(by-W*dx)+'" fill="'+BK+'"/>'};
  const rect=(x,y,w,h,fill,sw)=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="'+(fill||'#fff')+'" stroke="'+BK+'" stroke-width="'+(sw||.35)+'" stroke-linejoin="round"/>';
  const poly=(pts,fill,sw)=>'<polygon points="'+pts.map(p=>f(p[0])+','+f(p[1])).join(' ')+'" fill="'+(fill||'#fff')+'" stroke="'+BK+'" stroke-width="'+(sw||.35)+'" stroke-linejoin="round"/>';
  /* dimension, horizontal line (measures along the axis); text above the line */
  const dimH=(y,xa,xb,txt)=>{const lo=Math.min(xa,xb),hi=Math.max(xa,xb),sm=hi-lo<9;let r='';
    if(!sm)r+=ln(lo,y,hi,y,.18)+arr(lo,y,180)+arr(hi,y,0)+tx((lo+hi)/2,y-.9,txt,2.7);
    else r+=ln(lo-4.5,y,hi+4.5,y,.18)+arr(lo,y,0)+arr(hi,y,180)+tx(hi+6,y+.9,txt,2.7,'start');return r};
  /* dimension, vertical line (measures across the axis); text rotated, left of the line */
  const dimV=(x,ya,yb,txt,inside,tdx)=>{const lo=Math.min(ya,yb),hi=Math.max(ya,yb);let r=ln(x,lo-(inside?0:0),x,hi,.18);
    r+=arr(x,lo,-90)+arr(x,hi,90);r+=tx(x+(tdx==null?-.9:tdx),(lo+hi)/2,txt,2.7,'middle',-90);return r};
  const L=(k,v)=>single?String(v):k;                     /* number on a single-size sheet, letter (A-H) when several sizes share it */
  const val=bspRow(D.dn),ix={A:0,B:1,C:2,D:3,E:4,F:5,G:6,H:7};
  const dv=(k,pre)=>(pre||'')+L(k,val[ix[k]]);
  const xL=50,xR=390,xm=(xL+xR)/2,yA=76,yB=98,sg0=1;
  const hl=(g.items.length===1&&typeof fmtLen==='function')?fmtLen(g.items[0]):'';
  let s='<g>';
  const sc=v=>v*S;
  /* one end: x0 = collar outer face, sg = +1 (left end) / -1 (right end) */
  const end=(x0,sg,yc,asm,dims)=>{
    const X=d=>x0+sg*d*S,rc=(d1,d2,h,fill,sw)=>rect(Math.min(X(d1),X(d2)),yc-h*S/2,Math.abs(d2-d1)*S,h*S,fill,sw);
    const nlE=D.ct+D.nl;let r='';
    /* braid is drawn by the caller; ring, chamfer, neck, collar */
    r+=rc(D.ct+D.nl+D.cham,D.tot,D.ring);
    r+=poly([[X(nlE),yc-D.neck*S/2],[X(nlE+D.cham),yc-D.ring*S/2],[X(nlE+D.cham),yc+D.ring*S/2],[X(nlE),yc+D.neck*S/2]]);
    r+=rc(D.ct,nlE,D.neck);
    {const rf=D.bore/2+(D.collar/2-D.bore/2)*.4; /* conical nipple nose */
    r+=poly([[X(0),yc-rf*S],[X(D.ct),yc-D.collar*S/2],[X(D.ct),yc+D.collar*S/2],[X(0),yc+rf*S]]);}
    if(!asm){ /* hole of the nipple: hidden (dotted) lines */
      r+=ln(X(0),yc-D.bore*S/2,X(nlE+D.cham),yc-D.bore*S/2,.15,BK,'1.1 .7')+ln(X(0),yc+D.bore*S/2,X(nlE+D.cham),yc+D.bore*S/2,.15,BK,'1.1 .7');
    }else{ /* hex nut over the neck (PART-2): AF across the flats, seen across the corners (3 faces) */
      const ac=D.ac*S,x1=X(D.ct),x2=X(nlE),xa=Math.min(x1,x2),xb=Math.max(x1,x2),yt=yc-ac/2,yb=yc+ac/2,y1=yc-ac/4,y2=yc+ac/4,cx=Math.min(3.5*S,(xb-xa)/4),cy=2.3*S;
      r+=poly([[xa+cx,yt],[xb-cx,yt],[xb,yt+cy],[xb,yb-cy],[xb-cx,yb],[xa+cx,yb],[xa,yb-cy],[xa,yt+cy]],'#fff',.4);
      r+=ln(xa,y1,xb,y1,.25)+ln(xa,y2,xb,y2,.25);
      [[xa,1],[xb,-1]].forEach(([xe,dir])=>{const e=dir; /* chamfer arcs on the three faces */
        r+='<path d="M'+f(xe+e*cx)+','+f(y1)+' Q'+f(xe-e*cx*.2)+','+f(yc)+' '+f(xe+e*cx)+','+f(y2)+'" fill="none" stroke="'+BK+'" stroke-width=".25"/>';
        r+='<path d="M'+f(xe+e*cx)+','+f(y1)+' Q'+f(xe+e*cx*.2)+','+f((y1+yt)/2)+' '+f(xe+e*cx*.45)+','+f(yt+cy*.45)+'" fill="none" stroke="'+BK+'" stroke-width=".25"/>';
        r+='<path d="M'+f(xe+e*cx)+','+f(y2)+' Q'+f(xe+e*cx*.2)+','+f((y2+yb)/2)+' '+f(xe+e*cx*.45)+','+f(yb-cy*.45)+'" fill="none" stroke="'+BK+'" stroke-width=".25"/>'});
    }
    if(asm){const h=['1.1 .7'];[-1,1].forEach(q=>{r+=ln(X(0),yc+q*D.bore*S/2,X(nlE+D.cham),yc+q*D.bore*S/2,.15,BK,h[0])+ln(X(D.ct),yc+q*D.neck*S/2,X(nlE),yc+q*D.neck*S/2,.15,BK,h[0])})}
    return r};
  /* hose body between the two ends with a break in the middle */
  const body=(yc)=>{const hh=D.braid*S/2,xs=xL+D.tot*S,xe=xR-D.tot*S,b1=xm-5,b2=xm+5,cwid=38,rc=hh-.9,rr=rc-Math.max(1.3,hh*.16),p=Math.max(2.2,hh*.3);let r='';
    const braidSeg=(x1,x2)=>ln(x1,yc-hh,x2,yc-hh,.35)+ln(x1,yc+hh,x2,yc+hh,.35)+'<rect x="'+f(x1)+'" y="'+f(yc-hh)+'" width="'+f(x2-x1)+'" height="'+f(2*hh)+'" fill="url(#brd)" stroke="none"/>';
    /* exposed corrugated convolutions between the braid and the break */
    const corr=(x1,x2)=>{let q='',x=x1,n=0;const w=p*.5;
      while(x+p<=x2+.01){q+='<rect x="'+f(x)+'" y="'+f(yc-rc)+'" width="'+f(w)+'" height="'+f(2*rc)+'" rx="'+f(w*.45)+'" fill="#fff" stroke="'+BK+'" stroke-width=".3"/>';
        q+=ln(x+w,yc-rr,x+p,yc-rr,.25)+ln(x+w,yc+rr,x+p,yc+rr,.25);x+=p;n++}
      return q};
    r+=braidSeg(xs,b1-cwid)+braidSeg(b2+cwid,xe);
    r+=ln(b1-cwid,yc-hh,b1-cwid,yc+hh,.4)+ln(b2+cwid,yc-hh,b2+cwid,yc+hh,.4);
    r+=corr(b1-cwid,b1)+corr(b2,b2+cwid);
    r+=ln(b1-cwid,yc-rr,b1,yc-rr,.2)+ln(b1-cwid,yc+rr,b1,yc+rr,.2)+ln(b2,yc-rr,b2+cwid,yc-rr,.2)+ln(b2,yc+rr,b2+cwid,yc+rr,.2);
    [b1,b2].forEach(bx=>{r+='<path d="M'+f(bx)+','+f(yc-rc)+' C'+f(bx+2.2)+','+f(yc-rc/2)+' '+f(bx-2.2)+','+f(yc+rc/2)+' '+f(bx)+','+f(yc+rc)+'" fill="#fff" stroke="'+BK+'" stroke-width=".35"/>'});
    return r};
  const centre=(yc)=>ln(xL-9,yc,xR+9,yc,.2,CL,'7 1.6 1.4 1.6');
  const leader=(px,py,tx0,ty,txt)=>ln(px,py,tx0,ty,.18)+ln(tx0,ty,tx0+3,ty,.18)+arr(px,py,Math.atan2(py-ty,px-tx0)*180/Math.PI+180*0)+tx(tx0+3.6,ty+.9,txt,2.6,'start');
  const XL=d=>xL+d*S,tx0=XL(D.tot)+24;
  /* ---- ASSEMBLY ---- */
  s+=body(yB)+end(xL,1,yB,true)+end(xR,-1,yB,true)+centre(yB);
  const nutTop=yB-D.ac*S/2,X0=d=>xL+d*S,b0=12;
  const nT=yB-D.ac*S/2,hT=yB-D.braid*S/2,rT=yB-D.ring*S/2;
  /* short labels placed close to the part they name, small arrow leaders */
  const sl=(px,py,tx1,ty,txt)=>ln(px,py,tx1,ty+.6,.18)+arr(px,py,Math.atan2(py-ty-.6,px-tx1)*180/Math.PI)+tx(tx1,ty,txt,2.6,'start');
  s+=sl(X0(D.ct*.5),yB-((D.bore/2+(D.collar/2-D.bore/2)*.4)+D.collar/2)/2*S,xL-12,nT-17,'WELD NIPPLE (CONICAL NOSE) - '+o.bmN);
  s+=sl(X0(D.ct+D.nl*.6),nT+.6,xL+26,nT-9,'PART-2: SWIVEL HEX NUT '+D.thread+' BSPP (F) - '+o.bmN);
  s+=sl(XL((D.ct+D.nl+D.cham+D.tot)/2),rT,xL+D.tot*S*.55,rT-6,'BRAID RING - '+o.ml);
  s+=sl(XL(D.tot)+30,hT,XL(D.tot)+34,hT-9,o.ml+' WIRE BRAID');
  s+=sl(xm+22,yB-D.braid*S/2+1,xm+25,hT-9,'CORRUGATED HOSE - '+o.ml);
  {const yd=yB+D.ac*S/2+8;s+=ln(xL,yB+D.collar*S/2+.8,xL,yd+1.4,.15)+ln(xR,yB+D.collar*S/2+.8,xR,yd+1.4,.15)+dimH(yd,xL,xR,hl?'L = '+hl+' (OAL)':'L (OAL) - SEE HOSE SCHEDULE');}
  s+=tx(xm,yB+D.ac*S/2+17,'ASSEMBLY',3.6,'middle',0,700)+ln(xm-10.5,yB+D.ac*S/2+18.1,xm+10.5,yB+D.ac*S/2+18.1,.3);
  s+=tx(xL-5,yB+D.ac*S/2+17,'ALL DIMENSIONS IN mm',2.2,'start');
  return s+'</g>';
}

/* one BSP female end (hex nut over the neck, conical nipple nose, dotted hidden lines) for the generic SS hose drawing: dn group size, S = drawing units per mm, x0 = end face, sg = +1 left / -1 right */
function bspEndSVG(dn,S,x0,sg,yc){
  const D=bspDims(dn),BK='#111';
  const f=v=>(+v).toFixed(2);
  const ln=(x1,y1,x2,y2,w,c,d)=>'<line x1="'+f(x1)+'" y1="'+f(y1)+'" x2="'+f(x2)+'" y2="'+f(y2)+'" stroke="'+(c||BK)+'" stroke-width="'+(w||.18)+'"'+(d?' stroke-dasharray="'+d+'"':'')+'/>';
  const rect=(x,y,w,h,fill,sw)=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="'+(fill||'#fff')+'" stroke="'+BK+'" stroke-width="'+(sw||.35)+'" stroke-linejoin="round"/>';
  const poly=(pts,fill,sw)=>'<polygon points="'+pts.map(p=>f(p[0])+','+f(p[1])).join(' ')+'" fill="'+(fill||'#fff')+'" stroke="'+BK+'" stroke-width="'+(sw||.35)+'" stroke-linejoin="round"/>';
  const end=(x0,sg,yc,asm)=>{
    const X=d=>x0+sg*d*S,rc=(d1,d2,h,fill,sw)=>rect(Math.min(X(d1),X(d2)),yc-h*S/2,Math.abs(d2-d1)*S,h*S,fill,sw);
    const nlE=D.ct+D.nl;let r='';
    /* braid is drawn by the caller; ring, chamfer, neck, collar */
    r+=rc(D.ct+D.nl+D.cham,D.tot,D.ring);
    r+=poly([[X(nlE),yc-D.neck*S/2],[X(nlE+D.cham),yc-D.ring*S/2],[X(nlE+D.cham),yc+D.ring*S/2],[X(nlE),yc+D.neck*S/2]]);
    r+=rc(D.ct,nlE,D.neck);
    {const rf=D.bore/2+(D.collar/2-D.bore/2)*.4; /* conical nipple nose */
    r+=poly([[X(0),yc-rf*S],[X(D.ct),yc-D.collar*S/2],[X(D.ct),yc+D.collar*S/2],[X(0),yc+rf*S]]);}
    if(!asm){ /* hole of the nipple: hidden (dotted) lines */
      r+=ln(X(0),yc-D.bore*S/2,X(nlE+D.cham),yc-D.bore*S/2,.15,BK,'1.1 .7')+ln(X(0),yc+D.bore*S/2,X(nlE+D.cham),yc+D.bore*S/2,.15,BK,'1.1 .7');
    }else{ /* hex nut over the neck (PART-2): AF across the flats, seen across the corners (3 faces) */
      const ac=D.ac*S,x1=X(D.ct),x2=X(nlE),xa=Math.min(x1,x2),xb=Math.max(x1,x2),yt=yc-ac/2,yb=yc+ac/2,y1=yc-ac/4,y2=yc+ac/4,cx=Math.min(3.5*S,(xb-xa)/4),cy=2.3*S;
      r+=poly([[xa+cx,yt],[xb-cx,yt],[xb,yt+cy],[xb,yb-cy],[xb-cx,yb],[xa+cx,yb],[xa,yb-cy],[xa,yt+cy]],'#fff',.4);
      r+=ln(xa,y1,xb,y1,.25)+ln(xa,y2,xb,y2,.25);
      [[xa,1],[xb,-1]].forEach(([xe,dir])=>{const e=dir; /* chamfer arcs on the three faces */
        r+='<path d="M'+f(xe+e*cx)+','+f(y1)+' Q'+f(xe-e*cx*.2)+','+f(yc)+' '+f(xe+e*cx)+','+f(y2)+'" fill="none" stroke="'+BK+'" stroke-width=".25"/>';
        r+='<path d="M'+f(xe+e*cx)+','+f(y1)+' Q'+f(xe+e*cx*.2)+','+f((y1+yt)/2)+' '+f(xe+e*cx*.45)+','+f(yt+cy*.45)+'" fill="none" stroke="'+BK+'" stroke-width=".25"/>';
        r+='<path d="M'+f(xe+e*cx)+','+f(y2)+' Q'+f(xe+e*cx*.2)+','+f((y2+yb)/2)+' '+f(xe+e*cx*.45)+','+f(yb-cy*.45)+'" fill="none" stroke="'+BK+'" stroke-width=".25"/>'});
    }
    if(asm){const h=['1.1 .7'];[-1,1].forEach(q=>{r+=ln(X(0),yc+q*D.bore*S/2,X(nlE+D.cham),yc+q*D.bore*S/2,.15,BK,h[0])+ln(X(D.ct),yc+q*D.neck*S/2,X(nlE),yc+q*D.neck*S/2,.15,BK,h[0])})}
    return r};
  return end(x0,sg,yc,true);
}
