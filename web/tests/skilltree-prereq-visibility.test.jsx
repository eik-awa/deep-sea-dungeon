// 回帰テスト(実バグ): スキルツリーの詳細パネルの「前提: ○○」表示が、ロック中(前提未達成)
// の時しか出ていなかった。前提スキルを既に習得していて選択可能(buyable)・既に習得済み
// (owned)になった後は、その前提が何だったか画面から一切分からなくなっていた
// (「スキルツリーの前提となっているスキルが見れない」という指摘)。
// 修正: 前提は習得状態に関わらず常に表示し、名前をタップするとその前提スキルの位置まで
// 画面を移動して選択できるようにした。あわせて、選択中のスキルに繋がる線(前提→自分・
// 自分→依存先)を他の線より目立つよう発光表示するようにした。
import { describe, it, expect } from "vitest";
import { renderGame, byAriaLabel, byExactText, byContainsText, click, flush } from "./helpers.jsx";

describe("スキルツリーの前提の可視化", () => {
  it("前提スキルを既に習得していても、前提の名前は表示され続ける", async () => {
    // kinI(前提なし)を習得済みにして、kinII(req: kinI)が購入可能(buyable)な状態で開く
    const { container } = await renderGame({ meta: { shards: 20, skills: { kinI: true } } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    const kinII = byAriaLabel(container, "徹甲の極意", ".sd-sktree-node");
    expect(kinII, "徹甲の極意のノードが見つからない").toBeTruthy();
    click(kinII);
    await flush();

    // 購入可能(ロックされていない)状態でも、前提の名前が見える
    expect(container.textContent).toContain("前提:");
    const prereqBtn = byContainsText(container, "徹甲の心得", ".sk-prereq-btn");
    expect(prereqBtn, "前提スキル名のボタンが見つからない").toBeTruthy();

    // 「習得する」ボタンも出ている(購入可能であることの確認。前提表示が購入導線を
    // 隠していないことの確認も兼ねる)
    expect(byExactText(container, "習得する")).toBeTruthy();
  });

  it("前提の名前をタップすると、その前提スキル自身が選択された状態に切り替わる", async () => {
    const { container } = await renderGame({ meta: { shards: 20, skills: { kinI: true } } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    click(byAriaLabel(container, "徹甲の極意", ".sd-sktree-node"));
    await flush();

    const prereqBtn = byContainsText(container, "徹甲の心得", ".sk-prereq-btn");
    click(prereqBtn);
    await flush();

    // 前提だった「徹甲の心得」自身の詳細(既に習得済み)に切り替わっている
    expect(container.textContent).toContain("習得済み");
    const detailHead = container.querySelector(".sk-detail-head .sk-name");
    expect(detailHead?.textContent).toBe("徹甲の心得");
  });

  it("スキルを選択すると、その前提・依存先の線が発光表示(highlight)される", async () => {
    const { container } = await renderGame({ meta: { shards: 20 } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    expect(container.querySelectorAll(".sd-sktree-link.highlight").length, "未選択時は発光線が出ていないはず").toBe(0);

    click(byAriaLabel(container, "徹甲の極意", ".sd-sktree-node"));
    await flush();

    expect(container.querySelectorAll(".sd-sktree-link.highlight").length, "選択したスキルの前提線が発光していない").toBeGreaterThan(0);
  });

  it("複数の前提(reqAll)があるロック中スキルは、ノードに「満たした数/全体」のバッジが出る", async () => {
    // 弱点看破の徹底(weakEdge)は kinII/thrII/emII/sonII/bioII の5つ全部が前提。
    // うち2つ(kinII, thrII)だけ習得済みの状態で開く。
    const { container } = await renderGame({ meta: { shards: 0, skills: { kinII: true, thrII: true } } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    const node = byAriaLabel(container, "弱点看破の徹底", ".sd-sktree-node");
    expect(node, "弱点看破の徹底のノードが見つからない").toBeTruthy();
    expect(node.textContent).toContain("2/5");
  });

  it("複数の前提があるスキルを選ぶと、詳細パネルに各前提の習得状況が個別に出る", async () => {
    const { container } = await renderGame({ meta: { shards: 0, skills: { kinII: true, thrII: true } } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    click(byAriaLabel(container, "弱点看破の徹底", ".sd-sktree-node"));
    await flush();

    expect(container.textContent).toContain("徹甲の極意(習得済)");
    expect(container.textContent).toContain("熱量の極意(習得済)");
    expect(container.textContent).toContain("電磁の極意(未習得)");
    expect(container.textContent).toContain("音響の極意(未習得)");
    expect(container.textContent).toContain("生体の極意(未習得)");
  });
});
