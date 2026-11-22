// 回帰テスト(2026-11-21 難易度調整): ボスへの麻痺(電纜技師の連鎖放電)。
// 以前はボスも通常敵と同じ麻痺2ターン+耐性2で、電纜技師1人でボスが3ターンに1回しか
// 動けなかった。ボスは麻痺1ターン、解けた後の麻痺耐性3(敵ターン終了時に1減るため、
// 1巡後の時点で2が残る)に変更した。
import { describe, it, expect } from "vitest";
import { renderGame, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

function boss() {
  return {
    id: "boss1", bookId: "bossKraken", name: "薄明の触手体", asset: "bossKraken",
    hp: 5000, maxHp: 5000, atk: 1, def: 0, weak: [], resist: [],
    boss: true, anomaly: false, final: false, veiled: false, scanned: true,
    burn: false, drain: false, stun: false, paralyzed: 0, paralyzeImmune: 0,
    burning: 0, exposed: 0, charge: false, summoned: 0,
    summons: [], chargeLine: "", bigLine: "", summonLine: "",
  };
}

describe("ボスの麻痺は1ターンで、その後の麻痺耐性が長い", () => {
  it("連鎖放電を当てた直後の敵ターンで麻痺が解け、麻痺耐性が残る", async () => {
    const crew = makeCrewFixture({ type: "cabler", maxHp: 100, baseMaxHp: 100, hp: 100, atk: 5, cd: 0 });
    const game = baseGame({ depth: 10, phase: "battle", nodes: ["boss"], crew: [crew], enemies: [boss()], turnIdx: 0 });
    const { container } = await renderGame({ game });

    click(container.querySelector("button.sd-btn.amber.sd-btn-lg"));
    await flush(1600);

    const b = readGame().enemies.find((e) => e.boss);
    expect(b.paralyzed, "ボスの麻痺が2ターン(旧仕様)のまま残っている").toBe(0);
    expect(b.paralyzeImmune, "ボスの麻痺耐性が想定(3→敵ターン終了で2)と違う").toBe(2);
  });
});
