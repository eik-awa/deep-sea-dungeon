// 回帰テスト: 遺物は「毎回違う遺物で」の方針により、潜航開始時にストレージから持ち出せない
// (持ち出せるのは装備・消耗品のみ)。遺物は潜航中に見つけた物だけをその場で装着でき、
// 持ち帰った(帰還・全滅が確定した)遺物は強化素材(meta.forgeMaterial)という数へ自動で
// 変換される。
//
// 実バグ回帰の経緯: この仕様を最初に入れた際は「遺物を個別アイテムのままストレージに
// 残し、鍛冶の素材として使う」形にしていたが、その後「強化素材という1種類の数に統一する」
// 方針に変えた(relic-to-material.test.jsx 参照)。その過程で、旧セーブ(meta.carried に
// 遺物アイテムが残っている状態)の読み込み時に変換を忘れると、遺物が宙に浮いて消える
// 一括ロストになる。loadMeta() の migrateRelicsToMaterial がこれを一度だけ行う
// (起動時に自動実行されるため、このテストでは直接 meta.carried に遺物を仕込んで
// 起動させるだけで検証できる)。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame, readMeta } from "./helpers.jsx";

describe("遺物はストレージの個別アイテムとして存在しない(強化素材に統一)", () => {
  it("旧セーブに遺物が残っていても、起動時に強化素材へ変換されストレージから消える(ロストしない)", async () => {
    const relic = { id: "relic-only", kind: "relic", relicId: "coilHeart", name: "螺旋の心臓", desc: "d", rarity: "rare" };
    await renderGame({ meta: { checkpoint: 1, carried: [relic] } });

    const meta = readMeta();
    expect(meta.carried?.some((x) => x.kind === "relic"), "旧セーブの遺物アイテムが変換されずストレージに残っている").toBe(false);
    // rare = rarityIdx 2 → relicMaterialValue = 3
    expect(meta.forgeMaterial, "遺物のレア度ぶんの強化素材に変換されていない").toBe(3);
  });

  it("潜航開始時、遺物(強化素材)が持ち出し候補・持ち出し品に一切出てこない", async () => {
    const { container } = await renderGame({ meta: { checkpoint: 1 } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();
    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    const g = readGame();
    expect(g.relics.length, "遺物が潜航開始時に持ち出されてしまっている").toBe(0);
  });
});
