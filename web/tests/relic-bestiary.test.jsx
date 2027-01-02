// 回帰テスト: 観測記録(図鑑)の遺物の記録(2027-01-02、レビュー「遺物図鑑がほしい」への対応)。
// 潜航中に手に入れた遺物(装着中・収納の中)は meta.relicSeen に永続登録され、図鑑の
// 「遺物」から名前と説明を読める。まだ手に入れていない遺物は「???」のまま。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("遺物の記録", () => {
  it("装着中の遺物と収納の中の遺物が、図鑑の記録に残る", async () => {
    const worn = { id: "r1", kind: "relic", relicId: "ballast", name: "均衡バラスト", rarity: "elite", asset: "ballast" };
    const inBag = { id: "r2", kind: "relic", relicId: "gillFilter", name: "鰓濾過器", rarity: "std", asset: "gillFilter" };
    const game = baseGame({ crew: [makeCrewFixture()], relics: [worn], bag: [inBag] });
    await renderGame({ game });
    await flush(100);
    const meta = readMeta();
    expect(meta.relicSeen?.ballast, "装着中の遺物が記録されていない").toBe(true);
    expect(meta.relicSeen?.gillFilter, "収納の中の遺物が記録されていない").toBe(true);
    expect(meta.relicSeen?.starCore, "手に入れていない遺物まで記録されている").toBeFalsy();
  });

  it("図鑑の「遺物」から、記録した遺物の説明を読める。未記録の遺物は ??? になる", async () => {
    const { container } = await renderGame({ meta: { roster: ["harpoon"], relicSeen: { ballast: true } } });
    click(byContainsText(container, "図鑑", ".sd-hometab"));
    await flush();
    const card = [...container.querySelectorAll(".sd-bst-zcard")].find((el) => el.textContent.includes("遺物"));
    expect(card, "遺物のカードが無い").toBeTruthy();
    expect(card.textContent).toContain("記録 1/15");
    click(card);
    await flush();
    const cells = [...container.querySelectorAll(".sd-bst-cell")];
    expect(cells.length).toBe(15);
    expect(cells.filter((c) => c.textContent.includes("???")).length).toBe(14);
    click(cells.find((c) => c.textContent.includes("均衡バラスト")));
    await flush();
    expect(container.textContent, "遺物の説明が出ていない").toContain("クルー全員の最大HP+12%");
  });
});
