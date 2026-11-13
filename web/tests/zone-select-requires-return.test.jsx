// 回帰テスト(実バグ): タイトルに中断中の潜航がある状態で「海域を選んで再挑戦」を押すと、
// 以前はそのまま海域選択(zoneSelect)→出航編成(CrewSelect)→startDive と進めてしまい、
// startDive の clearGameState() によって中断中の潜航が持っていた装備・遺物・消耗品が、
// 帰還の持ち帰り選択(NewGameReviewOverlay)を一切経由せずそのまま消えていた
// (「潜航をやめて母船へ戻る」や通常の「帰還する」とは別の、一括ロストの抜け道)。
// 修正: 中断中は「海域を選んで再挑戦」を押しても、必ず一度「帰還する」と同じ確認・
// 持ち帰り選択を経由させてから海域選択へ進むようにした。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("中断中に「海域を選んで再挑戦」を押すと帰還を経由する", () => {
  it("確認(帰還)画面を経由し、持ち物が失われずに海域選択へ到達する", async () => {
    const gear = { id: "gear-1", kind: "gear", slot: "suit", band: "shallow", name: "テスト装備", rarity: "rare", asset: "suit_shallow_3", hp: 15, atk: 0, def: 3 };
    const crew = makeCrewFixture({ gear });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], depth: 7 });
    // checkpoint:2 で海域1が再挑戦可能(unlockedZones>0)になる
    const { container } = await renderGame({ meta: { checkpoint: 2, carrySlots: 1 }, game, skipResume: true });

    const zoneBtn = byExactText(container, "海域を選んで再挑戦");
    expect(zoneBtn, "「海域を選んで再挑戦」ボタンが見つからない").toBeTruthy();
    click(zoneBtn);
    await flush();

    // 直接 zoneSelect へは行かず、帰還の確認画面を経由する
    expect(container.textContent, "帰還の確認画面を経由していない(直接ステージ選択に行ってしまっている)")
      .toContain("この内容で帰還しますか?");
    expect(container.querySelector(".sd-zone-grid"), "確認前なのに海域選択まで進んでしまっている").toBeNull();

    click(byExactText(container, "この内容で帰還する"));
    await flush();

    // 帰還画面(通常の「母船へ」ではなく「海域を選ぶ →」になっている)
    expect(container.textContent).toContain("帰 還");
    const goBtn = byExactText(container, "海域を選ぶ →");
    expect(goBtn, "帰還画面の行き先が海域選択向けのボタンになっていない").toBeTruthy();
    expect(byExactText(container, "母船へ"), "通常の「母船へ」ボタンも出てしまっている").toBeFalsy();

    click(goBtn);
    await flush();

    // 海域選択画面に到達している
    expect(container.querySelector(".sd-zone-grid"), "海域選択画面に到達していない").not.toBeNull();

    // 中断中の潜航は確定的に終了し、持っていた装備は失われずストレージへ運ばれている
    expect(readGame(), "帰還を経由したのに中断セーブが残っている").toBeNull();
    const meta = readMeta();
    expect(meta.carried?.some((x) => x.name === "テスト装備"), "持ち物がストレージへ運ばれず消えている").toBe(true);
  });

  it("キャンセルすれば画面は変わらず、中断データも消えない", async () => {
    const crew = makeCrewFixture();
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], depth: 7 });
    const { container } = await renderGame({ meta: { checkpoint: 2 }, game, skipResume: true });

    click(byExactText(container, "海域を選んで再挑戦"));
    await flush();
    expect(container.textContent).toContain("この内容で帰還しますか?");

    click(byExactText(container, "やめる"));
    await flush();

    expect(container.textContent).toContain("深海戦航");
    expect(container.querySelector(".sd-zone-grid")).toBeNull();
    expect(readGame(), "キャンセルしたのに中断セーブが消えている").not.toBeNull();
    expect(byExactText(container, "続きから再開"), "キャンセルしたのに再開ボタンが消えている").toBeTruthy();
  });

  it("中断中の潜航が無ければ、今まで通り直接ステージ選択へ進める", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 2 } });

    click(byExactText(container, "海域を選んで再挑戦"));
    await flush();

    expect(container.textContent).not.toContain("この内容で帰還しますか?");
    expect(container.querySelector(".sd-zone-grid"), "直接ステージ選択へ進めていない").not.toBeNull();
  });
});
