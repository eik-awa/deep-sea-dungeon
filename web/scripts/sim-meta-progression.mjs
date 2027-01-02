// 深海戦航 メタ進行シミュレーション(2026-11-21 作成)
//
// 既存の sim-depth-balance.mjs は「深度1から1回潜るだけ」のモデルで、チェックポイント再開・
// 船内ストレージ・鍛冶・スキル購入・遺物・広告を含まないため「誰も海域4を越えられない」と
// 出ていたが、実際の v1.0 はリリース2日でクリアされた。こちらは潜航を何度も繰り返す
// プレイヤー1人分の進行を丸ごと再現し、「初回クリアまでの潜航回数・プレイ時間・広告視聴数」と
// 「どこで全滅しているか」を測る。v1.0 を1日4時間遊ぶ想定では約2日でクリアとなり、実際の
// 結果と一致した(=このモデルの「上手いプレイヤー」は実際の上位層とほぼ同じ強さ)。
//
// 使い方: node scripts/sim-meta-progression.mjs [人数=40]
//   SD_NO_ADS=1 で広告を一切見ない場合、SD_NO_HULL=1 で焼き入れ殻を外した場合を計測する。
//   node scripts/sim-meta-progression.mjs --items
//     道具監査。各海域の壁で足止め中の状態から1回潜った時の進み具合を、遺物1つ/消耗品3個/
//     ☆5装備1つ/勧誘1人を足した場合と比べ、「それを引いた瞬間に壁が消える」道具を探す。
//     SNAPS(各海域の状態数,既定30)・K(1状態あたりの試行,既定20)・AUDIT_ONLY(名前の一部,カンマ区切り)・
//     SD_REPLACE(本体ソースへの置換 [[元,新],...] のJSON。数値案を本体を書き換えずに試す)。
//     2026-11-21時点(敵の伸び1.4倍・焼き入れ殻80%): 遺物は全て+0.75階層以内、消耗品3個は+0.7以内、☆5装備は+1.3以内。
//
// 数値・敵/ボス/装備/遺物/スキル/編成の定義は StillDepths.jsx の該当範囲を文字列として切り出して
// その場で評価する(本体と数値がずれない)。戦闘処理(act/enemyPhase)・道中イベント・潜航の流れは
// 書き写しなので、それらを変更した時はこのファイルも追従させること。
// プレイヤーの操作は「上手い人」の方針(弱点を突く・ボスに麻痺・回復役を優先・遺物はランク順)で、
// 表示された広告はすべて見る。自主的な帰還・同じ海域の周回稼ぎ・図鑑報酬は入れていない。
// プレイ時間は「クルー1行動2.6秒」等の仮定による推定。40人だと中央値は±10%程度ぶれる。
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const SRC = fileURLToPath(new URL("../src/StillDepths.jsx", import.meta.url));
const MSG = JSON.parse(fs.readFileSync(new URL("../src/messages.json", import.meta.url), "utf8"));
function loadGame(src = SRC, replacements = []) {
  let text = fs.readFileSync(src, "utf8");
  for (const [a, b] of replacements) { if (!text.includes(a)) throw new Error("replace target not found: " + a); text = text.replace(a, b); }
  const cut = (a, b) => { const i = text.indexOf(a); const j = text.indexOf(b, i); if (i < 0 || j < 0) throw new Error("marker " + a); return text.slice(i, j + b.length); };
  let code = cut("const RARITIES = [", "const CREW_REROLL_COST = 2;") + "\n" +
    cut("const AFF_W = 1.6", "const BAG_CAP_BASE = 12;") + "\n" +
    cut("const SIGNAL_BASE_RATE", "return [\"battle\", mid, \"battle\"];\n}");
  code = code.replace(/import\.meta\.glob\(/g, "__glob(");
  const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : stub), apply: () => stub, set: () => true, construct: () => stub });
  const env = new Proxy({ MESSAGES: MSG, __glob: () => ({}) }, {
    has: (t, k) => k in t || !(k in globalThis),
    get: (t, k) => (k in t ? t[k] : k === Symbol.unscopables ? undefined : stub),
  });
  const names = ["RARITIES","rarityOf","rarityIdx","DMG","CREW_TYPES","GEAR_TYPES","gearBandOf","RELICS","RELIC_MIN_ZONE","CONSUMABLES","bombPower","ENEMY_BOOK","ZONES","zoneOf","layerOf","rollRarity","makeCrew","FORGE_LV_MAX","forgeLevelCost","simulateForge","applyForgeLv","relicMaterialValue","makeGear","makeRelic","makeConsumable","rookieMercy","bossMercy","enemyScale","enemyHitsFor","makeEnemy","makeAnomaly","makeBoss","encounterFor","SKILL_TREE","SKILL_BY_ID","skillUnlocked","skillPrereqsMet","skillEffectTotal","skillHas","skillStructural","PARTY_BASE","PARTY_MAX","partyCap","AFF_W","AFF_R","layerNodes","SIGNAL_BASE_RATE","MID_NODE_TABLE","TEMPERED_HULL_CAP","CREW_NET_CAP","CARRY_SLOT_MAX","CORE_OVERFLOW_MATERIAL"];
  const fn = new Function("__env", `with (__env) { ${code}\n return { ${names.join(",")} }; }`);
  const G = fn(env);
  // 抽出範囲の外にある広告の日次上限・異常個体の記憶結晶数も本体から読む
  const dbl = /REWARD_AD_DAILY_LIMIT_BY_CONTEXT = \{ double: (\d+) \}/.exec(text);
  G.DOUBLE_AD_CAP = dbl ? Number(dbl[1]) : 5;
  const cp = /const CABLER_PARALYZE_TURNS = (\d+);/.exec(text);
  G.CABLER_PARALYZE_TURNS = cp ? Number(cp[1]) : 2;
  const bs = /const BATTLE_SHARD_CHANCE = ([\d.]+);/.exec(text);
  G.BATTLE_SHARD_CHANCE = bs ? Number(bs[1]) : 0;
  const an = /const ANOMALY_SHARD_DROPS = (\d+);/.exec(text);
  G.ANOMALY_SHARD_DROPS = an ? Number(an[1]) : 0;
  return G;
}


function makeSim(srcPath, opts = {}) {
  const G = loadGame(srcPath, opts.srcReplace || []);
  const O = {
    mermaidStack: false, // true: v1.0 の人魚の祝福(加算で重ねがけ)を再現
    useAds: true,
    hoursPerDay: 4,
    noTemperedHull: false,
    bossParalyzeImmune: false,
    noCheckpoint: false,
    patch: null, // (G) => void : 調整案を差し込むフック
    ...opts,
  };
  if (O.patch) O.patch(G, O);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const sk = (meta, type, f) => G.skillEffectTotal(meta.skills, type, f);
  const hasR = (d, id) => d.relics.some((r) => r.relicId === id);
  const CT = G.CREW_TYPES;

  // ---------------- ステータス ----------------
  const maxHpOf = (c, d, meta) => {
    let v = c.baseMaxHp + (c.gear ? c.gear.hp : 0) + (c.weapon ? c.weapon.hp : 0);
    if (hasR(d, "ballast")) v = Math.round(v * 1.12);
    const sp = sk(meta, "maxHpPct");
    if (sp > 0) v = Math.round(v * (1 + sp));
    return v;
  };
  const atkOf = (c, d) => {
    let v = c.atk + (c.gear ? c.gear.atk : 0) + (c.weapon ? c.weapon.atk : 0);
    if (hasR(d, "starCore")) v = Math.round(v * 1.15);
    if (c.buffAtk > 0) v = Math.round(v * (1 + c.buffAtk));
    return v;
  };
  const defOf = (c) => (c.gear ? c.gear.def : 0) + (c.weapon ? c.weapon.def : 0);
  function refreshHp(d, meta) {
    for (const c of d.crew) {
      if (!c) continue;
      const mx = maxHpOf(c, d, meta);
      const wounds = Math.max(0, c.maxHp - c.hp);
      if (c.down) { c.maxHp = mx; continue; }
      if (wounds >= mx) { c.maxHp = mx; c.hp = 0; c.down = true; continue; }
      c.maxHp = mx; c.hp = mx - wounds;
    }
  }

  function affOf(e, el, d, meta) {
    const weakBonus = (hasR(d, "coilHeart") ? 0.25 : 0) + sk(meta, "weakMult");
    let aff = 1;
    if (e.veiled) aff = G.AFF_R;
    else if (e.weak.includes(el)) aff = G.AFF_W + weakBonus;
    else if (e.resist.includes(el)) aff = G.AFF_R;
    if (e.exposed > 0) aff *= 1.25;
    return aff;
  }
  function strike(e, atk, el, mult, d, meta, stats) {
    const aff = affOf(e, el, d, meta);
    const elemPct = sk(meta, "elemDmg", (x) => x.element === el);
    const allPct = sk(meta, "allDmgPct");
    const dmg = Math.max(1, Math.round(atk * mult * aff * (1 + elemPct + allPct) * rnd(0.92, 1.08)) - e.def);
    e.hp = Math.max(0, e.hp - dmg);
    if (stats) stats.dealt += dmg;
    return dmg;
  }
  const expDmg = (e, atk, el, mult, d, meta) => {
    const aff = affOf(e, el, d, meta);
    const elemPct = sk(meta, "elemDmg", (x) => x.element === el);
    return Math.max(1, Math.round(atk * mult * aff * (1 + elemPct + sk(meta, "allDmgPct"))) - e.def);
  };
  function chooseTarget(enemies, atk, el, mult, d, meta) {
    const alive = enemies.filter((e) => e.hp > 0);
    if (!alive.length) return null;
    let best = null, bestScore = -1;
    for (const e of alive) {
      const dmg = expDmg(e, atk, el, mult, d, meta);
      const threat = e.anomaly ? 50 : (e.atk || 1) * (e.boss ? 1.5 : 1);
      const kill = dmg >= e.hp;
      const score = (kill ? 1000 : 0) + (kill ? threat : (dmg / e.hp) * threat * 10);
      if (score > bestScore) { bestScore = score; best = e; }
    }
    return best;
  }

  // ---------------- 戦闘 ----------------
  // 戻り値: "win" | "lose"
  function battle(d, meta, kind, ctx) {
    const crewSize = d.crew.filter(Boolean).length;
    let enemies = kind === "boss" ? [G.makeBoss(d.depth, crewSize)] : G.encounterFor(d.depth, crewSize);
    if (O.bossParalyzeImmune) for (const e of enemies) if (e.boss) e.paralyzeImmune = 999;
    if (hasR(d, "sonarLens")) enemies.forEach((e) => { e.scanned = true; e.veiled = false; });
    if (hasR(d, "pressureCell") || G.skillHas(meta.skills, "primeSkill")) d.crew.forEach((c) => c && (c.cd = 0));
    const bsh = sk(meta, "battleStartHeal");
    for (const c of d.crew) if (c && !c.down && bsh > 0) c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * bsh));
    d.crew.forEach((c) => c && (c.guard = 0));
    d.guardTurns = 0;
    let turn = 0;
    const st = ctx.stats;
    st.battles++;
    if (kind === "boss") st.bossBattles++;
    while (turn < 60) {
      turn++;
      // ---- 自軍ターン ----
      // 無料行動: ボスが大技溜め中なら冷却剤
      const aliveE0 = enemies.filter((e) => e.hp > 0);
      const liveC = d.crew.filter((c) => c && !c.down);
      const hpRatio = liveC.reduce((a, c) => a + c.hp, 0) / Math.max(1, d.crew.filter(Boolean).reduce((a, c) => a + c.maxHp, 0));
      if (!(d.coolTurns > 0) && (aliveE0.some((e) => e.boss && e.charge) || (hpRatio < 0.5 && aliveE0.length >= 2))) spendItem(d, "coolant");
      if ((kind === "boss" || aliveE0.length >= 3) && turn >= 2 && liveC.filter((c) => c.cd > 0).length >= 2) spendItem(d, "charge", () => d.crew.forEach((c) => c && (c.cd = 0)));
      for (let i = 0; i < d.crew.length; i++) {
        const c = d.crew[i];
        if (!c || c.down) continue;
        if (enemies.every((e) => e.hp <= 0)) break;
        ctx.time += 2.6; st.crewActions++;
        crewAct(c, d, meta, enemies, ctx);
        // 撃破処理(異常個体の標本など省略)
      }
      if (enemies.every((e) => e.hp <= 0)) return finishWin(d, meta, enemies, kind, ctx);
      // ---- 敵ターン ----
      const endureReady = new Set(sk(meta, "endure") > 0 ? d.crew.filter((c) => c && !c.down && c.hp >= c.maxHp * 0.5) : []);
      const count = enemies.length;
      for (let i = 0; i < count; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0) continue;
        if (d.crew.every((c) => !c || c.down)) break;
        ctx.time += 0.4;
        if (e.anomaly) { e.fleeIn -= 1; if (e.fleeIn <= 0) { e.hp = 0; e.fled = true; } continue; }
        if (e.paralyzed > 0) { e.paralyzed -= 1; if (e.paralyzed <= 0) e.paralyzeImmune = Math.max(e.paralyzeImmune || 0, e.boss ? 3 : 2); continue; }
        if (e.boss) {
          const maxS = e.final ? 2 : 1;
          if (e.hp < e.maxHp * (e.summoned === 0 ? 0.55 : 0.25) && e.summoned < maxS && enemies.filter((x) => x.hp > 0).length < 3) {
            e.summoned += 1;
            enemies = [...enemies, ...e.summons.map((id) => G.makeEnemy(id, d.depth, d.crew.filter(Boolean).length))];
            continue;
          }
          if (!e.charge && Math.random() < 0.28) { e.charge = true; continue; }
        }
        const hits = G.enemyHitsFor(d.crew.filter((c) => c && !c.down).length);
        for (let hit = 0; hit < hits; hit++) {
          const living = d.crew.filter((c) => c && !c.down);
          if (!living.length) break;
          const tgt = Math.random() < 0.35 ? living.slice().sort((a, b) => a.hp - b.hp)[0] : pick(living);
          let dmg = Math.max(1, Math.round(e.atk * rnd(0.9, 1.1)) - defOf(tgt));
          if (e.boss && e.charge) { dmg = Math.round(dmg * 2); e.charge = false; }
          if (tgt.guard > 0 || d.guardTurns > 0) dmg = Math.max(1, Math.round(dmg * 0.65));
          if (d.coolTurns > 0) dmg = Math.max(1, Math.round(dmg * 0.6));
          if (hasR(d, "pressureFin")) dmg = Math.max(1, dmg - 1);
          const flat = sk(meta, "flatDR"); if (flat > 0) dmg = Math.max(1, dmg - flat);
          const low = sk(meta, "lowHpDR"); if (low > 0 && tgt.hp <= tgt.maxHp * 0.25) dmg = Math.max(1, Math.round(dmg * (1 - low)));
          if (hasR(d, "temperedHull") && !O.noTemperedHull) dmg = Math.min(dmg, Math.max(1, Math.round(tgt.maxHp * G.TEMPERED_HULL_CAP)));
          if (tgt.hp - dmg <= 0 && endureReady.has(tgt)) { endureReady.delete(tgt); dmg = Math.max(0, tgt.hp - 1); }
          tgt.hp = Math.max(0, tgt.hp - dmg);
          st.taken += dmg;
          if (e.drain) e.hp = Math.min(e.maxHp, e.hp + Math.round(dmg / 2));
          if (e.burn && Math.random() < 0.35 && !tgt.burning) tgt.burning = 2;
          if (e.poison && Math.random() < 0.35 && !tgt.poisoned) tgt.poisoned = 3;
          if (tgt.hp <= 0) {
            tgt.down = true; tgt.cd = 0;
            if (hasR(d, "crewNet")) d.crew.forEach((c) => { if (c && !c.down && c !== tgt) { c.buffAtk = Math.max(c.buffAtk || 0, Math.min((c.buffAtk || 0) + 0.2, G.CREW_NET_CAP)); c.buffT = Math.max(c.buffT || 0, 3); } });
          }
        }
      }
      const half = hasR(d, "gillFilter") || G.skillHas(meta.skills, "dotHalf");
      for (const e of enemies) {
        if (e.hp > 0 && e.burning > 0) { e.hp = Math.max(0, e.hp - (e.burnDmg || 4)); e.burning -= 1; }
        if (e.exposed > 0) e.exposed -= 1;
        if (e.paralyzeImmune > 0 && e.paralyzeImmune < 900) e.paralyzeImmune -= 1;
        if (e.hp > 0 && e.veiled) e.hp = Math.min(e.maxHp, e.hp + Math.round(e.maxHp * 0.04));
      }
      for (const c of d.crew) {
        if (!c) continue;
        if (!c.down && c.burning > 0) { c.hp = Math.max(0, c.hp - Math.max(1, Math.round(c.maxHp * (half ? 0.03 : 0.06)))); c.burning -= 1; if (c.hp <= 0) c.down = true; }
        if (!c.down && c.poisoned > 0) { c.hp = Math.max(0, c.hp - Math.max(1, Math.round(c.maxHp * (half ? 0.025 : 0.05)))); c.poisoned -= 1; if (c.hp <= 0) c.down = true; }
        if (c.cd > 0) c.cd -= 1;
        if (c.guard > 0) c.guard -= 1;
        if (c.buffT > 0) { c.buffT -= 1; if (c.buffT <= 0) c.buffAtk = 0; }
      }
      if (d.guardTurns > 0) d.guardTurns -= 1;
      if (d.coolTurns > 0) d.coolTurns -= 1;
      if (d.crew.every((c) => !c || c.down)) {
        // 復活オファー(広告)
        if (O.useAds && !d.reviveUsed && adLeft(meta, ctx, "revive")) {
          watchAd(meta, ctx, "revive");
          d.reviveUsed = true; d.revivedInBattle = true; ctx.stats.reviveBoss += kind === "boss" ? 1 : 0;
          d.crew.forEach((c) => { if (!c) return; c.burning = 0; c.poisoned = 0; c.hp = c.down ? Math.round(c.maxHp * 0.6) : Math.min(c.maxHp, Math.round(c.maxHp * 0.8)); c.down = false; });
          continue;
        }
        return "lose";
      }
      if (enemies.every((e) => e.hp <= 0)) return finishWin(d, meta, enemies, kind, ctx);
    }
    return "lose"; // 60ターン膠着は負け扱い
  }

  function spendItem(d, itemId, effect) {
    const idx = d.bag.findIndex((x) => x.kind === "item" && x.itemId === itemId);
    if (idx < 0) return false;
    d.bag.splice(idx, 1);
    if (itemId === "coolant") d.coolTurns = 2;
    if (effect) effect();
    return true;
  }

  function crewAct(c, d, meta, enemies, ctx) {
    const t = CT[c.type];
    const atk = atkOf(c, d);
    const alive = () => enemies.filter((e) => e.hp > 0);
    const crew = d.crew.filter(Boolean);
    const downed = crew.filter((x) => x.down);
    const hurt = crew.filter((x) => !x.down && x.hp < x.maxHp * 0.3);
    const ready = c.cd <= 0;
    const st = ctx.stats;
    const setCd = () => { c.cd = (hasR(d, "echoDrive") ? Math.max(1, t.skill.cd - 1) : t.skill.cd) + 1; st.skills++; };
    // 1) 回復役
    if (c.type === "medic" && ready && (downed.length || crew.some((x) => !x.down && x.hp < x.maxHp * 0.6))) {
      const tgt = downed[0] || crew.filter((x) => !x.down && x.hp < x.maxHp).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (tgt) {
        const was = tgt.down;
        const amt = was ? Math.round(tgt.maxHp * (hasR(d, "blackBox") ? 0.5 : 0.3)) : Math.round(tgt.maxHp * 0.55);
        tgt.down = false; tgt.hp = Math.min(tgt.maxHp, (was ? 0 : tgt.hp) + amt);
      }
      setCd(); return;
    }
    // 2) 回復アイテム(手番を使う)
    const medTarget = downed[0] || hurt.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (medTarget && !crew.some((x) => x.type === "medic" && !x.down && x.cd <= 1)) {
      const idx = d.bag.findIndex((x) => x.kind === "item" && x.itemId === "medkit");
      if (idx >= 0) {
        d.bag.splice(idx, 1);
        const amt = Math.round(medTarget.maxHp * 0.45);
        medTarget.hp = Math.min(medTarget.maxHp, (medTarget.down ? 0 : medTarget.hp) + amt); medTarget.down = false;
        st.items++; return;
      }
      if (crew.filter((x) => !x.down && x.hp < x.maxHp * 0.4).length >= 2) {
        const j = d.bag.findIndex((x) => x.kind === "item" && x.itemId === "serum");
        if (j >= 0) { d.bag.splice(j, 1); crew.forEach((x) => { if (!x.down) { x.hp = Math.min(x.maxHp, x.hp + Math.round(x.maxHp * 0.3)); x.burning = 0; x.poisoned = 0; } }); st.items++; return; }
      }
    }
    // 3) 魚雷(固定ダメージ・全体)
    const al = alive();
    if (al.length >= 2) {
      const bp = G.bombPower(d.depth, d.crew.filter(Boolean).length);
      const normal = Math.max(...al.map((e) => expDmg(e, atk, t.dmg, 1, d, meta)));
      if (bp * al.length > normal * 2.5 && spendItem(d, "torpedo")) { al.forEach((e) => (e.hp = Math.max(0, e.hp - bp))); st.items++; return; }
    }
    // 4) スキル
    if (ready && c.type !== "medic") {
      const boss = al.find((e) => e.boss);
      let use = true;
      if (c.type === "scanner") use = al.some((e) => !(e.exposed > 0) || e.veiled);
      if (c.type === "diver") use = !!boss || al.length >= 2;
      if (c.type === "cabler" && boss) use = true;
      if (use) {
        switch (c.type) {
          case "harpoon": { const tg = chooseTarget(enemies, atk, t.dmg, 2.3, d, meta); strike(tg, atk, t.dmg, 2.3, d, meta, st); tg.def = Math.max(0, tg.def - 3); break; }
          case "sweeper": for (const e of alive()) strike(e, atk, t.dmg, 1.1, d, meta, st); break;
          case "cabler": {
            const cands = alive().filter((e) => !e.paralyzeImmune && !e.paralyzed && !e.anomaly);
            const tg = cands.sort((a, b) => (b.boss ? 1e6 : b.atk) - (a.boss ? 1e6 : a.atk))[0] || chooseTarget(enemies, atk, t.dmg, 1.4, d, meta);
            strike(tg, atk, t.dmg, 1.4, d, meta, st);
            if (!tg.paralyzeImmune) { tg.paralyzed = tg.boss ? 1 : (O.normalParalyzeTurns ?? G.CABLER_PARALYZE_TURNS ?? 2); if (tg.boss) st.bossParalyze++; }
            const idx = enemies.indexOf(tg);
            const near = enemies.slice(idx + 1).find((e) => e.hp > 0) || enemies.slice(0, idx).reverse().find((e) => e.hp > 0);
            if (near) strike(near, atk, t.dmg, 0.8, d, meta, st);
            break;
          }
          case "thermal": { const tg = chooseTarget(enemies, atk, t.dmg, 1.8, d, meta); strike(tg, atk, t.dmg, 1.8, d, meta, st); tg.burning = 3; tg.burnDmg = Math.max(3, Math.round(atk * 0.35)); break; }
          case "scanner": for (const e of alive()) { e.veiled = false; e.scanned = true; e.exposed = 3; } break;
          case "diver": d.guardTurns = 2; d.crew.forEach((x) => x && (x.guard = 2)); break;
          case "resonator": for (const e of alive()) strike(e, atk, t.dmg, 0.9, d, meta, st); d.crew.forEach((x) => { if (x) { x.buffAtk = Math.max(x.buffAtk || 0, 0.3); x.buffT = Math.max(x.buffT || 0, 3); } }); break;
        }
        setCd(); return;
      }
    }
    // 5) 通常攻撃
    const tg = chooseTarget(enemies, atk, t.dmg, 1, d, meta);
    if (tg) strike(tg, atk, t.dmg, 1, d, meta, st);
  }

  // ---------------- 戦利品 ----------------
  function rollDrops(enemies, depth, d, meta) {
    const out = [];
    const luck = sk(meta, "dropLuck");
    for (const e of enemies) {
      if (e.anomaly) {
        out.push(G.makeConsumable("core")); out.push(G.makeGear(depth, { luck: 2 + luck }));
        if (!O.legacyDouble) for (let i = 0; i < (O.anomalyShards ?? G.ANOMALY_SHARD_DROPS); i++) out.push(G.makeConsumable("shard"));
        continue;
      }
      if (e.boss) {
        // 主の記憶結晶は各海域で初めて倒した時の1つだけ(meta.bossShardZones。実機と同じ)
        const zi = G.zoneOf(depth);
        if (!(meta.bossShardZones || []).includes(zi) && !d.noBossShard) { out.push(G.makeConsumable("shard")); meta.bossShardZones = [...(meta.bossShardZones || []), zi]; }
        out.push(G.makeGear(depth, { rarity: "deep", luck: 1 + luck }));
        const rel = G.makeRelic([...d.relics, ...out.filter((x) => x.kind === "relic")], { luck: 1, depth });
        if (rel) out.push(rel);
        continue;
      }
      const r = Math.random();
      if (r < 0.42) out.push(G.makeConsumable());
      else if (r < 0.66) out.push(G.makeGear(depth, { luck }));
    }
    if (enemies.some((e) => !e.boss && !e.anomaly) && Math.random() < (O.battleShardChance ?? G.BATTLE_SHARD_CHANCE)) out.push(G.makeConsumable("shard"));
    if (!out.length) out.push(G.makeConsumable());
    return out;
  }
  function finishWin(d, meta, enemies, kind, ctx) {
    if (d.revivedInBattle) { ctx.stats.reviveWins++; d.revivedInBattle = false; }
    const killed = enemies.filter((e) => e.hp <= 0 && !e.fled);
    let drops = rollDrops(killed, d.depth, d, meta);
    ctx.time += 4;
    if (Math.random() < 0.35) d.scrap++;
    const caught = enemies.some((e) => e.anomaly && e.hp <= 0 && !e.fled);
    if (caught) { if (O.legacyDouble) gainShards(meta, ctx, 1); ctx.stats.anomalies++; }
    if (hasR(d, "deepMemory")) { const c = d.crew.filter((x) => x && !x.down).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]; if (c) c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.08)); }
    // 2倍物資広告。legacyDouble=2026-11-21以前の実機(戦利品画面でだけ出る=ボス戦では出ない、
    // しかも一度見るか閉じると、その潜航中は二度と出ない)。既定は新仕様(ボス撃破=海域突破画面でも出て
    // 主の戦利品をもう1セット、毎回の戦闘で出直す)。
    const isFinal = kind === "boss" && G.zoneOf(d.depth) + 1 >= 10;
    const hasShardItem = drops.some((x) => x.itemId === "shard" || x.itemId === "core");
    const canDouble = O.useAds && (O.legacyDouble
      ? kind !== "boss" && hasShardItem && !d.doubleUsed
      : kind === "boss" ? !isFinal : hasShardItem);
    if (canDouble && adLeft(meta, ctx, "double")) {
      watchAd(meta, ctx, "double");
      const nShard = drops.filter((x) => x.itemId === "shard").length;
      d.noBossShard = true;
      const extra = rollDrops(killed, d.depth, d, meta);
      d.noBossShard = false;
      drops = drops.concat(kind === "boss" ? extra : extra.filter((x) => x.itemId !== "shard"), kind === "boss" ? [] : Array.from({ length: nShard }, () => G.makeConsumable("shard")));
      d.doubleUsed = true;
    }
    for (const it of drops) take(d, meta, it, ctx);
    if (kind === "boss") {
      const zone = G.zoneOf(d.depth) + 1;
      const final = zone >= 10;
      const firstClear = final ? meta.clears === 0 : zone >= meta.checkpoint;
      if (final) meta.clears++; // 突破報酬の残響片は廃止(主の記憶結晶1つだけ)
      else {
        meta.checkpoint = Math.max(meta.checkpoint, zone + 1);
        // 突破報酬の残響片は廃止(主の記憶結晶は各海域で初めて倒した時の1つだけ)
      }
      if (firstClear) ctx.stats.firstClearDive[zone] = ctx.dives;
      interstitial(ctx, meta);
    }
    tidy(d, meta);
    return "win";
  }
  const relicRank = ["temperedHull", "starCore", "pressureCell", "echoDrive", "coilHeart", "ballast", "blackBox", "crewNet", "tideGlass", "deepMemory", "pressureFin", "sonarLens", "toxinFin", "gillFilter", "driftAnchor"];
  const relicScore = (r) => 100 - relicRank.indexOf(r.relicId);
  // 残響片の入手(O.shardMult で入手量を何倍にもできる。スキルの効き目を測る用)
  function gainShards(meta, ctx, n) {
    const v = n * (O.shardMult ?? 1);
    meta.shards += v;
    if (ctx) ctx.stats.shardsGained = (ctx.stats.shardsGained || 0) + v;
  }
  function take(d, meta, it, ctx) {
    if (it.kind === "item" && it.itemId === "shard") { gainShards(meta, ctx, 1); return; }
    if (it.kind === "item" && it.itemId === "core") { if (meta.carrySlots < G.CARRY_SLOT_MAX) meta.carrySlots += 1; else meta.forgeMaterial += G.CORE_OVERFLOW_MATERIAL; return; }
    if (it.kind === "relic") {
      if (d.relics.length < d.relicN) { d.relics.push(it); refreshHp(d, meta); return; }
      const worst = d.relics.filter((r) => !r.forced).sort((a, b) => relicScore(a) - relicScore(b))[0];
      if (!worst) { d.spareRelics.push(it); return; }
      if (relicScore(it) > relicScore(worst)) { d.relics = d.relics.filter((x) => x !== worst); d.relics.push(it); d.spareRelics.push(worst); refreshHp(d, meta); }
      else d.spareRelics.push(it);
      return;
    }
    if (d.bag.length >= d.bagCap) {
      // 一番価値の低い物と入れ替え
      const worst = d.bag.slice().sort((a, b) => score(a) - score(b))[0];
      if (worst && score(worst) < score(it)) d.bag.splice(d.bag.indexOf(worst), 1); else return;
    }
    d.bag.push(it);
  }
  const score = (it) => (it.kind === "item" ? (it.itemId === "medkit" ? 30 : it.itemId === "torpedo" ? 25 : 15) : G.rarityIdx(it.rarity) * 100 + it.hp + it.atk * 2 + it.def * 3);

  // 装備の最適化(攻撃役に武器、HPの低い順に防具…の貪欲割当)
  function tidy(d, meta) {
    const crew = d.crew.filter(Boolean);
    const pool = [...d.bag.filter((x) => x.kind === "gear"), ...crew.flatMap((c) => [c.gear, c.weapon]).filter(Boolean)];
    d.bag = d.bag.filter((x) => x.kind !== "gear");
    crew.forEach((c) => { c.gear = null; c.weapon = null; });
    const weapons = pool.filter((g) => g.slot === "weapon").sort((a, b) => b.atk - a.atk);
    const others = pool.filter((g) => g.slot !== "weapon").sort((a, b) => (b.hp + b.atk * 2 + b.def * 4) - (a.hp + a.atk * 2 + a.def * 4));
    const byAtk = crew.slice().sort((a, b) => b.atk - a.atk);
    for (const c of byAtk) { const w = weapons.shift(); if (w) c.weapon = w; }
    for (const c of crew.slice().sort((a, b) => a.baseMaxHp - b.baseMaxHp)) { const g = others.shift(); if (g) c.gear = g; }
    const rest = [...weapons, ...others].sort((a, b) => score(b) - score(a));
    for (const g of rest) { if (d.bag.length < d.bagCap) d.bag.push(g); else d.lost.push(g); }
    refreshHp(d, meta);
    // 戦闘外の回復
    for (const c of crew) {
      if (c.down || c.hp < c.maxHp * 0.35) {
        const idx = d.bag.findIndex((x) => x.kind === "item" && x.itemId === "medkit");
        if (idx < 0) break;
        d.bag.splice(idx, 1);
        c.hp = Math.min(c.maxHp, (c.down ? 0 : c.hp) + Math.round(c.maxHp * 0.45)); c.down = false;
      }
    }
  }

  // ---------------- 道中イベント ----------------
  function midNode(kind, d, meta, ctx) {
    ctx.time += 6;
    switch (kind) {
      case "wreck": {
        const r = Math.random();
        if (r < 0.30) {
          const ch = [];
          for (let i = 0; i < 3; i++) { const x = G.makeRelic([...d.relics, ...ch], { luck: 1, depth: d.depth }); if (!x) break; ch.push(x); }
          if (ch.length) { take(d, meta, ch.sort((a, b) => relicScore(b) - relicScore(a))[0], ctx); break; }
          take(d, meta, G.makeGear(d.depth, { luck: 1.2 }), ctx); break;
        }
        take(d, meta, r < 0.75 ? G.makeGear(d.depth, { luck: 1.2 }) : G.makeConsumable(), ctx);
        tidy(d, meta);
        break;
      }
      case "supply": {
        const mul = hasR(d, "driftAnchor") ? 1.5 : 1;
        d.crew.forEach((c) => { if (!c) return; c.hp = c.down ? Math.round(c.maxHp * 0.4 * mul) : Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.45 * mul)); c.down = false; c.burning = 0; c.poisoned = 0; });
        if (Math.random() < 0.4) take(d, meta, G.makeConsumable(), ctx);
        break;
      }
      case "scrap": {
        const junk = d.bag.filter((x) => x.kind === "gear").sort((a, b) => score(a) - score(b))[0] || d.bag.find((x) => x.kind === "item" && x.itemId !== "medkit" && x.itemId !== "torpedo");
        if (junk) { d.bag.splice(d.bag.indexOf(junk), 1); d.scrap += G.rarityIdx(junk.rarity) + 1 + sk(meta, "scrapBonus"); }
        break;
      }
      case "shop": {
        const disc = sk(meta, "shopDiscount");
        const price = (p) => Math.max(1, Math.round(p * (1 - disc)));
        while (d.bag.length < d.bagCap) {
          if (d.scrap >= price(3)) { d.scrap -= price(3); d.bag.push(G.makeConsumable("medkit")); }
          else break;
        }
        break;
      }
      case "gate": {
        const junk = d.bag.filter((x) => x.kind === "gear").sort((a, b) => score(a) - score(b))[0];
        if (junk) { d.bag.splice(d.bag.indexOf(junk), 1); break; }
        const dmg = Math.max(1, 10 - sk(meta, "gateDR"));
        d.crew.forEach((c) => { if (c && !c.down) c.hp = Math.max(1, c.hp - dmg); });
        break;
      }
      case "mermaid": {
        const boost = sk(meta, "blessingBoost");
        const a = 0.25 + boost, turns = 6 + Math.round(boost * 40);
        d.crew.forEach((c) => { if (!c) return; c.buffAtk = O.mermaidStack ? (c.buffAtk || 0) + a : Math.max(c.buffAtk || 0, a); c.buffT = Math.max(c.buffT || 0, turns); });
        break;
      }
      case "signal": {
        // 2026-11-22: 本体と同じく、隊にいる職種は候補に出さない(同じ職種を2人入れられない)
        const types = Object.keys(CT).filter((t) => !d.crew.some((x) => x && x.type === t));
        if (!types.length) break;
        const picked = [];
        while (picked.length < Math.min(3, types.length)) { const t = pick(types); if (!picked.includes(t)) picked.push(t); }
        const cands = picked.map((t) => G.makeCrew(d.depth, { type: t }));
        const val = (c) => c.atk * 3 + c.maxHp;
        const best = cands.sort((a, b) => val(b) - val(a))[0];
        const nc = { ...best, baseMaxHp: best.maxHp, cd: 0, buffAtk: 0, guard: 0, down: false };
        const empty = d.crew.findIndex((x) => !x);
        if (empty >= 0) d.crew[empty] = nc;
        else {
          const weakest = d.crew.map((c, i) => [c, i]).sort((a, b) => val({ atk: a[0].atk, maxHp: a[0].baseMaxHp }) - val({ atk: b[0].atk, maxHp: b[0].baseMaxHp }))[0];
          if (val({ atk: weakest[0].atk, maxHp: weakest[0].baseMaxHp }) < val(best)) {
            const old = weakest[0];
            if (old.gear) d.bag.push(old.gear); if (old.weapon) d.bag.push(old.weapon);
            d.crew[weakest[1]] = nc;
          }
        }
        if (!meta.roster.includes(best.type)) meta.roster.push(best.type);
        ctx.stats.recruits++;
        tidy(d, meta);
        break;
      }
    }
  }

  // ---------------- 広告 ----------------
  const dayOf = (ctx) => Math.floor(ctx.time / (O.hoursPerDay * 3600));
  function adLeft(meta, ctx, kind) {
    const day = dayOf(ctx);
    if (meta.adDay !== day) { meta.adDay = day; meta.adCounts = { revive: 0, double: 0, inter: 0, prep: 0, salvage: 0 }; }
    const lim = kind === "double" ? (O.doubleCap ?? G.DOUBLE_AD_CAP ?? 5) : kind === "prep" ? (O.prepLimit ?? 5) : kind === "salvage" ? 6 : 6;
    return meta.adCounts[kind] < lim;
  }
  function watchAd(meta, ctx, kind) {
    meta.adCounts[kind]++;
    ctx.stats.ads[kind]++;
    ctx.time += 30;
    ctx.lastRewardAt = ctx.time;
  }
  function interstitial(ctx, meta) {
    if (!O.useAds) return;
    if (ctx.dives < 2) return; // 最初の潜航が終わるまで出さない
    if (ctx.time - (ctx.lastInter ?? -1e9) < 180) return;
    if (ctx.time - (ctx.lastRewardAt ?? -1e9) < 60) return;
    if (!adLeft(meta, ctx, "inter")) return;
    meta.adCounts.inter++; ctx.stats.ads.inter++; ctx.lastInter = ctx.time; ctx.time += 20;
  }

  // ---------------- メタ(潜航間) ----------------
  const SKILL_PRIORITY = [
    "relicFloor", "primeSkill", "hullSeed", "wardSeed", "packMed", "partyI", "hullI", "wardSeed2", "battleHeal",
    "carryFloor", "kinI", "emI", "thrI", "sonI", "bioI", "partyII", "abyssHull1", "abyssPow1", "hullII", "lowHp", "abyssHull2", "abyssPow2", "packMed2", "packCoolant",
    "carryFloor2", "carryFloor3", "kinII", "emII", "thrII", "sonII", "bioII", "partyIII", "toxinWard", "bagI",
    "abyssHull3", "abyssPow3", "weakEdge", "carryFloor4", "abyssHull4", "abyssPow4", "partyIV", "hullDeep", "abyssHull5", "abyssPow5", "mermaidBond", "carryFloor5", "partyV", "endure", "titanSeal",
    "carryFloor6", "carryFloor7", "carryFloor8", "wreckLuck", "signalSense", "signalSense2", "bagII",
  ];
  function buySkills(meta) {
    if (O.noSkills) return;
    let bought = true;
    while (bought) {
      bought = false;
      for (const id of SKILL_PRIORITY) {
        const s = G.SKILL_BY_ID[id];
        if (!s || meta.skills[id]) continue;
        if (!G.skillPrereqsMet(s, meta.skills) || !G.skillUnlocked(s, meta)) continue;
        if (meta.shards >= s.cost) { meta.shards -= s.cost; meta.skills[id] = true; bought = true; }
        break; // 優先順位どおりに貯める
      }
    }
  }
  function forge(meta) {
    // 強化素材と倉庫の消耗品を、持ち出し予定の上位装備へ注ぎ込む
    const carryN = meta.carrySlots + G.skillStructural(meta.skills).carryBonus;
    const gear = meta.carried.filter((x) => x.kind === "gear").sort((a, b) => score(b) - score(a)).slice(0, carryN);
    let fuelItems = meta.carried.filter((x) => x.kind === "item" && ["medkit", "serum", "charge", "torpedo", "coolant"].includes(x.itemId));
    // 回復キットはいくつか持ち出し用に残す
    for (const g of gear) {
      if ((g.forgeLv || 0) >= G.FORGE_LV_MAX) continue;
      const units = [];
      if (meta.forgeMaterial > 0) { for (let i = 0; i < meta.forgeMaterial; i++) units.push("M"); }
      for (const f of fuelItems) units.push(f);
      if (!units.length) break;
      const r = G.simulateForge(g.forgeLv || 0, g.forgeProgress || 0, units.map((u) => (u === "M" ? 1 : G.rarityIdx(u.rarity) + 1)));
      const used = units.slice(0, r.consumedCount);
      meta.forgeMaterial -= used.filter((u) => u === "M").length;
      const usedItems = new Set(used.filter((u) => u !== "M"));
      fuelItems = fuelItems.filter((f) => !usedItems.has(f));
      meta.carried = meta.carried.filter((x) => !usedItems.has(x));
      const ng = G.applyForgeLv(g, r.lv);
      ng.forgeProgress = r.progress;
      meta.carried[meta.carried.indexOf(g)] = ng;
    }
  }

  function newMeta() {
    return { shards: 0, skills: {}, checkpoint: 1, bestDepth: 1, clears: 0, carried: [], carrySlots: 1, relicSlots: 1, forgeMaterial: 0, roster: [], adDay: -1, adCounts: {} };
  }

  function runDive(meta, ctx) {
    ctx.dives++;
    ctx.time += 60; // 潜航準備(編成・持ち出し・スキル)
    const struct = G.skillStructural(meta.skills);
    const relicN = Math.max(meta.relicSlots || 1, struct.relicFloor);
    const carryN = meta.carrySlots + struct.carryBonus;
    const partyN = O.partyN || G.partyCap(meta.skills);
    const start = O.noCheckpoint ? 1 : (Math.min(meta.checkpoint, 10) - 1) * 10 + 1;
    // 編成(名簿から重複なし)
    const types = [...new Set([...meta.roster, "harpoon", "medic", "scanner"])].filter((t) => CT[t]);
    for (let i = types.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [types[i], types[j]] = [types[j], types[i]]; }
    if (O.forceParty) types.splice(0, types.length, ...O.forceParty); // 編成の監査用(--early)
    const crew = types.slice(0, partyN).map((type) => { const c = G.makeCrew(O.startCrewAtDepth ? start : 1, { type }); return { ...c, baseMaxHp: c.maxHp }; });
    while (crew.length < partyN) crew.push(null);
    // 持ち出し
    const pool = meta.carried.filter((x) => x.kind !== "relic").sort((a, b) => score(b) - score(a));
    const picked = pool.filter((x) => x.kind === "gear").slice(0, carryN);
    if (picked.length < carryN) picked.push(...pool.filter((x) => x.kind === "item").slice(0, carryN - picked.length));
    meta.carried = meta.carried.filter((x) => !picked.includes(x));
    const d = {
      depth: start, crew, relics: [], spareRelics: [], relicN, bag: [], bagCap: 12 + struct.bag, scrap: 0, lost: [],
      reviveUsed: false, guardTurns: 0, coolTurns: 0,
    };
    d.bag.push(G.makeConsumable("medkit"), ...struct.start.map((id) => G.makeConsumable(id)));
    d.bag.forEach((x) => (x.starter = true));
    d.bag.push(...picked);
    const sz = G.zoneOf(start);
    if (sz > 0) for (let i = 0; i < Math.min(relicN, sz); i++) { const r = G.makeRelic(d.relics, { luck: 1, depth: start }); if (!r) break; d.relics.push(r); }
    // 道具監査(--items): 指定の遺物を必ず持たせる(枠を1つ使い、潜航中に外さない)/消耗品を追加する
    if (O.forceRelic) {
      const def = G.RELICS.find((r) => r.id === O.forceRelic);
      d.relics = d.relics.filter((r) => r.relicId !== O.forceRelic).slice(0, Math.max(0, relicN - 1));
      d.relics.push({ id: "forced", kind: "relic", relicId: def.id, name: def.name, rarity: def.rarity, forced: true });
    }
    if (O.forceRecruit) {
      // 救難信号で1人勧誘済みの状態(海域入口の深度で生成。空席が無ければ一番弱い隊員と入れ替え)
      const nc0 = G.makeCrew(start, { type: O.forceRecruit });
      const nc = { ...nc0, baseMaxHp: nc0.maxHp, cd: 0, buffAtk: 0, guard: 0, down: false };
      const empty = d.crew.findIndex((x) => !x);
      if (empty >= 0) d.crew[empty] = nc;
      else { const wi = d.crew.map((c, i) => [c.atk * 3 + c.baseMaxHp, i]).sort((a, b) => a[0] - b[0])[0][1]; d.crew[wi] = nc; }
    }
    if (O.forceGear) d.bag.push(G.makeGear(start + 5, O.forceGear)); // 直後の tidy() で一番強い所へ装着される
    if (O.forceItems) for (const [id, n] of Object.entries(O.forceItems)) for (let i = 0; i < n; i++) d.bag.push({ ...G.makeConsumable(id), starter: true });
    d.crew.forEach((c) => { if (c) { c.maxHp = maxHpOf(c, d, meta); c.hp = c.maxHp; } });
    tidy(d, meta);
    d.crew.forEach((c) => { if (c) c.hp = c.maxHp; });

    let result = "lose";
    outer: for (let depth = start; depth <= 100; depth++) {
      d.depth = depth;
      const nodes = G.layerNodes(depth, sk(meta, "signalRate"), d.crew);
      for (const kind of nodes) {
        ctx.time += 3;
        if (hasR(d, "tideGlass")) d.crew.forEach((c) => { if (c && !c.down) c.hp = Math.min(c.maxHp, c.hp + Math.round(c.maxHp * 0.08)); });
        if (kind === "battle" || kind === "boss") {
          if (kind === "boss" && O.bossPrepAd && O.useAds && !d.prepAdUsed) {
            const alive = d.crew.filter((c) => c);
            const ratio = alive.reduce((a, c) => a + (c.down ? 0 : c.hp), 0) / alive.reduce((a, c) => a + c.maxHp, 0);
            if (ratio < 0.8 && adLeft(meta, ctx, "prep")) {
              watchAd(meta, ctx, "prep"); d.prepAdUsed = true;
              alive.forEach((c) => { c.down = false; c.hp = c.maxHp; c.burning = 0; c.poisoned = 0; });
            }
          }
          const r = battle(d, meta, kind, ctx);
          meta.bestDepth = Math.max(meta.bestDepth, depth);
          if (r === "lose") { ctx.stats.deathDepth.push(depth); break outer; }
          if (kind === "boss" && depth === 100) { result = "clear"; ctx.stats.relicAtClear = d.relics.map((r) => r.relicId); ctx.stats.zonesThisDive = G.zoneOf(depth) - G.zoneOf(start) + 1; ctx.stats.atClear = { carrySlots: meta.carrySlots, carryN, forge: meta.carried.filter((x) => x.kind === "gear").map((x) => x.forgeLv || 0).sort((a, b) => b - a).slice(0, 5), skills: Object.keys(meta.skills).length, party: partyN, relics: d.relics.map((r) => r.relicId) }; break outer; }
        } else midNode(kind, d, meta, ctx);
      }
    }
    // 帰還/全滅の確定: 持ち物は倉庫上限まで残る、遺物は強化素材へ
    const relics = [...d.relics, ...d.spareRelics];
    meta.forgeMaterial += relics.reduce((s, r) => s + G.relicMaterialValue(r), 0);
    let salvage = [...d.crew.filter(Boolean).flatMap((c) => [c.gear, c.weapon]).filter(Boolean), ...d.bag.filter((x) => !x.starter)];
    if (O.wipeKeep && result !== "clear") {
      if (O.useAds && adLeft(meta, ctx, "salvage")) watchAd(meta, ctx, "salvage");
      else { const k = O.wipeKeep(carryN); salvage = salvage.sort((a, b) => score(b) - score(a)).slice(0, k); ctx.stats.wipeLoss++; }
    }
    const storageN = 50 + G.skillStructural(meta.skills).storageBonus;
    meta.carried = [...meta.carried, ...salvage].sort((a, b) => score(b) - score(a)).slice(0, storageN);
    if (result !== "clear") interstitial(ctx, meta);
    buySkills(meta);
    forge(meta);
    return result;
  }

  function runPlayer(maxDives = 400) {
    const meta = newMeta();
    const ctx = { dives: 0, time: 0, stats: { battles: 0, bossBattles: 0, crewActions: 0, skills: 0, items: 0, dealt: 0, taken: 0, recruits: 0, anomalies: 0, bossParalyze: 0, ads: { revive: 0, double: 0, inter: 0, prep: 0, salvage: 0 }, reviveWins: 0, reviveBoss: 0, wipeLoss: 0, relicAtClear: [], firstClearDive: {}, deathDepth: [] } };
    while (ctx.dives < maxDives) {
      if (O.onDiveStart) O.onDiveStart(meta, ctx);
      const r = runDive(meta, ctx);
      if (r === "clear") return { cleared: true, dives: ctx.dives, hours: ctx.time / 3600, meta, stats: ctx.stats };
    }
    return { cleared: false, dives: ctx.dives, hours: ctx.time / 3600, meta, stats: ctx.stats };
  }
  // 1回だけ潜る(道具監査用)。metaは複製して使い、その潜航で今のチェックポイント海域を突破できたかを返す。
  function tryDive(meta0) {
    const meta = structuredClone(meta0);
    if (O.forceSkill) meta.skills[O.forceSkill] = true;
    meta.adDay = -1;
    const cp = meta.checkpoint;
    const ctx = { dives: 5, time: 0, stats: { battles: 0, bossBattles: 0, crewActions: 0, skills: 0, items: 0, dealt: 0, taken: 0, recruits: 0, anomalies: 0, bossParalyze: 0, ads: { revive: 0, double: 0, inter: 0, prep: 0, salvage: 0 }, reviveWins: 0, reviveBoss: 0, wipeLoss: 0, relicAtClear: [], firstClearDive: {}, deathDepth: [] } };
    const r = runDive(meta, ctx);
    const start = (Math.min(cp, 10) - 1) * 10 + 1;
    const cleared = r === "clear" || meta.checkpoint > cp;
    const dd = ctx.stats.deathDepth[0] ?? 101;
    // その海域の中でどこまで進めたか(0〜9=途中の階層で全滅、10=主まで倒した)
    return { cleared, progress: cleared ? 10 : Math.max(0, dd - start) };
  }
  // 新規プレイヤー(スキル・倉庫なし)が1回だけ潜った時の到達深度(序盤の監査用)
  function freshDive() {
    const meta = newMeta();
    const ctx = { dives: 5, time: 0, stats: { battles: 0, bossBattles: 0, crewActions: 0, skills: 0, items: 0, dealt: 0, taken: 0, recruits: 0, anomalies: 0, bossParalyze: 0, ads: { revive: 0, double: 0, inter: 0, prep: 0, salvage: 0 }, reviveWins: 0, reviveBoss: 0, wipeLoss: 0, relicAtClear: [], firstClearDive: {}, deathDepth: [] } };
    const r = runDive(meta, ctx);
    return r === "clear" ? 100 : (ctx.stats.deathDepth[0] ?? 100);
  }
  return { runPlayer, tryDive, freshDive, G };
}


const q = (arr, p) => { const s = arr.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
function scenario(label, src, opts) {
  const sim = makeSim(src, opts);
  const rs = [];
  // 2026-11-22: 1000だと序盤を強くした後に一部が上限で打ち切られ、中央値が短く出たため3000にした。
  for (let i = 0; i < N; i++) rs.push(sim.runPlayer(Number(process.env.MAXD || 3000)));
  const cl = rs.filter((r) => r.cleared);
  const f = (x) => (x == null ? "-" : typeof x === "number" ? x.toFixed(x < 10 ? 1 : 0) : x);
  const dives = cl.map((r) => r.dives), hours = cl.map((r) => r.hours);
  const ads = (k) => cl.map((r) => r.stats.ads[k]);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  console.log(`\n■ ${label}  (N=${N}, クリア ${cl.length}/${N})`);
  if (cl.length) {
    console.log(`  初回クリアまでの潜航: 中央値 ${q(dives, .5)} / 速い10% ${q(dives, .1)} / 遅い10% ${q(dives, .9)}`);
    console.log(`  プレイ時間(推定h):   中央値 ${f(q(hours, .5))} / 速い10% ${f(q(hours, .1))} / 遅い10% ${f(q(hours, .9))}`);
    const tot = (r) => Object.values(r.stats.ads).reduce((a, b) => a + b, 0);
    console.log(`  クリアまでの広告: 復活 ${f(sum(ads("revive")) / cl.length)} / 2倍 ${f(sum(ads("double")) / cl.length)} / 全画面 ${f(sum(ads("inter")) / cl.length)}  計 ${f(sum(cl.map(tot)) / cl.length)} 回(平均)  1時間あたり ${f(sum(cl.map(tot)) / sum(hours))}`);
    const z = [];
    for (let k = 1; k <= 10; k++) z.push(`Z${k}:${q(cl.map((r) => r.stats.firstClearDive[k] ?? 0), .5)}`);
    console.log(`  各海域の初回突破が何潜航目か(中央値): ${z.join(" ")}`);
    const rv = sum(rs.map((r) => r.stats.ads.revive)), rw = sum(rs.map((r) => r.stats.reviveWins));
    console.log(`  復活広告→その戦闘に勝った率 ${(rw / Math.max(1, rv) * 100).toFixed(0)}%  (うちボス戦での復活 ${(sum(rs.map((r) => r.stats.reviveBoss)) / Math.max(1, rv) * 100).toFixed(0)}%)`);
    const th = cl.filter((r) => r.stats.relicAtClear.includes("temperedHull")).length;
    console.log(`  クリア時に焼き入れ殻を装着 ${(th / cl.length * 100).toFixed(0)}%  クリアした潜航で突破した海域数(中央値) ${q(cl.map((r) => r.stats.zonesThisDive), .5)}`);
    const relicF = cl.map((r) => r.stats.bossParalyze);
    console.log(`  ボス麻痺回数(平均) ${f(sum(relicF) / cl.length)}  勧誘 ${f(sum(cl.map((r) => r.stats.recruits)) / cl.length)}`);
  }
  const allDeaths = rs.flatMap((r) => r.stats.deathDepth);
  const zh = Array(10).fill(0); for (const d0 of allDeaths) zh[Math.floor((d0 - 1) / 10)]++;
  console.log(`  全滅した海域の分布: ${zh.map((n, i) => `Z${i + 1}:${(n / Math.max(1, allDeaths.length) * 100).toFixed(0)}%`).join(" ")}`);
  const bossDeaths = allDeaths.filter((d0) => d0 % 10 === 0).length;
  console.log(`  全滅のうちボス戦: ${(bossDeaths / Math.max(1, allDeaths.length) * 100).toFixed(0)}%`);
  return rs;
}

// ---- 道具監査(--items) ----
// 各海域の「壁」で足止めされている最中のプレイヤーの状態(meta)を集め、そこから1回潜った時に
// その海域を突破できる確率を、「特定の遺物を1つ必ず持っている」「特定の消耗品を3個追加で
// 持っている」場合と、何も足さない場合とで比べる。1つの道具で突破率が跳ね上がるなら、
// その道具を引いた瞬間に壁が消える=強すぎる、と判断できる。
function itemAudit() {
  const extra = process.env.SD_REPLACE ? { srcReplace: JSON.parse(process.env.SD_REPLACE) } : {};
  const only = process.env.AUDIT_ONLY ? process.env.AUDIT_ONLY.split(",") : null;
  const ZS = [5, 7, 9, 10];
  const PER = Number(process.env.SNAPS || 30), K = Number(process.env.K || 20);
  const snaps = Object.fromEntries(ZS.map((z) => [z, []]));
  let taken = {};
  const collector = makeSim(SRC, { ...extra, onDiveStart: (meta) => {
    const z = meta.checkpoint;
    if (!snaps[z] || snaps[z].length >= PER || (taken[z] || 0) >= 2 || Math.random() > 0.15) return;
    taken[z] = (taken[z] || 0) + 1;
    snaps[z].push(structuredClone(meta));
  } });
  for (let p = 0; p < 80 && ZS.some((z) => snaps[z].length < PER); p++) { taken = {}; collector.runPlayer(1000); }
  const variants = [["(何も足さない)", {}]];
  for (const r of collector.G.RELICS) variants.push([`遺物:${r.name}`, { forceRelic: r.id }]);
  for (const id of ["medkit", "serum", "charge", "torpedo", "coolant"]) variants.push([`消耗品×3:${collector.G.CONSUMABLES[id].label}`, { forceItems: { [id]: 3 } }]);
  for (const [slot, name] of [["weapon", "武器"], ["suit", "耐圧服"], ["module", "モジュール"]]) {
    variants.push([`装備:☆5${name}`, { forceGear: { slot, rarity: "abyss" } }]);
  }
  for (const t of Object.keys(collector.G.CREW_TYPES)) variants.push([`勧誘:${collector.G.CREW_TYPES[t].label}`, { forceRecruit: t }]);
  if (process.env.AUDIT_SKILLS) {
    // スキル監査: そのスキルをまだ持っていない状態だけを使い、持たせた場合と比べる(残響片10あたりの伸びも出す)
    const ids = process.env.AUDIT_SKILLS === "all" ? collector.G.SKILL_TREE.map((x) => x.id) : process.env.AUDIT_SKILLS.split(",");
    const base = makeSim(SRC, { ...extra });
    console.log(`\nスキル監査(各海域の壁で足止め中の状態から1回潜る。各${K}回。数値は「持たせた時 − 持たない時」の階層差と、残響片10あたりの階層差)`);
    console.log(["スキル(コスト)".padEnd(24), ...ZS.map((z) => `海域${z}`.padStart(16))].join(""));
    for (const id of ids) {
      const sk = collector.G.SKILL_BY_ID[id];
      if (!sk) continue;
      const sim = makeSim(SRC, { ...extra, forceSkill: id });
      const cells = ZS.map((z) => {
        const pool = snaps[z].filter((m) => !m.skills[id] && collector.G.skillUnlocked(sk, m));
        if (pool.length < 5) return "-".padStart(16);
        let a = 0, b = 0, n = 0;
        for (const m of pool) for (let k = 0; k < K; k++) { a += sim.tryDive(m).progress; b += base.tryDive(m).progress; n++; }
        const d = (a - b) / n;
        return `${d >= 0 ? "+" : ""}${d.toFixed(2)}(${(d / sk.cost * 10).toFixed(2)})`.padStart(16);
      });
      console.log([`${sk.name}(${sk.cost})`.padEnd(24), ...cells].join(""));
    }
    return;
  }
  const keep = (label, o) => !only || label === "(何も足さない)" || only.some((k) => label.includes(k) || o.forceRelic === k);
  const rows = [];
  for (const [label, o] of variants) {
    if (!keep(label, o)) continue;
    const sim = makeSim(SRC, { ...extra, ...o });
    const cells = ZS.map((z) => {
      if (o.forceRelic && (collector.G.RELIC_MIN_ZONE[o.forceRelic] || 0) > z - 1) return null;
      let ok = 0, prog = 0, n = 0;
      for (const m of snaps[z]) for (let k = 0; k < K; k++) { const t = sim.tryDive(m); ok += t.cleared ? 1 : 0; prog += t.progress; n++; }
      return { clear: ok / n, prog: prog / n };
    });
    rows.push([label, cells]);
  }
  const base = rows[0][1];
  console.log(`\n海域の壁で足止め中の状態(各海域${PER}件×${K}回)から1回潜った時の、その海域で進めた階層の平均(10=主を撃破)と突破率`);
  console.log(["道具".padEnd(22), ...ZS.map((z) => `海域${z}`.padStart(22))].join(""));
  for (const [label, cells] of rows) {
    console.log([label.padEnd(22), ...cells.map((c, i) => {
      if (c == null) return "(未出現)".padStart(22);
      const d = c.prog - base[i].prog;
      return `${c.prog.toFixed(2)}(${d >= 0 ? "+" : ""}${d.toFixed(2)}) ${(c.clear * 100).toFixed(1)}%`.padStart(22);
    })].join(""));
  }
}


// ---- 人数監査(--party) ----
// 各海域の壁で足止め中の状態から、隊の人数だけを3〜8人に固定して1回潜り、その海域で進めた階層と
// 突破率を比べる。名簿は全8職種そろえる(人数の差だけを見るため)。人数を増やすスキルが「得をしない」
// 「簡単になりすぎる」のどちらにも寄っていないかを確かめる。
function partyAudit() {
  const extra = process.env.SD_REPLACE ? { srcReplace: JSON.parse(process.env.SD_REPLACE) } : {};
  const ZS = (process.env.ZONES || "2,3,5,7,9,10").split(",").map(Number);
  const PER = Number(process.env.SNAPS || 30), K = Number(process.env.K || 20);
  const snaps = Object.fromEntries(ZS.map((z) => [z, []]));
  let taken = {};
  const collector = makeSim(SRC, { ...extra, onDiveStart: (meta) => {
    const z = meta.checkpoint;
    if (!snaps[z] || snaps[z].length >= PER || (taken[z] || 0) >= 2 || Math.random() > 0.15) return;
    taken[z] = (taken[z] || 0) + 1;
    snaps[z].push(structuredClone(meta));
  } });
  for (let p = 0; p < 80 && ZS.some((z) => snaps[z].length < PER); p++) { taken = {}; collector.runPlayer(1000); }
  const all = Object.keys(collector.G.CREW_TYPES);
  console.log(`\n人数監査(各海域の壁の状態${PER}件×${K}回。進めた階層の平均(10=主を撃破)と突破率)`);
  console.log(["人数".padEnd(8), ...ZS.map((z) => `海域${z}`.padStart(16))].join(""));
  for (let n = 3; n <= 8; n++) {
    const sim = makeSim(SRC, { ...extra, partyN: n });
    const cells = ZS.map((z) => {
      let ok = 0, prog = 0, c = 0;
      for (const m0 of snaps[z]) { const m = { ...m0, roster: [...all] }; for (let k = 0; k < K; k++) { const t = sim.tryDive(m); ok += t.cleared ? 1 : 0; prog += t.progress; c++; } }
      return `${(prog / c).toFixed(2)} ${(ok / c * 100).toFixed(0).padStart(3)}%`.padStart(16);
    });
    console.log([`${n}人`.padEnd(8), ...cells].join(""));
  }
}

const N = Number(process.argv.find((x) => /^\d+$/.test(x)) || process.env.N || 40);
if (process.argv.includes("--party")) { partyAudit(); } else if (process.argv.includes("--items")) { itemAudit(); } else {
console.log("=== 深海戦航 メタ進行シミュレーション ===");
const optsMain = { useAds: !process.env.SD_NO_ADS, noTemperedHull: !!process.env.SD_NO_HULL };
const rsMain = scenario(`現行(広告${optsMain.useAds ? "あり" : "なし"}${optsMain.noTemperedHull ? "・焼き入れ殻なし" : ""})`, SRC, optsMain);
const medMain = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const h of [1, 4]) {
  const days = rsMain.filter((r) => r.cleared).map((r) => Math.ceil(r.hours / h));
  if (days.length) console.log(`  1日${h}時間遊ぶ人のクリアまで: 中央値 ${medMain(days)} 日`);
}
}
