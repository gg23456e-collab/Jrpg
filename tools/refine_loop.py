# 把循環點對準到「拍子」：在 B 附近 ±0.3 秒找跟 A 之後的波形最像的位置
# 用法：python3 refine_loop.py 輸入.mp3 A B
import sys, subprocess
import numpy as np
src, A, B = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
sr = 22050
y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
hop = 128
def env(s, n):  # 起音強度（能量的上升）
    seg = y[int(s * sr):int(s * sr) + n * hop]
    e = np.log(np.array([np.sum(seg[i * hop:(i + 1) * hop] ** 2) for i in range(n)]) + 1e-9)
    return np.maximum(0, np.diff(e))
n = int(4 * sr / hop)
ea = env(A, n); best = []
for d in np.arange(-0.3, 0.3, hop / sr):
    eb = env(B + d, n)
    c = np.dot(ea - ea.mean(), eb - eb.mean()) / (np.linalg.norm(ea - ea.mean()) * np.linalg.norm(eb - eb.mean()) + 1e-9)
    best.append((c, B + d))
best.sort(reverse=True)
c, b = best[0]
# 再用原始波形微調（±5ms）
w = int(0.5 * sr); a0 = int(A * sr)
sc = []
for k in range(-110, 111):
    b0 = int(b * sr) + k; sc.append((np.dot(y[a0:a0 + w], y[b0:b0 + w]) / (np.linalg.norm(y[a0:a0 + w]) * np.linalg.norm(y[b0:b0 + w]) + 1e-9), b0 / sr))
sc.sort(reverse=True)
print(f'起音相關 {c:.3f}  B={b:.4f}  →  波形相關 {sc[0][0]:.3f}  B={sc[0][1]:.4f}')
