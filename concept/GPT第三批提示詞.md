# GPT 第三批提示詞：地下城「古代遺跡」＋狀態圖示

這些都跟還沒討論的「怪物技能、種族、技能樹」無關，可以先畫。
地下城的**怪物**等討論完怪物技能再畫。

## 1. 地下城地磚
**附圖**：`concept/ref/地磚格式-草地.png`（格式）、`concept/ref/遊戲畫面.png`（畫風）

```
Pixel art top-down tileset for the floor of an ancient stone ruin dungeon in a fantasy JRPG, same pixel art style, same tile size and same layout as the attached grass-and-dirt tileset (the first image), same art style as the attached game screenshot (the second image).
Layout: exactly 5 columns x 3 rows of square tiles, no gaps, no grid lines, no text.
The left 3x3 block is one continuous area: a floor of worn grey-blue stone slabs in the middle, surrounded on all four sides by a dark rough rock wall top (almost black, dark blue-grey), with the rounded corners like the attached example. The edges between the floor and the dark wall must be clean and continuous.
Column 4 (3 tiles, top to bottom): plain stone slab floor; the same floor with small cracks; the same floor with a little green moss.
Column 5 (3 tiles, top to bottom): the FRONT face of a stone brick wall seen from the front (full tile, horizontal brick rows, dark at the top, lit at the bottom); the same wall face with a burning torch in an iron holder; the same wall face with ancient carved runes glowing faintly blue.
Every floor tile must tile seamlessly with the others.
Dim, slightly cool lighting, but still readable. Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```

## 2. 地下城物件
**附圖**：`concept/ref/物件畫風.png`（畫風）

```
Pixel art object sheet for an ancient stone ruin dungeon in a top-down fantasy JRPG, same pixel art style as the attached image, seen from a slightly top-down front view.
Layout: exactly 4 columns x 4 rows = 16 objects, evenly spaced, each centered in its own cell with plenty of empty space around it.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no shadows on the background.
Order (left to right, top to bottom):
Row 1: a closed wooden treasure chest with iron bands; the same chest opened and empty; a tall stone pillar; a broken stone pillar.
Row 2: stone stairs going down into darkness (a dark opening in the floor); stone stairs going up; a pile of rubble and broken stones; an old skeleton sitting against nothing.
Row 3: a clay pot; a group of three clay pots; a floor spike trap with the spikes hidden; the same spike trap with sharp iron spikes up.
Row 4: a standing iron brazier with fire; a big heavy wooden double door with iron studs in a stone frame; a small stone altar with a glowing blue crystal; a cracked stone statue of an ancient knight.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```

## 3. 地下城戰鬥背景（兩張，各畫一次）
**附圖**：`concept/ref/戰鬥背景格式-草原.png`（構圖、地面的位置）

### 3-1 遺跡入口

```
Pixel art battle background for a side-view turn-based fantasy JRPG, same pixel art style, same composition and same camera angle as the attached battle background.
Scene: the entrance hall of an ancient stone ruin. In the back: huge broken stone columns, cracked walls with faded carvings, vines hanging down, a few beams of daylight falling from holes in the ceiling.
The lower half is a wide, flat, empty floor of large worn stone slabs where the characters will stand, starting at the same height as the ground in the attached image. Nothing standing on the floor in the middle.
Wide landscape image, 1536x1024, no characters, no monsters, no text, no UI.
Real pixel art: crisp square pixels, no blur.
```

### 3-2 遺跡深處

```
Pixel art battle background for a side-view turn-based fantasy JRPG, same pixel art style, same composition and same camera angle as the attached battle background.
Scene: a deep chamber inside an ancient stone ruin, dark and mysterious. In the back: stone walls with glowing blue runes, burning torches in iron holders, an ancient stone archway, glowing crystals growing from the cracks.
The lower half is a wide, flat, empty floor of dark stone slabs where the characters will stand, starting at the same height as the ground in the attached image. Nothing standing on the floor in the middle.
Dark, cool, blue-tinted lighting with warm torch light, but the floor must stay readable.
Wide landscape image, 1536x1024, no characters, no monsters, no text, no UI.
Real pixel art: crisp square pixels, no blur.
```

## 4. 狀態圖示（戰鬥裡顯示中毒、麻痺、增益這些）
**附圖**：`concept/ref/圖示畫風.png`（畫風）

```
Pixel art status effect icon sheet for a fantasy JRPG battle, same pixel art style as the attached icon sheet.
Layout: exactly 4 columns x 4 rows = 16 icons, evenly spaced, each centered in its own cell with plenty of empty space around it.
Each icon is about 24x24 art pixels, simple and bold, readable at very small size, clear dark outline.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no letters, no numbers.
Order (left to right, top to bottom):
Row 1: poison (a purple skull drop); paralysis (a yellow zigzag lightning spark); sleep (a blue crescent moon with small "z" shapes made of pixels); burn (an orange flame).
Row 2: slow (a blue snail shell); confusion (a pink spiral); silence (a mouth crossed out); blind (a dark eye with a slash).
Row 3: attack up (a red sword with a green up arrow); defense up (a blue shield with a green up arrow); speed up (a yellow boot with a green up arrow); magic up (a purple star with a green up arrow).
Row 4: attack down (a red sword with a red down arrow); defense down (a blue shield with a red down arrow); taunt (an angry red mark); regeneration (a green heart with a small plus).
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```
