#!/usr/bin/env python3
"""Gera assets/print.png e assets/demo.gif (820x460) a partir da saída
REAL de `./bin/ara809 demo`. A cena é o laboratório de revelação:
luz vermelha, varal com fotos penduradas por prendedores e bandejas."""
import math
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
L, A = 820, 460
FD = "/usr/share/fonts/truetype/dejavu/"


def fonte(nome, tam):
    return ImageFont.truetype(FD + nome, tam)


SERIF = lambda t: fonte("DejaVuSerif.ttf", t)          # noqa: E731
SERIF_B = lambda t: fonte("DejaVuSerif-Bold.ttf", t)   # noqa: E731
SERIF_I = lambda t: fonte("DejaVuSerif-Italic.ttf", t)  # noqa: E731
MONO = lambda t: fonte("DejaVuSansMono.ttf", t)        # noqa: E731


def ler_demo():
    saida = subprocess.run(
        [str(RAIZ / "bin" / "ara809"), "demo"],
        capture_output=True, text=True, check=True, cwd=RAIZ,
    ).stdout
    camera = re.search(r"câmera: (.+?) · lente (.+)", saida)
    dof = re.search(r"hiperfocal ([\d.]+) m · nítido de ([\d.]+) m a ([\d.]+) m", saida)
    fotos = re.findall(r"(ensaio-\d+\.ppm): nitidez ([\d.]+)", saida)
    if not camera or not dof or len(fotos) != 3:
        sys.exit(f"demo inesperada: {camera} {dof} {fotos}")
    return camera.group(1), dof.groups(), fotos


def foto_papel(d, x, y, larg, alt, cor, nome, nitidez, balanco):
    """Foto de papel pendurada: prendedor, imagem com grade de terços."""
    dx = int(6 * math.sin(balanco))
    d.rounded_rectangle([x + larg // 2 - 8 + dx, y - 24, x + larg // 2 + 8 + dx, y + 8],
                        3, fill=(217, 179, 128), outline=(150, 112, 64), width=2)
    d.rectangle([x + dx, y, x + larg + dx, y + alt], fill=(246, 239, 228),
                outline=(120, 90, 70), width=2)
    ix, iy, il, ia = x + 10 + dx, y + 10, larg - 20, alt - 44
    d.rectangle([ix, iy, ix + il, iy + ia], fill=cor)
    d.ellipse([ix + il // 3 - 13, iy + ia // 3 - 13, ix + il // 3 + 13, iy + ia // 3 + 13],
              fill=(255, 233, 196))
    d.polygon([(ix, iy + ia), (ix + il // 3, iy + ia // 2), (ix + 2 * il // 3, iy + 2 * ia // 3),
               (ix + il, iy + ia // 2), (ix + il, iy + ia)], fill=(32, 20, 16))
    for fx in (1 / 3, 2 / 3):
        for k in range(0, ia, 8):
            d.line([(ix + il * fx, iy + k), (ix + il * fx, iy + k + 4)], fill=(255, 255, 255))
        for k in range(0, il, 8):
            d.line([(ix + k, iy + ia * fx), (ix + k + 4, iy + ia * fx)], fill=(255, 255, 255))
    d.text((ix, y + alt - 28), nome, font=MONO(12), fill=(51, 35, 28))
    d.text((ix, y + alt - 14), f"nitidez {nitidez}", font=MONO(11), fill=(122, 90, 70))


def cena(camera, dof, fotos, fase=0.0):
    img = Image.new("RGB", (L, A), (22, 11, 9))
    d = ImageDraw.Draw(img, "RGBA")
    # brilho da luz vermelha
    for r in range(320, 0, -40):
        d.ellipse([410 - r, -r // 2, 410 + r, r // 2 + 120], fill=(255, 60, 30, 10))
    d.text((30, 22), "ARA 809 · Fotografia", font=SERIF_B(26), fill=(243, 217, 200))
    d.text((30, 56), "A luz vermelha acende, o ensaio se revela.", font=SERIF_I(14), fill=(216, 168, 143))
    # lâmpada vermelha
    pulso = 0.75 + 0.25 * math.sin(fase * math.pi * 2)
    for r in (54, 40, 28):
        d.ellipse([716 - r, 52 - r, 716 + r, 52 + r], fill=(255, 60, 30, int(38 * pulso)))
    d.ellipse([700, 36, 732, 68], fill=(255, 90, 60), outline=(138, 42, 24), width=3)
    d.rectangle([708, 20, 724, 38], fill=(60, 34, 26))

    # varal com as fotos da demo
    d.line([(24, 118), (796, 104)], fill=(138, 106, 84), width=3)
    cores = [(122, 74, 58), (74, 90, 106), (58, 74, 58)]
    for i, (nome, nitidez) in enumerate(fotos):
        x = 56 + i * 248
        y = 128 - i * 4
        foto_papel(d, x, y, 208, 196, cores[i], nome, nitidez, fase * math.pi * 2 + i)

    # bandejas
    rotulos = ["1 · revelador", "2 · interruptor", "3 · fixador"]
    liquidos = [(200, 70, 40), (210, 120, 50), (180, 150, 120)]
    for i in range(3):
        x = 40 + i * 258
        d.rounded_rectangle([x, 356, x + 232, 430], 10, fill=(43, 23, 18),
                            outline=(92, 52, 40), width=3)
        onda = int(3 * math.sin(fase * math.pi * 4 + i))
        d.rounded_rectangle([x + 12, 388 + onda, x + 220, 420], 7, fill=liquidos[i] + (190,))
        d.text((x + 14, 364), rotulos[i], font=SERIF_B(15), fill=(243, 217, 200))
    hiper, perto, longe = (v.replace(".", ",") for v in dof)
    d.text((30, 438), f"{camera} · hiperfocal {hiper} m · nítido de {perto} m a {longe} m (50 mm f/2.8)",
           font=MONO(13), fill=(216, 168, 143))
    return img


def main():
    camera, dof, fotos = ler_demo()
    assets = RAIZ / "assets"
    assets.mkdir(exist_ok=True)
    cena(camera, dof, fotos, fase=0.1).save(assets / "print.png")
    quadros = [cena(camera, dof, fotos, fase=i / 12) for i in range(12)]
    quadros[0].save(assets / "demo.gif", save_all=True, append_images=quadros[1:],
                    duration=240, loop=0)
    print("print.png e demo.gif gerados (820x460, 12 quadros)")


if __name__ == "__main__":
    main()
