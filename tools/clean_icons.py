"""把 GPT 畫的 4x4 道具圖示切開、縮成像素圖示（N x N），輸出成一張橫排的圖。
用法：python3 tools/clean_icons.py 原圖.png 輸出.png [N=32] [欄=4] [列=4]
"""
import sys, collections
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 32
im = np.array(Image.open(src).convert('RGB')).astype(int)
H, W, _ = im.shape
r, g, b = im[..., 0], im[..., 1], im[..., 2]
# 洋紅背景，包含帶洋紅色的邊緣
bg = (r > 150) & (b > 150) & (g < 130) & (np.abs(r - b) < 90)

icons = []
R = int(sys.argv[5]) if len(sys.argv) > 5 else 4
C = int(sys.argv[4]) if len(sys.argv) > 4 else 4
for cy in range(R):
    for cx in range(C):
        y0, y1, x0, x1 = cy * H // R, (cy + 1) * H // R, cx * W // C, (cx + 1) * W // C
        fg = ~bg[y0:y1, x0:x1]
        # 去掉小雜點，找主體範圍
        ys, xs = np.where(fg)
        top, bot, lef, rig = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        size = max(bot - top, rig - lef)
        s = size / (N - 2)                       # 每個輸出像素對應幾個原圖像素（留 1 格邊）
        cy0 = (top + bot) / 2 - s * N / 2 + y0
        cx0 = (lef + rig) / 2 - s * N / 2 + x0
        o = np.zeros((N, N, 4), np.uint8)
        for j in range(N):
            for i in range(N):
                ya, yb = int(round(cy0 + j * s)), int(round(cy0 + (j + 1) * s))
                xa, xb = int(round(cx0 + i * s)), int(round(cx0 + (i + 1) * s))
                ya, xa = max(ya, 0), max(xa, 0); yb, xb = min(yb, H), min(xb, W)
                if yb <= ya or xb <= xa: continue
                blk = im[ya:yb, xa:xb].reshape(-1, 3); m = bg[ya:yb, xa:xb].reshape(-1)
                if m.mean() > 0.5: continue
                cols = blk[~m]
                # 取最常見的顏色（先粗分組，再取該組平均）
                key = collections.Counter(map(tuple, cols // 20)).most_common(1)[0][0]
                sel = cols[(cols // 20 == key).all(1)]
                o[j, i, :3] = sel.mean(0); o[j, i, 3] = 255
        # 去掉孤立的小雜點（2 格以下）
        a = o[..., 3] > 0
        seen = np.zeros_like(a)
        for j in range(N):
            for i in range(N):
                if a[j, i] and not seen[j, i]:
                    st, comp = [(j, i)], []; seen[j, i] = True
                    while st:
                        y, x = st.pop(); comp.append((y, x))
                        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
                            yy, xx = y + dy, x + dx
                            if 0 <= yy < N and 0 <= xx < N and a[yy, xx] and not seen[yy, xx]:
                                seen[yy, xx] = True; st.append((yy, xx))
                    if len(comp) <= 2:
                        for y, x in comp: o[y, x] = 0
        icons.append(o)

sheet = np.concatenate(icons, axis=1)
Image.fromarray(sheet, 'RGBA').save(out)
print('saved', out, sheet.shape)
