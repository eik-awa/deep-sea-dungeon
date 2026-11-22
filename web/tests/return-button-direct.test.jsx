// 回帰テスト(2026-11-22、レビュー「帰還ボタンが道具メニューを開かないと選べない」):
// 戦闘以外の画面では、画面下の行から直接「母船へ帰還」の確認を開ける。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("母船へ帰還ボタン", () => {
  it("収納を開かなくても、画面下の「母船へ帰還」から帰還の確認を開ける", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()] });
    const { container } = await renderGame({ game });

    const btn = byExactText(container, "母船へ帰還");
    expect(btn, "画面下に帰還ボタンが無い").toBeTruthy();
    click(btn);
    await flush();
    expect(byExactText(container, "この内容で帰還する"), "帰還の確認が開いていない").toBeTruthy();
  });
});
