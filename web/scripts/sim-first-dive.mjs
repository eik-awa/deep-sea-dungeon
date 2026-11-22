// 新規プレイヤーの1回目の潜航: 編成ごとの到達深度と海域ごとの突破率
//   node scripts/sim-first-dive.mjs          (DUO=1 で「職種+医+銛」の組み合わせ比較)
// ダンジョンローグの新規1回目は 1章突破41%・2章2%(sim-dungeon-rogue-ref.mjs で計測)。
import fs from "node:fs";
const src = fs.readFileSync(new URL("./sim-meta-progression.mjs", import.meta.url), "utf8").split("// ---- 道具監査(--items) ----")[0].replace("tg.burnDmg = Math.max(3, Math.round(atk * 0.35))", process.env.BURN ? `tg.burnDmg = Math.max(${process.env.BURN.split(",")[0]}, Math.round(atk * ${process.env.BURN.split(",")[1]}))` : "tg.burnDmg = Math.max(3, Math.round(atk * 0.35))").replace(/new URL\("\.\.\/src\//g, 'new URL("' + new URL("../src/", import.meta.url).href);
const mod = await import("data:text/javascript;base64," + Buffer.from(src + "\nexport { makeSim, SRC };").toString("base64"));
const extra = process.env.SD_REPLACE ? { srcReplace: JSON.parse(process.env.SD_REPLACE) } : {};
const T = Number(process.env.T || 300);
const parties = { "基本(銛・医・観)": ["harpoon", "medic", "scanner"] };
if (process.env.DUO) { for (const t of ["harpoon","sweeper","cabler","thermal","diver","resonator","scanner"]) parties[`${t}+医+銛`] = [t, "medic", "harpoon"]; }
if (!process.env.DUO) for (const t of ["harpoon", "sweeper", "cabler", "thermal", "medic", "scanner", "diver", "resonator"]) parties[`${t}+医+観`] = [t === "medic" ? "harpoon" : t, "medic", t === "scanner" ? "harpoon" : "scanner"];
if (!process.env.DUO) parties["熱核+医+銛"] = ["thermal", "medic", "harpoon"];
if (!process.env.DUO) parties["熱核×医×電纜"] = ["thermal", "medic", "cabler"];
for (const [name, party] of Object.entries(parties)) {
  const sim = mod.makeSim(mod.SRC, { ...extra, forceParty: party });
  const ds = []; for (let i = 0; i < T; i++) ds.push(sim.freshDive());
  ds.sort((a, b) => a - b);
  const reach = (d) => (ds.filter((x) => x > d).length / T * 100).toFixed(0) + "%";
  console.log(`${name.padEnd(16)} 到達深度 中央値 ${ds[Math.floor(T / 2)]}  海域1突破 ${reach(10)} 海域2突破 ${reach(20)} 海域3突破 ${reach(30)} 海域4突破 ${reach(40)}`);
}
