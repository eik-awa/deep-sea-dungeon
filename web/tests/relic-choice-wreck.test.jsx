// 回帰テスト: 「遺物は選択制にして」(2026-11-12)。救難信号(3人の候補から1人だけ迎え入れる)
// と同じ形で、残骸(wreck)調査で遺物が出た時も3点の候補から1点だけ選んで持ち帰るように
// した。選ばなかった残り2点は失われる。進もうとすると未選択の場合は一度確認が挟まる
// (他のイベント・戦利品と同じ「置いていきます」系の確認)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

// 乱数で「調査する」の結果が常に遺物枠(roll<0.30)に入るよう固定する。
// 「調査する」をタップするところまでこの関数のtry節の中で行うこと(finallyでMath.randomを
// 戻すのが早すぎると、実際のロールが本物の乱数に戻ってしまう)。
async function withRelicRoll(fn) {
  const orig = Math.random;
  Math.random = () => 0.01;
  try { return await fn(); } finally { Math.random = orig; }
}

describe("残骸調査で遺物が出た時の3択", () => {
  it("遺物が出ると3点の候補が並び、1点選ぶと残りは失われる", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: false, crew: [crew], relics: [] });

    const { container } = await withRelicRoll(async () => {
      const r = await renderGame({ game });
      click(byExactText(r.container, "調査する"));
      await flush();
      return r;
    });

    expect(container.textContent, "3択の案内が出ていない").toContain("持ち帰れるのは1つだけ");
    let g = readGame();
    expect(g.relicChoice?.length, "候補が3点出ていない").toBe(3);

    const chosenName = g.relicChoice[0].name;
    click(byContainsText(container, chosenName, ".sd-cell"));
    await flush();

    g = readGame();
    expect(g.relicChoice, "選んだ後も候補が残っている").toBeNull();
    expect(g.relics.some((r) => r.name === chosenName), "選んだ遺物が確保されていない").toBe(true);
    expect(g.relics.length, "選ばなかった分まで増えている").toBe(1);
  });

  it("選ばずに進もうとすると確認が挟まり、そのまま進むと3点とも失われる", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: false, crew: [crew], relics: [], depth: 5, node: 0, nodes: ["wreck", "supply"] });

    const { container } = await withRelicRoll(async () => {
      const r = await renderGame({ game });
      click(byExactText(r.container, "調査する"));
      await flush();
      return r;
    });

    click(byContainsText(container, "降下を続ける", "button"));
    await flush();

    expect(container.textContent, "遺物未選択の確認ダイアログが出ていない").toContain("遺物を選ばずに進みます");
    let g = readGame();
    expect(g.relicChoice?.length, "確認段階ではまだ候補が残っているはず").toBe(3);

    click(byExactText(container, "選ばずに降下 ↓"));
    await flush();

    g = readGame();
    expect(g.relicChoice, "進んだのに候補が残っている").toBeNull();
    expect(g.relics.length, "選ばず進んだのに遺物が増えている").toBe(0);
    expect(g.node, "次のノードへ進んでいない").toBe(1);
  });

  // 2026-11-22: 枠が満杯の時は黙って収納へ回すのをやめ、入れ替えるか収納へ入れるかを選ぶ画面を出す
  // (レビュー「遺物が変更できない」)。
  it("遺物枠が満杯の時に選ぶと入れ替え画面が出て、「装着せず収納へ入れる」で収納へ回される", async () => {
    const crew = makeCrewFixture();
    const existingRelics = [
      { id: "r1", kind: "relic", relicId: "coilHeart", name: "螺旋の心臓", desc: "d", rarity: "rare" },
      { id: "r2", kind: "relic", relicId: "ballast", name: "均衡バラスト", desc: "d", rarity: "rare" },
    ];
    const game = baseGame({ phase: "wreck", eventDone: false, crew: [crew], relics: existingRelics, bag: [] });

    const { container } = await withRelicRoll(async () => {
      const r = await renderGame({ meta: { relicSlots: 2 }, game });
      click(byExactText(r.container, "調査する"));
      await flush();
      return r;
    });

    const g0 = readGame();
    const chosenName = g0.relicChoice[0].name;
    click(byContainsText(container, chosenName, ".sd-cell"));
    await flush();
    expect(container.textContent, "入れ替え画面が出ていない").toContain("どの遺物と入れ替える?");

    click(byExactText(container, "装着せず収納へ入れる"));
    await flush();

    const g = readGame();
    expect(g.relics.length, "枠が満杯なのに増えてしまっている").toBe(2);
    expect(g.bag.some((x) => x.name === chosenName), "選んだ遺物が収納へ回されていない").toBe(true);
    expect(container.textContent, "収納へ回した旨のログが出ていない").toContain("収納へ回した");
  });

  it("遺物枠が満杯の時に選んで「これと入れ替える」と、外した遺物が収納へ入り、選んだ遺物を装着する", async () => {
    const crew = makeCrewFixture();
    const existingRelics = [
      { id: "r1", kind: "relic", relicId: "coilHeart", name: "螺旋の心臓", desc: "d", rarity: "rare" },
      { id: "r2", kind: "relic", relicId: "ballast", name: "均衡バラスト", desc: "d", rarity: "rare" },
    ];
    const game = baseGame({ phase: "wreck", eventDone: false, crew: [crew], relics: existingRelics, bag: [] });

    const { container } = await withRelicRoll(async () => {
      const r = await renderGame({ meta: { relicSlots: 2 }, game });
      click(byExactText(r.container, "調査する"));
      await flush();
      return r;
    });

    const chosen = readGame().relicChoice[0];
    click(byContainsText(container, chosen.name, ".sd-cell"));
    await flush();
    const swapCell = Array.from(container.querySelectorAll(".sd-cell")).find((el) => el.textContent.includes("螺旋の心臓") && el.textContent.includes("これと入れ替える"));
    click(swapCell);
    await flush();

    const g = readGame();
    expect(g.relics.map((r) => r.name)).toContain(chosen.name);
    expect(g.relics.map((r) => r.name), "外したはずの遺物がまだ付いている").not.toContain("螺旋の心臓");
    expect(g.bag.some((x) => x.name === "螺旋の心臓"), "外した遺物が収納へ入っていない").toBe(true);
    expect(g.relicChoice, "3択が閉じていない").toBe(null);
  });
});
