import sys, subprocess, time
from playwright.sync_api import sync_playwright
DIR = sys.argv[1]
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8770", "--directory", DIR], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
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
        pg.goto("http://localhost:8770/index.html"); pg.wait_for_selector("#q")
        return pg, errs
    def paciente(pg, tipo="adulto", edad="35", sexo=None):
        pg.click(f'button[data-act=ptipo][data-val={tipo}]'); pg.fill('input[data-pac=edad]', edad)
        if sexo: pg.click(f'button[data-act=psexo][data-val={sexo}]')
    def motivo(pg, q, mid):
        pg.fill("#q", q); pg.wait_for_timeout(100); pg.click(f'[data-act=motivo][data-id="{mid}"]'); pg.wait_for_selector('#guiaW')
    def chip(pg, qid, val): pg.click(f'button[data-act=gq][data-id="{qid}"][data-val="{val}"]')
    def dom(pg, dx):
        pg.click('[data-act=evaluar]'); pg.wait_for_selector('[data-act=dx]'); pg.click(f'[data-act=dx][data-id="{dx}"]'); pg.wait_for_timeout(150)
    def recet(pg): return pg.inner_text('.recet') + '\n' + '\n'.join(pg.eval_on_selector_all('.recet textarea', 'es => es.map(e => e.value)'))
    def hc(pg):
        pg.evaluate("location.hash='hc'"); pg.wait_for_selector('#hcPlano', state='attached')
        return pg.eval_on_selector('#hcPlano', 'e => e.value')
    def tick(pg, key): pg.click(f'label:has(input[data-act=rxSel][data-key="{key}"])')

    # 1. Faringitis adulto: amoxicilina 1 g c/12 h x 10 días = N° 40; ibuprofeno opcional
    pg, errs = nueva(); paciente(pg); motivo(pg, "dolor de garganta", "garganta_oido"); dom(pg, "faringitis")
    t = recet(pg)
    check("Rp/ Amoxicilina 500 mg comprimidos" in t and "N° 40" in t and "Amoxidal 500" in t, "faringitis: amoxicilina N° 40 con marca")
    check("MSAL 2023" in t, "faringitis: fuente MSAL")
    check(not pg.is_checked('input[data-act=rxSel][data-key="faringitis:-:1"]'), "ibuprofeno opcional sin tildar")
    h = hc(pg)
    check("Rp/ Amoxicilina 500 mg comprimidos N° 40: Tomar 2 comprimidos juntos cada 12 h" in h, "faringitis en la historia")
    check("Ibuprofeno" not in h.split("TTO")[1].split("\n")[0], "opcional no tildado fuera de la historia")
    pg.go_back(); pg.wait_for_selector('.recet')
    # editar la indicación
    pg.fill('textarea[data-rxedit="faringitis:-:0"]', "Tomar 1 comprimido de 875 mg cada 12 h por 10 días."); pg.wait_for_timeout(100)
    pg.click('[data-act=rxVer]'); pg.wait_for_selector('#rxHoja')
    hoja = pg.inner_text('#rxHoja')
    check("Rp/ Amoxicilina 500 mg comprimidos" in hoja and "Tomar 1 comprimido de 875 mg" in hoja and "consultar de inmediato" in hoja.lower(), "hoja para copiar con indicación editada")
    check("A mano: nombre, DNI" in hoja, "hoja recuerda completar a mano")
    pg.screenshot(path="/home/claude/tests/s4_hoja.png")
    pg.click('#rxHoja [data-act=rxCerrar]'); pg.wait_for_timeout(100)
    check(pg.query_selector('#rxHoja') is None, "cierra la hoja")
    check(not errs, f"errores faringitis: {errs}")

    # 2. Alergia a penicilina -> claritromicina
    pg, errs = nueva(); paciente(pg); motivo(pg, "dolor de garganta", "garganta_oido")
    chip(pg, "a_alerg", "Sí"); pg.fill('input[data-gq=a_alerg_t]', 'penicilina'); dom(pg, "faringitis")
    t = recet(pg)
    check("Rp/ Claritromicina 500 mg comprimidos" in t and "N° 10" in t and "Se cambió: Amoxicilina alergia declarada" in t, "alergia: claritromicina")
    check(not errs, f"errores alergia: {errs}")

    # 3. Faringitis en niño de 20 kg: 5 ml c/12 h x 10 días, 1 frasco de 120 ml
    pg, errs = nueva(); paciente(pg, "nino", "6"); motivo(pg, "dolor de garganta", "garganta_oido"); dom(pg, "faringitis")
    check("Cargá el peso" in recet(pg), "niño sin peso: pide el peso")
    pg.fill('.recet input[data-pac=kg]', '20'); pg.press('.recet input[data-pac=kg]', 'Tab'); pg.wait_for_timeout(400)
    t = recet(pg)
    check("Amoxicilina suspensión 500 mg/5 ml" in t and "Dar 5 ml (500 mg) cada 12 h durante 10 días" in t and "1 frasco de 120 ml" in t, f"niño 20 kg: amoxicilina en ml")
    check(not errs, f"errores pediatría: {errs}")

    # 4. Otitis: variante externa con gotas
    pg, errs = nueva(); paciente(pg); motivo(pg, "dolor de oido", "garganta_oido"); dom(pg, "otitis")
    check("Rp/ Amoxicilina 500 mg comprimidos" in recet(pg) and "N° 30" in recet(pg), "otitis media: amoxicilina c/8 h x 5 días")
    pg.click('[data-act=rxVar][data-val=externa]'); pg.wait_for_timeout(150)
    check("Ciprofloxacina + hidrocortisona" in recet(pg) and "Ciriax Otic" in recet(pg), "otitis externa: gotas")
    check("Rp/ Ciprofloxacina + hidrocortisona (ótica) gotas óticas" in hc(pg), "variante en la historia")

    # 5. HTA: sin medicación habitual -> enalapril; con enalapril habitual -> retomar
    pg, errs = nueva(); paciente(pg, edad="60"); motivo(pg, "presion alta", "hta"); dom(pg, "urg_hta")
    t = recet(pg)
    check("Rp/ Enalapril 10 mg comprimidos" in t and "Lotrial 10" in t, "HTA: enalapril")
    pg, errs = nueva(); paciente(pg, edad="60"); motivo(pg, "presion alta", "hta")
    pg.fill('input[data-gq=m_hab]', 'losartan 50'); pg.wait_for_timeout(650); dom(pg, "urg_hta")
    check("Ya toma el ARA II" in recet(pg), "HTA: ya toma ARA II, no sumar enalapril")
    check(not errs, f"errores HTA: {errs}")

    # 6. Migraña anticoagulado -> paracetamol; metoclopramida opcional
    pg, errs = nueva(); paciente(pg); motivo(pg, "migraña", "cefalea"); chip(pg, "m_acoag", "Sí") if pg.query_selector('button[data-id=m_acoag]') else None
    dom(pg, "migrana")
    t = recet(pg)
    check("Rp/ Paracetamol 1 g comprimidos" in t and "anticoagulado" in t, "migraña anticoagulado: paracetamol")
    check("Metoclopramida" in t and not pg.is_checked('input[data-act=rxSel][data-key="migrana:migr:1"]'), "metoclopramida opcional")

    # 7. Celulitis: motivo nuevo, purulenta marca bandera y TMS
    pg, errs = nueva(); paciente(pg); motivo(pg, "celulitis", "celulitis")
    chip(pg, "cl_pus", "Sí")
    check(pg.evaluate("!!document.querySelector('input[data-act=flag][data-id=cl6]')?.checked"), "pus marca cl6")
    dom(pg, "celulitis_pur")
    t = recet(pg)
    check("Rp/ Trimetoprima-sulfametoxazol 800/160 mg comprimidos (forte)" in t and "N° 14" in t, "celulitis purulenta: TMS")
    pg.click('[data-act=dx][data-id=celulitis_leve]'); pg.wait_for_timeout(150)
    check("Rp/ Cefalexina 500 mg comprimidos" in recet(pg) and "N° 28" in recet(pg), "celulitis no purulenta: cefalexina N° 28")
    chip_ok = True
    pg2, e2 = nueva(); paciente(pg2); motivo(pg2, "celulitis", "celulitis"); chip(pg2, "cl_sitio", "Cara, órbita, mano o genitales")
    pg2.click('[data-act=evaluar]'); pg2.wait_for_timeout(200)
    check(pg2.evaluate("location.hash") == "#derivacion", "celulitis facial: traslado")
    check(not errs and not e2, f"errores celulitis: {errs} {e2}")

    # 8. Sospecha de fractura: orden de Rx con la zona
    pg, errs = nueva(); paciente(pg); motivo(pg, "tobillo", "trauma_miembro"); chip(pg, "tm_zona", "Tobillo"); dom(pg, "sosp_fx")
    check("Radiografía de tobillo, frente y perfil" in recet(pg), "orden de Rx en el recetario")
    pg.fill('#rxON', 'Laboratorio: hemograma, glucemia, urea, creatinina, ionograma.'); pg.click('[data-act=rxOrdAdd]'); pg.wait_for_timeout(100)
    h = hc(pg)
    check("Orden: Radiografía de tobillo, frente y perfil" in h and "Orden: Laboratorio: hemograma" in h, "órdenes en la historia")
    check(not errs, f"errores fractura: {errs}")

    # 9. Embarazada con contusión: ibuprofeno -> paracetamol
    pg, errs = nueva(); paciente(pg, sexo="F"); pg.click('button[data-act=pemb]'); motivo(pg, "tobillo", "trauma_miembro"); dom(pg, "contusion_miembro")
    check("Rp/ Paracetamol 1 g comprimidos" in recet(pg) and "embarazo" in recet(pg), "embarazo: paracetamol en lugar de ibuprofeno")

    # 10. Diarrea en niño de 12 kg: SRO 120 ml por deposición
    pg, errs = nueva(); paciente(pg, "nino", "2"); pg.fill('input[data-pac=kg]', '12') if pg.query_selector('input[data-pac=kg]') else None
    motivo(pg, "diarrea", "diarrea_ped"); dom(pg, "dia_a")
    if "Cargá el peso" in recet(pg): pg.fill('.recet input[data-pac=kg]', '12'); pg.press('.recet input[data-pac=kg]', 'Tab'); pg.wait_for_timeout(400)
    check("Dar 120 ml (10 ml/kg)" in recet(pg), "SRO por peso")
    # 11. Fármaco libre
    pg.fill('#rxLN', 'Zinc 20 mg comprimidos dispersables'); pg.fill('#rxLI', '1 comprimido por día por 10 días'); pg.click('[data-act=rxLibreAdd]'); pg.wait_for_timeout(100)
    check("Rp/ Zinc 20 mg comprimidos dispersables: 1 comprimido por día por 10 días" in hc(pg), "renglón libre en la historia")
    check(not errs, f"errores diarrea: {errs}")
    b.close()
finally:
    srv.terminate()
print(f"{ok} verificaciones OK · {len(fails)} fallas"); sys.exit(1 if fails else 0)
