"""把 GPT 畫的室內牆零件切成 48px 的表 assets/tiles/int-<style>-kit.png（4x3）
GPT 沒照格子畫：上面是一整面 2 格高的後牆（4 段：素面、柱子、窗戶、架子），下面是兩塊 2 格寬的地板（左牆邊、下牆邊＋門口）。
輸出：第 0 列 後牆上半 ×4、第 1 列 後牆下半 ×4、第 2 列 左牆邊、地板、下牆邊、門口
用法：python3 tools/make_wall_kit.py concept/gpt-int-wood-wall.png wood
"""
import sys
from PIL import Image
T = 48
src, style = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); W, H = im.size
S = H / 3   # 一格在原圖的大小（後牆 2 格＋地板 1 格）
cut = lambda x, y: im.crop((round(x), round(y), round(x + S), round(y + S))).resize((T, T), Image.BOX)
out = Image.new('RGB', (4 * T, 3 * T))
ins = S * 0.05   # 左右切掉一點：原圖的邊框線
for c in range(4):
    for r in range(2): out.paste(im.crop((round(c * S + ins), round(r * S), round((c + 1) * S - ins), round((r + 1) * S))).resize((T, T), Image.BOX), (c * T, r * T))
# 讓牆可以任意順序左右相接：素面牆先做成左右無縫，其他每一段的左右邊緣都慢慢混成素面牆的邊
import numpy as np
A = np.asarray(out).astype(float)
for r in range(2):
    p = A[r * T:(r + 1) * T, 0:T].copy()
    sh = np.roll(p, T // 2, 1); xx = np.arange(T)
    w = np.clip(np.minimum(xx, T - 1 - xx) / 8.0, 0, 1)[None, :, None]
    p = w * p + (1 - w) * sh; A[r * T:(r + 1) * T, 0:T] = p
    for c in range(1, 4):
        q = A[r * T:(r + 1) * T, c * T:(c + 1) * T]
        q[:] = w * q + (1 - w) * p
out = Image.fromarray(np.clip(A, 0, 255).astype(np.uint8))
out.paste(cut(0, 2 * S), (0, 2 * T))                 # 左牆邊
out.paste(cut(S - 22, 2 * S), (T, 2 * T))            # 地板（避開中間的分隔線）
out.paste(cut(2 * S, 2 * S), (2 * T, 2 * T))         # 下牆邊
out.paste(cut(W - S, 2 * S), (3 * T, 2 * T))         # 門口
out.save(f'assets/tiles/int-{style}-kit.png'); print('saved', style, S)
