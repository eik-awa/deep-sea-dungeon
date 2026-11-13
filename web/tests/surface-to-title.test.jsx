// 回帰テスト: 全滅画面(phase:"lost")で「浮上する」を押すと、以前は直接出航編成画面
// (screen:"select")へ進んでいたが、ユーザー指示でメインメニュー(タイトル)へ戻るように
// 変更した(鍛冶・スキル等で準備を整え直す余地を挟めるようにするため)。中断セーブも
// 明示的に消え、再開ボタンは出ない(全滅は帰還と同格の「区切り」であって、中断ではない)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("全滅後に浮上するとメインメニュー(タイトル)へ戻る", () => {
  it("「浮上する」を押すと出航編成ではなくタイトルへ戻り、中断セーブも消える", async () => {
    const crew = makeCrewFixture({ gear: null });
    const game = baseGame({ phase: "lost", eventDone: true, crew: [crew], pick: [] });
    const { container } = await renderGame({ game });

    const surfaceBtn = byExactText(container, "浮上する");
    expect(surfaceBtn, "「浮上する」ボタンが見つからない").toBeTruthy();
    click(surfaceBtn);
    await flush();

    expect(container.textContent).toContain("深海戦航");
    expect(container.textContent).not.toContain("出 航 編 成");
    expect(readGame(), "浮上後も中断セーブが残っている").toBeNull();
    expect(byExactText(container, "続きから再開"), "浮上したのに再開ボタンが出ている").toBeFalsy();
  });
});
