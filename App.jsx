import { useState, useMemo, useRef } from "react";

const tg = window.Telegram?.WebApp;
if (tg) { tg.expand(); tg.ready(); }

const C = {
  bg:"#050d1a", bg2:"#07111f", panel:"#0c1c30", panel2:"#0f2238",
  border:"rgba(30,120,200,.13)", border2:"rgba(30,120,200,.26)", border3:"rgba(30,120,200,.5)",
  blue:"#1e78c8", lblue:"#4da3e8", cyan:"#00d4ff",
  green:"#00e676", amber:"#ffb300", red:"#ff4444",
  white:"#d0e4f4", dim:"#2a4a6a", muted:"#4a7090",
};
const MONO = "'Space Mono',monospace";
const BEBAS = "'Bebas Neue',cursive";

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Space+Mono:wght@400;700&family=DM+Sans:wght@300;400;500&display=swap');
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;overflow:hidden}
body{background:#050d1a;color:#d0e4f4;font-family:'DM Sans',sans-serif;font-weight:300;-webkit-font-smoothing:antialiased}
::-webkit-scrollbar{width:3px}::-webkit-scrollbar-track{background:#07111f}::-webkit-scrollbar-thumb{background:#1a3050}
input,select{appearance:none;-webkit-appearance:none;outline:none}
button{cursor:pointer}
@keyframes up{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
`;

// ── COUNTRY RULES DATABASE ────────────────────────────────────────────────────
const COUNTRIES = {
  ar:{ name:"Argentina",    flag:"🇦🇷", threshold:183, system:"worldwide",     tiebreaker:"centro_vida",   specialRules:[], exitTax:false, notable:"" },
  au:{ name:"Australia",    flag:"🇦🇺", threshold:183, system:"worldwide",     tiebreaker:"domicile",      specialRules:["183_days","resides_test","domicile_test"], exitTax:false, notable:"Domicile test: si tu domicilio de origen es Australia, seguís siendo residente aunque te vayas." },
  br:{ name:"Brasil",       flag:"🇧🇷", threshold:183, system:"worldwide",     tiebreaker:"centro_vita",   specialRules:["exit_declaration"], exitTax:true, notable:"⚠️ Requiere 'Declaração de Saída Definitiva' formal. Sin ella seguís siendo residente." },
  ca:{ name:"Canadá",       flag:"🇨🇦", threshold:183, system:"worldwide",     tiebreaker:"significant_ties", specialRules:["deemed_resident","provincial"], exitTax:true, notable:"⚠️ 'Significant ties' incluyen casa, cónyuge, hijos en Canadá. May be deemed resident incluso sin 183 días." },
  cl:{ name:"Chile",        flag:"🇨🇱", threshold:183, system:"worldwide",     tiebreaker:"residencia",    specialRules:[], exitTax:false, notable:"" },
  co:{ name:"Colombia",     flag:"🇨🇴", threshold:183, system:"worldwide",     tiebreaker:"domicilio",     specialRules:[], exitTax:false, notable:"" },
  de:{ name:"Alemania",     flag:"🇩🇪", threshold:183, system:"worldwide",     tiebreaker:"gewohnlicher_aufenthalt", specialRules:["wegzugsteuer"], exitTax:true, notable:"⚠️ Wegzugsteuer: participaciones ≥1% en empresas tributan plusvalías latentes al salir." },
  ae:{ name:"UAE/Dubai",    flag:"🇦🇪", threshold:183, system:"territorial",   tiebreaker:"n/a",           specialRules:[], exitTax:false, notable:"0% IRPF. Residencia con visa activa. Sin umbral de días requerido para mantener status." },
  es:{ name:"España",       flag:"🇪🇸", threshold:183, system:"worldwide",     tiebreaker:"nucleo_interes", specialRules:["modelo_720","beckham","hacienda_presuncion"], exitTax:true, notable:"⚠️ Hacienda presume residencia si familia o activos principales en España. Modelo 720 para activos >50k€ exterior." },
  fr:{ name:"Francia",      flag:"🇫🇷", threshold:183, system:"worldwide",     tiebreaker:"foyer",         specialRules:["exit_tax_strict"], exitTax:true, notable:"⚠️ Exit tax strict: plusvalías latentes de acciones >50% en empresa al salir. Uno de los más agresivos de la UE." },
  gb:{ name:"Reino Unido",  flag:"🇬🇧", threshold:183, system:"worldwide",     tiebreaker:"statutory_residence_test", specialRules:["statutory_test","split_year","non_dom"], exitTax:false, notable:"UK tiene Statutory Residence Test complejo: cuenta días, lazos (cama, trabajo, familia). No-dom para extranjeros." },
  ge:{ name:"Georgia",      flag:"🇬🇪", threshold:183, system:"territorial",   tiebreaker:"n/a",           specialRules:["virtual_zone"], exitTax:false, notable:"Sistema territorial. Ingresos del exterior 0%. Virtual Zone: 0% corporate IT." },
  id:{ name:"Indonesia",    flag:"🇮🇩", threshold:183, system:"worldwide",     tiebreaker:"domisili",      specialRules:[], exitTax:false, notable:"" },
  in:{ name:"India",        flag:"🇮🇳", threshold:182, system:"worldwide",     tiebreaker:"ror",           specialRules:["ror_test","nri_status"], exitTax:false, notable:"NRI status: si pasás <182 días sos Non-Resident Indian. Menos de 60 días en India + <365 en últimos 4 años: exento." },
  it:{ name:"Italia",       flag:"🇮🇹", threshold:183, system:"worldwide",     tiebreaker:"domicilio_civile", specialRules:["anagrafe_presuncion","flat_tax_100k"], exitTax:true, notable:"⚠️ Registro anagrafe: si seguís inscrito sos residente. Flat tax €100k/año para nuevos residentes (regime impatriati)." },
  mx:{ name:"México",       flag:"🇲🇽", threshold:183, system:"worldwide",     tiebreaker:"casa_habitacion", specialRules:[], exitTax:false, notable:"" },
  nl:{ name:"Países Bajos", flag:"🇳🇱", threshold:183, system:"worldwide",     tiebreaker:"durable_ties",  specialRules:["30pct_ruling","exit_levy"], exitTax:true, notable:"30% ruling: descuento 30% renta para expatriados contratados. Exit levy sobre pensiones al salir." },
  pe:{ name:"Perú",         flag:"🇵🇪", threshold:183, system:"territorial_5y", tiebreaker:"domicilio",    specialRules:["5y_exemption"], exitTax:false, notable:"Extranjeros: solo tributan fuente peruana los primeros 5 años de residencia." },
  pt:{ name:"Portugal",     flag:"🇵🇹", threshold:183, system:"worldwide",     tiebreaker:"habitual_residence", specialRules:["nhr_ifici","saida_definitiva"], exitTax:true, notable:"NHR/IFICI: flat 20% ingresos elegibles 10 años. Salida definitiva requiere trámite formal." },
  py:{ name:"Paraguay",     flag:"🇵🇾", threshold:183, system:"territorial",   tiebreaker:"n/a",           specialRules:[], exitTax:false, notable:"Sistema territorial puro. Ingresos del exterior 0%. Sin exit tax." },
  ru:{ name:"Rusia",        flag:"🇷🇺", threshold:183, system:"worldwide",     tiebreaker:"n/a",           specialRules:["sanctions_risk"], exitTax:false, notable:"⚠️ Riesgo sanciones OFAC para no-ciudadanos. Transferencias internacionales muy limitadas." },
  sg:{ name:"Singapur",     flag:"🇸🇬", threshold:183, system:"territorial",   tiebreaker:"n/a",           specialRules:[], exitTax:false, notable:"Sistema territorial. 0% CGT, 0% dividendos. Expats no pagan CPF." },
  th:{ name:"Tailandia",    flag:"🇹🇭", threshold:180, system:"territorial_remittance", tiebreaker:"n/a", specialRules:["remittance_rule_2024"], exitTax:false, notable:"Regla 2024: ingresos del exterior solo tributan si remitidos a Tailandia en el mismo año fiscal." },
  uy:{ name:"Uruguay",      flag:"🇺🇾", threshold:60,  system:"territorial_modified", tiebreaker:"centro_economico", specialRules:["60_days_trap","inversion_option"], exitTax:false, notable:"⚠️ TRAMPA: residencia fiscal con solo 60 días de presencia O inversión >$380k. Muy fácil de activar involuntariamente." },
  us:{ name:"EE.UU.",       flag:"🇺🇸", threshold:183, system:"citizenship_based", tiebreaker:"n/a",       specialRules:["citizenship_tax","fbar","fatca","substantial_presence"], exitTax:true, notable:"⚠️ ÚNICO EN EL MUNDO: ciudadanos tributan mundialmente sin importar dónde viven. FBAR para cuentas >$10k exterior." },
  vn:{ name:"Vietnam",      flag:"🇻🇳", threshold:183, system:"worldwide",     tiebreaker:"n/a",           specialRules:[], exitTax:false, notable:"" },
  za:{ name:"Sudáfrica",    flag:"🇿🇦", threshold:183, system:"worldwide",     tiebreaker:"ordinarily_resident", specialRules:["ordinarily_resident_test","exit_charge"], exitTax:true, notable:"⚠️ 'Ordinarily resident' test: si siempre volvés a SA, podés ser residente aunque no estés 183 días. Exit charge al salir." },
  mt:{ name:"Malta",        flag:"🇲🇹", threshold:183, system:"worldwide_remittance", tiebreaker:"n/a",    specialRules:["non_dom","remittance_basis"], exitTax:false, notable:"Non-dom + remittance basis: solo tributa ingresos remitidos a Malta. Muy flexible para nómadas." },
  ee:{ name:"Estonia",      flag:"🇪🇪", threshold:183, system:"worldwide",     tiebreaker:"n/a",           specialRules:["e_residency","oü_structure"], exitTax:false, notable:"e-Residency no crea residencia fiscal. OÜ: 0% si no distribuís dividendos." },
  hr:{ name:"Croacia",      flag:"🇭🇷", threshold:183, system:"worldwide",     tiebreaker:"n/a",           specialRules:["nomad_visa"], exitTax:false, notable:"Primera visa nómada UE. Residencia fiscal solo si superás 183 días." },
  pl:{ name:"Polonia",      flag:"🇵🇱", threshold:183, system:"worldwide",     tiebreaker:"centrum_interesow", specialRules:["ip_box","zus_fixed"], exitTax:false, notable:"IP Box 5% para ingresos de propiedad intelectual. ZUS fijo mensual independiente de ingresos." },
};

const countryList = Object.entries(COUNTRIES)
  .map(([id, c]) => ({ id, ...c }))
  .sort((a, b) => a.name.localeCompare(b.name));

const MONTHS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];

// ── ANALYSIS ENGINE ──────────────────────────────────────────────────────────
function analyzeTrips(trips, passportCountry, hasUSCitizenship) {
  const alerts = [];
  const countryDays = {};

  // Count days per country
  for (const trip of trips) {
    if (!trip.country || !trip.entry || !trip.exit) continue;
    const entry = new Date(trip.entry);
    const exit = new Date(trip.exit);
    const days = Math.max(0, Math.round((exit - entry) / 86400000));
    countryDays[trip.country] = (countryDays[trip.country] || 0) + days;
  }

  const totalDays = Object.values(countryDays).reduce((a, b) => a + b, 0);
  const results = [];

  for (const [cid, days] of Object.entries(countryDays)) {
    const country = COUNTRIES[cid];
    if (!country) continue;

    const threshold = country.threshold;
    const pct = Math.min((days / threshold) * 100, 100);
    const remaining = Math.max(0, threshold - days);
    let risk = "verde";
    let riskLabel = "✅ SEGURO";
    const flags = [];

    if (days >= threshold) {
      risk = "rojo";
      riskLabel = "🔴 RESIDENTE FISCAL";
      flags.push(`Superaste ${threshold} días → residente fiscal potencial en ${country.name}`);
    } else if (days >= threshold * 0.75) {
      risk = "rojo";
      riskLabel = "🔴 CRÍTICO";
      flags.push(`Solo ${remaining} días restantes antes de residencia fiscal`);
    } else if (days >= threshold * 0.5) {
      risk = "amber";
      riskLabel = "⚠️ ATENCIÓN";
      flags.push(`${remaining} días restantes — monitorea de cerca`);
    }

    // Special rules
    if (cid === "uy" && days >= 60) {
      risk = "rojo";
      riskLabel = "🔴 RESIDENTE FISCAL";
      flags.push("⚠️ Uruguay: umbral 60 días — ya sos residente fiscal potencial");
    }
    if (cid === "in" && days >= 182) {
      flags.push("India: NRI status perdido — ahora tributás ingresos mundiales");
    }
    if (country.specialRules.includes("domicile_test") && passportCountry === cid) {
      flags.push(`Test de domicilio: tu pasaporte es de ${country.name} — revisá si seguís siendo residente por domicilio aunque no estés 183 días`);
    }
    if (country.exitTax && days > 30) {
      flags.push(`${country.name} tiene exit tax — si estableciste residencia, planificá salida con asesor`);
    }
    if (country.specialRules.includes("hacienda_presuncion") && days > 90) {
      flags.push("⚠️ España: Hacienda puede presumir residencia si tu familia o activos principales están aquí");
    }
    if (country.specialRules.includes("significant_ties") && days > 60) {
      flags.push("⚠️ Canadá: Vínculos significativos (casa, familia, trabajo) pueden crear residencia independientemente de los días");
    }
    if (country.notable) flags.push(country.notable);

    results.push({ cid, country, days, threshold, pct, remaining, risk, riskLabel, flags });
  }

  // Sort by risk severity
  results.sort((a, b) => {
    const order = { rojo: 0, amber: 1, verde: 2 };
    return (order[a.risk] ?? 3) - (order[b.risk] ?? 3);
  });

  // Global alerts
  const countriesOver183 = results.filter(r => r.days >= 183).length;
  if (countriesOver183 > 1) {
    alerts.push({ type: "rojo", msg: `⚠️ CONFLICTO: Superaste 183 días en ${countriesOver183} países simultáneamente. Riesgo de doble reclamación de residencia fiscal. Consultá asesor urgente.` });
  }

  if (hasUSCitizenship) {
    alerts.push({ type: "rojo", msg: "🇺🇸 CIUDADANO USA: Obligación fiscal mundial independientemente de dónde vivas. FBAR si cuentas >$10k exterior. Formulario 2555 para Foreign Earned Income Exclusion ($120k exentos 2024)." });
  }

  const noCountry = totalDays < 365;
  if (noCountry && Object.keys(countryDays).length > 0) {
    const covered = Object.values(countryDays).reduce((a, b) => a + b, 0);
    if (covered < 365) {
      alerts.push({ type: "amber", msg: `Tu ruta cubre ${covered} días. Tenés ${365 - covered} días sin contabilizar. Asegurate de no crear residencia involuntaria en días no registrados.` });
    }
  }

  return { results, alerts, countryDays, totalDays };
}

// ── COMPONENTS ────────────────────────────────────────────────────────────────
function RiskBar({ pct, color }) {
  return (
    <div style={{ height: 5, background: C.dim, borderRadius: 2, overflow: "hidden", marginTop: 5 }}>
      <div style={{ height: "100%", width: `${Math.min(pct, 100)}%`, background: color, transition: "width .5s ease", borderRadius: 2 }} />
    </div>
  );
}

const riskColor = r => r === "rojo" ? C.red : r === "amber" ? C.amber : C.green;

export default function App() {
  const [view, setView] = useState("input"); // input | results
  const [trips, setTrips] = useState([{ id: 1, country: "", entry: "", exit: "", note: "" }]);
  const [passportCountry, setPassportCountry] = useState("");
  const [hasUSCitizenship, setHasUSCitizenship] = useState(false);
  const nextId = useRef(2);

  const addTrip = () => {
    setTrips(prev => [...prev, { id: nextId.current++, country: "", entry: "", exit: "", note: "" }]);
  };
  const removeTrip = (id) => setTrips(prev => prev.filter(t => t.id !== id));
  const updateTrip = (id, field, val) => setTrips(prev => prev.map(t => t.id === id ? { ...t, [field]: val } : t));

  const analysis = useMemo(() => {
    if (view !== "results") return null;
    return analyzeTrips(trips, passportCountry, hasUSCitizenship);
  }, [view, trips, passportCountry, hasUSCitizenship]);

  const validTrips = trips.filter(t => t.country && t.entry && t.exit);

  return (
    <>
      <style>{CSS}</style>
      <div style={{ background: C.bg, height: "100vh", display: "flex", flexDirection: "column" }}>
        <div style={{ position: "fixed", inset: 0, backgroundImage: `linear-gradient(${C.border} 1px,transparent 1px),linear-gradient(90deg,${C.border} 1px,transparent 1px)`, backgroundSize: "40px 40px", pointerEvents: "none", zIndex: 0 }} />
        <div style={{ position: "fixed", top: 0, left: 0, right: 0, height: 160, background: `radial-gradient(ellipse 80% 100% at 50% 0%,rgba(30,120,200,.07) 0%,transparent 70%)`, pointerEvents: "none", zIndex: 0 }} />

        <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          {/* NAV */}
          <div style={{ height: 46, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 14px", background: "rgba(5,13,26,.97)", borderBottom: `1px solid ${C.border2}`, flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontFamily: MONO, fontSize: 11, color: C.blue, fontWeight: 700 }}>◈</span>
              <span style={{ fontFamily: BEBAS, fontSize: 13, letterSpacing: ".18em" }}>PT <span style={{ color: C.blue }}>//</span> LEGAL CHECKER</span>
            </div>
            {view === "results" && (
              <button onClick={() => setView("input")} style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: ".15em", padding: "5px 10px", border: `1px solid ${C.border2}`, background: "none", color: C.blue }}>← EDITAR</button>
            )}
          </div>

          {/* TABS */}
          <div style={{ display: "flex", borderBottom: `1px solid ${C.border}`, flexShrink: 0 }}>
            {[{ id: "input", l: "VIAJES" }, { id: "results", l: "ANÁLISIS" }].map(t => (
              <div key={t.id} onClick={() => t.id === "results" ? validTrips.length > 0 && setView("results") : setView("input")}
                style={{ flex: 1, padding: "9px 0", textAlign: "center", fontFamily: MONO, fontSize: 8, letterSpacing: ".2em", color: view === t.id ? C.lblue : C.dim, borderBottom: view === t.id ? `2px solid ${C.blue}` : "2px solid transparent", cursor: "pointer" }}>
                {t.l}
              </div>
            ))}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px 20px" }}>

            {/* ── INPUT VIEW ── */}
            {view === "input" && (
              <div style={{ animation: "up .3s ease" }}>

                {/* Passport */}
                <div style={{ background: C.panel, border: `1px solid ${C.border2}`, padding: "11px 12px", marginBottom: 10 }}>
                  <div style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: ".22em", color: C.dim, textTransform: "uppercase", marginBottom: 8 }}>CONFIGURACIÓN PERSONAL</div>
                  <div style={{ marginBottom: 8 }}>
                    <div style={{ fontFamily: MONO, fontSize: 8, color: C.muted, letterSpacing: ".14em", textTransform: "uppercase", marginBottom: 4 }}>PAÍS DE PASAPORTE / ORIGEN</div>
                    <div style={{ position: "relative" }}>
                      <select value={passportCountry} onChange={e => setPassportCountry(e.target.value)}
                        style={{ width: "100%", background: C.bg2, border: `1px solid ${C.border2}`, color: C.white, padding: "8px 28px 8px 10px", fontFamily: MONO, fontSize: 10 }}>
                        <option value="">— Seleccionar —</option>
                        {countryList.map(c => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
                      </select>
                      <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: C.muted, pointerEvents: "none", fontFamily: MONO }}>▾</span>
                    </div>
                  </div>
                  <div onClick={() => setHasUSCitizenship(!hasUSCitizenship)}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", background: hasUSCitizenship ? `${C.red}15` : C.bg2, border: `1px solid ${hasUSCitizenship ? C.red : C.border}`, cursor: "pointer" }}>
                    <div style={{ width: 14, height: 14, border: `2px solid ${hasUSCitizenship ? C.red : C.muted}`, background: hasUSCitizenship ? C.red : "none", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      {hasUSCitizenship && <span style={{ color: "#fff", fontSize: 9, fontWeight: 700 }}>✓</span>}
                    </div>
                    <span style={{ fontFamily: MONO, fontSize: 8.5, color: hasUSCitizenship ? C.red : C.muted }}>🇺🇸 Tengo ciudadanía / green card americana</span>
                  </div>
                </div>

                {/* Trip list */}
                <div style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: ".22em", color: C.dim, textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  REGISTRO DE VIAJES
                  <div style={{ flex: 1, height: 1, background: C.border }} />
                  <span style={{ color: C.blue }}>{validTrips.length} registrados</span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {trips.map((trip, idx) => (
                    <div key={trip.id} style={{ background: C.panel, border: `1px solid ${C.border2}`, padding: "10px 11px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ fontFamily: MONO, fontSize: 8, color: C.dim, letterSpacing: ".15em" }}>VIAJE #{idx + 1}</span>
                        {trips.length > 1 && (
                          <button onClick={() => removeTrip(trip.id)} style={{ background: "none", border: "none", color: C.muted, fontFamily: MONO, fontSize: 11, padding: "0 4px" }}>×</button>
                        )}
                      </div>
                      {/* Country */}
                      <div style={{ position: "relative", marginBottom: 6 }}>
                        <select value={trip.country} onChange={e => updateTrip(trip.id, "country", e.target.value)}
                          style={{ width: "100%", background: C.bg2, border: `1px solid ${trip.country ? C.border2 : C.border}`, color: trip.country ? C.white : C.muted, padding: "7px 28px 7px 10px", fontFamily: MONO, fontSize: 10 }}>
                          <option value="">🌍 País...</option>
                          {countryList.map(c => <option key={c.id} value={c.id}>{c.flag} {c.name}</option>)}
                        </select>
                        <span style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", color: C.muted, pointerEvents: "none", fontFamily: MONO }}>▾</span>
                      </div>
                      {/* Dates */}
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                        <div>
                          <div style={{ fontFamily: MONO, fontSize: 7, color: C.dim, letterSpacing: ".1em", marginBottom: 3 }}>ENTRADA</div>
                          <input type="date" value={trip.entry} onChange={e => updateTrip(trip.id, "entry", e.target.value)}
                            style={{ width: "100%", background: C.bg2, border: `1px solid ${C.border}`, color: C.white, padding: "6px 8px", fontFamily: MONO, fontSize: 9 }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: MONO, fontSize: 7, color: C.dim, letterSpacing: ".1em", marginBottom: 3 }}>SALIDA</div>
                          <input type="date" value={trip.exit} onChange={e => updateTrip(trip.id, "exit", e.target.value)}
                            style={{ width: "100%", background: C.bg2, border: `1px solid ${C.border}`, color: C.white, padding: "6px 8px", fontFamily: MONO, fontSize: 9 }} />
                        </div>
                      </div>
                      {/* Days preview */}
                      {trip.entry && trip.exit && (
                        <div style={{ fontFamily: MONO, fontSize: 8, color: C.cyan, marginTop: 5 }}>
                          {Math.max(0, Math.round((new Date(trip.exit) - new Date(trip.entry)) / 86400000))} días
                          {trip.country && COUNTRIES[trip.country] && (
                            <span style={{ color: C.muted }}> · límite {COUNTRIES[trip.country].threshold}d en {COUNTRIES[trip.country].name}</span>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <button onClick={addTrip}
                  style={{ width: "100%", fontFamily: MONO, fontSize: 8.5, letterSpacing: ".2em", padding: "10px", background: "none", border: `1px solid ${C.border2}`, color: C.lblue, marginTop: 8 }}>
                  + AGREGAR VIAJE
                </button>

                <button onClick={() => setView("results")} disabled={validTrips.length === 0}
                  style={{ width: "100%", fontFamily: MONO, fontSize: 9, letterSpacing: ".25em", padding: "13px", background: validTrips.length > 0 ? C.blue : C.dim, border: "none", color: "#fff", fontWeight: 700, marginTop: 8 }}>
                  ▶ ANALIZAR RUTA ({validTrips.length} viajes)
                </button>

                <div style={{ fontFamily: MONO, fontSize: 7.5, color: C.dim, textAlign: "center", marginTop: 8, lineHeight: 1.6 }}>
                  Ingresá tus viajes del año actual. La app detecta residencias fiscales involuntarias y riesgos legales.
                </div>
              </div>
            )}

            {/* ── RESULTS VIEW ── */}
            {view === "results" && analysis && (
              <div style={{ animation: "up .3s ease" }}>

                {/* Summary bar */}
                <div style={{ background: C.panel2, border: `1px solid ${C.border2}`, padding: "12px 14px", marginBottom: 8 }}>
                  <div style={{ fontFamily: MONO, fontSize: 8, color: C.muted, letterSpacing: ".2em", marginBottom: 6 }}>RESUMEN DEL AÑO</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                    {[
                      { l: "PAÍSES", v: Object.keys(analysis.countryDays).length },
                      { l: "DÍAS TOTAL", v: analysis.totalDays },
                      { l: "ALERTAS", v: analysis.results.filter(r => r.risk !== "verde").length, col: analysis.results.filter(r => r.risk !== "verde").length > 0 ? C.red : C.green },
                    ].map(it => (
                      <div key={it.l} style={{ background: C.bg2, border: `1px solid ${C.border}`, padding: "8px", textAlign: "center" }}>
                        <div style={{ fontFamily: BEBAS, fontSize: 22, color: it.col || C.cyan, lineHeight: 1 }}>{it.v}</div>
                        <div style={{ fontFamily: MONO, fontSize: 6.5, color: C.dim, letterSpacing: ".1em", marginTop: 2 }}>{it.l}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Global alerts */}
                {analysis.alerts.map((a, i) => (
                  <div key={i} style={{ padding: "9px 11px", background: `${riskColor(a.type)}12`, border: `1px solid ${riskColor(a.type)}40`, marginBottom: 7, fontFamily: MONO, fontSize: 8, color: riskColor(a.type), lineHeight: 1.7 }}>
                    {a.msg}
                  </div>
                ))}

                {/* Per-country analysis */}
                <div style={{ fontFamily: MONO, fontSize: 7.5, letterSpacing: ".22em", color: C.dim, textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 8 }}>
                  ANÁLISIS POR PAÍS
                  <div style={{ flex: 1, height: 1, background: C.border }} />
                </div>

                {analysis.results.map(r => (
                  <div key={r.cid} style={{ background: C.panel, border: `1px solid ${riskColor(r.risk)}40`, padding: "11px 12px", marginBottom: 8, position: "relative", overflow: "hidden" }}>
                    <div style={{ position: "absolute", top: 0, left: 0, width: 3, height: "100%", background: riskColor(r.risk) }} />
                    <div style={{ paddingLeft: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 18 }}>{r.country.flag}</span>
                          <div>
                            <div style={{ fontFamily: MONO, fontSize: 10, fontWeight: 700, color: C.white }}>{r.country.name}</div>
                            <div style={{ fontFamily: MONO, fontSize: 7.5, color: C.muted }}>{r.country.system.replace(/_/g, " ").toUpperCase()}</div>
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontFamily: BEBAS, fontSize: 20, color: riskColor(r.risk), lineHeight: 1 }}>{r.days}d</div>
                          <div style={{ fontFamily: MONO, fontSize: 7, color: C.dim }}>límite {r.threshold}d</div>
                        </div>
                      </div>
                      <RiskBar pct={r.pct} color={riskColor(r.risk)} />
                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                        <span style={{ fontFamily: MONO, fontSize: 7.5, color: riskColor(r.risk), letterSpacing: ".1em" }}>{r.riskLabel}</span>
                        <span style={{ fontFamily: MONO, fontSize: 7.5, color: C.dim }}>{r.remaining > 0 ? `${r.remaining}d restantes` : "⚠️ SUPERADO"}</span>
                      </div>
                      {r.flags.map((f, i) => (
                        <div key={i} style={{ fontFamily: MONO, fontSize: 7.5, color: C.muted, marginTop: 6, padding: "5px 7px", background: C.bg2, border: `1px solid ${C.border}`, lineHeight: 1.6 }}>{f}</div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Disclaimer */}
                <div style={{ padding: "10px 12px", background: C.panel, border: `1px solid ${C.border}`, marginTop: 4 }}>
                  <div style={{ fontFamily: MONO, fontSize: 7.5, color: C.dim, letterSpacing: ".12em", marginBottom: 4 }}>⚠️ AVISO LEGAL</div>
                  <div style={{ fontFamily: MONO, fontSize: 8, color: C.dim, lineHeight: 1.7 }}>
                    Análisis orientativo. Las reglas de residencia fiscal son complejas y dependen de múltiples factores (vínculos, domicilio, familia, activos). Consulta con asesor fiscal local antes de tomar decisiones.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
