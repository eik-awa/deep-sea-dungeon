// 回帰テスト: ボスを倒した直後(勝利の処理の途中)でアプリを閉じた中断セーブから起動すると、
// 勝利の処理をその場でやり直す(stuckAfterVictory)。このやり直しは meta の描画前に走るため、
// 以前は読み込んだ meta を見られず、
//  - 記憶結晶を受け取り済みの海域の主から、記憶結晶がもう一度落ちていた
//  - ラスボスのときは、船内ストレージが船倉拡張の分を無視して 50 個で切り捨てられていた
import { describe, it, expect } from "vitest";
import { renderGame, flush, readGame, readMeta, makeCrewFixture, makeGearFixture, baseGame } from "./helpers.jsx";

function deadBoss(overrides = {}) {
  return {
    id: "b1", bookId: "bossReef", name: "テストボス", asset: "bossReef",
    hp: 0, maxHp: 500, atk: 1, def: 0, weak: [], resist: [],
    boss: true, anomaly: false, scanned: true, charge: false, summoned: 0,
    burn: false, drain: false, stun: false, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0,
    ...overrides,
  };
}

describe("勝利の途中で閉じた中断セーブからのやり直し", () => {
  it("記憶結晶を受け取り済みの海域の主なら、やり直しでも記憶結晶は落ちない", async () => {
    const game = baseGame({
      phase: "battle", crew: [makeCrewFixture()], enemies: [deadBoss()],
      depth: 10, node: 0, nodes: ["boss"],
    });
    await renderGame({ meta: { checkpoint: 3, shards: 0, bossShardZones: [0] }, game, skipResume: true });
    await flush(200);
    const g = readGame();
    expect(g.phase).toBe("zoneClear");
    expect(g.drops.some((d) => d.itemId === "shard"), "受け取り済みの海域なのに記憶結晶がまた落ちている").toBe(false);
  });

  it("ラスボスのやり直しでも、船倉拡張の分まで船内ストレージを残す", async () => {
    const carried = Array.from({ length: 60 }, (_, i) => makeGearFixture({ id: `c${i}`, name: `預け品${i}` }));
    const game = baseGame({
      phase: "battle", crew: [makeCrewFixture()],
      enemies: [deadBoss({ bookId: "bossStar", asset: "bossStar", name: "最終ボス", final: true })],
      depth: 100, node: 0, nodes: ["boss"],
    });
    await renderGame({
      meta: { checkpoint: 10, clears: 0, shards: 0, bossShardZones: [9], skills: { storageI: true }, carried },
      game, skipResume: true,
    });
    await flush(200);
    const meta = readMeta();
    expect(meta.clears).toBe(1);
    expect(meta.carried.length, "船倉拡張(上限65)があるのに 50 個で切り捨てられている").toBeGreaterThanOrEqual(60);
  });
});
