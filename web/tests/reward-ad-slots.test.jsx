// 回帰テスト: リワード広告(復活/2倍物資)は枠ごとに独立した1日の上限を持つ
// (復活6回・2倍物資5回。以前は1つの共有プールで合計3回しかなかった)。片方を使い切っても
// もう片方には影響しない。
// 2026-11-08: 「2倍物資」の表示条件を「☆☆☆以上の物資(装備含む)」から「残響片
// (スキルツリー通貨。ボス撃破時のみrollDropsで出る)」に限定し、日次上限も6→5へ変更した。
import { describe, it, expect } from "vitest";
import { renderGame, makeCrewFixture, baseGame } from "./helpers.jsx";

const shardDrop = { id: "shard-1", kind: "item", itemId: "shard", name: "残響片", asset: "shard", rarity: "abyss" };
const rareGearDrop = {
  id: "rare-1", kind: "gear", slot: "suit", band: "shallow",
  name: "レア耐圧服", rarity: "rare", asset: "suit_shallow_3", hp: 20, atk: 0, def: 4,
};

describe("リワード広告の枠ごとの日次上限", () => {
  it("レア装備だけのドロップでは「2倍物資」は出ない(残響片限定に変更済み)", async () => {
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], drops: [rareGearDrop] });
    const { container } = await renderGame({ game });
    expect(container.textContent, "残響片が無いのに2倍物資の案内が出ている").not.toContain("残響片を検出");
  });

  it("復活で6回使い切っても、2倍物資(残響片ドロップ時)の残り回数は減らない", async () => {
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], drops: [shardDrop] });
    const jst = new Date(Date.now() + 9 * 3600_000);
    const today = `${jst.getUTCFullYear()}-${jst.getUTCMonth() + 1}-${jst.getUTCDate()}`;
    const { container } = await renderGame({
      meta: { rewardAd: { date: today, counts: { revive: 6, double: 0 } } },
      game,
    });

    // 2倍物資のオファーは復活の残り回数と無関係に出る(残り5回のまま)
    expect(container.textContent).toContain("本日あと5回");
  });

  it("既定(meta.rewardAd未設定)では復活は1日6回・2倍物資は1日5回使える", async () => {
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], drops: [shardDrop] });
    const { container } = await renderGame({ game });
    expect(container.textContent).toContain("本日あと5回");
  });

  it("日次上限は端末のローカル日付ではなく JST の日付境界でリセットされる", async () => {
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], drops: [shardDrop] });
    // 2026-10-20 16:00 UTC = 2026-10-21 01:00 JST。今日(JST)は "2026-10-21"。
    const origNow = Date.now;
    Date.now = () => new Date("2026-10-20T16:00:00Z").getTime();
    try {
      const { container: usedUp } = await renderGame({
        meta: { rewardAd: { date: "2026-10-21", counts: { double: 5 } } },
        game,
      });
      expect(usedUp.textContent, "JSTの日付で使い切っているのにまだ案内が出ている")
        .not.toContain("残響片を検出");

      const { container: staleDate } = await renderGame({
        meta: { rewardAd: { date: "2026-10-20", counts: { double: 5 } } },
        game,
      });
      expect(staleDate.textContent, "前日(JST)分のカウントがリセットされていない")
        .toContain("本日あと5回");
    } finally {
      Date.now = origNow;
    }
  });
});
