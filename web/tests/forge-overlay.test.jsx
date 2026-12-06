// 回帰テスト: 「鍛冶」画面(旧「強化」画面を置き換えたもの)。船のストレージに持ち帰った
// 素材(強化素材=meta.forgeMaterial、遺物が帰還時に自動変換された数値。または回復キット等の
// 消耗品=kind:"item")を選び、同じくストレージにある装備(kind:"gear")をタップすると、
// 素材に応じた鍛冶レベルがその装備へ加算されて hp/atk/def が永続的に底上げされ、消費した
// 素材は減る(強化素材はmeta.forgeMaterial、消耗品はmeta.carriedから、それぞれ次の潜航には
// 持ち込まれない)。クルーの永久レベル(旧システム)は廃止済みで、鍛冶の対象は装備のみ。
// 遺物は個別アイテムとしてストレージに並ばなくなった(2026-11-06、強化素材への統一)ため、
// このファイルでは meta.forgeMaterial を直接セットして検証する。
//
// 2026-11-09: 「レベルごとに減衰して複数アイテムが必要なように」「まずは武器を選んだ上で、
// 複数強化も可能に」という要望を受けて以下を変更した:
// - 操作順が「素材を選ぶ→装備をタップ」から「装備を選ぶ→素材をまとめて選んで適用」に反転。
// - レベルを1つ上げるのに必要な素材(unit)量が forgeLevelCost(lv) でレベルが上がるほど
//   増えていく(lv0→1=1, lv1→2=4, lv2→3=8, ...)。1個では足りない時は進捗(forgeProgress)
//   として装備に持ち越され、次に素材を使う時に無駄にならず引き継がれる。
// 2026-11-10: 3件の使い勝手の要望を反映。
// - 肥やし(素材)一覧は名前・説明文つきのCellから、アイコン+使用量バッジだけの
//   小さいタイル(.sd-forge-fuel-tile、aria-labelで名前を保持)に変更。
// - 「まとめて使う」ボタンはスクロールする.sd-fs-bodyの外、固定の.sd-fs-actionsへ移動。
// - 適用結果の表示から、使用した素材の内訳(旧usedLabel、「◯◯を使用」)を削除。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byExactText, byAriaLabel, click, flush, readMeta } from "./helpers.jsx";

describe("鍛冶画面(強化素材・消耗品を消費して装備を永久強化)", () => {
  // 2026-12 ユーザー報告: 強化素材は手持ち全部を一括投入するため、最大Lv(15)に届いて
  // 余った分まで消えていた。最大Lvまでに必要な分だけを使い、余りは手元に残す。
  it("強化素材は最大Lvまでに必要な分だけ消費され、余りは残る", async () => {
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0, baseHp: 0, baseAtk: 10, baseDef: 0, forgeLv: 14, forgeProgress: 0 };
    // forgeLevelCost(14) = ceil(15^1.8) = 131
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [weapon], forgeMaterial: 1000 } });
    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    click(byContainsText(container, "武器のみ", "button"));
    await flush();
    click(byAriaLabel(container, "強化素材(手持ち1000)", ".sd-forge-fuel-tile"));
    await flush();
    click(byExactText(container.querySelector(".sd-fs-actions"), "まとめて使う"));
    await flush();
    const meta = readMeta();
    expect(meta.carried.find((x) => x.id === "w1").forgeLv).toBe(15);
    expect(meta.forgeMaterial, "最大Lvに届いて余った強化素材が消えている").toBe(1000 - Math.ceil(15 ** 1.8));
  });

  it("装備を先に選び、強化素材を複数選んでまとめて適用すると、まとめて消費されレベルが上がる", async () => {
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0, baseHp: 0, baseAtk: 10, baseDef: 0, forgeLv: 0, forgeProgress: 0 };
    // forgeLevelCost: lv0→1は1unit、lv1→2は4unit、lv2→3は8unit。強化素材13個なら
    // 1+4+8=13 ちょうどでLv0→3まで一気に進む。
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [weapon], forgeMaterial: 13 } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();

    // 1) まず装備(武器のみ)を選ぶ
    click(byContainsText(container, "武器のみ", "button"));
    await flush();

    // 2) 強化素材を選ぶ(手持ち全部をまとめて投入)。肥やしはアイコンのみの小さいタイルで、
    // 名前はaria-labelに残している。
    const materialTile = byAriaLabel(container, "強化素材(手持ち13)", ".sd-forge-fuel-tile");
    expect(materialTile, "強化素材のタイルが見つからない").toBeTruthy();
    click(materialTile);
    await flush();

    expect(container.textContent, "Lv0→3になる予告が表示されていない").toContain("鍛冶Lvが 0 → 3 になります");

    // 「まとめて使う」はスクロールする本文の外、固定の行動バー(.sd-fs-actions)にある
    const actionBar = container.querySelector(".sd-fs-actions");
    expect(actionBar, "固定の行動バーが見つからない").toBeTruthy();
    const applyBtn = byExactText(actionBar, "まとめて使う");
    expect(applyBtn, "「まとめて使う」ボタンが固定の行動バー内に無い").toBeTruthy();

    // 3) まとめて使う
    click(applyBtn);
    await flush();

    const meta = readMeta();
    const forged = (meta.carried || []).find((x) => x.id === "w1");
    expect(forged.forgeLv, "鍛冶レベルが想定どおり加算されていない(13unitでLv3のはず)").toBe(3);
    expect(forged.forgeProgress, "ちょうど使い切ったはずなのに進捗が余っている").toBe(0);
    // atk: base(10) * (1 + 3*0.04) = 11.2 → round 11
    expect(forged.atk, "鍛冶によるステータス上昇が反映されていない").toBe(11);
    expect(meta.forgeMaterial, "強化素材がまとめて消費されていない").toBe(0);
    expect(container.textContent, "「LVが変わった」表記が出ていない").toContain("武器のみの鍛冶Lvが 0 → 3 になった");
    expect(container.textContent, "使用した素材の内訳は非表示にするはずが出てしまっている").not.toContain("を使用)");
  });

  it("1個では次のレベルに届かない時は、進捗として持ち越され無駄にならない", async () => {
    // lv0→1のコストは1unitなので、std消耗品(1unit)1個でLv0→1にちょうど届く。
    // 続けてlv1→2のコスト(4unit)に対し、std消耗品を1個だけ使うと進捗1/4が残るはず。
    const medkit1 = { id: "i1", kind: "item", itemId: "medkit", name: "救命キットA", asset: "medkit", rarity: "std" };
    const medkit2 = { id: "i2", kind: "item", itemId: "medkit", name: "救命キットB", asset: "medkit", rarity: "std" };
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0, baseHp: 0, baseAtk: 10, baseDef: 0, forgeLv: 0, forgeProgress: 0 };
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [medkit1, medkit2, weapon] } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    click(byContainsText(container, "武器のみ", "button"));
    await flush();

    click(byAriaLabel(container, "救命キットA", ".sd-forge-fuel-tile"));
    await flush();
    click(byExactText(container, "まとめて使う"));
    await flush();

    let meta = readMeta();
    let forged = (meta.carried || []).find((x) => x.id === "w1");
    expect(forged.forgeLv, "1unitでLv0→1になっていない").toBe(1);
    expect(forged.forgeProgress, "ぴったり使い切ったはずなのに進捗が残っている").toBe(0);
    expect((meta.carried || []).some((x) => x.id === "i1"), "使った消耗品が持ち越し一覧に残ってしまっている").toBe(false);

    // 続けてもう1個(1unit)使うと、lv1→2のコスト(4unit)にはまだ届かず進捗だけ増える
    // (装備の選択はまだ開いたままなので、再度タップし直すとトグルで閉じてしまう点に注意)
    click(byAriaLabel(container, "救命キットB", ".sd-forge-fuel-tile"));
    await flush();
    expect(container.textContent, "まだ届かない予告が表示されていない").toContain("まだ1レベルに届きません");
    click(byExactText(container, "まとめて使う"));
    await flush();

    meta = readMeta();
    forged = (meta.carried || []).find((x) => x.id === "w1");
    expect(forged.forgeLv, "まだ届かないはずなのにレベルが上がってしまっている").toBe(1);
    expect(forged.forgeProgress, "1unit分の進捗が持ち越されていない").toBe(1);
  });

  it("装備(kind:gear)が無ければ鍛冶対象が無いと案内される", async () => {
    const { container } = await renderGame({ meta: { roster: ["harpoon"], forgeMaterial: 2 } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();

    expect(container.textContent).toContain("強化できる装備がありません");
  });

  it("装備は選べるが素材を何も選んでいなければ「まとめて使う」は押せない", async () => {
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0 };
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [weapon], forgeMaterial: 2 } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    click(byContainsText(container, "武器のみ", "button"));
    await flush();

    const applyBtn = byExactText(container, "まとめて使う");
    expect(applyBtn, "「まとめて使う」ボタンが見つからない").toBeTruthy();
    expect(applyBtn.disabled, "素材を何も選んでいないのに押せる状態になっている").toBe(true);

    const meta = readMeta();
    const stillThere = (meta.carried || []).find((x) => x.id === "w1");
    expect(stillThere?.forgeLv || 0).toBe(0);
    expect(meta.forgeMaterial).toBe(2);
  });

  it("回復キット等の消耗品も鍛冶の素材として使える", async () => {
    const medkit = { id: "i1", kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" };
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0, baseHp: 0, baseAtk: 10, baseDef: 0, forgeLv: 0, forgeProgress: 0 };
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [medkit, weapon] } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    click(byContainsText(container, "武器のみ", "button"));
    await flush();

    const medkitTile = byAriaLabel(container, "救命キット", ".sd-forge-fuel-tile");
    expect(medkitTile, "救命キットのタイルが素材一覧に出ていない").toBeTruthy();
    click(medkitTile);
    await flush();
    click(byExactText(container, "まとめて使う"));
    await flush();

    const meta = readMeta();
    const forged = (meta.carried || []).find((x) => x.id === "w1");
    expect(forged.forgeLv, "消耗品を使った鍛冶でレベルが加算されていない").toBe(1);
    expect((meta.carried || []).some((x) => x.id === "i1"), "鍛冶に使った消耗品が持ち越し一覧に残ってしまっている").toBe(false);
  });

  it("異層コア・標本・残響片そのものは鍛冶の素材にならない(専用効果の方が価値が高いため)", async () => {
    const core = { id: "i-core", kind: "item", itemId: "core", name: "異層コア", asset: "core", rarity: "abyss" };
    const specimen = { id: "i-spec", kind: "item", itemId: "specimen", name: "標本", asset: "specimen", rarity: "rare" };
    const shard = { id: "i-shard", kind: "item", itemId: "shard", name: "残響片の欠片", asset: "shard", rarity: "abyss" };
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0 };
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [core, specimen, shard, weapon] } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    click(byContainsText(container, "武器のみ", "button"));
    await flush();

    expect(container.textContent, "異層コアが素材一覧に出てしまっている").not.toContain("異層コア");
    expect(container.textContent, "標本が素材一覧に出てしまっている").not.toContain("標本");
    expect(container.textContent, "残響片の欠片が素材一覧に出てしまっている").not.toContain("残響片の欠片");
    expect(container.textContent).toContain("鍛冶に使える素材がありません");
  });

  it("鍛冶Lvが上限に達している装備を選ぶと、上限に達している旨が表示され素材選択は出ない", async () => {
    const weapon = { id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "満タン武器", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0, baseHp: 0, baseAtk: 10, baseDef: 0, forgeLv: 15, forgeProgress: 0 };
    const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [weapon], forgeMaterial: 999 } });

    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    click(byContainsText(container, "満タン武器", "button"));
    await flush();

    expect(container.textContent).toContain("上限(15)に達しています");
    expect(byExactText(container, "まとめて使う"), "上限なのに「まとめて使う」ボタンが出ている").toBeFalsy();
  });
});
