// 回帰テスト(実バグ): allSalvage() はクルーの防具/増幅器(c.gear)しか見ておらず、
// 武器(c.weapon、独立した別枠)を装備中のまま帰還・全滅すると、その武器が持ち帰り候補
// にすら出てこず、確定と同時にロストしていた。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byAriaLabel, click, flush, makeCrewFixture, baseGame } from "./helpers.jsx";

describe("装備中の武器も持ち帰り候補に出る", () => {
  it("武器を装備したまま帰還しても、持ち帰り候補に出てロストしない", async () => {
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "装備中の銛", rarity: "rare", asset: "weapon_shallow_3", hp: 0, atk: 12, def: 0 };
    const crew = makeCrewFixture({ weapon });
    const game = baseGame({ phase: "wreck", eventDone: true, crew: [crew], bag: [], bagOpen: true });
    const { container } = await renderGame({ game });

    click(byContainsText(container, "潜航をやめて母船へ戻る", "button"));
    await flush();

    expect(byAriaLabel(container, "装備中の銛", ".sd-review-icon"), "装備中の武器が持ち帰り候補に出ていない").toBeTruthy();
  });
});
