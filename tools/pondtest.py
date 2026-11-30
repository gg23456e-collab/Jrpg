from PIL import Image
import random
T = 48
A = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/e9ce0008-image.png').convert('RGB')
B = Image.open('/root/.claude/uploads/21d57914-aed1-5a64-91f0-a65d2164fb7a/60c9fb87-image.png').convert('RGB')
def cut(img, x0, y0, x1, y1): return img.crop((round(x0), round(y0), round(x1), round(y1))).resize((T, T), Image.BOX)
aw, ah = A.width / 5, A.height / 3
grass = [cut(A, 3 * aw + 5, r * ah + 5, 4 * aw - 5, (r + 1) * ah - 5) for r in range(3)]
bw = 985 / 3; rows = [0, 325, 645, 971]
pond = {(c, r): cut(B, c * bw, rows[r], (c + 1) * bw, rows[r + 1]) for c in range(3) for r in range(3)}
lily = cut(B, 990, 330, 1290, 640)
sparkle = cut(B, 990, 650, 1290, 900)
MW, MH = 15, 9; random.seed(5)
m = Image.new('RGBA', (MW * T, MH * T))
x0, y0, x1, y1 = 3, 1, 10, 6
for y in range(MH):
    for x in range(MW):
        if x0 <= x <= x1 and y0 <= y <= y1:
            cx = 0 if x == x0 else 2 if x == x1 else 1; cy = 0 if y == y0 else 2 if y == y1 else 1
            t = pond[(cx, cy)]
            if (cx, cy) == (1, 1): t = random.choice([pond[(1, 1)]] * 5 + [lily])
        else:
            rr = random.random(); t = grass[0 if rr < .75 else 1 if rr < .88 else 2]
        m.paste(t, (x * T, y * T))
al = Image.open('/home/user/jrpg/concept/allen-walk-48.png').convert('RGBA')
m.alpha_composite(al.crop((T, 0, 2 * T, T)), (6 * T, 7 * T - 8))
m.alpha_composite(al.crop((0, T, T, 2 * T)), (12 * T, 3 * T - 8))
m.convert('RGB').resize((MW * T * 2, MH * T * 2), Image.NEAREST).save('pondtest2_x2.png')

# ---- 修正：水面換成可無縫重複的同一塊材質 ----
import numpy as np
def erode(m, n):
    for _ in range(n):
        p = np.pad(m, 1, constant_values=True)
        m = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return m
c = np.asarray(pond[(1, 1)]).astype(float)
sh = np.roll(np.roll(c, T // 2, 0), T // 2, 1)
yy, xx = np.mgrid[0:T, 0:T]
d = np.minimum(np.minimum(xx, T - 1 - xx), np.minimum(yy, T - 1 - yy)) / (T / 2)
w = np.clip((d - 0.15) / 0.5, 0, 1)[..., None]
Wt = (w * c + (1 - w) * sh).astype(np.uint8)
def fix(tile, keep_mask=None):
    a = np.asarray(tile).astype(int)
    m = (a[..., 0] < 75) & (a[..., 2] > 130)
    m = erode(m, 2)
    if keep_mask is not None: m &= ~keep_mask
    o = a.copy(); o[m] = Wt[m]; return Image.fromarray(o.astype(np.uint8))
la = np.asarray(lily).astype(int)
lily_mask = ~((la[..., 0] < 75) & (la[..., 2] > 130))
pond2 = {k: fix(v) for k, v in pond.items()}
lily2 = fix(lily, lily_mask)
random.seed(5)
m = Image.new('RGBA', (MW * T, MH * T))
for y in range(MH):
    for x in range(MW):
        if x0 <= x <= x1 and y0 <= y <= y1:
            cx = 0 if x == x0 else 2 if x == x1 else 1; cy = 0 if y == y0 else 2 if y == y1 else 1
            t = pond2[(cx, cy)]
            if (cx, cy) == (1, 1): t = random.choice([pond2[(1, 1)]] * 5 + [lily2])
        else:
            rr = random.random(); t = grass[0 if rr < .75 else 1 if rr < .88 else 2]
        m.paste(t, (x * T, y * T))
m.alpha_composite(al.crop((T, 0, 2 * T, T)), (6 * T, 7 * T - 8))
m.alpha_composite(al.crop((0, T, T, 2 * T)), (12 * T, 3 * T - 8))
m.convert('RGB').resize((MW * T * 2, MH * T * 2), Image.NEAREST).save('pondtest2_fixed_x2.png')
