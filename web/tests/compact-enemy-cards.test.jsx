// 回帰テスト: 通常戦闘(ボス戦以外)で敵が3体以上出ると、1行に収まるようカード
// (.sd-enemy)が縮小表示(.compact)される。2体以下では縮小しない。
// 2026-11-11: 「取り巻きが出てきたらボスの画像が崩れる」という指摘を受け、ボス戦は
// 常に縮小しない、という以前の方針を変更した。ボス戦では敵が2体(ボス本体+取り巻き
// 1体)になった時点で縮小するようにした(ボス本体のカードは.sd-enemy.boss.cinemaの
// CSS詳細度が.compactより高いため、クラスが付いても見た目のサイズは変わらない)。
import { describe, it, expect } from "vitest";
import { renderGame, makeCrewFixture, baseGame } from "./helpers.jsx";

function mkEnemy(id, extra = {}) {
  return {
    id, bookId: id, name: `敵${id}`, asset: "slimeGreen",
    hp: 20, maxHp: 20, atk: 1, def: 0, weak: [], resist: [],
    boss: false, anomaly: false, scanned: true,
    burning: 0, paralyzed: 0, paralyzeImmune: 0, exposed: 0,
    ...extra,
  };
}

describe("敵が3体以上の通常戦闘はカードを縮小表示する", () => {
  it("敵3体なら .sd-enemy.compact が付く", async () => {
    const game = baseGame({
      phase: "battle", crew: [makeCrewFixture()],
      enemies: [mkEnemy("e1"), mkEnemy("e2"), mkEnemy("e3")],
    });
    const { container } = await renderGame({ game });
    expect(container.querySelectorAll(".sd-enemy.compact").length).toBe(3);
  });

  it("敵2体なら縮小しない", async () => {
    const game = baseGame({
      phase: "battle", crew: [makeCrewFixture()],
      enemies: [mkEnemy("e1"), mkEnemy("e2")],
    });
    const { container } = await renderGame({ game });
    expect(container.querySelectorAll(".sd-enemy.compact").length).toBe(0);
    expect(container.querySelectorAll(".sd-enemy").length).toBe(2);
  });

  it("ボス単体なら縮小しない", async () => {
    const game = baseGame({
      phase: "battle", crew: [makeCrewFixture()],
      enemies: [mkEnemy("b1", { boss: true, hp: 500, maxHp: 500 })],
    });
    const { container } = await renderGame({ game });
    expect(container.querySelectorAll(".sd-enemy.compact").length).toBe(0);
  });

  it("ボス+取り巻きが2体になると縮小する(取り巻き出現でボス画像と重ならないようにする)", async () => {
    const game = baseGame({
      phase: "battle", crew: [makeCrewFixture()],
      enemies: [mkEnemy("b1", { boss: true, hp: 500, maxHp: 500 }), mkEnemy("e2")],
    });
    const { container } = await renderGame({ game });
    expect(container.querySelectorAll(".sd-enemy.compact").length).toBe(2);
  });
});
