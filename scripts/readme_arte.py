#!/usr/bin/env python3
"""Dibuja las imágenes del README (portada, roles y recorrido de una visita) en
SVG con las mismas piezas de la app: la paleta oscura de
frontend/src/styles.css, Big Shoulders Display para titulares y cifras, Barlow
para el texto, las plazas del plano 2D, la placa amarilla y el tiquete.

El texto se convierte en trazos con las tipografías de la app. Así las imágenes
se ven igual en cualquier equipo y GitHub no necesita fuentes web.

    npm install --prefix frontend    # trae las tipografías
    python3 scripts/readme_arte.py   # escribe docs/imagenes/*.svg

Requiere fontTools, brotli y uharfbuzz (pip install fonttools brotli uharfbuzz).
"""

from io import BytesIO
from pathlib import Path

import uharfbuzz as hb
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = RAIZ / "docs" / "imagenes"
FUENTES = RAIZ / "frontend" / "node_modules" / "@fontsource"


# --- Texto como trazos, con kerning (HarfBuzz) -------------------------------

class Fuente:
    def __init__(self, familia, peso):
        ruta = FUENTES / familia / "files" / f"{familia}-latin-{peso}-normal.woff2"
        if not ruta.exists():
            raise SystemExit(f"No se encuentra {ruta.relative_to(RAIZ)}. Ejecuta npm install --prefix frontend.")
        fuente = TTFont(ruta)
        fuente.flavor = None
        buf = BytesIO()
        fuente.save(buf)
        self.glifos = fuente.getGlyphSet()
        self.orden = fuente.getGlyphOrder()
        self.hb = hb.Font(hb.Face(buf.getvalue()))
        self.upm = fuente["head"].unitsPerEm

    def formar(self, s):
        buf = hb.Buffer()
        buf.add_str(s)
        buf.guess_segment_properties()
        hb.shape(self.hb, buf, {"kern": True, "liga": True})
        faltan = [s[i.cluster] for i in buf.glyph_infos if i.codepoint == 0]
        if faltan:
            raise SystemExit(f"La fuente no tiene {faltan} (en «{s}»)")
        return list(zip(buf.glyph_infos, buf.glyph_positions))

    def ancho(self, s, cuerpo, espacio=0.0):
        trazo = self.formar(s)
        return sum(p.x_advance for _, p in trazo) * cuerpo / self.upm + espacio * max(0, len(trazo) - 1)

    def trazo(self, s, x, y, cuerpo, ancla, espacio):
        x -= {"inicio": 0, "centro": 0.5, "fin": 1}[ancla] * self.ancho(s, cuerpo, espacio)
        k = cuerpo / self.upm
        pluma = SVGPathPen(self.glifos, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
        for info, pos in self.formar(s):
            destino = TransformPen(pluma, (k, 0, 0, -k, x + pos.x_offset * k, y - pos.y_offset * k))
            self.glifos[self.orden[info.codepoint]].draw(destino)
            x += pos.x_advance * k + espacio
        return pluma.getCommands()


CIFRA = Fuente("big-shoulders-display", 900)
TITULO = Fuente("big-shoulders-display", 800)
CODIGO = Fuente("big-shoulders-display", 700)
TEXTO = Fuente("barlow", 400)
MEDIO = Fuente("barlow", 600)
FUERTE = Fuente("barlow", 700)


def texto(s, x, y, cuerpo, color, fuente=TEXTO, ancla="inicio", espacio=0.0):
    return f'<path d="{fuente.trazo(s, x, y, cuerpo, ancla, espacio)}" fill="{color}"/>'


def parrafo(s, x, y, cuerpo, color, ancho, interlinea, fuente=TEXTO):
    lineas, linea = [], ""
    for palabra in s.split():
        prueba = f"{linea} {palabra}".strip()
        if fuente.ancho(prueba, cuerpo) <= ancho:
            linea = prueba
        else:
            lineas.append(linea)
            linea = palabra
    lineas.append(linea)
    return "".join(texto(l, x, y + i * interlinea, cuerpo, color, fuente) for i, l in enumerate(lineas))


# --- Tema oscuro (frontend/src/styles.css) -----------------------------------

NEGRO = "#000000"
SUPERFICIE = "#0f1217"
SUPERFICIE_2 = "#171b21"
SUPERFICIE_3 = "#222831"
TINTA = "#f2f4f5"
TINTA_2 = "#a7b0ba"
AMARILLO = "#f5c518"
ACENTO = "#2f7bea"
RELLENO = "#2266cc"
LIBRE = "#3ddc97"
OCUPADO = "#ff4d5e"
RESERVADO = "#4b90f5"
LINEA = 'stroke="#fff" stroke-opacity="0.8" stroke-width="2"'
PAPEL = "#f4f4f1"


# --- Piezas de la app --------------------------------------------------------

def rect(x, y, w, h, color, r=4, extra=""):
    return f'<rect x="{x:g}" y="{y:g}" width="{w:g}" height="{h:g}" rx="{r}" fill="{color}" {extra}/>'


def marca(x, y, lado):
    """SenalP.tsx: la señal azul con la esquina doblada, y el nombre al lado."""
    cuerpo = "M14 4H74L92 22V82a10 10 0 0 1-10 10H14a10 10 0 0 1-10-10V14a10 10 0 0 1 10-10z"
    k = lado / 88
    return (f'<g transform="translate({x} {y}) scale({k:.4f}) translate(-4 -4)">'
            f'<clipPath id="senal"><path d="{cuerpo}"/></clipPath><path d="{cuerpo}" fill="#1F5FAF"/>'
            '<path d="M32 104V28h20a20 20 0 0 1 0 40H32" fill="none" stroke="#fff" stroke-width="17" '
            'clip-path="url(#senal)"/><path d="M74 4V22H92z" fill="#123E75"/></g>'
            + texto("Parkway", x + lado * 1.34, y + lado * 0.83, lado * 0.96, "#fff", TITULO))


def placa(numero, x, y, ancho, ciudad=True):
    """Placa.tsx: placa colombiana."""
    alto = ancho * (0.37 if ciudad else 0.3)
    borde = max(1.5, ancho * 0.014)
    piezas = [rect(x, y, ancho, alto, AMARILLO, 4 if ciudad else 2, f'stroke="#111" stroke-width="{borde:.1f}"')]
    cuerpo = ancho * 0.235
    piezas.append(texto(numero, x + ancho / 2, y + alto * (0.62 if ciudad else 0.79), cuerpo, "#111", TITULO,
                        "centro", cuerpo * 0.03))
    if ciudad:
        piezas.append(texto("BOGOTÁ D.C.", x + ancho / 2, y + alto * 0.89, ancho * 0.062, "#111", CODIGO, "centro",
                            ancho * 0.008))
    return "".join(piezas)


def plaza(codigo, estado, x, y, w, h, numero=None):
    """MapaEspacios.tsx: una plaza del plano 2D, sin sus líneas laterales."""
    color = {"libre": LIBRE, "ocupado": OCUPADO, "reservado": RESERVADO}[estado]
    piezas = []
    if estado == "ocupado":
        piezas.append(rect(x, y, w, h, OCUPADO, 0, 'fill-opacity="0.18"'))
    piezas.append(rect(x, y + h - 7, w, 7, color, 0))
    piezas.append(texto(codigo, x + 12, y + 28, 22, TINTA if estado == "libre" else TINTA_2, CODIGO))
    if numero:
        ancho = w - 20
        piezas.append(placa(numero, x + 10, y + h - 20 - ancho * 0.3, ancho, ciudad=False))
    return "".join(piezas)


def fila_plazas(plazas, x, y, w, h):
    piezas = [plaza(c, e, x + i * w, y, w, h, n) for i, (c, e, n) in enumerate(plazas)]
    piezas += [f'<path d="M{x + i * w:g} {y}v{h}" {LINEA}/>' for i in range(len(plazas) + 1)]
    return "".join(piezas)


def pestanas(nombres, x, y, ancho):
    """Las pantallas de cada rol, como chips que saltan de línea."""
    piezas, cx, cy = [], x, y
    for nombre in nombres:
        w = MEDIO.ancho(nombre, 17) + 24
        if cx + w > x + ancho:
            cx, cy = x, cy + 42
        piezas.append(rect(cx, cy, w, 34, SUPERFICIE_3) + texto(nombre, cx + 12, cy + 23, 17, TINTA, MEDIO))
        cx += w + 8
    return "".join(piezas)


def barra(x, y, ancho, fraccion):
    return rect(x, y, ancho, 6, SUPERFICIE_3, 3) + rect(x, y, ancho * fraccion, 6, TINTA, 3)


def tiquete(x, y, w, h):
    """Tiquete.tsx: papel con los bordes de arriba y abajo troquelados."""
    paso, n = w / 24, 24
    arriba = "".join(f"a{paso / 2 - 1.5:.2f} {paso / 2 - 1.5:.2f} 0 0 0 {paso - 3:.2f} 0h3" for _ in range(n))
    abajo = "".join(f"a{paso / 2 - 1.5:.2f} {paso / 2 - 1.5:.2f} 0 0 0 {-(paso - 3):.2f} 0h-3" for _ in range(n))
    return f'<path d="M{x} {y}{arriba}V{y + h}{abajo}Z" fill="{PAPEL}"/>'


def svg(ancho, alto, descripcion, piezas):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {ancho} {alto}" role="img" '
            f'aria-label="{descripcion}"><title>{descripcion}</title>'
            f'<clipPath id="marco"><rect width="{ancho}" height="{alto}" rx="12"/></clipPath>'
            f'<g clip-path="url(#marco)"><rect width="{ancho}" height="{alto}" fill="{NEGRO}"/>'
            + "\n".join(piezas) + "</g></svg>\n")


# --- Portada -----------------------------------------------------------------

def portada():
    w, h = 1280, 480
    ancho, alto = 124, 176
    x = 724
    arriba = [("A-01", "ocupado", "KLM 482"), ("A-02", "ocupado", "BOG 777"), ("A-03", "libre", None),
              ("A-04", "ocupado", "FTR 190"), ("A-05", "reservado", "ABC 123")]
    abajo = [("A-06", "libre", None), ("A-07", "ocupado", "HJD 356"), ("A-08", "ocupado", "RVN 041"),
             ("A-09", "libre", None), ("A-10", "ocupado", "DSX 618")]
    piezas = [
        marca(56, 48, 40),
        texto("PARQUEA SIN", 53, 222, 128, TINTA, CIFRA),
        texto("DAR VUELTAS", 53, 346, 128, TINTA, CIFRA),
        texto("Cupos en tiempo real, reservas y cobro exacto", 56, 402, 23, TINTA_2),
        texto("para los parqueaderos de la ciudad.", 56, 432, 23, TINTA_2),
        fila_plazas(arriba, x, 0, ancho, alto),
        # Carril entre las dos filas, con su línea central.
        f'<path d="M{x} {h / 2}H{w}" stroke="{AMARILLO}" stroke-width="4" stroke-dasharray="34 26"/>',
        fila_plazas(abajo, x, h - alto, ancho, alto),
    ]
    return svg(w, h, "Parkway: parquea sin dar vueltas", piezas)


# --- Un panel para cada rol --------------------------------------------------

def roles():
    margen, hueco = 24, 12
    w = 1280
    cw, ch = (w - 2 * margen - hueco) / 2, 316
    fichas = [
        ("VISITANTE", "Ve los cupos libres de cada sede y calcula cuánto pagaría, sin crear una cuenta.",
         ["Cómo funciona", "Cupos", "Tarifas"]),
        ("CLIENTE", "Reserva un espacio por 30 minutos y sigue el tiempo y el valor de su visita.",
         ["Mi parqueo", "Mis vehículos", "Cupos por sede", "Mi historial", "Notificaciones"]),
        ("OPERADOR", "Registra ingresos con la placa o con QR, asigna el espacio y cobra la salida.",
         ["Disponibilidad", "Registrar ingreso", "En el parqueadero", "Reservas", "Historial"]),
        ("ADMINISTRADOR", "Configura sedes, tarifas, horarios y usuarios, y revisa pagos y reportes.",
         ["Sedes", "Pagos", "Usuarios", "Reportes", "Bitácora", "Red neuronal"]),
    ]
    piezas = []
    for i, (titulo, descripcion, pantallas) in enumerate(fichas):
        x = margen + (i % 2) * (cw + hueco)
        y = margen + (i // 2) * (ch + hueco)
        piezas.append(rect(x, y, cw, ch, SUPERFICIE))
        piezas.append(texto(titulo, x + 30, y + 74, 54, TINTA, TITULO))
        piezas.append(parrafo(descripcion, x + 30, y + 114, 20, TINTA_2, 320, 28))
        piezas.append(pestanas(pantallas, x + 30, y + ch - 106, cw - 60))
        dx, dy, dw = x + cw - 30 - 190, y + 34, 190    # la pieza de la app que más usa cada rol
        if titulo == "VISITANTE":
            piezas.append(texto("Automóviles", dx, dy + 16, 18, TINTA_2, MEDIO))
            piezas.append(texto("6", dx - 2, dy + 122, 112, LIBRE, CIFRA))
            piezas.append(texto("cupos libres", dx + 62, dy + 96, 18, TINTA_2))
            piezas.append(texto("de 29", dx + 62, dy + 120, 18, TINTA_2))
            piezas.append(barra(dx, dy + 144, dw, 22 / 29))
        elif titulo == "CLIENTE":
            piezas.append(fila_plazas([("A-05", "reservado", "ABC 123")], dx + 40, dy, 150, 150))
        elif titulo == "OPERADOR":
            piezas.append(rect(dx - 6, dy + 24, dw + 12, dw * 0.37 + 12, "none", 8, f'stroke="{ACENTO}" stroke-width="3"'))
            piezas.append(placa("BOG 777", dx, dy + 30, dw))
        else:
            horas = [.32, .55, .74, .81, .78, .7, .52, .3]
            paso = dw / len(horas)
            for j, v in enumerate(horas):
                alto = 120 * v
                piezas.append(rect(dx + j * paso, dy + 120 - alto, paso - 6, alto, AMARILLO if v == max(horas) else ACENTO, 2))
            piezas.append(texto("Ocupación por hora", dx, dy + 146, 17, TINTA_2, MEDIO))
    alto = 2 * margen + 2 * ch + hueco
    return svg(w, int(alto), "Un panel para cada rol: visitante, cliente, operador y administrador, con sus pantallas", piezas)


# --- Recorrido de una visita -------------------------------------------------

def visita():
    w, margen, hueco = 1280, 24, 12
    cw = (w - 2 * margen - 3 * hueco) / 4
    arte, ch = 214, 424
    pasos = [
        ("LLEGA", ["Valida la placa", "Reconoce el vehículo", "Busca su reserva"]),
        ("ENTRA", ["Toma el espacio reservado", "o el primero libre", "y abre el registro"]),
        ("PARQUEA", ["Nadie más puede ocuparlo", "El valor corre en pantalla", "con la tarifa de la sede"]),
        ("PAGA", ["Cierra el registro", "Libera el espacio", "Emite el comprobante"]),
    ]
    piezas = []
    for i, (titulo, lineas) in enumerate(pasos):
        x, y = margen + i * (cw + hueco), margen
        piezas.append(rect(x, y, cw, ch, SUPERFICIE))
        cx = x + cw / 2
        if i == 0:
            piezas.append(placa("PKW 026", cx - 105, y + 76, 210))
        elif i == 1:
            # Barrera de la portería, abierta.
            px, py = x + 62, y + 178
            franjas = "".join(f'<rect x="{k * 24}" y="-6" width="24" height="12" fill="{"#e5484d" if k % 2 else "#f2f4f5"}"/>'
                              for k in range(7))
            piezas.append(f'<g transform="translate({px} {py - 62}) rotate(-34)">{franjas}</g>')
            piezas.append(rect(px - 17, py - 80, 34, 80, AMARILLO, 3))
            piezas.append(f'<path d="M{x + 24} {py}H{x + cw - 24}" stroke="{SUPERFICIE_3}" stroke-width="4"/>')
        elif i == 2:
            piezas.append(fila_plazas([("A-12", "ocupado", None), ("A-13", "ocupado", "PKW 026"), ("A-14", "libre", None)],
                                      x + 24, y + 42, (cw - 48) / 3, 140))
        else:
            tx, ty, tw = cx - 105, y + 32, 210
            piezas.append(tiquete(tx, ty, tw, 156))
            piezas.append(texto("1 h 20 min", tx + 18, ty + 42, 17, "#5b636b", MEDIO))
            piezas.append(texto("A-13", tx + tw - 18, ty + 42, 17, "#111", FUERTE, "fin"))
            piezas.append(f'<path d="M{tx + 18} {ty + 62}h{tw - 36}" stroke="#c9ccd0" stroke-width="2" stroke-dasharray="7 5"/>')
            piezas.append(texto("$ 7.000", tx + tw / 2, ty + 124, 62, "#111", CIFRA, "centro"))
        piezas.append(f'<circle cx="{x + 42}" cy="{y + arte + 45}" r="18" fill="{RELLENO}"/>')
        piezas.append(texto(str(i + 1), x + 42, y + arte + 52, 20, "#fff", FUERTE, "centro"))
        piezas.append(texto(titulo, x + 74, y + arte + 62, 46, TINTA, TITULO))
        for j, linea in enumerate(lineas):
            piezas.append(texto(linea, x + 24, y + arte + 110 + j * 30, 20, TINTA_2))
    # Franja en vivo.
    fy, fh = margen + ch + hueco, 84
    piezas.append(rect(margen, fy, w - 2 * margen, fh, SUPERFICIE_2))
    piezas.append(f'<circle cx="{margen + 34}" cy="{fy + fh / 2}" r="7" fill="{LIBRE}"/>')
    piezas.append(texto("En vivo", margen + 54, fy + 50, 22, "#9cf0c9", FUERTE))
    piezas.append(texto("Cada paso confirmado cambia los cupos y el plano 3D en todas las pantallas, sin recargar la página.",
                        margen + 146, fy + 49.5, 20, TINTA_2))
    descripcion = ("Recorrido de una visita: llega y se valida la placa; entra y recibe un espacio; parquea mientras corre "
                   "el valor; paga, se libera el espacio y sale el comprobante. Cada paso se ve en vivo en todas las pantallas")
    return svg(w, fy + fh + margen, descripcion, piezas)


def main():
    SALIDA.mkdir(parents=True, exist_ok=True)
    for nombre, dibujar in (("portada", portada), ("roles", roles), ("visita", visita)):
        (SALIDA / f"{nombre}.svg").write_text(dibujar(), encoding="utf-8")
    print("Escritos portada.svg, roles.svg y visita.svg en", SALIDA.relative_to(RAIZ))


if __name__ == "__main__":
    main()
