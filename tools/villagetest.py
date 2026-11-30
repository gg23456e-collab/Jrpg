import random
import numpy as np
from PIL import Image, ImageDraw
T = 48
U = '/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/'
A2 = Image.open(U + 'dfd86540-image.png').convert('RGB'); P = Image.open(U + '15be4747-image.png').convert('RGB')
t = lambda im, c, r: im.crop((c * T, r * T, c * T + T, r * T + T))
grass = [t(A2, 3, r) for r in range(3)]; nine = {(c, r): t(A2, c, r) for c in range(3) for r in range(3)}
inner = {'NW': t(P, 0, 0), 'NE': t(P, 1, 0), 'SW': t(P, 2, 0), 'SE': t(P, 3, 0)}
narrow = {frozenset('NS'): t(P, 0, 1), frozenset('EW'): t(P, 1, 1), frozenset('SE'): t(P, 2, 1), frozenset('WS'): t(P, 3, 1),
          frozenset('NE'): t(P, 0, 2), frozenset('WN'): t(P, 1, 2), frozenset('N'): t(P, 2, 2), frozenset('NSEW'): t(P, 3, 2)}
rot = {'N': 'W', 'W': 'S', 'S': 'E', 'E': 'N'}
for _ in range(3):
    for k, v in list(narrow.items()):
        nk = frozenset(rot[c] for c in k)
        if nk not in narrow: narrow[nk] = v.rotate(90)
# 池塘
B = Image.open(U + '60c9fb87-image.png').convert('RGB')
cut = lambda img, x0, y0, x1, y1: img.crop((round(x0), round(y0), round(x1), round(y1))).resize((T, T), Image.BOX)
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

MW, MH = 18, 11
wide = {(x, y) for x in range(MW) for y in range(5, 8)} | {(x, y) for x in range(7, 10) for y in range(8, 11)}
path = {(3, y) for y in range(8, 11)} | {(x, 9) for x in range(0, 4)} | {(14, y) for y in range(1, 5)} | {(x, 1) for x in range(14, 18)}
pondset = {(x, y) for x in range(12, 17) for y in range(8, 11)}
inb = lambda x, y: 0 <= x < MW and 0 <= y < MH
D = {'N': (0, -1), 'S': (0, 1), 'E': (1, 0), 'W': (-1, 0)}
random.seed(11)
m = Image.new('RGBA', (MW * T, MH * T))
for y in range(MH):
    for x in range(MW):
        tile = grass[0 if (r := random.random()) < .75 else 1 if r < .88 else 2]
        if (x, y) in wide:
            W_ = lambda dx, dy: (x + dx, y + dy) in wide or not inb(x + dx, y + dy) or (x + dx, y + dy) in path
            cx = 0 if not W_(-1, 0) else 2 if not W_(1, 0) else 1; cy = 0 if not W_(0, -1) else 2 if not W_(0, 1) else 1
            tile = nine[(cx, cy)]
            if (cx, cy) == (1, 1):
                tile = tile.copy(); h = T // 2
                quad = {'NW': (0, 0), 'NE': (h, 0), 'SW': (0, h), 'SE': (h, h)}
                for k, (dx, dy) in {'NW': (-1, -1), 'NE': (1, -1), 'SW': (-1, 1), 'SE': (1, 1)}.items():
                    if not W_(dx, dy):  # 只貼那個角的四分之一，多個內轉角可以同時存在
                        qx, qy = quad[k]; tile.paste(inner[k].crop((qx, qy, qx + h, qy + h)), (qx, qy))
        elif (x, y) in path:
            con = frozenset(k for k, (dx, dy) in D.items() if (x + dx, y + dy) in path or (x + dx, y + dy) in wide or not inb(x + dx, y + dy))
            tile = narrow.get(con, narrow[frozenset('NSEW')])
        elif (x, y) in pondset:
            P_ = lambda dx, dy: (x + dx, y + dy) in pondset or not inb(x + dx, y + dy)
            tile = pond[(0 if not P_(-1, 0) else 2 if not P_(1, 0) else 1, 0 if not P_(0, -1) else 2 if not P_(0, 1) else 1)]
        m.paste(tile, (x * T, y * T))
# 寬路接小路的地方：小路那格要「從寬路長出來」
bl = {k: Image.open(f'bld_{k}.png').convert('RGBA') for k in ['cottage', 'tavern', 'smith', 'church']}
tr = [Image.open(f'tree_{k}.png').convert('RGBA') for k in range(8)]; tr = [q.crop(q.getbbox()) for q in tr]
pr = [Image.open(f'prop_{k}.png').convert('RGBA') for k in range(16)]
al = Image.open('/home/user/jrpg/concept/allen-walk-48.png').convert('RGBA')
F = 48; fr = lambda c, r: al.crop((c * F, r * F, c * F + F, r * F + F))
GY = 5 * T + 6
items = [
    (bl['cottage'], 1.6 * T, GY), (bl['tavern'], 5.6 * T, GY), (bl['smith'], 10.6 * T, GY), (bl['church'], 16.0 * T, GY),
    (pr[0], 12.5 * T, 3.9 * T), (pr[4], 3.4 * T, GY - 2), (pr[4], 8.9 * T, GY - 2), (pr[8], 7.9 * T, GY - 4), (pr[9], 13.1 * T, GY - 2),
    (pr[5], 10.45 * T, 8.45 * T), (pr[7], 5.0 * T, 9.9 * T), (pr[6], 1.4 * T, 3.0 * T), (pr[10], 1.2 * T, 8.05 * T),
    (pr[12], 11.2 * T, 9.6 * T), (pr[13], 5.4 * T, 8.6 * T), (pr[11], 1.5 * T, 11.0 * T),
    (pr[1], 15.0 * T, 3.4 * T), (pr[1], 17.0 * T, 3.4 * T), (pr[14], 0.8 * T, 7.0 * T + 30), (pr[6], 5.2 * T, 11.0 * T),
    (tr[0], 9.6 * T, 2.0 * T), (tr[2], 0.5 * T, 1.6 * T), (tr[3], 7.3 * T, 1.7 * T), (tr[4], 4.0 * T, 1.0 * T), (pr[15], 17.5 * T, 8.8 * T),
    (fr(1, 0), 5.6 * T, 6.0 * T), (fr(1, 2), 10.4 * T, 6.7 * T),
]
items.sort(key=lambda q: q[2])
for sp, fx, fy in items:
    wd, hg = sp.size
    shl = Image.new('RGBA', m.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(shl)
    rx = max(8, min(wd * 0.45, 70)); ry = max(3, rx * 0.22)
    dd.ellipse((fx - rx, fy - ry - 1, fx + rx, fy + ry - 1), fill=(20, 40, 10, 60)); m.alpha_composite(shl)
    m.alpha_composite(sp, (int(fx - wd / 2), int(fy - hg + (2 if sp.size == (F, F) else 0))))
m.convert('RGB').save('village3_1x.png')
m.convert('RGB').resize((MW * T * 2, MH * T * 2), Image.NEAREST).save('village3_x2.png')
