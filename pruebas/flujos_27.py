import os, json, sys, subprocess, time
from playwright.sync_api import sync_playwright
DIR = sys.argv[1]
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "--directory", DIR], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
ok = 0; fails = []
def check(c, msg):
    global ok
    if c: ok += 1
    else: fails.append(msg); print("FALLA:", msg)

try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva():
        ctx = b.new_context(viewport={"width": 400, "height": 860}, service_workers="block")
        ctx.add_init_script("localStorage.setItem(\'sirena.terminos\',\'1\')")
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda ex: errs.append(str(ex)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto("http://localhost:8765/index.html"); pg.wait_for_selector("#q")
        return pg, errs
    def motivo(pg, mid, adulto=True, edad="70"):
        if adulto:
            pg.click('button[data-act=ptipo][data-val=adulto]')
            pg.fill('input[data-pac=edad]', edad)
        pg.evaluate(f"location.hash='inicio'")
        pg.fill("#q", mid)
        pg.evaluate(f"""(() => {{ const b=document.querySelector('[data-act=motivo][data-id="{mid}"]'); if(!b) throw new Error('sin motivo {mid}'); b.click(); }})()""")
        pg.wait_for_selector("#guiaW")
    def chip(pg, qid, val):
        pg.click(f'button[data-act=gq][data-id="{qid}"][data-val="{val}"]')
    def escribir_med(pg, txt):
        pg.fill('input[data-gq=m_hab]', txt); pg.wait_for_timeout(650)
    def flag(pg, fid):
        return pg.evaluate(f"""!!document.querySelector('input[data-act=flag][data-id="{fid}"]')?.checked""")
    def dom(pg, dx):
        pg.click('[data-act=evaluar]'); pg.wait_for_selector('[data-act=dx]')
        pg.click(f'[data-act=dx][data-id="{dx}"]')
    def hc(pg):
        pg.click('[data-act=go][data-to=hc]'); pg.wait_for_selector('#hcPlano', state='attached')
        return pg.eval_on_selector('#hcPlano', 'e => e.value')
    def fila(pg):
        pg.wait_for_timeout(400)
        return pg.evaluate("JSON.parse(localStorage.getItem('sirena.registro.pendientes')||'[]').slice(-1)[0]")

    # 1. Hipotensión: grupo + texto, bandera, ajustes, historia y planilla
    pg, errs = nueva(); motivo(pg, "hipotension")
    chip(pg, "m_grp", "Diurético")
    escribir_med(pg, "losartan 50 mg c/12 h")
    check("ARA II (losartan)" in pg.inner_text("#mhDet"), "hint reconocido losartan")
    check(flag(pg, "hp9"), "hp9 automático por antihipertensivo")
    dom(pg, "hipot_ortost")
    txt = pg.inner_text("main")
    check("No tomar losartan hasta controlar la presión" in txt, "ajuste losartan")
    check("No tomar el diurético hasta controlar" in txt, "ajuste diurético genérico")
    check(pg.eval_on_selector_all('input[data-act=ajuste]:checked', 'e => e.length') == 0, "ningún ajuste tildado por defecto")
    h0 = hc(pg)
    check("Medicación habitual: No tomar" not in h0, "sin tildar no pasa a la historia")
    check("Medicación habitual por grupo: Diurético" in h0, "grupo en antecedentes")
    pg.go_back(); pg.wait_for_selector('input[data-act=ajuste]')
    pg.click('label:has(input[data-key="hipot:ara2"])')
    h1 = hc(pg)
    check("Medicación habitual: No tomar losartan hasta controlar la presión con su médico en 24–48 h." in h1, "ajuste tildado en historia")
    check("No suspender ni cambiar la medicación por su cuenta" not in h1 and "No suspender ni cambiar la medicación por su cuenta" in h0, "frase contradictoria se quita solo al suspender")
    f = fila(pg)
    check(len(f) == 42, f"fila de 42 columnas ({len(f)})")
    check(f[39] == "ARA II; Diurético", f"columna grupos: {f[39]}")
    check(f[40].startswith("No tomar losartan"), f"columna ajuste: {f[40]}")
    check(f[29] == "v" + json.load(open(os.path.join(DIR, "version.json")))["version"], f"versión {f[29]}")
    check(not errs, f"errores consola hipotensión: {errs}")

    # 2. GEA con metformina, anticoagulado y Parkinson: bloqueo + días de enfermedad
    pg, errs = nueva(); motivo(pg, "abdomen")
    chip(pg, "m_grp", "Antiparkinsoniano"); chip(pg, "m_grp", "Anticoagulante")
    escribir_med(pg, "metformina 850, enalapril")
    dom(pg, "gea"); pg.click('[data-act=medConducta][data-val=adm]')
    txt = pg.inner_text("main")
    check("metoclopramida contraindicada" in txt.lower(), "metoclopramida bloqueada")
    check(pg.eval_on_selector_all('input[data-act=dado]', 'e => e.map(x=>x.dataset.key).join()').count("gea:0") == 0, "metoclopramida sin checkbox")
    check("no tomar metformina" in txt, "días de enfermedad metformina")
    check("no tomar enalapril" in txt, "días de enfermedad enalapril")
    pg.click('label:has(input[data-key="deshid:metf"])')
    h = hc(pg)
    check("Interacciones con la medicación habitual: Metoclopramida" in h, "interacción en observaciones")
    check("Medicación habitual: Mientras tenga vómitos, diarrea o no pueda tomar líquido: no tomar metformina" in h, "metformina en historia")
    check(not errs, f"errores consola GEA: {errs}")

    # 3. Hipoglucemia con sulfonilurea -> bandera roja g2 y traslado
    pg, errs = nueva(); motivo(pg, "hipoglucemia")
    chip(pg, "m_grp", "Sulfonilurea")
    check(flag(pg, "g2"), "g2 automático por sulfonilurea")
    pg.click('[data-act=evaluar]'); pg.wait_for_timeout(200)
    check("derivacion" in pg.evaluate("location.hash"), "sulfonilurea lleva a traslado")
    chip_off = None
    check(not errs, f"errores consola hipoglucemia: {errs}")

    # 4. HTA abandonada: retomar
    pg, errs = nueva(); motivo(pg, "hta")
    chip(pg, "ht_adh", "La dejó o la olvidó"); escribir_med(pg, "enalapril 10 y amlodipina 5")
    dom(pg, "urg_hta")
    txt = pg.inner_text("main")
    check("Retomar enalapril hoy" in txt and "Retomar amlodipina hoy" in txt, "retomar por fármaco")
    check("Ya toma el IECA (IECA), del mismo grupo" in (pg.click('[data-act=medConducta][data-val=adm]') or pg.inner_text("main")), "captopril mismo grupo que enalapril")
    check(not errs, f"errores consola HTA: {errs}")

    # 5. Lumbalgia anticoagulado (pregunta Sí/No) -> aviso diclofenac y receta ibuprofeno
    pg, errs = nueva(); motivo(pg, "lumbar")
    chip(pg, "m_acoag", "Sí")
    dom(pg, "lumbalgia"); pg.click('[data-act=medConducta][data-val=adm]')
    txt = pg.inner_text("main")
    check(txt.count("el AINE aumenta el riesgo de sangrado") >= 1 and "Se cambió: Ibuprofeno está anticoagulado" in txt, "AINE + anticoagulado: aviso en maletín y paracetamol en la receta")
    check(not errs, f"errores consola lumbalgia: {errs}")

    # 6. Caída con acenocumarol escrito -> bandera ca1 (siGen) y ajuste de benzodiacepina
    pg, errs = nueva(); motivo(pg, "caida")
    escribir_med(pg, "acenocumarol, clonazepam 0,5")
    check(flag(pg, "ca1"), "ca1 por anticoagulante escrito")
    check(not errs, f"errores consola caída: {errs}")

    # 7. Regresiones: niño sin ajustes, alergia, HI, retomar caso
    pg, errs = nueva()
    pg.click('button[data-act=ptipo][data-val=nino]'); pg.fill('input[data-pac=edad]', '4')
    pg.fill("#q", "diarrea"); pg.click('[data-act=motivo][data-id="diarrea_ped"]'); pg.wait_for_selector('#guiaW')
    check(pg.query_selector('button[data-id=m_grp]') is not None, "chips de medicación en niño")
    pg.click('[data-act=evaluar]'); pg.wait_for_selector('[data-act=dx]'); pg.click('[data-act=dx]')
    check("Medicación habitual ·" not in pg.inner_text("main"), "sin ajustes en pediatría")
    check(not errs, f"errores consola pediatría: {errs}")

    pg, errs = nueva(); motivo(pg, "lumbar")
    chip(pg, "a_alerg", "Sí"); pg.fill('input[data-gq=a_alerg_t]', 'diclofenac')
    dom(pg, "lumbalgia"); pg.click('[data-act=medConducta][data-val=adm]')
    check("Alergia declarada" in pg.inner_text("main"), "alergia sigue bloqueando")
    check(not errs, f"errores consola alergia: {errs}")

    # retomar caso conserva ajustes tildados
    pg, errs = nueva(); motivo(pg, "calor")
    escribir_med(pg, "hidroclorotiazida")
    check(flag(pg, "gc5"), "gc5 por diurético")
    dom(pg, "agot_calor")
    pg.click('label:has(input[data-key="deshid:diur"])'); pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_selector('[data-act=retomar]'); pg.click('[data-act=retomar]'); pg.wait_for_timeout(300)
    check(pg.evaluate("location.hash") == "#domicilio" and pg.is_checked('input[data-act=ajuste][data-key="deshid:diur"]'), "caso retomado con ajuste tildado")
    check(not errs, f"errores consola calor: {errs}")
    b.close()
finally:
    srv.terminate()
print(f"{ok} verificaciones OK · {len(fails)} fallas")
sys.exit(1 if fails else 0)
