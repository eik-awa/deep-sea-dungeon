// 回帰テスト(2026-12 ユーザー報告): 観測士の「全域走査」で看破した弱点/耐性が、
// その戦闘中の表示だけで終わり、観測記録(meta.scanned=次回遭遇時の表示・図鑑)へ
// 一切残らなかった。属性攻撃(strike)と同じく永続記録されることを確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("観測士の全域走査は観測記録に残る", () => {
  it("全域走査した敵の弱点・耐性が meta.scanned に記録される", async () => {
    const crew = makeCrewFixture({ type: "scanner", name: "テスト観測士", atk: 10, cd: 0 });
    const enemy = {
      id: "e1", bookId: "scanBook", name: "テスト敵", asset: "lanternfish",
      hp: 500, maxHp: 500, atk: 5, def: 0, weak: ["電磁"], resist: ["徹甲"],
      poison: false, burn: false, drain: false, stun: false,
      scanned: false, paralyzed: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
    };
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [enemy], turnIdx: 0 });
    const { container } = await renderGame({ game });

    const skillBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent.includes("全域走査"));
    expect(skillBtn, "全域走査ボタンが見つからない").toBeTruthy();
    click(skillBtn);
    await flush(200);

    const meta = readMeta();
    expect(meta.scanned?.scanBook?.w).toContain("電磁");
    expect(meta.scanned?.scanBook?.r).toContain("徹甲");
  });
});
