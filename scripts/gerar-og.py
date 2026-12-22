#!/usr/bin/env python3
"""Gera as imagens de prévia de compartilhamento (Open Graph) do Biblibooks.

Composição local, sem custo, a partir dos assets do próprio repositório:
- public/og/biblibooks.png  (1200x630, logo oficial raposinha no livro)
- public/og/biblo-<chave>.jpg (1200x630, foto de cada Biblo do catálogo)

Cada imagem também ganha um .b64 ao lado: no repositório o binário viaja
em base64 (o push pelo GitHub aqui só aceita texto) e o servidor entrega
o arquivo de verdade na rota /og/... — mesmo padrão de GLB/ícones/sons.

Uso:  python3 scripts/gerar-og.py     (requer Pillow e Node)
"""
import base64
import io
import json
import math
import os
import random
import subprocess
import textwrap

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
PUBLIC = os.path.join(ROOT, "public")
OG_DIR = os.path.join(PUBLIC, "og")
W, H = 1200, 630

FONT_BOLD = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
if not os.path.exists(FONT_BOLD):  # alternativa comum em outras distros
    FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

NAVY = (6, 18, 46)        # #06122e
BLUE = (11, 61, 145)      # Azul Biblibooks profundo
SKY = (56, 189, 248)      # celeste
WHITE = (255, 255, 255)
SOFT = (191, 219, 254)    # azul clarinho p/ texto secundário

RARITY_COLORS = {
    "comum": (148, 197, 255),
    "raro": (56, 189, 248),
    "épico": (192, 132, 252),
    "lendário": (251, 191, 36),
}


def font(size, bold=True):
    return ImageFont.truetype(FONT_BOLD if bold else FONT_REG, size)


def background(seed=7):
    """Fundo Azul Biblibooks escuro, com brilho celeste e estrelas."""
    img = Image.new("RGB", (W, H), NAVY)
    px = img.load()
    for y in range(H):
        for x in range(0, W, 4):
            t = (x / W) * 0.55 + (1 - y / H) * 0.45
            r = int(NAVY[0] + (BLUE[0] - NAVY[0]) * t)
            g = int(NAVY[1] + (BLUE[1] - NAVY[1]) * t)
            b = int(NAVY[2] + (BLUE[2] - NAVY[2]) * t)
            for dx in range(4):
                if x + dx < W:
                    px[x + dx, y] = (r, g, b)
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([W - 620, -260, W + 180, 540], fill=(0, 60, 110))
    gd.ellipse([-320, H - 300, 360, H + 320], fill=(0, 34, 74))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    img = Image.blend(img, Image.blend(img, glow, 0.85), 0.55)
    d = ImageDraw.Draw(img, "RGBA")
    rng = random.Random(seed)
    for _ in range(130):
        x, y = rng.uniform(0, W), rng.uniform(0, H)
        r = rng.choice([1, 1, 1.6, 2.4])
        a = rng.randint(60, 200)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, a))
    for _ in range(14):  # estrelinhas de 4 pontas
        x, y, s = rng.uniform(30, W - 30), rng.uniform(30, H - 30), rng.uniform(5, 11)
        pts = [(x, y - s), (x + s * 0.22, y - s * 0.22), (x + s, y),
               (x + s * 0.22, y + s * 0.22), (x, y + s),
               (x - s * 0.22, y + s * 0.22), (x - s, y),
               (x - s * 0.22, y - s * 0.22)]
        d.polygon(pts, fill=(186, 230, 253, 170))
    # órbita discreta atrás do mascote/logo
    d.ellipse([W - 560, 55, W - 40, 575], outline=(125, 211, 252, 90), width=3)
    d.ellipse([W - 505, 105, W - 95, 525], outline=(125, 211, 252, 45), width=2)
    return img


def paste_contain(base, art, box):
    """Cola `art` (RGBA) cabendo em box=(x0,y0,x1,y1), centralizado."""
    bw, bh = box[2] - box[0], box[3] - box[1]
    scale = min(bw / art.width, bh / art.height)
    size = (max(1, round(art.width * scale)), max(1, round(art.height * scale)))
    art = art.resize(size, Image.LANCZOS)
    x = box[0] + (bw - size[0]) // 2
    y = box[1] + (bh - size[1]) // 2
    shadow = Image.new("RGBA", base.size, (0, 0, 0, 0))
    alpha = art.split()[3].point(lambda a: int(a * 0.45))
    shadow.paste(Image.new("RGBA", size, (2, 8, 30, 255)), (x, y + 16), alpha)
    base.paste(Image.alpha_composite(base.convert("RGBA"),
                                     shadow.filter(ImageFilter.GaussianBlur(14))).convert("RGB"),
               (0, 0))
    base.paste(art, (x, y), art)
    return base


def wrap(draw, text, fnt, max_width):
    lines = []
    for part in text.split("\n"):
        line = ""
        for word in part.split():
            trial = (line + " " + word).strip()
            if draw.textlength(trial, font=fnt) <= max_width or not line:
                line = trial
            else:
                lines.append(line)
                line = word
        if line:
            lines.append(line)
    return lines


def save(img, name, fmt):
    os.makedirs(OG_DIR, exist_ok=True)
    path = os.path.join(OG_DIR, name)
    if fmt == "PNG":
        img.save(path, "PNG", optimize=True)
    else:
        img.save(path, "JPEG", quality=84, optimize=True, progressive=True)
    with open(path, "rb") as fh:
        data = fh.read()
    with open(path + ".b64", "w") as fh:
        fh.write(base64.b64encode(data).decode())
    print(f"{name}: {len(data) / 1024:.0f} KB")
    return len(data)


def main_image():
    img = background(seed=11)
    logo = Image.open(os.path.join(PUBLIC, "logo.png")).convert("RGBA")
    img = paste_contain(img, logo, (655, 45, 1165, 590))
    d = ImageDraw.Draw(img)
    x = 84
    d.text((x, 118), "Bibli", font=font(104), fill=WHITE)
    w = d.textlength("Bibli", font=font(104))
    d.text((x + w, 118), "books", font=font(104), fill=SKY)
    d.rounded_rectangle([x + 4, 248, x + 190, 256], radius=4, fill=SKY)
    y = 282
    for line in wrap(d, "Seu universo literário em um só lugar.", font(46), 540):
        d.text((x, y), line, font=font(46), fill=WHITE)
        y += 58
    y += 14
    for line in wrap(d, "Biblioteca, diário de leitura, clubes, comunidade e os Biblos.",
                     font(29, bold=False), 530):
        d.text((x, y), line, font=font(29, bold=False), fill=SOFT)
        y += 40
    return img


def biblo_image(entry, photo_b64):
    key, name, species, _owner, origin, _category, rarity, _icon = entry
    display = name or species
    img = background(seed=sum(ord(c) for c in key))
    art = Image.open(io.BytesIO(base64.b64decode(photo_b64))).convert("RGBA")
    img = paste_contain(img, art, (640, 55, 1160, 580))
    d = ImageDraw.Draw(img, "RGBA")
    x = 84
    d.text((x, 92), "MEU AMIGO LITERÁRIO", font=font(27), fill=SKY)
    size = 96
    while size > 44 and d.textlength(display, font=font(size)) > 540:
        size -= 6
    d.text((x, 140), display, font=font(size), fill=WHITE)
    y = 140 + size + 26
    sub = species if name else origin
    if name and origin:
        sub = f"{species} · {origin}"
    for line in wrap(d, sub, font(36, bold=False), 530):
        d.text((x, y), line, font=font(36, bold=False), fill=SOFT)
        y += 47
    y += 16
    label = rarity.upper()
    tw = d.textlength(label, font=font(30))
    color = RARITY_COLORS.get(rarity, SKY)
    d.rounded_rectangle([x, y, x + tw + 52, y + 56], radius=28,
                        fill=color + (38,), outline=color + (255,), width=3)
    d.text((x + 26, y + 10), label, font=font(30), fill=color)
    y += 92
    d.text((x, y), "Biblibooks", font=font(34), fill=WHITE)
    w = d.textlength("Biblibooks", font=font(34))
    d.text((x + w + 14, y + 5), "· seu universo literário",
           font=font(27, bold=False), fill=SOFT)
    return img


def main():
    total = save(main_image(), "biblibooks.png", "PNG")
    out = subprocess.run(
        ["node", "-e",
         "const {BIBLOS_CATALOG,BIBLOS_PHOTOS}=require('./biblos-catalog');"
         "process.stdout.write(JSON.stringify({catalog:BIBLOS_CATALOG,photos:BIBLOS_PHOTOS}))"],
        cwd=ROOT, capture_output=True, text=True, check=True)
    data = json.loads(out.stdout)
    for entry in data["catalog"]:
        photos = data["photos"].get(entry[0]) or []
        if not photos:
            print(f"sem foto, pulando {entry[0]}")
            continue
        total += save(biblo_image(entry, photos[0]), entry[0] + ".jpg", "JPEG")
    print(f"total: {total / 1024 / 1024:.2f} MB em {OG_DIR}")


if __name__ == "__main__":
    main()
