/* =========================================================================
   Sirena — app_motor.js
   Motor clínico: utilidades y búsqueda del motivo, signos vitales → banderas, NEWS2, guía de evaluación (SAMPLE, OPQRST, preguntas), alergias y medicación habitual.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ utilidades */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const num = (x) => { const n = parseFloat(String(x).replace(",", ".")); return isNaN(n) ? null : n; };

function protocolo() {
  if (S.motivo === "general") {
    const sis = window.SISTEMAS.filter((x) => S.sistemas.has(x.id));
    return {
      id: "general", general: true, titulo: S.texto || "Otro motivo", corto: "Manejo general",
      banderas: sis.flatMap((x) => x.banderas), fuentes: ["SAME", "SAE", "PHTLS", "ACLS"],
      soporte: ["Evaluación primaria XABCDE y signos vitales completos.", "O₂ si SatO₂ < 92 %. Acceso venoso. Glucemia capilar.", "Monitor y ECG según el cuadro.", "Tratar el síntoma principal sin demorar el traslado.", "Preaviso al centro receptor."],
      diagnosticos: window.SINTOMATICOS
    };
  }
  return P.find((p) => p.id === S.motivo);
}
const todasBanderas = () => [...(protocolo() ? protocolo().banderas : []), ...U];
const tildadas = (nivel) => todasBanderas().filter((b) => S.banderas.has(b.id) && (!nivel || b.nivel === nivel));

/* Coincidencia por raíz: "convulsiono" encuentra "convulsion", "desmayada" encuentra "desmayo". */
const raiz = (w) => (w.length >= 5 ? w.slice(0, Math.max(4, w.length - 2)) : w);
const STOP = new Set(["con", "del", "las", "los", "una", "uno", "por", "que", "para", "sin", "muy", "mas", "se", "le", "la", "el", "de", "en", "al", "y", "su", "lo", "me", "mi", "hace", "esta"]);
/* Distancia de edición: tolera errores de tipeo ("hipoglusemia", "convulcion"). */
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let prevRow = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prevRow[j] + 1, row[j - 1] + 1, prevRow[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prevRow = row;
  }
  return prevRow[b.length];
}
function tokCoincide(tk, w) {
  if (tk === w) return 2;
  if (w.length >= 5 && tk.length >= 5 && (tk.startsWith(raiz(w)) || w.startsWith(raiz(tk)))) return 1.5;
  // Un error de tipeo; dos solo en palabras largas y si empiezan igual ("confusion" ≠ "convulsion").
  if (w.length >= 5 && tk.length >= 4) { const dd = lev(tk, w); if (dd <= 1 || (dd === 2 && w.length >= 11 && tk.slice(0, 4) === w.slice(0, 4))) return 1.2; }
  return 0;
}
function coincide(tokens, frase, kw) {
  if (!kw.includes(" ")) { let m = 0; for (const tk of tokens) m = Math.max(m, tokCoincide(tk, kw)); return m; }
  if ((" " + frase + " ").includes(" " + kw + " ")) return 3 + kw.split(" ").length;
  const ws = kw.split(" ").filter((w) => w.length >= 3 && !STOP.has(w));
  if (!ws.length) return 0;
  const hit = ws.filter((w) => tokens.some((tk) => tokCoincide(tk, w) > 0)).length;
  if (hit === ws.length) return 2 + ws.length;
  return ws.length >= 2 && hit / ws.length >= 0.5 ? 1 : 0;
}
function buscar(texto) {
  const frase = norm(texto).replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
  if (frase.length < 3) return [];
  const tokens = frase.split(" ").filter((t) => t.length >= 2 && !STOP.has(t));
  return P.map((p) => {
    let score = 0;
    [...p.keywords, p.titulo, p.corto || ""].filter(Boolean).forEach((k) => { score += coincide(tokens, frase, norm(k)); });
    if (score && p.ped) score *= esNino() ? 3 : S.pac.tipo === "adulto" || num(S.hc.edad) !== null ? 0.2 : 0.9;
    if (score && p.adulto && esNino()) score *= 0.3;
    return { p, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
}

function toast(msg) {
  const old = $(".toast"); if (old) old.remove();
  const el = document.createElement("div");
  el.className = "toast"; el.setAttribute("role", "status"); el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2200);
}
async function copiar(texto, fallbackId = "hcPlano", msg = "Copiado") {
  try { await navigator.clipboard.writeText(texto); toast(msg); return true; }
  catch (e) {
    const ta = $("#" + fallbackId); if (ta) { ta.value = texto; ta.hidden = false; ta.focus(); ta.select(); }
    toast("Seleccioná el texto y copialo");
    return false;
  }
}

/* ------------------------------------------------------------ signos vitales → banderas automáticas */
function reglasVitales() {
  const v = S.v;
  const tas = num(String(v.ta).split("/")[0]);
  const fc = num(v.fc), fr = num(v.fr), sat = num(v.sat), t = num(v.temp), gcs = num(v.gcs);
  const epoc = S.motivo === "disnea" && /epoc/.test(norm(S.hc.antec + " " + S.texto));
  if (esNino()) {
    const ed = num(S.hc.edad);
    const tasMin = ed === null ? 70 : ed < 1 ? 70 : ed < 10 ? 70 + 2 * ed : 90;
    return {
      u_tas: tas !== null && tas > 0 && tas < tasMin,
      u_fc: false, u_fr: false,
      u_sat: sat !== null && sat > 0 && sat < 92,
      u_temp: t !== null && t >= 40,
      u_hipot: t !== null && t > 0 && t < 35,
      u_gcs: gcs !== null && gcs >= 3 && gcs < 15,
      u_gluc: v.gluc === "LO" || (num(v.gluc) !== null && num(v.gluc) > 0 && num(v.gluc) < 70)
    };
  }
  return {
    u_tas: tas !== null && tas > 0 && tas < 90,
    u_fc: fc !== null && fc > 0 && (fc < 50 || fc > 120),
    u_fr: fr !== null && fr > 0 && (fr < 10 || fr > 30),
    u_sat: sat !== null && sat > 0 && sat < (epoc ? 88 : 92),
    u_temp: t !== null && t >= 40,
    u_hipot: t !== null && t > 0 && t < 35,
    u_gcs: gcs !== null && gcs >= 3 && gcs < 15,
    u_gluc: v.gluc === "LO" || (num(v.gluc) !== null && num(v.gluc) > 0 && num(v.gluc) < 70)
  };
}
function aplicarVitales() {
  const r = reglasVitales();
  Object.entries(r).forEach(([id, on]) => {
    if (on && !S.off.has(id)) { S.banderas.add(id); S.auto.add(id); }
    if (!on && S.auto.has(id)) { S.banderas.delete(id); S.auto.delete(id); }
    if (!on) S.off.delete(id);
  });
  aplicarGuia();
}

/* ------------------------------------------------------------ índices calculados con los signos vitales */
const tasDe = () => num(S.v.tas || String(S.v.ta).split("/")[0]);
function shockIdx() {
  const fc = num(S.v.fc), tas = tasDe();
  return fc && tas && !esNino() ? Math.round((fc / tas) * 10) / 10 : null;
}
/* NEWS2 (Royal College of Physicians 2017): adultos, escala 1 de SatO₂. */
function news2() {
  if (esNino() || S.pac.emb) return null;
  const v = S.v, p = [];
  const fr = num(v.fr), sat = num(v.sat), tas = tasDe(), fc = num(v.fc), t = num(v.temp), gcs = num(v.gcs);
  if (fr) p.push(["FR", fr, fr <= 8 ? 3 : fr <= 11 ? 1 : fr <= 20 ? 0 : fr <= 24 ? 2 : 3]);
  if (sat) p.push(["SatO₂", sat + " %", sat <= 91 ? 3 : sat <= 93 ? 2 : sat <= 95 ? 1 : 0]);
  if (tas) p.push(["TAS", tas, tas <= 90 ? 3 : tas <= 100 ? 2 : tas <= 110 ? 1 : tas <= 219 ? 0 : 3]);
  if (fc) p.push(["FC", fc, fc <= 40 ? 3 : fc <= 50 ? 1 : fc <= 90 ? 0 : fc <= 110 ? 1 : fc <= 130 ? 2 : 3]);
  if (gcs) p.push(["Conciencia", gcs < 15 ? "alterada" : "alerta", gcs < 15 ? 3 : 0]);
  if (t) p.push(["Temperatura", t + " °C", t <= 35 ? 3 : t <= 36 ? 1 : t <= 38 ? 0 : t <= 39 ? 1 : 2]);
  if (p.length < 3) return null;
  p.push(["O₂ suplementario", v.o2 ? "sí" : "no", v.o2 ? 2 : 0]);
  const total = p.reduce((a, x) => a + x[2], 0);
  const tres = p.some((x) => x[2] === 3);
  const nivel = total >= 7 ? "rojo" : total >= 5 || tres ? "amarillo" : "verde";
  const riesgo = total >= 7 ? "riesgo alto" : total >= 5 ? "riesgo medio" : tres ? "riesgo bajo-medio" : "riesgo bajo";
  return { total, p, faltan: 6 - (p.length - 1), nivel, riesgo };
}
function indicesHTML() {
  const n = news2(), si = shockIdx();
  const chips = [];
  if (n) chips.push(`<button type="button" class="ix ${n.nivel}" data-act="escala" data-k="news2"><b>NEWS2 ${n.total}</b><span>${n.riesgo}${n.faltan ? ` · faltan ${n.faltan}` : ""}</span></button>`);
  if (si !== null) chips.push(`<div class="ix ${si >= 1 ? "rojo" : si >= 0.9 ? "amarillo" : "verde"}"><b>Índice de shock ${fmt(si)}</b><span>FC/TAS${si >= 1 ? " · ≥ 1: hipoperfusión probable" : ""}</span></div>`);
  if (!esNino()) chips.push(`<button type="button" class="ix o2" data-act="o2" aria-pressed="${!!S.v.o2}"><b>${S.v.o2 ? "Con O₂" : "Aire ambiente"}</b><span>tocá para cambiar</span></button>`);
  return chips.length ? `<div class="ixs">${chips.join("")}</div>` : "";
}

/* ------------------------------------------------------------ guía de evaluación: SAMPLE · OPQRST · preguntas clave · constatar */
const G = () => (window.GUIAS || {})[S.motivo] || {};
const mujerFertil = () => S.hc.sexo !== "M" && !esNino();
const visible = (it) => !(it.soloF && !mujerFertil()) && !(G().ocultar || []).includes(it.id);
function itemsLetra(k) {
  const base = (esNino() && window.SAMPLE_PED[k]) || (window.SAMPLE.find((x) => x.k === k) || { items: [] }).items;
  return [...base, ...(G()[k] || [])].filter(visible);
}
const itemsOpqrst = () => (G().dolor ? window.OPQRST.flatMap((l) => l.items) : []);
const itemsEsp = () => (G().esp || []).filter(visible);
const itemsEx = () => (G().ex || []).filter(visible);
function todasPreguntas() { return [...window.SAMPLE.flatMap((l) => itemsLetra(l.k)), ...itemsOpqrst(), ...itemsEsp(), ...itemsEx()]; }
const preg = (q) => q.replace(/^¿/, "").replace(/\?$/, "");
function respTxt(it) {
  const v = S.g[it.id];
  if (v == null || v === "" || (Array.isArray(v) && !v.length)) return "";
  const d = S.g[it.id + "_t"];
  if (it.r === "sn") return `${preg(it.q)}: ${v === "Sí" ? "sí" : "no"}${v === "Sí" && d ? ` (${d})` : ""}`;
  return `${preg(it.q)}: ${Array.isArray(v) ? v.join(", ") : v}`;
}
const respuestas = (its) => its.map(respTxt).filter(Boolean);

function evalEscala(k) {
  const e = ESC[k], r = S.esc[k] || {};
  if (!e) return null;
  if (e.tipo === "items") {
    if (!r.sel) return null;
    const sel = r.sel.map((i) => e.items[i]);
    const pts = sel.reduce((a, x) => a + (typeof x[1] === "number" ? x[1] : 1), 0);
    const [nivel, txt] = e.interp(pts, sel.map((x) => x[1]));
    return { nivel, txt };
  }
  if (e.tipo === "select") { if (r.v == null) return null; const [nivel, txt] = e.interp(r.v); return { nivel, txt }; }
  if (e.tipo === "ortost") {
    const o = r.o || {}, t1 = num(o.tas1), t2 = num(o.tas2), f1 = num(o.fc1), f2 = num(o.fc2);
    if (!(t1 && t2) && !o.sint) return null;
    const dT = t1 && t2 ? t1 - t2 : 0, dF = f1 && f2 ? f2 - f1 : 0;
    const pos = dT >= 20 || (t2 && t2 < 90) || dF >= 30 || !!o.sint;
    return { nivel: pos ? "rojo" : "verde", txt: pos ? `Positivo${dT >= 20 ? ` · TAS −${dT}` : ""}${dF >= 30 ? ` · FC +${dF}` : ""}${o.sint ? " · síntomas al pararse" : ""}` : `Negativo${t1 && t2 ? ` · TAS ${t1}→${t2}` : ""}${f1 && f2 ? ` · FC ${f1}→${f2}` : ""}` };
  }
  if (e.tipo === "news2") { const n = news2(); return n ? { nivel: n.nivel, txt: `${n.total} puntos · ${n.riesgo}` } : null; }
  return null;
}
function escalasTxt() {
  const out = Object.keys(S.esc).filter((k) => S.esc[k].usada).map((k) => { const r = evalEscala(k); return r ? `${ESC[k].t}: ${r.txt}` : ""; }).filter(Boolean);
  const n = news2(); if (n && !(S.esc.news2 && S.esc.news2.usada)) out.push(`NEWS2: ${n.total} (${n.riesgo})`);
  const si = shockIdx(); if (si !== null) out.push(`Índice de shock: ${fmt(si)}`);
  return out.join("; ");
}
function qsofaVitales() {
  const fr = num(S.v.fr), gcs = num(S.v.gcs), tas = tasDe();
  if (!(fr || gcs || tas)) return null;
  return [fr !== null && fr >= 22, gcs !== null && gcs > 0 && gcs < 15, tas !== null && tas > 0 && tas <= 100];
}
function banderasDeGuia() {
  const out = new Set(), g = G();
  const marcar = (id) => { if (id) out.add(id); };
  todasPreguntas().forEach((it) => {
    const v = S.g[it.id];
    if (it.r === "sn") { if (v === "Sí") marcar(it.si || (g.siGen || {})[it.id]); if (v === "No") marcar(it.no); }
    if (it.r === "op" && it.fl) (Array.isArray(v) ? v : [v]).forEach((x) => marcar(it.fl[x]));
  });
  /* La medicación habitual marca las mismas banderas que las preguntas Sí/No equivalentes */
  const gs = gruposHab(), bm = MH.BANDERAS[S.motivo];
  if (bm && bm.grupos.some((x) => gs.has(x))) marcar(bm.flag);
  if ((gs.has("acoag") || gs.has("antiag")) && g.siGen && g.siGen.m_acoag) marcar(g.siGen.m_acoag);
  const mapa = {}; (g.escalas || []).forEach((e) => { mapa[e.k] = e.flag; });
  Object.keys(S.esc).forEach((k) => { const r = evalEscala(k); if (r && S.esc[k].usada && (r.nivel === "rojo" || (r.nivel === "amarillo" && (ESC[k] || {}).marcaAmarillo))) marcar(mapa[k] || (ESC[k] || {}).flag); });
  if (mapa.qsofa) { const q = qsofaVitales(); if (q && q.filter(Boolean).length >= 2) marcar(mapa.qsofa); }
  if (S.v.gluc === "HI") { marcar("g7"); marcar("dh6"); }
  if (S.v.gluc === "LO") marcar("dh6");
  const a = g.auto || {};
  const si = shockIdx(); if (a.shock && si !== null && si >= 1) marcar(a.shock);
  const n = news2(); if (n) { if (a.news7 && n.total >= 7) marcar(a.news7); else if (a.news5 && n.total >= 5) marcar(a.news5); }
  return out;
}
function aplicarGuia() {
  if (!S.motivo) return;
  const validas = new Set(todasBanderas().map((b) => b.id));
  const nuevas = new Set([...banderasDeGuia()].filter((id) => validas.has(id)));
  nuevas.forEach((id) => { if (!S.off.has(id) && !S.banderas.has(id)) { S.banderas.add(id); S.autoG.add(id); S.auto.add(id); } });
  [...S.autoG].forEach((id) => { if (!nuevas.has(id)) { S.autoG.delete(id); S.auto.delete(id); S.banderas.delete(id); S.off.delete(id); } });
}

/* Alergias declaradas en el SAMPLE contra la medicación del maletín */
function alergico(f) {
  const t = S.g.a_alerg === "Sí" ? norm(S.g.a_alerg_t || "") : "";
  if (!t || !f) return false;
  const nombre = norm(nombreFarmaco(f));
  if (t.split(/[^a-zñ]+/).some((w) => w.length >= 4 && nombre.includes(w.slice(0, 5)))) return true;
  if (["diclofenac", "ketorolac", "aas"].includes(f) && /aine|antiinflamatori|ibuprofeno|aspirina|diclofenac|ketorolac/.test(t)) return true;
  if (["dipirona", "hioscina_dipirona"].includes(f) && /dipirona|novalgina|metamizol/.test(t)) return true;
  if (f === "hioscina_dipirona" && /buscapina|hioscina/.test(t)) return true;
  return false;
}

/* ------------------------------------------------------------ medicación habitual (2.7): grupos, ajustes transitorios e interacciones */
const MH = window.MEDHAB || { GRUPOS: [], BANDERAS: {}, AJUSTES: [], MOTIVOS: [], INTER: [], MAL_GRUPO: {}, FUENTES: {} };
const grupoMH = (id) => MH.GRUPOS.find((g) => g.id === id);
/* Fármacos escritos en el texto libre, por grupo: { ieca: ["enalapril"] } */
function medEscritos() {
  const toks = norm(S.g.m_hab || "").split(/[^a-z0-9ñ]+/).filter(Boolean), out = {};
  MH.GRUPOS.forEach((gr) => {
    const hits = toks.filter((t) => gr.kw.some((k) => t === k || (k.length >= 5 && t.startsWith(k))));
    if (hits.length) out[gr.id] = [...new Set(hits)];
  });
  return out;
}
/* Grupos que toma: los marcados más los reconocidos en el texto */
function gruposHab() {
  const sel = Array.isArray(S.g.m_grp) ? S.g.m_grp : [];
  const ids = new Set(MH.GRUPOS.filter((g) => sel.includes(g.ch)).map((g) => g.id));
  Object.keys(medEscritos()).forEach((id) => ids.add(id));
  return ids;
}
function mhDetTxt() {
  const e = medEscritos(), sel = Array.isArray(S.g.m_grp) ? S.g.m_grp : [];
  const nuevos = MH.GRUPOS.filter((g) => e[g.id] && !sel.includes(g.ch));
  return nuevos.length ? `Reconocido: ${nuevos.map((g) => `${g.ch} (${e[g.id].join(", ")})`).join(" · ")}` : "";
}
const listaY = (a, y) => (a.length > 1 ? a.slice(0, -1).join(", ") + y + a[a.length - 1] : a[0]);
function ctxMed() {
  const o = S.esc.ortost && S.esc.ortost.usada ? evalEscala("ortost") : null;
  return { motivo: S.motivo, g: S.g, dx: S.dx, ortost: !!(o && o.nivel === "rojo"), tas: tasDe() };
}
/* Ajustes sugeridos para este paciente y motivo. Ninguno se indica hasta que el médico lo tilda. */
function ajustesMed() {
  if (!S.motivo || esNino()) return [];
  const gs = gruposHab(); if (!gs.size) return [];
  const escritos = medEscritos(), c = ctxMed(), out = [], suspendidos = new Set();
  MH.AJUSTES.forEach((a) => {
    if (!a.cuando(c)) return;
    a.grupos.filter((g) => gs.has(g)).forEach((g) => {
      if (a.tipo === "suspender") { if (suspendidos.has(g)) return; suspendidos.add(g); }
      const n = escritos[g] ? listaY(escritos[g], a.tipo === "suspender" ? " ni " : " y ") : grupoMH(g).n;
      out.push({ key: a.id + ":" + g, tipo: a.tipo, txt: a.txt(n, g), fuente: a.fuente(g) });
    });
  });
  return out;
}
/* Si el médico indica suspender algo, la frase genérica "no suspender la medicación" se contradice: se quita. */
const indicacionesDx = (dx) => (ajustesElegidos().some((a) => a.tipo === "suspender") ? dx.indicaciones.filter((t) => !/^No suspender ni cambiar la medicaci/.test(t)) : dx.indicaciones);
const ajustesElegidos = () => (enDomicilio() ? ajustesMed().filter((a) => S.ajustes[a.key]) : []);
const acoagSN = () => S.g.m_acoag === "Sí";
/* Interacciones de un fármaco del maletín con la medicación habitual */
function interMed(f) {
  const gs = gruposHab(); if (!gs.size && !acoagSN()) return [];
  const out = MH.INTER.filter((x) => (x.f || []).includes(f) && (x.grupos.some((g) => gs.has(g)) || (x.acoagSN && acoagSN())));
  const mg = MH.MAL_GRUPO[f];
  if (mg && gs.has(mg)) out.push({ id: "mismo:" + mg, nivel: "prec", txt: `Ya toma ${grupoMH(mg).n} (${grupoMH(mg).ch}), del mismo grupo: tenerlo en cuenta.`, fuente: "" });
  return out;
}
/* Interacciones de lo recetado (texto de la receta) */
function interReceta(dx) {
  const gs = gruposHab(), t = [...dx.receta, ...(dx.recetaPed || []).map((x) => x.n)].join(" ");
  return MH.INTER.filter((x) => x.rx && x.rx.test(t) && (x.grupos.some((g) => gs.has(g)) || (x.acoagSN && acoagSN())));
}
const fuenteMH = (f) => (f ? f.split(" · ").map((k) => MH.FUENTES[k] || k).join(" · ") : "");
function interTxt(dx) {
  const out = [];
  if (S.medConducta === "adm") medicacion(dx).filter((r) => r.inter.length).forEach((r) => out.push(`${nombreFarmaco(r.f)}: ${r.inter.map((x) => x.txt).join(" ")}`));
  if (S.medConducta !== "no") interReceta(dx).forEach((x) => out.push(`Receta: ${x.txt}`));
  return out;
}
