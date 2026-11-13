// 回帰テスト: 最終ボス(bossStar, depth=100)の「擬態(veiled)」を観測士の「全域走査」で
// 見破ると、以後は通常通りの弱点/耐性判定(bossStarは熱量・生体が弱点)に戻ることを確認する。
// 見破る前の挙動(耐性固定・観測記録に残らない)は tests/final-boss-veiled-resist.test.jsx 側。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

// readGame()はGAME_KEYへの自動保存(crew/enemies等が変わった時だけ発火するeffect)に
// 依存しており、busy/turnIdxだけが変わる瞬間は保存effectが発火しないことがある。
// 1回の長いflushより、複数回に分けてflushした方が保留中の副作用を確実に消化できる。
async function settle(totalMs = 700, step = 140) {
  for (let t = 0; t < totalMs; t += step) await flush(step);
}

function veiledBoss() {
  return {
    id: "boss1", bookId: "bossStar", name: "境界の観測者", asset: "bossStar",
    hp: 2000, maxHp: 2000, atk: 1, def: 0, weak: ["熱量", "生体"], resist: ["徹甲"],
    boss: true, anomaly: false, final: true, veiled: true, scanned: false,
    burn: false, drain: false, stun: false, paralyzed: 0, paralyzeImmune: 0,
    burning: 0, exposed: 0, charge: false, summoned: 0,
    summons: [], chargeLine: "", bigLine: "", summonLine: "",
  };
}

describe("最終ボスの擬態を見破る", () => {
  it("観測士の「全域走査」で見破ると、以後は弱点ダメージが通る", async () => {
    const scanner = makeCrewFixture({ id: "c-scanner", type: "scanner", atk: 10 });
    const thermal = makeCrewFixture({ id: "c-thermal", type: "thermal", atk: 100 });
    const game = baseGame({ phase: "battle", crew: [scanner, thermal], enemies: [veiledBoss()], turnIdx: 0 });
    const { container } = await renderGame({ game });

    // 1人目(観測士)が「全域走査」を使う
    click(byContainsText(container, "全域走査", "button"));
    await settle();

    let g = readGame();
    expect(g.enemies[0].veiled, "全域走査を使ってもveiledが解けていない").toBe(false);
    expect(container.querySelector(".sd-log")?.textContent).toContain("擬態が剥がれていく");

    // 2人目(熱量属性)が通常攻撃。見破った後なので弱点ダメージが通るはず
    const hpBeforeThermalAtk = g.enemies[0].hp;
    click(byExactText(container, "攻 撃"));
    await settle();

    g = readGame();
    const dealt = hpBeforeThermalAtk - g.enemies[0].hp;
    expect(dealt, `見破った後なのに弱点ダメージが通っていない(与ダメ${dealt})`).toBeGreaterThan(100);
  });
});
