// 回帰テスト(2026-11-21): 海域突破(ボス撃破)の画面でも2倍物資の広告を出す。
// 以前は2倍物資の案内が戦利品画面(spoils)にしか無く、ボス撃破=海域突破(zoneClear)では
// 一度も出ていなかった。広告成功で「主の戦利品(装備・遺物)をもう1セット」。
// 主の記憶結晶は各海域で初めて倒した時の1つだけ(重複させない)なので、追加分には含めない。
import { describe, it, expect } from "vitest";
import { renderGame, flush, readGame, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

function deadBoss() {
  return {
    id: "boss1", bookId: "bossKraken", name: "薄明の触手体", asset: "bossKraken",
    hp: 0, maxHp: 300, atk: 1, def: 0, weak: [], resist: [], boss: true, anomaly: false, final: false,
    scanned: true, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, charge: false, summoned: 0, counted: true,
    summons: [], chargeLine: "", bigLine: "", summonLine: "",
  };
}

describe("海域突破画面の2倍物資広告", () => {
  it("未視聴なら「広告を見て主の戦利品をもう一度」の案内が出る", async () => {
    const game = baseGame({ depth: 10, phase: "zoneClear", crew: [makeCrewFixture()], enemies: [deadBoss()], drops: [], zoneShards: 6 });
    const { container } = await renderGame({ game });
    expect(container.textContent, "海域突破画面に2倍物資の案内が出ていない").toContain("広告を見て主の戦利品");
  });

  it("広告成功で主の戦利品(装備・遺物)がもう1セット増え、記憶結晶・残響片は増えない", async () => {
    const game = baseGame({ depth: 10, phase: "zoneClear", crew: [makeCrewFixture()], enemies: [deadBoss()], drops: [], zoneShards: 6, rewardAdPending: "double" });
    const { container } = await renderGame({ meta: { shards: 0 }, game });

    window.__onRewardAdResult__("double", true);
    window.__onRewardAdResult__("double", true); // 二重発火しても1回分だけ
    await flush(200);

    const g = readGame();
    const meta = readMeta();
    expect(meta.shards, "広告で残響片が加算されている").toBe(0);
    expect(g.doubleClaimed).toBe(true);
    expect(g.drops.length, "主の戦利品が追加されていない").toBeGreaterThan(0);
    expect(g.drops.some((d) => d.itemId === "shard"), "主の記憶結晶が重複して追加されている").toBe(false);
    expect(container.textContent, "受け取り済みなのに案内がまだ出ている").not.toContain("広告を見て主の戦利品");
  });
});
