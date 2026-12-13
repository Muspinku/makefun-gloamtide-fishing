// Headless logic tests for GLOAMTIDE. Pure modules only — species,
// physics, random, config. Run: node test-headless.mjs

import assert from "node:assert/strict";
import { ZONES, activeZoneIndex, timeOfDay, formatClock } from "./game/src/config.js";
import { createRng, hashSeed, shuffle, pickWeighted } from "./game/src/random.js";
import {
  SPECIES, UPGRADES, fishValue, rollSpecies, rollWeight, computeStats, speciesInZone,
} from "./game/src/species.js";
import {
  castDistance, zoneForDistance, biteTiming, hookWindowSeconds,
  tensionStep, fightDistance, isSurging, fishPower,
} from "./game/src/physics.js";

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${passed} - ${name}`);
}

// ---- Catalog shape -------------------------------------------------------
check("24 species, 6 per zone, 4 zones", () => {
  assert.equal(SPECIES.length, 24);
  assert.equal(ZONES.length, 4);
  for (const z of ZONES) assert.equal(speciesInZone(z.id).length, 6, z.id);
  const ids = new Set(SPECIES.map((s) => s.id));
  assert.equal(ids.size, 24, "species ids unique");
  for (const s of SPECIES) {
    assert.ok(s.minKg < s.maxKg, s.id);
    assert.ok(s.active.length >= 1, s.id);
    assert.ok(s.bodyRatio > 1 && s.hue >= 0 && s.hue < 360, s.id);
  }
});

check("18 upgrades across 4 categories", () => {
  assert.equal(UPGRADES.length, 18);
  const cats = new Set(UPGRADES.map((u) => u.category));
  assert.deepEqual([...cats].sort(), ["lantern", "line", "lure", "rod"]);
  for (const u of UPGRADES) assert.ok(u.price > 0 && u.text.length > 3, u.id);
});

check("computeStats folds owned upgrades", () => {
  const bare = computeStats([]);
  assert.equal(bare.rodPower, 1);
  const kitted = computeStats(["rod-carbon", "line-braid", "lure-moon", "lantern-brass"]);
  assert.ok(kitted.rodPower > 1.2);
  assert.ok(kitted.lineStrength > 1.4);
  assert.ok(kitted.rareBonus > 0.2);
  assert.ok(kitted.valueBonus > 1);
});

// ---- RNG -----------------------------------------------------------------
check("RNG is deterministic per seed", () => {
  const a = createRng(12345);
  const b = createRng(12345);
  const seqA = Array.from({ length: 50 }, () => a());
  const seqB = Array.from({ length: 50 }, () => b());
  assert.deepEqual(seqA, seqB);
  const c = createRng("gloamtide");
  const d = createRng("gloamtide");
  assert.equal(c(), d());
  assert.notEqual(hashSeed("dusk"), hashSeed("midnight"));
  for (const v of seqA) assert.ok(v >= 0 && v < 1);
});

check("shuffle and pickWeighted behave", () => {
  const rng = createRng(7);
  const shuffled = shuffle(rng, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5, 6]);
  const heavy = pickWeighted(createRng(3), ["light", "heavy"], (x) => (x === "heavy" ? 1000 : 1));
  assert.equal(heavy, "heavy");
});

// ---- Valuation & rolls ---------------------------------------------------
check("fishValue rises with weight and rarity", () => {
  const minnow = SPECIES.find((s) => s.id === "ember-minnow");
  const leviathan = SPECIES.find((s) => s.id === "gloam-leviathan");
  assert.ok(fishValue(minnow, minnow.maxKg) > fishValue(minnow, minnow.minKg));
  assert.ok(fishValue(leviathan, leviathan.maxKg) > fishValue(minnow, minnow.maxKg) * 20);
  assert.ok(fishValue(minnow, minnow.minKg) >= 1);
});

check("rollSpecies respects zone and hour", () => {
  const rng = createRng(99);
  for (let i = 0; i < 300; i++) {
    const s = rollSpecies(rng, "trench", "midnight", 0.2);
    assert.equal(s.zone, "trench");
    assert.ok(s.active.includes("midnight"), s.id);
  }
  const w = rollWeight(createRng(5), SPECIES[0]);
  assert.ok(w >= SPECIES[0].minKg && w <= SPECIES[0].maxKg);
});

// ---- Casting & zones -----------------------------------------------------
check("castDistance and zoneForDistance agree", () => {
  assert.ok(castDistance(0) < 18);
  assert.equal(zoneForDistance(castDistance(0.1)), "shallows");
  assert.equal(zoneForDistance(castDistance(0.55)), "channel");
  assert.equal(zoneForDistance(castDistance(1, 1.65)), "trench");
  assert.ok(castDistance(1) > castDistance(0.5));
  assert.ok(castDistance(0.8, 1.4) > castDistance(0.8, 1));
});

check("biteTiming: active zone and lures shorten the wait", () => {
  const plain = biteTiming(createRng(11), { zoneId: "channel" });
  const active = biteTiming(createRng(11), { zoneId: "channel", inActiveZone: true });
  const lured = biteTiming(createRng(11), { zoneId: "channel", biteRate: 2 });
  assert.ok(active < plain);
  assert.ok(lured < plain);
  assert.ok(plain >= 0.7 && plain <= 14);
});

check("tide clock rotates zones every two hours", () => {
  assert.equal(timeOfDay(18 * 60), "dusk");
  assert.equal(timeOfDay(21 * 60), "night");
  assert.equal(timeOfDay(23 * 60 + 30), "midnight");
  assert.notEqual(activeZoneIndex(18 * 60), activeZoneIndex(20 * 60));
  assert.equal(formatClock(18 * 60 + 30), "18:30");
  assert.equal(formatClock(24 * 60), "00:00");
});

// ---- The tension bargain -------------------------------------------------
check("reeling raises tension and closes distance", () => {
  const start = { tension: 0.2, distance: 30, slackTime: 0 };
  const next = tensionStep(start, { reeling: true, surging: false, lineStrength: 1, fishPower: 0.5 }, 0.5);
  assert.ok(next.tension > start.tension);
  assert.ok(next.distance < start.distance);
  assert.equal(next.broken, false);
});

check("a surge spikes tension; reeling through it snaps the line", () => {
  let s = { tension: 0.55, distance: 25, slackTime: 0 };
  for (let i = 0; i < 40 && !s.broken; i++) {
    s = tensionStep(s, { reeling: true, surging: true, lineStrength: 1, fishPower: 1.1 }, 0.1);
  }
  assert.equal(s.broken, true);
});

check("letting go during a surge bleeds tension off", () => {
  const start = { tension: 0.8, distance: 20, slackTime: 0 };
  const next = tensionStep(start, { reeling: false, surging: false, lineStrength: 1, fishPower: 0.5 }, 0.5);
  assert.ok(next.tension < start.tension);
  assert.ok(next.distance > start.distance, "fish takes line back");
});

check("a slack line lets the fish escape", () => {
  let s = { tension: 0.02, distance: 15, slackTime: 0 };
  for (let i = 0; i < 60 && !s.escaped; i++) {
    s = tensionStep(s, { reeling: false, surging: false, lineStrength: 1, fishPower: 0.3 }, 0.1);
  }
  assert.equal(s.escaped, true);
});

check("stronger line slows tension build-up", () => {
  const start = { tension: 0.3, distance: 30, slackTime: 0 };
  const weak = tensionStep(start, { reeling: true, surging: true, lineStrength: 1, fishPower: 0.8 }, 0.4);
  const strong = tensionStep(start, { reeling: true, surging: true, lineStrength: 2.3, fishPower: 0.8 }, 0.4);
  assert.ok(strong.tension < weak.tension);
});

check("landing, fight fraction, surge rhythm, fish power", () => {
  const near = tensionStep(
    { tension: 0.3, distance: 0.5, slackTime: 0 },
    { reeling: true, surging: false, lineStrength: 1, fishPower: 0.3 }, 0.2,
  );
  assert.equal(near.landed, true);
  assert.equal(fightDistance(15, 30), 0.5);
  assert.equal(fightDistance(0, 30), 0);
  assert.equal(isSurging(0.1, 0, 0.5), true);
  assert.equal(isSurging(2.5, 0, 0.5), false);
  const minnow = SPECIES[0];
  const leviathan = SPECIES.find((s) => s.id === "gloam-leviathan");
  assert.ok(fishPower(leviathan, leviathan.maxKg) > fishPower(minnow, minnow.minKg));
  assert.ok(hookWindowSeconds(leviathan) < hookWindowSeconds(minnow));
});

check("a well-read fight lands; a mashed fight breaks", () => {
  const fight = (power, startDistance, policy) => {
    let s = { tension: 0.25, distance: startDistance, slackTime: 0 };
    const aggression = Math.min(1.2, power / 1.3);
    for (let t = 0; t < 90; t += 0.05) {
      const surging = isSurging(t, 0.7, aggression);
      s = tensionStep(s, { reeling: policy(s, surging), surging, lineStrength: 1, fishPower: power }, 0.05);
      if (s.landed || s.broken || s.escaped) return { ...s, seconds: t };
    }
    return { ...s, seconds: 90 };
  };
  const reader = (s, surging) => !surging && s.tension < 0.72;
  for (const [power, dist] of [[0.35, 12], [0.65, 29], [0.95, 47], [1.3, 62]]) {
    const r = fight(power, dist, reader);
    assert.equal(r.landed, true, `power ${power} from ${dist}m should land`);
    assert.ok(r.seconds < 45, `power ${power} landed in ${r.seconds}s`);
  }
  const mashed = fight(1.1, 40, () => true);
  assert.equal(mashed.broken, true, "reeling through every surge snaps the line");
});

console.log(`\nAll ${passed} GLOAMTIDE logic tests passed. The harbor approves.`);
