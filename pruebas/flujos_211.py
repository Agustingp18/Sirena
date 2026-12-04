"""Pruebas de la 2.11: la app partida en varios archivos carga completa y todas las pantallas abren sin errores.
Uso: python3 pruebas/flujos_211.py <carpeta de la app>"""
import sys, subprocess, time, re
from playwright.sync_api import sync_playwright
DIR = sys.argv[1] if len(sys.argv) > 1 else "."
PORT = 8773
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
    ctx = b.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
    ctx.add_init_script("localStorage.setItem('sirena.terminos','1')")
    pg = ctx.new_page(); errs = []; faltan = []
    pg.on("pageerror", lambda ex: errs.append(str(ex)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.on("response", lambda r: faltan.append(r.url) if r.status >= 400 else None)
    pg.goto(URL); pg.wait_for_selector('#q')

    # todos los archivos de la app se cargan, en orden, y el último arranca la app
    scripts = re.findall(r'<script src="(app_[a-z]+\.js)"', open(f"{DIR}/index.html", encoding="utf8").read())
    check(len(scripts) >= 8 and scripts[-1] == "app_eventos.js", f"index carga los archivos de la app y eventos va último ({scripts})")
    check(not faltan, f"sin archivos faltantes: {faltan}")
    vistas = pg.evaluate("Object.keys(V)")
    check(len(vistas) >= 12, f"pantallas registradas: {vistas}")

    # cada pantalla abre sin errores, sin caso y con un caso en curso
    def recorrer(etiqueta):
        for v in vistas:
            pg.evaluate(f"location.hash = '{v}'"); pg.wait_for_timeout(120)
            check(pg.query_selector('main') is not None, f"{etiqueta}: {v} dibuja la pantalla")
    recorrer("sin caso")
    pg.evaluate("location.hash = 'inicio'"); pg.wait_for_selector('#q')
    pg.fill('#q', 'dolor de pecho'); pg.wait_for_timeout(150)
    pg.click('[data-act=motivo]'); pg.wait_for_selector('#guiaW'); pg.wait_for_timeout(300)
    recorrer("con caso")

    # pestañas de abajo
    for t in pg.query_selector_all('nav [data-act], nav a'):
        try: t.click(); pg.wait_for_timeout(120)
        except Exception: pass
    check(not errs, f"sin errores de JavaScript: {errs[:3]}")
    b.close()
finally:
    srv.terminate()
print(f"{ok} verificaciones OK · {len(fails)} fallas"); sys.exit(1 if fails else 0)
