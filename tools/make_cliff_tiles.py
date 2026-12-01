"""把 GPT 畫的山壁＋瀑布（concept/gpt-tiles-cliff.png）切成 48px 地磚表 assets/tiles/cliff.png
排法（5x3，跟 GPT 一樣）：左 3x3 山頂平台（外圈是岩石邊）；第 4 欄 山壁正面、有藤蔓、有洞穴；第 5 欄 瀑布上、中、下
GPT 的格子不平均：左 3x3 寬約 949，第 4 欄到 1283。
"""
import numpy as np
from PIL import Image
T = 48
im = Image.open('concept/gpt-tiles-cliff.png').convert('RGB')
xs = [0, 316, 633, 949, 1283, 1619]; ys = [0, 322, 645, 971]
out = Image.new('RGB', (5 * T, 3 * T))
for c in range(5):
    for r in range(3):
        out.paste(im.crop((xs[c], ys[r], xs[c + 1], ys[r + 1])).resize((T, T), Image.BOX), (c * T, r * T))
out.save('assets/tiles/cliff.png'); print('saved assets/tiles/cliff.png')
