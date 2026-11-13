// 回帰テスト: 最終ボス(bossStar, depth=100)専用の「擬態(veiled)」ギミック。
// 「ゲームのクリアには気づきがないと到達できないように」という要望への対応。
// 見破る(観測士の「全域走査」で見破る)までは、どの属性で攻撃しても耐性(×0.5)扱いになり
// 弱点を突いたことにならない。擬態中の見せかけの「耐性」は観測記録(図鑑)にも誤って
// 記録されない(見破った後に本当の弱点/耐性だけが記録される)。
//
// 見破った後の挙動は tests/final-boss-veiled-reveal.test.jsx で確認する(同じファイル内に
// 2つ目のシナリオを置くと、1つ目のテストの残存タイマー(敵カードのタグ切替等)が2つ目の
// flush待ちに干渉して不安定になったため、ファイルを分けている)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, readMeta, makeCrewFixture, baseGame } from "./helpers.jsx";

function veiledBoss() {
  return {
    id: "boss1", bookId: "bossStar", name: "境界の観測者", asset: "bossStar",
    hp: 2000, maxHp: 2000, atk: 1, def: 0, weak: ["熱量", "生体"], resist: ["徹甲"],
    boss: true, anomaly: false, final: true, veiled: true, scanned: false,
    burn: false, drain: false, stun: false, paralyzed: 0, paralyzeImmune: 0,
    burning: 0, exposed: 0, charge: false, summoned: 0,
    summons: [], chargeLine: "", bigLine: "", summonLine: "",
  };
}

describe("最終ボスの擬態(veiled)", () => {
  it("見破る前は弱点属性で攻撃しても耐性扱いになる", async () => {
    const crew = makeCrewFixture({ type: "thermal", atk: 100 }); // thermal = 熱量(bossStarの弱点)
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [veiledBoss()], turnIdx: 0 });
    const { container } = await renderGame({ game });

    click(byExactText(container, "攻 撃"));
    await flush(700);

    const g = readGame();
    const boss = g.enemies[0];
    // 弱点(×1.6)なら100ダメージ級のはずが、耐性(×0.5)で50を少し超える程度に収まる
    const dealt = 2000 - boss.hp;
    expect(dealt, `見破る前なのに弱点ダメージが通っている(与ダメ${dealt})`).toBeLessThan(80);
    expect(boss.veiled, "まだ見破っていないのにveiledが外れている").toBe(true);

    // 見せかけの「耐性」が観測記録に誤って残っていない
    const meta = readMeta();
    expect(meta.scanned?.bossStar?.r || []).not.toContain("熱量");
  });
});
