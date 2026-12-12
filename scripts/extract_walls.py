#!/usr/bin/env python3
"""
Extract all 41 modular interconnectable isometric wall pieces (4 themes:
Marine Base, Pirate Ship Timber, Water 7 Coastal Town, Alabasta/Ancient Ruins)
from IMG_7112.png into assets/env/ at 2x HD with crisp transparent backgrounds.
"""
import os
from collections import deque
from PIL import Image, ImageFilter, ImageEnhance

SRC = "/home/antigravity/upload/3d8ded87-cc40-4059-950b-85c4b8729262/IMG_7112.png"
OUT_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/env"
os.makedirs(OUT_DIR, exist_ok=True)


def extract_wall(crop, keep_white_inside=False, upscale=2):
    img = crop.convert("RGBA")
    w, h = img.size
    px = img.load()

    def is_bg(r, g, b):
        sat = max(r, g, b) - min(r, g, b)
        return r > 212 and g > 210 and b > 198 and sat < 18

    visited = [[False] * w for _ in range(h)]
    bg_mask = [[False] * w for _ in range(h)]
    q = deque()

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not visited[y][x] and is_bg(*px[x, y][:3]):
                visited[y][x] = True
                bg_mask[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not visited[y][x] and is_bg(*px[x, y][:3]):
                visited[y][x] = True
                bg_mask[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg(*px[nx, ny][:3]):
                    visited[ny][nx] = True
                    bg_mask[ny][nx] = True
                    q.append((nx, ny))

    # Knock out enclosed cream background inside arch openings / wooden railings
    if not keep_white_inside:
        for y in range(h):
            for x in range(w):
                if not bg_mask[y][x]:
                    r, g, b, _ = px[x, y]
                    if r > 234 and g > 232 and b > 220 and (max(r, g, b) - min(r, g, b)) < 14:
                        bg_mask[y][x] = True

    for y in range(h):
        for x in range(w):
            if bg_mask[y][x]:
                px[x, y] = (0, 0, 0, 0)
            else:
                adj = any(
                    0 <= x + dx < w and 0 <= y + dy < h and bg_mask[y + dy][x + dx]
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
                if adj:
                    r, g, b, _ = px[x, y]
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if lum > 206 and sat < 20:
                        new_a = int(max(0, min(255, (238 - lum) / 32.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Keep only the main sprite component (drops any stray label text pixels at very bottom)
    seen = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 20 and not seen[y][x]:
                comp = []
                dq = deque([(x, y)])
                seen[y][x] = True
                while dq:
                    cx, cy = dq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 20:
                            seen[ny][nx] = True
                            dq.append((nx, ny))
                comps.append(comp)
    if comps:
        biggest = max(len(c) for c in comps)
        for comp in comps:
            if len(comp) < biggest * 0.12:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    # 2x HD premultiplied-safe Lanczos upscale
    uw, uh = img.size
    pad = img.copy()
    ppx = pad.load()
    for _ in range(2):
        upd = []
        for y in range(uh):
            for x in range(uw):
                if ppx[x, y][3] == 0:
                    nbrs = [ppx[x + dx, y + dy] for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                            if 0 <= x + dx < uw and 0 <= y + dy < uh and ppx[x + dx, y + dy][3] > 40]
                    if nbrs:
                        upd.append((x, y, (
                            sum(n[0] for n in nbrs) // len(nbrs),
                            sum(n[1] for n in nbrs) // len(nbrs),
                            sum(n[2] for n in nbrs) // len(nbrs),
                            0,
                        )))
        for x, y, v in upd:
            ppx[x, y] = v

    rgb = pad.convert("RGB").resize((uw * upscale, uh * upscale), Image.Resampling.LANCZOS)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=135, threshold=4))
    rgb = ImageEnhance.Color(rgb).enhance(1.07)
    alpha = img.split()[3].resize((uw * upscale, uh * upscale), Image.Resampling.LANCZOS)
    apx = alpha.load()
    for y in range(uh * upscale):
        for x in range(uw * upscale):
            a = apx[x, y]
            apx[x, y] = 0 if a < 36 else 255 if a > 215 else int((a - 36) / 179.0 * 255)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


im = Image.open(SRC).convert("RGBA")

WALL_BOXES = {
    # THEME 1: MARINE BASE FORTRESS WALLS (keep_white_inside=True for solid marble)
    "mw_sw":         (44, 126, 128, 215, True),
    "mw_se":         (157, 126, 240, 215, True),
    "mw_corner_out": (268, 126, 355, 215, True),
    "mw_corner_in":  (42, 232, 130, 314, True),
    "mw_t_junc":     (156, 232, 240, 314, True),
    "mw_x_junc":     (270, 232, 354, 314, True),
    "mw_post":       (68, 334, 112, 412, True),
    "mw_gate":       (159, 334, 237, 412, True),
    "mw_window":     (272, 334, 351, 412, True),
    "mw_low":        (45, 440, 127, 502, True),
    "mw_pillar":     (178, 438, 218, 504, True),

    # THEME 2: PIRATE SHIP & TAVERN TIMBER WALLS
    "tw_sw":         (415, 126, 499, 215, True),
    "tw_se":         (527, 126, 612, 215, True),
    "tw_corner_out": (639, 126, 726, 215, True),
    "tw_corner_in":  (413, 232, 501, 315, True),
    "tw_t_junc":     (527, 232, 613, 315, True),
    "tw_post":       (652, 232, 712, 315, True),
    "tw_door":       (417, 326, 497, 412, True),
    "tw_window":     (530, 326, 612, 412, True),
    "tw_rail":       (413, 438, 500, 504, False),  # False so gaps between rail pickets become transparent!
    "tw_pillar":     (542, 434, 599, 504, True),

    # THEME 3: WATER 7 / COASTAL TOWN WALLS
    "cw_sw":         (41, 590, 131, 682, True),
    "cw_se":         (155, 590, 243, 682, True),
    "cw_corner_out": (265, 590, 360, 682, True),
    "cw_corner_in":  (38, 696, 133, 782, True),
    "cw_t_junc":     (152, 696, 244, 782, True),
    "cw_post":       (286, 696, 338, 782, True),
    "cw_arch":       (46, 792, 126, 876, True),
    "cw_window":     (158, 792, 239, 876, True),
    "cw_low":        (42, 898, 131, 965, False),   # False so stone balustrade gaps become transparent!
    "cw_pillar":     (178, 898, 218, 965, True),

    # THEME 4: ALABASTA / ANCIENT RUINS WALLS
    "rw_sw":         (414, 590, 500, 681, True),
    "rw_se":         (527, 590, 613, 681, True),
    "rw_corner_out": (637, 590, 730, 681, True),
    "rw_corner_in":  (411, 696, 504, 781, True),
    "rw_t_junc":     (525, 696, 613, 781, True),
    "rw_post":       (655, 696, 711, 781, True),
    "rw_arch":       (416, 792, 497, 876, True),
    "rw_window":     (529, 792, 609, 876, False),  # False so pierced window hole becomes transparent!
    "rw_low":        (412, 898, 500, 965, True),
    "rw_pillar":     (548, 898, 590, 965, True),
}

for name, (x0, y0, x1, y1, kw) in WALL_BOXES.items():
    out = extract_wall(im.crop((x0, y0, x1, y1)), keep_white_inside=kw, upscale=2)
    out.save(f"{OUT_DIR}/{name}.png", optimize=True)

print(f"Extracted {len(WALL_BOXES)} HD modular wall sprites into assets/env/!")
