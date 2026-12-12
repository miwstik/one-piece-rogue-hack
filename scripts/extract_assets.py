#!/usr/bin/env python3
"""
Extract and clean all sprites, maps, portraits, and UI icons from the
provided One Piece reference sheets into assets/.
"""
import os
import json
import math
from collections import deque
from PIL import Image, ImageDraw

SRC_DIR = "/home/antigravity/upload/ac42319e-6413-439a-bb79-e01421b63ffd"
OUT_DIR = "/home/antigravity/miwstik/one-piece-rogue-hack/assets"

os.makedirs(f"{OUT_DIR}/sprites", exist_ok=True)
os.makedirs(f"{OUT_DIR}/maps", exist_ok=True)
os.makedirs(f"{OUT_DIR}/portraits", exist_ok=True)
os.makedirs(f"{OUT_DIR}/ui", exist_ok=True)
os.makedirs(f"{OUT_DIR}/icons", exist_ok=True)


def color_dist(c1, c2):
    dr = c1[0] - c2[0]
    dg = c1[1] - c2[1]
    db = c1[2] - c2[2]
    return math.sqrt(dr * dr + dg * dg + db * db)


def remove_slate_bg(cell_img, label_mode="bottom_right"):
    """
    Flood-fill from cell edges to remove the cool dark slate background
    while preserving dark outlines, skin, clothes, white/pink steam, and green/purple slashes.
    Also removes the tiny 'F-01' frame number text.
    """
    img = cell_img.convert("RGBA")
    w, h = img.size
    px = img.load()

    # Sample background color from top-left, top-right, bottom-left corners
    samples = [px[2, 2][:3], px[w - 3, 2][:3], px[2, h - 3][:3], px[w // 2, 2][:3]]
    bg = (
        sum(s[0] for s in samples) // len(samples),
        sum(s[1] for s in samples) // len(samples),
        sum(s[2] for s in samples) // len(samples),
    )

    # First erase the tiny 'F-01' label zone where it cannot overlap the character
    if label_mode == "bottom_right":
        # Luffy cells have tiny F-01 in bottom-right corner (~16x9 px)
        for y in range(max(0, h - 9), h):
            for x in range(max(0, w - 16), w):
                r, g, b, a = px[x, y]
                # Label text is light greyish-blue / low saturation
                sat = max(r, g, b) - min(r, g, b)
                if sat < 35 and r < 185:
                    px[x, y] = (bg[0], bg[1], bg[2], 255)
    elif label_mode == "bottom_center":
        # Zoro cells have tiny F-01 centered in the bottom 10px strip
        for y in range(max(0, h - 10), h):
            for x in range(w):
                r, g, b, a = px[x, y]
                sat = max(r, g, b) - min(r, g, b)
                if sat < 35 and r < 195:
                    px[x, y] = (bg[0], bg[1], bg[2], 255)

    # Edge-seeded flood fill for background
    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    def is_bg_like(r, g, b, thresh=28):
        # Slate bg has b > g > r roughly, low saturation, close to bg sample
        d = color_dist((r, g, b), bg)
        if d <= thresh:
            return True
        # Also match slightly lighter grid-line bleed near edges
        if d <= thresh + 14 and b >= g - 3 and g >= r - 3 and (max(r, g, b) - min(r, g, b)) < 45 and max(r, g, b) < 135:
            return True
        return False

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg_like(r, g, b, 34):
                    visited[y][x] = True
                    is_bg[y][x] = True
                    q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_bg_like(r, g, b, 34):
                    visited[y][x] = True
                    is_bg[y][x] = True
                    q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_bg_like(r, g, b, 27):
                    visited[ny][nx] = True
                    is_bg[ny][nx] = True
                    q.append((nx, ny))

    # Also knock out enclosed interior slate holes (e.g., between legs / arms / swords)
    for y in range(h):
        for x in range(w):
            if not is_bg[y][x]:
                r, g, b, _ = px[x, y]
                if color_dist((r, g, b), bg) < 16:
                    is_bg[y][x] = True

    # Apply transparency + 1px soft fringe de-haloing on border pixels
    for y in range(h):
        for x in range(w):
            if is_bg[y][x]:
                px[x, y] = (0, 0, 0, 0)
            else:
                # Check if adjacent to bg for subtle anti-alias cleanup
                adj_bg = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and is_bg[ny][nx]:
                        adj_bg = True
                        break
                if adj_bg:
                    r, g, b, a = px[x, y]
                    d = color_dist((r, g, b), bg)
                    if d < 38:
                        new_a = int(max(0, min(255, (d - 16) / 22.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Remove tiny isolated dust specs (size <= 4 px)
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

    return img


def extract_character_atlas(src_file, out_prefix, rows_spec, cols_x, label_mode):
    img = Image.open(os.path.join(SRC_DIR, src_file)).convert("RGBA")
    CELL_W, CELL_H = 76, 72
    max_cols = 10
    num_rows = len(rows_spec)
    atlas = Image.new("RGBA", (CELL_W * max_cols, CELL_H * num_rows), (0, 0, 0, 0))
    meta = {
        "cellW": CELL_W,
        "cellH": CELL_H,
        "animations": {},
    }

    for r_idx, (anim_name, y0, y1, n_frames, fps, loop) in enumerate(rows_spec):
        meta["animations"][anim_name] = {
            "row": r_idx,
            "frames": n_frames,
            "fps": fps,
            "loop": loop,
        }
        for c_idx in range(n_frames):
            x0 = cols_x[c_idx] + 2
            x1 = cols_x[c_idx + 1] - 1
            crop = img.crop((x0, y0 + 2, x1, y1 - 1))
            clean = remove_slate_bg(crop, label_mode=label_mode)
            # Center horizontally and align bottom to CELL_H - 4
            cw, ch = clean.size
            dx = (CELL_W - cw) // 2
            dy = CELL_H - ch - 2
            atlas.paste(clean, (c_idx * CELL_W + dx, r_idx * CELL_H + dy), clean)

    atlas.save(f"{OUT_DIR}/sprites/{out_prefix}.png")
    with open(f"{OUT_DIR}/sprites/{out_prefix}.json", "w") as f:
        json.dump(meta, f, indent=2)
    print(f"Saved {out_prefix} atlas: {atlas.size}")


COLS_X = [32, 102, 172, 243, 313, 383, 454, 524, 594, 665, 735]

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

extract_character_atlas("IMG_7094.png", "luffy", LUFFY_ROWS, COLS_X, "bottom_right")
extract_character_atlas("IMG_7095.png", "zoro", ZORO_ROWS, COLS_X, "bottom_center")


# --- 2. Maps ---
Image.open(f"{SRC_DIR}/IMG_7096.png").save(f"{OUT_DIR}/maps/marineford.png")
Image.open(f"{SRC_DIR}/IMG_7097.png").save(f"{OUT_DIR}/maps/sabaody.png")

# Wano has pure white corners outside the iso map -> replace white corners with lush deep misty sky/water gradient
wano = Image.open(f"{SRC_DIR}/IMG_7098.png").convert("RGBA")
ww, wh = wano.size
wpx = wano.load()
vis = [[False] * ww for _ in range(wh)]
q = deque()
for sx, sy in [(0, 0), (ww - 1, 0), (0, wh - 1), (ww - 1, wh - 1), (ww // 4, 0), (ww - 1, wh // 2)]:
    r, g, b, _ = wpx[sx, sy]
    if r > 240 and g > 240 and b > 240:
        vis[sy][sx] = True
        q.append((sx, sy))
while q:
    cx, cy = q.popleft()
    # Replace with soft feudal mist gradient
    t = cy / float(wh)
    # Warm dusk mist / deep indigo ocean below
    if cy < wh * 0.5:
        nr = int(28 + t * 40)
        ng = int(34 + t * 30)
        nb = int(52 + t * 35)
    else:
        nr = int(24 + (1 - t) * 25)
        ng = int(42 + (1 - t) * 30)
        nb = int(58 + (1 - t) * 35)
    wpx[cx, cy] = (nr, ng, nb, 255)
    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
        if 0 <= nx < ww and 0 <= ny < wh and not vis[ny][nx]:
            r, g, b, _ = wpx[nx, ny]
            if r > 236 and g > 236 and b > 236:
                vis[ny][nx] = True
                q.append((nx, ny))
wano.save(f"{OUT_DIR}/maps/wano.png")
print("Saved 3 isometric maps!")


# --- 3. Hub Scene & Portraits ---
hub = Image.open(f"{SRC_DIR}/IMG_7093.png").convert("RGBA")
# Thousand Sunny deck scene: y=112..566
hub.crop((0, 112, 576, 566)).save(f"{OUT_DIR}/ui/sunny_deck.png")

# Portraits from active crew cards in IMG_7093
# Card 1 (Luffy): x=50..198, y=624..806
# Card 2 (Zoro):  x=214..362, y=624..806
# Card 3 (Sanji): x=378..526, y=624..806
hub.crop((54, 630, 194, 770)).save(f"{OUT_DIR}/portraits/luffy.png")
hub.crop((218, 630, 358, 770)).save(f"{OUT_DIR}/portraits/zoro.png")
hub.crop((382, 630, 522, 770)).save(f"{OUT_DIR}/portraits/sanji.png")
# Also full cards for reference
hub.crop((14, 78, 84, 148)).save(f"{OUT_DIR}/portraits/luffy_avatar.png")

# Gameplay avatar for Zoro from IMG_7090
combat_ref = Image.open(f"{SRC_DIR}/IMG_7090.png").convert("RGBA")
combat_ref.crop((16, 114, 68, 166)).save(f"{OUT_DIR}/portraits/zoro_avatar.png")

# Gacha Zoro Wano art from IMG_7091
gacha_ref = Image.open(f"{SRC_DIR}/IMG_7091.png").convert("RGBA")
gacha_ref.crop((68, 178, 514, 650)).save(f"{OUT_DIR}/portraits/zoro_wano_poster.png")

# --- 4. Clean UI Icon Sheets (crop away top/bottom black bars) ---
for idx, fn in enumerate(["IMG_7102.png", "IMG_7103.png", "IMG_7104.png"], start=1):
    im = Image.open(f"{SRC_DIR}/{fn}").convert("RGBA")
    im.crop((0, 197, 472, 826)).save(f"{OUT_DIR}/ui/sheet_{idx}.png")

print("Saved hub scene, portraits, and UI sheets!")
