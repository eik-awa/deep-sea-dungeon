// 難易度調整の参考用: StillDepths.jsx の実際の戦闘式(makeEnemy/makeBoss/strike/
// rollDrops/rollRarity 等、下記の各関数は src/StillDepths.jsx から値を書き写したもの。
// 本体を直接 import できない(JSX・ブラウザ依存コードのため)ので、モンテカルロ
// シミュレーション専用にバランス関連の数式だけをここへ複製している。
// 数式を変更した場合はこのファイルも手で追従させること(2026-11-06、このファイル自体が
// 実機の rookieMercy/encounterFor/gearBandOf/装備スロット数と食い違ったまま放置されて
// いたのが見つかったため、実機と突き合わせて同期した上で今回の調整を行った)。
//
// 使い方: node scripts/sim-depth-balance.mjs
//
// 2026-11-06 難易度調整: 「海域3くらいまでは普通に遊べば到達可能」を狙い、このシミュレータで
// 検証しながら rookieMercy(通常戦の手加減)・新設の bossMercy(ボス専用の手加減。以前は
// ボスに手加減が一切無く、未投資パーティは海域1のボスで、投資済みパーティも海域2の
// ボスでほぼ全滅していた)・encounterFor(敵数が増えるタイミングを崖ではなく確率的な
// 移行にした)を調整した。詳細・最終値の根拠は src/StillDepths.jsx 側の同名の定数・
// 関数のコメントを参照。
//
// モデル化の割り切り(簡略化した点):
// - 1潜航=深度1〜100を通しで進む1回の試行とし、装備はその潜航中にドロップした分だけ
//   ゼロから積み上がる(実際のゲームも、持ち越せる枠はごく僅かなので妥当な近似)。
// - 各層(layer)は3ノード(戦闘→イベントor戦闘→戦闘)、10層目はボスのみ
//   (layerNodes() と同じ構成)。イベントノードの個別効果(関所ダメージ・行商等)は
//   省略し、「戦闘ノードでのみ被弾・ドロップが発生する」モデルにしている
//   (イベント分の鉄屑・遺物等は無視=やや厳しめの見積もりになる)。
// - 弱点/耐性は、敵ごとの個別データではなく「弱点40% / 耐性20% / 等倍40%」という
//   ENEMY_BOOK全体のおおよその出現比率で乱択する(属性を事前に調べて立ち回る
//   プレイヤーの平均的な結果に近い)。
// - 遺物・固有スキルの効果は含めない(回復/防御寄りの遺物・スキルがあるぶん、
//   実際の生存率はここより高くなり得る=この見積もりは「下限寄り」)。
// - 装備は「ドロップしたら、今の物より強ければ即装備」という単純な貪欲戦略。
import { performance } from "node:perf_hooks";

const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const RARITIES = [
  { id: "std",   weight: 58,  mult: 1.00 },
  { id: "elite", weight: 26,  mult: 1.28 },
  { id: "rare",  weight: 11,  mult: 1.62 },
  { id: "deep",  weight: 4.2, mult: 2.10 },
  { id: "abyss", weight: 0.8, mult: 2.85 },
];
function rollRarity(luck = 0, depth = 50) {
  const depthT = Math.min(1.6, Math.max(0.12, depth / 50));
  const ws = RARITIES.map((r, i) => r.weight * (1 + luck * i * 0.85) * Math.pow(depthT, i * 0.9));
  const total = ws.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < RARITIES.length; i++) { roll -= ws[i]; if (roll <= 0) return RARITIES[i]; }
  return RARITIES[0];
}
const GEAR_BAND_MUL = { shallow: 1.0, mid: 1.55, deep: 2.25 };
// 実機(StillDepths.jsx)の gearBandOf と同値に修正。以前は depth>=61 を deep 境界にしていたが
// 実際は depth<=70 まで mid(深度61〜70のギアを過大評価していた=その範囲だけ簡易すぎた)。
const gearBandOf = (depth) => (depth <= 30 ? "shallow" : depth <= 70 ? "mid" : "deep");
const GEAR_TYPES = { suit: { hp: 9, atk: 0, def: 2 }, module: { hp: 3, atk: 4, def: 0 }, weapon: { hp: 0, atk: 6, def: 0 } };
// 2026-11-08: 実機と同期。suit/moduleは共有1枠なのに3等分すると武器の出現が
// 構造的に薄くなる問題を修正し、weaponの当選率をsuit+module合計と同じ50%に引き上げた
// (詳細はStillDepths.jsx側のpickGearSlotコメント参照)。
const GEAR_SLOT_TABLE = [["suit", 25], ["module", 25], ["weapon", 50]];
function pickGearSlot() {
  const total = GEAR_SLOT_TABLE.reduce((a, [, w]) => a + w, 0);
  let roll = Math.random() * total;
  for (const [id, w] of GEAR_SLOT_TABLE) { roll -= w; if (roll <= 0) return id; }
  return GEAR_SLOT_TABLE[GEAR_SLOT_TABLE.length - 1][0];
}
function makeGear(depth, opts = {}) {
  const slot = opts.slot || pickGearSlot();
  const g = GEAR_TYPES[slot];
  const rar = opts.rarity ? RARITIES.find((r) => r.id === opts.rarity) : rollRarity(opts.luck || 0, depth);
  const band = gearBandOf(depth);
  const bandMul = GEAR_BAND_MUL[band];
  const s = 1 + depth * 0.02;
  return { slot, hp: Math.round(g.hp * rar.mult * bandMul * s), atk: Math.round(g.atk * rar.mult * bandMul * s), def: Math.round(g.def * rar.mult * (band === "deep" ? 1.5 : band === "mid" ? 1.2 : 1)) };
}

const HP_TIER  = [0.80, 0.90, 1.00, 1.05, 1.12, 1.18, 1.25, 1.38, 1.52, 1.65];
const ATK_TIER = [0.90, 1.00, 1.02, 1.10, 1.15, 1.20, 1.26, 1.32, 1.38, 1.45];
const DEF_TIER = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];
// 2026-11-22: 実機と同期(深度1の0.9から深度100の1.6まで直線。ボスも同じ曲線)。
const rookieMercy = (depth) => (depth >= 100 ? 1.6 : 0.9 + (Math.max(1, depth) - 1) * ((1.6 - 0.9) / 99));
const zoneOf = (depth) => Math.min(9, Math.floor((depth - 1) / 10));
const layerOf = (depth) => ((depth - 1) % 10) + 1;

// 2026-11-21: 実機と同期。ランダム編成が8人まで増えても敵のHPが一定だと、1ターンに
// 動けるクルー数だけ倒すまでの手数が縮む(TTKが人数にほぼ反比例して縮む)ため、party=3
// を基準にHPだけ編成人数に応じて補正する(ATK/DEFは変えない=1発の被害は変えない)。
// 指数1.6は線形より強め: 「編成拡大しただけでは簡単に上回れない」(無投資の8人が
// 無投資の3人と同等以上のTTKになる)ことをこのシミュレータで確認して決めた値。
const PARTY_BASE_ENEMY = 3;
const enemyScale = (partySize) => Math.max(1, ((partySize || PARTY_BASE_ENEMY) / PARTY_BASE_ENEMY) ** 1.6);
function makeEnemy(depth, partySize) {
  const n = ri(0, Math.min(9, 2 + layerOf(depth))); // 図鑑の解放順を大まかに模す
  const zi = zoneOf(depth);
  const hpK = HP_TIER[n], atkK = ATK_TIER[n], defBase = DEF_TIER[n] + Math.floor(zi / 3);
  const mercy = rookieMercy(depth);
  const hp = Math.round((22 + depth * 9) * hpK * rnd(0.92, 1.08) * mercy * enemyScale(partySize));
  const atk = Math.round((5 + depth * 1.05) * atkK * mercy);
  // defもmercyの対象にする(実機と同期。理由はStillDepths.jsx側のmakeEnemyコメント参照:
  // defは固定値減算なのでHP/ATKだけ手加減してもTTKがあまり縮まらなかった)。
  const def = Math.round((defBase + Math.floor(depth / 14)) * mercy);
  return { hp, maxHp: hp, atk, def };
}
// ボスには手加減(rookieMercy)が一切効いていなかった。通常戦は深度1〜20超まで手厚く
// 手加減されるのに対し、海域1のボス(深度10)は何の手加減も無いまま、装備・投資ゼロの
// 初見パーティにぶつかっていた — これが「3海域目まで普通に到達できない」の最大要因
// だった(詳細はStillDepths.jsx側のbossMercyコメント参照)。海域ごとに固定値で手加減し、
// 海域4のボス(深度40)から通常の強さに戻す。
// 2026-11-21: 実機と同期(海域4〜6を段階化)。メタ進行込みの検証は sim-meta-progression.mjs を使う
// (このファイルは「深度1から1回潜るだけ」のモデルで、チェックポイント再開・鍛冶・遺物を含まない)。
const bossMercy = (depth) => rookieMercy(depth);
function makeBoss(depth, partySize) {
  const z = zoneOf(depth);
  const mercy = bossMercy(depth);
  const hp = Math.round((22 + depth * 9) * (3.4 + z * 0.45) * mercy * enemyScale(partySize));
  const atk = Math.round((5 + depth * 1.05) * 1.35 * mercy);
  const def = Math.round((3 + z * 2) * mercy);
  return { hp, maxHp: hp, atk, def, boss: true };
}
function encounterFor(depth, partySize) {
  const zi = zoneOf(depth);
  const l = layerOf(depth);
  let count = l <= 2 ? ri(1, 2) : l <= 8 ? 2 : ri(2, 3);
  if (zi >= 4) count = Math.max(count, 2);
  // 敵数が1体→複数体になる移行を、特定の深度で区切る崖ではなく、深度32〜48の間で
  // 単体戦率が100%→0%へなだらかに下がる確率的な移行にする(崖を無くす)。
  const soloChance = Math.max(0, Math.min(1, (48 - depth) / 16));
  if (Math.random() < soloChance) count = 1;
  return Array.from({ length: count }, () => makeEnemy(depth, partySize));
}

const AFF_W = 1.6, AFF_R = 0.5;
function rollAff() {
  const r = Math.random();
  return r < 0.4 ? AFF_W : r < 0.6 ? AFF_R : 1;
}

// クルー職種8種(StillDepths.jsxのCREW_TYPES_DATAと同値。type/skill.cdはスキル運用の
// 近似モデルに使う。mult等はact()のswitch(c.type)から書き写した値)。
const CREW_BASE = [
  { type: "harpoon",   hp: 34, atk: 11, cd: 2 },
  { type: "sweeper",   hp: 32, atk: 7,  cd: 2 },
  { type: "cabler",    hp: 30, atk: 9,  cd: 2 },
  { type: "thermal",   hp: 31, atk: 10, cd: 3 },
  { type: "medic",     hp: 29, atk: 6,  cd: 2 },
  { type: "scanner",   hp: 30, atk: 7,  cd: 2 },
  { type: "diver",     hp: 44, atk: 8,  cd: 2 },
  { type: "resonator", hp: 28, atk: 8,  cd: 3 },
];
function findBase(type) { return CREW_BASE.find((b) => b.type === type); }

function makeParty(n, levelBonusPct) {
  const picks = [];
  // 回復役(medic)を少なくとも1人含めた、ややランダムな編成(「よくあるプレイヤーの編成」想定)
  picks.push(findBase("medic"));
  while (picks.length < n) picks.push(pick(CREW_BASE));
  return picks.map((b) => {
    const maxHp = Math.round(b.hp * (1 + levelBonusPct));
    return {
      type: b.type, cdBase: b.cd, cd: 0, buffAtk: 0, buffT: 0, guard: 0,
      baseAtk: Math.round(b.atk * (1 + levelBonusPct)), baseHp: maxHp, maxHp, hp: maxHp,
      // 実機と同値に修正。以前は suit/module/weapon の3枠をそれぞれ独立に埋めていたが、
      // 実機は suit/module が同じ1枠(gear)を取り合い、weapon だけが独立した2つめの枠
      // (GEAR_SLOT_FIELD参照)。3枠のまま計算すると実機より常に1枠ぶん過大な装備量に
      // なってしまう。
      gear: { gear: null, weapon: null },
    };
  });
}
function equip(gear, drop) {
  const slotKey = drop.slot === "weapon" ? "weapon" : "gear";
  const cur = gear[slotKey];
  const curPower = cur ? cur.hp + cur.atk * 2 + cur.def * 3 : -1;
  const newPower = drop.hp + drop.atk * 2 + drop.def * 3;
  if (newPower > curPower) gear[slotKey] = drop;
}
function gearTotals(gear) {
  let hp = 0, atk = 0, def = 0;
  for (const k of ["gear", "weapon"]) if (gear[k]) { hp += gear[k].hp; atk += gear[k].atk; def += gear[k].def; }
  return { hp, atk, def };
}

// 消耗品ドロップ比率(makeConsumableのテーブルと同値)。medkit回復45%、serum全体回復30%。
const ITEM_TABLE = [["medkit", 32], ["serum", 16], ["charge", 14], ["torpedo", 20], ["coolant", 18]];
function rollItem() {
  const total = ITEM_TABLE.reduce((a, [, w]) => a + w, 0);
  let roll = Math.random() * total;
  for (const [id, w] of ITEM_TABLE) { roll -= w; if (roll <= 0) return id; }
  return "medkit";
}

// act()のswitch(c.type)にある固有スキルの倍率・効果を近似的にモデル化する
// (麻痺・毒・標本などの副次効果は戦闘の勝敗にほぼ影響しないため省略)。
function applySkillEffect(c, party, enemies, atk, aff, scanState) {
  const alive = () => enemies.filter((e) => e.hp > 0);
  const strikeOne = (e, mult) => {
    const dmg = Math.max(1, Math.round(atk * mult * aff * rnd(0.92, 1.08)) - e.def);
    e.hp = Math.max(0, e.hp - dmg);
  };
  switch (c.type) {
    case "harpoon": { const t = alive()[0]; if (t) { strikeOne(t, 2.3); t.def = Math.max(0, t.def - 3); } break; }
    case "sweeper": for (const e of alive()) strikeOne(e, 1.1); break;
    case "cabler": { const t = alive()[0]; if (t) strikeOne(t, 1.4); const t2 = alive()[1]; if (t2) strikeOne(t2, 0.8); break; }
    case "thermal": { const t = alive()[0]; if (t) strikeOne(t, 1.8); break; } // 燃焼DoTは省略(過小評価側)
    case "medic": {
      const tgt = party.filter((x) => x.hp > 0).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (tgt) tgt.hp = Math.min(tgt.maxHp, tgt.hp + Math.round(tgt.maxHp * 0.55));
      break;
    }
    case "scanner": scanState.exposed = 3; break; // 以後3ターン、命中するaffに1.25倍(簡略化し戦闘終了まで有効化)
    case "diver": c_guardAll(party, 2); break;
    case "resonator": for (const e of alive()) strikeOne(e, 0.9); for (const x of party) if (x.hp > 0) { x.buffAtk = 0.30; x.buffT = 3; } break;
    default: break;
  }
}
function c_guardAll(party, turns) { for (const x of party) if (x.hp > 0) x.guard = turns; }

function runBattle(party, enemies, items) {
  for (const c of party) { c.cd = 0; c.buffAtk = 0; c.buffT = 0; c.guard = 0; }
  const scanState = { exposed: 0 };
  while (true) {
    // クルー: 生存者が順に行動。優先順位は
    // 1) HP比25%未満の緊急回復(medkit) 2) スキルが使えれば使う 3) 通常攻撃。
    for (const c of party) {
      if (c.hp <= 0) continue;
      if (c.hp / c.maxHp < 0.25 && items.medkit > 0) {
        items.medkit -= 1;
        c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.45));
      } else {
        const alive = enemies.filter((e) => e.hp > 0);
        if (alive.length === 0) break;
        const gt = gearTotals(c.gear);
        const atkBuffed = Math.round((c.baseAtk + gt.atk) * (1 + (c.buffAtk || 0)));
        const aff = rollAff() * (scanState.exposed > 0 ? 1.25 : 1);
        const canSkill = c.cd <= 0 && (c.type !== "medic" || party.some((x) => x.hp > 0 && x.hp < x.maxHp * 0.8));
        if (canSkill) {
          applySkillEffect(c, party, enemies, atkBuffed, aff, scanState);
          c.cd = c.cdBase + 1;
        } else {
          const target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
          const dmg = Math.max(1, Math.round(atkBuffed * aff * rnd(0.92, 1.08)) - target.def);
          target.hp = Math.max(0, target.hp - dmg);
        }
      }
    }
    if (enemies.every((e) => e.hp <= 0)) return true;
    for (const c of party) { if (c.cd > 0) c.cd -= 1; if (c.buffT > 0) { c.buffT -= 1; if (c.buffT === 0) c.buffAtk = 0; } }
    if (scanState.exposed > 0) scanState.exposed -= 1;
    // 敵: 生存者がランダムな生存クルーへ攻撃(ガード中は0.65倍)
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const alive = party.filter((c) => c.hp > 0);
      if (alive.length === 0) return false;
      const tgt = pick(alive);
      const gt = gearTotals(tgt.gear);
      let dmg = Math.max(1, Math.round(e.atk * rnd(0.9, 1.1)) - gt.def);
      if (tgt.guard > 0) dmg = Math.max(1, Math.round(dmg * 0.65));
      tgt.hp = Math.max(0, tgt.hp - dmg);
    }
    for (const c of party) if (c.guard > 0) c.guard -= 1;
    if (party.every((c) => c.hp <= 0)) return false;
  }
}

function layerNodeCount(depth) {
  return layerOf(depth) === 10 ? 1 : 3; // boss層=1, それ以外=3(うち戦闘確定2+中間31%)
}
function simRun(partySize, levelBonusPct) {
  const party = makeParty(partySize, levelBonusPct);
  // 潜航開始時、無料の救命キットが必ず1つ渡される(startDive()のstartBag)。
  const items = { medkit: 1 };
  for (let depth = 1; depth <= 100; depth++) {
    const nodeCount = layerNodeCount(depth);
    const battleNodes = nodeCount === 1 ? 1 : (Math.random() < 0.31 ? 3 : 2); // 中間ノードが戦闘になる確率
    for (let bi = 0; bi < battleNodes; bi++) {
      const isBoss = nodeCount === 1;
      const enemies = isBoss ? [makeBoss(depth, partySize)] : encounterFor(depth, partySize);
      const won = runBattle(party, enemies, items);
      if (!won) return depth - 1 + (bi > 0 ? 0.5 : 0); // この深度の途中で全滅
      // 勝利後、全快はしない(次戦に傷を持ち越す=実際のゲームと同じ)。ドロップ処理。
      for (const _e of enemies) {
        if (isBoss) {
          const g = makeGear(depth, { rarity: "deep", luck: 1 });
          equip(pick(party).gear, g);
        } else {
          const r = Math.random();
          if (r < 0.42) { const id = rollItem(); if (id === "medkit" || id === "serum") items.medkit += 1; }
          else if (r < 0.66) equip(pick(party).gear, makeGear(depth, {}));
        }
      }
    }
  }
  return 100; // 完全踏破
}

function percentile(sorted, p) {
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * p));
  return sorted[idx];
}

function runScenario(label, partySize, levelBonusPct, trials) {
  const results = [];
  for (let i = 0; i < trials; i++) results.push(simRun(partySize, levelBonusPct));
  results.sort((a, b) => a - b);
  const clears = results.filter((d) => d >= 100).length;
  const mean = results.reduce((a, b) => a + b, 0) / results.length;
  console.log(`\n[${label}] party=${partySize} levelBonus=${Math.round(levelBonusPct * 100)}% (${trials}試行)`);
  console.log(`  平均到達深度: ${mean.toFixed(1)}  中央値: ${percentile(results, 0.5)}  クリア率: ${(clears / trials * 100).toFixed(1)}%`);
  console.log(`  25%tile: ${percentile(results, 0.25)}  75%tile: ${percentile(results, 0.75)}  90%tile: ${percentile(results, 0.9)}`);
  // 海域N到達率 = 海域Nの主を倒した(=海域N+1へ到達した、またはクリアした)割合
  const zoneReach = [1, 2, 3, 4].map((z) => {
    const pct = (results.filter((d) => d >= z * 10).length / trials * 100).toFixed(1);
    return `海域${z}クリア率:${pct}%`;
  });
  console.log(`  ${zoneReach.join(" / ")}`);
  const zoneHist = Array(10).fill(0);
  for (const d of results) zoneHist[Math.min(9, Math.floor((Math.min(d, 99.9)) / 10))]++;
  console.log("  海域(10層)ごとの到達者数(その海域で止まった人数):", zoneHist.map((n, i) => `Z${i + 1}:${n}`).join(" "));
  const fine = Array(21).fill(0);
  for (const d of results) fine[Math.min(20, Math.round(d))]++;
  console.log("  深度1〜20の内訳(その深度で全滅した人数):", fine.slice(1).map((n, i) => `${i + 1}:${n}`).join(" "));
  return { label, partySize, levelBonusPct, results, mean, clears, trials };
}

// 戦闘のテンポ(「敵1体を倒すのに何ターンかかるか」)を直接測る診断用。
// その深度の典型的な遭遇(encounterFor)を新品のパーティにぶつけ、最初の1体が
// 倒れるまでに掛かったラウンド数(クルー全員+敵全員が1回ずつ行動する単位)を集計する。
function diagnoseTTK(depth, partySize, levelBonusPct, trials) {
  const rounds = [];
  for (let i = 0; i < trials; i++) {
    const party = makeParty(partySize, levelBonusPct);
    const items = { medkit: 1 };
    const enemies = encounterFor(depth, partySize);
    const scanState = { exposed: 0 };
    let round = 0;
    let firstKillRound = null;
    while (round < 30) {
      round++;
      for (const c of party) {
        if (c.hp <= 0) continue;
        if (c.hp / c.maxHp < 0.25 && items.medkit > 0) {
          items.medkit -= 1;
          c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.45));
          continue;
        }
        const alive = enemies.filter((e) => e.hp > 0);
        if (alive.length === 0) break;
        const gt = gearTotals(c.gear);
        const atkBuffed = Math.round((c.baseAtk + gt.atk) * (1 + (c.buffAtk || 0)));
        const aff = rollAff() * (scanState.exposed > 0 ? 1.25 : 1);
        const canSkill = c.cd <= 0 && (c.type !== "medic" || party.some((x) => x.hp > 0 && x.hp < x.maxHp * 0.8));
        if (canSkill) { applySkillEffect(c, party, enemies, atkBuffed, aff, scanState); c.cd = c.cdBase + 1; }
        else {
          const target = alive.reduce((a, b) => (a.hp < b.hp ? a : b));
          const dmg = Math.max(1, Math.round(atkBuffed * aff * rnd(0.92, 1.08)) - target.def);
          target.hp = Math.max(0, target.hp - dmg);
        }
      }
      if (firstKillRound === null && enemies.some((e) => e.hp <= 0)) firstKillRound = round;
      if (enemies.every((e) => e.hp <= 0)) break;
      for (const c of party) { if (c.cd > 0) c.cd -= 1; if (c.buffT > 0) { c.buffT -= 1; if (c.buffT === 0) c.buffAtk = 0; } }
      if (scanState.exposed > 0) scanState.exposed -= 1;
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        const alive = party.filter((c) => c.hp > 0);
        if (alive.length === 0) break;
        const tgt = pick(alive);
        const gt = gearTotals(tgt.gear);
        let dmg = Math.max(1, Math.round(e.atk * rnd(0.9, 1.1)) - gt.def);
        if (tgt.guard > 0) dmg = Math.max(1, Math.round(dmg * 0.65));
        tgt.hp = Math.max(0, tgt.hp - dmg);
      }
      for (const c of party) if (c.guard > 0) c.guard -= 1;
      if (party.every((c) => c.hp <= 0)) break;
    }
    if (firstKillRound != null) rounds.push(firstKillRound);
  }
  rounds.sort((a, b) => a - b);
  const avg = rounds.length ? (rounds.reduce((a, b) => a + b, 0) / rounds.length) : NaN;
  const med = rounds.length ? rounds[Math.floor(rounds.length / 2)] : NaN;
  console.log(`[TTK診断] 深度${depth} party=${partySize} levelBonus=${Math.round(levelBonusPct * 100)}% `
    + `: 敵1体目を倒すまでの平均ラウンド数 ${avg.toFixed(1)}(中央値${med}、${rounds.length}/${trials}試行で撃破成功)`);
}

const t0 = performance.now();
console.log("=== 深海戦航 到達深度シミュレーション ===");
const TRIALS = 3000;
runScenario("新規プレイヤー想定(未投資)", 3, 0.00, TRIALS);
runScenario("中程度投資(強化Lv10相当)", 3, 0.30, TRIALS);
runScenario("最大投資(強化Lv20・編成3人)", 3, 0.60, TRIALS);
// 編成拡大スキルだけに残響片を使い、火力/HP系スキルには一切投資していない編成
// (「5人は揃えたが攻撃力は底上げしていない」プレイヤーを想定)。
runScenario("編成拡大のみ(火力/HP未投資・5人)", 5, 0.00, TRIALS);
runScenario("最大投資+編成拡大(5人)", 5, 0.60, TRIALS);
console.log("");
diagnoseTTK(25, 5, 0.00, 2000);
diagnoseTTK(25, 5, 0.30, 2000);
diagnoseTTK(25, 3, 0.00, 2000);
console.log(`\n(計算時間 ${((performance.now() - t0) / 1000).toFixed(1)}秒)`);
