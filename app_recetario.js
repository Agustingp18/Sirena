/* =========================================================================
   Sirena — app_recetario.js
   Recetario: esquema por diagnóstico, bloqueos, dosis por peso, renglones, órdenes y hoja para copiar.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ recetario (2.9): modelo de receta para copiar a mano */
const RX = window.RECETARIO || { F: {}, ESQ: {}, ORDENES: [], FUENTES: {} };
function esquema(dx) {
  let e = dx && RX.ESQ[dx.id];
  if (e && e.ref) e = Object.assign({}, RX.ESQ[e.ref], { titulo: e.titulo || RX.ESQ[e.ref].titulo, cie10: e.cie10 || RX.ESQ[e.ref].cie10 });
  return e || null;
}
function varianteRx(e, dx) { return e.variantes ? e.variantes.find((v) => v.id === S.rxVar[dx.id]) || e.variantes[0] : null; }
const genRx = (f) => (RX.F[f] || {}).g || f;
const zonaRx = (t) => rxTxt(t);
/* Motivo por el que un renglón no se puede indicar a este paciente ("" si se puede) */
function rxBloqueo(it) {
  const fa = RX.F[it.f] || {}, nino = esNino(), edad = num(S.hc.edad);
  if (it.soloAdulto && nino) return "es para adultos";
  if (it.soloNino && !nino) return "es para niños";
  if (nino && !it.kg && !it.indKg) return "no tiene dosis pediátrica cargada";
  if (fa.edadMin && edad !== null && edad < fa.edadMin) return "no está indicado a esta edad";
  const t = S.g.a_alerg === "Sí" ? norm(S.g.a_alerg_t || "") : "";
  if (t && (fa.al || []).some((k) => t.includes(k))) return `alergia declarada (${S.g.a_alerg_t})`;
  if (S.pac.emb && fa.emb === "no") return "está contraindicado en el embarazo";
  const gs = gruposHab();
  if (fa.aine && (gs.has("acoag") || gs.has("antiag") || acoagSN())) return "está anticoagulado o antiagregado";
  if (it.f === "metoclopramida" && gs.has("parkinson")) return "toma antiparkinsonianos";
  return "";
}
/* Dosis por peso redondeada para medir con jeringa */
function dosisRxNino(it) {
  const k = it.kg, kg = kgPac(), edad = num(S.hc.edad);
  if (!k) return null;
  if (k.fijo) return { ind: k.fijo, pres: null, cant: it.cant };
  if (!kg) return { falta: true };
  let mg = k.bandas && !(edad !== null && edad < 1) ? k.bandas.find(([lim]) => kg <= lim)[1] : Math.min((k.mgkg || 3) * kg, k.max || Infinity);
  let p = k.pres.find((x) => mg / x.c >= 2 && mg / x.c <= 15) || k.pres[0];
  let ml = mg / p.c; ml = ml >= 2 ? Math.round(ml * 2) / 2 : Math.round(ml * 10) / 10;
  const mgR = Math.round(ml * p.c * 10) / 10;
  const frec = k.frec || (k.tomas === 1 ? "una vez por día" : `cada ${24 / k.tomas} h`);
  const dias = k.dias ? ` durante ${k.diasTxt || k.dias + " días"}` : "";
  let cant = k.cant || "1 frasco";
  if (k.dias && p.frascos) {
    const total = ml * k.tomas * k.dias, big = Math.max(...p.frascos), uno = p.frascos.find((v) => v >= total);
    cant = uno ? `1 frasco de ${uno} ml` : `${Math.ceil(total / big)} frascos de ${big} ml`;
  }
  return { ind: `Dar ${fmt(ml)} ml (${fmt(mgR)} ${k.unidad || "mg"}) ${frec}${dias}${k.comida ? ", " + k.comida : ""}.`, pres: p, cant };
}
/* Renglón final: elige la primera opción que se pueda indicar y arma el texto */
function lineaRx(it, key) {
  const ops = [it, ...(it.alt || [])];
  const elegido = ops.find((o) => !rxBloqueo(o));
  const motivoCambio = elegido && elegido !== it ? `${genRx(it.f)} ${rxBloqueo(it)}` : "";
  if (!elegido) return { key, bloq: `${genRx(it.f)}: ${rxBloqueo(it)}`, it };
  const o = elegido, nino = esNino();
  const L = { key, it: o, gen: genRx(o.f), cambio: motivoCambio, opc: !!it.opc, cuando: it.cuando || "", fuente: (nino && o.kg && o.kg.fuente) || o.fuente || "" };
  if (o.siToma) { const gs = gruposHab(), ya = o.siToma.filter((g) => gs.has(g)); if (ya.length) L.yaToma = ya.map((g) => grupoMH(g).n).join(", "); }
  if (nino && o.kg) {
    const d = dosisRxNino(o);
    if (d.falta) { L.falta = true; L.renglon = `${L.gen} suspensión`; L.cant = ""; L.ind = "Cargá el peso para calcular la dosis."; }
    else { L.renglon = `${L.gen} ${d.pres ? d.pres.t : o.pres}`; L.cant = d.cant || o.cant; L.ind = d.ind; L.marca = (d.pres && d.pres.marca) || (d.pres ? "" : o.marca) || ""; }
  } else {
    L.renglon = `${L.gen} ${o.pres}`;
    L.cant = typeof o.cant === "string" ? o.cant : o.cant ? `N° ${o.cant.u * o.cant.t * o.cant.d}` : "";
    L.ind = o.indKg && nino && kgPac() ? o.indKg(kgPac()) : o.ind;
    L.marca = o.marca || "";
  }
  if (S.rxEdit[key] != null && S.rxEdit[key] !== "") L.ind = S.rxEdit[key];
  L.incluida = S.rxSel[key] != null ? S.rxSel[key] : !it.opc;
  const fa = RX.F[o.f] || {};
  L.avisos = [];
  if (S.pac.emb && fa.emb === "prec") L.avisos.push("Embarazo: evaluar riesgo y beneficio.");
  L.avisos.push(...MH.INTER.filter((x) => x.rx && x.rx.test(L.renglon) && x.grupos.some((g) => gruposHab().has(g))).map((x) => x.txt));
  return L;
}
function lineasRx(dx) {
  const e = esquema(dx); if (!e) return [];
  const v = varianteRx(e, dx), items = v ? v.items : e.items, pre = `${dx.id}:${v ? v.id : "-"}:`;
  return items.map((it, i) => lineaRx(it, pre + i));
}
function ordenesRx(dx) {
  const e = esquema(dx); if (!e) return [];
  const v = varianteRx(e, dx);
  const base = [...(e.ordenes || []), ...((v && v.ordenes) || [])].map((o, i) => { const key = `${dx.id}:o${i}`; return { key, t: zonaRx(o.t), incluida: S.rxSel[key] != null ? S.rxSel[key] : !o.opc }; });
  return [...base, ...S.rxOrd.map((t, i) => ({ key: "u" + i, t: zonaRx(t), incluida: true, propia: true, i }))];
}
/* El código es el del diagnóstico elegido (el mismo de la historia); el nombre, el corto del esquema */
function dxRx(dx) { const e = esquema(dx), v = e && varianteRx(e, dx); return v ? `${v.label} (${v.cie10})` : e ? `${e.titulo} (${dx.cie10 || e.cie10})` : dx.nombre; }
function extrasRx(dx) { const e = esquema(dx), v = e && varianteRx(e, dx); return [...((e && e.extra) || []), ...((v && v.extra) || [])]; }
function rpIncluidas(dx) {
  const l = lineasRx(dx).filter((x) => !x.bloq && !x.yaToma && !x.falta && x.incluida);
  return [...l, ...S.rxLibre.map((x) => ({ renglon: x.n, cant: "", ind: x.ind, gen: x.n, libre: true }))];
}
/* Texto para la historia clínica */
function rxHC(dx) {
  return rpIncluidas(dx).map((x) => `Rp/ ${x.renglon}${x.cant ? " " + x.cant : ""}: ${x.ind}`);
}
function ordenesHC(dx) { return ordenesRx(dx).filter((o) => o.incluida).map((o) => `Orden: ${o.t}`); }
const fuenteRx = (k) => (k ? k.split(" · ").map((x) => RX.FUENTES[x] || MH.FUENTES[x] || x).join(" · ") : "");

function recetarioHTML(dx) {
  const e = esquema(dx), v = varianteRx(e, dx), L = lineasRx(dx), O = ordenesRx(dx);
  const gens = Object.values(RX.F).map((f) => `<option value="${esc(f.g)}">`).join("");
  return `<div class="recet"><h3>Modelo de receta</h3>
      <p class="hint">Para copiar a mano. Genérico con forma, concentración y cantidad; la marca es solo sugerencia. La indicación se puede corregir.</p>
      ${e.variantes ? `<div class="seg" role="group" aria-label="Tipo de cuadro">${e.variantes.map((x) => `<button type="button" data-act="rxVar" data-dx="${dx.id}" data-val="${x.id}" aria-pressed="${x === v}">${esc(x.label)}</button>`).join("")}</div>` : ""}
      <p class="rxdx">Dx: ${esc(dxRx(dx))}</p>
      ${esNino() && !kgPac() && L.some((x) => x.falta) ? `<div class="alert warn"><p class="k">Cargá el peso</p><p>Las dosis y los ml se calculan con el peso.</p><div class="pacdatos"><label class="vf"><span>Peso</span><input data-pac="kg" data-rd="1" type="text" inputmode="decimal" autocomplete="off" placeholder="kg" value="${esc(S.pac.kg)}" aria-label="Peso en kg"></label></div></div>` : ""}
      ${L.map((x) => x.bloq ? `<div class="rx off rxl"><b>${esc(genRx(x.it.f))}</b><span class="note">No se puede indicar: ${esc(x.bloq)}. Agregá otro abajo.</span></div>`
        : x.yaToma ? `<div class="rx rxl"><b>${esc(x.gen)}</b><span class="note">Ya toma ${esc(x.yaToma)}: indicar que lo retome en lugar de sumar ${esc(x.gen.toLowerCase())} (ver Medicación habitual).</span></div>`
        : `<div class="rx rxl${x.opc ? " cond" : ""}"><label class="given"><input type="checkbox" data-act="rxSel" data-key="${esc(x.key)}" ${x.incluida ? "checked" : ""}><span class="box" aria-hidden="true"></span><b>Rp/ ${esc(x.renglon)}</b></label>${x.cant ? `<span class="rxc">${esc(x.cant)}</span>` : ""}${x.marca ? `<span class="note">Sugerida: ${esc(x.marca)}</span>` : ""}${x.cuando ? `<em class="condt">${esc(x.cuando)}</em>` : ""}${x.cambio ? `<span class="embn prec">Se cambió: ${esc(x.cambio)}.</span>` : ""}${x.avisos.map((t) => `<span class="embn prec">${esc(t)}</span>`).join("")}<textarea class="rxind" data-rxedit="${esc(x.key)}" rows="3" aria-label="Indicación">${esc(x.ind)}</textarea>${x.fuente ? `<small class="fte">${esc(fuenteRx(x.fuente))}</small>` : ""}</div>`).join("")}
      ${S.rxLibre.map((x, i) => `<div class="rx rxl"><b>Rp/ ${esc(x.n)}</b><span>${esc(x.ind)}</span><button type="button" class="btn sm ghost" data-act="rxLibreDel" data-i="${i}">Quitar</button></div>`).join("")}
      <div class="otroF"><input id="rxLN" list="dlRx" autocomplete="off" placeholder="Otro fármaco: genérico, forma y concentración" aria-label="Otro fármaco para la receta"><input id="rxLI" autocomplete="off" placeholder="Indicación: 1 comprimido cada 8 h por 5 días" aria-label="Indicación"><button type="button" class="btn sm" data-act="rxLibreAdd">Agregar a la receta</button></div>
      <datalist id="dlRx">${gens}</datalist>
      <h3>Órdenes</h3>
      ${O.map((o) => `<div class="rx rxl"><label class="given">${o.propia ? "" : `<input type="checkbox" data-act="rxSel" data-key="${esc(o.key)}" ${o.incluida ? "checked" : ""}><span class="box" aria-hidden="true"></span>`}<b>${esc(o.t)}</b></label>${o.propia ? `<button type="button" class="btn sm ghost" data-act="rxOrdDel" data-i="${o.i}">Quitar</button>` : ""}</div>`).join("") || `<p class="hint">Sin órdenes sugeridas para este cuadro.</p>`}
      <div class="otroF"><input id="rxON" list="dlOrd" autocomplete="off" placeholder="Agregar orden: radiografía, laboratorio…" aria-label="Agregar orden"><button type="button" class="btn sm" data-act="rxOrdAdd">Agregar orden</button></div>
      <datalist id="dlOrd">${RX.ORDENES.map((t) => `<option value="${esc(zonaRx(t))}">`).join("")}</datalist>
      <div class="row-btns"><button type="button" class="btn primary" data-act="rxVer">Ver receta para copiar</button></div>
    </div>`;
}
/* Hoja grande, tipo papel, para copiar a mano */
function abrirHojaRx() {
  const dx = dxActual(); if (!dx) return;
  const rp = rpIncluidas(dx), O = ordenesRx(dx).filter((o) => o.incluida), ex = extrasRx(dx), hoy = new Date();
  const f = `${String(hoy.getDate()).padStart(2, "0")}/${String(hoy.getMonth() + 1).padStart(2, "0")}/${hoy.getFullYear()}`;
  const el = document.createElement("div");
  el.className = "rxhoja"; el.id = "rxHoja"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Receta para copiar");
  el.innerHTML = `<div class="papel">
      <div class="ph"><span>A mano: nombre, DNI, obra social, firma y sello</span><button type="button" class="btn sm" data-act="rxCerrar">Cerrar</button></div>
      <p class="pf">Fecha: ${f}</p>
      ${rp.length ? `<ol class="prp">${rp.map((x) => `<li><b>Rp/ ${esc(x.renglon)}</b>${x.cant ? ` <span>${esc(x.cant)}</span>` : ""}${x.marca ? `<small>(${esc(x.marca.split(",")[0])})</small>` : ""}</li>`).join("")}</ol>` : `<p>Sin medicación.</p>`}
      <p class="pdx">Dx: ${esc(dxRx(dx))}</p>
      ${rp.length || ex.length ? `<h4>Indicaciones</h4><ol class="pin">${rp.map((x) => `<li><b>${esc(x.gen)}:</b> ${esc(x.ind)}</li>`).join("")}${ex.map((t) => `<li>${esc(zonaRx(t))}</li>`).join("")}</ol>` : ""}
      ${dx.alarma && dx.alarma.length ? `<h4>Consultar de inmediato si</h4><ul class="pin">${dx.alarma.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}
      ${O.length ? `<h4>Orden</h4><ul class="pin">${O.map((o) => `<li>${esc(o.t)}</li>`).join("")}</ul><p class="pdx">Dx: ${esc(dxRx(dx))}</p>` : ""}
    </div>`;
  document.body.appendChild(el);
  const b = el.querySelector("button"); if (b) b.focus();
}
const TIPO_AJ = { suspender: "Suspender hasta el control", retomar: "Retomar", advertir: "Advertir" };
function ajustesHTML() {
  if (esNino()) return "";
  const aj = ajustesMed();
  if (!aj.length) return MH.MOTIVOS.includes(S.motivo) && !gruposHab().size
    ? `<div><h3>Medicación habitual</h3><p class="hint">No está cargada. Si toma algo, marcalo en el interrogatorio (SAMPLE, letra M) para ver si conviene ajustarlo hasta que lo vea su médico.</p></div>` : "";
  return `<div><h3>Medicación habitual · hasta que lo vea su médico</h3><p class="hint">Sugerencias transitorias según el motivo, sin cambiar el esquema crónico. Tildá las que indicás: pasan a la indicación, la historia y la planilla.</p>
      ${aj.map((a) => `<div class="rx aj ${a.tipo}"><label class="given"><input type="checkbox" data-act="ajuste" data-key="${esc(a.key)}" ${S.ajustes[a.key] ? "checked" : ""}><span class="box" aria-hidden="true"></span><span><em class="condt">${TIPO_AJ[a.tipo]}</em><br>${esc(a.txt)}</span></label><span class="note">${esc(fuenteMH(a.fuente))}</span></div>`).join("")}</div>`;
}
