// 回帰テスト: 出航編成画面(CrewSelect)で、船内ストレージから今回持ち込む物をプレイヤーが
// 選べる(以前はスコアの高い順に自動選抜されるだけで、選択肢が無かった)。
// 既定(タップしない)ではこれまで通りスコアの高い順の推奨選択が使われることも確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, byAriaLabel, click, flush, readGame } from "./helpers.jsx";

// className に "on" が付いているか(CSSクラスの完全一致で判定。"icon" のような部分文字列
// 一致で誤判定しないよう、空白区切りのトークンとして比較する)。
function isOn(el) {
  return el.className.split(/\s+/).filter(Boolean).includes("on");
}

describe("出航編成でのストレージ持ち込み選択", () => {
  it("タップしなければ、これまで通りスコアの高い方が自動で選ばれる", async () => {
    const low = { id: "g-low", kind: "gear", slot: "suit", band: "shallow", name: "並耐圧服", rarity: "std", asset: "suit_shallow_1", hp: 1, atk: 0, def: 0 };
    const high = { id: "g-high", kind: "gear", slot: "suit", band: "shallow", name: "高級耐圧服", rarity: "rare", asset: "suit_shallow_3", hp: 20, atk: 0, def: 4 };
    const { container } = await renderGame({ meta: { checkpoint: 1, carrySlots: 1, carried: [low, high] } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();
    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    const g = readGame();
    expect(g.bag.some((x) => x.name === "高級耐圧服"), "スコアの高い方が既定で選ばれていない").toBe(true);
    expect(g.bag.some((x) => x.name === "並耐圧服"), "枠を超えた分まで積み込まれている").toBe(false);
  });

  it("推奨とは別の物をタップして選び直すと、選んだ方が実際に持ち込まれる", async () => {
    const low = { id: "g-low", kind: "gear", slot: "suit", band: "shallow", name: "並耐圧服", rarity: "std", asset: "suit_shallow_1", hp: 1, atk: 0, def: 0 };
    const high = { id: "g-high", kind: "gear", slot: "suit", band: "shallow", name: "高級耐圧服", rarity: "rare", asset: "suit_shallow_3", hp: 20, atk: 0, def: 4 };
    // carrySlots:1 なので装備・消耗品の持ち出し枠は1点だけ(推奨では「高級耐圧服」が選ばれる)。
    const { container } = await renderGame({ meta: { checkpoint: 1, carrySlots: 1, carried: [low, high] } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    // 推奨で選ばれている「高級耐圧服」を外し、代わりに「並耐圧服」を選ぶ。
    const highIcon = byAriaLabel(container, "高級耐圧服", ".sd-review-icon");
    const lowIcon = byAriaLabel(container, "並耐圧服", ".sd-review-icon");
    expect(highIcon, "高級耐圧服のアイコンが見つからない").toBeTruthy();
    expect(lowIcon, "並耐圧服のアイコンが見つからない").toBeTruthy();
    expect(isOn(highIcon), "推奨で最初から選ばれているはず").toBe(true);

    click(highIcon);
    await flush();
    click(lowIcon);
    await flush();

    expect(container.textContent).toContain("装備・消耗品 1/1");

    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    const g = readGame();
    expect(g.bag.some((x) => x.name === "並耐圧服"), "自分で選んだ物が持ち込まれていない").toBe(true);
    expect(g.bag.some((x) => x.name === "高級耐圧服"), "外したはずの物が持ち込まれている").toBe(false);
  });

  it("枠(carryN)を超えて選ぼうとしても追加されない", async () => {
    const a = { id: "g-a", kind: "gear", slot: "suit", band: "shallow", name: "装備A", rarity: "std", asset: "suit_shallow_1", hp: 1, atk: 0, def: 0 };
    const b = { id: "g-b", kind: "gear", slot: "suit", band: "shallow", name: "装備B", rarity: "std", asset: "suit_shallow_1", hp: 1, atk: 0, def: 0 };
    const { container } = await renderGame({ meta: { checkpoint: 1, carrySlots: 1, carried: [a, b] } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    // 推奨で既に1点(carryN=1)選ばれている状態で、もう1点タップしても増えない。
    const bIcon = byAriaLabel(container, "装備B", ".sd-review-icon");
    click(bIcon);
    await flush();

    expect(container.textContent).toContain("装備・消耗品 1/1");
  });

  it("「推奨で選び直す」を押すと、手動選択が推奨の組み合わせに戻る", async () => {
    const low = { id: "g-low", kind: "gear", slot: "suit", band: "shallow", name: "並耐圧服", rarity: "std", asset: "suit_shallow_1", hp: 1, atk: 0, def: 0 };
    const high = { id: "g-high", kind: "gear", slot: "suit", band: "shallow", name: "高級耐圧服", rarity: "rare", asset: "suit_shallow_3", hp: 20, atk: 0, def: 4 };
    const { container } = await renderGame({ meta: { checkpoint: 1, carrySlots: 1, carried: [low, high] } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    click(byAriaLabel(container, "高級耐圧服", ".sd-review-icon"));
    await flush();
    click(byAriaLabel(container, "並耐圧服", ".sd-review-icon"));
    await flush();
    expect(isOn(byAriaLabel(container, "並耐圧服", ".sd-review-icon"))).toBe(true);

    click(byExactText(container, "推奨で選び直す"));
    await flush();

    expect(isOn(byAriaLabel(container, "高級耐圧服", ".sd-review-icon")), "推奨に戻っていない").toBe(true);
    expect(isOn(byAriaLabel(container, "並耐圧服", ".sd-review-icon"))).toBe(false);
  });
});
