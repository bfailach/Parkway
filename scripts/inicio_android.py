"""Dibuja la pantalla de inicio de la app de Android: el logo que se desdobla.

Android 12 o superior muestra la animación (drawable-v31); las versiones
anteriores, el logo ya desdoblado (drawable). El logo es el oficial, el de
frontend/src/components/SenalP.tsx, y la línea de doblez va siempre a 45 grados:
todo se mueve en línea recta y alcanza con dos animaciones.

    python3 scripts/inicio_android.py
"""
from pathlib import Path

RES = Path(__file__).resolve().parent.parent / "frontend/android/app/src/main/res"

LIENZO = 288                 # Android muestra el círculo central de 192
LADO = 120                   # el logo, dentro de ese círculo
X = Y = (LIENZO - LADO) / 2
K = LADO / 88                # SenalP va de 4 a 92
ESQUINA = 18 * K             # doblez en reposo
FIN = LADO - ESQUINA           # la línea de doblez es x - y = c
INICIO = -LADO - 2
PASO = FIN + 7               # el papel se pasa un poco y vuelve
MS, MS_VUELTA = 650, 200

n = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")


def media(c):
    """Medio plano que queda por debajo de la línea de doblez."""
    puntos = [(c - 400, -400), (c + 400, 400), (c - 400, 1200), (c - 1200, 400)]
    return "M" + "L".join(f"{n(x)},{n(y)}" for x, y in puntos) + "Z"


def vector(c, sangria="", raiz='xmlns:android="http://schemas.android.com/apk/res/android"\n    '):
    p = lambda v: n((v - 4) * K)   # coordenadas de SenalP
    r = n(10 * K)
    letra = f"M{p(32)},{p(104)}V{p(28)}H{p(52)}A{n(20 * K)},{n(20 * K)} 0,0 1,{p(52)} {p(68)}H{p(32)}"
    # La esquina del doblez va completa: la recorta la línea de doblez.
    cuerpo = f"M{r},0H{LADO}V{p(82)}A{r},{r} 0,0 1,{p(82)} {LADO}H{r}A{r},{r} 0,0 1,0 {p(82)}V{r}A{r},{r} 0,0 1,{r} 0Z"
    s = f'''<vector {raiz}android:width="{LIENZO}dp"
    android:height="{LIENZO}dp"
    android:viewportWidth="{LIENZO}"
    android:viewportHeight="{LIENZO}">
    <group
        android:translateX="{n(X)}"
        android:translateY="{n(Y)}">
        <clip-path android:pathData="{cuerpo}" />
        <group>
            <clip-path
                android:name="queda"
                android:pathData="{media(c)}" />
            <path
                android:fillColor="#1F5FAF"
                android:pathData="M0,0H{LADO}V{LADO}H0Z" />
            <path
                android:pathData="{letra}"
                android:strokeColor="#FFFFFF"
                android:strokeWidth="{n(17 * K)}" />
            <group
                android:name="reverso"
                android:translateX="{n(c)}"
                android:translateY="{n(-c)}">
                <path
                    android:fillColor="#123E75"
                    android:pathData="M0,0H{LADO}V{LADO}H0Z" />
            </group>
        </group>
    </group>
</vector>'''
    return "\n".join(sangria + l if l else l for l in s.split("\n"))


def animador(prop, tipo, a, b, ms, espera, curva):
    return f'''                <objectAnimator
                    android:duration="{ms}"
                    android:interpolator="@android:interpolator/{curva}"
                    android:propertyName="{prop}"
                    android:startOffset="{espera}"
                    android:valueFrom="{a}"
                    android:valueTo="{b}"
                    android:valueType="{tipo}" />'''


def objetivo(nombre, props):
    tramos = [(INICIO, PASO, MS, 0, "fast_out_slow_in"), (PASO, FIN, MS_VUELTA, MS, "fast_out_slow_in")]
    cuerpo = "\n".join(animador(p, t, f(a), f(b), ms, e, c) for p, t, f in props for a, b, ms, e, c in tramos)
    return f'''    <target android:name="{nombre}">
        <aapt:attr name="android:animation">
            <set>
{cuerpo}
            </set>
        </aapt:attr>
    </target>'''


NOTA = "<!-- Pantalla de inicio. Lo dibuja scripts/inicio_android.py -->\n"
CABEZA = '<?xml version="1.0" encoding="utf-8"?>\n' + NOTA


def main():
    (RES / "drawable-v31").mkdir(exist_ok=True)
    (RES / "drawable/inicio_senal.xml").write_text(CABEZA + vector(FIN) + "\n")
    animado = f'''<animated-vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt">
    <aapt:attr name="android:drawable">
{vector(INICIO, "        ", "")}
    </aapt:attr>
{objetivo("queda", [("pathData", "pathType", media)])}
{objetivo("reverso", [("translateX", "floatType", n), ("translateY", "floatType", lambda c: n(-c))])}
</animated-vector>
'''
    (RES / "drawable-v31/inicio_senal.xml").write_text(CABEZA + animado)
    print("Escritos drawable/inicio_senal.xml y drawable-v31/inicio_senal.xml")


if __name__ == "__main__":
    main()
