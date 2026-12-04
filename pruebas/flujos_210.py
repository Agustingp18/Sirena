"""Pruebas de la 2.10: términos de uso, filtro de datos, huella del contenido, borrado a las 12 h y clave de envío.
Uso: python3 pruebas/flujos_210.py <carpeta de la app>"""
import sys, subprocess, time, json, re
from playwright.sync_api import sync_playwright
DIR = sys.argv[1] if len(sys.argv) > 1 else "."
PORT = 8771
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--directory", DIR], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
URL = f"http://localhost:{PORT}/index.html"
ok = 0; fails = []
def check(c, msg):
    global ok
    if c: ok += 1
    else: fails.append(msg); print("FALLA:", msg)
try:
  with sync_playwright() as p:
    b = p.chromium.launch()
    def nueva(terminos=True, extra=""):
        ctx = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
        if terminos: ctx.add_init_script("localStorage.setItem('sirena.terminos','1');" + extra)
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda ex: errs.append(str(ex)))
        pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        pg.goto(URL)
        return pg, errs
    def reg(pg): return json.loads(pg.evaluate("localStorage.getItem('sirena.registro.pendientes') || '[]'"))

    # 1. Términos: se piden la primera vez y no vuelven después de aceptar
    pg, errs = nueva(terminos=False)
    pg.wait_for_selector('[data-act=aceptarTerminos]')
    check(pg.query_selector('#q') is None, "términos: bloquean la pantalla de inicio")
    check("La decisión es siempre del médico actuante" in pg.inner_text('main'), "términos: texto de apoyo a la decisión")
    pg.evaluate("location.hash='triage'"); pg.wait_for_timeout(200)
    check(pg.query_selector('[data-act=aceptarTerminos]') is not None, "términos: no se saltean cambiando el hash")
    pg.evaluate("location.hash='f-ped'"); pg.wait_for_timeout(200)
    check(pg.query_selector('[data-act=aceptarTerminos]') is not None, "términos: no se saltean abriendo una ficha por su link")
    pg.click('[data-act=aceptarTerminos]'); pg.wait_for_selector('#q')
    pg.reload(); pg.wait_for_selector('#q')
    check(pg.query_selector('[data-act=aceptarTerminos]') is None, "términos: aceptados quedan guardados")
    pg.evaluate("location.hash='registro'"); pg.wait_for_selector('a[href="#terminos"]'); pg.click('a[href="#terminos"]'); pg.wait_for_timeout(200)
    check(pg.query_selector('[data-act=aceptarTerminos]') is None and "Términos versión" in pg.inner_text('main'), "términos: se pueden releer desde Registro")
    check(not errs, f"errores términos: {errs}")

    # 2. Filtro de datos + huella del contenido en el registro
    pg, errs = nueva(); pg.wait_for_selector('#q')
    pg.fill('#q', 'pico de presion dni 30.123.456 tel 11 4567-8901 mail juan@correo.com'); pg.wait_for_timeout(150)
    pg.click('[data-act=motivo][data-id="hta"]'); pg.wait_for_selector('#guiaW'); pg.wait_for_timeout(500)
    r = reg(pg)
    check(len(r) == 1 and len(r[0]) == 42, f"registro: 42 columnas ({len(r[0]) if r else 0})")
    fila = r[0] if r else [""] * 42
    check("30.123.456" not in fila[36] and "4567" not in fila[36] and "juan@" not in fila[36] and fila[36].count("[dato borrado]") == 3, f"filtro: motivo escrito limpio ({fila[36]})")
    check(re.match(r"^hta@[0-9a-f]{8} · Borrador$", fila[41] or ""), f"contenido usado: {fila[41]}")
    check("huella" in pg.inner_text('.rev') and "Borrador" in pg.inner_text('.rev'), "triage: muestra estado y huella")
    # los signos vitales no se tocan
    check("[dato borrado]" not in "".join(fila[22:29]), "filtro: no toca signos vitales")
    # la historia en pantalla conserva lo escrito (solo se limpia lo que se envía)
    pg.evaluate("location.hash='hc'"); pg.wait_for_selector('#hcPlano', state='attached')
    check("[dato borrado]" not in pg.eval_on_selector('#hcPlano', 'e => e.value'), "filtro: la HC en pantalla no se modifica")
    # nota con teléfono
    pg.click('[data-act=nota]'); pg.fill('#notaTxt', 'llamar al 1145678901 para avisar'); pg.click('[data-act=notaOk]'); pg.wait_for_timeout(200)
    notas = json.loads(pg.evaluate("localStorage.getItem('sirena.notas') || '[]'"))
    check(notas and "1145678901" not in notas[-1][5] and "[dato borrado]" in notas[-1][5], "filtro: notas limpias")
    check(not errs, f"errores filtro: {errs}")

    # 3. Huella estable entre cargas
    pg2, _ = nueva(); pg2.wait_for_selector('#q'); pg2.fill('#q', 'presion'); pg2.wait_for_timeout(100)
    pg2.click('[data-act=motivo][data-id="hta"]'); pg2.wait_for_selector('#guiaW'); pg2.wait_for_timeout(500)
    check(reg(pg2)[0][41] == fila[41], "huella: igual en otra carga con el mismo contenido")

    # 4. Atención sin terminar: se ofrece si es reciente y se borra a las 12 h
    viejo = json.dumps(separators=(",", ":"), obj={"motivo": "hta", "texto": "", "guardado": 0, "banderas": [], "auto": [], "off": [], "sistemas": [], "hc": {"desc": []}, "pantalla": "triage"})
    pg, errs = nueva(extra=f"if(!sessionStorage.getItem('x')){{sessionStorage.setItem('x','1');localStorage.setItem('sirena.caso.actual', {json.dumps(viejo)}.replace('\"guardado\":0','\"guardado\":' + (Date.now()-13*3600*1000)));}}")
    pg.wait_for_selector('#q')
    check("Atención sin terminar" not in pg.inner_text('main'), "12 h: no ofrece retomar un caso viejo")
    check(pg.evaluate("localStorage.getItem('sirena.caso.actual')") is None, "12 h: el caso viejo se borra")
    pg, errs = nueva(extra=f"if(!sessionStorage.getItem('x')){{sessionStorage.setItem('x','1');localStorage.setItem('sirena.caso.actual', {json.dumps(viejo)}.replace('\"guardado\":0','\"guardado\":' + (Date.now()-2*3600*1000)));}}")
    pg.wait_for_selector('#q')
    check("Atención sin terminar" in pg.inner_text('main'), "12 h: un caso de 2 h se puede retomar")
    check(not errs, f"errores 12 h: {errs}")

    # 5. Clave de envío: viaja en cada envío y un rechazo deja las filas pendientes
    pg, errs = nueva(extra="localStorage.setItem('sirena.registro.envio','https://script.google.com/macros/s/PRUEBA/exec');localStorage.setItem('sirena.registro.clave','frase secreta');")
    cuerpos = []; respuesta = {"ok": False, "error": "clave incorrecta"}
    def ruta(route):
        if route.request.method == "POST":
            d = json.loads(route.request.post_data); cuerpos.append(d)
            resp = respuesta if not respuesta.get("ok") else {"ok": True, "ids": [f[0] for f in d["filas"]]}
            route.fulfill(status=200, content_type="application/json", body=json.dumps(resp))
        else:
            route.fulfill(status=200, content_type="application/json", body=json.dumps({"ok": True, "clave": "ok", "planilla": "Prueba"}))
    pg.route("https://script.google.com/**", ruta)
    pg.wait_for_selector('#q'); pg.fill('#q', 'presion'); pg.wait_for_timeout(100)
    pg.click('[data-act=motivo][data-id="hta"]'); pg.wait_for_selector('#guiaW'); pg.wait_for_timeout(400)
    pg.evaluate("location.hash='registro'"); pg.wait_for_selector('[data-act=enviar]')
    check(pg.input_value('#envioClave') == "frase secreta", "clave: se muestra en Registro")
    pg.click('[data-act=enviar]'); pg.wait_for_timeout(600)
    check(cuerpos and cuerpos[0].get("clave") == "frase secreta", "clave: viaja en el envío")
    check(len(reg(pg)) == 1, "clave rechazada: la fila queda pendiente")
    respuesta = {"ok": True}
    pg.click('[data-act=enviar]'); pg.wait_for_timeout(600)
    # (con la atención todavía abierta la fila vuelve a quedar pendiente para actualizarse: por eso se mira el envío)
    check(len(cuerpos) == 2 and cuerpos[1].get("clave") == "frase secreta" and not pg.query_selector('#app .alert.err'), "clave aceptada: segundo envío completo")
    check(not [e for e in errs if "Failed to load" not in e], f"errores clave: {errs}")
    b.close()
finally:
    srv.terminate()
print(f"{ok} verificaciones OK · {len(fails)} fallas"); sys.exit(1 if fails else 0)
