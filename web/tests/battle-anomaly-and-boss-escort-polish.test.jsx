// 回帰テスト: 2026-11-11の戦闘画面の2件の指摘。
// - 「戦闘画面で異物(異常個体)の名前は不要」→ 異常個体だけ名前表示(.sd-ename)を省く
//   (通常敵・ボスは引き続き表示する)。
// - 「取り巻きが出てきたらボスの画像が崩れる」→ ボス戦でも敵が2体以上(ボス本体+取り巻き)
//   になったら compact 表示にし、カードが画面外へ溢れてボスの画像(.sd-boss-cinema)と
//   重ならないようにする。ボス本体のカードは.sd-enemy.boss.cinemaのCSS詳細度が
//   .compactより高いため、大きさは変わらない。
import { describe, it, expect } from "vitest";
import { renderGame, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("異常個体の名前非表示", () => {
  it("異常個体はsd-enameが出ない(通常敵は出る)", async () => {
    const crew = makeCrewFixture();
    const anomaly = {
      id: "anom1", bookId: "mutant0", name: "テスト変異個体", asset: "driftEye",
      hp: 999, maxHp: 999, atk: 1, def: 0, weak: [], resist: [],
      anomaly: true, fleeIn: 3, boss: false, scanned: true,
      burn: false, drain: false, stun: false, paralyzed: 0, burning: 0, exposed: 0,
    };
    const normal = {
      id: "e1", bookId: "lanternfish", name: "テスト雑魚", asset: "lanternfish",
      hp: 100, maxHp: 100, atk: 1, def: 0, weak: [], resist: [],
      anomaly: false, boss: false, scanned: true,
    };
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [anomaly, normal], turnIdx: 0 });
    const { container } = await renderGame({ game });

    const names = Array.from(container.querySelectorAll(".sd-ename")).map((el) => el.textContent);
    expect(names, "異常個体の名前が表示されてしまっている").not.toContain("テスト変異個体");
    expect(names, "通常敵の名前が消えてしまっている").toContain("テスト雑魚");
  });
});

describe("ボス戦で取り巻きが出た時のレイアウト", () => {
  it("ボス本体1体だけの時はcompactにならない", async () => {
    const crew = makeCrewFixture();
    const boss = {
      id: "boss1", bookId: "bossKraken", name: "テストボス", asset: "bossKraken",
      hp: 500, maxHp: 500, atk: 5, def: 0, weak: [], resist: [], boss: true, scanned: true,
    };
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [boss], turnIdx: 0 });
    const { container } = await renderGame({ game });

    expect(container.querySelector(".sd-field.compact"), "ボス単体なのにcompactになっている").toBeFalsy();
  });

  it("ボス+取り巻きが2体になると、取り巻きのカードはcompactになる(ボス本体は変わらない)", async () => {
    const crew = makeCrewFixture();
    const boss = {
      id: "boss1", bookId: "bossKraken", name: "テストボス", asset: "bossKraken",
      hp: 500, maxHp: 500, atk: 5, def: 0, weak: [], resist: [], boss: true, scanned: true,
    };
    const escort = {
      id: "escort1", bookId: "krillSwarm", name: "取り巻き", asset: "krillSwarm",
      hp: 50, maxHp: 50, atk: 2, def: 0, weak: [], resist: [], boss: false, anomaly: false, scanned: true,
    };
    const game = baseGame({ phase: "battle", crew: [crew], enemies: [boss, escort], turnIdx: 0 });
    const { container } = await renderGame({ game });

    expect(container.querySelector(".sd-field.compact"), "ボス+取り巻きなのにcompactになっていない").toBeTruthy();
    // ボス本体のカード(.cinema)は、.sd-enemy.boss.cinemaのCSS詳細度が.compactより
    // 高いため、compactクラスが付いていても実際の幅は変わらない(CSSの話なのでここでは
    // クラスの付与だけ確認する)。
    const bossCard = container.querySelector(".sd-enemy.boss");
    expect(bossCard, "ボスのカードが見つからない").toBeTruthy();
    expect(bossCard.className).toContain("cinema");
  });
});
