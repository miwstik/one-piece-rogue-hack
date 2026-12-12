#!/usr/bin/env python3
"""
High-Definition (2x upscaled, outline-preserved, halo-free) sprite atlas extractor
for Luffy (IMG_7094), Zoro (IMG_7095), and Enemies (IMG_7105).
"""
import os
import json
import math
from collections import deque
from PIL import Image, ImageFilter, ImageEnhance

SRC_HERO_DIR = "/home/antigravity/upload/ac42319e-6413-439a-bb79-e01421b63ffd"
SRC_ENEMY = "/home/antigravity/upload/54428b9e-63b6-4cb9-9081-5712df52b24c/IMG_7105.png"
OUT_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/sprites"
os.makedirs(OUT_DIR, exist_ok=True)


def color_dist(c1, c2):
    dr = c1[0] - c2[0]
    dg = c1[1] - c2[1]
    db = c1[2] - c2[2]
    return math.sqrt(dr * dr + dg * dg + db * db)


def clean_and_enhance_cell(cell_img, label_mode="bottom_right"):
    """
    1. Strictly removes only the slate grid background while preserving 100% of dark ink outlines.
    2. Premultiplied-alpha-safe 2x Lanczos upscaling + gentle RGB unsharp mask + crisp alpha contour.
    """
    img = cell_img.convert("RGBA")
    w, h = img.size
    px = img.load()

    # Sample background strictly from outer corners
    samples = [px[1, 1][:3], px[w - 2, 1][:3], px[1, h - 2][:3], px[w // 2, 1][:3]]
    bg = (
        sum(s[0] for s in samples) // len(samples),
        sum(s[1] for s in samples) // len(samples),
        sum(s[2] for s in samples) // len(samples),
    )

    # Clean tiny frame number label ('F-01')
    if label_mode == "bottom_right":
        for y in range(max(0, h - 10), h):
            for x in range(max(0, w - 21), w):
                r, g, b, _ = px[x, y]
                sat = max(r, g, b) - min(r, g, b)
                if sat < 45 and r < 215:
                    px[x, y] = (bg[0], bg[1], bg[2], 255)
    elif label_mode == "bottom_center":
        for y in range(max(0, h - 10), h):
            for x in range(w):
                r, g, b, _ = px[x, y]
                sat = max(r, g, b) - min(r, g, b)
                if sat < 38 and r < 200:
                    px[x, y] = (bg[0], bg[1], bg[2], 255)

    # Edge-seeded flood fill with tighter color distance so dark outlines (18,22,28) are NEVER eaten
    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    def is_slate_bg(r, g, b, thresh=24):
        # Never treat very dark ink outline pixels as background!
        if r < 34 and g < 44 and b < 56:
            return False
        d = color_dist((r, g, b), bg)
        if d <= thresh:
            return True
        if d <= thresh + 12 and b >= g - 2 and g >= r - 2 and (max(r, g, b) - min(r, g, b)) < 42 and max(r, g, b) < 132:
            return True
        return False

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not visited[y][x] and is_slate_bg(*px[x, y][:3], 30):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not visited[y][x] and is_slate_bg(*px[x, y][:3], 30):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_slate_bg(*px[nx, ny][:3], 23):
                    visited[ny][nx] = True
                    is_bg[ny][nx] = True
                    q.append((nx, ny))

    # Knock out enclosed slate holes between legs/arms/swords
    for y in range(h):
        for x in range(w):
            if not is_bg[y][x]:
                r, g, b, _ = px[x, y]
                if not (r < 34 and g < 44 and b < 56) and color_dist((r, g, b), bg) < 15:
                    is_bg[y][x] = True

    # Apply transparency + color-decontamination on edge pixels (remove slate color spill!)
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                px[x, y] = (0, 0, 0, 0)
            else:
                adj_bg = any(
                    0 <= x + dx < w and 0 <= y + dy < h and is_bg[y + dy][x + dx]
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
                if adj_bg:
                    r, g, b, _ = px[x, y]
                    d = color_dist((r, g, b), bg)
                    if d < 32 and not (r < 42 and g < 48 and b < 60):
                        # Soft semi-transparent edge for steam/slash glow, de-slated
                        a_val = int(max(0, min(255, (d - 14) / 18.0 * 255)))
                        px[x, y] = (r, g, b, a_val)

    # Remove tiny isolated dust specs <= 5px
    seen = [[False] * w for _ in range(h)]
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
                if len(comp) <= 5:
                    for cx, cy in comp:
                        px[cx, cy] = (0, 0, 0, 0)

    # --- HD 2x Upscaling with Color/Outline Enhancement ---
    # Bleed RGB into adjacent transparent pixels before Lanczos resize so dark halos never appear
    rgb_pad = img.copy()
    rpx = rgb_pad.load()
    for _ in range(2):
        updates = []
        for y in range(h):
            for x in range(w):
                if rpx[x, y][3] == 0:
                    nbrs = []
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and rpx[nx, ny][3] > 30:
                            nbrs.append(rpx[nx, ny])
                    if nbrs:
                        rr = sum(n[0] for n in nbrs) // len(nbrs)
                        gg = sum(n[1] for n in nbrs) // len(nbrs)
                        bb = sum(n[2] for n in nbrs) // len(nbrs)
                        updates.append((x, y, (rr, gg, bb, 0)))
        for x, y, val in updates:
            rpx[x, y] = val

    rgb_2x = rgb_pad.convert("RGB").resize((w * 2, h * 2), Image.Resampling.LANCZOS)
    # Gentle anime crispness & vibrance boost
    rgb_2x = rgb_2x.filter(ImageFilter.UnsharpMask(radius=1.1, percent=145, threshold=4))
    rgb_2x = ImageEnhance.Color(rgb_2x).enhance(1.12)
    rgb_2x = ImageEnhance.Contrast(rgb_2x).enhance(1.06)

    alpha_2x = img.split()[3].resize((w * 2, h * 2), Image.Resampling.LANCZOS)
    # Slightly tighten alpha curve so outlines feel razor-sharp like HD vector/anime art
    apx = alpha_2x.load()
    for y in range(h * 2):
        for x in range(w * 2):
            a = apx[x, y]
            if a < 32:
                apx[x, y] = 0
            elif a > 215:
                apx[x, y] = 255
            else:
                apx[x, y] = int((a - 32) / 183.0 * 255)

    out = rgb_2x.convert("RGBA")
    out.putalpha(alpha_2x)
    return out


def build_hero_atlas(src_file, out_prefix, rows_spec, cols_x, label_mode):
    img = Image.open(os.path.join(SRC_HERO_DIR, src_file)).convert("RGBA")
    CELL_W, CELL_H = 152, 144  # 2x HD cell resolution!
    max_cols = 10
    atlas = Image.new("RGBA", (CELL_W * max_cols, CELL_H * len(rows_spec)), (0, 0, 0, 0))
    meta = {"cellW": CELL_W, "cellH": CELL_H, "hdScale": 2, "animations": {}}

    for r_idx, (anim_name, y0, y1, n_frames, fps, loop) in enumerate(rows_spec):
        meta["animations"][anim_name] = {"row": r_idx, "frames": n_frames, "fps": fps, "loop": loop}
        for c_idx in range(n_frames):
            crop = img.crop((cols_x[c_idx] + 2, y0 + 2, cols_x[c_idx + 1] - 1, y1 - 1))
            hd = clean_and_enhance_cell(crop, label_mode=label_mode)
            cw, ch = hd.size
            dx = (CELL_W - cw) // 2
            dy = CELL_H - ch - 4
            atlas.paste(hd, (c_idx * CELL_W + dx, r_idx * CELL_H + dy), hd)

    atlas.save(f"{OUT_DIR}/{out_prefix}.png", optimize=True)
    with open(f"{OUT_DIR}/{out_prefix}.json", "w") as f:
        json.dump(meta, f, indent=2)
    print(f"Saved HD {out_prefix}: {atlas.size}")


COLS_HERO = [32, 102, 172, 243, 313, 383, 454, 524, 594, 665, 735]
LUFFY_ROWS = [
    ("idle", 106, 165, 8, 9, True),
    ("run", 190, 249, 8, 12, True),
    ("attack", 274, 333, 8, 16, False),
    ("gatling", 358, 417, 10, 18, False),
    ("bazooka", 442, 501, 10, 15, False),
    ("hit", 526, 585, 8, 12, False),
    ("g2_transform", 610, 669, 10, 12, False),
    ("g2_run", 693, 753, 8, 14, True),
    ("g2_pistol", 777, 837, 10, 18, False),
    ("g2_gatling", 861, 921, 10, 20, False),
    ("victory", 945, 1005, 8, 10, True),
]
ZORO_ROWS = [
    ("idle", 87, 153, 8, 9, True),
    ("run", 172, 238, 8, 12, True),
    ("attack", 257, 323, 8, 16, False),
    ("tatsumaki", 342, 408, 10, 16, False),
    ("poundho", 427, 493, 10, 16, False),
    ("hit", 512, 577, 8, 12, False),
    ("ult_prep", 597, 662, 8, 14, False),
    ("ult_dash", 682, 747, 10, 20, False),
    ("ult_impact", 766, 832, 10, 18, False),
    ("ult_finish", 851, 917, 8, 12, False),
    ("victory", 936, 1001, 8, 10, True),
]

build_hero_atlas("IMG_7094.png", "luffy", LUFFY_ROWS, COLS_HERO, "bottom_right")
build_hero_atlas("IMG_7095.png", "zoro", ZORO_ROWS, COLS_HERO, "bottom_center")

# --- HD Enemies Atlas ---
COLS_ENEMY = [16, 91, 164, 237, 310, 383, 456, 530, 603]
BOXES_ENEMY = [
    (107, 160), (177, 229), (246, 299), (316, 368),
    (413, 466), (483, 535), (552, 604),
    (650, 702), (719, 771), (788, 841),
    (886, 938), (955, 1008),
]
E_W, E_H = 152, 116  # 2x HD!
e_img = Image.open(SRC_ENEMY).convert("RGBA")
e_atlas = Image.new("RGBA", (E_W * 8, E_H * len(BOXES_ENEMY)), (0, 0, 0, 0))
for r_idx, (y0, y1) in enumerate(BOXES_ENEMY):
    for c_idx in range(8):
        crop = e_img.crop((COLS_ENEMY[c_idx] + 2, y0 + 2, COLS_ENEMY[c_idx + 1] - 1, y1 - 1))
        hd = clean_and_enhance_cell(crop, label_mode="bottom_right")
        cw, ch = hd.size
        dx = (E_W - cw) // 2
        dy = E_H - ch - 4
        e_atlas.paste(hd, (c_idx * E_W + dx, r_idx * E_H + dy), hd)

e_atlas.save(f"{OUT_DIR}/enemies.png", optimize=True)
e_meta = {
    "cellW": E_W,
    "cellH": E_H,
    "hdScale": 2,
    "enemies": {
        "marine_swordsman": {
            "idle":   {"row": 0, "start": 0, "frames": 8, "fps": 8,  "loop": True},
            "move":   {"row": 1, "start": 0, "frames": 8, "fps": 11, "loop": True},
            "windup": {"row": 2, "start": 0, "frames": 3, "fps": 9,  "loop": False},
            "attack": {"row": 2, "start": 2, "frames": 6, "fps": 15, "loop": False},
            "hit":    {"row": 3, "start": 0, "frames": 4, "fps": 12, "loop": False},
            "defeat": {"row": 3, "start": 3, "frames": 5, "fps": 12, "loop": False},
        },
        "marine_rifleman": {
            "idle":   {"row": 4, "start": 0, "frames": 4, "fps": 7,  "loop": True},
            "move":   {"row": 4, "start": 4, "frames": 4, "fps": 10, "loop": True},
            "windup": {"row": 5, "start": 0, "frames": 4, "fps": 8,  "loop": False},
            "attack": {"row": 5, "start": 4, "frames": 4, "fps": 12, "loop": False},
            "hit":    {"row": 6, "start": 0, "frames": 4, "fps": 12, "loop": False},
            "defeat": {"row": 6, "start": 3, "frames": 5, "fps": 12, "loop": False},
        },
        "pirate_swordsman": {
            "idle":   {"row": 7, "start": 0, "frames": 4, "fps": 7,  "loop": True},
            "move":   {"row": 7, "start": 4, "frames": 4, "fps": 10, "loop": True},
            "windup": {"row": 8, "start": 0, "frames": 3, "fps": 9,  "loop": False},
            "attack": {"row": 8, "start": 2, "frames": 6, "fps": 15, "loop": False},
            "hit":    {"row": 9, "start": 0, "frames": 4, "fps": 12, "loop": False},
            "defeat": {"row": 9, "start": 3, "frames": 5, "fps": 12, "loop": False},
        },
        "pirate_pistol": {
            "idle":   {"row": 10, "start": 0, "frames": 4, "fps": 7,  "loop": True},
            "move":   {"row": 10, "start": 4, "frames": 4, "fps": 10, "loop": True},
            "windup": {"row": 11, "start": 0, "frames": 2, "fps": 8,  "loop": False},
            "attack": {"row": 11, "start": 1, "frames": 3, "fps": 12, "loop": False},
            "hit":    {"row": 11, "start": 4, "frames": 2, "fps": 10, "loop": False},
            "defeat": {"row": 11, "start": 4, "frames": 4, "fps": 11, "loop": False},
        },
    },
}
with open(f"{OUT_DIR}/enemies.json", "w") as f:
    json.dump(e_meta, f, indent=2)
print(f"Saved HD enemies: {e_atlas.size}")
