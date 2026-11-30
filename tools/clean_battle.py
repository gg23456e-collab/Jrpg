# 戰鬥圖：3 列 × 4 欄，洋紅背景，每格輸出 64×64，保留 GPT 在格子裡的相對位置
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
S = float(sys.argv[3]) if len(sys.argv) > 3 else 7.0
R, Cc, F = 3, 4, 64
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
bgm = (a[..., 0] > 140) & (a[..., 2] > 140) & (a[..., 1] < 110) & (np.abs(a[..., 0] - a[..., 2]) < 90)
q = im.quantize(colors=64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal = np.array(q.getpalette()[:64 * 3]).reshape(-1, 3); qi = np.where(bgm, -1, np.asarray(q).astype(int))
lum = np.asarray(im.convert('L')).astype(float)
W, H = im.size; cw, ch = W / Cc, H / R
def cost(L, s, px, py):
    gx = np.abs(np.diff(L, axis=1)).sum(0); gy = np.abs(np.diff(L, axis=0)).sum(1)
    ix = np.round(np.arange(px, len(gx), s)).astype(int); ix = ix[(ix >= 1) & (ix < len(gx))] - 1
    iy = np.round(np.arange(py, len(gy), s)).astype(int); iy = iy[(iy >= 1) & (iy < len(gy))] - 1
    return -(gx[ix].mean() / gx.mean() + gy[iy].mean() / gy.mean())
# 地面線：第一列（待機）的腳底，在格子內的位置
feet = []
for c in range(Cc):
    ys, xs = np.where(~bgm[0:int(ch), int(c * cw):int((c + 1) * cw)]); feet.append(ys.max())
ground = np.median(feet)
sheet = np.zeros((F * R, F * Cc, 4), np.uint8)
for r in range(R):
    for c in range(Cc):
        x0, y0 = int(c * cw), int(r * ch)
        L = lum[y0:int(y0 + ch), x0:int(x0 + cw)]
        _, px, py = min((cost(L, S, px, py), px, py) for px in np.arange(0, S, 0.5) for py in np.arange(0, S, 0.5))
        # 格子中心對到輸出的 x=32，地面線對到 y=60
        # 每格的偏移只算一次（逐點四捨五入會遇到 .5 時跳格，產生條紋）
        ox = int(np.floor((x0 + px + S / 2 - (x0 + cw / 2)) / S + 0.5)) + F // 2; oy = int(np.floor((y0 + py + S / 2 - (y0 + ground)) / S + 0.5)) + 60
        for j in range(int(ch / S)):
            for i in range(int(cw / S)):
                sx = x0 + px + i * S; sy = y0 + py + j * S
                blk = qi[int(sy + S * .2):int(sy + S * .8) + 1, int(sx + S * .2):int(sx + S * .8) + 1].ravel()
                if blk.size == 0 or (blk == -1).sum() * 2 >= blk.size: continue
                v = np.bincount(blk[blk >= 0], minlength=64).argmax()
                X = ox + i; Y = oy + j
                if 0 <= X < F and 0 <= Y < F: sheet[r * F + Y, c * F + X] = [*pal[v], 255]
Image.fromarray(sheet).save(out + '_sheet.png')
bg = Image.new('RGBA', (F * Cc, F * R), (90, 154, 60, 255)); bg.alpha_composite(Image.fromarray(sheet))
bg.resize((F * Cc * 4, F * R * 4), Image.NEAREST).save(out + '_sheet_x4.png')
