// 珊瑚の祠の「次の祠が開いたら知らせる」(DS-012。ダンジョンローグの DR-025 と同じ形)。
// 祠の画面で入にすると、次の祠が開く時刻でローカル通知を1件予約する。初期値は切。
// 許可されなければ切のまま、iOS の設定への案内を出す。通知の仕組みが無い環境(ブラウザ)では出さない。
// 報酬の量は変えない。
import { describe, it, expect, afterEach, vi } from "vitest";
import { act } from "react";
import { renderGame as render, byExactText, byContainsText, click, flush, readMeta } from "./helpers.jsx";

const jst = (iso) => Date.parse(`${iso}+09:00`);
function at(iso) { vi.spyOn(Date, "now").mockReturnValue(jst(iso)); }

// 描いた画面は試験ごとに外す(残すと、前の画面の「アプリを離れる」の受け口も動く)
const roots = [];
async function renderGame(opts) { const r = await render(opts); roots.push(r.root); return r; }
let sent = [];
function withNative() {
  sent = [];
  window.webkit = { messageHandlers: { shrineNotify: { postMessage: (m) => sent.push(m) } } };
}
afterEach(() => {
  act(() => { while (roots.length) roots.pop().unmount(); });
  vi.restoreAllMocks();
  delete window.webkit;
  document.body.innerHTML = "";
});

const row = (c) => c.querySelector(".sd-shrine-notify");
const toggle = (c) => row(c).querySelector("button");
async function openShrine(meta = {}) {
  const r = await renderGame({ meta });
  click(byContainsText(r.container, "珊 瑚 の 祠", "button"));
  await flush();
  return r;
}
async function reply(state) { window.__onShrineNotify__(state); await flush(); }
async function catchJelly(container) {
  click(byExactText(container, "挑 戦 す る")); await flush();
  click(byExactText(container, "網 を 寄 せ る")); await flush();
  click(byExactText(container, "網 を 寄 せ る")); await flush();
  click(byExactText(container, "す く い 上 げ る")); await flush();
}

describe("次の祠が開いたら知らせる", () => {
  it("通知の仕組みが無い環境では、行を出さない", async () => {
    at("2026-12-20T09:00:00");
    const { container } = await openShrine({});
    expect(byContainsText(container, "灯り海月をすくうと")).toBeTruthy();
    expect(row(container)).toBeNull();
  });

  it("初期値は切。入にすると次に開く昼11時で予約を頼み、許可が来てから入になる", async () => {
    at("2026-12-20T09:00:00");
    withNative();
    const { container } = await openShrine({});
    expect(toggle(container).textContent).toBe("OFF");
    expect(sent).toEqual([]);
    click(toggle(container)); await flush();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ action: "on", at: jst("2026-12-20T11:00:00"), text: "昼の祠が開いています。17:00まで挑戦できます。" });
    expect(toggle(container).textContent).toBe("OFF");
    expect(readMeta().shrineNotify).toBeFalsy();
    await reply("on");
    expect(toggle(container).textContent).toBe("ON");
    expect(readMeta().shrineNotify).toBe(true);
    expect(row(container).textContent).toContain("次は昼の11:00に通知します");
  });

  it("挑戦したら予約し直す。報酬を選ぶまで行は隠れ、報酬の量は変わらない", async () => {
    at("2026-12-20T09:00:00");
    withNative();
    const { container } = await openShrine({ shrineNotify: true, shards: 0 });
    sent.length = 0;
    await catchJelly(container);
    expect(sent).toHaveLength(1);
    expect(sent[0].action).toBe("sync");
    expect(row(container)).toBeNull();
    click(byContainsText(container, "残響片 +1", "button")); await flush();
    expect(readMeta().shards).toBe(1);
    expect(row(container)).toBeTruthy();
  });

  it("アプリを離れるときに予約し直し、切にすると取り消す", async () => {
    at("2026-12-20T09:00:00");
    withNative();
    const { container } = await openShrine({ shrineNotify: true });
    sent.length = 0;
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange")); await flush();
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    expect(sent.map((m) => m.action)).toEqual(["sync"]);
    sent.length = 0;
    click(toggle(container)); await flush();
    expect(sent.map((m) => m.action)).toEqual(["off"]);
    expect(readMeta().shrineNotify).toBe(false);
  });

  it("許可されなければ切のまま、iOS の設定への案内を出す", async () => {
    at("2026-12-20T09:00:00");
    withNative();
    const { container } = await openShrine({});
    click(toggle(container)); await reply("denied");
    expect(readMeta().shrineNotify).toBeFalsy();
    expect(row(container).textContent).toContain("許可されていません");
    click(byExactText(container, "設定を開く")); await flush();
    expect(sent.at(-1).action).toBe("settings");
  });

  it.each([
    ["2026-12-20T05:00:00", "2026-12-20T11:00:00"],
    ["2026-12-20T10:59:00", "2026-12-20T11:00:00"],
    ["2026-12-20T11:00:00", "2026-12-20T17:00:00"],
    ["2026-12-20T17:00:00", "2026-12-21T08:00:00"],
    ["2026-12-21T00:30:00", "2026-12-21T08:00:00"],
    ["2026-12-21T04:59:00", "2026-12-21T08:00:00"],
    ["2026-12-31T20:00:00", "2027-01-01T08:00:00"],
  ])("起動時(%s)に、入の人だけ次の時刻 %s で予約し直す(朝は8時)", async (now, next) => {
    at(now);
    withNative();
    await renderGame({ meta: { shrineNotify: true } });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ action: "sync", at: jst(next) });
  });

  it("切の人は起動しても何も頼まない。あとで許可が取り消されたら切に戻す", async () => {
    at("2026-12-20T09:00:00");
    withNative();
    await renderGame({ meta: {} });
    expect(sent).toEqual([]);
    sent.length = 0;
    await renderGame({ meta: { shrineNotify: true } });
    await reply("denied");
    expect(readMeta().shrineNotify).toBe(false);
  });
});
