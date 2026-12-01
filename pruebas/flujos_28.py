import sys, subprocess, time
from playwright.sync_api import sync_playwright
DIR = sys.argv[1]
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8768", "--directory", DIR], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
ok = 0; fails = []
def check(c, msg):
    global ok
    if c: ok += 1
    else: fails.append(msg); print("FALLA:", msg)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva():
        ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, service_workers="block")
        ctx.add_init_script("localStorage.setItem(\'sirena.terminos\',\'1\')")
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda ex: errs.append(str(ex)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8768/index.html"); pg.wait_for_selector("#q")
        return pg, errs
    def adulto(pg, edad="35"):
        pg.click('button[data-act=ptipo][data-val=adulto]'); pg.fill('input[data-pac=edad]', edad)
    def chip(pg, qid, val): pg.click(f'button[data-act=gq][data-id="{qid}"][data-val="{val}"]')
    def h(pg): return pg.evaluate("location.hash")

    # 1. Búsqueda: "se doblo el tobillo" y "esguince" llevan al motivo nuevo; está en frecuentes
    pg, errs = nueva(); adulto(pg)
    check(pg.query_selector('.motivos [data-act=motivo][data-id=trauma_miembro]') is not None, "trauma de miembro en frecuentes")
    for q in ["se doblo el tobillo", "esguince", "muñeca"]:
        pg.fill("#q", q); pg.wait_for_timeout(150)
        top = pg.eval_on_selector('.sug.top', 'e => e.dataset.id') if pg.query_selector('.sug.top') else None
        check(top == "trauma_miembro", f"búsqueda '{q}' -> {top}")
    pg.click('.sug.top'); pg.wait_for_selector('#guiaW')

    # 2. Tobillo con Ottawa positiva -> amarillo, domicilio con orden de Rx de tobillo
    chip(pg, "tm_zona", "Tobillo"); chip(pg, "tm_mec", "Torcedura")
    pg.click('[data-act=escala][data-k=ottawa]'); pg.wait_for_selector('#escB')
    check("riesgo mediano" not in pg.inner_text('#escB'), "Ottawa sin etiqueta de riesgo")
    pg.click('#escB label:has(input[data-act=escI][data-i="0"])'); pg.wait_for_timeout(200)
    check("Positiva: necesita radiografía" in pg.inner_text('#escB'), "Ottawa positiva en la hoja")
    pg.evaluate("document.querySelector('[data-act=hojaX]').click()"); pg.wait_for_timeout(200)
    check(pg.evaluate("!!document.querySelector('input[data-act=flag][data-id=tm7]')?.checked"), "Ottawa positiva marca tm7 (amarilla)")
    check("Domicilio con precauciones" in pg.inner_text(".bar"), "barra: domicilio con precauciones")
    pg.click('[data-act=evaluar]'); pg.wait_for_selector('[data-act=dx]')
    check(h(pg) == "#domicilio", "Ottawa positiva queda en domicilio")
    pg.click('[data-act=dx][data-id=sosp_fx]')
    txt = pg.inner_text("main")
    check("Radiografía de tobillo, frente y perfil" in txt, "orden de Rx con la zona")

    # 3. Otro fármaco: del maletín (datalist) y escrito; alergia lo bloquea
    pg.click('[data-act=medConducta][data-val=adm]')
    nombre = pg.evaluate("document.querySelector('#dlFarm option[value*=\"Dipirona\" i]')?.value || document.querySelector('#dlFarm option').value")
    pg.fill('#otroN', nombre); pg.fill('#otroD', '1 g IM'); pg.click('[data-act=otroAdd]'); pg.wait_for_timeout(150)
    check(pg.query_selector('input[data-act=extraDado]:checked') is not None, "otro fármaco agregado y tildado")
    pg.fill('#otroN', 'Tramadol'); pg.click('[data-act=otroAdd]'); pg.wait_for_timeout(100)
    check(len(pg.query_selector_all('input[data-act=extraDado]')) == 1, "no agrega sin dosis")
    pg.fill('#otroD', '50 mg IM'); pg.click('[data-act=otroAdd]'); pg.wait_for_timeout(150)
    check(len(pg.query_selector_all('input[data-act=extraDado]')) == 2, "fármaco escrito agregado")

    # 4. Flechas: atrás a Evaluar conserva todo, adelante vuelve al mismo diagnóstico
    pg.click('.fnav[aria-label="Pantalla anterior"]'); pg.wait_for_timeout(200)
    check(h(pg) == "#triage", f"flecha atrás a Evaluar ({h(pg)})")
    check(pg.evaluate("!!document.querySelector('input[data-act=flag][data-id=tm7]')?.checked"), "banderas conservadas al volver")
    pg.click('.fnav[aria-label="Pantalla siguiente"]'); pg.wait_for_timeout(200)
    check(h(pg) == "#domicilio" and pg.evaluate("document.querySelector('[data-act=dx][aria-pressed=true]')?.dataset.id") == "sosp_fx", "flecha adelante vuelve al diagnóstico elegido")
    check(len(pg.query_selector_all('input[data-act=extraDado]')) == 2, "fármacos extra conservados")
    pg.click('.fnav[aria-label="Pantalla siguiente"]'); pg.wait_for_timeout(200)
    check(h(pg) == "#hc", "flecha adelante a Historia")
    check(pg.query_selector('.fnav[aria-label="Pantalla siguiente"]:disabled') is not None, "en Historia no hay siguiente")
    hc = pg.eval_on_selector('#hcPlano', 'e => e.value')
    check("Dipirona" in hc and "Tramadol 50 mg IM" in hc, "fármacos extra en la historia")
    check("Orden: Radiografía de tobillo" in hc, "orden de Rx en la historia")
    # tocar la fase Motivo y elegir el mismo motivo no borra nada
    pg.click('button.fase[data-to=inicio]'); pg.wait_for_selector('#q')
    pg.fill("#q", "tobillo"); pg.click('.sug.top'); pg.wait_for_timeout(200)
    check(h(pg) == "#triage" and pg.evaluate("!!document.querySelector('input[data-act=flag][data-id=tm7]')?.checked"), "mismo motivo no reinicia la atención")

    # 5. Horarios en domicilio: sin llegada al hospital, duración calculada
    pg.evaluate("location.hash='hc'"); pg.wait_for_selector('#hcPlano', state='attached')
    check(pg.query_selector('input[data-hora=destino]') is None, "domicilio: sin llegada al hospital")
    check("Fin de la atención" in pg.inner_text("main"), "domicilio: 'Fin de la atención'")
    pg.fill('input[data-hora=llegada]', '10:05'); pg.fill('input[data-hora=salida]', '10:40'); pg.wait_for_timeout(100)
    check("35 min en el lugar" in pg.inner_text('#horasDur'), "duración en el lugar")
    hc = pg.eval_on_selector('#hcPlano', 'e => e.value')
    check("Llegada al lugar 10:05 · Fin de la atención 10:40 (35 min en el lugar)" in hc, "horarios en la historia")
    pg.fill('input[data-hora=salida]', '09:50'); pg.wait_for_timeout(100)
    check("Revisá" in pg.inner_text('#horasDur'), "aviso de horario invertido")
    check(not errs, f"errores consola tobillo: {errs}")

    # 6. Deformidad -> traslado; horarios del traslado en la pantalla de derivación
    pg, errs = nueva(); adulto(pg)
    pg.fill("#q", "fractura"); pg.click('.sug.top'); pg.wait_for_selector('#guiaW')
    chip(pg, "tm_asp", "Deformidad o crepitación")
    pg.click('[data-act=evaluar]'); pg.wait_for_timeout(200)
    check(h(pg) == "#derivacion", "deformidad lleva a traslado")
    t = pg.inner_text("main")
    check("Salida con el paciente" in t and "Llegada al hospital" in t, "horarios del traslado en derivación")
    pg.fill('input[data-hora=salida]', '23:50'); pg.fill('input[data-hora=destino]', '00:10'); pg.wait_for_timeout(100)
    check("20 min de traslado" in pg.inner_text('#horasDur'), "traslado que cruza la medianoche")
    # la flecha adelante va a la historia
    pg.click('.fnav[aria-label="Pantalla siguiente"]'); pg.wait_for_timeout(200)
    check(h(pg) == "#hc", "derivación -> historia con flecha")
    hc = pg.eval_on_selector('#hcPlano', 'e => e.value')
    check("Fractura o luxación a descartar" in hc, "presuntivo a descartar")
    # si se destildan las rojas, adelante desde Evaluar queda deshabilitado (hay que decidir de nuevo)
    pg.click('.fnav[aria-label="Pantalla anterior"]'); pg.click('.fnav[aria-label="Pantalla anterior"]'); pg.wait_for_timeout(200)
    check(h(pg) == "#triage", "dos veces atrás desde historia -> evaluar")
    chip(pg, "tm_asp", "Sin deformidad"); pg.wait_for_timeout(200)
    check(pg.query_selector('.fnav[aria-label="Pantalla siguiente"]:disabled') is not None, "decisión vencida: sin adelante")
    check(not errs, f"errores consola fractura: {errs}")

    # 7. Alergia bloquea el fármaco extra
    pg, errs = nueva(); adulto(pg)
    pg.fill("#q", "esguince"); pg.click('.sug.top'); pg.wait_for_selector('#guiaW')
    chip(pg, "a_alerg", "Sí"); pg.fill('input[data-gq=a_alerg_t]', 'tramadol')
    pg.click('[data-act=evaluar]'); pg.wait_for_selector('[data-act=dx]'); pg.click('[data-act=dx][data-id=contusion_miembro]')
    pg.click('[data-act=medConducta][data-val=adm]')
    pg.fill('#otroN', 'Tramadol'); pg.fill('#otroD', '50 mg IM'); pg.click('[data-act=otroAdd]'); pg.wait_for_timeout(150)
    check("Alergia declarada (tramadol)" in pg.inner_text(".otro"), "alergia bloquea el fármaco escrito")
    pg.evaluate("location.hash='hc'"); pg.wait_for_selector('#hcPlano', state='attached')
    check("Tramadol" not in pg.eval_on_selector('#hcPlano', 'e => e.value').split("TTO")[1].split("\n")[0], "fármaco bloqueado no va a la historia")
    pg.screenshot(path="/home/claude/tests/hc28.png", full_page=False)
    check(not errs, f"errores consola alergia: {errs}")
    b.close()
finally:
    srv.terminate()
print(f"{ok} verificaciones OK · {len(fails)} fallas"); sys.exit(1 if fails else 0)
