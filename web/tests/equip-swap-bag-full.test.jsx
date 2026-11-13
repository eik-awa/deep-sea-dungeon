// 回帰テスト: 「袋がまんぱんの時は武器を袋にしまえないのでエラーが出るようにしてほしい」
// (2026-11-12)。装備の入れ替え(equipGearTo)は、外れた方(old)を収納へ戻す時も
// unequipGear(「外して収納」)と同じ満杯チェックを通す。通常は新しい方を収納から
// 1点減らすため満杯になることは無いが、将来bagCapが潜航中に縮む変更が入っても
// 収納の上限を超えて追加されないよう、安全網として同じ仕様で拒否する。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, readGame, makeCrewFixture, baseGame, openItemsTab } from "./helpers.jsx";

describe("収納満杯時の装備入れ替え", () => {
  it("外れる武器を収納へ戻せない(満杯)場合、入れ替え自体を拒否してエラーを表示する", async () => {
    const oldWeapon = { id: "w-old", kind: "gear", slot: "weapon", band: "shallow", name: "旧武器", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 3, def: 0 };
    const newWeapon = { id: "w-new", kind: "gear", slot: "weapon", band: "shallow", name: "新武器", rarity: "std", asset: "weapon_shallow_2", hp: 0, atk: 8, def: 0 };
    const crew = makeCrewFixture({ weapon: oldWeapon });
    // bagCap(既定12)をすでに超えた状態(13点、新武器を含む)を直接構成する。
    // 通常のUI操作ではここまで増えないが、将来bagCapが動的に縮む変更が入った場合の
    // 安全網として機能するかを確認する。
    const filler = Array.from({ length: 12 }, (_, i) => ({
      id: `filler-${i}`, kind: "item", itemId: "medkit", name: `詰め物${i}`, asset: "medkit", rarity: "std",
    }));
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [...filler, newWeapon], bagOpen: true });
    const { container } = await renderGame({ game });
    openItemsTab(container);
    await flush();

    click(byContainsText(container, newWeapon.name, ".sd-cell"));
    await flush();
    const equipTile = byContainsText(container, crew.name, ".sd-equip-tile");
    expect(equipTile, "装着先タイルが見つからない").toBeTruthy();
    click(equipTile);
    await flush();

    expect(container.textContent, "満杯時のエラーメッセージが表示されていない").toContain("収納がいっぱいです");

    const g = readGame();
    expect(g.crew[0].weapon?.id, "満杯なのに入れ替わってしまっている").toBe("w-old");
    expect(g.bag.some((x) => x.id === "w-new"), "新武器が収納から消えてしまっている").toBe(true);
    expect(g.bag.length, "収納の点数が変わってしまっている").toBe(13);
  });
});
