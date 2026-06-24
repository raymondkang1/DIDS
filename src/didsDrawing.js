// ─── DIDS DRAWING v2 ──────────────────────────────────────────────────────────
import { ASCE_LOADS } from './didsEngine';

export const CLR = {
  bg:'#070E1C', panel:'#0C1628', card:'#101E38', cardB:'#142240',
  border:'#1A2C4E', borderB:'#233A68', borderH:'#2E5090',
  cyan:'#00D4FF', amber:'#FFB800', red:'#FF4B4B',
  green:'#00FF88', purple:'#A855F7', orange:'#F0A500', pink:'#FF6B9D',
  tp:'#EDF3FF', ts:'#6E88B0', tm:'#2E4570',
  shear:'#00FF88', moment:'#FFB800', deflection:'#A855F7', normal:'#00D4FF',
  support:'#3A8EFF',
  gridMinor:'rgba(20,34,64,0.8)', gridMajor:'rgba(35,58,104,0.9)',
  LOAD:{dead:'#8B7060',live:'#00D4FF',roof_live:'#00AAEE',snow:'#AADEFF',wind:'#00FF88',seismic:'#FF4B4B',rain:'#4488FF',flood:'#0055AA'},
};

// ── Diagram renderer ──────────────────────────────────────────────────────────
export function drawDiagram(canvas, data, color, label, opts={}) {
  if(!canvas||!data?.length) return;
  const ctx=canvas.getContext('2d');
  const W=canvas.width, H=canvas.height;
  ctx.clearRect(0,0,W,H);
  const PL=60,PR=16,PT=20,PB=24, CW=W-PL-PR, CH=H-PT-PB;
  const midY=PT+CH/2;
  ctx.fillStyle=CLR.bg; ctx.fillRect(0,0,W,H);

  // Grid
  ctx.lineWidth=0.5;
  for(let i=0;i<=8;i++){ctx.strokeStyle=CLR.gridMinor;const x=PL+i*CW/8;ctx.beginPath();ctx.moveTo(x,PT);ctx.lineTo(x,PT+CH);ctx.stroke();}
  for(let i=0;i<=4;i++){ctx.strokeStyle=i===2?CLR.gridMajor:CLR.gridMinor;const y=PT+i*CH/4;ctx.beginPath();ctx.moveTo(PL,y);ctx.lineTo(PL+CW,y);ctx.stroke();}

  const maxA=Math.max(...data.map(Math.abs),0.0001);
  // Zero axis
  ctx.strokeStyle='rgba(255,255,255,0.2)';ctx.lineWidth=1;ctx.setLineDash([3,4]);
  ctx.beginPath();ctx.moveTo(PL,midY);ctx.lineTo(PL+CW,midY);ctx.stroke();ctx.setLineDash([]);
  // Axes
  ctx.strokeStyle=CLR.borderB;ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(PL,PT-2);ctx.lineTo(PL,PT+CH+2);ctx.stroke();

  // Colored fill
  for(let i=1;i<data.length;i++){
    const x1=PL+(i-1)/(data.length-1)*CW,x2=PL+i/(data.length-1)*CW;
    const y1=midY-(data[i-1]/maxA)*(CH/2-4),y2=midY-(data[i]/maxA)*(CH/2-4);
    const avg=(data[i-1]+data[i])/2;
    ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x2,midY);ctx.lineTo(x1,midY);ctx.closePath();
    ctx.fillStyle=avg>=0?color+'28':CLR.red+'1A';ctx.fill();
  }
  // Main line
  ctx.shadowColor=color+'55';ctx.shadowBlur=5;
  ctx.beginPath();
  data.forEach((v,i)=>{const x=PL+i/(data.length-1)*CW,y=midY-(v/maxA)*(CH/2-4);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y);});
  ctx.strokeStyle=color;ctx.lineWidth=2.5;ctx.stroke();ctx.shadowBlur=0;

  // Scale labels
  ctx.fillStyle=CLR.ts;ctx.font='9px "JetBrains Mono",monospace';ctx.textAlign='right';
  [maxA,maxA/2,0,-maxA/2,-maxA].forEach((v,i)=>ctx.fillText(v.toFixed(2),PL-4,PT+i*(CH/4)+3));
  ctx.textAlign='left';

  // Diagram label
  ctx.fillStyle=color;ctx.font='bold 10px "JetBrains Mono",monospace';
  ctx.fillText(label,PL+6,PT+13);

  // Peak dot
  const pi=data.reduce((mi,v,i,a)=>Math.abs(v)>Math.abs(a[mi])?i:mi,0);
  const px=PL+pi/(data.length-1)*CW,py=midY-(data[pi]/maxA)*(CH/2-4);
  ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=CLR.bg;ctx.lineWidth=1.5;ctx.stroke();
  ctx.fillStyle=CLR.tp;ctx.font='bold 9px "JetBrains Mono",monospace';
  ctx.textAlign=data[pi]<0?'right':'left';
  ctx.fillText(data[pi].toFixed(3),px+(data[pi]<0?-8:8),py-5);

  // Min dot
  const ni=data.reduce((mi,v,i,a)=>v<a[mi]?i:mi,0);
  if(ni!==pi){
    const nx=PL+ni/(data.length-1)*CW,ny=midY-(data[ni]/maxA)*(CH/2-4);
    ctx.beginPath();ctx.arc(nx,ny,4,0,Math.PI*2);ctx.fillStyle=CLR.red;ctx.fill();
    ctx.textAlign='left';ctx.fillStyle=CLR.red;ctx.fillText(data[ni].toFixed(3),nx+6,ny+4);
  }
  ctx.textAlign='left';

  // Inflection markers
  if(opts.inflections?.length){
    opts.inflections.forEach(xi=>{
      const xp=PL+(xi/(opts.length||1))*CW;
      ctx.strokeStyle=CLR.amber;ctx.lineWidth=1;ctx.setLineDash([2,3]);
      ctx.beginPath();ctx.moveTo(xp,PT);ctx.lineTo(xp,PT+CH);ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle=CLR.amber;ctx.font='8px monospace';ctx.textAlign='center';
      ctx.fillText('IP',xp,PT-3);ctx.textAlign='left';
    });
  }
}

// ── Beam canvas ───────────────────────────────────────────────────────────────
export function drawBeam(canvas, cfg, color, result) {
  if(!canvas) return;
  const {length,supports=[],loads=[]}=cfg;
  const ctx=canvas.getContext('2d');
  const W=canvas.width,H=canvas.height;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle=CLR.bg;ctx.fillRect(0,0,W,H);
  const OX=56,bY=Math.round(H*0.5),SCALE=(W-OX-46)/Math.max(length,0.01);

  // Grid
  for(let x=0;x<=length;x+=0.5){
    const px=OX+x*SCALE,isMaj=Number.isInteger(x);
    ctx.strokeStyle=isMaj?CLR.gridMajor:CLR.gridMinor;ctx.lineWidth=0.5;
    ctx.beginPath();ctx.moveTo(px,22);ctx.lineTo(px,H-28);ctx.stroke();
    if(isMaj){ctx.fillStyle=CLR.ts;ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText(x+'m',px,H-12);}
  }
  ctx.textAlign='left';

  // Moment diagram ghost behind beam
  if(result){
    const maxM=Math.max(...result.moment.map(Math.abs),0.001);
    const mScale=Math.min((H*0.18)/maxM, H*40);
    ctx.beginPath();
    result.xs.forEach((x,k)=>{
      if(k%4!==0&&k!==result.N)return;
      const px=OX+x*SCALE,py=bY-result.moment[k]*mScale;
      k===0?ctx.moveTo(px,py):ctx.lineTo(px,py);
    });
    ctx.lineTo(OX+length*SCALE,bY);ctx.lineTo(OX,bY);ctx.closePath();
    ctx.fillStyle=CLR.moment+'14';ctx.fill();
    ctx.strokeStyle=CLR.moment+'44';ctx.lineWidth=1;ctx.stroke();
  }

  // Deflected shape
  if(result){
    const maxD=Math.max(...result.deflection.map(Math.abs),1e-9);
    const dScale=Math.min(H*0.12/maxD,H*1e4);
    ctx.strokeStyle=CLR.deflection+'60';ctx.lineWidth=2;ctx.setLineDash([4,3]);
    ctx.beginPath();
    result.xs.forEach((x,k)=>{
      if(k%4!==0&&k!==result.N)return;
      const px=OX+x*SCALE,py=bY+result.deflection[k]*dScale;
      k===0?ctx.moveTo(px,py):ctx.lineTo(px,py);
    });
    ctx.stroke();ctx.setLineDash([]);
  }

  // Beam
  ctx.shadowColor=color+'55';ctx.shadowBlur=10;
  ctx.strokeStyle=color;ctx.lineWidth=5;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(OX,bY);ctx.lineTo(OX+length*SCALE,bY);ctx.stroke();
  ctx.shadowBlur=0;
  [0,length].forEach(x=>{ctx.beginPath();ctx.arc(OX+x*SCALE,bY,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();});

  // Loads
  loads.forEach(l=>{
    const lc=CLR.LOAD[l.loadType]||CLR.red;
    if(l.kind==='point') _drawPointLoad(ctx,OX+l.x*SCALE,bY,l.mag,lc,l.loadType,l.label);
    else if(l.kind==='dist') _drawDistLoad(ctx,OX+l.x1*SCALE,OX+l.x2*SCALE,bY,l.mag,lc,l.loadType);
    else if(l.kind==='axial') _drawAxialLoad(ctx,OX+l.x*SCALE,bY,l.mag,lc);
  });

  // Supports
  supports.forEach(s=>_drawSupport(ctx,OX+s.x*SCALE,bY,s.type));

  // Reaction arrows
  if(result){
    const _rxn=(x,R,lbl)=>{
      const px=OX+x*SCALE,sign=R>0?-1:1,len=40;
      ctx.shadowColor='#3A8EFF44';ctx.shadowBlur=6;
      ctx.strokeStyle='#3A8EFF';ctx.fillStyle='#3A8EFF';ctx.lineWidth=2.5;
      ctx.beginPath();ctx.moveTo(px,bY+sign*len);ctx.lineTo(px,bY);ctx.stroke();
      ctx.beginPath();ctx.moveTo(px,bY);ctx.lineTo(px-5,bY+sign*11);ctx.lineTo(px+5,bY+sign*11);ctx.closePath();ctx.fill();
      ctx.shadowBlur=0;
      ctx.fillStyle='#3A8EFF';ctx.font='bold 10px monospace';ctx.textAlign='center';
      ctx.fillText(`${lbl}=${R.toFixed(1)}kN`,px,bY+sign*(len+16));ctx.textAlign='left';
    };
    if(result.RA!==0) _rxn(result.xA,result.RA,'RA');
    if(result.RB!==0&&result.xB!==null) _rxn(result.xB,result.RB,'RB');
  }
}

function _drawPointLoad(ctx,px,bY,mag,color,type,label=''){
  const sign=mag<0?1:-1,len=50;
  ctx.shadowColor=color+'44';ctx.shadowBlur=6;
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2.5;
  ctx.beginPath();ctx.moveTo(px,bY-sign*len);ctx.lineTo(px,bY);ctx.stroke();
  ctx.beginPath();ctx.moveTo(px,bY);ctx.lineTo(px-7,bY-sign*13);ctx.lineTo(px+7,bY-sign*13);ctx.closePath();ctx.fill();
  ctx.shadowBlur=0;
  ctx.font='bold 10px monospace';ctx.textAlign='center';
  ctx.fillText(`${Math.abs(mag)}kN`,px,bY-sign*(len+10));
  if(type){ctx.font='8px monospace';ctx.fillStyle=color+'BB';ctx.fillText(`(${type.toUpperCase()})`,px,bY-sign*(len+20));}
  ctx.textAlign='left';
}

function _drawDistLoad(ctx,x1,x2,bY,mag,color,type){
  const sign=mag<0?1:-1,h=40;
  ctx.shadowColor=color+'33';ctx.shadowBlur=4;
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=1.5;
  const nArrows=Math.max(2,Math.round((x2-x1)/14));
  for(let i=0;i<=nArrows;i++){
    const cx=x1+i*(x2-x1)/nArrows;
    ctx.beginPath();ctx.moveTo(cx,bY-sign*h);ctx.lineTo(cx,bY);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cx,bY);ctx.lineTo(cx-4,bY-sign*10);ctx.lineTo(cx+4,bY-sign*10);ctx.closePath();ctx.fill();
  }
  ctx.setLineDash([4,3]);
  ctx.beginPath();ctx.moveTo(x1,bY-sign*h);ctx.lineTo(x2,bY-sign*h);ctx.stroke();
  ctx.setLineDash([]);ctx.shadowBlur=0;
  ctx.fillStyle=color;ctx.font='bold 10px monospace';ctx.textAlign='center';
  ctx.fillText(`${Math.abs(mag)}kN/m`,(x1+x2)/2,bY-sign*(h+10));
  ctx.font='8px monospace';ctx.fillStyle=color+'BB';ctx.fillText(type,(x1+x2)/2,bY-sign*(h+20));
  ctx.textAlign='left';
}

function _drawAxialLoad(ctx,px,bY,mag,color){
  const sign=mag<0?-1:1;
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(px-sign*44,bY);ctx.lineTo(px,bY);ctx.stroke();
  ctx.beginPath();ctx.moveTo(px,bY);ctx.lineTo(px-sign*11,bY-5);ctx.lineTo(px-sign*11,bY+5);ctx.closePath();ctx.fill();
  ctx.font='10px monospace';ctx.fillText(`${Math.abs(mag)}kN`,px-sign*56,bY-8);
}

function _drawSupport(ctx,sx,bY,type){
  ctx.strokeStyle=CLR.support;ctx.lineWidth=2;
  ctx.shadowColor=CLR.support+'33';ctx.shadowBlur=5;
  if(type==='pin'){
    ctx.beginPath();ctx.moveTo(sx,bY);ctx.lineTo(sx-13,bY+22);ctx.lineTo(sx+13,bY+22);ctx.closePath();
    ctx.fillStyle=CLR.support+'1A';ctx.fill();ctx.stroke();
    ctx.beginPath();ctx.moveTo(sx-17,bY+22);ctx.lineTo(sx+17,bY+22);
    for(let d=-14;d<=14;d+=5){ctx.moveTo(sx+d,bY+22);ctx.lineTo(sx+d-4,bY+27);}
    ctx.stroke();
    ctx.beginPath();ctx.arc(sx,bY,5,0,Math.PI*2);ctx.fillStyle=CLR.support;ctx.fill();
  } else if(type==='roller'){
    ctx.beginPath();ctx.moveTo(sx,bY);ctx.lineTo(sx-11,bY+19);ctx.lineTo(sx+11,bY+19);ctx.closePath();
    ctx.fillStyle=CLR.support+'1A';ctx.fill();ctx.stroke();
    [-8,0,8].forEach(d=>{ctx.beginPath();ctx.arc(sx+d,bY+23,4,0,Math.PI*2);ctx.stroke();});
    ctx.beginPath();ctx.moveTo(sx-17,bY+27);ctx.lineTo(sx+17,bY+27);ctx.stroke();
    ctx.beginPath();ctx.arc(sx,bY,5,0,Math.PI*2);ctx.fillStyle=CLR.support;ctx.fill();
  } else if(type==='fixed'){
    ctx.fillStyle=CLR.support;ctx.fillRect(sx-5,bY-22,10,44);
    for(let d=-20;d<=20;d+=7){ctx.beginPath();ctx.moveTo(sx-5,bY+d);ctx.lineTo(sx-15,bY+d+7);ctx.stroke();}
    ctx.beginPath();ctx.arc(sx,bY,5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
  } else if(type==='free'){
    ctx.strokeStyle=CLR.red;ctx.fillStyle=CLR.red+'44';
    ctx.beginPath();ctx.arc(sx,bY,7,0,Math.PI*2);ctx.stroke();ctx.fill();
  }
  ctx.shadowBlur=0;
}

// ── 3D Building Frame ─────────────────────────────────────────────────────────
export function draw3DFrame(canvas, sides, results, loadPos, animating, windDir=0, snowOn=false, windMag=0, snowMag=0) {
  if(!canvas) return;
  const ctx=canvas.getContext('2d');
  const W=canvas.width, H=canvas.height;
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle=CLR.bg; ctx.fillRect(0,0,W,H);

  // Isometric projection
  const CX=W*0.52, CY=H*0.46;
  const ANG=Math.PI/6;
  const SX=36, SY=28, SZ=36; // x, y(up), z scale

  function iso(x,y,z){
    return {
      x: CX + (x*SX - z*SZ)*Math.cos(ANG),
      y: CY - y*SY + (x*SX + z*SZ)*Math.sin(ANG)*0.55
    };
  }

  // Building dimensions from solved sides
  const Lx = (sides[0]?.length || 6);  // N-S beam length
  const Lz = (sides[2]?.length || 5);  // W-E beam length
  const H3  = Math.min((sides[2]?.length || 3.5), 6); // story height from west member

  // Scale to fit canvas nicely
  const scaleF = Math.min(W, H) / (Math.max(Lx, Lz, H3) * 9);
  const sx = scaleF, sy = scaleF * 0.9, sz = scaleF;

  function iso2(x,y,z){
    return {
      x: CX + (x*sx - z*sz)*Math.cos(ANG),
      y: CY - y*sy + (x*sx + z*sz)*Math.sin(ANG)*0.52
    };
  }

  const nx=Lx, nz=Lz, ny=H3;

  // Define building nodes
  // Bottom: B0(0,0,0) B1(Lx,0,0) B2(Lx,0,Lz) B3(0,0,Lz)
  // Top:    T0(0,H,0) T1(Lx,H,0) T2(Lx,H,Lz) T3(0,H,Lz)
  const B=[
    iso2(0,0,0), iso2(nx,0,0), iso2(nx,0,nz), iso2(0,0,nz)
  ];
  const T=[
    iso2(0,ny,0), iso2(nx,ny,0), iso2(nx,ny,nz), iso2(0,ny,nz)
  ];

  // ── Ground plane ────────────────────────────────────────────
  ctx.beginPath();
  [B[0],B[1],B[2],B[3]].forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
  ctx.closePath();
  ctx.fillStyle='rgba(18,34,68,0.5)';ctx.fill();
  ctx.strokeStyle=CLR.borderB;ctx.lineWidth=1;ctx.stroke();

  // Ground grid
  const gsteps=4;
  ctx.strokeStyle=CLR.gridMinor;ctx.lineWidth=0.3;ctx.setLineDash([2,4]);
  for(let i=1;i<gsteps;i++){
    const t=i/gsteps;
    const a=iso2(nx*t,0,0), b=iso2(nx*t,0,nz);
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    const c=iso2(0,0,nz*t), d=iso2(nx,0,nz*t);
    ctx.beginPath();ctx.moveTo(c.x,c.y);ctx.lineTo(d.x,d.y);ctx.stroke();
  }
  ctx.setLineDash([]);

  // ── Columns (4) ─────────────────────────────────────────────
  const colPairs=[[B[0],T[0]],[B[1],T[1]],[B[2],T[2]],[B[3],T[3]]];
  colPairs.forEach(([b,t])=>{
    // Column cross-section illusion
    const off=3;
    ctx.strokeStyle='rgba(42,64,100,0.6)';ctx.lineWidth=8;
    ctx.beginPath();ctx.moveTo(b.x+off,b.y+off);ctx.lineTo(t.x+off,t.y+off);ctx.stroke();
    ctx.strokeStyle=CLR.borderH;ctx.lineWidth=6;
    ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(t.x,t.y);ctx.stroke();
    // highlight
    const grad=ctx.createLinearGradient(b.x,b.y,t.x,t.y);
    grad.addColorStop(0,'rgba(70,120,200,0.6)');grad.addColorStop(1,'rgba(30,60,120,0.3)');
    ctx.strokeStyle=grad;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(b.x-1,b.y-1);ctx.lineTo(t.x-1,t.y-1);ctx.stroke();
  });

  // ── Roof beams ───────────────────────────────────────────────
  const roofEdges=[[T[0],T[1]],[T[1],T[2]],[T[2],T[3]],[T[3],T[0]]];
  const beamColors=[CLR.cyan,CLR.amber,CLR.green,CLR.purple];
  const roofLabels=['North','East','South','West'];
  const roofResults=[results[0],results[3],results[1],results[2]]; // N,E,S,W
  roofEdges.forEach(([a,b],i)=>{
    const c=beamColors[i];
    const hasResult=!!roofResults[i];
    // Beam shadow
    ctx.strokeStyle='rgba(0,0,0,0.3)';ctx.lineWidth=7;
    ctx.beginPath();ctx.moveTo(a.x+2,a.y+2);ctx.lineTo(b.x+2,b.y+2);ctx.stroke();
    // Beam
    ctx.shadowColor=c+'55';ctx.shadowBlur=8;
    ctx.strokeStyle=hasResult?c:CLR.borderB;ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
    ctx.shadowBlur=0;

    // Deflected shape on beam
    if(roofResults[i]){
      const res=roofResults[i];
      const maxD=Math.max(...res.deflection.map(Math.abs),1e-9);
      const dScale=Math.min(sy*0.18/maxD,sy*200);
      ctx.strokeStyle=c+'80';ctx.lineWidth=1.5;ctx.setLineDash([3,3]);
      ctx.beginPath();
      res.xs.forEach((x,k)=>{
        if(k%8!==0&&k!==res.N)return;
        const t=x/res.length;
        const px=a.x+t*(b.x-a.x), py=a.y+t*(b.y-a.y)-res.deflection[k]*dScale;
        k===0?ctx.moveTo(px,py):ctx.lineTo(px,py);
      });
      ctx.stroke();ctx.setLineDash([]);
    }

    // Label
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    ctx.fillStyle=hasResult?c:CLR.ts;ctx.font='bold 9px "JetBrains Mono",monospace';
    ctx.textAlign='center';
    ctx.fillText(roofLabels[i]+(roofResults[i]?` Mmax=${roofResults[i].maxM.toFixed(1)}`:''),mx,my-10);
    ctx.textAlign='left';
  });

  // ── Roof plane (semi-transparent) ───────────────────────────
  ctx.beginPath();
  T.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
  ctx.closePath();
  ctx.fillStyle='rgba(0,180,255,0.04)';ctx.fill();
  ctx.strokeStyle='rgba(0,180,255,0.1)';ctx.lineWidth=0.5;ctx.stroke();

  // ── Top (roof) beam result ───────────────────────────────────
  if(results[4]){
    const res=results[4];
    const cx=iso2(nx/2,ny,0), cz=iso2(0,ny,nz/2);
    // Cross beam
    ctx.strokeStyle=CLR.pink+'AA';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(T[0].x,T[0].y);ctx.lineTo(T[2].x,T[2].y);ctx.stroke();
    ctx.fillStyle=CLR.pink;ctx.font='bold 9px monospace';ctx.textAlign='center';
    ctx.fillText(`Top Mmax=${res.maxM.toFixed(1)}`,iso2(nx/2,ny,nz/2).x,iso2(nx/2,ny,nz/2).y-8);
    ctx.textAlign='left';
  }

  // ── Wind load visualization ──────────────────────────────────
  if(windMag>0){
    const wDir=windDir*(Math.PI/180);
    const wc=CLR.green;
    ctx.strokeStyle=wc;ctx.fillStyle=wc;ctx.lineWidth=1.5;
    const nArrows=6;
    for(let i=0;i<=nArrows;i++){
      const t=i/nArrows;
      // Wind on south face (y varies, z=0)
      const start=iso2(-1.5+Math.cos(wDir)*0.5, ny*t, nz*(0.3+0.4*(i%2)));
      const end=iso2(0.2, ny*t, nz*(0.3+0.4*(i%2)));
      ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(end.x,end.y);ctx.stroke();
      ctx.beginPath();ctx.moveTo(end.x,end.y);ctx.lineTo(end.x-5,end.y-3);ctx.lineTo(end.x-5,end.y+3);ctx.closePath();ctx.fill();
    }
    const wp=iso2(-1.8,ny/2,nz/2);
    ctx.fillStyle=wc;ctx.font='bold 9px monospace';
    ctx.fillText(`W=${windMag}kPa`,wp.x-50,wp.y);
  }

  // ── Snow load on roof ────────────────────────────────────────
  if(snowMag>0){
    const sc='#AADEFF';
    // Snow particles on roof
    ctx.fillStyle=sc;
    for(let xi=0;xi<=4;xi++) for(let zi=0;zi<=4;zi++){
      const p=iso2(nx*xi/4,ny+0.05,nz*zi/4);
      ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,Math.PI*2);ctx.fill();
    }
    // Snow load arrows
    ctx.strokeStyle=sc;ctx.fillStyle=sc;ctx.lineWidth=1.5;
    [[0.25,0.25],[0.75,0.25],[0.25,0.75],[0.75,0.75],[0.5,0.5]].forEach(([tx,tz])=>{
      const from=iso2(nx*tx,ny+0.6,nz*tz),to=iso2(nx*tx,ny+0.05,nz*tz);
      ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();
      ctx.beginPath();ctx.moveTo(to.x,to.y);ctx.lineTo(to.x-3,to.y-6);ctx.lineTo(to.x+3,to.y-6);ctx.closePath();ctx.fill();
    });
    const sp=iso2(nx*0.5,ny+0.8,nz*0.5);
    ctx.fillStyle=sc;ctx.font='bold 9px monospace';ctx.textAlign='center';
    ctx.fillText(`S=${snowMag}kPa`,sp.x,sp.y-4);ctx.textAlign='left';
  }

  // ── Moving load truck ────────────────────────────────────────
  if(animating&&results[0]){
    const len=sides[0]?.length||6;
    const t=Math.min(loadPos/len,1);
    const tp=iso2(nx*t,ny,0);
    ctx.fillStyle='#FF4B4B';ctx.shadowColor='#FF4B4B55';ctx.shadowBlur=8;
    ctx.fillRect(tp.x-9,tp.y-28,18,11); // cab
    ctx.fillRect(tp.x-12,tp.y-20,24,10); // body
    ctx.shadowBlur=0;
    [-9,9].forEach(d=>{
      ctx.beginPath();ctx.arc(tp.x+d,tp.y-10,4,0,Math.PI*2);
      ctx.fillStyle='#1A2440';ctx.fill();ctx.strokeStyle='#FF4B4B';ctx.lineWidth=1.5;ctx.stroke();
    });
    // load arrow
    ctx.strokeStyle='#FF4B4B';ctx.fillStyle='#FF4B4B';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(tp.x,tp.y-38);ctx.lineTo(tp.x,tp.y-28);ctx.stroke();
    ctx.beginPath();ctx.moveTo(tp.x,tp.y-28);ctx.lineTo(tp.x-4,tp.y-34);ctx.lineTo(tp.x+4,tp.y-34);ctx.closePath();ctx.fill();
    ctx.font='bold 9px monospace';ctx.textAlign='center';
    ctx.fillText(`P@${loadPos.toFixed(1)}m`,tp.x,tp.y-42);ctx.textAlign='left';
  }

  // ── Joint nodes ──────────────────────────────────────────────
  [...B,...T].forEach((p,i)=>{
    const solved=results.some(Boolean);
    ctx.beginPath();ctx.arc(p.x,p.y,6,0,Math.PI*2);
    const g=ctx.createRadialGradient(p.x-1.5,p.y-1.5,0,p.x,p.y,6);
    g.addColorStop(0,solved?'#C8E0FF':'#4A6090');
    g.addColorStop(1,solved?'#1E3A70':'#1A2840');
    ctx.fillStyle=g;ctx.fill();
    ctx.strokeStyle=i<4?CLR.support:'rgba(0,212,255,0.5)';ctx.lineWidth=1.5;ctx.stroke();
  });

  // ── Axis labels ──────────────────────────────────────────────
  const axFontSize=10;
  ctx.font=`${axFontSize}px "JetBrains Mono",monospace`;
  [['N',iso2(0,0,-0.5),'#00D4FF'],['S',iso2(nx,0,-0.5),'#FFB800'],
   ['W',iso2(-0.5,0,nz),'#00FF88'],['E',iso2(nx+0.5,0,0),'#A855F7']
  ].forEach(([l,p,c])=>{ctx.fillStyle=c;ctx.fillText(l,p.x-4,p.y+4);});

  // ── Dimension lines ──────────────────────────────────────────
  ctx.strokeStyle=CLR.ts;ctx.fillStyle=CLR.ts;ctx.lineWidth=0.7;ctx.font='8px monospace';
  // X dimension
  const da=iso2(0,-0.3,0),db=iso2(nx,-0.3,0);
  ctx.beginPath();ctx.moveTo(da.x,da.y);ctx.lineTo(db.x,db.y);ctx.stroke();
  ctx.textAlign='center';ctx.fillText(`${Lx}m`,(da.x+db.x)/2,(da.y+db.y)/2+10);
  // Z dimension
  const dc=iso2(0,-0.3,0),dd=iso2(0,-0.3,nz);
  ctx.beginPath();ctx.moveTo(dc.x,dc.y);ctx.lineTo(dd.x,dd.y);ctx.stroke();
  ctx.fillText(`${Lz}m`,(dc.x+dd.x)/2-16,(dc.y+dd.y)/2+4);
  // Y dimension
  const de=iso2(-0.3,0,0),df=iso2(-0.3,ny,0);
  ctx.beginPath();ctx.moveTo(de.x,de.y);ctx.lineTo(df.x,df.y);ctx.stroke();
  ctx.fillText(`H=${H3.toFixed(1)}m`,de.x-46,(de.y+df.y)/2);
  ctx.textAlign='left';
}
