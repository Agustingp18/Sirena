/* =========================================================================
   Sirena — app_vistas.js
   Pantallas (V.*): inicio, triage, derivación, domicilio, HC, registro, términos, maletín, fichas y goteo.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

/* ------------------------------------------------------------ vistas */
const V = {};

const FREC = {
  adulto: ["hipoglucemia", "hiperglucemia", "hta", "hipotension", "mareo", "sensorio", "tec_adulto", "caida", "convulsion", "agitacion", "dolor_general", "metrorragia", "calor", "torax", "disnea", "abdomen", "sincope", "trauma_miembro", "celulitis"],
  nino: ["fiebre_ped", "trauma_escuela", "trauma_miembro", "laringitis", "bronquiolitis", "conv_febril", "diarrea_ped", "convulsion", "herida"]
};
function resultados() {
  const res = buscar(S.texto).slice(0, 5);
  const escrito = S.texto.trim().length >= 3;
  const boton = (p) => `<button class="motivo" data-act="motivo" data-id="${p.id}">${esc(p.titulo)}</button>`;
  const frec = (esNino() ? FREC.nino : FREC.adulto).map((id) => P.find((p) => p.id === id)).filter(Boolean);
  let letra = "";
  const az = [...P].sort((a, b) => a.titulo.localeCompare(b.titulo, "es")).map((p) => {
    const l = norm(p.titulo).charAt(0).toUpperCase(); const h = l !== letra ? `<p class="azl">${l}</p>` : ""; letra = l; return h + boton(p);
  }).join("");
  return `${escrito ? `<div class="sugeridos">
        ${res.length ? res.map((r, i) => `<button class="sug${i === 0 ? " top" : ""}" data-act="motivo" data-id="${r.p.id}"><b>${esc(r.p.titulo)}</b><span>${r.p.ped ? "Pediátrico" : "Adulto"}${i === 0 ? " · Enter para elegir" : ""}</span></button>`).join("") : `<p class="hint" style="margin-top:8px">No encontré un motivo para "${esc(S.texto)}". Probá con otra palabra o usá el manejo general.</p>`}
        <button class="sug gen" data-act="motivo" data-id="general"><b>Manejo general por aparato</b><span>Si ninguno se parece a "${esc(S.texto)}"</span></button>
      </div>` : ""}
      <p class="label" style="margin-top:22px">${esNino() ? "Frecuentes en niños" : "Frecuentes"}</p>
      <div class="motivos">${frec.map(boton).join("")}</div>
      <details class="mas"><summary>Todos los motivos, de la A a la Z (${P.length})</summary><div class="motivos az">${az}</div></details>`;
}

V.inicio = () => {
  const tema = document.documentElement.getAttribute("data-theme") === "light" ? "☾" : "☀";
  return `${header("Sirena", { back: false, chip: false, logo: true, extra: `<button class="back" data-act="tema" aria-label="Cambiar tema claro u oscuro">${tema}</button>` })}
    <main class="wrap">
      ${S.retomable && !S.motivo ? (() => { const c = S.retomable; const pr = P.find((x) => x.id === c.motivo); const min = Math.round((Date.now() - c.guardado) / 60000);
        return `<div class="alert warn"><p class="k">Atención sin terminar</p><p>${esc(pr ? pr.titulo : c.texto || "Otro motivo")} · hace ${min < 1 ? "menos de 1 min" : min < 60 ? min + " min" : Math.round(min / 60) + " h"}</p>
        <div class="row-btns"><button class="btn sm" data-act="descartar">Descartar</button><button class="btn sm primary" data-act="retomar">Retomar</button></div></div>`; })() : ""}
      <section>
        <p class="label">Código de despacho</p>
        <div class="codes">${Object.entries(CODIGOS).map(([k, v]) => `<button class="code" data-c="${k}" data-act="codigo" aria-pressed="${S.codigo === k}">${v.label}<small>${v.sub}</small></button>`).join("")}</div>
      </section>
      ${S.codigo === "rojo" ? `<div class="alert"><p class="k" style="font-size:18px">Código rojo</p><p>Evaluación primaria XABCDE. No responde y no respira: <b>RCP</b>.</p><div class="row-btns"><button class="btn danger sm" data-act="go" data-to="soporte">Abrir RCP y soporte vital</button></div></div>` : ""}
      <section>
        <p class="label">Motivo de consulta</p>
        <div class="search"><input id="q" type="search" autocomplete="off" placeholder="Escribí el motivo como te lo pasaron" value="${esc(S.texto)}" aria-label="Escribir motivo de consulta"></div>
        <div class="pac">${pacienteHTML()}</div>
        <div id="res">${resultados()}</div>
      </section>
      <button class="reglink" data-act="go" data-to="registro"><span>Registro de atenciones</span><b class="chip ${REG.length ? "amarillo" : "none"}">${REG.length} pendiente${REG.length === 1 ? "" : "s"}</b></button>
      <p class="disclaimer">${esc(META.estado)}. ${esc(META.poblacion)} La decisión final es del médico actuante. Emergencias: ${esc(META.emergencias)}. <b>Versión ${esc(META.version)}</b></p>
    </main>`;
};

V.triage = () => {
  const p = protocolo();
  const grupo = (arr, nivel) => arr.filter((b) => b.nivel === nivel);
  const rojasP = grupo(p.banderas, "rojo"), amarP = grupo(p.banderas, "amarillo");
  return `${header(p.titulo)}
    <main class="wrap">
      ${p.general ? `<div class="alert warn"><p class="k">Manejo general · sin protocolo específico</p><p>Elegí el o los aparatos comprometidos para ver sus banderas. No reemplaza un protocolo específico: aplicá tu criterio.</p></div>
      <section><p class="label">Aparatos comprometidos</p><div class="chips">${window.SISTEMAS.map((x) => `<button data-act="sis" data-id="${x.id}" aria-pressed="${S.sistemas.has(x.id)}">${esc(x.nombre)}</button>`).join("")}</div></section>` : ""}
      <div class="horas mini">${horaHTML("llegada", "Llegada al lugar")}</div>
      <div id="xabW">${xabHTML()}</div>
      <section><p class="label">Signos vitales</p>${vitalesHTML()}<div id="ixW">${indicesHTML()}</div><p class="hint" style="margin-top:8px">${esNino() ? "Pediátrico: la FC y la FR no se marcan solas porque dependen de la edad. Tocá FC o FR para ver la tabla." : "Al cargarlos se marcan solas las banderas que correspondan. Podés destildarlas."}</p></section>
      <div id="guiaW">${guiaHTML()}</div>
      <div class="legend"><span><i class="sq rojo"></i>Roja: criterio de traslado según guía</span><span><i class="sq amarillo"></i>Amarilla: domicilio con conducta específica</span></div>
      ${rojasP.length ? `<section><p class="label">Banderas rojas · ${esc(p.corto)}</p><div class="group">${rojasP.map(flagHTML).join("")}</div></section>` : ""}
      ${amarP.length ? `<section><p class="label">Banderas amarillas · ${esc(p.corto)}</p><div class="group">${amarP.map(flagHTML).join("")}</div></section>` : ""}
      <section><p class="label">Contexto</p><div class="group">${flagHTML(U.find((u) => u.id === "u_red"))}</div></section>
      <p class="hint">Las respuestas y las escalas marcan solas las banderas (dicen "automático"). Fuentes: ${p.fuentes.join(" · ")} · PHTLS (XABCDE, SAMPLE, OPQRST)</p>
      ${revisionHTML()}
    </main>
    ${bar(barTriage())}`;
};

function preavisoTxt() {
  const p = protocolo(), v = S.v;
  const edad = S.hc.edad ? `${S.hc.edad} años` : esNino() ? "niño" : "adulto";
  const sx = S.hc.sexo === "F" ? ", mujer" : S.hc.sexo === "M" ? ", varón" : "";
  const ini = S.g.s_inicio || S.g.tc_hora || S.g.te_hora || "s/d";
  const mec = respuestas(itemsLetra("E")).join("; ");
  const hall = [...tildadas("rojo").map((b) => b.texto), escalasTxt()].filter(Boolean).join("; ");
  return [
    `A (edad): ${edad}${sx}${S.pac.emb ? ", embarazada" : ""}.`,
    `T (tiempo): inicio ${ini}; llegada del móvil ${S.horas.llegada || "s/d"}.`,
    `M (motivo/mecanismo): ${p.titulo}${S.texto && norm(S.texto) !== norm(p.titulo) ? ` (${S.texto})` : ""}${mec ? ". " + mec : ""}.`,
    `I (hallazgos): ${hall || "s/d"}.`,
    `S (signos vitales): TA ${v.ta || "s/d"}, FC ${v.fc || "s/d"}, FR ${v.fr || "s/d"}, SatO₂ ${v.sat ? v.sat + " %" : "s/d"}${v.o2 ? " con O₂" : ""}, Glasgow ${v.gcs || "s/d"}, glucemia ${v.gluc || "s/d"}.`,
    `T (tratamiento): ${S.hc.obs || "según lo realizado"}. Llegada estimada: ___ min.`
  ].join("\n");
}

V.derivacion = () => {
  const p = protocolo();
  const rojas = tildadas("rojo"), amar = tildadas("amarillo");
  return `${header(p.titulo)}
    <main class="wrap">
      <div class="alert" role="alert"><p class="k">CRITERIO DE DERIVACIÓN — TRASLADO INMEDIATO</p><p>Según guía, ${rojas.length === 1 ? "esta bandera indica" : "estas banderas indican"} traslado.</p></div>
      <section><p class="label">Qué indica la guía</p>${conductaList(rojas)}</section>
      ${amar.length ? `<section><p class="label">Además, precauciones</p>${conductaList(amar)}</section>` : ""}
      <section><p class="label">Soporte vital para el traslado</p><ul class="list">${p.soporte.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>
      <section><p class="label">Horarios del traslado</p>${horasHTML(["salida", "destino"])}</section>
      <section><p class="label">Preaviso al hospital · ATMIST</p><pre class="preaviso">${esc(preavisoTxt())}</pre>
        <div class="row-btns"><button class="btn sm" data-act="copiarPre">Copiar preaviso</button></div>
        <textarea id="prePlano" class="hc" hidden aria-label="Preaviso"></textarea></section>
      <div class="row-btns"><button class="btn sm" data-act="go" data-to="soporte">RCP · Soporte vital</button></div>
      <section>
        <p class="label">Decisión médica</p>
        <p class="hint">Si según tu evaluación el paciente puede manejarse en domicilio, podés continuar. Queda registrado en la historia clínica.</p>
        <div class="row-btns" style="margin-top:10px"><button class="btn ghost" data-act="override1">Seguir de todos modos</button></div>
        <div id="confirm" hidden style="margin-top:10px"><div class="alert warn"><p class="k">¿Confirmás manejo domiciliario?</p><p>Se registra como decisión médica pese a criterio de traslado.</p>
          <div class="row-btns"><button class="btn sm" data-act="override0">Cancelar</button><button class="btn sm primary" data-act="override2">Confirmo</button></div></div></div>
      </section>
    </main>
    ${bar(`<button class="btn" data-act="nuevo">Nueva HC</button><button class="btn primary" data-act="go" data-to="hc">Historia clínica</button>`)}`;
};

V.domicilio = () => {
  const p = protocolo();
  const dx = dxActual();
  const amar = tildadas("amarillo");
  let html = `${header(p.titulo)}<main class="wrap">`;
  if (S.override) html += `<div class="alert warn"><p class="k">Domicilio pese a criterio de traslado</p><p>Decisión médica. Reforzar pautas de alarma y asegurar reevaluación.</p></div>`;
  else if (amar.length) html += `<div class="alert warn"><p class="k">Domicilio con precauciones</p><p>Cumplir la conducta de cada bandera amarilla.</p></div>${conductaList(amar)}`;
  else html += `<div class="alert ok"><p class="k">Sin banderas</p><p>Resolución domiciliaria habilitada.</p></div>`;

  html += `<section><p class="label">Diagnóstico presuntivo</p>`;
  html += p.diagnosticos.length
    ? `<div class="dx">${p.diagnosticos.map((d) => `<button data-act="dx" data-id="${d.id}" aria-pressed="${S.dx === d.id}"><b>${esc(d.nombre)}</b><span>${esc(d.criterio)}</span></button>`).join("")}</div>`
    : `<p class="hint">No hay diagnósticos cargados para este motivo. Registrá la conducta en la historia clínica.</p>`;
  html += `</section>`;

  if (dx) {
    const meds = medicacion(dx);
    const filas = dx.tratamiento.map(resolver);
    const cuenta = { ok: 0, alt: 0, no: 0 };
    filas.forEach((r) => cuenta[r.estado]++);
    const mc = S.medConducta;
    html += `<article class="block" id="b1"><h2><span class="n">1</span>Medicación</h2><div class="body">
        <div class="seg conmed" role="group" aria-label="Conducta con la medicación">${Object.entries(CONDUCTA_MED).map(([k, t]) => `<button type="button" data-act="medConducta" data-val="${k}" aria-pressed="${mc === k}">${t}</button>`).join("")}</div>
        ${!mc ? `<p class="hint">Elegí la conducta. Nada queda registrado como administrado hasta que lo tildes.</p>` : ""}
        ${mc === "vo" ? `<div class="alert ok"><p>El paciente se autoadministra lo indicado en la receta (bloque 2). En la historia clínica queda: "No se administra medicación parenteral. Indicación por boca".</p></div>` : ""}
        ${mc === "no" ? `<div class="alert ok"><p>En la historia clínica queda: "Conducta sin medicación". Siguen valiendo las indicaciones y las pautas de alarma.</p></div>` : ""}
        ${mc !== "adm" ? "" : `
        ${esPed() && !kgPac() ? `<div class="alert warn"><p class="k">Cargá el peso</p><p>Las dosis se calculan con el peso del niño.</p><div class="pacdatos"><label class="vf"><span>Peso</span><input data-pac="kg" data-rd="1" type="text" inputmode="decimal" autocomplete="off" placeholder="kg" value="${esc(S.pac.kg)}" aria-label="Peso en kg"></label></div></div>` : ""}
        ${esPed() && kgPac() ? `<p class="hint">Dosis calculadas para ${esc(S.pac.kg)} kg. Verificá la concentración del envase.</p>` : ""}
        ${esNino() && !esPed() ? `<div class="alert warn"><p class="k">Paciente pediátrico</p><p>Las dosis de este protocolo son de adulto. Calculá por peso en la ficha de medicación pediátrica${S.pac.kg ? ` (${esc(S.pac.kg)} kg cargados)` : ""}.</p><div class="row-btns"><button class="btn sm primary" data-act="go" data-to="f-ped">Abrir medicación pediátrica</button></div></div>` : `<p class="hint">Tildado = administrado (pasa a la historia clínica). Los marcados "según cuadro" solo si corresponde.</p>
        ${S.pac.emb ? `<div class="alert warn"><p><b>Embarazada:</b> cada fármaco indica si se puede usar. Los contraindicados quedan sin tildar.</p></div>` : ""}
        ${meds.length ? meds.map((r) => r.alergia ? `<div class="rx off"><b>${esc(nombreFarmaco(r.f))}</b><span class="note">Alergia declarada (${esc(S.g.a_alerg_t || "")}): no administrar.</span></div>` : r.contra ? `<div class="rx off"><b>${esc(nombreFarmaco(r.f))}</b><span class="note">${esc(r.inter.filter((x) => x.nivel === "no").map((x) => x.txt).join(" "))} No administrar.</span></div>` : r.bloq ? `<div class="rx off"><b>${esc(nombreFarmaco(r.f))}</b><span class="note">No indicado a esta edad. ${esc(r.edadTxt || "")}.</span></div>` : `<div class="rx${r.cond ? " cond" : ""}"><label class="given"><input type="checkbox" data-act="dado" data-key="${r.key}" ${dado(r) ? "checked" : ""}><span class="box" aria-hidden="true"></span><b>${esc(nombreFarmaco(r.f))}</b>${r.cond ? `<em class="condt">según cuadro</em>` : ""}</label><span class="pres">${esc(presentacion(r.f))}</span><span>${esc(r.dosis)}</span>${r.estado === "alt" ? `<span class="note">Sustituye a ${esc(nombreFarmaco(r.original))} (sin stock).</span>` : ""}${r.nota ? `<span class="note">${esc(r.nota)}</span>` : ""}${r.inter.map((x) => `<span class="embn prec">${esc(x.txt)}</span>`).join("")}${embInfo(r.f) ? `<span class="embn ${embInfo(r.f)[0]}">Embarazo: ${esc(embInfo(r.f)[1])}</span>` : ""}</div>`).join("")
          : `<p class="hint">${dx.tratamiento.length ? "Ningún fármaco indicado está en el maletín. Ver bloque 3." : "Este cuadro no requiere medicación del maletín."}</p>`}
        ${extraHTML()}`}`}
      </div></article>
      <article class="block"><h2><span class="n">2</span>Indicaciones al paciente</h2><div class="body">
        ${dx.medidas.length || dx.indicaciones.length ? `<div><h3>Indicaciones</h3><ul>${[...dx.medidas, ...indicacionesDx(dx)].map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
        ${esquema(dx) ? recetarioHTML(dx) : `
        ${(dx.recetaPed || []).length ? `<div><h3>Para indicar${kgPac() ? ` · ${esc(S.pac.kg)} kg` : ""}</h3><div class="pdg">${dx.recetaPed.map((x) => {
          if (edadBloquea(x)) return `<div class="pd off"><div class="pdh"><b>${esc(x.n)}</b></div><p class="pdx">No indicado a esta edad. ${esc(x.edadTxt)}.</p></div>`;
          const c = kgPac() ? calcPed(x.kg, kgPac()) : null;
          return `<div class="pd"><div class="pdh"><b>${esc(x.n)}</b></div>${c ? `<div class="pdd"><span class="big">${esc(c.dosis)}</span><span>${esc(x.kg.via || "")}</span></div>${c.ml.map((m) => `<span class="pdm">${esc(m)}</span>`).join("")}` : `<span class="pdm">Cargá el peso para calcular</span>`}<span class="pdf">${esc(x.kg.frec || "")}</span>${x.edadTxt ? `<span class="pdn">${esc(x.edadTxt)}.</span>` : ""}${x.nota ? `<span class="pdn">${esc(x.nota)}</span>` : ""}</div>`;
        }).join("")}</div></div>` : ""}
        ${dx.receta.length ? `<div><h3>Prescripción</h3>${esNino() && !esPed() ? `<p class="embn no">Dosis de adulto: ajustar por peso.</p>` : ""}${S.pac.emb ? `<p class="embn prec">Embarazada: revisá la receta. AINE (ibuprofeno, diclofenac) contraindicados desde la semana 20; IECA contraindicados siempre.</p>` : ""}<ul>${dx.receta.map((t) => `<li>${esc(rxTxt(t))}</li>`).join("")}</ul>${interReceta(dx).map((x) => `<p class="embn prec">${esc(x.txt)}</p>`).join("")}</div>` : ""}
        `}
        ${ajustesHTML()}
        <div><h3>Pautas de alarma</h3><ul>${dx.alarma.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>
      </div></article>
      <article class="block"><h2><span class="n">3</span>Guía vs. maletín</h2><div class="body">
        ${filas.length ? `<div class="summary"><span class="chip verde">${cuenta.ok} disponible${cuenta.ok === 1 ? "" : "s"}</span><span class="chip amarillo">${cuenta.alt} sustituido${cuenta.alt === 1 ? "" : "s"}</span><span class="chip rojo">${cuenta.no} faltante${cuenta.no === 1 ? "" : "s"}</span></div>
        <div class="cmp">${filas.map((r) => {
          if (r.estado === "ok") return `<div class="row"><span class="st ok" aria-label="Disponible">✓</span><div><b>${esc(nombreFarmaco(r.f))}</b><small>Indicado por la guía y disponible.</small></div></div>`;
          if (r.estado === "alt") return `<div class="row"><span class="st alt" aria-label="Sustituido">↺</span><div><b>${esc(nombreFarmaco(r.original))}</b><small>Sin stock. Alternativa disponible: ${esc(nombreFarmaco(r.f))}.</small></div></div>`;
          return `<div class="row"><span class="st no" aria-label="Faltante">✕</span><div><b>${esc(nombreFarmaco(r.original))}</b><small>Sin stock ni alternativa. Guía: ${esc(r.dosis)} Indicar por receta o reconsiderar traslado.</small></div></div>`;
        }).join("")}</div>` : `<p class="hint">La guía no indica fármacos del maletín para este cuadro.</p>`}
        <p class="hint">Fuentes: ${p.fuentes.join(" · ")}</p>
      </div></article>`;
  }
  html += `</main>`;
  html += bar(`<button class="btn" data-act="nuevo">Nueva HC</button><button class="btn primary" data-act="go" data-to="hc"${dx || !p.diagnosticos.length ? "" : " disabled"}>Historia clínica</button>`);
  return html;
};

V.hc = () => {
  const seg = (key, opts) => `<div class="seg">${opts.map((o) => `<button data-act="hcset" data-k="${key}" data-val="${esc(o)}" aria-pressed="${S.hc[key] === o}">${esc(o)}</button>`).join("")}</div>`;
  const yn = (key, label) => `<div class="yn"><span>${label}</span><button data-act="hcbool" data-k="${key}" data-val="1" aria-pressed="${S.hc[key]}">Sí</button><button data-act="hcbool" data-k="${key}" data-val="0" aria-pressed="${!S.hc[key]}">No</button></div>`;
  const hall = (k, l) => `<div class="hall"><div class="hall-h"><span>${l}</span><button class="btn sm ghost" data-act="normal" data-k="${k}">Normal</button></div><textarea data-hc="${k}" rows="2" aria-label="${l}">${esc(S.hc[k])}</textarea></div>`;
  return `${header("Historia clínica")}
    <main class="wrap">
      <p class="hint">Mismo orden que la planilla en papel. El interrogatorio, el examen y las escalas que cargaste en la evaluación ya están incluidos: acá solo se completa lo que falte. Los datos filiatorios van a mano. La atención se registra sola en la planilla.</p>
      <section class="form"><p class="label">Paciente</p><div class="pac">${pacienteHTML()}</div></section>
      <section class="form"><p class="label">Horarios</p>${horasHTML()}</section>
      <section class="form"><p class="label">Antec. de enferm. y medicación actual</p><textarea data-hc="antec" rows="2" aria-label="Antecedentes y medicación actual" placeholder="Ej. HTA, DBT2. Enalapril 10 mg/día">${esc(S.hc.antec)}</textarea></section>
      <section class="form"><p class="label">Signos vitales</p>${vitalesHTML()}</section>
      <section class="form"><p class="label">Hallazgos</p>${hall("cv", "Cardiovascular")}${hall("resp", "Respiratorio")}${hall("abd", "Abdomen")}${hall("neuro", "Neurológico")}</section>
      <section class="form"><p class="label">Descartables utilizados</p>
        <div class="chips">${DESCARTABLES.map((d) => `<button data-act="desc" data-val="${esc(d)}" aria-pressed="${S.hc.desc.has(d)}">${esc(d)}</button>`).join("")}</div>
        <input data-hc="descOtro" placeholder="Otros" value="${esc(S.hc.descOtro)}" aria-label="Otros descartables">
      </section>
      <section class="form"><p class="label">Observaciones</p>${yn("rcp", "RCP")}${yn("ecg", "ECG")}<textarea data-hc="obs" rows="2" aria-label="Observaciones" placeholder="Otras observaciones">${esc(S.hc.obs)}</textarea></section>
      <section class="form"><p class="label">Paciente</p>${seg("paciente", PACIENTE)}</section>
      <section class="form"><p class="label">Internación / Derivación</p>${seg("intern", INTERNACION)}</section>
      <section class="form"><p class="label">Diagnóstico presuntivo</p><div id="dxpW">${presuntivosHTML()}</div></section>
      <section><p class="label">Para transcribir a la planilla</p><div class="sheet" id="hcPrev">${previewHC()}</div>
        <textarea id="hcPlano" class="hc" hidden aria-label="Texto plano de la historia clínica">${esc(textoHC())}</textarea></section>
    </main>
    ${bar(`<button class="btn" data-act="copiar">Copiar HC</button><button class="btn primary" data-act="nuevo">Nueva HC</button>`)}`;
};
/* Horarios: siempre en el orden en que pasan. Sin traslado no hay llegada a destino. */
const conTraslado = () => S.flujo === "derivacion";
const HORAS_TXT = () => ({
  llegada: ["Llegada al lugar", "El móvil llega al domicilio o a la vía pública"],
  salida: conTraslado() ? ["Salida con el paciente", "Sale del lugar hacia el hospital"] : ["Fin de la atención", "Se retira del lugar"],
  destino: ["Llegada al hospital", "Llega al centro de destino"]
});
function minutos(a, b) {
  if (!/^\d{1,2}:\d{2}$/.test(a || "") || !/^\d{1,2}:\d{2}$/.test(b || "")) return null;
  const m = (x) => { const [h, mi] = x.split(":").map(Number); return h * 60 + mi; };
  return (m(b) - m(a) + 1440) % 1440;
}
function horasDurTxt() {
  const out = [], e = minutos(S.horas.llegada, S.horas.salida), t = conTraslado() ? minutos(S.horas.salida, S.horas.destino) : null;
  if (e !== null) out.push(e > 720 ? "Revisá: el fin es anterior a la llegada" : `${e} min en el lugar`);
  if (t !== null) out.push(t > 720 ? "Revisá: la llegada al hospital es anterior a la salida" : `${t} min de traslado`);
  return out.join(" · ");
}
function horasHTML(claves) {
  const T = HORAS_TXT();
  const ks = (claves || ["llegada", "salida", "destino"]).filter((k) => k !== "destino" || conTraslado());
  return `<div class="horas pasos">${ks.map((k, i) => horaHTML(k, T[k][0], T[k][1], i + 1)).join("")}<p class="hint" id="horasDur">${esc(horasDurTxt())}</p></div>`;
}
function horasTxt() {
  const T = HORAS_TXT(), ks = ["llegada", "salida", ...(conTraslado() ? ["destino"] : [])];
  const d = horasDurTxt();
  return ks.map((k) => `${T[k][0]} ${S.horas[k] || "—"}`).join(" · ") + (d ? ` (${d})` : "");
}
function horaHTML(k, l, sub, n) {
  if (sub) return `<div class="hora paso"><span class="pn">${n}</span><span class="pl">${esc(l)}<small>${esc(sub)}</small></span><input type="time" data-hora="${k}" value="${esc(S.horas[k])}" aria-label="${esc(l)}"><button type="button" class="btn sm" data-act="ahora" data-k="${k}">Ahora</button></div>`;
  return `<div class="hora"><span>${esc(l)}</span><input type="time" data-hora="${k}" value="${esc(S.horas[k])}" aria-label="${esc(l)}"><button type="button" class="btn sm" data-act="ahora" data-k="${k}">Ahora</button></div>`;
}
function previewHC() {
  return camposHC().map(([k, v]) => `<div class="sr"><span class="sk">${esc(k)}</span><span class="sv2">${esc(v)}</span></div>`).join("");
}

V.registro = () => {
  const url = planilla();
  return `${header("Registro", { chip: false })}
    <main class="wrap">
      <p class="hint">Cada atención se registra sola mientras la usás, como una fila sin datos personales. ${urlEnvio() ? "Con el envío automático activado, se manda sola a la planilla cuando hay señal." : "Activá el envío automático más abajo, o copiá las pendientes y pegalas en la hoja Registro."}</p>
      <div class="alert ${REG.length ? "warn" : "ok"}"><p class="k">${REG.length ? `${REG.length} ${REG.length > 1 ? "atenciones pendientes" : "atención pendiente"}` : "Nada pendiente"}</p><p>${REG.length ? (urlEnvio() ? (envioError ? "No se pudieron enviar todavía. Quedan guardadas y se reintenta solo." : navigator.onLine ? "Se están enviando." : "Sin señal: se envían cuando vuelva.") : "Se guardan en este teléfono hasta que las pegues.") : "Todo pasado a la planilla."}${urlEnvio() ? ` · ${ultimoEnvio()}` : ""}</p>
        ${urlEnvio() && (REG.length || NOTAS.length) ? `<div class="row-btns"><button class="btn sm primary" data-act="enviar"${enviando ? " disabled" : ""}>${enviando ? "Enviando…" : "Enviar ahora"}</button></div>` : ""}</div>
      ${REG.length ? `<div class="group">${REG.map((r) => `<div class="drug"><div class="t"><b>${esc(r[7])}</b><small>${esc(r[1].split("-").reverse().join("/"))} ${esc(r[2])} · ${esc(r[15])}${r[10] ? " · " + esc(r[10]) : ""}</small></div><button class="del" data-act="delReg" data-id="${esc(r[0])}" aria-label="Quitar atención">×</button></div>`).join("")}</div>
      <div class="row-btns"><button class="btn primary" data-act="copiarReg">Copiar ${REG.length} fila${REG.length > 1 ? "s" : ""}</button></div>
      <div id="vaciar" hidden class="alert warn"><p class="k">¿Ya las pegaste en la planilla?</p><p>Al vaciar, se borran de este teléfono.</p>
        <div class="row-btns"><button class="btn sm" data-act="vaciar0">Todavía no</button><button class="btn sm danger" data-act="vaciar2">Sí, vaciar pendientes</button></div></div>` : ""}
      <textarea id="regPlano" class="hc" hidden aria-label="Filas para pegar"></textarea>
      <section class="form"><p class="label">Notas de prueba · ${NOTAS.length}</p>
        ${NOTAS.length ? `<ul class="cond">${NOTAS.map((n, i) => `<li class="amarillo"><b>${esc(n[1])} ${esc(n[2])} · ${esc(n[3])}</b><span>${esc(n[5])}</span></li>`).join("")}</ul>
        <div class="row-btns"><button class="btn sm primary" data-act="copiarNotas">Copiar ${NOTAS.length} nota${NOTAS.length > 1 ? "s" : ""}</button><button class="btn sm ghost" data-act="vaciarNotas1">Vaciar</button></div>
        <div id="vaciarN" hidden class="alert warn"><p>¿Ya las pegaste en la hoja Notas de la planilla?</p><div class="row-btns"><button class="btn sm" data-act="vaciarNotas0">Todavía no</button><button class="btn sm danger" data-act="vaciarNotas2">Sí, vaciar</button></div></div>`
          : `<p class="hint">Tocá el lápiz de arriba en cualquier pantalla para anotar algo que falló o que faltó.</p>`}
      </section>
      <section class="form"><p class="label">Planilla</p>
        <input id="sheetUrl" type="url" placeholder="Pegá acá el link de tu Google Sheets" value="${esc(url)}" aria-label="Link de la planilla">
        <div class="row-btns">${url ? `<a class="btn sm" href="${esc(url)}" target="_blank" rel="noopener">Abrir planilla</a>` : ""}<button class="btn sm ghost" data-act="copiarEnc">Copiar encabezados</button></div>
      </section>
      <section class="form"><p class="label">Envío automático</p>
        <p class="hint">Pegá el link de la aplicación web del script de la planilla (termina en /exec). Queda guardado solo en este teléfono.</p>
        <input id="envioUrl" type="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(urlEnvio())}" aria-label="Link del envío automático">
        <p class="hint">Clave: la misma que pusiste en el script (Propiedades del script → CLAVE).</p>
        <input id="envioClave" type="password" autocomplete="off" placeholder="Clave del envío" value="${esc(claveEnvio())}" aria-label="Clave del envío automático">
        ${urlEnvio() ? `<div class="row-btns"><button class="btn sm" data-act="probarEnvio">Probar conexión</button></div>` : ""}
        ${envioError ? `<p class="hint">Último error: ${esc(envioError)}</p>` : ""}
      </section>
      <p class="hint">Sirena versión ${esc(META.version)} · <a href="#terminos">Términos de uso</a></p>
    </main>
    ${bar(`<button class="btn" data-act="back">Volver</button>`)}`;
};

/* Términos de uso: se aceptan una vez por versión de los términos. Si cambian, se vuelven a pedir. */
const KEY_TERM = "sirena.terminos", TERMINOS_V = "1";
const terminosOk = () => { try { return localStorage.getItem(KEY_TERM) === TERMINOS_V; } catch (e) { return true; } };
V.terminos = () => {
  const ok = terminosOk();
  return `${header("Términos de uso", { back: ok, chip: false })}
    <main class="wrap terminos">
      <p class="lead">Sirena es una herramienta de <b>apoyo a la decisión</b> para médicos de emergencias prehospitalarias. Leé esto antes de usarla.</p>
      <section><p class="label">Qué es y qué no es</p><ul>
        <li>Sugiere banderas rojas, conducta, diagnósticos presuntivos, dosis y un modelo de receta según protocolos publicados. <b>La decisión es siempre del médico actuante</b>, que puede apartarse de cualquier sugerencia.</li>
        <li>No es una historia clínica. La historia clínica legal es la que completás según las normas de tu institución.</li>
        <li>No emite recetas ni órdenes: arma un modelo para copiar. La receta válida es la que firmás vos por el medio que corresponda.</li>
        <li>No reemplaza la regulación médica, el 107 ni el 911.</li>
      </ul></section>
      <section><p class="label">Estado del contenido</p><ul>
        <li>${esc(META.estado)}.</li>
        <li>Cada motivo muestra si está en borrador, revisado o aprobado, con fecha. Cada atención registra la huella del contenido usado.</li>
        <li>Las fuentes son argentinas siempre que existen; cuando no, se marcan como «no argentina».</li>
      </ul></section>
      <section><p class="label">Datos</p><ul>
        <li>No cargues nombre, DNI, domicilio, teléfono ni obra social. Si se escapa un DNI, teléfono o correo en un texto, se borra antes de enviar a la planilla.</li>
        <li>La atención en curso queda en este teléfono para poder retomarla y se borra a las 12 h.</li>
        <li>El registro sin datos personales se envía a la planilla que configures, con una clave.</li>
      </ul></section>
      <section><p class="label">Uso</p><ul>
        <li>Versión de prueba para uso personal del autor. No distribuir sin autorización.</li>
        <li>Si algo falla o falta, anotalo con el lápiz: esas notas mejoran la herramienta.</li>
      </ul></section>
      <p class="hint">Términos versión ${TERMINOS_V} · Sirena ${esc(META.version)}</p>
    </main>
    ${ok ? bar(`<button class="btn" data-act="back">Volver</button>`) : bar(`<button class="btn primary" data-act="aceptarTerminos">Leí y acepto</button>`)}`;
};

V.maletin = () => {
  const grupos = [...new Set(BASE.map((d) => d.grupo))];
  const stock = BASE.filter((d) => enStock(d.id)).length;
  return `${header("Maletín", { chip: false, back: false })}
    <main class="wrap">
      <p class="hint">${stock} de ${BASE.length} fármacos del catálogo en stock${M.propios.length ? ` · ${M.propios.length} agregado${M.propios.length > 1 ? "s" : ""} por vos` : ""}. Lo que apagues no se recomienda en domicilio: la app busca una alternativa o lo marca como faltante.</p>
      <section>
        <p class="label">Agregar al maletín</p>
        <form class="form" id="add">
          <label for="nNombre">Nombre comercial o genérico</label><input id="nNombre" required placeholder="Ej. Ondansetrón 4 mg">
          <label for="nPres">Presentación</label><input id="nPres" placeholder="Ej. Amp 4 mg/2 ml">
          <label for="nEq">Equivale a (para que los protocolos lo reconozcan)</label>
          <select id="nEq"><option value="">Ninguno (solo inventario)</option>${BASE.map((d) => `<option value="${d.id}">${esc(d.nombre)}</option>`).join("")}</select>
          <button class="btn primary" type="submit">Agregar</button>
        </form>
      </section>
      ${M.propios.length ? `<section><p class="label">Agregados por vos</p><div class="group">${M.propios.map((d) => `
        <div class="drug"><div class="t"><b>${esc(d.nombre)}</b><small>${esc(d.presentacion || "")}${d.equivale ? ` · equivale a ${esc(nombreFarmaco(d.equivale))}` : ""}</small></div>
        <label class="switch"><input type="checkbox" data-act="stockP" data-id="${d.id}" ${d.enStock ? "checked" : ""} aria-label="${esc(d.nombre)} en stock"><span></span></label>
        <button class="del" data-act="delP" data-id="${d.id}" aria-label="Quitar ${esc(d.nombre)}">×</button></div>`).join("")}</div></section>` : ""}
      ${grupos.map((g) => `<section><p class="label">${esc(g)}</p><div class="group">${BASE.filter((d) => d.grupo === g).map((d) => {
        const on = d.id in M.estado ? M.estado[d.id] : d.enStock;
        return `<div class="drug"><div class="t"><b>${esc(d.nombre)}</b><small>${esc(d.presentacion)}</small></div><label class="switch"><input type="checkbox" data-act="stock" data-id="${d.id}" ${on ? "checked" : ""} aria-label="${esc(d.nombre)} en stock"><span></span></label></div>`;
      }).join("")}</div></section>`).join("")}
      <section>
        <button class="btn ghost" data-act="reset1" style="width:100%">Restaurar maletín estándar</button>
        <div id="resetc" hidden style="margin-top:8px" class="alert warn"><p class="k">¿Restaurar?</p><p>Se pierden los cambios y los fármacos agregados.</p><div class="row-btns"><button class="btn sm" data-act="reset0">Cancelar</button><button class="btn sm danger" data-act="reset2">Restaurar</button></div></div>
      </section>
    </main>`;
};

V.soporte = () => {
  const farm = (x) => {
    const r = resolver({ f: x.f, dosis: x.texto, alt: x.alt });
    const st = r.estado === "ok" ? `<span class="chip verde">En maletín</span>` : r.estado === "alt" ? `<span class="chip amarillo">Alternativa</span>` : `<span class="chip rojo">Sin stock</span>`;
    return `<div class="dose"><div class="dh"><b>${esc(nombreFarmaco(r.estado === "no" ? x.f : r.f))}</b>${st}</div><span>${esc(r.estado === "no" ? x.texto : r.dosis)}</span></div>`;
  };
  const tiles = (d) => `<div class="tiles">${d.map((t) => `<div class="tile"><b>${esc(t.v)}</b><span>${esc(t.l)}</span></div>`).join("")}</div>`;
  const pasos = (d) => `<ol class="steps">${d.map((s) => `<li><span class="key">${esc(s.k)}</span><span>${esc(s.t)}</span></li>`).join("")}</ol>`;
  const guiada = S.rcp && rcpActiva()
    ? `<button type="button" class="btn primary big rgo" data-act="rcpVolver">RCP en curso · ${mmss((Date.now() - S.rcp.inicio) / 1000)} · volver</button>`
    : `<button type="button" class="btn primary big rgo" data-act="rcpVolver">RCP guiada · adulto</button><p class="hint">Reloj, metrónomo, fármacos y rotación de compresores para el líder del equipo.</p>`;
  return `${header("RCP · Soporte vital", { chip: false, back: false })}
    <main class="wrap">
      ${guiada}
      ${SV.map((c) => `<details class="sv"${c.id === "rcp_adulto" && S.codigo === "rojo" ? " open" : ""}>
        <summary><span class="dot ${c.tono}"></span>${esc(c.titulo)}<span class="src">${esc(c.fuente)}</span></summary>
        <div class="body">
          ${c.datos && c.datos.length ? tiles(c.datos) : ""}
          ${c.pasos && c.pasos.length ? pasos(c.pasos) : ""}
          ${c.ramas && c.ramas.length ? `<div class="ramas">${c.ramas.map((r) => `<div class="rama ${r.tono}"><p>${esc(r.t)}</p><ul>${r.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>`).join("")}</div>` : ""}
          ${c.causas && c.causas.length ? c.causas.map((g) => `<div><p class="label">${esc(g.t)}</p><div class="chips static">${g.items.map((i) => `<span>${esc(i)}</span>`).join("")}</div></div>`).join("") : ""}
          ${c.farmacos && c.farmacos.length ? `<div><p class="label">Fármacos</p>${c.farmacos.map(farm).join("")}</div>` : ""}
          ${c.post ? `<div class="post"><p class="label">${esc(c.post.titulo)}</p>${tiles(c.post.datos)}${pasos(c.post.pasos)}</div>` : ""}
          ${c.pediatrico ? `<div><p class="label">Calculadora por peso</p>
            <div class="calc"><label for="kg">Peso (kg)<input id="kg" type="number" inputmode="decimal" min="1" max="80" step="0.5" value="${esc(S.pals.kg)}" placeholder="kg"></label>
            <label for="edad">Edad (años)<input id="edad" type="number" inputmode="numeric" min="0" max="18" value="${esc(S.pals.edad)}" placeholder="años"></label></div>
            <div id="palsOut" class="tiles pals">${palsOut()}</div></div>` : ""}
        </div></details>`).join("")}
      <p class="disclaimer">Verificar contra la edición vigente de cada curso y el protocolo local. Dosis pediátricas sin redondeo a presentación: revisar antes de cargar.</p>
    </main>`;
};

/* ------------------------------------------------------------ fichas */
const FIC = window.FICHAS;
const stockChip = (f, sinF = "Para indicar") => f ? (enStock(f) ? `<span class="chip verde">En maletín</span>` : `<span class="chip rojo">Sin stock</span>`) : `<span class="chip none">${sinF}</span>`;
const rango = (a, b, u) => (Math.abs(a - b) < 1e-9 ? `${fmt(a)} ${u}` : `${fmt(a)}–${fmt(b)} ${u}`);
const minus = (t) => t.charAt(0).toLowerCase() + t.slice(1);

V.herramientas = () => {
  const p = protocolo();
  const tool = (act, k, t, sub, extra = "") => `<button type="button" class="tool" data-act="${act}" ${act === "go" ? `data-to="${k}"` : `data-k="${k}"`} ${extra}><b>${esc(t)}</b><span>${esc(sub)}</span></button>`;
  const ficha = (id) => { const f = FIC.find((x) => x.id === id); return f ? tool("go", "f-" + id, f.titulo, f.sub) : ""; };
  return `${header("Herramientas", { chip: false, back: false })}
    <main class="wrap">
      <div class="alert ${p ? "ok" : "warn"}"><p>${p ? `Atención abierta: <b>${esc(p.titulo)}</b>. Lo que midas acá se carga en esa atención.` : "Sin atención abierta. Lo que midas queda listo para la próxima atención durante 30 minutos."}</p></div>
      <section><p class="label">Signos vitales</p>${vitalesHTML()}<div id="ixW">${indicesHTML()}</div>
        <div class="tools">${tool("contar", "fc", "Contar FC", "Tocando en cada latido")}${tool("contar", "fr", "Contar FR", "Tocando en cada respiración")}${tool("vinfo", "gcs", "Glasgow", "Calculadora O·V·M")}${tool("vinfo", "ta", "Tensión arterial", "Técnica y valores por edad")}</div></section>
      <section><p class="label">Escalas</p><div class="tools">${["cincinnati", "cchr", "pecarn", "qsofa", "news2", "4at", "ortost", "rass"].map((k) => tool("escala", k, ESC[k].t, ESC[k].fuente)).join("")}</div></section>
      <section><p class="label">Cálculos</p><div class="tools">${["got", "ped", "sri"].map(ficha).join("")}</div></section>
      <section><p class="label">Referencia</p><div class="tools">${["tec", "pree", "emb"].map(ficha).join("")}</div></section>
      <p class="disclaimer">Borrador para validar con la Dirección Médica. Cada herramienta cita su fuente.</p>
    </main>`;
};
V.fichas = V.herramientas;

function fichaActual() { const id = location.hash.replace("#f-", ""); return FIC.find((f) => f.id === id); }
V.ficha = () => {
  const f = fichaActual();
  const cuerpo = { ped: fichaPed, sri: fichaSri, pecarn: fichaTec, pree: fichaPree, emb: fichaEmb, goteo: fichaGoteo }[f.tipo]();
  return `${header(f.titulo, { chip: false })}<main class="wrap ficha ${f.tono}">${cuerpo}</main>`;
};

function fichaPed() {
  const D = window.FICHA_PED;
  return `<div class="calc"><label for="kg">Peso (kg)<input id="kg" type="text" inputmode="decimal" autocomplete="off" value="${esc(S.pals.kg)}" placeholder="kg"></label>
      <label for="edad">Edad (años)<input id="edad" type="text" inputmode="decimal" autocomplete="off" value="${esc(S.pals.edad)}" placeholder="años"></label></div>
      <p class="hint">Edad en años: 6 meses = 0,5. Si no sabés el peso y tiene entre 1 y 10 años: (edad × 2) + 8.</p>
      <div id="pedOut">${pedOut()}</div>
      <p class="disclaimer">${esc(D.nota)} Fuente: ${esc(D.fuente)}.</p>`;
}
/* Dosis pediátrica por peso: la usan la ficha y los motivos pediátricos. */
function calcPed(it, kg) {
  let dosis = "", ml = [];
  if (it.fijo) { dosis = it.fijo; ml = it.ml || []; }
  else if (it.calc === "puffs") { const n = Math.min(10, Math.max(2, Math.ceil(kg / 3))); dosis = `${n} disparos`; ml = ["100 mcg por disparo"]; }
  else if (it.calc === "ipra") { const big = kg >= 20; dosis = big ? "0,5 mg" : "0,25 mg"; ml = [big ? "2 ml de solución 0,25 mg/ml" : "1 ml de solución 0,25 mg/ml"]; }
  else if (it.calc === "adrNeb") { const v = Math.min(0.5 * kg, 5); dosis = `${fmt(v)} ml`; ml = ["de adrenalina 1:1000 sin diluir (0,5 ml/kg, máx. 5 ml)"]; }
  else if (it.calc === "adrIM") { const mx = kg >= 50 ? 0.5 : 0.3; const v = Math.min(0.01 * kg, mx); dosis = `${fmt(v)} mg`; ml = [`${fmt(v)} ml de adrenalina 1:1000 · máx. ${fmt(mx)} mg`]; }
  else if (it.calc === "dextrosa") { dosis = `${fmt(0.5 * kg)} g`; ml = [`${fmt(5 * kg)} ml de dextrosa 10 %`, `${fmt(2 * kg)} ml de dextrosa 25 % (preferir al 10 % en menores de 1 año)`]; }
  else if (it.calc === "sf") { dosis = `${fmt(20 * kg)} ml`; ml = [`20 ml/kg · si se sospecha causa cardíaca: ${fmt(10 * kg)} ml (10 ml/kg)`]; }
  else if (it.mlkg) { const v = it.max ? Math.min(it.mlkg * kg, it.max) : it.mlkg * kg; dosis = `${fmt(Math.round(v / 5) * 5 || v)} ml`; ml = [`${fmt(it.mlkg)} ml/kg${it.max && it.mlkg * kg > it.max ? ` · tope ${fmt(it.max)} ml` : ""}`]; }
  else {
    let lo = it.mgkg[0] * kg, hi = it.mgkg[1] * kg;
    if (it.min) { lo = Math.max(lo, it.min); hi = Math.max(hi, it.min); }
    if (it.max) { lo = Math.min(lo, it.max); hi = Math.min(hi, it.max); }
    dosis = rango(lo, hi, "mg");
    ml = (it.pres || []).map((p) => `${rango(lo / p.c, hi / p.c, "ml")} de ${minus(p.t)}`);
    if (it.max && it.mgkg[1] * kg > it.max) ml.push(`Tope por dosis: ${fmt(it.max)} mg`);
  }
  return { dosis, ml };
}
/* Texto de una línea para la historia clínica y la receta. */
function textoPed(spec, kg, fallback) {
  if (!spec || !kg) return fallback || "";
  const { dosis, ml } = calcPed(spec, kg);
  return [`${dosis} ${spec.via || ""}`.trim(), ml[0] || "", spec.frec || ""].filter(Boolean).join(" · ");
}
function pedOut() {
  const D = window.FICHA_PED;
  const kg = num(S.pals.kg), edad = num(S.pals.edad);
  if (!kg || kg <= 0) return `<div class="alert warn"><p>Ingresá el peso para ver las dosis.</p></div>`;
  const item = (it) => {
    const { dosis, ml } = calcPed(it, kg);
    const bloqueado = it.edadMin && edad !== null && edad < it.edadMin;
    return `<div class="pd${bloqueado ? " off" : ""}">
        <div class="pdh"><b>${esc(it.n)}</b>${stockChip(it.f)}</div>
        ${bloqueado ? `<p class="pdx">No indicado a esta edad. ${esc(it.edadTxt)}.</p>` : `<div class="pdd"><span class="big">${esc(dosis)}</span><span>${esc(it.via)}</span></div>
        ${ml.map((m) => `<span class="pdm">${esc(m)}</span>`).join("")}
        <span class="pdf">${esc(it.frec)}</span>
        ${it.edadTxt ? `<span class="pdn">${esc(it.edadTxt)}.</span>` : ""}
        ${it.nota ? `<span class="pdn">${esc(it.nota)}</span>` : ""}`}
      </div>`;
  };
  return D.grupos.map((g) => `<section><p class="label">${esc(g.t)}</p><div class="pdg">${g.items.map(item).join("")}</div></section>`).join("");
}

function fichaSri() {
  const D = window.FICHA_SRI;
  return `<div class="calc one"><label for="sk">Peso (kg)<input id="sk" type="text" inputmode="decimal" autocomplete="off" value="${esc(FS.sri.kg)}" placeholder="70"></label></div>
      <ol class="steps">${D.pasos.map((p) => `<li><span class="key">${esc(p.k)}</span><span>${esc(p.t)}</span></li>`).join("")}</ol>
      <div id="sriOut">${sriOut()}</div>
      <div class="alert ok"><p>${esc(D.tubo)}</p></div>
      <div class="alert warn"><p>${esc(D.post)}</p></div>
      <p class="disclaimer">La concentración de cada droga se puede corregir según el envase que tengas; queda guardada en el teléfono. Fuente: ${esc(D.fuente)}.</p>`;
}
function sriOut() {
  const D = window.FICHA_SRI;
  const kg = num(FS.sri.kg);
  return D.grupos.map((g) => `<section><p class="label">${esc(g.t)}</p><div class="pdg">${g.items.map((it) => {
      const c = num(FS.sri.c[it.id]) || it.c;
      const porKg = `${fmt(it.dkg[0])}${it.dkg[0] !== it.dkg[1] ? "–" + fmt(it.dkg[1]) : ""} ${it.u}/kg`;
      let d = `<span class="pdm">${porKg}</span>`;
      if (kg) { const lo = it.dkg[0] * kg, hi = it.dkg[1] * kg; d = `<div class="pdd"><span class="big">${rango(lo, hi, it.u)}</span><span>${rango(lo / c, hi / c, "ml")}</span></div><span class="pdm">${porKg}</span>`; }
      return `<div class="pd"><div class="pdh"><b>${esc(it.n)}</b>${stockChip(it.id)}</div>${d}
        <label class="conc">Concentración <input data-conc="${it.id}" type="text" inputmode="decimal" value="${esc(FS.sri.c[it.id] || "")}" placeholder="${fmt(it.c)}"> ${esc(it.cu)}</label>
        <span class="pdn">${esc(it.nota)}</span></div>`;
    }).join("")}</div></section>`).join("") + (kg ? "" : `<p class="hint">Cargá el peso para ver las dosis en mg y ml.</p>`);
}

function fichaTec() {
  const D = window.FICHA_TEC;
  return `<p class="hint">${esc(D.aplica)}</p>
      <div class="seg big">${[["menor2", "Menor de 2 años"], ["mayor2", "2 años o más"]].map(([k, l]) => `<button data-act="tecEdad" data-val="${k}" aria-pressed="${S.tec.edad === k}">${l}</button>`).join("")}</div>
      <div id="tecOut">${tecOut()}</div>
      <p class="hint">${esc(D.mecanismo)}</p>
      <p class="disclaimer">Fuente: ${esc(D.fuente)}.</p>`;
}
function tecOut() {
  const D = window.FICHA_TEC;
  if (!S.tec.edad) return `<div class="alert warn"><p>Elegí la edad del niño.</p></div>`;
  const g = D[S.tec.edad];
  const fl = (arr, nivel, pre) => arr.map((t, i) => { const id = `${pre}${i}`; return `<label class="flag ${nivel}"><input type="checkbox" data-act="tecf" data-id="${id}" ${S.tec.f.has(id) ? "checked" : ""}><span class="box" aria-hidden="true"></span><span class="ft">${esc(t)}</span></label>`; }).join("");
  const alto = g.alto.some((_, i) => S.tec.f.has(`a${i}`)), medio = g.medio.some((_, i) => S.tec.f.has(`m${i}`));
  const r = D.resultado[alto ? "alto" : medio ? "medio" : "bajo"];
  return `<section><p class="label">Riesgo alto</p><div class="group">${fl(g.alto, "rojo", "a")}</div></section>
      <section><p class="label">Riesgo intermedio</p><div class="group">${fl(g.medio, "amarillo", "m")}</div></section>
      <div class="res ${r.tono}" role="status"><b>${esc(r.t)}</b><span>${esc(r.d)}</span></div>
      ${!alto && !medio ? `<section><p class="label">Pautas de alarma para la familia</p><ul class="list ok">${D.pautas.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>` : ""}`;
}

function fichaPree() {
  const D = window.FICHA_PREE;
  return `<p>${esc(D.def)}</p>
      <section><p class="label">Signos de gravedad</p><ul class="list rojo">${D.graves.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></section>
      <section><p class="label">Qué hacer</p><ol class="steps">${D.conducta.map((t, i) => `<li><span class="key">${i + 1}</span><span>${esc(t)}</span></li>`).join("")}</ol></section>
      <section><p class="label lchip">Sulfato de magnesio ${stockChip("sulfato_mg")}</p><div class="pdg">${D.mg.map((m) => `<div class="pd"><b>${esc(m.k)}</b><span>${esc(m.t)}</span></div>`).join("")}</div></section>
      <div class="alert warn"><p>${esc(D.toxicidad)}</p><p class="lchip">Gluconato de calcio ${stockChip("gluconato_ca")}</p></div>
      <section><p class="label">Antihipertensivo si TA ≥ 160/110</p><div class="pdg">${D.antiHTA.map((a) => `<div class="pd"><div class="pdh"><span>${esc(a.t)}</span>${stockChip(a.f)}</div></div>`).join("")}</div>
        <p class="hint" style="margin-top:8px">${esc(D.objetivo)}</p></section>
      <div class="alert"><p><b>${esc(D.nunca)}</b></p></div>
      <p class="disclaimer">Fuente: ${esc(D.fuente)}.</p>`;
}

function fichaEmb() {
  const D = window.FICHA_EMB;
  return `<p class="hint">${esc(D.aviso)}</p>
      <label class="tog"><span>Mostrar solo lo que tengo en el maletín</span><span class="switch"><input type="checkbox" data-act="embStock" ${FS.embStock ? "checked" : ""}><span></span></span></label>
      <div id="embOut">${embOut()}</div>
      <p class="disclaimer">Fuente: ${esc(D.fuente)}.</p>`;
}
function embOut() {
  const D = window.FICHA_EMB;
  const lista = BASE.filter((d) => D.items[d.id] && (!FS.embStock || enStock(d.id)));
  const g = [["si", "Se puede usar", "verde"], ["prec", "Con precaución", "amarillo"], ["no", "Evitar o contraindicado", "rojo"]];
  return g.map(([k, t, tono]) => {
    const xs = lista.filter((d) => D.items[d.id][0] === k);
    if (!xs.length) return "";
    return `<section><p class="label"><i class="sq ${tono}"></i> ${t} · ${xs.length}</p><ul class="cond">${xs.map((d) => `<li class="${tono}"><b>${esc(d.nombre)}</b><span>${esc(D.items[d.id][1])}</span></li>`).join("")}</ul></section>`;
  }).join("");
}

/* ------------------------------------------------------------ calculadora de goteo */
const UNID = { mcgkgmin: "mcg/kg/min", mcgmin: "mcg/min", mgkgh: "mg/kg/h", mgh: "mg/h", gh: "g/h" };
function fichaGoteo() {
  const G = FS.got;
  const inp = (k, l, ph) => `<label>${l}<input data-got="${k}" type="text" inputmode="decimal" autocomplete="off" value="${esc(G[k])}" placeholder="${ph}"></label>`;
  return `<div class="seg big">${[["vol", "Volumen y tiempo"], ["droga", "Dosis de droga"]].map(([k, l]) => `<button data-act="gotModo" data-val="${k}" aria-pressed="${G.modo === k}">${l}</button>`).join("")}</div>
      ${G.modo === "vol" ? `<div class="calc">${inp("vol", "Volumen (ml)", "500")}${inp("t", G.tu === "h" ? "Tiempo (horas)" : "Tiempo (minutos)", G.tu === "h" ? "8" : "30")}</div>
        <div class="seg">${[["h", "Horas"], ["min", "Minutos"]].map(([k, l]) => `<button data-act="gotTu" data-val="${k}" aria-pressed="${G.tu === k}">${l}</button>`).join("")}</div>`
      : `<div class="calc">${inp("dosis", "Dosis", "0,1")}<label>Unidad<select data-got="du">${Object.entries(UNID).map(([k, l]) => `<option value="${k}"${G.du === k ? " selected" : ""}>${l}</option>`).join("")}</select></label></div>
        <div class="calc">${inp("mg", "Droga en la bolsa (mg)", "4")}${inp("ml", "Volumen total (ml)", "250")}</div>
        ${/kg/.test(G.du) ? `<div class="calc one">${inp("kg", "Peso (kg)", "70")}</div>` : ""}
        <p class="hint">Para gramos (ej. sulfato de magnesio) usá g/h y cargá la droga en mg: 5 g = 5000 mg.</p>`}
      <div id="gotOut">${gotOut()}</div>
      <section><p class="label">Para recordar</p><ul class="list">
        <li>Microgotero (60 gotas = 1 ml): microgotas por minuto = ml/h.</li>
        <li>Macrogotero (20 gotas = 1 ml): macrogotas por minuto = ml/h ÷ 3.</li>
        <li>Para controlar un goteo: contá las gotas en 15 s y multiplicá por 4.</li>
      </ul></section>
      <p class="disclaimer">Cálculo aritmético. Confirmá el factor de goteo en el envase del equipo de infusión.</p>`;
}
function gotOut() {
  const G = FS.got;
  let mlh = null, extra = "";
  if (G.modo === "vol") {
    const v = num(G.vol), t = num(G.t);
    if (!v || !t) return `<div class="alert warn"><p>Cargá el volumen y el tiempo.</p></div>`;
    mlh = v / (G.tu === "h" ? t : t / 60);
  } else {
    const d = num(G.dosis), mg = num(G.mg), ml = num(G.ml), kg = num(G.kg);
    const porKg = /kg/.test(G.du);
    if (!d || !mg || !ml || (porKg && !kg)) return `<div class="alert warn"><p>Cargá la dosis, la droga en la bolsa, el volumen${porKg ? " y el peso" : ""}.</p></div>`;
    const mgh = { mcgkgmin: d * kg * 60 / 1000, mcgmin: d * 60 / 1000, mgkgh: d * kg, mgh: d, gh: d * 1000 }[G.du];
    const c = mg / ml;
    mlh = mgh / c;
    extra = `<div class="tile"><b>${fmt(c)} mg/ml</b><span>${fmt(c * 1000)} mcg/ml de concentración</span></div><div class="tile"><b>${fmt(mgh)} mg/h</b><span>dosis por hora</span></div>`;
  }
  const macro = mlh / 3, seg = macro > 0 ? 60 / macro : 0;
  const r1 = (x) => fmt(Math.round(x * 10) / 10);
  return `<div class="tiles got">
      <div class="tile big"><b>${r1(mlh)} ml/h</b><span>bomba de infusión</span></div>
      <div class="tile"><b>${Math.round(mlh)}</b><span>microgotas por minuto</span></div>
      <div class="tile"><b>${Math.round(macro)}</b><span>macrogotas por minuto${seg ? ` · 1 gota cada ${r1(seg)} s` : ""}</span></div>
      ${extra}</div>
      ${mlh > 999 ? `<div class="alert warn"><p>Ritmo muy alto: revisá los datos.</p></div>` : ""}`;
}

function palsOut() {
  const kg = Number(S.pals.kg), edad = Number(S.pals.edad);
  if (!kg || kg <= 0) return `<p class="hint">Ingresá el peso del niño para calcular las dosis. Si no lo sabés y tiene entre 1 y 10 años: (edad × 2) + 8.</p>`;
  return PALS.map((d) => {
    const r = d.calc(kg, edad);
    const sin = d.f && !enStock(d.f);
    return `<div class="tile${sin ? " sin" : ""}"><span class="tn">${esc(d.nombre)}${sin ? " · sin stock" : ""}</span><b>${esc(r.dosis)}</b><span>${esc(r.detalle)}</span></div>`;
  }).join("");
}
