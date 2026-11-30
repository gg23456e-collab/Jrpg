import sys
from PIL import Image
import numpy as np
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGB'); a = np.asarray(im).astype(int)
bg = a[5, 5]; mask = (np.abs(a - bg).sum(2) > 40)
W, H = im.size; cw, ch = W / 3, H / 4
F, S = 48, 6.7  # frame size, source px per game px
frames = []
for r in range(4):
    boxes = []
    for c in range(3):
        x0, y0 = int(c * cw), int(r * ch)
        ys, xs = np.where(mask[y0:int(y0 + ch), x0:int(x0 + cw)])
        boxes.append((x0, y0, xs.min(), xs.max(), ys.min(), ys.max()))
    ux0 = min(b[2] for b in boxes); ux1 = max(b[3] for b in boxes)
    uy1 = max(b[5] for b in boxes)
    for (x0, y0, *_ ) in boxes:
        # 以整列共用的框裁切，腳底對齊 y=46，水平置中
        cx = (ux0 + ux1) / 2; w = F * S; h = F * S
        L = x0 + cx - w / 2; T = y0 + uy1 + 2 * S - h
        crop = im.crop((round(L), round(T), round(L + w), round(T + h))).resize((F, F), Image.BOX)
        mcrop = Image.fromarray((mask * 255).astype('uint8')).crop((round(L), round(T), round(L + w), round(T + h))).resize((F, F), Image.BOX)
        frames.append((crop, np.asarray(mcrop) > 170))
# 共用調色盤
big = Image.new('RGB', (F * 12, F))
for i, (f, m) in enumerate(frames): big.paste(f, (i * F, 0))
q = big.quantize(colors=40, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGB')
sheet = Image.new('RGBA', (F * 3, F * 4), (0, 0, 0, 0))
for i, (f, m) in enumerate(frames):
    fr = q.crop((i * F, 0, i * F + F, F)).convert('RGBA'); arr = np.asarray(fr).copy(); arr[..., 3] = np.where(m, 255, 0)
    sheet.paste(Image.fromarray(arr), ((i % 3) * F, (i // 3) * F))
sheet.save(out + '_sheet.png')
bgc = (90, 154, 60, 255)
prev = Image.new('RGBA', sheet.size, bgc); prev.alpha_composite(sheet); prev.resize((F * 3 * 4, F * 4 * 4), Image.NEAREST).save(out + '_sheet_x4.png')
# 走路動畫：四個方向並排
gif = []
for k in [0, 1, 2, 1]:
    g = Image.new('RGBA', (F * 4, F), bgc)
    for r in range(4): g.alpha_composite(sheet.crop((k * F, r * F, k * F + F, r * F + F)), (r * F, 0))
    gif.append(g.resize((F * 4 * 4, F * 4), Image.NEAREST).convert('RGB'))
gif[0].save(out + '_walk.gif', save_all=True, append_images=gif[1:], duration=180, loop=0)
print('ok', len(set(map(tuple, np.asarray(sheet).reshape(-1, 4)[:, :3].tolist()))))
