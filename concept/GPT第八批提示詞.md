# GPT 第八批提示詞：艾爾菲村改造

配置草圖：`concept/village-sketch.png`。地磚的格式跟池塘、草地一樣；建築和物件都用洋紅色背景，之後去背、切開。
這批一共 5 張，可以分開畫，哪張先好就先傳哪張。

## 1. 小河地磚
**附圖**：`concept/ref/地磚格式-草地.png`（格式）、`concept/ref/遊戲畫面.png`（畫風）

```
Pixel art top-down tileset for a small clear river running through grass in a fantasy JRPG village, same pixel art style, same tile size and same layout as the attached grass-and-dirt tileset (the first image), same art style as the attached game screenshot (the second image).
Layout: exactly 5 columns x 3 rows of square tiles, no gaps, no grid lines, no text.
The left 3x3 block is one continuous area: clear blue river water in the middle with small white ripples, surrounded on all four sides by a grassy riverbank with a thin line of brown earth and small pebbles at the water's edge, with rounded outer corners like the attached example. The edge between water and grass must be clean and continuous.
Column 4 (top to bottom) and column 5 top: the four INNER corner pieces (water fills the tile, only one small grassy bank corner sticks in): grass corner at top-left; grass corner at top-right; grass corner at bottom-left; grass corner at bottom-right.
Column 5 middle: plain river water with gentle ripples. Column 5 bottom: river water with two small mossy rocks sticking out.
Every water tile must tile seamlessly with the others. Bright warm daylight.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```

## 2. 山壁＋瀑布地磚
**附圖**：`concept/ref/地磚格式-草地.png`（格式）、`concept/ref/遊戲畫面.png`（畫風）

```
Pixel art top-down tileset for a rocky mountain cliff behind a fantasy JRPG village, same pixel art style, same tile size and same layout as the attached grass-and-dirt tileset (the first image), same art style as the attached game screenshot (the second image).
Layout: exactly 5 columns x 3 rows of square tiles, no gaps, no grid lines, no text.
The left 3x3 block is one continuous area: the flat top of a high rocky plateau (grey-brown rock with small patches of grass and tiny shrubs) in the middle, with a clean rocky rim on all four sides and rounded corners like the attached example.
Column 4 (top to bottom): the FRONT face of the cliff seen from the front (full tile, layered grey-brown rock, darker at the top, lighter at the bottom where it meets the grass); the same cliff face with green hanging vines; the same cliff face with a small dark cave opening.
Column 5 (top to bottom): a waterfall pouring over the top of the cliff face (white and light blue falling water in the middle of the tile, rock on both sides); the middle of the same waterfall (falling water over the cliff face); the bottom of the waterfall, white foam and splashes landing in blue water.
The cliff face tiles must line up seamlessly side by side, and the three waterfall tiles must stack seamlessly top to bottom.
Bright warm daylight. Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur.
```

## 3. 新建築（4 棟）
**附圖**：`concept/gpt-buildings.png`（現在的建築，畫風和大小）

```
Pixel art building sheet for a top-down fantasy JRPG village, exactly the same pixel art style, same viewing angle (slightly top-down front view) and same scale as the attached buildings.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no letters, no shadows on the background.
Layout: exactly 2 columns x 2 rows = 4 buildings, evenly spaced, each centered in its own cell with plenty of empty space around it. Each building has a clearly visible front door at the bottom.
Top-left: a two-story village inn, cream plaster walls with timber beams, warm brown roof, a hanging wooden sign with a bed and a moon, flower boxes under the windows.
Top-right: a small herbalist cottage, green-grey roof covered with moss, bundles of dried herbs hanging by the door, a few clay pots with plants outside.
Bottom-left: a wooden watermill with a big wooden water wheel on its RIGHT side (the wheel will sit in a river), stone foundation, brown shingle roof, a few flour sacks by the door.
Bottom-right: a red wooden barn with a big double door and a hay loft opening, with a small attached chicken coop on its left side with a tiny ramp.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes. 1-pixel dark outline, limited warm palette.
```

## 4. 住家＋艾倫的家（3 個階段）
**附圖**：`concept/gpt-buildings.png`（畫風和大小）

```
Pixel art house sheet for a top-down fantasy JRPG village, exactly the same pixel art style, same viewing angle (slightly top-down front view) and same scale as the attached buildings. These are small one-story homes, a little smaller than the attached buildings.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no letters, no shadows on the background.
Layout: exactly 3 columns x 2 rows = 6 houses, evenly spaced, each centered in its own cell with plenty of empty space around it. Each house has a clearly visible front door at the bottom.
Row 1: three different small village homes: a cottage with a red tiled roof and white walls; a cottage with a blue-grey roof and stone walls; a cottage with a thatched straw roof and wooden walls and a little vegetable garden by the side.
Row 2: the SAME small wooden house in three stages of repair, same shape and size in all three:
(1) abandoned and broken: holes in the roof, missing planks, a boarded-up window, a crooked door, weeds growing around it;
(2) repaired: new roof patches in a lighter color, walls fixed, a clean door, still plain and bare;
(3) finished and cozy: neat roof, flower boxes, a small lantern by the door, a wooden name plate (no letters), a little bench outside.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes. 1-pixel dark outline, limited warm palette.
```

## 5. 生活感物件
**附圖**：`concept/ref/物件畫風.png`（畫風）

```
Pixel art object sheet for a peaceful farming village in a top-down fantasy JRPG, same pixel art style as the attached image, seen from a slightly top-down front view.
Solid flat magenta background (#FF00FF) everywhere, no grid lines, no text, no shadows on the background.
Layout: exactly 4 columns x 4 rows = 16 objects, evenly spaced, each centered in its own cell with plenty of empty space around it.
Order (left to right, top to bottom):
Row 1: a horizontal wooden plank bridge with rope railings, wide enough for a road, seen from above (as if crossing a river from left to right); a square patch of tilled brown soil with rows of green sprouts; the same patch with grown cabbages; the same patch with golden wheat.
Row 2: a scarecrow with a straw hat; a white hen; a brown hen with two small yellow chicks; a wooden water trough.
Row 3: a laundry line between two wooden posts with white and blue clothes; a neat stack of chopped firewood with an axe stuck in a stump; a wooden wheelbarrow; a small hay cart.
Row 4: a wooden flower planter box with red and yellow flowers; a wooden mailbox on a post; a stone lantern; a wooden rack with drying herbs.
Real pixel art: every art pixel is a crisp square, no anti-aliasing, no blur, no painterly strokes.
```
