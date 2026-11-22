// 回帰テスト(2026-11-22、レビュー「海域クリア後にボタンが反応しなくなり次の階層へ進めない」):
// 収納が満杯で主の装備が入らなかった後に記憶結晶(即時反映)を拾うと「満杯」の印が消え、
// 「満杯」の案内も「置いて進む」も出ないまま「さらに深くへ」が無反応になっていた。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

const filler = (i) => ({ id: `mk-${i}`, kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" });
const bossGear = { id: "bg1", kind: "gear", slot: "suit", band: "shallow", name: "主の耐圧服", rarity: "deep", asset: "suit_shallow_4", hp: 30, atk: 0, def: 4 };
const shard = { id: "sh1", kind: "item", itemId: "shard", name: "記憶結晶", asset: "shard", rarity: "abyss" };

describe("海域突破後、収納が満杯でも先へ進める", () => {
  it("「さらに深くへ」で回収しきれないと満杯の案内と「置いて進む」が出て、置いて進めば次の海域へ進む", async () => {
    const game = baseGame({
      depth: 10, node: 0, nodes: ["boss"], phase: "zoneClear", eventDone: true,
      crew: [makeCrewFixture()], bag: Array.from({ length: 12 }, (_, i) => filler(i)), drops: [bossGear, shard],
    });
    const { container } = await renderGame({ meta: { shards: 0 }, game });

    click(byExactText(container, "さらに深くへ ↓"));
    await flush();
    let g = readGame();
    expect(g.full, "回収しきれなかったのに満杯の印が立っていない").toBe(true);
    expect(g.drops.some((d) => d.id === "bg1"), "入らなかった主の装備が消えている").toBe(true);
    expect(container.textContent, "満杯の案内が出ていない").toContain("収納が満杯で");

    click(byExactText(container, "置いて進む"));
    await flush(200);
    g = readGame();
    expect(g.depth, "置いて進んでも次の海域へ進んでいない").toBe(11);
  });
});
