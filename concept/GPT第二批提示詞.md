# GPT 第二批提示詞（一張圖一段，整段複製貼上就好）

## 道具圖示（三張，每張 4×4 = 16 個）

每張都附**一張遊戲畫面截圖**（村子的畫面就好），讓畫風一致。
排列順序很重要，我會照順序切開，對應到遊戲裡的道具。

### 圖示 A：素材

```
Pixel art item icon sheet for a fantasy JRPG inventory, same pixel art style and color palette as the attached game screenshot.
Layout: exactly 4 columns x 4 rows = 16 icons, evenly spaced in a square grid, each icon centered in its own cell with plenty of empty space around it.
Each icon is about 32x32 art pixels, clear dark outline, readable at small size, viewed from the front or slightly from above.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no labels, no shadows on the background.
Order (left to right, top to bottom):
Row 1: a blob of green translucent slime jelly; a single clear blue water droplet; a few small grey rock chunks; a glowing green orb-shaped slime core.
Row 2: a rough jagged scrap of dark iron; a torn dirty brown cloth rag; a white animal bone; a small crude goblin amulet made of a red bead on a leather string.
Row 3: a folded grey wolf pelt; a single curved white wolf fang; a set of three dark curved wolf claws; a raw chunk of red meat with a bone.
Row 4: a twisted ivory horn crackling with tiny yellow sparks; a glowing amber wolf eye; a shiny lump of silver ore; a glowing orange-red fire crystal.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

### 圖示 B：道具、卷軸、戰利品

```
Pixel art item icon sheet for a fantasy JRPG inventory, same pixel art style and color palette as the attached game screenshot.
Layout: exactly 4 columns x 4 rows = 16 icons, evenly spaced in a square grid, each icon centered in its own cell with plenty of empty space around it.
Each icon is about 32x32 art pixels, clear dark outline, readable at small size.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no labels, no shadows on the background.
Order (left to right, top to bottom):
Row 1: a bundle of green healing herbs; a small round glass bottle of red healing potion with a cork; an orange carrot with green leaves; a wooden bowl of hot meat stew with steam.
Row 2: a wooden mug of golden apple juice; a rolled parchment scroll tied with a green ribbon and a small green cross seal; a rolled parchment scroll tied with a red ribbon and a small flame seal; a rolled parchment scroll tied with a yellow ribbon and a small lightning seal.
Row 3: an old rusty brown coin; a small shiny blue glass marble; a smooth round pretty pebble; a simple silver ring.
Row 4: an ancient gold coin with a king's face; a long colorful feather; a cracked purple gemstone; a pointy green goblin ear.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

### 圖示 C：裝備

```
Pixel art item icon sheet for a fantasy JRPG inventory, same pixel art style and color palette as the attached game screenshot.
Layout: exactly 4 columns x 4 rows = 16 icons, evenly spaced in a square grid, each icon centered in its own cell with plenty of empty space around it.
Each icon is about 32x32 art pixels, clear dark outline, readable at small size. Weapons are drawn diagonally (handle at bottom-left, tip at top-right).
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no labels, no shadows on the background.
Order (left to right, top to bottom):
Row 1: a rough wooden club; a short sword with a simple brown grip; a longer iron sword with a cross guard; a small dagger with a curved blade.
Row 2: a wooden mage staff with a small blue gem on top; a small round wooden buckler shield with an iron rim; a brown leather cap; a brown leather chest armor.
Row 3: a blue cloth mage robe; a pair of brown leather boots; a four-leaf-clover lucky charm on a string; a brown leather travel backpack.
Row 4: a big brown leather travel backpack with a bedroll on top; an iron kite shield; an iron chainmail shirt; a purple pointed wizard hat.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

## 隊友戰鬥圖

每段附 **兩張圖**：
1. 他自己的**走路圖**（`assets/chars/guard-walk.png` 或 `smith-walk.png`）→ 決定長相
2. **艾倫的戰鬥圖**（`assets/chars/allen-battle.png`）→ 決定大小和格式

### 洛克（衛兵，槍兵）：戰鬥圖

```
Draw the guard character from the attached walking sprite sheet (the first image) as a battle sprite sheet.
Pixel art battle sprite sheet for a side-view turn-based JRPG, same art style, same size and same pixel grid as the attached hero battle sheet (the second image).
The character must look exactly like in the walking sheet: a young man with short dark brown hair, a round silver iron helmet with a nose guard, a red tunic with a brown leather belt over a white undershirt, grey shoulder guards, brown boots, holding a long wooden spear with an iron spearhead.
The character faces LEFT in every frame (toward enemies on the left side of the screen).
Layout: 3 rows x 4 columns, every cell exactly 64x64 art pixels, the character's feet at the same height in every frame, solid flat magenta background (#FF00FF), no shadows, no text.
Row 1: Idle (4 frames): standing ready, the spear held diagonally, breathing slightly.
Row 2: Attack (4 frames): pull the spear back, step forward, thrust the spear straight to the left, a white streak at the spear tip.
Row 3 (4 frames): Hurt (recoiling backward), Guard (holding the spear across his body, bracing), Victory (spear raised high), Dying (kneeling on one knee, leaning on the spear).
The character must look identical in every frame: same face, same helmet, same colors, same size (about 40 pixels tall, like the hero).
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

### 葛倫（矮人鐵匠）：戰鬥圖

```
Draw the dwarf blacksmith from the attached walking sprite sheet (the first image) as a battle sprite sheet.
Pixel art battle sprite sheet for a side-view turn-based JRPG, same art style, same size and same pixel grid as the attached hero battle sheet (the second image).
The character must look exactly like in the walking sheet: a short, stout bald dwarf with a big bushy grey beard, a red shirt with rolled-up sleeves, a brown leather apron, brown boots, holding a heavy iron forging hammer.
The character faces LEFT in every frame (toward enemies on the left side of the screen).
Layout: 3 rows x 4 columns, every cell exactly 64x64 art pixels, the character's feet at the same height in every frame, solid flat magenta background (#FF00FF), no shadows, no text.
Row 1: Idle (4 frames): resting the hammer on his shoulder, beard moving slightly.
Row 2: Attack (4 frames): lift the hammer high over his head, swing it down hard to the left, sparks fly on impact.
Row 3 (4 frames): Hurt (recoiling backward), Guard (holding the hammer handle in front of him with both hands), Victory (raising the hammer and laughing), Dying (kneeling on one knee, leaning on the hammer).
The character must look identical in every frame: same face, same beard, same colors, same size (short and stout, about 34 pixels tall, shorter than the hero).
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```
