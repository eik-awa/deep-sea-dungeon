// オート戦闘: ON の間は、各クルーの番に HP の一番低い敵へ通常攻撃を自動で出す。
// 技は自動で使わない。収納を開いている間は止まる。設定は端末に残る。
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { renderGame as renderGameRaw, byExactText, click, flush, readGame, makeCrewFixture, baseGame } from "./helpers.jsx";
import { autoBattleTarget, AUTO_BATTLE_DELAY_MS } from "../src/autoBattle.js";

const AUTO_KEY = "deep-sea-dungeon-auto-battle";
// オートは画面が残っている限り動き続けるので、テストごとに描いた画面を片付ける
const mounted = [];
async function renderGame(opts) {
  const r = await renderGameRaw(opts);
  mounted.push(r);
  return r;
}
const enemy = (id, hp) => ({
  id, bookId: "diagBook", name: "テスト敵", asset: "lanternfish",
  hp, maxHp: 500, atk: 1, def: 0, weak: [], resist: [],
  poison: false, burn: false, drain: false, stun: false,
  scanned: false, paralyzed: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
});
const battle = (enemies, crew = [makeCrewFixture({ type: "harpoon", atk: 20 })]) =>
  baseGame({ phase: "battle", crew, enemies, turnIdx: 0 });

describe("オート戦闘", () => {
  beforeEach(() => { localStorage.removeItem(AUTO_KEY); });
  afterEach(async () => {
    while (mounted.length) { const { root, container } = mounted.pop(); root.unmount(); container.remove(); }
    await flush(10);
  });

  it("狙い: 生きている敵のうち HP が一番低いもの。倒れた敵は狙わない", () => {
    expect(autoBattleTarget([enemy("a", 300), enemy("b", 120), enemy("c", 0)]).id).toBe("b");
    expect(autoBattleTarget([enemy("a", 50), enemy("b", 50)]).id).toBe("a");
    expect(autoBattleTarget([enemy("a", 0)])).toBe(null);
    expect(autoBattleTarget(null)).toBe(null);
  });

  it("OFF のままなら、待っても勝手に攻撃しない(今までどおり)", async () => {
    const { container } = await renderGame({ game: battle([enemy("e1", 400), enemy("e2", 300)]) });
    expect(byExactText(container, "オート"), "戦闘中にオートのボタンがある").toBeTruthy();
    await flush(AUTO_BATTLE_DELAY_MS + 900);
    const g = readGame();
    expect(g.enemies.map((e) => e.hp)).toEqual([400, 300]);
  });

  it("ON にすると、押さなくても HP の低い敵へ通常攻撃が出る。技は使わない。設定は残る", async () => {
    const { container } = await renderGame({ game: battle([enemy("e1", 400), enemy("e2", 300)]) });
    click(byExactText(container, "オート"));
    await flush(AUTO_BATTLE_DELAY_MS + 1200);
    const g = readGame();
    expect(g.enemies[0].hp, "HP の高い敵は狙わない").toBe(400);
    expect(g.enemies[1].hp, "HP の低い敵が攻撃を受けた").toBeLessThan(300);
    expect(g.crew[0].cd, "技は使っていない(待ち時間が付いていない)").toBe(0);
    expect(localStorage.getItem(AUTO_KEY)).toBe("1");
    expect(byExactText(container, "オート中"), "ON のときは表示が変わる").toBeTruthy();
  });

  it("連打の対策と同じく、オートでも1ターンに1回分の攻撃だけ", async () => {
    const { container } = await renderGame({ game: battle([enemy("e1", 500)]) });
    click(byExactText(container, "オート"));
    // オートが出す瞬間に手でも押す
    await flush(AUTO_BATTLE_DELAY_MS - 20);
    const atk = byExactText(container, "攻 撃");
    click(atk); click(atk);
    await flush(60);
    const dealt = 500 - readGame().enemies[0].hp;
    expect(dealt).toBeGreaterThan(0);
    expect(dealt, `1回分を超えている: ${dealt}`).toBeLessThan(40);
  });

  it("収納を開いている間は止まる", async () => {
    localStorage.setItem(AUTO_KEY, "1");
    const { container } = await renderGame({ game: battle([enemy("e1", 400), enemy("e2", 300)]) });
    const bagBtn = Array.from(container.querySelectorAll("button")).find((b) => b.textContent.startsWith("収納"));
    click(bagBtn);
    await flush(AUTO_BATTLE_DELAY_MS + 900);
    expect(readGame().enemies.map((e) => e.hp), "収納を開いている間は攻撃しない").toEqual([400, 300]);
  });

  it("前に ON にしていれば、次の起動でも ON のまま", async () => {
    localStorage.setItem(AUTO_KEY, "1");
    const { container } = await renderGame({ game: battle([enemy("e1", 400)]) });
    expect(byExactText(container, "オート中")).toBeTruthy();
    click(byExactText(container, "オート中"));
    await flush(30);
    expect(localStorage.getItem(AUTO_KEY)).toBe("0");
  });
});
