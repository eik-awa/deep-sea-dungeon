// 回帰テスト: 帰還前の確認画面(潜航中の自主撤退・タイトルの「帰還する」どちらの入口でも
// 共通)は、以前は推奨(ロック品優先)で自動計算された一覧を表示するだけで、
// プレイヤーが持ち帰る物を選び直すことができなかった。手動で選択できるようにし、
// 選んだ内容どおりに meta.carried へ反映されることを確認する。
//
// 船内ストレージ(storageN)は種類を問わない共通プールなので、ストレージの空きが少ない時は
// 装備・消耗品が互いにスコアを取り合う。遺物はこの持ち帰り候補に一切出てこず、
// 確定(この内容で帰還する)と同時に自動で強化素材(meta.forgeMaterial)へ変換される
// (2026-11-06、relic-to-material.test.jsx 参照)。
import { describe, it, expect } from "vitest";
import { renderGame, byAriaLabel, byExactText, byContainsText, click, flush, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("持ち帰り品の手動選択", () => {
  it("推奨されなかった物を選び直すと、その通りに meta.carried へ反映される。遺物は選択肢に出ず自動で強化素材に変わる", async () => {
    // storageCap=1 のため、耐圧服・救命キットのうちスコアが高い耐圧服だけがデフォルトで
    // 推奨される想定(救命キットが漏れる)。
    const gearItem = { id: "gear-1", kind: "gear", slot: "suit", band: "shallow", name: "上等な耐圧服", rarity: "rare", asset: "suit_shallow_3", hp: 30, atk: 5, def: 8 };
    const cheapItem = { id: "item-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const relicItem = { id: "relic-1", kind: "relic", relicId: "coilHeart", name: "螺旋の心臓", desc: "d", rarity: "rare" };
    const crew = makeCrewFixture({ gear: null });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [gearItem, cheapItem], relics: [relicItem], bagOpen: true });
    const { container } = await renderGame({ meta: { storageCap: 1 }, game });

    click(byContainsText(container, "潜航をやめて母船へ戻る", "button"));
    await flush();

    // 遺物は持ち帰り候補(アイコン一覧)に一切出てこない
    expect(byAriaLabel(container, "螺旋の心臓", ".sd-review-icon"), "遺物が持ち帰り候補に出てしまっている").toBeFalsy();
    // 代わりに、強化素材へ自動変換される旨の案内が出る(rare=rarityIdx2 → relicMaterialValue 3)
    expect(container.textContent).toContain("強化素材 +3");

    // 一覧はアイコンのみ(名前・選択状態はaria-label/onクラスで確認する)
    const gearCell = byAriaLabel(container, "上等な耐圧服", ".sd-review-icon");
    const itemCell = byAriaLabel(container, "救命キット", ".sd-review-icon");
    expect(gearCell.classList.contains("on"), "スコアの高い耐圧服が推奨されているはずが違う").toBe(true);
    expect(itemCell.classList.contains("on"), "ストレージが埋まっているのに救命キットまで推奨されている").toBe(false);

    // 手動で選び直す: 耐圧服を外し、救命キットを選ぶ(枠は1のまま)
    click(gearCell);
    click(itemCell);
    await flush();

    click(byExactText(container, "この内容で帰還する"));
    await flush();

    const meta = readMeta();
    expect(meta.carried?.some((x) => x.name === "救命キット"), "選び直した物が反映されていない").toBe(true);
    expect(meta.carried?.some((x) => x.name === "上等な耐圧服"), "選択を外した物が反映されてしまっている").toBe(false);
    expect(meta.carried?.length, "船内ストレージの枠(1)を超えて持ち帰られている").toBe(1);
    expect(meta.forgeMaterial, "遺物が強化素材に変換されていない").toBe(3);
  });
});
