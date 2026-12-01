"""把 GPT 畫的小河地磚（concept/gpt-tiles-river.png）做成 48px 地磚表 assets/tiles/river.png
GPT 的格子不是平均切的：左邊 3x3 寬約 950，右邊兩欄各約 335。
GPT 畫的內轉角草地太大，跟河岸接不起來，所以內轉角改用上邊、左邊的河岸組出來。
水面全部換成同一塊可以無縫重複的材質。
輸出排法（5x3，跟 GPT 一樣）：左 3x3 河岸；第 4 欄 內角 TL TR BL；第 5 欄 內角 BR、水、水＋石頭
"""
import numpy as np
from PIL import Image
T = 48
im = Image.open('concept/gpt-tiles-river.png').convert('RGB')
xs = [0, 317, 633, 950, 1282, 1619]; ys = [0, 324, 645, 971]
def cut(c, r): return np.asarray(im.crop((xs[c], ys[r], xs[c + 1], ys[r + 1])).resize((T, T), Image.BOX)).astype(int)
t = {(c, r): cut(c, r) for c in range(5) for r in range(3)}
isw = lambda a: (a[..., 0] < 80) & (a[..., 2] > 140)
def erode(m, n):
    for _ in range(n):
        p = np.pad(m, 1, constant_values=True)
        m = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return m
# 無縫水面：中間那格和它錯開半格的自己混合
c = t[(4, 1)].astype(float)
sh = np.roll(np.roll(c, T // 2, 0), T // 2, 1)
yy, xx = np.mgrid[0:T, 0:T]
d = np.minimum(np.minimum(xx, T - 1 - xx), np.minimum(yy, T - 1 - yy)) / (T / 2)
w = np.clip((d - 0.15) / 0.5, 0, 1)[..., None]
Wt = (w * c + (1 - w) * sh).astype(int)
def fix(a, keep=None):
    m = erode(isw(a), 2)
    if keep is not None: m &= ~keep
    o = a.copy(); o[m] = Wt[m]; return o
# 內轉角：草 = 左岸那格和上岸那格「都不是水」的地方
def inner(vert, horiz, flipx, flipy):
    v, h = vert.copy(), horiz.copy()
    o = Wt.copy()
    both = ~isw(v) & ~isw(h)
    bank = lambda a: (a[..., 0] > 150) & (a[..., 1] < 170)     # 橘色土岸
    o[both] = np.where(bank(v)[both][:, None], v[both], h[both])
    # 角落外圍補一圈土岸，讓草和水之間有邊
    edge = both & ~erode(both, 1)
    o[edge & ~bank(v) & ~bank(h)] = [196, 120, 52]
    return o
TL = inner(t[(0, 1)], t[(1, 0)], 0, 0)
TR = inner(t[(2, 1)], t[(1, 0)], 1, 0)
BL = inner(t[(0, 1)], t[(1, 2)], 0, 1)
BR = inner(t[(2, 1)], t[(1, 2)], 1, 1)
out = np.zeros((3 * T, 5 * T, 3), int)
for cc in range(3):
    for r in range(3): out[r * T:(r + 1) * T, cc * T:(cc + 1) * T] = fix(t[(cc, r)])
out[0:T, 3 * T:4 * T] = TL; out[T:2 * T, 3 * T:4 * T] = TR; out[2 * T:3 * T, 3 * T:4 * T] = BL
out[0:T, 4 * T:5 * T] = BR; out[T:2 * T, 4 * T:5 * T] = Wt
rock = t[(4, 2)]; out[2 * T:3 * T, 4 * T:5 * T] = fix(rock, ~isw(rock))
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save('assets/tiles/river.png')
print('saved assets/tiles/river.png')
