// 回帰テスト(2026-11-21 難易度調整): 救難信号で勧誘できるクルーの深度による底上げ。
// 以前は深度1ごとに+5%(海域7=約4倍、海域10=約5.5倍)で、深度1の能力のまま出航する
// メンバーとの差が大きく、1人勧誘しただけで海域の壁が消えていた(医療士1人で海域7の
// 突破率が約1〜2%→20%)。伸びを+2.5%(CREW_DEPTH_GROWTH)に半減した。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, baseGame } from "./helpers.jsx";

describe("救難信号の勧誘候補は深度1ごとに+2.5%", () => {
  it("深度61の勧誘候補は基礎能力の2.5倍(旧仕様の4倍ではない)", async () => {
    const game = baseGame({ phase: "wreck", eventDone: true, drops: [], depth: 61, node: 0, nodes: ["wreck", "signal", "battle"] });
    const { container } = await renderGame({ meta: { confirmLeaveDrops: false }, game });

    click(byExactText(container, "降下を続ける ↓"));
    await flush(200);

    const g = readGame();
    expect(g.phase).toBe("signal");
    expect(g.recruit?.length, "勧誘候補が出ていない").toBeGreaterThan(0);
    // 基礎HP: harpoon34 sweeper32 cabler30 thermal31 medic29 scanner30 diver44 resonator28
    const BASE_HP = { harpoon: 34, sweeper: 32, cabler: 30, thermal: 31, medic: 29, scanner: 30, diver: 44, resonator: 28 };
    for (const c of g.recruit) {
      expect(c.maxHp, `${c.type} のHPが深度61の想定(基礎×2.5)と違う`).toBe(Math.round(BASE_HP[c.type] * (1 + 60 * 0.025)));
    }
  });
});
