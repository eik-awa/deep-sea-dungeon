// 回帰テスト: 「ステージの切れ目に新しいステージへ切り替わったとわかるカットを入れて」
// (2026-11-12)。深度ゲージの小さい通知(sd-depth-notice、深度が上がるたび毎回出る)とは別に、
// 海域(ステージ)そのものが切り替わった瞬間だけ、専用の全画面カット(.sd-zone-cut)を挟む
// ようにした。タップで早送り(スキップ)できる。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("海域が切り替わった時の全画面カット", () => {
  it("海域の境目(深度10→11)を越えると、新しい海域名のカットが出る", async () => {
    const crew = makeCrewFixture();
    // 深度10(薄明層の最終層)のspoilsからdropsなしで進むと、深度11(珊瑚礁址)へ
    // 直接ボス層(nodes.length===1)を経ずに入るよう、あえて通常ノード構成にする。
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [crew], drops: [],
      depth: 10, node: 0, nodes: ["battle"],
    });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "深度", "button"));
    await flush();

    const cut = container.querySelector(".sd-zone-cut");
    expect(cut, "海域切り替えのカットが出ていない").toBeTruthy();
    expect(cut.textContent, "新しい海域名(珊瑚礁址)が表示されていない").toContain("珊瑚礁址");
    expect(cut.textContent).toContain("海 域 2");
  });

  it("同じ海域内の深度上昇(境目を越えない)では、海域カットは出ない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [crew], drops: [],
      depth: 5, node: 0, nodes: ["battle", "wreck"],
    });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "先へ進む", "button"));
    await flush();

    expect(container.querySelector(".sd-zone-cut"), "海域内の移動なのにカットが出てしまっている").toBeFalsy();
  });

  it("カットはタップすると早送り(スキップ)できる", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [crew], drops: [],
      depth: 10, node: 0, nodes: ["battle"],
    });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "深度", "button"));
    await flush();
    const cut = container.querySelector(".sd-zone-cut");
    expect(cut).toBeTruthy();

    click(cut);
    await flush();
    expect(container.querySelector(".sd-zone-cut"), "タップしても消えない").toBeFalsy();
  });
});
