/* =========================================================================
   Sirena — app_eventos.js
   Navegación, render, eventos y arranque. Va siempre último.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ navegación */
let prev = "inicio";
function go(screen) { if (location.hash !== "#" + screen) location.hash = screen; else render(); }
const TAB_DE = { inicio: "atencion", triage: "atencion", derivacion: "atencion", domicilio: "atencion", hc: "atencion", registro: "atencion", soporte: "rcp", fichas: "herramientas", herramientas: "herramientas", ficha: "herramientas", maletin: "maletin", paro: "rcp" };
let ultimaAtencion = "inicio";
function actual() {
  const h = location.hash.replace("#", "") || "inicio";
  if (!terminosOk()) return "terminos";
  if (h.startsWith("f-")) return fichaActual() ? "ficha" : "herramientas";
  if (h === "ficha") return "herramientas"; // la ficha se abre siempre por su link (#f-…)
  if (!V[h]) return "inicio";
  if (["triage", "derivacion", "domicilio", "hc"].includes(h) && !protocolo()) return "inicio";
  if (h === "derivacion" && !tildadas("rojo").length) return "triage";
  return h;
}
function render(keepScroll) {
  const s = actual();
  const y = window.scrollY;
  if (s === "domicilio" || s === "derivacion") S.flujo = s;
  document.getElementById("app").innerHTML = V[s]();
  if (TAB_DE[s] === "atencion") ultimaAtencion = s === "inicio" ? "inicio" : (location.hash.replace("#", "") || "inicio");
  $$(".tabs button").forEach((b) => b.setAttribute("aria-current", b.dataset.tab === TAB_DE[s] ? "page" : "false"));
  document.body.classList.toggle("conbarra", !!document.querySelector("#app .bar"));
  if (["inicio", "triage", "derivacion", "domicilio"].includes(s)) prev = s;
  window.scrollTo(0, keepScroll ? y : 0);
  pantallaEncendida(s === "soporte" || s === "paro" || rcpActiva());
  guardarCaso();
}
function back() {
  const s = actual();
  if (s === "ficha") return go("herramientas");
  if (s === "registro") return go(prev === s ? "inicio" : prev);
  if (s === "terminos") return go("registro");
  if (s === "hc") return go(S.flujo || "triage");
  if (s === "domicilio") return go(S.override ? "derivacion" : "triage");
  if (s === "derivacion") return go("triage");
  go("inicio");
}
function nuevo() {
  if (registrarAuto(true)) toast("Atención registrada");
  borrarCaso(); S.vt = 0; estadoInicial(); go("inicio");
}

function syncPals() { if (esNino()) { if (S.hc.edad) S.pals.edad = S.hc.edad; if (S.pac.kg) S.pals.kg = S.pac.kg; } }
function abrirNota() {
  const h = $("#hoja");
  h.innerHTML = `<div class="hoja-bg" data-act="hojaX"></div>
      <section class="hoja-p" role="dialog" aria-modal="true" aria-labelledby="hojaT">
        <header><h2 id="hojaT">Anotar un problema</h2><button type="button" class="back" data-act="hojaX" aria-label="Cerrar">×</button></header>
        <div class="hoja-b">
          <p class="hint">Qué falló, qué faltó o qué te hizo perder tiempo. Se guarda con la pantalla y la hora, sin datos del paciente. Si se escapa un DNI, teléfono o correo, se borra antes de enviar.</p>
          <textarea id="notaTxt" class="hc" rows="4" placeholder="Ej. faltó el motivo dolor de oído en niños"></textarea>
          <button type="button" class="btn primary" data-act="notaOk">Guardar nota</button>
        </div>
      </section>`;
  h.hidden = false; document.body.classList.add("lock");
  setTimeout(() => { const t = $("#notaTxt"); if (t) t.focus(); }, 50);
}
function avisoVersion(v) {
  if (document.getElementById("upd")) return;
  const d = document.createElement("div");
  d.id = "upd"; d.setAttribute("role", "status");
  d.innerHTML = `<span>Hay una versión nueva de Sirena (${esc(v)})</span><button type="button" class="btn sm primary" data-act="recargar">Actualizar</button>`;
  document.body.appendChild(d);
}
function chequearVersion() {
  if (!/^https?:/.test(location.protocol) || !navigator.onLine) return;
  fetch("version.json?t=" + Date.now(), { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
    if (j && j.version && j.version !== META.version) avisoVersion(j.version);
  }).catch(() => {});
}

/* Reemplaza el contenido solo si cambió: así un toque en curso no pierde su botón. */
function setHTML(el, html) {
  if (!el) return;
  const t = document.createElement("div"); t.innerHTML = html;
  if (t.innerHTML !== el.innerHTML) el.innerHTML = html;
}
/* Las flechas dependen de las banderas: se actualizan sin redibujar si no cambiaron */
function refrescarFases() {
  const fw = $(".fasesW"); if (!fw) return;
  const t = document.createElement("div"); t.innerHTML = fasesHTML();
  const n = t.firstElementChild; if (!n) return;
  const sinReloj = (el) => el.outerHTML.replace(/<div class="reloj[\s\S]*?<\/div>/, "");
  if (sinReloj(n) !== sinReloj(fw)) fw.replaceWith(n);
}
function refrescarTriage(sinGuia) {
  refrescarFases();
  $$("input[data-act=flag]").forEach((i) => {
    i.checked = S.banderas.has(i.dataset.id);
    const ft = i.parentElement.querySelector(".ft .autot");
    if (S.auto.has(i.dataset.id) && !ft) i.parentElement.querySelector(".ft").insertAdjacentHTML("beforeend", ` <em class="autot">automático</em>`);
    if (!S.auto.has(i.dataset.id) && ft) ft.remove();
  });
  const nav = $(".bar .wrap"); if (nav && actual() === "triage") setHTML(nav, barTriage());
  setHTML($("#xabW"), xabHTML());
  setHTML($("#ixW"), indicesHTML());
  const gw = $("#guiaW"); if (!sinGuia && gw && !gw.contains(document.activeElement)) gw.innerHTML = guiaHTML();
}
function refrescarDur() { const d = $("#horasDur"); if (d) d.textContent = horasDurTxt(); }
function refrescarHC() {
  const pv = $("#hcPrev"); if (pv) pv.innerHTML = previewHC();
  const ta = $("#hcPlano"); if (ta) ta.value = textoHC();
}

/* ------------------------------------------------------------ eventos */
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const a = b.dataset.act;
  if (a === "flag" || a === "stock" || a === "stockP" || a === "dado" || a === "tecf" || a === "embStock" || a === "escI" || a === "rxSel" || a === "extraDado" || a === "ajuste") return;
  if (RCP_ACT[a]) { RCP_ACT[a](b); return; }
  switch (a) {
    case "back": back(); break;
    case "fase": if (b.dataset.to) go(b.dataset.to); break;
    case "rxVar": S.rxVar[b.dataset.dx] = b.dataset.val; render(true); guardarCaso(); break;
    case "rxLibreAdd": {
      const n = ($("#rxLN").value || "").trim(), ind = ($("#rxLI").value || "").trim();
      if (!n) { toast("Escribí el fármaco"); $("#rxLN").focus(); break; }
      if (!ind) { toast("Escribí la indicación"); $("#rxLI").focus(); break; }
      S.rxLibre.push({ n, ind }); render(true); guardarCaso(); break;
    }
    case "rxLibreDel": S.rxLibre.splice(Number(b.dataset.i), 1); render(true); guardarCaso(); break;
    case "rxOrdAdd": { const t = ($("#rxON").value || "").trim(); if (!t) { toast("Escribí la orden"); break; } S.rxOrd.push(t); render(true); guardarCaso(); break; }
    case "rxOrdDel": S.rxOrd.splice(Number(b.dataset.i), 1); render(true); guardarCaso(); break;
    case "rxVer": abrirHojaRx(); break;
    case "rxCerrar": { const h = $("#rxHoja"); if (h) h.remove(); break; }
    case "otroAdd": {
      const n = ($("#otroN").value || "").trim(), d = ($("#otroD").value || "").trim();
      if (!n) { toast("Escribí o elegí el fármaco"); $("#otroN").focus(); break; }
      if (!d) { toast("Escribí la dosis y la vía"); $("#otroD").focus(); break; }
      const m = BASE.find((x) => norm(x.nombre) === norm(n));
      S.extra.push({ k: "x" + Date.now().toString(36), f: m ? m.id : "", n: m ? "" : n, dosis: d, dado: true });
      render(true); guardarCaso(); break;
    }
    case "extraDel": S.extra = S.extra.filter((x) => x.k !== b.dataset.k); render(true); guardarCaso(); break;
    case "go": go(b.dataset.to); break;
    case "sis": {
      const id = b.dataset.id;
      if (S.sistemas.has(id)) {
        S.sistemas.delete(id);
        const sx = window.SISTEMAS.find((x) => x.id === id);
        sx.banderas.forEach((f) => S.banderas.delete(f.id));
      } else S.sistemas.add(id);
      render(true); break;
    }
    case "ptipo": S.pac.tipo = S.pac.tipo === b.dataset.val ? "" : b.dataset.val; if (S.pac.tipo !== "nino") S.pac.kg = ""; else S.pac.emb = false; syncPals(); refrescarPaciente(); refrescarHC(); if (actual() === "triage") { aplicarVitales(); refrescarTriage(); } guardarCaso(); break;
    case "psexo": S.hc.sexo = S.hc.sexo === b.dataset.val ? "" : b.dataset.val; if (S.hc.sexo !== "F") S.pac.emb = false; refrescarPaciente(); refrescarHC(); guardarCaso(); break;
    case "pemb": S.pac.emb = !S.pac.emb; refrescarPaciente(); if (actual() === "domicilio") render(true); refrescarHC(); guardarCaso(); break;
    case "ahora": { const d = new Date(); S.horas[b.dataset.k] = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; $$(`input[data-hora="${b.dataset.k}"]`).forEach((i) => { i.value = S.horas[b.dataset.k]; }); refrescarHC(); refrescarDur(); guardarCaso(); break; }
    case "aceptarTerminos": try { localStorage.setItem(KEY_TERM, TERMINOS_V); } catch (err) { /* nada */ } go("inicio"); break;
    case "retomar": if (S.retomable) { retomarCaso(S.retomable); if (rcpActiva()) { metIniciar(); rcpReloj(); } } break;
    case "descartar": S.retomable = null; borrarCaso(); render(); break;
    case "nota": abrirNota(); break;
    case "notaOk": {
      const t = ($("#notaTxt") || {}).value || "";
      if (t.trim()) {
        const d = new Date(), p = protocolo();
        NOTAS.push([`N${Date.now().toString(36)}`, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`,
          actual(), p ? p.titulo : "", limpiarDatos(t.trim().replace(/[\t\r\n]+/g, " ")), "v" + META.version]);
        saveNotas(); toast("Nota guardada"); setTimeout(() => enviarPendientes(false), 300);
      }
      cerrarHoja(); if (actual() === "registro") render(true); break;
    }
    case "copiarNotas": copiar(tsv(NOTAS), "regPlano", "Notas copiadas"); break;
    case "vaciarNotas1": $("#vaciarN").hidden = false; break;
    case "vaciarNotas0": $("#vaciarN").hidden = true; break;
    case "vaciarNotas2": NOTAS.length = 0; saveNotas(); render(true); toast("Notas vaciadas"); break;
    case "recargar": location.reload(); break;
    case "tab": {
      const t = b.dataset.tab;
      const destino = { atencion: ultimaAtencion, rcp: rcpActiva() ? "paro" : "soporte", herramientas: "herramientas", maletin: "maletin" }[t];
      if (TAB_DE[actual()] === t && t !== "atencion" && !(t === "rcp" && rcpActiva() && actual() !== "paro")) { if (actual() === "ficha") go("herramientas"); else window.scrollTo(0, 0); }
      else go(destino);
      break;
    }
    case "tecEdad": S.tec.edad = b.dataset.val; S.tec.f.clear(); $$("[data-act=tecEdad]").forEach((x) => x.setAttribute("aria-pressed", x === b)); $("#tecOut").innerHTML = tecOut(); break;
    case "vinfo": abrirHoja(b.dataset.k); break;
    case "hojaX": cerrarHoja(); break;
    case "gsel": {
      S.gcsComp = Object.assign({}, S.gcsComp || {}, { [b.dataset.g]: Number(b.dataset.n) });
      $$(`button[data-act=gsel][data-g="${b.dataset.g}"]`).forEach((x) => x.setAttribute("aria-pressed", x === b));
      $("#gtotal").innerHTML = gcsTotalHTML(); break;
    }
    case "gusar": {
      const c = S.gcsComp; S.v.gcs = String(c.o + c.v + c.m); marcarMedicion();
      cerrarHoja();
      const box = $("input[data-v=gcs]");
      if (box) { box.value = S.v.gcs; const em = box.parentElement.querySelector(".gcomp"); if (em) em.textContent = `O${c.o} V${c.v} M${c.m}`; else box.insertAdjacentHTML("afterend", ` <em class="gcomp">O${c.o} V${c.v} M${c.m}</em>`); }
      vitalCambio(); break;
    }
    case "contar": abrirContador(b.dataset.k); break;
    case "ctdur": if (!CT.t0 || CT.fin) { CT.dur = Number(b.dataset.n); Object.assign(CT, { t0: 0, taps: [], fin: false }); $$("[data-act=ctdur]").forEach((x) => x.setAttribute("aria-pressed", x === b)); pintarContador(); } break;
    case "ctstop": ctTerminar(); break;
    case "ctreset": pararContador(); Object.assign(CT, { t0: 0, taps: [], fin: false }); pintarContador(); break;
    case "ctusar": {
      const k = CT.k; S.v[k] = b.dataset.v; marcarMedicion(); cerrarHoja();
      const inp = $(`input[data-v="${k}"]`); if (inp) inp.value = S.v[k];
      vitalCambio(); toast(`${k === "fc" ? "FC" : "FR"} ${S.v[k]} cargada`); break;
    }
    case "armsel": S.v.arm = b.dataset.val; cerrarHoja(); vitalCambio(); break;
    case "vnormales": {
      const N = normalesActuales();
      if (!N) { toast("Cargá la edad del niño para completar con sus valores normales"); break; }
      let n = 0; S.vRef = S.vRef || [];
      Object.entries(N.valores).forEach(([k, val]) => { if (!S.v[k]) { S.v[k] = val; n++; if (k !== "arm" && !S.vRef.includes(k)) S.vRef.push(k); } });
      if (S.v.tas && S.v.tad) S.v.ta = `${S.v.tas}/${S.v.tad}`;
      vitalCambio(); render(true); toast(n ? `${n} valor${n > 1 ? "es" : ""} completado${n > 1 ? "s" : ""} con normales${esNino() ? " para " + N.etiqueta : ""}` : "No había campos vacíos"); break;
    }
    case "codigo": S.codigo = S.codigo === b.dataset.c ? null : b.dataset.c; render(); break;
    case "enviar": enviarPendientes(true); break;
    case "probarEnvio": {
      const u = urlEnvio();
      if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(u)) { toast("El link tiene que ser de script.google.com"); break; }
      fetch(u + (u.includes("?") ? "&" : "?") + "ping=1&clave=" + encodeURIComponent(claveEnvio())).then((r) => r.json()).then((j) => {
        envioError = "";
        if (!j || !j.ok) toast("Respondió, pero no es el script de Sirena");
        else if (j.clave === "falta") { envioError = "el script de la planilla no tiene clave: actualizalo (ver README)"; toast("Conectado, pero el script no tiene clave"); }
        else if (j.clave === "mal") { envioError = "la clave no coincide con la del script"; toast("La clave no coincide"); }
        else toast(`Conectado a "${j.planilla || "la planilla"}"`);
        if (j && j.ok && j.clave !== "mal" && REG.length) enviarPendientes(false); else render(true); })
        .catch(() => { envioError = "no responde: revisá el link y que la implementación sea para «Cualquier persona»"; render(true); toast("No se pudo conectar"); });
      break;
    }
    case "gq": {
      const id = b.dataset.id, val = b.dataset.val;
      const it = todasPreguntas().find((x) => x.id === id) || {};
      if (it.multi) { const arr = Array.isArray(S.g[id]) ? S.g[id] : []; S.g[id] = arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]; }
      else S.g[id] = S.g[id] === val ? "" : val;
      aplicarGuia();
      const gw = $("#guiaW"); if (gw) gw.innerHTML = guiaHTML();
      refrescarTriage();
      if (it.r === "sn" && it.txt && S.g[id] === "Sí") { const d = $(`input[data-gq="${id}_t"]`); if (d) d.focus(); }
      break;
    }
    case "xab": S.xab.open = S.xab.open === b.dataset.k ? "" : b.dataset.k; { const xw = $("#xabW"); if (xw) xw.innerHTML = xabHTML(); } break;
    case "xabok": S.xab.ok = !S.xab.ok; S.xab.t = S.xab.ok ? hhmm() : ""; S.xab.open = ""; { const xw = $("#xabW"); if (xw) xw.innerHTML = xabHTML(); } break;
    case "escala": abrirEscala(b.dataset.k); break;
    case "escS": { const k = b.dataset.k; S.esc[k].v = Number(b.dataset.val); escalaCambio(k); break; }
    case "ortSint": { const k = b.dataset.k; S.esc[k].o = Object.assign({}, S.esc[k].o, { sint: !(S.esc[k].o || {}).sint }); escalaCambio(k); break; }
    case "o2": {
      S.v.o2 = !S.v.o2;
      if (actual() === "triage") { aplicarVitales(); refrescarTriage(); } else { const iw = $("#ixW"); if (iw) iw.innerHTML = indicesHTML(); }
      const eb = $("#escB"); if (eb) eb.innerHTML = escalaBody(eb.dataset.k);
      break;
    }
    case "dxp": {
      const k = b.dataset.k, todos = presuntivos();
      const sel = S.dxSel ? [...S.dxSel] : todos.slice(0, 3).map((x) => x.k);
      const i = sel.indexOf(k); if (i >= 0) sel.splice(i, 1); else sel.push(k);
      S.dxSel = todos.map((x) => x.k).filter((x) => sel.includes(x));
      $("#dxpW").innerHTML = presuntivosHTML(); refrescarHC(); break;
    }
    case "glFuera": {
      S.v.gluc = b.dataset.val; marcarMedicion();
      if (S.v.gluc === "HI") toast("HI: por encima del rango del glucómetro (habitualmente > 500–600 mg/dl)");
      if (S.v.gluc === "LO") toast("LO: por debajo del rango del glucómetro: tratar como hipoglucemia");
      if (actual() === "triage") { aplicarVitales(); render(true); } else render(true);
      break;
    }
    case "medConducta": S.medConducta = S.medConducta === b.dataset.val ? "" : b.dataset.val; render(true); break;
    case "copiarPre": copiar(preavisoTxt(), "prePlano", "Preaviso copiado"); break;
    case "gotModo": FS.got.modo = b.dataset.val; render(true); break;
    case "gotTu": FS.got.tu = b.dataset.val; render(true); break;
    case "motivo": if (S.motivo && b.dataset.id === S.motivo) { go("triage"); break; }
      S.caseId = S.caseId || "A" + Date.now().toString(36).toUpperCase(); S.inicio = S.inicio || Date.now(); S.motivo = b.dataset.id; if (protocolo() && protocolo().ped && !S.pac.tipo) S.pac.tipo = "nino"; S.sistemas.clear(); S.banderas.clear(); S.auto.clear(); S.off.clear(); S.autoG.clear(); S.override = false; S.dx = null; aplicarVitales(); go("triage"); break;
    case "evaluar":
      S.override = false; S.dx = null; S.dxSel = null;
      if (tildadas("rojo").length) { S.hc.paciente = ""; go("derivacion"); }
      else { S.hc.paciente = "Queda en domicilio"; S.hc.intern = ""; go("domicilio"); }
      break;
    case "override1": $("#confirm").hidden = false; $("#confirm .btn.primary").focus(); break;
    case "override0": $("#confirm").hidden = true; break;
    case "override2": S.override = true; S.dx = null; S.hc.paciente = "Queda en domicilio"; S.hc.intern = ""; go("domicilio"); break;
    case "dx": S.dx = b.dataset.id; S.dxSel = null; S.medConducta = ""; S.dados = {}; render(true); setTimeout(() => { const el = $("#b1"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 30); break;
    case "copiar": copiar(textoHC()); break;
    case "nuevo": nuevo(); break;
    case "guardarReg": if (registrarAuto(true)) toast("Registrada"); break;
    case "copiarReg": copiar(tsv(REG), "regPlano", `${REG.length} fila${REG.length > 1 ? "s" : ""} copiada${REG.length > 1 ? "s" : ""}`).then(() => { const v = $("#vaciar"); if (v) v.hidden = false; }); break;
    case "copiarEnc": copiar(COLUMNAS.join("\t"), "regPlano", "Encabezados copiados"); break;
    case "vaciar0": $("#vaciar").hidden = true; break;
    case "vaciar2": REG.length = 0; saveReg(); render(); toast("Pendientes vaciados"); break;
    case "delReg": { const i = REG.findIndex((r) => r[0] === b.dataset.id); if (i >= 0) { REG.splice(i, 1); saveReg(); } render(true); break; }
    case "hcset": S.hc[b.dataset.k] = S.hc[b.dataset.k] === b.dataset.val ? "" : b.dataset.val; render(true); break;
    case "hcbool": S.hc[b.dataset.k] = b.dataset.val === "1"; render(true); break;
    case "desc": { const d = b.dataset.val; S.hc.desc.has(d) ? S.hc.desc.delete(d) : S.hc.desc.add(d); b.setAttribute("aria-pressed", S.hc.desc.has(d)); refrescarHC(); break; }
    case "normal": { S.hc[b.dataset.k] = NORMAL[b.dataset.k]; const t = $(`textarea[data-hc="${b.dataset.k}"]`); if (t) t.value = NORMAL[b.dataset.k]; refrescarHC(); break; }
    case "delP": M.propios = M.propios.filter((d) => d.id !== b.dataset.id); saveMaletin(); render(true); break;
    case "reset1": $("#resetc").hidden = false; break;
    case "reset0": $("#resetc").hidden = true; break;
    case "reset2": M.estado = {}; M.propios = []; saveMaletin(); render(); toast("Maletín estándar restaurado"); break;
    case "tema": {
      const r = document.documentElement;
      const next = r.getAttribute("data-theme") === "light" ? "dark" : "light";
      r.setAttribute("data-theme", next);
      try { localStorage.setItem(KEY_THEME, next); } catch (err) { /* nada */ }
      render(); break;
    }
  }
});

document.addEventListener("change", (e) => {
  const t = e.target, a = t.dataset && t.dataset.act;
  if (t.dataset && t.dataset.rd) { render(true); return; }
  if (t.id === "envioUrl") { render(true); if (urlEnvio()) enviarPendientes(false); return; }
  if (a === "flag") {
    const id = t.dataset.id;
    if (t.checked) S.banderas.add(id);
    else { S.banderas.delete(id); if (S.auto.has(id)) { S.auto.delete(id); S.off.add(id); } }
    refrescarTriage();
  } else if (a === "tecf") { t.checked ? S.tec.f.add(t.dataset.id) : S.tec.f.delete(t.dataset.id); const y = window.scrollY; $("#tecOut").innerHTML = tecOut(); window.scrollTo(0, y); }
  else if (a === "embStock") { FS.embStock = t.checked; $("#embOut").innerHTML = embOut(); }
  else if (a === "dado") { S.dados[t.dataset.key] = t.checked; }
  else if (a === "ajuste") { S.ajustes[t.dataset.key] = t.checked; render(true); }
  else if (a === "rxSel") { S.rxSel[t.dataset.key] = t.checked; }
  else if (a === "extraDado") { const x = S.extra.find((y) => y.k === t.dataset.k); if (x) x.dado = t.checked; }
  else if (a === "escI") {
    const k = t.dataset.k, i = Number(t.dataset.i), sel = new Set(S.esc[k].sel || []);
    t.checked ? sel.add(i) : sel.delete(i);
    S.esc[k].sel = [...sel].sort((x, y) => x - y);
    escalaCambio(k);
  }
  else if (a === "stock") { M.estado[t.dataset.id] = t.checked; saveMaletin(); }
  else if (a === "stockP") { const d = M.propios.find((x) => x.id === t.dataset.id); if (d) d.enStock = t.checked; saveMaletin(); }
});

let tMH = null;
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.id === "q") { S.texto = t.value; $("#res").innerHTML = resultados(); }
  else if (t.dataset.v) {
    const k = t.dataset.v;
    let val = t.value;
    if (k !== "temp") val = val.replace(/[^0-9]/g, "");
    else val = val.replace(/[^0-9.,]/g, "");
    if (val !== t.value) t.value = val;
    S.v[k] = val;
    if (k === "tas" || k === "tad") S.v.ta = S.v.tas || S.v.tad ? `${S.v.tas}/${S.v.tad}` : "";
    if (k === "tas" && val.length === 3) { const d = $("input[data-v=tad]"); if (d && !d.value) d.focus(); }
    if (k === "gcs") { S.gcsComp = null; const em = t.parentElement.querySelector(".gcomp"); if (em) em.remove(); }
    marcarMedicion();
    if (S.vRef) { const kk = k === "tas" || k === "tad" ? ["tas", "tad"] : [k]; S.vRef = S.vRef.filter((x) => !kk.includes(x)); t.classList.remove("ref"); }
    t.classList.toggle("fuera", fueraDeRango(k));
    if (actual() === "triage") { aplicarVitales(); refrescarTriage(); } else if (actual() === "herramientas") { const iw = $("#ixW"); if (iw) iw.innerHTML = indicesHTML(); } else refrescarHC();
  }
  else if (t.dataset.hc) { S.hc[t.dataset.hc] = t.value; refrescarHC(); }
  else if (t.dataset.rxedit) { S.rxEdit[t.dataset.rxedit] = t.value; }
  else if (t.dataset.gq) { S.g[t.dataset.gq] = t.value; if (t.dataset.gq === "m_hab") {
    const d = $("#mhDet"); if (d) d.textContent = mhDetTxt();
    /* Las banderas se actualizan mientras escribe, no al salir del campo: al salir, el toque iría a un botón que se redibuja. */
    clearTimeout(tMH); tMH = setTimeout(() => { if (S.motivo && actual() === "triage") { aplicarGuia(); refrescarTriage(true); } }, 500);
  } }
  else if (t.dataset.dxotro) { S.dxOtro = t.value; refrescarHC(); }
  else if (t.dataset.ort) {
    const k = t.dataset.k, v = t.value.replace(/[^0-9]/g, ""); if (v !== t.value) t.value = v;
    S.esc[k].o = Object.assign({}, S.esc[k].o, { [t.dataset.ort]: v });
    if (S.motivo) { S.esc[k].usada = true; aplicarGuia(); }
    const r = evalEscala(k), box = $("#escRes"); if (box) box.innerHTML = r ? `<div class="gsum ${r.nivel}"><b>${esc(r.txt)}</b></div>` : "";
  }
  else if (t.dataset.pac) {
    if (t.dataset.pac === "edad") {
      S.hc.edad = t.value.replace(/[^0-9.,]/g, "");
      const ed = num(S.hc.edad);
      const tipo = ed === null ? S.pac.tipo : ed < 15 ? "nino" : "adulto";
      if (tipo !== S.pac.tipo) { S.pac.tipo = tipo; if (tipo === "nino") S.pac.emb = false; const pos = t.selectionStart; refrescarPaciente(); const n = $(`.pac input[data-pac="edad"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* nada */ } } }
    } else S.pac.kg = t.value.replace(/[^0-9.,]/g, "");
    syncPals();
    if (t.dataset.rd) return;
    if (actual() === "triage") { aplicarVitales(); refrescarTriage(); } else refrescarHC();
  }
  else if (t.dataset.hora) { S.horas[t.dataset.hora] = t.value; refrescarHC(); refrescarDur(); }
  else if (t.id === "sheetUrl") { try { localStorage.setItem(KEY_SHEET, t.value.trim()); } catch (err) { /* nada */ } }
  else if (t.id === "envioUrl") { try { localStorage.setItem(KEY_ENVIO, t.value.trim()); } catch (err) { /* nada */ } }
  else if (t.id === "envioClave") { try { localStorage.setItem(KEY_CLAVE, t.value.trim()); } catch (err) { /* nada */ } }
  else if (t.id === "kg" || t.id === "edad") {
    S.pals[t.id] = t.value;
    const po = $("#palsOut"); if (po) po.innerHTML = palsOut();
    const pe = $("#pedOut"); if (pe) pe.innerHTML = pedOut();
  }
  else if (t.dataset.got) { FS.got[t.dataset.got] = t.value; const o = $("#gotOut"); if (o) o.innerHTML = gotOut(); if (t.tagName === "SELECT") render(true); }
  else if (t.id === "sk") { FS.sri.kg = t.value; $("#sriOut").innerHTML = sriOut(); }
  else if (t.dataset.conc) {
    FS.sri.c[t.dataset.conc] = t.value.trim();
    try { localStorage.setItem(KEY_SRI, JSON.stringify(FS.sri.c)); } catch (err) { /* nada */ }
    const id = t.dataset.conc, pos = t.selectionStart;
    $("#sriOut").innerHTML = sriOut();
    const n = $(`input[data-conc="${id}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (err) { /* nada */ } }
  }
});

document.addEventListener("submit", (e) => {
  if (e.target.id !== "add") return;
  e.preventDefault();
  const nombre = $("#nNombre").value.trim();
  if (!nombre) return;
  M.propios.push({ id: "p" + Date.now(), nombre, presentacion: $("#nPres").value.trim(), equivale: $("#nEq").value, enStock: true });
  saveMaletin(); render(); toast(`${nombre} agregado al maletín`);
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "q") {
    const r = buscar(S.texto);
    S.caseId = S.caseId || "A" + Date.now().toString(36).toUpperCase(); S.inicio = S.inicio || Date.now();
    S.motivo = r.length ? r[0].p.id : "general";
    if (protocolo() && protocolo().ped && !S.pac.tipo) S.pac.tipo = "nino";
    S.sistemas.clear(); S.banderas.clear(); S.auto.clear(); S.off.clear(); S.override = false; S.dx = null;
    go("triage");
  }
});

window.addEventListener("hashchange", () => { cerrarHoja(); const h = document.getElementById("rxHoja"); if (h) h.remove(); render(); });
document.addEventListener("toggle", (e) => { const d = e.target; if (d.dataset && d.dataset.bl) { if (d.open) cerrados.delete(d.dataset.bl); else cerrados.add(d.dataset.bl); } }, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarHoja(); });

/* ------------------------------------------------------------ arranque */
try { const t = localStorage.getItem(KEY_THEME); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) { /* nada */ }
if (!document.querySelector(".tabs")) {
  const ic = {
    atencion: '<path d="M9 3h6v3H9z"/><path d="M8 4.5H5.5v16h13v-16H16"/><path d="M12 10v6M9 13h6"/>',
    rcp: '<path d="M12 20.5s-7.5-4.6-7.5-10.4A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.5 2.8c0 5.8-7.5 10.4-7.5 10.4z"/><path d="M4 13h3.5l1.8-3 2.6 5.5 1.8-2.5H20"/>',
    herramientas: '<path d="M14.5 6.5a3.5 3.5 0 0 0 4.6 4.6L21 13l-2 2-1.9-1.9a3.5 3.5 0 0 0-4.6-4.6"/><path d="M13 11l-8.5 8.5a1.4 1.4 0 0 1-2-2L11 9"/><path d="M4 4l3 1 1 3-1 1-3-1-1-3z"/>',
    maletin: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7"/><path d="M12 10.5v6M9 13.5h6"/>'
  };
  const nav = document.createElement("nav");
  nav.className = "tabs"; nav.setAttribute("aria-label", "Secciones");
  nav.innerHTML = `<div class="tabs-in">${[["atencion", "Atención"], ["herramientas", "Herramientas"], ["rcp", "RCP"], ["maletin", "Maletín"]].map(([k, l]) => `<button data-act="tab" data-tab="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${ic[k]}</svg><span>${l}</span></button>`).join("")}</div>`;
  document.body.appendChild(nav);
}
if (!document.getElementById("hoja")) { const h = document.createElement("div"); h.id = "hoja"; h.hidden = true; document.body.appendChild(h); }
/* Una atención sin terminar se puede retomar hasta 12 h después; pasado ese tiempo se borra del teléfono.
   La fila del registro (sin datos personales) queda igual. */
const VIDA_CASO = 12 * 3600 * 1000;
const pendiente = leerCaso();
/* Un paro en curso no espera a que alguien toque "Retomar": si la app se recargó en medio de la RCP,
   vuelve sola a la pantalla del paro con el mismo reloj (el sonido se reactiva con un toque). */
const PARO_VIVO = 3 * 3600 * 1000;
if (pendiente && pendiente.rcp && RCP_ACTIVAS.includes(pendiente.rcp.fase) && Date.now() - (pendiente.guardado || 0) < PARO_VIVO) {
  pendiente.pantalla = "paro"; retomarCaso(pendiente); rcpReloj();
} else if (pendiente && pendiente.motivo && Date.now() - (pendiente.guardado || 0) < VIDA_CASO) S.retomable = pendiente;
else if (pendiente) borrarCaso();
render();
document.addEventListener("change", guardarCaso);
document.addEventListener("input", guardarCaso);
document.addEventListener("click", guardarCaso);
chequearVersion();
window.addEventListener("online", () => { chequearVersion(); enviarPendientes(false); });
setTimeout(() => enviarPendientes(false), 1500);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") chequearVersion(); });
if ("serviceWorker" in navigator && /^https?:/.test(location.protocol) && document.querySelector('link[rel="manifest"]')) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
