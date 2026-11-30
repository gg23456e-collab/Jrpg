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
