/* =========================================================================
   Sirena — app_hc.js
   Historia clínica, otro fármaco, diagnósticos presuntivos y fila del registro.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ historia clínica (orden de la planilla) */
function dxActual() { const p = protocolo(); return p && p.diagnosticos.find((d) => d.id === S.dx); }
const esPed = () => { const p = protocolo(); return !!(p && p.ped); };
const kgPac = () => { const k = num(S.pac.kg); return k && k > 0 ? k : null; };
const edadBloquea = (x) => x.edadMin && num(S.hc.edad) !== null && num(S.hc.edad) < x.edadMin;
function medicacion(dx) {
  const vistos = new Set();
  return dx.tratamiento.map((it, i) => {
    const r = Object.assign(resolver(it), { cond: !!it.cond, key: dx.id + ":" + i });
    if (r.kg && kgPac()) r.dosis = textoPed(r.kg, kgPac(), r.dosis);
    r.bloq = edadBloquea(r);
    r.alergia = alergico(r.f);
    r.inter = interMed(r.f);
    r.contra = r.inter.some((x) => x.nivel === "no");
    return r;
  }).filter((r) => {
    if (r.estado === "no" || vistos.has(r.f)) return false;
    vistos.add(r.f); return true;
  });
}
function recetaPedTxt(dx) {
  return (dx.recetaPed || []).filter((x) => !edadBloquea(x)).map((x) => `${x.n} ${textoPed(x.kg, kgPac(), "por peso")}`);
}
const embInfo = (f) => (S.pac.emb && window.FICHA_EMB && window.FICHA_EMB.items[f]) || null;
// Nada figura como administrado hasta que el médico lo tilde, y solo si eligió administrar.
const dado = (r) => !r.bloq && !r.alergia && !r.contra && !!S.dados[r.key];
function medicacionDada(dx) { return S.medConducta !== "adm" || (esNino() && !esPed()) ? [] : medicacion(dx).filter(dado); }
/* Otro fármaco elegido por el médico (2.8): del maletín o escrito. Pasa por alergias e interacciones igual que el resto. */
function extraInfo(x) {
  const nombre = x.f ? nombreFarmaco(x.f) : x.n;
  const t = S.g.a_alerg === "Sí" ? norm(S.g.a_alerg_t || "") : "";
  const alergia = x.f ? alergico(x.f) : !!t && t.split(/[^a-zñ]+/).some((w) => w.length >= 4 && norm(x.n).includes(w.slice(0, 5)));
  const inter = x.f ? interMed(x.f) : [];
  return { nombre, alergia, inter, contra: inter.some((i) => i.nivel === "no") };
}
const extrasDados = () => (S.medConducta === "adm" ? S.extra.filter((x) => x.dado && !extraInfo(x).alergia && !extraInfo(x).contra) : []);
function extraHTML() {
  const ops = BASE.filter((m) => enStock(m.id)).map((m) => `<option value="${esc(m.nombre)}">`).join("");
  return `<div class="otro"><h3>Otro fármaco</h3>
      ${S.extra.map((x) => {
        const i = extraInfo(x);
        if (i.alergia || i.contra) return `<div class="rx off"><b>${esc(i.nombre)}</b><span class="note">${i.alergia ? `Alergia declarada (${esc(S.g.a_alerg_t || "")}).` : esc(i.inter.filter((y) => y.nivel === "no").map((y) => y.txt).join(" "))} No administrar.</span><button type="button" class="btn sm ghost" data-act="extraDel" data-k="${x.k}">Quitar</button></div>`;
        return `<div class="rx"><label class="given"><input type="checkbox" data-act="extraDado" data-k="${x.k}" ${x.dado ? "checked" : ""}><span class="box" aria-hidden="true"></span><b>${esc(i.nombre)}</b></label>${x.f ? `<span class="pres">${esc(presentacion(x.f))}</span>` : ""}<span>${esc(x.dosis)}</span>${i.inter.map((y) => `<span class="embn prec">${esc(y.txt)}</span>`).join("")}${x.f && embInfo(x.f) ? `<span class="embn ${embInfo(x.f)[0]}">Embarazo: ${esc(embInfo(x.f)[1])}</span>` : ""}<button type="button" class="btn sm ghost" data-act="extraDel" data-k="${x.k}">Quitar</button></div>`;
      }).join("")}
      <div class="otroF"><input id="otroN" list="dlFarm" autocomplete="off" placeholder="Fármaco: elegí del maletín o escribilo" aria-label="Otro fármaco"><input id="otroD" autocomplete="off" placeholder="Dosis y vía: 1 g IM" aria-label="Dosis y vía"><button type="button" class="btn sm" data-act="otroAdd">Agregar como administrado</button></div>
      <datalist id="dlFarm">${ops}</datalist></div>`;
}
const CONDUCTA_MED = { adm: "Administrar en domicilio", vo: "Indicación por boca", no: "Sin medicación" };
/* La orden de Rx del trauma de miembro toma la zona marcada en la guía */
function rxTxt(t) {
  if (!t.includes("{zona}")) return t;
  const z = Array.isArray(S.g.tm_zona) && S.g.tm_zona.length ? listaY(S.g.tm_zona.map((x) => x.toLowerCase()), " y ") : "la zona afectada (completar)";
  return t.replace("{zona}", z);
}
function dosisCorta(t) { return String(t).split(/\.\s|\. /)[0].replace(/\.$/, ""); }
const enDomicilio = () => S.flujo === "domicilio";

/* Diagnósticos presuntivos: sindrómico primero; lo que motiva el traslado, "a descartar". */
function presuntivos() {
  const p = protocolo(), dx = dxActual(), out = [], vistos = new Set();
  const add = (k, t, c) => { const key = norm(t); if (!t || vistos.has(key)) return; vistos.add(key); out.push({ k, t, c }); };
  if (!p) return out;
  if (enDomicilio() && dx) add("dx:" + dx.id, dx.nombre, dx.cie10);
  const sind = p.general ? [S.texto ? `${S.texto.charAt(0).toUpperCase()}${S.texto.slice(1)} a estudiar` : "Cuadro a estudiar", "R69"] : (window.DX_SINDROME[p.id] || [p.titulo, p.cie10]);
  const omitir = (window.DX_OMITIR || {})[p.id] || [];
  const sosp = tildadas("rojo").filter((b) => !omitir.includes(b.id)).map((b) => [b.id, window.DX_SOSPECHA[b.id]]).filter(([, x]) => x);
  const amar = tildadas("amarillo").filter((b) => !omitir.includes(b.id)).map((b) => [b.id, window.DX_SOSPECHA[b.id]]).filter(([, x]) => x);
  if (!(enDomicilio() && dx)) add("sind", sind[0], sind[1]);
  sosp.forEach(([id, [t, c]]) => add(id, t, c));
  amar.forEach(([id, [t, c]]) => add(id, t, c));
  return out;
}
function presuntivosElegidos() {
  const todos = presuntivos();
  const sel = S.dxSel ? todos.filter((x) => S.dxSel.includes(x.k)) : todos.slice(0, 3);
  return [...sel.map((x) => `${x.t} (CIE-10 ${x.c})`), ...(S.dxOtro.trim() ? [S.dxOtro.trim()] : [])];
}
function presuntivosHTML() {
  const todos = presuntivos();
  const elegidos = S.dxSel || todos.slice(0, 3).map((x) => x.k);
  let n = 0;
  return `<div class="dxp">${todos.map((x) => { const on = elegidos.includes(x.k); if (on) n++; return `<button type="button" class="dxpi" data-act="dxp" data-k="${esc(x.k)}" aria-pressed="${on}"><b>${on ? n : "+"}</b><span>${esc(x.t)}</span><em>CIE-10 ${esc(x.c)}</em></button>`; }).join("")}</div>
      <input data-dxotro="1" type="text" autocomplete="off" placeholder="Otro diagnóstico presuntivo" value="${esc(S.dxOtro)}" aria-label="Otro diagnóstico presuntivo">
      <p class="hint">Redactados en forma sindrómica; lo que justifica el traslado figura como "a descartar". Tocá para sacar o agregar: el orden es el de la lista.</p>`;
}

/* Lo completado con el botón de normales se aclara en la historia clínica: no fue medido. */
function refTxt() {
  const NOM = { tas: "TA", tad: "TA", fc: "FC", fr: "FR", sat: "SatO₂", temp: "T°", gluc: "glucemia", gcs: "Glasgow" };
  const r = [...new Set((S.vRef || []).filter((k) => S.v[k]).map((k) => NOM[k]).filter(Boolean))];
  if (!r.length) return "";
  const n = esNino() && normPed() ? normPed().etiqueta : "adulto";
  return ` · No medidos, valores normales de referencia para ${n} (PALS): ${r.join(", ")}`;
}
function camposHC() {
  const p = protocolo();
  const dx = dxActual();
  const v = S.v;
  const rojas = tildadas("rojo"), amarillas = tildadas("amarillo");
  const F = [];
  F.push(["Código", S.codigo ? CODIGOS[S.codigo].label : "—"]);
  F.push(["Edad / Sexo", `${S.hc.edad || "—"} / ${S.hc.sexo || "—"}${esNino() ? " · pediátrico" : ""}${S.pac.kg ? ` · ${S.pac.kg} kg` : ""}${S.pac.emb ? " · embarazada" : ""}`]);
  F.push(["Horarios", horasTxt()]);
  const enfAct = respuestas([...itemsLetra("S"), ...itemsLetra("E"), ...itemsOpqrst(), ...itemsEsp()]);
  F.push(["Motivo de la consulta", p ? `${p.titulo}${S.texto && norm(S.texto) !== norm(p.titulo) ? ` (refiere: ${S.texto})` : ""}${enfAct.length ? ". " + enfAct.join(". ") : ""}` : "—"]);
  const antec = [S.hc.antec, ...respuestas([...itemsLetra("P"), ...itemsLetra("M"), ...itemsLetra("A"), ...itemsLetra("L")])].filter(Boolean);
  F.push(["Antec. de enferm. y medicación actual", antec.join(". ") || "—"]);
  F.push(["Signos vitales", [
    `TA ${v.ta || "—"}`, `FC ${v.fc || "—"}`, `FR ${v.fr || "—"}`, `ARM ${v.arm || "—"}`,
    `SatO₂ ${v.sat ? v.sat + " %" : "—"}`, `T° ax ${v.temp ? v.temp + " °C" : "—"}`,
    `Glucemia ${v.gluc === "HI" ? "HI (por encima del rango del glucómetro)" : v.gluc === "LO" ? "LO (por debajo del rango del glucómetro)" : v.gluc ? v.gluc + " mg/dl" : "—"}`, `Glasgow ${v.gcs ? v.gcs + "/15" + (S.gcsComp ? ` (O${S.gcsComp.o} V${S.gcsComp.v} M${S.gcsComp.m})` : "") : "—"}`
  ].join(" · ") + refTxt()]);
  const exam = (k) => [S.hc[k], ...itemsEx().filter((it) => it.hc === k).map(respTxt)].filter(Boolean).join(". ") || "—";
  F.push(["Cardiovascular", exam("cv")]);
  F.push(["Respiratorio", exam("resp")]);
  F.push(["Abdomen", exam("abd")]);
  F.push(["Neurológico", exam("neuro")]);

  let dxTxt = "—", tto = [], meds = [];
  const dxp = presuntivosElegidos();
  if (enDomicilio() && dx) {
    meds = [...medicacionDada(dx).map((r) => `${nombreFarmaco(r.f)} ${dosisCorta(r.dosis)}`), ...extrasDados().map((x) => `${extraInfo(x).nombre} ${x.dosis}`)];
    const rx = esquema(dx) ? rxHC(dx) : [...recetaPedTxt(dx).map((t) => `Rp/ ${t}`), ...dx.receta.map((t) => `Rp/ ${rxTxt(t)}`)];
    const mc = S.medConducta;
    const lineaMed = mc === "adm" ? (meds.length ? [`Se administra: ${meds.join("; ")}`] : ["No se administra medicación"])
      : mc === "vo" ? [rx.length ? "No se administra medicación parenteral. Indicación por boca, se autoadministra:" : "No se administra medicación. Indicación por boca, se autoadministra."]
      : mc === "no" ? ["Conducta sin medicación."] : [];
    tto = [...lineaMed, ...(mc === "no" ? [] : rx), ...(esquema(dx) ? ordenesHC(dx) : []), ...ajustesElegidos().map((a) => `Medicación habitual: ${a.txt}`), ...dx.medidas, ...indicacionesDx(dx)];
  } else if (!enDomicilio() && p) {
    tto = ["Traslado. Soporte durante el traslado según protocolo."];
  }
  if (dxp.length) dxTxt = dxp.map((t, i) => `${i + 1}. ${t}`).join(" ");
  F.push(["Diagnóstico presuntivo", dxTxt]);
  F.push(["Tto. e indicaciones", tto.length ? tto.join(" · ") : "—"]);
  const desc = [...S.hc.desc, ...(S.hc.descOtro ? [S.hc.descOtro] : [])];
  F.push(["Medicación y descartables utilizados", [...meds, ...desc].join(" · ") || "—"]);

  const obs = [];
  obs.push(xabTxt());
  const otrosEx = respuestas(itemsEx().filter((it) => !it.hc)); if (otrosEx.length) obs.push(otrosEx.join(". "));
  const esx = escalasTxt(); if (esx) obs.push("Escalas: " + esx);
  if (rojas.length) obs.push("Criterios de traslado: " + rojas.map((b) => b.texto).join("; "));
  if (amarillas.length) obs.push("Precauciones: " + amarillas.map((b) => b.texto).join("; "));
  if (S.override) obs.push("Manejo domiciliario pese a criterio de traslado: decisión médica.");
  if (enDomicilio() && dx) { const it = interTxt(dx); if (it.length) obs.push("Interacciones con la medicación habitual: " + it.join("; ")); }
  if (enDomicilio() && dx) obs.push("Pautas de alarma explicadas: " + dx.alarma.filter((t) => !/^Llamar|^Ante cualquiera/.test(t)).join(" ") + ` Llamar al ${META.emergencias}.`);
  if (S.hc.obs) obs.push(S.hc.obs);
  if (S.rcp) { F.push(["Reanimación", rcpResumen()]); F.push(["Registro de RCP", rcpLineas().join(" · ")]); }
  F.push(["Observaciones", `RCP: ${S.hc.rcp ? "SÍ" : "NO"} · ECG: ${S.hc.ecg ? "SÍ" : "NO"}${obs.length ? " · " + obs.join(" · ") : ""}`]);
  F.push(["Paciente", S.hc.paciente || "—"]);
  F.push(["Internación / Derivación", S.hc.intern || "—"]);
  return F;
}
function conductaTxt() {
  if (!S.flujo) return "Sin cierre";
  if (S.flujo === "derivacion") return "Traslado";
  return S.override ? "Domicilio pese a criterio de traslado" : "Domicilio";
}
function medRegistro(dx) {
  if (S.medConducta === "vo") return "Indicación VO (se autoadministra)";
  if (S.medConducta === "no") return "Sin medicación";
  return dx ? [...medicacionDada(dx).map((r) => nombreFarmaco(r.f)), ...extrasDados().map((x) => extraInfo(x).nombre)].join("; ") : "";
}
function filaRegistro() {
  const p = protocolo(), dx = dxActual(), d = new Date(S.inicio || Date.now());
  const pad = (n) => String(n).padStart(2, "0");
  const dom = enDomicilio() && dx;
  const falt = dom ? dx.tratamiento.map(resolver).filter((r) => r.estado === "no").map((r) => nombreFarmaco(r.original)) : [];
  const h = d.getHours();
  const fila = [
    S.caseId, `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, `${pad(h)}:${pad(d.getMinutes())}`,
    h >= 8 && h < 20 ? "Día" : "Noche", S.codigo ? CODIGOS[S.codigo].label : "",
    S.hc.edad, S.hc.sexo, p ? (p.general ? `Otro: ${S.texto}` : p.titulo) : "", p ? p.cie10 || "R69" : "",
    p && p.general ? "Manejo general" : "Protocolo específico",
    presuntivosElegidos().join("; "), (presuntivos()[0] || {}).c || "", dom ? dx.snomed : "",
    tildadas("rojo").map((b) => b.texto).join("; "), tildadas("amarillo").map((b) => b.texto).join("; "),
    conductaTxt(), S.hc.paciente, S.hc.intern, [dom ? medRegistro(dx) : "", rcpMedTxt()].filter(Boolean).join("; "), falt.join("; "),
    S.hc.rcp ? (S.rcp ? "Sí · " + rcpResumen() : "Sí") : "No", S.hc.ecg ? "Sí" : "No",
    S.v.ta, S.v.fc, S.v.fr, S.v.sat, S.v.temp, S.v.gluc, S.v.gcs, "v" + META.version,
    esNino() ? "Pediátrico" : (S.pac.tipo === "adulto" || S.hc.edad ? "Adulto" : ""), S.pac.kg, S.pac.emb ? "Sí" : "",
    S.horas.llegada, S.horas.salida, S.horas.destino,
    S.texto, xabTxt(), escalasTxt(),
    MH.GRUPOS.filter((g) => gruposHab().has(g.id)).map((g) => g.ch).join("; "), ajustesElegidos().map((a) => a.txt).join("; "),
    contenidoTxt()
  ];
  [7, 16, 17, 18, 36, 37].forEach((i) => { fila[i] = limpiarDatos(fila[i]); });
  return fila.map((x) => String(x == null ? "" : x).replace(/[\t\r\n]+/g, " ").trim());
}
/* La atención se registra sola mientras se usa: no hay que guardarla al final de la guardia.
   Cada cambio actualiza su fila (mismo ID) y se envía a la planilla tras 20 s sin cambios. */
let tReg = null;
function registrarAuto(ya) {
  if (!S.caseId || !S.motivo) return false;
  const fila = filaRegistro();
  const i = REG.findIndex((r) => r[0] === S.caseId);
  if (i >= 0) { if (REG[i].join("\t") === fila.join("\t")) return true; REG[i] = fila; } else REG.push(fila);
  saveReg();
  clearTimeout(tReg); tReg = setTimeout(() => enviarPendientes(false), ya ? 300 : 20000);
  return true;
}
const XAB = [
  ["X", "Hemorragia exanguinante", ["u_x"]],
  ["A", "Vía aérea", ["u_a"]],
  ["B", "Ventilación", ["u_b", "u_fr", "u_sat"]],
  ["C", "Circulación", ["u_tas", "u_fc"]],
  ["D", "Neurológico: AVDI, Glasgow, glucemia", ["u_gcs", "u_d", "u_gluc"]],
  ["E", "Exposición y temperatura", ["u_e", "u_temp", "u_hipot"]]
];
function xabTxt() {
  const alt = XAB.map(([k, , ids]) => [k, ids.filter((id) => S.banderas.has(id))]).filter(([, ids]) => ids.length);
  if (alt.length) return "XABCDE alterado: " + alt.map(([k, ids]) => `${k} (${ids.map((id) => U.find((u) => u.id === id).texto).join("; ")})`).join(" · ");
  return S.xab.ok ? `XABCDE sin alteraciones${S.xab.t ? " (" + S.xab.t + ")" : ""}` : "";
}
const tsv = (filas) => filas.map((f) => f.join("\t")).join("\n");

const textoHC = () => camposHC().map(([k, v]) => `${k.toUpperCase()}: ${v}`).join("\n");
const hhmm = (d = new Date()) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
