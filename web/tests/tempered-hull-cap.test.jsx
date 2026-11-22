// 回帰テスト(2026-11-21 難易度調整): 焼き入れ殻(temperedHull)の被ダメージ上限。
// 以前は固定値15で、敵の攻撃が90〜150に達する海域7以降では被ダメージが8〜9割消え、
// メタ進行込みのシミュレーション(scripts/sim-meta-progression.mjs)でクリアした全員が
// 装着していた。上限は「そのクルーの最大HPの80%」(TEMPERED_HULL_CAP)に変更した(50%・70%でも他の遺物より
// 突出して強かったため、道具監査(--items)で他の強い遺物と同程度になる80%にした)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

const hull = { id: "relic-th", kind: "relic", relicId: "temperedHull", name: "焼き入れ殻", desc: "", rarity: "deep", asset: "temperedHull" };
function bruiser() {
  return {
    id: "e1", bookId: "lanternfish", name: "テスト敵", asset: "lanternfish",
    hp: 5000, maxHp: 5000, atk: 200, def: 0, weak: [], resist: [],
    poison: false, burn: false, drain: false, stun: false,
    scanned: true, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
  };
}

describe("焼き入れ殻の被ダメージ上限は最大HPの80%", () => {
  it("攻撃力200の敵から受けるダメージが、最大HP200のクルーなら160で止まる(旧仕様の15ではない)", async () => {
    const crew = makeCrewFixture({ type: "harpoon", maxHp: 200, baseMaxHp: 200, hp: 200, atk: 1 });
    const game = baseGame({ depth: 75, phase: "battle", crew: [crew], enemies: [bruiser()], relics: [hull], turnIdx: 0 });
    const { container } = await renderGame({ game });

    click(byExactText(container, "攻 撃"));
    await flush(1600);

    const c = readGame().crew[0];
    const taken = 200 - c.hp;
    expect(taken, `旧仕様(上限15)のまま、または上限が効いていない(被ダメ${taken})`).toBe(160);
  });
});
