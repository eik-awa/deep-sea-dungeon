// 回帰テスト: 鍛冶で強化素材を使う数を選べる(2027-01-02、レビュー「素材がまとまっていて
// 分けて使えない」への対応)。既定は従来どおり最大Lvまでに必要な分で、「次のLvまで」や
// −/+ で使う数を減らせる。使わなかった分は手元に残る。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, byExactText, byAriaLabel, click, flush, readMeta } from "./helpers.jsx";

const weapon = () => ({ id: "w1", kind: "gear", slot: "weapon", band: "shallow", name: "武器のみ", rarity: "std", asset: "weapon_shallow_1", hp: 0, atk: 10, def: 0, baseHp: 0, baseAtk: 10, baseDef: 0, forgeLv: 0, forgeProgress: 0 });

async function openMaterial(material) {
  const { container } = await renderGame({ meta: { roster: ["harpoon"], carried: [weapon()], forgeMaterial: material } });
  click(byContainsText(container, "鍛冶", ".sd-hometab"));
  await flush();
  click(byContainsText(container, "武器のみ", "button"));
  await flush();
  click(byAriaLabel(container, `強化素材(手持ち${material})`, ".sd-forge-fuel-tile"));
  await flush();
  return container;
}

describe("鍛冶: 強化素材を使う数", () => {
  it("「次のLvまで」を押すと、次のLvに必要な分だけ使い、残りは手元に残る", async () => {
    const container = await openMaterial(50);
    click(byExactText(container, "次のLvまで"));
    await flush();
    expect(container.textContent).toContain("鍛冶Lvが 0 → 1 になります");
    click(byExactText(container.querySelector(".sd-fs-actions"), "まとめて使う"));
    await flush();
    const meta = readMeta();
    expect(meta.carried.find((x) => x.id === "w1").forgeLv).toBe(1);
    // forgeLevelCost(0) = 1
    expect(meta.forgeMaterial).toBe(49);
  });

  it("+ で使う数を増やすと、その数だけ使い、届かなかった分は進捗として残る", async () => {
    const container = await openMaterial(50);
    click(byExactText(container, "次のLvまで"));
    await flush();
    click(byAriaLabel(container, "1つ増やす", "button"));
    await flush();
    click(byAriaLabel(container, "1つ増やす", "button"));
    await flush();
    click(byExactText(container.querySelector(".sd-fs-actions"), "まとめて使う"));
    await flush();
    const meta = readMeta();
    const w = meta.carried.find((x) => x.id === "w1");
    // 3個: Lv0→1 に1個、残り2個は Lv1→2(4個要る)の進捗になる
    expect(w.forgeLv).toBe(1);
    expect(w.forgeProgress).toBe(2);
    expect(meta.forgeMaterial).toBe(47);
  });

  it("何も選ばなければ、これまでどおり最大Lvまでに必要な分を使う", async () => {
    const container = await openMaterial(13);
    click(byExactText(container.querySelector(".sd-fs-actions"), "まとめて使う"));
    await flush();
    const meta = readMeta();
    // 1+4+8 = 13 で Lv3
    expect(meta.carried.find((x) => x.id === "w1").forgeLv).toBe(3);
    expect(meta.forgeMaterial).toBe(0);
  });
});
