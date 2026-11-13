# 深海戦航 ― 武器(weapon)アイコン生成プロンプト

**背景**: 装備には「耐圧服/増幅器」(suit/module、同じ1枠を共有)と「武器」(weapon、独立した
別枠)があるが、suit/module は深度帯×レア度の専用イラストが無く汎用アイコン1枚の流用
(`suit.webp`/`module.webp`)、**武器(weapon)だけは専用イラストが1枚も無く、全レア度・全深度
帯で汎用の Crosshair(照準線)アイコンがそのまま出ている**(2026-11-09、ユーザー指摘「攻撃の
アイコン(武器など)が簡易的なイメージのまま」)。ゲーム側は既に
`asset: "weapon_<shallow|mid|deep>_<1-5>"`という15種のキーで武器アイコンを探しに行く作りに
なっており(`web/src/StillDepths.jsx` の `makeGear()`)、`web/scripts/slice-icons.mjs` 側にも
`weapons15`(5列×3行)の切り出し設定が既に用意済み。**画像そのものが無いだけ**なので、下の
プロンプトで1枚のコンタクトシートを生成すれば配線は完成する。

## 仕様(列=レア度・行=深度帯)

- **列(左→右) = レア度 1→5**: ☆(std)→☆☆(elite)→☆☆☆(rare)→☆☆☆☆(deep)→☆☆☆☆☆(abyss)。
  レア度が上がるほど装飾・発光が豪華になる(`web/src/StillDepths.jsx` の `RARITIES` 配列の
  発光色と対応: std灰色#7f96a8(発光なし) → elite シアン#4fd6e8 → rare 青#7fa7ff →
  deep 紫#c58cff → abyss 金#ffd27f)。
- **行(上→下) = 深度帯 shallow→mid→deep**: 深くなるほど武器が大きく・古く・禍々しくなる
  (`CREW-EXPANSION-PROMPTS.md` で確立済みの「深海に行くほど明らかに強そうな見た目」方針を
  武器にも適用)。
- 既存の遺物アイコン(`web/src/assets/relics/*.webp`、`深海遺物コレクション・全15種.png`から
  切り出し済み)と同じ「背景なしの単体オブジェクト」系のスタイルで、**クルーバッジのような
  円形ポートレート枠は使わない**(武器単体の静物として描く)。
- 名称は `web/src/messages.json` の `gear.names.weapon` に既に定義済みの15種(下記グリッド
  内容に反映済み)。生成後に名前を変える必要はない。

## 使い方

1. 下のプロンプトを画像生成に使う。
2. 出てきた画像を `~/Downloads/深海武器コレクション・全15種.png` として保存する
   (ファイル名はこの通りにすること。`slice-icons.mjs` の `SHEETS.weapons15` がこの
   ファイル名で `~/Downloads` を探す)。
3. `cd web && node scripts/slice-icons.mjs` を実行する。`src/assets/icons/weapon_shallow_1.webp`
   〜`weapon_deep_5.webp` の15枚が書き出され、`icons/index.js` も自動で再生成される
   (この再生成ステップは2026-11-09に `slice-icons.mjs` 末尾へ追加済み)。
4. ゲーム内では武器をドロップ/装着すると自動でこの15枚が使われる(コード側の変更は不要)。
5. グリッドの区切りとズレて変な位置で切れる場合は、`slice-icons.mjs` の
   `weapons15` のinset数値(現在30,20)を実際の画像に合わせて調整する。

---

## まとめて生成する版(推奨・5列×3行のグリッド1枚)

```
A single reference contact sheet of weapon icons for a deep-sea exploration roguelike.
Layout: a clean 5-column × 3-row grid of 15 equally-sized cells with generous even
gutters between cells, no cell borders, no labels, no text anywhere on the sheet.
Background: pure flat solid chroma-key magenta #ff00ff across the ENTIRE sheet including
every gutter — perfectly flat and uniform, no gradient, no vignette, no blur, no shadow,
no glow spilling onto it, no texture of any kind on the background (it will be removed by
color-key in post, so any softness or non-uniform color on it will show as a visible
fringe on the final icon).

Each cell contains ONE weapon rendered as a standalone object (NOT held by a character,
NOT inside a circular badge frame) — a melee or harpoon-style hand weapon for an
underwater diver, shown at a consistent dynamic diagonal angle (tip pointing to the upper
right) in every cell so the full set reads as one cohesive collection. Retro-modern
painted illustration with visible fine pixel-art dithering in the shading (not flat
vector linework), bold clean dark ink outlines, moderate specular highlights on metal and
glass, matching the painted-icon style of this game's existing relic/item icon set (not
the circular crew-portrait badge style). Each weapon casts a soft rim-light glow along
its edges and a faint matching glow bleeding a short distance into the magenta background
around it before fading out.

Columns = rarity, left to right, with the glow color and ornamentation getting
progressively richer: column 1 plain dull steel with no glow at all, column 2 a thin
cyan glow (#4fd6e8) with a couple of small cyan accent studs, column 3 a brighter blue
glow (#7fa7ff) with etched linework and a blue-glowing inset gem, column 4 a purple glow
(#c58cff) with ornate filigree engraving and small purple energy veins running along the
blade/shaft, column 5 the richest version with a bright gold glow (#ffd27f), ornate
relic-grade engraving covering most of the surface, and a brilliant glowing gold core
or gem set into the weapon.

Rows = depth band, top to bottom, escalating in size, age, and menace exactly like this
game's crew-roster escalation: row 1 (shallow) is small hand-tool-sized gear, clean brass
and steel, no marine growth at all, reads as a junior recruit's basic kit. Row 2 (mid) is
noticeably larger and heavier than row 1, with visibly worn/weathered metal and exactly
one small sign of the deep sea encroaching — a patch of barnacles or a small fish/eel
fused onto the weapon. Row 3 (deep) is a massive ancient relic-grade weapon, half again
as large as the mid row, corroded bronze and bone-white construction with heavy ornate
engraving, and overt deep-sea marine corruption — thick barnacle crusts, a small fish or
eel fused directly into the weapon's body, sometimes an anglerfish jaw or tooth worked
into the design — while the weapon's silhouette/type stays recognizable as the same
family as the row above it.

No hands, no arms, no character, no religious or ceremonial motifs, no skeletal/bone-magic
fusion monsters — the only "creature" content allowed is small, real deep-sea marine life
(barnacles, a small fish, an eel) physically encroaching onto an otherwise mundane diving
tool/weapon, consistent with this game's existing mid/deep-zone crew gear.

Grid contents, left-to-right (rarity 1→5) then top-to-bottom (shallow→mid→deep):

Row 1 — shallow band (small, clean, no marine growth):
1. 簡易銛先 (simple harpoon tip): a short plain steel harpoon point on a stubby wooden
   haft, dull grey metal, no glow.
2. 強化刃 (reinforced blade): a short diving knife with a riveted steel reinforcement
   strip along the spine, faint cyan glow along the edge.
3. 圧縮銛 (compression harpoon): a stubby harpoon with a small pressurized brass cylinder
   behind the head, blue glow from a small inset pressure-gauge gem.
4. 貫通打撃具 (piercing strike tool): a spiked hand-maul with a narrow piercing point,
   purple glow tracing thin energy veins down the haft.
5. 試作攻性装置 (prototype offensive device): an odd asymmetric prototype tool bristling
   with small brass mechanisms and one bright gold-glowing core visible through a
   window in its casing.

Row 2 — mid band (bigger, worn, ONE small sign of marine growth each):
6. 共鳴刃 (resonance blade): a longer serrated blade etched with resonance-ring patterns,
   a small patch of barnacles on the hilt guard, faint cyan glow along the serrations.
7. 磁力銛 (magnetic harpoon): a heavier harpoon with an electromagnet coil wound around
   its shaft, a thin eel coiled near the base of the haft, blue glow pulsing in the coil.
8. 高圧噴射砲 (high-pressure jet cannon): a stubby handheld cannon with a bulky pressure
   tank, a crust of barnacles along one side of the tank, purple glow from its nozzle
   vents.
9. 発光牙 (glowing fang): a curved fang-shaped blade with bioluminescent veining, a
   small fish fused flat against the base of the blade, gold glow pulsing through the
   veins.
10. 異層打撃器 (strange-layer striker): an asymmetric heavy maul-head with unnervingly
    smooth warped geometry, a small barnacle cluster at its base, cyan-white glow
    radiating from a crack in its surface.

Row 3 — deep band (massive, ancient relic-grade, heavy marine corruption):
11. 骨喰みの牙 (bone-eating fang): a massive curved fang-blade half again the size of
    the mid-row blade, corroded bronze, a small anglerfish skull with glowing lure fused
    into its hilt, cyan glow leaking from the skull's jaw.
12. 静海の穿孔器 (silent-sea driller): an ancient oversized drill-spear, bone-white and
    corroded bronze construction, thick barnacle crust along its shaft and a small eel
    threaded through its tip housing, blue glow pulsing along drill grooves.
13. 神骸の一撃 (god-corpse strike): a huge ornate relic hammer-blade etched with worn
    engravings, barnacle crust across its head and a small fish skeleton fused into the
    haft, purple glow radiating from a cracked gem at its center.
14. 観測者の凶器 (the observer's weapon): a strange elongated ancient blade with a
    lens-like glowing eye set into its hilt, heavy barnacle growth along one edge and a
    small eel coiled near the eye, gold glow pulsing from the lens.
15. 還りの刃 (the returning blade): the largest and most ornate blade of the set, ancient
    bone-white and bronze, covered in dense ornate engraving, thick barnacle crust and a
    small fused fish along its length, a brilliant gold-glowing core set into the blade
    near the hilt.
```
