from PIL import Image
import random
src = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/e9ce0008-image.png').convert('RGB')
W, H = src.size; cw, ch = W / 5, H / 3; T = 48
def tile(c, r):
    i = 5 if c >= 3 else 0  # 右邊兩欄有細格線，往內裁掉
    return src.crop((round(c * cw) + i, round(r * ch) + i, round((c + 1) * cw) - i, round((r + 1) * ch) - i)).resize((T, T), Image.BOX)
tiles = {(c, r): tile(c, r) for c in range(5) for r in range(3)}
# shared palette
big = Image.new('RGB', (T * 15, T))
keys = list(tiles)
for i, k in enumerate(keys): big.paste(tiles[k], (i * T, 0))
q = big.quantize(colors=32, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).convert('RGB')
for i, k in enumerate(keys): tiles[k] = q.crop((i * T, 0, i * T + T, T))
q.resize((q.width * 3, q.height * 3), Image.NEAREST).save('tiles_strip_x3.png')
# test map 15x9
MW, MH = 15, 9
random.seed(3)
m = Image.new('RGB', (MW * T, MH * T))
def nine(x, y, x0, y0, x1, y1):
    cx = 0 if x == x0 else 2 if x == x1 else 1
    cy = 0 if y == y0 else 2 if y == y1 else 1
    return (cx, cy)
patches = [(2, 1, 8, 5), (10, 5, 13, 7)]
for y in range(MH):
    for x in range(MW):
        t = None
        for (x0, y0, x1, y1) in patches:
            if x0 <= x <= x1 and y0 <= y <= y1: t = nine(x, y, x0, y0, x1, y1)
        if t is None:
            rr = random.random(); t = (3, 0) if rr < 0.75 else (3, 1) if rr < 0.88 else (3, 2)
        elif t == (1, 1):
            rr = random.random(); t = (1, 1) if rr < 0.8 else (4, 0) if rr < 0.9 else (4, 1)
        m.paste(tiles[t], (x * T, y * T))
allen = Image.open('/home/user/jrpg/concept/allen-walk-48.png').convert('RGBA')
mm = m.convert('RGBA')
for (fx, fy, x, y) in [(1, 0, 5, 3), (0, 2, 11, 6), (1, 3, 1, 7)]:
    mm.alpha_composite(allen.crop((fx * T, fy * T, fx * T + T, fy * T + T)), (x * T, y * T - 8))
mm.convert('RGB').resize((MW * T * 2, MH * T * 2), Image.NEAREST).save('maptest_x2.png')
