import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  solveBeam, computeInfluenceLine, computeMovingLoadResponse,
  computeStressField, checkYield, calcSection,
  calcWindPressure, calcSnowLoad, calcSeismicLoad,
  defaultSide, defaultLoad, SIDE_META, ASCE_LOADS, LOAD_COMBINATIONS,
  MATERIALS, SECTIONS, applyLoadCombination
} from './didsEngine';
import { drawDiagram, drawBeam, draw3DFrame, CLR } from './didsDrawing';

const T = CLR;
const DIAG_DEFS = [
  { key:'normal',     label:'N (kN) — Axial Force',          color:T.normal },
  { key:'shear',      label:'V (kN) — Shear  [ΔV=–∫w dx]',  color:T.shear },
  { key:'moment',     label:'M (kN·m) — Moment [ΔM=∫V dx]', color:T.moment },
  { key:'deflection', label:'δ (mm/EI) — Deflection [∫∫M/EI]', color:T.deflection },
  { key:'curvature',  label:'κ (1/m) — Curvature [M/EI]',   color:'#FF9B4D' },
];
const LC = { dead:'#8B7060',live:'#00D4FF',roof_live:'#00AAEE',snow:'#AADEFF',wind:'#00FF88',seismic:'#FF4B4B',rain:'#4488FF' };
const MAT_TYPE_COLOR = { steel:'#4A9EFF', concrete:'#AABB88', composite:'#FF6B9D', timber:'#CC8844', aluminum:'#C8D8E8' };

// ─── SHARED STYLES ─────────────────────────────────────────────────────────────
const S = {
  root: { background:T.bg, minHeight:'100vh', color:T.tp, fontFamily:"'Inter','JetBrains Mono',sans-serif", fontSize:13 },
  hdr:  { background:T.panel, borderBottom:`1px solid ${T.border}`, padding:'9px 20px', display:'flex', alignItems:'center', gap:12, position:'sticky', top:0, zIndex:100 },
  tabs: { display:'flex', background:T.panel, borderBottom:`1px solid ${T.border}`, padding:'0 14px', overflowX:'auto', gap:2 },
  body: { padding:'16px 20px', maxWidth:1200, margin:'0 auto' },
  panel:{ background:T.panel, border:`1px solid ${T.border}`, borderRadius:12, padding:16, marginBottom:12 },
  card: { background:T.card,  border:`1px solid ${T.border}`, borderRadius:8,  padding:'9px 12px' },
  ctrl: { background:T.card,  border:`1px solid ${T.border}`, borderRadius:8,  padding:'9px 11px', display:'flex', flexDirection:'column', gap:5 },
  lbl:  { fontSize:10, color:T.ts, marginBottom:2, fontFamily:"'JetBrains Mono',monospace", letterSpacing:'0.05em' },
  inp:  { width:'100%', padding:'5px 8px', background:T.bg, border:`1px solid ${T.border}`, borderRadius:5, color:T.tp, fontSize:12, fontFamily:"'JetBrains Mono',monospace", outline:'none', boxSizing:'border-box' },
  sel:  { width:'100%', padding:'5px 8px', background:T.bg, border:`1px solid ${T.border}`, borderRadius:5, color:T.tp, fontSize:12, fontFamily:"'JetBrains Mono',monospace", outline:'none' },
  row:  { display:'flex', gap:7, alignItems:'flex-end' },
  flex: { display:'flex', gap:12, flexWrap:'wrap' },
  mets: { display:'flex', gap:7, flexWrap:'wrap', marginBottom:12 },
  diags:{ display:'flex', flexDirection:'column', gap:4 },
  dWrap:{ background:T.card, border:`1px solid ${T.border}`, borderRadius:6, padding:'3px 6px' },
  note: { fontSize:10, color:T.ts, lineHeight:1.75, fontFamily:"'JetBrains Mono',monospace" },
  mono: { fontFamily:"'JetBrains Mono',monospace" },
};
const btn=(c,sm)=>({ padding:sm?'4px 10px':'9px 0', width:sm?'auto':'100%', background:c+'22',
  border:`${sm?1:2}px solid ${c}`, borderRadius:sm?6:8, color:c, cursor:'pointer',
  fontFamily:"'JetBrains Mono',monospace", fontSize:sm?11:13, fontWeight:700, transition:'all 0.15s' });

function MetricCard({ label, value, unit, color, sub }) {
  return (
    <div style={{ ...S.card, minWidth:84 }}>
      <div style={S.lbl}>{label}</div>
      <div style={{ fontSize:15, fontWeight:700, color, ...S.mono }}>{typeof value==='number'?value.toFixed(3):value??'—'}</div>
      <div style={{ fontSize:9, color:T.tm }}>{unit}</div>
      {sub && <div style={{ fontSize:9, color:T.ts, marginTop:2 }}>{sub}</div>}
    </div>
  );
}
function TabBtn({ label, icon, active, color, solved, onClick }) {
  return (
    <button onClick={onClick} style={{ padding:'9px 15px', border:'none', background:'transparent',
      borderBottom:active?`2px solid ${color}`:'2px solid transparent',
      color:active?color:T.ts, fontFamily:"'JetBrains Mono',monospace", fontSize:11,
      fontWeight:active?700:400, cursor:'pointer', display:'flex', alignItems:'center', gap:4, whiteSpace:'nowrap' }}>
      <span>{icon}</span><span>{label}</span>
      {solved && <span style={{ fontSize:9, color:T.green }}>✓</span>}
    </button>
  );
}

// ─── CANVAS COMPONENTS ────────────────────────────────────────────────────────
function BeamCanvas({ cfg, color, result }) {
  const ref = useRef();
  useEffect(() => { if (ref.current) drawBeam(ref.current, cfg, color, result); }, [cfg, color, result]);
  return <canvas ref={ref} width={640} height={188}
    style={{ display:'block', width:'100%', height:'auto', borderRadius:8, border:`1px solid ${T.border}` }} />;
}
function DiagCanvas({ data, color, label, inflections, length, height=96 }) {
  const ref = useRef();
  useEffect(() => {
    if (!ref.current || !data) return;
    const step = Math.max(1, Math.floor(data.length/260));
    drawDiagram(ref.current, data.filter((_,i)=>i%step===0), color, label, { inflections, length });
  }, [data, color, label, inflections, length]);
  return <canvas ref={ref} width={660} height={height} style={{ display:'block', width:'100%' }} />;
}

// ─── LOAD EDITOR ──────────────────────────────────────────────────────────────
function LoadEditor({ loads, onChange, beamLength }) {
  const add = k => onChange([...loads, { ...defaultLoad(), kind:k, x:beamLength/2, x1:0, x2:beamLength, id:Math.random().toString(36).slice(2) }]);
  const upd = (id,k,v) => onChange(loads.map(l=>l.id===id?{...l,[k]:v}:l));
  const del = id => onChange(loads.filter(l=>l.id!==id));
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:5 }}>
      <div style={{ display:'flex', gap:5, flexWrap:'wrap' }}>
        {[['point','#FF4B4B','Pt'],['dist','#FFB800','Dist'],['axial','#00D4FF','Axial']].map(([k,c,lb])=>(
          <button key={k} style={btn(c,true)} onClick={()=>add(k)}>+ {lb}</button>
        ))}
      </div>
      {loads.map(l=>(
        <div key={l.id} style={{ ...S.card, padding:'6px 9px', borderColor:(LC[l.loadType]||T.border)+'55' }}>
          <div style={{ display:'flex', gap:5, flexWrap:'wrap', alignItems:'center' }}>
            <span style={{ fontSize:9, color:LC[l.loadType], minWidth:32, ...S.mono }}>{l.kind.toUpperCase()}</span>
            <select style={{ ...S.sel, width:100 }} value={l.loadType} onChange={e=>upd(l.id,'loadType',e.target.value)}>
              {Object.entries(ASCE_LOADS).map(([k,v])=><option key={k} value={k}>{v.symbol}:{k}</option>)}
            </select>
            {l.kind==='dist'?(<>
              <input style={{ ...S.inp, width:48 }} type="number" value={l.x1} step="0.5" placeholder="x₁" onChange={e=>upd(l.id,'x1',+e.target.value)}/>
              <input style={{ ...S.inp, width:48 }} type="number" value={l.x2} step="0.5" placeholder="x₂" onChange={e=>upd(l.id,'x2',+e.target.value)}/>
              <input style={{ ...S.inp, width:58 }} type="number" value={l.mag} step="1" placeholder="w kN/m" onChange={e=>upd(l.id,'mag',+e.target.value)}/>
            </>):(<>
              <input style={{ ...S.inp, width:52 }} type="number" value={l.x} step="0.5" placeholder="x" onChange={e=>upd(l.id,'x',+e.target.value)}/>
              <input style={{ ...S.inp, width:62 }} type="number" value={l.mag} step="5" placeholder="kN" onChange={e=>upd(l.id,'mag',+e.target.value)}/>
            </>)}
            <input style={{ ...S.inp, width:52 }} value={l.label||''} placeholder="tag" onChange={e=>upd(l.id,'label',e.target.value)}/>
            <button style={{ ...btn('#FF4B4B',true), padding:'2px 7px' }} onClick={()=>del(l.id)}>✕</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function SupportEditor({ supports, onChange, beamLength }) {
  const add = () => onChange([...supports, { x:beamLength/2, type:'pin' }]);
  const upd = (i,k,v) => onChange(supports.map((s,idx)=>idx===i?{...s,[k]:v}:s));
  const del = i => onChange(supports.filter((_,idx)=>idx!==i));
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
      {supports.map((s,i)=>(
        <div key={i} style={{ display:'flex', gap:5, alignItems:'center' }}>
          <input style={{ ...S.inp, width:56 }} type="number" value={s.x} step="0.5" onChange={e=>upd(i,'x',+e.target.value)}/>
          <select style={{ ...S.sel, flex:1 }} value={s.type} onChange={e=>upd(i,'type',e.target.value)}>
            {['pin','roller','fixed','free'].map(t=><option key={t} value={t}>{t}</option>)}
          </select>
          <button style={{ ...btn('#FF4B4B',true), padding:'2px 7px' }} onClick={()=>del(i)}>✕</button>
        </div>
      ))}
      <button style={btn('#3A8EFF',true)} onClick={add}>+ Support</button>
    </div>
  );
}

// ─── MATERIAL + SECTION PANEL ──────────────────────────────────────────────────
function MaterialPanel({ cfg, setCfg, result }) {
  const [matKey, setMatKey]   = useState('A36 Steel');
  const [sectKey, setSectKey] = useState('W18x50');
  const [customDims, setCustomDims] = useState({ b:200, d:400, t:12 });
  const [stressField, setStressField] = useState(null);
  const [yieldCheck, setYieldCheck]   = useState(null);
  const sfRef = useRef();

  const mat  = MATERIALS[matKey];
  const sect = SECTIONS[sectKey];
  const isCustom = ['W-Custom','Rectangle','Circle'].includes(sectKey);

  const computedSection = useMemo(()=>{
    if (!isCustom) return sect;
    const type = sectKey==='Rectangle'?'rect':sectKey==='Circle'?'circ':'W';
    return { ...sect, ...calcSection(type, customDims) };
  }, [sectKey, customDims, sect, isCustom]);

  // Auto-compute EI when material + section selected
  const EI_kNm2 = useMemo(()=>{
    if (!mat || !computedSection?.Ix) return cfg.EI;
    const EI = mat.E * 1e6 * computedSection.Ix * 1e-12; // GPa×mm⁴ → kN·m²
    return +EI.toFixed(0);
  }, [mat, computedSection]);

  const applyMaterial = () => setCfg({ ...cfg, EI: EI_kNm2 });

  const computeStress = () => {
    if (!result || !computedSection?.Ix || !computedSection?.A) return;
    const sf = computeStressField(result, computedSection, mat.E);
    const yc = checkYield(sf, mat);
    setStressField(sf);
    setYieldCheck(yc);
    // Draw stress diagram
    setTimeout(()=>{
      if (!sfRef.current || !sf) return;
      const step = Math.max(1,Math.floor(sf.length/260));
      drawDiagram(sfRef.current, sf.filter((_,i)=>i%step===0).map(p=>p.sigma_bot/1000), '#FF9B4D','σ_bot (MPa)');
    },0);
  };

  const sigMax = stressField ? Math.max(...stressField.map(p=>Math.abs(p.sigma_bot)))/1000 : null;
  const tauMax = stressField ? Math.max(...stressField.map(p=>p.tau))/1000 : null;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
      <div style={{ ...S.lbl, color:T.cyan, fontSize:11 }}>MATERIAL + SECTION → EI COMPUTATION</div>
      <div style={S.flex}>
        {/* Material picker */}
        <div style={{ ...S.ctrl, flex:1, minWidth:200 }}>
          <div style={S.lbl}>Material</div>
          <select style={S.sel} value={matKey} onChange={e=>setMatKey(e.target.value)}>
            {Object.entries(MATERIALS).reduce((acc,[k,v])=>{
              const grp = acc.find(g=>g.type===v.type);
              if (grp) grp.items.push([k,v]); else acc.push({type:v.type,items:[[k,v]]});
              return acc;
            },[]).map(g=>(
              <optgroup key={g.type} label={g.type.toUpperCase()}>
                {g.items.map(([k,v])=><option key={k} value={k}>{k}</option>)}
              </optgroup>
            ))}
          </select>
          {mat && (
            <div style={{ fontSize:10, lineHeight:1.8, ...S.mono, borderTop:`1px solid ${T.border}`, paddingTop:5, marginTop:2 }}>
              <span style={{ color:MAT_TYPE_COLOR[mat.type]||T.ts }}>■ {mat.type.toUpperCase()}</span><br/>
              E = <b style={{ color:T.cyan }}>{mat.E} GPa</b> &nbsp; G = {mat.G} GPa<br/>
              {mat.fy&&<>fy = <b style={{ color:T.green }}>{mat.fy} MPa</b> &nbsp;</>}
              fu = <b style={{ color:T.amber }}>{mat.fu} MPa</b><br/>
              ρ = {mat.rho} kg/m³ &nbsp; ν = {mat.nu}<br/>
              α = {mat.alpha?.toExponential(1)} /°C
            </div>
          )}
        </div>

        {/* Section picker */}
        <div style={{ ...S.ctrl, flex:1, minWidth:200 }}>
          <div style={S.lbl}>Cross Section</div>
          <select style={S.sel} value={sectKey} onChange={e=>setSectKey(e.target.value)}>
            {Object.entries(SECTIONS).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}
          </select>
          {isCustom && (
            <div style={S.row}>
              {['b','d','t'].map(k=>(
                <div key={k} style={{ flex:1 }}>
                  <div style={S.lbl}>{k} (mm)</div>
                  <input style={S.inp} type="number" value={customDims[k]} step="10" onChange={e=>setCustomDims(p=>({...p,[k]:+e.target.value}))}/>
                </div>
              ))}
            </div>
          )}
          {computedSection?.Ix && (
            <div style={{ fontSize:10, lineHeight:1.8, ...S.mono, borderTop:`1px solid ${T.border}`, paddingTop:5, marginTop:2 }}>
              A = {computedSection.A?.toFixed(0)} mm² &nbsp; d = {computedSection.d?.toFixed(0)} mm<br/>
              Ix = <b style={{ color:T.cyan }}>{computedSection.Ix?.toExponential(3)} mm⁴</b><br/>
              Sx = {computedSection.Sx?.toExponential(3)} mm³<br/>
              Zx = {computedSection.Zx?.toExponential(3)} mm³<br/>
              EI = <b style={{ color:T.amber }}>{EI_kNm2?.toLocaleString()} kN·m²</b>
            </div>
          )}
        </div>

        {/* Apply + stress */}
        <div style={{ ...S.ctrl, minWidth:160 }}>
          <div style={S.lbl}>COMPUTED EI</div>
          <div style={{ fontSize:18, fontWeight:700, color:T.amber, ...S.mono }}>{EI_kNm2?.toLocaleString()}</div>
          <div style={{ fontSize:9, color:T.ts }}>kN·m²</div>
          <button style={{ ...btn(T.amber,true), marginTop:4 }} onClick={applyMaterial}>
            → Apply EI to Beam
          </button>
          {result && (
            <button style={{ ...btn(T.pink,true), marginTop:4 }} onClick={computeStress}>
              → Compute Stress/Strain
            </button>
          )}
          {yieldCheck && (
            <div style={{ fontSize:10, marginTop:6, lineHeight:1.7, ...S.mono,
              color:yieldCheck.passes?T.green:T.red,
              borderLeft:`3px solid ${yieldCheck.passes?T.green:T.red}`, paddingLeft:6 }}>
              <b>{yieldCheck.passes?'✓ ELASTIC':'✗ YIELDING'}</b><br/>
              Demand/Capacity:<br/>
              Bending: {(yieldCheck.DCR_bending*100).toFixed(1)}%<br/>
              Shear: {(yieldCheck.DCR_shear*100).toFixed(1)}%
            </div>
          )}
        </div>
      </div>

      {/* Stress results */}
      {stressField && (
        <div style={S.flex}>
          {[
            ['σ_top_max', Math.max(...stressField.map(p=>Math.abs(p.sigma_top)))/1000, 'MPa', T.red],
            ['σ_bot_max', Math.max(...stressField.map(p=>Math.abs(p.sigma_bot)))/1000, 'MPa', T.amber],
            ['τ_max',     Math.max(...stressField.map(p=>p.tau))/1000,                 'MPa', T.shear],
            ['ε_max',     Math.max(...stressField.map(p=>Math.abs(p.eps_bot)))*1e6,    'με', T.cyan],
            ['κ_max',     Math.max(...stressField.map(p=>Math.abs(p.kappa)))*1000,     '×10⁻³/m', T.deflection],
          ].map(([l,v,u,c])=><MetricCard key={l} label={l} value={v} unit={u} color={c}/>)}
          <div style={{ ...S.dWrap, flex:1, minWidth:260 }}>
            <canvas ref={sfRef} width={440} height={88} style={{ display:'block', width:'100%' }}/>
          </div>
        </div>
      )}

      {stressField && (
        <div style={{ ...S.note, borderLeft:`2px solid ${T.cyan}`, paddingLeft:8, color:T.ts }}>
          <b style={{ color:T.cyan }}>Elasticity chain:</b> M(x) → σ(x) = M·c/I + N/A &nbsp;|&nbsp;
          τ(x) = V·Q/(I·b) &nbsp;|&nbsp; ε(x) = σ/E &nbsp;|&nbsp; κ(x) = M/EI = d²δ/dx² &nbsp;|&nbsp;
          All derived from integration of loads → V → M → δ.
        </div>
      )}
    </div>
  );
}

// ─── CONNECTED INFLUENCE LINE + MOVING LOAD ───────────────────────────────────
function ConnectedILPanel({ cfg, result }) {
  const ilCanvasRef   = useRef();
  const mlCanvasRef   = useRef();
  const envCanvasRef  = useRef();
  const [qty,      setQty]      = useState('moment');
  const [tx,       setTx]       = useState(cfg.length/2);
  const [pLoad,    setPLoad]    = useState(100);
  const [ilData,   setIlData]   = useState(null);
  const [mlData,   setMlData]   = useState(null);
  const [loadPos,  setLoadPos]  = useState(0);
  const [isAnim,   setIsAnim]   = useState(false);
  const animRef = useRef(null);

  const xA = result?.xA ?? 0;
  const xB = result?.xB ?? cfg.length;
  const EI = cfg.EI;
  const L  = cfg.length;
  const unit = qty==='moment'?'kN·m':qty==='shear'?'kN':qty==='deflection'?'mm/EI':'kN';

  const compute = () => {
    const il = computeInfluenceLine(L, EI, xA, xB, tx, qty);
    const ml = computeMovingLoadResponse(L, EI, xA, xB, tx, qty, pLoad);
    setIlData(il); setMlData(ml);
    setTimeout(()=>{
      // IL diagram
      if (ilCanvasRef.current) {
        const step=Math.max(1,Math.floor(il.pts.length/200));
        drawDiagram(ilCanvasRef.current, il.pts.filter((_,i)=>i%step===0).map(p=>p.y),
          T.purple, `IL_${qty} @ x=${tx}m`, {length:L});
      }
      // Moving load response diagram
      if (mlCanvasRef.current) {
        const step=Math.max(1,Math.floor(ml.length/200));
        drawDiagram(mlCanvasRef.current, ml.filter((_,i)=>i%step===0).map(p=>p.response),
          T.cyan, `${qty} at x=${tx}m as P@${pLoad}kN moves`, {length:L});
      }
      // Envelope (max absolute value at each x of beam from moving load across all positions)
      if (envCanvasRef.current && result) {
        // Build response envelope at each beam station
        const nSt=101;
        const envelope=Array.from({length:nSt},(_,si)=>{
          const xt=si*L/(nSt-1);
          const ilPt=computeInfluenceLine(L,EI,xA,xB,xt,qty);
          return Math.max(...ilPt.pts.map(p=>Math.abs(p.y)))*pLoad;
        });
        const step=Math.max(1,Math.floor(envelope.length/200));
        drawDiagram(envCanvasRef.current, envelope.filter((_,i)=>i%step===0),
          '#FF9B4D', `ENVELOPE: max |${qty}| at each station (P=${pLoad}kN moving)`, {length:L});
      }
    }, 0);
  };

  // Animate moving load
  const toggleAnim = () => {
    if (isAnim) { cancelAnimationFrame(animRef.current); setIsAnim(false); return; }
    setIsAnim(true);
    let pos = 0;
    const tick = () => {
      pos = (pos + L/160) % (L+0.1);
      setLoadPos(parseFloat(pos.toFixed(2)));
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
  };
  useEffect(()=>()=>cancelAnimationFrame(animRef.current),[]);

  // Current response from IL at animated load position
  const currentResponse = useMemo(()=>{
    if (!ilData) return null;
    const idx = Math.min(Math.round(loadPos/L*(ilData.pts.length-1)), ilData.pts.length-1);
    return ilData.pts[idx]?.y * pLoad;
  }, [ilData, loadPos, pLoad, L]);

  const posMax  = ilData ? Math.max(...ilData.pts.map(p=>p.y)) * pLoad : null;
  const negMax  = ilData ? Math.min(...ilData.pts.map(p=>p.y)) * pLoad : null;
  const posArea = ilData?.posArea ?? null;
  const negArea = ilData?.negArea ?? null;

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
      <div style={{ ...S.lbl, color:T.purple, fontSize:11 }}>
        INFLUENCE LINES + CONNECTED MOVING LOAD INTEGRALS
      </div>

      {/* Controls */}
      <div style={S.flex}>
        <div style={{ ...S.ctrl, minWidth:200 }}>
          <div style={S.lbl}>Quantity</div>
          <select style={S.sel} value={qty} onChange={e=>setQty(e.target.value)}>
            <option value="shear">Shear V</option>
            <option value="moment">Moment M</option>
            <option value="axial">Axial N</option>
            <option value="deflection">Deflection δ</option>
          </select>
          <div style={S.lbl}>Target x (m)</div>
          <input style={S.inp} type="number" value={tx} step="0.5" max={L} onChange={e=>setTx(+e.target.value)}/>
          <div style={S.lbl}>Moving load P (kN)</div>
          <input style={S.inp} type="number" value={pLoad} step="10" onChange={e=>setPLoad(+e.target.value)}/>
          <button style={btn(T.purple)} onClick={compute}>⚡ Compute All</button>
          {ilData && (
            <button style={{ ...btn(isAnim?T.red:T.green,true), marginTop:4 }} onClick={toggleAnim}>
              {isAnim?'⏹ Stop':'▶ Animate Load'}
            </button>
          )}
        </div>

        {/* IL results */}
        {ilData && (
          <div style={{ flex:1, minWidth:240, display:'flex', flexDirection:'column', gap:6 }}>
            <div style={S.flex}>
              {[
                ['Max+',  posMax,  unit, T.green,  'load at +IL zone'],
                ['Max−',  negMax,  unit, T.red,    'load at −IL zone'],
                ['∫⁺ IL', posArea, 'm·'+unit, T.cyan, 'positive area'],
                ['∫⁻ IL', negArea, 'm·'+unit, T.purple,'negative area'],
                ...(isAnim&&currentResponse!==null?[['Now', currentResponse, unit, T.amber, `P@${loadPos.toFixed(1)}m`]]:[]),
              ].map(([l,v,u,c,s])=>(
                v!==null&&<MetricCard key={l} label={l} value={v} unit={u} color={c} sub={s}/>
              ))}
            </div>
            {/* Zone table */}
            {ilData.zones.length > 0 && (
              <div style={{ ...S.card, fontSize:9, ...S.mono, lineHeight:1.7 }}>
                <div style={{ ...S.lbl, color:T.purple, marginBottom:3 }}>IL CRITICAL ZONES</div>
                <table style={{ width:'100%', borderCollapse:'collapse' }}>
                  <thead><tr style={{ color:T.ts }}>
                    <td style={{ padding:'1px 5px' }}>Zone</td>
                    <td>Start</td><td>End</td><td>Sign</td><td>∫ Area</td>
                  </tr></thead>
                  <tbody>
                    {ilData.zones.map((z,i)=>(
                      <tr key={i} style={{ color:z.sign>0?T.green:T.red }}>
                        <td style={{ padding:'1px 5px' }}>Z{i+1}</td>
                        <td>{z.start.toFixed(2)}m</td>
                        <td>{z.end.toFixed(2)}m</td>
                        <td>{z.sign>0?'+':'−'}</td>
                        <td>{(z.area*pLoad).toFixed(3)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Diagrams */}
      {ilData && (<>
        <div style={S.dWrap}><canvas ref={ilCanvasRef} width={660} height={90} style={{ display:'block', width:'100%' }}/></div>
        <div style={S.dWrap}><canvas ref={mlCanvasRef} width={660} height={90} style={{ display:'block', width:'100%' }}/></div>
        <div style={S.dWrap}><canvas ref={envCanvasRef} width={660} height={90} style={{ display:'block', width:'100%' }}/></div>
      </>)}

      <div style={{ ...S.note, borderLeft:`2px solid ${T.purple}`, paddingLeft:8, color:T.ts }}>
        <b style={{ color:T.purple }}>Connected integral chain:</b><br/>
        IL η(x_L) = response at x_t when P=1kN at x_L &nbsp;|&nbsp; η computed by solveBeam for each x_L<br/>
        Moving load: R(x_L,t) = η(x_L) × P(t) &nbsp;|&nbsp;
        Max effect = max|η| × P = {posMax!==null?Math.max(Math.abs(posMax),Math.abs(negMax||0)).toFixed(2):'—'} {unit}<br/>
        Envelope = max|R| over all load positions at each beam station.<br/>
        Positive IL area ∫⁺η dx = {posArea?.toFixed(3)??'—'} m → load in positive zone gives additive effect.<br/>
        Integration chain: loads → V(x) → M(x) → EI·δ″(x) = M → δ(x) all connected.
      </div>
    </div>
  );
}

// ─── ELEVATION TAB ────────────────────────────────────────────────────────────
function ElevationTab({ meta, cfg, setCfg, result, setResult, prevResult, prevMeta, loadCombo }) {
  const handleSolve = () => {
    const res = solveBeam(cfg);
    if (!res) { alert('Need ≥2 supports.'); return; }
    setResult(res);
  };
  const applyCombo = () => {
    const lc = LOAD_COMBINATIONS.find(l=>l.id===loadCombo);
    if (!lc) return;
    setCfg({ ...cfg, loads:cfg.loads.map(l=>({...l,mag:l.mag*(lc.factors[l.loadType]??1.0)})) });
  };
  const ds = arr => arr?.filter((_,i)=>i%Math.max(1,Math.floor(arr.length/260))===0)||[];

  return (
    <div>
      {prevResult && prevMeta && (
        <div style={{ marginBottom:10, padding:'7px 12px', borderRadius:8,
          background:prevMeta.color+'0C', border:`1px dashed ${prevMeta.color}44`,
          fontSize:10, color:prevMeta.color, ...S.mono }}>
          ↗ {prevMeta.label}: RA={prevResult.RA.toFixed(2)}kN · RB={prevResult.RB?.toFixed(2)}kN ·
          Mmax={prevResult.maxM.toFixed(2)}kN·m · δmax={(prevResult.maxD*1000).toFixed(4)}mm/EI ·
          U_bend={prevResult.U_bending?.toFixed(4)}kN·m
        </div>
      )}
      <div style={S.panel}>
        {/* Header */}
        <div style={{ display:'flex', alignItems:'center', gap:9, marginBottom:14 }}>
          <div style={{ width:30, height:30, borderRadius:7, background:meta.color+'22',
            border:`1px solid ${meta.color}44`, display:'flex', alignItems:'center',
            justifyContent:'center', color:meta.color, fontSize:16 }}>{meta.icon}</div>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:meta.color }}>{meta.label}</div>
            <div style={{ fontSize:9, color:T.ts }}>{meta.desc}</div>
          </div>
          {result && <div style={{ marginLeft:'auto', padding:'3px 10px', background:T.green+'18',
            border:`1px solid ${T.green}33`, borderRadius:20, fontSize:9, color:T.green }}>✓ Solved</div>}
        </div>

        <div style={S.flex}>
          <div style={{ flex:1, minWidth:280 }}><BeamCanvas cfg={cfg} color={meta.color} result={result}/></div>
          <div style={{ width:274, flexShrink:0, display:'flex', flexDirection:'column', gap:7 }}>
            <div style={S.ctrl}>
              <div style={{ ...S.lbl, color:meta.color, fontSize:10 }}>BEAM PROPERTIES</div>
              <div style={S.row}>
                <div style={{ flex:1 }}><div style={S.lbl}>Length (m)</div>
                  <input style={S.inp} type="number" value={cfg.length} step="0.5" min="0.5"
                    onChange={e=>setCfg({...cfg,length:+e.target.value})}/></div>
                <div style={{ flex:1 }}><div style={S.lbl}>EI (kN·m²)</div>
                  <input style={S.inp} type="number" value={cfg.EI} step="5000"
                    onChange={e=>setCfg({...cfg,EI:+e.target.value})}/></div>
              </div>
            </div>
            <div style={S.ctrl}>
              <div style={{ ...S.lbl, color:T.support, fontSize:10 }}>SUPPORTS</div>
              <SupportEditor supports={cfg.supports} onChange={s=>setCfg({...cfg,supports:s})} beamLength={cfg.length}/>
            </div>
            <div style={S.ctrl}>
              <div style={{ ...S.lbl, color:T.red, fontSize:10 }}>LOADS (ASCE 7-22)</div>
              <LoadEditor loads={cfg.loads} onChange={l=>setCfg({...cfg,loads:l})} beamLength={cfg.length}/>
            </div>
            <button style={btn(T.amber,true)} onClick={applyCombo}>⚡ Apply ASCE Combo</button>
            <button style={btn(meta.color)} onClick={handleSolve}>⚡ SOLVE {meta.label.toUpperCase()}</button>
          </div>
        </div>

        {result && (<>
          {/* Metrics */}
          <div style={{ ...S.mets, marginTop:14 }}>
            {[
              ['RA',result.RA,'kN',meta.color],['RB',result.RB,'kN',meta.color],
              ['Vmax',result.maxV,'kN',T.shear],['Mmax',result.maxM,'kN·m',T.moment],
              ['Nmax',result.maxN,'kN',T.normal],
              ['δmax',(result.maxD*1000),'mm/EI',T.deflection],
              ['U_bend',result.U_bending,'kN·m',T.purple],
            ].map(([l,v,u,c])=><MetricCard key={l} label={l} value={v} unit={u} color={c}/>)}
          </div>

          {/* Inflection / zero shear */}
          {result.inflections.length>0&&(
            <div style={{ ...S.note, marginBottom:8, color:T.amber, borderLeft:`2px solid ${T.amber}`, paddingLeft:7 }}>
              Inflection pts: {result.inflections.map(x=>x.toFixed(2)+'m').join(', ')} &nbsp;|&nbsp;
              V=0 (Mmax) at: {result.shearZeros.map(x=>x.toFixed(2)+'m').join(', ')}
            </div>
          )}

          {/* Diagrams */}
          <div style={S.diags}>
            {DIAG_DEFS.map(({key,label,color})=>{
              const raw = key==='deflection' ? result.deflection?.map(d=>d*1000)
                        : key==='curvature'  ? result.curvature
                        : result[key];
              if (!raw) return null;
              return (
                <div key={key} style={S.dWrap}>
                  <DiagCanvas data={raw} color={color} label={label}
                    inflections={key==='moment'?result.inflections:[]} length={result.length}/>
                </div>
              );
            })}
          </div>

          {/* Integration note */}
          <div style={{ ...S.card, marginTop:9, borderColor:T.purple+'33', ...S.note, color:T.ts }}>
            <b style={{color:T.shear}}>V:</b> ΔV=–∫w dx + reactions &nbsp;|&nbsp;
            <b style={{color:T.moment}}>M:</b> ΔM=∫V dx (dM/dx=V) &nbsp;|&nbsp;
            <b style={{color:'#FF9B4D'}}>κ:</b> κ=M/EI=d²δ/dx² &nbsp;|&nbsp;
            <b style={{color:T.deflection}}>δ:</b> θ=∫κ dx, δ=∫θ dx (conjugate beam)<br/>
            Strain energy: U_bending=∫M²/2EI dx = {result.U_bending?.toFixed(4)} kN·m
          </div>

          {/* Material panel */}
          <div style={{ ...S.panel, background:T.card, marginTop:10, marginBottom:0 }}>
            <MaterialPanel cfg={cfg} setCfg={setCfg} result={result}/>
          </div>

          {/* Connected IL */}
          <div style={{ ...S.panel, background:T.card, marginTop:10, marginBottom:0 }}>
            <ConnectedILPanel cfg={cfg} result={result}/>
          </div>
        </>)}
      </div>
    </div>
  );
}

// ─── 3D FRAME TAB ──────────────────────────────────────────────────────────────
function FrameTab({ sides, results }) {
  const canvasRef = useRef();
  const animRef   = useRef(null);
  const [loadPos, setLoadPos] = useState(0);
  const [isAnim,  setIsAnim]  = useState(false);
  const [windMag, setWindMag] = useState(0);
  const [snowMag, setSnowMag] = useState(0);

  useEffect(()=>{
    if (canvasRef.current) draw3DFrame(canvasRef.current, sides, results, loadPos, isAnim, 0, snowMag>0, windMag, snowMag);
  }, [sides, results, loadPos, isAnim, windMag, snowMag]);

  const toggleAnim = () => {
    if (isAnim) { cancelAnimationFrame(animRef.current); setIsAnim(false); return; }
    setIsAnim(true);
    let pos=0; const len=sides[0]?.length||6;
    const tick=()=>{ pos=(pos+len/200)%(len+0.1); setLoadPos(parseFloat(pos.toFixed(2))); animRef.current=requestAnimationFrame(tick); };
    animRef.current=requestAnimationFrame(tick);
  };
  useEffect(()=>()=>cancelAnimationFrame(animRef.current),[]);

  const solvedCount = results.filter(Boolean).length;
  const totalRxn    = results.filter(Boolean).reduce((s,r)=>s+r.RA+(r.RB||0),0);
  const critIdx     = results.reduce((mi,r,i,a)=>r&&Math.abs(r?.maxM||0)>Math.abs(a[mi]?.maxM||0)?i:mi,0);

  return (
    <div style={S.panel}>
      <div style={{ fontSize:15, fontWeight:700, color:T.orange, marginBottom:12 }}>🏗 3D Frame + ASCE Loads + Influence Lines</div>
      {!solvedCount && <div style={{ padding:40, textAlign:'center', color:T.ts, ...S.mono }}>Solve at least one elevation first.</div>}
      <div style={S.flex}>
        {/* 3D canvas */}
        <div>
          <canvas ref={canvasRef} width={480} height={440}
            style={{ display:'block', border:`1px solid ${T.border}`, borderRadius:10 }}/>
          <div style={{ marginTop:8, display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
            <button onClick={toggleAnim} style={btn(isAnim?T.red:T.green,true)}>
              {isAnim?'⏹ Stop':'▶ Animate Load'}
            </button>
            <span style={{ fontSize:10, color:T.ts, ...S.mono }}>P @ {loadPos.toFixed(2)}m</span>
            <div style={{ display:'flex', gap:5, alignItems:'center' }}>
              <span style={{ fontSize:10, color:T.green }}>W:</span>
              <input style={{ ...S.inp, width:60 }} type="number" value={windMag} step="0.1" placeholder="kPa" onChange={e=>setWindMag(+e.target.value)}/>
              <span style={{ fontSize:10, color:'#AADEFF' }}>S:</span>
              <input style={{ ...S.inp, width:60 }} type="number" value={snowMag} step="0.1" placeholder="kPa" onChange={e=>setSnowMag(+e.target.value)}/>
            </div>
          </div>
        </div>

        {/* Summary panel */}
        <div style={{ flex:1, minWidth:250, display:'flex', flexDirection:'column', gap:9 }}>
          <div style={{ ...S.card, ...S.note }}>
            <div style={{ ...S.lbl, color:T.orange, fontSize:11, marginBottom:6 }}>FRAME SUMMARY</div>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:10, ...S.mono }}>
              <thead><tr style={{ color:T.ts, borderBottom:`1px solid ${T.border}` }}>
                {['Member','RA','RB','Mmax (kN·m)','δmax (mm/EI)','U_bend'].map(h=>(
                  <td key={h} style={{ padding:'2px 5px' }}>{h}</td>
                ))}
              </tr></thead>
              <tbody>
                {['North','South','West','East','Top'].map((n,i)=>(
                  <tr key={n} style={{ borderBottom:`1px solid ${T.border}22` }}>
                    <td style={{ padding:'3px 5px', color:['#00D4FF','#FFB800','#00FF88','#A855F7','#FF6B6B'][i], fontWeight:700 }}>{n}</td>
                    <td style={{ padding:'3px 5px' }}>{results[i]?.RA.toFixed(2)??'—'}</td>
                    <td style={{ padding:'3px 5px' }}>{results[i]?.RB?.toFixed(2)??'—'}</td>
                    <td style={{ padding:'3px 5px', color:T.moment }}>{results[i]?.maxM.toFixed(2)??'—'}</td>
                    <td style={{ padding:'3px 5px', color:T.deflection }}>{results[i]?.maxD!==undefined?(results[i].maxD*1000).toFixed(4):'—'}</td>
                    <td style={{ padding:'3px 5px', color:T.purple }}>{results[i]?.U_bending?.toFixed(4)??'—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {solvedCount>=2&&(
            <div style={{ ...S.card, borderColor:T.amber+'44', ...S.note, color:T.amber }}>
              <b>Load Path</b><br/>
              Total vertical Rxn = {totalRxn.toFixed(2)} kN<br/>
              Total strain energy = {results.filter(Boolean).reduce((s,r)=>s+(r.U_bending||0),0).toFixed(4)} kN·m<br/>
              Max Mmax = {Math.max(...results.filter(Boolean).map(r=>Math.abs(r.maxM))).toFixed(2)} kN·m<br/>
              Critical member = {['North','South','West','East','Top'][critIdx]}
            </div>
          )}

          <div style={{ ...S.card, borderColor:T.purple+'33', ...S.note, color:T.ts }}>
            <b style={{color:T.purple}}>Integration chain across frame:</b><br/>
            Each member: loads → V(x)→M(x)→κ(x)=M/EI→θ(x)=∫κ dx→δ(x)=∫θ dx<br/>
            Frame IL: unit load traverses each member, records response at target node.<br/>
            In stiffness method: joint equilibrium enforces δ compatibility.<br/>
            Strain energy U=∫M²/2EI dx (Castigliano's 2nd theorem basis).
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ASCE CALCULATOR TAB ──────────────────────────────────────────────────────
function ASCETab() {
  const [V,setV]=useState(115);const[pg,setPg]=useState(30);
  const [SDS,setSDS]=useState(0.5);const[R,setR]=useState(5);const[W,setW]=useState(500);
  const [combo,setCombo]=useState('lc2');
  const wind=calcWindPressure({V});const snow=calcSnowLoad({pg});const seis=calcSeismicLoad({SDS,R,W});
  const lc=LOAD_COMBINATIONS.find(l=>l.id===combo);
  return (
    <div style={S.panel}>
      <div style={{ fontSize:14, fontWeight:700, color:T.amber, marginBottom:10 }}>📋 ASCE 7-22 Load Calculator</div>
      <div style={S.flex}>
        <div style={{ ...S.ctrl, flex:1, minWidth:180 }}>
          <div style={{ ...S.lbl, color:T.green, fontSize:11 }}>WIND §26</div>
          <div style={S.lbl}>V_basic (mph)</div>
          <input style={S.inp} type="number" value={V} onChange={e=>setV(+e.target.value)}/>
          <div style={{ fontSize:10, color:T.green, ...S.mono, marginTop:5, lineHeight:1.8 }}>
            qz = {wind.qz} psf<br/>p = <b>{wind.p} psf</b><br/>= <b>{wind.kPa} kN/m²</b>
          </div>
        </div>
        <div style={{ ...S.ctrl, flex:1, minWidth:180 }}>
          <div style={{ ...S.lbl, color:'#AADEFF', fontSize:11 }}>SNOW §7</div>
          <div style={S.lbl}>pg ground snow (psf)</div>
          <input style={S.inp} type="number" value={pg} onChange={e=>setPg(+e.target.value)}/>
          <div style={{ fontSize:10, color:'#AADEFF', ...S.mono, marginTop:5, lineHeight:1.8 }}>
            pf = 0.7·Ce·Ct·Is·pg<br/>= <b>{snow.pf} psf</b><br/>= <b>{snow.kPa} kN/m²</b>
          </div>
        </div>
        <div style={{ ...S.ctrl, flex:1, minWidth:180 }}>
          <div style={{ ...S.lbl, color:T.red, fontSize:11 }}>SEISMIC §12 ELF</div>
          <div style={S.lbl}>SDS (g)</div><input style={S.inp} type="number" value={SDS} step="0.05" onChange={e=>setSDS(+e.target.value)}/>
          <div style={S.lbl}>R</div><input style={S.inp} type="number" value={R} step="0.5" onChange={e=>setR(+e.target.value)}/>
          <div style={S.lbl}>W (kips)</div><input style={S.inp} type="number" value={W} onChange={e=>setW(+e.target.value)}/>
          <div style={{ fontSize:10, color:T.red, ...S.mono, marginTop:5, lineHeight:1.8 }}>
            Cs = {seis.Cs}<br/>V = <b>{seis.V} kips</b>
          </div>
        </div>
        <div style={{ ...S.ctrl, flex:1.5, minWidth:220 }}>
          <div style={{ ...S.lbl, color:T.amber, fontSize:11 }}>LOAD COMBINATIONS §2.3</div>
          <select style={S.sel} value={combo} onChange={e=>setCombo(e.target.value)}>
            {LOAD_COMBINATIONS.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          {lc&&<div style={{ display:'flex', gap:5, flexWrap:'wrap', marginTop:6 }}>
            {Object.entries(lc.factors).map(([k,f])=>(
              <div key={k} style={{ padding:'3px 9px', borderRadius:20, fontSize:10, ...S.mono,
                background:(LC[k]||'#fff')+'22', border:`1px solid ${LC[k]||'#fff'}44`,
                color:LC[k]||T.ts }}>{f}×{ASCE_LOADS[k]?.symbol||k}</div>
            ))}
          </div>}
          <div style={{ ...S.note, marginTop:6, color:T.ts }}>
            Select combo → Apply in each elevation tab to factor your loads.
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function DIDS() {
  const [tab, setTab]       = useState(0);
  const [loadCombo, setLC]  = useState('lc2');
  const [cfgs, setCfgs]     = useState([
    defaultSide(8), defaultSide(6), defaultSide(6), defaultSide(5), defaultSide(5), defaultSide(8)
  ]);
  const [results, setResults] = useState([null,null,null,null,null,null]);
  const setRes = useCallback((i,r)=>setResults(prev=>prev.map((v,idx)=>idx===i?r:v)),[]);
  const setCfg = useCallback((i,c)=>setCfgs(prev=>prev.map((v,idx)=>idx===i?c:v)),[]);
  const solved = results.filter(Boolean).length;

  const TABS = [
    ...SIDE_META.slice(0,7),
    { key:'asce', label:'ASCE 7-22', icon:'📋', color:T.amber }
  ];

  return (
    <div style={S.root}>
      {/* Header */}
      <div style={S.hdr}>
        <div style={{ width:32,height:32,borderRadius:8,background:'#00D4FF18',border:'1px solid #00D4FF33',display:'flex',alignItems:'center',justifyContent:'center',fontSize:16 }}>⚡</div>
        <div>
          <div style={{ fontSize:16,fontWeight:700,color:T.cyan,letterSpacing:'0.1em',...S.mono }}>DIDS V1</div>
          <div style={{ fontSize:9,color:T.tm,...S.mono }}>Structural Solver · CE-UY 2143 · ASCE 7-22 · Materials · Connected Integrals</div>
        </div>
        <div style={{ marginLeft:18,display:'flex',alignItems:'center',gap:7 }}>
          <span style={{ fontSize:10,color:T.ts }}>Combo:</span>
          <select style={{ ...S.sel,width:200 }} value={loadCombo} onChange={e=>setLC(e.target.value)}>
            {LOAD_COMBINATIONS.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </div>
        <div style={{ marginLeft:'auto',display:'flex',gap:7 }}>
          {solved>0&&<div style={{ padding:'3px 10px',background:'#00FF8818',border:'1px solid #00FF8833',borderRadius:20,fontSize:10,color:T.green,...S.mono }}>{solved}/6 solved</div>}
        </div>
      </div>

      {/* Tabs */}
      <div style={S.tabs}>
        {TABS.map((t,i)=>(
          <TabBtn key={t.key} label={t.label} icon={t.icon} active={tab===i}
            color={t.color} solved={i<6&&!!results[i]} onClick={()=>setTab(i)}/>
        ))}
      </div>

      {/* Content */}
      <div style={S.body}>
        {tab<=5&&(
          <ElevationTab
            meta={SIDE_META[tab]} cfg={cfgs[tab]} setCfg={c=>setCfg(tab,c)}
            result={results[tab]} setResult={r=>setRes(tab,r)}
            prevResult={tab>0?results[tab-1]:null}
            prevMeta={tab>0?SIDE_META[tab-1]:null}
            loadCombo={loadCombo}/>
        )}
        {tab===6&&<FrameTab sides={cfgs.slice(1)} results={results.slice(1)}/>}
        {tab===7&&<ASCETab/>}
      </div>
    </div>
  );
}
