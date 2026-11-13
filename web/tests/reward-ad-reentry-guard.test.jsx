// 回帰テスト: 広告ボタンの連打(ダブルタップ)で、ネイティブへの広告表示リクエストが
// 二重に飛んでしまう抜け道の対策(姉妹作ダンジョンローグで見つかった同種の対策を移植)。
// ボタンの disabled は React state(g.rewardAdPending)の再描画を待つため、同一ティック内の
// 連続クリックには間に合わないことがある。requestRewardAd 自身が gRef.current(直近の確定
// 状態)を同期的に読んで、既に広告を要求中なら二重発火させないようにした。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame, byExactText, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("広告リクエストの連打ガード", () => {
  let calls;
  let origWebkit;

  beforeEach(() => {
    calls = [];
    origWebkit = window.webkit;
    // ネイティブ側のブリッジを模倣する(postMessageを呼んだ記録だけ残す)。
    window.webkit = { messageHandlers: { rewardAd: { postMessage: (body) => calls.push(body) } } };
  });
  afterEach(() => { window.webkit = origWebkit; });

  it("ボタンを間を置かず2回クリックしても、ネイティブへのリクエストは1回だけ飛ぶ", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    const game = baseGame({ phase: "reviveOffer", crew: [crew], enemies: [] });
    const { container } = await renderGame({ game });

    const btn = byExactText(container, "広告を見て復活する");
    expect(btn, "「広告を見て復活する」ボタンが見つからない").toBeTruthy();
    // await を挟まず連続でクリックする(Reactの再描画を待たないダブルタップを再現する)。
    click(btn);
    click(btn);
    await flush();

    expect(calls.length, "広告表示リクエストが二重に飛んでいる").toBe(1);
    expect(calls[0]).toMatchObject({ action: "show", context: "revive" });
  });
});

describe("復活オファー画面の残り回数表示", () => {
  it("本日の復活広告の残り回数が表示される", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    const game = baseGame({ phase: "reviveOffer", crew: [crew], enemies: [] });
    const { container } = await renderGame({ meta: { rewardAd: { date: "2099-1-1", counts: {} } }, game });

    // 日付キーが実際の今日と一致しないので使用回数は0扱い=上限の6回がそのまま残っている
    expect(container.textContent).toContain("本日あと6回");
  });
});
