// 回帰テスト(2026-11-21): 異常個体を捕獲すると、残響片を直接+1するのではなく記憶結晶(残響片)を
// 戦利品として1つ落とす(量は以前と同じ、広告で2倍にできる形にした)(2倍物資の広告で増やせるように)。あわせて、2倍物資の案内の
// 「視聴済み/閉じた」は戦闘ごとに戻る(以前は潜航中ずっと残り、1回の潜航で1度しか出なかった)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

function anomaly() {
  return {
    id: "an1", bookId: "mutant0", name: "異常個体", asset: "anomaly",
    hp: 1, maxHp: 100, atk: 3, def: 0, weak: ["徹甲", "熱量", "電磁", "音響", "生体"], resist: [],
    anomaly: true, fleeIn: 3, scanned: true, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, boss: false,
  };
}

describe("異常個体の記憶結晶ドロップ", () => {
  it("捕獲すると記憶結晶が1つ戦利品に入り、直接は残響片が増えない。2倍物資の案内も出直す", async () => {
    const crew = makeCrewFixture({ type: "harpoon", atk: 50, hp: 100, maxHp: 100, baseMaxHp: 100 });
    const game = baseGame({ depth: 5, phase: "battle", crew: [crew], enemies: [anomaly()], turnIdx: 0, doubleClaimed: true, doubleAdDismissed: true });
    const { container } = await renderGame({ meta: { shards: 0 }, game });

    click(byExactText(container, "攻 撃"));
    await flush(1500);

    const g = readGame();
    const shards = (g.drops || []).filter((d) => d.itemId === "shard");
    expect(g.phase).toBe("spoils");
    expect(shards.length, "記憶結晶が1つ落ちていない").toBe(1);
    expect(readMeta().shards, "拾う前から残響片が直接加算されている").toBe(0);
    expect(g.doubleClaimed, "前の戦闘の視聴済みフラグが残っている").toBe(false);
    expect(container.textContent, "2倍物資の案内が出直していない").toContain("広告を見て");
  });
});
