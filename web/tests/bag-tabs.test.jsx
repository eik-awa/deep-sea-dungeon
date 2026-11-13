// 回帰テスト: 姉妹作(ダンジョンローグ)のUIレビュー取り込み(2026-11-10)。
// 装備・収納オーバーレイを「クルーと装備」+「装備/武器/遺物/消耗品」全部を1列に積んだ
// 長いスクロールから、「装備」(クルーと今の装備)/「中身」(収納の中身)の排他タブに分けた。
// 深海戦航では(姉妹作と違い)装備の入れ替え・消耗品の使用がどの場面からも同じくらい
// 頻繁に行われるため、既定タブは常に「装備」(=以前からの見た目と同じ)にして、
// 既存の操作導線を変えないようにしている。「中身」はもう1タップで切り替える追加の導線。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byExactText, click, flush, makeCrewFixture, baseGame, openItemsTab, openEquipTab } from "./helpers.jsx";

describe("装備・収納のタブ(装備/中身)", () => {
  it("既定タブは「装備」で、クルーと装備だけが見え、収納の中身は見えない", async () => {
    const medkit = { id: "mk-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: [medkit], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(container.textContent, "既定でクルーと装備が見えていない").toContain("クルーと装備");
    expect(container.textContent, "既定なのに収納の中身(消耗品)まで見えてしまっている").not.toContain("救命キット");
  });

  it("「中身」タブに切り替えると収納の中身(消耗品)が見え、クルーと装備は隠れる", async () => {
    const medkit = { id: "mk-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: [medkit], bagOpen: true });
    const { container } = await renderGame({ game });

    openItemsTab(container);
    await flush();

    expect(byContainsText(container, "救命キット", ".sd-cell"), "「中身」タブなのに消耗品が見えていない").toBeTruthy();
    expect(container.textContent, "「中身」タブなのにクルーと装備が見えてしまっている").not.toContain("クルーと装備");

    // 「装備」タブに戻ると元に戻る
    openEquipTab(container);
    await flush();
    expect(container.textContent).toContain("クルーと装備");
    expect(container.textContent).not.toContain("救命キット");
  });

  it("「潜航をやめて母船へ戻る」は、どちらのタブからでも押せる", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(byExactText(container, "潜航をやめて母船へ戻る"), "装備タブで帰還ボタンが見えない").toBeTruthy();
    openItemsTab(container);
    await flush();
    expect(byExactText(container, "潜航をやめて母船へ戻る"), "中身タブで帰還ボタンが見えない").toBeTruthy();
  });

  it("装備・収納を開くたび、既定タブ(装備)に戻る(前回「中身」を見ていても引き継がない)", async () => {
    const medkit = { id: "mk-1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], bag: [medkit], bagOpen: false });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "装備・収納", "button"));
    await flush();
    openItemsTab(container);
    await flush();
    expect(container.textContent).toContain("救命キット");

    // 閉じて再度開く
    click(byExactText(container, "戻る"));
    await flush();
    click(byContainsText(container, "装備・収納", "button"));
    await flush();

    expect(container.textContent, "再度開いたのに前回の「中身」タブを引き継いでいる").toContain("クルーと装備");
  });
});
