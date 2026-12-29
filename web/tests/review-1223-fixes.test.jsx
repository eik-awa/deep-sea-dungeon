// 回帰テスト(2026-12-23 のレビュー): 装備を無言で失う操作、効かない遺物・スキル、見えない情報の修正。
import { describe, it, expect, vi, afterEach } from "vitest";
import {
  renderGame, byExactText, byContainsText, byAriaLabel, click, doubleClickRace, flush, readGame,
  makeCrewFixture, makeGearFixture, baseGame, openItemsTab, SAVE_KEY,
} from "./helpers.jsx";

const ALL = ["harpoon", "sweeper", "cabler", "thermal", "medic", "scanner", "diver", "resonator"];
const crewOf = (types) => types.map((type, i) => makeCrewFixture({ id: `c${i}`, type, name: `隊員${i}`, hp: 100 }));
const relic = (id, name) => ({ id: `r-${id}`, kind: "relic", relicId: id, name, desc: `${name}の説明`, rarity: "std", asset: id });
const readMeta = () => JSON.parse(localStorage.getItem(SAVE_KEY));
const enemy = (o = {}) => ({
  id: "e1", bookId: "x", name: "敵", asset: "x", hp: 500, maxHp: 500, atk: 1, def: 0, weak: [], resist: [],
  exposed: 0, burning: 0, paralyzed: 0, ...o,
});
afterEach(() => vi.restoreAllMocks());

describe("救難信号の交代", () => {
  const start = async () => {
    const crew = crewOf(["harpoon", "medic", "scanner"]);
    crew[1].gear = makeGearFixture({ id: "g9", name: "鍛えた耐圧服", forgeLv: 9, locked: true });
    crew[1].weapon = makeGearFixture({ id: "w9", slot: "weapon", name: "鍛えた銛", hp: 0, atk: 9 });
    const recruit = [makeCrewFixture({ id: "new", type: "diver", name: "新入り", hp: 100 })];
    const r = await renderGame({ game: baseGame({ phase: "signal", nodes: ["signal", "battle"], eventDone: false, crew, recruit }) });
    click(byContainsText(r.container, "新入り", ".sd-cell"));
    await flush();
    click(byContainsText(r.container, "隊員1", ".sd-sheet .sd-cell"));
    await flush();
    return r;
  };
  it("確認を挟み、交代すると装備一式が新しいクルーへ移る", async () => {
    const { container } = await start();
    expect(readGame().crew[1].id, "確認の前に交代している").toBe("c1");
    expect(container.textContent).toContain("本当に交代しますか?");
    doubleClickRace(byExactText(container, "交代する"));
    await flush();
    const g = readGame();
    expect(g.crew.map((c) => c.id)).toEqual(["c0", "new", "c2"]);
    expect(g.crew[1].gear.id).toBe("g9");
    expect(g.crew[1].weapon.id).toBe("w9");
    expect(g.crew[1].hp).toBe(g.crew[1].maxHp);
  });
  it("選び直せば誰も外れない", async () => {
    const { container } = await start();
    click(byExactText(container, "選び直す"));
    await flush();
    expect(container.textContent).toContain("誰と交代する?");
    expect(readGame().crew[1].id).toBe("c1");
  });
});

describe("強化した装備を無言で失わない", () => {
  const forged = makeGearFixture({ id: "f1", name: "鍛えた並品", rarity: "std", forgeLv: 3 });
  it("破棄は、レア度が低くても強化済みなら確認する", async () => {
    const { container } = await renderGame({ game: baseGame({ crew: crewOf(["harpoon"]), bag: [forged], bagOpen: true }) });
    openItemsTab(container);
    await flush();
    click(byExactText(container, "破棄"));
    await flush();
    expect(readGame().bag.length).toBe(1);
    expect(container.textContent).toContain("鍛冶Lv 3");
  });
  it("関所へ捧げるときも確認し、確認すれば捧げられる", async () => {
    const { container } = await renderGame({ game: baseGame({ phase: "gate", nodes: ["gate", "battle"], eventDone: false, crew: crewOf(["harpoon"]), bag: [forged] }) });
    click(byContainsText(container, "鍛えた並品", ".sd-cell"));
    await flush();
    expect(readGame().bag.length).toBe(1);
    click(byExactText(container, "捧げる"));
    await flush();
    expect(readGame().bag.length).toBe(0);
    expect(readGame().eventDone).toBe(true);
  });
  it("帰還で選び忘れると、一度止めて知らせる", async () => {
    const { container } = await renderGame({ game: baseGame({ crew: crewOf(["harpoon"]), bag: [forged] }), skipResume: true });
    click(byExactText(container, "帰還する(持ち物を船内ストレージへ持ち帰ります)"));
    await flush();
    click(byAriaLabel(container, "鍛えた並品", ".sd-review-icon"));
    await flush();
    click(byExactText(container, "この内容で帰還する"));
    await flush();
    expect(container.textContent).toContain("このまま帰還すると失われます");
    click(byAriaLabel(container, "鍛えた並品", ".sd-review-icon"));
    await flush();
    click(byExactText(container, "この内容で帰還する"));
    await flush();
    expect(readMeta().carried.some((x) => x.id === "f1")).toBe(true);
  });
  it("倉庫でロックでき、ロック中は捨てられない。鍛冶Lvも見える", async () => {
    const { container } = await renderGame({ meta: { carried: [forged] } });
    click(byContainsText(container, "倉庫", "button"));
    await flush();
    expect(container.textContent).toContain("鍛冶Lv3");
    click(byAriaLabel(container, "鍛えた並品をロックする"));
    await flush();
    expect(readMeta().carried[0].locked).toBe(true);
    click(byContainsText(container, "鍛えた並品", ".sd-cell"));
    await flush();
    expect(container.textContent).not.toContain("本当に捨てますか?");
    click(byAriaLabel(container, "鍛えた並品のロックを解除"));
    await flush();
    expect(readMeta().carried[0].locked).toBe(false);
  });
  it("収納が満杯のとき、残骸の遺物と入れ替えても外した遺物が消えない", async () => {
    const bag = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, kind: "item", itemId: "medkit", name: "救命キット", asset: "medkit", rarity: "std" }));
    const { container } = await renderGame({ game: baseGame({ crew: crewOf(["harpoon"]), bag, relics: [relic("tideGlass", "潮汐硝子")], relicChoice: [relic("toxinFin", "毒腺フィン")] }) });
    click(byContainsText(container, "毒腺フィン", ".sd-cell"));
    await flush();
    expect(container.textContent).toContain("収納を整理してから選び直してください");
    click(byContainsText(container, "潮汐硝子", ".sd-sheet .sd-cell"));
    await flush();
    const g = readGame();
    expect(g.relics[0].id).toBe("r-tideGlass");
    expect(g.relicChoice.length, "候補まで消えている").toBe(1);
  });
});

describe("外せない理由", () => {
  it("傷が深くて外せないとき、装備の詳細に理由が出る", async () => {
    const crew = crewOf(["harpoon"]);
    crew[0] = { ...crew[0], maxHp: 120, hp: 5, gear: makeGearFixture({ hp: 20 }) };
    const { container } = await renderGame({ game: baseGame({ crew, bagOpen: true }) });
    const btn = Array.from(container.querySelectorAll("button")).find((b) => /テスト耐圧服/.test(b.getAttribute("aria-label") || b.textContent));
    click(btn);
    await flush();
    expect(container.textContent).toContain("傷が深く");
  });
});

describe("毒腺フィンと状態の表示", () => {
  it("毒はターンの終わりにダメージを与え、3ターンで切れる側へ進む", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    const crew = [makeCrewFixture({ id: "c0", type: "harpoon", hp: 100, atk: 50 })];
    const { container } = await renderGame({ game: baseGame({ phase: "battle", nodes: ["battle"], crew, relics: [relic("toxinFin", "毒腺フィン")], enemies: [enemy()] }) });
    click(byExactText(container, "攻 撃"));
    await flush(2500);
    const e = readGame().enemies[0];
    expect(e.poisoned).toBe(2);
    expect(e.poisonDmg).toBeGreaterThanOrEqual(10);
    expect(readGame().logs.some((l) => JSON.stringify(l).includes("毒腺フィンの毒"))).toBe(true);
    const hits = readGame().logs.map((l) => JSON.stringify(l).match(/敵1に(\d+)ダメージ/)).filter(Boolean).reduce((a, m) => a + Number(m[1]), 0);
    expect(500 - e.hp, "毒のダメージが入っていない").toBe(hits + e.poisonDmg);
  });
});

describe("進行と案内", () => {
  it("深淵の力Iは、海域3の主を倒して海域4が開いた時点で解放される", async () => {
    const find = async (checkpoint) => {
      const { container } = await renderGame({ meta: { bestDepth: 30, checkpoint, shards: 999 } });
      click(byContainsText(container, "スキル", ".sd-hometab"));
      await flush();
      click(byAriaLabel(container, "深淵の力I"));
      await flush();
      return container.textContent.includes("海域4に到達すると解放されます");
    };
    expect(await find(3)).toBe(true);
    expect(await find(4)).toBe(false);
  });
  it("主を倒して次の海域へ入ると準備になる", async () => {
    const { container } = await renderGame({ game: baseGame({ phase: "zoneClear", depth: 10, nodes: ["boss"], crew: crewOf(["harpoon"]) }) });
    click(byContainsText(container, "さらに深くへ", "button"));
    await flush(200);
    expect(readGame().depth).toBe(11);
    expect(readGame().phase).toBe("prep");
  });
  it("全8職種がそろっていると、救難信号は出ない", async () => {
    for (const [types, want] of [[ALL, false], [ALL.slice(0, 7), true]]) {
      vi.spyOn(Math, "random").mockReturnValue(0.01);
      const { container } = await renderGame({ game: baseGame({ phase: "spoils", depth: 12, node: 2, nodes: ["battle", "wreck", "battle"], crew: crewOf(types) }) });
      click(byContainsText(container, "へ ↓", "button"));
      await flush(200);
      expect(readGame().nodes.includes("signal")).toBe(want);
      vi.restoreAllMocks();
    }
  });
  it("海図読みを取ると、この先の場所が見える", async () => {
    const game = baseGame({ nodes: ["battle", "supply", "battle"], node: 0, phase: "spoils", crew: crewOf(["harpoon"]) });
    let r = await renderGame({ game });
    expect(r.container.querySelector(".sd-chart-next")).toBeNull();
    r = await renderGame({ game, meta: { skills: { signalSense: true, chartRead: true } } });
    expect(r.container.querySelector(".sd-chart-next").textContent).toBe("→ 補給・交戦");
  });
  it("潜航中に中断してタイトルへ戻り、同じ状態から再開できる", async () => {
    const { container } = await renderGame({ game: baseGame({ depth: 33, crew: crewOf(["harpoon"]) }) });
    click(byAriaLabel(container, "潜航を中断してタイトルへ"));
    await flush();
    click(byExactText(container, "続きから再開"));
    await flush();
    expect(readGame().depth).toBe(33);
    expect(container.querySelector(".sd-gauge")).not.toBeNull();
  });
});
