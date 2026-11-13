// 回帰テスト: layerNodes()の中間ノードは、以前は約23〜31%(signalBonus次第)の確率で
// 「実は何も起きずただの戦闘」という外れ枠(battle)があり、道中イベントに出会える割合が
// 見た目(3ノードに1つ)より低かった。「イベントの割合を増やし、潜航ごとに違うビルドを
// 試せるようにしたい」という要望を受け、この外れ枠を撤廃し中間ノードは必ず何らかの
// テーマイベント(残骸/補給/廃品回収/行商/関所/人魚/救難信号)になるよう変更した。
// 出航を繰り返し、中間ノード(nodes[1])が "battle" になっていないことを確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame } from "./helpers.jsx";

describe("道中イベントの中間ノードに「実は戦闘」の外れ枠が無い", () => {
  it("出航を25回繰り返しても、深度1の中間ノードが battle になることはない", async () => {
    const midNodes = [];
    for (let i = 0; i < 25; i++) {
      const { container } = await renderGame({ meta: {} });
      click(byExactText(container, "潜 航 開 始"));
      await flush();
      click(byContainsText(container, "編成で潜航する", "button"));
      await flush(100);
      const g = readGame();
      midNodes.push(g.nodes[1]);
    }
    expect(midNodes, "中間ノードに戦闘の外れ枠が混ざっている").not.toContain("battle");
    // 7種(wreck/supply/scrap/shop/gate/mermaid/signal)のいずれかであるはず
    for (const n of midNodes) {
      expect(["wreck", "supply", "scrap", "shop", "gate", "mermaid", "signal"]).toContain(n);
    }
  }, 30000);
});
