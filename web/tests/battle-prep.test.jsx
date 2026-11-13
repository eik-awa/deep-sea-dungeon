// 回帰テスト: 「準備」フェーズ(phase:"prep")は、戦闘前に装備・収納を自由に開けてから
// プレイヤーが任意のタイミングで戦闘を開始できるようにする仕組み。
// 2026-11-09: 元は「そのレイヤー最初の戦闘」全てに挟んでいたが、「反応を検知みたいな
// 装備確認はボス前だけでいい」という要望を受け、ボス戦の直前(kind:"boss")だけに
// 限定した(通常戦闘はいきなり始まる)。
// 2026-11-10: 「潜ってすぐの戦いでも装備を整えたい」という要望を受け、潜航開始直後
// (enterNodeのisDiveStart)だけは例外とし、通常戦闘でも準備フェーズを挟むようにした。
// レイヤー移動時の「そのレイヤー最初の戦闘」には適用されない(そこは2026-11-09の方針どおり)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, byAriaLabel, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("戦闘前の準備フェーズ(ボス戦+潜航開始直後)", () => {
  it("新しく潜航を開始すると、通常戦闘でも準備フェーズを挟んでから battle になる", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 1 } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();
    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    let g = readGame();
    expect(g.phase, "潜航開始直後なのに準備フェーズを挟んでいない").toBe("prep");
    expect(g.enemies.length, "準備フェーズなのに敵が生成されてしまっている").toBe(0);

    click(byExactText(container, "戦闘を開始する →"));
    await flush(200);

    g = readGame();
    expect(g.phase, "「戦闘を開始する」を押しても battle にならない").toBe("battle");
    expect(g.enemies.length, "battle になったのに敵が生成されていない").toBeGreaterThan(0);
  });

  it("深度9の最後のノードを終えてボス層(深度10)へ入ると準備フェーズになる", async () => {
    const crew = makeCrewFixture();
    // phase:"spoils"(戦闘勝利直後の回収画面)でdropsが無い状態から「進む」を押すと、
    // そのまま nextNode が呼ばれて次の深度へ進む(このテストでは実際の戦闘は行わない)。
    const game = baseGame({ phase: "spoils", drops: [], crew: [crew], depth: 9, node: 2, nodes: ["battle", "wreck", "battle"] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "へ ↓", "button"));
    await flush(200);

    const g = readGame();
    expect(g.depth, "深度がボス層(10)まで進んでいない").toBe(10);
    expect(g.phase, "ボス層に入ったのに準備フェーズを挟んでいない").toBe("prep");
    expect(g.enemies.length, "準備フェーズなのにボスが生成されてしまっている").toBe(0);
    expect(container.textContent).toContain("戦闘を開始する");
  });

  it("準備フェーズでは装備の着脱ができ、「戦闘を開始する」を押すとボスが生成されて battle になる", async () => {
    const gear = { id: "gear-1", kind: "gear", slot: "suit", band: "shallow", name: "テスト装備", rarity: "std", asset: "suit_shallow_1", hp: 5, atk: 0, def: 1 };
    const crew = makeCrewFixture({ gear });
    const game = baseGame({ phase: "prep", crew: [crew], enemies: [], depth: 10, node: 0, nodes: ["boss"] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "装備・収納", ".sd-btn"));
    await flush();
    // 戦闘中は出ない「外して収納」(装備アイコンをタップして開く詳細シート内のボタン)が、
    // 準備フェーズでは操作できるはず
    click(byAriaLabel(container, "装備: テスト装備"));
    await flush();
    const unequipBtn = byAriaLabel(container, "装備を外して収納");
    expect(unequipBtn, "準備フェーズなのに装備の着脱ができない").toBeTruthy();
    click(unequipBtn);
    await flush();
    let g = readGame();
    expect(g.crew[0].gear, "準備フェーズで装備を外せていない").toBeNull();

    // 戦闘を開始する(準備カード側のボタン。2026-11-10以前は固定行動バー側にも同じ操作の
    // 重複ボタンがあったが、見た目が二重に出る実バグだったため撤去し、こちらだけが残った)
    const startBtn = byExactText(container, "戦闘を開始する →");
    expect(startBtn, "「戦闘を開始する」ボタンが見つからない").toBeTruthy();
    click(startBtn);
    await flush(200);

    g = readGame();
    expect(g.phase, "「戦闘を開始する」を押しても battle にならない").toBe("battle");
    expect(g.enemies.length, "戦闘開始時に敵が生成されていない").toBeGreaterThan(0);
  });

  it("同じレイヤー内の2戦目(準備を経ずに前のイベントから直接続く戦闘)は準備フェーズを挟まない", async () => {
    // node=1(mid イベント)から node=2(2戦目の battle)へ進む場合は、直前のイベントノードで
    // 既に装備整理の機会があったため、準備フェーズは不要(対象は「レイヤー最初の戦闘」のみ)。
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], depth: 5, node: 1, nodes: ["battle", "wreck", "battle"] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "降下を続ける", "button"));
    await flush(200);

    const g = readGame();
    expect(g.phase, "2戦目にまで準備フェーズが挟まってしまっている").toBe("battle");
  });

  it("深度が切り替わっても、次がボス層でなければ準備フェーズを挟まない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "supply", eventDone: true, crew: [crew], depth: 5, node: 2, nodes: ["battle", "wreck", "supply"] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "降下を続ける", "button"));
    await flush(200);

    const g = readGame();
    expect(g.depth, "深度が進んでいない").toBe(6);
    expect(g.phase, "ボス層ではない通常戦闘に準備フェーズが挟まってしまっている").toBe("battle");
  });
});
