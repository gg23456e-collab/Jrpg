"""把 GPT 畫的遺跡地磚（concept/gpt-tiles-ruin.png）做成遊戲用的 48px 地磚表 assets/tiles/ruin.png
GPT 的地板磚縫不規則、拼不起來，所以地板改用「固定的磚縫排法」，磚面紋理從 GPT 的地板取樣。
牆面（第 5 欄）直接用；外框的岩石從左邊 3x3 那塊切出來，做成疊在地板上的半透明圖。
表的排法（每格 48x48）：
  第 0 列：地板 ×4、有裂縫的地板、有青苔的地板
  第 1 列：牆面、牆面＋火把、牆面＋符文、牆頂（黑）
  第 2 列：外框 N S W E NW NE SW SE（N 沒用到，保留）
  第 3 列：內角 NW NE SW SE
"""
import random
import numpy as np
from PIL import Image

T = 48
im = Image.open('concept/gpt-tiles-ruin.png').convert('RGB')
W, H = im.size
block = np.asarray(im.crop((0, 0, 955, H)).resize((144, 144), Image.BOX)).astype(int)
wall = np.asarray(im.crop((1295, 0, W, H)).resize((48, 144), Image.BOX)).astype(int)

# ---- 地板 ----
fl = block[16:128, 14:130]
lum = fl.mean(2).reshape(-1)
med = np.median(fl.reshape(-1, 3), 0)
mortar = np.array([34, 40, 52])
layout = [(0, 11, [0, 17, 33]), (11, 13, [9, 29]), (24, 12, [4, 20, 38]), (36, 12, [13, 30, 44])]
def floor_tile(seed, moss=0, crack=0):
    r = random.Random(seed); a = np.zeros((T, T, 3), int)
    for y0, h, cuts in layout:
        cs = sorted(cuts); segs = [(cs[i], (cs[(i + 1) % len(cs)] - cs[i]) % T or T) for i in range(len(cs))]
        for x0, w in segs:
            py = r.randrange(0, fl.shape[0] - h); px = r.randrange(0, fl.shape[1] - w)
            patch = fl[py:py + h, px:px + w].copy().astype(float)
            dark = patch.mean(2) < np.percentile(lum, 15); patch[dark] = med
            patch *= r.uniform(0.94, 1.05)
            patch[0, :] = np.minimum(255, patch[0, :] * 1.18); patch[:, 0] = np.minimum(255, patch[:, 0] * 1.12)
            patch[-2, :] *= 0.82; patch[:, -2] *= 0.85
            patch[-1, :] = mortar; patch[:, -1] = mortar
            for yy in range(h):
                for xx in range(w): a[y0 + yy, (x0 + xx) % T] = patch[yy, xx]
    rr = random.Random(seed * 7)
    for _ in range(crack):
        y = rr.randrange(6, 36); x = rr.randrange(6, 36)
        for k in range(rr.randrange(6, 10)): a[y, x] = mortar; x += rr.choice([0, 1]); y += rr.choice([1, 1, 0])
    for _ in range(moss):
        y = rr.randrange(T); x = rr.randrange(T)
        for dy in range(2):
            for dx in range(3):
                if rr.random() < 0.7: a[(y + dy) % T, (x + dx) % T] = rr.choice([(96, 130, 50), (120, 150, 60), (80, 110, 45)])
    return np.clip(a, 0, 255)

sheet = np.zeros((T * 4, T * 8, 4), np.uint8)
def put(c, r, rgb, alpha=None):
    sheet[r * T:(r + 1) * T, c * T:(c + 1) * T, :3] = rgb
    sheet[r * T:(r + 1) * T, c * T:(c + 1) * T, 3] = 255 if alpha is None else alpha

for i, t in enumerate([floor_tile(1), floor_tile(2), floor_tile(3), floor_tile(4), floor_tile(9, crack=2), floor_tile(11, moss=4)]):
    put(i, 0, t)
# ---- 牆 ----
for i in range(3): put(i, 1, wall[i * 48:(i + 1) * 48])
top = np.zeros((T, T, 3), int) + np.array([16, 18, 26])
rr = random.Random(3)
for _ in range(40):
    y, x = rr.randrange(T), rr.randrange(T); top[y, x] = [24, 27, 38]
put(3, 1, top)

# ---- 外框 ----
# 3x3 塊裡，地板是一個圓角矩形；外面的就是岩石框
L, R_, Tp, B = 9, 9, 12, 9; rad = 14
yy, xx = np.mgrid[0:144, 0:144]
inner = (xx >= L) & (xx < 144 - R_) & (yy >= Tp) & (yy < 144 - B)
for (cx, cy) in [(L + rad, Tp + rad), (143 - R_ - rad, Tp + rad), (L + rad, 143 - B - rad), (143 - R_ - rad, 143 - B - rad)]:
    corner = ((xx < L + rad) if cx < 72 else (xx > 143 - R_ - rad)) & ((yy < Tp + rad) if cy < 72 else (yy > 143 - B - rad))
    inner &= ~(corner & ((xx - cx) ** 2 + (yy - cy) ** 2 > rad ** 2))
rim = ~inner
def cut(c, r):
    return block[r * 48:(r + 1) * 48, c * 48:(c + 1) * 48], np.where(rim[r * 48:(r + 1) * 48, c * 48:(c + 1) * 48], 255, 0)
for i, (c, r) in enumerate([(1, 0), (1, 2), (0, 1), (2, 1), (0, 0), (2, 0), (0, 2), (2, 2)]):
    rgb, a = cut(c, r); put(i, 2, rgb, a)
# 內角：只有角落一小塊岩石
for i, (c, r, sy, sx) in enumerate([(0, 0, slice(0, 12), slice(0, 10)), (2, 0, slice(0, 12), slice(38, 48)), (0, 2, slice(38, 48), slice(0, 10)), (2, 2, slice(38, 48), slice(38, 48))]):
    rgb, a = cut(c, r); a2 = np.zeros_like(a); a2[sy, sx] = a[sy, sx]; put(i, 3, rgb, a2)

Image.fromarray(sheet, 'RGBA').save('assets/tiles/ruin.png')
print('ok')
