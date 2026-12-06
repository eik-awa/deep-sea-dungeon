// 設定の「ほかのアプリ」: ダンジョンローグ・ひとふで勇者・灰宮村の3本を、説明3行と画面写真つきで出す。
// タップすると App Store のページを開き、どのアプリを開いたかを計測(progress: other_app_open)に送る。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush } from "./helpers.jsx";

describe("設定の「ほかのアプリ」", () => {
  it("3本を順に出し、タップで App Store を開く", async () => {
    const posted = [];
    window.webkit = { messageHandlers: new Proxy({}, { get: (_, name) => ({ postMessage: (b) => posted.push([name, b]) }) }) };
    const { container } = await renderGame({ meta: { shards: 0, roster: ["diver"], skills: {} } });
    click(byContainsText(container, "設定", ".sd-hometab"));
    await flush();
    const cards = [...container.querySelectorAll(".sd-other-app")];
    expect(cards.map((c) => c.getAttribute("data-app"))).toEqual(["dungeon-rogue", "hitohude-hero", "hainomiya"]);
    for (const c of cards) {
      expect(c.querySelectorAll("img").length).toBe(2);
      expect(c.querySelectorAll(".sd-other-points > span").length).toBe(3);
    }
    expect(container.textContent).toContain("倒れても武具を受け継いで挑む、ローグライクRPG");
    click(cards[0]);
    await flush();
    expect(posted).toContainEqual(["openURL", "https://apps.apple.com/jp/app/id6788750579"]);
    expect(posted).toContainEqual(["progress", { event: "other_app_open", app: "dungeon-rogue", from: "settings" }]);
    delete window.webkit;
  });
});
