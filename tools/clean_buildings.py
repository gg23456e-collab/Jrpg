"""把 GPT 畫的建築（洋紅背景、4 棟）縮回像素圖，存到 assets/buildings/
用法：python3 tools/clean_buildings.py concept/gpt-buildings-2.png [像素大小，預設 3]
"""
import numpy as np
from PIL import Image
import sys
src = Image.open(sys.argv[1] if len(sys.argv) > 1 else 'concept/gpt-buildings.png').convert('RGB')
a = np.asarray(src).astype(int)
bg = (a[..., 0] > 140) & (a[..., 2] > 140) & (a[..., 1] < 110) & (np.abs(a[..., 0] - a[..., 2]) < 90)
q = src.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal = np.array(q.getpalette()[:96 * 3]).reshape(-1, 3); qi = np.where(bg, -1, np.asarray(q).astype(int))
lum = np.asarray(src.convert('L')).astype(float)
S = float(sys.argv[2]) if len(sys.argv) > 2 else 3.0   # GPT 一格像素在原圖裡多大
def cost(L, s, px, py):
    gx = np.abs(np.diff(L, axis=1)).sum(0); gy = np.abs(np.diff(L, axis=0)).sum(1)
    ix = np.round(np.arange(px, len(gx), s)).astype(int); ix = ix[(ix >= 1) & (ix < len(gx))] - 1
    iy = np.round(np.arange(py, len(gy), s)).astype(int); iy = iy[(iy >= 1) & (iy < len(gy))] - 1
    return -(gx[ix].mean() / gx.mean() + gy[iy].mean() / gy.mean())
BOXES = {
  'concept/gpt-buildings.png': {'cottage': (200, 105, 570, 445), 'tavern': (820, 25, 1395, 450), 'smith': (180, 575, 620, 975), 'church': (885, 455, 1265, 980)},
  'concept/gpt-houses.png': {'house1': (112, 140, 449, 440), 'house2': (601, 140, 936, 438), 'house3': (1055, 175, 1458, 442),
                             'allen1': (93, 621, 460, 936), 'allen2': (589, 620, 949, 932), 'allen3': (1072, 621, 1446, 936)},
  'concept/gpt-houses-2.png': {'hunter': (60, 150, 585, 565), 'workshop': (670, 95, 1195, 565), 'weaver': (55, 740, 585, 1105), 'shepherd': (635, 710, 1198, 1105)},
  'concept/gpt-buildings-2.png': {'inn': (153, 31, 747, 475), 'herb': (906, 64, 1333, 472), 'mill': (131, 557, 693, 964), 'barn': (866, 561, 1383, 964)},
}
boxes = BOXES[sys.argv[1] if len(sys.argv) > 1 else 'concept/gpt-buildings.png']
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
    im = Image.fromarray(out); im = im.crop(im.getbbox()); im.save(f'assets/buildings/{k}.png'); print(k, im.size)
