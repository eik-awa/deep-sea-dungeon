// 回帰テスト(実バグ): 「海域を選んで再挑戦」で既にクリア済みの海域のボスを何度倒しても、
// 以前は毎回無条件で carrySlots(持ち帰り枠の永続上限)+1・残響片+3 が入り続け、
// 簡単な海域を周回するだけで難易度が無意味になっていた。
// その後の仕様変更で、ボス撃破からは carrySlots(継承枠)を一切増やさない方針に統一した
// (継承枠は異層コアというレアアイテムからのみ増える)。代わりに初回撃破の残響片(スキル
// ツリー通貨)を 3→6 に増額して、初回撃破の達成感を確保している。初回撃破時だけ満額の
// 残響片が入り、再撃破(checkpoint より手前の海域)では carrySlots は変わらず、残響片も
// ごくわずかしか得られないことを確認する。
// 2026-11-21: さらに渋くした。突破報酬の残響片(初回6・以降1)を廃止し、主が記憶結晶(残響片1)を
// 落とすのは「その海域で初めて倒した時の1回だけ」にした(meta.bossShardZones で記録。ダンジョン
// ローグの苔の心臓と同じ。何度倒しても重複しない)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

function bossFixture() {
  return {
    id: "b1", bookId: "bossReef", name: "テストボス", asset: "bossReef",
    hp: 1, maxHp: 500, atk: 1, def: 0, weak: [], resist: [],
    boss: true, anomaly: false, scanned: true, charge: false, summoned: 0,
    burn: false, drain: false, stun: false, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0,
  };
}

describe("ボス撃破報酬の周回対策", () => {
  it("その海域の主を初めて倒すと記憶結晶が1つだけ落ち、記録される。carrySlotsは変わらない", async () => {
    const crew = makeCrewFixture({ type: "harpoon", atk: 999 });
    const game = baseGame({
      phase: "battle", crew: [crew], enemies: [bossFixture()], turnIdx: 0,
      depth: 10, node: 0, nodes: ["boss"],
    });
    const { container } = await renderGame({ meta: { checkpoint: 1, carrySlots: 1, shards: 0 }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1200);

    const g = readGame();
    const meta = readMeta();
    expect(meta.carrySlots, "ボス撃破だけで carrySlots が増えてしまっている(継承枠は異層コアからのみ増える方針)").toBe(1);
    expect(g.drops.filter((d) => d.itemId === "shard").length, "初めての撃破なのに記憶結晶が1つ落ちていない").toBe(1);
    expect(meta.shards, "突破報酬の残響片が直接加算されている(廃止したはず)").toBe(0);
    expect(meta.bossShardZones, "記憶結晶を落とした海域が記録されていない").toContain(0);
  });

  it("記憶結晶を落とし済みの海域の主を再び倒しても、記憶結晶は落ちず残響片も増えない", async () => {
    const crew = makeCrewFixture({ type: "harpoon", atk: 999 });
    const game = baseGame({
      phase: "battle", crew: [crew], enemies: [bossFixture()], turnIdx: 0,
      depth: 10, node: 0, nodes: ["boss"],
    });
    // checkpoint=3 は「海域2まで既にクリア済み」。海域1(index 0)の記憶結晶は受け取り済み。
    const { container } = await renderGame({ meta: { checkpoint: 3, carrySlots: 1, shards: 0, bossShardZones: [0, 1] }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1200);

    const g = readGame();
    const meta = readMeta();
    expect(meta.carrySlots, "既にクリア済みの海域を周回しただけで carrySlots が増えてしまっている").toBe(1);
    expect(g.drops.some((d) => d.itemId === "shard"), "受け取り済みの海域なのに記憶結晶がまた落ちている").toBe(false);
    expect(meta.shards, "周回で残響片が増えている").toBe(0);
    // checkpoint 自体は据え置き(後退させない)
    expect(meta.checkpoint).toBe(3);
  });
});
