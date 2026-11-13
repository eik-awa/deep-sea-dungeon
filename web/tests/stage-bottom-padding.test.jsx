// 回帰テスト(実バグ): 潜航中は下部タブバー(HomeTabBar)を非表示にしたが、
// .sd-stage側がタブバーぶんの下余白(84px)を常に確保したままだったため、
// ログ(戦闘画面)の下に意味のない空白ができていた。タブバーを実際に表示する場面
// (帰還・全滅・エンディング)だけその余白を確保し、戦闘・道中イベントでは
// 確保しない(.sd-stage-no-tabbar)ようにした。
//
// 2026-11-09追記(実バグ): ゾーン選択・出航編成画面は「タブバーを表示しない」前提で
// .sd-stage-no-tabbarを付けたままフッターボタン(「この編成で潜航する」等)を画面最下部に
// 固定していたが、その後の変更でこれらの画面にも下部タブバー(HomeTabBar)が常時表示される
// ようになっていた。前提が崩れたのに.sd-stage-no-tabbarだけ残ったため、フッターボタンが
// position:fixedのタブバーの裏に隠れて押せなくなっていた。両画面とも.sd-stage-no-tabbarを
// 外し(タブバーぶんの84pxを確保)、タブバーの「メイン」が戻る操作を兼ねるため画面専用の
// 「← 戻る」ボタンは撤去した。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("タブバーを表示しない画面では、そのぶんの下余白を確保しない", () => {
  it("戦闘中(タブバー非表示)は .sd-stage-no-tabbar が付く", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()] });
    const { container } = await renderGame({ game });
    const stage = container.querySelector(".sd-stage");
    expect(stage, ".sd-stageが見つからない").toBeTruthy();
    expect(stage.classList.contains("sd-stage-no-tabbar"), "潜航中なのに余白を確保したままになっている").toBe(true);
  });

  it("帰還画面(タブバー表示あり)は .sd-stage-no-tabbar が付かない", async () => {
    const game = baseGame({ phase: "return", eventDone: true, crew: [makeCrewFixture()] });
    const { container } = await renderGame({ game });
    const stage = container.querySelector(".sd-stage");
    expect(stage.classList.contains("sd-stage-no-tabbar"), "タブバーが出ているのに余白を確保していない").toBe(false);
  });

  it("ゾーン選択画面は下部タブバーが常時表示され、.sd-stage-no-tabbarは付かずタブバーぶんの余白を確保する", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 3 } });
    click(byExactText(container, "海域を選んで再挑戦"));
    await flush();
    const stage = container.querySelector(".sd-stage");
    expect(stage.classList.contains("sd-stage-no-tabbar"), "タブバーが表示されているのに余白を確保していない").toBe(false);
    expect(container.querySelector(".sd-hometabs"), "ゾーン選択画面にタブバーが表示されていない").toBeTruthy();
  });

  it("出航編成画面は下部タブバーが常時表示され、.sd-stage-no-tabbarは付かず決定ボタンがタブバーの裏に隠れない", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 3 } });
    click(byContainsText(container, "潜 航", "button"));
    await flush();
    const stage = container.querySelector(".sd-stage");
    expect(stage.classList.contains("sd-stage-no-tabbar"), "タブバーが表示されているのに余白を確保していない").toBe(false);
    expect(container.querySelector(".sd-hometabs"), "出航編成画面にタブバーが表示されていない").toBeTruthy();
    expect(byExactText(container, "この編成で潜航する ↓"), "出航ボタンが見つからない").toBeTruthy();
  });
});
