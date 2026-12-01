"""把 GPT 畫的室內地磚（concept/gpt-int-*.png，5x3）切成 48px 地磚表 assets/tiles/int-*.png
GPT 的格子不平均，自動找左邊 3x3 的右邊界、第 4／5 欄的分界、列的分界。
排法跟 GPT 一樣：左 3x3 地板＋外圈牆頂；第 4 欄 牆面 普通／變化 1／變化 2；第 5 欄 地板 普通／變化／門口地墊
"""
import numpy as np
from PIL import Image
T = 48
def edges(a, axis, lo, hi):
    L = a.mean(2)
    g = np.abs(np.diff(L, axis=1 - axis)).mean(axis)
    return lo + int(np.argmax(g[lo:hi])) + 1
for k in ['wood', 'stone', 'church', 'tavern']:
    im = Image.open(f'concept/gpt-int-{k}.png').convert('RGB'); a = np.asarray(im).astype(float)
    W, H = im.size
    x3 = edges(a, 0, 930, 1000); x4 = edges(a, 0, 1260, 1320)
    col = a[:, x3 + 20:x4 - 20]
    y1 = edges(col, 1, 300, 345); y2 = edges(col, 1, 620, 665)
    xs = [0, round(x3 / 3), round(x3 * 2 / 3), x3, x4, W]; ys = [0, y1, y2, H]
    ys3 = [0, round(H / 3), round(H * 2 / 3), H]
    out = Image.new('RGB', (5 * T, 3 * T))
    for c in range(5):
        for r in range(3):
            yy = ys3 if c < 3 else ys
            out.paste(im.crop((xs[c], yy[r], xs[c + 1], yy[r + 1])).resize((T, T), Image.BOX), (c * T, r * T))
    out.save(f'assets/tiles/int-{k}.png'); print(k, xs, ys)
