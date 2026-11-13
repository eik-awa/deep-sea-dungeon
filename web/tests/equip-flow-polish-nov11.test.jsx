// 回帰テスト: 2026-11-11の装備フロー改善まとめ。
// - 装備(武器含む)を個別にタップして収納できた時、そのまま「誰に装着する?」ピッカーが
//   自動で開く(収納が満杯で収納できなかった時は開かない。「すべて回収」は対象外)。
// - クルーカードの未装備(空欄)アイコンをタップすると、収納にあるその枠の候補が
//   アイコンタイルで並び、タップで直接装着できる。
// - 「誰に装着する?」「どれを装着する?」はどちらもタップ即装着のアイコンタイル
//   (.sd-equip-tile)で、専用の確定ボタンは無い。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byExactText, byAriaLabel, click, flush, readGame, makeCrewFixture, baseGame, openItemsTab, openEquipTab } from "./helpers.jsx";

describe("装備を手に入れたら装着できる画面に遷移", () => {
  it("戦利品の装備を個別にタップして回収すると、そのまま「誰に装着する?」が開く", async () => {
    const crew = makeCrewFixture({ gear: null });
    const gear = { id: "g1", kind: "gear", slot: "suit", band: "shallow", name: "見つけた装備", rarity: "std", asset: "suit_shallow_1", hp: 10, atk: 0, def: 1 };
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], drops: [gear], bag: [] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "見つけた装備", ".sd-cell"));
    await flush();

    expect(byExactText(container, "誰に装着する?", "h2"), "回収と同時に装着ピッカーが開いていない").toBeTruthy();
    const g = readGame();
    expect(g.bag.some((x) => x.id === "g1"), "装備が収納に入っていない").toBe(true);
  });

  it("収納が満杯で収納できなかった時は、ピッカーを開かない", async () => {
    const crew = makeCrewFixture({ gear: null });
    const filler = Array.from({ length: 12 }, (_, i) => ({
      id: `f${i}`, kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std",
    }));
    const gear = { id: "g1", kind: "gear", slot: "suit", band: "shallow", name: "見つけた装備", rarity: "std", asset: "suit_shallow_1", hp: 10, atk: 0, def: 1 };
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], drops: [gear], bag: filler });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "見つけた装備", ".sd-cell"));
    await flush();

    expect(byExactText(container, "誰に装着する?", "h2"), "収納できていないのにピッカーが開いている").toBeFalsy();
    const g = readGame();
    expect(g.drops.some((d) => d.id === "g1"), "満杯なのにドロップ欄から消えている").toBe(true);
  });

  it("「すべて回収」では装着ピッカーが開かない(連続で開くと煩わしいため)", async () => {
    const crew = makeCrewFixture({ gear: null });
    const gearA = { id: "g1", kind: "gear", slot: "suit", band: "shallow", name: "装備A", rarity: "std", asset: "suit_shallow_1", hp: 10, atk: 0, def: 1 };
    const gearB = { id: "g2", kind: "gear", slot: "suit", band: "shallow", name: "装備B", rarity: "std", asset: "suit_shallow_1", hp: 5, atk: 0, def: 1 };
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [crew], drops: [gearA, gearB], bag: [] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "すべて回収", "button"));
    await flush();

    expect(byExactText(container, "誰に装着する?", "h2")).toBeFalsy();
    const g = readGame();
    expect(g.bag.length, "すべて回収で2点とも収納に入っていない").toBe(2);
  });
});

describe("クルーの空欄(未装備)アイコンから装着", () => {
  it("未装備の装備欄をタップすると、収納にある候補がアイコンタイルで並び、タップで装着できる", async () => {
    const crew = makeCrewFixture({ gear: null, weapon: null });
    const gear = { id: "g1", kind: "gear", slot: "suit", band: "shallow", name: "予備の装備", rarity: "std", asset: "suit_shallow_1", hp: 10, atk: 0, def: 1 };
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "予備の武器", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 6, def: 0 };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [gear, weapon], bagOpen: true });
    const { container } = await renderGame({ game });
    openEquipTab(container);
    await flush();

    const emptySlot = byAriaLabel(container, "装備なし(タップで装着)");
    expect(emptySlot, "未装備の空欄ボタンが見つからない").toBeTruthy();
    click(emptySlot);
    await flush();

    expect(byExactText(container, "どれを装着する?", "h2"), "どれを装着するかのピッカーが開いていない").toBeTruthy();
    // weaponスロットの候補(予備の武器)は出ず、装備(suit)の候補だけが出るはず
    expect(byContainsText(container, "予備の装備", ".sd-equip-tile"), "装備候補のタイルが見つからない").toBeTruthy();
    expect(byContainsText(container, "予備の武器", ".sd-equip-tile"), "武器候補まで混ざって出てしまっている").toBeFalsy();

    click(byContainsText(container, "予備の装備", ".sd-equip-tile"));
    await flush();

    const g = readGame();
    expect(g.crew[0].gear?.id, "装備が装着されていない").toBe("g1");
    expect(g.bag.some((x) => x.id === "g1"), "装着したのに収納に残っている").toBe(false);
  });

  it("収納に候補が無ければ、その旨が案内される", async () => {
    const crew = makeCrewFixture({ gear: null, weapon: null });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });
    openEquipTab(container);
    await flush();

    click(byAriaLabel(container, "装備なし(タップで装着)"));
    await flush();

    expect(container.textContent).toContain("収納に装備がありません");
  });
});
