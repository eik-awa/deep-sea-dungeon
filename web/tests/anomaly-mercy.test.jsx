// 回帰テスト: 「レアキャラ(異常個体)の体力が全然減ってない」というユーザー報告を受け、
// makeAnomaly() が rookieMercy の対象外になっていた実バグを修正した(通常敵は深度1〜30で
// 40%まで手加減されるのに、異常個体だけ無手加減で深度25なら370にもなっていた)。
// 7%の抽選で出現するため、何度も交戦を開始して異常個体が混ざった結果を1件確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("異常個体(レアキャラ)のHPにも深度に応じた手加減が効いている", () => {
  it("深度25で出現した異常個体のHPが、無手加減の計算値(370)より大幅に低い", async () => {
    let anomaly = null;
    for (let i = 0; i < 60 && !anomaly; i++) {
      const game = baseGame({ phase: "prep", depth: 25, node: 0, nodes: ["battle"], crew: [makeCrewFixture()] });
      const { container } = await renderGame({ meta: { checkpoint: 3 }, game });
      click(byExactText(container, "戦闘を開始する →"));
      await flush();
      const g = readGame();
      anomaly = (g.enemies || []).find((e) => e.anomaly);
    }
    expect(anomaly, "60回試行しても異常個体(7%抽選)が出現しなかった").toBeTruthy();
    // 無手加減なら70+25*12=370。深度25の倍率(2026-11-22から 0.9+24*0.7/99≈1.070倍)適用後は396になるはず。
    expect(anomaly.maxHp, `異常個体のHPに深度25の手加減が効いていない(${anomaly.maxHp})`).toBe(396);
    // 7%抽選が当たるまで最大60回描画するため、引きが悪いと既定の5秒を超えることがある(2026-11-21)
  }, 20000);
});
