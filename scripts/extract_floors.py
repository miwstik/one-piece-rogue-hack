#!/usr/bin/env python3
"""
Extract all 30 seamless isometric floor tiles (6 biomes x 5 variants) from IMG_7111.png
into assets/env/f_*.png at 2x HD with crisp transparent backgrounds and zero grid lines.
"""
import os
from collections import deque
from PIL import Image, ImageFilter, ImageEnhance

SRC = "/home/antigravity/upload/9489314f-ee11-44f1-a5dc-62d4ad8f8206/IMG_7111.png"
OUT_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/env"
os.makedirs(OUT_DIR, exist_ok=True)


def extract_seamless_tile(crop, upscale=2):
    """
    Edge-seeded flood-fill removing warm cream background AND faint grey guide lines
    while preserving 100% of bright white Marine marble inside crisp dark outlines.
    """
    img = crop.convert("RGBA")
    w, h = img.size
    px = img.load()

    def is_bg_or_guideline(r, g, b):
        sat = max(r, g, b) - min(r, g, b)
        # Cream bg (~244,243,238) and thin grey grid guides (~198..230, very low saturation)
        return r > 188 and g > 186 and b > 180 and sat < 18

    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not visited[y][x] and is_bg_or_guideline(*px[x, y][:3]):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not visited[y][x] and is_bg_or_guideline(*px[x, y][:3]):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg_or_guideline(*px[nx, ny][:3]):
                    visited[ny][nx] = True
                    is_bg[ny][nx] = True
                    q.append((nx, ny))

    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                px[x, y] = (0, 0, 0, 0)
            else:
                adj = any(
                    0 <= x + dx < w and 0 <= y + dy < h and is_bg[y + dy][x + dx]
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
                if adj:
                    r, g, b, _ = px[x, y]
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if lum > 198 and sat < 20:
                        new_a = int(max(0, min(255, (236 - lum) / 38.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Remove tiny disconnected guide-line stubs outside main tile silhouette (keep largest component!)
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
            if len(comp) < biggest * 0.15:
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
    rgb = ImageEnhance.Color(rgb).enhance(1.08)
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

COLS = [(28, 141), (148, 260), (268, 380), (388, 500), (508, 620)]
ROWS = [
    (118, 203, ["f_grass_1", "f_grass_flowers", "f_grass_path", "f_dirt_grass", "f_moss_earth"]),
    (274, 360, ["f_sand_ripples", "f_sand_shore", "f_sand_grass", "f_sand_planks", "f_sand_dunes"]),
    (431, 518, ["f_wood_light", "f_wood_dark", "f_wood_pier", "f_wood_rings", "f_wood_herringbone"]),
    (588, 670, ["f_marine_marble", "f_marine_anchor", "f_marine_mosaic", "f_marine_flagstone", "f_marine_courtyard"]),
    (744, 827, ["f_cobble_town", "f_cobble_mosaic", "f_brick_red", "f_cobble_moss", "f_stone_blocks"]),
    (900, 984, ["f_ruins_carved", "f_ruins_moss", "f_rock_dark", "f_rock_cracked", "f_rock_cliff"]),
]

count = 0
for y0, y1, names in ROWS:
    for (x0, x1), name in zip(COLS, names):
        out = extract_seamless_tile(im.crop((x0, y0, x1, y1)), upscale=2)
        out.save(f"{OUT_DIR}/{name}.png", optimize=True)
        count += 1

print(f"Extracted {count} HD seamless floor tiles into assets/env/!")
