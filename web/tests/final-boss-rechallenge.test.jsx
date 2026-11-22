// 回帰テスト(実バグ): 海域10(最終海域)は、その先に海域11が無いため meta.checkpoint が
// 10のまま据え置かれ続ける。これを「海域を選んで再挑戦」のロック判定(checkpoint-1 と
// 海域インデックスの比較)にそのまま使うと、
//   a) 海域10のボスを一度倒した後、「海域を選んで再挑戦」画面で海域10が永遠にロックされた
//      ままになり、二度と選べなくなる(エンディングを見た後、最終ボスに再挑戦できない)。
//   b) 逆に victory() 内の firstClear 判定(zone >= checkpoint)は再挑戦でも常に真になり、
//      最終ボスだけは何度倒しても毎回満額の残響片が入り続けてしまう(周回対策が効かない)。
// meta.clears(周回クリア回数。victory() の zone>=10 分岐でのみ加算)を使って、海域10だけは
// 別途「初回かどうか」を判定するよう修正した。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

function finalBossFixture() {
  return {
    id: "b1", bookId: "bossStar", name: "最終ボス", asset: "bossStar",
    hp: 1, maxHp: 500, atk: 1, def: 0, weak: [], resist: [],
    boss: true, anomaly: false, scanned: true, charge: false, summoned: 0, final: true,
    burn: false, drain: false, stun: false, paralyzed: 0, burning: 0, exposed: 0,
  };
}

describe("最終海域(海域10)の再挑戦", () => {
  it("一度もクリアしていない(clears=0)うちは、海域選択で海域10がロックされている", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 10, clears: 0 } });
    click(byExactText(container, "海域を選んで再挑戦"));
    await flush();
    const zone10 = byContainsText(container, "海域 10", "button");
    expect(zone10, "海域10のボタンが見つからない").toBeTruthy();
    expect(zone10.className, "まだクリアしていないのにロックされていない").toContain("locked");
  });

  it("海域10をクリア(clears>=1)した後は、海域選択で海域10を再挑戦として選べる", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 10, clears: 1 } });
    click(byExactText(container, "海域を選んで再挑戦"));
    await flush();
    const zone10 = byContainsText(container, "海域 10", "button");
    expect(zone10, "海域10のボタンが見つからない").toBeTruthy();
    expect(zone10.className, "クリア済みなのに海域10がロックされたままになっている").not.toContain("locked");

    click(zone10);
    await flush();
    expect(container.textContent).toContain("再挑戦モード");
  });

  // 2026-11-21: 最終海域の突破報酬(初回10・以降2)は廃止し、他の海域と同じく「主が記憶結晶を
  // 落とすのは初めて倒した時の1回だけ」にした(meta.bossShardZones に海域index 9 を記録)。
  it("最終ボスを再び倒しても(記憶結晶は受け取り済み)、残響片は増えず、記憶結晶が倉庫に残ることもない", async () => {
    const crew = makeCrewFixture({ type: "harpoon", atk: 999 });
    const game = baseGame({
      phase: "battle", crew: [crew], enemies: [finalBossFixture()], turnIdx: 0,
      depth: 100, node: 0, nodes: ["boss"],
    });
    // clears:1 は「既に一度エンディングを見ている」状態を表す。
    const { container } = await renderGame({ meta: { checkpoint: 10, clears: 1, shards: 0, bossShardZones: [9] }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1200);

    expect(container.textContent).toContain("境 界 を 越 え た");
    const meta = readMeta();
    expect(meta.clears, "周回クリア回数が加算されていない").toBe(2);
    expect(meta.shards, "記憶結晶を受け取り済みの最終ボスで残響片が増えている").toBe(0);
    expect((meta.carried || []).some((it) => it.itemId === "shard"), "記憶結晶が倉庫に個別アイテムとして残っている").toBe(false);
  });

  it("最終ボスを初めて倒した時は、記憶結晶1つ分(残響片+1)だけ入り、倉庫には残らない", async () => {
    const crew = makeCrewFixture({ type: "harpoon", atk: 999 });
    const game = baseGame({
      phase: "battle", crew: [crew], enemies: [finalBossFixture()], turnIdx: 0,
      depth: 100, node: 0, nodes: ["boss"],
    });
    const { container } = await renderGame({ meta: { checkpoint: 10, clears: 0, shards: 0 }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1200);

    const meta = readMeta();
    expect(meta.shards, "初めての最終ボス撃破で記憶結晶1つ分になっていない").toBe(1);
    expect(meta.bossShardZones).toContain(9);
    expect((meta.carried || []).some((it) => it.itemId === "shard"), "記憶結晶が倉庫に個別アイテムとして残っている").toBe(false);
  });
});
