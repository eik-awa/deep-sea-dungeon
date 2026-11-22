// ダンジョンローグ(霧渡りの森 / kiriwatari-no-mori.jsx)のメタ進行シミュレーション。
// 深海戦航の sim-meta-progression.mjs と同じ考え方・同じ時間モデルで、
// 「初回クリア(百層踏破)までの転生回数・プレイ時間・広告視聴数」を測る。
// 数値・敵/ボス/武器/防具/消耗品/スキル定義は本体から文字列で切り出して評価する。
// 深海戦航の難易度の比較基準として使う(ダンジョンローグ本体は ~/rogue-like-dungeon)。
//   node scripts/sim-dungeon-rogue-ref.mjs 8       … 初回クリアまで(後半は下記の理由でほぼ未達)
//   FARM=2 で章ワープ周回あり。2026-11-22 時点、1〜7章の到達は約0.3/1.3/10/20/45/80/95時間。
// 既知の限界: 8章以降はスキル全取得・周回ありでも突破できず、実プレイ(1か月強でクリア)と合わない。
// 後半の数値は当てにせず、序盤〜7章の形の比較に使う。
import fs from "node:fs";

const SRC = process.env.DR_SRC || "/Users/awa/rogue-like-dungeon/rogue-like-dungeon/rogue-like-dungeon/kiriwatari-no-mori.jsx";

export function loadDR(src = SRC) {
  const text = fs.readFileSync(src, "utf8");
  const cutEx = (a, b) => { const i = text.indexOf(a); const j = text.indexOf(b, i); if (i < 0 || j < 0) throw new Error("marker " + a); return text.slice(i, j); };
  const cut = (a, b) => { const i = text.indexOf(a); const j = text.indexOf(b, i); if (i < 0 || j < 0) throw new Error("marker " + a); return text.slice(i, j + b.length); };
  const code = [
    cut("const RARITIES = [", "function rollEnchantLevel() {"),
    "  const total = ENCH_LEVEL_WEIGHT.reduce((a, b) => a + b, 0); let roll = Math.random() * total; for (let i = 0; i < ENCH_LEVEL_WEIGHT.length; i++) { roll -= ENCH_LEVEL_WEIGHT[i]; if (roll <= 0) return i + 1; } return 1; }",
    cut("const ARMOR_TYPES = {", "const bombPowerAt = (floor) => 30 + Math.round(floor * 4);"),
    cutEx("const ENEMY_BOOK = {", "const floorLabel ="),
    "const rnd = (a, b) => a + Math.random() * (b - a); const ri = (a, b) => Math.floor(rnd(a, b + 1)); const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]; let UID = 1; const uid = () => `e${UID++}`;",
    cutEx("function weaponSlotsOf(m) {", "/* ------------------------------------------------------------\n   ボスラッシュ"),
    cutEx("const rareCooldownOf", "/* ------------------------------------------------------------\n   永続データ"),
    cut("const RUSH_CATEGORY = ", "function skillUnlocked(skill, meta) {") + "\n" + cut("  const u = skill.unlock;", "\n}"),
    cutEx("function skillEffectTotal(skills, type, filter) {", "const SKILLTREE_MIGRATION_VERSION"),
    cut("function skillPrereqsMet(skill, skills) {", "\n}"),
    cut("const BALANCE = {", "const AFF_WEAK = BALANCE.affWeak, AFF_RES = BALANCE.affResist;"),
    cut("function floorNodes(floor) {", "return [\"battle\", mid, \"battle\"];\n}"),
  ].join("\n");
  const stub = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => "" : stub), apply: () => stub, set: () => true, construct: () => stub });
  const env = new Proxy({}, {
    has: (t, k) => !(k in globalThis),
    get: (t, k) => (k === Symbol.unscopables ? undefined : stub),
  });
  const names = ["RARITIES", "WEAPON_TYPES", "ENEMY_POISON", "ENCHANTS", "ENCHANT_IDS", "ARMOR_TYPES", "CONSUMABLES", "bombPowerAt", "ENEMY_BOOK", "RARE_ENEMY", "STAGES", "stageOf", "floorInStage",
    "weaponSlotsOf", "invCapOf", "rareChanceOf", "makeWeapon", "makeArmor", "makeConsumable", "makeEnemy", "makeRareEnemy", "makeBoss", "enemiesForEncounter",
    "SKILL_TREE", "skillUnlocked", "skillEffectTotal", "skillPrereqsMet", "BALANCE", "BASE_HP", "floorNodes", "enchantValueOf"];
  const fn = new Function("__env", `with (__env) { ${code}\n return { ${names.join(",")} }; }`);
  return fn(env);
}

export function makeDRSim(opts = {}) {
  const D = loadDR(opts.src);
  const O = { useAds: true, hoursPerDay: 4, dailyEvent: true, farmReps: Number(process.env.FARM ?? 0), ...opts };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const sk = (meta, type, f) => D.skillEffectTotal(meta.skills, type, f);
  const SKILL_BY_ID = Object.fromEntries(D.SKILL_TREE.map((s) => [s.id, s]));
  const WT = D.WEAPON_TYPES;
  const AFF_W = D.BALANCE.affWeak, AFF_R = D.BALANCE.affResist;

  const maxHpOf = (r, meta) => D.BASE_HP + (meta.bonusHp || 0) + sk(meta, "maxHp") + Object.values(r.armor).reduce((a, x) => a + (x ? x.hp : 0), 0);
  const defOf = (r, meta) => Math.round(Object.values(r.armor).reduce((a, x) => a + (x ? x.def : 0), 0) * (1 + sk(meta, "defPct")));

  // ---- 広告(リワード1日5回・全用途共通。全画面広告は無い) ----
  const dayOf = (ctx) => Math.floor(ctx.time / (O.hoursPerDay * 3600));
  function rollDay(meta, ctx) {
    const d = dayOf(ctx);
    if (meta.adDay !== d) {
      meta.adDay = d; meta.adCount = 0;
      // 宝樹の祠(1日1回): 雫1つ分の変換。広告を見るともう1つ。
      if (O.dailyEvent && meta.clearsOrProgress !== false) {
        ctx.time += 60;
        gainDew(meta, ctx, 1, true);
        if (adLeft(meta, ctx)) { watchAd(meta, ctx, "event"); gainDew(meta, ctx, 1, true); }
      }
    }
  }
  const adLeft = (meta, ctx) => { rollDayNoEvent(meta, ctx); return O.useAds && meta.adCount < 5; };
  function rollDayNoEvent(meta, ctx) { const d = dayOf(ctx); if (meta.adDay !== d) { meta.adDay = d; meta.adCount = 0; meta.pendingEvent = true; } }
  function watchAd(meta, ctx, kind) { meta.adCount++; ctx.stats.ads[kind] = (ctx.stats.ads[kind] || 0) + 1; ctx.time += 30; }
  function dailyEvent(meta, ctx) {
    rollDayNoEvent(meta, ctx);
    if (!O.dailyEvent || !meta.pendingEvent) return;
    meta.pendingEvent = false;
    ctx.time += 60;
    gainDew(meta, ctx, 1);
    if (adLeft(meta, ctx)) { watchAd(meta, ctx, "event"); gainDew(meta, ctx, 1); }
  }
  // 雫: 継承枠が3になるまでは枠、それ以降は結晶(スキル通貨)に変える
  function gainDew(meta, ctx, n = 1) {
    for (let i = 0; i < n; i++) {
      if ((meta.slots || 1) < (O.slotTarget ?? 3)) meta.slots = (meta.slots || 1) + 1; else meta.dewBank += 1;
      ctx.stats.dew++;
    }
  }

  // ---- 戦闘 ----
  function hit(e, raw, dt, mult, w) {
    let aff = 1;
    const ench = w?.ench, ev = ench ? D.enchantValueOf(w) : 0;
    if (e.weak.includes(dt)) aff = ench === "weakbane" ? AFF_W + ev : AFF_W;
    else if (e.resist.includes(dt)) aff = ench === "resbreak" ? AFF_R + ev : AFF_R;
    const pierce = ench === "pierce" ? ev : 0;
    const dmg = Math.max(1, Math.round(raw * mult * aff * rnd(0.9, 1.1)) - Math.round(e.def * (1 - pierce)));
    e.hp = Math.max(0, e.hp - dmg);
    return dmg;
  }
  const affOf = (e, dt) => (e.weak.includes(dt) ? AFF_W : e.resist.includes(dt) ? AFF_R : 1);
  function rawOf(w, r, meta) {
    const t = WT[w.type];
    const atkMul = r.player.atkUp > 0 ? 1.4 + sk(meta, "sporeAtkBonus") : 1;
    return w.atk * atkMul * (1 + sk(meta, "elementDmgPct", (x) => x.element === t.dmgType)) * (1 + sk(meta, "allDmgPct"));
  }
  // その武器で今撃った時の価値(与ダメの期待値。倒し切れる分にボーナス)
  function weaponValue(w, r, meta, enemies) {
    const t = WT[w.type];
    const raw = rawOf(w, r, meta);
    const alive = enemies.filter((e) => e.hp > 0);
    const one = (e, mult) => Math.min(e.hp, Math.max(1, raw * mult * affOf(e, t.dmgType) - e.def));
    const threat = (e) => (e.rare ? 3 : 1) * (e.atk + 1);
    let best = 0, bestT = null;
    const singles = { dagger: 2 * (1 + (0.25 + sk(meta, "critChancePct")) * 0.8), greatsword: 2.2, bow: 1, axe: 1.6, spear: 1.1, staff: 1.4 };
    if (t && (w.type === "book" || w.type === "instrument")) {
      let v = 0; for (const e of alive) v += one(e, 1) * (1 + (one(e, 1) >= e.hp ? 0.6 : 0)) * threat(e) / 10;
      if (w.type === "instrument") v += alive.reduce((a, e) => a + e.atk * 0.2 * 2, 0) * 0.5;
      return { v, target: alive[0] };
    }
    for (const e of alive) {
      let d = one(e, singles[w.type] || 1);
      if (w.type === "dagger") d = Math.min(e.hp, Math.max(1, raw * affOf(e, t.dmgType) - e.def) * singles.dagger);
      let v = d * (1 + (d >= e.hp ? 0.6 : 0)) * threat(e) / 10;
      if (w.type === "bow" && alive.length > 1) v += one(alive.find((x) => x !== e), 0.5) * 0.5;
      if (w.type === "spear") v += Math.min(e.hp - d, raw * 0.3 * 2) * 0.6;
      if (w.type === "staff") v += Math.min(maxHpOf(r, meta) - r.player.hp, maxHpOf(r, meta) * 0.1) * 0.5;
      if (v > best) { best = v; bestT = e; }
    }
    return { v: best, target: bestT };
  }

  function battle(r, meta, kind, ctx) {
    const st = ctx.stats;
    let enemies = kind === "boss" ? [D.makeBoss(r.floor)] : D.enemiesForEncounter(r.floor, r.lastRare || 0, D.rareChanceOf(meta, r.floor));
    if (enemies.some((e) => e.rare)) r.lastRare = r.floor;
    r.cds = {};
    const mx0 = maxHpOf(r, meta);
    const bsh = sk(meta, "battleStartHealPct"); if (bsh > 0) r.player.hp = Math.min(mx0, r.player.hp + Math.round(mx0 * bsh));
    st.battles++;
    for (let turn = 1; turn <= 80; turn++) {
      const mx = maxHpOf(r, meta);
      const p = r.player;
      ctx.time += 2.6;
      // ---- プレイヤーの行動(1ターン1回) ----
      const bossCharging = enemies.some((e) => e.boss && e.charge && e.hp > 0);
      const spendItem = (id) => { const i = r.inv.findIndex((x) => x.kind === "item" && x.itemId === id); if (i < 0) return false; r.inv.splice(i, 1); return true; };
      let acted = false;
      if (p.hp < mx * 0.3 && spendItem(p.hp < mx * 0.2 ? "berryBig" : "berrySmall")) { p.hp = Math.min(mx, p.hp + Math.round(mx * (p.hp < mx * 0.2 ? 0.75 : 0.35))); acted = true; }
      else if (p.hp < mx * 0.3 && spendItem("berryBig")) { p.hp = Math.min(mx, p.hp + Math.round(mx * 0.75)); acted = true; }
      else if (p.poison > 0 && p.hp < mx * 0.5 && spendItem("antidote")) { p.poison = 0; p.hp = Math.min(mx, p.hp + Math.round(mx * 0.1)); acted = true; }
      else if (bossCharging && p.hp < mx * 0.7) { p.guard = true; p.hp = Math.min(mx, p.hp + Math.round(mx * 0.05)); acted = true; }
      else if (kind === "boss" && turn === 1 && !(p.atkUp > 0) && spendItem("spore")) { p.atkUp = 3 + sk(meta, "sporeTurnsBonus") + 1; acted = true; }
      else {
        const alive = enemies.filter((e) => e.hp > 0);
        const bp = D.bombPowerAt(r.floor);
        const ready = r.weapons.filter((w) => w && !(r.cds[w.id] > 0));
        let best = null, bv = -1;
        for (const w of ready) { const x = weaponValue(w, r, meta, enemies); if (x.v > bv) { bv = x.v; best = { w, t: x.target }; } }
        const bombV = alive.reduce((a, e) => a + Math.min(e.hp, bp) * (e.atk + 1) / 10 * (bp >= e.hp ? 1.6 : 1), 0);
        if (alive.length >= 2 && bombV > bv * 1.6 && spendItem("bomb")) { for (const e of alive) e.hp = Math.max(0, e.hp - bp); acted = true; }
        else if (best) { attack(best.w, best.t, r, meta, enemies); acted = true; }
      }
      if (!acted) { p.guard = true; }
      if (enemies.every((e) => e.hp <= 0)) return won(r, meta, enemies, kind, ctx);
      // ---- 敵の行動 ----
      const def = defOf(r, meta);
      const dodge = sk(meta, "dodgeChancePct");
      const pImm = sk(meta, "poisonImmune") > 0;
      let endure = sk(meta, "endure") > 0 && p.hp >= mx * 0.5;
      const n0 = enemies.length;
      for (let i = 0; i < n0; i++) {
        const e = enemies[i];
        if (!e || e.hp <= 0 || p.hp <= 0) continue;
        ctx.time += 0.45;
        if (e.rare) { e.fleeIn -= 1; if (e.fleeIn <= 0) { e.hp = 0; e.fled = true; } continue; }
        const weaken = e.atkDown > 0 ? 0.8 : 1;
        let dmg = Math.max(1, Math.round(e.atk * weaken * rnd(0.9, 1.1)) - def);
        if (e.boss) {
          const maxS = e.final ? 2 : 1, done = e.summoned || 0;
          if (e.hp < e.maxHp * (done === 0 ? 0.55 : 0.25) && done < maxS && enemies.filter((x) => x.hp > 0).length < 3) {
            e.summoned = done + 1; enemies = [...enemies, ...e.summons.map((id) => D.makeEnemy(id, r.floor))]; continue;
          }
          if (e.charge) { dmg = Math.max(1, dmg * 2); e.charge = false; }
          else if (Math.random() < 0.28) { e.charge = true; continue; }
        }
        if (p.guard) dmg = Math.max(1, Math.round(dmg / 2));
        if (dodge > 0 && Math.random() < dodge) dmg = 0;
        else { const lc = sk(meta, "lowHpDmgReduction", (eff) => p.hp <= mx * (eff.threshold ?? 0.25)); if (lc > 0) dmg = Math.max(1, Math.round(dmg * (1 - lc))); }
        p.hp = Math.max(0, p.hp - dmg);
        st.taken += dmg;
        if (p.hp <= 0 && endure) { endure = false; p.hp = 1; }
        if (e.drain && dmg > 0) e.hp = Math.min(e.maxHp, e.hp + Math.round(dmg / 2));
        if (e.poison && !pImm && Math.random() < 0.4 && p.poison <= 0) p.poison = 3;
        if (e.atkDown > 0) e.atkDown -= 1;
      }
      if (p.hp > 0) for (const e of enemies) if (e.hp > 0 && e.poisonT > 0) { e.hp -= Math.min(e.hp, Math.max(1, e.poisonDmg || 1)); e.poisonT -= 1; }
      if (p.hp > 0 && p.poison > 0) { p.hp = Math.max(0, p.hp - Math.max(2, Math.round(mx * 0.06))); p.poison -= 1; }
      if (p.atkUp > 0) p.atkUp -= 1;
      p.guard = false;
      for (const k of Object.keys(r.cds)) { r.cds[k] -= 1; if (r.cds[k] <= 0) delete r.cds[k]; }
      if (p.hp <= 0) {
        if (!r.reviveUsed && adLeft(meta, ctx)) { watchAd(meta, ctx, "revive"); r.reviveUsed = true; p.hp = mx; p.poison = 0; continue; }
        return "lose";
      }
      if (enemies.every((e) => e.hp <= 0)) return won(r, meta, enemies, kind, ctx);
    }
    return "lose";
  }

  function attack(w, target, r, meta, enemies) {
    const t = WT[w.type];
    const raw = rawOf(w, r, meta);
    const alive = () => enemies.filter((e) => e.hp > 0);
    if (!target || target.hp <= 0) target = alive()[0];
    if (!target) return;
    let dealt = 0;
    if (w.type === "dagger") { const cc = 0.25 + sk(meta, "critChancePct"); for (let i = 0; i < 2 && target.hp > 0; i++) dealt += hit(target, raw, t.dmgType, Math.random() < cc ? 1.8 : 1, w); }
    else if (w.type === "greatsword") dealt += hit(target, raw, t.dmgType, 2.2, w);
    else if (w.type === "bow") { dealt += hit(target, raw, t.dmgType, 1, w); const o = alive().filter((e) => e !== target); if (o.length) dealt += hit(pick(o), raw, t.dmgType, 0.5, w); }
    else if (w.type === "axe") { dealt += hit(target, raw, t.dmgType, 1.6, w); target.def -= Math.min(2, target.def); }
    else if (w.type === "spear") {
      dealt += hit(target, raw, t.dmgType, 1.1, w);
      const turns = Math.min(D.ENEMY_POISON.turnsMax, D.ENEMY_POISON.turnsBase + sk(meta, "enemyPoisonTurns"));
      const pct = Math.min(D.ENEMY_POISON.pctMax, D.ENEMY_POISON.pct.spear + sk(meta, "enemyPoisonPctAdd")) - (target.boss ? D.ENEMY_POISON.bossPctCut : 0);
      const base = w.atk * (1 + sk(meta, "elementDmgPct", (x) => x.element === t.dmgType)) * (1 + sk(meta, "allDmgPct"));
      if (target.hp > 0) { target.poisonT = Math.max(target.poisonT || 0, turns); target.poisonDmg = Math.max(target.poisonDmg || 0, Math.max(1, Math.round(base * pct))); }
    } else if (w.type === "book") { for (const e of alive()) dealt += hit(e, raw, t.dmgType, 1, w); }
    else if (w.type === "staff") { dealt += hit(target, raw, t.dmgType, 1.4, w); const mx = maxHpOf(r, meta); r.player.hp = Math.min(mx, r.player.hp + Math.round(mx * 0.1)); }
    else if (w.type === "instrument") { for (const e of alive()) { dealt += hit(e, raw, t.dmgType, 1, w); e.atkDown = 2 + sk(meta, "instrumentDebuffTurns"); } }
    const ls = sk(meta, "lifestealPct", (x) => x.element === t.dmgType) + (w.ench === "vampire" ? D.enchantValueOf(w) : 0);
    if (ls > 0) { const mx = maxHpOf(r, meta); r.player.hp = Math.min(mx, r.player.hp + Math.round(dealt * ls)); }
    const cd = w.ench === "swift" && t.cd > 0 && Math.random() < D.enchantValueOf(w) ? 0 : t.cd;
    if (cd > 0) r.cds[w.id] = cd + 1;
  }

  function won(r, meta, enemies, kind, ctx) {
    ctx.time += 4;
    const killed = enemies.filter((e) => e.hp <= 0 && !e.fled);
    const drops = [];
    const luck = sk(meta, "dropLuck");
    for (const e of killed) {
      if (e.rare) { drops.push(D.makeConsumable("dew")); drops.push(D.makeWeapon(r.floor, { rarity: Math.random() < 0.3 ? "legend" : "epic" })); ctx.stats.rares++; continue; }
      if (e.boss) {
        const si = D.stageOf(r.floor);
        if (!meta.mossHeartStages.includes(si)) { meta.mossHeartStages.push(si); meta.bonusHp = (meta.bonusHp || 0) + 6; }
        drops.push(D.makeWeapon(r.floor, { rarity: "legend" })); drops.push(D.makeArmor(r.floor, { rarity: "epic" }));
        continue;
      }
      const roll = Math.random(), wMax = r.floor <= 10 ? 0.64 : 0.62;
      if (roll < 0.38) drops.push(D.makeConsumable(null, r.floor));
      else if (roll < wMax) drops.push(D.makeWeapon(r.floor, { luck }));
      else if (roll < wMax + 0.12) drops.push(D.makeArmor(r.floor, { luck }));
    }
    if (!drops.length) drops.push(D.makeConsumable(null, r.floor));
    if (drops.some((d) => d.itemId === "dew") && adLeft(meta, ctx)) { watchAd(meta, ctx, "dew"); drops.push(D.makeConsumable("dew")); }
    for (const it of drops) take(r, meta, it, ctx);
    tidy(r, meta);
    if (kind === "boss") {
      const stage = D.stageOf(r.floor) + 1;
      if (!ctx.stats.firstClear[stage]) { ctx.stats.firstClear[stage] = ctx.runs; ctx.stats.firstClearH = ctx.stats.firstClearH || {}; ctx.stats.firstClearH[stage] = +(ctx.time / 3600).toFixed(1); }
      if (stage >= 10) { meta.clears++; meta.checkpoint = 1; return "clear"; }
      meta.checkpoint = Math.max(meta.checkpoint, stage + 1);
    }
    return "win";
  }
  const score = (it) => {
    const ri = D.RARITIES.findIndex((x) => x.id === it.rarity);
    if (it.kind === "item") return 10 + ri + (it.itemId === "berryBig" ? 5 : 0);
    if (it.kind === "weapon") return ri * 100 + it.atk;
    return ri * 100 + it.def * 3 + it.hp;
  };
  function take(r, meta, it, ctx) {
    if (it.kind === "item" && it.itemId === "dew") { gainDew(meta, ctx, 1); return; }
    if (r.inv.length >= D.invCapOf(meta)) {
      const worst = r.inv.slice().sort((a, b) => score(a) - score(b))[0];
      if (score(worst) >= score(it)) return;
      r.inv.splice(r.inv.indexOf(worst), 1);
    }
    r.inv.push(it);
  }
  // 武器: 実効火力(攻撃力×武器ごとの倍率)の高い順に、同じ属性は2本までで枠を埋める
  const wPow = (w) => w.atk * ({ dagger: 2.4, greatsword: 2.2 / 1.6, bow: 1.4, axe: 1.6 / 1.3, spear: 1.5, book: 1.6, staff: 1.4 / 1.2, instrument: 1.5 }[w.type] || 1);
  function tidy(r, meta) {
    const slots = D.weaponSlotsOf(meta);
    const all = [...r.weapons.filter(Boolean), ...r.inv.filter((x) => x.kind === "weapon")].sort((a, b) => wPow(b) - wPow(a));
    const chosen = [], perType = {};
    for (const w of all) { const dt = WT[w.type].dmgType; if (chosen.length < slots && (perType[dt] || 0) < 2) { chosen.push(w); perType[dt] = (perType[dt] || 0) + 1; } }
    for (const w of all) if (chosen.length < slots && !chosen.includes(w)) chosen.push(w);
    const oldMx = maxHpOf(r, meta);
    r.weapons = chosen;
    const armors = [...Object.values(r.armor).filter(Boolean), ...r.inv.filter((x) => x.kind === "armor")];
    for (const slot of Object.keys(D.ARMOR_TYPES)) { const c = armors.filter((a) => a.slot === slot).sort((a, b) => (b.def * 3 + b.hp) - (a.def * 3 + a.hp))[0]; r.armor[slot] = c || null; }
    const used = new Set([...chosen, ...Object.values(r.armor).filter(Boolean)]);
    r.inv = r.inv.filter((x) => !used.has(x));
    // 余った武器・防具は上位だけ袋に残す(継承候補)
    const spares = r.inv.filter((x) => x.kind !== "item").sort((a, b) => score(b) - score(a));
    r.inv = [...r.inv.filter((x) => x.kind === "item"), ...spares.slice(0, 4)];
    const newMx = maxHpOf(r, meta);
    r.player.hp = Math.max(1, Math.min(newMx, r.player.hp + (newMx - oldMx)));
    // 戦闘外の回復
    while (r.player.hp < newMx * 0.45) {
      const i = r.inv.findIndex((x) => x.kind === "item" && (x.itemId === "berrySmall" || x.itemId === "berryBig"));
      if (i < 0) break;
      const big = r.inv[i].itemId === "berryBig"; r.inv.splice(i, 1);
      r.player.hp = Math.min(newMx, r.player.hp + Math.round(newMx * (big ? 0.75 : 0.35)));
    }
  }

  const SKILL_PRIORITY = [
    "vitalitySeed", "weaponSlot4", "guardSeed", "regenSeed", "bladeBasics", "magicBasics", "bluntBasics", "pierceBasics", "soundBasics", "startAntidote", "bagCapI",
    "vitalityI", "dodgeI", "startBerryS", "weaponSlot5", "goldSenseI", "guardMastery", "vitalityII", "regen", "warmUp", "dodgeII", "bladeMastery", "magicMastery",
    "bluntMastery", "pierceMastery", "soundMastery", "lastStand", "weaponSlot6", "vitalityIII", "specialHp", "warmUp2", "luckyEyeI", "goldSenseII", "fateMemory",
    "startBerryS2", "startBerryB", "powerSeal", "specialDodge", "guardMastery2", "regen2", "goldSenseIII", "luckyEyeII", "warmUp3", "critUp", "magicWard",
    "bladeSoul", "magicDepth", "bluntWeight", "pierceDepth", "soundEcho", "startBerryB2", "specialHp2", "lastStand2", "endure", "titanSeal", "dodgeIII", "goldSenseIV",
  ];
  function buySkills(meta) {
    let bought = true;
    while (bought) {
      bought = false;
      for (const id of SKILL_PRIORITY) {
        const s = SKILL_BY_ID[id];
        if (!s || meta.skills[id]) continue;
        if (!D.skillPrereqsMet(s, meta.skills) || !D.skillUnlocked(s, meta)) continue;
        if (meta.dewBank >= s.cost) { meta.dewBank -= s.cost; meta.skills[id] = true; bought = true; }
        break;
      }
      // 2026-11-22 修正: 優先リストに無いスキル(余韻・毒・鞄II/III・胞子・会心の極み等)も、
      // 雫が余っていれば安い順に買う(以前は一切買わず、700時間で雫が約1900個余っていた)。
      if (!bought && O.buyAll !== false) {
        const rest = D.SKILL_TREE.filter((s) => !meta.skills[s.id] && !String(s.id).startsWith("rush") && D.skillPrereqsMet(s, meta.skills) && D.skillUnlocked(s, meta)).sort((a, b) => a.cost - b.cost);
        if (rest.length && meta.dewBank >= rest[0].cost) { meta.dewBank -= rest[0].cost; meta.skills[rest[0].id] = true; bought = true; }
      }
    }
  }

  function startState(meta) {
    const slots = D.weaponSlotsOf(meta);
    const weapons = [];
    const inv = [];
    for (const it of meta.inherited) { if (it.kind === "weapon" && weapons.length < slots) weapons.push(it); else inv.push(it); }
    if (!weapons.length) weapons.push(D.makeWeapon(4, { type: "dagger", rarity: "common" }));
    inv.push(D.makeConsumable("berrySmall"), D.makeConsumable("berrySmall"), D.makeConsumable("antidote"));
    const s = meta.skills;
    if (s.startAntidote) inv.push(D.makeConsumable("antidote"));
    if (s.startAntidote2) inv.push(D.makeConsumable("antidote"));
    if (s.startBerryS) inv.push(D.makeConsumable("berrySmall"));
    if (s.startBerryS2) inv.push(D.makeConsumable("berrySmall"));
    if (s.fateMemory) inv.push(D.makeConsumable("spore"));
    if (s.fateMemory2) inv.push(D.makeConsumable("spore"));
    if (s.startBerryB) inv.push(D.makeConsumable("berryBig"));
    if (s.startBerryB2) inv.push(D.makeConsumable("berryBig"));
    if (s.startBerryB3) inv.push(D.makeConsumable("berryBig"));
    if (s.fateMemory3) inv.push(D.makeConsumable("spore"));
    const armor = { helm: null, armor: null, charm: null };
    // 転生先の章: 行き詰まっている時は手前の章から装備を整え直す(backoff は runOnce で調整)
    const startCh = Math.max(1, Math.min(meta.checkpoint, 10) - (meta.backoff || 0));
    const r = { startCh, floor: (startCh - 1) * 10 + 1, weapons, armor, inv, cds: {}, player: { hp: 0, poison: 0, atkUp: 0, guard: false }, reviveUsed: false, lastRare: 0 };
    tidy(r, meta);
    r.player.hp = maxHpOf(r, meta);
    return r;
  }

  function runOnce(meta, ctx) {
    ctx.runs++;
    ctx.time += 30;
    dailyEvent(meta, ctx);
    buySkills(meta);
    const r = startState(meta);
    meta.inherited = [];
    let result = "lose";
    let farmed = 0;
    outer: for (let f = r.floor; f <= 100; f++) {
      // 2026-11-22 追加: 章ワープでの周回(warpToChapter)。未踏破の章の入口で、その章で2回以上
      // 倒れていれば、装備とHPを保ったまま1つ前の章へ戻ってやり直す(主の伝説武器・☆4防具を集める)。
      const fc = D.stageOf(f) + 1;
      if (O.farmReps > 0 && f > 10 && (f - 1) % 10 === 0 && fc >= meta.checkpoint && farmed < O.farmReps && (meta.fails?.[fc] || 0) >= 2) {
        farmed++; ctx.stats.farms = (ctx.stats.farms || 0) + 1; f -= 10;
      }
      r.floor = f;
      for (const kind of D.floorNodes(f)) {
        ctx.time += 3;
        if (kind === "battle" || kind === "boss") {
          const res = battle(r, meta, kind, ctx);
          meta.bestFloor = Math.max(meta.bestFloor, f);
          if (res === "lose") { ctx.stats.deathFloor.push(f); meta.fails = meta.fails || {}; const dc = D.stageOf(f) + 1; meta.fails[dc] = (meta.fails[dc] || 0) + 1; break outer; }
          if (res === "clear") { result = "clear"; break outer; }
        } else if (kind === "chest") {
          ctx.time += 5;
          take(r, meta, Math.random() < 0.65 ? D.makeWeapon(f, { luck: 1.3 }) : D.makeArmor(f, { luck: 1.3 }), ctx);
          if (Math.random() < D.BALANCE.chestDewChance) {
            gainDew(meta, ctx, 1);
            if (adLeft(meta, ctx)) { watchAd(meta, ctx, "dew"); gainDew(meta, ctx, 1); }
          }
          tidy(r, meta);
        } else if (kind === "spring") {
          ctx.time += 5;
          const mx = maxHpOf(r, meta); r.player.hp = Math.min(mx, r.player.hp + Math.round(mx * 0.5)); r.player.poison = 0;
          if (Math.random() < 0.35) take(r, meta, D.makeConsumable(null, f), ctx);
        }
      }
    }
    // 次の転生先: 始めた章の中で倒れた(=1章も進めなかった)なら1章手前から、2章以上進めたら1章戻す
    const reachedCh = Math.floor((meta.lastDeath ?? r.floor) / 10);
    const progressed = D.stageOf(Math.min(100, r.floor)) - (r.startCh - 1);
    if (result !== "clear") {
      if (progressed <= 0) meta.backoff = Math.min((meta.backoff || 0) + 1, Math.min(meta.checkpoint, 10) - 1);
      else if (progressed >= 2) meta.backoff = Math.max(0, (meta.backoff || 0) - 1);
    } else meta.backoff = 0;
    void reachedCh;
    // 死亡/クリア: 継承枠ぶんだけ持ち越す(武器を最優先)
    if (result !== "clear") {
      const all = [...r.weapons.filter(Boolean), ...Object.values(r.armor).filter(Boolean), ...r.inv];
      const pri = (it) => (it.kind === "weapon" ? 1e5 + score(it) : it.kind === "armor" ? 5e4 + score(it) : score(it));
      meta.inherited = all.sort((a, b) => pri(b) - pri(a)).slice(0, meta.slots || 1);
    }
    return result;
  }

  function runPlayer(maxRuns = 2000) {
    const meta = { slots: 1, dewBank: 0, skills: {}, checkpoint: 1, bestFloor: 1, clears: 0, inherited: [], bonusHp: 0, mossHeartStages: [], adDay: -1, adCount: 0 };
    const ctx = { runs: 0, time: 0, stats: { battles: 0, taken: 0, rares: 0, dew: 0, ads: {}, firstClear: {}, deathFloor: [] } };
    while (ctx.runs < maxRuns) {
      if (runOnce(meta, ctx) === "clear") return { cleared: true, runs: ctx.runs, hours: ctx.time / 3600, meta, stats: ctx.stats };
    }
    return { cleared: false, runs: ctx.runs, hours: ctx.time / 3600, meta, stats: ctx.stats };
  }
  return { runPlayer, D };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const N = Number(process.argv[2] || 30);
  const hpd = Number(process.env.HPD || 4);
  const sim = makeDRSim({ hoursPerDay: hpd, useAds: !process.env.NO_ADS });
  const rs = [];
  for (let i = 0; i < N; i++) rs.push(sim.runPlayer(Number(process.env.MAXR || 3000)));
  const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
  const cl = rs.filter((r) => r.cleared);
  const tot = (r) => Object.values(r.stats.ads).reduce((a, b) => a + b, 0);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  console.log(`■ ダンジョンローグ (N=${N}, クリア ${cl.length}/${N}, 1日${hpd}時間)`);
  if (cl.length) {
    console.log(`  転生回数 中央値 ${q(cl.map((r) => r.runs), .5)} (速い10% ${q(cl.map((r) => r.runs), .1)} / 遅い10% ${q(cl.map((r) => r.runs), .9)})`);
    console.log(`  プレイ時間 中央値 ${q(cl.map((r) => r.hours), .5).toFixed(1)}h (速い10% ${q(cl.map((r) => r.hours), .1).toFixed(1)} / 遅い10% ${q(cl.map((r) => r.hours), .9).toFixed(1)})  日数 中央値 ${q(cl.map((r) => Math.ceil(r.hours / hpd)), .5)}`);
    const kinds = [...new Set(cl.flatMap((r) => Object.keys(r.stats.ads)))];
    console.log(`  広告(平均): ${kinds.map((k) => `${k} ${(sum(cl.map((r) => r.stats.ads[k] || 0)) / cl.length).toFixed(1)}`).join(" / ")}  計 ${(sum(cl.map(tot)) / cl.length).toFixed(1)}  1時間あたり ${(sum(cl.map(tot)) / sum(cl.map((r) => r.hours))).toFixed(2)}`);
    console.log(`  各章の初回突破(中央値の転生回数): ${Array.from({ length: 10 }, (_, i) => `${i + 1}:${q(cl.map((r) => r.stats.firstClear[i + 1] || 0), .5)}`).join(" ")}`);
    console.log(`  雫(平均) ${(sum(cl.map((r) => r.stats.dew)) / cl.length).toFixed(0)}  スキル数(中央値) ${q(cl.map((r) => Object.keys(r.meta.skills).length), .5)}  継承枠 ${q(cl.map((r) => r.meta.slots), .5)}`);
  }
  const dz = Array(10).fill(0); const all = rs.flatMap((r) => r.stats.deathFloor); for (const f of all) dz[Math.floor((f - 1) / 10)]++;
  console.log(`  死亡した章: ${dz.map((n, i) => `${i + 1}章:${(n / Math.max(1, all.length) * 100).toFixed(0)}%`).join(" ")}`);
}
