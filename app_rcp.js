/* =========================================================================
   Sirena — app_rcp.js
   RCP guiada del adulto para el líder del equipo: reloj del paro, ciclos de
   2 min, metrónomo y ventilaciones, análisis de ritmo, descargas, fármacos
   según el tiempo, rotación de compresores, Hs y Ts, posparo y registro con
   hora de cada evento (va a la HC y a la planilla).
   El contenido clínico (tiempos, dosis, textos) está en rcp_guiada.js.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

const RG = window.RCP_GUIADA;
const RT = RG.tiempos;
const RCP_ACTIVAS = ["inicio", "analisis", "descarga", "ciclo"];

/* ------------------------------------------------------------ equipo y estado */
function equipoBase(conFamiliar) {
  const eq = [
    { id: "enf", n: "Enfermero/a", rol: "Compresiones · acceso · fármacos", comprime: true },
    { id: "med", n: "Médico/a", rol: "Líder · vía aérea · monitor", comprime: !conFamiliar }
  ];
  if (conFamiliar) eq.splice(1, 0, { id: "fam", n: "Familiar o testigo", rol: "Solo compresiones, guiado", comprime: true });
  return eq;
}
function rcpNuevo(equipo) {
  return {
    v: 1, inicio: Date.now(), fase: "inicio", rama: null, ritmo: null, ritmoInicial: null, pulsoQ: false,
    ciclo: { n: 0, desde: Date.now() }, analisisDesde: null, descargas: 0, adr: [], anti: [],
    acceso: null, via: null, etco2: [], hsts: [], pp: [], ini: [], equipo, comp: 0,
    ev: [], hist: [], fin: null, avisos: {}
  };
}
const rcpActiva = () => !!(S.rcp && RCP_ACTIVAS.includes(S.rcp.fase));
const compresores = (r) => r.equipo.filter((p) => p.comprime);
function compresorActual(r) { const c = compresores(r); return c.length ? c[r.comp % c.length] : null; }
function compresorSiguiente(r) { const c = compresores(r); return c.length > 1 ? c[(r.comp + 1) % c.length] : null; }

const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const hhmmss = (t) => { const d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, "0")).join(":"); };
const rHora = (t) => hhmmss(t).slice(0, 5);
const desdeInicio = (r, t) => mmss((t - r.inicio) / 1000);

function rcpLog(r, txt, tipo = "") { r.ev.push({ t: Date.now(), txt, tipo }); }
/* Cada acción guarda una foto previa: "Deshacer" vuelve atrás un paso si se tocó algo por error. */
function rcpPaso(txt, fn, tipo) {
  const r = S.rcp; if (!r) return;
  const foto = Object.assign({}, r); delete foto.hist;
  r.hist.push(JSON.stringify(foto)); if (r.hist.length > 25) r.hist.shift();
  fn(r);
  if (txt) rcpLog(r, txt, tipo);
  rcpCambio();
}
function rcpCambio() {
  guardarCaso();
  metAjustar();
  if (actual() === "paro") render(true);
}

/* ------------------------------------------------------------ transiciones del algoritmo */
function nuevoCiclo(r) { r.ciclo = { n: r.ciclo.n + 1, desde: Date.now() }; r.fase = "ciclo"; r.avisos = Object.assign({}, r.avisos, { pre: false, fin: false }); r.pulsoQ = false; }
function irAnalisis(r, motivo) {
  const desdeCiclo = (Date.now() - r.ciclo.desde) / 1000;
  r.fase = "analisis"; r.analisisDesde = Date.now(); r.pulsoQ = false; r.avisos.pausa = false;
  if (motivo) rcpLog(r, motivo);
  if (desdeCiclo >= 90 && compresores(r).length > 1) {
    r.comp += 1;
    rcpLog(r, `Cambio de compresor: comprime ${compresorActual(r).n}`, "rol");
  }
}
function elegirRitmo(r, id) {
  const R = RG.ritmos.find((x) => x.id === id);
  if (!r.ritmoInicial) r.ritmoInicial = R.t;
  r.ritmo = id;
  if (R.desf === null) { r.pulsoQ = true; return; }
  r.rama = R.desf ? "desf" : "nodesf";
  if (R.desf) { r.fase = "descarga"; } else nuevoCiclo(r);
}

/* ------------------------------------------------------------ fármacos según el reloj */
function adrEstado(r, now = Date.now()) {
  const F = RG.farmacos.adrenalina;
  if (!r.adr.length) {
    if (r.rama === "nodesf") return { nivel: "ahora", txt: `${F.n} ${F.dosis}`, sub: `${F.nodesf} · ${F.lavado}` };
    if (r.rama === "desf" && r.descargas >= F.trasDescargas) return { nivel: "ahora", txt: `${F.n} ${F.dosis}`, sub: `${F.desf} · ${F.lavado}` };
    if (r.rama === "desf") return { nivel: "info", txt: `${F.n}: después de la ${F.trasDescargas}.ª descarga`, sub: `Van ${r.descargas}` };
    return null;
  }
  const seg = (now - r.adr[r.adr.length - 1]) / 1000;
  if (seg < RT.adrMin) return { nivel: "info", txt: `Próxima ${F.n.toLowerCase()} en ${mmss(RT.adrMin - seg)}`, sub: `${F.cada} · van ${r.adr.length}` };
  if (seg < RT.adrMax) return { nivel: "pronto", txt: `${F.n}: ya se puede repetir`, sub: `${F.dosis} · pasaron ${mmss(seg)} · límite en ${mmss(RT.adrMax - seg)}` };
  return { nivel: "ahora", txt: `${F.n} atrasada: dar ya`, sub: `${F.dosis} · pasaron ${mmss(seg)} (${F.cada})` };
}
function lidoTxt(F) {
  const kg = Number(String(S.pac.kg || "").replace(",", "."));
  return kg > 0 ? `${F.dosis} → ${Math.round(F.mgkg[0] * kg)}-${Math.round(F.mgkg[1] * kg)} mg para ${kg} kg` : `${F.dosis} (sin peso cargado)`;
}
function antiEstado(r) {
  if (r.rama !== "desf" && !r.anti.length) return null;
  const F = RG.farmacos;
  if (r.anti.length === 0 && r.descargas >= F.amiodarona1.trasDescargas) return { nivel: "ahora", k: 1, txt: `${F.amiodarona1.n} ${F.amiodarona1.dosis}`, sub: `o ${F.lidocaina1.n} ${lidoTxt(F.lidocaina1)}` };
  if (r.anti.length === 1 && r.descargas >= F.amiodarona2.trasDescargas) {
    const lido = r.anti[0].f === "lidocaina";
    return { nivel: "ahora", k: 2, txt: lido ? `${F.lidocaina2.n} ${lidoTxt(F.lidocaina2)}` : `${F.amiodarona2.n} ${F.amiodarona2.dosis}`, sub: "Segunda dosis", f: lido ? "lidocaina" : "amiodarona" };
  }
  if (r.anti.length === 0 && r.rama === "desf") return { nivel: "info", txt: `Antiarrítmico después de la ${F.amiodarona1.trasDescargas}.ª descarga`, sub: `Van ${r.descargas}` };
  return null;
}
function stockAviso(f) {
  if (alergico(f)) return `<span class="chip rojo">Alergia declarada</span>`;
  return enStock(f) ? "" : `<span class="chip rojo">Sin stock</span>`;
}

/* Lo que hay que hacer ahora, en orden de prioridad */
function rcpTareas(r, now = Date.now()) {
  const T = [];
  if (!r.acceso) T.push({ id: "acceso", nivel: r.ciclo.n >= 1 ? "ahora" : "pronto", txt: "Acceso IV/IO", acts: [["rcpAcceso", "IV", "iv"], ["rcpAcceso", "IO", "io"]] });
  const a = adrEstado(r, now);
  if (a) T.push(Object.assign({ id: "adr", acts: a.nivel === "info" ? [] : [["rcpAdr", "Adrenalina dada"]], chip: a.nivel === "info" ? "" : stockAviso("adrenalina") }, a));
  const x = antiEstado(r);
  if (x) T.push(Object.assign({ id: "anti", acts: x.nivel !== "ahora" ? [] : x.k === 2 ? [["rcpAnti", "Dada", x.f]] : [["rcpAnti", "Amiodarona dada", "amiodarona"], ["rcpAnti", "Lidocaína dada", "lidocaina"]], chip: x.nivel === "ahora" ? stockAviso(x.f || "amiodarona") : "" }, x));
  if (!r.via && (r.ciclo.n >= RG.viaAerea.sugerirDesdeCiclo || r.adr.length)) T.push({ id: "via", nivel: "pronto", txt: RG.viaAerea.txt, sub: "Con vía aérea avanzada: 1 ventilación cada 6 s sin pausar compresiones", acts: RG.viaAerea.tipos.map((v) => ["rcpVia", v.t, v.id]) });
  if (r.ciclo.n >= 1) T.push({ id: "hsts", nivel: "info", txt: `Causas reversibles (Hs y Ts) · ${r.hsts.length}/${RG.hsts.length} revisadas`, acts: [["rcpHsts", "Revisar"]] });
  return T;
}
const ORDEN = { ahora: 0, pronto: 1, info: 2 };
function tareasHTML(r) {
  const T = rcpTareas(r).sort((a, b) => ORDEN[a.nivel] - ORDEN[b.nivel]);
  return T.map((t) => `<div class="rtar ${t.nivel}"><div class="rtt"><b>${esc(t.txt)}</b>${t.chip || ""}${t.sub ? `<span>${esc(t.sub)}</span>` : ""}</div>
    ${t.acts.length ? `<div class="rta">${t.acts.map(([act, l, v]) => `<button type="button" class="btn sm${t.nivel === "ahora" ? " primary" : ""}" data-act="${act}"${v ? ` data-v="${esc(v)}"` : ""}>${esc(l)}</button>`).join("")}</div>` : ""}</div>`).join("");
}

/* ------------------------------------------------------------ metrónomo y ventilaciones (Web Audio) */
const MET = { ctx: null, timer: null, next: 0, n: 0, ultVent: 0, mudo: false, sonando: false };
const metAhora = () => (MET.ctx ? MET.ctx.currentTime : performance.now() / 1000);
function tono(t, f, d, vol = 0.45) {
  if (!MET.ctx || MET.mudo) return;
  try {
    const o = MET.ctx.createOscillator(), g = MET.ctx.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(MET.ctx.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) { /* sin audio */ }
}
function metAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!MET.ctx && AC) MET.ctx = new AC();
    if (MET.ctx && MET.ctx.state === "suspended") MET.ctx.resume();
  } catch (e) { MET.ctx = null; }
}
function metIniciar() {
  metAudio();
  if (MET.timer) return;
  MET.next = metAhora() + 0.15; MET.n = 0; MET.ultVent = MET.next; MET.sonando = true;
  MET.timer = setInterval(metProgramar, 25);
}
function metParar() { if (MET.timer) clearInterval(MET.timer); MET.timer = null; MET.sonando = false; }
function metAjustar() { if (rcpActiva()) { if (!MET.timer && MET.ctx) metIniciar(); } else metParar(); }
function metMostrar(t, n, vent) {
  setTimeout(() => {
    const el = document.getElementById("rcpComp"); if (!el) return;
    el.textContent = vent ? (S.rcp && S.rcp.via ? "Ventilar" : "2 ventilaciones") : String(n);
    el.classList.toggle("vent", !!vent);
    el.classList.remove("late"); void el.offsetWidth; el.classList.add("late");
  }, Math.max(0, (t - metAhora()) * 1000));
}
function metProgramar() {
  const r = S.rcp;
  if (!r || !rcpActiva()) { metParar(); return; }
  const int = 60 / RG.metronomo.bpm;
  while (MET.next < metAhora() + 0.12) {
    if (r.fase === "analisis") { MET.next += int; MET.n = 0; MET.ultVent = MET.next; continue; }
    MET.n += 1;
    if (!r.via) {
      tono(MET.next, MET.n === RT.relacion ? 1250 : 900, 0.05);
      metMostrar(MET.next, MET.n, false);
      if (MET.n >= RT.relacion) {
        const t0 = MET.next + int;
        tono(t0, 520, 0.3); tono(t0 + 1.6, 520, 0.3);
        metMostrar(t0, 0, true);
        MET.next = t0 + RT.pausaVent; MET.n = 0; continue;
      }
    } else {
      tono(MET.next, 900, 0.05);
      const vent = MET.next - MET.ultVent >= RT.ventAvanzada - 0.01;
      if (vent) { tono(MET.next + 0.03, 520, 0.35); MET.ultVent = MET.next; }
      metMostrar(MET.next, MET.n, vent);
    }
    MET.next += int;
  }
}
/* Avisos: sonido distinto al metrónomo, vibración y cartel */
function rcpAlerta(tipo, txt) {
  metAudio();
  const t = metAhora() + 0.05;
  const pat = { pre: [[660, 0], [660, 0.25]], analisis: [[1320, 0], [1320, 0.22], [1320, 0.44]], farmaco: [[784, 0], [1046, 0.2]], pausa: [[300, 0], [300, 0.3]] }[tipo] || [[880, 0]];
  pat.forEach(([f, d]) => tono(t + d, f, 0.18, 0.6));
  try { if (navigator.vibrate) navigator.vibrate(tipo === "analisis" ? [300, 120, 300, 120, 300] : [200, 100, 200]); } catch (e) { /* nada */ }
  if (actual() !== "paro") toast(txt);
}

/* ------------------------------------------------------------ reloj: avisos y cambio automático a análisis */
let rcpTimer = null;
function rcpReloj() {
  if (!rcpActiva()) { if (rcpTimer) clearInterval(rcpTimer); rcpTimer = null; return; }
  if (!rcpTimer) rcpTimer = setInterval(rcpTick, 250);
}
function rcpTick() {
  const r = S.rcp;
  if (!rcpActiva()) { rcpReloj(); return; }
  const now = Date.now();
  if (r.fase === "ciclo") {
    const rest = RT.ciclo - (now - r.ciclo.desde) / 1000;
    if (rest <= RT.preaviso && !r.avisos.pre) {
      r.avisos.pre = true;
      const sig = compresorSiguiente(r);
      rcpAlerta("pre", `En ${RT.preaviso} s: análisis de ritmo${sig ? ` · entra ${sig.n}` : ""}`);
      if (actual() === "paro") render(true);
    }
    if (rest <= 0 && !r.avisos.fin) {
      r.avisos.fin = true;
      rcpAlerta("analisis", "Pausa: analizar ritmo");
      rcpPaso(null, (x) => irAnalisis(x, `Fin del ciclo ${x.ciclo.n} (2 min): análisis de ritmo`));
      return;
    }
  }
  if (r.fase === "analisis" && !r.avisos.pausa && (now - r.analisisDesde) / 1000 > RT.pausaMax) {
    r.avisos.pausa = true; rcpAlerta("pausa", "Pausa de más de 10 s: reanudar compresiones");
  }
  // fármaco que pasa a "ahora": un aviso por cambio
  const a = adrEstado(r, now), clave = a && a.nivel === "ahora" ? "adr" + r.adr.length : null;
  if (clave && !r.avisos[clave] && r.fase === "ciclo") { r.avisos[clave] = true; rcpAlerta("farmaco", a.txt); if (actual() === "paro") render(true); }
  const x = antiEstado(r), claveX = x && x.nivel === "ahora" ? "anti" + r.anti.length : null;
  if (claveX && !r.avisos[claveX] && r.fase === "ciclo") { r.avisos[claveX] = true; rcpAlerta("farmaco", x.txt); if (actual() === "paro") render(true); }
  if (actual() === "paro") rcpPintarReloj(r, now);
}
function rcpPintarReloj(r, now = Date.now()) {
  const tot = $("#rcpTot"); if (tot) tot.textContent = mmss((now - r.inicio) / 1000);
  const cic = $("#rcpCic");
  if (cic) {
    if (r.fase === "ciclo") { const rest = RT.ciclo - (now - r.ciclo.desde) / 1000; cic.textContent = mmss(rest); cic.parentElement.classList.toggle("pre", rest <= RT.preaviso); }
    else if (r.fase === "analisis") { const s = (now - r.analisisDesde) / 1000; cic.textContent = mmss(s); cic.parentElement.classList.toggle("pre", s > RT.pausaMax); }
    else cic.textContent = mmss((now - r.ciclo.desde) / 1000);
  }
  const tar = $("#rcpTar"); if (tar) setHTML(tar, tareasHTML(r));
}

/* ------------------------------------------------------------ texto para la HC y la planilla */
function rcpResumen(r = S.rcp) {
  if (!r) return "";
  const fin = r.fin ? r.fin.t : (r.ev.length ? r.ev[r.ev.length - 1].t : Date.now());
  const p = [`Inicio ${rHora(r.inicio)}`, `duración ${mmss((fin - r.inicio) / 1000)} min`];
  if (r.ritmoInicial) p.push(`ritmo inicial ${r.ritmoInicial}`);
  p.push(`${r.descargas} descarga${r.descargas === 1 ? "" : "s"}`);
  if (r.adr.length) p.push(`adrenalina 1 mg ×${r.adr.length}`);
  r.anti.forEach((a) => p.push(`${a.n} ${a.dosis}`));
  if (r.acceso) p.push(`acceso ${r.acceso.toUpperCase()}`);
  if (r.via) p.push(`vía aérea: ${(RG.viaAerea.tipos.find((v) => v.id === r.via) || {}).t || r.via}`);
  if (r.fase === "rce" || (r.fin && r.fin.tipo === "rce")) p.push(`RCE ${rHora((r.ev.find((e) => e.tipo === "rce") || {}).t || fin)}`);
  else if (r.fin) p.push(`se suspende ${rHora(r.fin.t)}${r.fin.motivo ? ` (${r.fin.motivo})` : ""}`);
  else p.push("en curso");
  return p.join(" · ");
}
const rcpLineas = (r = S.rcp) => (r ? r.ev.map((e) => `${hhmmss(e.t)} (+${desdeInicio(r, e.t)}) ${e.txt}`) : []);
function rcpMedTxt(r = S.rcp) {
  if (!r) return "";
  return [...r.adr.map(() => "Adrenalina 1 mg"), ...r.anti.map((a) => `${a.n} ${a.dosis}`)].join("; ");
}

/* ------------------------------------------------------------ pantallas */
function rcpEquipoHTML(eq, editable) {
  return `<div class="req">${eq.map((p, i) => `<div class="reqp"><div><b>${esc(p.n)}</b><span>${esc(p.rol)}</span></div>
    ${editable ? `<button type="button" class="btn sm${p.comprime ? " primary" : ""}" data-act="rcpComprime" data-i="${i}" aria-pressed="${p.comprime}">${p.comprime ? "Comprime" : "No comprime"}</button>` : (p.comprime ? `<span class="chip">Comprime</span>` : "")}</div>`).join("")}</div>`;
}
function rcpCabecera(r) {
  const c = compresorActual(r), sig = compresorSiguiente(r);
  const etiqueta = r.fase === "ciclo" ? `Ciclo ${r.ciclo.n}` : r.fase === "analisis" ? "Pausa" : r.fase === "descarga" ? "Descarga" : "Inicio";
  return `<div class="rhead">
    <div class="rclk"><span>Paro</span><b id="rcpTot">${mmss((Date.now() - r.inicio) / 1000)}</b></div>
    <div class="rclk cic"><span>${etiqueta}</span><b id="rcpCic">0:00</b></div>
    <div class="rcomp"><span>${r.via ? "110/min · ventilar c/6 s" : "110/min · 30:2"}</span><b id="rcpComp">·</b></div>
  </div>
  <div class="rquien"><span>Comprime: <b>${c ? esc(c.n) : "—"}</b>${sig ? ` · próximo: ${esc(sig.n)}` : ""}</span>
    <button type="button" class="btn sm ghost rsnd" data-act="rcpSonido" aria-label="${!MET.sonando ? "Activar sonido" : MET.mudo ? "Sonido apagado: activar" : "Silenciar"}">${!MET.sonando ? "▶ Activar sonido" : MET.mudo ? "🔇" : "🔊"}</button></div>
  ${r.fase === "ciclo" && r.avisos.pre ? `<div class="alert warn rpre"><p><b>Preparar análisis de ritmo.</b> ${sig ? `Cambia el compresor: entra ${esc(sig.n)}.` : ""} Cargar el desfibrilador si venía desfibrilable.</p></div>` : ""}`;
}
function rcpBarra(r) {
  return bar(`<div class="row-btns rbar">
    <button class="btn ghost" data-act="rcpDeshacer"${r.hist.length ? "" : " disabled"}>↶ Deshacer</button>
    <button class="btn ghost" data-act="rcpRegistro">Registro · ${r.ev.length}</button>
    ${RCP_ACTIVAS.includes(r.fase) ? `<button class="btn ghost" data-act="rcpFinalizar">Finalizar</button>` : ""}
  </div>`);
}
function rcpFaseHTML(r) {
  if (r.fase === "inicio") {
    return `<section class="rcard"><p class="label">Iniciar RCP</p>
      <div class="rchk">${RG.inicio.map((t, i) => `<button type="button" data-act="rcpIni" data-i="${i}" aria-pressed="${r.ini.includes(i)}"><span class="box"></span>${esc(t)}</button>`).join("")}</div>
      <button type="button" class="btn primary big" data-act="rcpAnalizar">Monitor conectado: analizar ritmo</button></section>`;
  }
  if (r.fase === "analisis") {
    if (r.pulsoQ) {
      return `<section class="rcard"><p class="label">Ritmo organizado</p><h2 class="rq">¿Tiene pulso?</h2>
        <div class="rbig2"><button type="button" class="btn big rok" data-act="rcpPulso" data-v="si">Sí: RCE</button>
        <button type="button" class="btn big rno" data-act="rcpPulso" data-v="no">No: AESP</button></div></section>`;
    }
    return `<section class="rcard"><p class="label">Pausa de menos de 10 s</p><h2 class="rq">¿Qué ritmo tiene?</h2>
      <div class="rritmos">${RG.ritmos.map((x) => `<button type="button" class="${x.desf ? "desf" : x.desf === false ? "nodesf" : "org"}" data-act="rcpRitmo" data-v="${x.id}"><b>${esc(x.t)}</b><span>${esc(x.sub)}</span></button>`).join("")}</div></section>`;
  }
  if (r.fase === "descarga") {
    return `<section class="rcard desf"><p class="label">${esc((RG.ritmos.find((x) => x.id === r.ritmo) || {}).t || "")} · desfibrilable</p><h2 class="rq">Descarga ${r.descargas + 1}</h2>
      <ol class="steps">${RG.descarga.pasos.map((t, i) => `<li><span class="key">${i + 1}</span><span>${esc(t)}</span></li>`).join("")}</ol>
      <p class="hint">${esc(RG.descarga.energia)}</p>
      <button type="button" class="btn primary big" data-act="rcpDescarga">Descarga hecha · RCP 2 min</button>
      <button type="button" class="btn ghost" data-act="rcpSinDescarga">No se descargó · seguir RCP</button></section>`;
  }
  if (r.fase === "ciclo") {
    return `<section class="rcard"><p class="label">RCP 2 min · ${r.rama === "desf" ? "rama FV/TV" : "rama asistolia/AESP"}</p>
      <div id="rcpTar" class="rtars">${tareasHTML(r)}</div>
      <details class="rmas"><summary>EtCO₂ y calidad de la RCP</summary>
        <div class="retco"><input id="rcpEtco2" type="number" inputmode="numeric" min="0" max="100" placeholder="EtCO₂ mmHg"><button type="button" class="btn sm" data-act="rcpEtco2">Registrar</button></div>
        ${r.etco2.length ? `<p class="hint">Último: ${r.etco2[r.etco2.length - 1].v} mmHg a las ${rHora(r.etco2[r.etco2.length - 1].t)}${r.etco2[r.etco2.length - 1].v < RG.viaAerea.etco2Bajo ? " · " + esc(RG.viaAerea.etco2Txt) : ""}</p>` : `<p class="hint">${esc(RG.viaAerea.etco2Txt)}</p>`}
        <ul class="rcal">${RG.calidad.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></details>
      <button type="button" class="btn big" data-act="rcpAnalizar">Analizar ritmo ahora</button></section>`;
  }
  if (r.fase === "rce") {
    return `<section class="rcard rce"><p class="label">RCE ${esc(rHora((r.ev.find((e) => e.tipo === "rce") || {}).t || Date.now()))} · atención posparo</p>
      <div class="rchk">${RG.posparo.map((x) => `<button type="button" data-act="rcpPP" data-v="${x.id}" aria-pressed="${r.pp.includes(x.id)}"><span class="box"></span><span><b>${esc(x.t)}</b><small>${esc(x.m)}</small></span></button>`).join("")}</div>
      <button type="button" class="btn primary big" data-act="rcpIrAtencion">Seguir con la atención y el traslado</button>
      <button type="button" class="btn ghost rno" data-act="rcpReparo">Volvió a paro: analizar ritmo</button></section>`;
  }
  if (r.fase === "fin") {
    return `<section class="rcard"><p class="label">Reanimación finalizada</p>
      <p>${esc(rcpResumen(r))}</p>
      <button type="button" class="btn primary big" data-act="rcpIrAtencion">Ir a la atención y la HC</button></section>`;
  }
  return "";
}
V.paro = () => {
  const r = S.rcp;
  if (!r) {
    const eq = S.rcpEq || (S.rcpEq = equipoBase(false));
    const fam = eq.some((p) => p.id === "fam");
    return `${header("RCP guiada · adulto", { chip: false })}
    <main class="wrap rcp">
      <p class="lead">Para el líder del equipo. La app lleva el reloj, el metrónomo, los fármacos y los cambios de compresor; vos contestás lo que ves.</p>
      <section class="form"><p class="label">Equipo</p>
        ${rcpEquipoHTML(eq, true)}
        <button type="button" class="btn sm${fam ? " primary" : ""}" data-act="rcpFamiliar" aria-pressed="${fam}">${fam ? "✓ " : "+ "}Familiar o testigo que comprime</button>
        <p class="hint">Un familiar puede tomar turnos de compresiones si quiere y puede, después de una explicación breve. La vía aérea, el desfibrilador y los fármacos quedan en el equipo.</p>
      </section>
      <button type="button" class="btn primary big rgo" data-act="rcpEmpezar">Empezar RCP · arranca el reloj</button>
      <p class="hint">Fuente: ${esc(RG.fuente)}. La decisión es del médico actuante.</p>
    </main>`;
  }
  return `${header("RCP guiada · adulto", { chip: false })}
  <main class="wrap rcp">
    ${RCP_ACTIVAS.includes(r.fase) ? rcpCabecera(r) : ""}
    ${rcpFaseHTML(r)}
    ${RCP_ACTIVAS.includes(r.fase) ? `<details class="rmas"><summary>Equipo y roles</summary>${rcpEquipoHTML(r.equipo, false)}<p class="hint">Rotación cada 2 min, en cada análisis de ritmo.</p></details>` : ""}
    <p class="hint">Fuente: ${esc(RG.fuente)}. La decisión es del médico actuante.</p>
  </main>
  ${rcpBarra(r)}`;
};

function rcpHojaHsts() {
  const r = S.rcp; const h = $("#hoja");
  h.innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
    <section class="hoja-p" role="dialog" aria-modal="true" aria-labelledby="hojaT">
      <header><h2 id="hojaT">Causas reversibles · Hs y Ts</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
      <div class="hoja-b"><p class="hint">Tildá lo que ya consideraste o trataste. Queda en el registro.</p>
        <div class="rchk">${RG.hsts.map((x) => `<button type="button" data-act="rcpHst" data-v="${x.id}" aria-pressed="${r.hsts.includes(x.id)}"><span class="box"></span>${esc(x.t)}</button>`).join("")}</div></div>
    </section>`;
  h.hidden = false; document.body.classList.add("lock");
}
function rcpHojaRegistro() {
  const r = S.rcp; const h = $("#hoja");
  h.innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
    <section class="hoja-p" role="dialog" aria-modal="true" aria-labelledby="hojaT">
      <header><h2 id="hojaT">Registro de la reanimación</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
      <div class="hoja-b"><p class="hint">${esc(rcpResumen(r))}</p>
        <ol class="rlog">${r.ev.map((e) => `<li class="${esc(e.tipo)}"><b>${hhmmss(e.t)}</b><span>+${desdeInicio(r, e.t)}</span><p>${esc(e.txt)}</p></li>`).join("")}</ol></div>
    </section>`;
  h.hidden = false; document.body.classList.add("lock");
}
function rcpHojaFinalizar() {
  const h = $("#hoja");
  h.innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
    <section class="hoja-p" role="dialog" aria-modal="true" aria-labelledby="hojaT">
      <header><h2 id="hojaT">Suspender la reanimación</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
      <div class="hoja-b"><p>${esc(RG.finalizar.txt)}</p>
        <p class="label">Motivo</p>
        <div class="rchk">${RG.finalizar.motivos.map((m) => `<button type="button" data-act="rcpFinMotivo" data-v="${esc(m)}"><span class="box"></span>${esc(m)}</button>`).join("")}</div>
        <p class="hint">Se registra la hora: ${rHora(Date.now())}.</p></div>
    </section>`;
  h.hidden = false; document.body.classList.add("lock");
}

/* ------------------------------------------------------------ acciones (las llama app_eventos.js) */
const RCP_ACT = {
  rcpFamiliar() { const con = !(S.rcpEq || []).some((p) => p.id === "fam"); S.rcpEq = equipoBase(con); render(true); },
  rcpComprime(b) { const p = S.rcpEq[Number(b.dataset.i)]; p.comprime = !p.comprime; if (!S.rcpEq.some((x) => x.comprime)) p.comprime = true; render(true); },
  rcpEmpezar() {
    S.caseId = S.caseId || "A" + Date.now().toString(36).toUpperCase(); S.inicio = S.inicio || Date.now();
    if (!S.motivo) { S.motivo = "general"; S.texto = S.texto || "Paro cardiorrespiratorio"; }
    S.codigo = S.codigo || "rojo"; S.hc.rcp = true;
    S.rcp = rcpNuevo(S.rcpEq || equipoBase(false));
    rcpLog(S.rcp, `Inicio de RCP · comprime ${compresorActual(S.rcp).n}`, "ini");
    metIniciar(); rcpReloj(); rcpCambio();
  },
  rcpIni(b) { const i = Number(b.dataset.i); rcpPaso(S.rcp.ini.includes(i) ? null : RG.inicio[i], (r) => { r.ini = r.ini.includes(i) ? r.ini.filter((x) => x !== i) : [...r.ini, i]; }); },
  rcpAnalizar() { rcpPaso(null, (r) => irAnalisis(r, r.fase === "inicio" ? "Monitor conectado: análisis de ritmo" : "Análisis de ritmo (antes de los 2 min)")); },
  rcpRitmo(b) { const R = RG.ritmos.find((x) => x.id === b.dataset.v); rcpPaso(`Ritmo: ${R.t}`, (r) => elegirRitmo(r, R.id), "ritmo"); },
  rcpPulso(b) {
    if (b.dataset.v === "si") rcpPaso("RCE: ritmo organizado con pulso", (r) => { r.fase = "rce"; r.pulsoQ = false; }, "rce");
    else rcpPaso("Ritmo organizado sin pulso: AESP", (r) => { r.pulsoQ = false; r.rama = "nodesf"; r.ritmo = "aesp"; nuevoCiclo(r); }, "ritmo");
  },
  rcpDescarga() { rcpPaso(`Descarga ${S.rcp.descargas + 1}`, (r) => { r.descargas += 1; nuevoCiclo(r); }, "desc"); },
  rcpSinDescarga() { rcpPaso("Descarga no realizada", (r) => nuevoCiclo(r)); },
  rcpAdr() { rcpPaso(`Adrenalina 1 mg IV/IO (dosis ${S.rcp.adr.length + 1})`, (r) => r.adr.push(Date.now()), "farm"); },
  rcpAnti(b) {
    const k = S.rcp.anti.length + 1, f = b.dataset.v, F = RG.farmacos[(f === "lidocaina" ? "lidocaina" : "amiodarona") + k];
    const dosis = f === "lidocaina" ? lidoTxt(F) : F.dosis;
    rcpPaso(`${F.n} ${dosis} (dosis ${k})`, (r) => r.anti.push({ f, n: F.n, dosis: f === "lidocaina" ? F.dosis : F.dosis, t: Date.now() }), "farm");
  },
  rcpAcceso(b) { rcpPaso(`Acceso ${b.dataset.v.toUpperCase()} colocado`, (r) => { r.acceso = b.dataset.v; }); },
  rcpVia(b) { const v = RG.viaAerea.tipos.find((x) => x.id === b.dataset.v); rcpPaso(`Vía aérea avanzada: ${v.t} · ventilar 1 cada 6 s sin pausar compresiones`, (r) => { r.via = v.id; }, "via"); MET.n = 0; MET.ultVent = metAhora(); },
  rcpEtco2() {
    const el = $("#rcpEtco2"); const v = Number(el && el.value);
    if (!el || !el.value || !(v >= 0 && v <= 100)) { toast("Escribí el EtCO₂ en mmHg"); return; }
    rcpPaso(`EtCO₂ ${v} mmHg`, (r) => r.etco2.push({ v, t: Date.now() }));
  },
  rcpHsts() { rcpHojaHsts(); },
  rcpHst(b) {
    const id = b.dataset.v, x = RG.hsts.find((h) => h.id === id), r = S.rcp;
    const tenia = r.hsts.includes(id);
    rcpPaso(tenia ? null : `Causa considerada: ${x.t}`, (q) => { q.hsts = tenia ? q.hsts.filter((h) => h !== id) : [...q.hsts, id]; });
    b.setAttribute("aria-pressed", String(!tenia));
  },
  rcpPP(b) { const id = b.dataset.v, x = RG.posparo.find((h) => h.id === id), tenia = S.rcp.pp.includes(id); rcpPaso(tenia ? null : `Posparo: ${x.t}`, (r) => { r.pp = tenia ? r.pp.filter((h) => h !== id) : [...r.pp, id]; }); },
  rcpReparo() { rcpPaso("Nuevo paro", (r) => { irAnalisis(r); r.fin = null; }, "ritmo"); metIniciar(); rcpReloj(); },
  rcpFinalizar() { rcpHojaFinalizar(); },
  rcpFinMotivo(b) { cerrarHoja(); rcpPaso(`Se suspende la reanimación: ${b.dataset.v}`, (r) => { r.fase = "fin"; r.fin = { tipo: "suspendida", t: Date.now(), motivo: b.dataset.v }; }, "fin"); },
  rcpIrAtencion() {
    const r = S.rcp;
    if (r.fase === "rce" && !r.fin) { r.fin = { tipo: "rce", t: Date.now() }; rcpLog(r, "Pasa a atención posparo y traslado"); }
    guardarCaso(); go("triage");
  },
  rcpRegistro() { rcpHojaRegistro(); },
  rcpDeshacer() {
    const r = S.rcp; if (!r || !r.hist.length) return;
    const prevEstado = JSON.parse(r.hist.pop());
    S.rcp = Object.assign(prevEstado, { hist: r.hist });
    toast("Se deshizo el último paso"); rcpReloj(); rcpCambio();
  },
  rcpSonido() {
    if (!MET.sonando) { metIniciar(); rcpReloj(); }
    else MET.mudo = !MET.mudo;
    render(true);
  },
  rcpVolver() { go("paro"); }
};
