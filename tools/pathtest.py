import random
from PIL import Image
T = 48
U = '/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/'
A2 = Image.open(U + 'dfd86540-image.png').convert('RGB')   # 新版草地＋泥土（已是 48 格）
P = Image.open(U + '15be4747-image.png').convert('RGB')    # 路的補件
t = lambda im, c, r: im.crop((c * T, r * T, c * T + T, r * T + T))
grass = [t(A2, 3, r) for r in range(3)]
nine = {(c, r): t(A2, c, r) for c in range(3) for r in range(3)}
inner = {'NW': t(P, 0, 0), 'NE': t(P, 1, 0), 'SW': t(P, 2, 0), 'SE': t(P, 3, 0)}
narrow = {frozenset('NS'): t(P, 0, 1), frozenset('EW'): t(P, 1, 1), frozenset('SE'): t(P, 2, 1), frozenset('WS'): t(P, 3, 1),
          frozenset('NE'): t(P, 0, 2), frozenset('WN'): t(P, 1, 2), frozenset('N'): t(P, 2, 2), frozenset('NSEW'): t(P, 3, 2)}
# 用旋轉補出缺的方向：死路 4 向、轉角 4 向；T 字路口從十字路口蓋掉一邊
rot = {'N': 'W', 'W': 'S', 'S': 'E', 'E': 'N'}  # 逆時針轉 90 度
for _ in range(3):
    for k, v in list(narrow.items()):
        nk = frozenset(rot[c] for c in k)
        if nk not in narrow: narrow[nk] = v.rotate(90)
    narrow = dict(narrow)
cross = narrow[frozenset('NSEW')]; ew = narrow[frozenset('EW')]; ns = narrow[frozenset('NS')]
def tee(missing):
    o = cross.copy()
    if missing == 'N': o.paste(ew.crop((0, 0, T, 10)), (0, 0))
    if missing == 'S': o.paste(ew.crop((0, 38, T, T)), (0, 38))
    if missing == 'W': o.paste(ns.crop((0, 0, 10, T)), (0, 0))
    if missing == 'E': o.paste(ns.crop((38, 0, T, T)), (38, 0))
    return o
for d in 'NSEW': narrow[frozenset(set('NSEW') - {d})] = tee(d)
MW, MH = 15, 9
path = set()
for x in range(0, 5): path.add((x, 2))
for y in range(2, 7): path.add((4, y))
for x in range(4, 12): path.add((x, 6))
for y in range(0, 9): path.add((9, y)) if y >= 3 else None
for y in range(3, 9): path.add((9, y))
path.discard((9, 8)); path.add((9, 8))
for y in range(3, 7): path.add((11, y))
for x in range(11, 15): path.add((x, 6))
wide = {(x, y) for x in range(0, 2) for y in range(5, 9)} | {(x, y) for x in range(0, 4) for y in range(7, 9)}
wide |= {(x, y) for x in range(10, 15) for y in range(0, 3)}
inb = lambda x, y: 0 <= x < MW and 0 <= y < MH
def isdirt(x, y, s): return (x, y) in s or not inb(x, y) and s is not path and False
random.seed(4)
m = Image.new('RGBA', (MW * T, MH * T))
D = {'N': (0, -1), 'S': (0, 1), 'E': (1, 0), 'W': (-1, 0)}
for y in range(MH):
    for x in range(MW):
        tile = grass[0 if (r := random.random()) < .75 else 1 if r < .88 else 2]
        if (x, y) in wide:
            def w(dx, dy):
                nx, ny = x + dx, y + dy
                return (nx, ny) in wide or not inb(nx, ny)
            cx = 0 if not w(-1, 0) else 2 if not w(1, 0) else 1
            cy = 0 if not w(0, -1) else 2 if not w(0, 1) else 1
            tile = nine[(cx, cy)]
            if (cx, cy) == (1, 1):
                for k, (dx, dy) in {'NW': (-1, -1), 'NE': (1, -1), 'SW': (-1, 1), 'SE': (1, 1)}.items():
                    if not w(dx, dy): tile = inner[k]
        elif (x, y) in path:
            con = frozenset(k for k, (dx, dy) in D.items() if (x + dx, y + dy) in path or not inb(x + dx, y + dy))
            tile = narrow.get(con, narrow[frozenset('NSEW')])
        m.paste(tile, (x * T, y * T))
al = Image.open('/home/user/jrpg/concept/allen-walk-48.png').convert('RGBA')
F = 48
m.alpha_composite(al.crop((0, 2 * F, F, 3 * F)), (6 * T, 6 * T - 10))
m.convert('RGB').resize((MW * T * 2, MH * T * 2), Image.NEAREST).save('pathtest2_x2.png')
