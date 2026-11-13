// 回帰テスト: クルーカードの装備/武器表示。
// 2026-11-08: 素のテキスト(アイコン無し)で並ぶだけでタップしても何も起きなかったのを、
// アイコン付きのタップ可能な要素に変え、タップで詳細シートが開くようにした。
// 2026-11-09追記: アイコンをキャラ本体と同程度の大きさ(44px枠)にし、装備/武器を横並びに。
// ステータス内訳は一覧からは削除し詳細シートのみに。空欄は点線枠で表示した。
// 2026-11-09さらに追記: アイコン右上の✕バッジ(18pxで押しにくいという指摘)を廃止し、
// 「装備クリックしたら解除ボタンが出るようにして欲しい」という要望どおり、詳細シート側に
// 大きめの「外す」ボタン(aria-label="◯◯を外して収納")を置く形に一本化した。
import { describe, it, expect } from "vitest";
import { renderGame, byAriaLabel, click, flush, readGame, makeCrewFixture, makeGearFixture, baseGame } from "./helpers.jsx";

describe("クルーカードの装備/武器アイコン", () => {
  it("装備(suit)のアイコンをタップすると詳細シートが開き、名前・ステータスが表示される", async () => {
    const gear = makeGearFixture({ id: "g1", name: "作業用耐圧服", hp: 20, atk: 0, def: 2 });
    const crew = makeCrewFixture({ gear });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    const icon = byAriaLabel(container, "装備: 作業用耐圧服");
    expect(icon, "装備アイコンが見つからない").toBeTruthy();
    click(icon);
    await flush();

    expect(container.textContent, "詳細シートが開いていない").toContain("タップで閉じる");
    expect(container.textContent).toContain("作業用耐圧服");
  });

  it("武器のアイコンをタップすると詳細シートが開く", async () => {
    const weapon = makeGearFixture({ id: "w1", slot: "weapon", name: "簡易銛先", hp: 0, atk: 6, def: 0, asset: "weapon_shallow_1" });
    const crew = makeCrewFixture({ weapon });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    const icon = byAriaLabel(container, "武器: 簡易銛先");
    expect(icon, "武器アイコンが見つからない").toBeTruthy();
    click(icon);
    await flush();

    expect(container.textContent).toContain("タップで閉じる");
    expect(container.textContent).toContain("簡易銛先");
  });

  it("詳細シートの外側をタップすると閉じる", async () => {
    const gear = makeGearFixture({ id: "g2", name: "強化耐圧服" });
    const crew = makeCrewFixture({ gear });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    click(byAriaLabel(container, "装備: 強化耐圧服"));
    await flush();
    expect(container.textContent).toContain("タップで閉じる");

    click(container.querySelector(".sd-tip"));
    await flush();
    expect(container.textContent).not.toContain("タップで閉じる");
  });

  it("武器が無い(空欄)クルーには外すボタンが出ず、アイコンは点線枠のプレースホルダーになる", async () => {
    // 2026-11-11: 「キャラの空欄タップしたら装備できるように」という要望に対応し、
    // 空欄のaria-labelは「武器なし」から「武器なし(タップで装着)」になった。
    const crew = makeCrewFixture({ weapon: null });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(byAriaLabel(container, "武器なし(タップで装着)"), "空欄プレースホルダーが見つからない").toBeTruthy();
    expect(byAriaLabel(container, "武器を外して収納"), "装備していないのに外すボタンが出ている").toBeFalsy();
  });

  it("装備アイコンをタップすると詳細シート内に「外す」ボタンが出て、押すとシートが閉じて装備が外れる", async () => {
    const gear = makeGearFixture({ id: "g3", name: "試作耐圧殻" });
    const crew = makeCrewFixture({ gear });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    click(byAriaLabel(container, "装備: 試作耐圧殻"));
    await flush();
    expect(container.textContent, "詳細シートが開いていない").toContain("タップで閉じる");

    const removeBtn = byAriaLabel(container, "装備を外して収納");
    expect(removeBtn, "詳細シート内に「外す」ボタンが見つからない").toBeTruthy();
    click(removeBtn);
    await flush();

    expect(container.textContent, "外した後も詳細シートが開いたままになっている").not.toContain("タップで閉じる");
    const g = readGame();
    expect(g.crew[0].gear, "「外す」ボタンを押しても外れていない").toBeNull();
    expect(g.bag.some((x) => x.id === "g3"), "外した装備が収納に戻っていない").toBe(true);
  });

  it("戦闘中は詳細シートに「外す」ボタンが出ない(戦闘中は着脱禁止)", async () => {
    const gear = makeGearFixture({ id: "g4", name: "耐圧服(戦闘中)" });
    const crew = makeCrewFixture({ gear });
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [], bagOpen: true });
    const { container } = await renderGame({ game });

    click(byAriaLabel(container, "装備: 耐圧服(戦闘中)"));
    await flush();
    expect(container.textContent).toContain("タップで閉じる");
    expect(byAriaLabel(container, "装備を外して収納"), "戦闘中なのに外すボタンが出ている").toBeFalsy();
  });
});
