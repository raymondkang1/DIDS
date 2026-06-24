// ─── DIDS ENGINE v3 — Connected Integrals, Materials, ASCE 7-22 ───────────────
// All calculations derive from N(x), V(x), M(x), δ(x) via integration chain.
// Moving load response = integral of IL ordinate × load intensity.

// ── MATERIAL DATABASE ─────────────────────────────────────────────────────────
// E in GPa, fy/fu in MPa, density in kg/m³, Poisson ratio ν
export const MATERIALS = {
  // Structural Steel
  'A36 Steel':         { E:200, G:77,  fy:250,  fu:400,  nu:0.3,  rho:7850, alpha:1.2e-5, type:'steel',     color:'#4A9EFF' },
  'A992 Steel':        { E:200, G:77,  fy:345,  fu:448,  nu:0.3,  rho:7850, alpha:1.2e-5, type:'steel',     color:'#5AAEEE' },
  'A572 Gr50 Steel':   { E:200, G:77,  fy:345,  fu:448,  nu:0.3,  rho:7850, alpha:1.2e-5, type:'steel',     color:'#6ABEFF' },
  'A514 HY Steel':     { E:200, G:77,  fy:690,  fu:760,  nu:0.3,  rho:7850, alpha:1.2e-5, type:'steel',     color:'#7ACEEE' },
  'Stainless 304':     { E:193, G:74,  fy:207,  fu:517,  nu:0.29, rho:7900, alpha:1.7e-5, type:'steel',     color:'#9AD0FF' },
  // Concrete
  'Normal Concrete':   { E:25,  G:10,  fy:null, fu:28,   nu:0.2,  rho:2400, alpha:1.0e-5, type:'concrete',  color:'#AABB99' },
  'High-Str Conc f\'c=55': { E:35, G:14, fy:null, fu:55,  nu:0.2,  rho:2500, alpha:1.0e-5, type:'concrete', color:'#BBCC88' },
  'UHPC':              { E:50,  G:20,  fy:null, fu:150,  nu:0.2,  rho:2550, alpha:1.0e-5, type:'concrete',  color:'#CCDDAA' },
  'Lightweight Conc':  { E:17,  G:7,   fy:null, fu:21,   nu:0.2,  rho:1850, alpha:1.0e-5, type:'concrete',  color:'#AABB77' },
  // Composites
  'CFRP Unidirectional':{ E:135, G:5,  fy:null, fu:1500, nu:0.28, rho:1600, alpha:0.5e-6, type:'composite', color:'#FF6B9D' },
  'GFRP E-Glass':      { E:45,  G:18,  fy:null, fu:700,  nu:0.25, rho:2100, alpha:5.0e-6, type:'composite', color:'#FF9B4D' },
  'Carbon/Epoxy T300': { E:70,  G:5,   fy:null, fu:1000, nu:0.32, rho:1550, alpha:0.8e-6, type:'composite', color:'#EE5B8D' },
  'Kevlar/Epoxy':      { E:76,  G:2,   fy:null, fu:1380, nu:0.35, rho:1380, alpha:-2.0e-6,type:'composite', color:'#FFCD5D' },
  // Timber
  'Douglas Fir (Str)': { E:11,  G:0.69,fy:null, fu:38,   nu:0.33, rho:530,  alpha:5.5e-6, type:'timber',    color:'#CC8844' },
  'Southern Pine':     { E:12,  G:0.75,fy:null, fu:41,   nu:0.33, rho:590,  alpha:5.5e-6, type:'timber',    color:'#BB7733' },
  'Glulam 24F-V4':     { E:10.3,G:0.85,fy:null, fu:24,   nu:0.33, rho:500,  alpha:5.5e-6, type:'timber',    color:'#DD9955' },
  // Aluminum
  'Al 6061-T6':        { E:68.9,G:26,  fy:276,  fu:310,  nu:0.33, rho:2700, alpha:2.4e-5, type:'aluminum',  color:'#C8D8E8' },
  'Al 7075-T6':        { E:71.7,G:26.9,fy:503,  fu:572,  nu:0.33, rho:2810, alpha:2.3e-5, type:'aluminum',  color:'#D8E8F0' },
};

// ── CROSS-SECTION LIBRARY ─────────────────────────────────────────────────────
// All dims in mm, I in mm⁴
export const SECTIONS = {
  'W18x50':  { type:'W',    A:9480,  Ix:1.265e8, Sx:1.41e5, Zx:1.59e5, d:459, bf:152, tf:14.5, tw:9.1,  label:'W18×50'  },
  'W21x62':  { type:'W',    A:11800, Ix:2.101e8, Sx:1.98e5, Zx:2.24e5, d:533, bf:165, tf:15.6, tw:10.2, label:'W21×62'  },
  'W24x76':  { type:'W',    A:14400, Ix:3.452e8, Sx:2.82e5, Zx:3.19e5, d:610, bf:178, tf:16.3, tw:11.2, label:'W24×76'  },
  'W36x150': { type:'W',    A:28500, Ix:1.637e9, Sx:8.89e5, Zx:1.01e6, d:912, bf:305, tf:23.6, tw:14.2, label:'W36×150' },
  'HSS6x6x0.5':{type:'HSS', A:6580,  Ix:4.06e7,  Sx:1.35e5, Zx:1.58e5, d:152, bf:152, tf:12.7, tw:12.7, label:'HSS6×6×½' },
  'HSS8x4x0.375':{type:'HSS',A:6000, Ix:5.85e7,  Sx:1.46e5, Zx:1.70e5, d:203, bf:102, tf:9.5,  tw:9.5,  label:'HSS8×4×⅜' },
  'W-Custom': { type:'W',   A:null,  Ix:null,    Sx:null,   Zx:null,   d:null,bf:null,tf:null, tw:null,  label:'Custom W' },
  'Rectangle':{ type:'rect',A:null,  Ix:null,    Sx:null,   Zx:null,   d:null,bf:null,tf:null, tw:null,  label:'Rect B×D' },
  'Circle':   { type:'circ',A:null,  Ix:null,    Sx:null,   Zx:null,   d:null,bf:null,tf:null, tw:null,  label:'Circle ∅' },
};

// Compute section properties for custom shapes
export function calcSection(type, dims) {
  // dims: { b, d, t, r } all in mm
  const { b=200, d=400, t=10, r=0 } = dims;
  if (type === 'rect') {
    const A = b * d, Ix = b * d**3 / 12, Sx = Ix / (d/2), Zx = b * d**2 / 4;
    return { A, Ix, Sx, Zx, d, bf:b, tf:0, tw:0 };
  }
  if (type === 'circ') {
    const R = d/2, A = Math.PI*R**2, Ix = Math.PI*R**4/4, Sx = Ix/R, Zx = 4*R**3/3;
    return { A, Ix, Sx, Zx, d, bf:d, tf:0, tw:0 };
  }
  if (type === 'W') {
    // Flanges + web
    const Af = b * t, yw = (d - 2*t)/2 + t/2;
    const Iflange = 2 * (b*t**3/12 + Af*yw**2);
    const hw = d - 2*t, Iweb = t * hw**3 / 12;
    const Ix = Iflange + Iweb, A = 2*Af + t*hw;
    const Sx = Ix/(d/2), Zx = b*t*(d-t)/2 + t*(hw/2)**2/2;
    return { A, Ix, Sx, Zx, d, bf:b, tf:t, tw:t };
  }
  return { A:b*d, Ix:b*d**3/12, Sx:b*d**2/6, Zx:b*d**2/4, d, bf:b, tf:0, tw:0 };
}

// ── ELASTICITY & STRESS CALCULATIONS ─────────────────────────────────────────
// All derived from N(x), V(x), M(x) arrays + section + material

export function computeStressField(result, section, matE_GPa) {
  if (!result || !section) return null;
  const { xs, shear, moment, normal, N } = result;
  const { A, Ix, d } = section;
  if (!A || !Ix || !d) return null;
  const E = matE_GPa * 1e6; // kN/m² (GPa → kN/m², section in mm² / mm⁴)

  // Convert section to m units
  const A_m2  = A   * 1e-6;   // mm² → m²
  const Ix_m4 = Ix  * 1e-12;  // mm⁴ → m⁴
  const c = (d/2) * 1e-3;     // mm → m  (extreme fiber distance)

  return xs.map((x, i) => {
    // Normal stress at extreme fiber: σ = N/A ± M·c/I  (kN/m² = kPa)
    const sigma_N   = normal[i] / A_m2;           // axial kPa
    const sigma_M   = moment[i] * c / Ix_m4;      // bending kPa
    const sigma_top = sigma_N - sigma_M;           // top fiber (compression positive M → tension top)
    const sigma_bot = sigma_N + sigma_M;           // bottom fiber
    // Shear stress at neutral axis: τ = V·Q/(I·b_w)
    // Q for rect approx: Q = A/2 · d/4 → use Q = (A_m2/2)*(c/2)
    const Q     = (A_m2/2) * (c/2);
    const b_w   = section.tw ? section.tw*1e-3 : section.bf ? section.bf*1e-3 : Math.sqrt(A_m2);
    const tau   = Math.abs(shear[i]) * Q / (Ix_m4 * b_w); // kPa
    // Strain
    const eps_top = sigma_top / (E * 1e-3);  // E in kN/m², strain dimensionless
    const eps_bot = sigma_bot / (E * 1e-3);
    // Curvature κ = M/EI = d²δ/dx² (1/m)
    const kappa = moment[i] / (E * 1e-3 * Ix_m4); // 1/m
    return {
      x, sigma_top, sigma_bot, tau, eps_top, eps_bot, kappa,
      sigma_axial: sigma_N, sigma_bending: sigma_M
    };
  });
}

// Yield check: σ_max vs fy
export function checkYield(stressField, mat) {
  if (!stressField || !mat.fy) return null;
  const fy_kPa = mat.fy * 1e3; // MPa → kPa
  const max_sigma = Math.max(...stressField.map(p => Math.max(Math.abs(p.sigma_top), Math.abs(p.sigma_bot))));
  const max_tau   = Math.max(...stressField.map(p => p.tau));
  const DCR_bending = max_sigma / fy_kPa;
  const DCR_shear   = max_tau   / (fy_kPa / Math.sqrt(3)); // von Mises
  return {
    fy_kPa, max_sigma, max_tau, DCR_bending, DCR_shear,
    passes: DCR_bending < 1.0 && DCR_shear < 1.0,
    utilization: Math.max(DCR_bending, DCR_shear)
  };
}

// ── CONNECTED INTEGRALS — Moving load and IL ──────────────────────────────────
// IL ordinate at point x_t for quantity Q, with load at x_L:
//   η_Q(x_L) = response at x_t when P=1 at x_L
// Moving load effect at x_t: R(x_L) = η_Q(x_L) × P
// Max effect: R_max = max|η_Q| × P  (Müller-Breslau)
// Integral (passage of load): ∫₀ᴸ η_Q(x) w(x) dx = area under IL × w

export function computeInfluenceLine(length, EI, xA, xB, targetX, quantity) {
  const nPts = 201; // finer for better integration
  const pts = Array.from({ length: nPts }, (_, k) => {
    const xL = k * length / (nPts - 1);
    const res = solveBeam({
      length, EI,
      supports: [{ x: xA, type: 'pin' }, { x: xB ?? length, type: 'roller' }],
      loads: [{ kind: 'point', x: xL, mag: -1, loadType: 'live' }]
    });
    if (!res) return { x: xL, y: 0 };
    const idx = Math.min(Math.round(targetX / length * 500), 500);
    const y = quantity === 'shear'      ? res.shear[idx]
            : quantity === 'moment'     ? res.moment[idx]
            : quantity === 'axial'      ? res.normal[idx]
            : quantity === 'deflection' ? res.deflection[idx] * 1000
            : res.moment[idx];
    return { x: xL, y };
  });

  // Connected integrals: area under positive and negative zones
  const dx = length / (nPts - 1);
  let posArea = 0, negArea = 0;
  for (let i = 1; i < pts.length; i++) {
    const area = 0.5 * (pts[i-1].y + pts[i].y) * dx;
    if (area >= 0) posArea += area; else negArea += area;
  }

  // Critical load positions (IL sign changes = zone boundaries)
  const zones = [];
  let zoneStart = 0, zoneSign = Math.sign(pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    const s = Math.sign(pts[i].y);
    if (s !== 0 && s !== zoneSign) {
      zones.push({ start: zoneStart, end: pts[i].x, sign: zoneSign, area: pts.slice(Math.round(zoneStart/dx), i).reduce((a,p,j,arr) => a + (j>0?0.5*(arr[j-1].y+p.y)*dx:0), 0) });
      zoneStart = pts[i].x; zoneSign = s;
    }
  }

  return { pts, posArea, negArea, totalArea: posArea + negArea, dx, nPts, zones };
}

// Moving load integral: effect as load traverses the beam
// Returns array of {x: load_position, response: current_effect_at_target}
export function computeMovingLoadResponse(length, EI, xA, xB, targetX, quantity, loadMag, distLoad=0) {
  const nPts = 201;
  return Array.from({ length: nPts }, (_, k) => {
    const xL = k * length / (nPts - 1);
    // Point load + any preceding distributed portion
    const res = solveBeam({
      length, EI,
      supports: [{ x: xA, type: 'pin' }, { x: xB ?? length, type: 'roller' }],
      loads: [{ kind: 'point', x: xL, mag: -loadMag, loadType: 'live' }]
    });
    if (!res) return { x: xL, response: 0 };
    const idx = Math.min(Math.round(targetX / length * 500), 500);
    const response = quantity === 'shear'      ? res.shear[idx]
                   : quantity === 'moment'     ? res.moment[idx]
                   : quantity === 'deflection' ? res.deflection[idx] * 1000
                   : res.moment[idx];
    return { x: xL, response };
  });
}

// ── BEAM SOLVER ───────────────────────────────────────────────────────────────
export function solveBeam({ length, EI, supports, loads }) {
  if (!supports?.length || !length) return null;
  const N = 500, dx = length / N;
  const xs = Array.from({ length: N+1 }, (_, i) => i * dx);
  const pts  = loads?.filter(l => l.kind === 'point') || [];
  const dsts = loads?.filter(l => l.kind === 'dist')  || [];
  const axls = loads?.filter(l => l.kind === 'axial') || [];
  const sorted = [...supports].sort((a,b) => a.x - b.x);
  const xA = sorted[0].x;
  const xB = sorted.length > 1 ? sorted[sorted.length-1].x : null;

  // ΣFy=0, ΣM@A=0
  let totalV=0, momA=0;
  pts.forEach(f  => { totalV+=f.mag;                        momA+=f.mag*(f.x-xA); });
  dsts.forEach(d => { const r=d.mag*(d.x2-d.x1),xc=(d.x1+d.x2)/2; totalV+=r; momA+=r*(xc-xA); });
  let RA=0, RB=0;
  const span=xB!==null?xB-xA:0;
  if(span>0.001){ RB=-momA/span; RA=-totalV-RB; } else RA=-totalV;

  // Shear: left→right
  const shear=xs.map(x=>{
    let V=0;
    if(x>=xA) V+=RA;
    if(xB!==null&&x>=xB) V+=RB;
    pts.forEach(f=>{if(x>=f.x) V+=f.mag;});
    dsts.forEach(d=>{if(x>d.x1) V+=d.mag*Math.min(x-d.x1,d.x2-d.x1);});
    return V;
  });

  // Moment: ΔM=∫V dx (area of shear diagram)
  const moment=[0];
  for(let i=1;i<=N;i++) moment.push(moment[i-1]+0.5*(shear[i-1]+shear[i])*dx);

  // Axial
  const normal=xs.map(x=>axls.reduce((s,f)=>x>=f.x?s+f.mag:s,0));

  // Slope: θ=∫(M/EI)dx
  const theta=[0];
  for(let i=1;i<=N;i++) theta.push(theta[i-1]+0.5*(moment[i-1]+moment[i])*dx/EI);

  // Deflection: δ=∫θ dx (double integration)
  const deflRaw=[0];
  for(let i=1;i<=N;i++) deflRaw.push(deflRaw[i-1]+0.5*(theta[i-1]+theta[i])*dx);

  // BCs: δ=0 at supports (apply slope correction)
  const iA=Math.min(Math.round(xA/length*N),N), dA=deflRaw[iA];
  let slope=0;
  if(xB!==null){const iB=Math.min(Math.round(xB/length*N),N);slope=(deflRaw[iB]-dA)/(xB-xA);}
  const deflection=deflRaw.map((v,i)=>v-dA-slope*xs[i]);

  // Curvature κ=M/EI (from moment — same chain)
  const curvature=moment.map(m=>m/EI);

  const maxV=shear.reduce((m,v)=>Math.abs(v)>Math.abs(m)?v:m,0);
  const maxM=moment.reduce((m,v)=>Math.abs(v)>Math.abs(m)?v:m,0);
  const maxD=deflection.reduce((m,v)=>Math.abs(v)>Math.abs(m)?v:m,0);
  const maxN=normal.reduce((m,v)=>Math.abs(v)>Math.abs(m)?v:m,0);

  const inflections=[];
  for(let i=1;i<=N;i++) if(moment[i-1]*moment[i]<0) inflections.push(xs[i]);
  const shearZeros=[];
  for(let i=1;i<=N;i++){
    if(shear[i-1]*shear[i]<=0&&Math.abs(shear[i-1]-shear[i])<Math.abs(maxV)*2+0.01){
      const frac=Math.abs(shear[i-1])/(Math.abs(shear[i-1])+Math.abs(shear[i])+1e-9);
      shearZeros.push(xs[i-1]+frac*dx);
    }
  }

  // Energy integrals (strain energy)
  // U_bending = ∫M²/(2EI)dx, U_shear = ∫V²/(2GA)dx (approx)
  let U_bending=0, U_shear=0;
  for(let i=1;i<=N;i++){
    U_bending += 0.5*(moment[i-1]**2+moment[i]**2)/(2*EI)*dx;
    U_shear   += 0.5*(shear[i-1]**2+shear[i]**2)/(2*EI*0.833)*dx; // approx
  }

  return {
    xs,shear,moment,normal,deflection,theta,curvature,
    RA,RB,xA,xB,maxV,maxM,maxD,maxN,
    inflections,shearZeros,N,dx,length,EI,
    U_bending,U_shear
  };
}

// ── ASCE 7-22 ─────────────────────────────────────────────────────────────────
export const ASCE_LOADS={
  dead:     {label:'Dead (D)',    color:'#8B7355',factor:1.2,symbol:'D'},
  live:     {label:'Live (L)',    color:'#00D4FF',factor:1.6,symbol:'L'},
  roof_live:{label:'Roof Lr',    color:'#00AADD',factor:1.6,symbol:'Lr'},
  snow:     {label:'Snow (S)',    color:'#AADDFF',factor:1.6,symbol:'S'},
  wind:     {label:'Wind (W)',    color:'#00FF88',factor:1.0,symbol:'W'},
  seismic:  {label:'Seismic (E)',color:'#FF4B4B',factor:1.0,symbol:'E'},
  rain:     {label:'Rain (R)',    color:'#4488FF',factor:1.6,symbol:'R'},
};
export const LOAD_COMBINATIONS=[
  {id:'lc1',label:'1.4D',                        factors:{dead:1.4}},
  {id:'lc2',label:'1.2D + 1.6L',                 factors:{dead:1.2,live:1.6}},
  {id:'lc3',label:'1.2D + 1.6S + L',             factors:{dead:1.2,snow:1.6,live:1.0}},
  {id:'lc4',label:'1.2D + 1.0W + L + 0.5S',      factors:{dead:1.2,wind:1.0,live:1.0,snow:0.5}},
  {id:'lc5',label:'0.9D + 1.0W',                 factors:{dead:0.9,wind:1.0}},
  {id:'lc6',label:'1.2D + 1.0E + L',             factors:{dead:1.2,seismic:1.0,live:1.0}},
  {id:'lc7',label:'0.9D + 1.0E',                 factors:{dead:0.9,seismic:1.0}},
];
export function calcWindPressure({V,Kz=0.85,Kzt=1.0,Kd=0.85,G=0.85,Cp=0.8,qI=1.0}){
  const qz=0.00256*Kz*Kzt*Kd*V*V*qI,p=qz*G*Cp;
  return {qz:+qz.toFixed(3),p:+p.toFixed(3),kPa:+(p*0.04788).toFixed(3)};
}
export function calcSnowLoad({pg,Ce=1.0,Ct=1.0,Is=1.0,Cs=1.0}){
  const pf=0.7*Ce*Ct*Is*pg*Cs;
  return {pf:+pf.toFixed(3),kPa:+(pf*0.04788).toFixed(3)};
}
export function calcSeismicLoad({SDS,R,Ie=1.0,W}){
  const Cs=Math.min(SDS/(R/Ie),0.5*SDS),Vb=Cs*W;
  return {Cs:+Cs.toFixed(4),V:+Vb.toFixed(2)};
}
export function applyLoadCombination(loads,comboFactors){
  return loads.map(l=>({...l,mag:l.mag*(comboFactors[l.loadType]??1.0)}));
}
export const defaultLoad=()=>({id:Math.random().toString(36).slice(2),kind:'point',x:3,mag:-20,loadType:'dead',label:''});
export const defaultSide=(length=6)=>({length,EI:50000,
  supports:[{x:0,type:'pin'},{x:length,type:'roller'}],
  loads:[{id:'l1',kind:'point',x:length/2,mag:-20,loadType:'dead',label:'P'}]
});
export const SIDE_META=[
  {key:'plan', label:'2D Analysis',icon:'📐',color:'#00D4FF',desc:'Single beam — N/V/M/δ'},
  {key:'north',label:'North',     icon:'↑', color:'#00D4FF',desc:'North elevation'},
  {key:'south',label:'South',     icon:'↓', color:'#FFB800',desc:'South elevation'},
  {key:'west', label:'West',      icon:'←', color:'#00FF88',desc:'West elevation'},
  {key:'east', label:'East',      icon:'→', color:'#A855F7',desc:'East elevation'},
  {key:'top',  label:'Top/Roof',  icon:'⊙', color:'#FF6B6B',desc:'Plan / roof view'},
  {key:'3d',   label:'3D Frame',  icon:'🏗', color:'#F0A500',desc:'3D + loads + IL'},
];
