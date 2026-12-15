// 計測のテスト: 全滅したとき、深さを名前に入れたイベントも送ること。
// 週次の集計はイベントの名前ごとに数えるため、引数の depth だけでは「どこで全滅したか」が見えない。
// 今までの party_wipe は、以前の数字と続けて比べるのと、ネイティブの全画面広告の判定のために残す。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame, flush, click, byExactText, makeCrewFixture, baseGame } from "./helpers.jsx";

let sent;
beforeEach(() => {
  sent = [];
  window.webkit = { messageHandlers: { progress: { postMessage: (b) => sent.push(b) } } };
});
afterEach(() => { delete window.webkit; });

const wipeEvents = () => sent.filter((b) => /wipe/.test(b.event));

async function giveUpAt(depth, meta) {
  const crew = makeCrewFixture({ hp: 0, down: true });
  const { container } = await renderGame({ meta, game: baseGame({ depth, phase: "reviveOffer", crew: [crew], enemies: [] }) });
  click(byExactText(container, "あきらめる"));
  await flush(100);
}

describe("全滅した深さの計測", () => {
  it("初めての全滅は、party_wipe・深さつき・初回の3つを1回ずつ送る", async () => {
    await giveUpAt(7, { deaths: 0 });
    expect(wipeEvents()).toEqual([
      { event: "party_wipe", depth: 7 }, { event: "party_wipe_d7" }, { event: "first_wipe_d7" },
    ]);
  });

  it("2回目からの全滅は、初回のイベントを送らない", async () => {
    await giveUpAt(7, { deaths: 3 });
    expect(wipeEvents()).toEqual([{ event: "party_wipe", depth: 7 }, { event: "party_wipe_d7" }]);
  });

  it.each([[30, "d30"], [31, "z4"], [100, "z10"]])("深さ %i は %s にまとめる", async (depth, tag) => {
    await giveUpAt(depth, { deaths: 1 });
    expect(wipeEvents().map((b) => b.event)).toEqual(["party_wipe", `party_wipe_${tag}`]);
  });
});
