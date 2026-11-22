// 回帰テスト(2026-11-22): 同じ職種のクルーを隊に2人入れられない。
// 以前は救難信号の候補に隊にいる職種も出て、そのまま勧誘できた。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, baseGame, makeCrewFixture } from "./helpers.jsx";

const ALL = ["harpoon", "sweeper", "cabler", "thermal", "medic", "scanner", "diver", "resonator"];
const crewOf = (types) => types.map((type, i) => makeCrewFixture({ id: `c${i}`, type, name: `隊員${i}` }));

async function enterSignal(crew) {
  const game = baseGame({ phase: "wreck", eventDone: true, drops: [], depth: 15, node: 0, nodes: ["wreck", "signal", "battle"], crew });
  const { container } = await renderGame({ meta: { confirmLeaveDrops: false }, game });
  click(byExactText(container, "降下を続ける ↓"));
  await flush(200);
  return { container, g: readGame() };
}

describe("救難信号の候補に、隊にいる職種は出ない", () => {
  it("隊にいる3職種は候補に出ず、候補どうしも重複しない", async () => {
    for (let k = 0; k < 5; k++) {
      const { g } = await enterSignal([...crewOf(["harpoon", "medic", "scanner"]), null]);
      expect(g.phase).toBe("signal");
      expect(g.recruit.length).toBe(3);
      const types = g.recruit.map((c) => c.type);
      expect(new Set(types).size).toBe(3);
      for (const t of types) expect(["harpoon", "medic", "scanner"]).not.toContain(t);
    }
  });

  it("隊にいない職種が2種だけなら、候補は2人", async () => {
    const { g } = await enterSignal(crewOf(ALL.slice(0, 6)));
    expect(g.recruit.map((c) => c.type).sort()).toEqual(["diver", "resonator"]);
  });

  it("全職種がそろっていれば候補は0人で、その旨を表示する", async () => {
    const { container, g } = await enterSignal(crewOf(ALL));
    expect(g.recruit.length).toBe(0);
    expect(container.textContent).toContain("隊にいない職種の生存者は見つからなかった");
  });
});
