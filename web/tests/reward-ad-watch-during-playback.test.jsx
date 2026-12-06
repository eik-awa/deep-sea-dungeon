// 回帰テスト(2026-12 ユーザー報告「広告を最後まで見ても報酬が一度も付かない。見終わると
// 『広告を読み込めませんでした』と出る」):
// JS 側の読み込み待ちの見張り番(40秒)が、広告の「再生時間」まで数えていたため、
// 読み込み数秒+30秒広告+終了画面で40秒を超え、視聴中に失敗扱い→後から届いた
// 視聴完了(rewarded)が無視されていた。
//  - ネイティブから表示開始の合図(__onRewardAdShowing__)が来たら見張り番は止まる
//  - 見張り番で打ち切った後に届いた視聴完了も受け付ける
import { describe, it, expect } from "vitest";
import { renderGame, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

const shardDrop = { id: "d2", kind: "item", itemId: "shard", name: "残響片", asset: "shard", rarity: "abyss" };
// 見張り番の期限(40秒)を既に過ぎた状態から始め、1秒後に打ち切りが走るようにする。
const expiredSince = () => Date.now() - 60000;

describe("報酬広告: 再生中に見張り番で打ち切らない", () => {
  it("表示開始の合図の後は、40秒を過ぎても失敗扱いにならず、視聴完了で報酬が付く", async () => {
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [shardDrop], rewardAdPending: "double", rewardAdPendingSince: expiredSince(),
    });
    const { container } = await renderGame({ game });
    window.__onRewardAdShowing__("double");
    await flush(1400);
    expect(container.textContent).not.toContain("広告を読み込めませんでした");

    window.__onRewardAdResult__("double", "rewarded");
    await flush(200);
    const g = readGame();
    expect(g.doubleClaimed).toBe(true);
    expect(g.drops.filter((d) => d.itemId === "shard").length).toBe(2);
  });

  it("見張り番で打ち切られた後に届いた視聴完了でも、報酬は付く(1回だけ)", async () => {
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [shardDrop], rewardAdPending: "double", rewardAdPendingSince: expiredSince(),
    });
    const { container } = await renderGame({ game });
    await flush(1400);
    expect(container.textContent).toContain("広告を読み込めませんでした");

    window.__onRewardAdResult__("double", "rewarded");
    window.__onRewardAdResult__("double", "rewarded");
    await flush(200);
    const g = readGame();
    expect(g.doubleClaimed).toBe(true);
    expect(g.drops.filter((d) => d.itemId === "shard").length).toBe(2);
    expect(container.textContent).not.toContain("広告を読み込めませんでした");
  });
});

// 計測(2026-12): 視聴完了が届いたとき、報酬を渡せたら reward_granted、渡せなかったら
// reward_lost を送る。ネイティブの reward_ad_completed との差をレポートで見て検知する。
describe("報酬広告の計測", () => {
  const capture = () => {
    const sent = [];
    window.webkit = { messageHandlers: { progress: { postMessage: (b) => sent.push(b) } } };
    return sent;
  };
  it("報酬を渡せたら reward_granted を送る", async () => {
    const sent = capture();
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [], drops: [shardDrop], rewardAdPending: "double" });
    await renderGame({ game });
    window.__onRewardAdResult__("double", "rewarded");
    await flush(200);
    delete window.webkit;
    expect(sent.some((e) => e.event === "reward_granted" && e.context === "double")).toBe(true);
    expect(sent.some((e) => e.event === "reward_lost")).toBe(false);
  });
  it("要求していない視聴完了は reward_lost(not_pending)を送る", async () => {
    const sent = capture();
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [], drops: [shardDrop] });
    await renderGame({ game });
    window.__onRewardAdResult__("double", "rewarded");
    await flush(200);
    delete window.webkit;
    expect(sent.some((e) => e.event === "reward_lost" && e.reason === "not_pending")).toBe(true);
  });
});
