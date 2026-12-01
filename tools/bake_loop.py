# 做成無縫循環的音樂檔：保留 0～B，B 前面一小段跟 A 前面交叉淡化，循環時從 B 跳回 A 就不會有爆音
# 另外輸出一個「接縫試聽」：循環點前 8 秒 + 跳回去後 8 秒
# 用法：python3 bake_loop.py 輸入.mp3 A B 輸出.mp3 試聽.mp3
import sys, subprocess
import numpy as np
src, A, B, out, prev = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]), sys.argv[4], sys.argv[5]
sr = 44100
x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-ac', '2', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, 2).copy()
a, b, X = int(A * sr), int(B * sr), int(0.12 * sr)
y = x[:b].copy()
k = np.linspace(0, 1, X)[:, None]
y[b - X:b] = x[b - X:b] * (1 - k) + x[a - X:a] * k
def enc(arr, path):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '192k', path], input=arr.astype(np.float32).tobytes(), check=True)
enc(y, out)
enc(np.concatenate([y[b - 8 * sr:b], y[a:a + 8 * sr]]), prev)
# 檢查：解碼回來的長度、對齊
z = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', out, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
m = y.mean(1); seg = m[a:a + sr]
best = max(range(-3000, 3001, 1), key=lambda d: np.dot(seg, z[a + d:a + d + sr]))
print(f'原長 {len(y) / sr:.3f}s 解碼後 {len(z) / sr:.3f}s 偏移 {best} 樣本（{best / sr * 1000:.1f}ms）  循環 {A:.4f} → {B:.4f}')
