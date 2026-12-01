# GPT 第十二批：技能盤（星座風格）零件

附圖：`concept/gpt-ui-tabs.png`（對齊像素風格）

## 1. 格子外框（4 種 × 3 狀態）
```
Pixel art UI sheet for a fantasy JRPG skill constellation board, same crisp pixel art style as the attached icon sheet.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text.
Layout: exactly 4 columns x 3 rows = 12 round node frames, evenly spaced, each centered in its own cell with plenty of empty space. The CENTER of every frame must be empty (transparent-looking dark hole) so an icon can be placed inside later.
Columns (size grows left to right): a tiny star node; a medium star node; a skill node (round frame with a small ornate ring); a big ultimate skill node (large round frame with a star-shaped ornate crown around it).
Rows: row 1 = LOCKED (dull dark grey-blue stone, no glow); row 2 = AVAILABLE (thin pale cyan glowing outline, faint); row 3 = LEARNED (bright glowing golden-white star light, soft pixel glow around it).
Pixel size: draw each frame on a tiny pixel grid and scale it up with nearest neighbor so every art pixel is a big 8x8 block: tiny node = 12x12 pixels, medium node = 16x16 pixels, skill node = 28x28 pixels, big node = 40x40 pixels. Keep detail simple, no tiny 1-pixel noise.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```

## 2. 劍士技能圖示（8 個）
```
Pixel art skill icon sheet for a fantasy JRPG, same pixel art style, outline and colors as the attached icon sheet.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no frames around icons.
Layout: exactly 4 columns x 2 rows = 8 icons, evenly spaced, each centered in its own cell with plenty of empty space, all icons the same size.
Row 1: a simple sword slash (basic attack); a heavy downward sword strike with a burst of impact; a warrior shouting and banging a sword on a shield (taunt); a shield with a curved arrow bouncing back (iron wall counter).
Row 2: a sword cleaving straight through an iron bar (steel-breaker slash); three fast wind-trail sword slashes (gale combo); a cracked red heart with a flame behind it (last stand, stronger when wounded); an eye with a sword reflected in it (insight counter).
Pixel size: each icon is drawn on a 20x20 pixel grid and scaled up with nearest neighbor so every art pixel is a big 8x8 block. Bold shapes, 1-pixel dark outline, no tiny noise.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```

## 3. 數值圖示（12 個）
```
Pixel art stat icon sheet for a fantasy JRPG, same pixel art style, outline and colors as the attached icon sheet. Small simple symbols that are readable at very small size.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no frames around icons.
Layout: exactly 4 columns x 3 rows = 12 icons, evenly spaced, each centered in its own cell with plenty of empty space, all icons the same size.
Row 1: a red heart (HP); a blue mana crystal drop (MP); a short sword (physical attack); a magic staff with a glowing orb (magic attack).
Row 2: a round wooden shield (physical defense); a shield with a glowing blue rune (magic defense); a winged boot (speed); a target with a star hitting the center (critical rate).
Row 3: an exploding orange star burst (critical damage); a steel armor plate (damage reduction); a purple swirling magic aura (magic affinity); a small white feather dodging an arrow (evasion).
Pixel size: each icon is drawn on a 16x16 pixel grid and scaled up with nearest neighbor so every art pixel is a big 8x8 block. Very simple bold shapes, 1-pixel dark outline.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```

## 4. 職業徽章（10 個基礎職）
```
Pixel art emblem sheet for a fantasy JRPG, same pixel art style, outline and colors as the attached icon sheet. Each emblem is a round golden medallion with a symbol in the middle.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text.
Layout: exactly 5 columns x 2 rows = 10 emblems, evenly spaced, each centered in its own cell with plenty of empty space, all emblems the same size.
Row 1: two crossed swords (swordsman); a spear behind a tower shield (lancer); a wizard staff with a star (mage); a holy sun symbol (priest); a dagger and a black mask (thief).
Row 2: a bow with an arrow (archer); a lute (bard); a bubbling round flask (alchemist); a glowing summoning circle (summoner); an open book with a quill (scholar).
Pixel size: each emblem is drawn on a 32x32 pixel grid and scaled up with nearest neighbor so every art pixel is a big 8x8 block. Bold shapes, 1-pixel dark outline.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```
