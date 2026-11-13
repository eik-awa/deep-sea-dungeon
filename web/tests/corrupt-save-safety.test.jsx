// 回帰テスト: 壊れたセーブデータ・旧スキーマのセーブデータを読み込んでもクラッシュせず、
// 通常通りタイトル/再開プロンプトが表示される。
import { describe, it, expect } from "vitest";
import { SAVE_KEY, GAME_KEY, flush, byExactText } from "./helpers.jsx";
import React from "react";
import { createRoot } from "react-dom/client";
import StillDepths from "../src/StillDepths.jsx";

describe("壊れたセーブデータの安全な読み込み", () => {
  it("meta が壊れたJSON文字列でもクラッシュせずタイトル画面が表示される", async () => {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(GAME_KEY);
    localStorage.removeItem(SAVE_KEY + ".corrupt_backup");
    localStorage.setItem(SAVE_KEY, "{ 壊れたJSON ...");
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    expect(() => root.render(React.createElement(StillDepths))).not.toThrow();
    await flush(150);
    expect(container.textContent).toContain("潜 航 開 始");
  });

  it("壊れたmetaは握りつぶして消す前に .corrupt_backup へ退避される", async () => {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(GAME_KEY);
    localStorage.removeItem(SAVE_KEY + ".corrupt_backup");
    const broken = "{ 壊れたJSON ...";
    localStorage.setItem(SAVE_KEY, broken);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    root.render(React.createElement(StillDepths));
    await flush(150);
    expect(localStorage.getItem(SAVE_KEY + ".corrupt_backup"), "壊れたmetaの生テキストが退避されていない").toBe(broken);
  });

  it("壊れた中断セーブ(GAME_KEY)も .corrupt_backup へ退避され、通常通りタイトルから始まる", async () => {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(GAME_KEY);
    localStorage.removeItem(GAME_KEY + ".corrupt_backup");
    const broken = '{"screen":"dive","depth":3,';
    localStorage.setItem(GAME_KEY, broken);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    expect(() => root.render(React.createElement(StillDepths))).not.toThrow();
    await flush(150);
    expect(container.textContent).toContain("潜 航 開 始");
    expect(byExactText(container, "続きから再開"), "壊れた中断セーブなのに再開ボタンが出ている").toBeFalsy();
    expect(localStorage.getItem(GAME_KEY + ".corrupt_backup"), "壊れた中断セーブの生テキストが退避されていない").toBe(broken);
  });

  it("中断セーブ(GAME_KEY)にフィールドが欠けた旧スキーマが残っていてもクラッシュしない", async () => {
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem(GAME_KEY);
    // crew や bag などを欠いた極端に古い/壊れた形の中断セーブを想定
    localStorage.setItem(GAME_KEY, JSON.stringify({ screen: "dive", depth: 3 }));
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    expect(() => root.render(React.createElement(StillDepths))).not.toThrow();
    await flush(200);
    // クラッシュして真っ白にならず、何らかの画面(タイトル or 再開プロンプト)が描画されていること
    expect(container.textContent.length).toBeGreaterThan(50);
  });
});
