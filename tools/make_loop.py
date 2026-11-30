# 分析音樂並做成無縫循環：python3 make_loop.py 輸入.mp3 輸出前綴
import sys, subprocess
import numpy as np
src, out = sys.argv[1], sys.argv[2]
sr = 44100
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout
x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy(); mono = x.mean(1)
print('長度 %.1f 秒' % (len(x) / sr))
win = sr // 2
db = np.array([20 * np.log10(np.sqrt((mono[i:i + win] ** 2).mean()) + 1e-9) for i in range(0, len(mono) - win, win)])
print('開頭 3 秒音量', np.round(db[:6], 1)); print('結尾 8 秒音量', np.round(db[-16:], 1)); print('中位數音量 %.1f dB' % np.median(db))
th = 10 ** (-50 / 20); nz = np.where(np.abs(mono) > th)[0]
print('開頭空白 %.2f 秒，結尾空白 %.2f 秒' % (nz[0] / sr, (len(mono) - nz[-1]) / sr))
# 速度
y = mono[::2]; s2 = sr // 2; hop = 512; n = len(y) // hop
e = np.array([np.sum(y[i * hop:(i + 1) * hop] ** 2) for i in range(n)])
on = np.maximum(0, np.diff(np.log(e + 1e-9))); on -= on.mean(); ac = np.correlate(on, on, 'full')[len(on) - 1:]
lags = np.arange(len(ac)) / (s2 / hop)
cand = sorted([(ac[i], 60 / lags[i]) for i in range(1, len(ac)) if 60 / 180 <= lags[i] <= 60 / 60], reverse=True)
print('速度候選', [round(b) for _, b in cand[:4]])
# 和聲特徵（chroma），找跟開頭最像的段落當循環點
N = 4096; H = 2048
fr = (len(y) - N) // H; freqs = np.fft.rfftfreq(N, 1 / s2); v = (freqs > 60) & (freqs < 4000)
pc = (np.round(12 * np.log2(freqs[v] / 440)) % 12).astype(int); wnd = np.hanning(N)
C = np.zeros((fr, 12)); E = np.zeros(fr)
for i in range(fr):
    sp = np.abs(np.fft.rfft(y[i * H:i * H + N] * wnd)) ** 2; C[i] = np.bincount(pc, sp[v], 12); E[i] = sp.sum()
C /= np.linalg.norm(C, axis=1, keepdims=True) + 1e-9
fps = s2 / H; L = int(4 * fps)
tail_end = (nz[-1] / sr) - 3  # 避開收尾
best = max(((C[0:L] * C[j:j + L]).sum(1).mean() - 0.02 * np.abs(np.log(E[j:j + L] + 1e-9) - np.log(E[0:L] + 1e-9)).mean(), j / fps)
           for j in range(int(len(x) / sr * 0.45 * fps), int((tail_end - 4) * fps)))
print('最佳循環點 %.2f 秒（相似度 %.3f）' % (best[1], best[0]))
E0 = int(best[1] * sr); d = int(0.25 * sr); head = x[:d, 0]
E1 = max(range(E0 - int(0.2 * sr), E0 + int(0.2 * sr), 8), key=lambda q: np.dot(x[q:q + d, 0], head) / (np.linalg.norm(x[q:q + d, 0]) * np.linalg.norm(head) + 1e-9))
body = x[:E1].copy(); r = np.linspace(0, 1, d)[:, None]; body[:d] = x[:d] * r + x[E1:E1 + d] * (1 - r)
print('循環版長度 %.1f 秒' % (E1 / sr))
def enc(a, name):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '160k', name], input=a.astype(np.float32).tobytes())
enc(body, out + '-loop.mp3'); enc(np.concatenate([body[-10 * sr:], body[:10 * sr]]), out + '-seam.mp3')
