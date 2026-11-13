// 回帰テスト: 姉妹作(ダンジョンローグ)のUIレビュー取り込み(2026-11-10)。
// 「戦闘後にすぐ回復したい」対応として、準備フェーズ・戦利品回収フェーズでは
// 全画面の収納(装備・収納)を開かずに、回復・支援系の消耗品をその場でタップして
// 使えるクイック使用アイコン行(QuickUseRow)を追加した。
// 攻撃(torpedo)・防御(coolant)は戦闘専用の効果のため、この行には出さない。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("クイック使用アイコン行(QuickUseRow)", () => {
  it("準備フェーズで回復キットをタップすると、収納を開かず対象選択に進む", async () => {
    const crew = makeCrewFixture({ hp: 50, maxHp: 100 });
    const medkit = { id: "mk-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const torpedo = { id: "tp-1", kind: "item", itemId: "torpedo", name: "小型魚雷", asset: "torpedo", rarity: "std" };
    const game = baseGame({ phase: "prep", crew: [crew], enemies: [], depth: 10, node: 0, nodes: ["boss"], bag: [medkit, torpedo] });
    const { container } = await renderGame({ game });

    expect(container.textContent, "クイック使用行の見出しが出ていない").toContain("回復・支援をすぐ使う");
    expect(byContainsText(container, "救命キット", "button"), "回復キットのクイック使用ボタンが無い").toBeTruthy();
    expect(byContainsText(container, "小型魚雷", "button"), "戦闘専用の魚雷まで表示されている").toBeFalsy();

    click(byContainsText(container, "救命キット", "button"));
    await flush();

    expect(container.textContent, "対象選択オーバーレイが出ていない").toContain("誰に使う?");
    let g = readGame();
    expect(g.bagOpen, "収納オーバーレイが開いてしまっている").toBe(false);
    expect(g.bag.some((x) => x.id === "mk-1"), "対象を選ぶ前なのにもう消費されている").toBe(true);

    // 2026-11-11: 「回復したら鞄に戻ってしまう」の回帰ガード。クイック使用行経由(収納を
    // 開かずに使った)時は、対象を選んで回復が終わった後も収納画面に遷移しないはず。
    click(byContainsText(container, "このクルーに使う", "button"));
    await flush();

    g = readGame();
    expect(g.bagOpen, "クイック使用のはずなのに回復後に収納画面へ戻ってしまっている").toBe(false);
    expect(g.crew[0].hp).toBeGreaterThan(50);
  });

  it("制圧完了(spoils)フェーズでも、持っている回復系アイテムをその場で使える", async () => {
    const crew = makeCrewFixture({ hp: 50, maxHp: 100 });
    const serum = { id: "sr-1", kind: "item", itemId: "serum", name: "深海血清", asset: "serum", rarity: "std" };
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], bag: [serum], drops: [], nodes: ["battle"], node: 0 });
    const { container } = await renderGame({ game });

    const btn = byContainsText(container, "深海血清", "button");
    expect(btn, "spoilsフェーズにクイック使用ボタンが出ていない").toBeTruthy();
    click(btn);
    await flush();

    const g = readGame();
    expect(g.crew[0].hp).toBeGreaterThan(50); // healAll で全員回復
    expect(g.bag.some((x) => x.id === "sr-1"), "healAllはクイック使用で即消費されるはず").toBe(false);
  });

  it("回復・支援系のアイテムを持っていない時は行自体が出ない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], bag: [], drops: [], nodes: ["battle"], node: 0 });
    const { container } = await renderGame({ game });

    expect(container.textContent).not.toContain("回復・支援をすぐ使う");
  });

  it("同じ消耗品を複数持っていると、1つのボタンに「×N」バッジでまとまる", async () => {
    const crew = makeCrewFixture({ hp: 50, maxHp: 100 });
    const medkits = [
      { id: "mk-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" },
      { id: "mk-2", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" },
      { id: "mk-3", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" },
    ];
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], bag: medkits, drops: [], nodes: ["battle"], node: 0 });
    const { container } = await renderGame({ game });

    const buttons = Array.from(container.querySelectorAll("button")).filter((b) => b.textContent.includes("救命キット"));
    expect(buttons.length, "同じ消耗品が複数ボタンに分かれてしまっている").toBe(1);
    expect(buttons[0].textContent).toContain("×3");

    click(buttons[0]);
    await flush();

    expect(container.textContent, "対象選択オーバーレイが出ていない").toContain("誰に使う?");
    const g = readGame();
    expect(g.bag.length, "1点だけ対象選択に渡り、残りはまだ収納にあるはず").toBe(3);
  });
});
