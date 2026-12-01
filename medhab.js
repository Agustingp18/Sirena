/* =========================================================================
   MEDICACIÓN HABITUAL — versión 2.7
   -------------------------------------------------------------------------
   BORRADOR — REQUIERE VALIDACIÓN DE LA DIRECCIÓN MÉDICA.
   Qué hace:
     · el médico marca la medicación habitual por grupo (o la escribe y la app
       reconoce el grupo por el nombre del fármaco);
     · según el motivo y lo evaluado, la app SUGIERE ajustes transitorios hasta
       que lo vea su médico: saltear o suspender, retomar lo abandonado, o advertir.
       Nada pasa a la indicación ni a la historia hasta que el médico lo tilda;
     · cruza la medicación habitual con lo indicado del maletín y la receta,
       igual que las alergias.
   Lo que NO hace: titular (subir dosis, ajustar unidades de insulina) ni cambiar
   el esquema crónico.

   Fuentes:
   [HTA-2025]   Consenso Argentino de Hipertensión Arterial 2025. SAC, FAC, SAHA.
                Rev Argent Cardiol 2025;93(supl 10). HTA severa sin daño de
                órgano blanco en emergencias (tratar el desencadenante, iniciar o
                ajustar el tratamiento oral con descenso gradual, seguimiento
                ambulatorio); adultos mayores (desprescripción progresiva si
                PAS < 130 o hipotensión ortostática; betabloqueantes,
                vasodilatadores y alfabloqueantes asociados a hipotensión
                ortostática); AINE como causa de HTA.
   [MSAL-DM2]   Guía de práctica clínica nacional sobre prevención, diagnóstico y
                tratamiento de la DM2. Ministerio de Salud de la Nación, 2019.
                Glibenclamida y riesgo de hipoglucemia; metformina contraindicada
                con hipoperfusión o inestabilidad hemodinámica; automonitoreo en
                enfermedad aguda y con glucocorticoides sistémicos.
   [ANMAT-PRO]  Prospectos aprobados por ANMAT: metformina (Glucophage XR, Elea:
                la deshidratación expone a acidosis láctica); diclofenac
                (Dioxaflex, Bagó: potencia anticoagulantes, reduce el efecto de
                diuréticos, vigilar función renal en ancianos y con diuréticos);
                dinitrato de isosorbide (Medocor, Roemmers: contraindicado con
                sildenafil, tadalafil, vardenafil); metoclopramida (Reliveran,
                Gador: contraindicada con levodopa y agonistas dopaminérgicos);
                lorazepam (Trapax, Pfizer: la suspensión brusca puede dar
                abstinencia).
   [KDIGO-2024] Guía KDIGO 2024 de ERC, versión en castellano (Nefrología
                Latinoamericana, SLANH): "días de enfermedad", suspender
                transitoriamente sulfonilureas, IECA, diuréticos, metformina,
                ARA II, AINE e iSGLT2 en enfermedad aguda deshidratante.
                FUENTE NO ARGENTINA: no se encontró consenso argentino equivalente.
   [FDA-2016]   FDA, advertencia de recuadro 2016: opioides con benzodiacepinas.
                FUENTE NO ARGENTINA.
   [CAIDAS-AR]  Fajreldines A, Pellizzari M. Caídas de ancianos hospitalizados:
                polifarmacia y prescripción inapropiada. Medicina (B Aires)
                2025;85:543.
   ========================================================================= */

(function () {
  /* ---------------------------------------------------------------- grupos */
  /* ch: texto del botón · n: cómo se nombra en una frase · kw: nombres que lo reconocen en el texto libre */
  const GRUPOS = [
    { id: "ieca", ch: "IECA", n: "el IECA", kw: ["enalapril", "lisinopril", "ramipril", "perindopril", "quinapril", "captopril", "ieca"] },
    { id: "ara2", ch: "ARA II", n: "el ARA II", kw: ["losartan", "valsartan", "telmisartan", "irbesartan", "olmesartan", "candesartan"] },
    { id: "diur", ch: "Diurético", n: "el diurético", kw: ["hidroclorotiazida", "clortalidona", "indapamida", "furosemida", "espironolactona", "amilorida", "torasemida", "diuretico"] },
    { id: "bcc", ch: "Bloq. cálcico", n: "el bloqueante cálcico", kw: ["amlodipina", "nifedipina", "diltiazem", "verapamilo", "lercanidipina"] },
    { id: "bb", ch: "Betabloqueante", n: "el betabloqueante", kw: ["atenolol", "bisoprolol", "carvedilol", "propranolol", "metoprolol", "nebivolol"] },
    { id: "alfa", ch: "Alfabloqueante", n: "el alfabloqueante", kw: ["doxazosina", "tamsulosina", "prazosina", "terazosina", "alfuzosina"] },
    { id: "nitrato", ch: "Nitrato", n: "el nitrato", kw: ["isosorbide", "isosorbida", "dinitrato", "mononitrato", "nitroglicerina"] },
    { id: "metf", ch: "Metformina", n: "la metformina", kw: ["metformina"] },
    { id: "sulfo", ch: "Sulfonilurea", n: "la sulfonilurea", kw: ["glibenclamida", "glimepirida", "gliclazida", "glipizida"] },
    { id: "isglt2", ch: "iSGLT2 (gliflozina)", n: "la gliflozina", kw: ["dapagliflozina", "empagliflozina", "canagliflozina", "gliflozina"] },
    { id: "insulina", ch: "Insulina", n: "la insulina", kw: ["insulina", "nph", "glargina", "detemir", "degludec", "lispro", "aspart", "glulisina"] },
    { id: "acoag", ch: "Anticoagulante", n: "el anticoagulante", kw: ["acenocumarol", "sintrom", "warfarina", "apixaban", "rivaroxaban", "dabigatran", "edoxaban"] },
    { id: "antiag", ch: "Antiagregante", n: "el antiagregante", kw: ["aspirina", "aas", "clopidogrel", "prasugrel", "ticagrelor"] },
    { id: "aine", ch: "AINE", n: "el antiinflamatorio", kw: ["ibuprofeno", "diclofenac", "diclofenaco", "naproxeno", "ketorolac", "meloxicam", "piroxicam", "ketoprofeno", "celecoxib", "etoricoxib"] },
    { id: "bzd", ch: "Benzodiacepina", n: "la benzodiacepina", kw: ["clonazepam", "alprazolam", "lorazepam", "diazepam", "bromazepam", "midazolam", "clobazam"] },
    { id: "opioide", ch: "Opioide", n: "el opioide", kw: ["tramadol", "morfina", "oxicodona", "codeina", "metadona", "fentanilo", "tapentadol", "buprenorfina"] },
    { id: "psico", ch: "Antipsicótico o antidepresivo", n: "el psicofármaco", kw: ["quetiapina", "risperidona", "olanzapina", "haloperidol", "aripiprazol", "sertralina", "escitalopram", "citalopram", "fluoxetina", "paroxetina", "amitriptilina", "venlafaxina", "duloxetina", "mirtazapina", "trazodona", "litio"] },
    { id: "parkinson", ch: "Antiparkinsoniano", n: "el antiparkinsoniano", kw: ["levodopa", "carbidopa", "pramipexol", "ropinirol", "rasagilina"] },
    { id: "ip5", ch: "Sildenafil o tadalafil", n: "el sildenafil o tadalafil", kw: ["sildenafil", "tadalafil", "vardenafil"] },
    { id: "cortic", ch: "Corticoide", n: "el corticoide", kw: ["meprednisona", "prednisona", "dexametasona", "betametasona", "metilprednisolona", "deflazacort", "hidrocortisona"] }
  ];
  const ANTIHTA = ["ieca", "ara2", "diur", "bcc", "bb", "alfa"];

  /* ---------------------------------------------------------------- banderas que marca la medicación habitual
     (las mismas que ya marcaban las preguntas Sí/No de cada guía) */
  const BANDERAS = {
    hipotension: { grupos: [...ANTIHTA, "nitrato"], flag: "hp9" },
    sincope: { grupos: ANTIHTA, flag: "si9" },
    calor: { grupos: ["diur", "ieca", "ara2", "bb", "bcc", "psico"], flag: "gc5" },
    hipoglucemia: { grupos: ["sulfo"], flag: "g2" }
  };

  /* ---------------------------------------------------------------- ajustes transitorios sugeridos
     c: contexto que arma la app { motivo, g (respuestas), dx, ortost (bool), tas (número o null) }
     tipo: suspender · retomar · advertir. Un fármaco recibe un solo "suspender" (el primero que aplique). */
  const deshidratado = (c) =>
    ["calor", "deshidratacion"].includes(c.motivo) ||
    (c.motivo === "abdomen" && c.dx === "gea") ||
    (c.motivo === "hipotension" && c.g.hp_perd === "Sí") ||
    (c.motivo === "mareo" && c.g.mr_liq === "Sí") ||
    (c.motivo === "dolor_general" && c.g.dg_hidr === "Deshidratado") ||
    (c.motivo === "hiperglucemia" && c.g.hy_hidr === "Mucosas secas");
  const presionBaja = (c) =>
    c.motivo === "hipotension" ||
    (["sincope", "mareo", "caida"].includes(c.motivo) && (c.ortost || (c.tas !== null && c.tas < 100) || c.g.mr_parar === "Sí"));

  const AJUSTES = [
    {
      id: "deshid", tipo: "suspender", grupos: ["metf", "ieca", "ara2", "diur", "isglt2", "aine", "sulfo"], cuando: deshidratado,
      txt: (n) => `Mientras tenga vómitos, diarrea o no pueda tomar líquido: no tomar ${n}. Retomarlo cuando coma y tome líquido normalmente; control con su médico en 24–48 h.`,
      fuente: (g) => (g === "metf" ? "MSAL-DM2 · ANMAT-PRO · KDIGO-2024" : "KDIGO-2024")
    },
    {
      id: "hipot", tipo: "suspender", grupos: ["ieca", "ara2", "diur", "bcc", "alfa"], cuando: presionBaja,
      txt: (n) => `No tomar ${n} hasta controlar la presión con su médico en 24–48 h.`,
      fuente: () => "HTA-2025"
    },
    {
      id: "hipot_bb", tipo: "advertir", grupos: ["bb", "nitrato"], cuando: presionBaja,
      txt: (n) => `Consultar a su médico en 24–48 h por ${n} y la presión baja; no suspenderlo sin indicación.`,
      fuente: () => "HTA-2025"
    },
    {
      id: "hta_ret", tipo: "retomar", grupos: ANTIHTA, cuando: (c) => c.motivo === "hta" && c.g.ht_adh === "La dejó o la olvidó",
      txt: (n) => `Retomar ${n} hoy, en la dosis que tenía indicada, y control de presión con su médico en 24–72 h.`,
      fuente: () => "HTA-2025"
    },
    {
      id: "hta_aine", tipo: "advertir", grupos: ["aine"], cuando: (c) => c.motivo === "hta",
      txt: (n) => `Evitar ${n}: los antiinflamatorios pueden subir la presión. Para el dolor, paracetamol.`,
      fuente: () => "HTA-2025"
    },
    {
      id: "hipo_ins", tipo: "advertir", grupos: ["insulina"], cuando: (c) => c.motivo === "hipoglucemia",
      txt: () => "Antes de la próxima dosis de insulina, asegurarse de haber comido; si no puede comer, consultar antes de aplicarla. Revisar la dosis con su médico en 48 h.",
      fuente: () => "MSAL-DM2"
    },
    {
      id: "hiper_cort", tipo: "advertir", grupos: ["cortic"], cuando: (c) => c.motivo === "hiperglucemia",
      txt: (n) => `Mientras tome ${n}, controlar la glucemia (automonitoreo) y consultar a su médico en 24–48 h.`,
      fuente: () => "MSAL-DM2"
    },
    {
      id: "caida_rev", tipo: "advertir", grupos: ["bzd", "psico", "opioide", "alfa"], cuando: (c) => c.motivo === "caida",
      txt: (n, g) => `Revisar con su médico en 24–48 h ${n}: puede contribuir a las caídas.${g === "bzd" ? " No suspenderlo de golpe (riesgo de abstinencia)." : ""}`,
      fuente: (g) => (g === "bzd" ? "CAIDAS-AR · ANMAT-PRO" : g === "alfa" ? "CAIDAS-AR · HTA-2025" : "CAIDAS-AR")
    }
  ];
  /* Motivos en los que vale la pena cargar la medicación habitual (se avisa si está vacía) */
  const MOTIVOS = ["hipotension", "sincope", "mareo", "caida", "calor", "deshidratacion", "abdomen", "hta", "hipoglucemia", "hiperglucemia", "dolor_general"];

  /* ---------------------------------------------------------------- interacciones con lo indicado
     f: fármacos del maletín · rx: texto de la receta · nivel "no" bloquea (como una alergia), "prec" avisa */
  const AINE_F = ["diclofenac", "ketorolac", "aas"];
  const AINE_RX = /ibuprofeno|diclofenac|ketorolac|naproxeno|aspirina|\baas\b/i;
  const INTER = [
    { id: "aine_acoag", f: AINE_F, rx: AINE_RX, grupos: ["acoag", "antiag"], acoagSN: true, nivel: "prec",
      txt: "Anticoagulado o antiagregado: el AINE aumenta el riesgo de sangrado. Preferir paracetamol o dipirona.", fuente: "ANMAT-PRO" },
    { id: "aine_renal", f: AINE_F, rx: AINE_RX, grupos: ["diur", "ieca", "ara2"], nivel: "prec",
      txt: "Con diurético, IECA o ARA II: el AINE puede empeorar la función renal (más si es mayor o está deshidratado) y reduce el efecto del diurético.", fuente: "ANMAT-PRO" },
    { id: "meto_park", f: ["metoclopramida"], grupos: ["parkinson"], nivel: "no",
      txt: "Toma antiparkinsonianos: metoclopramida contraindicada (antagonismo con levodopa). Usar otro antiemético.", fuente: "ANMAT-PRO" },
    { id: "nitr_ip5", f: ["dinitrato"], grupos: ["ip5"], nivel: "no",
      txt: "Toma sildenafil, tadalafil o vardenafil: nitratos contraindicados (hipotensión grave).", fuente: "ANMAT-PRO" },
    { id: "bzd_dep", f: ["lorazepam", "diazepam", "midazolam"], grupos: ["opioide", "bzd"], nivel: "prec",
      txt: "Ya toma benzodiacepinas u opioides: más riesgo de sedación y depresión respiratoria. Dosis mínima y vigilar.", fuente: "FDA-2016" },
    { id: "opi_dep", f: ["fentanilo"], grupos: ["bzd"], nivel: "prec",
      txt: "Toma benzodiacepinas: más riesgo de sedación y depresión respiratoria. Dosis mínima y vigilar.", fuente: "FDA-2016" },
    { id: "cort_dbt", f: ["dexametasona", "hidrocortisona", "meprednisona"], grupos: ["metf", "sulfo", "insulina", "isglt2"], nivel: "prec",
      txt: "Diabético: el corticoide sube la glucemia. Indicar automonitoreo.", fuente: "MSAL-DM2" }
  ];
  /* Grupo de cada fármaco del maletín: avisa si ya toma uno del mismo grupo */
  const MAL_GRUPO = {
    captopril: "ieca", enalapril: "ieca", amlodipina: "bcc", nifedipina: "bcc", furosemida: "diur", labetalol: "bb",
    lorazepam: "bzd", diazepam: "bzd", midazolam: "bzd", fentanilo: "opioide", diclofenac: "aine", ketorolac: "aine",
    dinitrato: "nitrato", dexametasona: "cortic", hidrocortisona: "cortic", meprednisona: "cortic", aas: "antiag"
  };

  const FUENTES = {
    "HTA-2025": "Consenso Argentino de HTA 2025 (SAC · FAC · SAHA)",
    "MSAL-DM2": "Guía nacional de DM2, MSAL 2019",
    "ANMAT-PRO": "Prospecto aprobado por ANMAT",
    "KDIGO-2024": "KDIGO 2024, días de enfermedad (no argentina)",
    "FDA-2016": "FDA 2016 (no argentina)",
    "CAIDAS-AR": "Medicina (B Aires) 2025;85:543"
  };

  window.MEDHAB = { GRUPOS, BANDERAS, AJUSTES, MOTIVOS, INTER, MAL_GRUPO, FUENTES };
})();
