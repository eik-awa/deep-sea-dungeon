// 回帰テスト(2026-11-22、レビュー「隊員以外の装備品(遺物)が変更できない」):
// 遺物枠が埋まっている時に収納の遺物をタップすると「遺物の枠が埋まっています」と出るだけで
// 付け替えられなかった。どれと入れ替えるかを選ぶ画面を出し、外した遺物は収納の同じ位置へ戻す
// (収納が満杯でも入れ替えられる)。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byExactText, click, flush, readGame, makeCrewFixture, baseGame, openItemsTab } from "./helpers.jsx";

describe("収納の遺物と装着中の遺物の入れ替え", () => {
  it("枠が埋まっている時に収納の遺物を選ぶと、入れ替え画面から付け替えられる", async () => {
    const equipped = { id: "r1", kind: "relic", relicId: "ballast", name: "均衡バラスト", desc: "d", rarity: "elite", asset: "ballast" };
    const spare = { id: "r2", kind: "relic", relicId: "starCore", name: "星核の欠片", desc: "d", rarity: "abyss", asset: "starCore" };
    const filler = Array.from({ length: 11 }, (_, i) => ({ id: `mk-${i}`, kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" }));
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], relics: [equipped], bag: [spare, ...filler] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "装備・収納", "button"));
    await flush();
    openItemsTab(container);
    await flush();
    click(byContainsText(container, "星核の欠片", ".sd-cell"));
    await flush();
    expect(container.textContent, "入れ替え画面が出ていない").toContain("どの遺物と入れ替える?");

    const swapCell = Array.from(container.querySelectorAll(".sd-cell")).find((el) => el.textContent.includes("均衡バラスト") && el.textContent.includes("これと入れ替える"));
    click(swapCell);
    await flush();

    const g = readGame();
    expect(g.relics.map((r) => r.id)).toEqual(["r2"]);
    expect(g.bag.some((x) => x.id === "r1"), "外した遺物が収納に戻っていない").toBe(true);
    expect(g.bag.length, "収納の数が変わっている(同じ位置に戻すはず)").toBe(12);
    expect(byExactText(container, "これと入れ替える")).toBeFalsy();
  });
});
