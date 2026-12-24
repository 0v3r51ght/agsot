#!/usr/bin/env python3
"""Render a tmux ANSI capture as a clean PNG screenshot. Made by 0v3r51ght."""
import argparse, re, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SGR = re.compile(r"\x1b\[([0-9;]*)m")
BASE = [
    (12, 16, 14), (210, 80, 80), (80, 200, 120), (220, 190, 90),
    (100, 140, 220), (190, 110, 190), (90, 200, 200), (210, 220, 210),
    (100, 110, 105), (240, 110, 110), (120, 240, 150), (250, 220, 120),
    (130, 170, 250), (230, 140, 230), (120, 230, 230), (250, 250, 250),
]

def palette(n: int):
    if n < 16: return BASE[n]
    if n < 232:
        n -= 16
        steps = (0, 95, 135, 175, 215, 255)
        return (steps[n // 36], steps[(n // 6) % 6], steps[n % 6])
    v = 8 + (n - 232) * 10
    return (v, v, v)

def apply_sgr(state, codes):
    vals = [int(x) if x else 0 for x in codes.split(";")] if codes else [0]
    i = 0
    while i < len(vals):
        c = vals[i]
        if c == 0:
            state.update(fg=(216, 230, 216), bg=None, bold=False, dim=False)
        elif c == 1: state["bold"] = True
        elif c == 2: state["dim"] = True
        elif c == 22: state["bold"] = state["dim"] = False
        elif 30 <= c <= 37: state["fg"] = BASE[c - 30]
        elif 90 <= c <= 97: state["fg"] = BASE[c - 90 + 8]
        elif 40 <= c <= 47: state["bg"] = BASE[c - 40]
        elif 100 <= c <= 107: state["bg"] = BASE[c - 100 + 8]
        elif c == 39: state["fg"] = (216, 230, 216)
        elif c == 49: state["bg"] = None
        elif c in (38, 48) and i + 2 < len(vals) and vals[i + 1] == 5:
            col = palette(vals[i + 2]); state["fg" if c == 38 else "bg"] = col; i += 2
        elif c in (38, 48) and i + 4 < len(vals) and vals[i + 1] == 2:
            col = tuple(vals[i + 2:i + 5]); state["fg" if c == 38 else "bg"] = col; i += 4
        i += 1

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--title", default="A.G.S.O.T // Assault Garden")
    ap.add_argument("--font", default="/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf")
    ap.add_argument("--size", type=int, default=16)
    args = ap.parse_args()

    lines = Path(args.input).read_text(errors="replace").splitlines()
    while lines and not lines[-1].strip(): lines.pop()
    font = ImageFont.truetype(args.font, args.size)
    bold = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", args.size)
    cell_w = font.getlength("M")
    line_h = round(args.size * 1.42)
    pad, top = 26, 54
    width = max([len(SGR.sub("", ln)) for ln in lines] + [1])
    img = Image.new("RGB", (pad * 2 + int(cell_w * width), top + pad + line_h * len(lines)), (9, 12, 10))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, img.width, 36), fill=(18, 24, 20))
    d.ellipse((16, 13, 26, 23), fill=(230, 90, 90)); d.ellipse((32, 13, 42, 23), fill=(230, 190, 80)); d.ellipse((48, 13, 58, 23), fill=(90, 200, 120))
    d.text((76, 10), args.title, font=bold, fill=(160, 190, 170))
    state = dict(fg=(216, 230, 216), bg=None, bold=False, dim=False)
    for row, raw in enumerate(lines):
        x, y = pad, top + row * line_h
        pos = 0
        for m in SGR.finditer(raw):
            text = raw[pos:m.start()]
            x = draw_text(d, text, x, y, state, font, bold, cell_w)
            apply_sgr(state, m.group(1)); pos = m.end()
        draw_text(d, raw[pos:], x, y, state, font, bold, cell_w)
    img.save(args.output)
    print(f"wrote {args.output} ({img.width}x{img.height})")

def draw_text(d, text, x, y, state, font, bold, cell_w):
    if not text: return x
    fg = state["fg"]
    if state["dim"]: fg = tuple(max(0, int(v * 0.62)) for v in fg)
    f = bold if state["bold"] else font
    for ch in text:
        if state["bg"] is not None:
            d.rectangle((x, y - 2, x + cell_w, y + font.size + 4), fill=state["bg"])
        if ch != " ":
            d.text((x, y), ch, font=f, fill=fg)
        x += cell_w
    return x

if __name__ == "__main__":
    main()
