// The physical heart of GLOAMTIDE: casting, biting, and the tension
// bargain at the center of every fight. Pure functions only — the same
// code the game runs is the code the headless test asserts against.

import { ZONES } from "./config.js";

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// How far a cast travels, in metres. Power is 0..1 from the charge bar;
// rodPower comes from tackle upgrades. A full-power master rod reaches
// well into the Midnight Trench; a gentle lob stays in the shallows.
export function castDistance(power, rodPower = 1) {
  const p = clamp(power, 0, 1);
  return Math.round((5 + Math.pow(p, 1.25) * 58 * rodPower) * 10) / 10;
}

export function zoneForDistance(distance) {
  for (const z of ZONES) {
    if (distance < z.max) return z.id;
  }
  return ZONES[ZONES.length - 1].id;
}

// Seconds until the bobber dips. Better lures and the active tide zone
// both shorten the wait; the trench always makes you earn it.
export function biteTiming(rng, { biteRate = 1, inActiveZone = false, zoneId = "shallows" } = {}) {
  const zonePatience = { shallows: 1, channel: 1.15, deepwater: 1.35, trench: 1.6 };
  const base = 2.2 + rng() * 4.6;
  const tideBonus = inActiveZone ? 0.62 : 1;
  const seconds = (base * (zonePatience[zoneId] || 1) * tideBonus) / Math.max(0.2, biteRate);
  return Math.round(clamp(seconds, 0.7, 14) * 100) / 100;
}

// How long the "!" window stays open once the fish bites. Heavy, rare
// fish are quicker to spit the hook.
export function hookWindowSeconds(species) {
  const raritySpeed = { common: 1, uncommon: 0.95, rare: 0.85, epic: 0.72, legendary: 0.58 };
  return Math.round(1.15 * (raritySpeed[species.rarity] || 1) * 100) / 100;
}

// One step of the fight.
//
// state: { tension 0..1, distance (metres of line out), slackTime }
// input: { reeling, surging, lineStrength, fishPower }
//   - Reeling pulls the fish closer but winds tension up.
//   - A surge spikes tension sharply; reeling through it is how lines die.
//   - Not reeling lets tension bleed off, but the fish takes line back,
//     and a fully slack line starts a countdown to escape.
// Returns a fresh state with `broken` / `escaped` / `landed` flags.
export function tensionStep(state, input, dt) {
  const lineStrength = Math.max(0.5, input.lineStrength || 1);
  const fishPower = clamp(input.fishPower ?? 0.5, 0.1, 1.6);
  let { tension, distance, slackTime } = state;

  if (input.reeling) {
    tension += (0.22 + fishPower * 0.1) * (dt / lineStrength);
    const closeBonus = Math.max(0, 34 - distance) * 0.055;
    const pull = Math.max(1.6, 8.4 - tension * 4.4 + closeBonus) * dt;
    distance -= pull;
  } else {
    tension -= 0.68 * dt;
    distance += (0.45 + fishPower * 0.85) * dt; // the fish reclaims water
  }

  if (input.surging) {
    // Reading the surge and letting go is the skill: a released surge
    // barely winds the line, a reeled-through surge winds it fast.
    const surgeWind = input.reeling ? 0.52 + fishPower * 0.4 : 0.16 + fishPower * 0.14;
    tension += surgeWind * (dt / lineStrength);
    distance += (0.7 + fishPower * 1.1) * dt;
  }

  tension = clamp(tension, 0, 1.25);
  distance = Math.max(0, distance);

  if (tension < 0.08) {
    slackTime += dt;
  } else {
    slackTime = 0;
  }

  return {
    tension,
    distance,
    slackTime,
    broken: tension >= 1,
    escaped: slackTime >= 2.5,
    landed: distance <= 0.4 && tension < 1,
  };
}

// Where the fish sits on screen during the fight, as a 0..1 fraction of
// the way from the pier to its hooked position. Used by the renderer to
// drag the silhouette closer as the player wins line back.
export function fightDistance(distance, startDistance) {
  if (startDistance <= 0) return 0;
  return clamp(distance / startDistance, 0, 1);
}

// Surge rhythm: fish surge in bursts. Given the fight clock and a per-fish
// phase, decide whether this instant is a surge. Deterministic, so a
// seeded fight replays identically.
export function isSurging(fightTime, phase = 0, aggression = 0.5) {
  const cycle = 3.4 - aggression * 1.1; // seconds per surge cycle
  const t = (fightTime + phase) % cycle;
  const surgeLength = 0.65 + aggression * 0.55;
  return t < surgeLength;
}

// Fish power from species and weight: a heavy legendary pulls like weather.
export function fishPower(species, weightKg) {
  const rarityPull = { common: 0.25, uncommon: 0.4, rare: 0.6, epic: 0.85, legendary: 1.15 };
  const span = Math.max(0.0001, species.maxKg - species.minKg);
  const t = clamp((weightKg - species.minKg) / span, 0, 1);
  return Math.round(((rarityPull[species.rarity] || 0.4) + t * 0.45) * 100) / 100;
}
