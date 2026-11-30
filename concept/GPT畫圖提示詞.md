# 給 GPT 畫圖的提示詞

目的：讓 GPT 畫跟 Claude 程式畫的範例**同樣的內容**，方便比較。
每段提示詞直接整段複製貼上即可。建議先試 1 和 3，最能看出差別。

---

## 1. 角色表（最重要，最能看出能不能用在遊戲裡）

```
Pixel art sprite sheet for a 2D top-down fantasy JRPG, 32x32 pixel characters, chibi proportions (big head, small body), clean 1-pixel dark outline, limited color palette, flat shading, no anti-aliasing, solid plain background.

Show 5 characters in a row, each in two poses: facing the camera (front view) and facing left (side view):
1. Human warrior, young man with black spiky hair, blue tunic with steel shoulder armor, sword and round shield
2. Elf mage, girl with long pale-green hair and pointed ears, purple robe with gold trim, purple pointed wizard hat, wooden staff with a glowing blue orb
3. Dwarf priest, short and stout, big orange-red beard, white robe with gold trim, golden holy staff with a cross
4. Beastkin rogue, cat-eared girl with orange hair and a cat tail, dark green hooded outfit with a scarf over her mouth, dagger
5. Demon archer, pale lavender skin, small dark horns, long white hair, red eyes, dark red clothes, longbow

Every character must be the same size and drawn on the same 32x32 pixel grid.
```

## 2. 村莊地圖（白天）

```
Pixel art screenshot of a top-down 2D fantasy JRPG village, 32x32 pixel tiles, 16-bit SNES era style, bright warm daylight, clean outlines, limited palette.
A crossroads of dirt paths through grass. Top-left: a tavern with a red tiled roof, cream plaster walls, timber beams, and a hanging sign with a beer mug. Top-right: a blacksmith house with a blue-gray roof and an anvil outside. A small pond at the top right. A stone well with a little red roof, a merchant's covered wagon, street lamps, a wooden fence, round trees with red fruit, flowers in the grass.
Small chibi characters: a black-haired young swordsman talking to a short dwarf blacksmith, an elf woman in a long dress, a guard with a spear and helmet.
At the bottom, a classic JRPG dialogue window (dark navy with a light border) with a face portrait of the dwarf on the left.
```

## 3. 戰鬥畫面（側面視角）

```
Pixel art screenshot of a side-view turn-based JRPG battle, 16-bit SNES style like classic Final Fantasy, bright meadow background with a forest line, distant blue mountains, and a dirt clearing.
Enemies on the left facing right: a gray horned wolf, a green goblin with a wooden club, a green slime, and a blue water slime.
The hero party of 4 on the right facing left, standing in a diagonal line: a black-haired human warrior with sword and shield, a cat-eared beastkin rogue with a dagger, an elf mage girl with a purple wizard hat and staff, and a stout dwarf priest with a red beard and white robe.
A big yellow damage number "184" pops up above the goblin.
At the bottom, classic JRPG menu windows (dark navy with light borders): a command menu on the left, and a party status window on the right showing names, HP bars, and MP bars.
```

## 4. 臉部頭像（加分項）

```
Pixel art character portrait for a fantasy JRPG dialogue box, 64x64 pixels, bust shot facing slightly to the side, clean outlines, limited palette, plain dark navy background.
A gruff old dwarf blacksmith with a big gray beard, bushy eyebrows, a leather apron, and soot on his cheek, with a friendly half smile.
```

---

## 比較時看這幾點

1. **同一個角色畫兩次，長得一不一樣？** 遊戲裡同一個人要有很多張圖：走路、攻擊、受傷、不同方向。
2. **格子對不對得齊？** 放大看，像素是不是方方正正的，還是有模糊或歪斜的像素。
3. **尺寸一不一致？** 每個角色是不是都在一樣大的格子裡。
4. **好不好看、是不是你要的感覺。**

GPT 畫的圖就算 1 到 3 點不完美也沒關係，Claude 可以幫忙縮小、對齊格子、統一顏色。
最差的情況，GPT 的圖也很適合拿來當**頭像**和**概念設計**，再由 Claude 照著畫成遊戲用的小圖。

## 怪物戰鬥圖（v2，指定像素大小）

```
Pixel art battle sprite sheet for a side-view turn-based JRPG, 16-bit SNES style, same style as the hero sprite sheet.
Solid flat magenta background (#FF00FF), no shadows on the background, no text, no grid lines.

Layout: 3 rows × 4 columns. Every cell is exactly 64×64 art pixels. One monster per row, all facing RIGHT.
Columns: 1 idle, 2 idle (slight bob), 3 attack, 4 hurt.
Row 1: green slime, about 28 pixels wide and 20 pixels tall.
Row 2: goblin with a wooden club, about 36 pixels tall (a bit shorter than the hero).
Row 3: grey horned wolf, about 48 pixels wide and 36 pixels tall.
Feet on the same ground line near the bottom of each cell.

Real pixel art: draw at 256×192 art pixels, then enlarge exactly 6× with nearest neighbor,
so every art pixel is a crisp 6×6 square. No anti-aliasing, no blur, no soft gradients, no painterly brush strokes.
1-pixel dark outline, limited palette (about 16 colors per monster), clear shading in 2–3 flat tones.
Small details must still read clearly: yellow eyes, white fangs, red open mouth on attack.
```

## 隊友：走路圖（每人一張，記得附上艾倫的走路圖當參考）

```
Pixel art walking sprite sheet for a fantasy JRPG, same art style, same size and same pixel grid as the attached hero walking sheet.
Character: <角色描述>
Layout: 4 rows x 3 columns, solid flat magenta background (#FF00FF), no shadows, no text, no grid lines.
Row 1: walking toward the camera (facing down)
Row 2: walking facing left
Row 3: walking facing right
Row 4: walking away from the camera (facing up, showing the back)
Each row has 3 frames: left foot forward, standing, right foot forward.
Every frame must be exactly the same size, with the character in the same position, and the character must look identical in every frame.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

## 隊友：戰鬥圖（每人一張，記得附上艾倫的戰鬥圖當參考）

```
Pixel art battle sprite sheet for a side-view turn-based JRPG, same art style, same size and same pixel grid as the attached hero battle sheet.
The character faces LEFT in every frame (toward enemies on the left side of the screen).
Layout: 3 rows x 4 columns, every cell exactly 64x64 art pixels, the character's feet at the same height in every frame, solid flat magenta background (#FF00FF), no shadows, no text.
Character: <角色描述>
Row 1: Idle (4 frames): <待機>
Row 2: Attack (4 frames): <攻擊>
Row 3 (4 frames): Hurt (recoiling backward), Guard (<防禦>), Victory (<勝利>), Dying (kneeling on one knee, exhausted).
The character must look identical in every frame: same face, same hair, same colors, same size (about 40 pixels tall, like the hero).
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```
