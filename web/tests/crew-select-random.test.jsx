// 回帰テスト: 出航編成画面(CrewSelect)のランダム編成化。以前はプレイヤーが名簿から
// 手動で選んでいたが、ローグライク化(ダイブ毎のランダム編成)により pickRandomCrew() が
// 名簿から重複なく無作為に選ぶ方式へ転換した。
import { describe, it, expect } from "vitest";
import { renderGame, byExactText, byContainsText, click, flush, readGame, readMeta } from "./helpers.jsx";

describe("出航編成のランダム抽選", () => {
  it("名簿が基本3職のみの時、重複なく3人全員(空席なし)で編成される", async () => {
    const { container } = await renderGame({ meta: {} });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    expect(container.textContent).toContain("編成 3/3");
    expect(container.textContent, "名簿が足りているのに空席が出ている").not.toContain("空席");

    click(byContainsText(container, "編成で潜航する", "button"));
    await flush(200);

    const g = readGame();
    const types = g.crew.filter(Boolean).map((c) => c.type);
    expect(types.length, "3人揃わずに潜航してしまっている").toBe(3);
    expect(new Set(types).size, "同じ職種が重複して編成されている").toBe(3);
  });

  it("名簿がpartyN未満の場合は空席のまま表示される(救難信号での勧誘先として確保)", async () => {
    // partyI スキルで partyN=4 になるが、名簿は基本3職のまま(roster未指定)なので1空席出る
    const { container } = await renderGame({ meta: { skills: { partyI: true } } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    expect(container.textContent).toContain("編成 3/4");
    expect(container.textContent, "名簿が足りない分の空席が表示されていない").toContain("空席");
  });

  it("残響片が足りないと再抽選ボタンが無効になる", async () => {
    const { container } = await renderGame({ meta: { shards: 1 } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    const rerollBtn = byContainsText(container, "再抽選", "button");
    expect(rerollBtn, "再抽選ボタンが見つからない").toBeTruthy();
    expect(rerollBtn.disabled, "残響片が足りないのに再抽選ボタンが押せてしまう").toBe(true);
  });

  it("残響片が足りていれば再抽選でき、消費される", async () => {
    const { container } = await renderGame({ meta: { shards: 5 } });

    click(byExactText(container, "潜 航 開 始"));
    await flush();

    const rerollBtn = byContainsText(container, "再抽選", "button");
    expect(rerollBtn.disabled).toBe(false);
    click(rerollBtn);
    await flush();

    expect(readMeta().shards, "再抽選で残響片が消費されていない").toBe(3);
  });
});
