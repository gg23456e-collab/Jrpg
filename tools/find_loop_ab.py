# 找「前奏 + 中段循環」的循環點：在 A 秒到 B 秒之間循環，A 和 B 的和聲、音量要最像
# 用法：python3 find_loop_ab.py 輸入.mp3 [最短循環秒數]
import sys, subprocess
import numpy as np
src = sys.argv[1]; minlen = float(sys.argv[2]) if len(sys.argv) > 2 else 50
sr = 22050
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout
y = np.frombuffer(raw, np.float32)
N, H = 4096, 1024; fps = sr / H
freqs = np.fft.rfftfreq(N, 1 / sr); v = (freqs > 60) & (freqs < 4000)
pc = (np.round(12 * np.log2(freqs[v] / 440)) % 12).astype(int); w = np.hanning(N)
fr = (len(y) - N) // H
C = np.zeros((fr, 12)); E = np.zeros(fr)
for i in range(fr):
    sp = np.abs(np.fft.rfft(y[i * H:i * H + N] * w)) ** 2; C[i] = np.bincount(pc, sp[v], 12); E[i] = 10 * np.log10(sp.sum() + 1e-12)
C /= np.linalg.norm(C, axis=1, keepdims=True) + 1e-9
L = int(6 * fps)   # 比較 A、B 之後 6 秒
dur = len(y) / sr
best = []
for a in range(int(4 * fps), int((dur - minlen - 10) * fps), 2):
    for b in range(a + int(minlen * fps), int((dur - 10) * fps) - L, 2):
        sim = (C[a:a + L] * C[b:b + L]).sum(1).mean()
        ed = np.abs(E[a:a + L] - E[b:b + L]).mean()
        best.append((sim - ed * 0.02, sim, ed, a / fps, b / fps))
best.sort(reverse=True)
for s, sim, ed, a, b in best[:8]: print(f'A={a:.2f}s B={b:.2f}s 相似度 {sim:.3f} 音量差 {ed:.1f}dB')
