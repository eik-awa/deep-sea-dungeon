// 回帰テスト: 報酬広告の「視聴完了」を受け取ったとき、計測(reward_granted / reward_lost)と
// 1日の回数の消費が、実際に報酬を渡したかどうかと一致すること。
// 2026-12-12: 以前は setG の updater の中で「渡せた」の印を立て、updater を呼んだ直後に
// その印を読んでいた。React は updater をすぐには実行しないことがある(ほかの更新が
// 待っているとき。実機ではネイティブが「表示開始」→「視聴完了」と続けて呼ぶので起きやすい)。
// そのとき報酬は渡るのに「渡せなかった(not_pending)」と送られ、回数も消費されなかった。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame, flush, readGame, makeCrewFixture, baseGame, SAVE_KEY } from "./helpers.jsx";

const shardDrop = { id: "d2", kind: "item", itemId: "shard", name: "残響片", asset: "shard", rarity: "abyss" };

let sent;
beforeEach(() => {
  sent = [];
  window.webkit = { messageHandlers: { progress: { postMessage: (b) => sent.push(b) } } };
});
afterEach(() => { delete window.webkit; });

const rewardEvents = () => sent.filter((b) => b.event === "reward_granted" || b.event === "reward_lost");
const usedToday = (context) => JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")?.rewardAd?.counts?.[context] || 0;

describe("報酬広告の結果の計測と回数", () => {
  it("表示開始の直後に視聴完了が届いても、物資2倍は reward_granted と送られ、回数を1つ使う", async () => {
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [shardDrop], rewardAdPending: "double",
    });
    await renderGame({ game });

    window.__onRewardAdShowing__("double");
    window.__onRewardAdResult__("double", "rewarded");
    await flush(200);

    expect(readGame().doubleClaimed).toBe(true);
    expect(rewardEvents()).toEqual([{ event: "reward_granted", context: "double" }]);
    expect(usedToday("double")).toBe(1);
  });

  it("表示開始の直後に視聴完了が届いても、復活は reward_granted と送られ、回数を1つ使う", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    const game = baseGame({ phase: "reviveOffer", crew: [crew], enemies: [], rewardAdPending: "revive" });
    await renderGame({ game });

    window.__onRewardAdShowing__("revive");
    window.__onRewardAdResult__("revive", "rewarded");
    await flush(200);

    expect(readGame().phase).toBe("battle");
    expect(rewardEvents()).toEqual([{ event: "reward_granted", context: "revive" }]);
    expect(usedToday("revive")).toBe(1);
  });

  it("視聴完了が二重に届いても、渡すのも回数も1回で、2回目だけ not_pending になる", async () => {
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [shardDrop], rewardAdPending: "double",
    });
    await renderGame({ game });

    window.__onRewardAdShowing__("double");
    window.__onRewardAdResult__("double", "rewarded");
    window.__onRewardAdResult__("double", "rewarded");
    await flush(200);

    expect(readGame().drops.filter((d) => d.itemId === "shard").length).toBe(2);
    expect(rewardEvents()).toEqual([
      { event: "reward_granted", context: "double" },
      { event: "reward_lost", context: "double", reason: "not_pending" },
    ]);
    expect(usedToday("double")).toBe(1);
  });
});
