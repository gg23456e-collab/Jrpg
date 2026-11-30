import sys
import numpy as np
from PIL import Image
src = Image.open(sys.argv[1]).convert('RGB'); prefix = sys.argv[2]; S = float(sys.argv[3])
a = np.asarray(src).astype(int)
bg = (a[..., 0] > 140) & (a[..., 2] > 140) & (a[..., 1] < 110) & (np.abs(a[..., 0] - a[..., 2]) < 90)
fg = ~bg
def segs(v, gap=10, minlen=12):
    out = []; i = 0; n = len(v)
    while i < n:
        if v[i]:
            j = i
            while j < n and (v[j] or (j + gap < n and v[j:j + gap].any())): j += 1
            if j - i >= minlen: out.append((i, j))
            i = j
        else: i += 1
    return out
q = src.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal = np.array(q.getpalette()[:96 * 3]).reshape(-1, 3); qi = np.where(bg, -1, np.asarray(q).astype(int))
k = 0
for (y0, y1) in segs(fg.any(1)):
    for (x0, x1) in segs(fg[y0:y1].any(0), gap=20):
        ys = np.where(fg[y0:y1, x0:x1].any(1))[0]; yy0, yy1 = y0 + ys[0], y0 + ys[-1] + 1
        nw, nh = int(np.ceil((x1 - x0) / S)), int(np.ceil((yy1 - yy0) / S))
        out = np.zeros((nh, nw, 4), np.uint8)
        for j in range(nh):
            for i in range(nw):
                blk = qi[int(yy0 + j * S):int(yy0 + (j + 1) * S), int(x0 + i * S):int(x0 + (i + 1) * S)].ravel()
                if blk.size == 0 or (blk == -1).sum() * 2 >= blk.size: continue
                out[j, i] = [*pal[np.bincount(blk[blk >= 0], minlength=96).argmax()], 255]
        im = Image.fromarray(out); im = im.crop(im.getbbox()); im.save(f'{prefix}_{k}.png'); print(k, (x0, yy0), im.size); k += 1
