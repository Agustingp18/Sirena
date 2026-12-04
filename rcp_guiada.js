/* =========================================================================
   Sirena — RCP guiada (adulto): contenido clínico
   -------------------------------------------------------------------------
   Algoritmo de paro cardíaco del adulto y atención posparo como DATOS.
   El motor (app_rcp.js) lee esto: cambiar un tiempo o una dosis se hace acá,
   sin tocar el código. Lo revisa el comité de contenido (revisiones.js).

   Fuentes (no argentinas: no se encontró guía 2025 propia del Consejo
   Argentino de Resucitación; el curso ACLS que se dicta en el país es AHA):
   [AHA-2025]  AHA 2025 Guidelines, Part 9: Adult Advanced Life Support.
               Circulation 2025;152(16 Suppl 2):S538-S577. Algoritmo de paro
               cardíaco del adulto 2025 y Aspectos destacados 2025 (español).
   [ERC-2025]  ERC Guidelines 2025, Adult Advanced Life Support (contraste).
   ========================================================================= */
(function () {
  "use strict";

  window.RCP_GUIADA = {
    version: "1",
    fuente: "AHA 2025 (ACLS, paro cardíaco del adulto y posparo) · contraste ERC 2025 · no argentina",

    tiempos: {
      ciclo: 120,          // s de RCP entre análisis de ritmo
      preaviso: 15,        // s antes del análisis: preparar cambio de compresor
      pausaMax: 10,        // s máximos de pausa para analizar el ritmo
      adrMin: 180,         // adrenalina cada 3-5 min
      adrMax: 300,
      ventAvanzada: 6,     // 1 ventilación cada 6 s con vía aérea avanzada
      pausaVent: 4,        // s de pausa para las 2 ventilaciones en 30:2
      relacion: 30         // compresiones por cada 2 ventilaciones sin vía aérea avanzada
    },
    metronomo: { bpm: 110, rango: "100-120/min" },

    calidad: [
      "Comprimir fuerte: al menos 5 cm, permitir que el tórax vuelva por completo",
      "Frecuencia 100-120/min (el metrónomo marca 110)",
      "Interrumpir lo menos posible: pausas de menos de 10 s",
      "Evitar la ventilación excesiva",
      "Cambiar de compresor cada 2 min, o antes si se cansa"
    ],

    inicio: [
      "Comenzar compresiones",
      "Ventilar con bolsa-mascarilla y oxígeno (30:2)",
      "Conectar monitor/desfibrilador"
    ],

    ritmos: [
      { id: "fv", t: "FV", sub: "Fibrilación ventricular", desf: true },
      { id: "tv", t: "TV sin pulso", sub: "Taquicardia ventricular", desf: true },
      { id: "asis", t: "Asistolia", sub: "Confirmar derivaciones y ganancia", desf: false },
      { id: "aesp", t: "AESP", sub: "Actividad eléctrica sin pulso", desf: false },
      { id: "org", t: "Ritmo organizado", sub: "Controlar pulso", desf: null }
    ],

    descarga: {
      pasos: ["Reanudar compresiones mientras carga", "Avisar: \"¡Todos afuera!\" y oxígeno lejos", "Descargar y reanudar RCP de inmediato"],
      energia: "Bifásico: la recomendada por el fabricante (120-200 J); si no se conoce, la máxima. Las siguientes, igual o mayor. Monofásico: 360 J."
    },

    farmacos: {
      adrenalina: { f: "adrenalina", n: "Adrenalina", dosis: "1 mg IV/IO", lavado: "en bolo, seguido de 20 ml de solución fisiológica", cada: "cada 3-5 min",
        nodesf: "Lo antes posible en asistolia o AESP", desf: "Después de la 2.ª descarga (si fracasaron las primeras)", trasDescargas: 2 },
      amiodarona1: { f: "amiodarona", n: "Amiodarona", dosis: "300 mg IV/IO en bolo", trasDescargas: 3 },
      amiodarona2: { f: "amiodarona", n: "Amiodarona", dosis: "150 mg IV/IO", trasDescargas: 5 },
      lidocaina1: { f: "lidocaina", n: "Lidocaína", mgkg: [1, 1.5], dosis: "1-1,5 mg/kg IV/IO" },
      lidocaina2: { f: "lidocaina", n: "Lidocaína", mgkg: [0.5, 0.75], dosis: "0,5-0,75 mg/kg IV/IO" }
    },

    viaAerea: {
      sugerirDesdeCiclo: 2,
      txt: "Considerar vía aérea avanzada (intubación o supraglótico) y capnografía",
      tipos: [{ id: "iot", t: "Intubación" }, { id: "sga", t: "Supraglótico" }],
      etco2Bajo: 10,
      etco2Txt: "EtCO₂ bajo o en descenso: revisar la calidad de las compresiones. Un aumento brusco puede indicar RCE."
    },

    hsts: [
      { id: "hipovolemia", t: "Hipovolemia" }, { id: "hipoxia", t: "Hipoxia" },
      { id: "acidosis", t: "Ion hidrógeno (acidosis)" }, { id: "potasio", t: "Hipo/hiperpotasemia" },
      { id: "hipotermia", t: "Hipotermia" }, { id: "neumotorax", t: "Neumotórax a tensión" },
      { id: "taponamiento", t: "Taponamiento cardíaco" }, { id: "toxicos", t: "Tóxicos" },
      { id: "tep", t: "Trombosis pulmonar" }, { id: "coronaria", t: "Trombosis coronaria" }
    ],

    posparo: [
      { id: "via", t: "Vía aérea", m: "Evaluar; colocar o cambiar dispositivo avanzado si hace falta; confirmar con capnografía" },
      { id: "spo2", t: "Oxigenación", m: "FiO₂ 100 % hasta medir SpO₂ confiable; después SpO₂ 90-98 %" },
      { id: "vent", t: "Ventilación", m: "PCO₂ 35-45 mmHg; evitar hiperventilar" },
      { id: "pam", t: "Hemodinamia", m: "PAM ≥ 65 mmHg: volumen o vasopresores según necesidad" },
      { id: "ecg", t: "ECG de 12 derivaciones", m: "Elevación del ST o shock cardiogénico: centro con hemodinamia" },
      { id: "gluc", t: "Glucemia", m: "Evitar < 70 y > 180 mg/dl" },
      { id: "temp", t: "Temperatura", m: "Si no sigue órdenes: control de temperatura 32-37,5 °C; evitar fiebre" },
      { id: "ordenes", t: "¿Sigue órdenes?", m: "Evaluar sin sedación ni bloqueo, si es posible" },
      { id: "causa", t: "Causa del paro", m: "Tratar Hs y Ts; considerar angiografía coronaria de urgencia" },
      { id: "preaviso", t: "Preaviso y traslado", m: "Avisar al centro receptor (ATMIST) y trasladar monitorizado" }
    ],

    finalizar: {
      txt: "La decisión de suspender la reanimación es del médico. Considerar duración, ritmo, causa, EtCO₂ y contexto; ningún valor aislado alcanza para decidir.",
      motivos: ["Sin respuesta a la reanimación avanzada", "Signos de muerte evidente", "Directiva anticipada o decisión documentada", "Otro"]
    }
  };
})();
