// 回帰テスト: 序盤(海域1〜3)の敵の強さ。
// 2026-11-08 に「深度1〜30は40%で一律に据え置く(平らな底)」形にしたが、2026-11-22 に
// 「火のクルーが出ると3海域目くらいまで瞬殺で進めてしまう」という指摘を受けて廃止した
// (シミュレーションでは、どの編成でも新規プレイヤーの1回目の潜航で海域1〜3を100%突破していた)。
// 今は深度1の0.9倍から深度100の1.6倍まで1本の直線で上がる(rookieMercy。同日に0.45→1.7から再調整し、
// ダンジョンローグと同じく海域1から等倍近い強さで出す)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";

async function enemiesAt(depth) {
  const game = baseGame({ phase: "prep", depth, node: 0, nodes: ["battle"], crew: [makeCrewFixture()] });
  const { container } = await renderGame({ meta: { checkpoint: Math.floor((depth - 1) / 10) + 1 }, game });
  click(byExactText(container, "戦闘を開始する →"));
  await flush();
  return readGame().enemies;
}

describe("海域1〜3も深度に応じて少しずつ強くなる(一律の据え置きは廃止)", () => {
  it("深度5の敵は、0.9倍台(ほぼ等倍)の強さで出る", async () => {
    const es = await enemiesAt(5);
    expect(es.length).toBeGreaterThan(0);
    // 深度5の倍率は 0.9+4*(0.7/99)≈0.93。tier最大(hpK=1.65)でも(22+45)*1.65*0.93*1.08≈111以下。
    // tier最小(hpK=0.80)でも(22+45)*0.80*0.93*0.92≈45以上(0.45倍の頃は約22)。
    for (const e of es) if (!e.anomaly) {
      expect(e.maxHp, `深度5の敵が強すぎる(${e.maxHp})`).toBeLessThan(112);
      expect(e.maxHp, `深度5の敵が弱すぎる(以前の0.45倍に戻っていないか)(${e.maxHp})`).toBeGreaterThan(44);
    }
  });

  it("深度25の敵は約1.07倍で、深度に応じて少しずつ強くなる", async () => {
    const es = (await enemiesAt(25)).filter((e) => !e.anomaly);
    expect(es.length).toBeGreaterThan(0);
    // 深度25の倍率は 0.9+24*(0.7/99)≈1.07。tier最大でも(22+225)*1.65*1.07*1.08≈471以下。
    for (const e of es) {
      expect(e.maxHp, `深度25の敵に手加減が効いていない(${e.maxHp})`).toBeLessThan(473);
      expect(e.def, `深度25の敵の防御に手加減が効いていない(${e.def})`).toBeLessThanOrEqual(5);
    }
  });
});
