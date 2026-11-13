// 回帰テスト: クルー一覧(装備/収納画面)に「HP 47 / 40 + 7  ATK 5  DEF 5」のような
// 小さな数値表記を追加した(2026-11-09)。基礎maxHp(baseMaxHp)と装備等のボーナス分を
// 分けて見せつつ、最終的なATK/DEF(装備ボーナス込み)もまとめて確認できるようにした。
// 2026-11-10追記: 幅の狭いカード(装備・収納画面の2列カード)では折り返しが起き、
// 「DEF」とその値の間で改行されて見にくい実バグがあった(ユーザー指摘「UIが見にくい」の
// 調査中に発覚)。各グループ内部(ラベルと値の間、「/」の前後)はnbsp( )でつなぎ、
// グループ同士の間(半角スペース2つ)だけ改行可能にしたため、期待文字列もnbsp込みにする。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, makeCrewFixture, makeGearFixture, baseGame } from "./helpers.jsx";

const nb = " ";

describe("クルー一覧の数値表記", () => {
  it("装備ボーナスがあると「HP現在 / 基礎 + ボーナス  ATK x  DEF y」の形で表示される", async () => {
    const gear = makeGearFixture({ id: "g1", name: "強化耐圧服", hp: 7, atk: 0, def: 5 });
    const crew = makeCrewFixture({ hp: 47, maxHp: 47, baseMaxHp: 40, atk: 5, gear });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(byContainsText(container, `HP${nb}47${nb}/${nb}40${nb}+${nb}7  ATK${nb}5  DEF${nb}5`, ".sd-cr-hp"),
      "HP/ATK/DEFの数値表記が想定どおりでない").toBeTruthy();
  });

  it("装備ボーナスが無い(baseMaxHp==maxHp)場合は「+n」を付けない", async () => {
    const crew = makeCrewFixture({ hp: 30, maxHp: 40, baseMaxHp: 40, atk: 5 });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], drops: [], bagOpen: true });
    const { container } = await renderGame({ game });

    expect(byContainsText(container, `HP${nb}30${nb}/${nb}40  ATK${nb}5  DEF${nb}0`, ".sd-cr-hp"),
      "ボーナス無しの表記が想定どおりでない").toBeTruthy();
  });
});
