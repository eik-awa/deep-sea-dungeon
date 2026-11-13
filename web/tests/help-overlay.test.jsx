// 回帰テスト: 「遊び方」画面。クルー職・戦闘・装備と鍛冶・アイテム・帰還と継承・
// 潜航の進め方の6タブに分けて説明するヘルプ画面が、タイトル画面から開け、
// タブを切り替えると対応する内容が表示されることを確認する。
// 2026-11-03: ダンジョンローグの遊び方画面を参考に、「何ができるのか」を細かく記載する
// 方針で内容を拡充した(ランダム編成・再抽選、道中イベントの種類別解説、海域の再挑戦、
// 広告でできること、ストレージの持ち出し選択、瀕死時の装備変更拒否)。該当するタブに
// その見出しが出ていることを確認する。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush } from "./helpers.jsx";

describe("遊び方画面", () => {
  it("タイトル画面から開け、6つのタブが表示される", async () => {
    const { container } = await renderGame({});

    click(byContainsText(container, "遊び方", ".sd-btn"));
    await flush();

    // 既定タブ(① クルー職)の内容。クルー職の説明が実データ(CREW_TYPES)から生成されている
    expect(container.textContent).toContain("クルー職ごとの効果");
    // 装備の説明(③ 装備・鍛冶タブ)はまだ開いていないので出ていないはず
    expect(container.textContent).not.toContain("戦闘中は消耗品のみ使用可能");

    for (const label of ["クルー職", "戦闘", "装備・鍛冶", "アイテム", "帰還と継承", "潜航の進め方"]) {
      expect(byContainsText(container, label, ".sd-sk-cat"), `タブ「${label}」が見つからない`).toBeTruthy();
    }

    // 個別の「戻る」は廃止し、常時表示の下部タブバー(メイン)で閉じる
    const closeBtn = byContainsText(container, "メイン", ".sd-hometab");
    expect(closeBtn, "メインタブが見つからない").toBeTruthy();
    click(closeBtn);
    await flush();
    expect(container.textContent).not.toContain("クルー職ごとの効果");
  });

  it("クルー職タブに、出航編成がランダム抽選・再抽選できることの説明がある", async () => {
    const { container } = await renderGame({});

    click(byContainsText(container, "遊び方", ".sd-btn"));
    await flush();

    expect(container.textContent).toContain("出航編成はどう決まるか");
    expect(container.textContent).toContain("無作為に選ばれます");
    expect(container.textContent).toContain("再抽選");
  });

  it("タブを切り替えると、そのタブの内容に入れ替わる", async () => {
    const { container } = await renderGame({});

    click(byContainsText(container, "遊び方", ".sd-btn"));
    await flush();

    click(byContainsText(container, "装備・鍛冶", ".sd-sk-cat"));
    await flush();
    expect(container.textContent).toContain("装備はいつ整えるか");
    expect(container.textContent).toContain("鍛冶(素材で装備を永久に鍛える)");
    expect(container.textContent).toContain("HPが足りないため");
    expect(container.textContent).not.toContain("クルー職ごとの効果");

    click(byContainsText(container, "帰還と継承", ".sd-sk-cat"));
    await flush();
    expect(container.textContent).toContain("帰還(自主的に潜航を切り上げる)");
    expect(container.textContent).toContain("全滅した場合");
    expect(container.textContent).toContain("広告でできること");
    expect(container.textContent).toContain("船内ストレージとチェックポイント");
    expect(container.textContent).toContain("タップして今回持ち出す物を選べます");

    click(byContainsText(container, "アイテム", ".sd-sk-cat"));
    await flush();
    expect(container.textContent).toContain("消耗品の種類");
    expect(container.textContent).toContain("レア度");

    click(byContainsText(container, "潜航の進め方", ".sd-sk-cat"));
    await flush();
    expect(container.textContent).toContain("深度と海域の構造");
    expect(container.textContent).toContain("道中で出会うイベント");
    expect(container.textContent).toContain("海域を選んで再挑戦");
    for (const node of ["残骸", "補給", "廃品回収", "行商", "関所", "人魚", "救難信号"]) {
      expect(container.textContent, `道中イベント「${node}」の説明が無い`).toContain(node);
    }
  });
});
