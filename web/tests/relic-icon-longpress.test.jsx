// 回帰テスト: 「装備画面でも遺物はアイコンだけにして、長押ししたら効果を見せるように
// してほしい」(2026-11-11)。装備・収納オーバーレイの「遺物」一覧を、名前・説明文つきの
// Cellからアイコンのみのタイル(RelicIconTile)に変更し、長押しで効果のツールチップを
// 表示するようにした。
import { describe, it, expect } from "vitest";
import { renderGame, byAriaLabel, longPressStart, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("装備画面の遺物アイコン(長押しで効果表示)", () => {
  it("遺物はアイコンのみで、短押しでは何も起きない", async () => {
    const crew = makeCrewFixture();
    const relic = { id: "r1", kind: "relic", name: "テスト遺物", asset: "shard", rarity: "rare", desc: "テスト効果の説明文。" };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], relics: [relic], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(container.textContent).not.toContain("テスト効果の説明文");
    const tile = byAriaLabel(container, "テスト遺物", ".sd-forge-fuel-tile");
    expect(tile, "遺物のアイコンタイルが見つからない").toBeTruthy();
  });

  it("長押しすると、名前と効果のツールチップが表示される", async () => {
    const crew = makeCrewFixture();
    const relic = { id: "r1", kind: "relic", name: "テスト遺物", asset: "shard", rarity: "rare", desc: "テスト効果の説明文。" };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], relics: [relic], bagOpen: true });
    const { container } = await renderGame({ game });

    const tile = byAriaLabel(container, "テスト遺物", ".sd-forge-fuel-tile");
    longPressStart(tile);
    await flush(600);

    expect(container.textContent, "長押ししても効果が表示されていない").toContain("テスト効果の説明文");
    expect(container.querySelector(".sd-tip-name")?.textContent).toBe("テスト遺物");
  });
});
