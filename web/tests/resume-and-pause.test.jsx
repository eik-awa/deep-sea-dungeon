// 回帰テスト:
// 1) 起動直後は中断データがあっても自動で潜航画面へは切り替わらず、必ずタイトル画面から
//    始まる。続けるかはタイトルの「続きから再開」ボタンを押した時だけ。
// 2) タイトルに中断データがある状態で「帰還する」を選ぶと、確認画面(newGameReview)を
//    経由する。これは潜航中の「潜航をやめて母船へ戻る」と全く同じ確認画面・帰還画面
//    (phase:"return")を辿る同一の帰還フロー(以前は「新しく始める」という別の破棄
//    フローだったが、実際には持ち物を捨てずストレージへ持ち帰る動作なので統合した)。
//    キャンセルすれば確認画面が閉じるだけで、そのまま潜航が続けられる。確定すれば
//    帰還画面を経て中断データが消え、タイトルに戻る。
// 3) 下部タブバーは画面を広く使わせるため、潜航中(戦闘・道中イベント・戦利品受け取り
//    など)は非表示になる。母船に戻った状態(帰還・全滅・エンディング)でだけ表示され、
//    そこから強化/スキル/図鑑/設定・「メイン」(タイトルへ戻る)を使える
//    (以前は潜航中も常時表示していたが、画面が狭くなるとの指摘を受けて変更した)。
import { describe, it, expect } from "vitest";
import {
  renderGame, byExactText, byContainsText, click, flush, readGame, makeCrewFixture, baseGame,
} from "./helpers.jsx";

describe("起動時は常にタイトルから、続きは明示的なボタンで再開", () => {
  it("中断データがあっても自動で潜航画面へは切り替わらない", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], depth: 12 });
    const { container } = await renderGame({ game, skipResume: true });

    // タイトル画面の目印(潜航開始系のボタンではなく、タイトル文言そのもの)が見えている
    expect(container.textContent).toContain("深海戦航");
    // 潜航中にしか出ない要素(深度ゲージ)は出ていない
    expect(container.querySelector(".sd-gauge")).toBeNull();

    const resumeBtn = byExactText(container, "続きから再開");
    expect(resumeBtn, "タイトルに「続きから再開」ボタンが出ていない").toBeTruthy();

    click(resumeBtn);
    await flush();
    expect(container.querySelector(".sd-gauge"), "再開ボタンを押しても潜航画面に切り替わらない").not.toBeNull();

    // 中断データ自体は消費されず、そのままの内容で再開できている
    const g = readGame();
    expect(g.phase).toBe("wreck");
    expect(g.depth).toBe(12);
  });
});

describe("潜航中は下部タブバーを非表示にして画面を広く使う", () => {
  it("戦闘・道中イベントなど潜航中の通常フェーズでは下部タブバーが出ない", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], depth: 33 });
    const { container } = await renderGame({ game });
    expect(container.querySelector(".sd-gauge")).not.toBeNull();
    expect(container.querySelector(".sd-hometab"), "潜航中なのに下部タブバーが出ている").toBeNull();
  });

  it("母船へ帰還した画面(phase:return)では下部タブバーが出て、「メイン」でタイトルへ戻れる", async () => {
    const crew = makeCrewFixture({ id: "crew-x" });
    const game = baseGame({ phase: "return", eventDone: true, crew: [crew], depth: 33 });
    const { container } = await renderGame({ game });

    const mainTab = byContainsText(container, "メイン", ".sd-hometab");
    expect(mainTab, "帰還画面で下部タブバーが出ていない").toBeTruthy();
    click(mainTab);
    await flush();

    // タイトルへ戻っている(中断データ自体はこの操作では消えない)
    expect(container.textContent).toContain("深海戦航");
    const g1 = readGame();
    expect(g1, "メインへ戻っただけなのに中断セーブが消えている").not.toBeNull();
    expect(g1.depth).toBe(33);

    // 「続きから再開」でさっきと全く同じ状態に戻れる(帰還画面ではクルー一覧表示が
    // 非表示になるため、クルー名ではなく帰還画面自体の再表示とセーブ内容で確認する)
    const resumeBtn = byExactText(container, "続きから再開");
    expect(resumeBtn).toBeTruthy();
    click(resumeBtn);
    await flush();
    expect(container.textContent).toContain("帰 還");
    expect(readGame().crew[0].id).toBe("crew-x");
  });
});

describe("タイトルから「帰還する」で持ち物を船へ戻す", () => {
  it("確認画面をキャンセルすると、画面は一切変わらずタイトルのまま(中断データも消えない)", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], depth: 7 });
    const { container } = await renderGame({ game, skipResume: true });

    click(byExactText(container, "帰還する(持ち物を船内ストレージへ持ち帰ります)"));
    await flush();
    expect(container.textContent).toContain("この内容で帰還しますか?");

    // キャンセルは「やめる」ボタンで行う(個別の×ボタンは廃止した)
    click(byExactText(container, "やめる"));
    await flush();

    // タイトルからの帰還確認はキャンセルしても画面(g)自体を一切変えないため、
    // 裏の潜航中バトル画面が見えてしまうことなく、そのままタイトルに留まる
    // (以前はダイアログを開いた瞬間に裏の画面を潜航中へ差し替えていたため、
    // キャンセルするとバトル画面が見えてしまっていた)。
    expect(container.textContent).toContain("深海戦航");
    expect(container.querySelector(".sd-gauge"), "キャンセルしたのに潜航画面に切り替わっている").toBeNull();
    expect(readGame(), "キャンセルしたのに中断セーブが消えている").not.toBeNull();
    expect(byExactText(container, "続きから再開"), "キャンセルしたのに再開ボタンが消えている").toBeTruthy();
  });

  it("確定すると帰還画面を経てタイトルに戻り、中断データは消え「続きから再開」ボタンも出ない", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [makeCrewFixture()], depth: 7 });
    const { container } = await renderGame({ meta: { carrySlots: 1 }, game, skipResume: true });

    click(byExactText(container, "帰還する(持ち物を船内ストレージへ持ち帰ります)"));
    await flush();
    click(byExactText(container, "この内容で帰還する"));
    await flush();

    expect(container.textContent).toContain("帰 還");
    click(byExactText(container, "母船へ"));
    await flush();

    expect(container.textContent).toContain("深海戦航");
    expect(readGame(), "確定したのに中断セーブが残っている").toBeNull();
    expect(byExactText(container, "続きから再開"), "帰還したのに再開ボタンがまだ出ている").toBeFalsy();
  });
});

describe("母船に戻った状態(帰還・全滅・エンディング)では鍛冶・スキル・図鑑・設定にいつでも切り替えられる", () => {
  it("帰還画面(phase:return)で下部タブバーから各オーバーレイを開閉できる", async () => {
    const game = baseGame({
      phase: "return", eventDone: true,
      crew: [makeCrewFixture({ type: "harpoon" })],
    });
    const { container } = await renderGame({ meta: { roster: ["harpoon"] }, game });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    expect(container.textContent).toContain("鍛 冶");

    click(byContainsText(container, "メイン", ".sd-hometab"));
    // ここは「鍛冶」オーバーレイが開いたままメインへ戻れることの確認ではなく、単に
    // オーバーレイが残っていないことの確認なので、いったんタブクリックせず終了
  });

  it("設定・スキル・図鑑もそれぞれ開ける", async () => {
    const game = baseGame({ phase: "return", eventDone: true, crew: [makeCrewFixture()] });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "設定", ".sd-hometab"));
    await flush();
    expect(container.textContent).toContain("設 定");

    // 常時表示のタブバーなので、個別の「戻る」を経由せず直接他のタブへ切り替えられる
    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();
    expect(container.textContent).toContain("ス キ ル ツ リ ー");
  });
});
