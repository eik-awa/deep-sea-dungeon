// ============================================================
//  STILL DEPTHS — 深海探査ローグライク
//
//  ◆ 画像差し替えガイド
//  絵素材は ASSETS レジストリで一元管理しています。
//  各エントリの img にURLを入れるとアイコンの代わりに画像が出ます。
//    例: sweeper: { icon: Waves, img: "https://.../sweeper.png" }
// ============================================================

import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Waves, Crosshair, Zap, Flame, HeartPulse, Radar, Shield, AudioLines,
  Anchor, Gem, Cpu, Battery, Pill, Syringe, Bomb, Snowflake, Orbit,
  Fish, Shell, Bone, Rss,
  Sparkles, X, Package, Compass, Activity,
  Droplet, Moon, Aperture,
  Lock, Unlock, BookOpen, FlaskConical, Settings, Waypoints, PlayCircle,
  Repeat, ArrowLeftRight, Hammer,
} from "lucide-react";
import ICON_IMG from "./assets/icons/index.js";
import MESSAGES from "./messages.json";
import { OTHER_APPS, appStoreUrlOf } from "./otherApps.js";

/* ------------------------------------------------------------
   素材レジストリ
   icon = lucide フォールバック / img = 差し替え画像(assets/icons/)
------------------------------------------------------------ */
const ASSETS = {
  // クルー職種 8種
  sweeper:   { icon: Waves,      img: null },
  harpoon:   { icon: Crosshair,  img: null },
  cabler:    { icon: Zap,        img: null },
  thermal:   { icon: Flame,      img: null },
  medic:     { icon: HeartPulse, img: null },
  scanner:   { icon: Radar,      img: null },
  diver:     { icon: Shield,     img: null },
  resonator: { icon: AudioLines, img: null },
  // 装備・遺物
  suit:      { icon: Shield,     img: null },
  module:    { icon: Cpu,        img: null },
  weapon:    { icon: Crosshair,  img: null },
  relic:     { icon: Gem,        img: null },
  // 消耗品
  medkit:    { icon: Pill,       img: null },
  serum:     { icon: Syringe,    img: null },
  charge:    { icon: Battery,    img: null },
  torpedo:   { icon: Bomb,       img: null },
  coolant:   { icon: Snowflake,  img: null },
  core:      { icon: Orbit,      img: null },
  shard:     { icon: Sparkles,   img: null },
  specimen:  { icon: FlaskConical, img: null },
  echo:      { icon: Waypoints,  img: null },
  // 敵(通常敵は creatures/*.webp を import.meta.glob で動的登録。ここは異常個体のみ)
  anomaly:   { icon: Sparkles,   img: null },
  // 道中イベント(廃品回収/行商/関所/人魚)。画像未生成の間は lucide アイコンで代用。
  nodeScrap:   { icon: Package,  img: null },
  nodeShop:    { icon: Compass,  img: null },
  nodeGate:    { icon: Shield,   img: null },
  nodeMermaid: { icon: Sparkles, img: null },
  // 主(ボス)
  bossKraken:{ icon: Waves,      img: null },
  bossHulk:  { icon: Anchor,     img: null },
  bossVent:  { icon: Flame,      img: null },
  bossBloom: { icon: Droplet,    img: null },
  bossGlacier:{ icon: Snowflake, img: null },
  bossMagnet:{ icon: Zap,        img: null },
  bossLeviathan:{ icon: Bone,    img: null },
  bossSilence:{ icon: Moon,      img: null },
  bossStar:  { icon: Aperture,   img: null },
  bossReef:  { icon: Shell,      img: null },
};
// 生成済みアイコン画像を割り当てる(未生成のキーは lucide アイコンのまま)
for (const k of Object.keys(ASSETS)) if (ICON_IMG[k]) ASSETS[k].img = ICON_IMG[k];

// 装備の 海域帯 × レアリティ = 3×3×5 種のアイコン枠(suit/module/weapon)。
// 専用画像 icons/<slot>_<band>_<n>.webp があればそれを、無ければ slot 共通アイコンにフォールバック。
const GEAR_SLOT_ICON = { suit: Shield, module: Cpu, weapon: Crosshair };
for (const slot of ["suit", "module", "weapon"]) {
  for (const band of ["shallow", "mid", "deep"]) {
    for (let n = 1; n <= 5; n++) {
      const key = `${slot}_${band}_${n}`;
      ASSETS[key] = { icon: GEAR_SLOT_ICON[slot], img: ICON_IMG[key] || ASSETS[slot]?.img || null };
    }
  }
}

// クルー8職 × 海域帯(浅/中/深)= 24 種のアイコン枠。
// 専用画像 icons/<type>_<band>.webp があればそれを、無ければ職種の基本アイコンにフォールバック。
for (const type of ["sweeper", "harpoon", "cabler", "thermal", "medic", "scanner", "diver", "resonator"]) {
  for (const band of ["shallow", "mid", "deep"]) {
    const key = `${type}_${band}`;
    ASSETS[key] = { icon: ASSETS[type].icon, img: ICON_IMG[key] || ASSETS[type].img || null };
  }
}

// クリーチャー100体+レアモンスター10体の画像を ASSETS に登録。
// ステージ(海域)ごとにフォルダ分け(./assets/creatures/stage<N>/<slug>.webp)
const CREATURE_IMG = import.meta.glob("./assets/creatures/*/*.webp", { eager: true, import: "default" });
for (const [path, url] of Object.entries(CREATURE_IMG)) {
  const slug = path.split("/").pop().replace(".webp", "");
  ASSETS[slug] = { icon: Fish, img: url };
}
// 海域背景(src/assets/bg/zoneN.webp)
const ZONE_BG = import.meta.glob("./assets/bg/*.webp", { eager: true, import: "default" });
const zoneBgUrl = (zi) => ZONE_BG[`./assets/bg/zone${zi + 1}.webp`] || null;
// 海域以外の画面(装備・スキルツリー等)用の固定背景。src/assets/bg/<name>.webp を
// 置くだけで自動的に反映される(無ければ何も表示せず、紺色の地色のまま)。
const staticBgUrl = (name) => ZONE_BG[`./assets/bg/${name}.webp`] || null;
// 気泡演出(src/assets/bg/bubbleWhite/bubbleCyan/bubbleRose.webp があれば使う。無ければCSSだけの丸で代用)
// 白を出やすくして、シアン/ローズを差し色程度に散らす。大玉は白のみ(色付きは小粒だけ)。
const BUBBLE_WHITE = ZONE_BG["./assets/bg/bubbleWhite.webp"] || null;
const BUBBLE_IMGS = [
  { img: BUBBLE_WHITE, weight: 3 },
  { img: ZONE_BG["./assets/bg/bubbleCyan.webp"], weight: 1 },
  { img: ZONE_BG["./assets/bg/bubbleRose.webp"], weight: 1 },
].filter((b) => b.img);
function pickBubbleImg() {
  if (!BUBBLE_IMGS.length) return null;
  const total = BUBBLE_IMGS.reduce((a, b) => a + b.weight, 0);
  let r = Math.random() * total;
  for (const b of BUBBLE_IMGS) { if ((r -= b.weight) <= 0) return b.img; }
  return BUBBLE_IMGS[BUBBLE_IMGS.length - 1].img;
}

/* ------------------------------------------------------------
   レアリティ — 上位ほど厳しく絞る
   crewWeight: クルー勧誘時の重み(高レアほど極端に低い)
------------------------------------------------------------ */
const RARITIES = [
  { id: "std",   label: "☆",         short: "☆",         color: "#7f96a8", glow: "none",                          weight: 58,  crewWeight: 62,  mult: 1.00 },
  { id: "elite", label: "☆☆",       short: "☆☆",       color: "#4fd6e8", glow: "0 0 10px rgba(79,214,232,.30)",  weight: 26,  crewWeight: 25,  mult: 1.28 },
  { id: "rare",  label: "☆☆☆",     short: "☆☆☆",     color: "#7fa7ff", glow: "0 0 12px rgba(127,167,255,.42)", weight: 11,  crewWeight: 9.4, mult: 1.62 },
  { id: "deep",  label: "☆☆☆☆",   short: "☆☆☆☆",   color: "#c58cff", glow: "0 0 15px rgba(197,140,255,.52)", weight: 4.2, crewWeight: 3.0, mult: 2.10 },
  { id: "abyss", label: "☆☆☆☆☆", short: "☆☆☆☆☆", color: "#ffd27f", glow: "0 0 20px rgba(255,210,127,.62)", weight: 0.8, crewWeight: 0.6, mult: 2.85 },
];
const rarityOf = (id) => RARITIES.find((r) => r.id === id) || RARITIES[0];
const rarityIdx = (id) => RARITIES.findIndex((r) => r.id === id);

/* ------------------------------------------------------------
   ダメージ属性: 徹甲 / 熱量 / 電磁 / 音響 / 生体
------------------------------------------------------------ */
const DMG = { KIN: "徹甲", THR: "熱量", EM: "電磁", SON: "音響", BIO: "生体" };

/* ------------------------------------------------------------
   クルー職種 8種 — それぞれ通常攻撃と固有スキル
------------------------------------------------------------ */
// クルー職種のゲームバランス値(hp/atk/cd等)。表示名・紹介文・スキル名は src/messages.json で管理。
const CREW_TYPES_DATA = {
  harpoon:   { asset: "harpoon",   dmg: DMG.KIN, role: "単体火力", hp: 34, atk: 11, skill: { cd: 2 } },
  sweeper:   { asset: "sweeper",   dmg: DMG.SON, role: "全体攻撃", hp: 32, atk: 7,  skill: { cd: 2 } },
  cabler:    { asset: "cabler",    dmg: DMG.EM,  role: "連鎖",     hp: 30, atk: 9,  skill: { cd: 2 } },
  thermal:   { asset: "thermal",   dmg: DMG.THR, role: "継続",     hp: 31, atk: 10, skill: { cd: 3 } },
  medic:     { asset: "medic",     dmg: DMG.BIO, role: "回復",     hp: 29, atk: 6,  skill: { cd: 2 } },
  scanner:   { asset: "scanner",   dmg: DMG.EM,  role: "看破",     hp: 30, atk: 7,  skill: { cd: 2 } },
  diver:     { asset: "diver",     dmg: DMG.KIN, role: "防御",     hp: 44, atk: 8,  skill: { cd: 2 } },
  resonator: { asset: "resonator", dmg: DMG.BIO, role: "支援",     hp: 28, atk: 8,  skill: { cd: 3 } },
};
const CREW_TYPES = Object.fromEntries(Object.entries(CREW_TYPES_DATA).map(([id, t]) => {
  const m = MESSAGES.crewTypes[id];
  return [id, { ...t, label: m.label, desc: m.desc, skill: { ...t.skill, name: m.skillName, desc: m.skillDesc, tag: m.skillTag } }];
}));

// クルー名(レアリティ順に印象を変える)。文言は src/messages.json で管理。
const CREW_NAMES = MESSAGES.crewNames;

/* ------------------------------------------------------------
   装備(クルー1人に1つ) / 遺物(隊全体のパッシブ) / 消耗品
------------------------------------------------------------ */
// 装備部位のゲームバランス値(hp/atk/def)。表示名は src/messages.json で管理。
const GEAR_TYPES_DATA = {
  suit:   { hp: 9, atk: 0, def: 2 },
  module: { hp: 3, atk: 4, def: 0 },
  // 攻撃力特化の専用枠。suit/module とは別枠(c.weapon)で、両方同時に装備できる。
  weapon: { hp: 0, atk: 6, def: 0 },
};
// suit/module は同じ1枠(c.gear)を取り合うが、weapon は独立した2つめの枠(c.weapon)。
const GEAR_SLOT_FIELD = { suit: "gear", module: "gear", weapon: "weapon" };
const GEAR_TYPES = Object.fromEntries(Object.entries(GEAR_TYPES_DATA).map(([id, t]) =>
  [id, { ...t, label: MESSAGES.gear.types[id].label, asset: id }]));
// 海域帯(浅層 Z1-3 / 中層 Z4-7 / 深層 Z8-10)× レアリティ5段 で見た目と名前が変わる
const GEAR_BANDS = ["shallow", "mid", "deep"];
const gearBandOf = (depth) => (depth <= 30 ? "shallow" : depth <= 70 ? "mid" : "deep");
const GEAR_BAND_MUL = { shallow: 1.0, mid: 1.55, deep: 2.25 };
const GEAR_NAMES = MESSAGES.gear.names;

// 遺物: 隊全体に効くパッシブ。持てる数は限られる
// 遺物のゲームバランス値(rarity)。名前・説明は src/messages.json で管理。
const RELICS_DATA = [
  { id: "sonarLens",  rarity: "rare" },
  { id: "ballast",    rarity: "elite" },
  { id: "coilHeart",  rarity: "deep" },
  { id: "tideGlass",  rarity: "elite" },
  { id: "blackBox",   rarity: "rare" },
  { id: "pressureFin",rarity: "std" },
  { id: "echoDrive",  rarity: "deep" },
  { id: "starCore",   rarity: "abyss" },
  { id: "gillFilter", rarity: "std" },
  { id: "driftAnchor",  rarity: "elite" },
  { id: "pressureCell", rarity: "rare"  },
  { id: "deepMemory",   rarity: "std"   },
  { id: "toxinFin",     rarity: "rare"  },
  { id: "crewNet",      rarity: "rare"  },
  { id: "temperedHull", rarity: "deep"  },
];
// 遺物の解禁海域(0-indexed。0=海域1)。ゲームバランスを大きく揺らす遺物ほど深い海域
// でしか出ないようにし、浅い海域の難易度が「遺物ガチャ」次第で乱高下しないようにする。
// 例: echoDrive(スキル再使用待ち-1)は連発できる技と組み合わさるだけで難易度が大きく
// 変わるため、終盤の海域7以降まで出現しない。未指定(0)は海域1から通常通り出現する。
const RELIC_MIN_ZONE = {
  // 強力(終盤・海域7以降): スキル連発・被弾上限・戦闘不能からの復帰・毎戦スキル即応 —
  // 単体で戦い方そのものを変えてしまう遺物
  echoDrive: 6, pressureCell: 6, blackBox: 6, temperedHull: 6,
  // 中程度(中盤・海域4以降): 恒常的な火力/生存の底上げ
  coilHeart: 3, starCore: 3, crewNet: 3,
};
const RELICS = RELICS_DATA.map((r) => ({ ...r, ...MESSAGES.relics[r.id] }));
// 焼き入れ殻: 1撃で受けるダメージの上限(対象クルーの最大HPに対する割合)
const TEMPERED_HULL_CAP = 0.8;
// 電纜技師「連鎖放電」で通常の敵を麻痺させるターン数(ボスは1ターン固定)。2026-11-22 に2→1。
// 2ターンだと3ターンごとに使うだけで一番強い敵がおよそ3ターン中2ターン動けず、道具監査
// (scripts/sim-meta-progression.mjs --items)では電纜技師1人の勧誘で全海域+1.5〜1.9階層と、
// ほかの職種・遺物より突出していた。1ターンで+0.1〜0.6階層(ほかと同じ範囲)になった。
const CABLER_PARALYZE_TURNS = 1;
// 乗員通信網: 戦闘不能が出るたびの攻撃力上昇の上限(合計)
const CREW_NET_CAP = 0.6;
// 遺物: id ごとの個別画像(./assets/relics/<relicId>.webp)があればそれを、
// 無ければ共通の Gem アイコン/画像にフォールバックする(creatures と同じ考え方)。
// 先に全 id を共通アイコンで登録しておくことで、専用画像が無い間も Icon が
// Package(汎用箱アイコン)へ落ちずに済む。
for (const r of RELICS_DATA) ASSETS[r.id] = { icon: Gem, img: ASSETS.relic.img };
const RELIC_IMG = import.meta.glob("./assets/relics/*.webp", { eager: true, import: "default" });
for (const [path, url] of Object.entries(RELIC_IMG)) {
  const slug = path.split("/").pop().replace(".webp", "");
  if (ASSETS[slug]) ASSETS[slug].img = url;
}

// 消耗品のゲームバランス値(kind/power等)。表示名・説明は src/messages.json で管理。
const CONSUMABLES_DATA = {
  medkit:   { asset: "medkit",  kind: "heal",   power: 0.45 },
  serum:    { asset: "serum",   kind: "healAll", power: 0.30 },
  charge:   { asset: "charge",  kind: "cd" },
  torpedo:  { asset: "torpedo", kind: "bomb" },
  coolant:  { asset: "coolant", kind: "guard" },
  // 異常個体からのみ落ちるレアアイテム。継承枠(全滅時に持ち帰れる装備・消耗品の数)を
  // 永続的に+1する唯一の手段(ボス撃破では増やさない方針にしたため、この枠の伸びは
  // 完全にこのアイテムの入手数に委ねる)。
  core:     { asset: "core",    kind: "carrySlot" },
  shard:    { asset: "shard",   kind: "shards", shardValue: 1 },
  echo:     { asset: "echo",    kind: "shards", shardValue: 1 },
  specimen: { asset: "specimen", kind: "specimen" },
};
const CONSUMABLES = Object.fromEntries(Object.entries(CONSUMABLES_DATA).map(([id, c]) =>
  [id, { ...c, ...MESSAGES.consumables[id] }]));
// 異層コアで増やせる持出枠(meta.carrySlots)の上限。2026-11-21 まで上限が無く、メタ進行込みの
// シミュレーションではクリア時点で中央値154枠に達し、倉庫(50)を毎回丸ごと持ち出せる=
// 持出枠という制約そのものが消えていた。基礎1+コア4=5で頭打ちにし(スキル「回収の余裕」の
// +8と合わせて最大13)、上限後のコアは鍛冶の強化素材に変換して、拾う価値(と2倍物資広告の
// 価値)を残す。残響片(スキルツリー通貨)に変換する案はシミュレーションで進行が大きく早まり
// (異常個体は7%の戦闘で出るため、残響片の主な入手源になってしまう)、採用しなかった。
// 既に上限を超えている既存セーブの値は減らさない(遡って取り上げない)。
const CARRY_SLOT_MAX = 5;
// 異常個体を捕獲した時に落とす記憶結晶(残響片1個ぶん)の数。スキル解放の通貨はなるべく渋くする方針
// (2026-11-21 指示)なので、以前の「捕獲時に残響片+1」と同じ量のまま、広告で増やせる形にだけ変えた。
const ANOMALY_SHARD_DROPS = 1;
// 通常戦闘(ボス・異常個体を除く)の勝利時に記憶結晶が1つ混ざる確率
const BATTLE_SHARD_CHANCE = 0.03;
const CORE_OVERFLOW_MATERIAL = 3;
function applyCores(m, count = 1) {
  let carrySlots = m.carrySlots || 1, forgeMaterial = m.forgeMaterial || 0, slotGain = 0, materialGain = 0;
  for (let i = 0; i < count; i++) {
    if (carrySlots < CARRY_SLOT_MAX) { carrySlots += 1; slotGain += 1; }
    else { forgeMaterial += CORE_OVERFLOW_MATERIAL; materialGain += CORE_OVERFLOW_MATERIAL; }
  }
  return { meta: { ...m, carrySlots, forgeMaterial }, slotGain, materialGain };
}
const coreLogText = (name, m) => ((m?.carrySlots || 1) < CARRY_SLOT_MAX
  ? `${name}を回収した。持出枠が永続的に+1された。`
  : `${name}を回収した。持出枠は上限(${CARRY_SLOT_MAX})のため、強化素材+${CORE_OVERFLOW_MATERIAL}に変換した。`);
// 固定ダメージの全体攻撃(小型魚雷等、kind:"bomb")の威力。敵全体に一律・確定でこの数値を
// 与える(命中判定・弱点補正なし)。以前は 22+depth*2 と控えめで、ターン+アイテムを
// 消費する割に見劣りし使い所が少なかったため、底上げした。深度による伸びも大きくして
// 深い海域でも選択肢になるようにしてある。
// 魚雷は固定ダメージのため、人数で敵のHPが増えると相対的に弱くなっていた(レビュー: 「3人なら
// 魚雷2発で倒せた主が、人数を増やすと10発でも倒せない」)。敵のHPと同じ倍率をかけて、
// 人数に関係なく敵の最大HPに対する割合をそろえる。
const bombPower = (depth, crewSize) => Math.round((40 + depth * 4) * enemyScale(crewSize));
// 行商(ショップ)の品揃え。鉄屑(この潜航限定の資源)で交換する。
const SHOP_STOCK = [
  { id: "medkit", price: 3 }, { id: "serum", price: 5 }, { id: "charge", price: 4 },
  { id: "coolant", price: 4 }, { id: "torpedo", price: 4 },
];

/* ------------------------------------------------------------
   敵図鑑 — 海域ごとに傾向が変わる
   weak(1.6倍) / resist(0.5倍)
------------------------------------------------------------ */
const _K = DMG.KIN, _T = DMG.THR, _E = DMG.EM, _S = DMG.SON, _B = DMG.BIO;
// 海域ごと10体。位置(n=0..9)で強さのティアが決まる。上位ほど禍々しく狂気度も上がる。
// [slug, 和名, 弱[], 耐[], メモ, opts?{p,b,dr,st,def,hp,atk,mad}]
const ZONE_CREATURES = [
  [ // Z1 薄明層 — まだ普通の深海魚
    // 2026-11-22: 弱点が熱量に偏っていた(10体中5体＋主が熱量弱点、徹甲は4体＋主が耐性)ため、
    // 熱核技師がいると海域1だけ極端に楽だった。櫛水母を生体、白皙エビを音響、主を電磁・音響にして
    // 弱点を徹甲3・熱量3・電磁3・音響3・生体1にならした。
    ["lanternfish","提灯魚",[_K],[_B],"額の擬似餌で小魚を釣る、ごく普通の待ち伏せ型。"],
    ["hatchetfish","斧頭魚",[_T],[],"銀の薄い体、真上を向いた望遠鏡の目。"],
    ["viperfish","毒牙魚",[_K,_E],[],"閉じない牙で獲物を口の外から貫く。"],
    ["driftjelly","浮遊クラゲ",[_T,_E],[_K],"発光細胞を並べ水流に漂う。触れると刺胞が弾ける。"],
    ["glassSquid","硝子烏賊",[_S],[_K],"透明な体、内臓だけが宙に浮いて見える。"],
    ["combJelly","櫛水母",[_B],[_S],"8列の繊毛が虹色に走る。"],
    ["krillSwarm","微生物群",[_S,_T],[_K],"単体は無害。危機に一つの塊として振る舞う。"],
    ["bristlemouth","剛毛口",[_K],[],"海で最も数の多い脊椎動物。口に発光点の列。"],
    ["paleShrimp","白皙エビ",[_S],[_B],"色素を失った甲殻。光を嫌う。"],
    ["siphonChain","管水母鎖",[_E],[_K],"数百個体が一本の鎖を成す群体。端が見えない。",{mad:1}],
  ],
  [ // Z2 珊瑚礁址 — 数体は「様子がおかしい」
    ["armoredCrab","装甲甲殻",[_K],[_S,_B],"岩と見分けがつかない。鋏が耐圧殻をへこます。",{def:6}],
    ["stonePolyp","石化ポリプ",[_S],[_B],"固着し石灰の棘で守る。倒すと毒胞子を撒く。",{p:1}],
    ["coralWraith","珊瑚の亡霊",[_K,_T],[],"死んだ珊瑚の骨格が人型に伸び上がる。",{mad:1}],
    ["urchinCrown","棘冠",[_T],[_K],"直径2mの棘の王冠。中心に一つの目。",{mad:1}],
    ["moray","縄うつぼ",[_E],[],"岩穴から二重顎を伸ばす。"],
    ["clamMaw","貝口",[_K],[_S],"人を丸呑みできる二枚貝。真珠層が眼球のよう。",{mad:1}],
    ["reefLantern","礁の提灯",[_T],[_E],"提灯魚に似るが擬似餌が小さな手の形。",{mad:1}],
    ["brittleNest","蛇尾の巣",[_S],[_K],"無数のクモヒトデが絡み合い一体で這う。",{mad:1}],
    ["spongeChoir","海綿の合唱",[_E],[_B],"濾過口から低い和音を発し、獲物を眠らせる。",{st:1,mad:2}],
    ["anemoneVeil","磯巾着の帳",[_T],[_S],"触手のカーテンの奥に溶けかけた人影。",{p:1,mad:2}],
  ],
  [ // Z3 沈船墓場 — 腐敗・機械・死者
    ["hollowSuit","漂流者",[_S,_B],[_K,_T],"空の与圧服。顔のあった所に静電の靄。",{mad:1}],
    ["hulkCore","船骸の核",[_E],[_B],"腐食した機関に何かが宿り、関節から放電する。",{st:1,mad:1}],
    ["rustChoir","錆の合唱団",[_S],[_E],"沈んだ乗員の声が金属を軋ませて鳴る。",{mad:2}],
    ["barnacleHost","藤壺の宿主",[_K],[_S],"一人分の骨格に藤壺と管虫が密生。まだ歩く。",{mad:2}],
    ["drownLantern","溺者の灯",[_T],[_K],"錆びたランタンを掲げて泳ぐ。炎は水中で燃える。",{b:1,mad:1}],
    ["cargoSwarm","船倉の群れ",[_E,_T],[],"積荷に湧いた等脚類の大群。金属を食う。",{mad:1}],
    ["anchorWraith","錨の亡霊",[_B],[_K],"巨大な錨を引きずる影。鎖は海底まで続く。",{mad:2}],
    ["propGhast","螺旋の亡者",[_S],[_T],"スクリューが逆回転しながら近づいてくる。",{mad:2}],
    ["logbookThing","航海日誌の主",[_E],[_B],"濡れた紙束が魚の形をとる。読むと正気を失う。",{mad:3}],
    ["brineDoll","塩の人形",[_K],[_S],"溺死体が塩の結晶に覆われ、人形のように動く。",{mad:2}],
  ],
  [ // Z4 熱水噴出帯 — 化学合成の異形
    ["ventHeart","噴出孔生物",[_K],[_T],"硫化物を漉し取る。体表は常に高温。",{mad:1}],
    ["scorchMoth","焼灼虫",[_E],[_T],"熱泥で羽化。翅の粉が触れたものを発火させる。",{b:1,mad:1}],
    ["sulfurGrazer","硫黄の食み手",[_E],[_T],"白い菌糸を刈る芋虫。血が黄色い。",{p:1,mad:1}],
    ["blackSmoker","黒煙柱の子",[_K],[_T],"煙突そのものが立ち上がり歩き出す。",{mad:2}],
    ["tubewormKing","管虫の王",[_K,_S],[_T],"2mの管から真紅の羽冠。心臓が体外にある。",{mad:2}],
    ["magmaJelly","熔岩水母",[_K],[_T,_E],"傘の中で液状の岩が脈打つ。",{b:1,mad:2}],
    ["thermophage","熱喰らい",[_E],[_T],"熱を吸って冷たくなる。触れた水が凍る。",{mad:2}],
    ["brimstoneCrab","硫火蟹",[_S],[_T],"甲羅の割れ目から炎。挟むと相手が燃える。",{b:1,mad:2}],
    ["ashChoir","灰の合唱",[_E],[_T],"舞い上がる火山灰が人の顔を次々に形作る。",{mad:3}],
    ["ventLarva","孔の幼体",[_K],[_T],"まだ小さい噴出孔の心臓。成長場所を探して這う。",{mad:1}],
  ],
  [ // Z5 発光生物圏 — 光による狂気
    ["luminMatrix","発光母体",[_T],[_E,_B],"光で獲物を惑わせ体液を吸う。倒すと分裂を試みる。",{dr:1,mad:2}],
    ["sirenLure","誘引体",[_S],[_B],"音のパターンで他個体を操る。単体では脆い。",{mad:2}],
    ["eyeBloom","眼の花畑",[_T],[_E],"光る花の一つ一つが瞬きする眼。",{mad:3}],
    ["phosphorSaint","燐光の聖者",[_S],[_B],"光輪を持つ人型。近づくと自分の名前で呼ばれる。",{mad:3}],
    ["glowGospel","光の福音",[_T],[_E],"明滅が言葉で、読むと従いたくなる。",{mad:3}],
    ["jellyChandelier","水母の枝燭",[_K],[_E],"天井から吊り下がる巨大な群体。無数の光の粒。",{mad:2}],
    ["deepFirefly","深海蛍",[_E],[],"誘蛾灯のように潜航者を惹きつける小群。",{mad:2}],
    ["mirrorFish","鏡面魚",[_K],[_S],"体表に自分の光を映す。群れると方向感覚を奪う。",{mad:2}],
    ["haloLeech","光輪蛭",[_T],[_B],"光を吸って肥大。吸われると視界が暗くなる。",{dr:1,mad:2}],
    ["radiantChild","眩き落とし子",[_S,_B],[_T],"幼い人型。全身が眩しく、正視できない。",{mad:3}],
  ],
  [ // Z6 氷結海淵 — 凍結保存された古い恐怖
    ["iceShellBeast","氷殻生物",[_T],[_K,_S],"氷の殻を何層もまとう。一撃が重い。",{def:7,mad:1}],
    ["frostWisp","凍気の影",[_T,_E],[_K],"殻を持たず、冷気そのものが形をとる。",{mad:2}],
    ["glacierCorpse","氷漬けの先客",[_T],[_K],"何百年も前の潜航者。氷の中で目を開ける。",{mad:3}],
    ["rimeCrawler","霜の這うもの",[_T],[_S],"触れた所から凍らせながら這う多足。",{st:1,mad:2}],
    ["hushWhale","静寂鯨の仔",[_E],[_K],"氷の下で歌う。聞くと体温が下がっていく。",{dr:1,mad:3}],
    ["shatterPolyp","砕けるポリプ",[_T],[_K],"倒すと氷の破片を撒く。破片も集まって動く。",{mad:2}],
    ["frozenChoir","凍てついた合唱",[_T],[_S],"氷柱の一本一本が人の顔で、口が動く。",{mad:3}],
    ["permafrostHand","永久凍土の手",[_T],[_K,_B],"海底から突き出た巨大な手。指が一本ずつ動く。",{def:5,mad:3}],
    ["blizzardEye","吹雪の眼",[_T],[_E],"渦を巻く氷晶の中心に、閉じない一つの目。",{mad:3}],
    ["cryoSpawn","氷結の落とし子",[_T,_S],[_K],"氷から生まれたばかり。まだ何になるか決まっていない。",{mad:2}],
  ],
  [ // Z7 磁気異常帯 — 幾何学と方向感覚の崩壊
    ["magnetite","磁鉄塊",[_S],[_E,_K],"磁鉄を取り込んで成長。周囲の金属を引き寄せる。",{def:6,mad:1}],
    ["pulseNode","脈動節",[_K],[_E],"一定間隔で強い電磁パルス。機器が誤作動する。",{st:1,mad:2}],
    ["compassWraith","羅針の亡霊",[_S],[_E],"常に北を指す腕。その先には何もない。",{mad:3}],
    ["polarityTwin","極性の双子",[_K],[_E],"二体で一体。片方を殴るともう片方が痛がる。",{mad:3}],
    ["ironChoir","鉄の聖歌隊",[_S],[_E,_K],"砂鉄が人型に立ち上がり磁場で低く唸る。",{mad:3}],
    ["lodestoneSaint","磁石の聖人",[_S],[_E],"全ての金属が彼を向く。近づくと装備が剥がれる。",{mad:3}],
    ["fluxSerpent","磁束の蛇",[_K],[_E],"磁力線に沿って泳ぐ。触れると自分の位置を見失う。",{mad:3}],
    ["reverseFish","反転魚",[_S],[_E],"鏡像。攻撃すると自分が受ける錯覚に陥る。",{mad:3}],
    ["hollowNorth","虚ろな北",[_K,_B],[_E],"方角そのものが結晶化した存在。帰り道を忘れる。",{mad:3}],
    ["magnetSpawn","磁気の落とし子",[_S],[_E],"鉄屑が集合しただけの子。まだ形が定まらない。",{mad:2}],
  ],
  [ // Z8 巨骸の谷 — 骨。神の死骸
    ["ossuaryLord","骨層の主",[_T,_S],[_K],"無数の骨が一個体としてまとまり谷を這う。",{def:5,mad:2}],
    ["marrowEater","髄喰い",[_E],[_B],"死骸の髄を食べて増える。倒した敵から湧く。",{dr:1,mad:2}],
    ["ribCathedral","肋骨の聖堂",[_S],[_K],"巨大な肋骨が建物のように立ち、中で何かが息をする。",{def:5,mad:3}],
    ["skullTide","髑髏の潮",[_T],[_K],"頭蓋骨だけの大群が波のように押し寄せる。",{mad:3}],
    ["boneChoir","骨の聖歌隊",[_T,_S],[_K],"顎骨だけが宙に浮き、噛み合わせで讃美歌を刻む。",{mad:3}],
    ["godRemnant","神の残骸",[_B],[_K,_T],"種の分からない巨大生物の一部。まだ体温がある。",{def:4,hp:1.9,mad:3}],
    ["calciteWidow","方解石の寡婦",[_S],[_K],"骨で編んだドレスの人型。喪服のように黒い。",{mad:3}],
    ["gnawSwarm","齧りの群れ",[_E,_T],[],"骨を削る小型種。装備を齧って弱らせる。",{mad:2}],
    ["hollowIdol","虚ろな偶像",[_T],[_B],"骨を積んだ祭壇。祈られると力を増す。",{mad:3}],
    ["valeSpawn","谷の落とし子",[_T,_S],[_K],"骨の隙間から這い出たばかり。谷そのものの子。",{mad:2}],
  ],
  [ // Z9 無音海溝 — 音の消えた観測者
    ["silentOne","無音の個体",[_B],[_S,_E],"音を発さず水の張力で位置がわかる。攻撃は速く正確。",{atk:1.5,mad:2}],
    ["voidFish","空隙魚",[_K],[_T],"体内に空隙を保つ。近づくと圧が抜ける音がする。",{mad:2}],
    ["theWatching","見ているもの",[_B],[_S,_E],"観測されると振る舞いが変わる。見ない間に近づく。",{mad:3}],
    ["muteChoir","沈黙の聖歌隊",[_B],[_S],"口を開けて讃美するが音は一切しない。耳鳴りだけ残る。",{mad:3}],
    ["angleThing","角度のもの",[_T],[_S,_K],"体の角度が合わない。見ていると首が痛くなる。",{mad:3}],
    ["pressureSaint","水圧の聖者",[_B],[_S],"周囲の圧を操る人型。近づくと耐圧殻が軋む。",{mad:3}],
    ["namelessGuest","名の無い客",[_B],[_S,_E],"ずっと隊にいた気がする四人目。数えると消える。",{mad:3}],
    ["hollowChord","虚ろな和音",[_T],[_S],"聞こえない音の塊。当たると数ターン指示が通らなくなる。",{st:1,mad:3}],
    ["trenchMother","海溝の母",[_B],[_S,_K],"溝そのものが胎で silentOne を産み続ける。",{def:4,hp:1.8,mad:3}],
    ["quietSpawn","静寂の落とし子",[_B],[_S],"音を吸って育つ。周りが静かになるほど強くなる。",{mad:2}],
  ],
  [ // Z10 星海境界 — 海が宇宙になる
    ["starSpawn","星の落とし子",[_B],[_K,_T],"海底にあるはずのない鉱物組成。星の残骸が芽吹いた。",{mad:3}],
    ["nebulite","星雲体",[_S],[_E],"雲状の体。触れたもののエネルギーを吸って光る。",{dr:1,mad:3}],
    ["voidWarden","境界の番人",[_T],[_B,_K],"内と外を行き来する。観測されると動きが変わる。",{mad:3}],
    ["theOpening","開きゆくもの",[_S,_B],[_K,_T],"空間に開いた瞳孔。向こう側に星がある。",{mad:3}],
    ["constellationBeast","星座の獣",[_T],[_K],"光点を線で結ぶと獣の形。見上げるたび形が違う。",{mad:3}],
    ["cosmicChoir","天の聖歌隊",[_S],[_E,_B],"銀河の回転が讃美歌。聞くと自分が小さすぎて笑い出す。",{mad:3}],
    ["theGeometer","幾何学する者",[_B],[_K,_T,_E],"不可能な立体。隊のスキルが一つ無かったことになる。",{mad:3}],
    ["drownedGod","沈んだ神",[_S,_B],[_K,_T],"深度10000mで眠る巨躯。目を開けると潜航が終わる。",{def:4,hp:2.1,mad:3}],
    ["observerChild","観測者の落とし子",[_T],[_B,_K],"幼い形の番人。こちらを記録しようとする。",{mad:3}],
    ["theReturn","還るもの",[_K,_T,_E,_S,_B],[_K,_T,_E,_S,_B],"全属性が弱点かつ全属性を半減。潜航隊の誰かの顔をしている。",{mad:3}],
  ],
];

const HP_TIER  = [0.80, 0.90, 1.00, 1.05, 1.12, 1.18, 1.25, 1.38, 1.52, 1.65];
const ATK_TIER = [0.90, 1.00, 1.02, 1.10, 1.15, 1.20, 1.26, 1.32, 1.38, 1.45];
const DEF_TIER = [0, 0, 1, 1, 2, 2, 3, 3, 4, 4];

const ENEMY_BOOK = {};
const ENEMY_LORE = {};
ZONE_CREATURES.forEach((zone, zi) => {
  zone.forEach(([slug, name, weak, resist, note, o = {}], n) => {
    ENEMY_BOOK[slug] = {
      name, asset: slug,
      hpK: o.hp ?? HP_TIER[n],
      atkK: o.atk ?? ATK_TIER[n],
      def: (o.def ?? DEF_TIER[n]) + Math.floor(zi / 3),
      weak, resist,
      poison: !!o.p, burn: !!o.b, drain: !!o.dr, stun: !!o.st,
      mad: o.mad ?? 0, zone: zi,
    };
    const lows = weak.map((w) => Object.keys(DMG).find((k) => DMG[k] === w));
    ENEMY_LORE[slug] = {
      note,
      deep: `弱点 ${weak.join("・") || "なし"} / 耐性 ${resist.join("・") || "なし"}。標本の解析で行動傾向が明らかになった。`,
      chain: n >= 7 ? [] : [zone[9][0]], // 下位個体は海域の「落とし子/主」に連なる
    };
  });
});

// 異常個体(レアエンカウント、7%・3ターンで逃げる) — 海域ごとに専用の1体。文言は src/messages.json で管理。
const ANOMALIES = MESSAGES.anomalies.list;
const ANOMALY_WEAK = [DMG.KIN, DMG.THR, DMG.EM, DMG.SON, DMG.BIO];
// 各海域専用の異常個体アイコン枠。creatures/<asset>.webp(上の glob)で既に登録済みなら
// それを優先し、無ければ汎用の異常個体アイコン(Sparkles / anomaly.webp)にフォールバックする。
for (const a of ANOMALIES) {
  if (ASSETS[a.asset]) continue; // creatures/*.webp から既に登録済み
  ASSETS[a.asset] = { icon: ASSETS.anomaly.icon, img: ASSETS.anomaly.img || null };
}

const SPECIMEN_UNLOCK = 3;
// ボスのロア文(図鑑詳細)。文言は src/messages.json で管理。
const BOSS_LORE = MESSAGES.bossLore;

/* ------------------------------------------------------------
   海域定義 — 10海域 × 各10階層 = 深度100
   降りるほど海が宇宙に近づいていく
------------------------------------------------------------ */
const ZONES = [
  {
    name: "薄明層", en: "TWILIGHT", depth: "-200m",
    enemies: ["lanternfish","hatchetfish","viperfish","driftjelly","glassSquid","combJelly","krillSwarm","bristlemouth","paleShrimp","siphonChain"],
    terrain: "kelp",
    bg: { top: [16, 40, 58], mid: [8, 26, 42], deep: [3, 10, 20], accent: "79,214,232", light: 0.55 },
    motes: { color: [150, 220, 235], mode: "rise", density: 26 },
    boss: { id: "bossKraken", name: "薄明の触手体", asset: "bossKraken", weak: [DMG.EM, DMG.SON], resist: [DMG.KIN], summons: ["driftjelly","krillSwarm"], chargeLine: "触手が水を巻き込んでいく……", bigLine: "渦潮の締め上げ!!", summonLine: "水中に群れが呼び寄せられた!" },
  },
  {
    name: "珊瑚礁址", en: "REEF RUINS", depth: "-600m",
    enemies: ["armoredCrab","stonePolyp","coralWraith","urchinCrown","moray","clamMaw","reefLantern","brittleNest","spongeChoir","anemoneVeil"],
    terrain: "coral",
    bg: { top: [14, 44, 50], mid: [7, 27, 34], deep: [2, 9, 16], accent: "94,224,196", light: 0.45 },
    motes: { color: [140, 235, 210], mode: "drift", density: 30 },
    boss: { id: "bossReef", name: "礁址の甲殻王", asset: "bossReef", weak: [DMG.KIN], resist: [DMG.SON, DMG.BIO], summons: ["armoredCrab","stonePolyp"], chargeLine: "巨大な鋏が硬く閉じられる……", bigLine: "断裂の鋏撃!!", summonLine: "岩陰から甲殻が這い出した!" },
  },
  {
    name: "沈船墓場", en: "WRECK FIELD", depth: "-1200m",
    enemies: ["hollowSuit","hulkCore","rustChoir","barnacleHost","drownLantern","cargoSwarm","anchorWraith","propGhast","logbookThing","brineDoll"],
    terrain: "wreck",
    bg: { top: [20, 34, 44], mid: [10, 19, 28], deep: [3, 7, 12], accent: "138,160,180", light: 0.32 },
    motes: { color: [170, 190, 205], mode: "drift", density: 20 },
    boss: { id: "bossHulk", name: "沈没船の意志", asset: "bossHulk", weak: [DMG.EM], resist: [DMG.BIO], summons: ["hollowSuit","hulkCore"], chargeLine: "船体が軋みながら傾いていく……", bigLine: "崩落の船首撃!!", summonLine: "船倉から漂流者が溢れ出す!" },
  },
  {
    name: "熱水噴出帯", en: "HYDROTHERMAL", depth: "-2000m",
    enemies: ["ventHeart","scorchMoth","sulfurGrazer","blackSmoker","tubewormKing","magmaJelly","thermophage","brimstoneCrab","ashChoir","ventLarva"],
    terrain: "vents",
    bg: { top: [46, 22, 18], mid: [26, 11, 12], deep: [8, 3, 5], accent: "255,138,92", light: 0.42 },
    motes: { color: [255, 160, 90], mode: "rise", density: 38 },
    boss: { id: "bossVent", name: "噴出孔の心臓", asset: "bossVent", weak: [DMG.KIN], resist: [DMG.THR], burn: true, summons: ["scorchMoth","ventLarva"], chargeLine: "熱水が限界まで圧縮されていく……", bigLine: "灼熱の噴出!!", summonLine: "熱泥から焼灼虫が湧いた!" },
  },
  {
    name: "発光生物圏", en: "BIOLUMEN", depth: "-3000m",
    enemies: ["luminMatrix","sirenLure","eyeBloom","phosphorSaint","glowGospel","jellyChandelier","deepFirefly","mirrorFish","haloLeech","radiantChild"],
    terrain: "bloom",
    bg: { top: [34, 16, 52], mid: [18, 8, 32], deep: [5, 2, 12], accent: "197,140,255", light: 0.40 },
    motes: { color: [220, 160, 255], mode: "float", density: 40 },
    boss: { id: "bossBloom", name: "発光の母体", asset: "bossBloom", weak: [DMG.THR], resist: [DMG.EM, DMG.BIO], drain: true, summons: ["luminMatrix","sirenLure"], chargeLine: "母体が光を溜め込んでいく……", bigLine: "眩耀の放射!!", summonLine: "光の群体が分裂した!" },
  },
  {
    name: "氷結海淵", en: "GLACIAL", depth: "-4200m",
    enemies: ["iceShellBeast","frostWisp","glacierCorpse","rimeCrawler","hushWhale","shatterPolyp","frozenChoir","permafrostHand","blizzardEye","cryoSpawn"],
    terrain: "ice",
    bg: { top: [24, 42, 60], mid: [12, 24, 40], deep: [3, 8, 16], accent: "170,220,255", light: 0.48 },
    motes: { color: [225, 240, 255], mode: "fall", density: 42 },
    boss: { id: "bossGlacier", name: "氷結の巨殻", asset: "bossGlacier", weak: [DMG.THR], resist: [DMG.KIN, DMG.SON], summons: ["iceShellBeast","frostWisp"], chargeLine: "巨殻の表面に霜が走る……", bigLine: "絶対零度の圧壊!!", summonLine: "氷が割れ、眷属が現れた!" },
  },
  {
    name: "磁気異常帯", en: "MAGNETIC", depth: "-5600m",
    enemies: ["magnetite","pulseNode","compassWraith","polarityTwin","ironChoir","lodestoneSaint","fluxSerpent","reverseFish","hollowNorth","magnetSpawn"],
    terrain: "magnet",
    bg: { top: [22, 24, 54], mid: [11, 12, 32], deep: [3, 4, 12], accent: "127,167,255", light: 0.38, flicker: true },
    motes: { color: [160, 190, 255], mode: "float", density: 30, fast: true },
    boss: { id: "bossMagnet", name: "磁気の中枢", asset: "bossMagnet", weak: [DMG.SON], resist: [DMG.EM, DMG.KIN], stun: true, summons: ["pulseNode","magnetite"], chargeLine: "磁場が渦を巻いて収束する……", bigLine: "磁極反転衝!!", summonLine: "鉄塊が引き寄せられ集合した!" },
  },
  {
    name: "巨骸の谷", en: "OSSUARY", depth: "-7000m",
    enemies: ["ossuaryLord","marrowEater","ribCathedral","skullTide","boneChoir","godRemnant","calciteWidow","gnawSwarm","hollowIdol","valeSpawn"],
    terrain: "bones",
    bg: { top: [30, 30, 28], mid: [15, 15, 15], deep: [4, 4, 5], accent: "200,190,170", light: 0.26 },
    motes: { color: [210, 200, 180], mode: "drift", density: 22 },
    boss: { id: "bossLeviathan", name: "巨骸の残響", asset: "bossLeviathan", weak: [DMG.THR, DMG.SON], resist: [DMG.KIN], summons: ["marrowEater","valeSpawn"], chargeLine: "骨の谷全体が低く鳴りはじめる……", bigLine: "巨骸の咆哮!!", summonLine: "骨の隙間から髄喰いが這い出た!" },
  },
  {
    name: "無音海溝", en: "SILENCE", depth: "-8500m",
    enemies: ["silentOne","voidFish","theWatching","muteChoir","angleThing","pressureSaint","namelessGuest","hollowChord","trenchMother","quietSpawn"],
    terrain: "trench",
    bg: { top: [10, 12, 18], mid: [5, 6, 11], deep: [1, 2, 4], accent: "120,140,170", light: 0.18 },
    motes: { color: [150, 170, 200], mode: "float", density: 14 },
    boss: { id: "bossSilence", name: "無音の王", asset: "bossSilence", weak: [DMG.BIO], resist: [DMG.SON, DMG.EM], summons: ["silentOne","quietSpawn"], chargeLine: "音が完全に消え、水が張り詰める……", bigLine: "静寂の圧殺!!", summonLine: "闇の中から個体が滲み出た!" },
  },
  {
    name: "星海境界", en: "STARSEA", depth: "-10000m",
    enemies: ["starSpawn","nebulite","voidWarden","theOpening","constellationBeast","cosmicChoir","theGeometer","drownedGod","observerChild","theReturn"],
    terrain: "stars",
    bg: { top: [8, 8, 26], mid: [4, 4, 16], deep: [1, 1, 6], accent: "255,210,127", light: 0.30, stars: true },
    motes: { color: [255, 225, 180], mode: "float", density: 34 },
    boss: { id: "bossStar", name: "境界の観測者", asset: "bossStar", weak: [DMG.SON, DMG.BIO], resist: [DMG.KIN], summons: ["voidWarden","nebulite"], chargeLine: "観測者の環がゆっくりと開いていく……", bigLine: "境界崩落!!", summonLine: "空間が裂け、番人が滑り出た!", final: true },
  },
];
const zoneOf = (d) => Math.min(9, Math.floor((d - 1) / 10));
const layerOf = (d) => ((d - 1) % 10) + 1;
const depthLabel = (d) => `${zoneOf(d) + 1}-${layerOf(d)}`;
const depthMeters = (d) => Math.round(d * 100);
// 計測のイベント名に入れる深さ。週次の集計はイベントの名前ごとに数えるため、深さを名前に含める。
// 名前が増えすぎないよう、30 までは1つずつ(d7)、それより深いところは海域ごと(z4)にまとめる。
const wipeDepthTag = (d) => (d <= 30 ? `d${d}` : `z${zoneOf(d) + 1}`);

// ネイティブへ効果音再生を要求(iOS WKWebView ブリッジ。無ければ何もしない)
function playSE(name) {
  try { window.webkit?.messageHandlers?.sound?.postMessage?.(name); } catch { /* noop */ }
}

/* 海域 zi の図鑑エントリ一覧(通常敵 + 変異種 + ボス)。BestiaryOverlay と
   コンプ判定の両方で使う。ID は seen / scanned のキーと一致させる。 */
function zoneBookIds(zi) {
  const z = ZONES[zi];
  return {
    enemies: [...new Set(z.enemies)],
    mutant: `mutant${zi}`,
    boss: z.boss.id,
  };
}
function zoneBestiaryStatus(zi, meta) {
  const { enemies, mutant, boss } = zoneBookIds(zi);
  const seen = meta?.seen || {};
  const scanned = meta?.scanned || {};
  const all = [...enemies, boss]; // 変異種はコンプ必須にしない
  const seenN = all.filter((id) => seen[id]).length + (seen[mutant] ? 1 : 0);
  const total = all.length + 1;
  // 弱点まで確定しているか(ボスは看破済み前提なので敵のみ厳密判定)
  const weakDone = enemies.every((id) => {
    const want = (ENEMY_BOOK[id]?.weak) || [];
    const got = scanned[id]?.w || [];
    return want.every((w) => got.includes(w));
  });
  const complete = all.every((id) => seen[id]) && weakDone;
  return { seenN, total, complete };
}

/* ------------------------------------------------------------
   生成ユーティリティ
------------------------------------------------------------ */
const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
let UID = 1;
const uid = () => `u${UID++}_${Date.now() % 100000}`;

// レアリティ抽選。field: "weight"(物資) / "crewWeight"(クルー)
// luck>0 で高レア寄り(残骸・ボス報酬など)
// depth=50 を基準(既存バランス)に、浅いほど高レアを強く抑え、深いほど強く押し上げる。
// 低階層を周回するだけで最高レアが出てしまわないようにするための係数。
function rollRarity(luck = 0, field = "weight", depth = 50) {
  const depthT = Math.min(1.6, Math.max(0.12, depth / 50));
  const ws = RARITIES.map((r, i) => r[field] * (1 + luck * i * 0.85) * Math.pow(depthT, i * 0.9));
  const total = ws.reduce((a, b) => a + b, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < RARITIES.length; i++) {
    roll -= ws[i];
    if (roll <= 0) return RARITIES[i];
  }
  return RARITIES[0];
}

// クルーは基礎ステータスのみ(永続レベルは廃止。[[roguelike-redesign]] によりダイブ毎の
// ランダム編成へ転換したため、名簿(type)側に育成値を持たせる意味が無くなった)。
const CREW_DEPTH_GROWTH = 0.025;
function makeCrew(depth, opts = {}) {
  const typeId = opts.type || pick(Object.keys(CREW_TYPES));
  const t = CREW_TYPES[typeId];
  // レアリティは名簿(永続)には影響しない演出上の値として残しているが、常に std 固定にする
  // (名簿の水増しをやめているため)。
  const rar = rarityOf(opts.rarity || "std");
  const idx = rarityIdx(rar.id);
  // 深度による底上げ(救難信号で勧誘したクルーだけが対象。出航時の編成は常に深度1で作る)。
  // 2026-11-21: 以前は深度1ごとに+5%で、海域7では基礎の約4倍・海域10では約5.5倍になり、
  // 深度1の能力のままの出航メンバーとの差が大きすぎた。シミュレーション
  // (scripts/sim-meta-progression.mjs --items)では、壁で止まっている時に医療士を1人勧誘
  // するだけで海域7の突破率が約1〜2%→20%に跳ね、電纜技師1人で全海域+2.3〜2.8階層進めた
  // (救難信号を引けるかどうかの運で壁が消える)。伸びを半分(+2.5%)にした。全体のクリアまでの
  // 潜航回数はほぼ変わらず、勧誘1回の当たり外れの振れ幅だけが小さくなる。
  const scale = 1 + (depth - 1) * CREW_DEPTH_GROWTH;
  const maxHp = Math.round(t.hp * rar.mult * scale);
  const band = gearBandOf(depth); // 見た目は発見した海域帯(浅/中/深)で変わる
  return {
    id: uid(), kind: "crew", type: typeId, name: CREW_NAMES[typeId][idx],
    rarity: rar.id, asset: `${t.asset}_${band}`, band,
    maxHp, hp: maxHp, atk: Math.round(t.atk * rar.mult * scale),
    gear: null, weapon: null, cd: 0, buffAtk: 0, guard: 0, down: false,
  };
}

// 鍛冶 ― 装備(武器/防具)の基礎ステータス(baseHp/baseAtk/baseDef)に対する永続倍率。
// 1レベルにつき+4%、最大15レベル(+60%)で頭打ちにする(旧クルー永続レベルと同じ上限感)。
const FORGE_LV_MAX = 15;
const FORGE_BONUS_PER = 0.04;
// 強化素材(meta.forgeMaterial、数値)を鍛冶の燃料として選んだことを示す特別なID。
// 持ち越し品一覧の実アイテムIDとは衝突しない固定文字列にしてある。
const FORGE_MATERIAL_ID = "__forgeMaterial__";
// 2026-11-09: 「レベルごとに減衰して複数アイテムが必要なように」「最大レベルまでには
// なかなか到達しないように、何度も周回するイメージで」という要望を受けて追加。
// 以前は「1回の適用で必ず+1〜+5レベル」という固定レートだったため、最大15レベルまで
// 多くても十数回の適用で到達できてしまっていた。ここからは「レベルを1つ上げるのに
// 必要な素材(unit)の量」自体をレベルが上がるほど指数的に増やし、上位レベルほど
// 複数の素材を束ねて使わないと1レベルも進まないようにする。
// unit の定義: 強化素材(meta.forgeMaterial)は1個=1unit、消耗品はレア度に応じて
// (☆の数、rarityIdx+1)unit ―― 旧システムの「1回の適用で得られるレベル数」をそのまま
// unit数に横流ししているので、換算基準自体は変えていない。
// 各レベルの必要unit数: 1,4,8,13,19,26,34,43,53,64,75,88,102,116,131(合計777unit)。
// 平均的な1潜航あたりの遺物・消耗品の入手量を踏まえると、1本の武器を最大まで鍛えるには
// 数十回規模の周回が要る見積もり(詳細は WEAPON-ICON-PROMPTS.md ではなく memory 参照)。
function forgeLevelCost(lv) {
  return Math.ceil((lv + 1) ** 1.8);
}
// 鍛冶で複数の素材(unit値の配列、適用する順)をまとめて1個の装備に適用した結果を
// 計算する純粋関数。プレビュー表示(ForgeOverlay)と実際の適用(forgeGear)の両方から
// 同じこの関数を呼ぶことで、「プレビューで見えた結果」と「実際に適用された結果」が
// 必ず一致するようにする(ズレがあると「見た目は上がったのに実際は違う」不具合の元になる)。
// 最大レベルに達した後は残りの unit を消費しない(consumedCount で呼び出し側に伝え、
// 呼び出し側はそれより後ろの素材を消費・除去しないようにする=無駄遣いしない)。
// fuelUnits の要素は数値(その量を丸ごと使う=アイテム燃料)か、{ pool: n }(強化素材の
// 数値プール。最大Lvに届くのに必要な分だけを使い、余りは手元に残す)。materialUsed は
// プールから実際に使った量。2026-12 ユーザー報告: 以前は強化素材を「手持ち全部」で投入し、
// 最大Lvに届いて余った分も消えていた(Lv15到達時に progress=0 へ切り捨て)。
function forgeUnitsToMax(lv, progress) {
  let need = 0;
  for (let l = lv; l < FORGE_LV_MAX; l++) need += forgeLevelCost(l);
  return Math.max(0, need - progress);
}
function simulateForge(startLv, startProgress, fuelUnits) {
  let lv = startLv, progress = startProgress, consumedCount = 0, materialUsed = 0;
  for (const f of fuelUnits) {
    if (lv >= FORGE_LV_MAX) break;
    let u = f;
    if (typeof f === "object" && f) {
      u = Math.min(f.pool, forgeUnitsToMax(lv, progress));
      materialUsed += u;
    }
    progress += u;
    consumedCount += 1;
    while (lv < FORGE_LV_MAX && progress >= forgeLevelCost(lv)) {
      progress -= forgeLevelCost(lv);
      lv += 1;
    }
  }
  if (lv >= FORGE_LV_MAX) progress = 0;
  return { lv, progress, levelsGained: lv - startLv, consumedCount, materialUsed };
}
function gearForgeBase(item) {
  return {
    hp: item.baseHp ?? item.hp ?? 0,
    atk: item.baseAtk ?? item.atk ?? 0,
    def: item.baseDef ?? item.def ?? 0,
  };
}
// forgeLv を指定値に設定し、base から再計算する(加算の積み重ねではなく毎回 base から
// 計算し直すため、何度呼んでも丸め誤差が蓄積しない)。
function applyForgeLv(item, lv) {
  const base = gearForgeBase(item);
  const mul = 1 + lv * FORGE_BONUS_PER;
  return {
    ...item,
    baseHp: base.hp, baseAtk: base.atk, baseDef: base.def,
    forgeLv: lv,
    hp: Math.round(base.hp * mul),
    atk: Math.round(base.atk * mul),
    def: Math.round(base.def * mul),
  };
}
// 鍛冶の燃料として消費できる物。回復キット等の通常の消耗品(kind:"item")が対象。
// 遺物は個別アイテムとしてストレージに残らなくなった(帰還時に強化素材へ自動変換される。
// relicMaterialValue 参照)ため、ここでの判定対象から外れている。
// 「拾った瞬間に別の形で即時反映される」特殊な消耗品(異層コア=継承枠+1、残響片そのもの、
// 標本)は、通常ストレージに留まることがほぼ無いうえ、燃料に回せてしまうと本来の専用効果
// より価値が目減りして見えるため除外する。
const FORGE_FUEL_ITEM_KINDS = ["heal", "healAll", "cd", "bomb", "guard"];
function isForgeFuel(it) {
  if (!it) return false;
  if (it.kind === "item") return FORGE_FUEL_ITEM_KINDS.includes(CONSUMABLES[it.itemId]?.kind);
  return false;
}
// 遺物1つが鍛冶の「強化素材」何個ぶんに変換されるか(レア度が高いほど多い)。
// 従来、鍛冶の燃料として直接消費した時の伸び幅(rarityIdx(fuel.rarity)+1 レベル分)と
// 同じ基準にしてあるので、変換しても価値は目減りしない。
function relicMaterialValue(relic) {
  return rarityIdx(relic.rarity) + 1;
}

// suit/moduleは同じ1枠(c.gear)を取り合う一方、weaponは独立した1枠(c.weapon)を単独で
// 占有する。単純な3等分(各1/3)だと「装備(suit/module)に関係するドロップ」が合計で
// weaponの2倍の頻度になり(どちらが来てもc.gearの更新候補になるため)、weaponだけ
// 出現が薄く感じられる。「武器が全然出ない」という報告はこの構造的な偏りが原因と判断し、
// weaponの枠自体の当選率をsuit+moduleの合計と同じ(50%)まで引き上げた。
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
  const rar = opts.rarity ? rarityOf(opts.rarity) : rollRarity(opts.luck || 0, "weight", depth);
  const idx = rarityIdx(rar.id);
  const band = gearBandOf(depth);
  const bandMul = GEAR_BAND_MUL[band];
  const s = 1 + depth * 0.02;
  const hp = Math.round(g.hp * rar.mult * bandMul * s);
  const atk = Math.round(g.atk * rar.mult * bandMul * s);
  const def = Math.round(g.def * rar.mult * (band === "deep" ? 1.5 : band === "mid" ? 1.2 : 1));
  return {
    id: uid(), kind: "gear", slot, band,
    name: GEAR_NAMES[slot][band][idx], rarity: rar.id,
    asset: `${slot}_${band}_${idx + 1}`,
    hp, atk, def, baseHp: hp, baseAtk: atk, baseDef: def, forgeLv: 0, forgeProgress: 0,
  };
}

function makeRelic(owned = [], opts = {}) {
  // depth 未指定(呼び出し側の対応漏れ等)の場合は安全側(全解禁しない)に倒さず、
  // 従来通り全遺物を対象にする(海域情報が無い場所からの呼び出しを壊さないため)。
  const zi = opts.depth != null ? zoneOf(opts.depth) : 9;
  const pool = RELICS.filter((r) => !owned.some((o) => o.relicId === r.id) && (RELIC_MIN_ZONE[r.id] || 0) <= zi);
  if (pool.length === 0) return null;
  // 2026-11-21 難易度調整: 以前の luck>0 は「レア度の高い順に並べた上位3つから選ぶ」だったため、
  // 残骸の3択・ボス報酬・開始時の遺物はほぼ毎回同じ上位5種(全15種中)しか出ず、ビルドが
  // 固定化していた(海域7以降は焼き入れ殻が残骸の3択に56%で出ていた)。上位固定ではなく、
  // レア度が高いほど重みが増えるだけの重み付き抽選にして、全種が出得るようにする。
  const r = opts.luck > 0
    ? (() => {
      const ws = pool.map((x) => 1 + opts.luck * rarityIdx(x.rarity) * 0.5);
      let roll = Math.random() * ws.reduce((a, b) => a + b, 0);
      for (let i = 0; i < pool.length; i++) { roll -= ws[i]; if (roll <= 0) return pool[i]; }
      return pool[pool.length - 1];
    })()
    : pick(pool);
  return { id: uid(), kind: "relic", relicId: r.id, name: r.name, desc: r.desc, rarity: r.rarity, asset: r.id };
}

function makeConsumable(idOverride, opts = {}) {
  const table = [["medkit", 32], ["serum", 16], ["charge", 14], ["torpedo", 20], ["coolant", 18]];
  let id = idOverride;
  if (!id) {
    const total = table.reduce((a, [, w]) => a + w, 0);
    let roll = Math.random() * total;
    for (const [cid, w] of table) { roll -= w; if (roll <= 0) { id = cid; break; } }
  }
  const c = CONSUMABLES[id];
  return { id: uid(), kind: "item", itemId: id, name: c.label, asset: c.asset,
    ...(opts.bookId ? { bookId: opts.bookId } : {}),
    rarity: id === "core" || id === "shard" ? "abyss" : id === "specimen" ? "rare" : "std" };
}

// 敵のHP/ATK/防御を深度に応じて底上げするための手加減。深度1〜30(海域1〜3)は32%で
// 据え置き、そこから深度100(100%)まで1本のランプでなだらかに上げる(「ここで手加減が
// 終わる」という境界そのものを無くし、崖を原理的に作らない)。
// (2026-11-06 difficulty sim: 姉妹作ダンジョンローグを参考に「海域3くらいまでは普通に
// 遊べば到達可能」を実際にシミュレータ(scripts/sim-depth-balance.mjs)で検証して調整した。
// 旧式(depth>=8で手加減終了)は、未投資の新規プレイヤーが深度6〜8(海域1後半)で
// ほぼ全滅する崖になっていた上、投資を積んでも海域2のボス(深度20)をほぼ誰も倒せて
// いなかった(シミュレータで判明)。原因は主に2つ: ①この手加減が深度8で終わるのに対し、
// 装備やスキルによる成長はそれよりずっとゆっくりとしか積み上がらない、②ボス
// (makeBoss)には元々この手加減が一切適用されていなかった(下のbossMercy参照)。
// 2026-11-08追記: 上記の調整後もユーザーから「海域3で、5人編成でも敵1体倒すのに
// 4ターンかかり歯が立たない」という報告があり、シミュレータに「敵を1体倒すまでの
// ラウンド数」という診断(diagnoseTTK)を追加して検証したところ、同じ状況
// (編成拡大スキルだけに投資し火力/HP系スキルは未投資の5人編成、深度25)を再現でき、
// 平均4.1ラウンドかかることを確認した。手加減の傾きをなだらかにしただけでは深度25
// 時点の手加減(当時56%)がまだ重すぎたため、海域1〜3(深度1〜30)は32%で据え置く
// 「平らな底」にした上で、海域4(深度31以降)から100%へ向けて上げていく形に変更。
// あわせて、敵の防御(def)は固定値の減算(strike()参照)のためHPだけ手加減しても
// 1発あたりの実ダメージが伸びにくい(TTKが縮まりにくい)と判明し、defもmercyの対象に
// 加えた。結果、深度25のTTKは平均4.1→2.3ラウンドまで短縮し、海域3クリア率も
// 大きく改善した(詳細はdifficulty-rebalance-nov6メモリの追記を参照)。
// 2026-11-08再追記: 「海域3で敵1体に4ターン」の修正後、今度は「難易度を下げすぎた
// (海域3は体力150くらいが良い)」という報告があり、平らな底の値を32%→40%へ微調整。
// 深度25時点の通常戦TTKは2.3→2.9ラウンド(崖の修正前は4.1ラウンドだったので、
// そこへ戻るほどではない)。
// 2026-11-21: 「ダンジョンローグ並みに、クリアまで1か月以上かかる」ことを目標に、到達値を深度100で
// 1.0倍→1.4倍(ROOKIE_MERCY_END)へ引き上げた(海域4以降が少しずつ硬くなり、1つの壁だけが極端に
// 長くならない)。scripts/sim-meta-progression.mjs で、上手いプレイヤーのクリアまでが中央値
// 約59時間→約120時間(1日4時間で約1か月)になることを確認した。
// 同日追記: 「スキルを集めるために広告を見る」構造(海域突破画面にも2倍物資・異常個体と通常戦闘から
// 記憶結晶・深淵の力/殻の追加。スキル解放の通貨は渋く、2倍物資は1日5回のまま)に合わせて1.9倍へ。
// 広告を見る人は中央値約180時間(1日4時間で約45日)、見ない人は約250時間になる
// (難しいほどスキル=残響片の効き目が大きくなり、広告で残響片を増やす価値が上がる)。
// 2026-11-22: 「火(熱量)のクルーが出ると3海域目くらいまで瞬殺で進めてしまう」という指摘を受け、
// ダンジョンローグ(章ごとに少しずつ強くなり、1章から壁がある)を参考に曲線を組み直した。
// 実際には職種に関係なく、深度1〜30を0.4倍で一律に据え置いていたため、シミュレーションでは
// どの編成でも新規プレイヤーの1回目の潜航で海域1〜3を100%突破していた(海域1は熱量が弱点の
// 敵が多いので、熱核技師だと特に一瞬に感じる)。平らな底をやめ、深度1の ROOKIE_MERCY_START
// から深度100の ROOKIE_MERCY_END まで1本の直線で上げる。1回目の潜航で海域3を突破できるのは
// 約5%になり、海域ごとの初回突破(上手い人・広告あり)はダンジョンローグとほぼ同じ形になった。
// 2026-11-22 再調整: 0.45倍だと、新規プレイヤーの1回目の潜航で海域1を100%・海域2を約90%突破し、
// 「最初の2〜3海域は瞬殺」のままだった。ダンジョンローグ(敵は1章から等倍・主はHP3.4倍)の
// 新規1回目は1章突破41%・2章2%(スクラッチの dr-sim で計測)なので、0.9倍にして
// 海域1突破が平均50〜60%・海域2が0〜4%になるよう合わせた。
const ROOKIE_MERCY_START = 0.9;
const ROOKIE_MERCY_END = 1.6;
const rookieMercy = (depth) => (depth >= 100 ? ROOKIE_MERCY_END
  : ROOKIE_MERCY_START + (Math.max(1, depth) - 1) * ((ROOKIE_MERCY_END - ROOKIE_MERCY_START) / 99));
// ボス専用の手加減。通常戦(rookieMercy)と違い、ボスはこれまで深度に関わらず常に
// 100%の強さで出ており、これが「海域を超えられない」の最大の原因だった(通常戦は
// 手加減で何とか切り抜けられても、その海域の締めくくりであるボスだけ手加減が無いまま
// ぶつかり、そこで止まる)。海域1〜3のボスは弱め、海域4以降は従来通りの強さに戻す
// (「海域3くらいまでは普通に遊べば到達可能、本当の難しさは海域4から」という狙い)。
// 2026-11-21: 海域3(0.46)→海域4(1.0)で一気に2倍強になる崖があり、メタ進行込みの
// シミュレーション(scripts/sim-meta-progression.mjs)では全滅の約8割が海域5〜6に集中して
// 数十潜航ぶん足止めされていた。海域4〜6は段階的に上げ、海域7から通常の強さにする。
// 2026-11-22: ボスも通常の敵と同じ曲線(rookieMercy)にした。以前は海域ごとの固定値で、海域7以降は
// 1.0倍のまま据え置き(通常の敵は深度100で1.9倍)だったため、深い海域ほどボスが相対的に弱く、
// シミュレーションでは全滅のうちボス戦は2%しかなかった(ダンジョンローグは章の主が各章の壁)。
const bossMercy = (depth) => rookieMercy(depth);

// レビュー指摘(2026-11-19): ランダム編成が8人まで増えても敵の強さは常に一定だったため、
// 「編成拡大するほど、敵がこちらの手番の間に一度も反撃できずに溶ける」状態になっていた
// (1ターンに動けるクルーの数が増える一方、敵の数・強さは深度だけで決まり編成人数を
// 一切見ていなかったのが原因)。ATK/DEFはそのままに、HPだけ編成人数に応じて補正する
// (1体を倒すために必要な手数を人数に揃えることが目的で、1発あたりの被害は変えない)。
// 指数1.6は線形(比例)よりわざと強め: 線形補正ではparty=8のTTKがparty=3の7割程度にしか
// 届かず「編成を増やすほど結局ちょっと楽になる」が残ったため、「編成拡大しただけでは
// 簡単に上回れない」(むしろ無投資の8人は無投資の3人より少し硬いくらい)を狙って指数を
// 上げた。装備・スキルでの火力投資をすれば従来通りちゃんと勝てるようになる想定
// (スキルツリーの追加でいつでも再調整できるので、まずは硬めに振っておく)。
// scripts/sim-depth-balance.mjs で party=3/5/8 のTTK(1体を倒すまでのラウンド数)を
// 比較し、無投資の8人が無投資の3人と同等以上のTTKになることを確認済み。
// 2026-11-21: この時点では人魚の祝福の重ねがけ(mermaidBond等)は意図的に残していたが、
// 後日「重ねがけを消してほしい」という指示を受け receiveBlessing() 側で別途対応済み
// (このコメントが示す「ここでは変更しない」は当時の経緯であり、現状とは異なる)。
// 2026-11-22: 指数 1.6→1.2。1.6だと4人目を入れるだけで敵HPが約1.58倍になる一方、増える隊員は
// 深度1の能力なので火力は約3割しか増えず、スキル「編成拡大」を取るとかえって弱くなっていた
// (スキル監査で海域5に-0.1〜-0.2階層)。1.2で+0.4〜0.5階層の、少し得をする程度になった。
// 2027-01-02: 1.2→1.05。追撃(ENEMY_PARTY_EXTRA_HIT)と魚雷の人数補正を足したのに合わせて下げた。
// 人数監査(sim-meta-progression.mjs --party)で、3人→8人の伸びが 海域2 +1.9・海域3 +2.2・
// 海域5 +0.5・海域7 +0.6・海域9 +2.5・海域10 +2.2階層、海域2の突破率 8%→30%。
// 変更前(HPだけ1.2)は 海域2 +2.9階層・突破率 10%→56%で、8人だけ急に簡単になっていた。
// 1.1・追撃10%も試したが、海域5・7で人数の得がほぼ無く(+0.1〜0.3)、人数を増やすスキルが
// 損に見えるため採らなかった。3人のときは変わらない。
const ENEMY_PARTY_SCALE_EXP = 1.05;
const enemyScale = (crewSize) => Math.max(1, ((crewSize || PARTY_BASE) / PARTY_BASE) ** ENEMY_PARTY_SCALE_EXP);
const livingCrewCount = (crew) => (crew || []).filter(Boolean).length;
// 2027-01-02: 人数で増やすのがHPだけだと、人数を増やすほど「隊の合計HPは増えるのに、受ける
// ダメージの合計は変わらない」ため、守りの面だけ一方的に楽になっていた(シミュレーションでは
// 8人だけ突破率が跳ね上がる)。敵の1撃の重さは変えずに、4人目から1人につき一定の確率で
// 敵が同じ手番にもう1回攻撃する(追撃)ようにして、隊が受ける手数を人数に合わせる。
// 小数点以下は確率で、整数部はそのまま回数に足す(例: 8人なら 0.4 → 40%で2回攻撃)。
const ENEMY_PARTY_EXTRA_HIT = 0.08;
const enemyHitsFor = (crewSize) => {
  const extra = Math.max(0, (crewSize || PARTY_BASE) - PARTY_BASE) * ENEMY_PARTY_EXTRA_HIT;
  return 1 + Math.floor(extra) + (Math.random() < extra - Math.floor(extra) ? 1 : 0);
};

function makeEnemy(bookId, depth, crewSize) {
  const b = ENEMY_BOOK[bookId];
  const mercy = rookieMercy(depth);
  const hp = Math.round((22 + depth * 9) * b.hpK * rnd(0.92, 1.08) * mercy * enemyScale(crewSize));
  const atk = Math.round((5 + depth * 1.05) * b.atkK * mercy);
  // 装甲(def)もHP/ATKと同じ手加減(mercy)の対象にする。以前はHP/ATKだけ手加減され、
  // defは常に100%のままだった。ダメージ計算(strike())はdefを「割合」ではなく「固定値の
  // 減算」として扱うため、HPが手加減で減っていてもdefが変わらないと、1発あたりの実ダメージ
  // (atk-def)が伸びず、敵1体を倒すのに必要な手数(ターン数)がHPの減り方ほど縮まらない
  // (「1体倒すのに4ターンかかる」という報告の主因の一つ)。
  const def = Math.round((b.def + Math.floor(depth / 14)) * mercy);
  return {
    id: uid(), bookId, name: b.name, asset: b.asset,
    hp, maxHp: hp, atk, def,
    weak: b.weak, resist: b.resist,
    poison: !!b.poison, burn: !!b.burn, drain: !!b.drain, stun: !!b.stun,
    scanned: false, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, anomaly: false, boss: false,
  };
}
function makeAnomaly(depth, crewSize) {
  // 異常個体(レアキャラ)は元々rookieMercyの対象外で、通常敵が手加減で80〜150程度に
  // 抑えられている中、異常個体だけ無手加減(深度25で370)のまま出ていた。「レアキャラの
  // 体力が全然減ってない」という報告の直接原因だったため、通常敵と同じmercyを適用する。
  const mercy = rookieMercy(depth);
  const hp = Math.round((70 + depth * 12) * mercy * enemyScale(crewSize));
  const zi = zoneOf(depth);
  const A = ANOMALIES[zi];
  return {
    id: uid(), bookId: `mutant${zi}`, name: A.name, asset: A.asset,
    hp, maxHp: hp, atk: 3, def: 0, weak: ANOMALY_WEAK, resist: [],
    anomaly: true, fleeIn: 3, scanned: true, paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, boss: false,
  };
}
function makeBoss(depth, crewSize) {
  const z = zoneOf(depth);
  const B = ZONES[z].boss;
  const mercy = bossMercy(depth);
  const hp = Math.round((22 + depth * 9) * (3.4 + z * 0.45) * mercy * enemyScale(crewSize));
  return {
    id: uid(), bookId: B.id, name: B.name, asset: B.asset,
    // defもmakeEnemyと同じ理由でmercyの対象にする(理由はmakeEnemy側のコメント参照)。
    hp, maxHp: hp, atk: Math.round((5 + depth * 1.05) * 1.35 * mercy), def: Math.round((3 + z * 2) * mercy),
    weak: B.weak, resist: B.resist, boss: true, anomaly: false,
    burn: !!B.burn, drain: !!B.drain, stun: !!B.stun,
    // 最終ボス(final)だけは、走査(観測士のスキル)で見破るまで本当の弱点を一切出さない
    // 「擬態」状態(veiled)で始まる。他のボスは常にscanned:trueで弱点が最初から見えるが、
    // この個体だけは未走査の雑魚と同じ「?」表示になり、見破るまでは何を当てても耐性
    // 扱い(AFF_R固定)+毎ターン自己再生する。「気づきが無いと倒せない」を狙った専用演出
    // (strike()のveiled分岐とenemyPhase()のターン終了処理、scanner技のveiled解除を参照)。
    scanned: !B.final, veiled: !!B.final,
    paralyzed: 0, paralyzeImmune: 0, burning: 0, exposed: 0, charge: false, summoned: 0,
    summons: B.summons, chargeLine: B.chargeLine, bigLine: B.bigLine, summonLine: B.summonLine,
    final: !!B.final,
  };
}

function encounterFor(depth, crewSize) {
  const z = ZONES[zoneOf(depth)];
  const l = layerOf(depth);
  // 階層が進むごとに図鑑の下位→上位個体が順に解放される(10階層で全10体)
  const avail = z.enemies.slice(0, Math.min(z.enemies.length, 3 + l));
  let count = l <= 2 ? ri(1, 2) : l <= 6 ? 2 : ri(2, 3);
  if (zoneOf(depth) >= 4) count = Math.max(count, 2);
  // 序盤は単体戦になりやすくする。以前は「深度7まで単体・8から通常」という崖だったが、
  // 深度32〜48の間で単体戦の確率がなだらかに100%→0%へ下がる確率的な移行にして、
  // 複数戦が増えるタイミングそのものに崖を作らないようにした(rookieMercy/bossMercy
  // と同じ2026-11-06のシミュレータ調整。詳細は rookieMercy のコメント参照)。
  const soloChance = Math.max(0, Math.min(1, (48 - depth) / 16));
  if (Math.random() < soloChance) count = 1;
  const list = Array.from({ length: count }, () => makeEnemy(pick(avail), depth, crewSize));
  if (Math.random() < 0.07) list.push(makeAnomaly(depth, crewSize)); // 7%で異常個体
  return list;
}

/* ------------------------------------------------------------
   スキルツリー — 残響片で解放する恒久強化
   effect.type を skillEffectTotal() で集計して戦闘/潜航に反映する。
   構造的な効果(枠数・開始品)は skillStructural() で個別参照。
------------------------------------------------------------ */
// 深淵の力/深淵の殻(各5段)の習得コスト
const ABYSS_SKILL_COST = [15, 24, 36, 52, 72];
const SKILL_TREE = [
  // ── 火力 ── 属性ごとに 心得(+8%) → 極意(+さらに16%)
  { id: "kinI",  name: "徹甲の心得", cat: "火力", cost: 3, req: null,
    desc: "徹甲(KIN)属性の与ダメージ +8%。", effect: { type: "elemDmg", element: DMG.KIN, value: 0.08 } },
  { id: "kinII", name: "徹甲の極意", cat: "火力", cost: 8, req: "kinI",
    desc: "徹甲属性の与ダメージ さらに +16%(合計+24%)。", effect: { type: "elemDmg", element: DMG.KIN, value: 0.16 } },
  { id: "thrI",  name: "熱量の心得", cat: "火力", cost: 3, req: null,
    desc: "熱量(THR)属性の与ダメージ +8%。", effect: { type: "elemDmg", element: DMG.THR, value: 0.08 } },
  { id: "thrII", name: "熱量の極意", cat: "火力", cost: 8, req: "thrI",
    desc: "熱量属性の与ダメージ さらに +16%(合計+24%)。", effect: { type: "elemDmg", element: DMG.THR, value: 0.16 } },
  { id: "emI",   name: "電磁の心得", cat: "火力", cost: 3, req: null,
    desc: "電磁(EM)属性の与ダメージ +8%。", effect: { type: "elemDmg", element: DMG.EM, value: 0.08 } },
  { id: "emII",  name: "電磁の極意", cat: "火力", cost: 8, req: "emI",
    desc: "電磁属性の与ダメージ さらに +16%(合計+24%)。", effect: { type: "elemDmg", element: DMG.EM, value: 0.16 } },
  { id: "sonI",  name: "音響の心得", cat: "火力", cost: 3, req: null,
    desc: "音響(SON)属性の与ダメージ +8%。", effect: { type: "elemDmg", element: DMG.SON, value: 0.08 } },
  { id: "sonII", name: "音響の極意", cat: "火力", cost: 8, req: "sonI",
    desc: "音響属性の与ダメージ さらに +16%(合計+24%)。", effect: { type: "elemDmg", element: DMG.SON, value: 0.16 } },
  { id: "bioI",  name: "生体の心得", cat: "火力", cost: 3, req: null,
    desc: "生体(BIO)属性の与ダメージ +8%。", effect: { type: "elemDmg", element: DMG.BIO, value: 0.08 } },
  { id: "bioII", name: "生体の極意", cat: "火力", cost: 8, req: "bioI",
    desc: "生体属性の与ダメージ さらに +16%(合計+24%)。", effect: { type: "elemDmg", element: DMG.BIO, value: 0.16 } },
  { id: "weakEdge", name: "弱点看破の徹底", cat: "火力", cost: 14,
    reqAll: ["kinII", "thrII", "emII", "sonII", "bioII"],
    desc: "弱点を突いた時のダメージ倍率 +0.20。五属性すべての極意に至った証。", effect: { type: "weakMult", value: 0.20 } },

  // ── 生存 ── 耐圧の基礎から「もっとHPを盛る(耐圧殻)」「回復で粘る(始動時の呼吸)」に分岐。
  //           被弾の軽減からも「低HP時に強くなる(土壇場)」「常に軽減幅を増やす(軽減II)」に分岐する。
  { id: "hullSeed", name: "耐圧の基礎", cat: "生存", cost: 3, req: null,
    desc: "全クルーの最大HP +6%。", effect: { type: "maxHpPct", value: 0.06 } },
  { id: "hullI", name: "耐圧殻I", cat: "生存", cost: 7, req: "hullSeed",
    desc: "全クルーの最大HP さらに +8%(合計+14%)。", effect: { type: "maxHpPct", value: 0.08 } },
  { id: "hullII", name: "耐圧殻II", cat: "生存", cost: 12, req: "hullI",
    desc: "全クルーの最大HP さらに +10%(合計+24%)。", effect: { type: "maxHpPct", value: 0.10 } },
  { id: "battleHeal", name: "始動時の呼吸", cat: "生存", cost: 8, req: "hullSeed",
    desc: "各戦闘の開始時、隊全体のHPを 8% 回復する(耐圧の基礎からの分岐)。", effect: { type: "battleStartHeal", value: 0.08 } },
  // 到達した海域で解放される上位スキル(深い海域まで潜った人向け)。unlock.zone: その海域に到達(最深到達)で解放。
  { id: "hullDeep", name: "深淵の耐圧殻", cat: "生存", cost: 20, req: "hullII", unlock: { zone: 6 },
    desc: "全クルーの最大HP さらに +10%(合計+34%)。海域6に到達で解放。", effect: { type: "maxHpPct", value: 0.10 } },
  { id: "endure", name: "踏みとどまる意志", cat: "生存", cost: 30, req: "lowHp", unlock: { zone: 9 },
    desc: "敵ターンの開始時にHPが50%以上のクルーは、そのターン中の致死ダメージをHP1で耐える(1人1回)。海域9に到達で解放。", effect: { type: "endure", value: 1 } },
  { id: "titanSeal", name: "覇者の刻印", cat: "火力", cost: 30, req: "weakEdge", unlock: { zone: 9 },
    desc: "全クルーの与ダメージ +10%。海域9に到達で解放。", effect: { type: "allDmgPct", value: 0.10 } },
  { id: "wardSeed", name: "被弾の軽減I", cat: "生存", cost: 4, req: null,
    desc: "受けるダメージを一律 -1(最低1)。", effect: { type: "flatDR", value: 1 } },
  { id: "wardSeed2", name: "被弾の軽減II", cat: "生存", cost: 7, req: "wardSeed",
    desc: "受けるダメージの軽減が さらに -1(合計-2、最低1)。常時発動する軽減を伸ばす分岐。", effect: { type: "flatDR", value: 1 } },
  { id: "lowHp", name: "土壇場の粘り", cat: "生存", cost: 10, req: "wardSeed",
    desc: "HPが最大の25%以下のクルーは被ダメージ -25%。崖際の一撃に強くなる分岐。", effect: { type: "lowHpDR", value: 0.25, threshold: 0.25 } },
  { id: "toxinWard", name: "鰓の濾過", cat: "生存", cost: 6, req: null,
    desc: "毒・燃焼で受ける継続ダメージを半減する。", effect: { type: "dotHalf", value: 1 } },
  { id: "primeSkill", name: "予圧起動", cat: "生存", cost: 9, req: null,
    desc: "各戦闘の開始時、全クルーの固有スキルを即使用可能にする。", effect: { type: "primeSkill", value: 1 } },

  // ── 探索 ── 救難感度から「隠しルートが見える(海図読み)」「もっと救難が増える(感度II)」に分岐。
  { id: "bagI", name: "拡張収納I", cat: "探索", cost: 4, req: null,
    desc: "収納枠 12 → 16。", struct: { bag: 4 } },
  { id: "bagII", name: "拡張収納II", cat: "探索", cost: 8, req: "bagI",
    desc: "収納枠 16 → 20。", struct: { bag: 4 } },
  { id: "storageI", name: "船倉拡張I", cat: "探索", cost: 8, req: null,
    desc: "船内ストレージの上限 50 → 65。", struct: { storageBonus: 15 } },
  { id: "storageII", name: "船倉拡張II", cat: "探索", cost: 14, req: "storageI",
    desc: "船内ストレージの上限 さらに+15(合計80)。", struct: { storageBonus: 15 } },
  { id: "bagIII", name: "果てなき収納", cat: "探索", cost: 25, req: "bagII",
    desc: "収納枠 20 → 26。高レアスキル(残響片25)。", struct: { bag: 6 } },
  { id: "relicFloor", name: "遺物の常備", cat: "探索", cost: 10, req: null,
    desc: "潜航中に同時に装着できる遺物の上限が 3 になる。", struct: { relicFloor: 3 } },
  { id: "wreckLuck", name: "残骸の目利き", cat: "探索", cost: 6, req: null,
    desc: "残骸・戦利品のレア度がわずかに上がる。", effect: { type: "dropLuck", value: 0.2 } },
  { id: "signalSense", name: "救難感度I", cat: "探索", cost: 6, req: null,
    desc: "救難信号ノードの出現率が上がる。", effect: { type: "signalRate", value: 0.08 } },
  { id: "chartRead", name: "海図読み", cat: "探索", cost: 9, req: "signalSense",
    desc: "潜航中、画面の上部に、いまの深度でこの先に待つ場所(残骸・補給・救難信号など)が表示される。", effect: { type: "revealHidden", value: 1 } },
  { id: "signalSense2", name: "救難感度II", cat: "探索", cost: 8, req: "signalSense",
    desc: "救難信号ノードの出現率が さらに上がる。仲間集めを求める分岐。", effect: { type: "signalRate", value: 0.08 } },
  { id: "scanBook", name: "観測者の記録術", cat: "探索", cost: 7, req: null,
    desc: "戦闘中に敵を撃破すると、その種の標本をまれに(15%)採取する。", effect: { type: "killSpecimen", value: 0.15 } },

  // ── 編成 ── 出航人数と、潜航開始時の持ち物を整える系統。継承(死亡時の持ち帰り)は別カテゴリへ分離。
  { id: "packMed", name: "旅装の記憶I", cat: "編成", cost: 3, req: null,
    desc: "潜航の開始時に救命キットが1つ追加される。", struct: { start: "medkit" } },
  { id: "packMed2", name: "旅装の記憶II", cat: "編成", cost: 5, req: "packMed",
    desc: "潜航の開始時にさらに救命キットが1つ追加される。", struct: { start: "medkit" } },
  { id: "packCoolant", name: "旅装の記憶III", cat: "編成", cost: 6, req: "packMed",
    desc: "潜航の開始時に冷却剤が1つ追加される。", struct: { start: "coolant" } },
  // ── 編成拡大 ── 出航できる人数を 3 → 8 まで1人ずつ広げる長い一本道
  { id: "partyI", name: "編成拡大I", cat: "編成", cost: 8, req: null,
    desc: "出航できる隊員が 3 → 4 人になる。隊の人数が多いほど、敵のHPと追撃も増える。", struct: { crewSlots: 1 } },
  { id: "partyII", name: "編成拡大II", cat: "編成", cost: 14, req: "partyI",
    desc: "出航できる隊員が 4 → 5 人になる。隊の人数が多いほど、敵のHPと追撃も増える。", struct: { crewSlots: 1 } },
  { id: "partyIII", name: "編成拡大III", cat: "編成", cost: 20, req: "partyII",
    desc: "出航できる隊員が 5 → 6 人になる。隊の人数が多いほど、敵のHPと追撃も増える。", struct: { crewSlots: 1 } },
  { id: "partyIV", name: "編成拡大IV", cat: "編成", cost: 28, req: "partyIII",
    desc: "出航できる隊員が 6 → 7 人になる。隊の人数が多いほど、敵のHPと追撃も増える。", struct: { crewSlots: 1 } },
  { id: "partyV", name: "編成拡大V", cat: "編成", cost: 36, req: "partyIV",
    desc: "出航できる隊員が 7 → 8 人になる(上限)。隊の人数が多いほど、敵のHPと追撃も増える。", struct: { crewSlots: 1 } },

  // ── 継承 ── 全滅時の持ち帰り枠(死亡してもロスト海域へ残せる装備・遺物の数)。
  // 以前は20段階・総コスト1500超で、ボス撃破で得られる残響片の量と釣り合っておらず
  // 実質到達不能な水増しになっていた。周回制限(同じ海域のボスを再撃破しても満額の
  // 報酬が出ないようにする対策)と合わせて、現実的に積める規模(全8段・総計約120)に
  // 縮小した。持ち帰り枠は最大 1(基礎)+8 = 9 まで伸びる。
  ...(() => {
    const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
    const COST = [5, 7, 9, 12, 15, 19, 23, 28];
    // id は n===1 だけ "carryFloor"(接尾辞なし)という特別な形になっているため、
    // reqを単純に `carryFloor${n-1}` で組むと n===2 の時だけ存在しない id
    // "carryFloor1" を指してしまい、回収の余裕II以降が永久に前提未達成(=習得不可能)
    // になっていた(実バグ。idOf() で両者の命名を揃えて参照する)。
    const idOf = (n) => (n === 1 ? "carryFloor" : `carryFloor${n}`);
    return ROMAN.map((roman, i) => {
      const n = i + 1;
      return {
        id: idOf(n),
        name: `回収の余裕${roman}`, cat: "継承", cost: COST[i],
        req: n === 1 ? null : idOf(n - 1),
        desc: `全滅時の持ち帰り枠が常に +1 される(合計 +${n})。`,
        struct: { carryBonus: 1 },
      };
    });
  })(),

  // ── 深淵の恵み ── 廃品回収・行商・関所・人魚など、道中のイベントを底上げする
  { id: "scrapYield", name: "分解効率I", cat: "深淵の恵み", cost: 5, req: null,
    desc: "廃品回収で得られる鉄屑 +1(個数固定加算)。", effect: { type: "scrapBonus", value: 1 } },
  { id: "scrapYield2", name: "分解効率II", cat: "深淵の恵み", cost: 11, req: "scrapYield",
    desc: "廃品回収で得られる鉄屑 さらに +1。", effect: { type: "scrapBonus", value: 1 } },
  { id: "shopDiscount", name: "行商の顔なじみ", cat: "深淵の恵み", cost: 8, req: null,
    desc: "行商の交換に必要な鉄屑が2割安くなる。", effect: { type: "shopDiscount", value: 0.2 } },
  { id: "shopDiscount2", name: "行商の信用", cat: "深淵の恵み", cost: 15, req: "shopDiscount",
    desc: "行商の交換価格が さらに2割安くなる(合計4割引)。", effect: { type: "shopDiscount", value: 0.2 } },
  { id: "gateWard", name: "関所の心得", cat: "深淵の恵み", cost: 9, req: null,
    desc: "関所を強行突破した時のダメージを 10 → 6 に軽減。", effect: { type: "gateDR", value: 4 } },
  { id: "mermaidBond", name: "人魚との縁", cat: "深淵の恵み", cost: 12, req: null,
    desc: "人魚の祝福の効果量 +10%、持続 +4ターン。", effect: { type: "blessingBoost", value: 0.10 } },
  { id: "mermaidBond2", name: "人魚との誓約", cat: "深淵の恵み", cost: 22,
    reqAll: ["mermaidBond", "gateWard", "shopDiscount", "scrapYield"],
    desc: "道中のイベント全ての効果が一段と高まる証。人魚の祝福の効果量 さらに +10%。",
    effect: { type: "blessingBoost", value: 0.10 } },

  // ── 深淵の力 / 深淵の殻 ── 2026-11-21 追加。後半まで残響片の使い道が続く高コストの一本道
  // (ダンジョンローグの「スキルを集めるほど深く潜れる」構造に合わせる)。以前のスキルツリーは
  // 合計約640で、残響片2倍の広告を見ても見なくても後半には取り切ってしまい、広告で残響片を
  // 増やす意味が薄かった。敵の伸び(ROOKIE_MERCY_END)はこれらを取っていく前提で調整している。
  // 到達した海域で1段ずつ解放する(序盤で一気に取って崖を飛ばせないように)。
  ...(() => {
    const ROMAN = ["I", "II", "III", "IV", "V"];
    const COST = ABYSS_SKILL_COST;
    const lines = [
      { key: "abyssPow", name: "深淵の力", cat: "火力", per: 0.06, type: "allDmgPct", text: (v, t) => `全クルーの与ダメージ +${v}%(この系統の合計+${t}%)。` },
      { key: "abyssHull", name: "深淵の殻", cat: "生存", per: 0.07, type: "maxHpPct", text: (v, t) => `全クルーの最大HP +${v}%(この系統の合計+${t}%)。` },
    ];
    return lines.flatMap((L) => ROMAN.map((roman, i) => ({
      id: `${L.key}${i + 1}`, name: `${L.name}${roman}`, cat: L.cat, cost: COST[i],
      req: i === 0 ? null : `${L.key}${i}`, unlock: { zone: 4 + i },
      desc: `${L.text(Math.round(L.per * 100), Math.round(L.per * 100 * (i + 1)))}海域${4 + i}に到達で解放。`,
      effect: { type: L.type, value: L.per },
    })));
  })(),
];
const SKILL_BY_ID = Object.fromEntries(SKILL_TREE.map((s) => [s.id, s]));
const SKILL_CATS = [...new Set(SKILL_TREE.map((s) => s.cat))];

// 解放条件(到達海域)を満たしているか。unlock.zone: 最深到達の海域番号(1〜10)以上で解放。
function skillUnlocked(skill, meta) {
  const z = skill.unlock?.zone;
  if (z == null) return true;
  // 主を倒して次の海域が開いた時点(checkpoint)で「到達」とみなす。以前は bestDepth だけを見ていて、
  // 開いた海域に実際に潜って記録が更新されるまで解放されなかった。
  return Math.max(Math.floor(((meta?.bestDepth || 1) - 1) / 10) + 1, Math.min(meta?.checkpoint || 1, 10)) >= z;
}
const skillUnlockText = (skill) => (skill.unlock?.zone ? `海域${skill.unlock.zone}に到達すると解放されます。` : "");
function skillPrereqsMet(skill, skills) {
  if (skill.reqAll) return skill.reqAll.every((id) => !!skills?.[id]);
  if (skill.req) return !!skills?.[skill.req];
  return true;
}
// 前提スキルの一覧と、それぞれ習得済みかどうか(reqAll/req どちらも)。姉妹作ダンジョン
// ローグの「前提が複数あるスキルで何が足りないか分からない」対策を取り込んだもの。
// 深海戦航はスキルツリーの全ノードを常に名前付きで表示する設計(ネタバレ防止の
// 「???」隠蔽が無い)ため、姉妹作の最終版と違って前提の名前を隠す必要が無く、常に
// フルで返してよい。
function skillPrereqList(skill, skills) {
  const ids = skill.reqAll || (skill.req ? [skill.req] : []);
  return ids.map((id) => ({ id, name: SKILL_BY_ID[id]?.name || id, owned: !!skills?.[id] }));
}

/* ------------------------------------------------------------
   スキルツリーの円環レイアウト ― 中心(残響核)から6系統が枝分かれして
   外側へ広がる配置をワールド座標(px, 原点=中心)で1回だけ計算する。
   SKILL_TREE は静的データなので、モジュール読み込み時に一度だけ求めればよい。
------------------------------------------------------------ */
const SK_CAT_META = {
  "火力":       { icon: Flame,      color: "var(--danger)" },
  "生存":       { icon: HeartPulse, color: "var(--ok)" },
  "探索":       { icon: Compass,    color: "var(--cyan)" },
  "編成":       { icon: Anchor,     color: "var(--sk-party)" },
  "継承":       { icon: Gem,        color: "var(--amber)" },
  "深淵の恵み": { icon: Sparkles,   color: "var(--sk-blessing)" },
};
// スキル単位のアイコン。専用アイコン素材が無いため、効果の系統ごとに手持ちのアイコンを
// 割り当てて視認性を出す(同カテゴリでも枝によって見た目が変わるようにする)。
function skillIconFor(s) {
  if (s.effect?.type === "elemDmg") {
    return { [DMG.KIN]: Shield, [DMG.THR]: Flame, [DMG.EM]: Zap, [DMG.SON]: AudioLines, [DMG.BIO]: HeartPulse }[s.effect.element] || Sparkles;
  }
  if (s.id === "weakEdge" || s.id === "titanSeal" || s.id.startsWith("abyssPow")) return Crosshair;
  if (s.id.startsWith("hull") || s.id.startsWith("abyssHull")) return Shield;
  if (s.id === "battleHeal") return HeartPulse;
  if (s.id.startsWith("wardSeed") || s.id === "lowHp") return Shield;
  if (s.id === "toxinWard") return Droplet;
  if (s.id === "primeSkill") return Zap;
  if (s.id === "endure") return Anchor;
  if (s.id.startsWith("bag") || s.id.startsWith("storage")) return Package;
  if (s.id === "relicFloor") return Gem;
  if (s.id === "wreckLuck") return Sparkles;
  if (s.id.startsWith("signalSense")) return Rss;
  if (s.id === "chartRead") return Compass;
  if (s.id === "scanBook") return Radar;
  if (s.id.startsWith("party")) return Anchor;
  if (s.id.startsWith("pack")) return Package;
  if (s.cat === "継承") return Gem;
  if (s.id.startsWith("scrapYield")) return Cpu;
  if (s.id.startsWith("shopDiscount")) return Package;
  if (s.id === "gateWard") return Shield;
  if (s.id.startsWith("mermaidBond")) return Sparkles;
  return SK_CAT_META[s.cat]?.icon || Sparkles;
}
// 文字列からシード値を作る簡易ハッシュ(FNV-1a)。スキルIDから決定的な乱数を作るために使う
// (Math.random だと、ページを開き直すたびにツリーの形が変わってしまう)。
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// mulberry32: シード付き疑似乱数生成器。同じ文字列からは毎回同じ数列が得られる。
function seededRandom(seed) {
  let a = seed;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const SK_EDGE_LEN = 58;      // 前提→次をつなぐ枝1本あたりの目標の長さ
const SK_EDGE_JITTER = 20;   // 枝ごとにこの範囲で伸び縮みさせ、非対称な見た目を作る
const SK_HUB_LEN = 78;       // 中心(核)から各系統の根(root)までの目標距離
const SK_MIN_SEP = 56;       // ノード同士の最低中心間距離(px)。重なり防止の要。
const SK_REPEL_K = 16;       // ノード同士の反発力の強さ
const SK_GRAVITY_K = 0.022;  // 中心へ寄せる弱い引力(反発だけだと際限なく広がってしまうため)
const SK_ITERS = 600;        // 力学シミュレーションの反復回数
const SK_EDGE_K = 0.06;         // 主たる前提(parentOf)とのバネの強さ
const SK_EDGE_K_RELATED = 0.022; // reqAllで複数の前提を持つ場合、主以外とのバネは弱くする
                                  // (関連はあるが、主系統の階層・形は崩さない程度の緩い引力)
// スキルツリーの配置 ― 中心(残響核)から枝分かれして広がる、非対称な配置をワールド座標
// (px, 原点=中心)で1回だけ計算する。SKILL_TREE は静的データなので、モジュール読み込み時に
// 一度だけ求めればよい。
// 以前は「カテゴリごとに均等な角度の扇+同心円の輪」という幾何学的に整いすぎたレイアウト
// だったため、「もっと非対称で、間隔も開けた」見た目にしたいという要望を受け、前提→次を
// バネ、ノード同士を反発力とみなす簡易な力学シミュレーション(force-directed graph)で
// 配置し直した。初期位置はカテゴリごとの大まかな方角+決定的な乱数のジッターから始め、
// シミュレーションで重なりをほどきながら自然な間隔へ収束させる。
function buildSkillLayout() {
  const cats = SKILL_CATS;
  const n = cats.length;
  const parentOf = {};   // id -> 主たる前提(階層・初期半径の計算に使う。従来通り1つだけ)
  const allReqOf = {};   // id -> その前提すべて(reqAll の場合は複数。線を全部引くために使う)
  const edges = []; // { a, b, len, k } — a/b はスキルID、根は "__hub__" につながる

  cats.forEach((cat) => {
    const list = SKILL_TREE.filter((s) => s.cat === cat);
    const ids = new Set(list.map((s) => s.id));
    const childOf = {};
    list.forEach((s) => {
      const parents = (s.reqAll || (s.req ? [s.req] : [])).filter((x) => ids.has(x));
      allReqOf[s.id] = parents;
      const p = parents[0] || null;
      parentOf[s.id] = p;
      if (p) (childOf[p] = childOf[p] || []).push(s.id);
    });
    const hasParent = new Set(Object.values(childOf).flat());
    const roots = list.filter((s) => !hasParent.has(s.id)).map((s) => s.id);
    roots.forEach((r) => {
      const rnd = seededRandom(hashStr(r + "_hub"));
      edges.push({ a: "__hub__", b: r, len: SK_HUB_LEN + (rnd() - 0.5) * SK_EDGE_JITTER });
    });
    list.forEach((s) => {
      // 複数の前提(reqAll)を持つスキル(例: 全属性の極意を求める「弱点看破の徹底」)は、
      // 主たる前提(parentOf、階層・初期半径の基準)には通常のバネを、それ以外の前提には
      // 弱いバネを追加する。「関連があるという感じは出したいが、線が重なるくらいなら
      // 前後関係(厳密な階層上の位置)が多少ずれても構わない」という方針で、主系統の
      // ツリー形状を崩さない範囲で緩く引き寄せるだけにしてある。
      allReqOf[s.id].forEach((reqId) => {
        const isPrimary = reqId === parentOf[s.id];
        const rnd = seededRandom(hashStr(s.id + "_" + reqId + "_edge"));
        const len = (isPrimary ? SK_EDGE_LEN : SK_EDGE_LEN * 1.3) + (rnd() - 0.5) * 2 * SK_EDGE_JITTER;
        edges.push({ a: reqId, b: s.id, len, k: isPrimary ? undefined : SK_EDGE_K_RELATED });
      });
    });
  });

  // 中心(hub)から何ホップ離れているか(初期半径の見積りに使う)
  const depth = {};
  function depthOf(id) {
    if (depth[id] != null) return depth[id];
    const p = parentOf[id];
    const d = p ? depthOf(p) + 1 : 1;
    depth[id] = d;
    return d;
  }
  SKILL_TREE.forEach((s) => depthOf(s.id));

  // 初期位置: カテゴリごとの基準角(12時から時計回りに均等)+決定的なジッター。
  // 完全にランダムな初期配置だと枝同士が絡まりやすいため、大まかな方角だけは
  // カテゴリで揃えておき、シミュレーションで細部をほどく。
  const pos = { __hub__: { x: 0, y: 0 } };
  cats.forEach((cat, ci) => {
    const baseAngle = -90 + (360 / n) * ci;
    const list = SKILL_TREE.filter((s) => s.cat === cat);
    list.forEach((s, i) => {
      const rnd = seededRandom(hashStr(s.id + "_init"));
      const angleJitter = (rnd() - 0.5) * 34;
      const spread = (i - (list.length - 1) / 2) * 7;
      const radiusJitter = (rnd() - 0.5) * 32;
      const d = depth[s.id];
      const r = SK_HUB_LEN + (d - 1) * SK_EDGE_LEN + radiusJitter;
      const angle = baseAngle + spread + angleJitter;
      const rad = (angle * Math.PI) / 180;
      pos[s.id] = { x: Math.cos(rad) * r, y: Math.sin(rad) * r };
    });
  });

  // 力学シミュレーション: 全ノード対に反発力、前提→次のエッジにバネ力、中心への弱い
  // 引力(重力)を同時に働かせ、毎回全ノードをまとめて動かす(順序依存のブレを防ぐ)。
  const allIds = SKILL_TREE.map((s) => s.id);
  for (let iter = 0; iter < SK_ITERS; iter++) {
    const disp = {};
    allIds.forEach((id) => { disp[id] = { x: 0, y: 0 }; });

    for (let i = 0; i < allIds.length; i++) {
      for (let j = i + 1; j < allIds.length; j++) {
        const ai = allIds[i], bi = allIds[j];
        const a = pos[ai], b = pos[bi];
        let dx = a.x - b.x, dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1e-4) { dx = (i - j) % 2 === 0 ? 0.05 : -0.05; dy = 0.05; d2 = dx * dx + dy * dy; }
        const d = Math.sqrt(d2);
        const force = (SK_MIN_SEP * SK_MIN_SEP * SK_REPEL_K) / d2;
        const fx = (dx / d) * force, fy = (dy / d) * force;
        disp[ai].x += fx; disp[ai].y += fy;
        disp[bi].x -= fx; disp[bi].y -= fy;
      }
    }

    edges.forEach((e) => {
      const a = pos[e.a], b = pos[e.b];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const diff = d - e.len;
      const k = e.k ?? SK_EDGE_K;
      const fx = (dx / d) * diff * k, fy = (dy / d) * diff * k;
      if (e.a !== "__hub__") { disp[e.a].x += fx; disp[e.a].y += fy; }
      disp[e.b].x -= fx; disp[e.b].y -= fy;
    });

    allIds.forEach((id) => {
      disp[id].x -= pos[id].x * SK_GRAVITY_K;
      disp[id].y -= pos[id].y * SK_GRAVITY_K;
    });

    allIds.forEach((id) => { pos[id] = { x: pos[id].x + disp[id].x, y: pos[id].y + disp[id].y }; });
  }

  let maxRadius = 0;
  allIds.forEach((id) => { maxRadius = Math.max(maxRadius, Math.hypot(pos[id].x, pos[id].y)); });

  const catCentroid = {};
  cats.forEach((cat) => {
    const list = SKILL_TREE.filter((s) => s.cat === cat);
    const sx = list.reduce((a, s) => a + pos[s.id].x, 0) / list.length;
    const sy = list.reduce((a, s) => a + pos[s.id].y, 0) / list.length;
    catCentroid[cat] = { x: sx, y: sy };
  });

  return { pos, parentOf, allReqOf, catCentroid, maxRadius };
}
const SKILL_LAYOUT = buildSkillLayout();

// effect.type の合計値(filter で element などを絞る)
function skillEffectTotal(skills, type, filter) {
  let sum = 0;
  for (const s of SKILL_TREE) {
    if (!skills?.[s.id] || !s.effect || s.effect.type !== type) continue;
    if (filter && !filter(s.effect)) continue;
    sum += s.effect.value || 0;
  }
  return sum;
}
const skillHas = (skills, type) => skillEffectTotal(skills, type) > 0;
// 構造的効果を集計。{ bag, relicFloor, carryBonus, crewSlots, start:[itemId...] }
function skillStructural(skills) {
  const out = { bag: 0, relicFloor: 0, carryBonus: 0, crewSlots: 0, storageBonus: 0, start: [] };
  for (const s of SKILL_TREE) {
    if (!skills?.[s.id] || !s.struct) continue;
    if (s.struct.bag) out.bag += s.struct.bag;
    if (s.struct.relicFloor) out.relicFloor = Math.max(out.relicFloor, s.struct.relicFloor);
    if (s.struct.carryBonus) out.carryBonus += s.struct.carryBonus;
    if (s.struct.crewSlots) out.crewSlots += s.struct.crewSlots;
    if (s.struct.storageBonus) out.storageBonus += s.struct.storageBonus;
    if (s.struct.start) out.start.push(s.struct.start);
  }
  return out;
}
// 船内ストレージ(meta.carried)の総容量。種類を問わない共通プールとして1つの数で数える。
const storageCapOf = (meta) => (meta?.storageCap || 50) + skillStructural(meta?.skills).storageBonus;
// 編成枠(基本3人・スキルツリーで最大8人まで拡張)
const PARTY_BASE = 3, PARTY_MAX = 8;
const partyCap = (skills) => Math.min(PARTY_MAX, PARTY_BASE + skillStructural(skills).crewSlots);
// 出航編成の再抽選1回あたりの残響片コスト。無料だと「狙った編成が出るまで押し続ける」が
// 成立してしまいランダム性の意味が薄れるため、スキルツリーと同じ通貨で少額の対価を課す。
const CREW_REROLL_COST = 2;
// スキルツリー再設計時、失効スキルの分だけ残響片を全額還元する
// 世代2の再設計で廃止されたスキルの「当時のコスト」。migrateSkillTree の全額還元に使う。
// 現在の SKILL_TREE には既に存在しないため、還元額を正しく計算するにはここに残しておく必要がある。
const LEGACY_SKILL_COST = {
  // 回収の余裕 IX〜XX(20段階版で存在した上位ティア。8段階版への縮小で廃止)
  carryFloor9: 56, carryFloor10: 64, carryFloor11: 72, carryFloor12: 81, carryFloor13: 90,
  carryFloor14: 100, carryFloor15: 110, carryFloor16: 121, carryFloor17: 132, carryFloor18: 144,
  carryFloor19: 156, carryFloor20: 169,
};
function migrateSkillTree(meta) {
  if ((meta.skillTreeGen || 1) >= SKILLTREE_GEN) return { ...meta, skillTreeGen: SKILLTREE_GEN };
  const owned = Object.keys(meta.skills || {}).filter((id) => meta.skills[id]);
  const orphan = owned.filter((id) => !SKILL_BY_ID[id]);
  if (orphan.length === 0) return { ...meta, skillTreeGen: SKILLTREE_GEN };
  // 廃止時点で実際に支払っていたコストを全額還元する(一律の少額還元だと、高コストだった
  // 上位ティアを購入済みのプレイヤーだけ大きく損をしてしまう)。記録が無い未知のIDは
  // 念のため安全側の少額(6)にフォールバックする。
  const refund = orphan.reduce((sum, id) => sum + (LEGACY_SKILL_COST[id] ?? 6), 0);
  const skills = { ...meta.skills };
  orphan.forEach((id) => { delete skills[id]; });
  return { ...meta, skills, shards: (meta.shards || 0) + refund, skillTreeGen: SKILLTREE_GEN, skillRefund: refund };
}

// 名簿(meta.roster)を、旧「type:rarity」キー形式から現行の「type」単独キー形式へ変換する。
// 以前は名簿がレアリティ別の枠(最大8×5=40枠)を持っていたが、実際のクルー絵は職種ごとに
// 1種類しか無いためレアリティ枠を廃止した。この変換をしないと、旧セーブの "harpoon:elite"
// のようなキーが現行コードの CREW_TYPES[type] 判定に一致せず、名簿から静かに消えてしまう
// (プレイヤーには「所持していたクルーが消えた」ように見える不具合になる)。何度実行しても
// 安全(冪等)。
function migrateCrewRoster(meta) {
  const roster = meta.roster || [];
  const newRoster = [];
  const seen = new Set();
  for (const r of roster) {
    const type = typeof r === "string" ? r.split(":")[0] : r;
    if (CREW_TYPES[type] && !seen.has(type)) { seen.add(type); newRoster.push(type); }
  }
  return { ...meta, roster: newRoster };
}

// クルー永続レベル(meta.crewLevels)の廃止に伴う一回限りの移行。各職種のレベルの合計分を
// 残響片として全額還元し、crewLevels フィールド自体は削除する(1レベル=1残響片。旧仕様の
// 強化画面で支払ったアーティファクトの価値をできるだけ単純に引き継ぐための換算で、
// 厳密な等価換算ではない)。crewLevelsRefunded フラグで一度だけ実行し、以後は何もしない
// (冪等)。
function migrateCrewLevelsToShards(meta) {
  if (meta.crewLevelsRefunded) {
    if (!meta.crewLevels) return meta;
    const { crewLevels: _drop, ...rest } = meta;
    return rest;
  }
  const crewLevels = meta.crewLevels || {};
  const refund = Object.values(crewLevels).reduce((sum, lv) => sum + Math.max(0, lv || 0), 0);
  const { crewLevels: _drop, ...rest } = meta;
  return { ...rest, shards: (meta.shards || 0) + refund, crewLevelsRefunded: true };
}

/* ------------------------------------------------------------
   永続データ
------------------------------------------------------------ */
const SAVE_KEY = "deep-sea-dungeon-save-v1";
const GAME_KEY = "deep-sea-dungeon-game-v1";
// スキルツリーを再設計(回収の余裕を20段→8段に縮小、primeSkillの移動、被弾軽減II/救難感度II
// の追加など)したため世代を1つ進める。migrateSkillTree() が旧世代で購入済みだった
// 廃止スキル(carryFloor9〜20 等)分の残響片を自動で全額還元する。
const SKILLTREE_GEN = 2;
// デバッグ機能そのものの一時停止スイッチ。ユーザー指示で一旦すべて無効化した
// (true に戻せば、下の端末判定に従ってデバッグ機能が復活する)。
const DEBUG_FEATURES_ENABLED = false;
// デバッグ端末(native が document 生成前に注入 / URL に ?debug でも可)
const DEBUG = DEBUG_FEATURES_ENABLED && (typeof window !== "undefined" &&
  (window.__IS_DEBUG__ === true || /[?&]debug\b/.test(window.location?.search || "")));
const DEFAULT_META = {
  roster: [],
  // 初期の遺物枠は1(スキル「遺物の常備」で3まで拡張)。序盤から遺物を複数運用できると
  // 難易度が遺物ガチャ次第になりすぎるため、最初は控えめにしてある。
  // 既存セーブは loadMeta() の {...DEFAULT_META, ...saved} マージで保存済みの値が
  // 優先されるため、この変更で既存プレイヤーの枠が遡って減ることはない。
  relicSlots: 1,
  carrySlots: 1,
  bonusHp: 0,
  dives: 0, deaths: 0, bestDepth: 1, clears: 0, checkpoint: 1,
  // 船内ストレージ(帰還・全滅時に持ち帰った物をまとめて保管する場所)の上限。
  // 潜航1回で実際に持ち出せる数(carryN/relicN、装備・消耗品と遺物で別枠)とは別物で、
  // こちらは1つの共通プールとして種類を問わず数える。スキルツリーで拡張できる。
  storageCap: 50,
  carried: [],
  // 遺物は帰還すると(鍛冶専用の)強化素材という1種類の数へ統一して変換される
  // (詳細は relicMaterialValue / forgeGear を参照)。
  forgeMaterial: 0,
  scanned: {},
  // ── 観測記録(図鑑) ──
  seen: {},          // { [bookId]: true }  遭遇済み
  relicSeen: {},     // { [relicId]: true } 手に入れたことのある遺物(遺物の記録)
  partyPick: null,   // 出航編成で前回選んだ人数(null なら上限まで)
  specimens: {},     // { [bookId]: n }     採取した標本の数
  zoneCompRewarded: {}, // { [zoneIdx]: true } 図鑑コンプ報酬の受領済み
  // 主(ボス)が記憶結晶を落とした海域(0-indexed)。各海域の主が記憶結晶を落とすのは最初の1回だけ
  // (ダンジョンローグの「苔の心臓」と同じ。何度倒しても重複して手に入らない)。
  bossShardZones: [],
  // ── スキルツリー ──
  shards: 0,         // 残響片
  skills: {},        // { [skillId]: true }
  skillTreeGen: SKILLTREE_GEN,
  // ── アイテム保護 ──
  protectRare: true,
  protectHeals: false,
  // 地点を離れる前に、未回収の戦利品(g.drops)があれば確認を挟むか。既定 ON。
  // OFF にすると、確認なしでそのまま置いていく(拾い忘れの確認が煩わしいプレイヤー向け)。
  confirmLeaveDrops: true,
  // ── 広告(リワード共通・1日3回) ──
  rewardAd: null,    // { date, count }
  // ── 珊瑚の祠 ──
  shrineSlot: null,    // 最後に挑戦した時間帯("2026-12-01#morning")
  shrineSeenMax: 0,    // これまでに見た最大時刻(時計の巻き戻しの見分け)
  shrineReward: null,  // 受け取りが残っている報酬 { converted: [], reward2x }
};
// 遺物をストレージの個別アイテムから「強化素材」という1種類の数へ統一したため、旧セーブの
// meta.carried に残っている遺物アイテムは、そのレア度ぶんの強化素材へ一度だけ変換して除去する。
function migrateRelicsToMaterial(meta) {
  const relics = (meta.carried || []).filter((it) => it.kind === "relic");
  if (relics.length === 0) return meta;
  const gained = relics.reduce((sum, r) => sum + relicMaterialValue(r), 0);
  return {
    ...meta,
    carried: meta.carried.filter((it) => it.kind !== "relic"),
    forgeMaterial: (meta.forgeMaterial || 0) + gained,
  };
}
async function loadMeta() {
  try {
    const s = localStorage.getItem(SAVE_KEY);
    if (s) {
      let parsed;
      try {
        parsed = JSON.parse(s);
      } catch (parseErr) {
        // 壊れたセーブを握りつぶして消す前に、生テキストを別キーへ退避する(サポート対応・
        // 手動復旧用。握りつぶすだけだと、壊れた原因の調査も復旧も一切できなくなる)。
        try { localStorage.setItem(SAVE_KEY + ".corrupt_backup", s); } catch (e2) {}
        return { ...DEFAULT_META };
      }
      const migrated = migrateRelicsToMaterial(migrateCrewLevelsToShards(migrateCrewRoster(migrateSkillTree({ ...DEFAULT_META, ...parsed }))));
      // migrateSkillTree(廃止スキルの削除・残響片の還元)/ migrateCrewRoster(名簿の
      // type:rarity → type 変換)/ migrateCrewLevelsToShards(crewLevels 廃止に伴う残響片
      // 還元)/ migrateRelicsToMaterial(遺物アイテム廃止に伴う強化素材への還元)の結果は
      // ここで確定させて保存する。保存せず React state だけに乗せていると、
      // 変換された直後に他の操作を何もしないままアプリを終了した場合に変換結果が失われ、
      // 次回起動時にまた同じ旧形式から移行することになる(各変換は冪等だが、保存を怠ると
      // 毎回同じ変換をやり直す無駄が生じるだけでなく、旧形式のままの meta がどこかで
      // 再度書き込まれた場合に上書きされて消える窓ができてしまう)。
      const rosterChanged = JSON.stringify(migrated.roster) !== JSON.stringify(parsed.roster || []);
      const levelsRefunded = migrated.crewLevelsRefunded && !parsed.crewLevelsRefunded;
      const relicsMigrated = (parsed.carried || []).some((it) => it.kind === "relic");
      if (migrated.skillTreeGen !== (parsed.skillTreeGen || 1) || rosterChanged || levelsRefunded || relicsMigrated) {
        await saveMeta(migrated);
      }
      return migrated;
    }
  } catch (e) {}
  return { ...DEFAULT_META };
}
async function saveMeta(m) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(m)); } catch (e) {}
}

/* ------------------------------------------------------------
   リワード広告 — 枠(復活/2倍物資)ごとに独立した1日の回数上限。
   一般的な放置・カジュアル系アプリの目安(1枠あたり3〜6回、合計15〜20回/日)に合わせて
   1枠あたり1日6回とした(復活6+2倍物資6+インタースティシャル6=合計18回/日)。
   以前は復活・2倍物資が1つの共有プール(合計3回)で、枠ごとの回数としてはかなり少なかった。
   2026-11-08: 「2倍物資」は視聴タイミング(表示条件)を未調整のまま頻発しうるため、
   他の枠より抑えて1日5回に変更(下のREWARD_AD_DAILY_LIMIT_BY_CONTEXT参照)。
------------------------------------------------------------ */
const REWARD_AD_DAILY_LIMIT = 6;
// 2026-11-21: 2倍物資は「スキルを集めるために広告を見る」構造の中心にした(ボス撃破=海域突破の
// 画面でも出し、異常個体・通常戦闘から記憶結晶が出る)。1日の上限は5回のまま据え置く(指示による)。
const REWARD_AD_DAILY_LIMIT_BY_CONTEXT = { double: 5 };
const rewardAdDailyLimit = (context) => REWARD_AD_DAILY_LIMIT_BY_CONTEXT[context] ?? REWARD_AD_DAILY_LIMIT;
// 日付境界は JST 固定(端末のタイムゾーンに依存させない)。以前は端末のローカル日付だった
// ため、端末のタイムゾーンを変えるだけで1日の視聴上限がリセットできてしまっていた。
const rewardAdTodayKey = () => {
  const d = new Date(Date.now() + 9 * 3600_000);
  return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
};
const rewardAdUsesLeft = (meta, context) => {
  const ra = meta?.rewardAd;
  const count = ra && ra.date === rewardAdTodayKey() ? (ra.counts?.[context] || 0) : 0;
  return Math.max(0, rewardAdDailyLimit(context) - count);
};
const consumeRewardAdUse = (meta, context) => {
  const today = rewardAdTodayKey();
  const ra = meta?.rewardAd;
  const prevCounts = ra && ra.date === today ? (ra.counts || {}) : {};
  const counts = { ...prevCounts, [context]: (prevCounts[context] || 0) + 1 };
  return { ...meta, rewardAd: { date: today, counts } };
};

/* ------------------------------------------------------------
   珊瑚の祠 — いつでも開いている祠。朝・昼・夜の時間帯ごとに1回ずつ挑戦できる(潜航とは別枠)。
   ダンジョンローグの「宝樹の祠」と同じ仕組み(2026-12-01)。灯り海月をすくうと潮の真珠が1つ
   手に入り、持出枠+1 か 残響片+1 に変えられる。報酬2倍の広告は「物資2倍」と同じ1日5回の枠を使う
   (スキルの通貨は渋くする方針のため、祠のために広告の回数を増やさない)。
   決まった期間だけ、祠の名前を変える(SHRINE_PERIODS)。報酬は変えない。
   時刻の改ざんはソフト方式で防ぐ: これまで見た最大時刻(meta.shrineSeenMax)より端末の時計が
   前に戻ったら、本来の時刻に追いつくまで挑戦させない(ペナルティなし)。
------------------------------------------------------------ */
const SHRINE_JST_OFFSET = 9 * 3600_000;   // 日付の境目は JST 固定(端末のタイムゾーンに依存させない)
const SHRINE_CLOCK_SKEW = 120_000;        // 時計の揺らぎの許容(2分)
const SHRINE_TURNS = 3;                   // 灯り海月が留まるターン数
// 時間帯(JST)。from〜to 時。夜は翌朝5時まで(0〜5時は前の日の夜として数える)。
const SHRINE_SLOTS = [
  { id: "morning", label: "朝", from: 5, to: 11 },
  { id: "noon",    label: "昼", from: 11, to: 17 },
  { id: "night",   label: "夜", from: 17, to: 29 },
];
const SHRINE_DAY_START_H = 5; // 時間帯の1日は朝5時に始まる
const shrineSlotAt = (t) => {
  const shifted = t + SHRINE_JST_OFFSET - SHRINE_DAY_START_H * 3600_000;
  const day = new Date(shifted).toISOString().slice(0, 10);
  const h = new Date(shifted).getUTCHours() + SHRINE_DAY_START_H; // 5〜28
  const idx = SHRINE_SLOTS.findIndex((x) => h >= x.from && h < x.to);
  const slot = SHRINE_SLOTS[idx];
  return { slot, next: SHRINE_SLOTS[(idx + 1) % SHRINE_SLOTS.length], key: `${day}#${slot.id}` };
};
const slotHourLabel = (h) => `${h >= 24 ? "翌" : ""}${h % 24}:00`;
const slotRangeLabel = (x) => `${slotHourLabel(x.from)}〜${slotHourLabel(x.to)}`;
// 今日(朝5時に始まる1日)の時間表。過ぎた時間帯 / いまの時間帯 / これからの時間帯
function shrineTimetable(st) {
  const cur = SHRINE_SLOTS.indexOf(st.slot);
  return SHRINE_SLOTS.map((x, i) => ({
    ...x,
    state: i < cur ? "past" : i > cur ? "later" : st.claimedSlot ? "done" : st.clockBack ? "wait" : "now",
  }));
}
// 名前を変える期間の一覧(JST。古い順)。start 〜 last の日(last の日の終わりまで)。次の期間はここに1件足す。
const SHRINE_PERIODS = [
  { start: "2026-12-25", last: "2027-01-03", name: "年末年始の祠開き" },
].map((p) => ({
  ...p,
  named: true,
  startMs: Date.parse(`${p.start}T00:00:00+09:00`),
  endMs: Date.parse(`${p.last}T00:00:00+09:00`) + 86400_000, // この時刻より前まで
  startLabel: p.start.slice(5).replace("-", "."),
  endLabel: p.last.slice(5).replace("-", "."),
}));
const SHRINE_DEFAULT_PERIOD = { name: null, named: false };
const shrinePeriodAt = (now) => SHRINE_PERIODS.find((p) => now >= p.startMs && now < p.endMs) || SHRINE_DEFAULT_PERIOD;
function shrineStatus(meta) {
  const now = Date.now();
  const clockBack = now < (meta?.shrineSeenMax || 0) - SHRINE_CLOCK_SKEW;
  const { slot, next, key } = shrineSlotAt(now);
  // meta.shrineSlot には、最後に挑戦した時間帯("2026-12-01#morning")を入れる。
  const claimedSlot = meta?.shrineSlot === key;
  return { now, clockBack, period: shrinePeriodAt(now), slot, next, slotKey: key, claimedSlot,
    available: !clockBack && !claimedSlot };
}
// 見た最大時刻を前へ進める(巻き戻しを見分ける基準)
const touchShrineSeen = (meta) => ({ ...meta, shrineSeenMax: Math.max(meta?.shrineSeenMax || 0, Date.now()) });
// いまの時間帯の挑戦を確定する
const commitShrineSlot = (meta) => ({ ...touchShrineSeen(meta), shrineSlot: shrineSlotAt(Date.now()).key });
// 祠の報酬2倍の広告が使う回数の枠(物資2倍と共通)
const SHRINE_AD_POOL = "double";
function saveGameState(g) {
  try {
    const slim = { ...g, floats: [], hitId: null, busy: false };
    localStorage.setItem(GAME_KEY, JSON.stringify(slim));
  } catch (e) {}
}
function loadGameState() {
  try {
    const s = localStorage.getItem(GAME_KEY);
    if (!s) return null;
    try {
      return JSON.parse(s);
    } catch (parseErr) {
      // 壊れた中断セーブを握りつぶして消す前に、生テキストを別キーへ退避する(meta と同様)。
      try { localStorage.setItem(GAME_KEY + ".corrupt_backup", s); } catch (e2) {}
      return null;
    }
  } catch (e) { return null; }
}
function clearGameState() {
  try { localStorage.removeItem(GAME_KEY); } catch (e) {}
}

/* ------------------------------------------------------------
   スタイル — 観測コンソール風HUD
   深藍 × 生体発光シアン × 等幅数値 (1作目の和風とは別系統)
------------------------------------------------------------ */
const CSS = `
:root {
  --abyss: #030711;
  --hull: rgba(10, 22, 36, .82);
  --hull-2: rgba(14, 30, 46, .9);
  --line: rgba(120, 190, 220, .18);
  --line-2: rgba(120, 190, 220, .34);
  --ink: #dff0f6;
  --ink-dim: #8fa9ba;
  --ink-dimmer: #869aa8;
  --cyan: #4fd6e8;
  --cyan-soft: rgba(79, 214, 232, .28);
  --amber: #ffd27f;
  --danger: #ff7b6b;
  --ok: #6fe0a8;
  --sk-party: #c58cff;
  --sk-blessing: #ff9ecb;
  --mono: 'Chivo Mono', ui-monospace, monospace;
  --sans: 'Zen Kaku Gothic New', system-ui, sans-serif;
  --display: 'Shippori Mincho', 'Zen Kaku Gothic New', serif;
  --tech: 'Orbitron', 'Chivo Mono', ui-monospace, monospace;
}
* { box-sizing: border-box; margin: 0; padding: 0;
    -webkit-user-select: none; user-select: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    /* タッチ操作前提のアプリなのでスクロールバーは常に非表示にする(実機では元々
       ほとんど出ないが、デスクトップブラウザでの確認時などに見た目を汚さないため)。
       スクロール自体(overflow:auto/scroll)は無効化しない。 */
    scrollbar-width: none; -ms-overflow-style: none; }
*::-webkit-scrollbar { display: none; width: 0; height: 0; }
img { -webkit-user-drag: none; pointer-events: none; }
button { font-family: inherit; touch-action: manipulation; }

html, body { height: 100%; overflow-x: hidden; background: var(--abyss); }

/* iPad 等の横幅が大きい画面では、スマホ向けの密度・ボタン配置をそのまま保ったまま
   中央に程よい幅で表示し、左右は演出用の余白にする(要素が間延びしたり、ボタンが
   画面端まで引き伸ばされて逆に押しにくくなるのを防ぐ)。 */
.sd-root {
  min-height: 100vh; width: 100%; max-width: 560px; margin: 0 auto;
  background: var(--abyss); color: var(--ink);
  font-family: var(--sans); position: relative; overflow-x: hidden;
  display: flex; flex-direction: column; align-items: center;
}
.sd-bg { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
.sd-bg svg, .sd-bg canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.sd-bg-photo { position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: center 30%; opacity: .92;
  filter: saturate(.92) brightness(.82); }
.sd-scan { position: fixed; inset: 0; z-index: 1; pointer-events: none;
  background: repeating-linear-gradient(180deg, rgba(120,190,220,.03) 0 1px, transparent 1px 3px);
  mix-blend-mode: screen; }
/* 気泡が画面下から立ちのぼる演出 */
.sd-bubbles { position: fixed; inset: 0; z-index: 1; pointer-events: none; overflow: hidden; }
.sd-bubble { position: absolute; bottom: -30px; border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, rgba(223,240,246,.85), rgba(79,214,232,.25) 55%, rgba(79,214,232,0) 78%);
  box-shadow: inset 0 0 4px rgba(255,255,255,.5);
  animation-name: sdBubbleRise; animation-timing-function: ease-out; animation-iteration-count: infinite; }
.sd-bubble.img { background-size: contain; background-repeat: no-repeat; background-position: center; box-shadow: none; }
/* 経由点を作らず0%→100%を単一区間にすることで、途中(画面中央付近)で
   減速→再加速するような不自然な引っ掛かりを無くす。ease-out なので
   減速そのものは終盤(画面上部・水面に近づく所)でだけ自然に起こる。
   また下端での滞留(不透明度0のまま留まる時間)も短くして「泡だまり」に見えないようにする。 */
@keyframes sdBubbleRise {
  0%   { transform: translate(0, 0) scale(.7); opacity: 0; }
  4%   { opacity: .8; }
  85%  { opacity: .6; }
  100% { transform: translate(var(--drift), -108vh) scale(1.1); opacity: 0; }
}
/* 深度上昇の瞬間だけ、数秒間ぼこぼこっと溢れるバースト気泡(1回限りで消える)。
   animation-fill-mode: forwards が無いと、1回限りの再生が終わった瞬間にブラウザが
   アニメ適用前の素の見た目(transform無し・不透明度1)に戻してしまい、画面外まで
   昇りきって消えたはずの泡が bottom:-30px の位置(画面下端)に実体として再び見える
   実バグになる(終端キーフレームの opacity:0 のまま止めることで解消する)。 */
.sd-bubble.burst { animation-name: sdBubbleBurst; animation-timing-function: ease-out; animation-iteration-count: 1; animation-fill-mode: forwards; }
@keyframes sdBubbleBurst {
  0%   { transform: translate(0, 0) scale(.5); opacity: 0; }
  6%   { opacity: 1; }
  82%  { opacity: .7; }
  100% { transform: translate(var(--drift), -112vh) scale(1.15); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) { .sd-bubbles { display: none; } }
.sd-vig { position: fixed; inset: 0; z-index: 1; pointer-events: none;
  background: radial-gradient(ellipse 88% 66% at 50% 40%, transparent 42%, rgba(1,3,8,.72) 100%); }
/* 深度が変わった瞬間だけ画面中央に約2秒出す「100m → 200m」表示。
   薄いグラデーションのガラス板のようなスタイリッシュな見た目にする。 */
.sd-depth-notice { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%) scale(.9);
  z-index: 25; pointer-events: none; display: flex; align-items: center; gap: 12px;
  font-family: var(--tech); font-size: 22px; font-weight: 600; letter-spacing: .12em;
  padding: 14px 28px; border-radius: 18px;
  background: linear-gradient(135deg, rgba(79,214,232,.14), rgba(197,140,255,.12));
  box-shadow: 0 0 0 1px rgba(223,240,246,.22), 0 10px 44px rgba(79,214,232,.16), 0 0 70px rgba(197,140,255,.14);
  backdrop-filter: blur(8px) saturate(1.4); -webkit-backdrop-filter: blur(8px) saturate(1.4);
  opacity: 0; animation: sdDepthNotice 2s cubic-bezier(.16,.8,.3,1) forwards; }
.sd-depth-notice .val { background: linear-gradient(135deg, #dff0f6, #4fd6e8 55%, #c58cff);
  -webkit-background-clip: text; background-clip: text; color: transparent; }
.sd-depth-notice .arrow { color: rgba(223,240,246,.5); font-size: .78em; }
@keyframes sdDepthNotice {
  0%   { opacity: 0; transform: translate(-50%, -50%) scale(.90); }
  10%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  82%  { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.035); }
}

/* 2026-11-12: 海域(ステージ)そのものが切り替わった瞬間だけ挟む専用のカット演出。
   深度ゲージの小さい通知(sd-depth-notice、毎回出る)とは別物で、画面全体を覆い、
   タップでも早送り(スキップ)できるようにする。z-indexはスキルツールチップ(80)より
   高くし、万一の重なりでも必ず最前面に出す。 */
.sd-zone-cut { position: fixed; inset: 0; z-index: 90; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 10px; text-align: center;
  background: #020510; cursor: pointer;
  animation: sdZoneCutFade 2.8s cubic-bezier(.2,.7,.2,1) forwards; }
.sd-zone-cut .zc-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .4; }
.sd-zone-cut .zc-vig { position: absolute; inset: 0;
  background: radial-gradient(ellipse 80% 60% at 50% 50%, transparent 30%, rgba(2,5,16,.88) 100%); }
.sd-zone-cut .zc-num { position: relative; font-family: var(--mono); font-size: 13px; letter-spacing: .4em;
  color: var(--cyan); text-shadow: 0 0 16px rgba(79,214,232,.6); }
.sd-zone-cut .zc-name { position: relative; font-family: var(--display); font-weight: 700;
  font-size: clamp(30px, 9vw, 52px); letter-spacing: .14em; color: var(--ink);
  text-shadow: 0 0 40px rgba(79,214,232,.4); }
.sd-zone-cut .zc-depth { position: relative; font-family: var(--mono); font-size: 12px;
  letter-spacing: .2em; color: var(--ink-dimmer); }
.sd-zone-cut .zc-line { position: relative; width: 120px; height: 1px;
  background: linear-gradient(90deg, transparent, var(--cyan-soft), transparent); margin: 4px 0; }
@keyframes sdZoneCutFade {
  0%   { opacity: 0; }
  10%  { opacity: 1; }
  80%  { opacity: 1; }
  100% { opacity: 0; }
}

.sd-stage { position: relative; z-index: 2; width: 100%; max-width: 560px;
  min-height: 100vh; display: flex; flex-direction: column;
  /* Dynamic Island / ノッチを避けるため safe-area-inset-top を使用 */
  padding: calc(env(safe-area-inset-top, 0px) + 6px) 10px 14px; }

/* 潜航画面は画面全体をスクロールさせず、スクロールは敵領域(.sd-field)の中だけに閉じ込める */
.sd-root-dive { height: 100dvh; overflow: hidden; }
.sd-root-dive .sd-stage { min-height: 0; height: 100dvh; padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 10px + 84px); }
/* 下部タブバー(HomeTabBar、position:fixed、約84px)を表示しない画面・場面では、
   そのぶんの下余白を確保しない。確保したままだと、ログやフッターボタンの下に
   意味のない空白ができてしまう(実バグ)。 */
.sd-root-dive .sd-stage.sd-stage-no-tabbar { padding-bottom: calc(env(safe-area-inset-bottom, 0px) + 10px); }
.sd-root-dive .sd-field { flex: 1 1 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
/* 行動ボタン(攻撃・技・収納)を、クルー一覧のすぐ下・ログより上に置く。
   マークアップの並びは変えず、表示順序だけを flex order で入れ替える。
   技ボタンを押した後は敵をタップして対象を選ぶ必要があるため、行動ボタンは
   画面最下部(ログの下)ではなく敵表示に近い位置に置き、ボタン→対象選択の
   移動距離を短くする(ログは読むだけで操作は要らないので最下部でよい)。 */
.sd-root-dive .sd-stage > .sd-field { order: 1; }
.sd-root-dive .sd-stage > .sd-crew { order: 2; }
.sd-root-dive .sd-stage > .sd-acts { order: 3; margin-top: 6px; }
.sd-root-dive .sd-stage > .sd-log { order: 4; }

/* ── 上部テレメトリ ── */
.sd-tele { display: flex; align-items: center; gap: 8px; padding: 8px 12px; margin-bottom: 10px;
  border: 1px solid var(--line); border-radius: 14px; background: var(--hull);
  font-family: var(--mono); font-size: 11px; letter-spacing: .06em; color: var(--ink-dim);
  flex-wrap: wrap; }
.sd-tele .sd-zone { color: var(--cyan); font-weight: 700; letter-spacing: .1em; font-family: var(--tech); }
.sd-tele .sd-depth { color: var(--ink); font-size: 14px; font-weight: 600; font-family: var(--tech); }
.sd-tele .sd-sep { width: 1px; height: 14px; background: var(--line); flex-shrink: 0; }
/* 潜航画面のテレメトリ行だけ: 左=進捗(見るだけで操作は不要)、中央=海域名+深度
   (今どこで・どれだけ深いか、一番見る頻度が高い情報)、右=設定(滅多に押さないので
   上部でも支障がない)の3カラムにする。配置の意図がそのまま並び順の理由になるよう
   固定する。 */
.sd-tele.sd-tele-3col { display: grid; grid-template-columns: 1fr auto 1fr; flex-wrap: nowrap; }
.sd-tele-l { justify-self: start; display: flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden; }
.sd-tele-c { justify-self: center; display: flex; align-items: baseline; gap: 8px; white-space: nowrap; }
.sd-tele-r { justify-self: end; }
.sd-chart-next { grid-column: 1 / -1; color: var(--cyan); font-size: 11px; line-height: 1.4; }
.sd-tele-settings { display: flex; align-items: center; justify-content: center; width: 26px; height: 26px;
  border: 1px solid var(--line-2); border-radius: 8px; background: rgba(120,190,220,.08); color: var(--ink-dim);
  cursor: pointer; flex-shrink: 0; }
.sd-tele-settings:active { border-color: var(--cyan); color: var(--cyan); }
.sd-tele-settings.on { border-color: var(--cyan); color: var(--cyan); }
.sd-nodes { display: flex; gap: 5px; align-items: center; }
.sd-nd { width: 14px; height: 4px; background: rgba(120,190,220,.2); border-radius: 3px; }
.sd-nd.done { background: var(--cyan); box-shadow: 0 0 6px var(--cyan-soft); }
.sd-nd.now { background: var(--amber); box-shadow: 0 0 8px rgba(255,210,127,.5); }

/* ── 深度ゲージ(左端) ── */
.sd-gauge { position: fixed; left: 6px; top: 50%; transform: translateY(-50%); z-index: 3;
  width: 20px; height: 40vh; border-left: 1px solid var(--line);
  display: flex; flex-direction: column; justify-content: space-between; padding: 2px 0; }
.sd-gauge span { font-family: var(--mono); font-size: 7px; color: var(--ink-dimmer);
  letter-spacing: .04em; padding-left: 4px; }
.sd-gauge .sd-cursor { position: absolute; left: -3px; width: 6px; height: 6px;
  background: var(--amber); box-shadow: 0 0 8px rgba(255,210,127,.7); transition: top .5s ease; }

/* ── 敵スキャン領域 ── */
.sd-field { display: flex; align-items: center; align-content: center; justify-content: center;
  gap: 10px; flex-wrap: wrap; padding: 10px 0 10px; min-height: 160px; flex: 1; position: relative; }
/* 2026-11-12: 戦闘以外の単一イベントカード(関所・残骸等)は上寄せにする。縦中央寄せのまま
   カードが画面より高くなると、中央寄せの性質上scrollTop=0でも上半分が見えない
   (真ん中あたりから表示されたように見える)ため。 */
.sd-field.top { align-items: flex-start; align-content: flex-start; }

/* ── ボス戦シネマ表示(大きく見せつつ、ログ等を圧迫しないようレイアウト予約は控えめに。
   画像自体はそれより大きく置き、入り切らない分は overflow:hidden で下側だけ見切れさせる) ── */
.sd-field.hasboss { align-items: flex-end; align-content: flex-end; padding-top: 40vh; padding-bottom: 8px; }
.sd-boss-cinema { position: absolute; top: -12px; left: 50%; transform: translateX(-50%);
  width: 100vw; height: 50vh; z-index: 0; pointer-events: none;
  display: flex; align-items: flex-start; justify-content: center; overflow: hidden; }
.sd-boss-cinema img { height: 100%; width: auto; max-width: 150%; object-fit: contain; display: block;
  filter: drop-shadow(0 12px 46px rgba(0,0,0,.72)) drop-shadow(0 0 34px rgba(255,210,127,.16));
  animation: sdBossBreath 6.5s ease-in-out infinite; }
@keyframes sdBossBreath { 0%,100% { transform: scale(1) translateY(0); } 50% { transform: scale(1.045) translateY(6px); } }
/* HPバー等の情報カードは常にボス画像より手前(裏に隠れない)に出す */
.sd-enemy.boss.cinema { width: 300px; margin-top: 0; background: rgba(6,16,22,.72); backdrop-filter: blur(3px);
  position: relative; z-index: 1; }
.sd-enemy.boss.cinema .sd-eicon { display: none; }
@media (max-width: 560px) {
  .sd-boss-cinema { height: 44vh; }
  .sd-field.hasboss { padding-top: 34vh; }
  .sd-enemy.boss.cinema { width: 88vw; }
}
.sd-enemy { position: relative; width: 150px; padding: 8px 6px 10px; text-align: center;
  border: 1px solid var(--line); background: var(--hull); cursor: default; border-radius: 16px;
  overflow: visible;
  transition: border-color .16s ease, transform .16s ease, box-shadow .16s ease; }
.sd-enemy.aim { cursor: crosshair; }
.sd-enemy.aim:hover { border-color: var(--amber); transform: translateY(-2px);
  box-shadow: 0 0 0 1px var(--amber), 0 8px 20px rgba(0,0,0,.5); }
.sd-enemy.good { border-color: var(--amber); box-shadow: 0 0 14px rgba(255,210,127,.28); }
.sd-enemy.good::before, .sd-enemy.good::after { border-color: var(--amber); }
.sd-enemy.dead { opacity: 0; transform: scale(.86); pointer-events: none; transition: all .45s ease; }
.sd-enemy.anom { border-color: var(--amber); box-shadow: 0 0 20px rgba(255,210,127,.34); }
.sd-enemy.boss { width: 220px; }
.sd-enemy.hit { animation: sdJolt .3s ease; }
@keyframes sdJolt { 0%,100% { transform: translateX(0); } 30% { transform: translateX(-5px); } 70% { transform: translateX(4px); } }
.sd-eicon { display: inline-flex; padding: 0; margin-bottom: 2px; margin-top: -14px;
  overflow: visible; }
.sd-eicon img { filter: drop-shadow(0 3px 10px rgba(0,0,0,.6)); }
.sd-ename { font-size: 11.5px; font-weight: 700; letter-spacing: .03em; }
.sd-enemy.anom .sd-ename, .sd-enemy.boss .sd-ename { color: var(--amber); }
.sd-bar { height: 5px; background: rgba(0,0,0,.55); margin-top: 6px; overflow: hidden; border-radius: 4px; }
.sd-bar i { display: block; height: 100%; background: var(--cyan); transition: width .3s ease; border-radius: 4px; }
.sd-bar.boss i { background: linear-gradient(90deg, var(--danger), var(--amber)); }
.sd-hpnum { font-family: var(--mono); font-size: 11.5px; color: var(--ink-dimmer); margin-top: 3px; letter-spacing: .05em; }
/* height を固定(min-height ではなく)し overflow:hidden にすることで、弱点/耐性/状態異常
   タグがどれだけ増えても(ボスなど)カードの高さが絶対に変わらないようにする。4個を超える分は
   EnemyCard 側で数秒おきに切り替えて表示する(ページング)ので、情報自体は失われない。 */
/* 2026-11-11: 文字サイズの底上げ(8.5px→11px)でタグ1行の実高さが増え、固定40pxでは
   2行目が数px見切れる(クリップされる)ようになっていたため、48pxへ広げた。 */
.sd-tags { display: flex; justify-content: center; align-content: flex-start;
  gap: 3px; margin-top: 5px; flex-wrap: wrap; height: 48px; overflow: hidden; position: relative; }
.sd-tag { font-family: var(--mono); font-size: 11px; padding: 2px 6px; letter-spacing: .05em; border: 1px solid; border-radius: 6px; }
.sd-tag.w { color: var(--amber); border-color: rgba(255,210,127,.45); }
.sd-tag.r { color: var(--ink-dimmer); border-color: rgba(120,190,220,.22); }
.sd-tag.q { color: var(--ink-dim); border-color: rgba(120,190,220,.22); border-style: dashed; }
.sd-tag.st { color: var(--danger); border-color: rgba(255,123,107,.4); }
.sd-tag-page { position: absolute; right: 0; bottom: 0; font-family: var(--mono); font-size: 7.5px;
  color: var(--ink-dimmer); letter-spacing: .05em; }

/* 通常戦闘で敵が3体以上出る編成は、3体が1行に収まるようカードを小さくする(ボス戦は対象外)。
   既定サイズ(150px)のままだと3体合計で画面幅を超え、狭い端末では折り返してしまう。 */
.sd-field.compact { gap: 8px; }
.sd-enemy.compact { width: 104px; padding: 6px 4px 8px; }
.sd-enemy.compact .sd-eicon { margin-top: -8px; }
.sd-enemy.compact .sd-ename { font-size: 12px; }
.sd-enemy.compact .sd-hpnum { font-size: 11px; }
.sd-enemy.compact .sd-tags { height: 32px; gap: 2px; }
.sd-enemy.compact .sd-tag { font-size: 7.5px; padding: 1px 4px; }
@media (max-width: 380px) {
  .sd-enemy.compact { width: 90px; }
}

/* 浮遊ダメージ */
.sd-float { position: absolute; left: 50%; top: 4%; transform: translateX(-50%);
  font-family: var(--mono); font-weight: 600; pointer-events: none; z-index: 6;
  animation: sdRise .95s ease forwards; white-space: nowrap; text-shadow: 0 2px 8px rgba(0,0,0,.8); }
@keyframes sdRise { 0% { opacity: 0; transform: translate(-50%, 6px) scale(.85); }
  20% { opacity: 1; transform: translate(-50%, -3px) scale(1.1); }
  100% { opacity: 0; transform: translate(-50%, -38px) scale(1); } }

/* ── クルー3枠 ── */
.sd-crew { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.sd-cc { position: relative; padding: 8px 10px; border: 1px solid var(--line);
  background: var(--hull); text-align: left; transition: border-color .16s ease, box-shadow .16s ease; }
.sd-cc.active { border-color: var(--cyan); box-shadow: 0 0 0 1px var(--cyan-soft), 0 0 16px rgba(79,214,232,.16); }
.sd-cc.down { opacity: .42; }
.sd-cc.acted { opacity: .58; }
.sd-cc .sd-cname { font-size: 11.5px; font-weight: 700; margin: 2px 0 1px; line-height: 1.25; }
.sd-cc .sd-crole { font-family: var(--mono); font-size: 11px; color: var(--ink-dim); letter-spacing: .04em; }
.sd-cc .sd-chp { font-family: var(--mono); font-size: 11.5px; color: var(--ink-dim); margin-top: 4px; letter-spacing: .04em; }
.sd-cbar { height: 5px; background: rgba(0,0,0,.5); margin-top: 3px; overflow: hidden; border-radius: 4px; }
.sd-cbar i { display: block; height: 100%; background: var(--ok); transition: width .3s ease; border-radius: 4px; }
.sd-cbar.low i { background: var(--danger); }
.sd-badge { position: absolute; top: 7px; right: 8px; font-family: var(--mono); font-size: 11px;
  letter-spacing: .06em; color: var(--ink-dimmer); }
.sd-badge.cd { color: var(--amber); }
.sd-chip { display: inline-block; font-family: var(--mono); font-size: 11px; padding: 0 5px;
  border: 1px solid var(--line-2); border-radius: 5px; color: var(--ink-dim); margin-right: 2px; letter-spacing: .05em; }

/* ── 行動バー ── */
.sd-acts { display: flex; flex-direction: column; gap: 5px; margin-top: 5px; }
.sd-acts-sub { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.sd-acts-main { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.sd-btn { font-family: var(--sans); font-size: 12px; font-weight: 700; letter-spacing: .08em;
  cursor: pointer; background: transparent; color: var(--ink);
  border: 1px solid var(--line-2); padding: 10px 16px; transition: all .16s ease;
  min-height: 44px; border-radius: 12px; }
.sd-btn:active:not(:disabled) { border-color: var(--cyan); color: var(--cyan); }
.sd-btn.pri { background: var(--cyan); border-color: var(--cyan); color: #04121a; }
.sd-btn.pri:active { background: #6fe3f2; color: #04121a; }
.sd-btn.amber { border-color: var(--amber); color: var(--amber); }
.sd-btn.amber:active { background: rgba(255,210,127,.14); }
.sd-btn.on { border-color: var(--amber); color: var(--amber); background: rgba(255,210,127,.14); }
/* 2026-11-10: 姉妹作のUI視認性レビューを取り込み、小さいボタンも最低11px/40pxに引き上げ、
   無効時もラベルが読める濃さ(.32→.45)にした。 */
.sd-btn.sm { padding: 7px 11px; font-size: 11px; letter-spacing: .05em; min-height: 40px; }
.sd-btn:disabled { opacity: .45; cursor: default; box-shadow: none; }
/* 大ボタン: 攻撃・スキル用 */
.sd-btn-lg { min-height: 56px; padding: 8px 6px; font-size: 15px; letter-spacing: .12em;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; width: 100%; }
.sd-btn-lg-sub { font-size: 11.5px; font-weight: 400; letter-spacing: .05em; opacity: 0.65; font-family: var(--mono); }
/* 照準中(対象選択中)のボタンを強調 — 押せば今の照準を破棄してもう一方へすり替わる */
.sd-btn-lg.aiming { border-color: var(--amber); box-shadow: 0 0 0 1px var(--amber), 0 0 14px rgba(255,210,127,.28); }
.sd-prompt { font-family: var(--mono); font-size: 11px; color: var(--amber); letter-spacing: .06em; }

/* ── ログ ── */
.sd-log { margin-top: 8px; padding: 7px 12px; border: 1px solid var(--line); background: var(--hull);
  font-family: var(--mono); font-size: 12px; color: var(--ink-dim); line-height: 1.8;
  min-height: 58px; max-height: 96px; overflow-y: auto; -webkit-overflow-scrolling: touch;
  display: flex; flex-direction: column; border-radius: 12px; }
.sd-log b { color: var(--cyan); font-weight: 600; }
.sd-log .cur { color: var(--ink); }

/* ── オーバーレイ ── */
.sd-ov { position: fixed; inset: 0; z-index: 30; display: flex; align-items: flex-start; justify-content: center;
  background: rgba(2,5,12,.88); backdrop-filter: blur(4px); overflow-y: auto;
  padding: calc(env(safe-area-inset-top, 0px) + 12px) 12px calc(env(safe-area-inset-bottom, 0px) + 16px);
  animation: sdFade .3s ease; }
/* sd-fs-root(装備・スキルツリー等の全画面パネル)は z-index:60。その中から開く
   確認・選択ポップアップ(装着先選択・回復対象選択・破棄確認 等)は必ずそれより
   手前に出す必要があるため、.top は60を超える値にする(以前50のままだった時、
   装備画面から開く「誰に装着するか選ぶ」ポップアップが装備画面の後ろに隠れて
   見えなくなる不具合があった)。 */
.sd-ov.top { z-index: 70; }
.sd-ov-inner { display: flex; align-items: flex-start; justify-content: center;
  width: 100%; margin: auto 0; }
@keyframes sdFade { from { opacity: 0; } to { opacity: 1; } }
.sd-sheet { width: 100%; max-width: 680px; padding: 18px 18px 16px;
  border: 1px solid var(--line-2); background: linear-gradient(180deg, var(--hull-2), var(--hull));
  border-radius: 22px; }
/* 収納シートは外枠を固定し、中身だけスクロール */
.sd-ov-scroll { overflow: hidden; align-items: center; }
.sd-ov-scroll .sd-ov-inner { max-height: 100%; }
.sd-sheet-scroll { max-height: calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 28px);
  overflow-y: auto; -webkit-overflow-scrolling: touch; }
/* スクロールするポップアップの見出し行(タイトル・バツボタン)を、スクロールしても
   常に上部に留める。sticky はスクロールする祖先要素(.sd-sheet-scroll、または
   ヘッダーごと親の .sd-ov がスクロールする場合はその内側)に対して効く。
   sd-sheet の余白をはみ出して端まで塗るため負のマージンで打ち消し、
   スクロールしてきた本文がヘッダーの下に隠れて見えないよう背景も不透明にする。 */
.sd-sheet-head { position: sticky; top: 0; z-index: 2; margin: -18px -18px 12px;
  padding: 18px 18px 10px; background: var(--hull-2); border-radius: 22px 22px 0 0;
  border-bottom: 1px solid var(--line); }
/* 帰還確認(NewGameReviewOverlay)は×ボタンを置かないため、本文とスクロール領域を
   分ける線も不要(見出し単体なら線で区切るほどの段差が無い)。 */
.sd-sheet-head.noline { border-bottom: none; }
.sd-sheet h2 { font-family: var(--display); font-weight: 700; font-size: 17px; letter-spacing: .16em; color: var(--cyan); }
.sd-sheet .sd-sub { color: var(--ink-dim); font-size: 12px; margin: 7px 0 14px; line-height: 1.85; }
.sd-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); gap: 7px; }
.sd-cell { padding: 10px; border: 1px solid var(--line); background: rgba(6,14,24,.7);
  text-align: left; cursor: pointer; position: relative; color: var(--ink); width: 100%;
  transition: border-color .15s ease, box-shadow .15s ease; border-radius: 14px;
  display: flex; flex-direction: column; }
.sd-cell:active { border-color: var(--line-2); }
.sd-cell.on { border-color: var(--amber); box-shadow: 0 0 0 1px rgba(255,210,127,.4); }
.sd-cell .sd-nm { font-size: 12px; font-weight: 700; margin: 4px 0 2px; line-height: 1.35; }
.sd-cell .sd-mt { font-family: var(--mono); font-size: 11.5px; color: var(--ink-dim); line-height: 1.6; min-height: 30px; }
.sd-cell .sd-hint { font-family: var(--mono); font-size: 11.5px; margin-top: 3px; }
.sd-cell .sd-act { font-family: var(--mono); font-size: 11.5px; color: var(--cyan); margin-top: auto; padding-top: 6px; letter-spacing: .07em; }
.sd-rar { font-size: 12px; font-weight: 800; letter-spacing: .02em; line-height: 1;
  display: inline-block; padding: 3px 7px; border-radius: 6px; white-space: nowrap;
  border: 1px solid rgba(4,18,26,.55); text-shadow: 0 1px 0 rgba(255,255,255,.25); }
.sd-rows { display: flex; gap: 8px; justify-content: flex-end; margin-top: 14px; flex-wrap: wrap; }
/* 本体をスクロールさせつつ、決定ボタンの行だけ画面下部に固定表示するための汎用クラス
   (出航編成など、一覧が長くなりがちな画面で「潜航する」等の決定ボタンを毎回スクロール
   せず押せるようにする)。 */
.sd-scroll-body { flex: 1 1 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.sd-fixed-footer { flex-shrink: 0; padding: 10px 2px calc(env(safe-area-inset-bottom,0px) + 14px);
  background: linear-gradient(180deg, transparent, var(--abyss) 30%); }
.sd-note { font-family: var(--mono); font-size: 12px; color: var(--danger);
  border: 1px solid rgba(255,123,107,.35); padding: 7px 11px; margin-top: 10px; line-height: 1.6;
  border-radius: 10px; }
.sd-hr { height: 1px; background: var(--line); margin: 12px 0; }
/* 帰還確認(NewGameReviewOverlay)の持ち帰り選択。カードを並べる .sd-grid/.sd-cell と違い、
   アイコンだけをずらっと並べ、タップで選択トグル+直下に詳細(名前・説明)を表示する。 */
.sd-review-icons { display: flex; flex-wrap: wrap; gap: 8px; }
.sd-review-icon { width: 48px; height: 48px; border-radius: 12px; position: relative;
  border: 1.5px solid var(--line); background: rgba(6,14,24,.7); cursor: pointer;
  display: flex; align-items: center; justify-content: center; }
.sd-review-icon.on { border-color: var(--rc, var(--amber)); box-shadow: 0 0 0 1px var(--rc, var(--amber)); }
.sd-review-icon.sel { box-shadow: 0 0 0 2px var(--ink); }
.sd-review-icon .chk { position: absolute; right: -4px; bottom: -4px; width: 16px; height: 16px;
  border-radius: 50%; background: var(--rc, var(--amber)); color: #04121a; font-size: 12px; font-weight: 800;
  display: flex; align-items: center; justify-content: center; }
.sd-review-peek { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 10px 12px;
  border: 1px solid var(--line-2); border-radius: 12px; background: rgba(6,14,24,.6); }
.sd-review-peek .nm { font-size: 12px; font-weight: 700; }
.sd-review-peek .mt { font-family: var(--mono); font-size: 12px; color: var(--ink-dim); margin-top: 2px; }
.sd-review-peek .pk { font-family: var(--mono); font-size: 12px; white-space: nowrap; margin-left: auto; }
.sd-lab { font-family: var(--mono); font-size: 11.5px; color: var(--ink-dimmer);
  letter-spacing: .14em; margin: 10px 0 7px; border-left: 2px solid var(--line-2); padding-left: 6px; }
/* 倍率などの数値比較を見せる簡易テーブル(遊び方タブ用)。 */
.sd-tbl { width: 100%; border-collapse: collapse; font-size: 11px; }
.sd-tbl th { font-family: var(--mono); font-size: 11.5px; color: var(--ink-dimmer); font-weight: 600;
  text-align: left; letter-spacing: .08em; padding: 5px 8px; border-bottom: 1px solid var(--line-2); }
.sd-tbl td { padding: 6px 8px; border-bottom: 1px solid var(--line); font-family: var(--mono); }
.sd-tbl tr:last-child td { border-bottom: none; }

/* ── タイトル ── */
.sd-title { position: relative; z-index: 2; min-height: 100vh; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 14px; text-align: center; padding: 20px; }
.sd-title h1 { font-family: var(--mono); font-weight: 300; font-size: clamp(32px, 8vw, 72px);
  letter-spacing: .28em; text-indent: .28em; color: var(--ink);
  text-shadow: 0 0 50px rgba(79,214,232,.32); line-height: 1.1; }
.sd-title .sd-en { font-family: var(--display); font-weight: 700; font-size: 15px; letter-spacing: .5em;
  text-indent: .5em; color: var(--cyan); }
.sd-title .sd-lead { color: var(--ink-dim); font-size: 12px; line-height: 2.0; }
.sd-title .sd-stat { font-family: var(--mono); font-size: 12px; color: var(--ink-dimmer); letter-spacing: .07em; line-height: 1.9; }

/* ── 案内 ── */
.sd-coach { position: fixed; left: 12px; right: 12px; bottom: 16px; z-index: 40;
  max-width: 520px; margin: 0 auto; padding: 12px 15px;
  border: 1px solid var(--line-2); background: var(--hull-2); animation: sdFade .35s ease;
  border-radius: 16px; }
.sd-coach h4 { font-family: var(--mono); font-size: 11px; letter-spacing: .14em; color: var(--cyan); margin-bottom: 5px; }
.sd-coach p { font-size: 11.5px; color: var(--ink-dim); line-height: 1.8; }

/* ── エンディング ── */
.sd-credits { max-height: 44vh; overflow: hidden; position: relative; margin: 12px 0; }
.sd-credits-in { animation: sdScroll 44s linear forwards; line-height: 2.5; font-size: 12px; color: var(--ink-dim); }
.sd-credits-in h3 { font-family: var(--mono); color: var(--cyan); letter-spacing: .28em; margin: 22px 0 6px; font-weight: 400; font-size: 12.5px; }
@keyframes sdScroll { from { transform: translateY(44vh); } to { transform: translateY(-100%); } }

/* ── ゾーン選択 ── */
/* 横に並べず縦1列で下へスクロールする見た目にする(カード幅は画面幅いっぱい=以前の
   横並び時のおよそ2倍、高さは変えない)。 */
.sd-zone-grid { display: grid; grid-template-columns: 1fr; gap: 10px; margin: 10px 0; }
.sd-zone-cell { position: relative; overflow: hidden; padding: 16px 10px 12px; min-height: 118px;
  border: 1px solid var(--line); background: var(--hull); display: flex; flex-direction: column;
  align-items: center; justify-content: flex-end; gap: 1px;
  text-align: center; cursor: pointer; transition: all .16s ease; border-radius: 14px; }
.sd-zone-cell .zc-bg { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%;
  object-fit: cover; opacity: .55; }
.sd-zone-cell::after { content: ""; position: absolute; inset: 0; z-index: 1;
  background: linear-gradient(180deg, rgba(3,7,17,.15) 0%, rgba(3,7,17,.55) 55%, rgba(3,7,17,.9) 100%); }
.sd-zone-cell > * { position: relative; z-index: 2; }
.sd-zone-cell.locked { cursor: default; }
.sd-zone-cell.locked .zc-bg { opacity: .14; filter: grayscale(1); }
.sd-zone-cell.locked::after { background: rgba(3,7,17,.72); }
.sd-zone-cell:not(.locked):active { border-color: var(--cyan); transform: scale(.98); }
.sd-zone-cell .zc-en { font-family: var(--mono); font-size: 11px; color: var(--ink-dim); letter-spacing: .12em;
  text-shadow: 0 1px 3px rgba(0,0,0,.9); }
.sd-zone-cell .zc-name { font-size: 13px; font-weight: 800; margin: 3px 0 1px; text-shadow: 0 1px 4px rgba(0,0,0,.9); }
.sd-zone-cell .zc-depth { font-family: var(--mono); font-size: 11.5px; color: var(--ink); opacity: .85; text-shadow: 0 1px 3px rgba(0,0,0,.9); }
.sd-zone-cell .zc-lock { font-size: 20px; margin-bottom: 4px; }

@media (max-width: 480px) {
  .sd-gauge { display: none; }
  .sd-enemy { width: 110px; }
  .sd-enemy.boss { width: 160px; }
  .sd-cc .sd-cname { font-size: 12px; }
  .sd-cc .sd-crole { display: none; }
  .sd-tele .sd-sep { display: none; }
  .sd-title h1 { letter-spacing: .16em; text-indent: .16em; }
  .sd-grid { grid-template-columns: repeat(2, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .sd-credits-in { animation: none; }
  /* アニメーションを止めると44vhで静止したまま先が一切見れなくなるため、
     この設定の時だけ手でスクロールできるようにする(見切れて読めない状態を防ぐ)。 */
  .sd-credits { overflow-y: auto; -webkit-overflow-scrolling: touch; }
}

/* ── コンパクトクルー行(縦4×横2 = 最大8人・スクロールなし) ── */
.sd-crew { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px; }
/* 2026-12 ユーザー報告: 以前は幅380px以下で1列にしていたため、iPhone SE 等では
   4人で画面の大半、5人以上で行動ボタン・ログ・敵情報が画面外へ押し出され、ボス戦が
   進行不能になっていた。常に2列とし、5人以上は4列の小タイル(.dense)に切り替える。
   さらに潜航画面では、何人いてもクルー欄が画面の一定以上を占めないよう上限を設け、
   入り切らない分はクルー欄の中だけでスクロールさせる(行動ボタンは必ず画面内に残る)。 */
.sd-root-dive .sd-crew { flex-shrink: 0; max-height: 32dvh; overflow-y: auto; -webkit-overflow-scrolling: touch; }
.sd-crew.dense { grid-template-columns: repeat(4, 1fr); }
.sd-crew.dense .sd-cr { flex-direction: column; gap: 3px; padding: 6px 4px 5px; min-height: 0; border-radius: 12px; }
.sd-crew.dense .sd-cr-icon { width: 36px; height: 36px; }
.sd-crew.dense .sd-cr-icon img, .sd-crew.dense .sd-cr-icon svg { width: 38px !important; height: 38px !important; }
.sd-crew.dense .sd-rar-overlay { display: none; }
.sd-crew.dense .sd-cr-mid { width: 100%; align-items: center; }
.sd-crew.dense .sd-cr-name, .sd-crew.dense .sd-wchip { display: none; }
.sd-crew.dense .sd-cr-stat { width: 100%; flex-direction: column; gap: 2px; }
.sd-crew.dense .sd-cr-bar { width: 100%; max-width: none; flex: none; }
.sd-crew.dense .sd-cr-hp { font-size: 11px; }
.sd-cr-buff { position: absolute; top: 3px; right: 4px; font-family: var(--mono); font-size: 11px;
  color: var(--ok); line-height: 1; }
.sd-crew:not(.dense) .sd-cr-buff { display: none; }
/* 5人以上の時はボス画像の上余白も詰め、敵情報カードを見える位置に寄せる */
.sd-stage.crowded .sd-field.hasboss { padding-top: 16vh; }
.sd-stage.crowded .sd-boss-cinema { height: 30vh; }
/* ── ユニット詳細(敵・味方をタップ) ── */
.sd-uinfo-row { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; padding: 5px 0;
  border-bottom: 1px solid var(--line); line-height: 1.6; }
.sd-uinfo-row > span:first-child { color: var(--ink-dim); flex-shrink: 0; }
.sd-uinfo-row > span:last-child { text-align: right; }
.sd-cr { display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 8px;
  border: 1px solid var(--line); background: var(--hull); min-height: 54px;
  border-radius: 14px; overflow: visible; cursor: pointer; }
.sd-cr.active { border-color: var(--cyan); box-shadow: 0 0 0 1px var(--cyan-soft); }
.sd-cr.down { opacity: .32; }
.sd-cr.acted { opacity: .48; }
.sd-cr.empty { justify-content: center; opacity: .22; }
.sd-crew.picking .sd-cr.pick { cursor: pointer; opacity: 1; border-color: var(--ok);
  box-shadow: 0 0 0 1px var(--ok), 0 0 14px rgba(111,224,168,.3); }
.sd-crew.picking .sd-cr.pick:active { transform: scale(.985); }
.sd-cr-icon { position: relative; display: flex; align-items: center; justify-content: center;
  width: 44px; height: 44px; flex-shrink: 0; overflow: visible; }
.sd-cr-icon img, .sd-eicon img { filter: drop-shadow(0 2px 6px rgba(0,0,0,.5)); }
.sd-rar-overlay { position: absolute; left: 50%; bottom: -5px; transform: translateX(-50%);
  font-size: 11px; padding: 1px 4px; border-radius: 5px; white-space: nowrap;
  box-shadow: 0 1px 3px rgba(0,0,0,.55); z-index: 1; }
.sd-cr-mid { flex: 1; display: flex; flex-direction: column; gap: 3px; overflow: hidden; min-width: 0; }
.sd-cr-name { display: flex; align-items: baseline; gap: 6px; overflow: hidden; }
.sd-cr-nm { font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sd-wchip { flex-shrink: 0; font-family: var(--mono); font-size: 11px; font-weight: 700;
  padding: 1px 5px; border: 1px solid; border-radius: 5px; letter-spacing: .04em; }
.sd-cr-stat { display: flex; align-items: center; gap: 6px; }
.sd-cr-bar { flex: 1; height: 5px; background: rgba(0,0,0,.55); overflow: hidden; max-width: 90px; border-radius: 4px; }
.sd-cr-bar i { display: block; height: 100%; background: var(--ok); border-radius: 4px; }
.sd-cr-bar.low i { background: var(--danger); }
.sd-cr-hp { font-family: var(--mono); font-size: 11px; color: var(--ink-dimmer); white-space: nowrap; }
.sd-cr-cd { font-family: var(--mono); font-size: 11px; min-width: 30px; text-align: right; color: var(--ink-dimmer); }
.sd-cr-cd.cd { color: var(--amber); }
.sd-cr-cd.ok { color: var(--ok); }

/* ── スキルツールチップ ── */
/* 常に最前面(装備画面等の sd-fs-root=60、確認ポップアップの sd-ov.top=70 より上)に出す */
.sd-tip { position: fixed; inset: 0; z-index: 80; display: flex; align-items: flex-end;
  justify-content: center; padding: 0 12px 72px; background: rgba(2,5,12,.75);
  backdrop-filter: blur(3px); animation: sdFade .18s ease; }
.sd-tip-body { width: 100%; max-width: 520px; padding: 16px 18px 14px;
  border: 1px solid var(--line-2); background: var(--hull-2); border-radius: 20px; }
.sd-tip-name { font-family: var(--mono); font-size: 13px; letter-spacing: .16em;
  color: var(--amber); margin-bottom: 8px; }
.sd-tip-desc { font-size: 12px; color: var(--ink); line-height: 1.9; }
.sd-tip-tag { font-family: var(--mono); font-size: 11.5px; color: var(--cyan);
  letter-spacing: .1em; margin-top: 7px; }
.sd-tip-close { font-family: var(--mono); font-size: 11.5px; color: var(--ink-dimmer);
  margin-top: 11px; text-align: center; letter-spacing: .08em; }

/* ── ホームタブバー(タイトル画面下部に固定) ──
   以前は「観測記録・スキルツリー」がボタン列、設定だけ右上固定という別々の置き場だった。
   メイン/強化/スキル/図鑑/設定をすべて同格のタブとして画面最下部にまとめ、押しやすい
   位置に統一する。iPad 等の横幅が大きい画面でも sd-root と同じ中央寄せの幅に揃える。 */
.sd-hometabs { position: fixed; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 100%; max-width: 560px; z-index: 10; display: flex;
  border-top: 1px solid var(--line); background: rgba(3,7,17,.92); backdrop-filter: blur(6px);
  padding: 6px 4px calc(env(safe-area-inset-bottom,0px) + 6px); }
.sd-hometab { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 3px;
  font-family: var(--mono); font-size: 11.5px; letter-spacing: .04em; color: var(--ink-dimmer);
  background: transparent; border: none; padding: 6px 2px; cursor: pointer; position: relative; min-height: 48px; }
.sd-hometab.on { color: var(--cyan); }
.sd-hometab .sd-meta-badge { position: absolute; top: 2px; right: 18%; font-family: var(--mono); font-size: 11px; color: var(--amber); }
/* スキルツリー・図鑑等(.sd-fs-root.sd-fs-meta, z-index:65)を開いている間もタブバーを
   隠さないための一段高いz-index。装備・収納などの画面固有ポップアップ(.sd-fs-root無印,
   z-index:60)やモーダル確認(.sd-ov/.sd-ov.top)はこの対象ではない(overlay state を
   使わないため、このクラスは付かない)。 */
.sd-hometabs-top { z-index: 66; }
/* タブバー分、タイトル画面の下側コンテンツが隠れないよう余白を確保する */
.sd-title { padding-bottom: 84px; }

/* ── 図鑑(観測記録)── 海域一覧は「下へスクロールするほど深く沈んでいく」1本道にする。
   画像は縦長(3:4)のカードを縦に積んで scroll-snap で1枚ずつ止まるようにし、
   スクロール=潜降という体験そのものを選択UIにする。
   画像は不透明度を落とさずそのまま見せ、下端だけグラデーションで暗くして文字を読ませる
   (以前は画像全体を暗く透過させていたため、グレーの板のように見えてしまっていた)。 */
.sd-bst-descent { display: flex; flex-direction: column; gap: 12px; scroll-snap-type: y proximity; }
.sd-bst-zcard { position: relative; overflow: hidden; border: 1px solid var(--line); border-radius: 18px;
  aspect-ratio: 3 / 4; scroll-snap-align: start; cursor: pointer; text-align: left; color: var(--ink);
  display: flex; flex-direction: column; justify-content: flex-end; padding: 16px; background: var(--hull); }
.sd-bst-zcard.relic { aspect-ratio: auto; padding: 14px 16px; }
.sd-bst-zcard .zc-bg { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%; object-fit: cover; }
.sd-bst-zcard::after { content: ""; position: absolute; inset: 0; z-index: 1;
  background: linear-gradient(180deg, rgba(3,7,17,0) 45%, rgba(3,7,17,.55) 75%, rgba(3,7,17,.92) 100%); }
.sd-bst-zcard > * { position: relative; z-index: 2; }
.sd-bst-zcard:active { border-color: var(--cyan); }
.sd-bst-zcard .zdepth { position: absolute; top: 12px; left: 14px; z-index: 2; font-family: var(--mono);
  font-size: 11.5px; color: var(--ink-dim); letter-spacing: .1em; text-shadow: 0 1px 3px rgba(0,0,0,.9); }
.sd-bst-zcard .zn { font-size: 16px; font-weight: 800; text-shadow: 0 1px 6px rgba(0,0,0,.9); }
.sd-bst-zcard .zp { font-family: var(--mono); font-size: 12px; color: var(--ink-dim); margin-top: 4px; text-shadow: 0 1px 4px rgba(0,0,0,.9); }
.sd-bst-zcard .zc { color: var(--amber); }
/* 海域を開いた後(一覧・詳細どちらも): その海域の背景画像をパネル全体に敷く。
   .sd-fs-root は position:fixed なので、その直下に inset:0 で1枚敷くだけで
   常にパネル全面を覆い、スクロールしても切れたりズレたりしない。
   凝った演出(グラデーション・ぼかし)は付けず、単純に透過させるだけにする
   (端末によっては backdrop-filter が正しく描画されず灰色の板になることがあるため使わない)。
   以前は画像の不透明度を強く落としていたため、写真がほぼ見えず灰色の板のように
   見えてしまっていた。文字が読める最低限の暗さに留め、写真自体ははっきり見せる。 */
.sd-fs-bg { position: absolute; inset: 0; z-index: 0; width: 100%; height: 100%;
  object-fit: cover; opacity: .55; pointer-events: none; }
.sd-bst-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); gap: 7px; }
.sd-bst-cell { padding: 9px 6px; border: 1px solid var(--line); background: rgba(6,14,24,.32);
  border-radius: 12px; text-align: center; cursor: pointer; }
.sd-bst-cell.unseen { opacity: .5; cursor: default; }
.sd-bst-cell.boss { border-color: rgba(255,210,127,.4); }
.sd-bst-cell .bn { font-size: 12px; font-weight: 700; margin-top: 5px; line-height: 1.3; text-shadow: 0 1px 3px rgba(0,0,0,.8); }
.sd-bst-icon { display: inline-flex; padding: 2px; }
/* ── 鍛冶: 装備ピッカー(2026-11-10) ──
   以前は装備を縦に並べた横長の行(アイコン+名前+Lv+バー+上乗せ内訳を常時全部表示)で、
   1点あたりの専有面積が大きく一覧性が悪かった。「まず正方形くらいの小さいタイルでLvだけ
   分かる一覧を出し、選んだら素材の一覧に切り替わる」形に変更し、詳細(上乗せ内訳等)は
   選択後の帯(.sd-forge-picked)にだけ出すようにした。 */
.sd-forge-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; margin-bottom: 14px; }
.sd-forge-tile { position: relative; padding: 10px 6px 8px; border: 1px solid var(--line); background: rgba(6,14,24,.6);
  border-radius: 12px; text-align: center; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.sd-forge-tile.picked { border-color: var(--amber); box-shadow: 0 0 0 1px rgba(255,210,127,.4); }
.sd-forge-tile.maxed { opacity: .72; }
.sd-forge-tile .ft-nm { font-size: 11px; font-weight: 700; line-height: 1.25;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: 100%; }
/* 2026-11-21: 同じ名前の武器が複数並ぶと見分けがつかない(レビュー指摘)ため、
   アイコン+名前だけだった一覧にステータスの要約を1行追加した。 */
.sd-forge-tile .ft-stat { font-family: var(--mono); font-size: 11px; color: var(--ink-dim);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; width: 100%; }
.sd-forge-tile .ft-lv { font-family: var(--mono); font-size: 11px; color: var(--amber); letter-spacing: .03em; }
.sd-forge-tile .ft-lv.maxed { color: var(--ink-dimmer); }
.sd-forge-tile .ft-bar { width: 100%; height: 4px; background: rgba(0,0,0,.5); border-radius: 3px; overflow: hidden; }
.sd-forge-tile .ft-bar i { display: block; height: 100%; background: var(--amber); }
/* 鍛冶の素材(肥やし)一覧: 2026-11-10、「肥やしにするアイテムは全部アイコンだけでいい」
   という要望を受け、名前・説明文つきのCellから、アイコン+使用量バッジだけの
   小さいタイルに変更した(弱点タグ等と同じ、情報は最小限にする方針)。 */
.sd-forge-fuel-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
.sd-forge-fuel-tile { position: relative; width: 52px; height: 52px; padding: 0; flex-shrink: 0;
  border: 1px solid var(--line); background: rgba(6,14,24,.6); border-radius: 12px;
  display: flex; align-items: center; justify-content: center; cursor: pointer; }
.sd-forge-fuel-tile.on { border-color: var(--amber); box-shadow: 0 0 0 1px rgba(255,210,127,.4); }
.sd-forge-fuel-tile .ff-badge { position: absolute; right: -4px; bottom: -4px; min-width: 16px; height: 16px; padding: 0 3px;
  border-radius: 999px; background: var(--hull); border: 1px solid var(--line-2); color: var(--ink-dimmer);
  font-family: var(--mono); font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.sd-forge-fuel-tile.on .ff-badge { background: var(--amber); border-color: var(--amber); color: #04121a; }
.sd-party-size { display: inline-flex; align-items: center; gap: 6px; }
.sd-party-size .sd-btn { padding: 3px 10px; min-width: 30px; }
.sd-party-size .ps-n { font-family: var(--mono); font-size: 13px; font-weight: 700; color: var(--amber); min-width: 30px; text-align: center; letter-spacing: 0; }
.sd-forge-mat-use { display: flex; align-items: center; gap: 6px; margin-bottom: 10px; flex-wrap: wrap; }
.sd-forge-mat-use .sd-btn { padding: 6px 10px; min-width: 34px; }
.sd-forge-mat-use .fm-lab { font-size: 11.5px; color: var(--ink-dim); }
.sd-forge-mat-use .fm-n { font-family: var(--mono); font-size: 14px; font-weight: 700; min-width: 28px; text-align: center; }
/* ── 装着先/装着する物のピッカー(2026-11-11) ──
   以前は「誰に装着する?」の候補を、HPバー+現在装備名+ステータス内訳+専用ボタンの
   大きな詳細カードで並べていた。タップ即装着のアイコンタイルに統一し、クルーの
   空欄(未装備)アイコンをタップした時の「どれを装着する?」も同じ見た目で出す。 */
.sd-equip-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 8px; }
.sd-equip-tile { padding: 8px 4px; border: 1px solid var(--line); background: rgba(6,14,24,.6);
  border-radius: 12px; text-align: center; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.sd-equip-tile .eq-nm { font-size: 11px; font-weight: 700; line-height: 1.25; width: 100%;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sd-equip-tile .eq-bar { width: 100%; height: 4px; background: rgba(0,0,0,.5); border-radius: 3px; overflow: hidden; }
.sd-equip-tile .eq-bar i { display: block; height: 100%; background: var(--ok); }
.sd-equip-tile .eq-bar.low i { background: var(--danger); }
.sd-equip-tile .eq-cur { font-size: 11px; color: var(--ink-dimmer); width: 100%;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sd-equip-tile .eq-delta { font-size: 11px; font-weight: 700; font-family: var(--mono); }
/* 観測記録の詳細: 上部の大部分をモンスター画像にする「ヒーロー」表示。
   sd-fs-body の padding をはみ出して端まで塗る(sd-sheet-head と同じ負マージンの手法)。
   2026-11-10: 背後の海域背景画像(sd-fs-bg)を隠してしまう地色の塗り(rgba(6,14,24,.28))を
   やめて透過させ、キャラクター自体もより大きく表示するようにした。 */
.sd-bst-hero { position: relative; width: 100%; height: 42vh; min-height: 220px; max-height: 420px;
  display: flex; align-items: center; justify-content: center; margin: 0 -16px 12px; overflow: hidden; }
.sd-bst-hero img { max-height: 100%; max-width: 100%; }
.sd-bst-lore { font-size: 11.5px; color: var(--ink-dim); line-height: 1.85; margin: 8px 0; }
.sd-bst-lore.deep { color: var(--cyan); border-left: 2px solid var(--cyan-soft); padding-left: 8px; }
.sd-spec-dots { display: inline-flex; gap: 3px; margin-left: 6px; }
.sd-spec-dots i { width: 6px; height: 6px; border-radius: 50%; background: rgba(120,190,220,.25); display: block; }
.sd-spec-dots i.on { background: var(--amber); }

/* ── スキルツリー(円環) ── */
/* カテゴリタブ(.sd-sk-cats/.sd-sk-cat)は今は遊び方(HelpOverlay)専用。スキルツリー
   本体は下記の円環キャンバスに統合し、タブでの絞り込みは廃止した。
   実バグ: .sd-fs-root.sd-fs-meta の中では .sd-fs-body の次(最後)の flex 項目になるため、
   本文側の padding-bottom(タブバー分の余白)だけでは効かず、.sd-sk-cats 自身が
   画面最下部(常時表示の下部タブバー .sd-hometabs、position:fixed、z-index 66)と
   同じ位置に重なってしまい、タップしても下部タブバー側が受け取ってタブが切り替わら
   なかった。.sd-sk-cats 自身にも同じ余白を確保して、タブバーの上に出す。 */
.sd-sk-cats { position: relative; z-index: 1; flex-shrink: 0; display: flex; gap: 12px;
  flex-wrap: nowrap; overflow-x: auto; -webkit-overflow-scrolling: touch;
  padding: 12px 16px calc(env(safe-area-inset-bottom,0px) + 14px + 84px); scroll-snap-type: x proximity; }
.sd-sk-cat { flex-shrink: 0; scroll-snap-align: start; font-family: var(--mono); font-size: 11.5px; font-weight: 700; letter-spacing: .1em;
  padding: 10px 18px; min-height: 38px; border: 1px solid var(--line-2); border-radius: 10px;
  color: var(--ink); background: rgba(120,190,220,.08); cursor: pointer; }
.sd-sk-cat.on { border-color: var(--cyan); color: #04121a; background: var(--cyan); font-weight: 800; }

/* 中心の核から各系統が枝分かれして広がる円環ツリー。キャンバスは常にビューポートいっぱいの
   絶対配置(inset:0)にしておき、子要素は「中心(50%)+ワールド座標px」で置く。パン/ズームは
   キャンバス全体への transform 一発で行うので、個々のノードの位置計算はワールド座標のまま
   でよい(コンテナの実サイズが分からないテスト環境でも崩れない)。 */
.sd-sktree-body { position: relative; overflow: hidden; padding: 0 !important; touch-action: none; }
.sd-sktree-viewport { position: absolute; inset: 0; overflow: hidden; touch-action: none; }
.sd-sktree-canvas { position: absolute; inset: 0; transform-origin: 50% 50%; will-change: transform; }
@keyframes sdSkHubPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(79,214,232,.35); } 50% { box-shadow: 0 0 22px 6px rgba(79,214,232,.28); } }
.sd-sktree-hub { position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; margin: -24px 0 0 -24px;
  border-radius: 50%; border: 1px solid rgba(79,214,232,.5);
  background: radial-gradient(circle, rgba(79,214,232,.3), rgba(79,214,232,.05) 60%, transparent 75%);
  display: flex; align-items: center; justify-content: center; color: var(--cyan); pointer-events: none;
  animation: sdSkHubPulse 3.2s ease-in-out infinite; }
/* 前提→次のつながりを結ぶ線。ノード本体は calc(50% + Npx) という「キャンバス中心
   からの素のCSSピクセル距離」で位置決めしている(SKILL_LAYOUT.pos の値そのまま)。
   線(SVG)側がこの座標系と食い違うと、見た目には線だけが別の位置に描かれ、ノードと
   繋がっていないように見える実バグになる(以前はviewBox+preserveAspectRatioで
   svgR基準の正方形をinset:0の実ビューポート(正方形ではない)に収めて拡縮していたため、
   ノードの素のpx座標とSVG側の拡縮後の座標がズレていた)。
   修正: SVGにviewBoxを持たせず(1ユーザー単位=1CSSピクセル)、SVG自身をキャンバス中心
   (left:50%, top:50%)に0サイズで置いてoverflow:visibleで描く。これでノードの
   calc(50%+Npx)と完全に同じ座標系になる。 */
.sd-sktree-lines { position: absolute; left: 50%; top: 50%; width: 1px; height: 1px; overflow: visible; pointer-events: none; }
.sd-sktree-link { fill: none; stroke: var(--line); stroke-width: 2; }
.sd-sktree-link.owned { stroke: var(--cn, var(--cyan)); opacity: .7; stroke-width: 3; }
.sd-sktree-link.buyable { stroke: var(--cn, var(--amber)); opacity: .5; stroke-width: 2.5; }
/* reqAllで複数の前提を持つスキルの、主たる前提以外への補助線(関連はあるが主系統では
   ない、という扱い)。他の線と重なっても判別できるよう、細く・点線にして控えめにする。 */
.sd-sktree-link.related { stroke-width: 1.3; stroke-dasharray: 2 4; opacity: .45; }
.sd-sktree-link.related.owned { stroke-width: 1.8; opacity: .55; }
.sd-sktree-link.related.buyable { stroke-width: 1.6; opacity: .4; }
/* 選択中スキルの前提/依存先だけを上書きして光らせる線。カテゴリ色に関係なく、
   常に白っぽく発光させて「今これが繋がっている」ことを最優先で分からせる。 */
@keyframes sdSkLinkGlow { 0%, 100% { opacity: .75; } 50% { opacity: 1; } }
.sd-sktree-link.highlight { stroke: #fff; stroke-width: 3.5; opacity: .9;
  filter: drop-shadow(0 0 5px rgba(255,255,255,.85)); animation: sdSkLinkGlow 1.4s ease-in-out infinite; }
.sd-sktree-catlabel { position: absolute; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 5px;
  font-family: var(--mono); font-size: 12px; font-weight: 700; letter-spacing: .08em; white-space: nowrap;
  padding: 5px 10px; border-radius: 999px; border: 1px solid currentColor; background: rgba(3,7,17,.78); pointer-events: none; }
@keyframes sdSkBuyPulse { 0%, 100% { box-shadow: 0 0 0 1px var(--cn, var(--amber)), 0 0 8px color-mix(in srgb, var(--cn, var(--amber)) 50%, transparent); }
  50% { box-shadow: 0 0 0 1px var(--cn, var(--amber)), 0 0 16px color-mix(in srgb, var(--cn, var(--amber)) 75%, transparent); } }
/* スキル1個 = アイコンの円ノード+すぐ外側の名前ラベル。以前はアイコンのみで何の
   スキルか一目で分からず「見づらい」という指摘があったため、常時ラベルを添えるように
   改めた(詳細はタップした時に下のパネルに出す、という役割分担は維持)。 */
.sd-sktree-node { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px;
  border-radius: 50%; border: 1.5px solid var(--cn, var(--line-2)); background: rgba(6,14,24,.88);
  color: var(--cn, var(--ink-dim)); display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: transform .12s ease; z-index: 1; }
.sd-sktree-node.owned { background: color-mix(in srgb, var(--cn, var(--ok)) 30%, rgba(6,14,24,.88));
  color: var(--cn, var(--ok)); box-shadow: 0 0 10px color-mix(in srgb, var(--cn, var(--ok)) 45%, transparent); }
.sd-sktree-node.buyable { animation: sdSkBuyPulse 1.8s ease-in-out infinite; }
.sd-sktree-node.locked { opacity: .35; filter: grayscale(.4); }
.sd-sktree-node.sel { transform: scale(1.2); z-index: 2;
  box-shadow: 0 0 0 2px var(--ink), 0 0 16px color-mix(in srgb, var(--cn, var(--cyan)) 75%, transparent); }
.sd-sktree-cost { position: absolute; right: -4px; bottom: -4px; min-width: 16px; height: 16px; padding: 0 3px;
  border-radius: 999px; background: var(--hull); border: 1px solid var(--line-2); color: var(--ink-dimmer);
  font-family: var(--mono); font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
.sd-sktree-cost.buyable { background: var(--cn, var(--amber)); border-color: var(--cn, var(--amber)); color: #04121a; }
.sd-sktree-cost.prereq { min-width: 20px; border-color: var(--ink-dimmer); color: var(--ink-dim); }
.sd-sktree-label { position: absolute; transform: translate(-50%, -50%); max-width: 78px;
  font-family: var(--mono); font-size: 11px; line-height: 1.3; text-align: center; letter-spacing: .01em;
  color: var(--cn, var(--ink-dim)); text-shadow: 0 0 6px rgba(3,7,17,.9), 0 0 3px rgba(3,7,17,.9);
  pointer-events: none; }
.sd-sktree-label.owned { font-weight: 700; color: var(--ink); }
.sd-sktree-label.locked { opacity: .45; }
/* カテゴリのクイックジャンプ(アイコンのみ、画面上部に横並び)。縦に積むと高さを
   食いすぎるビューポートが多いため、ズーム操作(右下・縦)とは向きを変えてある。 */
.sd-sktree-cats { position: absolute; left: 50%; top: 10px; transform: translateX(-50%);
  z-index: 2; display: flex; gap: 6px; }
.sd-sktree-cats button { width: 30px; height: 30px; border-radius: 50%; border: 1.5px solid var(--cn, var(--line-2));
  background: rgba(6,14,24,.82); color: var(--cn, var(--ink)); cursor: pointer;
  display: flex; align-items: center; justify-content: center; }
.sd-sktree-zoom { position: absolute; right: 10px; bottom: 10px; z-index: 2; display: flex; flex-direction: column; gap: 6px; }
.sd-sktree-zoom button { width: 34px; height: 34px; border-radius: 50%; border: 1px solid var(--line-2);
  background: rgba(6,14,24,.82); color: var(--ink); font-size: 15px; line-height: 1; cursor: pointer; }
.sd-sktree-hint { position: absolute; left: 10px; bottom: 10px; z-index: 2; font-family: var(--mono); font-size: 11.5px;
  color: var(--ink-dimmer); background: rgba(6,14,24,.6); border-radius: 8px; padding: 5px 8px; pointer-events: none; }

/* 選択中スキルの詳細(下部シート)。以前は決定ボタンだけが画面右端に固定されていて
   違和感があったため、アイコン・名称・説明・コスト・習得ボタンを1枚の帯にまとめた。 */
/* 下の戻るボタンを撤去し常時表示タブバー(position:fixed、約84px)に一本化したため、
   詳細パネルがその下に隠れないよう下マージンでタブバー分を空ける。 */
.sd-sktree-detail { position: relative; z-index: 1; flex-shrink: 0; margin: 0 16px calc(env(safe-area-inset-bottom,0px) + 14px + 84px); padding: 12px 14px;
  border: 1px solid var(--line-2); border-radius: 14px; background: rgba(6,14,24,.86); animation: sdFade .15s ease; }
.sk-detail-head { display: flex; align-items: center; gap: 10px; }
.sk-detail-icon { flex-shrink: 0; width: 34px; height: 34px; border-radius: 50%; border: 1.5px solid var(--cn, var(--line-2));
  display: flex; align-items: center; justify-content: center; color: var(--cn, var(--ink)); }
.sk-cat-chip { font-family: var(--mono); font-size: 11.5px; color: var(--cn, var(--ink-dim)); margin-top: 1px; }
.sd-sktree-detail .sk-desc { font-size: 11px; color: var(--ink-dim); line-height: 1.65; margin-top: 8px; }
.sd-sktree-detail .sk-desc.dim { color: var(--ink-dimmer); }
/* 「前提: ○○」の○○部分。タップするとそのスキルへ画面が移動する、という操作性を
   示すため下線付きのリンク風に見せる。 */
.sk-prereq-btn { font-family: inherit; font-size: 11px; color: var(--cyan); background: none; border: none;
  padding: 0; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.sk-prereq-btn.owned { color: var(--ok); }
.sk-prereq-btn:active { opacity: .7; }
.sk-detail-actions { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.sk-detail-actions .sk-cost { font-family: var(--mono); font-size: 11px; color: var(--amber); }
.sk-detail-actions .sk-cost.owned { color: var(--ok); }

/* ── フルスクリーン画面(スキルツリー等)。上部は情報のみ、操作は下部に寄せる ──
   iPad 等の横幅が大きい画面では、.sd-root と同じ中央寄せの幅に揃える
   (inset:0 だと端末の全幅まで広がってしまい、背後のゲーム画面と幅が食い違う)。 */
.sd-fs-root { position: fixed; top: 0; bottom: 0; left: 50%; transform: translateX(-50%);
  width: 100%; max-width: 560px; z-index: 60; background: var(--abyss);
  display: flex; flex-direction: column; overflow: hidden; animation: sdFade .2s ease; }
/* 強化/スキル/図鑑/設定/遊び方は「今どの画面にいてもいつでも開ける」共通メニューの
   オーバーレイなので、装備・収納など各画面固有のポップアップ(同じ .sd-fs-root, z-index:60)
   より確実に手前へ来るよう、DOM順序に頼らず明示的に高い z-index を指定する。 */
.sd-fs-root.sd-fs-meta { z-index: 65; }
/* 背景画像(sd-fs-bg 等)は sd-fs-root 直下に inset:0 で敷く。中身は position:relative で
   その上に確実に乗せる(位置指定していない画像より下に沈んでしまわないようにする)。 */
.sd-fs-top, .sd-fs-body, .sd-fs-actions { position: relative; z-index: 1; }
.sd-fs-top { flex-shrink: 0; padding: calc(env(safe-area-inset-top,0px) + 14px) 16px 8px; }
.sd-fs-body { flex: 1; min-height: 0; overflow-y: auto; padding: 4px 16px 12px; -webkit-overflow-scrolling: touch; }
/* 強化/倉庫/スキル/図鑑/設定/遊び方(.sd-fs-meta)は個別の「戻る」を持たず、代わりに
   常時表示の下部タブバー(.sd-hometabs、position:fixed、約84px)をその場に重ねて使う。
   タブバーはflexの外(fixed)なので、本文側で同じ高さ分の下余白を確保しておかないと
   最後の要素がタブバーの下に隠れてしまう。 */
.sd-fs-root.sd-fs-meta .sd-fs-body { padding-bottom: calc(env(safe-area-inset-bottom,0px) + 14px + 84px); }
/* 遊び方(HelpOverlay)は本文の直後にカテゴリタブ(.sd-sk-cats)が続くので、タブバー分の
   余白は(上の.sd-fs-bodyの既定ではなく).sd-sk-cats側で確保する。両方に84px分を積むと
   本文とタブの間に不自然な空白ができるため、本文側は小さい余白に戻す。 */
.sd-fs-root.sd-fs-meta .sd-fs-body-precats { padding-bottom: 12px; }
.sd-fs-actions { flex-shrink: 0; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center;
  gap: 10px; padding: 8px 16px calc(env(safe-area-inset-bottom,0px) + 14px);
  background: linear-gradient(180deg, transparent, var(--abyss) 30%); }
/* .sd-fs-meta画面(鍛冶等)で.sd-fs-actionsを「最終的に押す確定ボタン」の固定フッターとして
   使う場合、その直後に重なる下部タブバー(.sd-hometabs、約84px)に隠れないよう、
   .sd-fs-body と同じ分だけ下余白を確保する。 */
.sd-fs-root.sd-fs-meta .sd-fs-actions { padding-bottom: calc(env(safe-area-inset-bottom,0px) + 14px + 84px); }
/* 戻るは全画面のうち最も押される頻度が高いナビゲーションなので、通常サイズより
   一回り大きくして確実に押しやすくする(以前は sm サイズで右下の「習得する」より
   小さく、押しにくいという指摘があった)。 */
.sd-fs-actions .fs-back { grid-column: 2; justify-self: center; padding: 12px 22px; min-height: 48px; font-size: 13px; }
.sd-fs-actions .fs-primary { grid-column: 3; justify-self: end; }
.sd-sk-indent { margin-left: 16px; border-left: 1px dashed var(--line-2); }

/* ── アイテムのロック鍵 ──
   2026-11-12: 「ロックはダンジョンローグで定義したものに合わせてほしい。見た目も
   アイコンをメインとして詳細が出るようにしてほしい」という要望を受け、姉妹作
   (ダンジョンローグ)と同じ、アイコンのみ(文字ラベル無し)のボタンに変更した。
   状態・詳細はaria-label/titleへ回し、見た目はアイコン1つの正方形ボタンに統一する。 */
.sd-lock-btn { padding: 0; width: 34px; height: 34px; flex-shrink: 0; border: 1px solid var(--line-2);
  border-radius: 7px; background: transparent; color: var(--ink-dim); cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center; }
.sd-lock-btn.on { border-color: var(--amber); color: var(--amber); }
.sd-toggle { display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 8px 11px; border: 1px solid var(--line); border-radius: 10px; margin-bottom: 6px; }
.sd-toggle .tl { font-size: 11px; color: var(--ink-dim); }
.sd-toggle button { font-family: var(--mono); font-size: 12px; padding: 5px 12px; border-radius: 8px;
  border: 1px solid var(--line-2); background: transparent; color: var(--ink-dim); cursor: pointer; }
.sd-toggle button.on { border-color: var(--cyan); color: var(--cyan); }

`;

/* ------------------------------------------------------------
   背景 — 海域ごとに地形・配色・浮遊物が変化
   最深部では海が星海に変わる
------------------------------------------------------------ */
function Motes({ color = [150, 220, 235], mode = "rise", density = 26, fast = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const cvs = ref.current; if (!cvs) return;
    const ctx = cvs.getContext("2d");
    let w, h, raf;
    const fit = () => { w = cvs.width = window.innerWidth; h = cvs.height = window.innerHeight; };
    fit(); window.addEventListener("resize", fit);
    const [cr, cg, cb] = color;
    const ps = Array.from({ length: density }, () => ({
      x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight,
      r: rnd(0.6, 1.9), v: rnd(0.1, 0.42), ph: Math.random() * Math.PI * 2,
      a: Math.random() * Math.PI * 2, tw: rnd(0.004, 0.011), sway: rnd(0.3, 1),
    }));
    let t = 0;
    const step = () => {
      t += 1; ctx.clearRect(0, 0, w, h);
      for (const f of ps) {
        if (mode === "rise") { f.y -= f.v * 1.5; f.x += Math.sin(t * 0.006 + f.ph) * 0.35; }
        else if (mode === "fall") { f.y += f.v * (fast ? 4.5 : 1.7); f.x += Math.sin(t * 0.007 + f.ph) * f.sway * 0.6; }
        else if (mode === "drift") { f.x += Math.cos(f.ph) * f.v * 0.7; f.y += Math.sin(t * 0.004 + f.ph) * 0.22; }
        else { f.a += rnd(-0.05, 0.05); f.x += Math.cos(f.a) * f.v * (fast ? 1.8 : 1); f.y += Math.sin(f.a) * f.v; }
        if (f.x < -12) f.x = w + 12; if (f.x > w + 12) f.x = -12;
        if (f.y < -12) f.y = h + 12; if (f.y > h + 12) f.y = -12;
        const glow = 0.3 + 0.7 * Math.abs(Math.sin(t * f.tw + f.ph));
        const rad = f.r * 6;
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rad);
        g.addColorStop(0, `rgba(${cr},${cg},${cb},${0.7 * glow})`);
        g.addColorStop(0.42, `rgba(${cr},${cg},${cb},${0.18 * glow})`);
        g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, rad, 0, Math.PI * 2); ctx.fill();
      }
      raf = requestAnimationFrame(step);
    };
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!mq.matches) raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", fit); };
  }, [color[0], color[1], color[2], mode, density, fast]);
  return <canvas ref={ref} aria-hidden="true" />;
}

// 気泡が画面下から立ちのぼる演出(CSSアニメのみ・軽量)。
// src/assets/bg/bubbleWhite/Cyan/Rose.webp があれば大小・色を混ぜて使い、無ければ丸いグラデで代用する。
// 大玉は白で統一(色付きは小粒のみ)。burstActive の間だけ、深度上昇の合図として
// 数秒間だけ密集した気泡が画面に溢れる(burstKey が変わるたびに再抽選)。
function Bubbles({ n = 12, burstActive = false, burstKey = 0, ambient = true }) {
  const bubbles = useMemo(() => Array.from({ length: n }, (_, i) => {
    const big = Math.random() < 0.12;
    return {
      id: i,
      left: Math.round(rnd(2, 98)),
      size: Math.round(big ? rnd(22, 34) : rnd(5, 18)),
      dur: big ? rnd(9, 16) : rnd(6, 12),
      delay: rnd(0, 13),
      drift: Math.round(rnd(-20, 20)),
      img: big ? BUBBLE_WHITE : pickBubbleImg(),
    };
  }), [n]);
  const burst = useMemo(() => {
    if (!burstActive) return [];
    return Array.from({ length: 26 }, (_, i) => {
      const big = Math.random() < 0.35;
      return {
        id: i,
        left: Math.round(rnd(1, 99)),
        size: Math.round(big ? rnd(24, 44) : rnd(6, 22)),
        dur: rnd(2.2, 3.6),
        delay: rnd(0, 1),
        drift: Math.round(rnd(-26, 26)),
        img: big ? BUBBLE_WHITE : pickBubbleImg(),
      };
    });
  }, [burstActive, burstKey]);
  return (
    <div className="sd-bubbles" aria-hidden="true">
      {ambient && bubbles.map((b) => (
        <span key={`a${b.id}`} className={`sd-bubble ${b.img ? "img" : ""}`}
          style={{
            left: `${b.left}%`, width: b.size, height: b.size,
            animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`,
            "--drift": `${b.drift}px`,
            backgroundImage: b.img ? `url(${b.img})` : undefined,
          }} />
      ))}
      {burst.map((b) => (
        <span key={`b${b.id}`} className={`sd-bubble burst ${b.img ? "img" : ""}`}
          style={{
            left: `${b.left}%`, width: b.size, height: b.size,
            animationDuration: `${b.dur}s`, animationDelay: `${b.delay}s`,
            "--drift": `${b.drift}px`,
            backgroundImage: b.img ? `url(${b.img})` : undefined,
          }} />
      ))}
    </div>
  );
}

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
}

// 海域ごとの地形シルエット
function terrainOf(mode, seed) {
  const rand = seeded(seed);
  const W = 1200, base = 690;
  let d = `M 0 800 L 0 ${base}`;
  const seg = 14;
  for (let i = 0; i <= seg; i++) {
    const x = (W / seg) * i;
    if (mode === "kelp") {
      const h = 120 + rand() * 210;
      d += ` L ${x - 4} ${base} L ${x} ${base - h} L ${x + 4} ${base}`;
    } else if (mode === "coral") {
      const h = 60 + rand() * 130, wd = 22 + rand() * 30;
      d += ` L ${x - wd} ${base} Q ${x} ${base - h * 2} ${x + wd} ${base}`;
    } else if (mode === "wreck" || mode === "magnet") {
      const h = 40 + rand() * 170, wd = 26 + rand() * 44;
      d += ` L ${x} ${base} L ${x} ${base - h} L ${x + wd} ${base - h * (0.5 + rand() * 0.4)} L ${x + wd} ${base}`;
    } else if (mode === "vents" || mode === "spire" || mode === "stars") {
      const h = 90 + rand() * 220, wd = 14 + rand() * 22;
      d += ` L ${x - wd} ${base} L ${x} ${base - h} L ${x + wd} ${base}`;
    } else if (mode === "ice") {
      const h = 70 + rand() * 190, wd = 30 + rand() * 40;
      d += ` L ${x - wd} ${base} L ${x - wd * 0.3} ${base - h} L ${x + wd * 0.4} ${base - h * 0.8} L ${x + wd} ${base}`;
    } else if (mode === "bones") {
      const h = 50 + rand() * 120;
      d += ` L ${x - 30} ${base} Q ${x - 15} ${base - h} ${x} ${base - h * 0.5} Q ${x + 15} ${base - h} ${x + 30} ${base}`;
    } else if (mode === "bloom") {
      const h = 50 + rand() * 110, wd = 26 + rand() * 32;
      d += ` L ${x - wd} ${base} Q ${x} ${base - h * 1.9} ${x + wd} ${base}`;
    } else { // trench
      const h = 20 + rand() * 70;
      d += ` L ${x} ${base - h * 0.5} L ${x + 40} ${base - h}`;
    }
  }
  d += ` L ${W} ${base} L ${W} 800 Z`;
  return d;
}

function Backdrop({ depth = 1 }) {
  const z = zoneOf(depth);
  const Z = ZONES[z];
  const prog = (layerOf(depth) - 1) / 9;
  const seed = (z + 1) * 137;

  const path = useMemo(() => terrainOf(Z.terrain, seed), [Z.terrain, seed]);
  const stars = useMemo(() => {
    if (!Z.bg.stars) return [];
    const rand = seeded(seed + 41);
    return Array.from({ length: 90 }, () => ({ x: rand() * 1200, y: rand() * 620, r: 0.4 + rand() * 1.5, o: 0.25 + rand() * 0.7 }));
  }, [Z.bg.stars, seed]);
  // 遠景を横切る巨影
  const shade = useMemo(() => {
    const rand = seeded(seed + 77);
    return { y: 180 + rand() * 220, s: 0.7 + rand() * 0.6, dur: 46 + rand() * 26 };
  }, [seed]);

  const rgb = (a, dim = 0) => `rgb(${Math.max(0, a[0] - dim)},${Math.max(0, a[1] - dim)},${Math.max(0, a[2] - dim)})`;
  const dim = Math.round(prog * 5);
  const bgUrl = zoneBgUrl(z);

  return (
    <div className="sd-bg" aria-hidden="true">
      {bgUrl && <img className="sd-bg-photo" src={bgUrl} alt="" />}
      <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice"
        style={{ opacity: bgUrl ? 0.4 : 1 }}>
        <defs>
          <linearGradient id="sdWater" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={rgb(Z.bg.top, dim)} />
            <stop offset="0.5" stopColor={rgb(Z.bg.mid, dim)} />
            <stop offset="1" stopColor={rgb(Z.bg.deep)} />
          </linearGradient>
          <linearGradient id="sdShaft" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={`rgba(${Z.bg.accent},${0.10 * Z.bg.light})`} />
            <stop offset="1" stopColor={`rgba(${Z.bg.accent},0)`} />
          </linearGradient>
          <radialGradient id="sdHalo" cx="0.5" cy="0" r="1">
            <stop offset="0" stopColor={`rgba(${Z.bg.accent},${0.20 * Z.bg.light})`} />
            <stop offset="1" stopColor={`rgba(${Z.bg.accent},0)`} />
          </radialGradient>
        </defs>
        <rect width="1200" height="800" fill="url(#sdWater)" />
        {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={`rgba(235,240,255,${s.o})`} />)}
        <rect width="1200" height="520" fill="url(#sdHalo)" />
        {/* 上から差す光柱 */}
        {[180, 470, 760, 1030].map((x, i) => (
          <polygon key={i} points={`${x - 40},0 ${x + 40},0 ${x + 130},640 ${x - 130},640`} fill="url(#sdShaft)">
            <animate attributeName="opacity" values="0.55;1;0.55" dur={`${13 + i * 4}s`} repeatCount="indefinite" />
          </polygon>
        ))}
        {/* 遠景を横切る巨大な影 */}
        <g opacity="0.2">
          <ellipse cx="-260" cy={shade.y} rx={190 * shade.s} ry={30 * shade.s} fill={rgb(Z.bg.deep)}>
            <animate attributeName="cx" values="-260;1460" dur={`${shade.dur}s`} repeatCount="indefinite" />
          </ellipse>
        </g>
        {/* ソナーの走査円 */}
        <g fill="none" stroke={`rgba(${Z.bg.accent},0.16)`} strokeWidth="1">
          <circle cx="600" cy="400" r="80">
            <animate attributeName="r" values="60;540" dur="8s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.5;0" dur="8s" repeatCount="indefinite" />
          </circle>
          <circle cx="600" cy="400" r="80">
            <animate attributeName="r" values="60;540" dur="8s" begin="4s" repeatCount="indefinite" />
            <animate attributeName="opacity" values="0.5;0" dur="8s" begin="4s" repeatCount="indefinite" />
          </circle>
        </g>
        <path d={path} fill={rgb(Z.bg.deep)} opacity="0.96" />
        <path d={path} fill="none" stroke={`rgba(${Z.bg.accent},0.22)`} strokeWidth="1" />
      </svg>
      <Motes color={Z.motes.color} mode={Z.motes.mode}
        density={Z.motes.density + Math.round(prog * 8)} fast={Z.motes.fast} />
    </div>
  );
}

/* ------------------------------------------------------------
   共通パーツ
------------------------------------------------------------ */
function Icon({ assetId, size = 22, color, style }) {
  const a = ASSETS[assetId];
  // 画像は整形(円/正方形)せず元の縦横比のまま表示。size は長辺の大きさ。
  if (a && a.img) return (
    <img src={a.img} alt=""
      style={{ maxWidth: size, maxHeight: size, width: "auto", height: "auto",
        objectFit: "contain", display: "block", ...style }} />
  );
  const I = (a && a.icon) || Package;
  return <I size={size} color={color} strokeWidth={1.5} style={style} />;
}

function RarTag({ rarity }) {
  const r = rarityOf(rarity);
  const n = rarityIdx(rarity) + 1;
  return (
    <span className="sd-rar" style={{ background: r.color, color: "#04121a" }}>
      {"★".repeat(n)}
    </span>
  );
}

// 一覧セル(クルー/装備/遺物/消耗品を共通表示)
// アイテム1点の説明テキスト(種類ごとに表示する内容が違う)。Cellと、帰還確認の
// アイコン一覧(NewGameReviewOverlay)の詳細表示で共用する。
function itemMetaText(item) {
  return item.kind === "crew"
    ? `${CREW_TYPES[item.type].label}・${CREW_TYPES[item.type].role}・HP${item.maxHp}/攻${item.atk}`
    : item.kind === "gear"
      ? `${GEAR_TYPES[item.slot].label}・HP+${item.hp} 攻+${item.atk} 防+${item.def}${(item.forgeLv || 0) > 0 ? `・鍛冶Lv${item.forgeLv}` : ""}`
      : item.kind === "relic" || item.kind === "material" ? item.desc
      : CONSUMABLES[item.itemId].desc;
}
function Cell({ item, onClick, on, actionLabel, hint, sub }) {
  const r = rarityOf(item.rarity);
  const meta = itemMetaText(item);
  return (
    <button className={`sd-cell ${on ? "on" : ""}`} onClick={onClick}
      style={{ boxShadow: on ? undefined : r.glow === "none" ? undefined : r.glow }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ background: `${r.color}28`, borderRadius: 10, padding: 2, display: "flex", flexShrink: 0 }}>
          <Icon assetId={item.asset} size={38} color={r.color} />
        </div>
        <RarTag rarity={item.rarity} />
      </div>
      <div className="sd-nm">{item.name}</div>
      <div className="sd-mt">{meta}</div>
      {sub && <div className="sd-mt" style={{ color: "var(--ink-dimmer)" }}>{sub}</div>}
      {hint && <div className="sd-hint" style={{ color: hint.up ? "var(--ok)" : hint.down ? "var(--ink-dimmer)" : "var(--amber)" }}>{hint.text}</div>}
      {actionLabel && <div className="sd-act">{actionLabel}</div>}
    </button>
  );
}

// 装備画面の「遺物」一覧用。2026-11-11、「遺物はアイコンだけにして、長押ししたら
// 効果を見せるように」という要望を受けて新設。長押しで名前・効果をツールチップ表示する。
// 2026-11-21: 以前は短押しも無視していたが、遺物枠は基本1つしかなく、新しい遺物を
// 見つけても枠が埋まっていると収納に回されるだけで「変更できない」という報告を受け、
// 短押し(長押しが発火していない時だけ)で収納へ戻せるようにした。戻せば収納側から
// 別の遺物を選んで装着でき、実質的な「変更」が成立する。
function RelicIconTile({ relic, onLongPress, onUnequip }) {
  const lp = useLongPress(() => onLongPress(relic));
  return (
    <button className="sd-forge-fuel-tile" aria-label={relic.name} title="タップで外す"
      {...lp.props}
      onClick={(e) => { e.preventDefault(); if (!lp.fired.current) onUnequip(relic); }}>
      <Icon assetId={relic.asset} size={30} color={rarityOf(relic.rarity).color} />
    </button>
  );
}

// 回復・支援系の消耗品だけを対象に、全画面の収納を開かずその場で即使用できる
// アイコン一覧を返す(2026-11-10、姉妹作レビューの「戦闘後にすぐ回復したい」対応)。
// 攻撃(bomb)・防御(guard)は戦闘専用の効果のため対象外にする。
const QUICK_USE_KINDS = ["heal", "healAll", "cd"];
function quickUseItems(bag) {
  return (bag || []).filter((it) => it.kind === "item" && QUICK_USE_KINDS.includes(CONSUMABLES[it.itemId]?.kind));
}

// 準備フェーズ・戦利品回収フェーズの下に出す、タップ即使用の小さいアイコン行。
// 既存の収納一覧(Cell)より一段小さく、名前と効果を1行だけ添える。
// 2026-11-11: 同じ消耗品を複数持っていると同名のボタンが並んで分かりにくかった
// (「回復の表記」要望)ため、itemIdごとにまとめて「×N」バッジを重ねる形にした。
function QuickUseRow({ bag, onUse }) {
  const items = quickUseItems(bag);
  if (items.length === 0) return null;
  const stacks = [];
  const seen = new Set();
  for (const it of items) {
    if (seen.has(it.itemId)) continue;
    seen.add(it.itemId);
    stacks.push(items.filter((x) => x.itemId === it.itemId));
  }
  return (
    <div style={{ marginTop: 14, borderTop: "1px solid var(--line)", paddingTop: 12 }}>
      <div style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--ink-dimmer)", letterSpacing: ".1em", marginBottom: 8 }}>
        ▸ 回復・支援をすぐ使う
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        {stacks.map((grp) => {
          const it = grp[0];
          const c = CONSUMABLES[it.itemId];
          const r = rarityOf(it.rarity);
          return (
            <button key={it.itemId} className="sd-btn sm"
              style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 4, minWidth: 68 }}
              onClick={() => onUse(it)}>
              <Icon assetId={it.asset} size={26} color={r.color} />
              <span style={{ fontSize: 11, fontFamily: "var(--mono)" }}>{c.label}</span>
              {grp.length > 1 && <span className="ff-badge" style={{ position: "absolute", right: -4, top: -4, bottom: "auto" }}>×{grp.length}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// 敵カード(モジュールレベル=浮遊数字が再アニメしない)
/* 走査(観測士の全域走査・残響レンズ)で看破した弱点/耐性を、観測記録(meta.scanned)へ
   まとめて書き込む。以前は属性攻撃で当てた分(strike)しか記録されず、全域走査は
   その戦闘中の表示(e.scanned)だけで終わっていたため、次回遭遇時にも図鑑にも残らなかった。
   異常個体・擬態中の個体は strike と同じく記録しない。rec を直接書き換え、変化があれば true。 */
function recordFullScan(rec, e) {
  if (!e || !e.bookId || e.anomaly || e.veiled) return false;
  const r = rec[e.bookId] || (rec[e.bookId] = { w: [], r: [] });
  let changed = false;
  for (const d of e.weak || []) if (!r.w.includes(d)) { r.w.push(d); changed = true; }
  for (const d of e.resist || []) if (!r.r.includes(d)) { r.r.push(d); changed = true; }
  return changed;
}

function EnemyCard({ e, scanned, aiming, hitId, floats, onPick, onInfo, cinema, compact }) {
  const known = scanned[e.bookId] || { w: [], r: [] };
  const shown = e.scanned || e.exposed > 0 ? { w: e.weak, r: e.resist } : known;
  const unknown = [...e.weak, ...e.resist].some((t) => !shown.w?.includes(t) && !shown.r?.includes(t));
  const good = aiming && e.hp > 0 && shown.w?.includes(aiming);
  const mine = floats.filter((f) => f.target === e.id);
  // 弱点・耐性・状態異常タグの合計数は敵によってまちまち(ボスは2〜3属性+状態異常が
  // 重なることもある)。全部並べて折り返すと行数が敵ごとに変わり、戦闘中の並びが
  // ガタつく(位置がブレる)ため、表示領域を固定した上で入りきらない分は数秒おきに
  // 切り替えて見せる(ページング)。カードの高さは常に一定になる。
  const allTags = [
    ...(shown.w || []).map((t) => ({ key: "w" + t, cls: "w", text: `弱 ${t}` })),
    ...(shown.r || []).map((t) => ({ key: "r" + t, cls: "r", text: `耐 ${t}` })),
    ...(unknown ? [{ key: "unk", cls: "q", text: "未走査" }] : []),
    ...(e.burning > 0 ? [{ key: "burn", cls: "st", text: `燃焼${e.burning}` }] : []),
    ...(e.poisoned > 0 ? [{ key: "psn", cls: "st", text: `毒${e.poisoned}` }] : []),
    ...(e.paralyzed > 0 ? [{ key: "para", cls: "st", text: `麻痺${e.paralyzed}` }] : []),
    ...(e.paralyzeImmune > 0 ? [{ key: "pimm", cls: "r", text: `麻痺耐性${e.paralyzeImmune}` }] : []),
    ...(e.exposed > 0 ? [{ key: "exp", cls: "w", text: `露出${e.exposed}` }] : []),
    ...(e.anomaly ? [{ key: "flee", cls: "w", text: `離脱まで${e.fleeIn}` }] : []),
  ];
  const TAGS_PER_PAGE = 4;
  const pageCount = Math.max(1, Math.ceil(allTags.length / TAGS_PER_PAGE));
  const [tagPage, setTagPage] = useState(0);
  useEffect(() => {
    if (pageCount <= 1) { setTagPage(0); return; }
    const id = setInterval(() => setTagPage((p) => (p + 1) % pageCount), 2200);
    return () => clearInterval(id);
  }, [pageCount]);
  const visibleTags = allTags.slice(tagPage * TAGS_PER_PAGE, tagPage * TAGS_PER_PAGE + TAGS_PER_PAGE);
  return (
    <div className={`sd-enemy ${compact ? "compact" : ""} ${e.hp <= 0 ? "dead" : ""} ${e.anomaly ? "anom" : ""} ${e.boss ? "boss" : ""} ${cinema ? "cinema" : ""} ${aiming ? "aim" : ""} ${good ? "good" : ""} ${hitId === e.id ? "hit" : ""}`}
      onClick={() => { if (aiming && e.hp > 0) onPick(e.id); else if (onInfo) onInfo(e.id); }} role="button">
      {mine.map((f) => (
        <div key={f.key} className="sd-float" style={{ color: f.color, fontSize: f.size }}>{f.text}</div>
      ))}
      <div className="sd-eicon">
        <Icon assetId={e.asset} size={e.boss ? 132 : compact ? 64 : 92} color={e.anomaly || e.boss ? "var(--amber)" : "var(--cyan)"} />
      </div>
      {/* 2026-11-11: 「戦闘画面で異物(異常個体)の名前は不要」という要望を受け、
          異常個体だけ名前表示を省く(通常敵・ボスは引き続き表示)。 */}
      {!e.anomaly && <div className="sd-ename">{e.name}</div>}
      <div className={`sd-bar ${e.boss ? "boss" : ""}`}><i style={{ width: `${(e.hp / e.maxHp) * 100}%` }} /></div>
      <div className="sd-hpnum">{e.hp} / {e.maxHp}{e.def > 0 ? ` · 装甲${e.def}` : ""}</div>
      <div className="sd-tags">
        {visibleTags.map((t) => <span key={t.key} className={`sd-tag ${t.cls}`}>{t.text}</span>)}
        {pageCount > 1 && <span className="sd-tag-page">{tagPage + 1}/{pageCount}</span>}
      </div>
    </div>
  );
}

// クルーカード
function CrewCard({ c, active, acted, floats, onClick }) {
  if (!c) return <div className="sd-cc" style={{ opacity: .3, display: "flex", alignItems: "center", justifyContent: "center", minHeight: 78 }}>
    <span className="sd-crole">空席</span></div>;
  const t = CREW_TYPES[c.type];
  const r = rarityOf(c.rarity);
  const mine = floats.filter((f) => f.target === c.id);
  const pct = (c.hp / c.maxHp) * 100;
  return (
    <div className={`sd-cc ${active ? "active" : ""} ${c.down ? "down" : ""} ${acted ? "acted" : ""}`}
      onClick={onClick} style={{ position: "relative" }}>
      {mine.map((f, i) => (
        // 同時に複数のフロート(回復+同時ダメージ等)が同じクルーに出ると、既定では
        // 全て画面中央に完全に重なって読めなくなる。2つ以上ある時だけ、中央を軸に
        // 左右へ均等にずらして表示する。
        <div key={f.key} className="sd-float" style={{
          color: f.color, fontSize: f.size, top: "-14%",
          left: mine.length > 1 ? `calc(50% + ${(i - (mine.length - 1) / 2) * 30}px)` : "50%",
        }}>{f.text}</div>
      ))}
      <span className={`sd-badge ${c.cd > 0 ? "cd" : ""}`}>
        {c.down ? "行動不能" : c.cd > 0 ? `技 ${c.cd}` : "技 可"}
      </span>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <Icon assetId={c.asset} size={28} color={r.color} />
        <RarTag rarity={c.rarity} />
      </div>
      <div className="sd-cname">{c.name}</div>
      <div className="sd-crole">{t.label} · {t.dmg} · {t.role}</div>
      <div className={`sd-cbar ${pct < 30 ? "low" : ""}`}><i style={{ width: `${pct}%` }} /></div>
      <div className="sd-chp">
        {c.hp} / {c.maxHp}
        {c.buffAtk > 0 && <span className="sd-chip" style={{ marginLeft: 6 }}>攻+{Math.round(c.buffAtk * 100)}%</span>}
        {c.gear && <span className="sd-chip" style={{ marginLeft: 4 }}>{GEAR_TYPES[c.gear.slot].label}</span>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------
   長押し判定フック
------------------------------------------------------------ */
function useLongPress(onLongPress, delay = 530) {
  const timer = useRef(null);
  const fired = useRef(false);
  const start = () => {
    fired.current = false;
    timer.current = setTimeout(() => { fired.current = true; onLongPress(); }, delay);
  };
  const cancel = () => clearTimeout(timer.current);
  return {
    fired,
    props: {
      onTouchStart: start, onTouchEnd: cancel, onTouchCancel: cancel,
      onMouseDown: start, onMouseUp: cancel, onMouseLeave: cancel,
    },
  };
}

/* ------------------------------------------------------------
   コンパクトクルー行(戦闘中の下部ステータス表示)
   タップ不要・情報が2行に収まるようデザイン
------------------------------------------------------------ */
const DMG_COLOR = { 徹甲: "#c9d6e0", 熱量: "#ff9b6b", 電磁: "#7fb2ff", 音響: "#9fe6d8", 生体: "#8fe08f" };

function CrewRow({ c, active, acted, pick, onPick, onInfo }) {
  if (!c) return <div className="sd-cr empty"><span style={{ fontSize: 11 }}>空 席</span></div>;
  const r = rarityOf(c.rarity);
  const t = CREW_TYPES[c.type];
  const pct = (c.hp / c.maxHp) * 100;
  return (
    <div className={`sd-cr ${active ? "active" : ""} ${c.down ? "down" : ""} ${acted ? "acted" : ""} ${pick ? "pick" : ""}`}
      onClick={pick ? onPick : onInfo} role="button" style={{ position: "relative" }}>
      {c.buffAtk > 0 && <span className="sd-cr-buff">攻↑</span>}
      <div className="sd-cr-icon">
        <Icon assetId={c.asset} size={52} color={r.color} />
        <span className="sd-rar sd-rar-overlay" style={{ background: r.color, color: "#04121a" }}>
          {"★".repeat(rarityIdx(c.rarity) + 1)}
        </span>
      </div>
      <div className="sd-cr-mid">
        <div className="sd-cr-name">
          <span className="sd-cr-nm">{c.name}</span>
          {c.buffAtk > 0 && <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--ok)", flexShrink: 0 }}>攻+{Math.round(c.buffAtk * 100)}%</span>}
        </div>
        <div className="sd-cr-stat">
          <span className="sd-wchip" style={{ borderColor: DMG_COLOR[t.dmg], color: DMG_COLOR[t.dmg] }}>{t.dmg}</span>
          <div className={`sd-cr-bar ${pct < 30 ? "low" : ""}`}><i style={{ width: `${pct}%` }} /></div>
          <span className="sd-cr-hp">{c.hp}/{c.maxHp}</span>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   メイン
============================================================ */
const AFF_W = 1.6, AFF_R = 0.5;
const BAG_CAP_BASE = 12;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 救難信号(新しいクルーの勧誘イベント)の基礎出現率。以前はスキル「救難感度I/II」を
// 取るまで基礎確率が0%で、未投資のプレイヤーは1海域(9レイヤー)通しても理論上
// 一度も救難信号に出会えなかった(的中率0%)。スキル未投資でもそこそこの頻度で
// 新しいクルーに出会えるよう、スキルとは別にベースの下限を設ける。
const SIGNAL_BASE_RATE = 0.08;
// 道中イベント(中間ノード)の種類別weight。以前はここに「実は何も起きずただの戦闘」
// という外れ枠(約23〜31%、signalBonusの値次第)があり、道中イベントに出会える割合が
// 見た目より低かった。「イベントの割合を増やし、潜航ごとに違うビルドを試せるように
// したい」という要望を受け、外れ枠を撤廃して中間ノードは必ず何らかのテーマイベントに
// なるよう変更。遺物を得られる「残骸」(wreck)は特に比重を上げ、遺物に出会う機会自体を
// 増やしている(wreck内部の遺物抽選率もsearchWreck側で20%→30%に引き上げ済み)。
const MID_NODE_TABLE = [["wreck", 24], ["supply", 14], ["scrap", 14], ["shop", 12], ["gate", 12], ["mermaid", 12]];
function pickMidNode() {
  const total = MID_NODE_TABLE.reduce((a, [, w]) => a + w, 0);
  let roll = Math.random() * total;
  for (const [id, w] of MID_NODE_TABLE) { roll -= w; if (roll <= 0) return id; }
  return MID_NODE_TABLE[MID_NODE_TABLE.length - 1][0];
}
// 全8職種が隊にそろっていると、救難信号に出会っても迎え入れられる相手がいない。
const hasAllCrewTypes = (crew) => new Set((crew || []).filter(Boolean).map((c) => c.type)).size >= Object.keys(CREW_TYPES).length;
function layerNodes(depth, signalSkillBonus = 0, crew = null) {
  if (layerOf(depth) === 10) return ["boss"];
  const signalBonus = SIGNAL_BASE_RATE + signalSkillBonus;
  const mid = !hasAllCrewTypes(crew) && Math.random() < signalBonus ? "signal" : pickMidNode();
  return ["battle", mid, "battle"];
}
const NODE_LABEL = {
  battle: "交戦", wreck: "残骸", supply: "補給", scrap: "廃品回収", shop: "行商",
  gate: "関所", mermaid: "人魚", signal: "救難信号", boss: "主",
};

/* ---------- 全滅・撤退時の持ち帰り候補(モジュールスコープ — 純粋関数なのでフック不要な
   場所からも呼べる) ----------
   遺物は「帰還することで強化素材に変わる」専用の扱いになったため、持ち帰り候補
   (allSalvage)には含めない。遺物の変換は帰還・全滅が確定する側(finalizeLost や
   NewGameReviewOverlay の確定処理)で別途 relicMaterialValue を使って行う。 */
function itemScore(it) {
  if (it.locked) return 1e9; // ロック品は最優先で持ち帰る
  const ri2 = rarityIdx(it.rarity);
  if (it.kind === "item") return 10 + ri2;
  return ri2 * 100 + it.hp + it.atk * 2 + it.def * 3;
}
// 遺物枠(relicN)が埋まっている時、拾った・選んだ遺物は s.relics ではなく kind:"relic"
// のまま s.bag へ回される(takePure/pickRelicChoice 参照)。この「収納に紛れ込んだ遺物」
// も含めて集めないと、帰還・全滅・最終ボス撃破の確定処理が集計する強化素材から漏れ、
// かつ下のallSalvageで除外されないと個別アイテムとして倉庫に持ち帰れてしまう実バグになる
// (レビュー指摘: 「帰還の際になぜか遺物が倉庫に収納される」「ラスボスを倒すと記憶結晶が
// 倉庫に格納される」。関連: relicN の基礎値は1のため、2つ目以降の遺物は常にこの経路を通る)。
const allRelics = (s) => [...(s?.relics || []), ...(s?.bag || []).filter((it) => it.kind === "relic")];
// starter:true(潜航開始時に無料で渡した救命キット等)は持ち帰り対象から除外する。
// 除外しないと「スキルで開始時アイテムを増やし、1戦もせず即帰還する」を繰り返すだけで
// 無限にアイテムを船へ溜め込める抜け道になってしまう(潜航中に使う分には引き続き自由)。
// kind:"relic"(遺物枠が埋まっていて収納に紛れ込んだ遺物)も、上のallRelics経由で
// 強化素材に変換される専用の扱いのため、ここでは除外する(除外しないと帰還のたびに
// 「なぜか遺物が倉庫に収納される」実バグになる)。
//
// 実バグ(一括ロスト)修正: 以前はここに existingStorage を含めておらず、帰還・全滅の
// 確定処理が持ち帰り候補の結果でそのまま meta.carried を丸ごと上書きしていたため、
// その潜航で一度も持ち出さなかった船内ストレージの中身(leftoverStorage)が、帰還の
// たびに毎回まるごと消えていた。帰還・全滅の確定時は必ず既存ストレージ
// (meta.carried)もここに含めて候補に加えること。
// また、クルーが装備中の武器(c.weapon)も候補に含めていなかった(防具/増幅器の c.gear
// しか見ていなかった)ため、武器を装備したまま帰還・全滅すると持ち帰り候補にすら
// 出てこず失われていた。
const allSalvage = (s, existingStorage = []) => [
  ...existingStorage,
  ...s.crew.filter(Boolean).map((c) => c.gear).filter(Boolean),
  ...s.crew.filter(Boolean).map((c) => c.weapon).filter(Boolean),
  ...s.bag,
].filter((it) => !it.starter && it.kind !== "relic");
function recommendCarry(s, carryN) {
  const byScore = (a, b) => itemScore(b) - itemScore(a);
  return allSalvage(s).sort(byScore).slice(0, carryN).map((it) => it.id);
}
// 船内ストレージ(帰還・全滅時に持ち帰る物を選ぶ画面)向け。種類を問わない共通プールとして
// storageN 件まで、スコアの高い順に推奨する。existingStorage(通常は meta.carried)を
// 渡すと、その潜航で触れていない既存のストレージの中身も候補に含めて一緒に選べる。
function recommendStorage(s, storageN, existingStorage = []) {
  const byScore = (a, b) => itemScore(b) - itemScore(a);
  return allSalvage(s, existingStorage).sort(byScore).slice(0, storageN).map((it) => it.id);
}

export default function StillDepths() {
  const [meta, setMeta] = useState(null);
  const [g, setG] = useState({ screen: "title" });
  const gRef = useRef(g); gRef.current = g;
  // act() の二重発火防止用の同期ロック。React state(busy)は反映まで1レンダー分の
  // ラグがあるため、攻撃/技ボタンの連打などで「busy がまだ false に見える」瞬間に
  // 2回目が素通りしうる。ref は書き込みが即座に反映されるのでこの穴を塞げる。
  const actLockRef = useRef(false);
  // proceed()/leaveNow()/takeAllGo() の二重発火防止用の同期ロック(actLockRef と同じ理由)。
  // これらは nextNode() を通じて現在の g.phase を見ずに無条件でノード/深度を進めるため、
  // ボタン連打で同一ティック内に複数回呼ばれると(再レンダー前で古いDOM要素へのクリックが
  // まだ束の間バブリングする間に)ノードや深度が2つ以上まとめて進み、その間の戦闘やイベントを
  // プレイヤーが経験しないまま黙って読み飛ばしてしまう。
  const advanceLockRef = useRef(false);
  const withAdvanceLock = (fn) => (...args) => {
    if (advanceLockRef.current) return;
    advanceLockRef.current = true;
    queueMicrotask(() => { advanceLockRef.current = false; });
    return fn(...args);
  };
  const metaRef = useRef(meta); metaRef.current = meta;
  const [skillTip, setSkillTip] = useState(null);
  // 敵・味方をタップした時の詳細シート({ kind: "crew" | "enemy", id })。中身は毎回 g から
  // 引き直すので、開いたまま戦闘が進んでもHPや残りターンは最新のまま表示される。
  const [unitInfo, setUnitInfo] = useState(null);
  // クルーカードの「装備:」「武器:」行をタップした時に詳細シートを出す。
  // 2026-11-08: 以前は装備名が素のテキストで並ぶだけで、タップしても何も起きなかった
  // (「作業着などが文字で載っているだけで分かりにくい」という指摘)。
  const [gearTip, setGearTip] = useState(null);
  const [overlay, setOverlay] = useState(null); // "bestiary" | "skills" | "settings" | null
  // 中断中の潜航データ(起動直後の中断復帰、または潜航中に「メイン」へ戻った場合)。
  // ここに値がある間、タイトル画面に「続きから再開」ボタンが出る。起動時は自動で
  // 潜航画面へは入らず、必ずタイトルから始まるようにするため、setG では直接反映しない。
  const [resumable, setResumable] = useState(null);
  // タイトルの「帰還する」で開く確認ダイアログ専用のフラグ。潜航中の newGameReview と
  // あえて別にしてある: タイトルからはまだ画面(g.screen)を一切変えずに確認だけを
  // 見せたい(キャンセルしたら何も起きずタイトルのまま、確定して初めて帰還画面へ進む)。
  // 以前は確認を開いた瞬間に g を resumable へ差し替えていたため、キャンセルすると
  // 裏にあった潜航中の戦闘画面がそのまま見えてしまっていた。
  const [titleReturnReview, setTitleReturnReview] = useState(false);
  // 中断中の潜航がある状態で「海域を選んで再挑戦」を押した時、帰還確認(上記)の確定後に
  // 本来の行き先(zoneSelect)へ進ませるためのフラグ。"title"(既定・通常の帰還)か
  // "zoneSelect" を持つ。
  const [titleReturnGoal, setTitleReturnGoal] = useState("title");
  const [bagSort, setBagSort] = useState("type"); // 袋の並び順: "type"(種類順=レア度順) | "acq"(入手順)
  const [logOpen, setLogOpen] = useState(false); // 戦闘ログの全文ポップアップ
  // クルーカードの操作モード。null=閲覧のみ(ドラッグ&入れ替え無効)、"reorder"=並び順入れ替え、
  // "gearSwap"=装備一式の入れ替え。以前はモードを選ばなくても常にドラッグで装備が入れ替わって
  // しまっていた(誤操作の元)ため、明示的にアイコンで選んだ時だけドラッグ/タップ入れ替えが
  // 有効になるようにする。
  const [interactionMode, setInteractionMode] = useState(null); // null | "reorder" | "gearSwap"
  const reorderMode = interactionMode === "reorder";
  const gearSwapMode = interactionMode === "gearSwap";
  // 2026-11-10: 姉妹作レビュー取り込み。装備・収納オーバーレイが「クルーと装備」+
  // 「装備/武器/遺物/消耗品」の全部を1列に積んだ長いスクロールになっていたため、
  // 「装備」(クルーと今の装備)/「中身」(収納にある物)の2タブに分けた。
  // 既定タブは開く度に下のeffectで決め直す(閉じても前回のタブを引き継がない)。
  const [bagTab, setBagTab] = useState("equip"); // "equip" | "items"
  const [reorderFirst, setReorderFirst] = useState(null); // 並び替え/装備交換で最初に選んだクルーID
  // クルーカードのドラッグ&ドロップ(並び替えモード中は並び順の入れ替え、それ以外は装備の
  // 入れ替えに使う)。タップだけの操作(ドラッグ量がほぼ無い)は従来通りの並び替えモードの
  // タップ選択に委ねるため、ドロップ先が「自分自身」の場合は何もしない。
  const [dragCrewId, setDragCrewId] = useState(null);
  const [dragOverCrewId, setDragOverCrewId] = useState(null);
  const [dragPos, setDragPos] = useState(null);
  // pointerdown直後にすぐ setDragCrewId 等で見た目(opacity等)を変えると、WKWebView上では
  // 「タッチ中にDOMが変化した」とみなされ、その後のタップ(click)が発火しなくなることがある
  // (=ドラッグは動くがタップが効かない、という2026-11-09の報告の原因)。実際に一定距離
  // 動くまでは state を一切更新せず、ここ(ref)だけで「どのカードを押したか」を覚えておく。
  const dragStartRef = useRef(null);
  const logRef = useRef(null);
  const fieldRef = useRef(null);

  // 新しいログが増えたらログ枠を最下部へスクロール
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [g.logs]);

  // フェーズが切り替わるたび(行商・関所・人魚・制圧完了など、あらゆるノート画面で)
  // 敵カード/イベント表示エリアのスクロール位置を一番上に戻す
  useEffect(() => {
    if (fieldRef.current) fieldRef.current.scrollTop = 0;
  }, [g.phase]);

  // 装備・収納を開くたび、既定タブを「装備」に戻す。深海戦航は(姉妹作と違い)
  // どの場面でもクルーの装備確認・入れ替えが主目的で開かれることが多いため、
  // これまで常時表示していた「クルーと装備」をそのまま既定表示として保つ。
  // 「中身」タブは、消耗品・予備装備・遺物だけを見たい時にもう1タップで切り替える
  // 追加の導線として新設した(既存の開き方・体験は変えない)。
  // 2026-11-22: レビュー「道具を頻繁に捨てて整理する必要があるのに、いちいち船員(装備)タブを
  // 先に開かされる」を受け、開くたびに「装備」へ戻すのをやめ、前回開いていたタブのまま開く。
  // 収納が満杯で整理を促す場面から開いた時(bagTabHint)は、捨てる操作のある「中身」タブで開く。
  useEffect(() => {
    if (g.bagOpen && g.bagTabHint) {
      setBagTab(g.bagTabHint);
      setG((s) => ({ ...s, bagTabHint: null }));
    }
  }, [g.bagOpen]);

  // 2026-11-11: 「装備交換が使いづらい。画面外行ったら非活性にリセットして」という指摘
  // への対応。装備交換・並び替えモードをONにしたまま装備・収納を閉じると、次に開いた時も
  // ONのまま残り(「入れ替える相手をもう1人選んでください」等が開いた瞬間に出て)驚きがあった。
  // 画面を閉じた(bagOpenがfalseになった)時点でモードを必ず解除する。
  useEffect(() => {
    if (!g.bagOpen) { setInteractionMode(null); setReorderFirst(null); }
  }, [g.bagOpen]);

  // 海域ごとに BGM を切り替える(母船=zone1)。ボスと交戦中はボス専用BGMに差し替え、
  // ボスがいなくなれば(撃破・撤退問わず)通常の海域BGMへ自動的に戻る。
  const inBossFight = g.screen === "dive" && g.phase === "battle" && g.enemies.some((e) => e.boss && e.hp > 0);
  const bgmZone = g.screen === "dive" && g.depth ? zoneOf(g.depth) + 1 : 1;
  const bgmTrack = inBossFight ? "boss" : `zone${bgmZone}`;
  useEffect(() => {
    try { window.webkit?.messageHandlers?.bgm?.postMessage?.({ track: bgmTrack }); } catch { /* noop */ }
  }, [bgmTrack]);

  // ショップ入場SE(フェーズがショップに変わった瞬間だけ)
  const prevPhaseRef = useRef(g.phase);
  useEffect(() => {
    if (g.phase !== prevPhaseRef.current) {
      if (g.phase === "shop") playSE("shopEnter");
      prevPhaseRef.current = g.phase;
    }
  }, [g.phase]);

  // 降下ボタンで深度が増えた瞬間、次のシーンで数秒間だけ気泡が一気に沸き立ち、
  // 音も鳴らす(次のシーンが戦闘でも、降下した瞬間の演出として出す)
  const prevDepthRef = useRef(g.depth);
  const [depthBurst, setDepthBurst] = useState(false);
  const [depthNotice, setDepthNotice] = useState(null); // { from, to } in meters、約1秒だけ表示
  // 2026-11-12: 「ステージの切れ目は新しいステージに切り替わったことがわかるようなカットを
  // 入れて」という要望を受け、深度ゲージの小さい通知(depthNotice、毎回出る)とは別に、
  // 海域そのものが変わった瞬間だけ専用の全画面カット(zoneCut)を挟むようにした。
  const [zoneCut, setZoneCut] = useState(null); // { zi, name, en, depth } | null
  useEffect(() => {
    const prev = prevDepthRef.current;
    prevDepthRef.current = g.depth;
    if (prev && g.depth && g.depth > prev) {
      setDepthBurst(true);
      playSE("bubbleBurst");
      const t = setTimeout(() => setDepthBurst(false), 4800);
      setDepthNotice({ from: depthMeters(prev), to: depthMeters(g.depth) });
      const t2 = setTimeout(() => setDepthNotice(null), 2000);
      const timers = [t, t2];
      if (zoneOf(prev) !== zoneOf(g.depth)) {
        // 新しい音声アセットの追加はスコープ外のため、既存のbubbleBurstのみ流す
        // (視覚的なカットだけを新設する)。
        const zi = zoneOf(g.depth);
        setZoneCut({ zi, name: ZONES[zi].name, en: ZONES[zi].en, depth: ZONES[zi].depth });
        timers.push(setTimeout(() => setZoneCut(null), 2800));
      }
      return () => timers.forEach(clearTimeout);
    }
  }, [g.depth]);

  useEffect(() => {
    loadMeta().then((m) => {
      setMeta(m);
      // 下の振り直しで finalizeLost を呼ぶとき、state の meta はまだ描画前で null のまま。
      // metaRef にも先に入れておき、全滅の確定が読み込んだ meta を見られるようにする。
      metaRef.current = m;
      // タスキル後の中断データを確認
      const saved = loadGameState();
      if (saved && saved.screen === "dive" && saved.depth) {
        // 欠損フィールドを補完してからマージする。旧バージョンの保存形式や、万一壊れた
        // 保存データを読み込んだ場合に g.crew などが undefined のままレンダリングされ、
        // アプリ全体がクラッシュする(何も操作できない白画面になる)のを防ぐ。
        let cleaned = {
          crew: [], enemies: [], bag: [], relics: [], drops: [], logs: [],
          nodes: [], node: 0, turnIdx: 0, guardTurns: 0, scrapCount: 0, eventDone: true,
          ...saved,
          floats: [], hitId: null, busy: false, aiming: null, allyAim: null, healPick: null, equipPick: null, dangerConfirm: null, pendingSkill: false,
        };
        // 以前のビルドの不具合で、ボス撃破などの勝利処理が途中でクラッシュし、
        // 「戦闘フェーズなのに敵が全員撃破済み」のまま固まったセーブが残っている
        // 場合がある。再開時にこの状態を検知したら、確認プロンプトを出さずその場で
        // 勝利処理をやり直し、自動的に次のシーンへ進める(何も操作できないまま
        // 固まって見えるのを防ぐ)。
        const stuckAfterVictory = saved.phase === "battle" && Array.isArray(saved.enemies)
          && saved.enemies.length > 0 && saved.enemies.every((e) => e.hp <= 0);
        // enemyPhase() は「敵が1体攻撃するたびに setG → sleep」を繰り返したあと、最後に
        // 全滅判定を見て phase を reviveOffer/lost へ進める。この途中(クルー全員が力尽きた
        // 直後だが、まだ phase が battle のまま)でタスキルされると、ライブ進行では絶対に
        // 起きないはずの「クルー全員 down:true なのに phase は battle」という不整合セーブが
        // 残る。これをそのまま再開させると、本来は死亡/復活確認で止まるべき局面を素通りして
        // 戦闘を続けられてしまい、回復アイテムを使えば死亡を回避できる実害がある
        // (姉妹作で報告された「復活オファー中にアプリを閉じるとHP0のまま再開される」の
        // 深海戦航版に相当)。stuckAfterVictory と同じ方針で、再開を待たずその場で
        // ライブ進行と同じ判定を行い、正しい行き先(復活オファー対象ならそちら、対象外なら
        // finalizeLost)へ振り直す。
        const stuckAfterWipe = !stuckAfterVictory && saved.phase !== "reviveOffer" && saved.phase !== "lost"
          && Array.isArray(cleaned.crew) && cleaned.crew.length > 0 && cleaned.crew.every((c) => !c || c.down);
        if (stuckAfterVictory) {
          victory(saved.enemies, cleaned);
        } else if (stuckAfterWipe) {
          if (rewardAdUsesLeft(m, "revive") > 0 && !cleaned.reviveUsed && !m.reviveUsedThisRun) {
            setG({ ...cleaned, phase: "reviveOffer" });
          } else {
            finalizeLost(cleaned, m.deaths);
          }
        } else {
          // 以前はここで即座に潜航画面へ切り替えて確認プロンプトを重ねていたが、
          // 「毎回メイン画面から始めたい」という要望により、起動直後は必ずタイトルに
          // 留まり、続きから再開するかはタイトル側のボタンで明示的に選べるようにする。
          setResumable(cleaned);
        }
      }
    });
  }, []);

  // ゲーム状態を定期的に保存(タスキル対策)
  useEffect(() => {
    if (g.screen !== "dive" || g.phase === "lost" || g.phase === "ending" || g.phase === "return") return;
    saveGameState(g);
  }, [g.depth, g.phase, g.node, g.crew, g.bag, g.relics, g.enemies, g.drops]);

  /* ---- 遺物・スキルの効果参照 ---- */
  const hasRelic = (s, id) => (s.relics || []).some((r) => r.relicId === id);
  const struct0 = skillStructural(meta?.skills);
  const bagCap = BAG_CAP_BASE + struct0.bag;
  // 袋の表示順。種類順は同じ種類の中でレア度が高い物を先頭にする(安定ソートなので
  // 同レア度なら入手順のまま)。入手順は g.bag の並びそのまま。
  const viewBag = bagSort === "type"
    ? [...(g.bag || [])].sort((a, b) => rarityIdx(b.rarity) - rarityIdx(a.rarity))
    : (g.bag || []);
  const relicN = Math.max(meta?.relicSlots || 1, struct0.relicFloor);
  const carryN = (meta?.carrySlots || 1) + struct0.carryBonus;
  const storageN = storageCapOf(meta);
  const crewMaxHp = (c, s, m = meta) => {
    let v = c.baseMaxHp ?? c.maxHp;
    if (c.gear) v += c.gear.hp;
    if (c.weapon) v += c.weapon.hp;
    v += (m?.bonusHp || 0);
    if (hasRelic(s, "ballast")) v = Math.round(v * 1.12);
    const sp = skillEffectTotal(m?.skills, "maxHpPct");
    if (sp > 0) v = Math.round(v * (1 + sp));
    return v;
  };
  const crewAtk = (c, s) => {
    let v = c.atk + (c.gear ? c.gear.atk : 0) + (c.weapon ? c.weapon.atk : 0);
    if (hasRelic(s, "starCore")) v = Math.round(v * 1.15);
    if (c.buffAtk > 0) v = Math.round(v * (1 + c.buffAtk));
    return v;
  };
  const crewDef = (c) => (c.gear ? c.gear.def : 0) + (c.weapon ? c.weapon.def : 0);
  // クルー一覧(装備/収納画面)の小さな数値表記。「HP 47 / 40 + 7  ATK 5  DEF 5」のように、
  // 現在HP / 基礎maxHp(装備等のボーナス分は「+n」で別掲)・最終ATK・最終DEFをまとめて見せる。
  const crewStatLine = (c, s) => {
    // 幅の狭いカード(装備・収納画面の2列カード等)では折り返しが起きうるため、各グループ
    // 内部(「HP」とその値、「/」とその前後、「ATK」「DEF」とその値)は改行禁止のnbspで
    // つなぎ、グループ同士の間の空白(半角スペース2つ)だけを改行可能にする。以前は全て
    // 普通の空白だったため、"DEF 0" のようにラベルと値の間で折り返され見にくかった
    // (実バグ)。
    const nb = " ";
    const base = c.baseMaxHp ?? c.maxHp;
    const bonus = c.maxHp - base;
    const hpPart = `HP${nb}${c.hp}${nb}/${nb}${base}${bonus > 0 ? `${nb}+${nb}${bonus}` : ""}`;
    return `${hpPart}  ATK${nb}${crewAtk(c, s)}  DEF${nb}${crewDef(c)}`;
  };
  const skillCd = (s, base) => hasRelic(s, "echoDrive") ? Math.max(1, base - 1) : base;

  const pushLog = (s, text, hi = false) => ({ ...s, logs: [...(s.logs || []).slice(-60), { text, hi, k: uid() }] });
  const addFloat = (s, target, text, color, size = 19) =>
    ({ ...s, floats: [...(s.floats || []), { key: uid(), target, text, color, size, t: Date.now() }] });

  /* ---- ネイティブ橋渡し(iOS WKWebView。無ければ何もしない) ---- */
  const native = (name, body) => {
    try { window.webkit?.messageHandlers?.[name]?.postMessage?.(body); } catch (e) {}
  };
  // インタースティシャルの表示依頼(頻度判定はネイティブ側)。結果は待たない。
  const showInterstitial = (context) => native("interstitial", { action: "show", context });
  // リワード広告を要求。結果は window.__onRewardAdResult__(context, result) で届く。
  // 連打ガード: ボタンの disabled は React state(g.rewardAdPending)の再描画を待つため、
  // 同一ティック内の連続クリック(ダブルタップ)では間に合わないことがある。gRef.current
  // (直近の確定状態)を同期的に読んで弾くことで、既に広告を要求中なら二重発火させない
  // (ネイティブ側で2件の依頼が重なり、先の依頼の結果が取り違えられる事故を防ぐ)。
  const requestRewardAd = (context) => {
    if (gRef.current.rewardAdPending) return;
    if (!window.webkit?.messageHandlers?.rewardAd) {
      // ネイティブ不在(ブラウザ確認時): 失敗として扱う
      setG((s) => ({ ...s, rewardAdPending: null, rewardAdFailedAt: Date.now(), rewardAdFailReason: "unavailable" }));
      return;
    }
    const sb = { ...gRef.current, rewardAdPending: context, rewardAdPendingSince: Date.now(), rewardAdShowing: false, rewardAdLateCtx: null, rewardAdFailedAt: null, rewardAdFailReason: null };
    setG(sb);
    gRef.current = sb;
    native("rewardAd", { action: "show", context });
  };

  // 浮遊数字の自動消去
  useEffect(() => {
    if (!g.floats || g.floats.length === 0) return;
    const id = setInterval(() => {
      setG((s) => {
        if (!s.floats || s.floats.length === 0) return s;
        const now = Date.now();
        const kept = s.floats.filter((f) => now - f.t < 1050);
        return kept.length === s.floats.length ? s : { ...s, floats: kept };
      });
    }, 240);
    return () => clearInterval(id);
  }, [!g.floats || g.floats.length === 0]);

  /* ---- リワード広告の結果を受け取る(ネイティブ → JS) ----
     result は "rewarded" | "dismissed" | "nofill" | "nonetwork" | "unavailable" | "timeout"
     (旧 boolean も許容)。dismissed 以外は全てロード不能系で、理由をそのまま
     rewardAdFailReason に持たせ、rewardAdFailNote 側で文言を出し分ける。 */
  useEffect(() => {
    window.__onRewardAdResult__ = (context, result) => {
      const r = result === true ? "rewarded" : (result || "unavailable");
      native("progress", { event: "reward_ad_result", context, result: r });
      // 珊瑚の祠の報酬2倍。祠の報酬は meta に残っているので、そちらを基準に同期的に判定する
      // (祠を出たあとで結果が届いても、受け取りが残っていれば2倍にする)。
      if (context === "shrine" && r === "rewarded") {
        const s = gRef.current;
        if (s.rewardAdPending !== "shrine" && s.rewardAdLateCtx !== "shrine") {
          native("progress", { event: "reward_lost", context, reason: "not_pending" });
          return; // 二重発火
        }
        const rw = metaRef.current?.shrineReward;
        const ok = !!rw && !rw.reward2x;
        native("progress", ok ? { event: "reward_granted", context } : { event: "reward_lost", context, reason: "already_claimed" });
        const ns = { ...s, rewardAdPending: null, rewardAdShowing: false, rewardAdLateCtx: null, rewardAdFailedAt: null, rewardAdFailReason: null,
          shrine: ok && s.screen === "shrine" && s.shrine ? { ...s.shrine, reward2x: true } : s.shrine };
        setG(ns); gRef.current = ns;
        setMeta((prev) => {
          let m = consumeRewardAdUse(prev, SHRINE_AD_POOL);
          if (ok && m.shrineReward && !m.shrineReward.reward2x) m = { ...m, shrineReward: { ...m.shrineReward, reward2x: true } };
          saveMeta(m);
          return m;
        });
        return;
      }
      if (r !== "rewarded") {
        setG((s) => (s.rewardAdPending === context
          ? { ...s, rewardAdPending: null, rewardAdShowing: false, rewardAdFailedAt: Date.now(), rewardAdFailReason: r }
          : s));
        return;
      }
      // 成功 — 「まだ保留中か」の判定と適用を gRef.current で同期的に行い、その場で gRef.current も
      // 最新化する(珊瑚の祠と同じ形)。ネイティブ側が結果コールバックを二重発火しても、2回目は
      // 保留が消えた gRef.current を見るので、g 側・meta 側とも1回しか消費されない。
      // 2026-12-12: 以前は setG の updater の中で「渡せた」の印を立て、直後にその印を読んでいた。
      // React は updater をすぐ実行しないことがある(「表示開始」の更新が待っているときなど)ため、
      // 報酬は渡るのに reward_lost(not_pending)と送られ、回数も消費されていなかった。
      let effect = "none"; // 効果を実際に適用できたか(計測用)
      const s0 = gRef.current;
      // 見張り番で打ち切った後に届いた「視聴完了」も受け付ける(実際に最後まで見ているため)。
      // 画面がもう適用先でなければ、下の各分岐の phase 判定で効果は付かない(回数だけ消費)。
      if (s0.rewardAdPending !== context && s0.rewardAdLateCtx !== context) {
        native("progress", { event: "reward_lost", context, reason: "not_pending" });
        return;
      }
      const ns = (() => {
        const s = { ...s0, rewardAdShowing: false, rewardAdLateCtx: null, rewardAdFailedAt: null, rewardAdFailReason: null };
        // コンテキストの一致だけでなく、まだ結果を適用して意味のある画面にいるかも
        // 確認する。これが無いと、広告の読み込み中に死亡を確定(あきらめる)した後で
        // 結果が遅れて届いた時、死亡画面(phase:"lost")を無料復活(phase:"battle")で
        // 上書きできてしまう(死亡確定→広告視聴、という組み合わせ技になる)。
        // 広告自体は視聴済みなので回数は消費するが、効果は適用しない(計測は screen_changed)。
        if (context === "revive" && s.phase === "reviveOffer") {
          effect = "granted";
          const crew = s.crew.map((c) => c ? {
            ...c, down: false, burning: 0, poisoned: 0,
            hp: c.down ? Math.round(c.maxHp * 0.6) : Math.min(c.maxHp, Math.round(c.maxHp * 0.8)),
          } : c);
          return pushLog({ ...s, phase: "battle", busy: false, rewardAdPending: null, reviveUsed: true,
            crew, turnIdx: firstActive(crew, -1) }, "観測機を再起動。隊が息を吹き返した!", true);
        }
        if (context === "double" && s.phase === "spoils") {
          effect = "granted";
          // 追加の1セットは振り直しだが、残響片(記憶結晶)の数だけは元の戦利品と必ず同じにする
          // (「残響片を検出→広告で2倍」と案内しているのに、振り直しで残響片が出ないのを防ぐ)。
          const shardCount = s.drops.filter((d) => d.itemId === "shard").length;
          const extra = [
            ...rollDrops(s.enemies.filter((e) => e.hp <= 0 && !e.fled), s.depth, s).filter((d) => d.itemId !== "shard"),
            ...Array.from({ length: shardCount }, () => makeConsumable("shard")),
          ];
          return pushLog({ ...s, rewardAdPending: null, doubleClaimed: true, drops: [...s.drops, ...extra] },
            "広告視聴で、追加の物資が浮上した。", true);
        }
        // 海域突破(ボス撃破)画面: 主の戦利品(装備・遺物)をもう1セット。
        // 以前は2倍物資の案内が戦利品画面(spoils)にしか無く、ボス撃破では一度も出ていなかった。
        // 主の記憶結晶は各海域で1つだけ(重複させない)ので、追加分には含めない。
        if (context === "double" && s.phase === "zoneClear" && !s.doubleClaimed) {
          effect = "granted";
          const extra = rollDrops(s.enemies.filter((e) => e.hp <= 0 && !e.fled), s.depth, s, { noBossShard: true });
          return pushLog({ ...s, rewardAdPending: null, doubleClaimed: true, drops: [...s.drops, ...extra] },
            "広告視聴で、主の戦利品(装備・遺物)がもう一度浮上した。", true);
        }
        return { ...s, rewardAdPending: null };
      })();
      setG(ns); gRef.current = ns;
      // 視聴完了(rewarded)が届いたのに報酬を渡せなかった場合は reward_lost を送り、
      // ネイティブの reward_ad_completed との差としてレポートで検知できるようにする。
      native("progress", effect === "granted"
        ? { event: "reward_granted", context }
        : { event: "reward_lost", context, reason: "screen_changed" });
      setMeta((prev) => {
        const m = consumeRewardAdUse(prev, context);
        const m2 = context === "revive" ? { ...m, reviveUsedThisRun: true } : m;
        saveMeta(m2);
        return m2;
      });
      if (context === "revive") native("progress", { event: "revive" });
    };
    // ネイティブが広告の表示を始めた合図。ここから先は広告の再生時間なので、見張り番を止める。
    window.__onRewardAdShowing__ = (context) => {
      // gRef.current も即座に最新化する(直後に届く視聴完了が古い状態で上書きしないように)。
      const s = gRef.current;
      if (s.rewardAdPending !== context || s.rewardAdShowing) return;
      const ns = { ...s, rewardAdShowing: true };
      setG(ns); gRef.current = ns;
    };
    window.__onInterstitialClosed__ = () => {};
    return () => { delete window.__onRewardAdResult__; delete window.__onRewardAdShowing__; delete window.__onInterstitialClosed__; };
  }, []);

  // リワード広告の読み込み待ち(rewardAdPending)の見張り番。ネイティブ側から
  // 結果コールバックが永遠に届かなかった場合(読み込み失敗が黙って握りつぶされた、
  // バックグラウンド復帰時に広告オブジェクトが差し替わって通知が飛ばなくなった、等)
  // でも、ボタンが「読み込み中…」のまま永久に押せなくなるのを防ぐための安全弁。
  // 一定時間たっても解決しなければ、失敗扱いにして解除する(広告自体の結果は
  // 遅れて届いても g.rewardAdPending がもう一致しないため無視される=安全)。
  // 以前はこの時間に「広告の再生時間」まで含まれていたため、読み込みに数秒+30秒広告+
  // 終了画面で40秒を超え、視聴中に失敗扱い→後から届いた視聴完了が無視され、報酬が一度も
  // 付かない実バグになっていた。表示開始の合図(rewardAdShowing)以降は数えない。
  useEffect(() => {
    if (!g.rewardAdPending || g.rewardAdShowing) return;
    const since = g.rewardAdPendingSince || Date.now();
    const elapsed = Date.now() - since;
    const REWARD_AD_TIMEOUT = 40000;
    const id = setTimeout(() => {
      setG((s) => (s.rewardAdPending && s.rewardAdPendingSince === since
        ? { ...s, rewardAdPending: null, rewardAdPendingSince: null, rewardAdLateCtx: s.rewardAdPending, rewardAdFailedAt: Date.now(), rewardAdFailReason: "timeout" }
        : s));
    }, Math.max(1000, REWARD_AD_TIMEOUT - elapsed));
    return () => clearTimeout(id);
  }, [g.rewardAdPending, g.rewardAdPendingSince, g.rewardAdShowing]);

  // 在庫不足(nofill)はユーザー側の環境が原因ではないため、他と文言を分ける
  // (通信エラー・広告ブロック案内を出しても的外れになってしまう)。
  const rewardAdFailNote = (style) => {
    const s = g;
    if (!s.rewardAdFailedAt || s.rewardAdPending != null) return null;
    const text = s.rewardAdFailReason === "dismissed"
      ? "広告の視聴が途中で中断されました。もう一度お試しください。"
      : s.rewardAdFailReason === "nofill"
      ? "ただいま表示できる広告がありません。少し時間をおいてお試しください。"
      : s.rewardAdFailReason === "nonetwork"
      ? "通信状態をご確認のうえ、もう一度お試しください。"
      : "広告を読み込めませんでした。広告ブロック・コンテンツブロッカー・VPN が有効な場合は解除のうえ、アプリを再起動してお試しください。";
    return (
      <div className="sd-note" style={{ color: "var(--ink-dim)", borderColor: "var(--line-2)", ...style }}>
        {text}
      </div>
    );
  };

  /* ---------- 潜航の開始 ---------- */
  // partySize: 出航編成で選んだ人数。途中の救難信号で増えるのもこの人数まで(空席の数で決まる)。
  function startDive(chosenCrew, fromZone = null, carryPickIds = null, partySize = null) {
    clearGameState();
    const start = fromZone != null ? fromZone * 10 + 1 : (Math.min(meta.checkpoint, 10) - 1) * 10 + 1;
    // 持ち越し品は、海域を選んでの再挑戦(fromZone 指定あり)でも通常の潜航と同じく適用する。
    // 以前は再挑戦時だけ「持ち込めません」として弾いていたが、それだと今まで持ち越し装備・
    // 遺物込みでクリアできていた海域が、再挑戦のたびに素の状態へ戻されて急にクリアできなく
    // なってしまっていた(実質的な弱体化に感じられるため撤廃)。
    // 船内ストレージ(meta.carried、最大 storageN 点)は潜航1回で全部は持ち出せない
    // (装備・消耗品 carryN 点 ＋ 遺物 relicN 点、それぞれ独立した枠)。スコアの高い順に
    // 選ばれた分だけをこの潜航へ積み込み、選ばれなかった残りはストレージに置いたままにする
    // (以前は毎回ストレージを丸ごと空にして全部持ち出していたため、ストレージを大きくする
    // 意味が無かった)。
    // 遺物は潜航開始時にストレージから持ち出せない(以前は「お気に入りの遺物を毎回同じ
    // ものを積んで出航」が最適解になり、遺物込みの編成が固定化していた)。遺物は潜航中に
    // 見つけた物だけをその場で relicN 件まで装着でき、持ち帰った遺物は鍛冶の素材になる。
    const storagePool = (meta.carried || []).filter((x) => x.kind !== "relic");
    // プレイヤーが出航編成画面で明示的に選んだ物があればそれを使う。無指定(未指定/null)
    // の場合のみ、従来通りスコアの高い順の自動選抜にフォールバックする。
    const pickedIds = new Set(carryPickIds
      || recommendCarry({ crew: [], bag: storagePool }, carryN));
    // 枠(carryN)を超えて選ばれていても、ここで必ずクランプする(防御的: 選択UI側の
    // 制御を信用しすぎず、万一ズレても超過して持ち出せないようにする)。
    const requested = storagePool.filter((x) => pickedIds.has(x.id));
    const picked = requested.slice(0, carryN);
    const pickedSet = new Set(picked.map((x) => x.id));
    // leftoverStorage は storagePool(遺物を除いた抜き出し候補)基準ではなく、必ず
    // meta.carried 全体から積み込んだ分だけを除く形で作る。storagePool 基準にすると、
    // そこから意図的に除外した遺物がストレージから丸ごと消えてしまう(実バグになる)。
    const leftoverStorage = (meta.carried || []).filter((x) => !pickedSet.has(x.id));
    const carriedGear = picked.filter((x) => x.kind === "gear").map((x) => ({ ...x, id: uid() }));
    const carriedItems = picked.filter((x) => x.kind === "item").map((x) => ({ ...x, id: uid() }));
    // 遺物は潜航開始時には一切持ち出さない(上記の方針により storagePool/picked に
    // 遺物は含まれない)。
    const crew = chosenCrew.map((c) => {
      const nc = { ...c, id: uid(), cd: 0, buffAtk: 0, guard: 0, down: false };
      nc.baseMaxHp = nc.maxHp;
      return nc;
    });
    const struct = skillStructural(meta.skills);
    // 潜航開始時に無料で渡す救命キット・冷却剤は「この潜航限定」の安全網であって、
    // 持ち帰れる戦利品ではない(starter:true)。allSalvage() で除外するため、ロックしても
    // 意味が無い自動ロックは適用しない(保護設定(回復品自動ロック)が効いているように
    // 見えてしまうのを避ける)。
    const startBag = [makeConsumable("medkit"), ...struct.start.map((id) => makeConsumable(id))]
      .map((it) => ({ ...it, starter: true }));
    // 開始深度が海域1より先(チェックポイント継続/海域再選択)の場合、遺物が一切無い
    // 状態でいきなり深い海域の敵に挑むことになり、難易度曲線が合わなくなる(遺物は
    // ストレージから持ち出せず、深度1から積み上げる前提でバランスされているため)。
    // 海域インデックス(到達済みの海域数)分だけ、遺物枠(relicN)の上限までその場で新規に
    // ランダム抽選して持たせる(ストレージ経由ではないので「毎回違う遺物で」の方針どおり、
    // 出発するたびに組み合わせが変わる)。
    const startZone = zoneOf(start);
    const startRelics = [];
    if (startZone > 0) {
      const n = Math.min(relicN, startZone);
      for (let i = 0; i < n; i++) {
        const r = makeRelic(startRelics, { luck: 1, depth: start });
        if (!r) break;
        startRelics.push(r);
      }
    }
    let base = {
      screen: "dive", depth: start, node: 0, nodes: layerNodes(start, skillEffectTotal(meta.skills, "signalRate"), crew), phase: "battle",
      crew, relics: startRelics, bag: startBag, enemies: [],
      turnIdx: 0, aiming: null, pendingSkill: false, busy: false,
      logs: [], floats: [], drops: [], hitId: null, guardTurns: 0,
      confirm: null, full: false, bagOpen: false, eventDone: false, recruit: null,
      reviveUsed: false, scrapCount: 0,
      coach: meta.dives === 0,
    };
    // 持ち越した装備は収納へ。装備画面で任意のクルーに装着する
    base.bag.push(...carriedGear, ...carriedItems);
    base.crew = base.crew.map((c) => {
      const mx = crewMaxHp(c, base);
      return { ...c, maxHp: mx, hp: mx };
    });
    // 編成枠(3〜8、スキルツリー「編成拡大」で拡張)まで空席を詰めておく。
    // 途中の救難信号での勧誘先を確保するため。
    const capMax = Math.min(PARTY_MAX, PARTY_BASE + struct.crewSlots);
    const cap = partySize == null ? capMax : Math.max(base.crew.length, Math.min(capMax, partySize));
    while (base.crew.length < cap) base.crew.push(null);
    // 積み込んだ分(picked)だけをストレージから消費する。選ばれなかった残り
    // (leftoverStorage)は次の潜航のためにそのままストレージへ残す。
    setMeta((prev) => {
      const m2 = { ...prev, dives: prev.dives + 1, reviveUsedThisRun: false, carried: leftoverStorage, ...(partySize != null ? { partyPick: cap } : {}) };
      saveMeta(m2);
      return m2;
    });
    native("progress", { event: "dive_start", depth: start });
    setG(enterNode(base, true));
  }

  // 海域図鑑コンプ報酬(残響片+5)。未受領かつコンプ済みなら 5、それ以外 0。
  function zoneCompShards(depth) {
    const zi = zoneOf(depth);
    if (meta?.zoneCompRewarded?.[zi]) return 0;
    return zoneBestiaryStatus(zi, meta).complete ? 5 : 0;
  }

  // 遭遇した敵を観測記録(図鑑)へ永続登録
  function registerSeen(enemies, depth) {
    setMeta((prev) => {
      const seen = { ...(prev?.seen || {}) };
      let changed = false;
      for (const e of enemies) {
        const key = e.anomaly ? `mutant${zoneOf(depth)}` : e.bookId;
        if (key && !seen[key]) { seen[key] = true; changed = true; }
      }
      if (!changed) return prev;
      const m = { ...prev, seen };
      saveMeta(m);
      return m;
    });
  }
  // 手に入れた遺物(装着中・収納の中)を、観測記録の「遺物」へ永続登録する。
  // 遺物が隊に入る経路(残骸・ボス報酬・開始時など)は多いので、個別に足さずに状態から拾う。
  useEffect(() => {
    const ids = [...(g.relics || []), ...(g.bag || []).filter((it) => it.kind === "relic")].map((r) => r.relicId).filter(Boolean);
    if (ids.length === 0) return;
    setMeta((prev) => {
      if (!prev) return prev;
      const relicSeen = { ...(prev.relicSeen || {}) };
      let changed = false;
      for (const id of ids) if (!relicSeen[id]) { relicSeen[id] = true; changed = true; }
      if (!changed) return prev;
      const m = { ...prev, relicSeen };
      saveMeta(m);
      return m;
    });
  }, [g.relics, g.bag]);
  // awardSpecimen() の戻り値から、ログに残す「何段まで更新されたか」の一文を作る。
  function specimenProgressText(prog) {
    if (!prog) return "";
    return prog.unlocked
      ? `${prog.subject}の生態レポートが解放された(${prog.stage}/${SPECIMEN_UNLOCK})!`
      : `${prog.subject}の生態レポートが ${prog.stage}/${SPECIMEN_UNLOCK} 段まで進んだ。`;
  }
  // 観測対象(通常種 or 変異種)の表示名。ログに「何を何段まで記録したか」を出すために使う。
  function specimenSubjectName(bookId) {
    if (ENEMY_BOOK[bookId]) return ENEMY_BOOK[bookId].name;
    const m = /^mutant(\d+)$/.exec(bookId || "");
    if (m) return ANOMALIES[Number(m[1])]?.name || bookId;
    return bookId || "標本";
  }
  // 標本を1つ追加(SPECIMEN_UNLOCK 個で生態レポート第2段が解放)。
  // 呼び出し側がログに「◯◯の生態レポートが n/SPECIMEN_UNLOCK 段まで進んだ」と残せるよう、
  // 適用後の段数を戻り値で返す(変化が無かった場合は null)。
  function awardSpecimen(bookId, n = 1) {
    // 「回収してすべて」等で同じ種の標本を1アクション内で複数個回収すると、この関数が
    // 再描画を挟まず連続で呼ばれる。metaRef.current を都度読むと後の呼び出しが前の加算を
    // 見落として上書きしてしまう(取りこぼし)ため、必ず functional updater で積み上げる。
    // 加えて、戻り値用の段数もこの同一ティック内の連続呼び出しに追従させるため、
    // metaRef.current 自身もここで即座に最新化しておく(次のレンダーを待たない)。
    const cur = metaRef.current?.specimens?.[bookId] || 0;
    const next = Math.min(SPECIMEN_UNLOCK, cur + n);
    setMeta((prev) => {
      const prevCur = prev.specimens?.[bookId] || 0;
      const prevNext = Math.min(SPECIMEN_UNLOCK, prevCur + n);
      if (prevNext === prevCur) return prev;
      const m2 = { ...prev, specimens: { ...(prev.specimens || {}), [bookId]: prevNext } };
      saveMeta(m2);
      return m2;
    });
    if (next === cur) return null;
    metaRef.current = { ...metaRef.current, specimens: { ...(metaRef.current?.specimens || {}), [bookId]: next } };
    return { subject: specimenSubjectName(bookId), stage: next, unlocked: next >= SPECIMEN_UNLOCK && cur < SPECIMEN_UNLOCK };
  }

  function enterNode(s0, isDiveStart = false) {
    const kind = s0.nodes[s0.node];
    let s = { ...s0, aiming: null, pendingSkill: false, drops: [], eventDone: false, recruit: null, relicChoice: null, confirm: null };
    // 潮汐硝子: 階層開始時に回復
    if (hasRelic(s, "tideGlass")) {
      s.crew = s.crew.map((c) => !c || c.down ? c : { ...c, hp: Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.08)) });
    }
    if (kind === "battle" || kind === "boss") {
      // 「準備」フェーズ(phase:"prep")は、装備・収納を自由に開けてからプレイヤーが
      // 任意のタイミングで戦闘を開始できるようにする仕組み。2026-11-09: 通常戦闘にも
      // 毎回挟んでいたが「反応を検知みたいな装備確認はボス前だけでいい」という要望を
      // 受け、ボス戦の直前(kind === "boss")だけに限定した(通常戦闘はいきなり始まる)。
      // 2026-11-10: 潜航開始直後(isDiveStart)だけは例外とし、通常戦闘でも準備フェーズを
      // 挟む。出航編成はランダム抽選かつ持ち出し品も鍛冶・倉庫から積んだ直後のため、
      // 最初の1戦だけは装備を整える機会を用意したいという要望を受けた。
      if (kind === "boss" || isDiveStart) return { ...s, phase: "prep" };
      return startBattlePhase(s, kind);
    }
    s.phase = kind;
    if (kind === "signal") s.recruit = rollRecruits(s.depth, s.crew);
    return s;
  }
  // enterNode から分離: 実際に戦闘フェーズへ入る処理(敵生成・開幕効果)。
  // 「準備」フェーズから「戦闘を開始する」を押した時にも同じ処理を使う。
  function startBattlePhase(s0, kind) {
    let s = { ...s0, phase: "battle" };
    const crewSize = livingCrewCount(s.crew);
    s.enemies = kind === "boss" ? [makeBoss(s.depth, crewSize)] : encounterFor(s.depth, crewSize);
    registerSeen(s.enemies, s.depth);
    // 残響レンズ: 開幕で全弱点を看破(veiled中の個体の擬態も見抜く。表示上は弱点が
    // 見えているのに実際は耐性扱いのまま、という矛盾を避けるため veiled も同時に解く)。
    if (hasRelic(s, "sonarLens")) {
      s.enemies = s.enemies.map((e) => ({ ...e, scanned: true, veiled: false }));
      const lensEnemies = s.enemies;
      setMeta((prev) => {
        const rec = JSON.parse(JSON.stringify(prev?.scanned || {}));
        let changed = false;
        for (const e of lensEnemies) if (recordFullScan(rec, e)) changed = true;
        if (!changed) return prev;
        const m = { ...prev, scanned: rec };
        saveMeta(m);
        return m;
      });
    }
    // 与圧電池 / 予圧起動: 戦闘開始時に全スキルCD解除
    if (hasRelic(s, "pressureCell") || skillHas(meta?.skills, "primeSkill")) s.crew = s.crew.map((c) => c ? { ...c, cd: 0 } : c);
    // 始動時の呼吸: 戦闘開始時にHP回復
    // (map のコールバック内で代入先と同じ変数 s を書き換えると、その代入が握りつぶされる
    // 実バグ(bomb-item.test.jsx で回帰済み)と同じ形になるため、新しい配列の計算と
    // s へのログ/フロート積み上げを完全に分離してから、最後に一度だけ s.crew を差し替える)。
    const bsh = skillEffectTotal(meta?.skills, "battleStartHeal");
    if (bsh > 0) {
      const newCrew = [];
      for (const c of s.crew) {
        if (!c || c.down) { newCrew.push(c); continue; }
        const amt = Math.round(c.maxHp * bsh);
        if (amt <= 0) { newCrew.push(c); continue; }
        s = addFloat(s, c.id, `回復+${amt}`, "var(--ok)", 16);
        s = pushLog(s, `${c.name}のHPが${amt}回復した。`);
        newCrew.push({ ...c, hp: Math.min(c.maxHp, c.hp + amt) });
      }
      s = { ...s, crew: newCrew };
    }
    s.crew = s.crew.map((c) => c ? { ...c, guard: 0 } : c);
    s.guardTurns = 0;
    s.turnIdx = firstActive(s.crew, -1);
    s.turn = 1;
    s = pushLog(s, "【戦闘開始】");
    s = pushLog(s, kind === "boss" ? `── ${ZONES[zoneOf(s.depth)].boss.name} を捕捉。` : "反応あり。交戦を開始する。", kind === "boss");
    if (s.enemies.some((e) => e.anomaly)) s = pushLog(s, "……未知の反応。異常個体が混ざっている!", true);
    s = pushLog(s, `── ターン${s.turn} ──`);
    return s;
  }
  // 「準備」フェーズから戦闘を開始する
  const beginBattle = withAdvanceLock(() => setG((s) => {
    if (s.phase !== "prep") return s;
    return startBattlePhase(s, s.nodes[s.node]);
  }));
  const firstActive = (crew, from) => {
    for (let i = from + 1; i < crew.length; i++) if (crew[i] && !crew[i].down) return i;
    return -1;
  };

  function nextNode(s0) {
    let s = { ...s0 };
    if (s.node + 1 < s.nodes.length) { s.node += 1; return enterNode(s); }
    const nd = s.depth + 1;
    if (nd > 100) return s;
    s.depth = nd; s.node = 0; s.nodes = layerNodes(nd, skillEffectTotal(meta?.skills, "signalRate"), s.crew);
    if (layerOf(nd) === 1) s = pushLog(s, `海域 ${zoneOf(nd) + 1}「${ZONES[zoneOf(nd)].name}」へ到達。深度 ${depthMeters(nd)}m。`, true);
    else s = pushLog(s, `深度 ${depthMeters(nd)}m。水圧が増していく。`);
    // 主を倒して次の海域へ入った直後は、傷や装備を整えられるよう準備フェーズを挟む
    return enterNode(s, layerOf(nd) === 1);
  }

  /* ---------- ダメージ計算 ---------- */
  function strike(enemy, atk, dmgType, mult, s, scannedRec) {
    let aff = 1, tag = null;
    const weakBonus = (hasRelic(s, "coilHeart") ? 0.25 : 0)
      + skillEffectTotal(meta?.skills, "weakMult");
    // 擬態中(veiled)は見破るまで本当の弱点・耐性を一切寄せ付けない。すべての属性を
    // 耐性扱いにする(走査で見破った瞬間にveiledが外れ、以後は通常の弱点/耐性判定に戻る)。
    if (enemy.veiled) { aff = AFF_R; tag = "res"; }
    else if (enemy.weak.includes(dmgType)) { aff = AFF_W + weakBonus; tag = "weak"; }
    else if (enemy.resist.includes(dmgType)) { aff = AFF_R; tag = "res"; }
    if (enemy.exposed > 0) aff *= 1.25;
    const elemPct = skillEffectTotal(meta?.skills, "elemDmg", (e) => e.element === dmgType);
    const allPct = skillEffectTotal(meta?.skills, "allDmgPct");
    const dmg = Math.max(1, Math.round(atk * mult * aff * (1 + elemPct + allPct) * rnd(0.92, 1.08)) - enemy.def);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    // 擬態中の "res" は見せかけで、本当の弱点/耐性ではないので観測記録(図鑑)には残さない
    // (見破った後に正しい弱点/耐性が記録され直す)。
    if (tag && enemy.bookId && !enemy.anomaly && !enemy.veiled) {
      const rec = scannedRec[enemy.bookId] || (scannedRec[enemy.bookId] = { w: [], r: [] });
      const list = tag === "weak" ? rec.w : rec.r;
      if (!list.includes(dmgType)) list.push(dmgType);
    }
    return { dmg, tag };
  }
  const fLabel = (r) => r.tag === "weak" ? `弱点 ${r.dmg}` : r.tag === "res" ? `耐性 ${r.dmg}` : `${r.dmg}`;
  const fColor = (r) => r.tag === "weak" ? "var(--amber)" : r.tag === "res" ? "var(--ink-dimmer)" : "var(--ink)";

  /* ---------- クルーの行動 ---------- */
  async function act(useSkill, targetId, allyId) {
    if (actLockRef.current) return; // 同一ターン内での二重発火をここで確実に止める
    const s0 = gRef.current;
    if (s0.busy || s0.phase !== "battle") return;
    const c = s0.crew[s0.turnIdx];
    if (!c || c.down) return;
    const t = CREW_TYPES[c.type];
    if (useSkill && c.cd > 0) return;
    actLockRef.current = true;
    try {

    // ネイティブへ行動SEを要求(医療士の回復技は heal、それ以外は attack)
    playSE(useSkill && c.type === "medic" ? "heal" : "attack");

    let s = { ...s0, busy: true, aiming: null, allyAim: null, healPick: null, pendingSkill: false };
    const enemies = s.enemies.map((e) => ({ ...e }));
    // 空席(null)は必ず null のまま保つ({...null} は {} を作ってしまい、
    // 以後 Boolean 判定で「実在するクルー」と誤認されて落ちる原因になる)
    let crew = s.crew.map((x) => x ? { ...x } : x);
    const scannedRec = JSON.parse(JSON.stringify(meta.scanned || {}));
    const atk = crewAtk(c, s);
    const floats = [];
    // 敵は同名の個体が複数いることがあるため、名前だけでは区別できない。画面上の並び順
    // (enemies配列のインデックス)で「敵1」「敵2」…とログに残す。
    const enemyTag = (id) => {
      const idx = enemies.findIndex((e) => e.id === id);
      return idx >= 0 ? `敵${idx + 1}` : "敵";
    };
    const F = (id, r) => {
      floats.push({ key: uid(), target: id, text: fLabel(r), color: fColor(r), size: r.tag === "weak" ? 22 : 18, t: Date.now() });
      s = pushLog(s, `${enemyTag(id)}に${r.dmg}ダメージを与えた。`);
    };
    const alive = () => enemies.filter((e) => e.hp > 0);
    let target = enemies.find((e) => e.id === targetId && e.hp > 0) || alive()[0];

    if (!useSkill) {
      // 通常攻撃
      if (!target) { setG({ ...s, busy: false }); return; }
      const r = strike(target, atk, t.dmg, 1.0, s, scannedRec); F(target.id, r);
      // 毒腺フィン: 25%で毒付与
      if (hasRelic(s, "toxinFin") && target.hp > 0 && !target.poisoned && Math.random() < 0.25) {
        target.poisoned = 3; target.poisonDmg = Math.max(2, Math.round(atk * 0.2));
        s = pushLog(s, `毒腺フィンの毒が${enemyTag(target.id)}に回った。`);
        floats.push({ key: uid(), target: target.id, text: "毒", color: "#9f9", size: 14, t: Date.now() });
      }
      s = pushLog(s, `${c.name}の攻撃。`);
    } else {
      switch (c.type) {
        case "harpoon": {
          if (!target) break;
          const r = strike(target, atk, t.dmg, 2.3, s, scannedRec); F(target.id, r);
          target.def = Math.max(0, target.def - 3);
          floats.push({ key: uid(), target: target.id, text: "装甲-3", color: "var(--ink-dim)", size: 12, t: Date.now() });
          s = pushLog(s, `${c.name}の貫通銛が装甲を抉る。`, true);
          break;
        }
        case "sweeper": {
          for (const e of alive()) { const r = strike(e, atk, t.dmg, 1.1, s, scannedRec); F(e.id, r); }
          s = pushLog(s, `${c.name}の掃海波が広がる。`, true);
          break;
        }
        case "cabler": {
          if (!target) break;
          const r = strike(target, atk, t.dmg, 1.4, s, scannedRec); F(target.id, r);
          // 麻痺耐性(paralyzeImmune)が立っている間は麻痺が乗らない(はめ殺し対策)。
          // 2026-11-21: ボスは麻痺1ターン(通常敵は2ターン)。2ターンだと電纜技師1人で
          // ボスが3ターンに1回しか動けず、ボス戦の難しさがほぼ消えていた。
          if (!target.paralyzeImmune) {
            target.paralyzed = target.boss ? 1 : CABLER_PARALYZE_TURNS;
            s = pushLog(s, `${c.name}の連鎖放電。対象が麻痺した。`, true);
          } else {
            s = pushLog(s, `${c.name}の連鎖放電。対象は麻痺耐性で効かなかった。`, true);
          }
          const idx = enemies.findIndex((e) => e.id === target.id);
          const near = enemies.slice(idx + 1).find((e) => e.hp > 0) || enemies.slice(0, idx).reverse().find((e) => e.hp > 0);
          if (near) { const r2 = strike(near, atk, t.dmg, 0.8, s, scannedRec); F(near.id, r2); }
          break;
        }
        case "thermal": {
          if (!target) break;
          const r = strike(target, atk, t.dmg, 1.8, s, scannedRec); F(target.id, r);
          target.burning = 3; target.burnDmg = Math.max(3, Math.round(atk * 0.35));
          s = pushLog(s, `${c.name}が炉心を開放。対象が燃え続ける。`, true);
          break;
        }
        case "medic": {
          // プレイヤーが選んだ味方を回復(未指定なら最も傷ついた味方/戦闘不能を優先)
          const cand = crew.filter(Boolean);
          const downed = cand.filter((x) => x.down);
          // HP満タンの相手は対象にしない(指定IDが満タンでも無視して自動選択にフォールバック)
          const tgt = (allyId && cand.find((x) => x.id === allyId && x.hp < x.maxHp))
            || downed[0] || cand.filter((x) => !x.down && x.hp < x.maxHp).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
          if (tgt) {
            const wasDown = tgt.down;
            const amt = wasDown
              ? Math.round(tgt.maxHp * (hasRelic(s, "blackBox") ? 0.5 : 0.3))
              : Math.round(tgt.maxHp * 0.55);
            tgt.down = false;
            tgt.hp = Math.min(tgt.maxHp, (wasDown ? 0 : tgt.hp) + amt);
            floats.push({ key: uid(), target: tgt.id, text: `回復+${amt}`, color: "var(--ok)", size: 20, t: Date.now() });
            s = pushLog(s, wasDown ? `${c.name}が${tgt.name}を蘇生した!` : `${c.name}が${tgt.name}を縫合した。`, true);
            s = pushLog(s, `${tgt.name}のHPが${amt}回復した。`);
          }
          break;
        }
        case "scanner": {
          let unveiled = false;
          for (const e of enemies) if (e.hp > 0) {
            if (e.veiled) { e.veiled = false; unveiled = true; }
            e.scanned = true; e.exposed = 3;
            recordFullScan(scannedRec, e);
          }
          s = pushLog(s, `${c.name}の全域走査。敵の弱点が露わになった。`, true);
          // 擬態(veiled)を見破った瞬間だけの専用ログ。「気づき」の手応えを言葉で返す。
          if (unveiled) s = pushLog(s, "……擬態が剥がれていく。これが、本当の姿。", true);
          break;
        }
        case "diver": {
          s.guardTurns = 2;
          crew = crew.map((x) => x ? { ...x, guard: 2 } : x);
          s = pushLog(s, `${c.name}が耐圧殻を展開。隊の被害を抑える。`, true);
          break;
        }
        case "resonator": {
          for (const e of alive()) { const r = strike(e, atk, t.dmg, 0.9, s, scannedRec); F(e.id, r); }
          // 2026-11-21: 以前は buffAtk/buffT を 0.30/3 で上書きしていたため、人魚の祝福(+25〜45%・
          // 6ターン以上)が乗っている時に使うと祝福が消えて弱くなっていた。強い方を残す。
          crew = crew.map((x) => x ? { ...x, buffAtk: Math.max(x.buffAtk || 0, 0.30), buffT: Math.max(x.buffT || 0, 3) } : x);
          s = pushLog(s, `${c.name}の深層共鳴。隊全体が高揚する。`, true);
          break;
        }
      }
    }

    // スキル使用でクールダウン
    crew = crew.map((x) => x && x.id === c.id && useSkill ? { ...x, cd: skillCd(s, t.skill.cd) + 1 } : x);
    s.enemies = enemies; s.crew = crew;
    s.floats = [...s.floats, ...floats];
    s.hitId = target ? target.id : null;
    setG(s);
    setMeta((prev) => { const m2 = { ...prev, scanned: scannedRec }; saveMeta(m2); return m2; });
    await sleep(560);
    await afterAction();
    } finally {
      actLockRef.current = false;
    }
  }

  // 行動後: 撃破判定 → 次のクルー or 敵ターン
  async function afterAction() {
    let s = gRef.current;
    const killed = s.enemies.filter((e) => e.hp <= 0 && !e.counted);
    if (killed.length) {
      let n = { ...s, enemies: s.enemies.map((e) => e.hp <= 0 ? { ...e, counted: true } : e) };
      const specChance = skillEffectTotal(meta?.skills, "killSpecimen");
      let gotSpec = null;
      for (const k of killed) {
        if (k.anomaly) n = pushLog(n, `${k.name}を捕獲! 異層コアが零れ落ちる。`, true);
        else if (k.boss) n = pushLog(n, `${k.name}、沈黙。`, true);
        else {
          n = pushLog(n, `${k.name}を撃破。`);
          // 観測者の記録術: 撃破時にまれに標本採取
          if (specChance > 0 && k.bookId && Math.random() < specChance) gotSpec = k.bookId;
        }
      }
      if (gotSpec) {
        const prog = awardSpecimen(gotSpec);
        n = pushLog(n, `破片から標本を採取した。${specimenProgressText(prog)}`, true);
      }
      setG(n); s = n; await sleep(380);
    }
    if (s.enemies.filter((e) => e.hp > 0).length === 0) return victory(s.enemies);
    // 次に動けるクルー
    const next = firstActive(s.crew, s.turnIdx);
    if (next >= 0) { setG({ ...s, turnIdx: next, busy: false }); return; }
    await enemyPhase();
  }

  /* ---------- 敵ターン ---------- */
  async function enemyPhase() {
    let s = { ...gRef.current };
    let enemies = s.enemies.map((e) => ({ ...e }));
    let crew = s.crew.map((c) => c ? { ...c } : c);
    const gillHalf = hasRelic(s, "gillFilter");
    const finCut = hasRelic(s, "pressureFin");

    // 踏みとどまる意志: 敵ターン開始時にHPが50%以上のクルーは、このターン1回だけ致死ダメージをHP1で耐える
    const endureReady = new Set(skillEffectTotal(meta?.skills, "endure") > 0
      ? crew.filter((c) => c && !c.down && c.hp >= c.maxHp * 0.5).map((c) => c.id) : []);
    const count = enemies.length;
    for (let i = 0; i < count; i++) {
      let e = enemies[i];
      if (!e || e.hp <= 0) continue;
      if (crew.every((c) => !c || c.down)) break;

      // 異常個体は攻撃せず、時間切れで逃走
      if (e.anomaly) {
        e.fleeIn -= 1;
        if (e.fleeIn <= 0) { e.hp = 0; e.counted = true; e.fled = true; s = pushLog(s, `${e.name}は深部へ消えていった……`); }
        else s = pushLog(s, `${e.name}は不安定に明滅している(残り${e.fleeIn})。`);
        continue;
      }
      // 麻痺で行動不能
      if (e.paralyzed > 0) {
        e.paralyzed -= 1;
        // 麻痺が解けた直後は2ターン、麻痺耐性がついて再び麻痺しない(はめ殺し対策)。
        // 連鎖放電の再使用間隔だけに頼ると、クールダウン短縮(反響機関)や複数の電纜技師を
        // 交代で使い回すことで永久に行動不能へ固定できてしまうため、対象側にも
        // クールダウンとは独立した猶予を必ず設ける。
        // ボスは耐性を長め(3)にする: 麻痺1ターン+耐性で、電纜技師の再使用間隔(3ターン)ごとに
        // 麻痺させても3ターンに1回止まるだけになる(以前は3ターン中2ターン止まっていた)。
        if (e.paralyzed <= 0) e.paralyzeImmune = e.boss ? 3 : 2;
        s = pushLog(s, `${e.name}は麻痺して動けない。`);
        setG({ ...s, enemies, crew }); await sleep(280);
        s = gRef.current; enemies = s.enemies.map((x) => ({ ...x })); crew = s.crew.map((c) => c ? { ...c } : c);
        continue;
      }
      // ボスの行動
      if (e.boss) {
        const maxS = e.final ? 2 : 1;
        if (e.hp < e.maxHp * (e.summoned === 0 ? 0.55 : 0.25) && e.summoned < maxS && enemies.filter((x) => x.hp > 0).length < 3) {
          e.summoned += 1;
          enemies = [...enemies, ...e.summons.map((id) => makeEnemy(id, s.depth, livingCrewCount(crew)))];
          s = pushLog(s, e.summonLine, true);
          setG({ ...s, enemies, crew }); await sleep(400);
          s = gRef.current; enemies = s.enemies.map((x) => ({ ...x })); crew = s.crew.map((c) => c ? { ...c } : c);
          continue;
        }
        if (!e.charge && Math.random() < 0.28) {
          e.charge = true; s = pushLog(s, `${e.chargeLine}(次は大技)`, true);
          setG({ ...s, enemies, crew }); await sleep(400);
          s = gRef.current; enemies = s.enemies.map((x) => ({ ...x })); crew = s.crew.map((c) => c ? { ...c } : c);
          continue;
        }
      }
      // 人数が4人以上だと、確率で同じ手番にもう1回攻撃する(追撃。enemyHitsFor 参照)
      const hits = enemyHitsFor(crew.filter((c) => c && !c.down).length);
      for (let hit = 0; hit < hits; hit++) {
        // 1回目の攻撃のあとに gRef から配列を取り直しているので、2回目以降は取り直した方の敵を使う
        // (古い e を書き換えると、吸収の回復などが保存されずに消える)
        if (hit > 0) { e = enemies[i]; if (!e || e.hp <= 0) break; }
        // 標的: 生存クルーからランダム(HPが低い者をやや狙う)
        const living = crew.filter((c) => c && !c.down);
        if (living.length === 0) break;
        if (hit > 0) s = pushLog(s, `${e.name}の追撃!`);
        const tgt = Math.random() < 0.35
          ? living.slice().sort((a, b) => a.hp - b.hp)[0]
          : pick(living);
        let dmg = Math.max(1, Math.round(e.atk * rnd(0.9, 1.1)) - crewDef(tgt));
        if (e.boss && e.charge) { dmg = Math.round(dmg * 2); e.charge = false; s = pushLog(s, e.bigLine, true); }
        if (tgt.guard > 0 || s.guardTurns > 0) dmg = Math.max(1, Math.round(dmg * 0.65));
        if (s.coolTurns > 0) dmg = Math.max(1, Math.round(dmg * 0.6));
        if (finCut) dmg = Math.max(1, dmg - 1);
        // スキル 被弾の軽減 / 土壇場の粘り
        const flatDR = skillEffectTotal(meta?.skills, "flatDR");
        if (flatDR > 0) dmg = Math.max(1, dmg - flatDR);
        const lowHpDR = skillEffectTotal(meta?.skills, "lowHpDR");
        if (lowHpDR > 0 && tgt.hp <= tgt.maxHp * 0.25) dmg = Math.max(1, Math.round(dmg * (1 - lowHpDR)));
        // 焼き入れ殻: 1撃の被ダメ上限15
        // 2026-11-21: 以前は固定値15が上限で、敵の攻撃が90〜150になる海域7以降では被ダメージが
        // 8〜9割消え、シミュレーションではクリアした全員がこの遺物を装着していた(外すと
        // クリアまでの潜航回数が約3.7倍)。「一撃で倒されない」保険として最大HPの割合
        // (TEMPERED_HULL_CAP)を上限にする。35%・50%でもまだ他の遺物より突出して強く(壁での突破率が
        // 約2.5倍)、70%で星核の欠片・乗員通信網など他の強い遺物と同程度になった。敵の伸び
        // (ROOKIE_MERCY_END)を1.4倍に上げた後は70%だと再び突出したため、80%にした。
        if (hasRelic(s, "temperedHull")) dmg = Math.min(dmg, Math.max(1, Math.round(tgt.maxHp * TEMPERED_HULL_CAP)));
        if (tgt.hp - dmg <= 0 && endureReady.has(tgt.id)) {
          endureReady.delete(tgt.id);
          dmg = Math.max(0, tgt.hp - 1);
          s = pushLog(s, `${tgt.name}は踏みとどまった! HPが1残った。`, true);
        }
        tgt.hp = Math.max(0, tgt.hp - dmg);
        s = addFloat(s, tgt.id, `${dmg}`, "var(--danger)", 19);
        s = pushLog(s, `${tgt.name}が${dmg}ダメージを受けた。`);
        if (e.drain) {
          const rec = Math.round(dmg / 2);
          e.hp = Math.min(e.maxHp, e.hp + rec);
          s = addFloat(s, e.id, `回復+${rec}`, "var(--ok)", 14);
          s = pushLog(s, `${e.name}のHPが${rec}回復した。`);
        }
        if (e.burn && Math.random() < 0.35 && !tgt.burning) { tgt.burning = 2; s = pushLog(s, `${tgt.name}が燃えている!`); }
        if (e.poison && Math.random() < 0.35 && !tgt.poisoned) { tgt.poisoned = 3; s = pushLog(s, `${tgt.name}が毒に侵された。`); }
        if (tgt.hp <= 0) {
          tgt.down = true; tgt.cd = 0;
          s = pushLog(s, `${tgt.name}が戦闘不能になった。`, true);
          // 乗員通信網: 仲間が倒れると生存者の攻撃力+20%
          if (hasRelic(s, "crewNet")) {
            // 2026-11-21: 以前は無制限に加算され、軍医の蘇生→再び戦闘不能を繰り返すと人魚の祝福の
            // 重ねがけと同じく際限なく積み上がった。加算は CREW_NET_CAP まで(既にそれ以上の
            // 上昇が乗っている場合=人魚の祝福等は、下げずにそのまま残す)。
            crew = crew.map((c) => (c && !c.down && c.id !== tgt.id) ? {
              ...c,
              buffAtk: Math.max(c.buffAtk || 0, Math.min((c.buffAtk || 0) + 0.2, CREW_NET_CAP)),
              buffT: Math.max(c.buffT || 0, 3),
            } : c);
            s = pushLog(s, "乗員通信網が応答した。生存者の戦意が高まっている。", true);
          }
        }
        crew = crew.map((c) => c && c.id === tgt.id ? tgt : c);
        setG({ ...s, enemies, crew }); await sleep(340);
        s = gRef.current; enemies = s.enemies.map((x) => ({ ...x })); crew = s.crew.map((c) => c ? { ...c } : c);
      }
    }

    // ターン終了処理
    const half = hasRelic(s, "gillFilter") || skillHas(meta?.skills, "dotHalf");
    for (const e of enemies) {
      if (e.hp > 0 && e.burning > 0) {
        const d = e.burnDmg || 4;
        e.hp = Math.max(0, e.hp - d); e.burning -= 1;
        s = { ...s, floats: [...s.floats, { key: uid(), target: e.id, text: `燃焼 ${d}`, color: "#ff9b6b", size: 15, t: Date.now() }] };
      }
      // 毒腺フィンの毒。以前は付与されるだけでターン終了時の処理が無く、ダメージが入らなかった
      if (e.hp > 0 && e.poisoned > 0) {
        const d = e.poisonDmg || 2;
        e.hp = Math.max(0, e.hp - d); e.poisoned -= 1;
        s = { ...s, floats: [...s.floats, { key: uid(), target: e.id, text: `毒 ${d}`, color: "#9f9", size: 15, t: Date.now() }] };
      }
      if (e.exposed > 0) e.exposed -= 1;
      if (e.paralyzeImmune > 0) e.paralyzeImmune -= 1;
      // 擬態中(veiled)は毎ターン自己再生する。見破らない限り削り切るだけでは倒せない
      // ようにする演出(見破った瞬間にveiledが外れ、この再生も止まる)。
      if (e.hp > 0 && e.veiled) {
        const regen = Math.round(e.maxHp * 0.04);
        if (regen > 0) {
          e.hp = Math.min(e.maxHp, e.hp + regen);
          s = { ...s, floats: [...s.floats, { key: uid(), target: e.id, text: `再生+${regen}`, color: "var(--ink-dimmer)", size: 14, t: Date.now() }] };
        }
      }
    }
    crew = crew.map((c) => {
      if (!c) return c;
      const n = { ...c };
      if (!n.down && n.burning > 0) {
        const d = Math.max(1, Math.round(n.maxHp * (half ? 0.03 : 0.06)));
        n.hp = Math.max(0, n.hp - d); n.burning -= 1;
        if (n.hp <= 0) n.down = true;
      }
      if (!n.down && n.poisoned > 0) {
        const d = Math.max(1, Math.round(n.maxHp * (half ? 0.025 : 0.05)));
        n.hp = Math.max(0, n.hp - d); n.poisoned -= 1;
        if (n.hp <= 0) n.down = true;
      }
      if (n.cd > 0) n.cd -= 1;
      if (n.guard > 0) n.guard -= 1;
      if (n.buffT > 0) { n.buffT -= 1; if (n.buffT <= 0) n.buffAtk = 0; }
      return n;
    });
    if (s.guardTurns > 0) s.guardTurns -= 1;
    if (s.coolTurns > 0) s.coolTurns -= 1;

    // 撃破された敵の掃除と全滅判定
    const stillAlive = enemies.filter((e) => e.hp > 0).length > 0;
    if (crew.every((c) => !c || c.down)) {
      const downed = { ...s, enemies, crew, busy: false };
      // 復活オファー: リワード残あり & この潜航で未使用
      if (rewardAdUsesLeft(meta, "revive") > 0 && !s.reviveUsed && !meta.reviveUsedThisRun) {
        setG({ ...downed, phase: "reviveOffer" });
        return;
      }
      finalizeLost(downed);
      return;
    }
    if (!stillAlive) { setG({ ...s, enemies, crew, busy: false }); return victory(enemies); }
    const turn = (s.turn || 1) + 1;
    s = pushLog(s, `── ターン${turn} ──`);
    setG({ ...s, enemies, crew, busy: false, turnIdx: firstActive(crew, -1), turn });
  }

  // 全滅を確定して浮上画面へ(復活を使わなかった / 断った場合)
  // deathsBefore: この全滅の前の喪失回数(初めての全滅かの判定用)。起動直後に呼ぶときは、
  // 読み込んだ meta がまだ metaRef に届いていないので、呼び出し側が渡す。
  function finalizeLost(s0, deathsBefore = metaRef.current?.deaths) {
    const s = s0 || gRef.current;
    // state の meta(と、それから出す storageN)は起動直後の振り直しではまだ null のため、
    // metaRef から読む(以前は meta.carried で例外になり、起動のたびに止まっていた)。
    const meta = metaRef.current || {};
    const storageN = storageCapOf(meta);
    // 全滅が確定した時点で持っていた遺物は、帰還時と同じく強化素材へ自動で変換する
    // (遺物はもう個別アイテムとして持ち帰り候補に出てこない)。遺物枠が埋まって収納に
    // 紛れ込んだ遺物(allRelics参照)も必ず含める(含めないと帰還時と同じ一括ロストになる)。
    const relicGain = allRelics(s).reduce((sum, r) => sum + relicMaterialValue(r), 0);
    // 全滅の画面の「最深を更新!」用。更新の前の最深と比べる(表示だけ。保存しない)
    const prevBest = metaRef.current?.bestDepth || 1;
    setMeta((prev) => {
      const m2 = {
        ...prev, deaths: prev.deaths + 1, bestDepth: Math.max(prev.bestDepth, s.depth),
        forgeMaterial: (prev.forgeMaterial || 0) + relicGain,
      };
      saveMeta(m2);
      return m2;
    });
    native("progress", { event: "party_wipe", depth: s.depth });
    native("progress", { event: `party_wipe_${wipeDepthTag(s.depth)}` });
    if (!deathsBefore) native("progress", { event: `first_wipe_${wipeDepthTag(s.depth)}` });
    const dead = { ...s, enemies: s.enemies, crew: s.crew, busy: false };
    // 持ち帰り候補には、その潜航で触れていない既存の船内ストレージ(meta.carried)も
    // 必ず含める(含めないと、死亡確定のたびに既存ストレージが丸ごと消える一括ロストになる)。
    setG({ ...dead, phase: "lost", pick: recommendStorage(dead, storageN, meta.carried || []), wipeNewBest: s.depth > prevBest });
    showInterstitial("wipe");
  }

  /* ---------- 戦利品 ---------- */
  // opts.noBossShard: 主の記憶結晶を含めない(海域突破画面の2倍物資の追加分で使う)
  function rollDrops(enemies, depth, s, opts = {}) {
    const out = [];
    const luck = skillEffectTotal(metaRef.current?.skills, "dropLuck");
    for (const e of enemies) {
      if (e.anomaly) {
        out.push(makeConsumable("core"));
        // 異常個体は特別な報酬だが、レア度は据え置きの固定ではなく深度で変わる
        // (rollRarity に委ねる。低階層の周回で確定に近い形の最高レアが出ないように)
        out.push(makeGear(depth, { luck: 2 + luck }));
        out.push(makeConsumable("specimen", { bookId: `mutant${zoneOf(depth)}` }));
        // 2026-11-21: 以前は捕獲時に残響片+1を直接加算していた(=2倍物資の広告で増えない)。
        // 記憶結晶(残響片)を戦利品として落とし、広告を見ると2倍になる形にした
        // (ダンジョンローグの金枝の精→宝樹の雫→雫2倍広告と同じ構造)。
        for (let i = 0; i < ANOMALY_SHARD_DROPS; i++) out.push(makeConsumable("shard"));
        continue;
      }
      if (e.boss) {
        // 2026-11-21: 主の記憶結晶はその海域で初めて倒した時の1つだけ(以前は毎回1つ+突破報酬の
        // 残響片 初回6/2回目以降1・最終海域は初回10/以降2 が別にあった)。スキル解放の通貨は渋くする方針。
        if (!opts.noBossShard && !(metaRef.current?.bossShardZones || []).includes(zoneOf(depth))) out.push(makeConsumable("shard"));
        out.push(makeGear(depth, { rarity: "deep", luck: 1 + luck }));
        const rel = makeRelic([...(s.relics || []), ...out], { luck: 1, depth });
        if (rel) out.push(rel);
        continue;
      }
      const r = Math.random();
      if (r < 0.42) out.push(makeConsumable());
      else if (r < 0.66) out.push(makeGear(depth, { luck }));
    }
    // 2026-11-21: 通常戦闘でもまれに記憶結晶(残響片)が出る。残響片の出る機会がボス撃破と
    // 異常個体だけだと、2倍物資の広告が1日に数回しか出ず「スキルを集めるために広告を見る」流れが
    // 作れなかった(ダンジョンローグの宝箱から宝樹の雫が出るのと同じ役割)。
    if (enemies.some((e) => !e.boss && !e.anomaly) && Math.random() < BATTLE_SHARD_CHANCE) out.push(makeConsumable("shard"));
    if (out.length === 0) out.push(makeConsumable());
    return out;
  }

  async function victory(enemies, s0) {
    // s0 を渡すと gRef.current の代わりにそちらを使う(タスキル復帰時、まだ描画が
    // 済んでおらず gRef.current が更新されていない状態からでも呼び直せるようにするため)。
    const s = s0 || gRef.current;
    const isBoss = enemies.some((e) => e.boss);
    const caughtAnomaly = enemies.some((e) => e.anomaly && e.hp <= 0 && !e.fled);
    const drops = rollDrops(enemies.filter((e) => e.hp <= 0 && !e.fled), s.depth, s);
    // doubleClaimed/doubleAdDismissed は戦闘ごとに戻す。以前は一度視聴するか×で閉じると、
    // その潜航中は二度と2倍物資の案内が出なかった(潜航1回につき最大1回しか見られなかった)。
    let n = { ...s, busy: false, phase: "spoils", drops, aiming: null, pendingSkill: false, doubleClaimed: false, doubleAdDismissed: false };
    // 戦闘を進めるごとに、たまに少しだけ鉄屑が手に入るようにする
    // (行商に着いた時に交換できるものが何も無い、という状況を減らすため)
    if (Math.random() < 0.35) {
      n.scrapCount = (n.scrapCount || 0) + 1;
      n = pushLog(n, "鉄屑を1個回収した。");
    }
    // 異常個体を捕獲すると記憶結晶(残響片)が戦利品に混ざる(rollDrops の e.anomaly 分岐)
    if (caughtAnomaly) n = pushLog(n, "異常個体を捕獲。記憶結晶が零れ落ちた。", true);
    // 深海記憶体: 勝利後にHP最少のクルーを8%回復
    if (hasRelic(n, "deepMemory")) {
      const cand = n.crew.filter((c) => c && !c.down).sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      if (cand) {
        const amt = Math.round(cand.maxHp * 0.08);
        n.crew = n.crew.map((c) => c && c.id === cand.id ? { ...c, hp: Math.min(c.maxHp, c.hp + amt) } : c);
        n = { ...n, floats: [...(n.floats || []), { key: uid(), target: cand.id, text: `回復+${amt}`, color: "var(--ok)", size: 16, t: Date.now() }] };
        n = pushLog(n, `${cand.name}のHPが${amt}回復した。`);
      }
    }
    if (isBoss) {
      // ボス討伐という達成感のあるタイミングでレビューを促す(表示するかはOS側が判断・制御する)
      native("requestReview", {});
      const zone = zoneOf(s.depth) + 1;
      // 「海域を選んで再挑戦」は、その海域の10階層さえ抜ければ何度でも同じボスへ
      // 挑める(他の海域を経由する必要が無い)。checkpoint(=クリア済みの最先端)より
      // 手前の海域を倒した場合は「既に初回撃破済みの再挑戦」とみなし、大きな永続報酬
      // (満額の残響片)は初回撃破時にしか渡さない(再挑戦でも残響片をわずかに得られる
      // 程度は残す)。
      // 永続ステータス(継承枠・最大HP)は、ボスを倒すだけで際限なく伸び続けると
      // スキルツリーや装備の意味が薄れてしまうため、ボス撃破からは一切増やさない。
      // 継承枠(carrySlots)はレアアイテム(異層コア)からのみ、最大HPはスキルツリー
      // からのみ増える形に統一し、代わりに初回撃破の残響片(スキルツリー通貨)を
      // 大きく増額して報酬としての達成感を確保する。
      // 海域10(最終)は、その先の海域が無いため checkpoint がそれ以上進まず「zone >=
      // checkpoint」が再挑戦でも常に真になってしまう(実バグ: 最終ボスの報酬だけ何度でも
      // 満額もらえてしまっていた)。最終海域だけは meta.clears(周回クリア回数)で
      // 初回判定する。
      // 2026-11-21: 突破報酬の残響片(初回6・以降1、最終海域は初回10・以降2)は廃止した。主から
      // 手に入る残響片は、その海域で初めて倒した時に落とす記憶結晶1つだけ(rollDrops の e.boss 分岐。
      // 何度倒しても重複しない。ダンジョンローグの「苔の心臓」と同じ考え方)。
      const zi = zoneOf(s.depth);
      const bossShard = drops.some((d) => d.itemId === "shard");
      const addBossShardZone = (prev) => (bossShard && !(prev.bossShardZones || []).includes(zi)
        ? { bossShardZones: [...(prev.bossShardZones || []), zi] } : {});
      // 2倍物資の追加分などで直後にもう一度 rollDrops が呼ばれても、この海域の記憶結晶が
      // 再び出ないよう、metaRef にも即座に反映しておく(setMeta の反映は次の描画まで遅れるため)。
      if (bossShard) metaRef.current = { ...metaRef.current, ...addBossShardZone(metaRef.current || {}) };
      if (zone >= 10) {
        // 最終海域(ラスボス)撃破時は、通常の帰還/全滅(allSalvage・NewGameReviewOverlay・
        // finalizeLost)と別のコードパスで直接 meta.carried を確定しており、ここだけ
        // 2つの実バグがあった。
        // ① 既存の船内ストレージ(meta.carried)を混ぜずに今回の潜航分だけの配列で丸ごと
        //    上書きしていた(=ゲームをクリアするたびに既存ストレージが一括ロストする)。
        //    さらに上限を「ストレージ持出枠」carryN(潜航開始時に持ち出せる数、最大9)に
        //    していたが、ここは倉庫の総容量 storageN(他の帰還経路と同じ)であるべきだった。
        // ② 遺物・記憶結晶(残響片アイテム)を、拾った時の自動変換(relicMaterialValue /
        //    meta.shards への変換)を経由せずそのまま倉庫へ個別アイテムとして入れていた
        //    (レビュー指摘: 「ラスボスを倒すと記憶結晶が倉庫に格納されてしまう」
        //    「帰還の際に遺物が倉庫に収納される」と同根。遺物枠が埋まっていると拾った
        //    遺物は s.relics ではなく kind:"relic" のまま s.bag に残る点も allRelics で
        //    合わせて拾う)。
        setMeta((prev) => {
          const pool = [
            ...s.crew.filter(Boolean).flatMap((c) => [c.gear, c.weapon]).filter(Boolean),
            ...s.bag, ...drops,
          ];
          const relicGain = allRelics({ relics: s.relics, bag: pool }).reduce((sum, r) => sum + relicMaterialValue(r), 0);
          const shardGain = pool.filter((it) => CONSUMABLES[it.itemId]?.kind === "shards")
            .reduce((sum, it) => sum + (CONSUMABLES[it.itemId].shardValue || 1), 0);
          const carrySlotGain = pool.filter((it) => CONSUMABLES[it.itemId]?.kind === "carrySlot").length;
          const leftover = pool.filter((it) =>
            it.kind !== "relic" && !["shards", "carrySlot"].includes(CONSUMABLES[it.itemId]?.kind));
          const carried = [...(prev.carried || []), ...leftover]
            .sort((a, b) => itemScore(b) - itemScore(a))
            // storageN(描画時の meta から出す値)ではなく prev から出す。起動直後の勝利の
            // やり直しでは描画前の既定値(50)のままで、船倉拡張の分が切り捨てられていた。
            .slice(0, storageCapOf(prev));
          const cored = applyCores(prev, carrySlotGain).meta;
          const m2 = {
            ...prev, clears: prev.clears + 1,
            bestDepth: 100, carried,
            shards: (prev.shards || 0) + shardGain,
            ...addBossShardZone(prev),
            forgeMaterial: cored.forgeMaterial + relicGain,
            carrySlots: cored.carrySlots,
          };
          saveMeta(m2);
          return m2;
        });
        native("progress", { event: "depth_stage_clear_10" });
        n.phase = "ending";
      } else {
        const gain = zoneCompShards(s.depth);
        setMeta((prev) => {
          const m2 = {
            ...prev,
            bestDepth: Math.max(prev.bestDepth, s.depth),
            checkpoint: Math.max(prev.checkpoint || 1, zone + 1),
            shards: (prev.shards || 0) + gain,
            ...addBossShardZone(prev),
            ...(gain > 0 ? { zoneCompRewarded: { ...(prev.zoneCompRewarded || {}), [zoneOf(s.depth)]: true } } : {}),
          };
          saveMeta(m2);
          return m2;
        });
        native("progress", { event: "zone_clear", zone });
        native("progress", { event: `depth_stage_clear_${zone}` });
        n.phase = "zoneClear";
        n.zoneBossShard = bossShard;
        n.zoneCompBonus = gain;
      }
    }
    setG(n);
  }

  /* ---------- 収集: 拾う ---------- */
  function takePure(s, item) {
    // 同じ item を指す回収を二重に実行しても付与されないよう、
    // 「まだ現在の drops に残っているか」を必ずここで(= setG の updater 内)確認する。
    // 連打で take() が同じ item に対し2回呼ばれても、2回目はここで弾かれる。
    if (!s.drops.some((d) => d.id === item.id)) return s;
    let n = { ...s, drops: s.drops.filter((d) => d.id !== item.id), full: false };
    // 標本 / 残響片 は収納せず即時に反映する
    if (item.itemId === "specimen") {
      const prog = item.bookId ? awardSpecimen(item.bookId) : null;
      return pushLog(n, `標本を採取した。${specimenProgressText(prog) || "観測記録が進む。"}`, true);
    }
    // 記憶結晶/残響片は即時に残響片(スキルツリーの通貨)へ変換する。
    if (CONSUMABLES[item.itemId]?.kind === "shards") {
      // 「回収してすべて」で同一バッチ内に複数の残響片系アイテムが含まれると、この分岐が
      // 再描画を挟まず連続で呼ばれる。functional updater で必ず積み上げること(取りこぼし防止)。
      const gain = CONSUMABLES[item.itemId].shardValue || 1;
      setMeta((prev) => {
        const m = { ...prev, shards: (prev.shards || 0) + gain };
        saveMeta(m);
        return m;
      });
      return pushLog(n, `${item.name}を回収した。残響片+${gain}。`, true);
    }
    // 異層コアは継承枠(全滅時に持ち帰れる装備・消耗品の数)を永続的に+1する唯一の手段。
    // ボス撃破ではこの枠を増やさない方針にしたため、収納を経由せずここで即時反映する。
    if (CONSUMABLES[item.itemId]?.kind === "carrySlot") {
      const text = coreLogText(item.name, metaRef.current);
      setMeta((prev) => {
        const m = applyCores(prev, 1).meta;
        saveMeta(m);
        return m;
      });
      return pushLog(n, text, true);
    }
    // 保護設定(レア以上/回復品)に該当する物は、収納・遺物枠に入る時点で自動的にロックする
    if (matchesAutoLock(item)) item = { ...item, locked: true };
    // 装備(gear)は自動装着しない。収納に入れ、装備画面で任意のクルーに装着する
    if (item.kind === "relic") {
      if ((n.relics || []).length < relicN) {
        n.relics = [...(n.relics || []), item];
        n = refreshHp(n);
        return pushLog(n, `遺物「${item.name}」を確保した。`, true);
      }
      // 2026-11-11: 遺物枠が埋まっている時、ここまでログを一切出さずに収納へ回していたため、
      // タップしても何も起きたように見えず「獲得できない」ように感じられていた。
      // (ボス撃破直後は遺物枠がよく埋まっているため、特に気づかれやすい実害だった。)
      if (n.bag.length >= bagCap) return { ...s, full: true };
      n.bag = [...n.bag, item];
      return pushLog(n, `遺物枠が埋まっているため、「${item.name}」は収納へ回した。装備画面で枠が空けば装着できる。`, true);
    }
    if (n.bag.length >= bagCap) return { ...s, full: true };
    n.bag = [...n.bag, item];
    return n;
  }
  // 装備/遺物の変動を最大HPへ反映
  // 差分は必ず両方向(増減とも)に適用すること。上げ幅だけ加算して下げ幅を無視すると、
  // 高HP装備の着脱を繰り返すだけで現在HPが際限なく回復する無料回復バグになる。
  function refreshHp(s) {
    const crew = s.crew.map((c) => {
      if (!c) return c;
      const mx = crewMaxHp(c, s);
      if (c.down) return { ...c, maxHp: mx };
      // 装備の着脱でクルーの最大HPが変わった時、「今の負傷量」(maxHp − hp、常に0以上)を
      // 固定値として保ったまま、新しいmaxHpに合わせてhpをスライドさせる(装備を変えた
      // 瞬間に受けているダメージの絶対量そのものは変わらない、という考え方)。
      // 以前は差分(新maxHp−旧maxHp)をそのままhpに加算して0〜mxへクランプしていたが、
      // HPが低い時に外す(負の差分がクランプで0に丸められ、本来より少ない分しか
      // 引かれない)→付け直す(正の差分がまるごと加算される)という往復で帳尻が合わなく
      // なり、実質無限に回復できてしまっていた(例: 5/130→外す→0/30→付け直す→100/130)。
      // 負傷量を固定する方式なら、着脱を何度繰り返しても必ず元のhpに戻る
      // (tests/equip-hp.test.jsx の「装備した分だけ上がる/往復してもドリフトしない」を
      // そのまま満たす)。負傷量が新しいmaxHpを上回る場合だけは、外した装備が支えて
      // いた分の耐久を失ったとみなし、戦闘不能(down)にする(0に丸めて誤魔化さない)。
      const wounds = Math.max(0, c.maxHp - c.hp);
      if (wounds >= mx) return { ...c, maxHp: mx, hp: 0, down: true };
      return { ...c, maxHp: mx, hp: mx - wounds };
    });
    return { ...s, crew };
  }
  // 瀕死のクルーの装備を変更して、その場で戦闘不能(down)にしてしまうことを事前に防ぐ。
  // refreshHp と同じ「負傷量固定」の式で、変更後のmaxHpのもとで負傷量が上回るかを調べる
  // (安全網であるrefreshHpのdown化自体は残しつつ、ここでは装備変更そのものを拒否して
  // 驚きのある状態変化を避ける)。既に戦闘不能(down)のクルーは対象外(装備を外しても
  // 状態が変わらないため、変更自体を禁止する理由が無い)。
  function wouldKnockOut(c, s, field, newItem) {
    if (!c || c.down) return false;
    const mx = crewMaxHp({ ...c, [field]: newItem }, s);
    const wounds = Math.max(0, c.maxHp - c.hp);
    return wounds >= mx;
  }
  // 装備/武器を外して収納へ戻す。装備詳細シートの「外す」ボタンから呼ぶための共通関数
  // (連打で二重に解除されないよう、必ず functional updater の中で「まだ本人について
  // いるか」を再確認してから呼ぶこと)。
  // 注意: setG(updater) はこの関数を即座には実行しない(Reactが後でまとめて呼ぶ)ため、
  // 呼び出し側は setG の直後にここでの結果を同期的に読んで分岐してはいけない
  // (exploit-audit skill のパターンa-2と同種の罠)。「外せたらシートを閉じる」の判定は
  // 呼び出し側で現在の g から事前に(非認可的に)見積もり、実際の状態変更はこの関数の
  // 内側の再チェックに委ねること。
  function unequipGear(s, crewId, field, label) {
    const tgt = s.crew.find((x) => x && x.id === crewId);
    if (!tgt || !tgt[field]) return s;
    if (s.bag.length >= bagCap) return pushLog(s, "収納がいっぱいです。装備を外せません。「装備」から不要な物を破棄してください。");
    if (wouldKnockOut(tgt, s, field, null)) return pushLog(s, `${tgt.name}はHPが足りないため、${label}を外せません。`);
    const removed = tgt[field];
    let n = { ...s, crew: s.crew.map((x) => x && x.id === crewId ? { ...x, [field]: null } : x), bag: [...s.bag, removed] };
    return refreshHp(n);
  }
  // 装備を指定したクルー・枠へ装着する(gear→誰に装着するか/クルーの空欄→どれを装着するか
  // の両方向から共通で呼ぶ)。連打等で状態が変わっていないか、呼ばれた時点のsから
  // 再確認してから適用する。
  function equipGearTo(s, gearId, crewId, field) {
    if (!s.bag.some((x) => x.id === gearId)) return s;
    const gear = s.bag.find((x) => x.id === gearId);
    const tgt = s.crew.find((x) => x && x.id === crewId);
    if (!gear || !tgt) return s;
    if (wouldKnockOut(tgt, s, field, gear)) return pushLog(s, `${tgt.name}はHPが足りないため、装着できません。`);
    const old = tgt[field];
    const bagAfterRemove = s.bag.filter((x) => x.id !== gear.id);
    // unequipGear(line 4040相当)と同じ仕様: 外れた方(old)を収納へ戻せない(満杯)なら、
    // 入れ替え自体を拒否する。通常は new を既に収納から1点減らしているため満杯になり得ないが、
    // bagCapが潜航中に変動する(relic/skillの失効等)将来の変更に備えた安全網として揃える。
    if (old && bagAfterRemove.length >= bagCap) {
      return pushLog(s, `収納がいっぱいです。${old.name}を収納へ戻せないため、入れ替えられません。「装備」から不要な物を破棄してください。`);
    }
    let n = {
      ...s, equipPick: null, gearTargetPick: null,
      bag: bagAfterRemove.concat(old ? [old] : []),
      crew: s.crew.map((x) => x && x.id === crewId ? { ...x, [field]: gear } : x),
    };
    return pushLog(refreshHp(n), `${tgt.name}が${gear.name}を装着した。`);
  }
  // 2026-11-11: 「装備を手に入れたら装着できる画面に遷移してほしい」という要望を受け、
  // gear(武器・装備)を個別にタップして実際に収納へ収められた時だけ、そのまま
  // 「誰に装着する?」ピッカー(equipPick)を開くようにした。収納が満杯で収納できなかった
  // 時は開かない(n.bagに実際に入ったかで判定)。「すべて回収」(takeAllPure)はこの
  // take() 経由ではなく直接 takePure を複数回呼ぶ作りなので、ここの影響を受けず従来通り
  // 一括回収だけで終わる(1点ずつ連続でピッカーが開いて煩わしくなるのを避けるため)。
  const take = (item) => setG((s) => {
    const n = takePure(s, item);
    if (item.kind === "gear" && n.bag.some((x) => x.id === item.id)) return { ...n, equipPick: item.id };
    return n;
  });
  // 2026-11-22 実バグ(レビュー「海域クリア後にボタンが反応しなくなり次の階層へ進めない」):
  // takePure は成功するたびに full:false に戻すため、収納が満杯で装備が入らなかった後に
  // 記憶結晶などの即時反映アイテムを拾うと「満杯」の印が消えていた。その結果、主の戦利品が
  // 残ったまま「満杯」の案内も「置いて進む」も出ず、「さらに深くへ」を押しても何も起きなかった。
  // 1つでも回収しきれなかった物があれば、最後まで full を立てたままにする。
  function takeAllPure(s) {
    let n = { ...s, full: false };
    let anyFull = false;
    const ordered = [...n.drops].sort((a, b) => (a.kind === "item" ? 1 : 0) - (b.kind === "item" ? 1 : 0));
    for (const d of ordered) { n = takePure(n, d); if (n.full) anyFull = true; }
    return { ...n, full: anyFull || n.drops.length > 0 };
  }
  const takeAll = () => setG((s) => takeAllPure(s));
  // 回収しきれずに進めない時は、必ず「満杯」の案内(整理する/置いて進む)を出し、ログにも残す
  // (以前はボタンを押しても無反応に見えた)。
  const takeAllGo = withAdvanceLock(() => setG((s) => {
    const n = takeAllPure(s);
    if (n.drops.length === 0) return nextNode({ ...n, confirm: null, full: false });
    return pushLog({ ...n, full: true }, "収納が満杯で、回収しきれない物があります。収納を整理するか、置いて進んでください。", true);
  }));

  const proceed = withAdvanceLock(() => {
    setG((s) => {
      if (s.drops.length > 0) {
        // 設定でOFFにしている場合は確認を挟まず、そのまま置いていく。
        if (meta?.confirmLeaveDrops === false) {
          return nextNode({ ...s, drops: [], confirm: null, full: false, eventDone: true });
        }
        return { ...s, confirm: "drops", full: false };
      }
      if ((s.phase === "wreck" || s.phase === "supply") && !s.eventDone) return { ...s, confirm: "event" };
      if (s.phase === "signal" && s.recruit?.length && !s.eventDone) return { ...s, confirm: "signal" };
      // 2026-11-12: 遺物の3択を選ばずに進もうとした時も、信号・戦利品と同じく一度確認を挟む
      // (選ばなかった3点はいずれも失われるため)。
      if (s.phase === "wreck" && s.relicChoice) {
        if (meta?.confirmLeaveDrops === false) {
          return nextNode({ ...s, relicChoice: null, confirm: null, full: false });
        }
        return { ...s, confirm: "relic" };
      }
      return nextNode({ ...s, confirm: null, full: false });
    });
  });
  const leaveNow = withAdvanceLock(() => setG((s) => nextNode({ ...s, drops: [], relicChoice: null, confirm: null, full: false, eventDone: true })));

  /* ---- アイテムのロック(旧・保護設定を統合) ----
     以前は「個別ロック」と「保護設定(レア以上/回復品を自動で保護)」が別系統で、
     保護設定に該当するアイテムはロックボタンを押しても(it.locked を反転させても)
     破棄・スクラップの禁止が解けなかった。ここでは保護設定を「取得した瞬間に
     自動でロックを ON にするだけ」の機能に一本化し、以後の可否判定はすべて
     it.locked の一点だけで行う。これにより、保護設定に該当する物でもロック
     ボタンをもう一度押せばその個体だけ解除できる(設定自体は ON のまま)。 */
  const isHighRarity = (it) => rarityIdx(it.rarity) >= rarityIdx("rare");
  // 失う操作の前に確認を挟む物。高レアに加えて、鍛冶で強化した装備も対象にする
  const isForged = (it) => (it.forgeLv || 0) > 0 || (it.forgeProgress || 0) > 0;
  const needsLossConfirm = (it) => isHighRarity(it) || isForged(it);
  const isHealItem = (it) => it.kind === "item" && ["medkit", "serum", "coolant"].includes(it.itemId);
  // 保護設定に該当するか(自動ロックの対象かどうかの判定にのみ使う)
  const matchesAutoLock = (it, m = meta) =>
    (m?.protectRare && isHighRarity(it)) || (m?.protectHeals && isHealItem(it));
  // 保護設定は「これから拾う物」にだけ効く(設定を切り替えても、今持っている物のロックは変えない)。
  const toggleLock = (id) => setG((s) => ({
    ...s,
    bag: (s.bag || []).map((x) => x.id === id ? { ...x, locked: !x.locked } : x),
    relics: (s.relics || []).map((r) => r.id === id ? { ...r, locked: !r.locked } : r),
    crew: (s.crew || []).map((c) => c && c.gear && c.gear.id === id ? { ...c, gear: { ...c.gear, locked: !c.gear.locked } } : c),
  }));
  const DiscardRow = ({ it }) => (
    <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
      {/* starter(潜航開始時の無料支給品)は帰還・全滅どちらでも持ち帰れないので、
          「持ち帰り対象にする」ロックボタン自体に意味が無い。紛らわしいので出さない。 */}
      {!it.starter && (
        <button className={`sd-lock-btn ${it.locked ? "on" : ""}`}
          aria-label={it.locked ? "ロックを解除" : "ロックする"}
          onClick={() => toggleLock(it.id)}>
          {it.locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
      )}
      <button className="sd-btn sm" disabled={it.locked}
        style={{ flex: 1, fontSize: 11.5, color: it.locked ? "var(--ink-dimmer)" : "var(--danger)",
          borderColor: it.locked ? "var(--line)" : "rgba(255,123,107,.4)", opacity: it.locked ? .5 : 1 }}
        onClick={() => {
          if (needsLossConfirm(it)) { setG((s) => ({ ...s, dangerConfirm: { kind: "discard", itemId: it.id } })); return; }
          setG((s) => ({ ...s, bag: s.bag.filter((x) => x.id !== it.id) }));
        }}>
        {it.locked ? "ロック中" : "破棄"}
      </button>
    </div>
  );
  // 2026-11-10: 姉妹作レビュー取り込み。同じ種類の消耗品を複数持っている時、1点ずつ
  // 別カードで並べると縦に長くなりすぎて見にくいため、種類ごとに1枚へまとめて
  // 「名前 ×N」で表示する。ロックは個体ごとの it.locked を束ねて扱う:
  // 1体でも未ロックならロックボタンは「ロックする(束ねて全部ロック)」、
  // 全部ロック済みなら「解除(束ねて全部解除)」。破棄・使用は未ロックの個体から1点だけ処理する
  // (個別ロック自体は既存の持ち帰り優先度・破棄禁止の仕組みをそのまま使う)。
  const toggleLockGroup = (ids, lockAll) => setG((s) => ({
    ...s,
    bag: (s.bag || []).map((x) => ids.includes(x.id) ? { ...x, locked: lockAll } : x),
  }));
  const DiscardRowGroup = ({ items: grp }) => {
    const unlocked = grp.filter((x) => !x.locked);
    const allLocked = unlocked.length === 0;
    const anyStarter = grp.every((x) => x.starter);
    return (
      <div style={{ display: "flex", gap: 4, marginTop: 4 }}>
        {!anyStarter && (
          <button className={`sd-lock-btn ${allLocked ? "on" : ""}`}
            aria-label={allLocked ? "ロックを解除" : "ロックする"}
            title={!allLocked && unlocked.length < grp.length ? `${grp.length - unlocked.length}個ロック中` : undefined}
            onClick={() => toggleLockGroup(grp.map((x) => x.id), allLocked ? false : true)}>
            {allLocked ? <Lock size={14} /> : <Unlock size={14} />}
          </button>
        )}
        <button className="sd-btn sm" disabled={allLocked}
          style={{ flex: 1, fontSize: 11.5, color: allLocked ? "var(--ink-dimmer)" : "var(--danger)",
            borderColor: allLocked ? "var(--line)" : "rgba(255,123,107,.4)", opacity: allLocked ? .5 : 1 }}
          onClick={() => {
            const target = unlocked[0];
            if (!target) return;
            if (needsLossConfirm(target)) { setG((s) => ({ ...s, dangerConfirm: { kind: "discard", itemId: target.id } })); return; }
            setG((s) => ({ ...s, bag: s.bag.filter((x) => x.id !== target.id) }));
          }}>
          {allLocked ? "ロック中" : grp.length > 1 ? "破棄(1点)" : "破棄"}
        </button>
      </div>
    );
  };

  // 装備の比較ヒント
  function gearHint(item, s = g) {
    if (item.kind !== "gear") return null;
    // suit/module は c.gear、weapon は c.weapon で「空き枠があるか」「今の最弱より強いか」を見る
    const field = GEAR_SLOT_FIELD[item.slot] || "gear";
    const equipped = s.crew.filter((c) => c && c[field]).map((c) => c[field]);
    if (s.crew.some((c) => c && !c[field])) return { text: "空き枠に装着できます", up: true };
    if (equipped.length === 0) return null;
    const score = (x) => x.hp + x.atk * 2 + x.def * 3;
    const worst = Math.min(...equipped.map(score));
    return score(item) > worst
      ? { text: field === "weapon" ? `↑ 最弱の武器より優秀` : `↑ 最弱の装備より優秀`, up: true }
      : { text: field === "weapon" ? `↓ 現状の武器の方が良い` : `↓ 現状の装備の方が良い`, down: true };
  }
  // 装備1つのステータス補正を項目ごとに({label, value})。0の項目は含めない。
  function gearStatParts(gear) {
    if (!gear) return [];
    const parts = [];
    if (gear.hp) parts.push({ label: "HP", value: gear.hp });
    if (gear.atk) parts.push({ label: "攻", value: gear.atk });
    if (gear.def) parts.push({ label: "防", value: gear.def });
    return parts;
  }
  // newGearを装着した場合の、現在装備(oldGear)からのステータス変化分。0の項目は含めない。
  function gearDeltaParts(newGear, oldGear) {
    const dHp = (newGear?.hp || 0) - (oldGear?.hp || 0);
    const dAtk = (newGear?.atk || 0) - (oldGear?.atk || 0);
    const dDef = (newGear?.def || 0) - (oldGear?.def || 0);
    const parts = [];
    if (dHp) parts.push({ label: "HP", value: dHp });
    if (dAtk) parts.push({ label: "攻", value: dAtk });
    if (dDef) parts.push({ label: "防", value: dDef });
    return parts;
  }
  // 数値の増減を色分けして描画する共通パーツ(増: 緑 / 減: 赤)
  function StatDelta({ parts, emptyText = "変化なし" }) {
    if (!parts.length) return <span style={{ color: "var(--ink-dimmer)" }}>{emptyText}</span>;
    return parts.map((p, i) => (
      <span key={p.label} style={{ color: p.value > 0 ? "var(--ok)" : "var(--danger)", marginRight: i < parts.length - 1 ? 8 : 0 }}>
        {p.label}{p.value > 0 ? `+${p.value}` : p.value}
      </span>
    ));
  }

  /* ---------- 消耗品 ---------- */
  async function consumeItem(item) {
    const s0 = gRef.current;
    const inBattle = s0.phase === "battle";
    if (inBattle && s0.busy) return;
    const c = CONSUMABLES[item.itemId];
    if (c.kind === "bomb" && !inBattle) return;
    // 二重適用・多重タップ防止: すでに収納から消えているアイテムは無視する
    if (!s0.bag.some((x) => x.id === item.id)) return;
    // 回復キットは対象をプレイヤーに選ばせる(戦闘中/外どちらも)。
    // 対象選択オーバーレイを出すため一旦収納は閉じる(戦闘外なら選択後に再度開く)。
    if (c.kind === "heal") {
      // 2026-11-11: 「回復したら鞄に戻ってしまう」という指摘を受け、対象選択後に戻す先を
      // 「常に収納画面」から「元々収納画面を開いていた時だけ」に変更した(クイック使用行
      // (QuickUseRow)経由で収納を開かずに使った時は、収納を開かずそのまま元の画面に戻る)。
      const sh = { ...s0, bagOpen: false, healPick: item, healPickFromBag: s0.bagOpen };
      setG(sh);
      gRef.current = sh; // 同一ティック内の連続呼び出しに備え、ref も即座に最新化する
      return;
    }

    // 戦闘中はすぐ閉じる。戦闘外はアイテム整理を続けられるよう収納を開いたままにする。
    let s = { ...s0, bagOpen: inBattle ? false : s0.bagOpen };
    s.bag = s.bag.filter((x) => x.id !== item.id);

    if (c.kind === "healAll") {
      playSE("heal");
      s = pushLog(s, `${c.label}を散布。隊が持ち直した。`, true);
      // map のコールバック内で s を書き換えず(実バグ回帰と同じ形になるため)、新しい配列を
      // 先に作ってから、ログ/フロートの積み上げは別のループで行う。
      const newCrew = [];
      for (const x of s.crew) {
        if (!x || x.down) { newCrew.push(x); continue; }
        const amt = Math.round(x.maxHp * c.power);
        if (amt > 0) {
          s = addFloat(s, x.id, `回復+${amt}`, "var(--ok)", 18);
          s = pushLog(s, `${x.name}のHPが${amt}回復した。`);
        }
        newCrew.push({ ...x, hp: Math.min(x.maxHp, x.hp + amt), burning: 0, poisoned: 0 });
      }
      s = { ...s, crew: newCrew };
    } else if (c.kind === "cd") {
      s.crew = s.crew.map((x) => x ? { ...x, cd: 0 } : x);
      s = pushLog(s, `${c.label}で全クルーの技が再使用可能になった。`, true);
    } else if (c.kind === "guard") {
      s.coolTurns = 2;
      s = pushLog(s, `${c.label}を展開。2ターン被害を抑える。`, true);
    } else if (c.kind === "bomb") {
      // 実バグ回帰: 以前は `s.enemies = s.enemies.map(e => { s = addFloat(s, ...); ... })` という
      // 形で、map のコールバック内で代入先と同じ変数 s を書き換えていた。JS の代入は
      // 「左辺(s.enemies の s)」を右辺の評価より先に確定させるため、コールバック内で
      // s を別オブジェクトへ差し替えても、s.enemies への代入はその「先に確定した古い s」
      // に対して行われてしまう。その後 `s = pushLog(s, ...)` で s がコールバック内で
      // 積み上がった(addFloat 由来の)方のオブジェクトに戻ってしまい、ダメージを反映した
      // 方のオブジェクトが握りつぶされていた。見た目は浮遊ダメージ数値が出るのに実際の
      // HP は一切減らない、という重大な不具合(=「使い所が少ない」の実態はほぼ無効化
      // されていたこと)。map で新しい配列を作る処理と、s を差し替える addFloat の呼び出しを
      // 完全に分離して修正する。
      const power = bombPower(s.depth, livingCrewCount(s.crew));
      const newEnemies = s.enemies.map((e) => e.hp <= 0 ? e : { ...e, hp: Math.max(0, e.hp - power) });
      for (const e of s.enemies) {
        if (e.hp > 0) s = addFloat(s, e.id, `${power}`, "#ff9b6b", 21);
      }
      s = { ...s, enemies: newEnemies };
      s = pushLog(s, `${c.label}が炸裂した!`, true);
    } else if (c.kind === "shards") {
      // 本来は拾った瞬間に残響片へ変換され収納には入らないが、旧仕様のセーブ等で
      // 収納に紛れ込んでいた場合の保険。「使う」を押しても何も起きず消えるだけ、を防ぐ。
      const gain = c.shardValue || 1;
      setMeta((prev) => {
        const m = { ...prev, shards: (prev.shards || 0) + gain };
        saveMeta(m);
        return m;
      });
      s = pushLog(s, `${c.label}を分解した。残響片+${gain}。`, true);
    } else if (c.kind === "carrySlot") {
      // 同様に、異層コアが収納に紛れ込んでいた場合の保険
      const text = coreLogText(c.label, metaRef.current);
      setMeta((prev) => {
        const m = applyCores(prev, 1).meta;
        saveMeta(m);
        return m;
      });
      s = pushLog(s, text, true);
    } else if (c.kind === "specimen") {
      // 同様に、標本が収納に紛れ込んでいた場合の保険
      const prog = item.bookId ? awardSpecimen(item.bookId) : null;
      s = pushLog(s, `標本を記録した。${specimenProgressText(prog) || "観測記録が進む。"}`, true);
    }
    setG(s);
    gRef.current = s; // 異なる2つの消耗品をほぼ同時に使っても片方が後勝ちで消えないよう即座に最新化
    if (inBattle && (c.kind === "bomb" || c.kind === "heal" || c.kind === "healAll")) {
      // 攻撃・回復系はターンを消費する
      setG((x) => ({ ...x, busy: true }));
      await sleep(520);
      await afterAction();
    }
  }

  // 照準で選ばれた味方へ回復キットを使う
  async function applyHealItem(item, crewId) {
    const s0 = gRef.current;
    if (s0.busy) return;
    const inBattle = s0.phase === "battle";
    const c = CONSUMABLES[item.itemId];
    const tgt = s0.crew.find((x) => x && x.id === crewId);
    if (!c || !tgt || !s0.bag.some((x) => x.id === item.id)) return;
    const amt = Math.round(tgt.maxHp * c.power);
    playSE("heal");
    let s = { ...s0, healPick: null, allyAim: null, bag: s0.bag.filter((x) => x.id !== item.id) };
    s.crew = s.crew.map((x) => x && x.id === crewId
      ? { ...x, down: false, hp: Math.min(x.maxHp, (x.down ? 0 : x.hp) + amt) } : x);
    s = addFloat(s, crewId, `回復+${amt}`, "var(--ok)", 20);
    s = pushLog(s, `${tgt.name}に${c.label}を使用。`);
    s = pushLog(s, `${tgt.name}のHPが${amt}回復した。`);
    if (inBattle) {
      const sb = { ...s, busy: true };
      setG(sb);
      gRef.current = sb;
      await sleep(520);
      await afterAction();
    } else {
      // 戦闘外は対象選択オーバーレイを閉じたあと、元々収納画面を開いていた時だけ
      // 収納画面に戻す(クイック使用行から開いた時はbagOpenを立てず、元の画面のまま)。
      const sb = { ...s, bagOpen: !!s0.healPickFromBag, healPickFromBag: false };
      setG(sb);
      gRef.current = sb;
    }
  }

  /* ---------- 地点イベント ---------- */
  // 2026-11-12: 「遺物は選択制にして」という要望を受け、救難信号(3人の候補から1人だけ
  // 迎え入れる)と同じ形で、遺物も3点の候補から1点だけ選んで持ち帰る形にした。
  // owned(既に持っている/候補に出した遺物)を順に除外しながら呼ぶことで、3点とも
  // 重複しないようにする。選べる遺物の残りが3点未満(終盤でほぼ集め切った等)の時は、
  // 出せるだけ出す。
  function rollRelicChoices(s) {
    const picks = [];
    for (let i = 0; i < 3; i++) {
      const r = makeRelic([...(s.relics || []), ...picks], { luck: 1, depth: s.depth });
      if (!r) break;
      picks.push(r);
    }
    return picks;
  }
  function searchWreck() {
    setG((s) => {
      if (s.eventDone) return s; // 連打で二重に調査イベントが走っても、ドロップが上書きされないようにする
      const roll = Math.random();
      // 2026-11-08: 「潜航ごとに違うビルドを試せるように」という要望を受け、遺物抽選率を
      // 20%→30%に引き上げた(あわせてlayerNodes側でwreckイベント自体の出現比重も上げている)。
      if (roll < 0.30) {
        const choices = rollRelicChoices(s);
        if (choices.length > 0) {
          return pushLog({ ...s, relicChoice: choices, drops: [], eventDone: true }, "残骸を調査した。遺物の反応を複数捕捉した。", true);
        }
        // 選べる遺物が無い(ほぼ集め切った等)場合は装備にフォールバックする
        return pushLog({ ...s, drops: [makeGear(s.depth, { luck: 1.2 })], eventDone: true }, "残骸を調査した。", true);
      }
      const item = roll < 0.75 ? makeGear(s.depth, { luck: 1.2 }) : makeConsumable();
      return pushLog({ ...s, drops: [item], eventDone: true }, "残骸を調査した。", true);
    });
  }
  // 3択の遺物候補から1点だけ選んで確保する。残り2点は失われる(救難信号と同じ仕様)。
  function pickRelicChoice(r, opts = {}) {
    setG((s) => {
      if (!s.relicChoice || !s.relicChoice.some((x) => x.id === r.id)) return s;
      if ((s.relics || []).length < relicN) {
        let n = { ...s, relicChoice: null, relics: [...(s.relics || []), r] };
        n = refreshHp(n);
        return pushLog(n, `遺物「${r.name}」を確保した。`, true);
      }
      // 2026-11-22: 遺物枠が埋まっている時は、装着中の遺物と入れ替えるか、収納へ入れるかを選ばせる
      // (以前は黙って収納へ回し、収納も満杯なら持ち帰れずに消えていた)。
      if (!opts.toBag) return { ...s, relicSwap: { relic: r, from: "choice" } };
      if (s.bag.length >= bagCap) {
        return pushLog(s, "収納がいっぱいです。収納を整理してから選び直してください。", true);
      }
      return pushLog({ ...s, relicChoice: null, bag: [...s.bag, r] },
        `遺物枠が埋まっているため、「${r.name}」は収納へ回した。装備画面で枠が空けば装着できる。`, true);
    });
  }
  // 遺物の入れ替え(relicSwap)。from:"bag" は収納の遺物、from:"choice" は残骸の3択から選んだ遺物。
  // 外した遺物は収納へ。収納の遺物と入れ替える時は同じ位置に戻すので、収納が満杯でも入れ替えられる。
  function swapRelic(oldId) {
    setG((s) => {
      const sw = s.relicSwap;
      if (!sw) return s;
      const old = (s.relics || []).find((x) => x.id === oldId);
      if (!old) return s;
      if (sw.from === "bag") {
        const it = s.bag.find((x) => x.id === sw.id);
        if (!it) return { ...s, relicSwap: null };
        const n = { ...s, relicSwap: null,
          relics: s.relics.map((x) => (x.id === oldId ? it : x)),
          bag: s.bag.map((x) => (x.id === it.id ? old : x)) };
        return pushLog(refreshHp(n), `遺物「${old.name}」を外し、「${it.name}」を装着した。`, true);
      }
      const r = sw.relic;
      if (!s.relicChoice || !s.relicChoice.some((x) => x.id === r.id)) return { ...s, relicSwap: null };
      // 収納が満杯なら入れ替えない(以前は外した遺物が消えていた)。候補は残るので、整理してから選び直せる
      if (s.bag.length >= bagCap) return pushLog({ ...s, relicSwap: null }, "収納が満杯のため、遺物を入れ替えられません。収納を整理してから選び直してください。", true);
      const n = { ...s, relicSwap: null, relicChoice: null,
        relics: s.relics.map((x) => (x.id === oldId ? r : x)),
        bag: [...s.bag, old] };
      return pushLog(refreshHp(n), `遺物「${old.name}」を外して収納へ入れ、「${r.name}」を装着した。`, true);
    });
  }
  function resupply() {
    playSE("heal");
    setG((s) => {
      if (s.eventDone) return s; // 連打で二重に回復イベントが走ると無料で追加回復できてしまうため必ず一度だけに絞る
      const mul = hasRelic(s, "driftAnchor") ? 1.5 : 1;
      let n = { ...s, eventDone: true };
      n.crew = n.crew.map((c) => {
        if (!c) return c;
        const amt = Math.round(c.maxHp * 0.45 * mul);
        return { ...c, down: false, burning: 0, poisoned: 0, hp: c.down ? Math.round(c.maxHp * 0.4 * mul) : Math.min(c.maxHp, c.hp + amt) };
      });
      n = pushLog(n, "補給地点。隊を立て直し、戦闘不能者も復帰した。", true);
      if (Math.random() < 0.4) { n.drops = [makeConsumable()]; n = pushLog(n, "物資が少し残っていた。"); }
      return n;
    });
  }
  // 廃品回収(スクラッパー): 不要な収納品を鉄屑に変える。鉄屑はこの潜航限定の資源(全滅すると消える)。
  function scrapItem(item) {
    setG((s) => {
      // 連打での二重付与を防ぐため、必ず s.bag から生きているアイテムを再取得して判定する
      // (UI 側のボタン無効化だけに頼らず、ここでもロック中を弾く)
      const live = s.bag.find((x) => x.id === item.id);
      if (!live) return s;
      if (live.locked) return pushLog(s, "ロック中のアイテムはスクラップできません。");
      const gain = rarityIdx(live.rarity) + 1 + skillEffectTotal(meta?.skills, "scrapBonus");
      return pushLog({ ...s, bag: s.bag.filter((x) => x.id !== live.id),
        scrapCount: (s.scrapCount || 0) + gain, eventDone: true },
        `${live.name}を分解した。鉄屑 +${gain}。`, true);
    });
  }
  // ショップ: 鉄屑で消耗品と交換する(scrapYield/shopDiscount で割引)
  const shopPrice = (base) => Math.max(1, Math.round(base * (1 - skillEffectTotal(meta?.skills, "shopDiscount"))));
  function buyShopItem(itemId, price) {
    setG((s) => {
      if ((s.scrapCount || 0) < price) return pushLog(s, "鉄屑が足りません。");
      if (s.bag.length >= bagCap) return { ...s, full: true };
      let item = makeConsumable(itemId);
      if (matchesAutoLock(item)) item = { ...item, locked: true };
      return pushLog({ ...s, scrapCount: s.scrapCount - price, bag: [...s.bag, item], eventDone: true },
        `${CONSUMABLES[itemId].label}と交換した。`, true);
    });
  }
  // 関所: 何かを捧げれば無傷で通過。捧げなければ隊全員がダメージ(戦闘不能にはならない。gateWard で軽減)
  function gateOffer(item) {
    setG((s) => {
      if (s.eventDone) return s;
      const live = s.bag.find((x) => x.id === item.id);
      if (!live) return s;
      if (live.locked) return pushLog(s, "ロック中のアイテムは捧げられません。");
      return pushLog({ ...s, bag: s.bag.filter((x) => x.id !== live.id), eventDone: true },
        `${live.name}を関所へ捧げた。道が開いた。`, true);
    });
  }
  function gateForceThrough() {
    setG((s) => {
      if (s.eventDone) return s;
      const dmg = Math.max(1, 10 - skillEffectTotal(meta?.skills, "gateDR"));
      const crew = s.crew.map((c) => (c && !c.down) ? { ...c, hp: Math.max(1, c.hp - dmg) } : c);
      return pushLog({ ...s, crew, eventDone: true }, `関所を強行突破した。隊員全員が${dmg}ダメージを受けた。`, true);
    });
  }
  // 人魚との出会い: 隊全体に一定ターンの祝福(攻撃力アップ)を付与。mermaidBond/mermaidBond2 で強化
  // 2026-11-11: 「人魚の祝福が長すぎるのでは」という指摘を受け、基礎の持続ターンを
  // 10→6に短縮した(スキルによる上乗せ幅はそのまま)。
  // 2026-11-21: 以前は buffT(持続ターン)だけ Math.max で更新し、buffAtk(攻撃力上昇率)は
  // 既存の値に += していたため、祝福が切れる前に人魚へ何度も出会うと際限なく重ねがけ
  // でき(300%超まで到達可能)、指示を受けて撤去した。buffT と同じ Math.max に統一し、
  // 「出会うたびに満タンへ更新されるが、重ねては増えない」単発バフに戻す。
  function receiveBlessing() {
    const boost = skillEffectTotal(meta?.skills, "blessingBoost");
    const atkBonus = 0.25 + boost;
    const turns = 6 + Math.round(boost * 40);
    setG((s) => {
      if (s.eventDone) return s;
      const crew = s.crew.map((c) => c ? { ...c, buffAtk: Math.max(c.buffAtk || 0, atkBonus), buffT: Math.max(c.buffT || 0, turns) } : c);
      return pushLog({ ...s, crew, eventDone: true },
        `人魚の祝福を受けた。隊全体の攻撃力が${turns}ターン上昇する。`, true);
    });
  }
  // 救難信号: 候補3人から1人だけ勧誘できる
  // 2026-11-22: 同じ職種のクルーを隊に2人入れられないようにした。以前は隊にいる職種も候補に
  // 出て、そのまま勧誘できた(出航時の編成は重複なしで抽選しているのに、潜航中に重複していた)。
  // 隊にいない職種だけから選ぶ。残りが3種未満ならその数だけ出し、全職種がそろっていれば0人になる。
  function rollRecruits(depth, crew) {
    const inParty = new Set((crew || []).filter(Boolean).map((c) => c.type));
    const types = Object.keys(CREW_TYPES).filter((t) => !inParty.has(t));
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    return types.slice(0, 3).map((t) => makeCrew(depth, { type: t }));
  }
  // 隊(交代で外す枠 exceptSlot を除く)に同じ職種がいるか
  const hasSameType = (crew, type, exceptSlot = -1) => (crew || []).some((x, i) => x && i !== exceptSlot && x.type === type);
  function recruit(c) {
    setG((s) => {
      let n = { ...s, eventDone: true, recruit: null };
      const empty = n.crew.findIndex((x) => !x);
      // 空席が無い時は最後の枠と入れ替えるので、その枠は重複の判定から外す
      if (hasSameType(n.crew, c.type, empty >= 0 ? -1 : n.crew.length - 1)) return s;
      const nc = { ...c, baseMaxHp: c.maxHp, cd: 0, buffAtk: 0, guard: 0, down: false };
      if (empty >= 0) n.crew = n.crew.map((x, i) => i === empty ? nc : x);
      else n.crew = [...n.crew.slice(0, -1), { ...nc, gear: n.crew[n.crew.length - 1].gear || null, weapon: n.crew[n.crew.length - 1].weapon || null }]; // 空席が無ければ最後の枠と入れ替え
      n = refreshHp(n);
      n = pushLog(n, `${c.name}が隊に加わった。`, true);
      return n;
    });
    // 名簿(職種のみ・8種)へ永続登録。レアリティでは水増ししない。
    setMeta((prev) => {
      if ((prev.roster || []).includes(c.type)) return prev;
      const m2 = { ...prev, roster: [...(prev.roster || []), c.type] };
      saveMeta(m2);
      return m2;
    });
  }
  function swapRecruit(c, slot) {
    setG((s) => {
      if (s.eventDone) return s; // 連打で2人と入れ替わらないように
      if (hasSameType(s.crew, c.type, slot)) return s;
      let n = { ...s, eventDone: true, recruit: null };
      const old = s.crew[slot];
      if (!old) return s;
      // 外すクルーの装備一式は、入れ替わりで入るクルーが引き継ぐ(以前は装備ごと消えていた)
      const nc = { ...c, baseMaxHp: c.maxHp, cd: 0, buffAtk: 0, guard: 0, down: false, gear: old.gear || null, weapon: old.weapon || null };
      n.crew = n.crew.map((x, i) => i === slot ? nc : x);
      n = refreshHp(n);
      return pushLog(n, `${c.name}と交代した。`, true);
    });
    setMeta((prev) => {
      if ((prev.roster || []).includes(c.type)) return prev;
      const m2 = { ...prev, roster: [...(prev.roster || []), c.type] };
      saveMeta(m2);
      return m2;
    });
  }

  // クルーの並び替え: 2人選ぶとその位置を入れ替える(カードに常設ボタンを置くと
  // 横幅が伸びて収納一覧が横スクロールしてしまうため、モード切り替え式にしている)
  function swapCrewPositions(idA, idB) {
    setG((s) => {
      const i1 = s.crew.findIndex((c) => c && c.id === idA);
      const i2 = s.crew.findIndex((c) => c && c.id === idB);
      if (i1 < 0 || i2 < 0 || i1 === i2) return s;
      const crew = [...s.crew];
      [crew[i1], crew[i2]] = [crew[i2], crew[i1]];
      return { ...s, crew };
    });
  }
  // 2人のクルー間で武器(c.weapon)だけを入れ替える(片方が未装備でも成立=受け渡しになる)。
  // 収納画面のクルーカードはスクロール領域の中にありドラッグがスクロールと競合するため、
  // 武器専用のポップアップ(スクロールしない小さな一覧)から、タップまたはドラッグで使う。
  // 2人のクルー間で装備一式(装備・武器の両枠)を入れ替える(片方が未装備でも成立=受け渡しになる)。
  // クルーカードのドラッグ&ドロップから使う。戦闘中は(装備の着脱自体が禁止のため)呼ばない。
  function swapCrewGear(idA, idB) {
    setG((s) => {
      const a = s.crew.find((c) => c && c.id === idA);
      const b = s.crew.find((c) => c && c.id === idB);
      if (!a || !b || idA === idB) return s;
      // どちらかが入れ替えで戦闘不能になってしまう場合は拒否する(装備・武器の両枠を
      // 同時に入れ替えるため、wouldKnockOut とは別に両枠分をまとめて判定する)。
      const knockOut = (c, gear, weapon) => {
        if (!c || c.down) return false;
        const mx = crewMaxHp({ ...c, gear, weapon }, s);
        return Math.max(0, c.maxHp - c.hp) >= mx;
      };
      if (knockOut(a, b.gear, b.weapon)) return pushLog(s, `${a.name}はHPが足りないため、装備を入れ替えられません。`);
      if (knockOut(b, a.gear, a.weapon)) return pushLog(s, `${b.name}はHPが足りないため、装備を入れ替えられません。`);
      const crew = s.crew.map((c) => {
        if (c && c.id === idA) return { ...c, gear: b.gear, weapon: b.weapon };
        if (c && c.id === idB) return { ...c, gear: a.gear, weapon: a.weapon };
        return c;
      });
      return refreshHp(pushLog({ ...s, crew }, `${a.name}と${b.name}の装備を入れ替えた。`));
    });
  }

  /* ---------- 全滅と持ち帰り ---------- */
  function togglePick(item) {
    setG((s) => {
      if (s.pick.includes(item.id)) return { ...s, pick: s.pick.filter((x) => x !== item.id) };
      // 全滅時の持ち帰りも、船内ストレージ(種類を問わない共通プール)の空きまで選べる。
      if (s.pick.length >= storageN) return s;
      return { ...s, pick: [...s.pick, item.id] };
    });
  }
  async function surfaceAndRedive() {
    const s = gRef.current;
    // 持ち帰り候補は、その潜航で触れていない既存の船内ストレージ(meta.carried)も必ず
    // 含めた上で絞り込む(finalizeLost の pick 計算と同じ母集団に揃える)。
    const carried = allSalvage(s, meta.carried || []).filter((x) => s.pick.includes(x.id));
    setMeta((prev) => {
      const m2 = { ...prev, carried };
      saveMeta(m2);
      return m2;
    });
    // 浮上した直後は(以前は直接出航編成画面へ進んでいたが)まずメインメニューへ戻し、
    // 鍛冶・スキル等で準備を整え直す余地を挟めるようにする。
    clearGameState();
    setG({ screen: "title" });
  }

  // スキル長押しフック — 全条件分岐より前に配置(Reactのルール)
  const skillLp = useLongPress(() => {
    const activeC = gRef.current.crew[gRef.current.turnIdx];
    if (activeC && !activeC.down) setSkillTip(CREW_TYPES[activeC.type].skill);
  });

  /* ---- スキルツリーの購入 ---- */
  const buySkill = (id) => {
    const sk = SKILL_BY_ID[id]; if (!sk) return;
    // 「まだ未購入か・残響片が足りているか」の判定と適用を同じ functional updater 内で行う。
    // metaRef.current を同期的に読んでから別に setMeta すると、異なる2つのスキルをほぼ同時に
    // 購入確定した場合に片方の購入が黙って消えてしまう(非原子的な check-then-write)。
    setMeta((prev) => {
      if (prev.skills?.[id] || (prev.shards || 0) < sk.cost || !skillPrereqsMet(sk, prev.skills || {}) || !skillUnlocked(sk, prev)) return prev;
      const m2 = { ...prev, shards: prev.shards - sk.cost, skills: { ...(prev.skills || {}), [id]: true }, skillRefund: 0 };
      saveMeta(m2);
      return m2;
    });
  };
  // 鍛冶: 船のストレージに持ち帰った装備(武器/防具)を、強化素材(遺物が帰還時に変換
  // された数値、meta.forgeMaterial)または回復キット等の消耗品(isForgeFuel参照)を
  // まとめて消費することで永久強化する。2026-11-09: 以前は「素材を1つ選ぶ→装備を
  // タップ」を1回ごとに繰り返す必要があったが、「装備を先に選んだ上で、複数の素材を
  // まとめて適用できるように」という要望を受け、fuelIds(複数選択)をまとめて1回で
  // 適用できるようにした。unit→レベルの変換自体は simulateForge に委ねる(プレビュー
  // 表示と必ず同じ計算を使うため)。
  // fuelIds には通常の持ち越しアイテムIDに加えて、強化素材(数値プール)を表す
  // FORGE_MATERIAL_ID を1個だけ含められる(選ぶと最大Lvまでに必要な分だけを手持ちから投入する)。
  // materialCap: 強化素材を使う上限(null なら最大Lvまでに必要な分すべて)。レビューの「素材が
  // まとまっていて分けて使えない」への対応で、鍛冶の画面から使う数を選べるようにした。
  const forgeGear = (gearId, fuelIds, materialCap = null) => {
    setMeta((prev) => {
      const carried = prev.carried || [];
      const gear = carried.find((x) => x.id === gearId && x.kind === "gear");
      if (!gear) return prev;
      if ((gear.forgeLv || 0) >= FORGE_LV_MAX) return prev;
      const materialAvail = prev.forgeMaterial || 0;
      const materialPool = materialCap == null ? materialAvail : Math.max(0, Math.min(materialAvail, Math.floor(materialCap)));
      // 連打やタイミングのズレで「選んだ時点では持っていたが、今はもう無い」素材が
      // 混ざっていても、ここで実体を再確認して黙って除外する(ガードと適用を同じ
      // updater内で行う=二重消費・存在しない素材の消費を防ぐ)。
      const plan = [];
      for (const fid of fuelIds) {
        if (fid === FORGE_MATERIAL_ID) {
          if (materialPool > 0 && !plan.some((p) => p.kind === "material")) {
            plan.push({ id: fid, unit: { pool: materialPool }, kind: "material" });
          }
        } else {
          const fuel = carried.find((x) => x.id === fid && isForgeFuel(x));
          if (fuel) plan.push({ id: fid, unit: rarityIdx(fuel.rarity) + 1, kind: "fuel" });
        }
      }
      if (plan.length === 0) return prev;
      const result = simulateForge(gear.forgeLv || 0, gear.forgeProgress || 0, plan.map((p) => p.unit));
      if (result.consumedCount === 0) return prev;
      const used = plan.slice(0, result.consumedCount);
      const usedFuelIds = used.filter((p) => p.kind === "fuel").map((p) => p.id);
      const consumedMaterial = Math.min(materialAvail, result.materialUsed || 0);
      const forged = { ...applyForgeLv(gear, result.lv), forgeProgress: result.progress };
      const nextCarried = carried.filter((x) => !usedFuelIds.includes(x.id)).map((x) => x.id === gearId ? forged : x);
      const m2 = { ...prev, forgeMaterial: materialAvail - consumedMaterial, carried: nextCarried };
      saveMeta(m2);
      return m2;
    });
  };
  /* ---------- 珊瑚の祠(潜航とは別枠) ---------- */
  // meta を同期的に更新して保存する(metaRef も次の描画を待たずに最新化する)
  const updateMetaNow = (fn) => {
    setMeta((prev) => {
      const m2 = fn(prev);
      metaRef.current = m2;
      saveMeta(m2);
      return m2;
    });
  };
  // 祠を開いている間、見た最大時刻を前へ進めておく(時計の巻き戻しを見分ける基準)
  useEffect(() => {
    if (g.screen !== "shrine" || !metaRef.current) return;
    const m = metaRef.current;
    if (Date.now() > (m.shrineSeenMax || 0)) updateMetaNow(touchShrineSeen);
  }, [g.screen]);
  // 祠に入る。受け取りの残っている報酬があれば、その画面から始める。
  const openShrine = () => {
    setOverlay(null);
    const rw = metaRef.current?.shrineReward;
    setG({ screen: "shrine", shrine: rw ? { phase: "reward", converted: rw.converted || [], reward2x: !!rw.reward2x } : { phase: "intro" } });
  };
  // 「挑戦する」— すくうところまで進めるだけ。時間帯の確定は、すくい上げたとき(shrineApproach)に行う。
  const shrineStart = () => {
    const m = metaRef.current;
    if (!m || !shrineStatus(m).available || m.shrineReward) return;
    const ns = { ...gRef.current, shrine: { phase: "encounter", turn: 1 } };
    setG(ns); gRef.current = ns;
  };
  // 灯り海月に近づく。SHRINE_TURNS 回で必ずすくえる。
  const shrineApproach = () => {
    const s = gRef.current;
    if (s.screen !== "shrine" || s.shrine?.phase !== "encounter") return; // 連打ガード
    const turn = (s.shrine.turn || 1) + 1;
    if (turn > SHRINE_TURNS) {
      const slot = shrineSlotAt(Date.now()).slot.id;
      updateMetaNow((m) => ({ ...commitShrineSlot(m), shrineReward: { converted: [], reward2x: false } }));
      native("progress", { event: "shrine_challenge", slot });
      const ns = { ...s, shrine: { phase: "reward", converted: [], reward2x: false } };
      setG(ns); gRef.current = ns;
    } else {
      const ns = { ...s, shrine: { ...s.shrine, turn } };
      setG(ns); gRef.current = ns;
    }
  };
  // 潮の真珠を1つ変える(持出枠 or 残響片)。2つのボタンをほぼ同時に押されても片方だけ通るよう、
  // 判定は gRef.current で同期的に行い、その場で gRef.current も最新化する。
  const shrineConvert = (kind) => {
    const s = gRef.current;
    const sh = s.shrine || {};
    const total = 1 + (sh.reward2x ? 1 : 0);
    const converted = sh.converted || [];
    if (sh.phase !== "reward" || converted.length >= total) return;
    const next = [...converted, kind];
    const ns = { ...s, shrine: { ...sh, converted: next } };
    setG(ns); gRef.current = ns;
    updateMetaNow((m) => {
      let m2;
      if (kind === "slot") {
        m2 = (m.carrySlots || 1) < CARRY_SLOT_MAX
          ? { ...m, carrySlots: (m.carrySlots || 1) + 1 }
          : { ...m, forgeMaterial: (m.forgeMaterial || 0) + CORE_OVERFLOW_MATERIAL };
      } else {
        m2 = { ...m, shards: (m.shards || 0) + 1 };
      }
      return next.length >= total
        ? { ...m2, shrineReward: null }
        : { ...m2, shrineReward: { ...(m.shrineReward || {}), converted: next } };
    });
  };

  // 潜航中に「メイン」へ戻る。以前は潜航を終了しないとタイトルへ戻れなかったが、
  // ゲームを終了させずにいつでもメインメニューへ行き来できるようにする。
  // clearGameState は呼ばない(進行中の潜航データはそのまま保持する)。現在の g を
  // resumable に退避しておき、タイトルの「続きから再開」で全く同じ状態へ戻れるようにする。
  const pauseToTitle = () => {
    saveGameState(g);
    setResumable(g);
    setOverlay(null);
    setG({ screen: "title" });
  };
  // 船内ストレージから1点だけ捨てて空きを作る(「アイテム一覧」画面専用)。
  const discardFromStorage = (itemId) => {
    setMeta((prev) => {
      const m2 = { ...prev, carried: (prev.carried || []).filter((x) => x.id !== itemId || x.locked) };
      saveMeta(m2);
      return m2;
    });
  };
  const toggleStorageLock = (itemId) => {
    setMeta((prev) => {
      const m2 = { ...prev, carried: (prev.carried || []).map((x) => x.id === itemId ? { ...x, locked: !x.locked } : x) };
      saveMeta(m2);
      return m2;
    });
  };
  // タイトル(ホーム)画面下部の固定タブバー。メイン/強化/スキル/図鑑/設定を同格の
  // タブとして並べ、常に画面下部の押しやすい位置から切り替えられるようにする。
  // 「メイン」はタブというより「今開いている物を閉じる」動作(overlayをnullに戻す)。
  // onHome を渡すと「メイン」タップ時にそれを呼ぶ(潜航中断・タイトルへ戻る等)。
  // 省略時(タイトル画面自身)は開いているオーバーレイを閉じるだけ。
  // スキルツリー・図鑑などの全画面オーバーレイを開いている間もこのタブバー自体は
  // 隠れず(.sd-hometabs-top で z-index を一段上げる)、タップでそのまま他のメニューへ
  // 切り替えられる。以前はオーバーレイ側に個別の「戻る」ボタンがあったが、タブバーが
  // 常に見えている以上その場しのぎの「閉じるだけ」のボタンは不要なので撤去した。
  const HomeTabBar = ({ onHome }) => (
    <div className={`sd-hometabs ${overlay ? "sd-hometabs-top" : ""}`}>
      <button className={`sd-hometab ${!overlay ? "on" : ""}`} onClick={() => { setOverlay(null); onHome?.(); }}>
        <Compass size={17} /><span>メイン</span>
      </button>
      <button className={`sd-hometab ${overlay === "forge" ? "on" : ""}`} onClick={() => setOverlay("forge")}>
        <Hammer size={17} /><span>鍛冶</span>
      </button>
      <button className={`sd-hometab ${overlay === "storage" ? "on" : ""}`} onClick={() => setOverlay("storage")}>
        <Package size={17} /><span>倉庫</span>
        {(meta?.carried || []).length >= storageN && <span className="sd-meta-badge">満</span>}
      </button>
      <button className={`sd-hometab ${overlay === "skills" ? "on" : ""}`} onClick={() => setOverlay("skills")}>
        <Waypoints size={17} /><span>スキル</span>
        {(meta?.shards || 0) > 0 && <span className="sd-meta-badge">{meta.shards}</span>}
      </button>
      <button className={`sd-hometab ${overlay === "bestiary" ? "on" : ""}`} onClick={() => setOverlay("bestiary")}>
        <BookOpen size={17} /><span>図鑑</span>
      </button>
      <button className={`sd-hometab ${overlay === "settings" ? "on" : ""}`} onClick={() => setOverlay("settings")}>
        <Settings size={17} /><span>設定</span>
      </button>
    </div>
  );
  // 各オーバーレイは、個別の「戻る」ボタンの代わりにこの常時表示タブバーを下部に埋め込む。
  // onHome は呼び出し元の画面(タイトル/海域選択/編成/潜航中)ごとに異なる「メイン」の挙動。
  const metaOverlays = (onHome) => {
    const tabBar = <HomeTabBar onHome={onHome} />;
    return (
      <>
        {overlay === "bestiary" && <BestiaryOverlay meta={meta} tabBar={tabBar} />}
        {overlay === "skills" && <SkillTreeOverlay meta={meta} onBuy={buySkill} tabBar={tabBar} />}
        {overlay === "settings" && <SettingsOverlay meta={meta} setMeta={setMeta} tabBar={tabBar} />}
        {overlay === "help" && <HelpOverlay tabBar={tabBar} />}
        {overlay === "forge" && <ForgeOverlay meta={meta} onForge={forgeGear} tabBar={tabBar} />}
        {overlay === "storage" && <StorageOverlay meta={meta} storageN={storageN} onDiscard={discardFromStorage} onToggleLock={toggleStorageLock} tabBar={tabBar} />}
      </>
    );
  };

  /* ============================================================
     描画
  ============================================================ */
  if (!meta) return (
    <div className="sd-root"><style>{CSS}</style>
      <div className="sd-title"><div className="sd-en">READING LOGS...</div></div></div>
  );

  /* ---------- タイトル ---------- */
  if (g.screen === "title") {
    const unlockedZones = Math.min(meta.checkpoint - 1, 9);
    return (
      <div className="sd-root">
        <style>{CSS}</style>
        <Backdrop depth={1} />
        <div className="sd-scan" /><div className="sd-vig" />
        <div className="sd-title">
          {/* 2026-11-10: 画像ロゴ(src/assets/bg/logo.webp)に旧ゲーム名が焼き込まれたまま
              だったため、通常の文字ロゴ(h1)に戻した。 */}
          <h1>深海戦航</h1>
          <div className="sd-lead">
            隊を組んで深く潜る。深度10000メートル、海の底は星に通じている。<br />
            隊が沈んでも、記録された仲間と回収した遺物だけが次の潜航へ残る。
          </div>
          {resumable ? (
            <>
              {/* セーブは維持したまま、明示的にこのボタンを押した時だけ続きを再開する
                  (以前は起動直後に自動でポップアップが出て潜航画面へ切り替わっていたが、
                  「毎回メイン画面から始めたい」という要望により、続けるかはここで選ぶ形にした)。
                  ボタンの文言は完全一致(byExactText)で検出しているテストが多数あるため、
                  ボタン内テキストは「続きから再開」のみで固定し、付随情報は別行で表示する。 */}
              <div className="sd-sub" style={{ marginTop: 4 }}>
                中断した潜航があります。<br />
                深度 {depthMeters(resumable.depth)}m ／ {ZONES[zoneOf(resumable.depth)].name}
              </div>
              <button className="sd-btn pri" style={{ marginTop: 4, padding: "12px 36px", fontSize: 14 }}
                onClick={() => { setG(resumable); setResumable(null); }}>
                続きから再開
              </button>
              <button className="sd-btn sm"
                onClick={() => { setTitleReturnGoal("title"); setTitleReturnReview(true); }}>
                帰還する(持ち物を船内ストレージへ持ち帰ります)
              </button>
              {/* タイトルからの帰還確認。g(表示中の画面)には一切触れないので、
                  キャンセルすれば何も起きずタイトルのまま(以前は確認を開いた瞬間に
                  画面が裏の潜航中バトルへ差し替わってしまい、キャンセルするとそれが
                  見えてしまっていた)。確定した時だけ帰還画面(phase:"return")へ進む。
                  titleReturnGoal が "zoneSelect" の場合(中断中に「海域を選んで再挑戦」を
                  押した経路)は、帰還画面の「母船へ」を押した後の行き先を海域選択に変える
                  (g.returnNext、帰還画面側で参照)。 */}
              {titleReturnReview && (
                <NewGameReviewOverlay g={resumable} meta={meta} storageN={storageN}
                  onClose={() => setTitleReturnReview(false)}
                  onConfirm={(carried, relicMaterialGain) => {
                    setMeta((prev) => {
                      const m2 = { ...prev, carried, forgeMaterial: (prev.forgeMaterial || 0) + relicMaterialGain };
                      saveMeta(m2);
                      return m2;
                    });
                    setTitleReturnReview(false);
                    setG({ ...resumable, phase: "return", returnCarried: carried, returnNext: titleReturnGoal });
                  }} />
              )}
            </>
          ) : (
            <button className="sd-btn pri" style={{ marginTop: 4, padding: "12px 36px", fontSize: 14 }}
              onClick={() => setG({ screen: "select" })}>
              {meta.checkpoint > 1 ? `海域 ${Math.min(meta.checkpoint, 10)} から 潜 航` : "潜 航 開 始"}
            </button>
          )}
          {(unlockedZones > 0 || DEBUG) && (
            <button className="sd-btn sm amber" onClick={() => {
              // 中断中の潜航がある状態で直接 zoneSelect へ飛ばすと、startDive の
              // clearGameState() でその場の装備・遺物・消耗品が帰還の持ち帰り選択を
              // 経由せずそのまま消えてしまう(実バグ経路)。中断中は必ず一度、通常の
              // 「帰還する」と同じ確認・持ち帰り選択を経由させる。
              if (resumable) { setTitleReturnGoal("zoneSelect"); setTitleReturnReview(true); }
              else setG({ screen: "zoneSelect" });
            }}>
              {DEBUG ? "🛠 ステージ選択(全解放)" : "海域を選んで再挑戦"}
            </button>
          )}
          {(() => {
            const st = shrineStatus(meta);
            return (
              <button className="sd-btn amber sd-shrine-entry" style={{ position: "relative", padding: "8px 26px", lineHeight: 1.5 }}
                onClick={openShrine}>
                {st.period.named && <div style={{ fontSize: 11, opacity: 0.8, letterSpacing: ".1em" }}>🎉 {st.period.name}</div>}
                <div style={{ fontSize: 14, letterSpacing: ".2em" }}>珊 瑚 の 祠</div>
                <div className="sd-shrine-status" style={{ fontSize: 11, fontWeight: 400, opacity: 0.85, letterSpacing: ".04em" }}>
                  {meta.shrineReward ? "報酬の受け取りが残っています"
                    : st.available ? `いま挑戦できます（${st.slot.label} 〜${slotHourLabel(st.slot.to)}）`
                    : `次は${st.next.label}の${slotHourLabel(st.next.from)}から`}
                </div>
                {(st.available || meta.shrineReward) && (
                  <span style={{ position: "absolute", top: 5, right: 6, width: 8, height: 8, borderRadius: "50%",
                    background: "var(--amber)", boxShadow: "0 0 6px var(--amber)" }} />
                )}
              </button>
            );
          })()}
          <button className="sd-btn sm" onClick={() => setOverlay("help")}>
            <FlaskConical size={13} style={{ marginRight: 5, verticalAlign: -2 }} />遊び方
          </button>
          <div className="sd-stat">
            潜航 {meta.dives} 回 ／ 喪失 {meta.deaths} 回 ／ 最深 {depthLabel(meta.bestDepth)}({depthMeters(meta.bestDepth)}m)
            {meta.clears > 0 && <> ／ 星海到達 {meta.clears} 回</>}
          </div>
        </div>
        {metaOverlays()}
        <HomeTabBar />
      </div>
    );
  }

  /* ---------- 珊瑚の祠(潜航とは別枠) ---------- */
  if (g.screen === "shrine") {
    const st = shrineStatus(meta);
    const sh = g.shrine || { phase: "intro" };
    const total = 1 + (sh.reward2x ? 1 : 0);
    const remaining = total - (sh.converted || []).length;
    const adLeft = rewardAdUsesLeft(meta, SHRINE_AD_POOL);
    const adPending = g.rewardAdPending === "shrine";
    const canAd = remaining > 0 && !sh.reward2x && adLeft > 0;
    const turn = sh.turn || 1;
    const slotFull = (meta.carrySlots || 1) >= CARRY_SLOT_MAX;
    const leave = () => setG({ screen: "title" });
    const panel = { maxWidth: 420, width: "100%", padding: 18, borderRadius: 14, background: "var(--hull)", border: "1px solid var(--line-2)" };
    const glow = (size) => ({ margin: "4px auto 10px", width: size, height: size, borderRadius: "50%",
      background: "radial-gradient(circle, rgba(255,210,127,.26), rgba(79,214,232,.08) 55%, transparent 72%)",
      display: "flex", alignItems: "center", justifyContent: "center" });
    return (
      <div className="sd-root">
        <style>{CSS}</style>
        <Backdrop depth={1} />
        <div className="sd-scan" /><div className="sd-vig" />
        <div className="sd-title sd-shrine">
          <div className="sd-en">{st.period.name || "1日3回 挑戦できる"}</div>
          <h2 style={{ fontFamily: "var(--mono)", fontWeight: 300, fontSize: 26, letterSpacing: ".28em", textIndent: ".28em", color: "var(--amber)" }}>珊瑚の祠</h2>
          {st.period.named && (
            <div style={{ fontSize: 12, letterSpacing: ".15em", color: "var(--ink-dim)", marginTop: -8 }}>
              {st.period.startLabel} 〜 {st.period.endLabel} 期間限定
            </div>
          )}

          {sh.phase === "intro" && (
            <div style={panel}>
              <div style={glow(76)}><Sparkles size={38} color="var(--amber)" strokeWidth={1.5} /></div>
              <div style={{ fontSize: 13, lineHeight: 1.8, color: "var(--ink)" }}>
                朝・昼・夜に1回ずつ挑戦できます。<br />
                灯り海月をすくうと潮の真珠が1つもらえ、<br />
                持出枠か残響片に変えられます。
              </div>
              <div className="sd-shrine-table" style={{ marginTop: 14, textAlign: "left", border: "1px solid var(--line)", borderRadius: 8, overflow: "hidden" }}>
                {shrineTimetable(st).map((x) => {
                  const t = {
                    past:  { text: "終了", color: "var(--ink-dimmer)" },
                    done:  { text: "受け取り済み", color: "var(--ink-dim)" },
                    now:   { text: "いま挑戦できます", color: "var(--amber)" },
                    wait:  { text: "時刻を確認中", color: "var(--danger)" },
                    later: { text: `${slotHourLabel(x.from)}から`, color: "var(--ink-dim)" },
                  }[x.state];
                  const isNow = x.state === "now" || x.state === "done" || x.state === "wait";
                  return (
                    <div key={x.id} className={`sd-shrine-row ${isNow ? "current" : ""}`} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px",
                      background: isNow ? "rgba(255,210,127,.09)" : "transparent", borderTop: x.id === "morning" ? "none" : "1px solid var(--line)" }}>
                      <span style={{ width: 22, fontSize: 14, fontWeight: 700, color: isNow ? "var(--amber)" : "var(--ink)" }}>{x.label}</span>
                      <span style={{ flex: 1, fontSize: 12.5, color: "var(--ink)", fontFamily: "var(--mono)" }}>{slotRangeLabel(x)}</span>
                      <span style={{ fontSize: 12, color: t.color, fontWeight: x.state === "now" ? 700 : 400 }}>{t.text}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-dimmer)", marginTop: 6, lineHeight: 1.7 }}>
                時刻は日本時間。5:00 で日付が変わります。<br />
                報酬2倍の広告は、物資2倍の広告と合わせて1日5回までです。
              </div>
              {st.clockBack ? (
                <div style={{ marginTop: 14, fontSize: 12.5, color: "var(--danger)", lineHeight: 1.8 }}>
                  端末の時刻が実際より前に設定されています。<br />正しい時刻に戻すと挑戦できます。
                </div>
              ) : st.available ? (
                <>
                  <div style={{ marginTop: 16, fontSize: 12, color: "var(--ink-dim)" }}>挑戦すると、{st.slot.label}（{slotRangeLabel(st.slot)}）の1回を使います</div>
                  <button className="sd-btn pri" style={{ marginTop: 8, padding: "12px 32px", fontSize: 13 }}
                    onClick={shrineStart}>挑 戦 す る</button>
                </>
              ) : (
                <div style={{ marginTop: 14, fontSize: 13, color: "var(--amber)", lineHeight: 1.8 }}>
                  {st.slot.label}の分は受け取り済みです。<br />次は{st.next.label}の{slotHourLabel(st.next.from)}から挑戦できます。
                </div>
              )}
            </div>
          )}

          {sh.phase === "encounter" && (
            <div style={panel}>
              <div style={{ ...glow(88), animation: "sdFade 1.6s ease-in-out infinite alternate" }}>
                <Sparkles size={46} color="var(--amber)" strokeWidth={1.5} />
              </div>
              <div style={{ fontSize: 12.5, color: "var(--amber)", letterSpacing: ".1em", marginBottom: 8 }}>灯り海月</div>
              {/* 光 — ターンが進むほど消えていく */}
              <div style={{ display: "flex", gap: 4, justifyContent: "center", maxWidth: 140, margin: "0 auto" }}>
                {[1, 2, 3].map((i) => {
                  const lit = i <= Math.max(0, SHRINE_TURNS - turn + 1);
                  return (
                    <div key={i} style={{ flex: 1, height: 8, borderRadius: 4, transition: "background .4s ease",
                      background: lit ? "rgba(255,210,127,.75)" : "rgba(255,255,255,.1)",
                      boxShadow: lit ? "0 0 6px rgba(255,210,127,.4)" : "none" }} />
                  );
                })}
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-dim)", letterSpacing: ".1em", marginTop: 4 }}>光</div>
              <div style={{ marginTop: 12, fontSize: 13, lineHeight: 1.9, color: "var(--ink-dim)", minHeight: 46 }}>
                {turn === 1 && <>灯り海月が、珊瑚の枝のあいだを<br />ゆっくり漂っていく。</>}
                {turn === 2 && <>潮の流れに合わせて、そっと網を寄せる。<br />光の粒が指先をかすめた。</>}
                {turn >= 3 && <>いま――。<br />ほどける光ごと、網ですくい上げる。</>}
              </div>
              <button className="sd-btn pri" style={{ marginTop: 10, padding: "12px 32px", fontSize: 13 }}
                onClick={shrineApproach}>
                {turn >= SHRINE_TURNS ? "す く い 上 げ る" : "網 を 寄 せ る"}
              </button>
            </div>
          )}

          {sh.phase === "reward" && (
            <div style={panel}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, justifyContent: "center", marginBottom: 6 }}>
                <Shell size={20} color="var(--amber)" />
                <div style={{ fontSize: 15, fontWeight: 700, color: "var(--amber)" }}>潮の真珠 ×{total}</div>
              </div>
              <div style={{ fontSize: 12, color: "var(--ink-dim)", marginBottom: 12, lineHeight: 1.7 }}>
                灯り海月をすくった。{remaining > 0 ? "使いみちを選んでください" : <><br />次は{st.next.label}の{slotHourLabel(st.next.from)}から挑戦できます。</>}
              </div>
              {remaining > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  <button className="sd-btn" style={{ textAlign: "left", padding: "12px 14px" }} onClick={() => shrineConvert("slot")}>
                    <div style={{ fontSize: 13 }}>{slotFull ? `強化素材 +${CORE_OVERFLOW_MATERIAL}` : "持出枠 +1"}</div>
                    <div style={{ fontSize: 11.5, fontWeight: 400, color: "var(--ink-dim)", marginTop: 3 }}>
                      {slotFull
                        ? <>持出枠は上限({CARRY_SLOT_MAX}枠)のため、強化素材に変わります。</>
                        : <>潜航に持ち出せる装備・消耗品が増える。<span style={{ whiteSpace: "nowrap" }}>現在 {meta.carrySlots || 1} 枠。</span></>}
                    </div>
                  </button>
                  <button className="sd-btn" style={{ textAlign: "left", padding: "12px 14px" }} onClick={() => shrineConvert("shard")}>
                    <div style={{ fontSize: 13 }}>残響片 +1</div>
                    <div style={{ fontSize: 11.5, fontWeight: 400, color: "var(--ink-dim)", marginTop: 3 }}>
                      スキルの解放に使う。<span style={{ whiteSpace: "nowrap" }}>現在 {meta.shards || 0} 個。</span>
                    </div>
                  </button>
                  {remaining > 1 && <div style={{ fontSize: 12, color: "var(--ink-dimmer)" }}>あと {remaining} つ選べます</div>}
                </div>
              ) : (
                <button className="sd-btn pri" style={{ width: "100%", padding: 12, fontSize: 13 }} onClick={leave}>祠 を 出 る</button>
              )}
              {canAd && (
                <button className="sd-btn amber" style={{ width: "100%", marginTop: 10, fontSize: 12, opacity: adPending ? .6 : 1 }}
                  disabled={adPending} onClick={() => requestRewardAd("shrine")}>
                  {adPending ? "広告を読み込み中…（15秒ほどかかります）" : `広告を見て報酬を2倍にする（本日あと${adLeft}回）`}
                </button>
              )}
              {remaining > 0 && !sh.reward2x && rewardAdFailNote({ marginTop: 8 })}
            </div>
          )}
          {sh.phase !== "encounter" && (
            <button className="sd-btn sm" onClick={leave}>
              {sh.phase === "reward" && remaining > 0 ? "あとで受け取る" : "母船へ戻る"}
            </button>
          )}
        </div>
        {metaOverlays(leave)}
        <HomeTabBar onHome={leave} />
      </div>
    );
  }

  /* ---------- ゾーン選択(再挑戦 / デバッグ全解放) ---------- */
  if (g.screen === "zoneSelect") {
    // checkpoint は「海域10(最終)の主を倒しても」それ以上は進めない(海域11が無いため)ので
    // 10のまま据え置かれる。そのため Math.min(checkpoint-1, 9) だけで判定すると、海域10の
    // インデックス(9)は checkpoint が11以上にならない限り永遠にロックされたままになり、
    // エンディングを見た後は最終ボスに二度と再挑戦できなくなってしまう(実バグ)。
    // meta.clears(周回クリア回数、victory() の zone>=10 分岐でのみ加算)が1以上なら、
    // 海域10も再挑戦可能として扱う。
    const unlockedZones = DEBUG ? 10 : (meta.clears > 0 ? 10 : Math.min(meta.checkpoint - 1, 9));
    return (
      <div className="sd-root sd-root-dive">
        <style>{CSS}</style>
        <Backdrop depth={1} />
        <div className="sd-scan" /><div className="sd-vig" />
        {/* 下部タブバー(HomeTabBar)は常時表示されるため、そのぶんの余白を確保する
            (sd-stage-no-tabbarは付けない。以前は付けていたが、タブバー自体はこの画面でも
            表示されるようになっており、付けたままだと決定ボタンがタブバーの裏に隠れて
            押せなくなる実バグがあった)。「メイン」タブが戻る操作を兼ねるため、
            画面専用の「← 戻る」ボタンは置かない。 */}
        <div className="sd-stage">
          <div className="sd-scroll-body">
            <div style={{ position: "relative", zIndex: 2, padding: "20px 0 0" }}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".2em", color: "var(--cyan)", marginBottom: 8 }}>
                {DEBUG ? "🛠 ステージ選択(デバッグ)" : "海域を選択"}
              </div>
              <div style={{ fontSize: 11.5, color: "var(--ink-dim)", marginBottom: 16, lineHeight: 1.8 }}>
                {DEBUG
                  ? "デバッグ端末: 全10海域を任意に選んで開始できます。持ち越し品なし・進行は保存されます。"
                  : "クリア済みの海域から再挑戦できます。チェックポイントを超えた先は引き継がれません。"}
              </div>
              <div className="sd-zone-grid">
                {ZONES.map((z, i) => {
                  const locked = i >= unlockedZones;
                  const bg = zoneBgUrl(i);
                  return (
                    <button key={i} className={`sd-zone-cell ${locked ? "locked" : ""}`}
                      onClick={() => { if (!locked) setG({ screen: "select", pendingZone: i }); }}
                      style={{ borderColor: locked ? undefined : `rgba(${z.bg.accent},.5)` }}>
                      {bg && <img className="zc-bg" src={bg} alt="" />}
                      {locked && <div className="zc-lock">🔒</div>}
                      <div className="zc-en">{z.en}</div>
                      <div className="zc-name" style={{ color: locked ? undefined : `rgba(${z.bg.accent},1)` }}>
                        海域 {i + 1}
                      </div>
                      <div className="zc-name">{z.name}</div>
                      <div className="zc-depth">{z.depth}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        {metaOverlays(() => setG({ screen: "title" }))}
        <HomeTabBar onHome={() => setG({ screen: "title" })} />
      </div>
    );
  }

  /* ---------- 出航編成(収集の見せ場) ---------- */
  if (g.screen === "select") {
    return (
      <>
        <CrewSelect meta={meta} setMeta={setMeta} onStart={startDive}
          pendingZone={g.pendingZone ?? null} />
        {metaOverlays(() => setG({ screen: "title" }))}
        <HomeTabBar onHome={() => setG({ screen: "title" })} />
      </>
    );
  }

  const Z = ZONES[zoneOf(g.depth)];
  const activeCrew = g.crew[g.turnIdx];
  const canAct = g.phase === "battle" && !g.busy && activeCrew && !activeCrew.down;
  const skillT = activeCrew ? CREW_TYPES[activeCrew.type].skill : null;
  const aimingType = g.aiming ? (g.pendingSkill ? CREW_TYPES[activeCrew.type].dmg : CREW_TYPES[activeCrew.type].dmg) : null;
  const livingEnemies = g.enemies.filter((e) => e.hp > 0);
  // 味方を対象に取る技(医療士)は味方カードから選ばせる。それ以外の自己完結技は即発動。
  const allySkill = activeCrew && activeCrew.type === "medic";
  const selfSkill = activeCrew && ["scanner", "diver", "sweeper", "resonator"].includes(activeCrew.type);

  // 行動を発火(対象が要る技は照準モードへ)。
  // 攻撃/技の照準中でも呼べるようにしてあり、その場合は今の照準を破棄して切り替える
  // (「攻撃対象を選択中でもスキルにすり替えられる」を成立させるため、必ず allyAim/aiming
  // の両方を明示的にリセットしてから新しいモードへ入る)。
  const doAct = (useSkill) => {
    if (!canAct) return;
    if (useSkill && allySkill) { setG((s) => ({ ...s, allyAim: true, aiming: null, pendingSkill: true })); return; }
    if (useSkill && selfSkill) { act(true, null); return; }
    if (livingEnemies.length === 1) { act(useSkill, livingEnemies[0].id); return; }
    setG((s) => ({ ...s, allyAim: null, aiming: CREW_TYPES[activeCrew.type].dmg, pendingSkill: useSkill }));
  };

  // 医療士スキル: 味方カードをタップして回復対象を確定
  const pickAlly = (crewId) => {
    if (!gRef.current.allyAim) return;
    setG((s) => ({ ...s, allyAim: null }));
    act(true, null, crewId);
  };

  // 「次へ進む」系ボタンは、以前は各イベントカードの一番下(スクロールしないと
  // 見えない位置)にしか無かった。フェーズごとに内容は違うが、行動バー(常に画面下部に
  // 固定)側にも同じ操作を出し、スクロールしなくても押せるようにする。
  const nextAction = (() => {
    // prep(ボス前の準備)は専用カードが「装備・収納を開く」「戦闘を開始する →」を
    // 自前で持つため、ここでは出さない(以前はここにも出しており、同じ「戦闘を開始する」
    // ボタンが画面に2つ並ぶ実バグがあった)。
    if (g.phase === "battle" || g.phase === "lost" || g.phase === "ending" || g.phase === "return" || g.phase === "prep") return null;
    if (g.phase === "gate" && !g.eventDone) return { label: "強行突破する", onClick: gateForceThrough, danger: true };
    if (g.phase === "spoils") {
      return {
        label: g.node + 1 < g.nodes.length ? "先へ進む →" : `深度 ${depthMeters(g.depth + 1)}m へ ↓`,
        onClick: proceed,
      };
    }
    return { label: "降下を続ける ↓", onClick: proceed };
  })();

  return (
    <div className="sd-root sd-root-dive">
      <style>{CSS}</style>
      <Backdrop depth={g.depth} />
      {/* バースト中は常時湧く環境泡を止め、バーストの泡だけが画面下から上へ抜けて消える
          ようにする(そうしないと、上まで昇りきった直後にまた別の泡が下に湧いて
          「溜まっている」ように見えてしまう)。 */}
      <Bubbles burstActive={depthBurst} burstKey={g.depth} ambient={g.phase !== "battle" && g.phase !== "spoils" && !depthBurst} />
      <div className="sd-scan" /><div className="sd-vig" />
      {depthNotice && (
        <div className="sd-depth-notice" aria-hidden="true">
          <span className="val">{depthNotice.from}m</span>
          <span className="arrow">→</span>
          <span className="val">{depthNotice.to}m</span>
        </div>
      )}

      {/* 2026-11-12: 海域が切り替わった瞬間だけの専用カット。タップで早送り(スキップ)できる。 */}
      {zoneCut && (
        <div className="sd-zone-cut" onClick={() => setZoneCut(null)}>
          {zoneBgUrl(zoneCut.zi) && <img className="zc-bg" src={zoneBgUrl(zoneCut.zi)} alt="" />}
          <div className="zc-vig" />
          <div className="zc-num">海 域 {zoneCut.zi + 1}</div>
          <div className="zc-line" />
          <div className="zc-name">{zoneCut.name}</div>
          <div className="zc-depth">{zoneCut.depth}</div>
        </div>
      )}

      {/* 深度ゲージ */}
      <div className="sd-gauge">
        {[0, 2, 4, 6, 8, 10].map((n) => <span key={n}>{n * 1000}m</span>)}
        <div className="sd-cursor" style={{ top: `${(g.depth / 100) * 100}%` }} />
      </div>

      {/* 潜航中(戦闘・道中イベント等)は下部タブバーを非表示にしているが、.sd-stage側の
          下余白(タブバーぶんの84px)がそのまま残っていたため、ログの下に意味のない
          空白ができていた。タブバーが実際に出ている時(帰還・全滅・エンディング)だけ
          その余白を確保する。 */}
      <div className={`sd-stage ${["lost", "ending", "return"].includes(g.phase) ? "" : "sd-stage-no-tabbar"} ${g.crew.length >= 5 ? "crowded" : ""}`}>
        {/* テレメトリ: 左=進捗(見るだけ)/ 中央=海域名・深度(一番見る情報)。
            メイン・強化・スキル・図鑑・設定は下部の固定タブバー(HomeTabBar)に一本化した
            (以前はここにも同じ行き先の小さいアイコンを並べていたが、タブバーが全画面で
            常時表示されるようになったため完全に重複していた)。 */}
        <div className="sd-tele sd-tele-3col">
          <div className="sd-tele-l">
            <div className="sd-nodes">
              <span>{NODE_LABEL[g.nodes[g.node]]}</span>
              {g.nodes.map((n, i) => (
                <span key={i} className={`sd-nd ${i < g.node ? "done" : i === g.node ? "now" : ""}`} />
              ))}
            </div>
            {g.scrapCount > 0 && (
              <span style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--ink-dim)" }}>⚙{g.scrapCount}</span>
            )}
          </div>
          <div className="sd-tele-c">
            <span className="sd-zone">{Z.name}</span>
            <span className="sd-depth">{depthMeters(g.depth)}m</span>
          </div>
          {/* 潜航を中断してタイトルへ。続きは「続きから再開」で戻れる。敵味方の行動の途中と、
              広告の結果を待つ間は出さない(途中の状態を保存しないため) */}
          <div className="sd-tele-r">
            {!["lost", "ending", "return"].includes(g.phase) && (
              <button className="sd-btn sm" aria-label="潜航を中断してタイトルへ" style={{ padding: "4px 10px", fontSize: 11, margin: "-6px 0" }}
                disabled={!!g.busy || !!g.rewardAdPending} onClick={pauseToTitle}>中断</button>
            )}
          </div>
          {/* 海図読み: この深度でこの先に待つ場所を、着く前に見せる(表示だけ)。
              小さい画面で海域名に重ならないよう、下の行に分ける */}
          {skillHas(meta?.skills, "revealHidden") && g.node + 1 < g.nodes.length && (
            <span className="sd-chart-next">→ {g.nodes.slice(g.node + 1).map((n) => NODE_LABEL[n]).join("・")}</span>
          )}
        </div>

        {/* メイン領域 */}
        {(() => {
          const bossE = g.phase === "battle" && g.enemies.find((e) => e.boss && e.hp > 0);
          const bossImg = bossE && ASSETS[bossE.asset]?.img;
          // 通常戦闘(ボス戦以外)で敵が3体以上出る編成は、既定のカードサイズのままだと
          // 狭い画面で1行に収まらず折り返してしまう。3体が1行に収まるよう縮小する。
          // 2026-11-11: ボス戦でも「取り巻き(summons)が出てくると画像が崩れる」という
          // 指摘を受け、ボス戦は対象外にしていた条件を外した。ボス本体のカードは
          // .sd-enemy.boss.cinema のCSS詳細度が.compactより高いため大きさは変わらず、
          // 取り巻きのカードだけが縮小されるので、boss戦ではより少ない数(2体=本体+1体)で
          // 早めに縮小する。
          const compactField = g.phase === "battle"
            && (bossE ? g.enemies.length >= 2 : g.enemies.length >= 3);
          // 2026-11-12: 「関所などのイベントに出るとスクロール真ん中くらいにされる」という
          // 指摘。.sd-field は align-items: center で縦中央寄せしているため、戦闘以外の
          // イベントカード(関所・残骸・補給・行商・人魚・救難信号等)がscrollY を使う高さに
          // なると、中央寄せの結果カードの上半分がスクロール領域の「負の位置」に押し出され、
          // scrollTop=0 の初期表示でもカード中央あたりから見える状態になっていた
          // (scrollTopを0にリセットする既存のeffectだけでは直らない、中央寄せそのものが原因)。
          // 戦闘(複数の敵カードが並ぶ)以外は上寄せにして、常に一番上から見えるようにする。
          const topAlignField = g.phase !== "battle";
          return (
        <div ref={fieldRef} className={`sd-field ${bossE ? "hasboss" : ""} ${compactField ? "compact" : ""} ${topAlignField ? "top" : ""}`}>
          {bossE && bossImg && (
            <div className="sd-boss-cinema"><img src={bossImg} alt="" /></div>
          )}
          {g.phase === "battle" && g.enemies.map((e) => (
            <EnemyCard key={e.id} e={e} scanned={meta.scanned || {}} aiming={g.aiming}
              hitId={g.hitId} floats={g.floats} cinema={!!bossE && e.boss} compact={compactField}
              onPick={(id) => act(g.pendingSkill, id)}
              onInfo={(id) => setUnitInfo({ kind: "enemy", id })} />
          ))}

          {g.phase === "prep" && (() => {
            // 2026-11-09: 準備フェーズはボス戦の直前だけに限定(enterNode参照)。
            // 2026-11-10: 潜航開始直後の最初の1戦でも装備を整える機会が欲しいという要望を
            // 受け、通常戦闘でも挟む例外を追加した。文言はボス前/潜航開始直後で分ける。
            const isBoss = g.nodes[g.node] === "boss";
            return (
              <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "26px 30px", textAlign: "center", maxWidth: 440, borderRadius: 18 }}>
                <Shield size={38} color="var(--cyan)" strokeWidth={1.3} style={{ margin: "0 auto 10px" }} />
                <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--cyan)" }}>
                  {isBoss ? "主との交戦が近い" : "潜航準備"}
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-dim)", margin: "8px 0 14px", lineHeight: 1.85 }}>
                  {isBoss ? "この深度の主が潜んでいる。戦闘の前に装備を整えておこう。" : "最初の反応を検知した。戦闘の前に装備を整えておこう。"}
                </div>
                <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, bagOpen: true }))}>装備・収納を開く</button>
                <div style={{ marginTop: 14 }}><button className="sd-btn pri" onClick={beginBattle}>戦闘を開始する →</button></div>
                <QuickUseRow bag={g.bag} onUse={consumeItem} />
              </div>
            );
          })()}

          {g.phase === "wreck" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "26px 30px", textAlign: "center", maxWidth: 440, borderRadius: 18 }}>
              <Anchor size={38} color="var(--cyan)" strokeWidth={1.3} style={{ margin: "0 auto 10px" }} />
              <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--cyan)" }}>残骸を発見</div>
              <div style={{ fontSize: 12, color: "var(--ink-dim)", margin: "8px 0 14px", lineHeight: 1.85 }}>
                前の潜航隊の残骸。
              </div>
              {!g.eventDone ? (
                <button className="sd-btn pri" onClick={searchWreck}>調査する</button>
              ) : g.relicChoice ? (
                <>
                  <div style={{ fontSize: 12, color: "var(--amber)", margin: "0 0 10px" }}>
                    遺物の反応を{g.relicChoice.length}つ捕捉した。<b style={{ color: "var(--ink)" }}>持ち帰れるのは1つだけ</b>。
                  </div>
                  <div className="sd-grid">
                    {g.relicChoice.map((r) => <Cell key={r.id} item={r} onClick={() => pickRelicChoice(r)} actionLabel="選ぶ" />)}
                  </div>
                </>
              ) : (
                <div className="sd-grid">{g.drops.map((d) => <Cell key={d.id} item={d} onClick={() => take(d)} actionLabel="回収" hint={gearHint(d)} />)}</div>
              )}
            </div>
          )}

          {g.phase === "supply" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "26px 30px", textAlign: "center", maxWidth: 440, borderRadius: 18 }}>
              <Activity size={38} color="var(--ok)" strokeWidth={1.3} style={{ margin: "0 auto 10px" }} />
              <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--ok)" }}>補給地点</div>
              <div style={{ fontSize: 12, color: "var(--ink-dim)", margin: "8px 0 14px", lineHeight: 1.85 }}>
                与圧の効いた空洞。
              </div>
              {!g.eventDone
                ? <button className="sd-btn pri" onClick={resupply}>隊を休ませる</button>
                : g.drops.length > 0 && <div className="sd-grid">{g.drops.map((d) => <Cell key={d.id} item={d} onClick={() => take(d)} actionLabel="回収" />)}</div>}
            </div>
          )}

          {g.phase === "scrap" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "22px 26px", maxWidth: 620, width: "100%", borderRadius: 18 }}>
              <div style={{ textAlign: "center", marginBottom: 12 }}>
                <Icon assetId="nodeScrap" size={84} color="var(--cyan)" style={{ margin: "0 auto 12px" }} />
                <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--cyan)" }}>廃品回収機</div>
                <div style={{ fontSize: 12, color: "var(--ink-dim)", marginTop: 7, lineHeight: 1.8 }}>
                  不要な品を<b style={{ color: "var(--ink)" }}>鉄屑</b>に変える。
                </div>
              </div>
              {g.bag.length > 0 ? (
                <div className="sd-grid">
                  {g.bag.map((it) => (
                    <Cell key={it.id} item={it} hint={gearHint(it)}
                      actionLabel={it.locked ? "ロック中" : `スクラップ(+${rarityIdx(it.rarity) + 1})`}
                      onClick={it.locked ? undefined : () => {
                        if (needsLossConfirm(it)) { setG((s) => ({ ...s, dangerConfirm: { kind: "scrap", itemId: it.id } })); return; }
                        scrapItem(it);
                      }} />
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: "center", color: "var(--ink-dimmer)", fontSize: 12 }}>収納は空です。</div>
              )}
            </div>
          )}

          {g.phase === "shop" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "22px 26px", maxWidth: 620, width: "100%", borderRadius: 18 }}>
              <div style={{ textAlign: "center", marginBottom: 12 }}>
                <Icon assetId="nodeShop" size={84} color="var(--amber)" style={{ margin: "0 auto 12px" }} />
                <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--amber)" }}>行商</div>
                <div style={{ fontSize: 12, color: "var(--ink-dim)", marginTop: 7, lineHeight: 1.8 }}>
                  <span style={{ color: "var(--amber)" }}>所持 鉄屑 {g.scrapCount || 0}</span>
                </div>
              </div>
              <div className="sd-grid">
                {SHOP_STOCK.map((s) => {
                  const c = CONSUMABLES[s.id];
                  const price = shopPrice(s.price);
                  const afford = (g.scrapCount || 0) >= price;
                  return (
                    <Cell key={s.id} item={{ kind: "item", itemId: s.id, name: c.label, rarity: "std", asset: c.asset }}
                      actionLabel={afford ? `交換(鉄屑${price})` : `鉄屑${price}必要`}
                      onClick={afford ? () => buyShopItem(s.id, price) : undefined} />
                  );
                })}
              </div>
              {g.full && <div className="sd-note">収納に空きがありません。「装備」から不要な物を破棄するか、そのまま進んでください。</div>}
            </div>
          )}

          {g.phase === "gate" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "22px 26px", maxWidth: 620, width: "100%", borderRadius: 18 }}>
              <div style={{ textAlign: "center", marginBottom: 12 }}>
                <Icon assetId="nodeGate" size={84} color="var(--danger)" style={{ margin: "0 auto 12px" }} />
                <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--danger)" }}>関所</div>
                <div style={{ fontSize: 12, color: "var(--ink-dim)", marginTop: 7, lineHeight: 1.8 }}>
                  何かを1つ捧げると、無傷で通過できる。
                </div>
              </div>
              {!g.eventDone ? (
                <>
                  {g.bag.length > 0 && (
                    <div className="sd-grid">
                      {g.bag.map((it) => (
                        <Cell key={it.id} item={it} hint={gearHint(it)}
                          actionLabel={it.locked ? "ロック中" : "捧げる"}
                          onClick={it.locked ? undefined : () => {
                            if (needsLossConfirm(it)) { setG((s) => ({ ...s, dangerConfirm: { kind: "offer", itemId: it.id } })); return; }
                            gateOffer(it);
                          }} />
                      ))}
                    </div>
                  )}
                  <div style={{ marginTop: 14, textAlign: "center" }}>
                    <button className="sd-btn sm" style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
                      onClick={gateForceThrough}>何も捧げず強行突破する</button>
                  </div>
                </>
              ) : (
                <div style={{ textAlign: "center", color: "var(--ok)", fontSize: 12 }}>通過できた。</div>
              )}
            </div>
          )}

          {g.phase === "mermaid" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "22px 26px", maxWidth: 620, width: "100%", borderRadius: 18 }}>
              <div style={{ textAlign: "center", marginBottom: 12 }}>
                <Icon assetId="nodeMermaid" size={84} color="var(--cyan)" style={{ margin: "0 auto 12px" }} />
                <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--cyan)" }}>人魚との出会い</div>
                <div style={{ fontSize: 12, color: "var(--ink-dim)", marginTop: 7, lineHeight: 1.8 }}>
                  静かにこちらを見ている。
                </div>
              </div>
              {!g.eventDone
                ? <div style={{ textAlign: "center" }}><button className="sd-btn pri" onClick={receiveBlessing}>祝福を受ける</button></div>
                : <div style={{ textAlign: "center", color: "var(--ok)", fontSize: 12 }}>祝福を受けた。</div>}
            </div>
          )}

          {g.phase === "signal" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "22px 26px", maxWidth: 620, width: "100%", borderRadius: 18 }}>
              <div style={{ textAlign: "center", marginBottom: 12 }}>
                <Rss size={32} color="var(--amber)" strokeWidth={1.3} style={{ margin: "0 auto 12px" }} />
                <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--amber)" }}>救難信号</div>
                <div style={{ fontSize: 12, color: "var(--ink-dim)", marginTop: 7, lineHeight: 1.8 }}>
                  {g.recruit && g.recruit.length === 0 && !g.eventDone
                    ? <>反応はあったが、隊にいない職種の生存者は見つからなかった。</>
                    : <>生存者の反応を{g.recruit?.length || 3}つ捕捉した。<b style={{ color: "var(--ink)" }}>連れて行けるのは1人だけ</b>(隊にいる職種は加えられない)。</>}
                </div>
              </div>
              {g.recruit && !g.eventDone && (
                <div className="sd-grid">
                  {g.recruit.map((c) => (
                    <Cell key={c.id} item={c} onClick={() => {
                      if (g.crew.some((x) => !x)) recruit(c);
                      else setG((s) => ({ ...s, swapFor: c }));
                    }} actionLabel={g.crew.some((x) => !x) ? "隊に加える" : "誰かと交代"}
                      sub={CREW_TYPES[c.type].skill.name + ": " + CREW_TYPES[c.type].skill.tag} />
                  ))}
                </div>
              )}
              {g.eventDone && <div style={{ textAlign: "center", color: "var(--ink-dim)", fontSize: 12 }}>信号は途絶えた。</div>}
            </div>
          )}

          {g.phase === "spoils" && (
            <div style={{ border: "1px solid var(--line)", background: "var(--hull)", padding: "22px 26px", textAlign: "center", maxWidth: 580, borderRadius: 18 }}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 15, letterSpacing: ".22em", color: "var(--cyan)" }}>制 圧 完 了</div>
              <div style={{ fontSize: 12, color: "var(--ink-dim)", margin: "8px 0 13px" }}>
                {g.drops.length > 0 ? <>回収可能な物資を検出。<span style={{ color: "var(--ink-dimmer)", marginLeft: 8 }}>収納 {g.bag.length}/{bagCap}</span></> : "回収できるものはなかった。"}
              </div>
              {g.drops.length > 0 && <div className="sd-grid">{g.drops.map((d) => <Cell key={d.id} item={d} onClick={() => take(d)} actionLabel="回収" hint={gearHint(d)} />)}</div>}
              {g.full && <div className="sd-note">収納に空きがありません。「装備」から不要な物を破棄するか、置いて進んでください。</div>}
              {rewardAdFailNote({ marginTop: 8 })}
              {/* 「先へ進む」系は画面下部の固定行動バー(nextAction)に常時出ているため、
                  ここに同じボタンを重ねて置かない(以前は同じラベル・同じ操作のボタンが
                  カード内とバーの2箇所に並んで出る実バグがあった)。「すべて回収」だけは
                  ここにしかない固有の操作なので残す。 */}
              {g.drops.length > 1 && (
                <div className="sd-rows" style={{ justifyContent: "center" }}>
                  <button className="sd-btn sm" onClick={takeAll}>すべて回収</button>
                </div>
              )}
              <QuickUseRow bag={g.bag} onUse={consumeItem} />
            </div>
          )}

          {/* 2026-11-10: 画面下部の固定行動バーに置いていたが、「カードから離れていて
              見づらい」という指摘を受け、各イベントカードの直下(このスクロール領域内)に
              移した。固定バー側は撤去済みなので重複はしない。 */}
          {nextAction && (
            <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
              <button className={`sd-btn ${nextAction.danger ? "" : "pri"}`}
                style={{ minWidth: 200, ...(nextAction.danger ? { color: "var(--danger)", borderColor: "var(--danger)" } : {}) }}
                onClick={nextAction.onClick}>
                {nextAction.label}
              </button>
            </div>
          )}
        </div>
          );
        })()}

        {/* 行動バー — クルーHP表示より上に配置 */}
        <div className="sd-acts">
          {g.phase === "battle" && (
            <>
              {/* サブ行: 通常時はクルー名+収納 / 照準時は対象選択プロンプト。
                  行動解決中(busy)で activeCrew が無い/操作不可の間も空行にせず
                  「行動中…」を出し続け、ボタン群ごと画面から消えないようにする
                  (消えたり出たりで画面がガタつくのを避けるため)。 */}
              <div className="sd-acts-sub">
                {g.allyAim ? (
                  <>
                    <span className="sd-prompt">
                      回復する相手を選択 — {skillT.name}
                    </span>
                    <button className="sd-btn sm" style={{ marginLeft: "auto" }}
                      onClick={() => setG((s) => ({ ...s, bagOpen: true }))}>
                      収納 {g.bag.length}/{bagCap}
                    </button>
                  </>
                ) : g.aiming ? (
                  <>
                    <span className="sd-prompt">
                      目標を選択 — {g.pendingSkill ? skillT.name : "攻撃"}
                    </span>
                    <button className="sd-btn sm" style={{ marginLeft: "auto" }}
                      onClick={() => setG((s) => ({ ...s, bagOpen: true }))}>
                      収納 {g.bag.length}/{bagCap}
                    </button>
                  </>
                ) : (
                  <>
                    <span className="sd-prompt">{activeCrew ? `▶ ${activeCrew.name}` : "行動中…"}</span>
                    <button className="sd-btn sm" style={{ marginLeft: "auto" }}
                      onClick={() => setG((s) => ({ ...s, bagOpen: true }))}>
                      収納 {g.bag.length}/{bagCap}
                    </button>
                  </>
                )}
              </div>
              {/* メイン行: 戦闘中は常にレンダリングしてレイアウトを固定する(busy 中も消さず、
                  押せないだけにする)。照準中(攻撃/技どちらか)でもボタンは押せる — 押すと
                  今の照準を破棄してもう一方にすり替わる。今どちらを狙っているかは枠の
                  ハイライトで示す。 */}
              <div className="sd-acts-main">
                <button className={`sd-btn sd-btn-lg ${g.aiming && !g.pendingSkill ? "aiming" : ""}`}
                  disabled={!canAct}
                  onClick={() => doAct(false)}>
                  攻 撃
                </button>
                <button className={`sd-btn amber sd-btn-lg ${(g.aiming && g.pendingSkill) || g.allyAim ? "aiming" : ""}`}
                  disabled={!canAct || (activeCrew?.cd || 0) > 0}
                  {...skillLp.props}
                  onClick={() => { if (!skillLp.fired.current) doAct(true); }}>
                  <span>{skillT ? skillT.name : "技"}</span>
                  <span className="sd-btn-lg-sub">
                    {activeCrew?.cd > 0 ? `残 ${activeCrew.cd} ターン` : "長押しで詳細"}
                  </span>
                </button>
              </div>
            </>
          )}
          {/* prep(ボス前の準備)は専用カードに「装備・収納を開く」「戦闘を開始する →」を
              持っているため、この汎用バーは出さない(以前は出しており、「戦闘を開始する」
              ボタンが画面に2つ重複して表示される実バグがあった)。 */}
          {g.phase !== "battle" && g.phase !== "lost" && g.phase !== "ending" && g.phase !== "prep" && (
            <div className="sd-acts-sub">
              {(g.relics || []).length > 0 && (
                <span style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)",
                  minWidth: 0, flex: "1 1 auto", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  遺物: {g.relics.map((r) => r.name).join(" · ")}
                </span>
              )}
              {/* 2026-11-22: レビュー「帰還ボタンが道具メニューを開かないと選べない」を受け、
                  収納画面の中だけでなく、ここからも直接帰還の確認を開けるようにした。 */}
              <button className="sd-btn sm" style={{ marginLeft: "auto", flexShrink: 0, whiteSpace: "nowrap", color: "var(--danger)", borderColor: "var(--danger)" }}
                onClick={() => setG((s) => ({ ...s, newGameReview: true }))}>
                母船へ帰還
              </button>
              {/* 戦闘中の「収納」ボタンと位置を揃えるため、常に右端固定にする */}
              <button className="sd-btn sm" style={{ flexShrink: 0, whiteSpace: "nowrap" }}
                onClick={() => setG((s) => ({ ...s, bagOpen: true }))}>
                装備・収納 {g.bag.length}/{bagCap}
              </button>
            </div>
          )}
        </div>

        {/* クルー編成(最大8人・縦4×横2グリッド) — ボタンの下に配置。
            戦闘中・交戦直前(prep)はHP確認に必要だが、道中イベント・戦利品受け取りなどの
            アイテム中心の画面では不要なので隠し、空いた分だけ .sd-field(スクロール領域)を
            広く使えるようにする(flex: 1 1 0 で自動的に伸びる)。 */}
        {(g.phase === "battle" || g.phase === "prep") && (
          <div className={`sd-crew ${g.allyAim ? "picking" : ""} ${g.crew.length >= 5 ? "dense" : ""}`} style={{ marginTop: 6 }}>
            {g.crew.map((c, i) => (
              <CrewRow key={c ? c.id : `slot${i}`} c={c}
                active={g.phase === "battle" && i === g.turnIdx && !g.busy}
                acted={g.phase === "battle" && i < g.turnIdx}
                pick={!!g.allyAim && !!c && c.hp < c.maxHp}
                onPick={() => c && pickAlly(c.id)}
                onInfo={() => c && setUnitInfo({ kind: "crew", id: c.id })} />
            ))}
          </div>
        )}

        {/* ログ(スクロール可能) */}
        <div className="sd-log" ref={logRef} role="button" onClick={() => setLogOpen(true)}>
          {(g.logs || []).map((l, i, arr) => (
            <div key={l.k} className={i === arr.length - 1 ? "cur" : ""}>{l.hi ? <b>{l.text}</b> : l.text}</div>
          ))}
        </div>
      </div>

      {/* ── 戦闘ログ全文(ログ欄をタップで開く) ── */}
      {logOpen && (
        <div className="sd-ov top" onClick={() => setLogOpen(false)}>
          <div className="sd-ov-inner">
            <div className="sd-sheet sd-sheet-scroll" style={{ maxWidth: 560, maxHeight: "80dvh", display: "flex", flexDirection: "column" }} onClick={(e) => e.stopPropagation()}>
              <div className="sd-sheet-head" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <h2>戦闘ログ</h2>
                <button className="sd-btn sm" aria-label="閉じる" onClick={() => setLogOpen(false)}><X size={14} /></button>
              </div>
              <div className="sd-log-full" style={{ overflowY: "auto", fontSize: 12.5, lineHeight: 1.9, minHeight: 0 }}>
                {(g.logs || []).map((l) => (
                  <div key={l.k} style={/^──/.test(l.text) || l.text === "【戦闘開始】" ? { color: "var(--cyan)", marginTop: 6 } : undefined}>
                    {l.hi ? <b>{l.text}</b> : l.text}
                  </div>
                ))}
              </div>
              <div className="sd-rows" style={{ justifyContent: "center", marginTop: 10 }}>
                <button className="sd-btn pri" onClick={() => setLogOpen(false)}>閉じる</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 帰還前の一覧確認(持ち帰る物を選べる) ── 潜航中の「潜航をやめて母船へ戻る」用。
          タイトルの「帰還する」は titleReturnReview 側の別インスタンス(タイトル画面の
          分岐内)を使う。内容・見た目は同じ NewGameReviewOverlay だが、キャンセル時に
          「何も起きずそのまま今の画面に留まる」という挙動を両方の入口で正しくするには
          g 自体を書き換えるタイミングを分ける必要があるため、あえて2箇所から呼んでいる。
          ここ(潜航中)はキャンセルすればその場のダイアログを閉じるだけで、潜航はそのまま
          続けられる。 */}
      {g.newGameReview && (
        <NewGameReviewOverlay g={g} meta={meta} storageN={storageN}
          onClose={() => setG((s) => ({ ...s, newGameReview: false }))}
          onConfirm={(carried, relicMaterialGain) => {
            setMeta((prev) => {
              const m2 = { ...prev, carried, forgeMaterial: (prev.forgeMaterial || 0) + relicMaterialGain };
              saveMeta(m2);
              return m2;
            });
            // 母船へ戻ってきた瞬間を、海域突破・エンディングと同格の一つの区切りとして
            // 明示的な画面で見せる(以前は無言でタイトルへ切り替わるだけだった)。
            setG((s) => ({ ...s, newGameReview: false, phase: "return", returnCarried: carried }));
          }} />
      )}

      {/* ── 収納・装備 ── */}
      {g.bagOpen && (
        <div className="sd-fs-root">
          {/* 紺色一色で寂しくならないよう、専用の背景画像があれば薄く敷く
              (src/assets/bg/equip.webp。無い間は今まで通り地色のまま)。 */}
          {staticBgUrl("equip") && <img className="sd-fs-bg" src={staticBgUrl("equip")} alt="" />}
          <div className="sd-fs-top">
            <h2>装 備 / 収 納</h2>
            <div className="sd-sub" style={{ margin: "7px 0 0" }}>
              {g.phase === "battle" ? "戦闘中は消耗品のみ使用できます(回復・魚雷はターンを消費)。"
                : "装備はクルーへ装着、遺物は隊全体に効果があります。"}
            </div>
          </div>
          <div className="sd-fs-body">
            {bagTab === "equip" && (<>
            <div className="sd-lab">クルーと装備</div>
            {(reorderMode || gearSwapMode) && (
              <div className="sd-sub" style={{ color: "var(--amber)", marginBottom: 6 }}>
                {reorderFirst
                  ? "入れ替える相手をもう1人選んでください。"
                  : `${reorderMode ? "並び替え" : "装備一式を交換し"}たいクルーを2人、順にタップするかドラッグしてください。`}
              </div>
            )}
            <div className="sd-grid">
              {g.crew.filter(Boolean).map((c) => {
                const r = rarityOf(c.rarity);
                const pct = (c.hp / c.maxHp) * 100;
                const swapModeActive = reorderMode || gearSwapMode;
                const picked = swapModeActive && reorderFirst === c.id;
                const isDragging = dragCrewId === c.id;
                const isDragOver = dragCrewId && dragCrewId !== c.id && dragOverCrewId === c.id;
                const doSwap = (idA, idB) => { if (reorderMode) swapCrewPositions(idA, idB); else swapCrewGear(idA, idB); };
                return (
                  <div key={c.id} data-crew-card data-crew-id={c.id} role={swapModeActive ? "button" : undefined}
                    onClick={!swapModeActive ? undefined : () => {
                      if (!reorderFirst) { setReorderFirst(c.id); return; }
                      if (reorderFirst === c.id) { setReorderFirst(null); return; }
                      doSwap(reorderFirst, c.id);
                      setReorderFirst(null);
                    }}
                    // ドラッグ&ドロップ: モード(並び替え/装備交換)を明示的に選んでいる時だけ有効。
                    // 何も選んでいない閲覧モードでは、誤操作で入れ替わらないようドラッグ自体を起動しない。
                    // 戦闘中は(装備の着脱そのものが禁止のため)ドラッグを起動しない。
                    // ポインタ捕捉(setPointerCapture)はここで行うが、見た目を変える setState は
                    // 実際に一定距離動くまで呼ばない(タップがドラッグ扱いされてclickが潰れるのを防ぐ)。
                    onPointerDown={(e) => {
                      if (g.phase === "battle" || !swapModeActive) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      dragStartRef.current = { id: c.id, x: e.clientX, y: e.clientY };
                    }}
                    onPointerMove={(e) => {
                      const start = dragStartRef.current;
                      if (!start || start.id !== c.id) return;
                      if (dragCrewId !== c.id) {
                        // まだドラッグ開始していない: 閾値を超えて初めてドラッグ扱いにする
                        // (閾値を超えたこの1回の move イベントでホバー先も確定させる。
                        // ここで return してしまうと、move が1回しか来ない操作では
                        // dragOverCrewId が自分自身のままになり、ドロップが成立しない)
                        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
                        setDragCrewId(c.id);
                      }
                      setDragPos({ x: e.clientX, y: e.clientY });
                      const el = document.elementFromPoint(e.clientX, e.clientY);
                      const cardEl = el && el.closest("[data-crew-card]");
                      setDragOverCrewId(cardEl ? cardEl.dataset.crewId : null);
                    }}
                    onPointerUp={() => {
                      const start = dragStartRef.current;
                      dragStartRef.current = null;
                      if (!start || start.id !== c.id) return;
                      if (dragCrewId !== c.id) return; // 閾値未満の単純タップ: onClick に委ねる
                      const targetId = dragOverCrewId;
                      setDragCrewId(null); setDragOverCrewId(null); setDragPos(null);
                      if (targetId && targetId !== c.id) { doSwap(c.id, targetId); setReorderFirst(null); }
                    }}
                    onPointerCancel={() => {
                      dragStartRef.current = null;
                      if (dragCrewId !== c.id) return;
                      setDragCrewId(null); setDragOverCrewId(null); setDragPos(null);
                    }}
                    style={{
                      border: `1px solid ${picked || isDragOver ? "var(--amber)" : "var(--line)"}`, padding: 10,
                      background: "rgba(6,14,24,.6)", borderRadius: 14,
                      boxShadow: picked || isDragOver ? "0 0 0 1px var(--amber), 0 0 14px rgba(255,210,127,.28)" : "none",
                      cursor: swapModeActive ? "pointer" : "default",
                      opacity: isDragging ? 0.4 : 1, touchAction: swapModeActive ? "none" : "auto",
                    }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                      <div className="sd-cr-icon">
                        <Icon assetId={c.asset} size={44} color={r.color} />
                        <span className="sd-rar sd-rar-overlay" style={{ background: r.color, color: "#04121a" }}>
                          {"★".repeat(rarityIdx(c.rarity) + 1)}
                        </span>
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="sd-nm" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.name}</div>
                        <div className={`sd-cr-bar ${pct < 30 ? "low" : ""}`} style={{ maxWidth: "none", marginTop: 4 }}><i style={{ width: `${pct}%` }} /></div>
                        <div className="sd-cr-hp" style={{ marginTop: 2, whiteSpace: "normal" }}>{crewStatLine(c, g)}</div>
                      </div>
                    </div>
                    {/* 2026-11-09: 装備/武器の表示を名前テキスト+ステータス内訳の縦並びから、
                        アイコン2つの横並び(キャラ本体アイコンと同程度の大きさ)へ変更。
                        ステータス内訳(旧StatDelta表示)は一覧が煩雑になるため削除し、
                        タップで開く詳細シート(gearTip)側のみに残した。
                        2026-11-09追記: アイコン右上の✕バッジ(18pxで押しにくい)は廃止し、
                        アイコンをタップして開く詳細シート側に大きめの「外す」ボタンを置く形に一本化した。 */}
                    <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
                      {["gear", "weapon"].map((field) => {
                        const item = c[field];
                        const label = field === "weapon" ? "武器" : "装備";
                        const ir = item ? rarityOf(item.rarity) : null;
                        return item ? (
                          <button key={field} aria-label={`${label}: ${item.name}`} style={{
                            width: 44, height: 44, borderRadius: 10, padding: 2, flexShrink: 0,
                            border: "1px solid var(--line)", background: `${ir.color}28`,
                            display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                          }} onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => { e.stopPropagation(); setGearTip({ item, crewId: c.id, field, label }); }}>
                            <Icon assetId={item.asset} size={36} color={ir.color} />
                          </button>
                        ) : (
                          // 2026-11-11: 「キャラの空欄タップしたら装備できるように」という要望を
                          // 受け、未装着のダッシュ枠もタップ可能にし、候補一覧(gearTargetPick)を開く。
                          <button key={field} aria-label={`${label}なし(タップで装着)`} style={{
                            width: 44, height: 44, borderRadius: 10, flexShrink: 0,
                            border: "1px dashed var(--line)", opacity: 0.5, cursor: "pointer", background: "none",
                          }} onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => { e.stopPropagation(); setG((s) => ({ ...s, gearTargetPick: { crewId: c.id, field } })); }} />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* ドラッグ中のゴースト表示。指(ポインタ)に追従させ、今つまんでいるのが
                誰かを分かりやすくする。ドロップ先の判定はポインタ座標で行うため、
                pointer-events: none にして下の要素へのヒットテストを妨げないようにする。 */}
            {dragCrewId && dragPos && (() => {
              const dc = g.crew.find((x) => x && x.id === dragCrewId);
              if (!dc) return null;
              const dr = rarityOf(dc.rarity);
              return (
                <div style={{
                  position: "fixed", left: dragPos.x, top: dragPos.y, transform: "translate(-50%, -50%)",
                  zIndex: 90, pointerEvents: "none", display: "flex", alignItems: "center", gap: 6,
                  padding: "6px 10px", borderRadius: 12, border: "1px solid var(--cyan)",
                  background: "rgba(6,14,24,.92)", boxShadow: "0 6px 20px rgba(0,0,0,.5), 0 0 14px rgba(79,214,232,.35)",
                }}>
                  <Icon assetId={dc.asset} size={26} color={dr.color} />
                  <span style={{ fontSize: 11, fontWeight: 700, whiteSpace: "nowrap" }}>
                    {reorderMode ? dc.name : (dc.gear || dc.weapon ? [dc.gear?.name, dc.weapon?.name].filter(Boolean).join(" / ") : "装備なし")}
                  </span>
                </div>
              );
            })()}

            {/* 2026-11-09: 「戦闘画面で遺物の記載はしなくていい」という要望を受け、戦闘中は
                装備・収納画面でもこの遺物一覧を表示しないようにした(遺物は戦闘外でしか
                着脱できないため、戦闘中に見せても確認のしようがなく意味が薄い)。 */}
            {g.phase !== "battle" && (g.relics || []).length > 0 && (<>
              <div className="sd-lab">遺物 ({g.relics.length}/{relicN})</div>
              <div className="sd-sub" style={{ margin: "2px 0 8px" }}>長押しで効果を表示 ・ タップで外す</div>
              <div className="sd-forge-fuel-grid">
                {g.relics.map((r) => (
                  <RelicIconTile key={r.id} relic={r}
                    onLongPress={(rr) => setSkillTip({ name: rr.name, desc: rr.desc, tag: "遺物" })}
                    onUnequip={(rr) => setG((s) => {
                      // 連打で二重に外すイベントが走っても、まだ装着中の時だけ実行する
                      if (!(s.relics || []).some((x) => x.id === rr.id)) return s;
                      if (s.bag.length >= bagCap) return pushLog(s, "収納がいっぱいで、遺物を外せません。「装備」から不要な物を破棄してください。");
                      return refreshHp(pushLog({
                        ...s,
                        relics: s.relics.filter((x) => x.id !== rr.id),
                        bag: [...s.bag, rr],
                      }, `遺物「${rr.name}」を外した。収納から別の遺物を装着できます。`));
                    })} />
                ))}
              </div>
            </>)}
            </>)}

            {bagTab === "items" && (<>
            <div className="sd-sub" style={{ margin: "4px 0 10px", fontSize: 12 }}>
              レア以上・回復品の自動ロックは「設定」画面でまとめて切り替えられます。
              ロックされた物は、個別に「ロック」ボタンをもう一度押せばその1点だけ解除できます。
            </div>
            {/* 並び順(種類順/入手順)の切り替えは、画面下の固定フッターの2段目へ移した */}
            <div className="sd-lab">
              <span>収納 ({g.bag.length}/{bagCap})</span>
            </div>
            {g.bag.length === 0 && <div className="sd-sub">収納は空です。</div>}

            {/* 消耗品カテゴリ(回復系・バフ/支援系・攻撃系で分けて表示) */}
            {g.bag.some((x) => x.kind === "item") && (() => {
              const groupOf = (it) => {
                const k = CONSUMABLES[it.itemId]?.kind;
                if (k === "heal" || k === "healAll") return "回復";
                if (k === "cd" || k === "guard") return "バフ・支援";
                if (k === "bomb") return "攻撃";
                return "その他";
              };
              const items = viewBag.filter((it) => it.kind === "item");
              return ["回復", "バフ・支援", "攻撃", "その他"].map((gname) => {
                const list = items.filter((it) => groupOf(it) === gname);
                if (list.length === 0) return null;
                return (
                  <div key={gname}>
                    <div style={{ fontFamily: "var(--mono)", fontSize: "11.5px", color: "var(--ink-dimmer)", margin: "6px 0 4px", letterSpacing: ".1em" }}>▸ 消耗品 ・ {gname}</div>
                    <div className="sd-grid">
                      {/* 同じ itemId はまとめて1枚のカードに(名前 ×N)。表示順を保つため
                          最初に出てきた itemId の順でグループ化する。 */}
                      {(() => {
                        const stacks = [];
                        const seen = new Set();
                        for (const it of list) {
                          if (seen.has(it.itemId)) continue;
                          seen.add(it.itemId);
                          stacks.push(list.filter((x) => x.itemId === it.itemId));
                        }
                        return stacks.map((grp) => {
                          const it = grp[0];
                          const unlocked = grp.filter((x) => !x.locked);
                          return (
                            <div key={it.itemId} style={{ position: "relative" }}>
                              <Cell item={grp.length > 1 ? { ...it, name: `${it.name} ×${grp.length}` } : it}
                                actionLabel={g.phase === "battle" ? "使用(ターン消費)" : "使用"}
                                onClick={() => consumeItem(unlocked[0] || it)}
                                sub={CONSUMABLES[it.itemId]?.kind === "bomb" ? `固定ダメージ ${bombPower(g.depth, livingCrewCount(g.crew))}(敵全体)`
                                  : it.starter ? "潜航開始時の支給品(持ち帰り不可)" : undefined} />
                              <DiscardRowGroup items={grp} />
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>
                );
              });
            })()}

            {/* 装備カテゴリ(耐圧服・増幅器)/ 武器カテゴリ(攻撃力特化の別枠)。
                同じ kind:"gear" でも slot:"weapon" だけは独立した枠(c.weapon)に装着されるため、
                収納内でも見分けやすいよう分けて表示する。 */}
            {g.bag.some((x) => x.kind === "gear" && x.slot !== "weapon") && g.phase !== "battle" && (
              <>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", margin: "8px 0 4px", letterSpacing: ".1em" }}>▸ 装備</div>
                <div className="sd-grid">
                  {viewBag.filter((it) => it.kind === "gear" && it.slot !== "weapon").map((it) => (
                    <div key={it.id} style={{ position: "relative" }}>
                      <Cell item={it} hint={gearHint(it)} actionLabel="誰に装着するか選ぶ"
                        onClick={() => setG((s) => ({ ...s, equipPick: it.id }))} />
                      <DiscardRow it={it} />
                    </div>
                  ))}
                </div>
              </>
            )}

            {g.bag.some((x) => x.kind === "gear" && x.slot === "weapon") && g.phase !== "battle" && (
              <>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", margin: "8px 0 4px", letterSpacing: ".1em" }}>▸ 武器(攻撃力特化・装備とは別枠)</div>
                <div className="sd-grid">
                  {viewBag.filter((it) => it.kind === "gear" && it.slot === "weapon").map((it) => (
                    <div key={it.id} style={{ position: "relative" }}>
                      <Cell item={it} hint={gearHint(it)} actionLabel="誰に装着するか選ぶ"
                        onClick={() => setG((s) => ({ ...s, equipPick: it.id }))} />
                      <DiscardRow it={it} />
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* 遺物カテゴリ */}
            {g.bag.some((x) => x.kind === "relic") && g.phase !== "battle" && (
              <>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", margin: "8px 0 4px", letterSpacing: ".1em" }}>▸ 遺物</div>
                <div className="sd-grid">
                  {viewBag.filter((it) => it.kind === "relic").map((it) => (
                    <div key={it.id} style={{ position: "relative" }}>
                      <Cell item={it} actionLabel={`装着する (${(g.relics||[]).length}/${relicN})`}
                        onClick={() => setG((s) => {
                          // 連打で二重に装着イベントが走っても、遺物が「まだ収納にある」時だけ実行する
                          if (!s.bag.some((x) => x.id === it.id)) return s;
                          // 2026-11-22: 枠が埋まっている時は「遺物の枠が埋まっています」と出すだけで、
                          // 装着中の遺物を外す操作を知らないと付け替えられなかった(レビュー「遺物が
                          // 変更できない」)。どれと入れ替えるかを選ぶ画面を出す。
                          if ((s.relics || []).length >= relicN) return { ...s, relicSwap: { id: it.id, from: "bag" } };
                          return refreshHp({ ...s, relics: [...(s.relics || []), it], bag: s.bag.filter((x) => x.id !== it.id) });
                        })} />
                      <DiscardRow it={it} />
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* 戦闘中の装備(表示のみ)。2026-11-09: 「戦闘画面で遺物の記載はしなくていい」
                という要望を受け、遺物(kind:"relic")はここから除外した(装備のみ表示)。 */}
            {g.phase === "battle" && g.bag.some((x) => x.kind === "gear") && (
              <>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", margin: "8px 0 4px", letterSpacing: ".1em" }}>▸ 装備(戦闘中は使用不可)</div>
                <div className="sd-grid">
                  {g.bag.filter((it) => it.kind === "gear").map((it) => <Cell key={it.id} item={it} onClick={() => {}} />)}
                </div>
              </>
            )}
            </>)}

            {/* 「潜航をやめて母船へ戻る」はどちらのタブからでも押せるよう、タブの外に置く。 */}
            <div className="sd-hr" />
            <div className="sd-rows">
              {/* タイトルの「帰還する」と全く同じ確認画面(newGameReview)を再利用する。
                  以前はここだけ完全に何も持ち帰れない特別扱いだったが、死亡時の持ち帰り
                  選択画面と同じ「持ち帰れる範囲は自動で次回に引き継ぐ」扱いに統一した
                  (自主的に撤退しただけなのに死亡より不利、という不整合の解消)。 */}
              <button className="sd-btn sm" style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
                onClick={() => setG((s) => ({ ...s, bagOpen: false, newGameReview: true }))}>
                潜航をやめて母船へ戻る
              </button>
            </div>
          </div>
          {/* 2026-11-11: 「装備/中身の選択は画面下で操作可能に」「並び替えとかも画面下に
              配置して」という要望を受け、タブ切り替え・モード切り替えボタンを画面上部から
              この固定フッターへ集約した(戻るボタンと同じ、親指が届く位置)。
              2026-11-12: 「装備, 中身, 交換, 並び替えは1つの横並びに配置して。大きさも
              揃えてほしい」という要望を受け、2段に分かれていた4つを1段のflex行にまとめ、
              flex:1で幅を揃えた(装備交換→交換に短縮し、長さの差を抑えた)。
              さらに「中身」だけ件数表記({N}/{M})が付いて折り返されると、他の3つと
              行数が変わって高さが揃わなくなる(nowrap+省略にすると逆に「中身 1...」の
              ように読めなくなる)ため、件数は本文から外し、既存の.ff-badgeと同じ小さな
              バッジとしてボタンの隅に重ねる形にした(ラベル自体は他の3つと同じく短い
              1行で揃う)。 */}
          <div className="sd-fs-actions" style={{ gridTemplateColumns: "1fr", display: "flex", flexDirection: "column", gap: 8 }}>
            {/* 2026-11-22: 「装備」タブの時だけ交換・並び替えが同じ行に加わり、タブを切り替えるたびに
                ボタンの数・幅・位置が変わって使いづらかった(指摘)。1段目はタブ(装備/中身)だけ、
                2段目はそのタブの操作(装備=交換/並び替え、中身=種類順/入手順)を常に2つ同じ位置に置く。
                戦闘中の装備タブは操作できないので、2つとも無効にしたまま位置だけ保つ。 */}
            <div style={{ display: "flex", gap: 6 }}>
              <button className={`sd-btn sm ${bagTab === "equip" ? "pri" : ""}`} style={{ flex: 1, whiteSpace: "nowrap" }} onClick={() => setBagTab("equip")}>装備</button>
              <button className={`sd-btn sm ${bagTab === "items" ? "pri" : ""}`} style={{ flex: 1, position: "relative", whiteSpace: "nowrap" }} onClick={() => setBagTab("items")}>
                中身
                <span className="ff-badge" style={{ position: "absolute", right: 2, bottom: 2 }}>{g.bag.length}/{bagCap}</span>
              </button>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {bagTab === "equip" ? (<>
                <button className={`sd-btn sm ${gearSwapMode ? "on" : ""}`} style={{ flex: 1, whiteSpace: "nowrap" }}
                  aria-label="装備交換モード" disabled={g.phase === "battle"}
                  onClick={() => { setInteractionMode((m) => m === "gearSwap" ? null : "gearSwap"); setReorderFirst(null); }}>
                  <Repeat size={13} style={{ marginRight: 4, verticalAlign: -2 }} />交換
                </button>
                <button className={`sd-btn sm ${reorderMode ? "on" : ""}`} style={{ flex: 1, whiteSpace: "nowrap" }}
                  aria-label="並び替えモード" disabled={g.phase === "battle"}
                  onClick={() => { setInteractionMode((m) => m === "reorder" ? null : "reorder"); setReorderFirst(null); }}>
                  <ArrowLeftRight size={13} style={{ marginRight: 4, verticalAlign: -2 }} />並び替え
                </button>
              </>) : (<>
                <button className={`sd-btn sm ${bagSort === "type" ? "pri" : ""}`} style={{ flex: 1, whiteSpace: "nowrap" }} onClick={() => setBagSort("type")}>種類順</button>
                <button className={`sd-btn sm ${bagSort === "acq" ? "pri" : ""}`} style={{ flex: 1, whiteSpace: "nowrap" }} onClick={() => setBagSort("acq")}>入手順</button>
              </>)}
            </div>
            <button className="sd-btn fs-back" style={{ gridColumn: "auto", justifySelf: "center" }}
              onClick={() => setG((s) => ({ ...s, bagOpen: false }))}>戻る</button>
          </div>
        </div>
      )}

      {/* ── 回復キットを誰に使うか ── */}
      {g.healPick && (() => {
        const item = g.bag.find((x) => x.id === g.healPick.id);
        if (!item) return null;
        const cc = CONSUMABLES[item.itemId];
        return (
          <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, healPick: null }))}>
            <div className="sd-ov-inner">
              <div className="sd-sheet" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
                <h2>誰に使う?</h2>
                <div className="sd-sub">「{cc.label}」(HP {Math.round(cc.power * 100)}% 回復)を使うクルーを選んでください。(HP満タンの相手は選べません)</div>
                <div className="sd-grid">
                  {g.crew.filter((c) => c && c.hp < c.maxHp).map((c) => {
                    const pct = Math.round((c.hp / c.maxHp) * 100);
                    return (
                      <div key={c.id} style={{ border: "1px solid var(--line)", padding: 10, background: "rgba(6,14,24,.6)", borderRadius: 14 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                          <div style={{ display: "flex", flexShrink: 0 }}>
                            <Icon assetId={c.asset} size={38} color={rarityOf(c.rarity).color} />
                          </div>
                          <div>
                            <div className="sd-nm">{c.name}</div>
                            <div className="sd-mt">{CREW_TYPES[c.type].label}</div>
                          </div>
                        </div>
                        <div className="sd-mt" style={{ color: c.down ? "var(--danger)" : pct < 40 ? "var(--amber)" : "var(--ink-dim)", marginBottom: 6 }}>
                          {c.down ? "戦闘不能" : `HP ${c.hp}/${c.maxHp} (${pct}%)`}
                        </div>
                        <button className="sd-btn sm" style={{ width: "100%" }}
                          onClick={() => applyHealItem(item, c.id)}>
                          このクルーに使う
                        </button>
                      </div>
                    );
                  })}
                  {g.crew.every((c) => !c || c.hp >= c.maxHp) && (
                    <div className="sd-sub" style={{ color: "var(--ink-dimmer)" }}>全員HPが満タンです。</div>
                  )}
                </div>
                <div className="sd-rows">
                  <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, healPick: null }))}>やめる</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── 装備を誰に装着するか ──
          2026-11-11: 大きな詳細カード(HPバー+現在装備名+ステータス内訳+専用ボタン)から、
          タップ即装着のアイコンタイルに変更した。安全確認(HP不足での装着拒否)は
          equipGearTo内部で引き続き行われるため、タップするだけで良い。 */}
      {g.equipPick && (() => {
        const gear = g.bag.find((x) => x.id === g.equipPick);
        if (!gear) return null;
        // suit/module は c.gear(1枠を共有)、weapon は c.weapon(独立した2つめの枠)に入る。
        const field = GEAR_SLOT_FIELD[gear.slot] || "gear";
        return (
          <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, equipPick: null }))}>
            <div className="sd-ov-inner">
              <div className="sd-sheet" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
                <h2>誰に装着する?</h2>
                <div className="sd-sub">「{gear.name}」を装着するクルーをタップしてください。装備中の相手をタップすると入れ替えます。</div>
                <div className="sd-equip-grid">
                  {g.crew.filter(Boolean).map((c) => {
                    const r = rarityOf(c.rarity);
                    const pct = (c.hp / c.maxHp) * 100;
                    const current = c[field];
                    const delta = gearDeltaParts(gear, current);
                    const ko = wouldKnockOut(c, g, field, gear);
                    return (
                      <button key={c.id} className="sd-equip-tile"
                        onClick={() => setG((s) => equipGearTo(s, gear.id, c.id, field))}>
                        <Icon assetId={c.asset} size={34} color={r.color} />
                        <div className="eq-nm">{c.name}</div>
                        <div className={`eq-bar ${pct < 30 ? "low" : ""}`}><i style={{ width: `${pct}%` }} /></div>
                        <div className="eq-cur">{current ? current.name : "未装備"}</div>
                        <div className="eq-delta"><StatDelta parts={delta} /></div>
                        {ko && <div className="eq-delta" style={{ color: "var(--danger)" }}>傷が深く装着不可(回復が必要)</div>}
                      </button>
                    );
                  })}
                </div>
                <div className="sd-rows">
                  <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, equipPick: null }))}>やめる</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── クルーの空欄(未装備)から、どれを装着するか ──
          2026-11-11: 「キャラの空欄タップしたら装備できるように」という要望に対応。
          収納にある、その枠(装備/武器)に合う候補だけをアイコンタイルで並べる。 */}
      {g.gearTargetPick && (() => {
        const { crewId, field } = g.gearTargetPick;
        const tgt = g.crew.find((x) => x && x.id === crewId);
        if (!tgt) return null;
        const label = field === "weapon" ? "武器" : "装備";
        const current = tgt[field];
        const candidates = g.bag.filter((x) => x.kind === "gear" && (GEAR_SLOT_FIELD[x.slot] || "gear") === field);
        return (
          <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, gearTargetPick: null }))}>
            <div className="sd-ov-inner">
              <div className="sd-sheet" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
                <h2>どれを装着する?</h2>
                <div className="sd-sub">{tgt.name}に装着する{label}をタップしてください。現在: {current ? current.name : "未装備"}</div>
                {candidates.length === 0 ? (
                  <div className="sd-sub" style={{ color: "var(--ink-dimmer)", padding: "6px 0 14px" }}>
                    収納に{label}がありません。潜航で見つけて船まで持ち帰ってください。
                  </div>
                ) : (
                  <div className="sd-equip-grid">
                    {candidates.map((it) => {
                      const r = rarityOf(it.rarity);
                      const delta = gearDeltaParts(it, current);
                      return (
                        <button key={it.id} className="sd-equip-tile"
                          onClick={() => setG((s) => equipGearTo(s, it.id, crewId, field))}>
                          <Icon assetId={it.asset} size={34} color={r.color} />
                          <div className="eq-nm">{it.name}</div>
                          <div className="eq-delta"><StatDelta parts={delta} /></div>
                        </button>
                      );
                    })}
                  </div>
                )}
                <div className="sd-rows">
                  <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, gearTargetPick: null }))}>やめる</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── 交代選択(隊が満員のとき) ── */}
      {g.swapFor && (() => {
        const close = () => setG((s) => ({ ...s, swapFor: null, swapSlot: null }));
        const out = g.swapSlot != null ? g.crew[g.swapSlot] : null;
        const items = out ? [out.gear, out.weapon].filter(Boolean).map((x) => x.name) : [];
        return (
        <div className="sd-ov top" onClick={close}>
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
            {out ? (<>
              <h2>本当に交代しますか?</h2>
              <div className="sd-sub" style={{ margin: "8px 0 12px" }}>
                <b style={{ color: "var(--ink)" }}>{out.name}</b> と別れて、<b style={{ color: "var(--ink)" }}>{g.swapFor.name}</b> を隊に加えます。
                {items.length > 0 && <><br />装備({items.join("・")})は {g.swapFor.name} が引き継ぎます。</>}
              </div>
              <div className="sd-rows">
                <button className="sd-btn sm" style={{ marginRight: "auto" }} onClick={() => setG((s) => ({ ...s, swapSlot: null }))}>選び直す</button>
                <button className="sd-btn pri" onClick={() => { const t = g.swapFor, i = g.swapSlot; close(); swapRecruit(t, i); }}>交代する</button>
              </div>
            </>) : (<>
              <h2>誰と交代する?</h2>
              <div className="sd-sub">{g.swapFor.name} を隊に加えます。外したクルーはここで別れることになります。装備は {g.swapFor.name} が引き継ぎます。</div>
              <div className="sd-grid">
                {g.crew.map((c, i) => c && (
                  <Cell key={c.id} item={c} actionLabel="この人と交代"
                    onClick={() => setG((s) => ({ ...s, swapSlot: i }))} />
                ))}
              </div>
              <div className="sd-rows">
                <button className="sd-btn sm" onClick={close}>やめる</button>
              </div>
            </>)}
          </div>
          </div>
        </div>
        );
      })()}

      {/* ── 遺物の入れ替え(2026-11-22) ── 遺物枠が埋まっている時に、収納の遺物/残骸の3択から
          選んだ遺物を、装着中のどれと入れ替えるかを選ぶ。 */}
      {g.relicSwap && (() => {
        const sw = g.relicSwap;
        const src = sw.from === "bag" ? g.bag.find((x) => x.id === sw.id) : sw.relic;
        if (!src) return null;
        const close = () => setG((s) => ({ ...s, relicSwap: null }));
        const bagFull = g.bag.length >= bagCap;
        return (
          <div className="sd-ov top" onClick={close}>
            <div className="sd-ov-inner">
              <div className="sd-sheet" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
                <h2>どの遺物と入れ替える?</h2>
                <div className="sd-sub" style={{ margin: "6px 0 10px" }}>
                  遺物の枠({(g.relics || []).length}/{relicN})が埋まっています。
                  「<b style={{ color: "var(--ink)" }}>{src.name}</b>」({src.desc})と入れ替える遺物を選んでください。
                  {sw.from === "choice" && bagFull
                    ? "ただし収納が満杯のため、外した遺物を入れる場所がありません。「やめる」を押し、収納を整理してから選び直してください。"
                    : "外した遺物は収納に入ります。"}
                </div>
                <div className="sd-grid">
                  {(g.relics || []).map((r) => (
                    <Cell key={r.id} item={r}
                      actionLabel={sw.from === "choice" && bagFull ? "収納が満杯です" : "これと入れ替える"}
                      onClick={sw.from === "choice" && bagFull ? undefined : () => swapRelic(r.id)} />
                  ))}
                </div>
                <div className="sd-rows">
                  <button className="sd-btn sm" style={{ marginRight: "auto" }} onClick={close}>やめる</button>
                  {sw.from === "choice" && !bagFull && (
                    <button className="sd-btn sm" onClick={() => { setG((s) => ({ ...s, relicSwap: null })); pickRelicChoice(sw.relic, { toBag: true }); }}>
                      装着せず収納へ入れる
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── 進行前の確認 ── */}
      {g.confirm === "drops" && g.drops.length > 0 && (
        <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, confirm: null }))}>
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ maxWidth: 580 }} onClick={(e) => e.stopPropagation()}>
            <h2>未 回 収 あ り</h2>
            <div className="sd-sub">
              まだ回収していない物資が <b style={{ color: "var(--amber)" }}>{g.drops.length} 点</b> あります。
              ここを離れると戻れません。<span style={{ color: "var(--ink-dimmer)" }}>(収納 {g.bag.length}/{bagCap})</span>
            </div>
            <div className="sd-grid">{g.drops.map((d) => <Cell key={d.id} item={d} onClick={() => take(d)} actionLabel="回収" hint={gearHint(d)} />)}</div>
            {g.full && <div className="sd-note">収納が満杯です。戻って整理するか、置いていってください。</div>}
            <div className="sd-rows">
              <button className="sd-btn sm" style={{ marginRight: "auto" }} onClick={() => setG((s) => ({ ...s, confirm: null }))}>← 戻る</button>
              <button className="sd-btn sm" onClick={takeAllGo}>すべて回収して進む</button>
              <button className="sd-btn pri" onClick={leaveNow}>置いて降下する ↓</button>
            </div>
          </div>
          </div>
        </div>
      )}
      {g.confirm === "event" && (
        <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, confirm: null }))}>
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2>{g.phase === "wreck" ? "残骸が未調査です" : "補給していません"}</h2>
            <div className="sd-sub">
              {g.phase === "wreck"
                ? "調べずに進むと、中の装備や遺物は失われます。残骸は高レアが出やすい地点です。"
                : "ここを逃すと、隊のHPと戦闘不能者を戻す機会を失います。"}
            </div>
            <div className="sd-rows">
              <button className="sd-btn pri" style={{ marginRight: "auto" }} onClick={() => setG((s) => ({ ...s, confirm: null }))}>
                ← 戻って{g.phase === "wreck" ? "調べる" : "休む"}
              </button>
              <button className="sd-btn sm" onClick={leaveNow}>このまま降下 ↓</button>
            </div>
          </div>
          </div>
        </div>
      )}
      {g.confirm === "signal" && (
        <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, confirm: null }))}>
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2>生存者を残していきます</h2>
            <div className="sd-sub">まだ誰も勧誘していません。ここで拾わなかった人物とは二度と会えません。</div>
            <div className="sd-rows">
              <button className="sd-btn pri" style={{ marginRight: "auto" }} onClick={() => setG((s) => ({ ...s, confirm: null }))}>← 戻って選ぶ</button>
              <button className="sd-btn sm" onClick={leaveNow}>見捨てて降下 ↓</button>
            </div>
          </div>
          </div>
        </div>
      )}
      {g.confirm === "relic" && (
        <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, confirm: null }))}>
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
            <h2>遺物を選ばずに進みます</h2>
            <div className="sd-sub">まだ遺物を選んでいません。ここで選ばなかった候補とは二度と出会えません。</div>
            <div className="sd-rows">
              <button className="sd-btn pri" style={{ marginRight: "auto" }} onClick={() => setG((s) => ({ ...s, confirm: null }))}>← 戻って選ぶ</button>
              <button className="sd-btn sm" onClick={leaveNow}>選ばずに降下 ↓</button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* 「潜航をやめて母船へ戻る」は下の newGameReview(元は「新しく始める」専用)を共用する。
          以前はここに専用の確認ダイアログがあり、持ち帰り設定を一切無視して完全に何も
          持ち帰れなかったが、死亡・タイトルからの新規開始と挙動を揃えるため統合した。 */}

      {/* ── 残響片(スキルツリー通貨)/異層コア(継承枠+1)が出た時だけ出す「物資追加」
          広告ポップアップ(バツを押すまで出続ける) ──
          2026-11-08: 以前は☆☆☆以上の物資(装備等も含む)が1つでもあれば出ていたが、
          視聴タイミング(表示頻度)を未調整のまま毎戦闘後のように出てしまう恐れがあるため、
          残響片そのものが出た時(=ボス撃破時のみ、rollDropsのe.boss分岐参照)に限定した。
          2026-11-12: 「異層コアを手に入れたら広告表示の案内をかけて」という要望を受け、
          異常個体を捕獲した時に出る異層コア(=rollDropsのe.anomaly分岐)でも同じ案内を
          出すようにした(仕組みは残響片の時と完全に同じ「double」コンテキストを共用する)。 */}
      {g.phase === "spoils" && !g.doubleClaimed && !g.doubleAdDismissed
        && rewardAdUsesLeft(meta, "double") > 0
        && g.drops.some((d) => d.kind === "item" && (CONSUMABLES[d.itemId]?.kind === "shards" || d.itemId === "core")) && (
        <div className="sd-ov top">
          <div className="sd-ov-inner">
            <div className="sd-sheet" style={{ maxWidth: 420 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <h2>{g.drops.some((d) => d.itemId === "core") ? "異層コアと記憶結晶を検出" : "残響片を検出"}</h2>
                <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, doubleAdDismissed: true }))}><X size={13} /></button>
              </div>
              <div className="sd-sub" style={{ margin: "8px 0 12px" }}>
                {g.drops.some((d) => d.itemId === "core")
                  ? ((meta.carrySlots || 1) < CARRY_SLOT_MAX
                    ? "持出枠を永続的に増やす異層コアを検出しました。"
                    : `異層コアを検出しました(持出枠は上限のため、拾うと強化素材+${CORE_OVERFLOW_MATERIAL}に変わります)。`)
                  : "スキルツリーの通貨・残響片を検出しました。"}
                広告を見ると、残響片(記憶結晶)を含む物資がもう1セット追加されます(本日あと{rewardAdUsesLeft(meta, "double")}回)。
              </div>
              {rewardAdFailNote({ marginBottom: 10 })}
              <button className="sd-btn amber sd-btn-lg" style={{ width: "100%" }}
                disabled={!!g.rewardAdPending}
                onClick={() => requestRewardAd("double")}>
                <PlayCircle size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                {g.rewardAdPending === "double" ? "広告を読み込み中…" : "広告を見て物資を追加"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 高レアアイテムを手放す前の確認(スクラップ/破棄 共通) ── */}
      {g.dangerConfirm && (() => {
        const it = g.bag.find((x) => x.id === g.dangerConfirm.itemId);
        if (!it) { setG((s) => ({ ...s, dangerConfirm: null })); return null; }
        const r = rarityOf(it.rarity);
        const isScrap = g.dangerConfirm.kind === "scrap";
        const isOffer = g.dangerConfirm.kind === "offer";
        return (
          <div className="sd-ov top" onClick={() => setG((s) => ({ ...s, dangerConfirm: null }))}>
            <div className="sd-ov-inner">
              <div className="sd-sheet" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
                <h2>{isScrap ? "スクラップしますか?" : isOffer ? "本当に捧げますか?" : "本当に破棄しますか?"}</h2>
                <div className="sd-sub" style={{ margin: "8px 0 12px" }}>
                  <span className="sd-rar" style={{ background: r.color, color: "#04121a", marginRight: 6 }}>
                    {"★".repeat(rarityIdx(it.rarity) + 1)}
                  </span>
                  <b style={{ color: "var(--ink)" }}>{it.name}</b> は{isForged(it) ? `鍛冶で強化した装備(鍛冶Lv ${it.forgeLv || 0})` : "高レア品"}です。
                  {isScrap ? "分解すると元には戻せません。" : isOffer ? "捧げると失われます。" : "破棄すると二度と手に入りません。"}
                </div>
                <div className="sd-rows">
                  <button className="sd-btn sm" style={{ marginRight: "auto" }} onClick={() => setG((s) => ({ ...s, dangerConfirm: null }))}>やめる</button>
                  <button className="sd-btn pri" style={{ background: "var(--danger)", borderColor: "var(--danger)" }}
                    onClick={() => {
                      setG((s) => ({ ...s, dangerConfirm: null }));
                      if (isScrap) scrapItem(it);
                      else if (isOffer) gateOffer(it);
                      else setG((s) => {
                        // ダイアログを開いてから閉じるまでの間にロック状態が変わっている可能性を考慮し、
                        // 実行直前にもう一度 s.bag から再確認してから破棄する。
                        const live = s.bag.find((x) => x.id === it.id);
                        if (!live || live.locked) return s;
                        return { ...s, bag: s.bag.filter((x) => x.id !== live.id) };
                      });
                    }}>{isScrap ? "スクラップする" : isOffer ? "捧げる" : "破棄する"}</button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ── 敵・味方の詳細(タップ) ──
          2026-12 ユーザー要望: 人数が多いと1画面に全情報を並べきれないため、カードには最小限だけを
          出し、タップで詳細(HP・攻撃力・バフの効果量と残りターン・状態異常・弱点/耐性・技)を見せる。 */}
      {unitInfo && (() => {
        const close = () => setUnitInfo(null);
        if (unitInfo.kind === "crew") {
          const c = g.crew.find((x) => x && x.id === unitInfo.id);
          if (!c) return null;
          const t = CREW_TYPES[c.type];
          const rows = [
            ["職種", `${t.label}(${t.role})`],
            ["攻撃属性", t.dmg],
            ["HP", `${c.hp} / ${c.maxHp}${c.down ? "(行動不能)" : ""}`],
            ["攻撃力", `${crewAtk(c, g)}${c.buffAtk > 0 ? "(バフ込み)" : ""}`],
            ["防御", `${crewDef(c)}`],
            ["攻撃力バフ", c.buffAtk > 0 ? `+${Math.round(c.buffAtk * 100)}%・残り${c.buffT || 0}ターン` : "なし"],
            ...((c.guard > 0 || g.guardTurns > 0) ? [["被ダメージ軽減(耐圧殻)", `-35%・残り${Math.max(c.guard || 0, g.guardTurns || 0)}ターン`]] : []),
            ...(g.coolTurns > 0 ? [["被ダメージ軽減(冷却剤)", `-40%・残り${g.coolTurns}ターン`]] : []),
            ...(c.burning > 0 ? [["燃焼", `残り${c.burning}ターン`]] : []),
            ...(c.poisoned > 0 ? [["毒", `残り${c.poisoned}ターン`]] : []),
            ["技", c.down ? "—" : c.cd > 0 ? `あと${c.cd}ターンで使用可` : "使用可"],
          ];
          return (
            <div className="sd-tip" onClick={close}>
              <div className="sd-tip-body" onClick={(e) => e.stopPropagation()}>
                <div className="sd-tip-name" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <Icon assetId={c.asset} size={40} color={rarityOf(c.rarity).color} />{c.name}
                </div>
                {rows.map(([k, v]) => <div key={k} className="sd-uinfo-row"><span>{k}</span><span>{v}</span></div>)}
                <div className="sd-tip-name" style={{ marginTop: 12 }}>{t.skill.name}</div>
                <div className="sd-tip-desc">{t.skill.desc}</div>
                <div className="sd-tip-tag">[{t.skill.tag}]</div>
                <div className="sd-tip-close" onClick={close}>タップで閉じる</div>
              </div>
            </div>
          );
        }
        const e = g.enemies.find((x) => x.id === unitInfo.id);
        if (!e) return null;
        const known = (meta.scanned || {})[e.bookId] || { w: [], r: [] };
        const shown = e.scanned || e.exposed > 0 ? { w: e.weak, r: e.resist } : known;
        const unknown = [...e.weak, ...e.resist].some((x) => !shown.w?.includes(x) && !shown.r?.includes(x));
        const rows = [
          ["HP", `${e.hp} / ${e.maxHp}`],
          ["攻撃力", `${e.atk}`],
          ["装甲", `${e.def}`],
          ["弱点", e.veiled ? "?(擬態中)" : (shown.w || []).join("・") || (unknown ? "?" : "なし")],
          ["耐性", e.veiled ? "?(擬態中)" : (shown.r || []).join("・") || (unknown ? "?" : "なし")],
          ...(unknown && !e.veiled ? [["未判明", "観測士の全域走査、または弱点属性の攻撃で判明"]] : []),
          ...(e.exposed > 0 ? [["露出", `被ダメージ+25%・残り${e.exposed}ターン`]] : []),
          ...(e.burning > 0 ? [["燃焼", `残り${e.burning}ターン`]] : []),
          ...(e.poisoned > 0 ? [["毒", `残り${e.poisoned}ターン(毎ターン${e.poisonDmg || 2}ダメージ)`]] : []),
          ...(e.paralyzed > 0 ? [["麻痺", `残り${e.paralyzed}ターン`]] : []),
          ...(e.paralyzeImmune > 0 ? [["麻痺耐性", `残り${e.paralyzeImmune}ターン`]] : []),
          ...(e.anomaly ? [["離脱", `あと${e.fleeIn}ターンで離脱`]] : []),
        ];
        return (
          <div className="sd-tip" onClick={close}>
            <div className="sd-tip-body" onClick={(ev) => ev.stopPropagation()}>
              <div className="sd-tip-name" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <Icon assetId={e.asset} size={40} color={e.anomaly || e.boss ? "var(--amber)" : "var(--cyan)"} />
                {e.anomaly ? "異常個体" : e.name}
              </div>
              {rows.map(([k, v]) => <div key={k} className="sd-uinfo-row"><span>{k}</span><span>{v}</span></div>)}
              <div className="sd-tip-close" onClick={close}>タップで閉じる</div>
            </div>
          </div>
        );
      })()}

      {/* ── スキルツールチップ(長押し) ── */}
      {skillTip && (
        // onTouchStart で閉じると、閉じた直後に発生する合成 click イベントが
        // (このオーバーレイが既に消えているため)裏側のクルーカード等に素通りしてしまい、
        // 同じ場所がまたスキルだった場合に閉じたその場で再表示される不具合になっていた。
        // click だけで閉じるようにし、閉じるタップの間は必ずこのオーバーレイが
        // 裏側への操作を吸収し続けるようにする。
        <div className="sd-tip" onClick={() => setSkillTip(null)}>
          <div className="sd-tip-body" onClick={(e) => e.stopPropagation()}>
            <div className="sd-tip-name">{skillTip.name}</div>
            <div className="sd-tip-desc">{skillTip.desc}</div>
            <div className="sd-tip-tag">[{skillTip.tag}]</div>
            <div className="sd-tip-close">タップで閉じる</div>
          </div>
        </div>
      )}

      {/* ── 装備/武器の詳細(クルーカードの装備/武器アイコンをタップ) ──
          2026-11-08: 以前は装備名が素のテキストで並ぶだけで、タップしても何も起きなかった。
          2026-11-09追記: アイコン右上の小さな✕バッジ(押しにくい)を廃止し、この詳細シートに
          大きめの「外す」ボタンを置く形に一本化した。 */}
      {gearTip && (() => {
        const { item: gi, crewId, field, label } = gearTip;
        const r = rarityOf(gi.rarity);
        const base = gearForgeBase(gi);
        const forgeParts = [
          gi.hp - base.hp ? `HP+${gi.hp - base.hp}` : null,
          gi.atk - base.atk ? `攻+${gi.atk - base.atk}` : null,
          gi.def - base.def ? `防+${gi.def - base.def}` : null,
        ].filter(Boolean);
        return (
          <div className="sd-tip" onClick={() => setGearTip(null)}>
            <div className="sd-tip-body" onClick={(e) => e.stopPropagation()}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <div style={{ background: `${r.color}28`, borderRadius: 10, padding: 4, display: "flex", flexShrink: 0 }}>
                  <Icon assetId={gi.asset} size={40} color={r.color} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="sd-tip-name">{gi.name}</div>
                  <RarTag rarity={gi.rarity} />
                </div>
              </div>
              <div className="sd-tip-tag">[{GEAR_TYPES[gi.slot].label}]</div>
              <div className="sd-mt" style={{ marginTop: 6 }}><StatDelta parts={gearStatParts(gi)} /></div>
              {(gi.forgeLv || 0) > 0 && (
                <div className="sd-mt" style={{ marginTop: 4, color: "var(--ok)" }}>
                  鍛冶Lv {gi.forgeLv}/{FORGE_LV_MAX}(上乗せ: {forgeParts.length > 0 ? forgeParts.join(" ") : "まだ無し"})
                </div>
              )}
              {g.phase !== "battle" && (() => {
                const tgt = g.crew.find((x) => x && x.id === crewId);
                const why = !tgt ? null
                  : g.bag.length >= bagCap ? "収納が満杯のため外せません。先に不要な物を破棄してください。"
                  : wouldKnockOut(tgt, g, field, null) ? `${tgt.name}は傷が深く、外すと最大HPが足りずに倒れてしまうため外せません。回復すると外せます。` : null;
                return why ? <div className="sd-note" style={{ marginTop: 10 }}>{why}</div> : null;
              })()}
              {g.phase !== "battle" && (
                <button className="sd-btn sm" aria-label={`${label}を外して収納`} style={{ width: "100%", marginTop: 10 }}
                  onClick={() => {
                    // setG(updater) の結果は後から非同期にしか分からないため、「シートを
                    // 閉じるか」はここ(現在の g)で先に見積もる。実際の解除処理は
                    // unequipGear 内の再チェックに委ねるので、この見積もりがズレても
                    // 複製・消失は起きない(worst case はシートの開閉だけがズレる)。
                    const tgt = g.crew.find((x) => x && x.id === crewId);
                    const willSucceed = !!(tgt && tgt[field] && g.bag.length < bagCap && !wouldKnockOut(tgt, g, field, null));
                    setG((s) => unequipGear(s, crewId, field, label));
                    if (willSucceed) setGearTip(null);
                  }}>
                  {label}を外して収納
                </button>
              )}
              <div className="sd-tip-close">タップで閉じる</div>
            </div>
          </div>
        );
      })()}

      {/* ── 初回案内 ── */}
      {g.coach && g.phase === "battle" && (
        <div className="sd-coach">
          <h4>OPERATION BRIEFING</h4>
          <p>
            クルーは<b style={{ color: "var(--ink)" }}>1ターンに3人が順番に行動</b>します。攻撃か固有スキルを選び、目標を指定してください。<br />
            ダメージに「<b style={{ color: "var(--amber)" }}>弱点</b>」と出た属性は有効です。一度暴いた弱点は記録され、次の潜航にも残ります。<br />
            隊が全滅しても、名簿のクルーと回収した遺物は失われません。
          </p>
          <div className="sd-rows" style={{ marginTop: 9 }}>
            <button className="sd-btn pri sm" onClick={() => setG((s) => ({ ...s, coach: false }))}>了解</button>
          </div>
        </div>
      )}

      {/* ── 全滅直前: 広告で復活するか ── */}
      {g.phase === "reviveOffer" && (
        <div className="sd-ov top">
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ maxWidth: 380, textAlign: "center" }}>
            <h2 style={{ color: "var(--danger)" }}>絶 体 絶 命</h2>
            <div className="sd-sub" style={{ marginTop: 10 }}>
              観測機を再起動すれば、この場で戦線に踏みとどまれる。<br />
              この潜航で <b style={{ color: "var(--amber)" }}>1度だけ</b> 使えます。<br />
              <span style={{ fontSize: 12, color: "var(--ink-dimmer)" }}>復活広告は本日あと{rewardAdUsesLeft(meta, "revive")}回</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 16 }}>
              <button className="sd-btn pri" disabled={!!g.rewardAdPending}
                onClick={() => requestRewardAd("revive")}>
                {g.rewardAdPending === "revive" ? "広告を読み込み中…(15秒ほど)" : "広告を見て復活する"}
              </button>
              {/* 広告読み込み/表示中は「あきらめる」を押せなくする。これを許すと、
                  読み込み中に死亡を確定させた後で広告の結果が遅れて届いた時、
                  g.rewardAdPending がまだ"revive"のままなので死亡画面から復活できて
                  しまう(死亡確定→広告視聴で無料復活、という組み合わせ技になる)。 */}
              <button className="sd-btn sm" disabled={!!g.rewardAdPending} onClick={() => finalizeLost(g)}>あきらめる</button>
            </div>
            {rewardAdFailNote({ marginTop: 10 })}
          </div>
          </div>
        </div>
      )}

      {/* ── 全滅 → 浮上 ── */}
      {g.phase === "lost" && (
        <div className="sd-ov">
          <div className="sd-ov-inner">
          <div className="sd-sheet">
            <h2 style={{ color: "var(--danger)" }}>全 滅</h2>
            {/* 今回たどり着いた深さと、これまでの最深。最深を越えたら「最深を更新!」(表示だけ。報酬なし) */}
            <div className="sd-wipe-depth" style={{ textAlign: "center", fontSize: 13, color: "var(--ink-dim)", margin: "2px 0 8px" }}>
              今回 <b style={{ color: "var(--ink)" }}>{depthMeters(g.depth)}m</b> ／ 最深 {depthMeters(Math.max(meta.bestDepth || 1, g.depth))}m
              {g.wipeNewBest && <span className="sd-wipe-newbest" style={{ marginLeft: 8, color: "var(--amber)", fontWeight: 700 }}>最深を更新!</span>}
            </div>
            <div className="sd-sub">
              深度 {depthMeters(g.depth)}m、{Z.name}。緊急浮上装置が作動した。<br />
              船内ストレージへ持ち帰れるのは <b style={{ color: "var(--amber)" }}>{storageN} 点</b> まで(種類を問わない共通枠)。
              名簿のクルーは失われません(次の潜航で再編成できます)。<br />
              再開地点: <b style={{ color: "var(--cyan)" }}>海域 {Math.min(meta.checkpoint, 10)} の入口</b>
            </div>
            <div className="sd-grid">
              {allSalvage(g, meta.carried || []).map((it) => (
                <Cell key={it.id} item={it} on={g.pick.includes(it.id)} onClick={() => togglePick(it)}
                  actionLabel={g.pick.includes(it.id) ? "✓ 持ち帰る" : "選択する"} />
              ))}
            </div>
            <div className="sd-rows">
              <div style={{ marginRight: "auto", alignSelf: "center", fontFamily: "var(--mono)", fontSize: 11, color: "var(--ink-dim)" }}>
                選択 <span style={{ color: g.pick.length >= storageN ? "var(--amber)" : "var(--ink-dim)" }}>{g.pick.length}/{storageN}</span>
              </div>
              <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, pick: recommendStorage(s, storageN) }))}>推奨</button>
              <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, pick: [] }))}>解除</button>
              <button className="sd-btn pri" onClick={surfaceAndRedive}>浮上する</button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ── 海域クリア ── */}
      {g.phase === "zoneClear" && (
        <div className="sd-ov">
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ textAlign: "center" }}>
            <div style={{ marginBottom: 4 }}><Compass size={26} color="var(--cyan)" strokeWidth={1.3} /></div>
            <h2>海域 {zoneOf(g.depth) + 1} 突 破</h2>
            <div className="sd-sub">
              {Z.boss.name} は沈黙した。さらに下へ続く裂け目が開いている。<br />
              次は 海域 {zoneOf(g.depth) + 2}「{ZONES[Math.min(9, zoneOf(g.depth) + 1)].name}」({depthMeters(Math.min(100, g.depth + 1))}m〜)。<br /><br />
              <b style={{ color: "var(--cyan)" }}>獲得:</b> 主の戦利品{g.zoneBossShard ? "(初めての撃破のため記憶結晶を含む)" : "(記憶結晶はこの海域で取得済み)"}{g.zoneCompBonus > 0 && <span style={{ color: "var(--amber)" }}> ／ 図鑑コンプ 残響片 +{g.zoneCompBonus}</span>} ／ 以後この海域から再開
            </div>
            {/* 2026-11-21: 海域突破(ボス撃破)でも2倍物資の広告を出す。主の戦利品(装備・遺物)を
                もう1セット(主の記憶結晶は各海域1つだけなので含めない)。 */}
            {!g.doubleClaimed && rewardAdUsesLeft(meta, "double") > 0 && (
              <div style={{ margin: "4px 0 12px" }}>
                {rewardAdFailNote({ marginBottom: 8 })}
                <button className="sd-btn amber sd-btn-lg" style={{ width: "100%" }}
                  disabled={!!g.rewardAdPending}
                  onClick={() => requestRewardAd("double")}>
                  <PlayCircle size={12} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                  {g.rewardAdPending === "double" ? "広告を読み込み中…" : "広告を見て主の戦利品(装備・遺物)をもう一度"}
                </button>
                <div className="sd-sub" style={{ marginTop: 4 }}>本日あと{rewardAdUsesLeft(meta, "double")}回</div>
              </div>
            )}
            <div className="sd-grid" style={{ textAlign: "left" }}>
              {g.drops.map((d) => <Cell key={d.id} item={d} onClick={() => take(d)} actionLabel="回収" hint={gearHint(d)} />)}
            </div>
            {/* 2026-11-21レビュー指摘: 収納が満杯のまま主の戦利品が残っていると、
                takeAllGo() が回収し切れずに drops が空にならず、次の海域へ進めなくなって
                いた(このカードには「置いて進む」に相当する逃げ道が元々無かった)。
                満杯の時だけ、収納を整理できる導線と、置いていく選択肢を追加で出す。 */}
            {g.full && (
              <div className="sd-note">
                収納が満杯で、主の戦利品を回収しきれません。「収納を整理する」で不要な物を破棄するか、置いて進んでください。
              </div>
            )}
            <div className="sd-rows" style={{ justifyContent: "center" }}>
              {g.full && (
                <button className="sd-btn sm" onClick={() => setG((s) => ({ ...s, bagOpen: true, bagTabHint: "items" }))}>収納を整理する</button>
              )}
              {/* 2026-12: ボス撃破(海域突破)後の全画面広告は廃止(視聴メリットが無く、
                  プレイヤーの不満が大きいため)。 */}
              <button className="sd-btn pri" onClick={takeAllGo}>さらに深くへ ↓</button>
              {g.full && (
                <button className="sd-btn sm" onClick={leaveNow}>置いて進む</button>
              )}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ── 星海到達 エンディング ── */}
      {g.phase === "ending" && (
        <div className="sd-ov">
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ textAlign: "center" }}>
            <div style={{ marginBottom: 4 }}><Aperture size={28} color="var(--amber)" strokeWidth={1.2} /></div>
            <h2>境 界 を 越 え た</h2>
            <div className="sd-credits">
              <div className="sd-credits-in">
                <h3>── FINAL LOG ──</h3>
                深度10000メートル。<br />
                観測者の環が開いたとき、水圧の感覚が消えた。<br /><br />
                眼下に広がっていたのは、海底ではなく星だった。<br />
                この海は最初から、宇宙の一部を汲んでいたのだ。<br /><br />
                何度も隊は沈み、そのたびに新しい三人が潜った。<br />
                名簿に残る名前だけが、その全部を憶えている。<br /><br />
                <h3>── 航 海 記 録 ──</h3>
                潜航回数 …… {meta.dives}<br />
                喪失した隊 …… {meta.deaths}<br />
                記録したクルー …… {(meta.roster || []).length} 種<br />
                星海到達 …… {meta.clears} 回<br /><br />
                <h3>深海戦航</h3>
                — 完 —<br /><br />
                ……海はまだ、下へ続いている。<br />
                (回収品と名簿を引き継いで、もう一度潜れます)
              </div>
            </div>
            <div className="sd-rows" style={{ justifyContent: "center" }}>
              <button className="sd-btn pri" onClick={async () => {
                clearGameState();
                native("progress", { event: "depth_game_clear", clears: (meta.clears || 0) });
                setMeta((prev) => {
                  const m2 = { ...prev, checkpoint: 1 };
                  saveMeta(m2);
                  return m2;
                });
                showInterstitial("ending");
                setG({ screen: "title" });
              }}>母船へ帰投する</button>
            </div>
          </div>
          </div>
        </div>
      )}
      {/* ── 帰還(自主的に潜航を切り上げて母船へ戻った直後) ──
          全滅(lost)や最終エンディング(ending)と同じく、独立した1つの区切りとして
          見せる。ここでストレージに入った物(returnCarried)は、この後「強化」タブで
          アーティファクトとして使ったり、次の潜航で持ち出したりできる。 */}
      {g.phase === "return" && (
        <div className="sd-ov">
          <div className="sd-ov-inner">
          <div className="sd-sheet" style={{ textAlign: "center" }}>
            <div style={{ marginBottom: 4 }}><Compass size={26} color="var(--cyan)" strokeWidth={1.3} /></div>
            <h2>帰 還</h2>
            <div className="sd-sub">深度 {depthMeters(g.depth)}m まで潜り、自らの意志で潜航を切り上げた。</div>
            {(g.returnCarried || []).length > 0 ? (
              <div className="sd-grid" style={{ textAlign: "left", margin: "10px 0" }}>
                {g.returnCarried.map((it) => <Cell key={it.id} item={it} onClick={() => {}} />)}
              </div>
            ) : (
              <div className="sd-sub" style={{ color: "var(--ink-dimmer)", margin: "10px 0" }}>今回は何も持ち帰れなかった。</div>
            )}
            <div className="sd-rows" style={{ justifyContent: "center", marginTop: 10 }}>
              <button className="sd-btn pri" onClick={() => {
                showInterstitial("toTitle");
                clearGameState();
                setResumable(null);
                // g.returnNext: 中断中に「海域を選んで再挑戦」を押した経路からの帰還なら、
                // タイトルを経由せずそのまま海域選択へ進む(帰還を一度経由させることが
                // 目的であって、タイトルへ戻すこと自体が目的ではないため)。
                setG({ screen: g.returnNext === "zoneSelect" ? "zoneSelect" : "title" });
              }}>{g.returnNext === "zoneSelect" ? "海域を選ぶ →" : "母船へ"}</button>
            </div>
          </div>
          </div>
        </div>
      )}
      {metaOverlays(pauseToTitle)}
      {/* 潜航中(交戦・道中イベント・戦利品受け取りなど)は画面を広く使わせるため、
          下部タブバーを非表示にする。母船に戻った状態(帰還・全滅・エンディング)だけは
          「船の中では鍛冶・スキルで準備を整えて」と案内しているので、そこでは表示する。
          タブバー非表示中でも、収納画面の「潜航をやめて母船へ戻る」から帰還できる。 */}
      {["lost", "ending", "return"].includes(g.phase) && <HomeTabBar onHome={pauseToTitle} />}
    </div>
  );
}

/* ============================================================
   帰還前の確認 ― 船のストレージへ持ち帰る物を選べる
============================================================ */
function NewGameReviewOverlay({ g, meta, storageN, onClose, onConfirm }) {
  // 持ち帰り候補には、その潜航で触れていない既存の船内ストレージ(meta.carried)も必ず
  // 含める(含めないと、帰還のたびに既存ストレージが丸ごと消える一括ロストになる)。
  const existingStorage = meta?.carried || [];
  const salvage = allSalvage(g, existingStorage);
  // 遺物は持ち帰り候補に出てこない(帰還すると自動で強化素材に変わるため)。遺物枠が
  // 埋まって収納に紛れ込んだ遺物(allRelics参照)も必ず含める。
  const relicMaterialGain = allRelics(g).reduce((sum, r) => sum + relicMaterialValue(r), 0);
  // 初期値は推奨(ロック品優先)。死亡時の持ち帰り選択画面と同じ操作感に揃える。
  // 船内ストレージは種類を問わない共通プール(storageN)として数える。
  const [pick, setPick] = useState(() => recommendStorage(g, storageN, existingStorage));
  // 直前にタップした物。アイコンだけの一覧なので、タップした時だけ詳細(名前・説明)を
  // すぐ下に出す(推奨/解除ボタンは廃止し、タップ=選択トグルの1操作に統一した)。
  const [peekId, setPeekId] = useState(null);
  const toggle = (it) => {
    setPeekId(it.id);
    setLossWarned(false);
    setPick((p) => {
      if (p.includes(it.id)) return p.filter((x) => x !== it.id);
      return p.length < storageN ? [...p, it.id] : p;
    });
  };
  // 強化した装備・ロック品を選び忘れたまま帰還しようとしたら、一度だけ確認する
  const [lossWarned, setLossWarned] = useState(false);
  const losing = salvage.filter((it) => !pick.includes(it.id) && (it.locked || (it.forgeLv || 0) > 0 || (it.forgeProgress || 0) > 0));
  const peek = peekId ? salvage.find((it) => it.id === peekId) : null;
  return (
    <div className="sd-ov top" onClick={onClose}>
      <div className="sd-ov-inner">
        <div className="sd-sheet sd-sheet-scroll" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
          <div className="sd-sheet-head noline">
            <h2>この内容で帰還しますか?</h2>
          </div>
          <div className="sd-sub" style={{ margin: "8px 0 4px" }}>
            この潜航を終えて母船へ戻ります。船のストレージへ持ち帰る物をタップして選んでください
            (船内ストレージ {storageN}点まで、種類を問わない共通枠)。
          </div>
          {relicMaterialGain > 0 && (
            <div className="sd-sub" style={{ color: "var(--amber)", margin: "0 0 4px" }}>
              遺物は強化素材 +{relicMaterialGain} に変わります(鍛冶タブで使えます)。
            </div>
          )}
          {salvage.length > 0 ? (
            <div className="sd-review-icons">
              {salvage.map((it) => {
                const r = rarityOf(it.rarity);
                const picked = pick.includes(it.id);
                return (
                  <button key={it.id} type="button"
                    className={`sd-review-icon ${picked ? "on" : ""} ${peekId === it.id ? "sel" : ""}`}
                    style={{ "--rc": r.color }} aria-label={it.name}
                    onClick={() => toggle(it)}>
                    <Icon assetId={it.asset} size={26} color={picked ? r.color : "var(--ink-dim)"} />
                    {picked && <span className="chk">✓</span>}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="sd-sub" style={{ color: "var(--ink-dimmer)" }}>持ち物はありません。</div>
          )}
          {peek && (
            <div className="sd-review-peek">
              <Icon assetId={peek.asset} size={28} color={rarityOf(peek.rarity).color} />
              <div style={{ minWidth: 0 }}>
                <div className="nm">{peek.name}</div>
                <div className="mt">{itemMetaText(peek)}</div>
              </div>
              <span className="pk" style={{ color: pick.includes(peek.id) ? "var(--ok)" : "var(--ink-dimmer)" }}>
                {pick.includes(peek.id) ? "✓ 持ち帰る" : "持ち帰らない"}
              </span>
            </div>
          )}
          <div className="sd-rows" style={{ marginTop: 10 }}>
            <div style={{ marginRight: "auto", alignSelf: "center", fontFamily: "var(--mono)", fontSize: 11, color: "var(--ink-dim)" }}>
              選択 <span style={{ color: pick.length >= storageN ? "var(--amber)" : "var(--ink-dim)" }}>{pick.length}/{storageN}</span>
            </div>
          </div>
          {lossWarned && losing.length > 0 && (
            <div className="sd-note">
              鍛冶で強化した装備・ロックした物が、持ち帰りに入っていません: {losing.map((x) => x.name).join("・")}。このまま帰還すると失われます。
            </div>
          )}
          <div className="sd-rows">
            <button className="sd-btn sm" style={{ marginRight: "auto" }} onClick={onClose}>やめる</button>
            <button className="sd-btn pri"
              onClick={() => {
                if (losing.length > 0 && !lossWarned) { setLossWarned(true); return; }
                onConfirm(salvage.filter((it) => pick.includes(it.id)), relicMaterialGain);
              }}>
              {lossWarned && losing.length > 0 ? "失って帰還する" : "この内容で帰還する"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================
   観測記録(図鑑)オーバーレイ
============================================================ */
function BestiaryOverlay({ meta, tabBar }) {
  const [zi, setZi] = useState(null);
  const [sel, setSel] = useState(null); // { id, isBoss, isMutant }
  // 遺物の記録(レビューの「遺物図鑑がほしい」への対応)。relicView=一覧、relicSel=詳細の遺物ID
  const [relicView, setRelicView] = useState(false);
  const [relicSel, setRelicSel] = useState(null);
  const relicSeen = meta?.relicSeen || {};
  const relicSeenN = RELICS.filter((r) => relicSeen[r.id]).length;
  // 画面を切り替えたら先頭から見せる(前の一覧のスクロール位置が残ると1行目が欠ける)
  const bodyRef = useRef(null);
  useEffect(() => { if (bodyRef.current) bodyRef.current.scrollTop = 0; }, [zi, sel, relicView, relicSel]);
  const seen = meta?.seen || {};
  const scanned = meta?.scanned || {};
  const specimens = meta?.specimens || {};

  // 遭遇済みの海域だけ表示
  const zones = ZONES.map((z, i) => ({ z, i }))
    .filter(({ i }) => {
      const { enemies, mutant, boss } = zoneBookIds(i);
      return [...enemies, mutant, boss].some((id) => seen[id]);
    });
  const totalSeen = ZONES.reduce((sum, _z, i) => sum + zoneBestiaryStatus(i, meta).seenN, 0);
  const totalAll = ZONES.reduce((sum, _z, i) => sum + zoneBestiaryStatus(i, meta).total, 0);

  function chips(id, weak, resist) {
    const d = scanned[id] || { w: [], r: [] };
    const unknown = [...(weak || []), ...(resist || [])].some((t) => !d.w.includes(t) && !d.r.includes(t));
    return (
      <div className="sd-tags" style={{ justifyContent: "flex-start", marginTop: 6 }}>
        {d.w.map((t) => <span key={"w" + t} className="sd-tag w">弱 {t}</span>)}
        {d.r.map((t) => <span key={"r" + t} className="sd-tag r">耐 {t}</span>)}
        {unknown && <span className="sd-tag q">未走査</span>}
      </div>
    );
  }

  function Detail() {
    if (!sel || zi == null) return null;
    const Z = ZONES[zi];
    let name, asset, weak, resist, lore, id = sel.id;
    if (sel.isBoss) {
      name = Z.boss.name; asset = Z.boss.asset; weak = Z.boss.weak; resist = Z.boss.resist;
      lore = BOSS_LORE[Z.boss.id];
    } else if (sel.isMutant) {
      const A = ANOMALIES[zi];
      name = A.name; asset = A.asset;
      weak = ANOMALY_WEAK; resist = [];
      lore = { note: `${A.note} 全属性が通り、逃走の間際に標本を落とす。` };
    } else {
      const b = ENEMY_BOOK[id];
      name = b.name; asset = b.asset; weak = b.weak; resist = b.resist; lore = ENEMY_LORE[id];
    }
    const specN = specimens[id] || 0;
    const deepOpen = specN >= SPECIMEN_UNLOCK;
    return (
      <div>
        <div className={`sd-bst-hero ${sel.isBoss || sel.isMutant ? "rare" : ""}`}>
          <Icon assetId={asset} size={360} color={sel.isBoss || sel.isMutant ? "var(--amber)" : "var(--cyan)"} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <div>
            {(sel.isBoss || sel.isMutant) && <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, letterSpacing: ".2em", color: "var(--amber)" }}>{sel.isBoss ? "主" : "変異"}</div>}
            <div style={{ fontSize: 15, fontWeight: 700 }}>{name}</div>
          </div>
        </div>
        {lore?.note && <div className="sd-bst-lore">{lore.note}</div>}
        {chips(id, weak, resist)}
        {!sel.isBoss && !sel.isMutant && (
          <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--ink-dim)", marginTop: 8 }}>
            標本
            <span className="sd-spec-dots">
              {Array.from({ length: SPECIMEN_UNLOCK }, (_, k) => <i key={k} className={k < specN ? "on" : ""} />)}
            </span>
          </div>
        )}
        {lore?.deep && (deepOpen
          ? <div className="sd-bst-lore deep">{lore.deep}</div>
          : <div className="sd-bst-lore" style={{ opacity: .5 }}>生態レポート — 標本を {SPECIMEN_UNLOCK} 個集めると解放</div>)}
        {lore?.chain?.length > 0 && (
          <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", marginTop: 8 }}>
            生態連鎖: {lore.chain.map((c) => ENEMY_BOOK[c]?.name || c).join(" · ")}
          </div>
        )}
      </div>
    );
  }

  // 3階層(海域一覧→海域内グリッド→個体の詳細)を1段ずつ戻る内部ナビゲーション。
  // オーバーレイ自体を閉じる操作は常時表示のタブバー(メイン等)が担うので、ここでは
  // 「一段戻る」だけを扱う(最上位からさらに戻る動作は無い=何もしない)。
  const goBack = () => {
    if (relicSel) { setRelicSel(null); return; }
    if (relicView) { setRelicView(false); return; }
    if (sel) { setSel(null); return; }
    if (zi != null) { setZi(null); return; }
  };

  const zoneBg = zi != null ? zoneBgUrl(zi) : null;
  const drilledIn = zi != null || relicView;

  function RelicDetail() {
    const r = RELICS.find((x) => x.id === relicSel);
    if (!r) return null;
    const rar = rarityOf(r.rarity);
    const minZone = (RELIC_MIN_ZONE[r.id] || 0) + 1;
    return (
      <div>
        <div className="sd-bst-hero">
          <Icon assetId={r.id} size={200} color={rar.color} />
        </div>
        <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: rar.color }}>{rar.label}</div>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 6 }}>{r.name}</div>
        <div className="sd-bst-lore">{r.desc}</div>
        <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", marginTop: 8 }}>
          {minZone > 1 ? `海域 ${minZone} から見つかる` : "海域 1 から見つかる"}
        </div>
      </div>
    );
  }

  return (
    <div className="sd-fs-root sd-fs-meta">
      {/* 海域を開いている間は、その海域の画像をパネル全面に薄く透過させて敷く。
          sd-fs-root 直下(position:fixed の全面)に1枚だけ置くので、スクロールしても
          切れたりズレたりしない。 */}
      {zoneBg && <img className="sd-fs-bg" src={zoneBg} alt="" />}
      <div className="sd-fs-top">
        <h2>観 測 記 録</h2>
        {zi == null && !sel && !relicView && <div className="sd-sub" style={{ margin: "6px 0 0" }}>記録 {totalSeen} / {totalAll} 種</div>}
        {relicView && !relicSel && <div className="sd-sub" style={{ margin: "6px 0 0" }}>遺物 {relicSeenN} / {RELICS.length} 種</div>}
        {zi != null && !sel && <div className="sd-sub" style={{ margin: "6px 0 0" }}>海域 {zi + 1} {ZONES[zi].name}</div>}
      </div>

      <div className="sd-fs-body" ref={bodyRef}>
        {relicView ? (relicSel ? <RelicDetail /> : (
          <div className="sd-bst-grid">
            {RELICS.map((r) => {
              const got = !!relicSeen[r.id];
              return (
                <div key={r.id} className={`sd-bst-cell ${got ? "" : "unseen"}`}
                  onClick={got ? () => setRelicSel(r.id) : undefined}>
                  <div className="sd-bst-icon">
                    {got
                      ? <Icon assetId={r.id} size={36} color={rarityOf(r.rarity).color} />
                      : <span style={{ fontSize: 13, color: "var(--ink-dimmer)", fontWeight: 700 }}>?</span>}
                  </div>
                  <div className="bn">{got ? r.name : "???"}</div>
                </div>
              );
            })}
          </div>
        )) : zi == null ? (
          zones.length === 0 && relicSeenN === 0
            ? <div className="sd-sub" style={{ textAlign: "center", padding: "24px 0" }}>まだ記録がありません。<br />潜航して生物と遭遇すると記録されます。</div>
            : <div className="sd-bst-descent">
                {relicSeenN > 0 && (
                  <button className="sd-bst-zcard relic" onClick={() => setRelicView(true)}>
                    <div className="zn">遺物</div>
                    <div className="zp">記録 {relicSeenN}/{RELICS.length}</div>
                  </button>
                )}
                {zones.map(({ z, i }) => {
                  const st = zoneBestiaryStatus(i, meta);
                  const bg = zoneBgUrl(i);
                  return (
                    <button key={i} className="sd-bst-zcard" onClick={() => setZi(i)}>
                      {bg && <img className="zc-bg" src={bg} alt="" />}
                      <div className="zdepth">{z.depth}</div>
                      <div className="zn">海域 {i + 1} {z.name}</div>
                      <div className="zp">記録 {st.seenN}/{st.total} {st.complete && <span className="zc">◆ コンプ</span>}</div>
                    </button>
                  );
                })}
              </div>
        ) : sel ? <Detail /> : (() => {
          const { enemies, mutant, boss } = zoneBookIds(zi);
          const cells = [
            ...enemies.map((id) => ({ id, isBoss: false, isMutant: false })),
            { id: mutant, isBoss: false, isMutant: true },
            { id: boss, isBoss: true, isMutant: false },
          ];
          return (
            <div className="sd-bst-grid">
              {cells.map((c) => {
                const isSeen = !!seen[c.id];
                const b = c.isBoss ? ZONES[zi].boss : c.isMutant ? ANOMALIES[zi] : ENEMY_BOOK[c.id];
                return (
                  <div key={c.id} className={`sd-bst-cell ${isSeen ? "" : "unseen"} ${c.isBoss ? "boss" : ""}`}
                    onClick={isSeen ? () => setSel(c) : undefined}>
                    <div className="sd-bst-icon">
                      {isSeen
                        ? <Icon assetId={b.asset} size={36} color={c.isBoss || c.isMutant ? "var(--amber)" : "var(--cyan)"} />
                        : <span style={{ fontSize: 13, color: "var(--ink-dimmer)", fontWeight: 700 }}>?</span>}
                    </div>
                    <div className="bn" style={{ color: (c.isBoss || c.isMutant) && isSeen ? "var(--amber)" : undefined }}>
                      {isSeen ? b.name : "???"}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* 2026-11-11: 「一覧へ戻るボタンが上部にあるので、下部真ん中に配置して」という
          要望を受け、見出し直下から、戻る・決定系と同じ固定フッター(画面下の親指が
          届く位置)へ移した。 */}
      {drilledIn && (
        <div className="sd-fs-actions" style={{ gridTemplateColumns: "1fr" }}>
          <button className="sd-btn fs-back" style={{ justifySelf: "center" }} onClick={goBack}>← 一覧へ戻る</button>
        </div>
      )}
      {tabBar}
    </div>
  );
}

/* ============================================================
   スキルツリーオーバーレイ
============================================================ */
const SK_MIN_SCALE = 0.28;
const SK_MAX_SCALE = 2.4;
const clampScale = (v) => Math.max(SK_MIN_SCALE, Math.min(SK_MAX_SCALE, v));

function SkillTreeOverlay({ meta, onBuy, tabBar }) {
  const skills = meta?.skills || {};
  const shards = meta?.shards || 0;
  const [selId, setSelId] = useState(null);
  const [view, setView] = useState({ scale: 0.56, x: 0, y: 0 });
  const viewportRef = useRef(null);
  const gestureRef = useRef({ mode: null });
  // 2026-11-10: 「前提スキルをタップしたら、そっちへ遷移したと分かるようにしてほしい」
  // という要望を受け、指でつまんで動かす時(1:1追従が必須)はこれまで通り即座に反映しつつ、
  // ボタン操作による不連続なジャンプ(前提タップ・カテゴリジャンプ・中心へ)だけは
  // CSSトランジションを付けて滑らかに移動させる。選択中ノード自体は既に.selで強調表示
  // されているので、ここでは「今どこへ動いたか」を見失わないようにするのが狙い。
  const [panAnimating, setPanAnimating] = useState(false);
  const panAnimTimer = useRef(null);
  useEffect(() => () => clearTimeout(panAnimTimer.current), []);
  const animateView = (next) => {
    clearTimeout(panAnimTimer.current);
    setPanAnimating(true);
    setView(next);
    panAnimTimer.current = setTimeout(() => setPanAnimating(false), 360);
  };

  // 初期表示だけ、実際のビューポート寸法から全系統が収まる縮尺へ合わせる
  // (テスト環境など寸法が取れない場合は既定の0.56倍のまま)。あまり小さくなりすぎると
  // 「見づらい」原因になるため、下限(0.4)を設けて最低限の大きさは確保する。
  useEffect(() => {
    const el = viewportRef.current;
    const w = el?.clientWidth || 0, h = el?.clientHeight || 0;
    if (w > 0 && h > 0) {
      const fit = (Math.min(w, h) * 0.6) / Math.max(SKILL_LAYOUT.maxRadius, 1);
      setView((v) => ({ ...v, scale: clampScale(Math.max(0.4, fit)) }));
    }
  }, []);
  // カテゴリのクイックジャンプ: そのカテゴリのノード群の重心が画面中央に来るよう
  // 平行移動する(タブバーを廃止した代わりの、アイコンだけの小さな導線)。
  const jumpToCat = (cat) => {
    const c = SKILL_LAYOUT.catCentroid[cat] || { x: 0, y: 0 };
    animateView((v) => {
      const scale = Math.max(v.scale, 0.62);
      return { scale, x: -c.x * scale, y: -c.y * scale };
    });
  };
  // 指定したスキルの位置が画面中央に来るよう平行移動し、そのスキルを選択する。
  // 「前提: ○○」の名前をタップした時に使う(非対称な配置だと、前提のスキルが画面外に
  // あって「どこにあるか分からない」ことがあるため、タップで直接そこへ連れて行く)。
  const jumpToSkill = (id) => {
    const p = SKILL_LAYOUT.pos[id];
    if (!p) return;
    animateView((v) => {
      const scale = Math.max(v.scale, 0.62);
      return { scale, x: -p.x * scale, y: -p.y * scale };
    });
    setSelId(id);
  };

  const sel = selId ? SKILL_BY_ID[selId] : null;
  const owned = !!sel && !!skills[sel.id];
  const revealed = !!sel && skillPrereqsMet(sel, skills) && skillUnlocked(sel, meta);
  const buyable = !!sel && !owned && revealed && shards >= sel.cost;

  const bg = staticBgUrl("skilltree");

  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  const onTouchStart = (e) => {
    if (e.touches.length === 2) {
      gestureRef.current = { mode: "pinch", startDist: dist(e.touches[0], e.touches[1]), startScale: view.scale };
    } else if (e.touches.length === 1) {
      gestureRef.current = { mode: "pan", startX: e.touches[0].clientX, startY: e.touches[0].clientY, startViewX: view.x, startViewY: view.y };
    }
  };
  const onTouchMove = (e) => {
    const g = gestureRef.current;
    if (g.mode === "pinch" && e.touches.length === 2) {
      try { e.preventDefault(); } catch { /* passive listener: 無視してよい */ }
      const d = dist(e.touches[0], e.touches[1]);
      setView((v) => ({ ...v, scale: clampScale(g.startScale * (d / (g.startDist || d))) }));
    } else if (g.mode === "pan" && e.touches.length === 1) {
      try { e.preventDefault(); } catch { /* passive listener: 無視してよい */ }
      const dx = e.touches[0].clientX - g.startX, dy = e.touches[0].clientY - g.startY;
      setView((v) => ({ ...v, x: g.startViewX + dx, y: g.startViewY + dy }));
    }
  };
  const onTouchEnd = (e) => {
    if (e.touches.length === 1) {
      gestureRef.current = { mode: "pan", startX: e.touches[0].clientX, startY: e.touches[0].clientY, startViewX: view.x, startViewY: view.y };
    } else {
      gestureRef.current = { mode: null };
    }
  };
  const onWheel = (e) => {
    try { e.preventDefault(); } catch { /* passive listener: 無視してよい */ }
    if (e.ctrlKey || e.metaKey) {
      setView((v) => ({ ...v, scale: clampScale(v.scale * (1 - e.deltaY * 0.012)) }));
    } else {
      setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
    }
  };
  const zoomBy = (mult) => setView((v) => ({ ...v, scale: clampScale(v.scale * mult) }));
  const resetView = () => animateView((v) => ({ ...v, x: 0, y: 0 }));

  // 前提(親)→次(子)を直線でつなぐ(force-directed配置は同心円状ではないので、以前の
  // 「輪に沿って弧を描く」折れ線は意味を持たない。非対称に枝分かれした配線そのものの
  // 見た目を活かし、直線でシンプルに結ぶ)。親が居ない根(root)は中心(核)から結ぶ。
  // reqAll で複数の前提を持つスキル(例: 全属性の極意が要る「弱点看破の徹底」)は、
  // その関連を示すため前提のすべてに線を引く(主たる前提1本だけに絞らない)。線が
  // 重なったり交差したりしても、関連がある、という見た目を優先する。
  // from/to はノードを選んだ時にその前提・依存先の線だけを光らせる(highlight)ために使う
  // ――非対称な配置だと線が入り組んでいて、前提がどれなのか目で追いにくいため。
  const links = [];
  SKILL_TREE.forEach((s) => {
    const reqs = SKILL_LAYOUT.allReqOf[s.id] || [];
    const b = SKILL_LAYOUT.pos[s.id];
    if (!b) return;
    const state = skills[s.id] ? "owned" : (!owned && skillPrereqsMet(s, skills) && skillUnlocked(s, meta) && shards >= s.cost ? "buyable" : "");
    const color = SK_CAT_META[s.cat]?.color;
    if (reqs.length === 0) {
      // 根(前提なし)は中心(核)から結ぶ。
      const d = `M 0 0 L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      links.push({ id: s.id, d, state, color, from: "__hub__", to: s.id });
      return;
    }
    reqs.forEach((reqId, i) => {
      const a = SKILL_LAYOUT.pos[reqId];
      if (!a) return;
      const d = `M ${a.x.toFixed(1)} ${a.y.toFixed(1)} L ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      // 主たる前提(1本目)以外は、関連を示す補助線として少し控えめに見せる。
      links.push({ id: `${s.id}_${i}`, d, state, color, related: i > 0, from: reqId, to: s.id });
    });
  });
  const SelIcon = sel ? skillIconFor(sel) : null;

  return (
    <div className="sd-fs-root sd-fs-meta">
      {/* 紺色一色で寂しくならないよう、専用の背景画像があれば薄く敷く
          (src/assets/bg/skilltree.webp。無い間は今まで通り地色のまま)。 */}
      {bg && <img className="sd-fs-bg" src={bg} alt="" />}
      {/* 上部: 情報のみ(タップ操作が必要な要素は置かない=画面上のほうは押しづらいため) */}
      <div className="sd-fs-top">
        <h2>ス キ ル ツ リ ー</h2>
        <div className="sd-sub" style={{ margin: "6px 0 8px" }}>
          残響片 <b style={{ color: "var(--amber)" }}>{shards}</b> ／ 異常個体の捕獲・まれに通常の戦闘・各海域の主の初回撃破・図鑑コンプで手に入ります。二本指で拡大縮小・移動できます。
        </div>
        {!!meta?.skillRefund && (
          <div className="sd-note" style={{ color: "var(--amber)", borderColor: "rgba(255,210,127,.35)", marginBottom: 8 }}>
            ツリーが再構成されました。失効分の残響片 {meta.skillRefund} を還元しました。
          </div>
        )}
      </div>

      {/* 中央: 中心の核から6系統が枝分かれして広がる円環キャンバス。ノードはアイコンのみ、
          タップで選ぶと下の詳細パネルに名称・説明・習得ボタンが出る(以前の縦一覧+
          右下固定ボタンから、パン/ピンチズーム可能な円環ツリーへ全面刷新した)。 */}
      <div className="sd-fs-body sd-sktree-body" ref={viewportRef}>
        <div className="sd-sktree-viewport"
          onWheel={onWheel} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
          <div className="sd-sktree-canvas" style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
            transition: panAnimating ? "transform .36s cubic-bezier(.22,.85,.3,1)" : "none",
          }}>
            <svg className="sd-sktree-lines">
              {links.map((l) => (
                <path key={l.id} className={`sd-sktree-link ${l.state} ${l.related ? "related" : ""}`} d={l.d} style={{ "--cn": l.color }} />
              ))}
              {/* 選んだスキルの前提(→自分)・依存先(自分→)だけを明るく太い線で上書きして
                  目立たせる。入り組んだ配線の中でも、今どこと繋がっているかが一目で分かる
                  ようにする(「前提のスキルが見えない」という指摘への対応)。 */}
              {selId && links.filter((l) => l.from === selId || l.to === selId).map((l) => (
                <path key={`hl-${l.id}`} className="sd-sktree-link highlight" d={l.d} />
              ))}
            </svg>
            {SKILL_CATS.map((c) => {
              const m = SK_CAT_META[c];
              const centroid = SKILL_LAYOUT.catCentroid[c] || { x: 0, y: 0 };
              // ラベルは系統ノード群の重心のさらに外側(中心から見て同じ向きの少し先)に
              // 置き、ノード本体と重なりにくくする。
              const cd = Math.max(1, Math.hypot(centroid.x, centroid.y));
              const x = centroid.x * (1 + 30 / cd), y = centroid.y * (1 + 30 / cd);
              const Icon = m.icon;
              return (
                <div key={c} className="sd-sktree-catlabel" style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)`, color: m.color }}>
                  <Icon size={12} /><span>{c}</span>
                </div>
              );
            })}
            {SKILL_TREE.map((s) => {
              const p = SKILL_LAYOUT.pos[s.id];
              if (!p) return null;
              const o = !!skills[s.id];
              const r = skillPrereqsMet(s, skills) && skillUnlocked(s, meta);
              const b = !o && r && shards >= s.cost;
              const Icon = skillIconFor(s);
              const color = SK_CAT_META[s.cat]?.color;
              // 名前ラベルは「親→自分(根は中心→自分)」の方向に沿って少し外側へ置く。
              // 非対称な配置なので、固定の角度ではなく実際の配線の向きを使う。
              const par = SKILL_LAYOUT.parentOf[s.id];
              const pp = par ? SKILL_LAYOUT.pos[par] : { x: 0, y: 0 };
              const ddx = p.x - pp.x, ddy = p.y - pp.y;
              const dlen = Math.max(1, Math.hypot(ddx, ddy));
              const lx = p.x + (ddx / dlen) * 22, ly = p.y + (ddy / dlen) * 22;
              return (
                <React.Fragment key={s.id}>
                  <button type="button"
                    className={`sd-sktree-node ${o ? "owned" : b ? "buyable" : !r ? "locked" : ""} ${s.id === selId ? "sel" : ""}`}
                    style={{ left: `calc(50% + ${p.x}px)`, top: `calc(50% + ${p.y}px)`, "--cn": color }}
                    aria-label={s.name} data-skill={s.id}
                    onClick={() => setSelId(s.id)}>
                    <Icon size={18} />
                    {!o && r && (
                      <span className={`sd-sktree-cost ${b ? "buyable" : ""}`}>{s.cost}</span>
                    )}
                    {/* 複数の前提(reqAll)があるロック中スキルは、いくつ満たしたかをバッジに出す
                        (姉妹作ダンジョンローグの「何が足りないか分からない」対策を参考に追加。
                        深海戦航はスキル名を隠す「???」演出が無いため、ネタバレの心配なく
                        そのまま表示できる)。 */}
                    {!o && !r && s.reqAll && s.reqAll.length > 1 && (
                      <span className="sd-sktree-cost prereq">
                        {s.reqAll.filter((id) => skills[id]).length}/{s.reqAll.length}
                      </span>
                    )}
                  </button>
                  <div className={`sd-sktree-label ${o ? "owned" : !r ? "locked" : ""}`}
                    style={{ left: `calc(50% + ${lx}px)`, top: `calc(50% + ${ly}px)`, "--cn": color }}>
                    {s.name}
                  </div>
                </React.Fragment>
              );
            })}
            <div className="sd-sktree-hub"><Waves size={18} /></div>
          </div>
          {/* カテゴリのクイックジャンプ(アイコンのみ)。タブバーは廃止済みなので、
              代わりにこの小さなアイコン列でその系統の辺りまで画面を寄せられるようにする。 */}
          <div className="sd-sktree-cats">
            {SKILL_CATS.map((c) => {
              const Icon = SK_CAT_META[c]?.icon;
              return (
                <button key={c} type="button" style={{ "--cn": SK_CAT_META[c]?.color }}
                  aria-label={c} onClick={() => jumpToCat(c)}>
                  <Icon size={14} />
                </button>
              );
            })}
          </div>
          <div className="sd-sktree-zoom">
            <button type="button" onClick={() => zoomBy(1.25)} aria-label="拡大">+</button>
            <button type="button" onClick={() => zoomBy(0.8)} aria-label="縮小">−</button>
            <button type="button" onClick={resetView} aria-label="中心へ">⌖</button>
          </div>
          <div className="sd-sktree-hint">タップで選択 ／ 二本指で拡大縮小・移動</div>
        </div>
      </div>

      {/* 選択中スキルの詳細(下部シート)。決定ボタンをここへ集約し、以前あった
          画面右端固定の「習得する」ボタンは廃止した。 */}
      {sel && (
        <div className="sd-sktree-detail">
          <div className="sk-detail-head">
            <span className="sk-detail-icon" style={{ "--cn": SK_CAT_META[sel.cat]?.color }}>{SelIcon && <SelIcon size={17} />}</span>
            <div className="sk-mid" style={{ flex: 1 }}>
              <div className="sk-name" style={{ fontSize: 13, fontWeight: 700 }}>{sel.name}</div>
              <div className="sk-cat-chip" style={{ "--cn": SK_CAT_META[sel.cat]?.color }}>{sel.cat}</div>
            </div>
            <button className="sd-btn sm" onClick={() => setSelId(null)}><X size={13} /></button>
          </div>
          <div className="sk-desc">{sel.desc}</div>
          {/* 前提は習得済み・購入可能でも常に表示する(以前はロック中=未達成の時だけ
              出ていたため、既に満たしたスキルの前提が何だったか分からなくなっていた)。
              名前をタップすると、その前提スキルの位置まで画面を寄せて選択する
              (非対称な配置だと前提スキルが画面外にあることがあるため)。 */}
          {(sel.req || sel.reqAll) && (
            <div className="sk-desc dim" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 }}>
              <span>前提:</span>
              {skillPrereqList(sel, skills).map((p, i) => (
                <React.Fragment key={p.id}>
                  {i > 0 && <span>+</span>}
                  <button type="button" className={`sk-prereq-btn ${p.owned ? "owned" : ""}`} onClick={() => jumpToSkill(p.id)}>
                    {p.name}{p.owned ? "(習得済)" : "(未習得)"}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}
          {!skillUnlocked(sel, meta) && (
            <div className="sk-desc dim">{skillUnlockText(sel)}</div>
          )}
          <div className="sk-detail-actions">
            <div className={`sk-cost ${owned ? "owned" : ""}`} style={{ marginRight: "auto" }}>{owned ? "習得済み" : `${sel.cost} 片`}</div>
            <button className="sd-btn pri fs-primary" disabled={!buyable}
              onClick={() => { if (buyable) onBuy(sel.id); }}>
              {owned ? "習得済み" : "習得する"}
            </button>
          </div>
        </div>
      )}

      {tabBar}
    </div>
  );
}

/* ============================================================
   設定オーバーレイ
============================================================ */
// 開発者の他アプリ紹介(App Store の開発者ページ。姉妹作「ダンジョンローグ」等が並ぶ)
const DEVELOPER_URL = "https://apps.apple.com/developer/eiki-ogawa/id1701253076";
// SettingsOverlay の内側に閉じ込めた関数コンポーネントとして定義すると、親の再レンダーの
// たびに「新しいコンポーネント型」とみなされて毎回アンマウント/再マウントされてしまい
// (スライダーの参照が毎回作り直される)、片方のスライダーを操作した直後にもう片方を
// 操作しても反応しないという不具合になる。モジュールスコープに出して型を安定させる。
// ほかのアプリの札。タップすると App Store のページを開く(どのアプリを開いたかを計測に送る)
function OtherAppCard({ app, bridge }) {
  const open = () => {
    bridge("progress", { event: "other_app_open", app: app.slug, from: "settings" });
    bridge("openURL", appStoreUrlOf(app));
  };
  const wide = app.shotShape === "wide";
  return (
    <button type="button" className="sd-other-app" data-app={app.slug} onClick={open}
      style={{ display: "block", width: "100%", textAlign: "left", padding: 12, borderRadius: 10, cursor: "pointer",
        background: "rgba(79,214,232,.05)", border: "1px solid rgba(79,214,232,.22)", color: "var(--ink)", font: "inherit" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <img src={app.icon} alt="" width={44} height={44} style={{ borderRadius: 10, flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{app.name}</div>
          <div style={{ fontSize: 11, color: "var(--ink-dim)" }}>{app.genre}</div>
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: "var(--amber)", margin: "10px 0 6px", fontWeight: 700 }}>{app.catch}</div>
      <div style={{ display: wide ? "block" : "flex", gap: 10, alignItems: "flex-start" }}>
        <div className="sd-other-points" style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4 }}>
          {app.points.map((t) => <span key={t} style={{ fontSize: 12, lineHeight: 1.6, color: "var(--ink-dim)" }}>・{t}</span>)}
        </div>
        <img src={app.shot} alt="" style={wide ? { display: "block", width: "100%", borderRadius: 6, marginTop: 8 } : { width: 78, borderRadius: 6, flexShrink: 0 }} />
      </div>
      <div style={{ marginTop: 10, textAlign: "center", fontSize: 12.5, color: "var(--cyan)", border: "1px solid rgba(79,214,232,.4)", borderRadius: 6, padding: "7px 0" }}>
        App Store で見る
      </div>
    </button>
  );
}

function VolumeRow({ label, value, onChange }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--ink-dim)", marginBottom: 4 }}>
        <span>{label}</span>
        <span style={{ fontFamily: "var(--mono)" }}>{value == null ? "…" : `${value}%`}</span>
      </div>
      <input type="range" min={0} max={100} value={value ?? 70}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: "var(--cyan)" }} />
    </div>
  );
}
function SettingsOverlay({ meta, setMeta, tabBar }) {
  const bridge = (name, body) => { try { window.webkit?.messageHandlers?.[name]?.postMessage?.(body ?? {}); } catch (e) {} };
  // BGM・効果音は別々の音量を持つ。実体はネイティブ側 AudioManager.shared の
  // bgmVolume/seVolume。音量調整はこの設定画面に一本化している(かつてあった画面右下の
  // 音量フローティングボタンは、画面内の他のボタンと重なって押せなくなることが
  // あったため廃止した)。null = 取得できるまでの間。
  const [bgmVolume, setBgmVolume] = useState(null);
  const [seVolume, setSeVolume] = useState(null);
  useEffect(() => {
    window.__onVolumeChanged__ = (bgm, se) => { setBgmVolume(bgm); setSeVolume(se); };
    bridge("settings", { action: "getVolume" });
    return () => { delete window.__onVolumeChanged__; };
  }, []);
  const changeVolume = (track, v) => {
    if (track === "se") setSeVolume(v); else setBgmVolume(v);
    bridge("settings", { action: "setVolume", track, value: v });
  };
  return (
    <div className="sd-fs-root sd-fs-meta">
      <div className="sd-fs-top">
        <h2>設 定</h2>
        <div className="sd-sub" style={{ margin: "6px 0 0" }}>観測コンソール — 深海戦航</div>
      </div>
      <div className="sd-fs-body">
        <div className="sd-lab">音量</div>
        <div style={{ margin: "6px 0 10px" }}>
          <VolumeRow label="BGM" value={bgmVolume} onChange={(v) => changeVolume("bgm", v)} />
          <VolumeRow label="効果音(SE)" value={seVolume} onChange={(v) => changeVolume("se", v)} />
        </div>
        <div className="sd-lab" style={{ marginTop: 6 }}>保護設定(該当する物を自動でロックする)</div>
        <div className="sd-toggle">
          <span className="tl">レア(☆☆☆)以上を自動でロック</span>
          <button className={meta?.protectRare ? "on" : ""}
            onClick={() => setMeta((prev) => {
              const m = { ...prev, protectRare: !prev.protectRare };
              saveMeta(m);
              return m;
            })}>
            {meta?.protectRare ? "ON" : "OFF"}
          </button>
        </div>
        <div className="sd-toggle">
          <span className="tl">回復・冷却の消耗品をロック</span>
          <button className={meta?.protectHeals ? "on" : ""}
            onClick={() => setMeta((prev) => {
              const m = { ...prev, protectHeals: !prev.protectHeals };
              saveMeta(m);
              return m;
            })}>
            {meta?.protectHeals ? "ON" : "OFF"}
          </button>
        </div>
        <div className="sd-sub" style={{ margin: "4px 0 14px", fontSize: 12 }}>今持っている物には遡って効きません。</div>
        <div className="sd-lab" style={{ marginTop: 6 }}>確認</div>
        <div className="sd-toggle">
          <span className="tl">拾い忘れの確認<br />
            <span style={{ fontSize: 11.5, color: "var(--ink-dimmer)" }}>(戦利品が残ったまま進むとき)</span>
          </span>
          <button className={meta?.confirmLeaveDrops !== false ? "on" : ""}
            onClick={() => setMeta((prev) => {
              const m = { ...prev, confirmLeaveDrops: prev.confirmLeaveDrops === false };
              saveMeta(m);
              return m;
            })}>
            {meta?.confirmLeaveDrops !== false ? "ON" : "OFF"}
          </button>
        </div>
        <div className="sd-sub" style={{ margin: "4px 0 14px", fontSize: 12 }}>OFFなら確認なしで置いていきます。</div>
        {DEBUG && (
          <>
            <div className="sd-lab" style={{ marginTop: 6 }}>🛠 デバッグ(この端末限定)</div>
            <div className="sd-sub" style={{ margin: "4px 0 10px", fontSize: 12 }}>
              本番の端末には表示されません。各ボタンは即時に保存されます。
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
              <button className="sd-btn sm" onClick={() => setMeta((prev) => {
                const m = { ...prev, shards: (prev.shards || 0) + 9999 };
                saveMeta(m);
                return m;
              })}>残響片 +9999</button>
              <button className="sd-btn sm" onClick={() => setMeta((prev) => {
                const m = { ...prev, roster: Object.keys(CREW_TYPES) };
                saveMeta(m);
                return m;
              })}>クルー職を全8種、名簿に追加</button>
              <button className="sd-btn sm" onClick={() => setMeta((prev) => {
                const m = { ...prev, skills: Object.fromEntries(SKILL_TREE.map((s) => [s.id, true])) };
                saveMeta(m);
                return m;
              })}>スキルを全て解放</button>
            </div>
          </>
        )}
        <div className="sd-other-apps" style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, color: "var(--ink-dim)", marginBottom: 4 }}>ほかのアプリ</div>
          <div style={{ fontSize: 11.5, color: "var(--ink-dimmer)", marginBottom: 8 }}>同じ開発者のゲームです。タップすると App Store が開きます。</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {OTHER_APPS.map((app) => <OtherAppCard key={app.slug} app={app} bridge={bridge} />)}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button className="sd-btn sm" onClick={() => bridge("requestReview")}>このアプリを評価する</button>
          <button className="sd-btn sm" onClick={() => bridge("privacy", { action: "policy" })}>プライバシーポリシー</button>
          <button className="sd-btn sm" onClick={() => bridge("openURL", DEVELOPER_URL)}>他のアプリも見る</button>
        </div>
        <div className="sd-sub" style={{ marginTop: 14, fontSize: 12, color: "var(--ink-dimmer)", lineHeight: 1.8 }}>
          進行データはこの端末に保存されます。アプリを削除すると失われます。
        </div>
      </div>
      {tabBar}
    </div>
  );
}

/* ============================================================
   遊び方 ― タブ分けしたヘルプ(ダンジョンローグの遊び方画面を参考にした構成)。
   クルー職/戦闘/装備・強化/アイテム・レア度/帰還と継承/潜航の進め方の6タブに分け、
   数値まで含めた細かい仕様を記載する。タブを切り替えても枠の高さは変わらない
   (スキルツリーと同じ固定高さ + 下部タブ切り替えのパターン)。
============================================================ */
function HelpSection({ title, children }) {
  return (
    <div style={{ marginBottom: 20 }}>
      <div className="sd-lab" style={{ fontSize: 12, color: "var(--cyan)" }}>{title}</div>
      <div style={{ marginTop: 8 }}>{children}</div>
    </div>
  );
}
const HELP_TABS = [
  { id: "crew", label: "クルー職", icon: Anchor },
  { id: "battle", label: "戦闘", icon: Crosshair },
  { id: "gear", label: "装備・鍛冶", icon: Shield },
  { id: "item", label: "アイテム", icon: Package },
  { id: "return", label: "帰還と継承", icon: Compass },
  { id: "dive", label: "潜航の進め方", icon: Waves },
];
// 消耗品の種類(kind)ごとの表示ラベル。「遊び方」④アイテムタブの分類表示にのみ使う。
const ITEM_KIND_LABEL = {
  heal: "回復(単体)", healAll: "回復(全体)", cd: "スキル回復", bomb: "攻撃",
  guard: "防御", shards: "残響片", carrySlot: "ストレージ拡張", specimen: "標本",
};
function HelpOverlay({ tabBar }) {
  const [helpTab, setHelpTab] = useState(HELP_TABS[0].id);
  return (
    <div className="sd-fs-root sd-fs-meta">
      <div className="sd-fs-top">
        <h2>遊 び 方</h2>
        <div className="sd-sub" style={{ margin: "6px 0 0" }}>下のタブを切り替えて読みたい項目を選んでください。</div>
      </div>
      <div className="sd-fs-body sd-fs-body-precats">
        {helpTab === "crew" && (
          <>
            <HelpSection title="出航編成はどう決まるか">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・連れて行くクルーは<b style={{ color: "var(--ink)" }}>潜航開始時に名簿から無作為に選ばれます</b>(プレイヤーが手動で選ぶ方式ではありません)。名簿に登録されている職種が多いほど、毎回違う顔ぶれで出航することになります。</div>
                <div>・名簿の母集団は、<b style={{ color: "var(--ink)" }}>常設の基本3職(銛撃手・医療士・観測士)</b>と、<b style={{ color: "var(--ink)" }}>潜航中の救難信号で見つけて加入させた職種</b>です(下記「救難信号」参照)。見つけた職種は以後ずっと名簿に残り、抽選対象になります。</div>
                <div>・連れて行ける人数(編成枠)は既定3人で、スキルツリー「編成拡大I〜V」でひとりずつ最大8人まで広げられます。名簿の職種数が編成枠より少ない場合は、足りない分は<b style={{ color: "var(--ink)" }}>空席</b>のまま出航します(空席は潜航中に救難信号で見つけた人を迎え入れる枠として使えます)。</div>
                <div>・出航する人数は、出航編成の画面で、スキル「編成拡大」で広げた上限までの範囲で選べます。少ない人数で出航すると、途中の救難信号で加わるのもその人数までです。</div>
                <div>・隊の人数が増えるほど、<b style={{ color: "var(--ink)" }}>敵と主の最大HPも増えます</b>(3人のときを1倍として、{[4, 5, 6, 7, 8].map((n) => `${n}人で約${enemyScale(n).toFixed(1)}倍`).join("、")})。4人目からは、敵が同じ手番にもう一度攻撃する(追撃)ことがあります(1人増えるごとに8%、8人で40%)。敵の1撃の強さと装甲、出現する数は人数では変わりません。魚雷のダメージは、敵のHPと同じ倍率で増えます。HPの倍率は、その戦闘が始まる時に隊にいるクルーで数えます(空席は数えません)。</div>
                <div>・結果が気に入らない時は、出航編成画面の「再抽選」ボタンで残響片{CREW_REROLL_COST}を払って選び直せます(回数制限はありませんが、残響片が足りないと押せません)。</div>
              </div>
            </HelpSection>
            <HelpSection title="クルー職ごとの効果(全8種)">
              <div className="sd-sub" style={{ marginBottom: 10 }}>
                クルーは職種ごとに使う属性・役割・技(スキル)が決まっています。誰が出航に選ばれても活躍できるよう、全職種の役割を把握しておきましょう。
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {Object.entries(CREW_TYPES).map(([id, t]) => (
                  <div key={id} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: "9px 12px", background: "rgba(6,14,24,.6)" }}>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                      <span style={{ fontSize: 12.5, fontWeight: 700 }}>{t.label}</span>
                      <span style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)" }}>{t.role} ・ {t.dmg}属性</span>
                    </div>
                    <div className="sd-sub" style={{ margin: "4px 0 0" }}>{t.desc}</div>
                    <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--amber)", marginTop: 4 }}>
                      技: {t.skill.name}(再使用まで{t.skill.cd}ターン) — {t.skill.desc}
                    </div>
                  </div>
                ))}
              </div>
            </HelpSection>
          </>
        )}

        {helpTab === "battle" && (
          <>
            <HelpSection title="戦闘の進め方">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・生存しているクルーが上から順に1体ずつ行動します。「攻撃」(通常攻撃)か「技」(スキル、使うとクールダウンに入る)のどちらかを選んでください。</div>
                <div>・自分(クルー全員)が1巡行動すると、必ず敵の番が1巡返ってきます。この繰り返しを「ターン」として数えます。</div>
                <div>・敵を全員倒せば勝利。逆に隊員全員が戦闘不能になると、その回の潜航は全滅で終わります。</div>
                <div>・<b style={{ color: "var(--ink)" }}>敵や味方のカードをタップ</b>すると、HP・攻撃力・弱点/耐性・バフの効果量と残りターン・状態異常・技の説明をまとめて確認できます(技を選んで照準中のときは、敵のタップは攻撃対象の選択になります)。</div>
              </div>
            </HelpSection>
            <HelpSection title="属性の相性(弱点・耐性)">
              <div className="sd-sub" style={{ marginBottom: 8 }}>
                敵は<b style={{ color: "var(--ink)" }}>徹甲・熱量・電磁・音響・生体</b>の5属性のうち、弱点・耐性を持つことがあります。
              </div>
              <table className="sd-tbl">
                <thead><tr><th>相性</th><th>ダメージ倍率</th></tr></thead>
                <tbody>
                  <tr><td style={{ color: "var(--amber)" }}>弱点を突く</td><td>×{AFF_W.toFixed(2)}</td></tr>
                  <tr><td>等倍</td><td>×1.00</td></tr>
                  <tr><td style={{ color: "var(--ink-dimmer)" }}>耐性がある</td><td>×{AFF_R.toFixed(2)}</td></tr>
                </tbody>
              </table>
              <div className="sd-sub" style={{ marginTop: 10 }}>
                弱点・耐性は「走査」(観測士のスキルや、その属性で攻撃が命中した時に少しずつ)しないと表示されません。分からない属性は「未走査」と出ます。一度判明した弱点・耐性は観測記録(図鑑)に永続保存され、同じ種と再会した時も引き継がれます。
              </div>
            </HelpSection>
            <HelpSection title="状態異常など">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・<b style={{ color: "var(--ink)" }}>麻痺</b>: その間、行動できません。麻痺が解けた直後の数ターンは麻痺耐性が付き、連続では麻痺しません。</div>
                <div>・<b style={{ color: "var(--ink)" }}>燃焼・毒</b>: 毎ターン継続ダメージを受けます。</div>
                <div>・<b style={{ color: "var(--ink)" }}>ガード</b>: 一部の技・遺物で被ダメージが一時的に下がります。</div>
                <div>・<b style={{ color: "var(--ink)" }}>攻撃力バフの重ねがけ</b>: 人魚の祝福・共鳴者の深層共鳴の攻撃力上昇は、同時に受けても<b style={{ color: "var(--ink)" }}>足し算されません</b>。効果量(%)と残りターンをそれぞれ比べ、<b style={{ color: "var(--ink)" }}>高いほう・長いほうが残ります</b>(例: 祝福+25%・残り6ターン中に深層共鳴+30%・3ターンを受けると、+30%・残り6ターン)。弱いバフを後から受けても、今のバフが弱まることはありません。例外として遺物「乗員通信網」だけは、仲間が倒れるたびに+20%ずつ上乗せされます(上限+60%)。</div>
                <div>・敵カードのタグに、現在付いている状態異常が表示されます。</div>
              </div>
            </HelpSection>
          </>
        )}

        {helpTab === "gear" && (
          <>
            <HelpSection title="装備はいつ整えるか">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・<b style={{ color: "var(--ink)" }}>出航編成</b>で連れて行くクルーを選ぶ時(装備そのものはここでは選べず、収納から管理します)。</div>
                <div>・<b style={{ color: "var(--ink)" }}>各レイヤー最初の戦闘の前</b>には必ず「準備」画面が挟まり、装備・収納を自由に開いて整えられます。</div>
                <div>・残骸・補給・行商などの<b style={{ color: "var(--ink)" }}>イベントノード</b>でも、戦闘中でなければいつでも装備・収納を開けます。</div>
                <div>・<b style={{ color: "var(--danger)" }}>戦闘中は消耗品のみ使用可能</b>で、装備の着脱・入れ替えはできません。戦う前に整えておいてください。</div>
                <div>・装備には<b style={{ color: "var(--ink)" }}>耐圧服/増幅器(同じ1枠を取り合う)</b>と<b style={{ color: "var(--ink)" }}>武器(独立した別枠)</b>があり、両方同時に装備できます。</div>
                <div>・クルーカードを見た目のまま並び替えたり、装備一式(耐圧服/増幅器・武器の両方。片方だけ入れ替えたい時も使えます)をまとめて入れ替えたい時は、収納画面下部の「並び替え」「交換」アイコンでモードを選んでから、2人を順にタップするかドラッグ&ドロップしてください(モードを選んでいない間はタップ・ドラッグしても何も起きません)。</div>
                <div>・瀕死のクルーから高HP装備を外す・弱い装備に入れ替えるなど、<b style={{ color: "var(--danger)" }}>その場で戦闘不能になってしまう変更は拒否されます</b>(「HPが足りないため…」と案内が出ます)。意図せず気絶させてしまう事故を防ぐための安全装置なので、先に回復してから整え直してください。</div>
              </div>
            </HelpSection>
            <HelpSection title="鍛冶(素材で装備を永久に鍛える)">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・遺物は潜航中その場で使う力ですが、持ち帰る(帰還・全滅が確定する)と自動で<b style={{ color: "var(--ink)" }}>強化素材</b>という数へ変わります(レア度が高いほど多く変わる)。下部タブ「鍛冶」で<b style={{ color: "var(--ink)" }}>先に強化したい装備(武器・防具)を選び</b>、この強化素材や<b style={{ color: "var(--ink)" }}>回復キット等の消耗品</b>を複数まとめて選んで一度に消費できます(異層コア・標本・残響片そのものは対象外)。</div>
                <div>・強化素材は1個、消耗品はレア度が高いほど(☆の数だけ)多くの量に換算されますが、<b style={{ color: "var(--ink)" }}>レベルが上がるほど次のレベルに必要な量そのものが増えていく</b>ため、上位レベルは1個では届かず複数の素材を束ねて使う必要があります。使った分が足りずレベルが上がらなかった場合も、その分の進捗は次に素材を使う時まで無駄にならず持ち越されます。レベルは最大{FORGE_LV_MAX}まで、1レベルにつき対象装備のHP・攻撃・防御が+{Math.round(FORGE_BONUS_PER * 100)}%(上限で合計+{Math.round(FORGE_LV_MAX * FORGE_BONUS_PER * 100)}%)されますが、最大まで鍛えるにはかなりの量の素材が必要で、何度も潜航を繰り返して少しずつ育てていく長期的な目標です。</div>
                <div>・鍛冶で上がったレベルはその装備そのものに永続で残り、以後どの潜航に持ち出しても、誰が装備しても引き継がれます。</div>
                <div>・クルーの編成は潜航開始時に名簿からランダムに決まり、個々のクルーが永続で強くなることはありません。最大HPを底上げしたい場合は、下部タブ「スキル」の生存系スキル(耐圧殻など)を育ててください。ボスを倒すだけでは最大HPも継承枠も増えません。</div>
              </div>
            </HelpSection>
          </>
        )}

        {helpTab === "item" && (
          <>
            <HelpSection title="消耗品の種類">
              <div className="sd-sub" style={{ marginBottom: 8 }}>
                戦闘に勝つ・残骸を漁る・行商で交換する、といった行動で装備・消耗品・遺物のいずれかが手に入ります。
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {Object.entries(CONSUMABLES).filter(([id]) => id !== "specimen").map(([id, c]) => (
                  <div key={id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 10px", background: "rgba(6,14,24,.5)", borderRadius: 8 }}>
                    <Icon assetId={c.asset} size={18} color="var(--cyan)" />
                    <div style={{ minWidth: 66, fontSize: 11, fontWeight: 700 }}>{c.label}</div>
                    <span style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)", border: "1px solid var(--line-2)", borderRadius: 6, padding: "1px 6px", flexShrink: 0 }}>
                      {ITEM_KIND_LABEL[c.kind] || c.kind}
                    </span>
                    <div style={{ fontSize: 12, color: "var(--ink-dim)", flex: 1 }}>{c.desc}</div>
                  </div>
                ))}
              </div>
            </HelpSection>
            <HelpSection title="レア度">
              <div className="sd-sub" style={{ marginBottom: 8 }}>
                装備(耐圧服/増幅器/武器)と遺物には5段階のレア度があります。レア度が高いほど性能が良く、深い海域ほど高レアが出やすくなります。クルーは今のところ全員☆1で、レア度の違いはありません。深い場所の救難信号で出会うクルーほど能力が高くなります。
              </div>
              <table className="sd-tbl">
                <thead><tr><th>レア度</th><th>基礎性能倍率</th></tr></thead>
                <tbody>
                  {RARITIES.map((r) => (
                    <tr key={r.id}>
                      <td style={{ color: r.color }}>{r.label}</td>
                      <td style={{ color: "var(--ink-dim)" }}>×{r.mult.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="sd-sub" style={{ marginTop: 10 }}>
                一部の強力な遺物は、深い海域に到達するまで出現しません(例: 海域4以降/海域7以降でのみ解禁される遺物があります)。
              </div>
            </HelpSection>
          </>
        )}

        {helpTab === "return" && (
          <>
            <HelpSection title="帰還(自主的に潜航を切り上げる)">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・画面下の「母船へ帰還」(または収納画面の「潜航をやめて母船へ戻る」)を選ぶと、その時点で持っている物を確認したうえで<b style={{ color: "var(--cyan)" }}>帰還</b>できます。無理に深追いせず、成果を確定させて引き返す選択肢です。</div>
                <div>・帰還すると、持ち帰り枠(下記)の上限まで装備・消耗品・遺物が船のストレージへ入ります。装備・消耗品はそのまま次の潜航に持ち出せますが、<b style={{ color: "var(--ink)" }}>遺物は鍛冶の素材になります</b>(下記「船内ストレージとチェックポイント」参照)。船に戻った直後は専用の「帰還」画面で、何を持ち帰ったかを確認できます。</div>
                <div>・帰還は全滅ではないので、ペナルティはありません。次の潜航も、それまでに突破した海域のチェックポイントから始まります。</div>
                <div>・ただし、潜航開始時に無料で支給される救命キットなどは、その潜航限定の安全網です。使わずに残っていても船へは持ち帰れません。</div>
              </div>
            </HelpSection>
            <HelpSection title="全滅した場合">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・隊員全員が戦闘不能になると全滅です。持ち帰れる物は限られますが、<b style={{ color: "var(--ink)" }}>ロックした装備・遺物</b>が優先して選ばれます。</div>
                <div>・ロック設定は「設定」タブでまとめて切り替えられます(レア以上/回復品を自動でロック)。ロックは拾った時点で効くだけで、既に持っている物には遡って効きません。</div>
                <div>・全員が戦闘不能になった瞬間、広告を見れば隊を全快で復活させられる「復活オファー」画面が出ることがあります(1日の残り回数まで。使い切っていたり広告が読み込めない時はそのまま全滅になります)。</div>
              </div>
            </HelpSection>
            <HelpSection title="広告でできること">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・<b style={{ color: "var(--ink)" }}>復活</b>: 全滅直後の「復活オファー」画面で広告を見ると、隊を全快状態で復活させて戦闘を続けられます。</div>
                <div>・<b style={{ color: "var(--ink)" }}>物資を2倍</b>: 戦闘勝利後の戦利品に残響片(記憶結晶。異常個体の捕獲・まれに通常の戦闘・各海域の主を初めて倒した時に手に入る)や異層コアが含まれていると、検出のポップアップが出ます。広告を見ると、追加の戦利品がもう1セット手に入ります。海域を突破した時(ボス撃破)も、主の戦利品(装備・遺物)をもう1セットもらえます。</div>
                <div>・<b style={{ color: "var(--ink)" }}>祠の報酬を2倍</b>: 珊瑚の祠で灯り海月をすくったあと、広告を見ると潮の真珠がもう1つもらえます。</div>
                <div>・復活・2倍物資はそれぞれ独立して1日分の回数制限があります(復活6回・2倍物資5回)。祠の報酬2倍は、2倍物資と同じ5回の中から使います。回数は日付が変わるとリセットされます。</div>
              </div>
            </HelpSection>
            <HelpSection title="珊瑚の祠">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・メイン画面の「珊瑚の祠」には、朝(5:00〜11:00)・昼(11:00〜17:00)・夜(17:00〜翌5:00)に1回ずつ挑戦できます(日本時間)。潜航の途中でも入れます。</div>
                <div>・灯り海月をすくうと<b style={{ color: "var(--ink)" }}>潮の真珠</b>が1つもらえ、<b style={{ color: "var(--ink)" }}>持出枠+1</b>か<b style={{ color: "var(--ink)" }}>残響片+1</b>に変えられます。持出枠が上限({CARRY_SLOT_MAX}枠)のときは、持出枠の代わりに強化素材+{CORE_OVERFLOW_MATERIAL}になります。</div>
              </div>
            </HelpSection>
            <HelpSection title="船内ストレージとチェックポイント">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・帰還・全滅で持ち帰った物は、種類を問わず<b style={{ color: "var(--ink)" }}>船内ストレージ</b>(下部タブ「倉庫」、既定50点)へまとめて入ります。上限はスキルツリー「船倉拡張」でさらに広げられます。</div>
                <div>・潜航を始める時は、出航編成画面でストレージの中身(装備・消耗品)をタップして今回持ち出す物を選べます(<b style={{ color: "var(--ink)" }}>決まった枠数</b>まで。「ストレージ持出枠」の数)。何も選び直さなければ、スコアの高い物から自動で選ばれた推奨の組み合わせのまま出航します。選ばれなかった残りはそのままストレージに残り、次の機会に持ち出せます。</div>
                <div>・<b style={{ color: "var(--ink)" }}>遺物はここに含まれません</b>。遺物は毎回の潜航で見つけた物をその場で装着する一回限りの力で、持ち帰る(帰還・全滅が確定する)と自動で<b style={{ color: "var(--ink)" }}>強化素材</b>(下部タブ「鍛冶」で装備を永久強化する数値)に変わります。倉庫に遺物そのものが並ぶことはありません。</div>
                <div>・持出枠(装備・消耗品側)は<b style={{ color: "var(--ink)" }}>異層コア</b>(異常個体からのみ入手)を拾った時か、珊瑚の祠の報酬で選んだ時だけ永続的に+1されます({CARRY_SLOT_MAX}枠まで。上限後のコアは強化素材+{CORE_OVERFLOW_MATERIAL}に変わります)。ボスを倒すだけでは増えません。</div>
                <div>・海域の主(ボス)を初めて倒すと、その海域がチェックポイントになります。以後、帰還・全滅のどちらで中断しても、次はそのチェックポイントから再開できます。</div>
                <div>・船の中(タイトル・帰還後)では、下部タブからいつでも「鍛冶」「倉庫」「スキル」「図鑑」「設定」を開けます。潜航中もタブは常に固定表示されているので、深く潜る前にいつでも準備を整え直せます。</div>
              </div>
            </HelpSection>
          </>
        )}

        {helpTab === "dive" && (
          <>
            <HelpSection title="深度と海域の構造">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・深度は1〜100まであり、10進むごとに1つの海域(全10海域)を突破したことになります。</div>
                <div>・1つの深度(レイヤー)は3つのノード(交戦 → 道中イベントまたは交戦 → 交戦)からなり、各海域の最後(深度10・20…)は必ず<b style={{ color: "var(--amber)" }}>主(ボス)</b>です。</div>
                <div>・遺物は隊全体にかかる常時効果、装備はクルー1人につき1つ(耐圧服/増幅器と武器は別枠)、消耗品は収納から使う一度きりの道具です。</div>
                <div>・迷ったら、まずは装備を整え、弱点が分かっている敵から狙い、危なくなったら医療士で立て直す — の繰り返しでOKです。無理そうなら帰還して仕切り直しましょう。</div>
              </div>
            </HelpSection>
            <HelpSection title="道中で出会うイベント">
              <div className="sd-sub" style={{ marginBottom: 10 }}>
                交戦と交戦の間には、戦闘以外のイベントノードに立ち寄ることがあります。種類はランダムで、深く潜るほど多彩な場所に出会えます。
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {[
                  { label: "残骸", desc: "「調査する」で装備・遺物・消耗品のいずれかが手に入り、高レアが出やすい地点です。遺物が出た時は救難信号と同じく3点の候補から1点だけ選んで持ち帰ります(残り2点は失われます)。" },
                  { label: "補給", desc: "「隊を休ませる」で隊全体のHPを約45%回復し、戦闘不能者も復帰します(遺物「漂流の錨」でさらに回復量増加)。まれに消耗品もおまけで手に入ります。" },
                  { label: "廃品回収", desc: "ロックしていない収納品を1つ選んで分解し、鉄屑に変えられます。鉄屑はこの潜航限定の資源で、全滅すると失われます(帰還時は持ち帰れません)。レアな品ほど多く戻ります。" },
                  { label: "行商", desc: "廃品回収で貯めた鉄屑を使って、回復キットなどの消耗品と交換できます(スキル「行商の顔なじみ/信用」で割引)。" },
                  { label: "関所", desc: "収納品(ロック中のものを除く)を1つ捧げると無傷で通過できます。何も捧げず強行突破すると、隊全員が被ダメージ(スキル「関所の心得」で軽減、戦闘不能にはなりません)。" },
                  { label: "人魚", desc: "出会うと隊全体に一定ターンの攻撃力上昇の祝福がかかります(スキル「人魚との縁/誓約」で効果量・持続ターンが伸びます)。" },
                  { label: "救難信号", desc: "3人の候補から1人だけ選んで隊に迎え入れられます。隊にいる職種は候補に出ません(同じ職種は1人まで)。迎え入れた職種は名簿に永続登録され、以後の出航編成の抽選対象になります(名簿を増やす主な手段です)。出現率はスキル「救難感度I/II」で上がります。全8職種が隊にそろっている間は救難信号は現れず、代わりにほかの地点に出会います。隊が満員のときは誰かと交代になり、装備は新しいクルーが引き継ぎます。" },
                ].map((n) => (
                  <div key={n.label} style={{ display: "flex", gap: 10, padding: "7px 10px", background: "rgba(6,14,24,.5)", borderRadius: 8 }}>
                    <div style={{ minWidth: 62, flexShrink: 0, fontSize: 11, fontWeight: 700, color: "var(--cyan)" }}>{n.label}</div>
                    <div style={{ fontSize: 12, color: "var(--ink-dim)", lineHeight: 1.7 }}>{n.desc}</div>
                  </div>
                ))}
              </div>
            </HelpSection>
            <HelpSection title="海域を選んで再挑戦">
              <div className="sd-sub" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <div>・タイトルの「海域を選んで再挑戦」から、クリア済みの海域なら何度でも最初から挑み直せます(持ち越し品があれば通常の潜航と同じく持ち込めます)。</div>
                <div>・各海域の主が記憶結晶(残響片)を落とすのは、初めて倒した時の1回だけです。クリア済みの海域の主を何度倒しても、記憶結晶は落としません(周回だけで際限なく増やせないようにするためです)。最終海域(海域10)もクリア後は同じように再挑戦できます。</div>
                <div>・中断中の潜航がある状態で「海域を選んで再挑戦」を押すと、先に帰還(持ち物をストレージへ運ぶ確認)を済ませてから海域選択に進みます。</div>
              </div>
            </HelpSection>
          </>
        )}
      </div>
      {/* カテゴリタブ(スキルツリーと同じ横スクロール式)。本文の下、戻るボタンの上に置く
         (アイコン主体で視覚的に選べるようにする)。 */}
      <div className="sd-sk-cats" style={{ flexShrink: 0 }}>
        {HELP_TABS.map((tb) => {
          const TbIcon = tb.icon;
          return (
            <button key={tb.id} className={`sd-sk-cat ${helpTab === tb.id ? "on" : ""}`}
              style={{ display: "flex", alignItems: "center", gap: 6 }} onClick={() => setHelpTab(tb.id)}>
              <TbIcon size={14} /><span>{tb.label}</span>
            </button>
          );
        })}
      </div>
      {tabBar}
    </div>
  );
}

/* ============================================================
   鍛冶 ― 強化素材(meta.forgeMaterial、遺物が帰還時に変換された数値)、または
   回復キット等の消耗品を消費して、船のストレージにある装備(武器/防具)を永久強化する。
   強化は装備そのものに刻まれるため、以後どの潜航に持ち出しても、誰が装備しても
   効果が引き継がれる(旧「強化」=名簿の永続レベルを廃止し、クルーはダイブ毎の
   ランダム編成へ転換したため、永続強化の対象を装備側に移した)。
   2026-11-09: 「まずは武器を選んだ上で、複数強化も可能に」という要望を受け、
   操作順を「素材を選ぶ→装備をタップ」から「装備を選ぶ→素材をまとめて選んで適用」へ
   反転した。また forgeLevelCost により上位レベルほど必要素材量が増えるため、1回の
   適用で複数の素材(強化素材+消耗品を混在させても良い)をまとめて消費できるようにした。
============================================================ */
function ForgeOverlay({ meta, onForge, tabBar }) {
  const [selGearId, setSelGearId] = useState(null);
  const [selFuelIds, setSelFuelIds] = useState([]); // 選んだ順。強化素材は最大1件だけ含む
  const [lastResult, setLastResult] = useState(null); // 直前の適用結果(LVが変わった表記用)
  const [materialCap, setMaterialCap] = useState(null); // 強化素材を使う数の上限(null=最大Lvまで)
  const carried = meta?.carried || [];
  const material = meta?.forgeMaterial || 0;
  // 強化素材(遺物が帰還時に変換された数値)を、通常のアイテム燃料と同じ一覧・同じ
  // 選択操作で扱えるよう、疑似アイテムとして fuels の先頭に混ぜる。選ぶとその時点の
  // 最大Lvまでに必要な分だけを1回の適用に投入する(余りは残る。simulateForge の pool 参照)。
  const materialPseudo = material > 0
    ? { id: FORGE_MATERIAL_ID, kind: "material", name: "強化素材", asset: "shard", rarity: "std", desc: `手持ち ${material} 個。選ぶと、最大Lvまでに必要な分だけを使います(余りは残ります)。` }
    : null;
  const fuels = [...(materialPseudo ? [materialPseudo] : []), ...carried.filter(isForgeFuel)];
  const gearList = carried.filter((x) => x.kind === "gear")
    .sort((a, b) => (b.forgeLv || 0) - (a.forgeLv || 0) || rarityIdx(b.rarity) - rarityIdx(a.rarity));
  const selGear = gearList.find((g) => g.id === selGearId) || null;
  const selMaxed = (selGear?.forgeLv || 0) >= FORGE_LV_MAX;
  // 強化素材で使える最大の数(最大Lvまでに必要な分と手持ちの少ない方)と、次のLvまでに要る数
  const materialMax = selGear ? Math.min(material, forgeUnitsToMax(selGear.forgeLv || 0, selGear.forgeProgress || 0)) : material;
  const materialNext = selGear && !selMaxed
    ? Math.min(materialMax, Math.max(1, forgeLevelCost(selGear.forgeLv || 0) - (selGear.forgeProgress || 0)))
    : materialMax;
  const materialUse = materialCap == null ? materialMax : Math.max(1, Math.min(materialMax, materialCap));
  const fuelUnit = (fuel) => fuel.id === FORGE_MATERIAL_ID ? materialUse : rarityIdx(fuel.rarity) + 1;
  // シミュレーション用: 強化素材は「必要な分だけ使うプール」として渡す(使う数を選んでいればその数まで)
  const fuelSimUnit = (fuel) => fuel.id === FORGE_MATERIAL_ID ? { pool: materialUse } : rarityIdx(fuel.rarity) + 1;
  // 選択順を保ったまま、まだ実在する素材だけに絞る(連打等で消えた物を弾く)
  const selectedFuels = selFuelIds.map((id) => fuels.find((f) => f.id === id)).filter(Boolean);

  const pickGear = (id) => { setSelGearId((cur) => (cur === id ? null : id)); setSelFuelIds([]); setLastResult(null); setMaterialCap(null); };
  const toggleFuel = (id) => { setSelFuelIds((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]); setLastResult(null); };

  // プレビュー: 実際の適用(forgeGear)と全く同じ simulateForge を通すことで、
  // 「見えている結果」と「実際に適用される結果」が必ず一致するようにする。
  const preview = selGear && !selMaxed && selectedFuels.length > 0
    ? simulateForge(selGear.forgeLv || 0, selGear.forgeProgress || 0, selectedFuels.map(fuelSimUnit))
    : null;
  const unusedCount = preview ? selectedFuels.length - preview.consumedCount : 0;

  const apply = () => {
    if (!selGear || !preview || preview.consumedCount === 0) return;
    // 2026-11-10: 「何を使用したかはあまり重要でないので非表示で」という要望を受け、
    // 結果表示から使用素材の内訳(旧usedLabel)を削除した。Lvの変化だけ分かれば十分。
    setLastResult({ gearName: selGear.name, from: selGear.forgeLv || 0, to: preview.lv });
    onForge(selGear.id, selFuelIds, selFuelIds.includes(FORGE_MATERIAL_ID) ? materialUse : null);
    setSelFuelIds([]);
    setMaterialCap(null);
  };

  return (
    <div className="sd-fs-root sd-fs-meta">
      <div className="sd-fs-top">
        <h2>鍛 冶</h2>
        <div className="sd-sub" style={{ margin: "6px 0 0" }}>
          強化したい装備を選び、使う素材をまとめて選んでから適用します。レベルが上がるほど
          次のレベルに必要な素材の量も増えていきます。
        </div>
      </div>
      <div className="sd-fs-body">
        {/* 2026-11-10: 「まず正方形くらいの小さいタイルでLvだけ分かる一覧を出し、選んだら
            素材の一覧に切り替わるようにしてほしい」という要望を受け、未選択時は装備を
            小さい正方形タイル(.sd-forge-tile、アイコン+名前+Lv+簡易バーのみ)の一覧に、
            選択後はその一覧を帯1本(詳しい上乗せ内訳つき)に畳んで素材選びへ進むようにした。 */}
        {!selGear && (
          <>
            <div className="sd-lab">ストレージの装備({gearList.length})</div>
            {gearList.length === 0 ? (
              <div className="sd-sub" style={{ color: "var(--ink-dimmer)", padding: "6px 0 14px" }}>
                強化できる装備がありません。潜航で見つけた武器・防具を船まで持ち帰ってください。
              </div>
            ) : (
              <div className="sd-forge-grid">
                {gearList.map((g) => {
                  const level = g.forgeLv || 0;
                  const maxed = level >= FORGE_LV_MAX;
                  // 「同じ名前の武器が並んでいるとどれを強化したいか分からない」という
                  // レビュー指摘への対応。アイコンをレア度の色にし、HP/攻/防の要約を
                  // 1行添えて、名前が同じでも個体を見分けられるようにする。
                  const statShort = [
                    g.hp ? `HP${g.hp}` : null,
                    g.atk ? `攻${g.atk}` : null,
                    g.def ? `防${g.def}` : null,
                  ].filter(Boolean).join(" ");
                  return (
                    <button key={g.id} className="sd-forge-tile" onClick={() => pickGear(g.id)}>
                      <Icon assetId={g.asset} size={36} color={maxed ? "var(--ink-dimmer)" : rarityOf(g.rarity).color} />
                      <div className="ft-nm">{g.name}</div>
                      {statShort && <div className="ft-stat">{statShort}</div>}
                      <div className={`ft-lv ${maxed ? "maxed" : ""}`}>{maxed ? "上限" : `Lv ${level}/${FORGE_LV_MAX}`}</div>
                      <div className="ft-bar"><i style={{ width: `${(level / FORGE_LV_MAX) * 100}%` }} /></div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {selGear && (() => {
          // 鍛冶によって今どれだけ底上げされているか(base=鍛冶前の素の値との差分)を
          // 常に表示する。「鍛冶レベルは分かるが、どれくらい強くなったか分からない」
          // という指摘への対応。
          const level = selGear.forgeLv || 0;
          const base = gearForgeBase(selGear);
          const bonusParts = [
            selGear.hp - base.hp ? `HP+${selGear.hp - base.hp}` : null,
            selGear.atk - base.atk ? `攻+${selGear.atk - base.atk}` : null,
            selGear.def - base.def ? `防+${selGear.def - base.def}` : null,
          ].filter(Boolean);
          return (
            <button onClick={() => pickGear(selGear.id)} style={{
              display: "flex", alignItems: "center", gap: 10, textAlign: "left", cursor: "pointer", width: "100%",
              border: "1px solid var(--line-2)", borderRadius: 12, padding: "8px 10px",
              background: "rgba(6,14,24,.6)", marginBottom: 12,
            }}>
              <Icon assetId={selGear.asset} size={34} color="var(--cyan)" />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 11.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selGear.name}</div>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ink-dimmer)" }}>{GEAR_TYPES[selGear.slot].label} ・ 鍛冶Lv {level}/{FORGE_LV_MAX}</div>
                <div style={{ fontFamily: "var(--mono)", fontSize: 11.5, color: "var(--ok)", marginTop: 2 }}>
                  鍛冶の上乗せ: {bonusParts.length > 0 ? bonusParts.join(" ") : "まだ無し"}
                </div>
              </div>
              <span style={{ fontFamily: "var(--mono)", fontSize: 11, flexShrink: 0, color: "var(--ink-dim)" }}>← 選び直す</span>
            </button>
          );
        })()}

        {selGear && selMaxed && (
          <div className="sd-note">{selGear.name} は鍛冶Lvが上限({FORGE_LV_MAX})に達しています。</div>
        )}

        {selGear && !selMaxed && (
          <>
            <div className="sd-lab">使う素材をまとめて選ぶ({fuels.length})</div>
            {fuels.length === 0 ? (
              <div className="sd-sub" style={{ color: "var(--ink-dimmer)", padding: "6px 0 14px" }}>
                鍛冶に使える素材がありません。潜航で遺物や消耗品を見つけて船まで持ち帰ってください。
              </div>
            ) : (
              // 2026-11-10: 「肥やしにするアイテムも全部アイコンだけでいい」という要望を受け、
              // 名前・説明文つきのCellから、アイコン+使用量バッジだけの小さいタイルに変更した。
              <div className="sd-forge-fuel-grid">
                {fuels.map((a) => {
                  const on = selFuelIds.includes(a.id);
                  const r = rarityOf(a.rarity);
                  return (
                    <button key={a.id} className={`sd-forge-fuel-tile ${on ? "on" : ""}`}
                      aria-label={a.id === FORGE_MATERIAL_ID ? `強化素材(手持ち${material})` : a.name}
                      onClick={() => toggleFuel(a.id)}>
                      <Icon assetId={a.asset} size={30} color={r.color} />
                      <span className="ff-badge">{on ? "✓" : `+${fuelUnit(a)}`}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 強化素材を選んでいる時だけ、使う数を選べる(既定は最大Lvまでに必要な分) */}
            {selFuelIds.includes(FORGE_MATERIAL_ID) && materialMax > 0 && (
              <div className="sd-forge-mat-use" role="group" aria-label="強化素材を使う数">
                <span className="fm-lab">強化素材</span>
                <button className="sd-btn" aria-label="1つ減らす" disabled={materialUse <= 1}
                  onClick={() => { setMaterialCap(Math.max(1, materialUse - 1)); setLastResult(null); }}>−</button>
                <span className="fm-n">{materialUse}</span>
                <button className="sd-btn" aria-label="1つ増やす" disabled={materialUse >= materialMax}
                  onClick={() => { setMaterialCap(Math.min(materialMax, materialUse + 1)); setLastResult(null); }}>+</button>
                <button className={`sd-btn ${materialUse === materialNext ? "on" : ""}`}
                  onClick={() => { setMaterialCap(materialNext); setLastResult(null); }}>次のLvまで</button>
                <button className={`sd-btn ${materialUse === materialMax ? "on" : ""}`}
                  onClick={() => { setMaterialCap(null); setLastResult(null); }}>最大</button>
              </div>
            )}

            {preview && (
              <div className="sd-note" style={{ marginBottom: 10 }}>
                {preview.levelsGained > 0
                  ? `鍛冶Lvが ${selGear.forgeLv || 0} → ${preview.lv} になります(次のLvまで ${preview.lv >= FORGE_LV_MAX ? 0 : preview.progress}/${preview.lv >= FORGE_LV_MAX ? 0 : forgeLevelCost(preview.lv)})。`
                  : `まだ1レベルに届きません(進捗 ${preview.progress}/${forgeLevelCost(selGear.forgeLv || 0)})。`}
                {unusedCount > 0 && (
                  <><br /><span style={{ color: "var(--ink-dimmer)" }}>上限に達するため、選んだうち{unusedCount}個は使われません。</span></>
                )}
              </div>
            )}
          </>
        )}

        {lastResult && (
          <div className="sd-note" style={{ marginTop: 10, color: "var(--ok)" }}>
            {lastResult.gearName}の鍛冶Lvが {lastResult.from} → {lastResult.to} になった。
          </div>
        )}
      </div>
      {/* 2026-11-10: 「まとめて使うのような最終的に押すボタンはスクロール外で固定に」という
          要望を受け、スクロールする.sd-fs-bodyの外(タブバーの直前)に固定で置くようにした。 */}
      {selGear && !selMaxed && (
        <div className="sd-fs-actions" style={{ gridTemplateColumns: "1fr" }}>
          <button className="sd-btn pri" style={{ width: "100%" }}
            disabled={!preview || preview.consumedCount === 0} onClick={apply}>
            まとめて使う
          </button>
        </div>
      )}
      {tabBar}
    </div>
  );
}

/* ============================================================
   倉庫 ― 船内ストレージ(meta.carried)の中身を一覧で確認する画面。
   種類を問わない共通プールで、上限(storageN、既定50・スキルで拡張)まで貯められる。
   潜航開始時にはこのうち装備・消耗品がスコアの高い物から carryN 件だけ自動で積み込まれる
   (積まれなかった残りはそのままここに残る)。遺物はそもそもここに並ばない —
   帰還・全滅が確定した瞬間に、自動で下部タブ「鍛冶」の強化素材(meta.forgeMaterial、
   数値)へ変換される(固定の編成にならないよう、潜航中に見つけた物をその場で使う
   一回限りの力にしてある)。空きを作りたい時はここから個別に捨てられる。
============================================================ */
function StorageOverlay({ meta, storageN, onDiscard, onToggleLock, tabBar }) {
  const items = meta?.carried || [];
  // 2026-11-11: 「倉庫の削除は確認をつけて。基本捨てることはない」という要望を受け、
  // タップ即削除から確認ダイアログ経由に変更した(倉庫は持ち帰った物の長期保管場所で、
  // 装備・収納内の消耗品などと違い、普段の潜航中に気軽に捨てる物ではないため)。
  const [confirmId, setConfirmId] = useState(null);
  const confirmItem = confirmId ? items.find((x) => x.id === confirmId) : null;
  return (
    <div className="sd-fs-root sd-fs-meta">
      <div className="sd-fs-top">
        <h2>倉 庫</h2>
        <div className="sd-sub" style={{ margin: "6px 0 0" }}>持ち帰った物 {items.length}/{storageN}</div>
      </div>
      <div className="sd-fs-body">
        {items.length === 0 ? (
          <div className="sd-sub" style={{ color: "var(--ink-dimmer)", padding: "6px 0 14px" }}>倉庫は空です。</div>
        ) : (
          <div className="sd-grid">
            {items.map((it) => (
              <div key={it.id}>
                <Cell item={it} onClick={it.locked ? undefined : () => setConfirmId(it.id)} actionLabel={it.locked ? "ロック中" : "タップで捨てる"} />
                <button className={`sd-lock-btn ${it.locked ? "on" : ""}`} style={{ marginTop: 4 }}
                  aria-label={`${it.name}${it.locked ? "のロックを解除" : "をロックする"}`} onClick={() => onToggleLock(it.id)}>
                  {it.locked ? <Lock size={14} /> : <Unlock size={14} />}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      {tabBar}
      {confirmItem && (
        <div className="sd-ov top" onClick={() => setConfirmId(null)}>
          <div className="sd-ov-inner">
            <div className="sd-sheet" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
              <h2>本当に捨てますか?</h2>
              <div className="sd-sub" style={{ margin: "8px 0 12px" }}>
                <b style={{ color: "var(--ink)" }}>{confirmItem.name}</b> を倉庫から削除します。元には戻せません。
              </div>
              <div className="sd-rows">
                <button className="sd-btn sm" style={{ marginRight: "auto" }} onClick={() => setConfirmId(null)}>やめる</button>
                <button className="sd-btn pri" style={{ background: "var(--danger)", borderColor: "var(--danger)" }}
                  onClick={() => { onDiscard(confirmItem.id); setConfirmId(null); }}>
                  捨てる
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ダイブ開始時のランダム編成抽選。名簿(救難信号で見つけた職種+常設の基本3職)から、
// 重複なく最大partyN人を無作為に選ぶ。名簿がpartyN未満なら空席のまま返す
// (空席は潜航中の救難信号での勧誘先として機能する。recruit() 参照)。
function pickRandomCrew(meta, partyN, exclude = []) {
  const previewBand = gearBandOf(Math.max(1, (Math.min(meta.checkpoint || 1, 10) - 1) * 10));
  const types = (meta.roster || []).slice();
  for (const b of ["harpoon", "medic", "scanner"]) if (!types.includes(b)) types.push(b);
  // exclude: すでに編成にいる職種(人数を増やしたときに、同じ職種を2人入れないため)
  const pool = types.filter((t) => CREW_TYPES[t] && !exclude.includes(t));
  const shuffled = pool.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, partyN).map((type) => {
    const c = makeCrew(1, { type });
    return { ...c, band: previewBand, asset: `${CREW_TYPES[type].asset}_${previewBand}` };
  });
}

/* ------------------------------------------------------------
   出航編成 — 名簿から潜航メンバーをランダム抽選する(ローグライク化によりプレイヤーの
   手動選択を廃止)。名簿は「職種」のみ(全8種)で永続。レアリティでは名簿を水増ししない
   (実際の絵は職種ごとに1種類しか無いため)。残響片を払って再抽選できる。
------------------------------------------------------------ */
function CrewSelect({ meta, setMeta, onStart, pendingZone }) {
  const structC = skillStructural(meta.skills);
  const relicN = Math.max(meta.relicSlots || 1, structC.relicFloor);
  const carryN = (meta.carrySlots || 1) + structC.carryBonus;
  const partyMax = partyCap(meta.skills);
  const totalKinds = Object.keys(CREW_TYPES).length;
  // 2027-01-02: 出航する人数を、習得した上限(partyMax)までの範囲で選べるようにした。レビューの
  // 「人数を増やすスキルを取ると戻せない」「人数を選べるように」への対応。人数が多いほど敵の
  // HPと追撃も増える(enemyScale / enemyHitsFor)ので、少ない人数を選んでも損はしない。
  // 前回選んだ人数(meta.partyPick)を次の出航でも使う。
  const [partyN, setPartyN] = useState(() => Math.max(PARTY_BASE, Math.min(partyMax, meta.partyPick || partyMax)));
  const [crew, setCrew] = useState(() => pickRandomCrew(meta, partyN));
  const changePartyN = (n) => {
    const next = Math.max(PARTY_BASE, Math.min(partyMax, n));
    if (next === partyN) return;
    setPartyN(next);
    setCrew((cur) => next < cur.length
      ? cur.slice(0, next)
      : [...cur, ...pickRandomCrew(meta, next - cur.length, cur.map((c) => c.type))]);
  };
  const canReroll = (meta.shards || 0) >= CREW_REROLL_COST;
  const reroll = () => {
    if (!canReroll) return;
    setMeta((prev) => {
      const m2 = { ...prev, shards: (prev.shards || 0) - CREW_REROLL_COST };
      saveMeta(m2);
      return m2;
    });
    setCrew(pickRandomCrew(meta, partyN));
  };

  const noHeal = crew.length === partyN && !crew.some((c) => c.type === "medic");

  // 船内ストレージから今回持ち出す物をプレイヤーが選べるようにする(装備・消耗品の
  // carryN 点までの枠)。遺物はここに含まない — 潜航開始時には持ち出せず、潜航中に
  // 見つけた物だけをその場で relicN 件まで装着できる(持ち帰った遺物は鍛冶の素材になる。
  // 「お気に入りの遺物を毎回同じ編成で持ち出す」固定化を避けるための仕様)。
  // 初期値はスコアの高い順の推奨選択。
  const storagePool = (meta.carried || []).filter((x) => x.kind !== "relic");
  const recommend = () => recommendCarry({ crew: [], bag: storagePool }, carryN);
  const [carryPick, setCarryPick] = useState(recommend);
  const [peekId, setPeekId] = useState(null);
  const toggleCarry = (it) => {
    setPeekId(it.id);
    setCarryPick((p) => {
      if (p.includes(it.id)) return p.filter((x) => x !== it.id);
      return p.length < carryN ? [...p, it.id] : p;
    });
  };
  const carryPickCount = carryPick.length;
  const peekItem = peekId ? storagePool.find((it) => it.id === peekId) : null;

  return (
    <div className="sd-root sd-root-dive">
      <style>{CSS}</style>
      <Backdrop depth={1} />
      <div className="sd-scan" /><div className="sd-vig" />
      {/* 下部タブバー(HomeTabBar)は常時表示されるため、そのぶんの余白を確保する
          (sd-stage-no-tabbarは付けない。以前は付けていたが、タブバー自体はこの画面でも
          表示されるようになっており、付けたままだと「この編成で潜航する」ボタンが
          タブバーの裏に隠れて押せなくなる実バグがあった)。 */}
      <div className="sd-stage">
        <div className="sd-tele">
          <span className="sd-zone">CREW MANIFEST</span>
          <span className="sd-sep" />
          <span>名簿 {(meta.roster || []).length} / {totalKinds} 種</span>
          <span className="sd-sep" />
          <span>遺物枠(潜航中) {relicN}</span>
          <span className="sd-sep" />
          <span>ストレージ持出枠 {carryN}</span>
          <span style={{ marginLeft: "auto", color: "var(--amber)" }}>編成 {crew.length}/{partyN}</span>
        </div>

        {/* 名簿が多くなっても、下部の決定ボタンは常に画面内に固定表示する
            (一覧だけがこの中でスクロールする)。 */}
        <div className="sd-scroll-body">
          <div style={{ padding: "14px 2px 8px" }}>
            <div style={{ fontFamily: "var(--mono)", fontSize: 14, letterSpacing: ".18em", color: "var(--cyan)" }}>
              {pendingZone != null ? `海域 ${pendingZone + 1}「${ZONES[pendingZone].name}」へ再挑戦` : "出 航 編 成"}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--ink-dim)", marginTop: 7, lineHeight: 1.85 }}>
              残響片{CREW_REROLL_COST}で編成を再抽選できます。
            </div>
          </div>

          {pendingZone != null && (
            <div style={{ margin: "4px 0 10px", padding: "8px 12px", border: "1px solid rgba(255,210,127,.35)", background: "rgba(255,210,127,.06)" }}>
              <div style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--amber)", letterSpacing: ".1em" }}>再挑戦モード</div>
            </div>
          )}

          {storagePool.length > 0 && (
            <div style={{ margin: "4px 0 10px" }}>
              <div className="sd-lab" style={{ margin: "0 0 6px", display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ flex: 1 }}>船内ストレージから持ち込む(タップで選択)</span>
                <button className="sd-btn sm" style={{ padding: "3px 10px", fontSize: 11.5 }}
                  onClick={() => { setCarryPick(recommend()); setPeekId(null); }}>推奨で選び直す</button>
              </div>
              <div className="sd-sub" style={{ marginBottom: 8, fontSize: 12 }}>
                装備・消耗品 <span style={{ color: carryPickCount >= carryN ? "var(--amber)" : "var(--ink-dim)" }}>{carryPickCount}/{carryN}</span>
                まで選べます。選ばれなかった物はそのままストレージに残ります(下部タブ「倉庫」でいつでも確認できます)。<br />
                <span style={{ color: "var(--ink-dimmer)" }}>遺物はここから持ち出せません。潜航中に見つけた物だけをその場で装着でき(遺物枠{relicN})、持ち帰った遺物は鍛冶の素材になります。</span>
              </div>
              <div className="sd-review-icons">
                {storagePool.map((it) => {
                  const r = rarityOf(it.rarity);
                  const picked = carryPick.includes(it.id);
                  return (
                    <button key={it.id} type="button"
                      className={`sd-review-icon ${picked ? "on" : ""} ${peekId === it.id ? "sel" : ""}`}
                      style={{ "--rc": r.color }} aria-label={it.name}
                      onClick={() => toggleCarry(it)}>
                      <Icon assetId={it.asset} size={26} color={picked ? r.color : "var(--ink-dim)"} />
                      {picked && <span className="chk">✓</span>}
                    </button>
                  );
                })}
              </div>
              {peekItem && (
                <div className="sd-review-peek">
                  <Icon assetId={peekItem.asset} size={28} color={rarityOf(peekItem.rarity).color} />
                  <div style={{ minWidth: 0 }}>
                    <div className="nm">{peekItem.name}</div>
                    <div className="mt">{itemMetaText(peekItem)}</div>
                  </div>
                  <span className="pk" style={{ color: carryPick.includes(peekItem.id) ? "var(--ok)" : "var(--ink-dimmer)" }}>
                    {carryPick.includes(peekItem.id) ? "✓ 持ち込む" : "持ち込まない"}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="sd-lab" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ flex: 1 }}>今回の編成(ランダム)</span>
            {partyMax > PARTY_BASE && (
              <span className="sd-party-size" role="group" aria-label="出航する人数">
                <button className="sd-btn sm" aria-label="人数を減らす" disabled={partyN <= PARTY_BASE} onClick={() => changePartyN(partyN - 1)}>−</button>
                <span className="ps-n">{partyN}人</span>
                <button className="sd-btn sm" aria-label="人数を増やす" disabled={partyN >= partyMax} onClick={() => changePartyN(partyN + 1)}>+</button>
              </span>
            )}
          </div>
          <div className="sd-grid" style={{ paddingBottom: 12 }}>
            {crew.map((c) => (
              <Cell key={c.id} item={c} on
                sub={`${CREW_TYPES[c.type].skill.name}: ${CREW_TYPES[c.type].skill.tag}`} />
            ))}
            {Array.from({ length: Math.max(0, partyN - crew.length) }).map((_, i) => (
              <div key={`empty${i}`} className="sd-cell" style={{ display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", opacity: .4, fontSize: 12, color: "var(--ink-dimmer)", minHeight: 96 }}>
                空席<br />(救難信号で加入)
              </div>
            ))}
          </div>

          {noHeal && (
            <div className="sd-note" style={{ color: "var(--amber)", borderColor: "rgba(255,210,127,.35)" }}>
              医療士がいません。深部では立て直しが効かず、一度崩れると全滅しやすくなります。
            </div>
          )}
        </div>

        <div className="sd-fixed-footer">
          <div className="sd-rows" style={{ margin: 0 }}>
            <button className="sd-btn sm" disabled={!canReroll} onClick={reroll}>
              <Repeat size={13} style={{ verticalAlign: -2, marginRight: 4 }} />再抽選({CREW_REROLL_COST})
            </button>
            <button className="sd-btn pri" disabled={crew.length === 0}
              onClick={() => onStart(crew, pendingZone, carryPick, partyN)}>
              {crew.length === 0 ? "名簿が空です" : "この編成で潜航する ↓"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
