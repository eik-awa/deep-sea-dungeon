// 回帰テスト: 姉妹作(ダンジョンローグ)のUIレビュー取り込み(2026-11-10)。
// 同種の消耗品を複数持っている時、1点ずつ別カードで並べると縦に長くなりすぎるため、
// 種類ごとに1枚へまとめて「名前 ×N」で表示する。使用・破棄は未ロックの個体から1点だけ
// 処理し、ロックは束ねて全部ON/OFFできる。収納の実データ(g.bag)自体は分割されたまま
// で、表示だけがまとまる。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byExactText, byAriaLabel, click, flush, readGame, makeCrewFixture, baseGame, openItemsTab } from "./helpers.jsx";

function medkits(n, overrides = {}) {
  return Array.from({ length: n }, (_, i) => ({
    id: `mk-${i}`, kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std",
    ...overrides,
  }));
}

describe("消耗品のスタック表示(同種まとめ)", () => {
  it("同じ消耗品を複数持っていると「名前 ×N」の1枚にまとまる", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: medkits(3), bagOpen: true });
    const { container } = await renderGame({ game });
    openItemsTab(container);
    await flush();

    expect(byContainsText(container, "救命キット ×3", ".sd-cell"), "3点が1枚のカードにまとまっていない").toBeTruthy();
    // 個別カードが3枚バラで出ていないことも確認
    const cells = Array.from(container.querySelectorAll(".sd-cell")).filter((el) => el.textContent.includes("救命キット"));
    expect(cells.length, "救命キットのカードが複数枚に分かれてしまっている").toBe(1);
  });

  it("1点だけの時は ×N を付けない", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: medkits(1), bagOpen: true });
    const { container } = await renderGame({ game });
    openItemsTab(container);
    await flush();

    expect(byContainsText(container, "救命キット", ".sd-cell"), "カードが見つからない").toBeTruthy();
    expect(container.textContent).not.toContain("×1");
  });

  it("スタックの「使う」は1点だけ消費し、残りはスタックに残る", async () => {
    const crew = makeCrewFixture({ hp: 50, maxHp: 100 });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: medkits(2), bagOpen: true });
    const { container } = await renderGame({ game });
    openItemsTab(container);
    await flush();

    click(byContainsText(container, "救命キット ×2", ".sd-cell"));
    await flush();
    click(byExactText(container, "このクルーに使う"));
    await flush();

    const g = readGame();
    expect(g.bag.length, "2点のうち1点だけ消費されるはず").toBe(1);
    expect(g.crew[0].hp).toBe(95);
  });

  it("スタックのロックは束ねてON/OFFされ、破棄は未ロックの1点だけに作用する", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: medkits(3), bagOpen: true });
    const { container } = await renderGame({ game });
    openItemsTab(container);
    await flush();

    const lockBtn = byAriaLabel(container, "ロックする", ".sd-lock-btn");
    expect(lockBtn, "スタックのロックボタンが見つからない").toBeTruthy();
    click(lockBtn);
    await flush();

    let g = readGame();
    expect(g.bag.every((x) => x.locked), "ロックが3点全部に束ねて効いていない").toBe(true);

    // 全部ロック中は破棄ボタンが無効化される
    const discardBtn = byContainsText(container, "ロック中", ".sd-btn.sm");
    expect(discardBtn, "全ロック時の破棄ボタン(ロック中表示)が見つからない").toBeTruthy();
    expect(discardBtn.disabled, "全ロック中なのに破棄ボタンが押せる").toBe(true);

    // 解除して1点だけ破棄できることを確認
    click(byAriaLabel(container, "ロックを解除", ".sd-lock-btn"));
    await flush();
    g = readGame();
    expect(g.bag.every((x) => !x.locked)).toBe(true);

    click(byContainsText(container, "破棄(1点)", "button"));
    await flush();
    g = readGame();
    expect(g.bag.length, "破棄は1点だけのはず").toBe(2);
  });
});
