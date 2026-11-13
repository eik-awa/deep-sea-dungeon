// 回帰テスト: 2026-11-11の装備・収納画面の操作性改善。
// - 「装備/中身の選択は画面下で操作可能に」「並び替えとかも画面下に配置して」という
//   要望を受け、タブ切り替え(装備/中身)・モード切り替え(装備交換/並び替え)を
//   画面上部から、戻るボタンと同じ固定フッター(.sd-fs-actions)へ移した。
// - 「装備交換が使いづらい。画面外行ったら非活性にリセットして」という指摘を受け、
//   装備・収納を閉じるとモード(装備交換/並び替え)が必ず解除されるようにした。
// - 2026-11-12: 単独の「武器入れ替え」ポップアップは、装備一式(武器・装備とも)を
//   入れ替えられる「装備交換」モードと機能が重複するため廃止した。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byAriaLabel, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("装備・収納画面のタブ/モード切り替えが画面下に集約されている", () => {
  it("タブ(装備/中身)・モード切り替えボタンはすべて固定フッター(.sd-fs-actions)内にある", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });

    const actions = container.querySelector(".sd-fs-actions");
    expect(actions, "固定フッターが見つからない").toBeTruthy();
    expect(byAriaLabel(actions, "装備交換モード", "button"), "交換ボタンがフッター内に無い").toBeTruthy();
    expect(byContainsText(actions, "並び替え", "button"), "並び替えボタンがフッター内に無い").toBeTruthy();
    expect(byContainsText(actions, "戻る", "button"), "戻るボタンがフッター内に無い").toBeTruthy();
  });

  it("2026-11-12: 装備/中身/交換/並び替えが1段の横並びで、幅が揃っている", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });

    const actions = container.querySelector(".sd-fs-actions");
    const row = [...actions.children].find((el) => el.textContent.includes("装備") && el.textContent.includes("並び替え"));
    expect(row, "4つのボタンを含む横並びの行が見つからない").toBeTruthy();
    const btns = [...row.querySelectorAll("button")];
    expect(btns.length, "ボタンが4つ(装備/中身/交換/並び替え)揃っていない").toBe(4);
    const widths = new Set(btns.map((b) => b.style.flex));
    expect(widths.size, "ボタンの幅指定(flex)が揃っていない").toBe(1);
  });

  it("装備交換モードをONのまま閉じて再度開くと、モードは解除されている", async () => {
    const crew = makeCrewFixture();
    const crew2 = makeCrewFixture({ id: "crew-2", name: "テスト潜兵2" });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew, crew2], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });

    click(byAriaLabel(container, "装備交換モード", "button"));
    await flush();
    expect(container.querySelector(".sd-sub")?.textContent, "装備交換モードがONになっていない").not.toBeNull();

    // 戻るで閉じる
    click(byContainsText(container, "戻る", "button"));
    await flush();

    // 再度開く
    click(byContainsText(container, "装備・収納", "button"));
    await flush();

    expect(container.textContent, "モードが解除されずに残っている").not.toContain("入れ替えたいクルーを2人");
    const swapBtn = byAriaLabel(container, "装備交換モード", "button");
    expect(swapBtn.className, "交換ボタンがON表示のまま残っている").not.toContain("on");
  });
});
