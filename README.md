# Sirena — Soporte a la decisión prehospitalaria

PWA offline para médicos de ambulancia en la Provincia de Buenos Aires.
Flujo: **código de despacho + motivo → banderas rojas → derivación o resolución domiciliaria**, con cruce automático contra el maletín disponible.

> **Estado: borrador v1.0.** Los protocolos deben ser revisados y aprobados por la Dirección Médica del servicio antes del uso asistencial. Es una herramienta de apoyo: la decisión final es del médico actuante.

## Stack

| Elección | Por qué |
|---|---|
| HTML + CSS + JavaScript sin frameworks | Carga en < 100 KB total, arranque instantáneo en gama media, sin paso de compilación. |
| PWA (manifest + service worker) | Se instala desde Chrome como app, abre a pantalla completa y funciona sin señal. |
| Datos en archivos JS planos | El equipo médico edita protocolos sin tocar la lógica. |
| `localStorage` | El maletín editado queda guardado en el teléfono. |

## Estructura

```
sirena/   (todos los archivos en la raíz, sin carpetas: así se suben fácil desde la web de GitHub)
├── index.html · styles.css
├── app_datos.js             Constantes, columnas de la planilla y valores normales
├── app_estado.js            Estado de la atención, guardado, registro y envío, privacidad y huella del contenido
├── app_motor.js             Motor clínico: búsqueda, signos vitales → banderas, NEWS2, guía, alergias, medicación habitual
├── app_recetario.js         Recetario: esquemas, bloqueos, dosis por peso, hoja para copiar
├── app_hc.js                Historia clínica, presuntivos y fila del registro
├── app_ui.js                Piezas de interfaz: evaluación, escalas, fases, contador de FC y FR
├── app_vistas.js            Pantallas
├── app_rcp.js               RCP guiada: reloj, metrónomo, ritmos, fármacos, rotación, posparo y registro (v2.12)
├── app_eventos.js           Navegación, eventos y arranque (va último)
├── sw.js · manifest.webmanifest · icon-192.png · icon-512.png · icon-maskable-512.png
├── protocolos.js            10 motivos base: banderas, soporte, diagnósticos, tratamientos
├── protocolos_ampliados.js  20 motivos frecuentes más
├── protocolos_pediatricos.js 5 motivos pediátricos con dosis por peso
├── protocolos_frecuentes.js 9 motivos frecuentes (v2.0) y banderas XABCDE
├── presuntivos.js           Diagnósticos presuntivos: sindrómico por motivo y sospechas por bandera, con CIE-10
├── medhab.js                Medicación habitual (v2.7): grupos, ajustes transitorios e interacciones
├── guias.js                 Guía por motivo: SAMPLE, OPQRST, preguntas clave, constatar y escalas
├── recetario.js             Recetario (v2.9): modelo de receta, esquemas por diagnóstico y órdenes
├── apps_script.gs           Script para la planilla (envío automático; no lo usa la app)
├── manejo_general.js        Banderas por aparato y tratamiento sintomático
├── maletin.js               Catálogo editable del maletín
├── soporte_vital.js         BLS · ACLS · PALS · PHTLS + calculadora pediátrica
├── fichas.js                Fichas: pediatría por peso, intubación, TEC pediátrico, preeclampsia, embarazo
├── rcp_guiada.js            Contenido de la RCP guiada del adulto: tiempos, dosis, Hs y Ts, posparo (v2.12)
├── revisiones.js            Estado de revisión de cada motivo (v2.10): lo completa el comité de contenido
├── pruebas/                 Pruebas automáticas (v2.10): integridad del contenido y flujos en navegador
└── .github/workflows/       Corre las pruebas en cada subida y publica solo si pasan
```

## Publicar en GitHub Pages (gratis)

1. Crear una cuenta en https://github.com si no la tenés.
2. Botón **New** (nuevo repositorio) → nombre `sirena` → **Public** → **Create repository**.
3. En el repositorio nuevo: **uploading an existing file** (o *Add file → Upload files*).
4. Descomprimir el ZIP y arrastrar **el contenido** de la carpeta `sirena` (todos los archivos), no la carpeta en sí. **Commit changes**.
5. **Settings → Pages** → en *Build and deployment*, *Source*: **Deploy from a branch** → rama `main`, carpeta `/ (root)` → **Save**.
6. En uno o dos minutos la app queda en `https://<tu-usuario>.github.io/sirena/`.

GitHub Pages es gratis con repositorio público. Para usarlo con un repositorio privado hace falta un plan pago (Pro o superior). El repositorio no contiene datos de pacientes ni el link de la planilla de registro.

**Actualizar la app**: subir los archivos modificados al repositorio (*Add file → Upload files*, reemplazan a los anteriores), cambiar en `sw.js` el número de `const CACHE = "sirena-vN"` y en `version.json` la versión. Los teléfonos muestran el aviso de versión nueva al abrir la app con conexión.

## Instalar en el teléfono

**Android (Chrome)**
1. Abrir `https://<tu-usuario>.github.io/sirena/` en Chrome, con conexión.
2. Menú ⋮ → **Instalar app** (o **Agregar a pantalla principal**).
3. Aparece el ícono de la ambulancia. Desde ahí abre a pantalla completa y funciona sin señal.

**iPhone (Safari)**: abrir el link en Safari → botón Compartir → **Agregar a inicio**.

Primera vez en el teléfono: cargar el maletín real (pantalla Maletín) y pegar el link de la planilla en la pantalla Registro. Ambas cosas quedan guardadas en ese teléfono.

**Prueba local**: `python3 -m http.server 8080` en la carpeta y abrir `http://localhost:8080`.

## Cómo se evalúa (versión 2.0)

1. **Motivo**: se escribe como lo pasaron en el despacho; el buscador entiende sinónimos y errores de tipeo. Abajo están los frecuentes y la lista completa de la A a la Z.
2. **Evaluación primaria XABCDE** [PHTLS]: todo normal con un toque; tocar una letra muestra sus hallazgos. Si hay uno rojo, aparece "Paciente crítico: cargar y llevar".
3. **Signos vitales** con NEWS2 e índice de shock calculados solos.
4. **Guía del motivo**: interrogatorio SAMPLE, OPQRST si hay dolor, preguntas clave, qué constatar y escalas (Cincinnati, regla canadiense de TC, PECARN, qSOFA, NEWS2, ortostatismo, RASS). Las respuestas marcan solas las banderas que correspondan.
5. **Decisión**: traslado (con preaviso ATMIST para copiar) o domicilio.

Todo lo cargado arma la historia clínica en el orden del papel. Al final, la app propone hasta 3 diagnósticos presuntivos redactados en forma sindrómica, con lo que justifica el traslado como "a descartar" y su código CIE-10; se pueden sacar, agregar o escribir otro. Las alergias declaradas bloquean el fármaco del maletín.

## Versión 2.12 (RCP guiada del adulto)

Pedido de uso real: después de la práctica de ACLS con simuladores, una guía para el líder del equipo durante el paro.

- **Pestaña RCP → "RCP guiada · adulto".** Se arma el equipo con un toque (enfermero/a y médico/a; se puede sumar un familiar o testigo que solo comprime) y "Empezar RCP" arranca el reloj.
- **Arriba, siempre a la vista:** tiempo del paro, cuenta regresiva del ciclo de 2 min, metrónomo (110/min) con el conteo de compresiones, quién comprime y quién entra después.
- **Metrónomo con sonido y destello.** Sin vía aérea avanzada cuenta 30 y pide "2 ventilaciones" (con pausa); con intubación o supraglótico marca una ventilación cada 6 s sin pausar las compresiones.
- **Algoritmo paso a paso:** monitor conectado → ¿qué ritmo tiene? (FV, TV sin pulso, asistolia, AESP, ritmo organizado → ¿pulso?) → descarga con la energía → RCP 2 min. A los 1:45 avisa que se prepare el análisis y el cambio de compresor; a los 2:00 pasa solo al análisis y rota al compresor. Si la pausa supera los 10 s, avisa.
- **Fármacos según el reloj:** adrenalina lo antes posible en asistolia/AESP y después de la 2.ª descarga en FV/TV; luego cuenta 3-5 min (se puede repetir / atrasada). Amiodarona 300 mg tras la 3.ª descarga y 150 mg tras la 5.ª, o lidocaína por peso. Avisa si no está en el maletín o hay alergia declarada.
- Acceso IV/IO, vía aérea avanzada, EtCO₂ y Hs y Ts para tildar.
- **Salidas:** RCE → lista de atención posparo con metas (AHA 2025) y "Volvió a paro". "Finalizar" pide motivo y registra la hora.
- **Registro con hora de cada evento** (ritmos, descargas, fármacos, cambios de compresor). Va a la HC ("Reanimación" y "Registro de RCP"), a la columna RCP de la planilla y a la de medicación. "Deshacer" vuelve atrás el último toque.
- Si la app se recarga en medio del paro, vuelve sola a la pantalla del paro con el mismo reloj.
- Contenido en `rcp_guiada.js` (datos, sin código). Fuente: AHA 2025 con contraste ERC 2025 (no argentina: no hay guía 2025 propia del Consejo Argentino de Resucitación). Estado "borrador" en `revisiones.js`.
- Notas: la versión se guarda como "v2.12.0" para que Sheets no la convierta en fecha.
- La integridad ahora falla si dos archivos `app_*.js` declaran el mismo nombre.

## Versión 2.11 (código ordenado)

- `app.js` (2.350 líneas) quedó repartido en 8 archivos `app_*.js` por tema. Se cargan en orden desde `index.html` y comparten los mismos nombres, así que no hace falta compilar nada. El código es idéntico token por token al de la 2.10: solo cambió dónde vive cada parte.
- Prueba nueva `flujos_211.py`: abre todas las pantallas, sin caso y con un caso en curso, y falla ante cualquier error de JavaScript o archivo faltante.
- Corregido: abrir `#ficha` sin indicar cuál rompía la pantalla, y abrir una ficha por su link salteaba los términos de uso.
- GitHub Actions actualizado a versiones con Node 24 (sin el aviso de Node 20).

## Versión 2.10 (cimientos para escalar)

- **Términos de uso**: se aceptan la primera vez y se releen desde Registro. Si cambian, se vuelven a pedir.
- **Clave en el envío**: el script de la planilla rechaza filas sin la clave. Se configura en dos lugares:
  1. Apps Script → Configuración del proyecto → Propiedades del script → `CLAVE` = una frase larga.
     Pegar también el `apps_script.gs` nuevo e implementar una versión nueva (mismo link).
  2. Sirena → Registro → Clave: la misma frase.
  Mientras el script no tenga clave, sigue aceptando todo y la app avisa al probar la conexión.
- **Filtro de datos**: DNI, CUIL, teléfonos y correos escritos en texto libre se reemplazan por `[dato borrado]` antes de salir del teléfono (motivo escrito, XABCDE, paciente, internación, medicación y notas). La historia en pantalla no se toca.
- **Atención sin terminar**: se puede retomar hasta 12 h; después se borra del teléfono.
- **Contenido usado** (columna AP): motivo, huella del contenido y estado de revisión, por ejemplo `hta@a6b9192c · Borrador`. La huella cambia si cambia cualquier cosa del protocolo, la guía o el recetario de ese motivo.
- **`revisiones.js`**: una línea por motivo con estado (borrador, revisado, aprobado), fecha y revisor. La pantalla del motivo lo muestra. Las pruebas fallan si un motivo aprobado no tiene fecha y revisor.

### Pruebas automáticas

```
pip install playwright && python -m playwright install chromium
bash pruebas/correr.sh
```

En GitHub corren solas en cada subida (pestaña **Actions**). Para que **no se publique nada que falle**: Settings → Pages → Source: **GitHub Actions** (una sola vez). Si queda en "Deploy from a branch", las pruebas corren igual pero solo avisan.

## Recetario (versión 2.9)

En Decidir (domicilio), el bloque 2 arma un **modelo de receta para copiar a mano** en el recetario de la empresa. No emite ni envía recetas, y no guarda datos del paciente.

- **Renglones según la Ley 25.649:** genérico, forma farmacéutica, concentración y cantidad; la marca va como sugerencia, solo si se verificó que existe en Argentina. Debajo de cada renglón, la indicación para el paciente (cada cuánto, cuántos días, con o sin comida), que se puede corregir.
- **Esquemas por diagnóstico** (`recetario.js`): HTA, trauma leve, migraña y cefalea tensional, gastroenteritis, síndrome gripal (oseltamivir opcional en grupos de riesgo), faringoamigdalitis, otitis media y externa, crisis asmática leve, celulitis no purulenta y purulenta, y lumbalgia.
- **En niños** calcula la dosis por peso, la pasa a ml de la suspensión disponible y calcula cuántos frascos hacen falta.
- **Controles:** con alergia, embarazo, anticoagulación, edad o un antiparkinsoniano, pasa solo a la alternativa y dice por qué. Si ya toma un antihipertensivo, indica retomarlo en vez de sumar enalapril.
- **Órdenes de estudios** sugeridas, más otras que se agregan a mano.
- **"Ver receta para copiar"** abre una hoja blanca con letra grande: Rp/, diagnóstico, indicaciones, pautas de alarma y órdenes.
- **Motivo nuevo: "Celulitis o infección de piel"**, con banderas de SADI y SAP.
- La receta y las órdenes pasan a la historia clínica.

## Versión 2.8 (notas de uso real)

- **Flechas ‹ › entre fases** (Motivo · Evaluar · Decidir · HC). También se puede tocar el nombre de una fase. Hacia adelante solo lleva a lo ya decidido, sin borrar nada; si cambiaron las banderas, hay que volver a decidir desde Evaluar. Elegir de nuevo el mismo motivo no reinicia la atención.
- **Horarios en orden:** 1. Llegada al lugar; 2. Salida con el paciente (o Fin de la atención si queda en domicilio); 3. Llegada al hospital, solo si hay traslado. Muestra los minutos en el lugar y de traslado, y avisa si una hora quedó antes que la anterior. En la pantalla de traslado se cargan la salida y la llegada al hospital.
- **Motivo "Trauma de miembro"** (tobillo, pie, rodilla, brazo, muñeca): banderas PHTLS, reglas de Ottawa (tobillo, pie y rodilla) y dos diagnósticos. El de sospecha de fractura deja la orden de radiografía con la zona marcada. "Esguince" y "torcedura" pasan de "Lumbar / trauma" a este motivo.
- **Otro fármaco:** en "Administrar en domicilio" se puede agregar otro fármaco del maletín (con autocompletado) o escrito, con dosis y vía. Pasa por alergias e interacciones, y va a la historia y a la planilla.

## Medicación habitual (versión 2.7)

En el SAMPLE (letra M) la medicación habitual se marca por grupo (IECA, diurético, metformina, anticoagulante…) o se escribe: la app reconoce el grupo por el nombre del fármaco. Con eso:

- **Marca las banderas** que ya marcaban las preguntas equivalentes (por ejemplo, antihipertensivos en la hipotensión o sulfonilureas en la hipoglucemia).
- **Sugiere ajustes transitorios** hasta que lo vea su médico, según el motivo: no tomar el antihipertensivo con presión baja; "días de enfermedad" con vómitos, diarrea o calor (metformina, IECA, ARA II, diuréticos, AINE, gliflozinas, sulfonilureas); retomar el antihipertensivo abandonado en la HTA; advertencias con insulina, corticoides o psicofármacos. No propone titulaciones. **Ninguno se indica hasta que el médico lo tilda**; lo tildado pasa a la indicación, la historia y la planilla.
- **Cruza con el maletín y la receta**, igual que las alergias: AINE con anticoagulantes o con IECA, ARA II y diuréticos; metoclopramida con antiparkinsonianos y nitratos con sildenafil (bloquean el fármaco); benzodiacepinas u opioides sumados; corticoides en diabéticos.

Cada regla muestra su fuente. Las de "días de enfermedad" (KDIGO 2024) y benzodiacepinas con opioides (FDA) no tienen todavía fuente argentina: están marcadas como tales.

La planilla suma dos columnas al final: **AN** "Medicación habitual (grupos)" y **AO** "Ajuste medicación habitual". Hay que escribir esos encabezados en la hoja Registro; el script no cambia.

## Diseño (versión 2.4)

Estética de instrumento: fondo carbón, bordes de 1 px, esquinas casi rectas y sin sombras. Colores con un solo significado: **blanco** = seleccionado, **ámbar** = precaución y paso activo, **verde** = completo, **rojo** = crítico. Botones de 52 px como mínimo, para usar con guantes. Arriba de la atención, una barra de fases (Motivo · Evaluar · Decidir · Historia) y un reloj desde la hora de llegada, que se pone en ámbar a los 10 minutos con paciente crítico o trauma [PHTLS]. El botón ☀ activa el modo sol, de alto contraste.

Tipografías integradas (funcionan sin conexión): Atkinson Hyperlegible Next para textos (distingue I, l y 1, y 0 de O) y JetBrains Mono para números, dosis y siglas. Licencia SIL OFL 1.1, ver `LICENCIA-FUENTES.txt`.

## Pestañas

- **Atención**: código, motivo, banderas, domicilio o traslado, historia clínica y registro.
- **RCP**: soporte vital (BLS, ACLS, PALS, PHTLS).
- **Herramientas**: signos vitales, contador de FC y FR, Glasgow y escalas sueltas, sin necesidad de abrir una atención (lo medido queda listo para la próxima atención durante 30 minutos); cálculos (goteo, pediatría por peso, intubación) y referencia. Medicación pediátrica por peso, secuencia rápida de intubación, TEC leve pediátrico (PECARN), preeclampsia y eclampsia (MSAL 2010), fármacos del maletín en el embarazo, calculadora de goteo (ml/h, micro y macrogotas, infusión de drogas por dosis).
- **Maletín**: fármacos disponibles. Todas las dosis se cruzan con esta lista.

## Contador de FC y FR

Al tocar FC o FR en los signos vitales, el botón *Contar* abre un contador: se elige 15, 30 o 60 s y se toca la pantalla en cada latido o respiración (el primer toque arranca el reloj). Calcula la frecuencia con el tiempo entre toques, avisa si los intervalos son irregulares, vibra y suena al terminar, y *Usar* carga el valor.

## Cómo decide

- **Bandera roja**: criterio de traslado por sí sola según la guía. Muestra qué indica la guía para esa bandera (p. ej. "Activar Código ACV").
- **Bandera amarilla**: permite quedarse en domicilio cumpliendo la conducta específica de esa bandera (p. ej. "Hacer ECG: si es normal puede continuar").
- No se decide por cantidad de banderas sino por su nivel. Los signos vitales cargados marcan solas las banderas generales.

## Motivos sin protocolo

El buscador reconoce sinónimos y variantes ("convulsionó", "se desmayó", "tomó pastillas"). Si encuentra varios motivos parecidos, los ofrece para elegir. Si no hay protocolo específico, siempre está el **manejo general por aparato**: el médico elige los sistemas comprometidos, aparecen sus banderas y, sin banderas rojas, se ofrece tratamiento sintomático con el maletín.

## Motivos pediátricos

Fiebre en el niño, laringitis, bronquiolitis y sibilancias del lactante, convulsión febril, y diarrea y vómitos. Con el botón *Niño* aparecen primero en la lista y en el buscador. Las dosis se calculan con el peso del paciente, tanto lo que se administra del maletín como lo que se indica para la casa (en mg y en ml de la presentación). Fuentes: SAP (IRAB 2021, fiebre sin foco 2017), MSAL (Programa IRAb 2025, diarrea, dengue), PALS.

## Historia clínica

La pantalla *Historia clínica* sigue el orden de la planilla en papel: antecedentes, signos vitales (TA, FC, FR, ARM, SatO₂, T° axilar, glucemia, Glasgow), hallazgos (cardiovascular, respiratorio, abdomen, neurológico), diagnóstico presuntivo, tratamiento e indicaciones, medicación y descartables, observaciones (RCP / ECG), paciente e internación/derivación. Los datos filiatorios se completan a mano: la app no los guarda.

## Registro de atenciones

Cada atención se registra sola mientras se usa, como una fila sin datos personales: no hay que guardarla al final de la guardia. En la pantalla *Registro*, *Copiar filas* copia todas las pendientes: se pegan en la primera fila vacía de la hoja **Registro** de la planilla de Google Sheets y cada dato cae en su columna. La hoja **Resumen** se calcula sola (motivos frecuentes, % de traslados, domicilio pese a criterio de traslado, diagnósticos con CIE-10, fármacos faltantes). Después de pegar, *Vaciar pendientes* las borra del teléfono.

**Envío automático (opcional)**: en la planilla, *Extensiones → Apps Script*, pegar el contenido de `apps_script.gs` y guardar. *Implementar → Nueva implementación → Aplicación web*, ejecutar como *yo*, acceso *Cualquier persona*. Copiar el link que termina en `/exec` y pegarlo en Sirena → Registro → *Envío automático*. Desde ahí, cada atención guardada y cada nota se envían solas cuando hay señal; si no hay, quedan en el teléfono y se reintenta al volver la conexión. Si se vuelve a guardar la misma atención, se actualiza su fila en vez de duplicarla. El link queda solo en el teléfono.

Códigos: cada motivo y diagnóstico tiene su CIE-10. El campo SNOMED CT está preparado pero vacío: completarlo con el servidor de terminología nacional antes de usarlo.

## Editar contenido

- **Fármacos del móvil**: desde la app, botón *Maletín*. Los que se apagan no se recomiendan; la app busca una alternativa de la guía o lo marca como faltante. Un fármaco agregado puede declararse *equivalente* a uno del catálogo para que los protocolos lo usen.
- **Protocolos**: `protocolos.js`. Cada tratamiento referencia un `id` de `maletin.js` y puede tener `alt` (alternativas en orden de preferencia).
- Después de editar archivos, subir la versión en `sw.js` (`sirena-v5`) para que los teléfonos descarguen el cambio.

## Fuentes de referencia

- Ministerio de Salud de la Nación: GPC EPOC (2016) y guía breve (2017); GPC Hipertensión Arterial (2019); lineamientos ACV; guía Dengue; normas de diarrea aguda.
- SAME CABA / SAME Provincia (Dec. PBA 898/16 y 212/17): procedimientos de atención y traslado.
- Sociedad Argentina de Emergencias (SAE).
- AHA: BLS, ACLS, PALS (versión vigente) · NAEMT: PHTLS.
