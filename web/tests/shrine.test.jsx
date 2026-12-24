// 珊瑚の祠(2026-12-01): ダンジョンローグの宝樹の祠と同じく、朝・昼・夜に1回ずつ挑戦できる。
import { describe, it, expect, afterEach, vi } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readMeta, doubleClickRace, raceClicks } from "./helpers.jsx";

const jst = (iso) => Date.parse(`${iso}+09:00`);
function at(iso) { vi.spyOn(Date, "now").mockReturnValue(jst(iso)); }
afterEach(() => vi.restoreAllMocks());

async function openShrine(meta = {}) {
  const r = await renderGame({ meta });
  click(byContainsText(r.container, "珊 瑚 の 祠", "button"));
  await flush();
  return r;
}
async function catchJelly(container) {
  click(byExactText(container, "挑 戦 す る")); await flush();
  click(byExactText(container, "網 を 寄 せ る")); await flush();
  click(byExactText(container, "網 を 寄 せ る")); await flush();
  click(byExactText(container, "す く い 上 げ る")); await flush();
}

describe("珊瑚の祠", () => {
  it("タイトルに入口が出て、いまの時間帯を案内する", async () => {
    at("2026-12-02T08:00:00");
    const { container } = await renderGame({});
    const btn = byContainsText(container, "珊 瑚 の 祠", "button");
    expect(btn).toBeTruthy();
    expect(btn.textContent).toContain("いま挑戦できます（朝 〜11:00）");
  });

  it("すくうと潮の真珠1つを残響片に変えられ、同じ時間帯にはもう挑戦できない", async () => {
    at("2026-12-02T08:00:00");
    const { container } = await openShrine({ shards: 2 });
    await catchJelly(container);
    expect(readMeta().shrineSlot).toBe("2026-12-02#morning");
    expect(readMeta().shrineReward).toEqual({ converted: [], reward2x: false });
    click(byContainsText(container, "残響片 +1", "button")); await flush();
    const m = readMeta();
    expect(m.shards).toBe(3);
    expect(m.shrineReward).toBe(null);
    click(byExactText(container, "祠 を 出 る")); await flush();
    expect(byContainsText(container, "珊 瑚 の 祠", "button").textContent).toContain("次は昼の11:00から");
  });

  it("持出枠を選ぶと +1、上限なら強化素材になる", async () => {
    at("2026-12-02T12:00:00");
    let r = await openShrine({ carrySlots: 2 });
    await catchJelly(r.container);
    click(byContainsText(r.container, "持出枠 +1", "button")); await flush();
    expect(readMeta().carrySlots).toBe(3);
    r.root.unmount();

    at("2026-12-02T18:00:00");
    r = await openShrine({ carrySlots: 5, forgeMaterial: 1 });
    await catchJelly(r.container);
    click(byContainsText(r.container, "強化素材 +3", "button")); await flush();
    expect(readMeta().carrySlots).toBe(5);
    expect(readMeta().forgeMaterial).toBe(4);
  });

  it("2つの使いみちをほぼ同時に押しても、1つ分しか増えない", async () => {
    at("2026-12-02T08:00:00");
    const { container } = await openShrine({ shards: 0, carrySlots: 1 });
    await catchJelly(container);
    raceClicks(byContainsText(container, "残響片 +1", "button"), byContainsText(container, "持出枠 +1", "button"));
    await flush();
    const m = readMeta();
    expect((m.shards || 0) + (m.carrySlots - 1)).toBe(1);
  });

  it("「すくい上げる」を連打しても1回分", async () => {
    at("2026-12-02T08:00:00");
    const { container } = await openShrine({ shards: 0 });
    click(byExactText(container, "挑 戦 す る")); await flush();
    click(byExactText(container, "網 を 寄 せ る")); await flush();
    click(byExactText(container, "網 を 寄 せ る")); await flush();
    doubleClickRace(byExactText(container, "す く い 上 げ る")); await flush();
    expect(readMeta().shrineReward).toEqual({ converted: [], reward2x: false });
  });

  it("時間帯が変われば、また挑戦できる(夜は翌朝5時まで)", async () => {
    at("2026-12-03T03:00:00"); // 12/2 の夜
    const { container } = await openShrine({ shrineSlot: "2026-12-02#night" });
    expect(container.textContent).toContain("夜の分は受け取り済みです");
    expect(byExactText(container, "挑 戦 す る")).toBeFalsy();
    container.remove();
    at("2026-12-03T05:00:00");
    const r2 = await openShrine({ shrineSlot: "2026-12-02#night" });
    expect(byExactText(r2.container, "挑 戦 す る")).toBeTruthy();
  });

  it("端末の時刻を戻すと挑戦できない", async () => {
    at("2026-12-02T08:00:00");
    const { container } = await openShrine({ shrineSeenMax: jst("2026-12-02T20:00:00") });
    expect(container.textContent).toContain("端末の時刻が実際より前に設定されています");
    expect(byExactText(container, "挑 戦 す る")).toBeFalsy();
  });

  it("受け取らずに出ても、次に入ると報酬の画面から再開する", async () => {
    at("2026-12-02T08:00:00");
    const r = await openShrine({ shards: 0 });
    await catchJelly(r.container);
    click(byExactText(r.container, "あとで受け取る")); await flush();
    expect(byContainsText(r.container, "珊 瑚 の 祠", "button").textContent).toContain("報酬の受け取りが残っています");
    click(byContainsText(r.container, "珊 瑚 の 祠", "button")); await flush();
    click(byContainsText(r.container, "残響片 +1", "button")); await flush();
    expect(readMeta().shards).toBe(1);
  });

  it("広告を見ると真珠が2つになり、物資2倍と同じ回数枠を使う", async () => {
    at("2026-12-02T08:00:00");
    const posted = [];
    window.webkit = { messageHandlers: { rewardAd: { postMessage: (b) => posted.push(b) } } };
    try {
      const { container } = await openShrine({ shards: 0 });
      await catchJelly(container);
      click(byContainsText(container, "広告を見て報酬を2倍にする", "button")); await flush();
      expect(posted[0]).toEqual({ action: "show", context: "shrine" });
      window.__onRewardAdResult__("shrine", "rewarded"); await flush();
      window.__onRewardAdResult__("shrine", "rewarded"); await flush(); // 二重発火
      expect(container.textContent).toContain("潮の真珠 ×2");
      click(byContainsText(container, "残響片 +1", "button")); await flush();
      click(byContainsText(container, "残響片 +1", "button")); await flush();
      const m = readMeta();
      expect(m.shards).toBe(2);
      expect(m.shrineReward).toBe(null);
      expect(Object.values(m.rewardAd.counts)).toEqual([1]);
      expect(m.rewardAd.counts.double).toBe(1);
    } finally { delete window.webkit; }
  });

  it("年末年始は祠の名前が変わる", async () => {
    at("2026-12-31T12:00:00");
    const { container } = await renderGame({});
    expect(byContainsText(container, "珊 瑚 の 祠", "button").textContent).toContain("年末年始の祠開き");
  });

  it("潜航を中断したまま祠に入っても、中断した潜航は残る", async () => {
    at("2026-12-02T08:00:00");
    const { baseGame, makeCrewFixture, readGame } = await import("./helpers.jsx");
    const game = baseGame({ crew: [makeCrewFixture(), null, null], depth: 7 });
    const { container } = await renderGame({ meta: {}, game, skipResume: true });
    click(byContainsText(container, "珊 瑚 の 祠", "button")); await flush();
    await catchJelly(container);
    click(byContainsText(container, "残響片 +1", "button")); await flush();
    click(byExactText(container, "祠 を 出 る")); await flush();
    expect(byExactText(container, "続きから再開")).toBeTruthy();
    expect(readGame().depth).toBe(7);
  });

  it("報酬2倍の広告は、使いみちのボタンより上に出る(選ぶ前に見えるように)", async () => {
    at("2026-12-02T08:00:00");
    const { container } = await openShrine({ shards: 0 });
    expect(container.textContent).toContain("広告を見ると、真珠が2つになります。");
    await catchJelly(container);
    const ad = byContainsText(container, "広告を見て報酬を2倍にする", "button");
    const choice = byContainsText(container, "残響片 +1", "button");
    expect(ad, "広告のボタンが出ていない").toBeTruthy();
    expect(ad.compareDocumentPosition(choice) & Node.DOCUMENT_POSITION_FOLLOWING, "広告のボタンが使いみちより下にある").toBeTruthy();
    expect(container.textContent).toContain("広告を見ずに、使いみちを選ぶこともできます");
    // 広告を見なくても、今までどおり1つ受け取れる
    click(choice); await flush();
    expect(readMeta().shards).toBe(1);
  });
});
