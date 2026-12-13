# Capturas de la app de Android en el emulador (flujo temporal).
import json, os, re, subprocess, sys, time, urllib.request
from playwright.sync_api import sync_playwright

API = "http://localhost:3000/api"
SALIDA = sys.argv[1]
os.makedirs(SALIDA, exist_ok=True)
CUENTAS = json.loads(os.environ["CUENTAS"])


def adb(*a, salida=False):
    r = subprocess.run(["adb", *a], capture_output=True)
    return r.stdout if salida else r.returncode


def token(rol):
    correo, clave = CUENTAS[rol]
    req = urllib.request.Request(API + "/auth/login", data=json.dumps({"correo": correo, "contrasena": clave}).encode(), headers={"content-type": "application/json"})
    return json.load(urllib.request.urlopen(req))["token"]


def foto(nombre):
    png = adb("exec-out", "screencap", "-p", salida=True)
    open(os.path.join(SALIDA, nombre), "wb").write(png)
    print("foto", nombre, len(png), flush=True)


def abrir():
    adb("shell", "am", "force-stop", "co.parkway.app")
    adb("shell", "am", "start", "-n", "co.parkway.app/.MainActivity")
    time.sleep(12)
    nombre = None
    for _ in range(40):
        unix = subprocess.run(["adb", "shell", "cat", "/proc/net/unix"], capture_output=True, text=True).stdout
        m = re.search(r"@(webview_devtools_remote_\d+)", unix)
        if m:
            nombre = m.group(1)
            break
        time.sleep(1)
    print("devtools", nombre, flush=True)
    adb("forward", "--remove-all")
    adb("forward", "tcp:9222", "localabstract:" + nombre)


adb("shell", "settings", "put", "global", "sysui_demo_allowed", "1")
for c in [["enter"], ["clock", "-e", "hhmm", "1200"], ["battery", "-e", "level", "100", "-e", "plugged", "false"],
          ["network", "-e", "wifi", "show", "-e", "level", "4"], ["notifications", "-e", "visible", "false"]]:
    adb("shell", "am", "broadcast", "-a", "com.android.systemui.demo", "-e", "command", *c)

with sync_playwright() as p:
    def sesion(tok, hash_, espera, extra=None):
        abrir()
        b = p.chromium.connect_over_cdp("http://localhost:9222")
        pg = b.contexts[0].pages[0]
        poner = f"localStorage.setItem('parkway.token', '{tok}');" if tok else "localStorage.removeItem('parkway.token');"
        pg.evaluate("() => { " + poner + f" location.hash = '{hash_}'; location.reload(); }}")
        time.sleep(espera)
        if extra:
            extra(pg)
        return b

    def disponibilidad(pg):
        for t in pg.locator("button.nav-item").all():
            if "Disponibilidad" in t.inner_text():
                t.click()
                break
        time.sleep(15)

    def tocar_consentimiento(pg):
        boton = pg.get_by_role("button", name="Autorizo el tratamiento de mis datos")
        if boton.count():
            boton.click()
            time.sleep(4)

    sesion(None, "#/", 25).close()
    foto("android_01_portada.png")
    b = sesion(token("cliente"), "#/panel", 20, tocar_consentimiento); foto("android_02_mi_parqueo.png"); b.close()
    b = sesion(token("operador"), "#/panel", 8, disponibilidad); foto("android_03_disponibilidad.png"); b.close()
    b = sesion(None, "#/ingresar", 14); foto("android_04_ingreso.png"); b.close()
