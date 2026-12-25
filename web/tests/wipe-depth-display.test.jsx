// 全滅の画面に「今回 ◯m ／ 最深 ◯m」を出し、最深を越えたときだけ「最深を更新!」を添える(表示だけ。報酬なし)。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame, flush, click, byExactText, makeCrewFixture, baseGame } from "./helpers.jsx";

beforeEach(() => { window.webkit = { messageHandlers: { progress: { postMessage: () => {} } } }; });
afterEach(() => { delete window.webkit; });

async function giveUpAt(depth, meta) {
  const crew = makeCrewFixture({ hp: 0, down: true });
  const r = await renderGame({ meta, game: baseGame({ depth, phase: "reviveOffer", crew: [crew], enemies: [] }) });
  click(byExactText(r.container, "あきらめる"));
  await flush(100);
  return r.container;
}
const line = (c) => c.querySelector(".sd-wipe-depth")?.textContent.replace(/\s+/g, " ").trim() || "";

describe("全滅の画面の今回の深さと最深", () => {
  it("最深より深く潜って全滅したら、今回と最深(=今回)と「最深を更新!」を出す", async () => {
    const c = await giveUpAt(7, { deaths: 1, bestDepth: 5 });
    expect(line(c)).toMatch(/今回 700m ／ 最深 700m/);
    expect(c.querySelector(".sd-wipe-newbest")).not.toBeNull();
  });

  it("最深より浅いところで全滅したら、更新は出さない", async () => {
    const c = await giveUpAt(7, { deaths: 1, bestDepth: 12 });
    expect(line(c)).toMatch(/今回 700m ／ 最深 1200m/);
    expect(c.querySelector(".sd-wipe-newbest")).toBeNull();
  });

  it("最深と同じ深さなら、更新は出さない", async () => {
    const c = await giveUpAt(7, { deaths: 1, bestDepth: 7 });
    expect(c.querySelector(".sd-wipe-newbest")).toBeNull();
  });
});
