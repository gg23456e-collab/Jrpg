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
    # 牆面：左右各切掉一點，避免 GPT 的格線變成一條條直線
    for r in range(3):
        ins = (x4 - x3) * 0.05
        out.paste(im.crop((round(x3 + ins), ys[r], round(x4 - ins), ys[r + 1])).resize((T, T), Image.BOX), (3 * T, r * T))
    out.save(f'assets/tiles/int-{k}.png')
    # 無縫地板（2x2 格＝96px）：從左邊 3x3 那一大塊地板的中間切，沒有格線
    S = x3 / 3
    if k == 'church':
        # 棋盤格：中間那格是淺色，深色用它調暗
        light = np.asarray(im.crop((round(S + S * 0.08), round(H / 3 + S * 0.08), round(2 * S - S * 0.08), round(2 * H / 3 - S * 0.08))).resize((T, T), Image.BOX)).astype(float)
        dsrc = np.asarray(im.crop((round(S * 1.1), round(S * 0.2), round(S * 1.9), round(S * 0.9)))).reshape(-1, 3).mean(0)
        dark = np.clip(light * (dsrc / light.reshape(-1, 3).mean(0)), 0, 255)
        f = np.zeros((2 * T, 2 * T, 3)); f[:T, :T] = light; f[T:, T:] = light; f[:T, T:] = dark; f[T:, :T] = dark
    else:
        c0 = S * 0.5
        f = np.asarray(im.crop((round(c0), round(c0), round(c0 + 2 * S), round(c0 + 2 * S))).resize((2 * T, 2 * T), Image.BOX)).astype(float)
        # 接縫：跟錯開一半的自己在邊緣混合
        n = 2 * T; sh = np.roll(np.roll(f, n // 2, 0), n // 2, 1)
        yy, xx = np.mgrid[0:n, 0:n]
        d = np.minimum(np.minimum(xx, n - 1 - xx), np.minimum(yy, n - 1 - yy)) / 10.0
        w = np.clip(d, 0, 1)[..., None]
        f = w * f + (1 - w) * sh
    Image.fromarray(np.clip(f, 0, 255).astype(np.uint8)).save(f'assets/tiles/int-{k}-floor.png')
    print(k, xs, ys)
