#!/usr/bin/env python3
"""Render a tmux ANSI capture as a polished A.G.S.O.T terminal card.

Usage:
  ansi2png.py capture.txt out.png --title "MCP control" --lines 24:38 --size 16
"""
import argparse
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

SGR = re.compile(r"\x1b\[([0-9;]*)m")
ANSI = re.compile(r"\x1b\[[0-9;]*m")
BASE = [
    (12, 16, 14), (210, 80, 80), (80, 200, 120), (220, 190, 90),
    (100, 140, 220), (190, 110, 190), (90, 200, 200), (210, 220, 210),
    (100, 110, 105), (240, 110, 110), (120, 240, 150), (250, 220, 120),
    (130, 170, 250), (230, 140, 230), (120, 230, 230), (250, 250, 250),
]
FG = (212, 228, 214)
DIM = (130, 150, 137)


def palette(n):
    if n < 16:
        return BASE[n]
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
            state.update(fg=FG, bg=None, bold=False, dim=False)
        elif c == 1:
            state["bold"] = True
        elif c == 2:
            state["dim"] = True
        elif c == 22:
            state["bold"] = state["dim"] = False
        elif 30 <= c <= 37:
            state["fg"] = BASE[c - 30]
        elif 90 <= c <= 97:
            state["fg"] = BASE[c - 90 + 8]
        elif 40 <= c <= 47:
            state["bg"] = BASE[c - 40]
        elif 100 <= c <= 107:
            state["bg"] = BASE[c - 100 + 8]
        elif c == 39:
            state["fg"] = FG
        elif c == 49:
            state["bg"] = None
        elif c in (38, 48) and i + 2 < len(vals) and vals[i + 1] == 5:
            state["fg" if c == 38 else "bg"] = palette(vals[i + 2])
            i += 2
        elif c in (38, 48) and i + 4 < len(vals) and vals[i + 1] == 2:
            state["fg" if c == 38 else "bg"] = tuple(vals[i + 2:i + 5])
            i += 4
        i += 1


def plain(line):
    return ANSI.sub("", line)


def select_lines(lines, spec):
    if not spec:
        return lines
    start, end = spec.split(":", 1)
    start = int(start) if start else 1
    end = int(end) if end else len(lines)
    return lines[start - 1:end]


def trim(lines):
    out = []
    for line in lines:
        stripped = plain(line).rstrip()
        if set(stripped) <= set("─━ "):
            continue
        if not stripped:
            if out and out[-1] != "":
                out.append("")
            continue
        out.append(line.rstrip())
    while out and not out[0]:
        out.pop(0)
    while out and not out[-1]:
        out.pop()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("input")
    ap.add_argument("output")
    ap.add_argument("--title", default="Assault Garden")
    ap.add_argument("--lines", default=None)
    ap.add_argument("--size", type=int, default=16)
    ap.add_argument("--font", default="/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf")
    ap.add_argument("--bold-font", default="/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf")
    ap.add_argument("--chrome", action="store_true", default=True)
    args = ap.parse_args()

    raw = Path(args.input).read_text(errors="replace").splitlines()
    lines = trim(select_lines(raw, args.lines))
    if not lines:
        raise SystemExit("no content to render")

    s = 2
    size = args.size * s
    font = ImageFont.truetype(args.font, size)
    bold = ImageFont.truetype(args.bold_font, size)
    cell_w = int(font.getlength("M"))
    line_h = int(round(size * 1.42))
    pad = 28 * s
    chrome_h = 44 * s if args.chrome else 0
    radius = 14 * s

    width = max(int(font.getlength(plain(ln))) for ln in lines) + pad * 2
    width = max(width, int(font.getlength(" A.G.S.O.T  //  " + args.title)) + 120 * s)
    height = chrome_h + pad * 2 + line_h * len(lines)
    canvas_w, canvas_h = width + 36 * s, height + 36 * s

    # Soft shadow behind a rounded dark card.
    shadow = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((18 * s, 22 * s, canvas_w - 6 * s, canvas_h - 6 * s), radius=radius, fill=(0, 0, 0, 165))
    shadow = shadow.filter(ImageFilter.GaussianBlur(12 * s))

    card = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    mask = Image.new("L", (width, height), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, width - 1, height - 1), radius=radius, fill=255)

    bg = Image.new("RGBA", (width, height), (11, 16, 13, 255))
    bd = ImageDraw.Draw(bg)
    for y in range(height):
        t = y / max(1, height)
        bd.line((0, y, width, y), fill=(int(11 + 5 * t), int(16 + 10 * t), int(13 + 6 * t), 255))
    bd.rounded_rectangle((0, 0, width - 1, height - 1), radius=radius, outline=(48, 74, 59, 255), width=max(1, s))
    card.paste(bg, (0, 0), mask)

    d = ImageDraw.Draw(card)
    if args.chrome:
        d.rounded_rectangle((0, 0, width - 1, chrome_h + radius), radius=radius, fill=(17, 24, 20, 255))
        d.rectangle((0, chrome_h - radius, width - 1, chrome_h), fill=(17, 24, 20, 255))
        d.line((0, chrome_h, width, chrome_h), fill=(45, 68, 54, 255), width=max(1, s))
        for i, color in enumerate(((224, 92, 82), (224, 178, 74), (96, 190, 118))):
            cx = 22 * s + i * 19 * s
            d.ellipse((cx, 16 * s, cx + 11 * s, 27 * s), fill=color)
        d.text((90 * s, 13 * s), f"A.G.S.O.T  //  {args.title}", font=bold, fill=(156, 188, 166))
        d.line((0, chrome_h + 2 * s, width, chrome_h + 2 * s), fill=(74, 222, 128, 90), width=max(1, s))

    state = dict(fg=FG, bg=None, bold=False, dim=False)
    y0 = chrome_h + pad
    for row, raw_line in enumerate(lines):
        x = pad
        y = y0 + row * line_h
        pos = 0
        for m in SGR.finditer(raw_line):
            x = draw_text(d, raw_line[pos:m.start()], x, y, state, font, bold, cell_w, s)
            apply_sgr(state, m.group(1))
            pos = m.end()
        draw_text(d, raw_line[pos:], x, y, state, font, bold, cell_w, s)

    out = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    out.alpha_composite(shadow, (0, 0))
    out.alpha_composite(card, (18 * s, 18 * s))
    out.save(args.output)
    print(f"wrote {args.output} ({out.width}x{out.height})")


def draw_text(d, text, x, y, state, font, bold, cell_w, s):
    if not text:
        return x
    fg = state["fg"]
    if state["dim"]:
        fg = tuple(max(0, int(v * 0.60)) for v in fg)
    f = bold if state["bold"] else font
    for ch in text:
        if state["bg"] is not None and ch != " ":
            d.rectangle((x, y - 2 * s, x + cell_w, y + font.size + 2 * s), fill=state["bg"])
        if ch != " ":
            d.text((x, y), ch, font=f, fill=fg)
        x += cell_w
    return x


if __name__ == "__main__":
    main()
