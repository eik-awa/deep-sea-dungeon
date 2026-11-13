// 回帰テスト: 難易度調整(2026-11-08、2回)。まず「海域3で5人編成でも敵1体倒すのに4ターン
// かかり歯が立たない」というユーザー報告を受け、rookieMercyを「深度1〜30(海域1〜3)は
// 平らな底、そこから深度100へ向けてなだらかに上げる」形に変更した(以前は深度1〜100の
// 単調ランプで、深度25時点では約56%まで戻っていた)。あわせて、敵の防御(def)も固定値
// 減算(strike()参照)のためHPだけ手加減しても1発あたりの実ダメージが伸びにくい問題が
// あり、defもmercyの対象に加えた。その後、今度は「難易度を下げすぎた(海域3は体力150
// くらいが良い)」という報告があり、平らな底の値を32%→40%へ再調整した。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("海域1〜3(深度1〜30)の通常戦は40%の手加減で据え置かれている", () => {
  it("深度25の通常戦(非ボス)の敵は、手加減無しの計算値よりHP・防御とも大幅に低い", async () => {
    const game = baseGame({ phase: "prep", depth: 25, node: 0, nodes: ["battle"], crew: [makeCrewFixture()] });
    const { container } = await renderGame({ meta: { checkpoint: 3 }, game });

    click(byExactText(container, "戦闘を開始する →"));
    await flush();

    const g = readGame();
    expect(g.enemies.length, "敵が生成されていない").toBeGreaterThan(0);
    for (const e of g.enemies) {
      // 手加減無し(mercy=1)なら tier最大(hpK=1.65)でHPは(22+25*9)*1.65≈407まで
      // あり得るが、40%据え置きなら上限は407*0.40*1.08(乱数上振れ)≈176程度のはず。
      expect(e.maxHp, `敵のHPに深度1〜30の手加減(40%)が効いていない(${e.maxHp})`).toBeLessThan(180);
      // defも同じ40%の対象。手加減無しなら最大tier(DEF_TIER=4)+深度分でdef≈5〜6になり得るが、
      // 40%適用後は3以下のはず。
      expect(e.def, `敵の防御(def)に手加減が効いていない(${e.def})`).toBeLessThanOrEqual(3);
    }
  });
});
