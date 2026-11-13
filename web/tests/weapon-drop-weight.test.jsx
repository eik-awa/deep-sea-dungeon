// 回帰テスト: 装備ドロップのスロット抽選。suit/moduleは同じ1枠(c.gear)を取り合う一方、
// weaponは独立した1枠(c.weapon)を単独で占有するため、3等分(各1/3)だと「装備(c.gear)に
// 関係するドロップ」がweaponの2倍の頻度になり、weaponだけ出現が薄く感じられる
// (「武器が全然出ない」という報告の原因)。pickGearSlotでweaponの当選率をsuit+module
// 合計と同じ50%まで引き上げた。残骸調査(searchWreck)を繰り返し、gear種のドロップに
// 絞ってslotの内訳を統計的に確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("装備ドロップのスロット抽選(weapon が suit/module 合計と同程度に出る)", () => {
  it("残骸調査を繰り返すと、gear種ドロップのうちweaponの割合がおよそ50%になる(1/3ではない)", async () => {
    const slots = [];
    for (let i = 0; i < 220 && slots.length < 80; i++) {
      const game = baseGame({ phase: "wreck", eventDone: false, crew: [makeCrewFixture()], drops: [] });
      const { container } = await renderGame({ game });
      click(byExactText(container, "調査する"));
      await flush();
      const g = readGame();
      const drop = (g.drops || [])[0];
      if (drop && drop.kind === "gear") slots.push(drop.slot);
    }
    expect(slots.length, "gear種のドロップが十分に集まらなかった").toBeGreaterThan(50);
    const weaponFrac = slots.filter((s) => s === "weapon").length / slots.length;
    // 期待値50%。1/3(旧仕様)からは明確に離れた範囲に収まるはず。
    expect(weaponFrac, `weaponの割合が期待(50%)から外れている(${weaponFrac})`).toBeGreaterThan(0.35);
    expect(weaponFrac, `weaponの割合が期待(50%)から外れている(${weaponFrac})`).toBeLessThan(0.65);
  }, 30000);
});
