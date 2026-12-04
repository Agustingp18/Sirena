/* =========================================================================
   Sirena — app_estado.js
   Estado de la atención, paciente, guardado automático, notas, registro y envío a la planilla, privacidad (filtro de datos), trazabilidad del contenido (huella y revisión) y maletín.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ estado */
const S = {};
function estadoInicial() {
  Object.assign(S, {
    codigo: null, motivo: null, texto: "", caseId: null, inicio: null, retomable: null, flujo: null,
    banderas: new Set(), auto: new Set(), off: new Set(), sistemas: new Set(),
    override: false, dx: null, rcp: null, rcpEq: null,
    v: S.vt && Date.now() - S.vt < 30 * 60000 ? S.v : { ta: "", tas: "", tad: "", fc: "", fr: "", sat: "", temp: "", gluc: "", gcs: "", arm: "", o2: false },
    vt: S.vt && Date.now() - S.vt < 30 * 60000 ? S.vt : 0,
    g: {}, esc: {}, xab: { ok: false, t: "", open: "" }, autoG: new Set(), dxSel: null, dxOtro: "", vRef: [], medConducta: "",
    dados: {}, ajustes: {}, extra: [], rxSel: {}, rxEdit: {}, rxVar: {}, rxLibre: [], rxOrd: [],
    hc: { edad: "", sexo: "", antec: "", cv: "", resp: "", abd: "", neuro: "", desc: new Set(), descOtro: "", obs: "", rcp: false, ecg: false, paciente: "", intern: "" },
    gcsComp: null,
    pac: { tipo: "", emb: false, kg: "" },
    horas: { llegada: "", salida: "", destino: "" },
    tec: S.tec || { edad: "", f: new Set() },
    pals: S.pals || { kg: "", edad: "" }
  });
}
estadoInicial();

/* ------------------------------------------------------------ paciente */
const esNino = () => S.pac.tipo === "nino" || (num(S.hc.edad) !== null && num(S.hc.edad) < 15);
const ICO = {
  nino: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="2.8"/><path d="M8.5 21v-4.2a3.5 3.5 0 0 1 7 0V21"/></svg>',
  adulto: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4.8" r="2.6"/><path d="M7 22v-8.3A4.4 4.4 0 0 1 11.4 9.3h1.2A4.4 4.4 0 0 1 17 13.7V22"/></svg>'
};
function pacienteHTML() {
  const t = S.pac.tipo, sx = S.hc.sexo;
  return `<div class="pacrow">
        <button type="button" class="pbtn" data-act="ptipo" data-val="nino" aria-pressed="${t === "nino"}">${ICO.nino}<span>Niño</span></button>
        <button type="button" class="pbtn" data-act="ptipo" data-val="adulto" aria-pressed="${t === "adulto"}">${ICO.adulto}<span>Adulto</span></button>
        <button type="button" class="pbtn sx" data-act="psexo" data-val="F" aria-pressed="${sx === "F"}"><b>F</b><span>Mujer</span></button>
        <button type="button" class="pbtn sx" data-act="psexo" data-val="M" aria-pressed="${sx === "M"}"><b>M</b><span>Varón</span></button>
      </div>
      ${t || sx ? `<div class="pacdatos">
        <label class="vf"><span>Edad</span><input data-pac="edad" type="text" inputmode="decimal" autocomplete="off" placeholder="años" value="${esc(S.hc.edad)}" aria-label="Edad en años"></label>
        ${t === "nino" ? `<label class="vf"><span>Peso</span><input data-pac="kg" type="text" inputmode="decimal" autocomplete="off" placeholder="kg" value="${esc(S.pac.kg)}" aria-label="Peso en kg"></label>` : ""}
        ${sx === "F" && t !== "nino" ? `<button type="button" class="pbtn emb" data-act="pemb" aria-pressed="${S.pac.emb}"><b>${S.pac.emb ? "✓" : "+"}</b><span>Embarazada</span></button>` : ""}
      </div>` : ""}
      ${t === "nino" ? `<p class="hint">Pediátrico: las dosis de adulto se bloquean y se usa la calculadora por peso.</p>` : ""}`;
}
function refrescarPaciente() { $$(".pac").forEach((el) => { el.innerHTML = pacienteHTML(); }); }

/* ------------------------------------------------------------ guardado automático del caso en curso */
const KEY_CASO = "sirena.caso.actual";
let tCaso = null;
function guardarCaso() {
  clearTimeout(tCaso);
  tCaso = setTimeout(() => {
    if (!S.motivo) return;
    registrarAuto();
    try {
      localStorage.setItem(KEY_CASO, JSON.stringify(Object.assign({}, S, {
        banderas: [...S.banderas], auto: [...S.auto], off: [...S.off], sistemas: [...S.sistemas], autoG: [...S.autoG],
        hc: Object.assign({}, S.hc, { desc: [...S.hc.desc] }), tec: undefined, retomable: undefined,
        pantalla: location.hash.replace("#", "") || "inicio", guardado: Date.now()
      })));
    } catch (e) { /* sin almacenamiento */ }
  }, 250);
}
function borrarCaso() { clearTimeout(tCaso); try { localStorage.removeItem(KEY_CASO); } catch (e) { /* nada */ } }
function leerCaso() { try { return JSON.parse(localStorage.getItem(KEY_CASO) || "null"); } catch (e) { return null; } }
function retomarCaso(c) {
  const destino = c.pantalla && !c.pantalla.startsWith("f-") ? c.pantalla : "triage";
  estadoInicial();
  Object.assign(S, c, {
    banderas: new Set(c.banderas), auto: new Set(c.auto), off: new Set(c.off), sistemas: new Set(c.sistemas), autoG: new Set(c.autoG || []),
    g: c.g || {}, esc: c.esc || {}, xab: c.xab || { ok: false, t: "", open: "" }, ajustes: c.ajustes || {}, extra: c.extra || [], rxSel: c.rxSel || {}, rxEdit: c.rxEdit || {}, rxVar: c.rxVar || {}, rxLibre: c.rxLibre || [], rxOrd: c.rxOrd || [],
    hc: Object.assign({}, S.hc, c.hc, { desc: new Set(c.hc.desc || []) }), tec: S.tec, retomable: null
  });
  delete S.pantalla; delete S.guardado;
  go(destino);
}

/* ------------------------------------------------------------ notas de prueba */
const KEY_NOTAS = "sirena.notas";
const NOTAS = (() => { try { return JSON.parse(localStorage.getItem(KEY_NOTAS) || "[]"); } catch (e) { return []; } })();
const saveNotas = () => { try { localStorage.setItem(KEY_NOTAS, JSON.stringify(NOTAS)); } catch (e) { /* nada */ } };

/* ------------------------------------------------------------ pantalla encendida */
let wakeLock = null, quiereWake = false;
async function pantallaEncendida(on) {
  quiereWake = on;
  try {
    if (on && !wakeLock && navigator.wakeLock && document.visibilityState === "visible") {
      wakeLock = await navigator.wakeLock.request("screen");
      wakeLock.addEventListener("release", () => { wakeLock = null; });
    } else if (!on && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch (e) { wakeLock = null; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && quiereWake) pantallaEncendida(true); });

/* ------------------------------------------------------------ registro de atenciones (sin datos personales) */
const REG = (() => { try { return JSON.parse(localStorage.getItem(KEY_REG) || "[]"); } catch (e) { return []; } })();
const saveReg = () => { try { localStorage.setItem(KEY_REG, JSON.stringify(REG)); } catch (e) { /* en memoria */ } };
const planilla = () => { try { return localStorage.getItem(KEY_SHEET) || PLANILLA_DEFECTO; } catch (e) { return PLANILLA_DEFECTO; } };

/* Envío automático: un script de Google (Apps Script) publicado como aplicación web recibe las filas
   y las escribe en la planilla. El link queda solo en este teléfono, nunca en el código público. */
const KEY_ENVIO = "sirena.registro.envio", KEY_ULT = "sirena.registro.ultimo";
const urlEnvio = () => { try { return localStorage.getItem(KEY_ENVIO) || ""; } catch (e) { return ""; } };
let enviando = false, envioError = "";
async function enviarPendientes(manual) {
  const url = urlEnvio();
  if (!url || enviando || !navigator.onLine) { if (manual && !navigator.onLine) toast("Sin conexión: se envía cuando vuelva la señal"); return; }
  if (!REG.length && !NOTAS.length) { if (manual) toast("No hay nada pendiente"); return; }
  enviando = true;
  const lote = [];
  if (REG.length) lote.push(["Registro", REG.map((r) => r.slice())]);
  if (NOTAS.length) lote.push(["Notas", NOTAS.map((r) => r.slice())]);
  let enviadas = 0;
  try {
    for (const [hoja, filas] of lote) {
      const r = await fetch(url, { method: "POST", body: JSON.stringify({ hoja, filas, clave: claveEnvio() }) });
      const j = await r.json();
      if (!j || !j.ok) throw new Error((j && j.error) || "respuesta inválida");
      const ok = new Set(j.ids || []);
      const lista = hoja === "Registro" ? REG : NOTAS;
      // Solo se borran las filas que la planilla confirmó y que no cambiaron mientras tanto.
      for (let i = lista.length - 1; i >= 0; i--) {
        const enviada = filas.find((f) => f[0] === lista[i][0]);
        if (ok.has(lista[i][0]) && enviada && enviada.join("\t") === lista[i].join("\t")) { lista.splice(i, 1); if (hoja === "Registro") enviadas++; }
      }
      hoja === "Registro" ? saveReg() : saveNotas();
    }
    envioError = "";
    try { localStorage.setItem(KEY_ULT, String(Date.now())); } catch (e) { /* nada */ }
    // El envío automático es silencioso: solo avisa cuando se toca "Enviar ahora".
    if (manual) toast(enviadas ? `${enviadas} atenci${enviadas > 1 ? "ones enviadas" : "ón enviada"} a la planilla` : "Planilla al día");
  } catch (e) {
    envioError = String(e && e.message || e);
    if (manual) toast("No se pudo enviar. Quedan guardadas en el teléfono.");
  } finally {
    enviando = false;
    const foco = document.activeElement && document.activeElement.matches("input, textarea, select");
    if (actual() === "registro" && (!foco || document.activeElement.id !== "envioUrl")) render(true);
  }
}
/* Clave compartida con el script de la planilla: sin ella, cualquiera que consiga el link podría escribir filas. */
const KEY_CLAVE = "sirena.registro.clave";
const claveEnvio = () => { try { return localStorage.getItem(KEY_CLAVE) || ""; } catch (e) { return ""; } };

/* Filtro de datos identificables en texto libre: DNI, CUIL, teléfonos y correos no salen del teléfono.
   Se aplica solo a lo que se envía a la planilla; la historia clínica en pantalla no se toca. */
const DATO_BORRADO = "[dato borrado]";
function limpiarDatos(t) {
  return String(t == null ? "" : t)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, DATO_BORRADO)
    .replace(/(?:\+?\d[\s.-]?){6,}\d/g, DATO_BORRADO);
}
const tieneDatos = (t) => limpiarDatos(t) !== String(t == null ? "" : t);

/* Trazabilidad del contenido: estado de revisión del motivo y una huella (hash corto) de todo lo que
   se usó para decidir (banderas, guía, diagnósticos, recetas). Si alguien cambia una coma del
   protocolo, la huella cambia: así se sabe qué versión exacta vio el médico en esa atención. */
const REV = (window.REVISIONES || { motivos: {} }).motivos;
const huellas = {};
function fnv(txt) { let h = 0x811c9dc5; for (let i = 0; i < txt.length; i++) { h ^= txt.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, "0"); }
function huella(id) {
  if (huellas[id]) return huellas[id];
  const p = id === "general" ? { id, sistemas: window.SISTEMAS, dx: window.SINTOMATICOS } : P.find((x) => x.id === id);
  if (!p) return "";
  const dxs = (p.diagnosticos || p.dx || []).map((d) => d.id);
  const rx = {}; dxs.forEach((d) => { if (RX.ESQ[d]) rx[d] = RX.ESQ[d]; });
  const fn = (k, v) => (typeof v === "function" ? v.toString() : v);
  return (huellas[id] = fnv(JSON.stringify([p, (window.GUIAS || {})[id] || null, rx], fn)));
}
const ESTADO_REV = { borrador: "Borrador", revisado: "Revisado", aprobado: "Aprobado" };
function revision(id) { const r = REV[id] || {}; return { estado: ESTADO_REV[r.estado] ? r.estado : "borrador", fecha: r.fecha || "", revisor: r.revisor || "", nota: r.nota || "" }; }
function contenidoTxt() {
  if (!S.motivo) return "";
  const r = revision(S.motivo);
  let t = `${S.motivo}@${huella(S.motivo)} · ${ESTADO_REV[r.estado]}${r.fecha ? " " + r.fecha : ""}`;
  if (S.rcp && window.RCP_GUIADA) { const q = revision("rcp_guiada"); t += ` · rcp_guiada@${fnv(JSON.stringify(window.RCP_GUIADA))} · ${ESTADO_REV[q.estado]}`; }
  return t;
}
function revisionHTML() {
  if (!S.motivo) return "";
  const r = revision(S.motivo);
  return `<p class="rev ${r.estado}">Contenido: <b>${ESTADO_REV[r.estado]}</b>${r.estado === "borrador" ? " · sin revisión institucional" : ""}${r.fecha ? ` · ${esc(r.fecha)}` : ""}${r.revisor ? ` · ${esc(r.revisor)}` : ""} · huella ${huella(S.motivo)}</p>`;
}

function ultimoEnvio() {
  let t = 0; try { t = Number(localStorage.getItem(KEY_ULT)) || 0; } catch (e) { t = 0; }
  if (!t) return "todavía no se envió nada";
  const d = new Date(t), p = (n) => String(n).padStart(2, "0");
  return `último envío ${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/* ------------------------------------------------------------ maletín */
const M = (() => {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { saved = null; }
  return { estado: (saved && saved.estado) || {}, propios: (saved && saved.propios) || [] };
})();
function saveMaletin() { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) { /* en memoria */ } }
const baseItem = (id) => BASE.find((d) => d.id === id);
function enStock(id) {
  if (!id) return true;
  const b = baseItem(id);
  const baseOk = b ? (id in M.estado ? M.estado[id] : b.enStock) : false;
  return baseOk || M.propios.some((d) => d.equivale === id && d.enStock);
}
const nombreFarmaco = (id) => (baseItem(id) ? baseItem(id).nombre : id);
function presentacion(id) {
  const b = baseItem(id);
  if (b && (id in M.estado ? M.estado[id] : b.enStock)) return b.presentacion;
  const p = M.propios.find((d) => d.equivale === id && d.enStock);
  if (p) return `${p.nombre}${p.presentacion ? " · " + p.presentacion : ""}`;
  return b ? b.presentacion : "";
}
function resolver(item) {
  if (enStock(item.f)) return { estado: "ok", f: item.f, dosis: item.dosis, nota: item.nota, original: item.f, kg: item.kg, edadMin: item.edadMin, edadTxt: item.edadTxt };
  const alt = (item.alt || []).find((a) => enStock(a.f));
  if (alt) return { estado: "alt", f: alt.f, dosis: alt.dosis || alt.texto, nota: item.nota, original: item.f, kg: alt.kg, edadMin: alt.edadMin, edadTxt: alt.edadTxt };
  return { estado: "no", original: item.f, dosis: item.dosis, nota: item.nota };
}
