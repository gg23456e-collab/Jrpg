# GPT 第五批提示詞：羊皮紙介面的裝飾＋分頁圖示

紙張本體用程式畫，這批只畫固定大小的裝飾小圖。兩張都用洋紅色背景，我再去背、切開。

## 1. 介面裝飾
**附圖**：`concept/ref/羊皮紙介面.png`（現在的羊皮紙視窗，顏色和破舊程度）、`concept/ref/圖示畫風.png`（像素畫風）

```
Pixel art UI decoration sheet for a fantasy JRPG menu made of old, slightly worn parchment paper (see the attached menu screenshot for the colors), 16-bit SNES style, same pixel art style as the attached icon sheet.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no letters, no labels, no shadows on the background.
Layout: exactly 4 columns x 4 rows = 16 pieces, evenly spaced in a square grid, each piece centered in its own cell with plenty of empty space around it. Each cell is 48x48 art pixels.
Order (left to right, top to bottom):
Row 1: four matching corner caps for a book or map, made of dark brown worn leather with small brass rivets, shaped like a right-angle triangle: top-left corner, top-right corner, bottom-left corner, bottom-right corner. Each about 28x28 art pixels, the outer edges straight so they fit exactly on a rectangle corner.
Row 2: a round dark red wax seal with an embossed eagle wing, about 26 pixels; the same wax seal cracked in half; a hanging red cloth ribbon bookmark with a V-cut end, about 12 pixels wide and 36 pixels tall; the same ribbon bookmark in dark blue.
Row 3: a thin dark brown ink flourish ornament pointing left (for the left side of a title), about 40x10 pixels; the same flourish pointing right; a small centered divider ornament (a short ink line with a tiny diamond in the middle), about 40x8 pixels; a feather quill pen standing in a small black ink pot.
Row 4: a small brass coin-like button with a raised edge (normal); the same button pressed in and darker; a small brass arrow pointing up on a round brass plate; the same arrow pointing down.
Real pixel art: draw at 192x192 art pixels, then enlarge exactly 4x with nearest neighbor, so every art pixel is a crisp 4x4 square.
No anti-aliasing, no blur, no soft gradients, no painterly brush strokes. 1-pixel dark brown outline, limited warm palette (browns, brass, deep red), 2-3 flat shading tones.
```

## 2. 分頁圖示
**附圖**：`concept/ref/圖示畫風.png`

```
Pixel art menu tab icon sheet for a fantasy JRPG, same pixel art style as the attached icon sheet. These icons sit on old yellowed parchment, so use warm, dark, ink-like colors that read well on light beige paper.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no letters, no labels, no shadows on the background.
Layout: exactly 4 columns x 4 rows = 16 icons, evenly spaced in a square grid, each icon centered in its own cell with plenty of empty space around it. Each icon is about 24x24 art pixels, simple and readable at small size.
Order (left to right, top to bottom):
Row 1: a leather coin pouch with a gold coin (buy); an open hand dropping two gold coins (sell); a gold coin with a curved arrow around it (buy back); a hammer resting on an anvil (repair).
Row 2: a broken sword in two pieces with small fragments (salvage); a brown leather backpack (bag); a knight helmet and a sword crossed (equipment); a small person silhouette with a heart (status).
Row 3: an open book with a monster paw print on the page (monster notebook); a glowing star spark (skills); a rolled-up map with a red ribbon (map); a feather quill writing on paper (save).
Row 4: a church with a small cross (church); a bed with a pillow (rest); a pair of gold coins stacked (money); a gear-like brass wheel (settings).
Real pixel art: draw at 128x128 art pixels, then enlarge exactly 4x with nearest neighbor, so every art pixel is a crisp 4x4 square.
No anti-aliasing, no blur, no soft gradients, no painterly brush strokes. 1-pixel dark outline, limited palette, 2-3 flat shading tones.
```
