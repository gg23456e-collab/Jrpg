# GPT 第四批提示詞：古代遺跡的怪物＋新道具圖示

遺跡史萊姆是史萊姆換色，不用畫。

## 1. 遺跡怪物（骷髏兵、大蝙蝠、石像鬼、幽靈）
**附圖**：`concept/gpt-monsters-1.png`（之前的怪物，畫風和大小）、`concept/ref/艾倫-戰鬥圖.png`（主角的大小）

```
Pixel art battle sprite sheet for a side-view turn-based JRPG, 16-bit SNES style, same style and same size as the attached monster sheet.
Solid flat magenta background (#FF00FF), no shadows on the background, no text, no grid lines.

Layout: 4 rows x 5 columns. Every cell is exactly 64x64 art pixels. One monster per row, all facing RIGHT.
Columns: 1 idle, 2 idle (slight bob), 3 attack, 4 hurt, 5 special pose (described per row).
Row 1: a skeleton soldier with a rusty sword and a broken round shield, about 40 pixels tall (a little shorter than the hero). Column 5: holding the shield up in front to block.
Row 2: a big dark purple cave bat with red eyes and white fangs, wings spread, flying, about 44 pixels wide. Column 5: biting forward with a few red drops (drinking blood).
Row 3: a grey stone gargoyle with horns, bat wings and claws, about 44 pixels tall. Column 5: crouched still with wings folded around its body, looking like a lifeless stone statue.
Row 4: a pale blue-white floating ghost in a ragged hooded cloak, no legs, sad hollow eyes, about 40 pixels tall. Column 5: half faded, almost invisible.
Feet (or the lowest point) on the same ground line near the bottom of each cell; flying monsters float a little above it.

Real pixel art: draw at 320x256 art pixels, then enlarge exactly 4x with nearest neighbor,
so every art pixel is a crisp 4x4 square. No anti-aliasing, no blur, no soft gradients, no painterly brush strokes.
1-pixel dark outline, limited palette (about 16 colors per monster), clear shading in 2-3 flat tones.
```

## 2. 頭目：遺跡守衛
**附圖**：同上

```
Pixel art battle sprite sheet for a side-view turn-based JRPG, 16-bit SNES style, same style as the attached monster sheet.
Solid flat magenta background (#FF00FF), no shadows on the background, no text, no grid lines.

Boss monster: the Ruin Guardian, a huge ancient knight made of cracked grey stone, with faint glowing blue runes in the cracks, a big stone sword and a stone shield. About 2 times taller than the hero. Facing RIGHT.
Layout: 2 rows. Row 1 has 5 cells, every cell exactly 128x128 art pixels:
1 idle, 2 idle (slight movement), 3 sword raised high above the head with the runes glowing brighter (charging), 4 big horizontal sword swing, 5 hurt.
Row 2 has 2 cells of 128x128 art pixels: a floating glowing blue crystal about 24 pixels tall; the same crystal cracked and dim.
Feet on the same ground line near the bottom of each cell.

Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no soft gradients, no painterly brush strokes.
1-pixel dark outline, limited palette, clear shading in 2-3 flat tones.
```

## 3. 圖示 E：遺跡的素材
**附圖**：`concept/ref/圖示畫風.png`

```
Pixel art item icon sheet for a fantasy JRPG inventory, same pixel art style as the attached icon sheet.
Layout: exactly 4 columns x 4 rows = 16 icons, evenly spaced in a square grid, each icon centered in its own cell with plenty of empty space around it.
Each icon is about 32x32 art pixels, clear dark outline, readable at small size, viewed from the front or slightly from above.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no labels, no shadows on the background.
Order (left to right, top to bottom):
Row 1: an old yellowed human bone; a small blue ghostly flame floating; a dark purple leathery bat wing; a small curved white bat fang.
Row 2: a glowing deep red blood crystal; a blob of glowing blue translucent jelly; a glowing blue round magic core; a chunk of grey carved stone from a statue.
Row 3: a small pile of grey stone powder; a stone eye with a glowing yellow pupil; a piece of pale white see-through gauze cloth; a small glass vial of shimmering pale blue mist drops.
Row 4: a dark violet crystal with a faint swirl inside; a big glowing blue stone heart with rune lines; a sharp shard of glowing blue crystal; a small brown leather pouch (spare).
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

## 4. 圖示 F：遺跡的戰利品、古代騎士裝備
**附圖**：`concept/ref/圖示畫風.png`

```
Pixel art item icon sheet for a fantasy JRPG inventory, same pixel art style as the attached icon sheet.
Layout: exactly 4 columns x 3 rows = 12 icons, evenly spaced in a grid, each icon centered in its own cell with plenty of empty space around it.
Each icon is about 32x32 art pixels, clear dark outline, readable at small size. Weapons are drawn diagonally (handle at bottom-left, tip at top-right).
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no labels, no shadows on the background.
Order (left to right, top to bottom):
Row 1: a faded old bronze badge showing a bird on a shield; a small flat stone tablet with carved ancient letters; a plain old gold ring with no gem; a folded yellowed letter with a broken red wax seal.
Row 2: a small wooden toy horse; a large ornate silver-and-blue knight commander's badge with a bird on a shield; an ancient knight's longsword with a blue gem in the hilt; an ancient knight's tall shield, silver with a blue bird emblem.
Row 3: an ancient knight's silver helmet with a blue plume; a small round bottle of blue mana potion with a cork; a small bottle of clear holy water with a gold cross on it; a rolled parchment scroll tied with a white ribbon and a small house seal.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

圖示 F 的最後 3 個（MP 藥水、聖水、回城卷軸）是預留給之後的道具。
