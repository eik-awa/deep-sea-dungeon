// 回帰テスト: 隊の人数による敵の強さの補正(2027-01-02)。
// 以前は人数で増えるのが敵のHPだけだったため、人数を増やすほど「隊の合計HPは増えるのに、
// 受けるダメージの合計は変わらない」状態になり、8人だけ急に簡単になっていた。4人目から、
// 敵が同じ手番にもう1回攻撃する(追撃)ことがあるようにした。また魚雷は固定ダメージのため
// 人数で敵のHPが増えると弱くなっていた(レビュー)ので、敵のHPと同じ倍率をかける。
import { describe, it, expect, afterEach, vi } from "vitest";
import { renderGame, byContainsText, click, flush, readGame, makeCrewFixture, baseGame, openItemsTab } from "./helpers.jsx";

const enemy = () => ({
  id: "e1", bookId: "lanternfish", name: "テスト敵", asset: "lanternfish",
  hp: 999, maxHp: 999, atk: 10, def: 0, weak: [], resist: [],
  boss: false, anomaly: false, scanned: true,
  burn: false, drain: false, stun: false, paralyzed: 0, burning: 0, exposed: 0,
});
// 最後の1人(潜兵)がスキルを使うと、そのまま敵の手番になる
const party = (n) => {
  const types = ["harpoon", "sweeper", "cabler", "thermal", "medic", "scanner", "resonator"];
  const list = Array.from({ length: n - 1 }, (_, i) => makeCrewFixture({ id: `c${i}`, type: types[i], name: `隊員${i}`, hp: 100 }));
  return [...list, makeCrewFixture({ id: "last", type: "diver", name: "潜兵", hp: 100 })];
};
const hitLogs = (g) => g.logs.filter((l) => l.text.includes("ダメージを受けた")).length;

async function runEnemyPhase(n) {
  const crew = party(n);
  const game = baseGame({ phase: "battle", crew, enemies: [enemy()], turnIdx: n - 1 });
  const { container } = await renderGame({ game });
  // ここから先は乱数を小さい値に固定する(追撃の抽選が当たる側)
  vi.spyOn(Math, "random").mockReturnValue(0.05);
  click(container.querySelector(".sd-btn.amber.sd-btn-lg"));
  await flush(1500);
  return readGame();
}

describe("隊の人数による敵の追撃", () => {
  afterEach(() => vi.restoreAllMocks());

  it("3人のときは追撃しない(乱数が小さくても1回だけ攻撃する)", async () => {
    const g = await runEnemyPhase(3);
    expect(hitLogs(g)).toBe(1);
    expect(g.logs.some((l) => l.text.includes("追撃")), "3人なのに追撃している").toBe(false);
  });

  it("4人のときは確率で同じ手番にもう1回攻撃する", async () => {
    const g = await runEnemyPhase(4);
    expect(g.logs.some((l) => l.text.includes("テスト敵の追撃!")), "追撃のログが無い").toBe(true);
    expect(hitLogs(g), "追撃のダメージが入っていない").toBe(2);
  });
});

describe("魚雷の威力は人数による敵のHPの倍率に合わせる", () => {
  it("6人のとき、魚雷の固定ダメージは敵のHPと同じ倍率(2^1.05)で増える", async () => {
    const torpedo = { id: "bomb-1", kind: "item", itemId: "torpedo", name: "小型魚雷", asset: "torpedo", rarity: "std" };
    const crew = party(6);
    // depth=5 → 3人なら 40+5*4 = 60。6人なら round(60 * 2^1.05) = 124
    const expected = Math.round(60 * 2 ** 1.05);
    const game = baseGame({ phase: "battle", crew, enemies: [{ ...enemy(), hp: 500, maxHp: 500 }], turnIdx: 0, depth: 5, bag: [torpedo], bagOpen: true });
    const { container } = await renderGame({ game });
    openItemsTab(container);
    await flush();
    const cell = byContainsText(container, "小型魚雷", ".sd-cell");
    expect(cell.textContent, "使用前の表示が人数の倍率を反映していない").toContain(`固定ダメージ ${expected}`);
    click(cell);
    await flush(700);
    expect(readGame().enemies[0].hp).toBe(500 - expected);
  });
});
