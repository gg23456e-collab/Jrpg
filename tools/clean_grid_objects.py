"""把 GPT 畫的 4x4（或 C x R）物件圖切開，用「固定比例」縮成像素圖，每個物件存成一個檔案。
固定比例：大東西還是大、小東西還是小（跟 clean_icons 不同，圖示是全部放大到一樣大）。
用法：python3 tools/clean_grid_objects.py 原圖.png 輸出資料夾 比例 名字1,名字2,...  [欄數 列數]
  比例 = 原圖幾個像素變成遊戲 1 個像素；名字寫 - 表示跳過
"""
import sys, os, collections
import numpy as np
from PIL import Image

src, outdir, S, names = sys.argv[1], sys.argv[2], float(sys.argv[3]), sys.argv[4].split(',')
C = int(sys.argv[5]) if len(sys.argv) > 5 else 4
R = int(sys.argv[6]) if len(sys.argv) > 6 else 4
im = np.array(Image.open(src).convert('RGB')).astype(int)
H, W, _ = im.shape
r, g, b = im[..., 0], im[..., 1], im[..., 2]
bg = (r > 150) & (b > 150) & (g < 130) & (np.abs(r - b) < 90)
os.makedirs(outdir, exist_ok=True)

def despeckle(o):
    a = o[..., 3] > 0; h, w = a.shape; seen = np.zeros_like(a)
    for j in range(h):
        for i in range(w):
            if a[j, i] and not seen[j, i]:
                st, comp = [(j, i)], []; seen[j, i] = True
                while st:
                    y, x = st.pop(); comp.append((y, x))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            yy, xx = y + dy, x + dx
                            if 0 <= yy < h and 0 <= xx < w and a[yy, xx] and not seen[yy, xx]:
                                seen[yy, xx] = True; st.append((yy, xx))
                if len(comp) <= 3:
                    for y, x in comp: o[y, x] = 0
    return o

k = 0
for cy in range(R):
    for cx in range(C):
        name = names[k] if k < len(names) else '-'; k += 1
        if name == '-': continue
        y0, y1, x0, x1 = cy * H // R, (cy + 1) * H // R, cx * W // C, (cx + 1) * W // C
        fg = ~bg[y0:y1, x0:x1]
        # 去掉很小的雜點後找範圍
        ys, xs = np.where(fg)
        top, bot, lef, rig = ys.min() + y0, ys.max() + 1 + y0, xs.min() + x0, xs.max() + 1 + x0
        nw, nh = int(np.ceil((rig - lef) / S)) + 2, int(np.ceil((bot - top) / S)) + 1
        ox = (lef + rig) / 2 - nw * S / 2; oy = bot - (nh - 0) * S   # 底部對齊（腳底）
        o = np.zeros((nh, nw, 4), np.uint8)
        for j in range(nh):
            for i in range(nw):
                ya, yb = int(round(oy + j * S)), int(round(oy + (j + 1) * S))
                xa, xb = int(round(ox + i * S)), int(round(ox + (i + 1) * S))
                ya, xa = max(ya, y0), max(xa, x0); yb, xb = min(yb, y1), min(xb, x1)
                if yb <= ya or xb <= xa: continue
                blk = im[ya:yb, xa:xb].reshape(-1, 3); m = bg[ya:yb, xa:xb].reshape(-1)
                if m.mean() > 0.5: continue
                cols = blk[~m]
                key = collections.Counter(map(tuple, cols // 20)).most_common(1)[0][0]
                sel = cols[(cols // 20 == key).all(1)]
                o[j, i, :3] = sel.mean(0); o[j, i, 3] = 255
        o = despeckle(o)
        # 裁掉空白
        a = o[..., 3] > 0; ys, xs = np.where(a)
        o = o[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        Image.fromarray(o, 'RGBA').save(os.path.join(outdir, name + '.png'))
        print(name, o.shape[1], 'x', o.shape[0])
