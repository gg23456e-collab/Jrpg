# GPT 第十九批：新村民家裡的專用家具

附圖：`concept/gpt-furniture-c.png`（對齊風格、角度、大小）

遊戲裡的大小參考：椅子約 28×38 像素、床約 49×68、角色約 40 高。
每個東西都畫成「一個遊戲像素 = 8×8 的大方塊」，清圖時用固定比例 8 縮回去。

```
Pixel art indoor furniture sheet for a top-down fantasy JRPG, exactly the same pixel art style, colors, outline and viewing angle as the attached furniture sheet (looking down from above at a slight angle, warm orange wood).
Every object is drawn on its own small pixel grid and scaled up with nearest neighbor so every art pixel is a big 8x8 block. Bold shapes, 1-pixel dark outline, no tiny 1-pixel noise.
Sizes are given as the pixel grid of each object (width x height). For comparison, the chair in the attached sheet is about 28x38 and the bed is about 49x68 — keep the same scale.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no shadows on the background.
Layout: exactly 4 columns x 4 rows = 16 objects, evenly spaced, each centered in its own cell with plenty of empty space around it.
Row 1 (weaver's house): a wooden floor loom with half-woven blue cloth on it (60x56); a wooden spinning wheel with a little wool (40x44); a wicker basket full of blue and white yarn balls (24x20, clearly small); a wooden drying rack with dyed cloth strips hanging, mostly blue, one red (60x48).
Row 2 (carpenter's workshop): a heavy carpenter's workbench with a vise, a hand plane and curly wood shavings on top (72x44); a half-finished wooden rocking chair with no backrest yet (36x40); a wooden wall board with saws, hammers and chisels hanging on pegs (48x40); a few long wooden planks leaning together upright (36x52).
Row 3 (hunter's cabin): an animal hide stretched on a square wooden frame (48x52); a small worn rug with an empty wooden dog bowl on it, the bowl's rim chewed (32x20, clearly small); a wooden rack with drying strips of meat (44x40); a bundle of arrows in a barrel with a few loose feathers on the floor (24x32).
Row 4 (shepherd's farmhouse): a soft pile of white sheep fleece (44x28); a metal milk can with a ladle (20x30, clearly small); a small wooden toy sword and toy shield leaning together, child-sized (24x28, clearly small); a wooden stool with a brass sheep bell on it (24x30).
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

---

# 第十九批之二：鐵匠的徒弟「米洛」

## 1. 走路圖
附圖：`assets/chars/allen-walk.png`（艾倫的走路圖，對齊大小和格式）＋ `assets/chars/smith-walk.png`（師傅葛倫，對齊圍裙和配色）

```
Pixel art walking sprite sheet for a fantasy JRPG, same art style, same size and same pixel grid as the attached hero walking sheet (the first image). He is the apprentice of the blacksmith in the second image, so use a similar leather apron and similar work clothes colors.
Character: a skinny 16-year-old blacksmith apprentice boy, short messy dark brown hair, a nervous but earnest face, soot smudges on his cheeks and nose, a plain cream shirt with the sleeves rolled up to the elbows, a brown leather apron that is clearly too big for him (it hangs down to his shins), dark brown pants, small brown boots, thin arms. About 36 pixels tall, a little shorter than the hero.
Layout: 4 rows x 3 columns, every cell exactly 48x48 art pixels, solid flat magenta background (#FF00FF), no shadows, no text, no grid lines.
Row 1: walking toward the camera (facing down)
Row 2: walking facing left
Row 3: walking facing right
Row 4: walking away from the camera (facing up, showing the back)
Each row has 3 frames: left foot forward, standing, right foot forward.
Every frame must be exactly the same size, with the character in the same position, and the character must look identical in every frame.
Pixel size: scaled up with nearest neighbor so every art pixel is a big 8x8 block. Bold shapes, 1-pixel dark outline, no tiny 1-pixel noise.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

## 2. 頭像（走路圖畫好再畫）
附圖：`concept/gpt-portraits-npc-2.png`（新村民的頭像，對齊畫風）＋ 第 1 段畫好的米洛走路圖（決定長相）

```
Pixel art character portrait for a fantasy JRPG, 16-bit SNES style, exactly the same pixel art style as the attached portrait sheet (the first image), a bust portrait (head and shoulders) of the boy in the attached walking sprite sheet (the second image), keeping his hair, soot smudges, shirt and oversized leather apron exactly the same.
Expression: nervous but trying hard, a shy slightly crooked smile, eyebrows a little worried.
Solid flat magenta background (#FF00FF) around the portrait, no grid lines, no text.
Layout: exactly 1 portrait in the center. The portrait is 64x64 art pixels on a plain dark navy square background, the head is large (about half of the height), body cut off at the chest. He faces slightly to the RIGHT (three-quarter view), eyes clearly visible.
Pixel size: scaled up with nearest neighbor so every art pixel is a big 8x8 block. Bold shapes, 1-pixel dark outline, no tiny 1-pixel noise.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```
