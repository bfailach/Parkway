#!/usr/bin/env python3
"""Dibuja los íconos de la app instalada con la señal de Parkway
(frontend/src/components/SenalP.tsx).

El sistema recorta el ícono a su propia forma: círculo, cuadrado redondeado,
etc. Por eso el azul llega hasta los bordes y la P va dentro de la zona segura.
La esquina doblada queda solo en la señal completa, porque el recorte la taparía.

    pip install cairosvg
    python3 scripts/iconos.py

En Android 8 o superior el ícono es un vector y no sale de aquí:
res/drawable/ic_launcher_foreground.xml y res/values/ic_launcher_background.xml.
"""

from pathlib import Path

import cairosvg

RAIZ = Path(__file__).resolve().parent.parent / "frontend"
RES = RAIZ / "android/app/src/main/res"
WEB = RAIZ / "public/iconos"

AZUL = "#1F5FAF"
P = '<path d="M32 {fin}V28h20a20 20 0 0 1 0 40H32" fill="none" stroke="#fff" stroke-width="17"/>'


def lleno(forma: str) -> str:
    """Azul de borde a borde, con la forma que recorta el sistema."""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><clipPath id="f">{forma}</clipPath>'
        f'<g clip-path="url(#f)"><path d="M0 0h96v96H0z" fill="{AZUL}"/>{P.format(fin=110)}</g></svg>'
    )


CUADRADO = lleno('<path d="M0 0h96v96H0z"/>')
CIRCULO = lleno('<circle cx="48" cy="48" r="48"/>')
REDONDEADO = lleno('<rect width="96" height="96" rx="20"/>')
DENSIDADES = {"ldpi": 36, "mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}


def guardar(svg: str, ruta: Path, lado: int) -> None:
    cairosvg.svg2png(svg.encode(), write_to=str(ruta), output_width=lado, output_height=lado)
    print(ruta.relative_to(RAIZ), lado)


guardar(CUADRADO, WEB / "maskable-192.png", 192)
guardar(CUADRADO, WEB / "maskable-512.png", 512)
guardar(CUADRADO, WEB / "apple-touch-icon.png", 180)
for densidad, lado in DENSIDADES.items():
    guardar(REDONDEADO, RES / f"mipmap-{densidad}/ic_launcher.png", lado)
    guardar(CIRCULO, RES / f"mipmap-{densidad}/ic_launcher_round.png", lado)
