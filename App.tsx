import React, { useState, useEffect, useCallback } from "react";

declare global {
  interface Window {
    storage?: {
      get(key: string): Promise<{ value: string } | null>;
      set(key: string, value: string): Promise<void>;
    };
  }
}

const TABS = [
  {label:"Home", icon:"ti-home"},
  {label:"Flock", icon:"ti-feather"},
  {label:"Eggs", icon:"ti-egg"},
  {label:"Meat", icon:"ti-meat"},
  {label:"Feed", icon:"ti-wheat"},
  {label:"Supplies", icon:"ti-package"},
  {label:"Report", icon:"ti-file-text"},
];

const EGG_PRICE: Record<string,number> = { chicken:5, turkey:10, duck:8 };
const MEAT_PRICE_DEFAULT: Record<string,number> = { chicken:4, turkey:6, duck:5 };

const SPECIES = ["chicken","turkey","duck"];
const PURPOSES = ["layer","meat","breeding"];

const TURKEY_BREEDS = [
  "Narragansett",
  "Royal Palm",
  "Midget White",
  "Sweet Grass",
  "Broad Breasted White",
  "Broad Breasted Bronze",
  "Bourbon Red",
];

const SEX_OPTIONS: Record<string, {value: string, label: string}[]> = {
  chicken: [
    {value:"hen", label:"Hen"},
    {value:"rooster", label:"Rooster"},
    {value:"mixed", label:"Mixed"},
  ],
  turkey: [
    {value:"hen", label:"Hen"},
    {value:"tom", label:"Tom"},
    {value:"mixed", label:"Mixed"},
  ],
  duck: [
    {value:"female", label:"Female"},
    {value:"male", label:"Male"},
    {value:"mixed", label:"Mixed"},
  ],
};

const FEED_VARIETIES = [
  "Flock Raiser",
  "Starter/Grower",
  "Meat Bird",
  "Scratch",
  "Game Bird"
];

const FEED_TEXTURES = ["Crumble", "Pellet"];

const C = {
  stone:   "#6B5E4E",
  bark:    "#8B6F47",
  straw:   "#C4A35A",
  sage:    "#7A9E6E",
  darkSage:"#4A6741",
  clay:    "#C17A5A",
  cream:   "#F5F0E8",
  mist:    "#E8E2D8",
  deep:    "#3D3028",
};

const today = () => new Date().toISOString().split("T")[0];
const fmt$ = (v: number | string) => "$" + Number(v).toFixed(2);
const fmtLbs = (v: number | string) => Number(v).toFixed(1) + " lbs";

const EMPTY = {
  flock:[] as any[],
  eggs:{chicken:0,turkey:0,duck:0} as Record<string,number>,
  eggLog:[] as any[],
  meatLog:[] as any[],
  meatPrices:{...MEAT_PRICE_DEFAULT} as Record<string,number>,
  feed:[] as any[],
  supplies:[] as any[],
};

type AppData = typeof EMPTY;

async function storageGet(key: string): Promise<string | null> {
  if (window.storage) {
    const r = await window.storage.get(key);
    return r?.value ?? null;
  }
  return localStorage.getItem(key);
}

async function storageSet(key: string, value: string): Promise<void> {
  if (window.storage) {
    await window.storage.set(key, value);
  } else {
    localStorage.setItem(key, value);
  }
}

function useStorage(key: string): [AppData | null, (d: AppData) => void, boolean] {
  const [data, setData] = useState<AppData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load(attempt: number) {
      try {
        const value = await storageGet(key);
        if (cancelled) return;
        if (value) {
          setData(JSON.parse(value));
        } else {
          setData(EMPTY);
        }
        setLoaded(true);
      } catch {
        if (attempt < 3 && !cancelled) {
          setTimeout(() => load(attempt + 1), 300 * (attempt + 1));
        } else if (!cancelled) {
          setData(EMPTY);
          setLoaded(true);
        }
      }
    }
    load(0);
    return () => { cancelled = true; };
  }, [key]);

  const save = useCallback(async (newData: AppData) => {
    setData(newData);
    for (let i = 0; i < 3; i++) {
      try {
        await storageSet(key, JSON.stringify(newData));
        return;
      } catch {
        if (i < 2) await new Promise(r => setTimeout(r, 200 * (i + 1)));
      }
    }
  }, [key]);

  return [data, save as (d: AppData) => void, loaded];
}

const spColor: Record<string,string> = {chicken:C.darkSage, turkey:C.bark, duck:"#3B6D8A"};
const purpColor: Record<string,string> = {layer:C.darkSage, meat:C.clay, breeding:C.straw};

export default function App() {
  const [tab,setTab] = useState(0);
  const [d,save,loaded] = useStorage("homestead_v2");

  if(!loaded||!d) return (
    <div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Inter',sans-serif",color:C.stone}}>
      <div style={{textAlign:"center"}}>
        <i className="ti ti-leaf" style={{fontSize:32,color:C.bark,display:"block",marginBottom:12}}/>
        <div style={{fontSize:14}}>Loading your homestead…</div>
      </div>
    </div>
  );

  const eggVal = Object.entries(d.eggs).reduce((s,[sp,ct])=>s+(ct/12)*EGG_PRICE[sp],0);
  const meatVal = (d.meatLog||[]).reduce((s: number,m: any)=>s+m.value,0);
  const supplyVal = (d.supplies||[]).reduce((s: number,i: any)=>s+(i.value||0)*i.qty,0);
  const totalVal = eggVal+meatVal+supplyVal;
  const lowSupply = (d.supplies||[]).filter((s: any)=>s.qty<=(s.low||0));
  const flockCount = SPECIES.reduce((o,sp)=>({...o,[sp]:d.flock.filter((b: any)=>b.species===sp).reduce((s: number,b: any)=>s+Number(b.count||1),0)}),{} as Record<string,number>);

  return (
    <div style={{fontFamily:"'Inter',sans-serif",color:C.deep,minHeight:"100vh"}}>
      <h2 className="sr-only">Homestead Operations Hub</h2>

      {/* Header */}
      <div style={{background:`linear-gradient(135deg, ${C.darkSage} 0%, ${C.bark} 100%)`,padding:"1.1rem 1.25rem 1rem",marginBottom:0}}>
        <div style={{maxWidth:700,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <div style={{background:"rgba(255,255,255,0.18)",borderRadius:10,width:38,height:38,display:"flex",alignItems:"center",justifyContent:"center"}}>
              <i className="ti ti-home-2" style={{fontSize:20,color:"#fff"}} aria-hidden="true"/>
            </div>
            <div>
              <div style={{color:"#fff",fontWeight:700,fontSize:16,letterSpacing:"-0.01em",lineHeight:1.2}}>Homestead</div>
              <div style={{color:"rgba(255,255,255,0.72)",fontSize:11,fontWeight:400,letterSpacing:"0.03em",textTransform:"uppercase"}}>Operations Hub</div>
            </div>
          </div>
          <div style={{textAlign:"right"}}>
            <div style={{color:"rgba(255,255,255,0.85)",fontSize:11,fontWeight:500}}>Toledo, WA</div>
            <div style={{color:"rgba(255,255,255,0.6)",fontSize:10}}>{new Date().toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"})}</div>
          </div>
        </div>
      </div>

      {/* Sticky tab bar */}
      <div style={{position:"sticky",top:0,zIndex:20,backdropFilter:"blur(12px)",WebkitBackdropFilter:"blur(12px)",background:"rgba(245,240,232,0.88)",borderBottom:`1px solid ${C.mist}`,padding:"6px 1rem"}}>
        <div style={{maxWidth:700,margin:"0 auto",display:"flex",gap:2}}>
          {TABS.map((t,i)=>(
            <button key={t.label} onClick={()=>setTab(i)} style={{
              flex:1,border:"none",borderRadius:"6px",padding:"7px 4px",cursor:"pointer",
              background:tab===i?C.bark:"transparent",
              color:tab===i?"#fff":C.stone,
              fontSize:11,fontWeight:tab===i?600:400,
              transition:"all .15s",display:"flex",flexDirection:"column",alignItems:"center",gap:2
            }}>
              <i className={`ti ${t.icon}`} style={{fontSize:16}} aria-hidden="true"/>
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Page content */}
      <div style={{maxWidth:700,margin:"0 auto",padding:"1.25rem 1rem 4rem"}}>
        {tab===0 && <HomeTab d={d} save={save} totalVal={totalVal} eggVal={eggVal} meatVal={meatVal} lowSupply={lowSupply} flockCount={flockCount}/>}
        {tab===1 && <FlockTab d={d} save={save}/>}
        {tab===2 && <EggsTab d={d} save={save}/>}
        {tab===3 && <MeatTab d={d} save={save}/>}
        {tab===4 && <FeedTab d={d} save={save}/>}
        {tab===5 && <SuppliesTab d={d} save={save}/>}
        {tab===6 && <ReportTab d={d}/>}
      </div>
    </div>
  );
}

const styles = {
  card: { background:"#fff", border:`1px solid rgba(196,163,90,0.15)`, borderRadius:"10px", padding:"1rem 1.25rem", marginBottom:12, boxShadow:"0 1px 4px rgba(61,48,40,0.06), 0 0 0 0.5px rgba(139,111,71,0.08)" },
  label: { fontSize:11, color:C.stone, display:"block", marginBottom:5, fontWeight:600, letterSpacing:"0.04em", textTransform:"uppercase" as const } as React.CSSProperties,
  sectionHead: { fontSize:11, fontWeight:700, color:C.stone, textTransform:"uppercase" as const, margin:"20px 0 8px", letterSpacing:"0.08em" },
  metricCard: { background:"#fff", borderRadius:"10px", padding:"1rem", textAlign:"center" as const, border:`1px solid rgba(196,163,90,0.15)`, boxShadow:"0 1px 4px rgba(61,48,40,0.06)" },
  stepperContainer: { display:"flex", alignItems:"center", background:"#fff", border:`1px solid ${C.mist}`, borderRadius:"8px", overflow:"hidden" },
  stepperBtn: { background:C.cream, border:"none", width:34, height:34, cursor:"pointer", color:C.deep, fontWeight:600, fontSize:16, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 } as React.CSSProperties,
  stepperInput: { border:"none", textAlign:"center" as const, flex:1, width:"100%", height:34, background:"transparent", color:C.deep, fontWeight:500, padding:0, fontSize:14 }
};

function Card({children,style={},accent}: {children: React.ReactNode, style?: React.CSSProperties, accent?: string}) {
  return <div style={{...styles.card, ...(accent?{borderLeft:`3px solid ${accent}`,borderTopLeftRadius:0,borderBottomLeftRadius:0}:{}), ...style}}>{children}</div>;
}

function Chip({label,color}: {label: string, color: string}) {
  return <span style={{fontSize:11,padding:"2px 8px",borderRadius:99,background:color+"22",color,fontWeight:500,border:`0.5px solid ${color}44`}}>{label}</span>;
}

function FieldGroup({children}: {children: React.ReactNode}) {
  return <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(130px,1fr))",gap:10,marginBottom:12}}>{children}</div>;
}

function NumberStepper({ value, onChange, min = 0, step = 1, placeholder = "" }: {
  value: number | string;
  onChange: (v: number | string) => void;
  min?: number;
  step?: number;
  placeholder?: string;
}) {
  const currentVal = value === "" ? "" : Number(value);

  const adjust = (delta: number) => {
    const base = currentVal === "" ? 0 : currentVal as number;
    const next = Math.max(min, Number((base + delta).toFixed(2)));
    onChange(next);
  };

  return (
    <div style={styles.stepperContainer}>
      <button type="button" onClick={() => adjust(-step)} style={styles.stepperBtn}>−</button>
      <input
        type="number"
        min={min}
        step={step}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        style={styles.stepperInput}
      />
      <button type="button" onClick={() => adjust(step)} style={styles.stepperBtn}>+</button>
    </div>
  );
}

function Field({label,children}: {label: string, children: React.ReactNode}) {
  return <div><label style={styles.label}>{label}</label>{children}</div>;
}

function Btn({onClick,children,danger,style={}}: {onClick?: () => void, children: React.ReactNode, danger?: boolean, style?: React.CSSProperties}) {
  return <button onClick={onClick} style={{background:danger?"#FAEEDA":C.bark,color:danger?C.clay:"#fff",border:"none",borderRadius:"6px",padding:"8px 16px",cursor:"pointer",fontSize:13,fontWeight:500,...style}}>{children}</button>;
}

function GhostBtn({onClick,children,style={}}: {onClick?: () => void, children: React.ReactNode, style?: React.CSSProperties}) {
  return <button onClick={onClick} style={{background:"transparent",color:C.stone,border:`0.5px solid ${C.mist}`,borderRadius:"6px",padding:"6px 12px",cursor:"pointer",fontSize:12,...style}}>{children}</button>;
}

function SpeciesToggle({value,onChange}: {value: string, onChange: (sp: string) => void}) {
  return (
    <div style={{display:"flex",gap:4}}>
      {SPECIES.map(sp=>(
        <button key={sp} onClick={()=>onChange(sp)} style={{
          flex:1,padding:"7px 4px",border:`0.5px solid ${value===sp?spColor[sp]:C.mist}`,
          borderRadius:"6px",background:value===sp?spColor[sp]+"18":"transparent",
          color:value===sp?spColor[sp]:C.stone,fontSize:12,fontWeight:value===sp?500:400,cursor:"pointer",textTransform:"capitalize"
        }}>{sp}</button>
      ))}
    </div>
  );
}

function HomeTab({d,save,totalVal,eggVal,meatVal,lowSupply,flockCount}: any) {
  const dateStr = new Date().toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"});
  const [importMsg, setImportMsg] = useState("");
  const [showExport, setShowExport] = useState(false);
  const [showPaste, setShowPaste] = useState(false);
  const [pasteVal, setPasteVal] = useState("");
  const [copyMsg, setCopyMsg] = useState("");

  const toggleExport = () => {
    setShowExport(!showExport);
    setShowPaste(false);
  };

  const copyExport = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(d));
      setCopyMsg("Copied!");
      setTimeout(() => setCopyMsg(""), 2000);
    } catch {
      setCopyMsg("Select all text above and copy manually");
    }
  };

  const doImport = (text: string) => {
    try {
      const parsed = JSON.parse(text.trim());
      if (!parsed.flock && !parsed.eggs) {
        setImportMsg("Not a valid homestead backup.");
        return;
      }
      save({...EMPTY, ...parsed});
      setImportMsg("Data restored successfully.");
      setShowPaste(false);
      setPasteVal("");
      setTimeout(() => setImportMsg(""), 3000);
    } catch {
      setImportMsg("Could not read data. Make sure it's the full backup text.");
    }
  };

  return <div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:10,marginBottom:"1.5rem"}}>
      {[["Total value",fmt$(totalVal)],["Egg value",fmt$(eggVal)],["Meat value",fmt$(meatVal)],["Total flock",String(Object.values(flockCount).reduce((s,n)=>s+n,0))+" birds"]].map(([l,v])=>(
        <div key={l} style={styles.metricCard}>
          <div style={{fontSize:11,color:C.stone,marginBottom:4,fontWeight:500}}>{l}</div>
          <div style={{fontSize:20,fontWeight:500,color:C.deep}}>{v}</div>
        </div>
      ))}
    </div>

    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:"1.5rem"}}>
      {SPECIES.map(sp=>(
        <div key={sp} style={{...styles.metricCard,borderTop:`3px solid ${spColor[sp]}`}}>
          <div style={{fontSize:11,color:spColor[sp],fontWeight:500,textTransform:"capitalize",marginBottom:4}}>{sp}</div>
          <div style={{fontSize:22,fontWeight:500,color:C.deep}}>{flockCount[sp]||0}</div>
          <div style={{fontSize:11,color:C.stone}}>birds</div>
        </div>
      ))}
    </div>

    {lowSupply.length>0&&(
      <Card accent={C.straw}>
        <div style={{fontWeight:500,marginBottom:8,color:C.bark,fontSize:14}}>
          <i className="ti ti-alert-triangle" style={{marginRight:6,fontSize:15,verticalAlign:-2}} aria-hidden="true"/>Alerts
        </div>
        {lowSupply.map((s: any,i: number)=><div key={i} style={{fontSize:13,color:C.stone,marginBottom:4}}><i className="ti ti-package" style={{marginRight:6,fontSize:14,verticalAlign:-2}} aria-hidden="true"/>Low supply: {s.name} — {s.qty} {s.unit} left</div>)}
      </Card>
    )}
    {lowSupply.length===0&&(
      <div style={{fontSize:13,color:C.stone,textAlign:"center",padding:"1rem",background:C.cream,borderRadius:"6px"}}><span style={{marginRight:6,color:C.darkSage}}>✓</span>All stock levels are good</div>
    )}

    <Card style={{marginTop:"1.5rem"}}>
      <div style={{fontWeight:500,marginBottom:8,color:C.deep,fontSize:14}}>Backup & Restore</div>
      <div style={{fontSize:12,color:C.stone,marginBottom:12}}>Export copies your data. Paste it back in a new thread to restore.</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <Btn onClick={toggleExport}>{showExport ? "Hide backup" : "Export data"}</Btn>
        <GhostBtn onClick={()=>{setShowPaste(!showPaste);setShowExport(false);}}>Import data</GhostBtn>
      </div>
      {showExport && (
        <div style={{marginTop:10}}>
          <div style={{display:"flex",gap:8,alignItems:"center",marginBottom:6}}>
            <Btn onClick={copyExport} style={{padding:"6px 14px",fontSize:12}}>Copy to clipboard</Btn>
            {copyMsg && <span style={{fontSize:12,color:C.darkSage,fontWeight:500}}>{copyMsg}</span>}
          </div>
          <textarea readOnly value={JSON.stringify(d, null, 2)} style={{width:"100%",minHeight:100,fontFamily:"monospace",fontSize:11,padding:8,borderRadius:8,border:`1px solid ${C.mist}`,background:C.cream,color:C.deep,resize:"vertical"}} onFocus={e=>e.target.select()}/>
          <div style={{fontSize:11,color:C.stone,marginTop:4}}>Save this text somewhere safe. Paste it back to restore.</div>
        </div>
      )}
      {showPaste && (
        <div style={{marginTop:10}}>
          <textarea value={pasteVal} onChange={e=>setPasteVal(e.target.value)} placeholder="Paste your backup data here…" style={{width:"100%",minHeight:80,fontFamily:"monospace",fontSize:12,padding:8,borderRadius:8,border:`1px solid ${C.mist}`,background:C.cream,color:C.deep,resize:"vertical"}}/>
          <Btn onClick={()=>doImport(pasteVal)} style={{marginTop:6}}>Restore from paste</Btn>
        </div>
      )}
      {importMsg && <div style={{marginTop:8,fontSize:13,color:importMsg.includes("success")?C.darkSage:C.clay,fontWeight:500}}>{importMsg}</div>}
    </Card>
  </div>;
}

function FlockTab({d,save}: any) {
  const BLANK = {species:"chicken",count:1,sex:"hen",age:"",purpose:"layer",breed:"",notes:""};
  const [form,setForm] = useState(BLANK);
  const [editing,setEditing] = useState<number|null>(null);

  const sexOptions = SEX_OPTIONS[form.species] || SEX_OPTIONS.duck;

  const changeSpecies = (sp: string) => {
    const firstSex = (SEX_OPTIONS[sp] || SEX_OPTIONS.duck)[0].value;
    setForm(f => ({...f, species:sp, sex:firstSex, breed:""}));
  };

  const submit = ()=>{
    if(!form.count) return;
    const entry={...form,id:editing||Date.now()};
    save({...d,flock:editing?d.flock.map((b: any)=>b.id===editing?entry:b):[...d.flock,entry]});
    setForm(BLANK);
    setEditing(null);
  };

  const inputStyle = {width:"100%", height:34, boxSizing:"border-box" as const, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 8px", color:C.deep};
  const selectStyle = {width:"100%", height:34, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 6px", color:C.deep};

  return <div>
    <Card>
      <div style={{fontWeight:500,marginBottom:12,color:C.deep}}>Add birds to flock</div>
      <div style={{marginBottom:10}}>
        <label style={styles.label}>Species</label>
        <SpeciesToggle value={form.species} onChange={changeSpecies}/>
      </div>
      <FieldGroup>
        <Field label="Count">
          <NumberStepper min={1} value={form.count} onChange={v=>setForm({...form,count:Number(v)})}/>
        </Field>
        <Field label="Sex">
          <select value={form.sex} onChange={e=>setForm({...form,sex:e.target.value})} style={selectStyle}>
            {sexOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </Field>
        {form.species==="turkey" && (
          <Field label="Breed">
            <select value={form.breed} onChange={e=>setForm({...form,breed:e.target.value})} style={selectStyle}>
              <option value="">— select breed —</option>
              {TURKEY_BREEDS.map(b=><option key={b} value={b}>{b}</option>)}
            </select>
          </Field>
        )}
        <Field label="Age / hatch date">
          <input type="text" placeholder="e.g. 6 months" value={form.age} onChange={e=>setForm({...form,age:e.target.value})} style={inputStyle}/>
        </Field>
      </FieldGroup>
      <div style={{marginBottom:12}}>
        <label style={styles.label}>Purpose</label>
        <div style={{display:"flex",gap:4}}>
          {PURPOSES.map(p=>(
            <button key={p} onClick={()=>setForm({...form,purpose:p})} style={{
              flex:1,padding:"7px 4px",border:`0.5px solid ${form.purpose===p?purpColor[p]:C.mist}`,
              borderRadius:"6px",background:form.purpose===p?purpColor[p]+"18":"transparent",
              color:form.purpose===p?purpColor[p]:C.stone,fontSize:12,fontWeight:form.purpose===p?500:400,cursor:"pointer",textTransform:"capitalize"
            }}>{p}</button>
          ))}
        </div>
      </div>
      <Field label="Notes (optional)">
        <input type="text" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} style={inputStyle}/>
      </Field>
      <div style={{display:"flex",gap:8,marginTop:12}}>
        <Btn onClick={submit}>{editing?"Update entry":"Add to flock"}</Btn>
        {editing&&<GhostBtn onClick={()=>{setEditing(null);setForm(BLANK);}}>Cancel</GhostBtn>}
      </div>
    </Card>

    {d.flock.length===0&&<div style={{fontSize:13,color:C.stone,textAlign:"center",padding:"1.5rem"}}>No birds added yet.</div>}
    {SPECIES.map(sp=>{
      const birds=d.flock.filter((b: any)=>b.species===sp);
      if(!birds.length) return null;
      return <div key={sp}>
        <div style={{...styles.sectionHead,color:spColor[sp]}}><i className="ti ti-feather" style={{marginRight:6,fontSize:13,verticalAlign:-2}} aria-hidden="true"/>{sp}</div>
        {birds.map((b: any)=>(
          <Card key={b.id} style={{marginBottom:8}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:8}}>
              <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                <span style={{fontWeight:500,fontSize:15}}>{b.count} {b.sex}</span>
                <Chip label={b.purpose} color={purpColor[b.purpose]}/>
                {b.breed&&<Chip label={b.breed} color={C.stone}/>}
                {b.age&&<span style={{fontSize:12,color:C.stone}}>{b.age}</span>}
                {b.notes&&<span style={{fontSize:12,color:C.stone,fontStyle:"italic"}}>{b.notes}</span>}
              </div>
              <div style={{display:"flex",gap:6}}>
                <GhostBtn onClick={()=>{setForm({...b, breed: b.breed||""});setEditing(b.id);}}>Edit</GhostBtn>
                <GhostBtn onClick={()=>save({...d,flock:d.flock.filter((x: any)=>x.id!==b.id)})} style={{color:C.clay}}>Remove</GhostBtn>
              </div>
            </div>
          </Card>
        ))}
      </div>;
    })}
  </div>;
}

function EggsTab({d,save}: any) {
  const [form,setForm] = useState<Record<string,any>>({date:today(),chicken:0,turkey:0,duck:0,notes:""});
  const [sellQty,setSellQty] = useState<Record<string,number>>({chicken:1,turkey:1,duck:1});

  const inputStyle = {width:"100%", height:34, boxSizing:"border-box" as const, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 8px", color:C.deep};

  const logEggs = ()=>{
    const entry={...form,id:Date.now()};
    save({...d,
      eggs:{chicken:(d.eggs.chicken||0)+Number(form.chicken),turkey:(d.eggs.turkey||0)+Number(form.turkey),duck:(d.eggs.duck||0)+Number(form.duck)},
      eggLog:[entry,...(d.eggLog||[])]
    });
    setForm({date:today(),chicken:0,turkey:0,duck:0,notes:""});
  };

  const sell = (sp: string)=>{
    const rem=sellQty[sp]*12;
    if((d.eggs[sp]||0)<rem){alert("Not enough eggs on hand.");return;}
    save({...d,eggs:{...d.eggs,[sp]:d.eggs[sp]-rem}});
  };

  return <div>
    <Card>
      <div style={{fontWeight:500,marginBottom:12,color:C.deep}}>Log today's collection</div>
      <Field label="Date"><input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={{...inputStyle,marginBottom:10}}/></Field>
      <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:10}}>
        {SPECIES.map(sp=>(
          <div key={sp} style={{background:C.cream,borderRadius:"6px",padding:"0.75rem",border:`0.5px solid ${C.mist}`,display:"flex",flexDirection:"column",alignItems:"center"}}>
            <div style={{fontSize:11,fontWeight:500,color:spColor[sp],textTransform:"capitalize",marginBottom:6}}>{sp}</div>
            <div style={{width:"100%",maxWidth:110,marginBottom:4}}>
              <NumberStepper min={0} value={form[sp]} onChange={v=>setForm({...form,[sp]:v})}/>
            </div>
            <div style={{fontSize:11,color:C.stone,textAlign:"center"}}>eggs</div>
          </div>
        ))}
      </div>
      <Field label="Notes (optional)"><input type="text" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} style={{...inputStyle,marginBottom:10}}/></Field>
      <Btn onClick={logEggs}>Add to inventory</Btn>
    </Card>

    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:"1rem"}}>
      {SPECIES.map(sp=>(
        <Card key={sp} style={{marginBottom:0,borderTop:`3px solid ${spColor[sp]}`}}>
          <div style={{fontSize:11,fontWeight:500,color:spColor[sp],textTransform:"capitalize",marginBottom:4}}>{sp}</div>
          <div style={{fontSize:20,fontWeight:500,color:C.deep}}>{d.eggs[sp]||0}</div>
          <div style={{fontSize:12,color:C.stone,marginBottom:2}}>eggs on hand</div>
          <div style={{fontSize:12,color:C.bark,fontWeight:500,marginBottom:8}}>{fmt$((d.eggs[sp]||0)/12*EGG_PRICE[sp])} · ${EGG_PRICE[sp]}/doz</div>
          <div style={{display:"flex",gap:4,alignItems:"center"}}>
            <button onClick={()=>setSellQty(q=>({...q,[sp]:Math.max(1,q[sp]-1)}))} style={{background:C.mist,border:"none",borderRadius:"6px",width:28,height:28,cursor:"pointer",color:C.deep,fontWeight:500}}>−</button>
            <span style={{flex:1,textAlign:"center",fontSize:13,fontWeight:500}}>{sellQty[sp]} doz</span>
            <button onClick={()=>setSellQty(q=>({...q,[sp]:q[sp]+1}))} style={{background:C.mist,border:"none",borderRadius:"6px",width:28,height:28,cursor:"pointer",color:C.deep,fontWeight:500}}>+</button>
            <Btn onClick={()=>sell(sp)} style={{padding:"4px 10px",fontSize:12}}>Sell</Btn>
          </div>
        </Card>
      ))}
    </div>

    <div style={styles.sectionHead}>Collection log</div>
    {(!d.eggLog||d.eggLog.length===0)&&<div style={{fontSize:13,color:C.stone}}>No entries yet.</div>}
    {(d.eggLog||[]).slice(0,20).map((e: any)=>(
      <div key={e.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:`0.5px solid ${C.mist}`,fontSize:13}}>
        <span style={{color:C.stone}}>{e.date}</span>
        <span>{e.chicken>0?`${e.chicken} ch  `:""}{e.turkey>0?`${e.turkey} tu  `:""}{e.duck>0?`${e.duck} dk`:""}</span>
        {e.notes&&<span style={{color:C.stone,fontSize:12,fontStyle:"italic"}}>{e.notes}</span>}
      </div>
    ))}
  </div>;
}

function MeatTab({d,save}: any) {
  const [form,setForm] = useState({date:today(),species:"chicken",weight:"" as number|string,notes:""});
  const prices = d.meatPrices||MEAT_PRICE_DEFAULT;
  const setPrice = (sp: string,v: number|string)=>save({...d,meatPrices:{...prices,[sp]:Number(v)}});

  const inputStyle = {width:"100%", height:34, boxSizing:"border-box" as const, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 8px", color:C.deep};

  const log = ()=>{
    if(!form.weight) return;
    const value=Number(form.weight)*(prices[form.species]||4);
    save({...d,meatLog:[{...form,weight:Number(form.weight),value,id:Date.now()},...(d.meatLog||[])]});
    setForm({date:today(),species:"chicken",weight:"",notes:""});
  };

  return <div>
    <Card>
      <div style={{fontWeight:500,marginBottom:12,color:C.deep}}>Meat prices per lb</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {SPECIES.map(sp=>(
          <div key={sp} style={{display:"flex",alignItems:"center",gap:12,background:C.cream,borderRadius:"6px",padding:"0.6rem 0.75rem",border:`0.5px solid ${C.mist}`}}>
            <span style={{fontSize:12,fontWeight:500,color:spColor[sp],textTransform:"capitalize",minWidth:60}}>{sp}</span>
            <span style={{color:C.stone,fontSize:14}}>$</span>
            <div style={{width:110}}>
              <NumberStepper min={0} step={0.25} value={prices[sp]} onChange={v=>setPrice(sp,v)}/>
            </div>
            <span style={{color:C.stone,fontSize:12}}>/lb</span>
          </div>
        ))}
      </div>
    </Card>

    <Card>
      <div style={{fontWeight:500,marginBottom:12,color:C.deep}}>Log harvest</div>
      <div style={{marginBottom:10}}>
        <label style={styles.label}>Species</label>
        <SpeciesToggle value={form.species} onChange={sp=>setForm({...form,species:sp})}/>
      </div>
      <FieldGroup>
        <Field label="Date"><input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={inputStyle}/></Field>
        <Field label="Weight (lbs)"><NumberStepper min={0} step={0.1} placeholder="0.0" value={form.weight} onChange={v=>setForm({...form,weight:v})}/></Field>
      </FieldGroup>
      {form.weight&&<div style={{fontSize:13,color:C.bark,fontWeight:500,marginBottom:10}}>Value: {fmt$(Number(form.weight)*(prices[form.species]||4))}</div>}
      <Field label="Notes (optional)"><input type="text" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} style={{...inputStyle,marginBottom:10}}/></Field>
      <Btn onClick={log}>Log harvest</Btn>
    </Card>

    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <div style={styles.sectionHead}>Harvest log</div>
      <div style={{fontSize:13,fontWeight:500,color:C.bark}}>Total: {fmt$((d.meatLog||[]).reduce((s: number,m: any)=>s+m.value,0))}</div>
    </div>
    {(!d.meatLog||d.meatLog.length===0)&&<div style={{fontSize:13,color:C.stone}}>No harvests logged yet.</div>}
    {(d.meatLog||[]).map((m: any)=>(
      <div key={m.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:`0.5px solid ${C.mist}`,fontSize:13,gap:8}}>
        <span style={{color:C.stone,minWidth:80}}>{m.date}</span>
        <Chip label={m.species} color={spColor[m.species]}/>
        <span>{fmtLbs(m.weight)}</span>
        <span style={{fontWeight:500,color:C.bark}}>{fmt$(m.value)}</span>
        <GhostBtn onClick={()=>save({...d,meatLog:d.meatLog.filter((x: any)=>x.id!==m.id)})} style={{color:C.clay,padding:"2px 8px"}}>Remove</GhostBtn>
      </div>
    ))}
  </div>;
}

function FeedTab({d,save}: any) {
  const [form,setForm] = useState({
    date: today(),
    variety: FEED_VARIETIES[0],
    texture: FEED_TEXTURES[0],
    species: "chicken",
    protein: "" as number|string,
    lbs: "" as number|string,
    costPerLb: "" as number|string,
  });

  const selectStyle = {width:"100%", height:34, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 6px", color:C.deep};
  const inputStyle = {width:"100%", height:34, boxSizing:"border-box" as const, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 8px", color:C.deep};

  const addFeed = ()=>{
    if(!form.lbs) return;
    save({
      ...d,
      feed:[...d.feed, {
        ...form,
        lbs: Number(form.lbs),
        costPerLb: Number(form.costPerLb),
        protein: Number(form.protein),
        id: Date.now()
      }]
    });
    setForm({
      date: today(),
      variety: FEED_VARIETIES[0],
      texture: FEED_TEXTURES[0],
      species: "chicken",
      protein: "",
      lbs: "",
      costPerLb: "",
    });
  };

  return <div>
    <Card>
      <div style={{fontWeight:500,marginBottom:12,color:C.deep}}>Log feed purchase</div>
      <FieldGroup>
        <Field label="Date">
          <input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={inputStyle}/>
        </Field>
        <Field label="Variety">
          <select value={form.variety} onChange={e=>setForm({...form,variety:e.target.value})} style={selectStyle}>
            {FEED_VARIETIES.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
        </Field>
        <Field label="Texture">
          <select value={form.texture} onChange={e=>setForm({...form,texture:e.target.value})} style={selectStyle}>
            {FEED_TEXTURES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Protein %">
          <NumberStepper min={0} placeholder="16" value={form.protein} onChange={v=>setForm({...form,protein:v})}/>
        </Field>
        <Field label="Lbs">
          <NumberStepper min={0} placeholder="50" value={form.lbs} onChange={v=>setForm({...form,lbs:v})}/>
        </Field>
        <Field label="Cost per lb ($)">
          <NumberStepper min={0} step={0.01} placeholder="0.35" value={form.costPerLb} onChange={v=>setForm({...form,costPerLb:v})}/>
        </Field>
      </FieldGroup>
      <div style={{marginBottom:12}}>
        <label style={styles.label}>For species</label>
        <div style={{display:"flex",gap:4}}>
          {[...SPECIES,"all"].map(sp=>(
            <button key={sp} onClick={()=>setForm({...form,species:sp})} style={{
              flex:1,padding:"7px 4px",border:`0.5px solid ${form.species===sp?C.bark:C.mist}`,
              borderRadius:"6px",background:form.species===sp?C.bark+"18":"transparent",
              color:form.species===sp?C.bark:C.stone,fontSize:12,cursor:"pointer",textTransform:"capitalize"
            }}>{sp}</button>
          ))}
        </div>
      </div>
      <Btn onClick={addFeed}>Log batch purchase</Btn>
    </Card>

    <div style={styles.sectionHead}>Feed log history</div>
    {d.feed.length===0&&<div style={{fontSize:13,color:C.stone,textAlign:"center",padding:"1.5rem"}}>No feed purchases logged yet.</div>}
    {[...d.feed].reverse().map((f: any)=>(
      <Card key={f.id} style={{marginBottom:8}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            <div style={{fontWeight:500,fontSize:15,color:C.deep}}>{f.variety} ({f.texture})</div>
            <div style={{fontSize:12,color:C.stone,marginTop:4}}>
              <Chip label={f.species} color={f.species==="all"?C.bark:spColor[f.species]}/>
              &nbsp;&nbsp;Logged: {f.date || "N/A"} · {f.protein}% protein
            </div>
            <div style={{fontSize:13,fontWeight:500,color:C.bark,marginTop:6}}>
              {fmtLbs(f.lbs)} bought · {f.costPerLb ? fmt$(f.lbs * f.costPerLb) : ""} total cost (${f.costPerLb}/lb)
            </div>
          </div>
          <GhostBtn onClick={()=>save({...d,feed:d.feed.filter((x: any)=>x.id!==f.id)})} style={{color:C.clay}}>Remove</GhostBtn>
        </div>
      </Card>
    ))}
  </div>;
}

function ReportTab({d}: any) {
  const thisYear = String(new Date().getFullYear());
  const ytdEggLog = (d.eggLog||[]).filter((e: any)=>e.date&&e.date.startsWith(thisYear));
  const ytdMeat = (d.meatLog||[]).filter((m: any)=>m.date&&m.date.startsWith(thisYear));

  const ytdEggs = SPECIES.reduce((o,sp)=>({...o,[sp]:ytdEggLog.reduce((s: number,e: any)=>s+Number(e[sp]||0),0)}),{} as Record<string,number>);
  const ytdEggVal = SPECIES.reduce((s,sp)=>s+(ytdEggs[sp]/12)*EGG_PRICE[sp],0);
  const ytdMeatLbs = ytdMeat.reduce((s: number,m: any)=>s+m.weight,0);
  const ytdMeatVal = ytdMeat.reduce((s: number,m: any)=>s+m.value,0);
  const totalFeedExpense = (d.feed||[]).reduce((s: number,f: any)=>s+((f.lbs||0)*(f.costPerLb||0)),0);

  const onHandEggVal = SPECIES.reduce((s,sp)=>s+((d.eggs[sp]||0)/12)*EGG_PRICE[sp],0);
  const onHandMeatVal = ytdMeatVal;
  const onHandSupplyVal = (d.supplies||[]).reduce((s: number,i: any)=>s+(i.value||0)*i.qty,0);

  const print = ()=>{
    const w=window.open("","_blank","width=700,height=900");
    if(!w) return;
    const dateStr=new Date().toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric"});
    w.document.write(`<!DOCTYPE html><html><head><title>Homestead Report ${thisYear}</title>
<style>body{font-family:sans-serif;color:#3D3028;padding:2rem;max-width:680px;margin:0 auto}
h1{font-size:20px;font-weight:500;margin-bottom:4px}
.sub{color:#6B5E4E;font-size:13px;margin-bottom:2rem}
h2{font-size:14px;font-weight:500;color:#8B6F47;border-bottom:1px solid #E8E2D8;padding-bottom:4px;margin:1.5rem 0 8px}
table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:1rem}
th{text-align:left;padding:6px 8px;background:#F5F0E8;font-weight:500;color:#6B5E4E}
td{padding:6px 8px;border-bottom:1px solid #E8E2D8}
.val{text-align:right;font-weight:500;color:#8B6F47}
.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:1.5rem}
.metric{background:#F5F0E8;border-radius:8px;padding:12px;text-align:center}
.metric .l{font-size:11px;color:#6B5E4E;margin-bottom:4px}
.metric .v{font-size:18px;font-weight:500}
@media print{button{display:none}}
</style></head><body>
<h1>Homestead Operations Report</h1>
<div class="sub">Generated ${dateStr} — Year to date ${thisYear}</div>
<div class="summary">
<div class="metric"><div class="l">YTD egg value</div><div class="v">${fmt$(ytdEggVal)}</div></div>
<div class="metric"><div class="l">YTD meat value</div><div class="v">${fmt$(ytdMeatVal)}</div></div>
<div class="metric"><div class="l">Total feed logs</div><div class="v">${fmt$(totalFeedExpense)}</div></div>
</div>
<h2>Flock inventory</h2>
<table><thead><tr><th>Species</th><th>Count</th><th>Sex</th><th>Purpose</th><th>Age</th></tr></thead><tbody>
${d.flock.map((b: any)=>`<tr><td style="text-transform:capitalize">${b.species}</td><td>${b.count}</td><td>${b.sex}</td><td>${b.purpose}</td><td>${b.age||"—"}</td></tr>`).join("")}
</tbody></table>
<h2>Egg inventory — on hand</h2>
<table><thead><tr><th>Species</th><th>Eggs</th><th>Dozens</th><th class="val">Value</th></tr></thead><tbody>
${SPECIES.map(sp=>`<tr><td style="text-transform:capitalize">${sp}</td><td>${d.eggs[sp]||0}</td><td>${((d.eggs[sp]||0)/12).toFixed(1)}</td><td class="val">${fmt$((d.eggs[sp]||0)/12*EGG_PRICE[sp])}</td></tr>`).join("")}
<tr><td colspan="3"><strong>Total</strong></td><td class="val"><strong>${fmt$(onHandEggVal)}</strong></td></tr>
</tbody></table>
<h2>YTD egg production</h2>
<table><thead><tr><th>Species</th><th>Eggs collected</th><th>Dozens</th><th class="val">Value</th></tr></thead><tbody>
${SPECIES.map(sp=>`<tr><td style="text-transform:capitalize">${sp}</td><td>${ytdEggs[sp]}</td><td>${(ytdEggs[sp]/12).toFixed(1)}</td><td class="val">${fmt$(ytdEggs[sp]/12*EGG_PRICE[sp])}</td></tr>`).join("")}
<tr><td colspan="3"><strong>Total</strong></td><td class="val"><strong>${fmt$(ytdEggVal)}</strong></td></tr>
</tbody></table>
<h2>YTD meat production</h2>
<table><thead><tr><th>Date</th><th>Species</th><th>Weight (lbs)</th><th class="val">Value</th></tr></thead><tbody>
${ytdMeat.length?ytdMeat.map((m: any)=>`<tr><td>${m.date}</td><td style="text-transform:capitalize">${m.species}</td><td>${m.weight.toFixed(1)}</td><td class="val">${fmt$(m.value)}</td></tr>`).join(""):"<tr><td colspan='4'>No harvests this year</td></tr>"}
${ytdMeat.length?`<tr><td colspan="2"><strong>Total</strong></td><td><strong>${ytdMeatLbs.toFixed(1)} lbs</strong></td><td class="val"><strong>${fmt$(ytdMeatVal)}</strong></td></tr>`:""}
</tbody></table>
<h2>Feed entry logs</h2>
<table><thead><tr><th>Date</th><th>Variety</th><th>Texture</th><th>Protein</th><th>Lbs</th><th class="val">Expense</th></tr></thead><tbody>
${d.feed.map((f: any)=>`<tr><td>${f.date||"—"}</td><td>${f.variety}</td><td>${f.texture}</td><td>${f.protein}%</td><td>${fmtLbs(f.lbs)}</td><td class="val">${fmt$(f.lbs*f.costPerLb)}</td></tr>`).join("")||"<tr><td colspan='6'>No feed entry records</td></tr>"}
</tbody></table>
<h2>Supplies inventory</h2>
<table><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th class="val">Value</th></tr></thead><tbody>
${d.supplies.map((s: any)=>`<tr><td>${s.name}</td><td>${s.qty}</td><td>${s.unit}</td><td class="val">${s.value?fmt$(s.value*s.qty):"—"}</td></tr>`).join("")||"<tr><td colspan='4'>No supplies on file</td></tr>"}
</tbody></table>
<h2>Financial summary</h2>
<table><tbody>
<tr><td>YTD egg revenue</td><td class="val">${fmt$(ytdEggVal)}</td></tr>
<tr><td>YTD meat value</td><td class="val">${fmt$(ytdMeatVal)}</td></tr>
<tr><td>Current inventory value (eggs + meat + supplies)</td><td class="val">${fmt$(onHandEggVal+onHandMeatVal+onHandSupplyVal)}</td></tr>
<tr><td>Total logged feed costs</td><td class="val" style="color:#C17A5A">${fmt$(totalFeedExpense)}</td></tr>
<tr><td><strong>Financial net (production − feed logs)</strong></td><td class="val"><strong>${fmt$(ytdEggVal+ytdMeatVal-totalFeedExpense)}</strong></td></tr>
</tbody></table>
<button onclick="window.print()" style="margin-top:1rem;padding:10px 20px;background:#8B6F47;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px">Print / Save as PDF</button>
</body></html>`);
    w.document.close();
  };

  return <div>
    <Card style={{marginBottom:"1.5rem"}}>
      <div style={{fontWeight:500,fontSize:15,color:C.deep,marginBottom:4}}>Year-to-date report — {thisYear}</div>
      <div style={{fontSize:13,color:C.stone,marginBottom:14}}>Full snapshot of flock, feed logging history, and production parameters. Opens a printable invoice/report.</div>
      <Btn onClick={print} style={{display:"flex",alignItems:"center",gap:8}}>
        <i className="ti ti-file-text" style={{fontSize:16}} aria-hidden="true"/>Generate report
      </Btn>
    </Card>

    <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:"1rem"}}>
      {[["YTD egg value",fmt$(ytdEggVal)],["YTD meat value",fmt$(ytdMeatVal)],["Total feed log",fmt$(totalFeedExpense)]].map(([l,v])=>(
        <div key={l} style={styles.metricCard}>
          <div style={{fontSize:11,color:C.stone,marginBottom:4,fontWeight:500}}>{l}</div>
          <div style={{fontSize:18,fontWeight:500,color:C.deep}}>{v}</div>
        </div>
      ))}
    </div>
    <div style={{...styles.metricCard,marginBottom:"1rem",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
      <span style={{fontSize:13,color:C.stone}}>Net (production − feed cost)</span>
      <span style={{fontSize:18,fontWeight:500,color:ytdEggVal+ytdMeatVal-totalFeedExpense>=0?C.darkSage:C.clay}}>{fmt$(ytdEggVal+ytdMeatVal-totalFeedExpense)}</span>
    </div>

    <div style={styles.sectionHead}>Flock summary</div>
    {d.flock.length===0&&<div style={{fontSize:13,color:C.stone}}>No birds on file.</div>}
    {SPECIES.map(sp=>{
      const birds=d.flock.filter((b: any)=>b.species===sp);
      if(!birds.length) return null;
      const total=birds.reduce((s: number,b: any)=>s+Number(b.count||1),0);
      const byPurpose=PURPOSES.reduce((o,p)=>{
        const n=birds.filter((b: any)=>b.purpose===p).reduce((s: number,b: any)=>s+Number(b.count||1),0);
        return n>0?{...o,[p]:n}:o;
      },{} as Record<string,number>);
      return <div key={sp} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:`0.5px solid ${C.mist}`,fontSize:13}}>
        <span style={{textTransform:"capitalize",fontWeight:500,color:spColor[sp],minWidth:60}}>{sp}</span>
        <span style={{color:C.stone,minWidth:50}}>{total} birds</span>
        <div style={{display:"flex",gap:4,flexWrap:"wrap",justifyContent:"flex-end"}}>
          {Object.entries(byPurpose).map(([p,n])=><Chip key={p} label={`${n} ${p}`} color={purpColor[p]}/>)}
        </div>
      </div>;
    })}

    <div style={styles.sectionHead}>Recent feed records</div>
    {d.feed.length===0&&<div style={{fontSize:13,color:C.stone}}>No feed records on file.</div>}
    {d.feed.slice(-5).reverse().map((f: any)=>(
      <div key={f.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"7px 0",borderBottom:`0.5px solid ${C.mist}`,fontSize:13}}>
        <span style={{fontWeight:500}}>{f.variety} ({f.texture})</span>
        <Chip label={f.species} color={f.species==="all"?C.bark:spColor[f.species]}/>
        <span style={{color:C.stone}}>{fmtLbs(f.lbs)}</span>
        <span style={{color:C.bark,fontWeight:500}}>{f.costPerLb ? fmt$(f.lbs * f.costPerLb) : "—"}</span>
      </div>
    ))}
  </div>;
}

function SuppliesTab({d,save}: any) {
  const [form,setForm] = useState({name:"",qty:1,unit:"units",value:0,low:0});

  const inputStyle = {width:"100%", height:34, boxSizing:"border-box" as const, border:`1px solid ${C.mist}`, borderRadius:"6px", padding:"0 8px", color:C.deep};

  const add = ()=>{
    if(!form.name) return;
    save({...d,supplies:[...d.supplies,{...form,qty:Number(form.qty),value:Number(form.value),low:Number(form.low),id:Date.now()}]});
    setForm({name:"",qty:1,unit:"units",value:0,low:0});
  };
  const adj = (id: number,delta: number)=>save({...d,supplies:d.supplies.map((s: any)=>s.id===id?{...s,qty:Math.max(0,s.qty+delta)}:s)});

  return <div>
    <Card>
      <div style={{fontWeight:500,marginBottom:12,color:C.deep}}>Add supply item</div>
      <FieldGroup>
        <Field label="Item name"><input type="text" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} style={inputStyle}/></Field>
        <Field label="Qty"><NumberStepper min={0} value={form.qty} onChange={v=>setForm({...form,qty:Number(v)})}/></Field>
        <Field label="Unit"><input type="text" placeholder="bags, rolls…" value={form.unit} onChange={e=>setForm({...form,unit:e.target.value})} style={inputStyle}/></Field>
        <Field label="Value per unit ($)"><NumberStepper min={0} step={0.01} value={form.value} onChange={v=>setForm({...form,value:Number(v)})}/></Field>
        <Field label="Low alert at"><NumberStepper min={0} value={form.low} onChange={v=>setForm({...form,low:Number(v)})}/></Field>
      </FieldGroup>
      <Btn onClick={add}>Add item</Btn>
    </Card>

    {d.supplies.length===0&&<div style={{fontSize:13,color:C.stone,textAlign:"center",padding:"1.5rem"}}>No supplies tracked yet.</div>}
    {d.supplies.map((s: any)=>{
      const isLow=s.qty<=(s.low||0);
      return <Card key={s.id} style={{marginBottom:8}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{fontWeight:500,fontSize:15,color:C.deep}}>{s.name}</div>
            <div style={{fontSize:12,color:C.stone,marginTop:2}}>
              {s.value>0&&<span style={{color:C.bark,fontWeight:500}}>{fmt$(s.value*s.qty)} total · </span>}
              {s.unit}{isLow&&<span style={{color:C.clay,fontWeight:500,marginLeft:6}}>Low stock</span>}
            </div>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <button onClick={()=>adj(s.id,-1)} style={{background:C.mist,border:"none",borderRadius:"6px",width:30,height:30,cursor:"pointer",color:C.deep,fontWeight:500}}>−</button>
            <span style={{minWidth:36,textAlign:"center",fontWeight:500,fontSize:15}}>{s.qty}</span>
            <button onClick={()=>adj(s.id,1)} style={{background:C.mist,border:"none",borderRadius:"6px",width:30,height:30,cursor:"pointer",color:C.deep,fontWeight:500}}>+</button>
            <GhostBtn onClick={()=>save({...d,supplies:d.supplies.filter((x: any)=>x.id!==s.id)})} style={{color:C.clay,marginLeft:4}}>Remove</GhostBtn>
          </div>
        </div>
      </Card>;
    })}
  </div>;
}
