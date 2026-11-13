// 回帰テスト(静的チェック): 姉妹作(ダンジョンローグ)のUI視認性レビュー(2026-11-10取り込み)で、
// 「文字が小さすぎて読みにくい/押しにくい」という指摘に対応し、文字サイズ11px未満・
// ボタンの最低高さ40px未満のインライン指定が再び増えないことを保証する。
// jsdomでの実レンダリングではCSSのカスケード計算が不完全なため、姉妹作のtest78_ui_readability.js
// と同様にソースを直接読んで静的に検査する(render系のテストとは別方式)。
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const src = fs.readFileSync(path.join(__dirname, "..", "src", "StillDepths.jsx"), "utf8");

// CSS側(<style>テンプレート内のfont-size)で11px未満を許している例外。いずれも
// 本文として読む文字ではなく、物理的に幅が数十pxしかない縁の装飾・ページ送り表示。
const CSS_EXCEPTIONS = [
  /\.sd-gauge span \{ font-family: var\(--mono\); font-size: 7px/, // 深度ゲージの目盛り(固定20px幅の縦帯)
  /\.sd-tag-page \{[^}]*font-size: 7\.5px/, // 敵カードの弱点タグが4個を超えた時のページ送りインジケータ
  /\.sd-enemy\.compact \.sd-tag \{ font-size: 7\.5px/, // 敵3体以上の狭いコンパクト表示専用の縮小タグ
];

describe("UI視認性フロア(姉妹作レビュー取り込み分の回帰ガード)", () => {
  it("インラインの fontSize が 11px 未満になっていない(数値指定・文字列指定どちらも)", () => {
    const numeric = [...src.matchAll(/fontSize: ?(\d+(?:\.\d+)?)(?!\d)/g)].map((m) => +m[1]);
    const stringPx = [...src.matchAll(/fontSize: ?"(\d+(?:\.\d+)?)px"/g)].map((m) => +m[1]);
    const small = [...numeric, ...stringPx].filter((v) => v < 11);
    expect(small, `11px未満のインラインfontSizeが残っている: ${small.join(", ")}`).toEqual([]);
  });

  it("CSS(<style>内)の font-size が、意図的な例外を除いて11px未満になっていない", () => {
    let body = src;
    for (const ex of CSS_EXCEPTIONS) body = body.replace(ex, "");
    const small = [...body.matchAll(/font-size: ?(\d+(?:\.\d+)?)px/g)]
      .map((m) => +m[1])
      .filter((v) => v < 11);
    expect(small, `例外以外に11px未満のCSS font-sizeが残っている: ${small.join(", ")}`).toEqual([]);
  });

  it(".sd-btn.sm の最低高さが40px以上ある", () => {
    const rule = (src.match(/\.sd-btn\.sm \{[^}]*\}/) || [""])[0];
    expect(rule, ".sd-btn.sm のCSSルールが見つからない").toBeTruthy();
    expect(/min-height: 4\dpx/.test(rule) || /min-height: [5-9]\dpx/.test(rule),
      `.sd-btn.sm の min-height が40px未満: ${rule}`).toBe(true);
  });

  it(".sd-btn:disabled の文字が薄すぎて読めない状態になっていない(opacity 0.4以上)", () => {
    const rule = (src.match(/\.sd-btn:disabled \{[^}]*\}/) || [""])[0];
    expect(rule, ".sd-btn:disabled のCSSルールが見つからない").toBeTruthy();
    const opacity = +((rule.match(/opacity: (0?\.\d+|\d+)/) || [])[1] || 0);
    expect(opacity, `.sd-btn:disabled の opacity が低すぎる: ${opacity}`).toBeGreaterThanOrEqual(0.4);
  });

  it("スキルツリーの説明文を文字数(slice)で切り詰めていない", () => {
    expect(/skill\.desc\.slice\(/.test(src) || /\.desc\.slice\(0,/.test(src), "説明文をslice切り詰めしている箇所がある").toBe(false);
  });
});
