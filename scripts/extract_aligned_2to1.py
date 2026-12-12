#!/usr/bin/env python3
"""
Extract 30 seamless floor tiles from image.png (normalized to exact 2:1 isometric projection)
and 41 modular walls from IMG_7114.png (already exact 2:1 projection, 3x HD upscaled)
so walls sit 100% flush with floor tiles with ZERO stair-stepping!
"""
import os
from collections import deque
from PIL import Image, ImageFilter, ImageEnhance

SRC_DIR = "/home/antigravity/upload/5120de9f-d003-4ee6-9a62-76fc3a15ce84"
OUT_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/env"
os.makedirs(OUT_DIR, exist_ok=True)


def clean_and_upscale(crop, upscale_x=2.0, upscale_y=2.0, is_floor=False, keep_white_inside=True, is_marine=False):
    img = crop.convert("RGBA")
    w, h = img.size
    px = img.load()

    def is_bg(r, g, b, y=0):
        sat = max(r, g, b) - min(r, g, b)
        if is_floor:
            return r > 188 and g > 186 and b > 180 and sat < 18
        # Warm parchment background of IMG_7114.png is ~(248, 244, 235)
        if (r >= 242 and g >= 238 and b >= 225) or (r >= 234 and g >= 230 and b >= 216 and (r - b) >= 7):
            return True
        # Warm-gray cast ground shadow at the bottom/sides (~207, 201, 191), never matching cool Marine marble!
        if (not is_marine or y > int(h * 0.68)) and (188 <= r <= 236 and 182 <= g <= 232 and 170 <= b <= 220):
            if r >= g >= b and 6 <= (r - b) <= 22:
                return True
        return False

    visited = [[False] * w for _ in range(h)]
    bg_mask = [[False] * w for _ in range(h)]
    q = deque()

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not visited[y][x] and is_bg(*px[x, y][:3], y):
                visited[y][x] = True; bg_mask[y][x] = True; q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not visited[y][x] and is_bg(*px[x, y][:3], y):
                visited[y][x] = True; bg_mask[y][x] = True; q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg(*px[nx, ny][:3], ny):
                    visited[ny][nx] = True; bg_mask[ny][nx] = True; q.append((nx, ny))

    if not keep_white_inside:
        for y in range(h):
            for x in range(w):
                if not bg_mask[y][x]:
                    r, g, b, _ = px[x, y]
                    # Only punch out true warm parchment cream inside arches/railings/ropes
                    if (r >= 236 and g >= 231 and b >= 216 and (r - b) >= 6) or (r >= 243 and g >= 239 and b >= 227):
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
                    # Softly fade warm cream fringe pixels only (do not fade cool white Marine marble!)
                    if is_floor:
                        if lum > 205 and (max(r, g, b) - min(r, g, b)) < 18:
                            new_a = int(max(0, min(255, (238 - lum) / 34.0 * 255)))
                            px[x, y] = (r, g, b, new_a)
                    elif lum > 224 and (r - b) >= 5:
                        new_a = int(max(0, min(255, (244 - lum) / 22.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Keep only main sprite component (removes stray faint guide dots or bottom text)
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
                            seen[ny][nx] = True; dq.append((nx, ny))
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

    uw, uh = img.size
    nw = max(4, int(round(uw * upscale_x)))
    nh = max(4, int(round(uh * upscale_y)))

    # Edge-bleed RGB into transparent pixels before Lanczos scaling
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

    rgb = pad.convert("RGB").resize((nw, nh), Image.Resampling.LANCZOS)
    rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=135, threshold=4))
    rgb = ImageEnhance.Color(rgb).enhance(1.07)
    alpha = img.split()[3].resize((nw, nh), Image.Resampling.LANCZOS)
    apx = alpha.load()
    for y in range(nh):
        for x in range(nw):
            a = apx[x, y]
            apx[x, y] = 0 if a < 36 else 255 if a > 215 else int((a - 36) / 179.0 * 255)
    out = rgb.convert("RGBA")
    out.putalpha(alpha)
    return out


# 1. Extract 30 exact 2:1 floor tiles from image.png (Y scaled by 1.733/2.0 = 0.8667 so diamond is exact 2:1!)
fl = Image.open(f"{SRC_DIR}/image.png").convert("RGBA")
COLS = [(28, 141), (148, 260), (268, 380), (388, 500), (508, 620)]
ROWS = [
    (118, 203, ["f_grass_1", "f_grass_flowers", "f_grass_path", "f_dirt_grass", "f_moss_earth"]),
    (274, 360, ["f_sand_ripples", "f_sand_shore", "f_sand_grass", "f_sand_planks", "f_sand_dunes"]),
    (431, 518, ["f_wood_light", "f_wood_dark", "f_wood_pier", "f_wood_rings", "f_wood_herringbone"]),
    (588, 670, ["f_marine_marble", "f_marine_anchor", "f_marine_mosaic", "f_marine_flagstone", "f_marine_courtyard"]),
    (744, 827, ["f_cobble_town", "f_cobble_mosaic", "f_brick_red", "f_cobble_moss", "f_stone_blocks"]),
    (900, 984, ["f_ruins_carved", "f_ruins_moss", "f_rock_dark", "f_rock_cracked", "f_rock_cliff"]),
]
for y0, y1, names in ROWS:
    for (x0, x1), name in zip(COLS, names):
        out = clean_and_upscale(fl.crop((x0, y0, x1, y1)), upscale_x=2.0, upscale_y=2.0 * (1.7333 / 2.0), is_floor=True, keep_white_inside=True)
        out.save(f"{OUT_DIR}/{name}.png", optimize=True)
print("Saved 30 exact 2:1 HD floor tiles!")

# 2. Extract 44 exact 2:1 walls from IMG_7114.png (3x HD upscale for super crisp rendering!)
wl = Image.open(f"{SRC_DIR}/IMG_7114.png").convert("RGBA")
WALL_BOXES = {
    # THEME 1: MARINE BASE FORTRESS WALLS (exact 2:1)
    "mw_sw":         (20, 274, 79, 326, True),
    "mw_se":         (89, 274, 148, 326, True),
    "mw_corner_out": (158, 274, 219, 326, True),
    "mw_corner_in":  (20, 340, 80, 390, True),
    "mw_t_junc":     (89, 340, 148, 390, True),
    "mw_x_junc":     (158, 340, 218, 390, True),
    "mw_post":       (28, 402, 70, 452, True),
    "mw_gate":       (89, 402, 154, 452, False),
    "mw_window":     (159, 402, 216, 452, True),
    "mw_low":        (22, 466, 78, 509, True),
    "mw_pillar":     (100, 466, 139, 509, True),

    # THEME 2: PIRATE SHIP & TAVERN TIMBER WALLS (exact 2:1)
    "tw_sw":         (247, 274, 307, 328, True),
    "tw_se":         (317, 274, 379, 328, True),
    "tw_corner_out": (385, 274, 450, 328, True),
    "tw_corner_in":  (247, 340, 309, 390, True),
    "tw_t_junc":     (316, 340, 377, 390, True),
    "tw_x_junc":     (386, 340, 446, 390, True),
    "tw_post":       (248, 400, 305, 452, False),
    "tw_door":       (319, 400, 374, 452, True),
    "tw_window":     (387, 400, 444, 452, True),
    "tw_rail":       (250, 464, 308, 509, False),
    "tw_pillar":     (325, 464, 374, 509, True),

    # THEME 3: WATER 7 / COASTAL TOWN WALLS (exact 2:1)
    "cw_sw":         (18, 560, 81, 613, True),
    "cw_se":         (88, 560, 150, 613, True),
    "cw_corner_out": (157, 560, 221, 613, True),
    "cw_corner_in":  (18, 625, 84, 676, True),
    "cw_t_junc":     (88, 625, 151, 676, True),
    "cw_x_junc":     (157, 625, 222, 676, True),
    "cw_post":       (22, 686, 77, 738, False),
    "cw_arch":       (90, 686, 146, 738, False),
    "cw_window":     (160, 686, 217, 738, True),
    "cw_low":        (21, 750, 81, 795, False),
    "cw_pillar":     (103, 750, 138, 795, True),

    # THEME 4: ALABASTA / ANCIENT RUINS WALLS (exact 2:1)
    "rw_sw":         (246, 560, 307, 613, True),
    "rw_se":         (316, 560, 379, 613, True),
    "rw_corner_out": (384, 560, 448, 613, True),
    "rw_corner_in":  (247, 625, 310, 676, True),
    "rw_t_junc":     (314, 625, 377, 676, True),
    "rw_x_junc":     (385, 625, 446, 676, True),
    "rw_post":       (250, 686, 306, 738, False),
    "rw_arch":       (319, 686, 376, 738, False),
    "rw_window":     (388, 686, 444, 738, False),
    "rw_low":        (250, 750, 309, 795, True),
    "rw_pillar":     (329, 750, 362, 795, True),
}

for name, (x0, y0, x1, y1, kw) in WALL_BOXES.items():
    out = clean_and_upscale(
        wl.crop((x0, y0, x1, y1)),
        upscale_x=3.0, upscale_y=3.0,
        is_floor=False,
        keep_white_inside=kw,
        is_marine=name.startswith("mw_"),
    )
    out.save(f"{OUT_DIR}/{name}.png", optimize=True)

print(f"Saved {len(WALL_BOXES)} exact 2:1 HD wall sprites!")
