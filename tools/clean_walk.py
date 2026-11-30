# 找出 GPT 每一格自己的像素格，再用「多數決」取色（不做平均，所以不會糊）
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
F = 48
im = Image.open(src).convert('RGB')
W, H = im.size
qim = im.quantize(colors=56, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal = np.array(qim.getpalette()[:56 * 3]).reshape(-1, 3)
idx = np.asarray(qim).astype(int)
lum = np.asarray(im.convert('L')).astype(float)
bgi = np.bincount(idx[:5, :5].ravel()).argmax()
isbg = np.abs(pal - pal[bgi]).sum(1) < 36
# 洋紅背景：連同邊緣混到洋紅的顏色一起當背景
isbg |= (pal[:, 0] > 110) & (pal[:, 2] > 110) & (pal[:, 1] < pal[:, 0] - 50) & (pal[:, 1] < pal[:, 2] - 50)
cw, ch = W / 3, H / 4
cells = [(int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)) for r in range(4) for c in range(3)]

def cost(L, s, px, py):
    gx = np.abs(np.diff(L, axis=1)).sum(0); gy = np.abs(np.diff(L, axis=0)).sum(1)
    ix = np.round(np.arange(px, len(gx), s)).astype(int); ix = ix[(ix >= 1) & (ix < len(gx))] - 1
    iy = np.round(np.arange(py, len(gy), s)).astype(int); iy = iy[(iy >= 1) & (iy < len(gy))] - 1
    return -(gx[ix].mean() / gx.mean() + gy[iy].mean() / gy.mean())

best = None
for s in ([float(sys.argv[3])] if len(sys.argv) > 3 else np.arange(5.8, 8.4, 0.05)):
    tot = 0; phs = []
    for (x0, y0, x1, y1) in cells:
        L = lum[y0:y1, x0:x1]
        c, px, py = min((cost(L, s, px, py), px, py) for px in np.arange(0, s, 0.5) for py in np.arange(0, s, 0.5))
        tot += c; phs.append((px, py))
    if best is None or tot < best[0]: best = (tot, s, phs)
_, S, phs = best
print('pixel size', round(S, 2))

frames = []
for (x0, y0, x1, y1), (px, py) in zip(cells, phs):
    I = idx[y0:y1, x0:x1]; h, w = I.shape
    nbx = int((w - px) // S); nby = int((h - py) // S)
    g = np.zeros((nby, nbx), int)
    for j in range(nby):
        for i in range(nbx):
            ys = int(py + j * S + S * 0.2); ye = int(py + (j + 1) * S - S * 0.2)
            xs = int(px + i * S + S * 0.2); xe = int(px + (i + 1) * S - S * 0.2)
            blk = I[ys:ye + 1, xs:xe + 1].ravel()
            g[j, i] = np.bincount(blk, minlength=len(pal)).argmax()
    frames.append(g)

sheet = np.zeros((F * 4, F * 3, 4), np.uint8)
for r in range(4):
    row = frames[r * 3:r * 3 + 3]
    boxes = []
    for g in row:
        ys, xs = np.where(~isbg[g]); boxes.append((xs.min(), xs.max(), ys.max()))
    for c, (g, (xa, xb, yb)) in enumerate(zip(row, boxes)):
        cx = (min(b[0] for b in boxes) + max(b[1] for b in boxes)) / 2
        ox = int(round(F / 2 - cx)); oy = 46 - yb
        for j in range(g.shape[0]):
            for i in range(g.shape[1]):
                if isbg[g[j, i]]: continue
                X, Y = i + ox, j + oy
                if 0 <= X < F and 0 <= Y < F:
                    sheet[r * F + Y, c * F + X] = [*pal[g[j, i]], 255]
Image.fromarray(sheet).save(out + '_sheet.png')
bg = Image.new('RGBA', (F * 3, F * 4), (90, 154, 60, 255)); bg.alpha_composite(Image.fromarray(sheet))
bg.resize((F * 12, F * 16), Image.NEAREST).save(out + '_sheet_x4.png')
