# Capturas de la app de Android en el emulador (flujo temporal).
import json, os, re, subprocess, sys, time, urllib.request
import websocket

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


def abrir(intento=0):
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
    if nombre is None and intento < 3:
        return abrir(intento + 1)
    adb("forward", "--remove-all")
    adb("forward", "tcp:9222", "localabstract:" + nombre)


adb("shell", "settings", "put", "global", "sysui_demo_allowed", "1")
for c in [["enter"], ["clock", "-e", "hhmm", "1200"], ["battery", "-e", "level", "100", "-e", "plugged", "false"],
          ["network", "-e", "wifi", "show", "-e", "level", "4"], ["notifications", "-e", "visible", "false"]]:
    adb("shell", "am", "broadcast", "-a", "com.android.systemui.demo", "-e", "command", *c)

def evaluar(js):
    paginas = json.load(urllib.request.urlopen("http://localhost:9222/json"))
    pagina = next(x for x in paginas if x.get("type") == "page")
    ws = websocket.create_connection(pagina["webSocketDebuggerUrl"], timeout=30, suppress_origin=True)
    ws.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": js, "awaitPromise": False}}))
    while True:
        r = json.loads(ws.recv())
        if r.get("id") == 1:
            ws.close()
            return r.get("result", {}).get("result", {}).get("value")


def sesion(tok, hash_, espera, extra=None):
    abrir()
    poner = f"localStorage.setItem('parkway.token', '{tok}');" if tok else "localStorage.removeItem('parkway.token');"
    evaluar("(() => { " + poner + f" location.hash = '{hash_}'; location.reload(); return 1; }})()")
    time.sleep(espera)
    if extra:
        extra()


def disponibilidad():
    evaluar("[...document.querySelectorAll('button.nav-item')].find(b => b.innerText.includes('Disponibilidad'))?.click()")
    time.sleep(15)


def consentimiento():
    evaluar("[...document.querySelectorAll('button')].find(b => b.innerText.includes('Autorizo el tratamiento'))?.click()")
    time.sleep(10)
    evaluar("window.scrollTo(0, 0)")
    time.sleep(1)


sesion(None, "#/", 25); foto("android_01_portada.png")
sesion(token("cliente"), "#/panel", 20, consentimiento); foto("android_02_mi_parqueo.png")
sesion(token("operador"), "#/panel", 8, disponibilidad); foto("android_03_disponibilidad.png")
sesion(None, "#/ingresar", 14); foto("android_04_ingreso.png")
