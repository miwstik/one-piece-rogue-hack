#!/usr/bin/env python3
"""
Remove old static map images and extract all modular isometric floor tiles,
walls, gates, pillars, and decorative/destructible props from IMG_7107.png
and IMG_7110.png into assets/env/ with crisp transparent backgrounds.
"""
import os
import math
from collections import deque
from PIL import Image, ImageFilter, ImageEnhance

SRC_DIR = "/home/antigravity/upload/c99ed730-72a0-4631-a33b-4f03d363eb52"
REPO_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack"
OUT_DIR = f"{REPO_DIR}/assets/env"
os.makedirs(OUT_DIR, exist_ok=True)

# 1. Remove the 3 old static map files as requested
for old_map in ["marineford.png", "sabaody.png", "wano.png"]:
    p = f"{REPO_DIR}/assets/maps/{old_map}"
    if os.path.exists(p):
        os.remove(p)
        print("Deleted old static map:", p)


def remove_cream_bg(crop, upscale=1, keep_white_inside=False):
    """
    Flood-fill from edges to knock out the warm cream sheet background (~244,243,238)
    and faint grey layout lines while preserving bright white Marine marble/skulls
    inside crisp dark ink outlines!
    """
    img = crop.convert("RGBA")
    w, h = img.size
    px = img.load()

    def is_bg_pixel(r, g, b):
        sat = max(r, g, b) - min(r, g, b)
        return r > 212 and g > 210 and b > 200 and sat < 18

    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    for x in range(w):
        for y in (0, h - 1):
            if not visited[y][x] and is_bg_pixel(*px[x, y][:3]):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x] and is_bg_pixel(*px[x, y][:3]):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg_pixel(*px[nx, ny][:3]):
                    visited[ny][nx] = True
                    is_bg[ny][nx] = True
                    q.append((nx, ny))

    # Knock out bright cream enclosed holes inside railings/arches/spokes (only when not solid white marble/fabric)
    if not keep_white_inside:
        for y in range(h):
            for x in range(w):
                if not is_bg[y][x]:
                    r, g, b, _ = px[x, y]
                    if r > 236 and g > 234 and b > 226 and (max(r, g, b) - min(r, g, b)) < 11:
                        is_bg[y][x] = True

    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                px[x, y] = (0, 0, 0, 0)
            else:
                # De-halo 1px light cream fringe next to background
                adj = any(
                    0 <= x + dx < w and 0 <= y + dy < h and is_bg[y + dy][x + dx]
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
                if adj:
                    r, g, b, _ = px[x, y]
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if lum > 205 and sat < 22:
                        new_a = int(max(0, min(255, (238 - lum) / 33.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Tight crop to opaque content
    bbox = img.getbbox()
    if bbox:
        img = img.crop(bbox)

    if upscale > 1:
        uw, uh = img.size
        # Bleed RGB into transparent edges before Lanczos resize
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
        rgb = rgb.filter(ImageFilter.UnsharpMask(radius=1.0, percent=130, threshold=4))
        rgb = ImageEnhance.Color(rgb).enhance(1.08)
        alpha = img.split()[3].resize((uw * upscale, uh * upscale), Image.Resampling.LANCZOS)
        apx = alpha.load()
        for y in range(uh * upscale):
            for x in range(uw * upscale):
                a = apx[x, y]
                apx[x, y] = 0 if a < 36 else 255 if a > 215 else int((a - 36) / 179.0 * 255)
        img = rgb.convert("RGBA")
        img.putalpha(alpha)

    return img


# --- Extract IMG_7107.png (Floors, Walls, Gates, Pillars) ---
sh1 = Image.open(f"{SRC_DIR}/IMG_7107.png").convert("RGBA")

SH1_ITEMS = {
    # Row 0: Isometric Diamond Floor Tiles (y=114..193)
    "tile_grass":       (28, 114, 140, 193),
    "tile_grass_sand":  (148, 114, 260, 193),
    "tile_wood":        (268, 114, 380, 193),
    "tile_marine":      (388, 114, 500, 193),
    "tile_cobble":      (508, 114, 620, 193),
    "tile_brick":       (628, 114, 740, 193),
    # Row 1: More Floor Tiles (y=197..280)
    "tile_pier":        (28, 197, 140, 280),
    "tile_sand":        (148, 197, 260, 280),
    "tile_dock_rope":   (268, 197, 380, 280),
    "tile_water_pier":  (388, 197, 500, 280),
    "tile_stone_steps": (508, 197, 620, 280),
    "tile_brick_steps": (628, 197, 740, 280),
    # Row 2: Modular Walls (y=334..452)
    "wall_wood_l":          (28, 334, 110, 452),
    "wall_wood_win_r":      (119, 334, 201, 452),
    "wall_wood_door_l":     (208, 334, 291, 452),
    "wall_wood_corner":     (299, 334, 381, 452),
    "wall_marine_torch_r":  (388, 334, 469, 452),
    "wall_marine_l":        (478, 334, 559, 452),
    "wall_marine_anchor_l": (567, 334, 648, 452),
    "wall_marine_corner":   (656, 334, 740, 452),
    # Row 3: Stone, Town Walls & Railings (y=460..578)
    "wall_stone_l":     (28, 460, 111, 578),
    "wall_stone_r":     (119, 460, 201, 578),
    "rail_wood_l":      (212, 460, 289, 578),
    "rail_wood_r":      (299, 460, 378, 578),
    "wall_town_r":      (384, 460, 470, 578),
    "wall_town_l":      (478, 460, 564, 578),
    "rail_rope":        (567, 460, 647, 578),
    "rail_iron_corner": (656, 460, 740, 578),
    # Row 4: Gates & Arches (y=630..772)
    "gate_marine":      (34, 630, 159, 772),
    "gate_saloon":      (175, 630, 260, 772),
    "arch_wood":        (283, 630, 370, 772),
    "door_stone":       (397, 630, 493, 772),
    "arch_stone":       (515, 630, 614, 772),
    "door_ship":        (640, 630, 741, 772),
    # Row 5-6: Pillars & Bollards
    "pillar_marine":    (499, 818, 540, 908),
    "pillar_stone":     (566, 818, 606, 908),
    "pillar_wood":      (633, 818, 672, 908),
    "pillar_fort":      (398, 910, 463, 996),
    "corner_marine":    (486, 910, 552, 996),
    "corner_stone":     (562, 910, 623, 996),
    "bollard_rope":     (659, 910, 732, 996),
}

KEEP_WHITE_PREFIXES = ("tile_", "wall_marine", "wall_town", "gate_marine", "corner_marine", "pillar_marine", "flag_", "stall_", "lifebuoy", "sign_")

for name, box in SH1_ITEMS.items():
    kw = name.startswith(KEEP_WHITE_PREFIXES)
    out = remove_cream_bg(sh1.crop(box), upscale=2, keep_white_inside=kw)
    out.save(f"{OUT_DIR}/{name}.png", optimize=True)

# --- Extract IMG_7110.png (Props & Decorations, upscaled 2x HD!) ---
sh2 = Image.open(f"{SRC_DIR}/IMG_7110.png").convert("RGBA")

SH2_ITEMS = {
    # Containers & Cargo
    "chest_wood":       (24, 266, 72, 325),
    "chest_gold_open":  (74, 266, 130, 325),
    "chest_iron":       (131, 266, 178, 325),
    "chest_pirate":     (181, 266, 229, 325),
    "barrel_single":    (247, 266, 283, 325),
    "barrel_stack":     (289, 266, 343, 325),
    "barrel_keg":       (346, 266, 392, 325),
    "barrel_tnt":       (397, 266, 448, 325),
    "crate_single":     (24, 327, 71, 378),
    "crate_stack":      (74, 327, 128, 378),
    "crate_oranges":    (130, 327, 179, 378),
    "crate_fish":       (179, 327, 229, 378),
    "sacks":            (243, 327, 289, 378),
    "sandbags":         (291, 327, 342, 378),
    "cargo_pile":       (343, 327, 396, 378),
    "crate_meat":       (397, 327, 449, 378),
    # Nautical & Combat Equipment
    "cannon":           (24, 403, 88, 456),
    "cannonballs_rack": (88, 403, 141, 456),
    "cannonballs_pile": (144, 403, 186, 456),
    "anchor_1":         (246, 403, 289, 456),
    "anchor_2":         (297, 403, 345, 456),
    "helm_wheel":       (27, 456, 67, 515),
    "lifebuoy":         (129, 456, 178, 515),
    "rope_coil":        (179, 456, 229, 515),
    "sword_barrel":     (301, 456, 340, 515),
    "weapon_rack":      (347, 456, 399, 515),
    "telescope":        (402, 456, 448, 515),
    # Flags, Posters & Signage
    "flag_strawhat":    (23, 538, 80, 620),
    "flag_marine":      (129, 538, 160, 620),
    "wanted_board":     (202, 538, 255, 620),
    "wanted_post":      (260, 538, 291, 620),
    "sign_grandline":   (297, 538, 336, 620),
    "sign_port":        (339, 538, 378, 620),
    "street_lamp":      (384, 538, 421, 620),
    # Town & Camp Furniture
    "stall_red":        (22, 640, 91, 730),
    "stall_blue":       (95, 640, 167, 730),
    "table_rect":       (173, 640, 244, 730),
    "table_round":      (247, 640, 316, 730),
    "map_table":        (321, 640, 403, 730),
    "den_den_crate":    (407, 640, 446, 683),
    "hat_barrel":       (407, 683, 446, 730),
    # Vegetation & Nature
    "palm_1":           (22, 745, 76, 811),
    "palm_2":           (76, 745, 122, 811),
    "fern":             (125, 745, 189, 811),
    "plant_1":          (192, 745, 240, 811),
    "plant_2":          (242, 745, 286, 811),
    "cactus":           (288, 745, 332, 811),
    "rock_1":           (337, 745, 389, 811),
    "rock_2":           (394, 745, 448, 811),
}

for name, box in SH2_ITEMS.items():
    kw = name.startswith(KEEP_WHITE_PREFIXES)
    out = remove_cream_bg(sh2.crop(box), upscale=2, keep_white_inside=kw)
    out.save(f"{OUT_DIR}/{name}.png", optimize=True)

print(f"Extracted {len(SH1_ITEMS) + len(SH2_ITEMS)} HD transparent tiles & props into assets/env/!")
