// 回帰テスト: 「図鑑から一覧に戻る画面が上部にあるので、下部真ん中に戻るボタンを配置して」
// (2026-11-11)。観測記録(図鑑)の「← 一覧へ戻る」を、見出し直下(画面上部)から
// 画面下部の固定フッター(.sd-fs-actions)へ移した。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush } from "./helpers.jsx";

describe("観測記録の「一覧へ戻る」ボタンの位置", () => {
  it("海域を開いている間、「一覧へ戻る」は画面下部の固定フッター内にある", async () => {
    const { container } = await renderGame({
      meta: { roster: ["harpoon"], seen: { lanternfish: true }, scanned: {} },
    });

    click(byContainsText(container, "図鑑", ".sd-hometab"));
    await flush();
    const zoneCard = container.querySelector(".sd-bst-zcard");
    expect(zoneCard, "海域カードが見つからない").toBeTruthy();
    click(zoneCard);
    await flush();

    const footer = container.querySelector(".sd-fs-actions");
    expect(footer, "固定フッターが見つからない").toBeTruthy();
    const backBtn = byContainsText(footer, "一覧へ戻る", "button");
    expect(backBtn, "「一覧へ戻る」が固定フッター内に無い").toBeTruthy();

    click(backBtn);
    await flush();
    expect(container.querySelector(".sd-fs-actions"), "一覧に戻った後もフッターが残っている(zi==nullなら消えるはず)").toBeFalsy();
  });
});
