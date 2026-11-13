// 回帰テスト: 「前提スキルをタップしたら、そっちのスキルへフォーカスが移ったと分かる
// ように」という要望(2026-11-10)。以前は前提タップで選択(selId)とパン位置(view)自体は
// 切り替わっていたが、キャンバスのtransformに一切トランジションが無く瞬間移動していたため、
// 画面がどこへ動いたか追いにくかった。指でつまんで動かすジェスチャー中は1:1追従が必須
// なので即座に反映したままにし、前提タップ・カテゴリジャンプ・中心へ戻すボタンのような
// 不連続なジャンプだけ、一定時間だけCSSトランジションを付けて滑らかに移動するようにした。
import { describe, it, expect } from "vitest";
import { renderGame, byAriaLabel, byContainsText, click, flush } from "./helpers.jsx";

describe("スキルツリーのジャンプ移動アニメーション", () => {
  it("前提スキルをタップすると、トランジション付きでその位置へ画面が移動する", async () => {
    const { container } = await renderGame({ meta: { shards: 20, skills: { kinI: true } } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();
    click(byAriaLabel(container, "徹甲の極意", ".sd-sktree-node"));
    await flush();

    const canvas = container.querySelector(".sd-sktree-canvas");
    expect(canvas, "スキルツリーのキャンバスが見つからない").toBeTruthy();
    const beforeTransform = canvas.style.transform;

    const prereqBtn = byContainsText(container, "徹甲の心得", ".sk-prereq-btn");
    click(prereqBtn);
    await flush();

    expect(canvas.style.transform, "前提スキルの位置へ画面が移動していない").not.toBe(beforeTransform);
    expect(canvas.style.transition, "ジャンプ直後はトランジションが付いていない").not.toBe("none");

    // ジャンプのアニメーション時間が過ぎると、ジェスチャー操作の1:1追従を妨げないよう
    // トランジションは外れる
    await flush(450);
    expect(canvas.style.transition, "一定時間後もトランジションが残ったままになっている").toBe("none");
  });

  it("二本指操作(1:1追従が必要なジェスチャー)ではトランジションを付けない", async () => {
    const { container } = await renderGame({ meta: { shards: 20 } });

    click(byContainsText(container, "スキル", ".sd-hometab"));
    await flush();

    const canvas = container.querySelector(".sd-sktree-canvas");
    expect(canvas.style.transition, "初期表示でトランジションが付いてしまっている").toBe("none");

    const viewport = container.querySelector(".sd-sktree-viewport");
    viewport.dispatchEvent(new Event("touchstart", { bubbles: true, cancelable: true, touches: [{ clientX: 0, clientY: 0 }] }));
    viewport.dispatchEvent(new Event("touchmove", { bubbles: true, cancelable: true, touches: [{ clientX: 40, clientY: 10 }] }));
    await flush();

    expect(canvas.style.transition, "指でドラッグ中なのにトランジションが付いて追従が遅れてしまう").toBe("none");
  });
});
