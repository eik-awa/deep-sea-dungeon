// 回帰テスト: 出航する人数を選べる(2027-01-02)。レビューの「人数を増やすスキルを取ると戻せない」
// 「人数を選べるように」への対応。スキル「編成拡大」で広げた上限までの範囲で、出航編成の画面から
// 人数を選べる。選んだ人数は次の出航でも使い、途中の救難信号で加わるのもその人数まで。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, byAriaLabel, click, flush, readGame, readMeta } from "./helpers.jsx";

const ALL = ["harpoon", "sweeper", "cabler", "thermal", "medic", "scanner", "diver", "resonator"];
const FULL = { partyI: true, partyII: true, partyIII: true, partyIV: true, partyV: true };

async function openCrewSelect(meta) {
  const r = await renderGame({ meta });
  click(byExactText(r.container, "潜 航 開 始"));
  await flush();
  return r.container;
}

describe("出航する人数を選ぶ", () => {
  it("上限8人でも3人を選んで出航でき、空席は作らない。選んだ人数は記録される", async () => {
    const container = await openCrewSelect({ roster: ALL, skills: FULL });
    expect(container.textContent).toContain("編成 8/8");
    for (let i = 0; i < 5; i++) { click(byAriaLabel(container, "人数を減らす", "button")); await flush(); }
    expect(container.textContent).toContain("編成 3/3");
    expect(byAriaLabel(container, "人数を減らす", "button").disabled, "3人より減らせてしまう").toBe(true);

    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);
    const g = readGame();
    expect(g.crew.length, "選んだ人数より席が多い(救難信号で上限まで増えてしまう)").toBe(3);
    expect(g.crew.filter(Boolean).length).toBe(3);
    expect(readMeta().partyPick).toBe(3);
  });

  it("前回選んだ人数で始まり、人数を増やすと別の職種のクルーが加わる", async () => {
    const container = await openCrewSelect({ roster: ALL, skills: FULL, partyPick: 3 });
    expect(container.textContent).toContain("編成 3/3");
    click(byAriaLabel(container, "人数を増やす", "button"));
    await flush();
    expect(container.textContent).toContain("編成 4/4");
    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);
    const types = readGame().crew.filter(Boolean).map((c) => c.type);
    expect(types.length).toBe(4);
    expect(new Set(types).size, "同じ職種が2人入っている").toBe(4);
  });

  it("編成拡大を取っていないときは、人数を選ぶ操作を出さない", async () => {
    const container = await openCrewSelect({});
    expect(byAriaLabel(container, "人数を増やす", "button")).toBeFalsy();
  });
});
