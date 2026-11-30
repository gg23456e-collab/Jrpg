# 怪物戰鬥圖：每一列是一種怪物，4 欄 = 待機1、待機2、攻擊、受傷
# 用法：python3 clean_monsters.py 原圖 輸出資料夾 名字1,名字2,名字3 [S]
# 每種怪物輸出一張 4 格橫條，格子大小依怪物本身決定（8 的倍數），腳底對齊
import sys, os
import numpy as np
from PIL import Image
src, outdir, names = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
S = float(sys.argv[4]) if len(sys.argv) > 4 else 7.0
R, Cc = len(names), int(os.environ.get("COLS", 4))
from PIL import ImageFilter
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
NC = int(sys.argv[5]) if len(sys.argv) > 5 else 32
MED = int(sys.argv[6]) if len(sys.argv) > 6 else 5
im_s = im.filter(ImageFilter.MedianFilter(MED)) if MED > 1 else im   # 原圖被縮放過、有點糊，先抹平雜色再取樣
r_, g_, b_ = a[..., 0], a[..., 1], a[..., 2]
bgm = (r_ > 120) & (b_ > 120) & (g_ < 120) & ((r_ + b_) / 2 - g_ > 90)   # 洋紅與邊緣的偏洋紅色
# 顏色表：每種怪物（每一列）各自算，只用怪物本身的像素，背景不佔名額，
# 眼睛、嘴巴這種小面積的顏色才留得住
METHOD = {'mc': Image.Quantize.MEDIANCUT, 'oct': Image.Quantize.FASTOCTREE, 'max': Image.Quantize.MAXCOVERAGE}[sys.argv[7] if len(sys.argv) > 7 else 'oct']
H0, W0 = a.shape[:2]
qi = np.full((H0, W0), -1); pals = []
for r in range(R):
    y0, y1 = int(r * H0 / R), int((r + 1) * H0 / R)
    band = np.asarray(im_s)[y0:y1]; m = ~bgm[y0:y1]
    palimg = Image.fromarray(band[m].reshape(-1, 1, 3).astype(np.uint8)).quantize(colors=NC, method=METHOD, dither=Image.Dither.NONE)
    qq = np.asarray(Image.fromarray(band.astype(np.uint8)).quantize(palette=palimg, dither=Image.Dither.NONE)).astype(int)
    pal = np.array(palimg.getpalette()[:NC * 3]).reshape(-1, 3)
    magpal = ((pal[:, 2] - pal[:, 1] > 25) & (pal[:, 0] - pal[:, 1] > 25) & (pal[:, 0] > float(os.environ.get("MAGMIN", 0))) & (pal[:, 2] > float(os.environ.get("MAGMIN", 0))))   # 偏洋紅的邊緣色
    qi[y0:y1] = np.where(m & ~magpal[qq], qq + r * NC, -1)
    pals.append(pal)
pal = np.concatenate(pals); NCT = NC * R
lum = np.asarray(im.convert('L')).astype(float)
H, W = lum.shape; cw, ch = W / Cc, H / R
def cost(L, s, px, py):
    gx = np.abs(np.diff(L, axis=1)).sum(0); gy = np.abs(np.diff(L, axis=0)).sum(1)
    ix = np.round(np.arange(px, len(gx), s)).astype(int); ix = ix[(ix >= 1) & (ix < len(gx))] - 1
    iy = np.round(np.arange(py, len(gy), s)).astype(int); iy = iy[(iy >= 1) & (iy < len(gy))] - 1
    return -(gx[ix].mean() / gx.mean() + gy[iy].mean() / gy.mean())
os.makedirs(outdir, exist_ok=True)
for r, name in enumerate(names):
    y0 = int(r * ch)
    # 地面線 = 第一格（待機）的腳底
    ground = np.where(~bgm[y0:int(y0 + ch), 0:int(cw)])[0].max()
    frames = []
    for c in range(Cc):
        x0 = int(c * cw)
        L = lum[y0:int(y0 + ch), x0:int(x0 + cw)]
        _, px, py = min((cost(L, S, px, py), px, py) for px in np.arange(0, S, 0.5) for py in np.arange(0, S, 0.5))
        pts = {}
        ox = int(np.floor((x0 + px + S / 2 - (x0 + cw / 2)) / S + 0.5)); oy = int(np.floor((y0 + py + S / 2 - (y0 + ground)) / S + 0.5))
        for j in range(int(ch / S)):
            for i in range(int(cw / S)):
                sx = x0 + px + i * S; sy = y0 + py + j * S
                blk = qi[int(sy + S * .2):int(sy + S * .8) + 1, int(sx + S * .2):int(sx + S * .8) + 1].ravel()
                if blk.size == 0 or (blk == -1).sum() * 2 >= blk.size: continue
                v = np.bincount(blk[blk >= 0], minlength=NCT).argmax()
                X = ox + i; Y = oy + j
                pts[(X, Y)] = pal[v]
        frames.append(pts)
    xs = [x for f in frames for x, y in f]; ys = [y for f in frames for x, y in f]
    fw = int(np.ceil((max(max(xs), -min(xs)) * 2 + 4) / 8) * 8); fh = int(np.ceil((-min(ys) + 4) / 8) * 8)
    sheet = np.zeros((fh, fw * Cc, 4), np.uint8)
    for c, f in enumerate(frames):
        for (X, Y), col in f.items():
            xx, yy = X + fw // 2, Y + fh - 2
            if 0 <= xx < fw and 0 <= yy < fh: sheet[yy, c * fw + xx] = [*col, 255]
    Image.fromarray(sheet).save(f'{outdir}/{name}.png')
    print(name, 'frame', fw, 'x', fh)
