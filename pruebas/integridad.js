// Integridad de datos: carga los scripts como en index.html y revisa referencias
const fs = require("fs"), vm = require("vm"), path = require("path");
const dir = process.argv[2] || path.join(__dirname, "..");
const win = {}; const ctx = vm.createContext({ window: win, console });
for (const f of ["maletin","protocolos","protocolos_ampliados","protocolos_pediatricos","protocolos_frecuentes","medhab","guias","recetario","presuntivos","revisiones"])
  vm.runInContext(fs.readFileSync(path.join(dir, f + ".js"), "utf8"), ctx, { filename: f });
const P = win.PROTOCOLOS, MH = win.MEDHAB, MAL = new Set(win.MALETIN_BASE.map(m => m.id));
let err = 0; const e = (m) => { err++; console.log("ERROR", m); };
const flagsDe = (id) => { const p = P.find(x => x.id === id); return p ? new Set(p.banderas.map(b => b.id)) : null; };
// guías -> banderas
for (const [mot, g] of Object.entries(win.GUIAS)) {
  const fl = flagsDe(mot); if (!fl) { e("guía sin motivo " + mot); continue; }
  const its = [...Object.values(g).filter(Array.isArray).flat()].filter(x => x && x.id);
  its.forEach(it => { [it.si, it.no, ...Object.values(it.fl || {})].filter(Boolean).forEach(f => { if (!fl.has(f)) e(`${mot}.${it.id} -> ${f}`); }); });
}
// medhab
for (const [mot, b] of Object.entries(MH.BANDERAS)) { const fl = flagsDe(mot); if (!fl || !fl.has(b.flag)) e(`MEDHAB.BANDERAS ${mot} -> ${b.flag}`); b.grupos.forEach(g => { if (!MH.GRUPOS.find(x => x.id === g)) e("grupo " + g); }); }
MH.AJUSTES.forEach(a => a.grupos.forEach(g => { if (!MH.GRUPOS.find(x => x.id === g)) e(`ajuste ${a.id} grupo ${g}`); }));
MH.INTER.forEach(x => { (x.f || []).forEach(f => { if (!MAL.has(f)) e(`inter ${x.id} fármaco ${f}`); }); x.grupos.forEach(g => { if (!MH.GRUPOS.find(y => y.id === g)) e(`inter ${x.id} grupo ${g}`); }); if (!MH.FUENTES[x.fuente]) e(`inter ${x.id} fuente ${x.fuente}`); });
Object.keys(MH.MAL_GRUPO).forEach(f => { if (!MAL.has(f)) e("MAL_GRUPO " + f); });
MH.MOTIVOS.forEach(m => { if (!flagsDe(m)) e("MOTIVOS " + m); });
// referencias de respuestas usadas por las condiciones
const ids = new Set(Object.values(win.GUIAS).flatMap(g => Object.values(g).filter(Array.isArray).flat()).filter(x => x && x.id).map(x => x.id));
["hp_perd","mr_liq","dg_hidr","hy_hidr","ht_adh","mr_parar"].forEach(i => { if (!ids.has(i)) e("pregunta " + i); });
// cada condición corre sin error para cada motivo
P.forEach(p => MH.AJUSTES.forEach(a => { try { a.cuando({ motivo: p.id, g: {}, dx: null, ortost: false, tas: null }); a.txt("X", a.grupos[0]); a.fuente(a.grupos[0]).split(" · ").forEach(k => { if (!MH.FUENTES[k]) e("fuente " + k); }); } catch (x) { e(`${a.id}/${p.id}: ${x}`); } }));
// palabras clave repetidas entre grupos
const vistos = {}; MH.GRUPOS.forEach(g => g.kw.forEach(k => { if (vistos[k]) e(`kw ${k} en ${vistos[k]} y ${g.id}`); vistos[k] = g.id; }));
const m = win.SAMPLE.find(l => l.k === "M").items.find(i => i.id === "m_grp");
if (!m || m.ops.length !== MH.GRUPOS.length) e("SAMPLE m_grp");
// recetario
const RXD = win.RECETARIO;
if (RXD) {
  const dxIds = new Set(P.flatMap(p => p.diagnosticos.map(d => d.id)));
  for (const [id, q] of Object.entries(RXD.ESQ)) {
    if (!dxIds.has(id)) e(`recetario: diagnóstico inexistente ${id}`);
    if (q.ref && !RXD.ESQ[q.ref]) e(`recetario: ref ${id} -> ${q.ref}`);
    const its = q.ref ? [] : q.variantes ? q.variantes.flatMap(v => v.items) : q.items;
    const all = its.flatMap(it => [it, ...(it.alt || [])]);
    all.forEach(it => { if (!RXD.F[it.f]) e(`recetario ${id}: fármaco ${it.f}`); if (!it.pres && !it.kg) e(`recetario ${id}: ${it.f} sin presentación`); const fs = [it.fuente, it.kg && it.kg.fuente].filter(Boolean); fs.forEach(x => x.split(" · ").forEach(k => { if (!RXD.FUENTES[k] && !MH.FUENTES[k]) e(`recetario ${id}: fuente ${k}`); })); if (it.kg && !it.kg.fijo && !(it.kg.pres||[]).length) e(`recetario ${id}: ${it.f} kg sin presentaciones`); });
  }
  ["urg_hta","contusion_miembro","migrana","gea","fiebre_vas","faringitis","asma_leve","celulitis_leve","otitis","lumbalgia"].forEach(x => { if (!RXD.ESQ[x]) e("falta esquema " + x); });
}
// tabla de revisión del contenido: una línea por motivo, estados válidos, fechas AAAA-MM-DD
const REVS = (win.REVISIONES || {}).motivos || {};
P.forEach(p => { if (!REVS[p.id]) e("revisiones: falta " + p.id); });
Object.entries(REVS).forEach(([id, r]) => {
  if (id !== "general" && id !== "rcp_guiada" && !P.find(p => p.id === id)) e("revisiones: motivo inexistente " + id);
  if (!["borrador", "revisado", "aprobado"].includes(r.estado)) e(`revisiones ${id}: estado ${r.estado}`);
  if (r.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(r.fecha)) e(`revisiones ${id}: fecha ${r.fecha}`);
  if (r.estado !== "borrador" && (!r.fecha || !r.revisor)) e(`revisiones ${id}: ${r.estado} sin fecha o revisor`);
});
// versión igual en los tres lugares
const ver = JSON.parse(fs.readFileSync(path.join(dir, "version.json"), "utf8")).version;
if (win.APP_META.version !== ver) e(`versión: protocolos.js ${win.APP_META.version} ≠ version.json ${ver}`);
const sw = fs.readFileSync(path.join(dir, "sw.js"), "utf8"), idx = fs.readFileSync(path.join(dir, "index.html"), "utf8");
[...idx.matchAll(/<script src="([^"]+)"/g)].forEach(m => { if (!sw.includes(`"./${m[1]}"`)) e(`sw.js no guarda ${m[1]}`); });
// los archivos app_*.js comparten nombres: uno repetido en dos archivos impide cargar la app
const declarados = {};
fs.readdirSync(dir).filter(f => /^app_.*\.js$/.test(f)).forEach(f => {
  const src = fs.readFileSync(path.join(dir, f), "utf8");
  for (const m of src.matchAll(/^(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)/gm)) {
    if (declarados[m[1]]) e(`nombre repetido "${m[1]}" en ${declarados[m[1]]} y ${f}`); else declarados[m[1]] = f;
  }
});
console.log(`${P.length} motivos · ${Object.keys(win.GUIAS).length} guías · ${MH.GRUPOS.length} grupos · ${MH.AJUSTES.length} ajustes · ${MH.INTER.length} interacciones · ${RXD ? Object.keys(RXD.ESQ).length : 0} esquemas · ${err} errores`);
process.exit(err ? 1 : 0);
