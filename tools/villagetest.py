import random
import numpy as np
from PIL import Image, ImageDraw
T = 48
A = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/e9ce0008-image.png').convert('RGB')
B = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/60c9fb87-image.png').convert('RGB')
def cut(img, x0, y0, x1, y1): return img.crop((round(x0), round(y0), round(x1), round(y1))).resize((T, T), Image.BOX)
aw, ah = A.width / 5, A.height / 3
grass = [cut(A, 3 * aw + 5, r * ah + 5, 4 * aw - 5, (r + 1) * ah - 5) for r in range(3)]
dirt = {(c, r): cut(A, c * aw, r * ah, (c + 1) * aw, (r + 1) * ah) for c in range(3) for r in range(3)}
dirtv = [cut(A, 4 * aw + 5, r * ah + 5, 5 * aw - 5, (r + 1) * ah - 5) for r in range(2)]
bw = 985 / 3; rows = [0, 325, 645, 971]
pond = {(c, r): cut(B, c * bw, rows[r], (c + 1) * bw, rows[r + 1]) for c in range(3) for r in range(3)}
c = np.asarray(pond[(1, 1)]).astype(float); sh = np.roll(np.roll(c, T // 2, 0), T // 2, 1)
yy, xx = np.mgrid[0:T, 0:T]; d = np.minimum(np.minimum(xx, T - 1 - xx), np.minimum(yy, T - 1 - yy)) / (T / 2)
w = np.clip((d - 0.15) / 0.5, 0, 1)[..., None]; Wt = (w * c + (1 - w) * sh).astype(np.uint8)
def erode(m, n):
    for _ in range(n):
        p = np.pad(m, 1, constant_values=True); m = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return m
def fix(tile):
    a = np.asarray(tile).astype(int); m = erode((a[..., 0] < 75) & (a[..., 2] > 130), 2); o = a.copy(); o[m] = Wt[m]; return Image.fromarray(o.astype(np.uint8))
pond = {k: fix(v) for k, v in pond.items()}

MW, MH = 18, 11; random.seed(11)
m = Image.new('RGBA', (MW * T, MH * T))
rects = [('dirt', 0, 5, 17, 7), ('dirt', 7, 8, 9, 10), ('pond', 12, 8, 16, 10)]
def nine(x, y, x0, y0, x1, y1):
    return (0 if x == x0 else 2 if x == x1 else 1, 0 if y == y0 else 2 if y == y1 else 1)
for y in range(MH):
    for x in range(MW):
        t = grass[0 if (r := random.random()) < .75 else 1 if r < .88 else 2]
        for kind, x0, y0, x1, y1 in rects:
            if x0 <= x <= x1 and y0 <= y <= y1:
                k = nine(x, y, x0, y0, x1, y1)
                if kind == 'dirt':
                    t = dirt[k]
                    if k == (1, 1) and random.random() < .2: t = random.choice(dirtv)
                else: t = pond[k]
        m.paste(t, (x * T, y * T))
# 路延伸到畫面邊緣、往下的小路接上大路：把接縫格換成純泥土
for x in (0, 17):
    for y in (5, 6, 7): m.paste(dirt[(1, 0 if y == 5 else 2 if y == 7 else 1)], (x * T, y * T))
for y in (7, 8):
    m.paste(dirt[(1, 1)], (8 * T, y * T))
m.paste(dirt[(0, 1)], (7 * T, 8 * T)); m.paste(dirt[(2, 1)], (9 * T, 8 * T))
m.paste(dirt[(1, 1)], (7 * T, 7 * T)); m.paste(dirt[(1, 1)], (9 * T, 7 * T))

bl = {k: Image.open(f'bld_{k}.png').convert('RGBA') for k in ['cottage', 'tavern', 'smith', 'church']}
tr = [Image.open(f'tree_{k}.png').convert('RGBA') for k in range(8)]; tr = [t.crop(t.getbbox()) for t in tr]
al = Image.open('/home/user/jrpg/concept/allen-walk-48.png').convert('RGBA')
F = 48; fr = lambda c, r: al.crop((c * F, r * F, c * F + F, r * F + F))
GY = 5 * T + 6  # 建築底部落在路的上緣
items = [
    (bl['cottage'], 1.4 * T, GY), (bl['tavern'], 5.2 * T, GY), (bl['smith'], 10.0 * T, GY), (bl['church'], 14.1 * T, GY),
    (tr[0], 16.9 * T, 3.6 * T), (tr[2], 0.4 * T, 2.6 * T), (tr[4], 3.0 * T, GY - 2), (tr[5], 11.8 * T, GY - 2),
    (tr[1], 2.0 * T, 10.4 * T), (tr[3], 5.0 * T, 10.9 * T), (tr[2], 11.0 * T, 10.6 * T), (tr[6], 0.7 * T, 8.8 * T), (tr[4], 17.3 * T, 9.6 * T),
    (fr(1, 0), 5.2 * T, 5.95 * T), (fr(1, 1), 9.3 * T, 6.9 * T),
]
items.sort(key=lambda t: t[2])
for sp, fx, fy in items:
    wdt, hgt = sp.size
    shl = Image.new('RGBA', m.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(shl)
    rx = max(10, min(wdt * 0.45, 70)); ry = max(4, rx * 0.22)
    dd.ellipse((fx - rx, fy - ry - 1, fx + rx, fy + ry - 1), fill=(20, 40, 10, 60)); m.alpha_composite(shl)
    off = 2 if sp.size == (F, F) else 0
    m.alpha_composite(sp, (int(fx - wdt / 2), int(fy - hgt + off)))
m.convert('RGB').save('village_1x.png')
m.convert('RGB').resize((MW * T * 2, MH * T * 2), Image.NEAREST).save('village_x2.png')
