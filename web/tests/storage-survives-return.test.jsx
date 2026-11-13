// 回帰テスト(実バグ・一括ロスト): 帰還・全滅の確定処理が、持ち帰り候補を「その潜航で
// 実際に触れた物(allSalvage(g))」だけから作り、確定時に meta.carried をその内容で
// 丸ごと上書きしていた。これにより、その潜航で一度も持ち出さなかった船内ストレージの
// 中身(leftoverStorage)が、帰還・全滅のたびに毎回まるごと消えていた。
// 修正: allSalvage/recommendStorage に既存ストレージ(meta.carried)を候補として渡し、
// 持ち帰り候補・確定後の meta.carried の両方に必ず含める。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("帰還・全滅をまたいでも、触れていない既存ストレージは消えない", () => {
  it("帰還(自主撤退)では、今回の潜航で一度も持ち出していない既存ストレージの品が残る", async () => {
    const existingItem = { id: "existing-1", kind: "item", itemId: "torpedo", name: "既存の魚雷", asset: "torpedo", rarity: "rare" };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: [], bagOpen: true });
    const { container } = await renderGame({ meta: { carried: [existingItem] }, game });

    click(byContainsText(container, "潜航をやめて母船へ戻る", "button"));
    await flush();
    const confirmBtn = byExactText(container, "この内容で帰還する");
    if (confirmBtn) { click(confirmBtn); await flush(); }

    const meta = readMeta();
    expect(meta.carried.some((x) => x.id === "existing-1"), "既存ストレージの品が帰還で消えている").toBe(true);
  });

  it("全滅でも、今回の潜航で一度も持ち出していない既存ストレージの品が残る", async () => {
    const existingItem = { id: "existing-2", kind: "item", itemId: "torpedo", name: "既存の魚雷2", asset: "torpedo", rarity: "rare" };
    const crew = [{
      id: "crew-1", kind: "crew", type: "diver", name: "テスト潜兵", rarity: "std",
      asset: "diver_shallow", band: "shallow", maxHp: 100, hp: 1, baseMaxHp: 100, atk: 999,
      gear: null, cd: 0, buffAtk: 0, guard: 0, down: false,
    }];
    const enemy = {
      id: "e1", bookId: "diagBook", name: "テスト敵", asset: "lanternfish",
      hp: 5000, maxHp: 5000, atk: 20, def: 0, weak: [], resist: [],
      poison: false, burn: false, drain: false, stun: false,
      scanned: false, paralyzed: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
    };
    const game = baseGame({ phase: "battle", crew, enemies: [enemy], turnIdx: 0 });
    const { container } = await renderGame({ meta: { reviveUsedThisRun: true, carried: [existingItem] }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1500);
    expect(container.textContent).toContain("全 滅");

    click(byExactText(container, "浮上する"));
    await flush();

    const meta = readMeta();
    expect(meta.carried.some((x) => x.id === "existing-2"), "既存ストレージの品が全滅で消えている").toBe(true);
  });
});
