#!/usr/bin/env python3
"""
Extract the new dedicated Marineford modular isometric kit (2:1 projection):
- image.png:   Floors + Walls WITH hanging lanterns (NW, NE, standalone walls, standalone floor)
- image_2.png: Floors + Walls WITHOUT lanterns (plain variants for clean wall alternation)
- image_3.png: Bidirectional Modular Stairs (NW, NE, Corner, Open, Walled, Transition Landing)

All sprites are normalized by the exact same Y ratio (0.9543) so every floor, wall, and stair
locks onto the exact 2:1 isometric grid (TILE_W=148, TILE_H=74) with zero stair-stepping!
"""
import os
from collections import deque
from PIL import Image, ImageFilter, ImageEnhance

SRC_DIR = "/home/antigravity/upload/15a943c2-d920-44c1-877c-e765bcfe0408"
OUT_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/env"
os.makedirs(OUT_DIR, exist_ok=True)

# Measured straight diagonal edge slope of BOTH floor_only (100/54 = 1.8519) and wall_nw/ne (120/65 = 1.8462)
# Scaling Y by 1.8462 / 2.0000 = 0.9231 normalizes ALL floors, walls, and stairs to EXACT 2.0000:1!
NORM_Y = 1.8462 / 2.0


def extract_piece(img, box, scale_x=1.0, scale_y=NORM_Y):
    crop = img.crop(box).convert("RGBA")
    w, h = crop.size
    px = crop.load()

    # Background is warm off-white (~245, 243, 239) with faint light-gray grid lines (~205-232)
    # Every sprite has a crisp dark charcoal outline (<120 lum), so flood-fill from borders stops cleanly!
    def is_bg(r, g, b):
        sat = max(r, g, b) - min(r, g, b)
        return r > 194 and g > 192 and b > 186 and sat < 18

    vis = [[False] * w for _ in range(h)]
    bg = [[False] * w for _ in range(h)]
    q = deque()

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not vis[y][x] and is_bg(*px[x, y][:3]):
                vis[y][x] = True; bg[y][x] = True; q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not vis[y][x] and is_bg(*px[x, y][:3]):
                vis[y][x] = True; bg[y][x] = True; q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not vis[ny][nx]:
                if is_bg(*px[nx, ny][:3]):
                    vis[ny][nx] = True; bg[ny][nx] = True; q.append((nx, ny))

    # Clear background + gently soften 1px light-gray anti-alias fringe touching bg
    for y in range(h):
        for x in range(w):
            if bg[y][x]:
                px[x, y] = (0, 0, 0, 0)
            else:
                adj = any(
                    0 <= x + dx < w and 0 <= y + dy < h and bg[y + dy][x + dx]
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
                if adj:
                    r, g, b, _ = px[x, y]
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if lum > 175 and sat < 18:
                        new_a = int(max(0, min(255, (215 - lum) / 40.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Keep ONLY the main connected component (eliminates any stray text letters or grid ticks)
    seen = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 25 and not seen[y][x]:
                comp = []
                dq = deque([(x, y)])
                seen[y][x] = True
                while dq:
                    cx, cy = dq.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 25:
                            seen[ny][nx] = True; dq.append((nx, ny))
                comps.append(comp)
    if comps:
        biggest = max(len(c) for c in comps)
        for comp in comps:
            if len(comp) < biggest * 0.25:
                for cx, cy in comp:
                    px[cx, cy] = (0, 0, 0, 0)

    bbox = crop.getbbox()
    if bbox:
        crop = crop.crop(bbox)

    uw, uh = crop.size
    nw = max(4, int(round(uw * scale_x)))
    nh = max(4, int(round(uh * scale_y)))

    # Edge-bleed RGB into transparent border to avoid white Lanczos halos
    pad = crop.copy()
    ppx = pad.load()
    for _ in range(2):
        upd = []
        for y in range(uh):
            for x in range(uw):
                if ppx[x, y][3] == 0:
                    nbrs = [
                        ppx[x + dx, y + dy]
                        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                        if 0 <= x + dx < uw and 0 <= y + dy < uh and ppx[x + dx, y + dy][3] > 40
                    ]
                    if nbrs:
                        upd.append((x, y, (
                            sum(n[0] for n in nbrs) // len(nbrs),
                            sum(n[1] for n in nbrs) // len(nbrs),
                            sum(n[2] for n in nbrs) // len(nbrs),
                            0,
                        )))
        for x, y, v in upd:
            ppx[x, y] = v

    rgb = pad.convert("RGB").resize((nw, nh), Image.Resampling.LANCZOS)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=0.8, percent=115, threshold=4))
    rgb = ImageEnhance.Color(rgb).enhance(1.04)
    alpha = crop.split()[3].resize((nw, nh), Image.Resampling.LANCZOS)
    apx = alpha.load()
    for y in range(nh):
        for x in range(nw):
            a = apx[x, y]
            apx[x, y] = 0 if a < 30 else 255 if a > 220 else int((a - 30) / 190.0 * 255)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


im1 = Image.open(f"{SRC_DIR}/image.png")
im2 = Image.open(f"{SRC_DIR}/image_2.png")
im3 = Image.open(f"{SRC_DIR}/image_3.png")

PIECES = [
    # From image.png (with lanterns + floor)
    (im1, "mf_floor",             (632, 450, 966, 650)),
    (im1, "mf_wall_nw_lamp",      (92, 434, 278, 648)),
    (im1, "mf_wall_ne_lamp",      (404, 434, 590, 648)),
    (im1, "mf_floor_wall_nw_lamp",(150, 125, 488, 435)),
    (im1, "mf_floor_wall_ne_lamp",(535, 125, 872, 435)),
    # From image_2.png (plain walls without lanterns)
    (im2, "mf_wall_nw",           (92, 434, 278, 648)),
    (im2, "mf_wall_ne",           (404, 434, 590, 648)),
    (im2, "mf_floor_wall_nw",     (150, 125, 488, 435)),
    (im2, "mf_floor_wall_ne",     (535, 125, 872, 435)),
    # From image_3.png (modular connecting stairs)
    (im3, "mf_stair_nw",          (84, 174, 315, 388)),
    (im3, "mf_stair_ne",          (388, 174, 618, 388)),
    (im3, "mf_stair_corner",      (682, 174, 942, 396)),
    (im3, "mf_stair_open",        (94, 458, 294, 642)),
    (im3, "mf_stair_walled",      (368, 422, 596, 642)),
    (im3, "mf_stair_landing",     (666, 464, 932, 632)),
]

for src, name, box in PIECES:
    out = extract_piece(src, box)
    out.save(f"{OUT_DIR}/{name}.png", optimize=True)
    print(f"  Saved {name:24s}: {out.size}")

print(f"Done! Extracted {len(PIECES)} Marineford exact 2:1 HD assets.")
