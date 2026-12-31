// 回帰テスト: 敵の攻撃の途中でアプリを閉じ、クルー全員が力尽きたまま phase が battle の
// 中断セーブが残っていて、復活の広告をもう使えないとき、起動直後に全滅を確定させる処理が
// まだ読み込まれていない meta(state は null)を読み、例外で止まっていた。
// 起動しても止まらず、浮上画面(持ち帰りの選択)へ進み、船内ストレージも候補に残ること。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame, flush, makeCrewFixture, makeGearFixture, baseGame, readMeta } from "./helpers.jsx";

let errors;
const onError = (e) => { errors.push(e.error || e.message); e.preventDefault?.(); };
beforeEach(() => {
  errors = [];
  window.addEventListener("error", onError);
});
afterEach(() => { window.removeEventListener("error", onError); });

function stuckWipeGame(overrides = {}) {
  const crew = makeCrewFixture({ hp: 0, down: true });
  const enemy = { id: "e1", name: "テスト魚", hp: 10, maxHp: 10, atk: 1 };
  return baseGame({ depth: 6, phase: "battle", crew: [crew], enemies: [enemy], ...overrides });
}

describe("全員が力尽きた中断セーブからの再開(復活を使えないとき)", () => {
  it("この潜航で復活を使っていたら、起動直後に止まらず浮上画面へ進む", async () => {
    const stored = makeGearFixture({ id: "stored-1", name: "預けた耐圧服" });
    const { container } = await renderGame({
      meta: { deaths: 2, carried: [stored] },
      game: stuckWipeGame({ reviveUsed: true }),
      skipResume: true,
    });
    await flush(100);
    expect(errors, "起動直後の全滅の確定で例外が出ている").toEqual([]);
    expect(container.textContent).toContain("預けた耐圧服");
    expect(readMeta().deaths, "全滅の回数が1回だけ増えていない").toBe(3);
  });
});
