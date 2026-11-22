// 回帰テスト: 難易度調整(2026-11-06)。以前はボス(makeBoss)に手加減(rookieMercy相当)が
// 一切適用されておらず、通常戦が深度に応じて手厚く手加減される一方で、海域の締めくくり
// であるボスだけ常に100%の強さで出ていた。これが「海域を普通に遊んでも超えられない」
// (未投資パーティは海域1のボスで、投資済みパーティも海域2のボスでほぼ全滅する)の
// 最大要因だと scripts/sim-depth-balance.mjs のシミュレーションで判明した。
// 修正: 海域ごとに固定値で手加減する bossMercy を新設し、海域1〜3のボスを弱め、
// 海域4以降は従来通りの強さに戻した(2026-11-21に海域4〜6を段階化。下のテスト参照)。
//
// 旧式(手加減なし)での海域1ボス(深度10)のHPは round((22+10*9)*3.4) = 381。
// bossMercy(海域1=0.42)適用後は round(381*0.42) = 160 程度まで下がるはずで、
// 380以上に戻っていないか(=手加減が消えていないか)を確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("ボスにも手加減(bossMercy)が効いている", () => {
  it("海域1のボス(深度10)のHPは、通常の敵と同じ曲線(約0.96倍)で手加減無しの計算値(381)より少し低い", async () => {
    const game = baseGame({ phase: "prep", depth: 10, node: 0, nodes: ["boss"], crew: [makeCrewFixture()] });
    const { container } = await renderGame({ game });

    click(byExactText(container, "戦闘を開始する →"));
    await flush();

    const g = readGame();
    const boss = g.enemies.find((e) => e.boss);
    expect(boss, "ボスが生成されていない").toBeTruthy();
    // 2026-11-22: 序盤が瞬殺だったため、海域1のボスも0.9倍台にした。381*(0.9+9*0.7/99)≈367
    expect(boss.maxHp).toBeGreaterThan(355);
    expect(boss.maxHp).toBeLessThan(380);
  });

  // 2026-11-22: ボスも通常の敵と同じ曲線(深度1の0.9倍→深度100の1.6倍の直線)にした。
  it("海域4のボス(深度40)は通常の敵と同じ曲線(約1.18倍)の強さになる", async () => {
    const game = baseGame({ phase: "prep", depth: 40, node: 0, nodes: ["boss"], crew: [makeCrewFixture()] });
    const { container } = await renderGame({ meta: { checkpoint: 4 }, game });

    click(byExactText(container, "戦闘を開始する →"));
    await flush();

    const boss = readGame().enemies.find((e) => e.boss);
    // 手加減無しの計算値: round((22+40*9)*(3.4+3*0.45)) = 1815。×(0.9+39*0.7/99≈1.176) ≒ 2134
    expect(boss.maxHp).toBeGreaterThan(2100);
    expect(boss.maxHp).toBeLessThan(2170);
  });

  it("海域7のボス(深度70)は1倍を超える強さ(約1.39倍)になる", async () => {
    const game = baseGame({ phase: "prep", depth: 70, node: 0, nodes: ["boss"], crew: [makeCrewFixture()] });
    const { container } = await renderGame({ meta: { checkpoint: 7 }, game });

    click(byExactText(container, "戦闘を開始する →"));
    await flush();

    const boss = readGame().enemies.find((e) => e.boss);
    // 手加減無しの計算値: round((22+70*9)*(3.4+6*0.45)) = round(652*6.1) = 3977
    expect(boss.maxHp, "海域7のボスまで弱体化してしまっている").toBeGreaterThan(3900);
  });
});
