// 回帰テスト(2026-11-21): 共鳴士の「深層共鳴」(全体攻撃+攻撃力+30%・3ターン)は、
// 以前は buffAtk/buffT を 0.30/3 で上書きしていたため、人魚の祝福(+25〜45%・6ターン以上)
// が乗っている時に使うと祝福が消えて逆に弱くなっていた。強い方を残す。
import { describe, it, expect } from "vitest";
import { renderGame, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

function dummy() {
  return {
    id: "e1", bookId: "lanternfish", name: "テスト敵", asset: "lanternfish",
    hp: 5000, maxHp: 5000, atk: 1, def: 0, weak: [], resist: [],
    poison: false, burn: false, drain: false, stun: false,
    scanned: true, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
  };
}

describe("深層共鳴は人魚の祝福を上書きしない", () => {
  it("祝福(+45%・6ターン)中に深層共鳴を使っても+45%のまま", async () => {
    const crew = makeCrewFixture({ type: "resonator", maxHp: 100, baseMaxHp: 100, hp: 100, atk: 5, cd: 0, buffAtk: 0.45, buffT: 6 });
    const game = baseGame({ depth: 5, phase: "battle", crew: [crew], enemies: [dummy()], turnIdx: 0 });
    const { container } = await renderGame({ game });

    click(container.querySelector("button.sd-btn.amber.sd-btn-lg"));
    await flush(1600);

    const c = readGame().crew[0];
    expect(c.buffAtk, "深層共鳴で人魚の祝福(+45%)が+30%に上書きされた").toBe(0.45);
    expect(c.buffT, "祝福の残りターンが3に切り詰められた").toBe(5); // 6 → 敵ターン終了で1減る
  });
});
