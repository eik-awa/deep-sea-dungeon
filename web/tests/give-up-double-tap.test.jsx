// 回帰テスト(複製): 復活の案内の「あきらめる」は、押されたときの描画の g をそのまま finalizeLost へ
// 渡していて、「まだ案内の画面か」を確かめていなかった。同じ瞬間に2回押すと2回とも通り、
// 持っていた遺物の強化素材への変換と喪失の回数が2回分入っていた。
import { describe, it, expect } from "vitest";
import { renderGame, flush, byExactText, doubleClickRace, makeCrewFixture, baseGame, readMeta } from "./helpers.jsx";

describe("「あきらめる」の2回押し", () => {
  it("強化素材と喪失の回数は1回分だけ増える", async () => {
    const crew = makeCrewFixture({ hp: 0, down: true });
    const relic = { id: "r1", kind: "relic", relicId: "echoDrive", name: "反響機関", desc: "d", rarity: "deep" };
    const { container } = await renderGame({
      meta: { deaths: 2, forgeMaterial: 0 },
      game: baseGame({ depth: 7, phase: "reviveOffer", crew: [crew], enemies: [], relics: [relic] }),
    });
    const before = readMeta();
    doubleClickRace(byExactText(container, "あきらめる"));
    await flush(100);
    const m = readMeta();
    expect(m.deaths, "喪失の回数が2回増えている").toBe(3);
    expect(m.forgeMaterial, "遺物の強化素材が2回分入っている").toBe((before.forgeMaterial || 0) + 4);
  });
});
