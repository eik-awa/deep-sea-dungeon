// 回帰テスト: 遺物の継承(全滅時)。
// 以前は遺物が装備・消耗品と同じ持ち帰り枠を取り合っており、複数の遺物を持っていても
// 実質1つしか持ち帰れなかった(「遺物が継承できない」という報告の原因)。
// その後、遺物は「全滅・帰還が確定すると自動で強化素材(meta.forgeMaterial)に変わる」
// 方式に変わった(2026-11-06、変換そのものの検証は relic-to-material.test.jsx)。
// これにより遺物は storageN/carryN を一切消費しない — このテストはその保証
// (遺物があっても他の持ち帰り候補の枠が奪われない)と、全滅確定(finalizeLost)で
// 一度だけ加算された強化素材を、その後の「浮上する」操作(surfaceAndRedive)が
// 二重に加算したり消費したりしないことを確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("遺物の継承(全滅時)", () => {
  it("遺物は何個持っていてもストレージの枠を消費せず、全滅確定時に加算済みの強化素材を二重加算しない", async () => {
    const relic1 = { id: "relic-1", kind: "relic", relicId: "coilHeart", name: "螺旋の心臓", desc: "d", rarity: "rare" };
    const relic2 = { id: "relic-2", kind: "relic", relicId: "tideGlass", name: "潮汐硝子", desc: "d", rarity: "elite" };
    const cheapItem = { id: "item-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const crew = makeCrewFixture({ gear: null });
    const game = baseGame({ phase: "lost", eventDone: true, crew: [crew], relics: [relic1, relic2], bag: [cheapItem], pick: [] });
    // finalizeLost が全滅確定の瞬間に既に強化素材へ変換済み(rare=3+elite=2=5)という
    // 前提で、ここでは meta.forgeMaterial にあらかじめその値をセットしておく。
    const { container } = await renderGame({ meta: { storageCap: 1, forgeMaterial: 5 }, game });

    // 遺物は持ち帰り候補(一覧)に一切出てこない(ストレージの枠を取り合わない)
    expect(byContainsText(container, "螺旋の心臓", ".sd-cell"), "遺物が持ち帰り候補に出てしまっている").toBeFalsy();
    expect(byContainsText(container, "潮汐硝子", ".sd-cell"), "遺物が持ち帰り候補に出てしまっている").toBeFalsy();

    click(byExactText(container, "推奨"));
    await flush();
    const itemCell = byContainsText(container, "救命キット", ".sd-cell");
    expect(itemCell.textContent, "消耗品側の枠が(もう存在しない)遺物の奪い合いで空いていない").toContain("✓ 持ち帰る");

    click(byExactText(container, "浮上する"));
    await flush();

    const meta = readMeta();
    expect((meta.carried || []).some((x) => x.kind === "relic"), "遺物が個別アイテムとしてストレージに残っている").toBe(false);
    expect((meta.carried || []).some((x) => x.name === "救命キット"), "消耗品側の持ち帰りが失われている").toBe(true);
    expect(meta.forgeMaterial, "「浮上する」操作が強化素材を二重加算/消費してしまっている").toBe(5);
  });
});
