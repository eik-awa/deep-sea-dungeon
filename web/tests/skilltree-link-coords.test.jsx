// 回帰テスト(実バグ): スキルツリーのノード(前提→次を結ぶ線)が、ノード本体と別の
// 座標系で描かれていたため、線だけがノードから外れた位置に表示され「繋がっていない」
// ように見えていた。原因: ノードは calc(50% + Npx)(キャンバス中心からの素のCSSピクセル
// 距離)で置いているのに、線を描くSVGは viewBox + preserveAspectRatio でビューポート
// サイズに合わせて拡縮していたため、両者のスケールが一致しなかった。
// 修正: SVGにviewBoxを持たせず(1ユーザー単位=1CSSピクセル)、ノードと同じ座標系にした。
// happy-domは実際のレイアウト計算をしないため「見た目が揃っているか」は検証できないが、
// viewBox/preserveAspectRatioが再び付かないことだけは機械的に保証できる。
import { describe, it, expect } from "vitest";
import { renderGame, byContainsText, click, flush } from "./helpers.jsx";

describe("スキルツリーの配線とノードの座標系", () => {
  it("線を描くSVGにviewBox/preserveAspectRatioが付いていない(ノードと同じpx座標系で描く)", async () => {
    const { container } = await renderGame({ meta: { shards: 20 } });
    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    const svg = container.querySelector("svg.sd-sktree-lines");
    expect(svg, "スキルツリーの配線用SVGが見つからない").toBeTruthy();
    expect(svg.getAttribute("viewBox"), "viewBoxが付いているとノードと別スケールになり線がずれる").toBeNull();
    expect(svg.getAttribute("preserveAspectRatio")).toBeNull();

    const paths = container.querySelectorAll("svg.sd-sktree-lines path.sd-sktree-link");
    expect(paths.length, "前提どうしを結ぶ線が1本も描かれていない").toBeGreaterThan(0);
  });
});
