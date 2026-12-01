/* =========================================================================
   RECETARIO — versión 2.9
   -------------------------------------------------------------------------
   BORRADOR — REQUIERE VALIDACIÓN DE LA DIRECCIÓN MÉDICA.
   Arma un MODELO de receta para copiar a mano en el recetario de la empresa.
   No emite recetas, no las envía y no guarda datos del paciente.

   Formato de cada renglón (Ley 25.649): nombre genérico, forma farmacéutica,
   concentración y cantidad. La marca va como sugerencia, solo si se verificó
   que existe en Argentina. Las presentaciones se cargaron a partir de
   prospectos y listados argentinos; antes de usar, verificar en el
   Vademécum Nacional de Medicamentos (ANMAT).

   Fuentes:
   [MSAL-IRA]  Algoritmo de manejo ambulatorio de faringitis, sinusitis y otitis.
               Ministerio de Salud de la Nación, 2023 (adultos).
   [SADI-IRA]  Consenso SADI sobre diagnóstico y tratamiento de infecciones de
               vías respiratorias altas. Medicina (B Aires) 2012 (niños).
   [SADI-PIEL] Consenso SADI-SAM-SAD-CACCVE: infecciones de piel y partes
               blandas (2009) y su alerta por SAMR de la comunidad (2011).
   [SAP-PIEL]  SAP. Infecciones de piel y partes blandas en pediatría, parte 2.
               Arch Argent Pediatr 2014;112(2):183-191.
   [SAP-ASMA]  SAP. Asma bronquial en niños ≥ 6 años, actualización 2021.
               Arch Argent Pediatr 2021;119(4):S123-S158.
   [MSAL-GRIPE] MSAL y SAP: oseltamivir en grupos de riesgo, dosis por peso.
   [HTA-2025]  Consenso Argentino de Hipertensión Arterial 2025.
   [ANMAT-PRO] Prospectos aprobados por ANMAT (dosis, máximos, comidas).
   ========================================================================= */

(function () {
  /* ---------------------------------------------------------------- fármacos
     al: palabras de la alergia declarada que lo bloquean · emb: "no" contraindicado en embarazo, "prec" evaluar
     aine: true si es antiinflamatorio (no se sugiere a anticoagulados) · edadMin: años */
  const F = {
    amoxicilina: { g: "Amoxicilina", al: ["amoxi", "penicil", "betalact", "ampicil"] },
    cefalexina: { g: "Cefalexina", al: ["cefalex", "cefalosp", "betalact", "penicil"] },
    azitromicina: { g: "Azitromicina", al: ["azitro", "macrol", "eritrom", "claritro"] },
    claritromicina: { g: "Claritromicina", al: ["claritro", "macrol", "eritrom", "azitro"] },
    tms: { g: "Trimetoprima-sulfametoxazol", al: ["sulfa", "trimetop", "bactrim", "cotrimox"], emb: "prec", edadMin: 0.17 },
    clindamicina: { g: "Clindamicina", al: ["clinda"] },
    cipro_hc_otico: { g: "Ciprofloxacina + hidrocortisona (ótica)", al: ["ciproflox", "quinolon"], edadMin: 1 },
    ibuprofeno: { g: "Ibuprofeno", al: ["ibupro", "aine", "antiinflam", "aspirina", "diclof", "ketorol"], aine: true, emb: "no", edadMin: 0.5 },
    paracetamol: { g: "Paracetamol", al: ["paracet", "acetamin"] },
    metoclopramida: { g: "Metoclopramida", al: ["metoclop", "reliveran"] },
    enalapril: { g: "Enalapril", al: ["enalap", "ieca", "captop"], emb: "no" },
    salbutamol: { g: "Salbutamol", al: ["salbut"] },
    meprednisona: { g: "Meprednisona", al: ["mepred", "cortic"] },
    sro: { g: "Sales de rehidratación oral (fórmula OMS)", al: [] },
    oseltamivir: { g: "Oseltamivir", al: ["oseltam"] }
  };

  /* ---------------------------------------------------------------- renglones reutilizables
     Adulto: pres, marca, cant (texto o {u: unidades por toma, t: tomas por día, d: días}), ind.
     Niño (kg): mgkg por dosis, max por dosis, tomas por día, dias, pres [{t, c: mg/ml, marca, frascos: [ml]}]. */
  const R = {
    ibuprofeno: {
      f: "ibuprofeno", pres: "400 mg comprimidos", marca: "Ibupirac 400, Actron 400", cant: "1 envase x 20",
      ind: "Tomar 1 comprimido cada 8 h con las comidas, si hay dolor, por 3 a 5 días. Máximo 3 por día.",
      kg: { mgkg: 10, max: 400, tomas: 3, frec: "cada 8 h si hay dolor o fiebre", comida: "con comida", pres: [{ t: "suspensión 4 % (40 mg/ml)", c: 40, marca: "Ibupirac 4 %, Actron Pediátrico 4 %", frascos: [100] }, { t: "suspensión 2 % (20 mg/ml)", c: 20, marca: "Ibupirac 2 %", frascos: [90, 200] }], cant: "1 frasco" },
      fuente: "ANMAT-PRO"
    },
    paracetamol: {
      f: "paracetamol", pres: "1 g comprimidos", marca: "Tafirol 1 g", cant: "1 envase x 20",
      ind: "Tomar 1 comprimido cada 8 h si hay dolor o fiebre. Máximo 3 por día.",
      kg: { mgkg: 15, max: 1000, tomas: 4, frec: "cada 6 h si hay dolor o fiebre", comida: "con o sin comida", pres: [{ t: "solución 100 mg/5 ml (20 mg/ml)", c: 20, marca: "Termofren solución", frascos: [120] }, { t: "jarabe 120 mg/5 ml (24 mg/ml)", c: 24, marca: "Tafirol Pediátrico", frascos: [120] }], cant: "1 frasco" },
      fuente: "ANMAT-PRO"
    }
  };
  const alt = (o, extra) => Object.assign({}, o, extra || {});

  /* ---------------------------------------------------------------- esquemas por diagnóstico
     items: renglones. Cada uno puede traer alt (alternativas, se usa la primera que no esté bloqueada),
     opc: true (no se incluye hasta tildarlo) y cuando (texto: en qué caso sí). */
  const ANALGESIA = [R.ibuprofeno, alt(R.paracetamol, { opc: true, cuando: "Si el ibuprofeno no alcanza o no se puede usar" })];
  const ANALG_IBU_ALT = [alt(R.ibuprofeno, { alt: [R.paracetamol] })];

  const ESQ = {
    /* ----- HTA: lo que el usuario usa en domicilio; si ya toma antihipertensivo, retomar (2.7) */
    urg_hta: {
      titulo: "Urgencia hipertensiva sin daño de órgano", cie10: "I10",
      items: [{
        f: "enalapril", pres: "10 mg comprimidos", marca: "Lotrial 10, Glioten 10", cant: "1 envase x 30",
        ind: "Tomar 1 comprimido cada 12 h hasta el control con su médico en 24 a 72 h. Controlar la presión antes.",
        siToma: ["ieca", "ara2", "diur", "bcc", "bb", "alfa"], fuente: "HTA-2025"
      }],
      ordenes: [{ t: "Laboratorio: hemograma, glucemia, urea, creatinina, ionograma y orina completa.", opc: true }, { t: "Electrocardiograma.", opc: true }],
      extra: ["Control de presión con su médico en 24 a 72 h; anotar los valores en casa."]
    },

    /* ----- Trauma leve */
    contusion: { titulo: "Contusión o esguince leve", cie10: "T14.0", items: ANALG_IBU_ALT, extra: ["Hielo envuelto 15–20 min cada 2–3 h las primeras 48 h; elevar y vendaje compresivo suave."] },
    contusion_miembro: { titulo: "Contusión o esguince leve de miembro", cie10: "T14.0", items: ANALG_IBU_ALT, extra: ["Hielo envuelto 15–20 min cada 2–3 h las primeras 48 h; elevar y vendaje compresivo suave."] },
    sosp_fx: {
      titulo: "Traumatismo de miembro, descartar fractura", cie10: "T14.2", items: ANALG_IBU_ALT,
      ordenes: [{ t: "Radiografía de {zona}, frente y perfil. Dx: traumatismo, descartar fractura." }],
      extra: ["No apoyar ni cargar peso hasta la radiografía; hacerla hoy y consultar en guardia o traumatología."]
    },
    contusion_ped: { titulo: "Contusión leve", cie10: "T14.0", items: ANALG_IBU_ALT },
    tec_leve_ped: { titulo: "Traumatismo de cráneo leve", cie10: "S09.9", items: [R.paracetamol] },

    /* ----- Cefaleas: dos variantes */
    migrana: {
      titulo: "Cefalea", cie10: "G44.2",
      variantes: [
        { id: "migr", label: "Migraña", cie10: "G43.9", items: [
          alt(R.ibuprofeno, { ind: "Tomar 1 comprimido al comenzar el dolor; puede repetir cada 8 h con comida. Máximo 3 por día y no más de 10 días por mes.", alt: [alt(R.paracetamol, { ind: "Tomar 1 comprimido al comenzar el dolor; puede repetir cada 8 h. Máximo 3 por día." })] }),
          { f: "metoclopramida", pres: "10 mg comprimidos", marca: "Reliveran", cant: "1 envase x 20", ind: "Si hay náuseas: 1 comprimido 20 minutos antes del analgésico. Máximo 3 por día.", opc: true, cuando: "Si hay náuseas o vómitos", fuente: "ANMAT-PRO" }
        ] },
        { id: "tens", label: "Cefalea tensional", cie10: "G44.2", items: [alt(R.paracetamol, { alt: [R.ibuprofeno] })] }
      ]
    },

    /* ----- Gastroenteritis */
    gea: {
      titulo: "Gastroenteritis aguda", cie10: "A09",
      items: [
        { f: "sro", pres: "sobres para 1 litro", cant: "N° 5 sobres", ind: "Disolver 1 sobre en 1 litro de agua potable. Tomar de a sorbos: 1 vaso después de cada deposición o vómito. Preparar uno nuevo cada 24 h.", fuente: "ANMAT-PRO" },
        { f: "metoclopramida", pres: "10 mg comprimidos", marca: "Reliveran", cant: "1 envase x 20", ind: "Si hay vómitos: 1 comprimido 20 minutos antes de las comidas. Máximo 3 por día.", opc: true, cuando: "Si hay vómitos", fuente: "ANMAT-PRO" },
        alt(R.paracetamol, { opc: true, cuando: "Si hay fiebre o dolor" })
      ],
      extra: ["Dieta liviana y fraccionada; no suspender la alimentación."]
    },
    dia_a: {
      titulo: "Diarrea aguda sin deshidratación (plan A)", cie10: "A09",
      items: [{ f: "sro", pres: "sobres para 1 litro", cant: "N° 5 sobres", indKg: (kg) => `Disolver 1 sobre en 1 litro de agua potable. Dar ${Math.round(kg * 10)} ml (10 ml/kg) después de cada deposición, de a cucharadas. Preparar uno nuevo cada 24 h.`, ind: "Disolver 1 sobre en 1 litro de agua potable. Dar 10 ml por kilo después de cada deposición.", fuente: "ANMAT-PRO" }, alt(R.paracetamol, { opc: true, cuando: "Si hay fiebre" })],
      extra: ["Seguir con la lactancia y la alimentación habitual."]
    },
    gea_vom: {
      titulo: "Gastroenteritis con vómitos, sin deshidratación", cie10: "A09",
      items: [{ f: "sro", pres: "sobres para 1 litro", cant: "N° 5 sobres", indKg: (kg) => `Disolver 1 sobre en 1 litro de agua potable. Dar 5 ml cada 5 minutos y aumentar de a poco; después de cada deposición, ${Math.round(kg * 10)} ml (10 ml/kg). Preparar uno nuevo cada 24 h.`, ind: "Disolver 1 sobre en 1 litro de agua potable. Dar de a cucharadas cada 5 minutos.", fuente: "ANMAT-PRO" }]
    },

    /* ----- Síndrome gripal / vía aérea superior */
    fiebre_vas: {
      titulo: "Síndrome gripal", cie10: "J11.1",
      items: [
        alt(R.paracetamol, { alt: [R.ibuprofeno] }),
        { f: "oseltamivir", pres: "75 mg cápsulas", cant: "N° 10", ind: "Tomar 1 cápsula cada 12 h durante 5 días, con comida.", opc: true, cuando: "Solo grupos de riesgo de influenza, idealmente dentro de las 48 h", kg: { bandas: [[15, 30], [23, 45], [40, 60], [999, 75]], tomas: 2, dias: 5, pres: [{ t: "suspensión 12 mg/ml", c: 12 }], comida: "con comida", menor1: true }, fuente: "MSAL-GRIPE" }
      ],
      extra: ["Abundante líquido y reposo relativo."]
    },
    ira_alta: { ref: "fiebre_vas" },
    iras_ped: { ref: "fiebre_vas" },

    /* ----- Faringoamigdalitis */
    faringitis: {
      titulo: "Faringoamigdalitis aguda", cie10: "J03.9",
      items: [
        { f: "amoxicilina", pres: "500 mg comprimidos", marca: "Amoxidal 500", cant: { u: 2, t: 2, d: 10 }, ind: "Tomar 2 comprimidos juntos cada 12 h durante 10 días, con o sin comida. Completar los 10 días aunque se sienta bien.", fuente: "MSAL-IRA",
          kg: { mgkg: 25, max: 500, tomas: 2, dias: 10, comida: "con o sin comida", pres: [{ t: "suspensión 500 mg/5 ml (100 mg/ml)", c: 100, frascos: [60, 90, 120] }, { t: "suspensión 250 mg/5 ml (50 mg/ml)", c: 50, frascos: [60, 90, 120] }], fuente: "SADI-IRA" },
          alt: [
            { f: "claritromicina", pres: "500 mg comprimidos", cant: { u: 1, t: 2, d: 5 }, ind: "Tomar 1 comprimido cada 12 h durante 5 días.", fuente: "MSAL-IRA", soloAdulto: true },
            { f: "azitromicina", soloNino: true, marca: "Zitromax, Azitrona", fuente: "SADI-IRA", kg: { mgkg: 12, max: 500, tomas: 1, dias: 5, comida: "1 hora antes o 2 horas después de comer", pres: [{ t: "suspensión 200 mg/5 ml (40 mg/ml)", c: 40, frascos: [15, 30] }] } }
          ] },
        alt(R.ibuprofeno, { opc: true, cuando: "Para el dolor de garganta o la fiebre" })
      ],
      ordenes: [{ t: "Exudado de fauces: cultivo para estreptococo β-hemolítico del grupo A.", opc: true }]
    },

    /* ----- Otitis: dos variantes */
    otitis: {
      titulo: "Otitis aguda", cie10: "H66.9",
      variantes: [
        { id: "media", label: "Otitis media aguda", cie10: "H66.9", items: [
          { f: "amoxicilina", pres: "500 mg comprimidos", marca: "Amoxidal 500", cant: { u: 2, t: 3, d: 5 }, ind: "Tomar 2 comprimidos juntos cada 8 h durante 5 días (10 días si es grave), con o sin comida.", fuente: "MSAL-IRA",
            kg: { mgkg: 45, max: 1000, tomas: 2, dias: 10, diasTxt: "10 días en menores de 2 años; 7 días desde los 2", comida: "con o sin comida", pres: [{ t: "suspensión 500 mg/5 ml (100 mg/ml)", c: 100, frascos: [60, 90, 120] }, { t: "suspensión 750 mg/5 ml (150 mg/ml)", c: 150, marca: "Amoxidal Dúo suspensión", frascos: [60, 90] }], fuente: "SADI-IRA" },
            alt: [{ f: "azitromicina", pres: "500 mg comprimidos", marca: "Zitromax, Azitrona", cant: { u: 1, t: 1, d: 3 }, ind: "Tomar 1 comprimido por día durante 3 días, 1 hora antes o 2 horas después de comer.", fuente: "MSAL-IRA",
              kg: { mgkg: 10, max: 500, tomas: 1, dias: 3, comida: "1 hora antes o 2 horas después de comer", pres: [{ t: "suspensión 200 mg/5 ml (40 mg/ml)", c: 40, frascos: [15, 30] }] } }] },
          alt(R.ibuprofeno, { opc: true, cuando: "Para el dolor" })
        ] },
        { id: "externa", label: "Otitis externa", cie10: "H60.9", items: [
          { f: "cipro_hc_otico", pres: "gotas óticas (ciprofloxacina 0,2 % + hidrocortisona 1 %)", marca: "Ciriax Otic", cant: "1 frasco", ind: "Colocar 3 gotas en el oído afectado cada 12 h durante 7 días. Templar el frasco en la mano antes. No usar si hay perforación del tímpano.", fuente: "ANMAT-PRO" },
          alt(R.ibuprofeno, { opc: true, cuando: "Para el dolor" })
        ], extra: ["No mojar el oído durante el tratamiento; no introducir hisopos."] }
      ]
    },

    /* ----- Crisis asmática leve */
    asma_leve: {
      titulo: "Crisis asmática leve", cie10: "J45.9",
      items: [
        { f: "salbutamol", pres: "aerosol 100 mcg por disparo, con aerocámara", marca: "Ventolin", cant: "1 aerosol", ind: "2 a 4 disparos con aerocámara cada 4 a 6 h según los síntomas, por 5 a 7 días. De a un disparo, con 8 a 10 respiraciones cada uno.", fuente: "SAP-ASMA",
          kg: { fijo: "2 a 4 disparos con aerocámara cada 4 h al principio; espaciar a medida que mejora y suspender cuando no tenga síntomas. Si necesita más seguido, consultar.", fuente: "SAP-ASMA" } },
        { f: "meprednisona", pres: "40 mg comprimidos", marca: "Deltisona B 40", cant: { u: 1, t: 1, d: 5 }, ind: "Tomar 1 comprimido por la mañana con el desayuno durante 5 días.", soloAdulto: true, fuente: "ANMAT-PRO" }
      ],
      extra: ["Revisar con su médico el tratamiento de base (corticoide inhalado)."]
    },

    /* ----- Celulitis (motivo nuevo en 2.9) */
    celulitis_leve: {
      titulo: "Celulitis no purulenta", cie10: "L03.9",
      items: [
        { f: "cefalexina", pres: "500 mg comprimidos", marca: "Ceporexín 500, Velexina", cant: { u: 1, t: 4, d: 7 }, ind: "Tomar 1 comprimido cada 6 h durante 7 días, con o sin comida.", fuente: "SADI-PIEL",
          kg: { mgkg: 25, max: 1000, tomas: 4, dias: 7, comida: "con o sin comida", pres: [{ t: "suspensión 500 mg/5 ml (100 mg/ml)", c: 100, marca: "Ceporexín 500 suspensión, Velexina", frascos: [60, 90] }, { t: "suspensión 250 mg/5 ml (50 mg/ml)", c: 50, marca: "Ceporexín 250 suspensión, Velexina", frascos: [60, 90, 120] }], fuente: "SAP-PIEL" },
          alt: [{ f: "clindamicina", pres: "300 mg cápsulas", cant: { u: 1, t: 3, d: 7 }, ind: "Tomar 1 cápsula cada 8 h durante 7 días, con un vaso de agua.", fuente: "SADI-PIEL", soloAdulto: true }] },
        alt(R.ibuprofeno, { opc: true, cuando: "Para el dolor" })
      ],
      extra: ["Marcar con birome el borde del enrojecimiento para ver si avanza.", "Elevar la zona y control en 48 h."]
    },
    celulitis_pur: {
      titulo: "Celulitis purulenta o con riesgo de SAMR de la comunidad", cie10: "L03.9",
      items: [
        { f: "tms", pres: "800/160 mg comprimidos (forte)", cant: { u: 1, t: 2, d: 7 }, ind: "Tomar 1 comprimido cada 12 h durante 7 días, con abundante agua.", fuente: "SADI-PIEL",
          kg: { mgkg: 5, max: 160, tomas: 2, dias: 7, unidad: "mg de trimetoprima", comida: "con abundante agua", pres: [{ t: "suspensión 40/200 mg por 5 ml (8 mg/ml de trimetoprima)", c: 8, frascos: [60, 100] }], fuente: "SAP-PIEL" },
          alt: [{ f: "clindamicina", pres: "300 mg cápsulas", cant: { u: 1, t: 3, d: 7 }, ind: "Tomar 1 cápsula cada 8 h durante 7 días, con un vaso de agua.", fuente: "SADI-PIEL", soloAdulto: true }] },
        { f: "cefalexina", pres: "500 mg comprimidos", marca: "Ceporexín 500, Velexina", cant: { u: 1, t: 4, d: 7 }, ind: "Tomar 1 comprimido cada 6 h durante 7 días (cubre estreptococo, que el TMS cubre poco).", opc: true, cuando: "Si además hay celulitis alrededor (estreptococo)", fuente: "SADI-PIEL",
          kg: { mgkg: 25, max: 1000, tomas: 4, dias: 7, comida: "con o sin comida", pres: [{ t: "suspensión 500 mg/5 ml (100 mg/ml)", c: 100, frascos: [60, 90] }] } },
        alt(R.ibuprofeno, { opc: true, cuando: "Para el dolor" })
      ],
      extra: ["Si hay absceso, necesita drenaje.", "Control en 48 h."]
    },

    /* ----- Lumbalgia */
    lumbalgia: { titulo: "Lumbalgia mecánica aguda", cie10: "M54.5", items: [alt(R.ibuprofeno, { ind: "Tomar 1 comprimido cada 8 h con las comidas durante 5 a 7 días. Máximo 3 por día.", alt: [R.paracetamol] })], extra: ["Mantenerse activo; calor local 20 minutos 3 veces por día."] },
    lumbociatalgia: { ref: "lumbalgia", titulo: "Lumbociatalgia sin déficit", cie10: "M54.4" }
  };

  /* Órdenes frecuentes para agregar a mano */
  const ORDENES = [
    "Radiografía de {zona}, frente y perfil.",
    "Laboratorio: hemograma, glucemia, urea, creatinina, ionograma.",
    "Orina completa y urocultivo.",
    "Electrocardiograma.",
    "Exudado de fauces: cultivo para estreptococo β-hemolítico del grupo A."
  ];

  const FUENTES = {
    "MSAL-IRA": "MSAL 2023: faringitis, sinusitis y otitis (adultos)",
    "SADI-IRA": "Consenso SADI de infecciones respiratorias altas, Medicina (B Aires) 2012",
    "SADI-PIEL": "Consenso SADI-SAM-SAD-CACCVE de piel y partes blandas",
    "SAP-PIEL": "SAP 2014: piel y partes blandas en pediatría",
    "SAP-ASMA": "SAP 2021: asma en niños ≥ 6 años",
    "MSAL-GRIPE": "MSAL y SAP: oseltamivir en grupos de riesgo",
    "HTA-2025": "Consenso Argentino de HTA 2025",
    "ANMAT-PRO": "Prospecto aprobado por ANMAT"
  };

  window.RECETARIO = { F, ESQ, ORDENES, FUENTES };
})();
