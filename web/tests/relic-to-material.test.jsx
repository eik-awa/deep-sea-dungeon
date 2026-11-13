// 回帰テスト: 遺物は「帰還することによって強化素材(meta.forgeMaterial)に変わる」仕様
// (2026-11-06)。全滅が確定した瞬間(finalizeLost)に、その時点で持っていた遺物のレア度
// ぶんの強化素材が一度だけ加算される。帰還(NewGameReviewOverlay経由)での変換は
// newgame-review-pick.test.jsx で検証済み。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readMeta, baseGame } from "./helpers.jsx";

function wipeSetupWithRelics(relics) {
  // 攻撃を耐えるほど硬く、反撃で確実に1発で沈める敵。クルーはHP1で確実に戦闘不能になる。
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
  return baseGame({ phase: "battle", crew, enemies: [enemy], turnIdx: 0, relics });
}

describe("遺物 → 強化素材(全滅確定時)", () => {
  it("全滅が確定した瞬間、持っていた遺物がレア度ぶんの強化素材に一度だけ変換される", async () => {
    const relics = [
      { id: "relic-1", kind: "relic", relicId: "coilHeart", name: "螺旋の心臓", desc: "d", rarity: "rare" },
      { id: "relic-2", kind: "relic", relicId: "tideGlass", name: "潮汐硝子", desc: "d", rarity: "elite" },
    ];
    const game = wipeSetupWithRelics(relics);
    const { container } = await renderGame({ meta: { reviveUsedThisRun: true, forgeMaterial: 0 }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1500);

    expect(container.textContent).toContain("全 滅");
    // rare(rarityIdx 2) → relicMaterialValue 3, elite(rarityIdx 1) → relicMaterialValue 2, 合計5
    expect(readMeta().forgeMaterial, "全滅確定時に遺物が強化素材へ変換されていない").toBe(5);
  });

  it("遺物を持っていなければ強化素材は変化しない", async () => {
    const game = wipeSetupWithRelics([]);
    const { container } = await renderGame({ meta: { reviveUsedThisRun: true, forgeMaterial: 7 }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1500);

    expect(container.textContent).toContain("全 滅");
    expect(readMeta().forgeMaterial).toBe(7);
  });
});
