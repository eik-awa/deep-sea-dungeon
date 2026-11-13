// 回帰テスト: 「次へ進む」系のボタンが、以前はイベントカードの一番下(スクロールしないと
// 見えない位置)にしか無かった。画面下部の固定行動バーにも同じ操作を常時表示し、
// スクロールせずに押せるようにした。
// 2026-11-10追記: 当初は固定行動バーに加えてイベントカード側にも同じラベル・同じ操作の
// ボタンを残していたが、カードの内容が短い時は画面に同じボタンが2つ並んで見え、
// 壊れているように見える実バグになっていた(ユーザー指摘「ボタンが隠れる/UIが見にくい」の
// 調査中に発覚)。カード側の重複ボタンは撤去し、固定行動バー側だけを残した。
// 2026-11-10追記2: 「ボタンが小さいので中央に配置してほしい」という要望を受け、
// それまで .sd-acts-sub 行の右端に小さく(sm)同居させていたこのボタンを専用の行に分け、
// 通常サイズ・中央寄せにした。
// 2026-11-10追記3: 「画面下部の固定行動バーはカードから離れていて見づらい」という指摘を
// 受け、固定行動バー(.sd-acts)側のこのボタンは撤去し、各イベントカードの直下
// (.sd-field、スクロール領域内)に移した。そのため、以下のテストは検索範囲を
// .sd-acts から .sd-field に変更してある。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("イベントカード直下の次へ進むボタン", () => {
  it("残骸(wreck)フェーズで、カード直下の「降下を続ける」で深度が進む", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], depth: 5, nodes: ["wreck"], node: 0 });
    const { container } = await renderGame({ game });

    // sd-field(イベントカードが表示されるスクロール領域)配下のボタンを狙う。
    const bar = container.querySelector(".sd-field");
    expect(bar, "イベントカード領域(sd-field)が見つからない").toBeTruthy();
    const btn = byContainsText(bar, "降下を続ける", "button");
    expect(btn, "sd-field 内に「降下を続ける」が無い").toBeTruthy();
    click(btn);
    await flush(200);

    const g = readGame();
    expect(g.depth).toBe(6);
  });

  it("関所(gate)フェーズで未解決の間は、カード直下に「強行突破する」が出る", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "gate", eventDone: false, crew: [crew], depth: 5, nodes: ["gate"], node: 0 });
    const { container } = await renderGame({ game });

    const bar = container.querySelector(".sd-field");
    const btn = byContainsText(bar, "強行突破する", "button");
    expect(btn, "sd-field 内に「強行突破する」が無い").toBeTruthy();
    click(btn);
    await flush(200);

    const g = readGame();
    expect(g.eventDone).toBe(true);
  });

  it("制圧完了(spoils)フェーズで、カード直下の「先へ進む」でノードが進む", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], depth: 5, nodes: ["battle", "wreck"], node: 0, drops: [] });
    const { container } = await renderGame({ game });

    const bar = container.querySelector(".sd-field");
    const btn = byContainsText(bar, "先へ進む", "button");
    expect(btn, "sd-field 内に「先へ進む」が無い").toBeTruthy();
    click(btn);
    await flush(200);

    const g = readGame();
    expect(g.node).toBe(1);
  });
});
