// 回帰テスト: 「戦闘画面で遺物の記載はしなくていい」という要望を受け、戦闘中(phase:"battle")は
// 遺物に関する表示を一切出さないようにした(遺物の着脱自体が戦闘外限定のため、戦闘中に見せても
// 確認のしようがなく意味が薄い)。
// - 戦闘中の行動バー: 装着中の遺物数チップ(「遺N/relicN」)を出さない。
// - 戦闘中の装備・収納画面: 装着中の遺物一覧(「遺物 (N/relicN)」)を出さない。
// - 戦闘中の装備・収納画面: 未装着で収納に入っている遺物も、読み取り専用の「装備」一覧には出さない。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

const relic = { id: "r1", kind: "relic", relicId: "echoDrive", name: "反響機関", desc: "d", rarity: "deep" };

describe("戦闘中は遺物の表示を出さない", () => {
  it("戦闘中の行動バーに遺物数チップが出ない", async () => {
    const crew = makeCrewFixture();
    const boss = { id: "b1", bookId: "bossKraken", name: "テストボス", asset: "bossKraken", hp: 500, maxHp: 500, atk: 1, def: 0, weak: [], resist: [], boss: true, anomaly: false, scanned: true, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0 };
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [boss], turnIdx: 0, relics: [relic] });
    const { container } = await renderGame({ game });

    expect(container.textContent, "戦闘中の行動バーに遺物数チップが残っている").not.toMatch(/遺\d+\/\d+/);
  });

  it("戦闘中の装備・収納画面に装着中の遺物一覧が出ない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [], relics: [relic], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(container.textContent, "戦闘中なのに遺物一覧ラベルが表示されている").not.toContain("遺物 (");
    expect(container.textContent, "戦闘中なのに装着中の遺物名が表示されている").not.toContain(relic.name);
  });

  it("戦闘終了後(戦闘外)は装着中の遺物一覧が表示される(隠すのは戦闘中だけ)", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], relics: [relic], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(container.textContent, "戦闘外なのに遺物一覧が表示されていない").toContain("遺物 (");
    expect(container.textContent).toContain(relic.name);
  });

  it("戦闘中は未装着(収納にある)遺物も読み取り専用の一覧に出ない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [], bag: [relic], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(container.textContent, "戦闘中なのに未装着の遺物名が表示されている").not.toContain(relic.name);
  });
});
