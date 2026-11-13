// 回帰テスト: 最終ボス(bossStar)は擬態(veiled)中、毎ターン自己再生する
// (見破らずに削り切ろうとするだけでは倒しづらくする演出)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

// readGame()が読むGAME_KEYへの自動保存は、enemies/crew等が変わった時だけ発火するeffectに
// 依存している。敵の攻撃→ターン終了処理(再生)までの一連は複数回のsleepを挟むため、
// 1回の長いflushより複数回に分けてflushした方が保留中の副作用を確実に消化できる。
async function settle(totalMs = 1500, step = 150) {
  for (let t = 0; t < totalMs; t += step) await flush(step);
}

function veiledBoss() {
  return {
    id: "boss1", bookId: "bossStar", name: "境界の観測者", asset: "bossStar",
    hp: 1000, maxHp: 2000, atk: 1, def: 0, weak: ["熱量", "生体"], resist: ["徹甲"],
    boss: true, anomaly: false, final: true, veiled: true, scanned: false,
    burn: false, drain: false, stun: false, paralyzed: 0, paralyzeImmune: 0,
    burning: 0, exposed: 0, charge: false, summoned: 0,
    summons: [], chargeLine: "", bigLine: "", summonLine: "",
  };
}

describe("最終ボスの擬態中の自己再生", () => {
  it("攻撃を外さずとも素通りでターンを終えると再生する(攻撃力0で検証)", async () => {
    // atk=0(四捨五入後も1以上は出ないよう極小)にして「攻撃してもほぼ削れない」状況を作り、
    // 1ターンでのHP純増(再生 > 被ダメ)を確認する。
    const crew = makeCrewFixture({ type: "thermal", atk: 1 });
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [veiledBoss()], turnIdx: 0 });
    const { container } = await renderGame({ game });

    const hpBefore = readGame().enemies[0].hp;
    click(byExactText(container, "攻 撃"));
    await settle();

    const hpAfter = readGame().enemies[0].hp;
    expect(hpAfter, `再生が起きていない(前:${hpBefore} 後:${hpAfter})`).toBeGreaterThan(hpBefore);
  });
});
