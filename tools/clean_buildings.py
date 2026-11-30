import numpy as np
from PIL import Image
src = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/b12a4da2-image.png').convert('RGB')
a = np.asarray(src).astype(int)
bg = (a[..., 0] > 140) & (a[..., 2] > 140) & (a[..., 1] < 110) & (np.abs(a[..., 0] - a[..., 2]) < 90)
q = src.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal = np.array(q.getpalette()[:96 * 3]).reshape(-1, 3); qi = np.where(bg, -1, np.asarray(q).astype(int))
lum = np.asarray(src.convert('L')).astype(float)
S = 3.0
def cost(L, s, px, py):
    gx = np.abs(np.diff(L, axis=1)).sum(0); gy = np.abs(np.diff(L, axis=0)).sum(1)
    ix = np.round(np.arange(px, len(gx), s)).astype(int); ix = ix[(ix >= 1) & (ix < len(gx))] - 1
    iy = np.round(np.arange(py, len(gy), s)).astype(int); iy = iy[(iy >= 1) & (iy < len(gy))] - 1
    return -(gx[ix].mean() / gx.mean() + gy[iy].mean() / gy.mean())
boxes = {'cottage': (200, 105, 570, 445), 'tavern': (820, 25, 1395, 450), 'smith': (180, 575, 620, 975), 'church': (885, 455, 1265, 980)}
for k, (x0, y0, x1, y1) in boxes.items():
    L = lum[y0:y1, x0:x1]
    _, px, py = min((cost(L, S, px, py), px, py) for px in np.arange(0, S, 0.5) for py in np.arange(0, S, 0.5))
    nw, nh = int((x1 - x0 - px) // S), int((y1 - y0 - py) // S)
    out = np.zeros((nh, nw, 4), np.uint8)
    for j in range(nh):
        for i in range(nw):
            sx, sy = x0 + px + i * S, y0 + py + j * S
            blk = qi[int(sy):int(sy + S), int(sx):int(sx + S)].ravel()
            if (blk == -1).sum() * 2 >= blk.size: continue
            out[j, i] = [*pal[np.bincount(blk[blk >= 0], minlength=96).argmax()], 255]
    im = Image.fromarray(out); im = im.crop(im.getbbox()); im.save(f'bld_{k}.png'); print(k, im.size)
