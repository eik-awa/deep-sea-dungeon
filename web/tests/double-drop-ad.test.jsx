// 回帰テスト: 物資2倍広告のポップアップは、残響片(スキルツリー通貨)のドロップがある時
// だけ出る。バツを押すまで出続ける(自動では消えない)。広告成功(__onRewardAdResult__)で
// drops が追加され、二重付与防止のため doubleClaimed が立ってポップアップも消える。
// 2026-11-08: 表示条件を「レア以上のドロップ(装備含む)」から「残響片そのもの
// (ボス撃破時のみ)」へ限定した(視聴タイミングが未調整のまま頻発するのを避けるため)。
import { describe, it, expect } from "vitest";
import { renderGame, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

const shardDrop = { id: "d2", kind: "item", itemId: "shard", name: "残響片", asset: "shard", rarity: "abyss" };

describe("物資2倍広告", () => {
  it("残響片のドロップが無い時(レア装備のみ)はポップアップが出ない", async () => {
    const rareGearDrop = { id: "d1", kind: "gear", slot: "suit", band: "shallow", name: "レア耐圧服", rarity: "rare", asset: "suit_shallow_3", hp: 20, atk: 0, def: 4 };
    const game = baseGame({ phase: "spoils", eventDone: true, crew: [makeCrewFixture()], drops: [rareGearDrop] });
    const { container } = await renderGame({ game });
    expect(container.textContent).not.toContain("広告を見て");
  });

  it("残響片のドロップがある時はポップアップが出て、広告成功で drops が追加される", async () => {
    // rewardAdPending: "double" は「広告視聴を要求して結果待ちの状態」を表す。実機では
    // ボタンをタップした時にこの状態になるが、テスト環境には window.webkit が無いため
    // ボタンをタップすると即座に失敗扱いになってしまう。ここではネイティブ側のコールバック
    // (__onRewardAdResult__)を直接呼び、広告視聴が成功して戻ってきた場面を再現する。
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [shardDrop], rewardAdPending: "double",
    });
    const { container } = await renderGame({ game });

    expect(container.textContent).toContain("残響片を検出");
    expect(typeof window.__onRewardAdResult__).toBe("function");
    window.__onRewardAdResult__("double", true);
    await flush(200);

    const g = readGame();
    expect(g.drops.length, "広告成功で追加ドロップが増えていない").toBeGreaterThan(1);
    expect(g.doubleClaimed, "二重付与防止フラグが立っていない").toBe(true);
    expect(container.textContent, "受け取り済みなのにポップアップがまだ出ている").not.toContain("広告を見て");
  });

  it("__onRewardAdResult__ が二重発火しても drops は1回分しか増えない", async () => {
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [shardDrop], rewardAdPending: "double",
    });
    await renderGame({ game });

    window.__onRewardAdResult__("double", true);
    window.__onRewardAdResult__("double", true); // ネイティブ側からの二重コールバックを想定
    await flush(200);

    const g = readGame();
    // 1回目の成功で rewardAdPending は null に戻るため、2回目は
    // 「まだ保留中か」のガードで弾かれ、追加は1回分だけのはず。
    // 2026-11-21: 追加の1セットには元の戦利品と同じ数の記憶結晶(残響片)が必ず入る
    // (元の1つ+追加の1つ=2つ)。2回分適用されていれば3つ以上になる。
    expect(g.drops.filter((d) => d.itemId === "shard").length).toBe(2);
  });

  // 2026-11-12: 「異層コアを手に入れたら広告表示の案内をかけて」という要望を受け、
  // 異層コア(継承枠+1、異常個体の捕獲時)のドロップでも同じ「double」広告の仕組みが
  // 働くようにした(残響片の時と完全に共用)。
  it("異層コアのドロップがある時も、同じ仕組みでポップアップが出る", async () => {
    const coreDrop = { id: "d3", kind: "item", itemId: "core", name: "異層コア", asset: "core", rarity: "abyss" };
    const game = baseGame({
      phase: "spoils", eventDone: true, crew: [makeCrewFixture()], enemies: [],
      drops: [coreDrop], rewardAdPending: "double",
    });
    const { container } = await renderGame({ game });

    expect(container.textContent, "異層コア検出のポップアップが出ていない").toContain("異層コアを検出");
    window.__onRewardAdResult__("double", true);
    await flush(200);

    const g = readGame();
    expect(g.drops.length, "広告成功で追加ドロップが増えていない").toBeGreaterThan(1);
    expect(g.doubleClaimed).toBe(true);
  });
});
