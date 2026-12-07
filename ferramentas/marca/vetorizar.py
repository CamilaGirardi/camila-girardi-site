#!/usr/bin/env python3
"""Vetoriza o logotipo (PNG/WebP com fundo transparente) em SVG usando potrace.

Uso: python3 -I ferramentas/marca/vetorizar.py   (rodar na raiz do repositório)

Gera em marca/:
  monograma-<cor>.svg, logo-horizontal-<cor>.svg, logo-vertical-<cor>.svg
"""
import os
import re
import subprocess
import tempfile

from PIL import Image

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
ORIG = os.path.join(RAIZ, "marca", "original")
SAIDA = os.path.join(RAIZ, "marca")

CORES = {
    "cobre": "#A57865",    # cor original do logotipo (decorativa)
    "escuro": "#7A4E3E",   # texto/botões (7:1 no branco)
    "tinta": "#3E2A22",    # quase preto da família
    "branco": "#FFFFFF",
    "dourado": "#FBC97E",  # detalhe do receituário (decorativo)
}

ESCALA = 4  # amplia antes de vetorizar para curvas mais lisas


def tracar(img_rgba, caixa):
    """Devolve (largura, altura, paths_svg) do recorte `caixa` (x0,y0,x1,y1)."""
    alfa = img_rgba.getchannel("A").crop(caixa)
    w, h = alfa.size
    grande = alfa.resize((w * ESCALA, h * ESCALA), Image.LANCZOS)
    # potrace traça o preto: alfa alto -> preto
    bw = grande.point(lambda v: 0 if v >= 110 else 255).convert("1")
    with tempfile.TemporaryDirectory() as tmp:
        pbm = os.path.join(tmp, "in.pbm")
        svg = os.path.join(tmp, "out.svg")
        bw.save(pbm)
        subprocess.run(
            ["potrace", pbm, "-s", "-o", svg, "--turdsize", "8",
             "--alphamax", "1.0", "--opttolerance", "0.2", "--flat"],
            check=True,
        )
        texto = open(svg, encoding="utf-8").read()
    # Extrai o grupo com o transform e os paths
    grupo = re.search(r"<g transform=\"([^\"]+)\"[^>]*>(.*?)</g>", texto, re.S)
    transform, corpo = grupo.group(1), grupo.group(2)
    # potrace usa pt = px aqui; ajusta a escala de volta para o tamanho original
    corpo = re.sub(r"\s+", " ", corpo).strip()
    paths = f'<g transform="scale({1/ESCALA}) {transform}">{corpo}</g>'
    return w, h, paths


def escrever(nome, w, h, paths, cor, margem=0):
    vb = f"{-margem} {-margem} {w + 2*margem} {h + 2*margem}"
    titulo = "Camila Girardi Estética Avançada"
    conteudo = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" '
        f'role="img" aria-label="{titulo}">'
        f"<title>{titulo}</title>"
        f'<g fill="{cor}">{paths}</g></svg>\n'
    )
    with open(os.path.join(SAIDA, nome), "w", encoding="utf-8") as f:
        f.write(conteudo)


def caixa_alfa(img, faixa_y=None):
    a = img.getchannel("A")
    if faixa_y:
        recorte = a.crop((0, faixa_y[0], a.width, faixa_y[1]))
        x0, y0, x1, y1 = recorte.getbbox()
        return (x0, y0 + faixa_y[0], x1, y1 + faixa_y[0])
    return a.getbbox()


def main():
    vert = Image.open(os.path.join(ORIG, "logo-vertical.webp")).convert("RGBA")
    hori = Image.open(os.path.join(ORIG, "logo-horizontal.webp")).convert("RGBA")

    pecas = {
        # monograma: parte de cima do logo vertical (antes do nome)
        "monograma": tracar(vert, caixa_alfa(vert, (600, 1060))),
        "logo-vertical": tracar(vert, caixa_alfa(vert)),
        "logo-horizontal": tracar(hori, caixa_alfa(hori)),
    }
    for nome, (w, h, paths) in pecas.items():
        for cor_nome, cor in CORES.items():
            escrever(f"{nome}-{cor_nome}.svg", w, h, paths, cor)
        print(f"{nome}: {w}x{h}")


if __name__ == "__main__":
    main()
