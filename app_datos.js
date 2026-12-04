/* =========================================================================
   Sirena — app_datos.js
   Constantes, columnas de la planilla, valores normales de signos vitales y estado de las fichas.
   -------------------------------------------------------------------------
   La app está repartida en varios archivos que se cargan en orden (ver
   index.html) y comparten los mismos nombres: lo declarado arriba en un
   archivo se puede usar en los siguientes. No hace falta compilar nada.
   ========================================================================= */
"use strict";

const P = window.PROTOCOLOS;
const U = window.BANDERAS_UNIVERSALES;
const BASE = window.MALETIN_BASE;
const SV = window.SOPORTE_VITAL;
const PALS = window.DOSIS_PALS;
const META = window.APP_META;
const KEY = "sirena.maletin.v1";
const KEY_THEME = "sirena.tema";
const KEY_REG = "sirena.registro.pendientes";
const KEY_SHEET = "sirena.registro.planilla";
const PLANILLA_DEFECTO = window.APP_META.planilla || "";
const COLUMNAS = ["ID atención", "Fecha", "Hora", "Turno", "Código despacho", "Edad", "Sexo", "Motivo", "CIE-10 motivo", "Tipo de manejo",
  "Diagnóstico presuntivo", "CIE-10 diagnóstico", "SNOMED CT diagnóstico", "Banderas rojas", "Banderas amarillas", "Conducta",
  "Paciente", "Internación / derivación", "Medicación administrada", "Faltantes del maletín", "RCP", "ECG",
  "TA", "FC", "FR", "SatO2", "T° axilar", "Glucemia", "Glasgow", "Versión app",
  "Tipo paciente", "Peso (kg)", "Embarazo", "Hora llegada", "Hora salida", "Hora llegada destino",
  "Motivo escrito", "XABCDE", "Escalas", "Medicación habitual (grupos)", "Ajuste medicación habitual", "Contenido usado"];
const ESC = window.ESCALAS;

const CODIGOS = {
  rojo: { label: "Rojo", sub: "Emergencia" },
  amarillo: { label: "Amarillo", sub: "Urgencia" },
  verde: { label: "Verde", sub: "Consulta" }
};

const LOGO = `<img class="logo" src="logo-sirena.png" alt="" width="34" height="34">`;

/* Hallazgos "normales" para completar rápido la planilla */
const NORMAL = {
  cv: "R1 y R2 normofonéticos, sin soplos. Pulsos periféricos presentes. Relleno capilar < 2 s.",
  resp: "Buena entrada de aire bilateral, sin ruidos agregados. Sin tiraje.",
  abd: "Blando, depresible, indoloro, sin defensa. RHA presentes.",
  neuro: "Lúcido, orientado en tiempo y espacio. Sin foco motor ni sensitivo. Pupilas isocóricas reactivas."
};
const DESCARTABLES = ["Jeringa", "Aguja", "Abbocath", "Guía de suero", "Máscara nebulizadora", "Cánula nasal", "Electrodos", "Tira reactiva", "Gasas", "Guantes"];
const PACIENTE = ["Queda en domicilio", "Se niega atención", "Se niega al traslado", "Ausente", "Óbito"];
const INTERNACION = ["Sala de guardia", "UTI / UCO", "Sala general", "Neo", "Maternidad"];

/* ------------------------------------------------------------ signos vitales: normales, técnica y escalas */
const NORMALES = { tas: "120", tad: "80", fc: "80", fr: "16", sat: "98", temp: "36,5", gluc: "100", gcs: "15", arm: "No" };
/* Valores normales por edad (PALS, AHA 2020): rango despierto y valor central para completar.
   [hasta años, etiqueta, FC, FR, TAS, TAD] */
const PED_NORM = [
  [1 / 12, "neonato", [100, 205], [30, 53], [67, 84], [35, 53]],
  [1, "lactante", [100, 180], [30, 53], [72, 104], [37, 56]],
  [3, "1 a 2 años", [98, 140], [22, 37], [86, 106], [42, 63]],
  [6, "3 a 5 años", [80, 120], [20, 28], [89, 112], [46, 72]],
  [10, "6 a 9 años", [75, 118], [18, 25], [97, 115], [57, 76]],
  [12, "10 a 11 años", [75, 118], [18, 25], [102, 120], [61, 80]],
  [15, "12 a 14 años", [60, 100], [12, 20], [110, 131], [64, 83]]
];
const medio = (r, paso = 1) => String(Math.round((r[0] + r[1]) / 2 / paso) * paso);
function normPed() {
  const ed = num(S.hc.edad);
  if (ed === null || ed < 0) return null;
  const f = PED_NORM.find((x) => ed < x[0]) || PED_NORM[PED_NORM.length - 1];
  return { etiqueta: f[1], fc: f[2], fr: f[3], tas: f[4], tad: f[5],
    valores: { tas: medio(f[4], 5), tad: medio(f[5], 5), fc: medio(f[2], 5), fr: medio(f[3]), sat: "98", temp: "36,5", gluc: "90", gcs: "15", arm: "No" } };
}
/* Normales que corresponden al paciente actual: adulto, o niño según la edad (null si falta la edad). */
const normalesActuales = () => (esNino() ? (normPed() || null) : { valores: NORMALES });
function fueraDeRango(k) {
  const n = esNino() ? normPed() : null, v = num(S.v[k]);
  if (!n || v === null || !n[k]) return false;
  return v < n[k][0] || v > n[k][1];
}
const GCS = [
  { k: "o", t: "Apertura ocular", ops: [[4, "Espontánea"], [3, "A la orden verbal"], [2, "Al estímulo doloroso"], [1, "Ninguna"]] },
  { k: "v", t: "Respuesta verbal", ops: [[5, "Orientado"], [4, "Confuso"], [3, "Palabras inapropiadas"], [2, "Sonidos incomprensibles"], [1, "Ninguna"]] },
  { k: "m", t: "Respuesta motora", ops: [[6, "Obedece órdenes"], [5, "Localiza el dolor"], [4, "Retira al dolor"], [3, "Flexión anormal (decorticación)"], [2, "Extensión (descerebración)"], [1, "Ninguna"]] }
];
const ARM_OPS = ["No", "Sí · bolsa-válvula-máscara", "Sí · ventilador"];
const VINFO = {
  ta: { t: "Tensión arterial", u: "mmHg", fuente: "MSAL-HTA · PALS",
    como: ["Paciente sentado o acostado, en reposo 5 min si la situación lo permite.", "Manguito del tamaño correcto: la cámara cubre al menos el 80 % del brazo. Uno chico da valores falsamente altos.", "Brazo apoyado a la altura del corazón, sin ropa que ajuste.", "Inflar 20–30 mmHg por encima de la desaparición del pulso radial y desinflar 2–3 mmHg por segundo.", "Sistólica: primer ruido. Diastólica: cuando desaparecen los ruidos.", "Dolor torácico o sospecha de disección: medir en ambos brazos."],
    rangos: [["< 90", "TAS: hipotensión", "rojo"], ["< 120/80", "Normal", "verde"], ["≥ 140/90", "Hipertensión", "amarillo"], ["≥ 180/110", "HTA severa", "rojo"]],
    ped: "Niños: hipotensión si TAS < 70 en lactantes, < 70 + (2 × edad en años) entre 1 y 10 años, y < 90 desde los 10 años." },
  fc: { t: "Frecuencia cardíaca", u: "lpm", fuente: "ACLS · PALS",
    como: ["Palpar el pulso radial con dos dedos (carotídeo si no se palpa el radial).", "Contar 30 s y multiplicar por 2. Si es irregular, contar 60 s completos.", "Irregular o > 150 lpm: confirmar con monitor o ECG."],
    rangos: [["< 50", "Bradicardia", "rojo"], ["60–100", "Normal adulto", "verde"], ["101–120", "Taquicardia", "amarillo"], ["> 120", "Alarma", "rojo"]],
    pedT: [["Neonato", "100–205"], ["Lactante", "100–180"], ["1–2 años", "98–140"], ["3–5 años", "80–120"], ["6–11 años", "75–118"], ["≥ 12 años", "60–100"]] },
  fr: { t: "Frecuencia respiratoria", u: "rpm", fuente: "PALS · SAME",
    como: ["Contar sin avisarle al paciente: si lo nota, cambia el ritmo. Mirar el tórax o apoyar la mano.", "Contar 30 s y multiplicar por 2. En niños o respiración irregular, 60 s.", "Observar además tiraje, aleteo nasal y uso de músculos accesorios."],
    rangos: [["< 10", "Bradipnea", "rojo"], ["12–20", "Normal adulto", "verde"], ["21–30", "Taquipnea", "amarillo"], ["> 30", "Alarma", "rojo"]],
    pedT: [["Lactante", "30–53"], ["1–2 años", "22–37"], ["3–5 años", "20–28"], ["6–11 años", "18–25"], ["≥ 12 años", "12–20"]] },
  sat: { t: "Saturación de O₂", u: "%", fuente: "MSAL-EPOC · SAME",
    como: ["Dedo tibio y limpio, sin esmalte ni uñas postizas (o lóbulo de la oreja).", "Esperar 30 s a que la onda o el indicador de señal estén estables.", "Comprobar que la FC del oxímetro coincida con el pulso palpado.", "Registrar si es a aire ambiente o con O₂ y cuántos litros."],
    rangos: [["≥ 95 %", "Normal", "verde"], ["92–94 %", "Vigilar", "amarillo"], ["< 92 %", "Alarma", "rojo"], ["88–92 %", "Objetivo en EPOC", "amarillo"]],
    alerta: "No es confiable con mala perfusión, frío, temblor o luz intensa. En intoxicación por monóxido de carbono da valores falsamente normales." },
  temp: { t: "Temperatura axilar", u: "°C", fuente: "SAME",
    como: ["Axila seca, termómetro en el centro del hueco axilar y brazo pegado al cuerpo.", "Digital: hasta el aviso sonoro. De mercurio: 3–5 min.", "Si se bañó o estuvo muy abrigado, esperar 15–30 min."],
    rangos: [["< 35", "Hipotermia", "rojo"], ["35,5–37,4", "Normal", "verde"], ["37,5–37,9", "Febrícula", "amarillo"], ["≥ 38", "Fiebre", "amarillo"], ["≥ 40", "Hiperpirexia", "rojo"]] },
  gluc: { t: "Glucemia capilar", u: "mg/dl", fuente: "SAME · SAE",
    como: ["Lavar el dedo con agua y secar: el alcohol o restos de azúcar alteran el valor.", "Punzar el costado de la yema, no el centro.", "No exprimir con fuerza: diluye la gota con líquido de los tejidos.", "Si el equipo marca LO o HI, registrarlo así y tratar."],
    rangos: [["< 70", "Hipoglucemia (< 54 grave)", "rojo"], ["70–140", "Normal casual", "verde"], ["141–250", "Hiperglucemia", "amarillo"], ["> 250", "Buscar cetosis", "rojo"]] },
  gcs: { t: "Escala de Glasgow", u: "/15", fuente: "PHTLS · SAME",
    como: ["Evaluar la mejor respuesta en cada componente.", "Estímulo doloroso: presión en el lecho ungueal o en el trapecio.", "Registrar los tres componentes, por ejemplo O3 V4 M6."],
    rangos: [["13–15", "Leve", "verde"], ["9–12", "Moderado", "amarillo"], ["≤ 8", "Grave: proteger la vía aérea", "rojo"]] },
  arm: { t: "Asistencia respiratoria mecánica", u: "", fuente: "SAME",
    como: ["Indicar si el paciente requiere ventilación asistida y con qué dispositivo.", "Con ventilación asistida, registrar también la SatO₂ y la FR que se le administra."],
    rangos: [] }
};

/* ------------------------------------------------------------ fichas: estado que se conserva entre casos */
const KEY_SRI = "sirena.sri.conc";
const FS = {
  sri: { kg: "", c: (() => { try { return JSON.parse(localStorage.getItem(KEY_SRI) || "{}"); } catch (e) { return {}; } })() },
  embStock: false,
  got: { modo: "vol", vol: "", t: "", tu: "h", dosis: "", du: "mcgkgmin", kg: "", mg: "", ml: "" }
};
