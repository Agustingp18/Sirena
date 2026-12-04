/* =========================================================================
   Sirena — app_ui.js
   Piezas de interfaz: evaluación, escalas en hoja inferior, fases y reloj de escena, contador de FC y FR.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ piezas de la evaluación */
function xabHTML() {
  const crit = tildadas("rojo").filter((b) => U.some((u) => u.id === b.id));
  return `<section class="xab"><div class="xabh"><p class="label">Evaluación primaria · XABCDE</p>
        <button type="button" class="btn sm ${S.xab.ok ? "" : "primary"}" data-act="xabok">${S.xab.ok ? `✓ Sin alteraciones ${esc(S.xab.t)}` : "Sin alteraciones"}</button></div>
      ${XAB.map(([k, t, ids]) => {
        const alt = ids.some((id) => S.banderas.has(id));
        const abierto = S.xab.open === k || alt;
        return `<div class="xr${alt ? " alt" : S.xab.ok ? " ok" : ""}"><button type="button" class="xrh" data-act="xab" data-k="${k}" aria-expanded="${abierto}"><b>${k}</b><span>${esc(t)}</span><em>${alt ? "Alterado" : S.xab.ok ? "Normal" : "Tocá si hay hallazgos"}</em></button>
          ${abierto ? `<div class="group">${ids.map((id) => flagHTML(U.find((u) => u.id === id))).join("")}${k === "D" ? `<button type="button" class="btn sm" data-act="escala" data-k="cincinnati">Escala de Cincinnati</button>` : ""}</div>` : ""}</div>`;
      }).join("")}
      ${crit.length ? `<div class="alert" role="alert"><p class="k">Paciente crítico: cargar y llevar</p><p>No demorar el traslado con procedimientos no esenciales: lo que falta se hace en ruta [PHTLS].</p><div class="row-btns"><button class="btn danger sm" data-act="evaluar">Trasladar ahora</button></div></div>` : ""}
    </section>`;
}
function itemHTML(it) {
  const v = S.g[it.id];
  if (it.r === "tx") return `<label class="qi"><span class="qt">${esc(it.q)}</span><input data-gq="${it.id}" type="text" autocomplete="off" placeholder="${esc(it.ph || "")}" value="${esc(v || "")}">${it.id === "m_hab" ? `<span class="hint" id="mhDet">${esc(mhDetTxt())}</span>` : ""}</label>`;
  if (it.r === "sn") return `<div class="qi sn"><span class="qt">${esc(it.q)}</span><div class="qb">${["Sí", "No"].map((o) => `<button type="button" data-act="gq" data-id="${it.id}" data-val="${o}" aria-pressed="${v === o}"${(o === "Sí" && it.si) || (o === "No" && it.no) ? ' class="fl"' : ""}>${o}</button>`).join("")}</div>${it.txt && v === "Sí" ? `<input class="qd" data-gq="${it.id}_t" type="text" autocomplete="off" placeholder="${esc(it.txt)}" value="${esc(S.g[it.id + "_t"] || "")}">` : ""}${it.id === "a_alerg" && v === "Sí" ? `<span class="hint">Se cruza con la medicación del maletín.</span>` : ""}</div>`;
  const sel = Array.isArray(v) ? v : v ? [v] : [];
  return `<div class="qi op"><span class="qt">${esc(it.q)}</span><div class="qo">${it.ops.map((o) => `<button type="button" data-act="gq" data-id="${it.id}" data-val="${esc(o)}" aria-pressed="${sel.includes(o)}"${it.fl && it.fl[o] ? ' class="fl"' : ""}>${esc(o)}</button>`).join("")}</div>${it.medhab ? `<span class="hint">Se cruza con el maletín y con el motivo: al decidir aparecen los ajustes transitorios.</span>` : ""}</div>`;
}
const cerrados = new Set();
function bloque(id, titulo, its, cuerpo) {
  const n = its.filter((it) => respTxt(it)).length;
  return `<details class="guia" data-bl="${id}"${cerrados.has(id) ? "" : " open"}><summary><span>${titulo}</span><em>${n}/${its.length}</em></summary><div class="gb">${cuerpo}</div></details>`;
}
function escBtn(k) {
  const e = ESC[k]; if (!e) return "";
  const r = S.esc[k] && S.esc[k].usada ? evalEscala(k) : (k === "news2" ? evalEscala(k) : null);
  return `<button type="button" class="escb ${r ? r.nivel : ""}" data-act="escala" data-k="${k}"><b>${esc(e.t)}</b><span>${r ? esc(r.txt) : "Abrir"}</span></button>`;
}
function guiaHTML() {
  const g = G(), p = protocolo();
  const letra = (l) => { const its = itemsLetra(l.k); return its.length ? `<div class="gl"><b class="glk">${l.k}</b><div class="gli"><span class="glt">${esc(l.t)}</span>${its.map(itemHTML).join("")}</div></div>` : ""; };
  const sampleIts = window.SAMPLE.flatMap((l) => itemsLetra(l.k));
  let html = bloque("sample", "Interrogatorio · SAMPLE", sampleIts, window.SAMPLE.map(letra).join(""));
  if (g.dolor) html += bloque("opqrst", "Dolor · OPQRST", itemsOpqrst(), window.OPQRST.map((l) => `<div class="gl"><b class="glk">${l.k}</b><div class="gli">${l.items.map(itemHTML).join("")}</div></div>`).join(""));
  if (itemsEsp().length) html += bloque("esp", `Preguntas clave · ${esc(p.corto)}`, itemsEsp(), itemsEsp().map(itemHTML).join(""));
  const escs = (g.escalas || []).map((e) => e.k);
  if (itemsEx().length || escs.length) html += bloque("ex", "Constatar", itemsEx(), itemsEx().map(itemHTML).join("") + (escs.length ? `<div class="escs">${escs.map(escBtn).join("")}</div>` : ""));
  if (g.nota) html += `<div class="alert warn"><p>${esc(g.nota)}</p></div>`;
  return html;
}

/* ------------------------------------------------------------ escalas en hoja inferior */
function escalaBody(k) {
  const e = ESC[k], r = S.esc[k] || {}, res = evalEscala(k);
  let h = e.como ? `<p class="hint">${esc(e.como)}</p>` : "";
  if (e.tipo === "items") h += `<div class="group">${e.items.map((it, i) => `<label class="flag ${e.marcaAmarillo ? "amarillo" : typeof it[1] === "string" ? (it[1] === "A" ? "rojo" : "amarillo") : "rojo"}"><input type="checkbox" data-act="escI" data-k="${k}" data-i="${i}" ${(r.sel || []).includes(i) ? "checked" : ""}><span class="box" aria-hidden="true"></span><span class="ft">${esc(it[0])}${typeof it[1] === "string" && !e.marcaAmarillo ? ` <em class="autot">${it[1] === "A" ? "riesgo alto" : "riesgo mediano"}</em>` : ""}</span></label>`).join("")}</div>`;
  if (e.tipo === "select") h += `<div class="rass">${e.ops.map(([v, t]) => `<button type="button" data-act="escS" data-k="${k}" data-val="${v}" aria-pressed="${r.v === v}"><b>${v > 0 ? "+" + v : v}</b><span>${esc(t)}</span></button>`).join("")}</div>`;
  if (e.tipo === "ortost") {
    const o = r.o || {};
    const f = (c, l) => `<label>${l}<input data-ort="${c}" data-k="${k}" type="text" inputmode="numeric" autocomplete="off" value="${esc(o[c] || "")}"></label>`;
    h += `<p class="label">Acostado</p><div class="calc">${f("tas1", "TAS")}${f("fc1", "FC")}</div><p class="label">De pie (1–3 min)</p><div class="calc">${f("tas2", "TAS")}${f("fc2", "FC")}</div>
        <button type="button" class="btn sm" data-act="ortSint" data-k="${k}" aria-pressed="${!!o.sint}">${o.sint ? "✓ " : ""}Mareo o síntomas al pararse</button>`;
  }
  if (e.tipo === "news2") {
    const n = news2();
    h += n ? `<div class="cmp">${n.p.map(([l, v, pt]) => `<div class="row"><span class="st ${pt >= 3 ? "no" : pt ? "alt" : "ok"}">${pt}</span><div><b>${esc(l)}</b><small>${esc(String(v))}</small></div></div>`).join("")}</div>${n.faltan ? `<p class="hint">Faltan ${n.faltan} parámetro${n.faltan > 1 ? "s" : ""}: cargalos en signos vitales para el puntaje completo.</p>` : ""}
        <button type="button" class="btn sm" data-act="o2" aria-pressed="${!!S.v.o2}">${S.v.o2 ? "✓ Con O₂ suplementario" : "Aire ambiente (tocá si tiene O₂)"}</button>`
      : `<p class="hint">${esNino() || S.pac.emb ? "NEWS2 no se usa en niños ni embarazadas." : "Cargá al menos 3 signos vitales (FR, SatO₂, TAS, FC, Glasgow, temperatura)."}</p>`;
  }
  h += `<div id="escRes">${res ? `<div class="gsum ${res.nivel}"><b>${esc(res.txt)}</b></div>` : ""}</div>`;
  h += S.motivo ? `<button type="button" class="btn primary" data-act="hojaX">Listo</button><p class="hint">El resultado queda en la historia clínica y marca las banderas que correspondan.</p>` : `<button type="button" class="btn" data-act="hojaX">Cerrar</button><p class="hint">Sin atención abierta: el resultado no se guarda.</p>`;
  return h + `<p class="hint">Fuente: ${esc(e.fuente)}</p>`;
}
function abrirEscala(k) {
  const e = ESC[k]; if (!e) return;
  if (e.tipo === "ficha") { go("f-" + e.ficha); return; }
  S.esc[k] = S.esc[k] || {};
  if (k === "qsofa" && !S.esc[k].sel) { const q = qsofaVitales(); if (q) S.esc[k].sel = q.map((x, i) => (x ? i : -1)).filter((i) => i >= 0); }
  if (S.motivo && e.tipo !== "news2") S.esc[k].usada = S.esc[k].usada || !!evalEscala(k);
  const h = $("#hoja");
  h.innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
      <section class="hoja-p" role="dialog" aria-modal="true" aria-labelledby="hojaT">
        <header><h2 id="hojaT">${esc(e.t)}</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
        <div class="hoja-b" id="escB" data-k="${k}">${escalaBody(k)}</div>
      </section>`;
  h.hidden = false; document.body.classList.add("lock");
}
function escalaCambio(k) {
  if (S.motivo) { S.esc[k].usada = true; aplicarGuia(); }
  const b = $("#escB"); if (b) { const y = b.scrollTop; b.innerHTML = escalaBody(k); b.scrollTop = y; }
  guardarCaso();
}

/* ------------------------------------------------------------ piezas de UI */
function header(titulo, { back = true, chip = true, extra = "", logo = false } = {}) {
  const c = S.codigo;
  return `<header class="top"><div class="wrap topin">
      ${back ? `<button class="back" data-act="back" aria-label="Volver">‹</button>` : ""}
      ${logo ? LOGO : ""}
      <h1>${esc(titulo)}</h1>
      ${chip ? `<span class="chip ${c || "none"}">${c ? "Código " + CODIGOS[c].label : "Sin código"}</span>` : ""}
      ${extra}
      <button class="back nota" data-act="nota" aria-label="Anotar un problema de la app"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg></button>
    </div>${fasesHTML()}</header>`;
}

/* ------------------------------------------------------------ fases de la atención y reloj de escena */
const FASES = [["inicio", "Motivo"], ["triage", "Evaluar"], ["decision", "Decidir"], ["hc", "HC"]];
function fasesHTML() {
  const a = actual();
  if (!S.motivo || !["inicio", "triage", "derivacion", "domicilio", "hc"].includes(a)) return "";
  const pos = { inicio: 0, triage: 1, derivacion: 2, domicilio: 2, hc: 3 }[a];
  const decidida = S.flujo === "derivacion" || (S.flujo === "domicilio" && !!S.dx);
  const estado = (i) => (i === pos ? "act" : i < pos || (i === 2 && decidida && pos > 2) ? "ok" : "");
  const dest = destinosFase(), ant = pos === 3 ? dest[2] || "triage" : pos > 0 ? dest[pos - 1] : null, sig = pos < 3 ? dest[pos + 1] : null;
  const flecha = (to, txt, lbl) => `<button type="button" class="fnav" data-act="fase" data-to="${to || ""}" aria-label="${lbl}"${to ? "" : " disabled"}>${txt}</button>`;
  return `<div class="wrap fasesW">${flecha(ant, "‹", "Pantalla anterior")}<div class="fases" aria-label="Fases de la atención">${FASES.map(([, t], i) => {
      const to = i !== pos ? dest[i] : null;
      return to ? `<button type="button" class="fase ${estado(i)}" data-act="fase" data-to="${to}"><span>${t}</span></button>` : `<div class="fase ${estado(i)}"${i === pos ? ' aria-current="step"' : ""}><span>${t}</span></div>`;
    }).join("")}</div>${flecha(sig, "›", "Pantalla siguiente")}${relojHTML()}</div>`;
}
/* A qué pantalla lleva cada fase sin rehacer nada: adelante solo a lo ya decidido.
   Si cambiaron las banderas y la decisión ya no corresponde, hay que volver a decidir desde Evaluar. */
function destinosFase() {
  const roja = tildadas("rojo").length > 0;
  let dec = null;
  if (S.flujo === "derivacion" && roja) dec = "derivacion";
  if (S.flujo === "domicilio" && (!roja || S.override)) dec = "domicilio";
  const hc = dec && (dec === "derivacion" || !!S.dx) ? "hc" : null;
  return ["inicio", S.motivo ? "triage" : null, dec, hc];
}
const TRAUMA = ["tec_adulto", "trauma_escuela", "caida", "herida", "quemadura", "lumbar"];
function relojRef() {
  if (S.horas.llegada && /^\d{1,2}:\d{2}$/.test(S.horas.llegada)) {
    const [h, m] = S.horas.llegada.split(":").map(Number), d = new Date(); d.setHours(h, m, 0, 0);
    if (d - Date.now() > 60000) d.setDate(d.getDate() - 1);
    return { t: d.getTime(), label: "en escena" };
  }
  return S.inicio ? { t: S.inicio, label: "atención" } : null;
}
function relojTxt() {
  const r = relojRef(); if (!r) return null;
  const seg = Math.max(0, Math.floor((Date.now() - r.t) / 1000));
  const h = Math.floor(seg / 3600), m = Math.floor((seg % 3600) / 60), x = seg % 60, p2 = (n) => String(n).padStart(2, "0");
  const critico = tildadas("rojo").some((b) => U.some((u) => u.id === b.id)) || TRAUMA.includes(S.motivo);
  return { txt: h ? `${h}:${p2(m)}:${p2(x)}` : `${p2(m)}:${p2(x)}`, label: r.label, alerta: critico && seg >= 600 && S.flujo !== "domicilio" };
}
function relojHTML() {
  const r = relojTxt(); if (!r) return "";
  return `<div class="reloj${r.alerta ? " alerta" : ""}" id="reloj" title="${r.alerta ? "Más de 10 minutos en escena con paciente crítico o trauma [PHTLS]" : "Tiempo desde la llegada"}"><b>${r.txt}</b><small>${r.label.toUpperCase()}</small></div>`;
}
setInterval(() => {
  const el = document.getElementById("reloj"); if (!el) return;
  const r = relojTxt(); if (!r) return;
  el.querySelector("b").textContent = r.txt; el.classList.toggle("alerta", r.alerta);
}, 1000);
const bar = (html) => `<nav class="bar"><div class="wrap">${html}</div></nav>`;

function barTriage() {
  const r = tildadas("rojo").length, a = tildadas("amarillo").length;
  if (r) return `<button class="btn danger" data-act="evaluar">Trasladar · criterio de guía</button>`;
  if (a) return `<button class="btn warn" data-act="evaluar">Domicilio con precauciones (${a})</button>`;
  return `<button class="btn primary" data-act="evaluar">Sin banderas: resolver en domicilio</button>`;
}

function vitalesHTML() {
  const lab = (k, l) => `<button type="button" class="vlab" data-act="vinfo" data-k="${k}" aria-label="${l}: ver cómo se mide">${l}<i aria-hidden="true">i</i></button>`;
  const N = normalesActuales();
  const ph = (k) => (N ? N.valores[k] : k === "sat" ? "98" : k === "temp" ? "36,5" : k === "gcs" ? "15" : "edad?");
  const inp = (k, l, mode = "numeric") => `<input data-v="${k}" class="${fueraDeRango(k) ? "fuera" : ""}${(S.vRef || []).includes(k) ? " ref" : ""}" type="text" inputmode="${mode}" ${mode === "numeric" ? 'pattern="[0-9]*"' : ""} autocomplete="off" placeholder="${ph(k)}" value="${esc(S.v[k])}" aria-label="${l}">`;
  const f = (k, l, mode) => `<div class="vf">${lab(k, l)}${inp(k, l, mode)}</div>`;
  const gcsTxt = S.gcsComp ? ` <em class="gcomp">O${S.gcsComp.o} V${S.gcsComp.v} M${S.gcsComp.m}</em>` : "";
  return `<div class="vitals">
      <div class="vf ta">${lab("ta", "TA")}<div class="tain">${inp("tas", "TA sistólica")}<span aria-hidden="true">/</span>${inp("tad", "TA diastólica")}</div></div>
      ${f("fc", "FC")}${f("fr", "FR")}${f("sat", "SatO₂")}
      ${f("temp", "T° axilar", "decimal")}<div class="vf">${lab("gluc", "Glucemia")}${/^(HI|LO)$/.test(S.v.gluc) ? `<button type="button" class="armv glhl" data-act="glFuera" data-val="">${S.v.gluc}<small>tocá para borrar</small></button>` : `${inp("gluc", "Glucemia")}<div class="glbt"><button type="button" data-act="glFuera" data-val="HI">HI</button><button type="button" data-act="glFuera" data-val="LO">LO</button></div>`}</div>
      <div class="vf">${lab("gcs", "Glasgow")}${inp("gcs", "Glasgow")}${gcsTxt}</div>
      <div class="vf">${lab("arm", "ARM")}<button type="button" class="armv" data-act="vinfo" data-k="arm">${esc(S.v.arm || "—")}</button></div>
    </div>
    <div class="vhelp"><span class="hint">${esNino() ? (normPed() ? `Los números grises son los normales para ${esc(normPed().etiqueta)} (PALS): FC ${normPed().fc.join("–")}, FR ${normPed().fr.join("–")}, TA ${normPed().tas[0]}–${normPed().tas[1]}/${normPed().tad[0]}–${normPed().tad[1]}. En naranja, lo que está fuera de rango.` : "Cargá la edad del niño (lactantes en años con coma: 6 meses = 0,5) para ver los normales que corresponden.") : "Tocá el nombre de cada signo para ver cómo se mide. Los números grises son los valores normales de un adulto."}</span>
      <button type="button" class="btn sm ghost" data-act="vnormales">Completar vacíos con normales</button></div>`;
}

/* Hoja inferior con técnica, rangos y escalas */
function abrirHoja(k) {
  const d = VINFO[k]; if (!d) return;
  const rangos = d.rangos.length ? `<div class="rg">${d.rangos.map(([v, l, t]) => `<div class="r ${t}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>` : "";
  const ped = d.pedT ? `<p class="label">Niños (despierto)</p><div class="pedt">${d.pedT.map(([a, v]) => `<div><span>${esc(a)}</span><b>${esc(v)}</b></div>`).join("")}</div>` : (d.ped ? `<p class="hint">${esc(d.ped)}</p>` : "");
  let extra = "";
  if (k === "gcs") {
    const c = S.gcsComp || {};
    extra = `<div class="gcs">${GCS.map((g) => `<div class="gg"><p class="label">${esc(g.t)}</p>${g.ops.map(([n, t]) => `<button type="button" data-act="gsel" data-g="${g.k}" data-n="${n}" aria-pressed="${c[g.k] === n}"><b>${n}</b><span>${esc(t)}</span></button>`).join("")}</div>`).join("")}</div>
        <div class="gtotal" id="gtotal">${gcsTotalHTML()}</div>`;
  }
  if (k === "fc" || k === "fr") {
    extra = `<button type="button" class="btn primary contar" data-act="contar" data-k="${k}">Contar ${k === "fc" ? "la frecuencia cardíaca" : "la frecuencia respiratoria"}</button>`;
  }
  if (k === "arm") {
    extra = `<div class="seg">${ARM_OPS.map((o) => `<button type="button" data-act="armsel" data-val="${esc(o)}" aria-pressed="${S.v.arm === o}">${esc(o)}</button>`).join("")}</div>`;
  }
  const h = $("#hoja");
  h.innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
      <section class="hoja-p" role="dialog" aria-modal="true" aria-labelledby="hojaT">
        <header><h2 id="hojaT">${esc(d.t)}${d.u ? ` <small>${esc(d.u)}</small>` : ""}</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
        <div class="hoja-b">
          ${extra}
          ${rangos}
          ${d.alerta ? `<div class="alert warn"><p>${esc(d.alerta)}</p></div>` : ""}
          ${ped}
          <p class="label">Cómo se mide</p><ol class="steps">${d.como.map((t, i) => `<li><span class="key">${i + 1}</span><span>${esc(t)}</span></li>`).join("")}</ol>
          <p class="hint">Fuente: ${esc(d.fuente)}</p>
        </div>
      </section>`;
  h.hidden = false;
  document.body.classList.add("lock");
  const btn = h.querySelector(".hoja-p .back"); if (btn) btn.focus();
}
function cerrarHoja() {
  const eraEscala = !!$("#escB");
  pararContador(); pantallaEncendida(location.hash === "#soporte" || location.hash === "#paro" || rcpActiva());
  if (eraEscala && actual() === "triage") setTimeout(() => { aplicarGuia(); refrescarTriage(); const gw = $("#guiaW"); if (gw) gw.innerHTML = guiaHTML(); }, 0); const h = $("#hoja"); if (h) { h.hidden = true; h.innerHTML = ""; } document.body.classList.remove("lock"); }

/* ------------------------------------------------------------ contador de FC y FR */
const CT = { k: null, dur: 30, t0: 0, taps: [], timer: null, fin: false, audio: null };
const CT_TXT = {
  fc: { t: "Contar FC", u: "lpm", pad: "Tocá en cada latido", ini: "Tocá acá en el primer latido para empezar", rojo: (v) => v < 50 || v > 120, amar: (v) => v > 100 },
  fr: { t: "Contar FR", u: "rpm", pad: "Tocá en cada respiración (cuando sube el tórax)", ini: "Tocá acá en la primera respiración para empezar", rojo: (v) => v < 10 || v > 30, amar: (v) => v > 20 }
};
function pararContador() { if (CT.timer) { clearInterval(CT.timer); CT.timer = null; } }
function abrirContador(k) {
  pararContador(); pantallaEncendida(true);
  Object.assign(CT, { k, t0: 0, taps: [], fin: false });
  const d = CT_TXT[k];
  $("#hoja").innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
      <section class="hoja-p ct" role="dialog" aria-modal="true" aria-labelledby="hojaT">
        <header><h2 id="hojaT">${d.t}</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
        <div class="hoja-b">
          <div class="seg">${[15, 30, 60].map((n) => `<button type="button" data-act="ctdur" data-n="${n}" aria-pressed="${CT.dur === n}">${n} s</button>`).join("")}</div>
          <button type="button" id="pad" class="pad" aria-live="polite"></button>
          <div id="ctRes"></div>
          <p class="hint">${k === "fc" ? "Ritmo irregular o FC > 150: contá 60 s y confirmá con monitor." : "Contá sin que el paciente lo note. En niños, 60 s."}</p>
        </div>
      </section>`;
  pintarContador();
}
function ctCalculo() {
  const t = CT.taps, n = t.length;
  if (n < 3) return null;
  const iv = []; for (let i = 1; i < n; i++) iv.push(t[i] - t[i - 1]);
  const prom = iv.reduce((a, b) => a + b, 0) / iv.length;
  const de = Math.sqrt(iv.reduce((a, b) => a + (b - prom) ** 2, 0) / iv.length);
  return { v: Math.round(60000 / prom), irregular: n >= 5 && de / prom > 0.2 };
}
function pintarContador() {
  const d = CT_TXT[CT.k], pad = $("#pad"), res = $("#ctRes");
  if (!pad) return;
  const corriendo = CT.t0 && !CT.fin;
  const resta = corriendo ? Math.max(0, CT.dur - (Date.now() - CT.t0) / 1000) : CT.dur;
  const c = ctCalculo();
  pad.className = "pad" + (corriendo ? " on" : "") + (CT.fin ? " fin" : "");
  pad.innerHTML = CT.fin
    ? `<b>${c ? c.v : "—"}</b><span>${d.u}</span><small>Terminado · ${CT.taps.length} toques</small>`
    : corriendo
      ? `<b>${Math.ceil(resta)}</b><span>segundos</span><small>${d.pad} · ${CT.taps.length}</small>`
      : `<b>${CT.dur}</b><span>segundos</span><small>${d.ini}</small>`;
  if (corriendo) pad.style.setProperty("--p", `${(1 - resta / CT.dur) * 100}%`); else pad.style.removeProperty("--p");
  if (!res) return;
  const reiniciar = CT.fin ? `<button type="button" class="btn" data-act="ctreset">Volver a contar</button>` : "";
  if (!c) { res.innerHTML = corriendo ? `<p class="hint">Tocá por lo menos 3 veces para calcular.</p>` : (CT.fin ? `<p class="hint">Hicieron falta al menos 3 toques.</p><div class="row-btns">${reiniciar}</div>` : ""); return; }
  const tono = d.rojo(c.v) ? "rojo" : d.amar(c.v) ? "amarillo" : "verde";
  res.innerHTML = `<div class="ctval ${tono}"><span>${CT.fin ? "Resultado" : "Estimado"}</span><b>${c.v} ${d.u}</b>${c.irregular ? `<em>Intervalos irregulares: contá 60 s y confirmá con monitor</em>` : ""}</div>
      <div class="row-btns">${corriendo ? `<button type="button" class="btn" data-act="ctstop">Terminar ahora</button>` : ""}${reiniciar}<button type="button" class="btn primary" data-act="ctusar" data-v="${c.v}">Usar ${c.v} ${d.u}</button></div>`;
}
function ctAviso() {
  try { if (navigator.vibrate) navigator.vibrate([180, 90, 180]); } catch (e) { /* nada */ }
  try {
    const a = CT.audio; if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.frequency.value = 880; g.gain.value = 0.15; o.connect(g); g.connect(a.destination);
    o.start(); o.stop(a.currentTime + 0.35);
  } catch (e) { /* nada */ }
}
function ctTerminar() { pararContador(); CT.fin = true; ctAviso(); pintarContador(); }
function ctToque() {
  const ahora = Date.now();
  if (CT.fin) return; // terminado: los toques en la zona de conteo no hacen nada
  if (!CT.t0) {
    try { CT.audio = CT.audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { CT.audio = null; }
    CT.t0 = ahora; CT.taps = [ahora];
    CT.timer = setInterval(() => { if ((Date.now() - CT.t0) / 1000 >= CT.dur) ctTerminar(); else pintarContador(); }, 200);
  } else CT.taps.push(ahora);
  try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) { /* nada */ }
  pintarContador();
}
document.addEventListener("pointerdown", (e) => {
  if (e.target.closest && e.target.closest("#pad")) { e.preventDefault(); ctToque(); }
});
function gcsTotalHTML() {
  const c = S.gcsComp || {};
  const listo = c.o && c.v && c.m;
  const tot = listo ? c.o + c.v + c.m : null;
  const tono = !listo ? "" : tot <= 8 ? "rojo" : tot <= 12 ? "amarillo" : "verde";
  return `<div class="gsum ${tono}"><span>Total</span><b>${listo ? tot : "—"}</b><span>${listo ? `O${c.o} V${c.v} M${c.m}` : "Elegí los tres componentes"}</span></div>
      <button type="button" class="btn primary" data-act="gusar" ${listo ? "" : "disabled"}>${listo ? `Usar Glasgow ${tot}` : "Usar"}</button>`;
}
function vitalCambio() {
  const t = $$("input[data-v]");
  t.forEach((i) => { if (document.activeElement !== i) i.value = S.v[i.dataset.v] || ""; });
  const arm = $(".armv"); if (arm) arm.textContent = S.v.arm || "—";
  marcarMedicion();
  if (actual() === "triage") { aplicarVitales(); refrescarTriage(); } else if (actual() === "herramientas") { const iw = $("#ixW"); if (iw) iw.innerHTML = indicesHTML(); } else refrescarHC();
}
function marcarMedicion() { if (!S.motivo) S.vt = Date.now(); }

function flagHTML(b) {
  return `<label class="flag ${b.nivel}"><input type="checkbox" data-act="flag" data-id="${b.id}" ${S.banderas.has(b.id) ? "checked" : ""}><span class="box" aria-hidden="true"></span><span class="ft">${esc(b.texto)}${S.auto.has(b.id) ? ` <em class="autot">automático</em>` : ""}</span></label>`;
}

function conductaList(list) {
  return `<ul class="cond">${list.map((b) => `<li class="${b.nivel}"><b>${esc(b.texto)}</b><span>${esc(b.conducta)}</span></li>`).join("")}</ul>`;
}
