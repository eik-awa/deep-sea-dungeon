// 全滅の全画面広告: 復活の広告を「あきらめる」で断った直後は、全画面広告を出さない。
// レビュー「復活してないのに広告はしつこい」への対応。復活を聞かずに全滅が決まった場合
// (今日の復活の広告を使い切った・この潜航で復活を使った)は、今までどおり出す。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame, flush, click, byExactText, makeCrewFixture, baseGame } from "./helpers.jsx";

let ads;
let progress;
beforeEach(() => {
  ads = [];
  progress = [];
  window.webkit = { messageHandlers: {
    interstitial: { postMessage: (b) => ads.push(b) },
    progress: { postMessage: (b) => progress.push(b) },
  } };
});
afterEach(() => { delete window.webkit; });

const wipeAds = () => ads.filter((b) => b.action === "show" && b.context === "wipe");

describe("全滅したときの全画面広告", () => {
  it("復活の広告を断った直後は、全画面広告を出さない(全滅の記録と浮上画面は今までどおり)", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    const { container } = await renderGame({ meta: { deaths: 2 }, game: baseGame({ depth: 9, phase: "reviveOffer", crew: [crew], enemies: [] }) });
    click(byExactText(container, "あきらめる"));
    await flush(100);
    expect(wipeAds()).toEqual([]);
    expect(progress.filter((b) => b.event === "party_wipe")).toEqual([{ event: "party_wipe", depth: 9 }]);
  });

  it("復活を聞かずに全滅が決まったとき(この潜航で復活を使った)は、今までどおり全画面広告を頼む", async () => {
    // HP1 のクルーが攻撃し、硬い敵の反撃で戦闘不能になる。復活はこの潜航で使用済み
    const crew = [{
      id: "crew-1", kind: "crew", type: "diver", name: "テスト潜兵", rarity: "std",
      asset: "diver_shallow", band: "shallow", maxHp: 100, hp: 1, baseMaxHp: 100, atk: 999,
      gear: null, cd: 0, buffAtk: 0, guard: 0, down: false,
    }];
    const enemy = {
      id: "e1", bookId: "diagBook", name: "テスト敵", asset: "lanternfish",
      hp: 5000, maxHp: 5000, atk: 20, def: 0, weak: [], resist: [],
      poison: false, burn: false, drain: false, stun: false,
      scanned: false, paralyzed: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
    };
    const { container } = await renderGame({
      meta: { deaths: 2, reviveUsedThisRun: true },
      game: baseGame({ depth: 9, phase: "battle", crew, enemies: [enemy], turnIdx: 0 }),
    });
    click(byExactText(container, "攻 撃"));
    await flush(1500);
    expect(container.textContent).toContain("全 滅");
    expect(wipeAds().length).toBe(1);
  });
});
