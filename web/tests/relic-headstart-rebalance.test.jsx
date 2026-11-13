// 回帰テスト: 遺物はストレージから持ち出せない([[relic-no-fixed-loadout]])仕様に変えた
// ことで、チェックポイント継続/海域再選択で深度1より先から出発する潜航が、遺物ゼロの
// まま深い海域の敵にいきなり挑むことになり、難易度曲線に合わなくなっていた
// (バランスは「深度1から遺物を積み上げていく」前提で作られているため)。
// 対策: 出発深度が海域1より先の場合、到達済みの海域数ぶん(遺物枠=relicNの上限まで)
// 新規にランダム抽選した遺物をその場で持たせる(ストレージ経由ではないので「毎回違う
// 遺物で」の方針は変わらない)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame } from "./helpers.jsx";

describe("チェックポイント継続/海域再選択の遺物による難易度補正", () => {
  it("海域1(深度1)から始まる潜航は遺物0のまま出発する", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 1 } });
    click(byExactText(container, "潜 航 開 始"));
    await flush();
    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    const g = readGame();
    expect(g.depth).toBe(1);
    expect(g.relics.length, "海域1スタートなのに遺物を持っている").toBe(0);
  });

  it("チェックポイント継続で海域1より先から始まる潜航は、遺物枠の上限まで遺物を持って出発する", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 7, relicSlots: 3 } });
    click(byContainsText(container, "から 潜 航", "button"));
    await flush();
    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    const g = readGame();
    expect(g.depth).toBe(61); // 海域7(index=6) → 6*10+1
    expect(g.relics.length, "深い海域からの出発なのに遺物が0のまま(難易度が合わない)").toBeGreaterThan(0);
    expect(g.relics.length, "遺物枠(relicN=3)を超えて持たされている").toBeLessThanOrEqual(3);
  });
});
