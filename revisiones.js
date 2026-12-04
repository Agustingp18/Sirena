/* =========================================================================
   Sirena — tabla de revisión del contenido clínico
   -------------------------------------------------------------------------
   Una línea por motivo. La completa el comité de contenido (Dirección Médica
   y médicos revisores), no el programador.
     estado:  "borrador"  → escrito, sin revisión institucional
              "revisado"  → lo revisó al menos un médico distinto del autor
              "aprobado"  → aprobado por la Dirección Médica para uso asistencial
     fecha:   AAAA-MM-DD de la última revisión
     revisor: iniciales o cargo (sin datos personales innecesarios)
     nota:    observaciones del comité
   Cada atención registra el estado y la huella del contenido usado, así se
   puede saber qué versión exacta vio el médico en ese momento.
   ========================================================================= */
window.REVISIONES = {
  formato: 1,
  motivos: {
    "disnea"                  : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dificultad respiratoria
    "abdomen"                 : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dolor abdominal
    "hta"                     : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Pico de presión
    "neuro"                   : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Foco neurológico / vértigo
    "lumbar"                  : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dolor lumbar / trauma leve
    "torax"                   : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dolor torácico
    "fiebre"                  : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Fiebre / síndrome febril
    "hipoglucemia"            : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Hipoglucemia
    "hiperglucemia"           : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Hiperglucemia
    "hipotension"             : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Hipotensión / presión baja
    "mareo"                   : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Mareo
    "calor"                   : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Golpe de calor / agotamiento por calor
    "trauma_escuela"          : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Golpe o trauma leve en la escuela
    "celulitis"               : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Celulitis o infección de piel
    "trauma_miembro"          : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Trauma de miembro (tobillo, rodilla, brazo, muñeca)
    "tec_adulto"              : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Golpe en la cabeza (TEC) en adulto
    "metrorragia"             : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Hemorragia vaginal
    "dolor_general"           : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dolor generalizado / malestar inespecífico
    "sensorio"                : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Confusión / alteración del sensorio
    "alergia"                 : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Reacción alérgica
    "cefalea"                 : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Cefalea
    "agitacion"               : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Agitación psicomotriz
    "sincope"                 : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Síncope / desmayo
    "convulsion"              : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Convulsión
    "intoxicacion"            : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Intoxicación
    "epistaxis"               : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Epistaxis
    "ansiedad"                : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Crisis de ansiedad / conversiva
    "itu"                     : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Síntomas urinarios
    "garganta_oido"           : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dolor de garganta / oído
    "dental"                  : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Dolor dental
    "herida"                  : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Herida cortante
    "quemadura"               : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Quemadura
    "hemorragia_dig"          : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Hemorragia digestiva
    "deshidratacion"          : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Deshidratación / decaimiento en adulto mayor
    "caida"                   : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Caída en adulto mayor
    "ic"                      : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Insuficiencia cardíaca descompensada
    "palpitaciones"           : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Palpitaciones
    "retencion"               : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Retención urinaria
    "embarazo"                : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Embarazada con síntomas
    "mordedura"               : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Mordedura de animal
    "picadura"                : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Picadura (alacrán, araña, abeja)
    "fiebre_ped"              : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Fiebre en el niño
    "laringitis"              : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Laringitis (crup)
    "bronquiolitis"           : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Bronquiolitis y sibilancias del lactante
    "conv_febril"             : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Convulsión febril
    "diarrea_ped"             : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Diarrea y vómitos en el niño
    "rcp_guiada"              : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // RCP guiada del adulto (rcp_guiada.js)
    "general"                 : { estado: "borrador", fecha: "", revisor: "", nota: "" }, // Manejo general por aparato
  }
};
