// オート戦闘(深海戦航)。戦闘の画面(StillDepths.jsx)から使う、設定の読み書きと狙いの決め方。
/* ── オート戦闘の設定(端末に残す。進行のセーブとは別のキー) ── */
const AUTO_BATTLE_KEY = "deep-sea-dungeon-auto-battle";
// オートで次の行動を出すまでの間(手で技を選んだり、照準に入ったりする余地を残す)
export const AUTO_BATTLE_DELAY_MS = 650;
export function loadAutoBattle() {
  try { return localStorage.getItem(AUTO_BATTLE_KEY) === "1"; } catch { return false; }
}
export function saveAutoBattle(on) {
  try { localStorage.setItem(AUTO_BATTLE_KEY, on ? "1" : "0"); } catch { /* 保存できなくても動きは同じ */ }
}
// オートの狙い: 生きている敵のうち HP が一番低いもの(同じなら画面の並びで先のもの)
export function autoBattleTarget(enemies) {
  let best = null;
  for (const e of enemies || []) {
    if (!e || e.hp <= 0) continue;
    if (!best || e.hp < best.hp) best = e;
  }
  return best;
}
