#!/usr/bin/env python3
"""
Extract all 4 animated enemy types (Marine au Sabre, Marine au Fusil,
Pirate au Sabre, Pirate au Pistolet) from IMG_7105.png into a clean
transparent sprite atlas assets/sprites/enemies.png + enemies.json.
"""
import json
import math
from collections import deque
from PIL import Image

SRC = "/home/antigravity/upload/54428b9e-63b6-4cb9-9081-5712df52b24c/IMG_7105.png"
OUT_PNG = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/sprites/enemies.png"
OUT_JSON = "/home/antigravity/miwstik/one-piece-rogue-hack/assets/sprites/enemies.json"


def color_dist(c1, c2):
    dr = c1[0] - c2[0]
    dg = c1[1] - c2[1]
    db = c1[2] - c2[2]
    return math.sqrt(dr * dr + dg * dg + db * db)


def clean_cell(crop):
    img = crop.convert("RGBA")
    w, h = img.size
    px = img.load()

    samples = [px[2, 2][:3], px[w - 3, 2][:3], px[2, h - 3][:3], px[w // 2, 2][:3]]
    bg = (
        sum(s[0] for s in samples) // len(samples),
        sum(s[1] for s in samples) // len(samples),
        sum(s[2] for s in samples) // len(samples),
    )

    # Erase tiny 'F-01' label in bottom-right corner (~22x11 px)
    for y in range(max(0, h - 11), h):
        for x in range(max(0, w - 22), w):
            r, g, b, _ = px[x, y]
            sat = max(r, g, b) - min(r, g, b)
            if sat < 45 and r < 215:
                px[x, y] = (bg[0], bg[1], bg[2], 255)

    visited = [[False] * w for _ in range(h)]
    is_bg = [[False] * w for _ in range(h)]
    q = deque()

    def is_bg_like(r, g, b, thresh=27):
        d = color_dist((r, g, b), bg)
        if d <= thresh:
            return True
        if d <= thresh + 14 and b >= g - 3 and g >= r - 3 and (max(r, g, b) - min(r, g, b)) < 45 and max(r, g, b) < 138:
            return True
        return False

    for x in range(w):
        for y in (0, 1, h - 1, h - 2):
            if not visited[y][x] and is_bg_like(*px[x, y][:3], 33):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, 1, w - 1, w - 2):
            if not visited[y][x] and is_bg_like(*px[x, y][:3], 33):
                visited[y][x] = True
                is_bg[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                if is_bg_like(*px[nx, ny][:3], 26):
                    visited[ny][nx] = True
                    is_bg[ny][nx] = True
                    q.append((nx, ny))

    # Knock out small enclosed slate holes (between legs/arms/weapons)
    for y in range(h):
        for x in range(w):
            if not is_bg[y][x] and color_dist(px[x, y][:3], bg) < 16:
                is_bg[y][x] = True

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
                    d = color_dist((r, g, b), bg)
                    if d < 36:
                        new_a = int(max(0, min(255, (d - 15) / 21.0 * 255)))
                        px[x, y] = (r, g, b, new_a)

    # Remove tiny isolated dust specks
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


COLS_X = [16, 91, 164, 237, 310, 383, 456, 530, 603]
BOXES_Y = [
    (107, 160),  # 0: Marine Sabre Idle (8f)
    (177, 229),  # 1: Marine Sabre Run (8f)
    (246, 299),  # 2: Marine Sabre Attack (8f)
    (316, 368),  # 3: Marine Sabre Hit/Defeat (8f)
    (413, 466),  # 4: Marine Fusil Idle (0..3) & Run (4..7)
    (483, 535),  # 5: Marine Fusil Shoot (8f)
    (552, 604),  # 6: Marine Fusil Hit/Defeat (8f)
    (650, 702),  # 7: Pirate Sabre Idle (0..3) & Run (4..7)
    (719, 771),  # 8: Pirate Sabre Attack (8f)
    (788, 841),  # 9: Pirate Sabre Hit/Defeat (8f)
    (886, 938),  # 10: Pirate Pistolet Idle (0..3) & Run (4..7)
    (955, 1008), # 11: Pirate Pistolet Fire (0..3) & Hit/Defeat (4..7)
]

CELL_W, CELL_H = 76, 58
img = Image.open(SRC).convert("RGBA")
atlas = Image.new("RGBA", (CELL_W * 8, CELL_H * len(BOXES_Y)), (0, 0, 0, 0))

for r_idx, (y0, y1) in enumerate(BOXES_Y):
    for c_idx in range(8):
        x0 = COLS_X[c_idx] + 2
        x1 = COLS_X[c_idx + 1] - 1
        crop = img.crop((x0, y0 + 2, x1, y1 - 1))
        clean = clean_cell(crop)
        cw, ch = clean.size
        dx = (CELL_W - cw) // 2
        dy = CELL_H - ch - 2
        atlas.paste(clean, (c_idx * CELL_W + dx, r_idx * CELL_H + dy), clean)

atlas.save(OUT_PNG)

meta = {
    "cellW": CELL_W,
    "cellH": CELL_H,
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

with open(OUT_JSON, "w") as f:
    json.dump(meta, f, indent=2)

print("Saved enemies atlas:", atlas.size)
