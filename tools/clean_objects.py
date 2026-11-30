import numpy as np
from PIL import Image
src = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/42f096ce-image.png').convert('RGB')
a = np.asarray(src).astype(int)
bg = (a[..., 0] > 140) & (a[..., 2] > 140) & (a[..., 1] < 110) & (np.abs(a[..., 0] - a[..., 2]) < 90)
# 用欄位投影把物件分開（上下兩列）
H, W = bg.shape
fg = ~bg
rows = []
ry = fg.any(1); y = 0
while y < H:
    if ry[y]:
        y0 = y
        while y < H and ry[y]: y += 1
        rows.append((y0, y))
    y += 1
objs = []
for (y0, y1) in rows:
    cx = fg[y0:y1].any(0); x = 0
    while x < W:
        if cx[x]:
            x0 = x
            while x < W and cx[x]: x += 1
            if x - x0 > 20: objs.append((x0, y0, x, y1))
        x += 1
print(len(objs), objs)
S = 3.95  # 原圖幾個像素 = 遊戲 1 像素（大樹寬約 2 格）
q = src.quantize(colors=64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal = np.array(q.getpalette()[:64 * 3]).reshape(-1, 3); qi = np.asarray(q).astype(int)
qi = np.where(bg, -1, qi)
sprites = []
for (x0, y0, x1, y1) in objs:
    ys0 = (y0 - 2); nw = int(np.ceil((x1 - x0 + 4) / S)); nh = int(np.ceil((y1 - y0 + 4) / S))
    out = np.zeros((nh, nw, 4), np.uint8)
    for j in range(nh):
        for i in range(nw):
            yy0 = int(ys0 + j * S); xx0 = int(x0 - 2 + i * S)
            blk = qi[yy0:int(yy0 + S), xx0:int(xx0 + S)].ravel()
            if blk.size == 0: continue
            nb = (blk == -1).sum()
            if nb * 2 >= blk.size: continue
            v = np.bincount(blk[blk >= 0], minlength=64).argmax()
            out[j, i] = [*pal[v], 255]
    sprites.append(Image.fromarray(out))
for k, s in enumerate(sprites): s.save(f'tree_{k}.png'); print(k, s.size)
