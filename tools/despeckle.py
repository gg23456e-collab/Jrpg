# 刪掉每格裡面太小、跟主體分開的雜點
import sys
import numpy as np
from PIL import Image
p, F, minsize = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
im = np.asarray(Image.open(p).convert('RGBA')).copy()
H, W = im.shape[:2]
for fy in range(0, H, F):
    for fx in range(0, W, F):
        a = im[fy:fy + F, fx:fx + F, 3] > 0; seen = np.zeros_like(a)
        for y in range(F):
            for x in range(F):
                if a[y, x] and not seen[y, x]:
                    st = [(y, x)]; comp = []; seen[y, x] = True
                    while st:
                        cy, cx = st.pop(); comp.append((cy, cx))
                        for dy in (-1, 0, 1):
                            for dx in (-1, 0, 1):
                                ny, nx = cy + dy, cx + dx
                                if 0 <= ny < F and 0 <= nx < F and a[ny, nx] and not seen[ny, nx]:
                                    seen[ny, nx] = True; st.append((ny, nx))
                    if len(comp) < minsize:
                        for cy, cx in comp: im[fy + cy, fx + cx] = 0
Image.fromarray(im).save(p)
