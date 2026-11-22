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

  // 2026-11-22: 以前は装備タブの時だけ交換・並び替えがタブと同じ行に加わり、タブを切り替えるたびに
  // ボタンの数・幅・位置が変わっていた(指摘「ボタンが別配置になるの使いづらい」)。1段目はタブ2つ、
  // 2段目はそのタブの操作2つ(装備=交換/並び替え、中身=種類順/入手順)を、常に同じ位置に置く。
  it("2026-11-22: 1段目はタブ2つ、2段目はタブごとの操作2つで、タブを切り替えても位置と幅が変わらない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });

    const rowsOf = () => {
      const actions = container.querySelector(".sd-fs-actions");
      return [...actions.children].filter((el) => el.tagName === "DIV");
    };
    let [tabs, tools] = rowsOf();
    expect([...tabs.querySelectorAll("button")].map((b) => b.textContent.replace(/\d+\/\d+/, "").trim())).toEqual(["装備", "中身"]);
    let toolBtns = [...tools.querySelectorAll("button")];
    expect(toolBtns.map((b) => b.textContent.trim())).toEqual(["交換", "並び替え"]);
    expect(new Set(toolBtns.map((b) => b.style.flex)).size, "操作ボタンの幅指定(flex)が揃っていない").toBe(1);

    click(tabs.querySelectorAll("button")[1]); // 中身タブへ
    await flush();
    [tabs, tools] = rowsOf();
    expect(tabs.querySelectorAll("button").length, "タブの行のボタン数が変わった").toBe(2);
    toolBtns = [...tools.querySelectorAll("button")];
    expect(toolBtns.map((b) => b.textContent.trim()), "中身タブの操作が同じ位置に出ていない").toEqual(["種類順", "入手順"]);
    expect(new Set(toolBtns.map((b) => b.style.flex)).size).toBe(1);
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
