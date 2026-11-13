// 回帰テスト: 全滅直前の復活オファー画面で、広告の読み込み中に「あきらめる」を押して
// 死亡を確定させた後、読み込んでいた広告の結果が遅れて届くと、死亡画面から無料で
// 復活できてしまう不具合(姉妹作で報告された問い合わせと同種)。
// 原因: 「あきらめる」(finalizeLost)が g.rewardAdPending をクリアしないため、
// 死亡確定後に遅れて届いた __onRewardAdResult__("revive", true) が
// 「まだ保留中か」のガード(s.rewardAdPending === context)を通過してしまい、
// phase:"lost" を phase:"battle"(復活)で上書きしていた。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("復活オファー中の「あきらめる」と遅延広告結果", () => {
  it("広告読み込み中は「あきらめる」が押せない", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    const game = baseGame({ phase: "reviveOffer", crew: [crew], enemies: [], rewardAdPending: "revive" });
    const { container } = await renderGame({ game });

    const giveUpBtn = byExactText(container, "あきらめる");
    expect(giveUpBtn, "「あきらめる」ボタンが見つからない").toBeTruthy();
    expect(giveUpBtn.disabled, "広告読み込み中なのに「あきらめる」が押せてしまう").toBe(true);
  });

  it("死亡確定(lost)した後に遅れて復活広告の結果が届いても、戦闘画面へ戻らない", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    // あきらめる操作を経て既に phase:"lost" まで確定した状態を直接再現する
    // (rewardAdPending だけがクリアされずに残っている、というのが不具合の核心)。
    const game = baseGame({ phase: "lost", crew: [crew], enemies: [], rewardAdPending: "revive", pick: [] });
    const { container } = await renderGame({ game });
    expect(container.textContent).toContain("全 滅");

    // 遅れて広告の結果が届く
    window.__onRewardAdResult__?.("revive", true);
    await flush(300);

    const g = readGame();
    expect(g.phase, "死亡確定後なのに広告結果で戦闘へ戻ってしまっている").toBe("lost");
  });
});
