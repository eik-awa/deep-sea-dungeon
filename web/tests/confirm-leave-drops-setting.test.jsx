// 回帰テスト: 未回収の戦利品(g.drops)が残ったまま「降下を続ける」を押すと、既定では
// 確認ダイアログ(「未回収あり」)を挟む。設定「拾い忘れの確認」をOFFにすると、確認を
// 挟まずそのまま置いていく(拾い忘れの確認が煩わしいプレイヤー向けの、サイレント化の選択肢)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, baseGame } from "./helpers.jsx";

function wreckWithDrop() {
  const item = { id: "d1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
  return baseGame({
    phase: "wreck", eventDone: true, drops: [item],
    depth: 5, node: 0, nodes: ["wreck", "battle"],
  });
}

describe("拾い忘れの確認(confirmLeaveDrops)", () => {
  it("既定(ON)では未回収の戦利品があると確認ダイアログを挟む", async () => {
    const { container } = await renderGame({ game: wreckWithDrop() });

    click(byExactText(container, "降下を続ける ↓"));
    await flush();

    expect(container.textContent, "確認ダイアログが出ていない").toContain("未 回 収 あ り");
    const g = readGame();
    expect(g.node, "確認を挟まず進んでしまっている").toBe(0);
  });

  it("OFFにすると確認を挟まず、そのまま置いていく", async () => {
    const { container } = await renderGame({ meta: { confirmLeaveDrops: false }, game: wreckWithDrop() });

    click(byExactText(container, "降下を続ける ↓"));
    await flush(200);

    expect(container.textContent, "OFFなのに確認ダイアログが出ている").not.toContain("未 回 収 あ り");
    const g = readGame();
    expect(g.node, "進んでいない").toBe(1);
    expect(g.drops, "置いていったはずの戦利品がまだ残っている").toEqual([]);
  });
});
