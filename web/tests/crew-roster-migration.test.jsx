// 回帰テスト: 名簿(meta.roster)の旧「type:rarity」キー形式からの移行(migrateCrewRoster)、
// および永久レベル(meta.crewLevels)廃止に伴う残響片への一括還元(migrateCrewLevelsToShards)。
// クルーの名簿を「職種(type)のみ・全8種」に簡素化した際、旧セーブに残っていた
// "harpoon:elite" のようなキーを変換する処理を入れ忘れると、CREW_TYPES[type] の判定に
// 一致せず名簿から静かに消えてしまう(「所持していたクルーが消えた」ように見える不具合)。
// 起動時に自動で新形式へ変換され、消えないことを確認する。
// crewLevels は廃止済みの旧システムなので、合計値を残響片へ全額還元したうえで
// フィールド自体を削除する(ローグライク化でクルーの永続強化を装備側の「鍛冶」に
// 一本化したため)。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush, readMeta } from "./helpers.jsx";

describe("名簿の旧形式(type:rarity)からの移行 / crewLevels の残響片への還元", () => {
  it("旧形式のセーブを読み込んでも名簿が消えず、type単独キーに変換されて保存し直される", async () => {
    const legacyMeta = {
      roster: ["harpoon:elite", "medic:std", "scanner:rare"],
      crewLevels: { "harpoon:elite": 3, "harpoon:rare": 1, "medic:std": 5 },
      shards: 2,
    };
    const { container } = await renderGame({ meta: legacyMeta });
    await flush();

    const meta = readMeta();
    expect(meta.roster, "旧形式のキーが変換されず名簿から消えている").toEqual(
      expect.arrayContaining(["harpoon", "medic", "scanner"])
    );
    expect(meta.roster.length, "重複や無効なエントリが残っている").toBe(3);
    // crewLevels は廃止済みなので、合計値(3+1+5=9)が残響片へ還元されフィールド自体も消える
    expect(meta.crewLevels, "廃止済みの crewLevels が残ってしまっている").toBeUndefined();
    expect(meta.shards, "crewLevels の合計が残響片へ還元されていない").toBe(2 + 9);
    expect(meta.crewLevelsRefunded).toBe(true);

    // 名簿は出航編成画面(ランダム編成)で確認できる。強化画面(旧システム)は鍛冶画面に
    // 置き換わっており、クルー名簿の表示は無い。
    click(byContainsText(container, "鍛冶", ".sd-hometab"));
    await flush();
    expect(container.textContent).not.toContain("名簿(3)");
  });

  it("既に新形式(typeのみ)のセーブでも、crewLevels は還元されて消える", async () => {
    await renderGame({ meta: { roster: ["harpoon", "medic"], crewLevels: { harpoon: 2 }, shards: 0 } });
    await flush();
    const meta = readMeta();
    expect(meta.roster).toEqual(["harpoon", "medic"]);
    expect(meta.crewLevels).toBeUndefined();
    expect(meta.shards).toBe(2);
  });

  it("移行済み(crewLevelsRefunded済み)のセーブは再度還元しない(冪等)", async () => {
    await renderGame({ meta: { roster: ["harpoon"], crewLevelsRefunded: true, shards: 5 } });
    await flush();
    const meta = readMeta();
    expect(meta.shards).toBe(5);
  });
});
