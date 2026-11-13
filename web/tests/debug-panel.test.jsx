// デバッグ機能は DEBUG_FEATURES_ENABLED(StillDepths.jsx 内の一時停止スイッチ)で
// 一旦すべて無効化した(ユーザー指示)。この停止スイッチが効いている限り、端末が
// window.__IS_DEBUG__ = true でも設定画面のデバッグ操作・ステージ選択の全解放ボタンは
// 一切表示されないことを確認する(DEBUG_FEATURES_ENABLED を true に戻せば元の挙動に戻る)。
import { describe, it, expect, beforeAll } from "vitest";

describe("デバッグ機能の一時停止(DEBUG_FEATURES_ENABLED = false)", () => {
  let renderGame, byContainsText, click, flush;

  beforeAll(async () => {
    window.__IS_DEBUG__ = true;
    const helpers = await import("./helpers.jsx");
    renderGame = helpers.renderGame;
    byContainsText = helpers.byContainsText;
    click = helpers.click;
    flush = helpers.flush;
  });

  it("window.__IS_DEBUG__ = true でも、設定画面にデバッグ操作は出ない", async () => {
    const { container } = await renderGame({ meta: { shards: 0, roster: ["diver"], skills: {} } });
    click(byContainsText(container, "設定", ".sd-hometab"));
    await flush();
    expect(container.textContent).not.toContain("デバッグ(この端末限定)");
  });

  it("window.__IS_DEBUG__ = true でも、タイトルにステージ選択の全解放ボタンは出ない", async () => {
    const { container } = await renderGame({ meta: { bestDepth: 1, checkpoint: 1, clears: 0 } });
    expect(byContainsText(container, "ステージ選択(全解放)", "button")).toBeFalsy();
  });
});
