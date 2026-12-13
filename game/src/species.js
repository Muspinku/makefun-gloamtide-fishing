// The GLOAMTIDE catalog: 24 species across 4 tide zones and 18 tackle
// upgrades. Pure data plus pure functions — no DOM, no window, so the
// headless test can import this file directly.
//
// Each species carries its own procedural body plan: `bodyRatio` (length
// vs. height), `tailStyle`, `dorsal` fin shape, `pattern`, and `hue`.
// The renderer turns those numbers into a fish; weight decides its size.

import { RARITY } from "./config.js";
import { pickWeighted } from "./random.js";

// active: which slices of the night the species feeds in
//   "dusk" 18:00-20:00 · "night" 20:00-22:00 · "midnight" 22:00-24:00
export const SPECIES = [
  // ---- Lantern Shallows -------------------------------------------------
  { id: "ember-minnow", name: "Ember Minnow", zone: "shallows", rarity: "common",
    minKg: 0.08, maxKg: 0.4, baseCoins: 6, active: ["dusk", "night"],
    bodyRatio: 3.4, tailStyle: "fork", dorsal: "low", pattern: "stripe", hue: 24,
    blurb: "A spark that learned to swim." },
  { id: "candlefin-perch", name: "Candlefin Perch", zone: "shallows", rarity: "common",
    minKg: 0.3, maxKg: 1.6, baseCoins: 11, active: ["dusk"],
    bodyRatio: 2.4, tailStyle: "round", dorsal: "spiky", pattern: "bars", hue: 42,
    blurb: "Its fins gutter like a harbor candle." },
  { id: "brassback-goby", name: "Brassback Goby", zone: "shallows", rarity: "common",
    minKg: 0.15, maxKg: 0.9, baseCoins: 9, active: ["dusk", "night", "midnight"],
    bodyRatio: 3.0, tailStyle: "round", dorsal: "low", pattern: "spots", hue: 36,
    blurb: "Polished by a lifetime of pier pilings." },
  { id: "velvet-mudskipper", name: "Velvet Mudskipper", zone: "shallows", rarity: "uncommon",
    minKg: 0.2, maxKg: 1.1, baseCoins: 18, active: ["dusk"],
    bodyRatio: 3.8, tailStyle: "paddle", dorsal: "sail", pattern: "plain", hue: 96,
    blurb: "Half fish, half rumor, entirely smug." },
  { id: "lantern-glassfish", name: "Lantern Glassfish", zone: "shallows", rarity: "rare",
    minKg: 0.1, maxKg: 0.6, baseCoins: 34, active: ["night", "midnight"],
    bodyRatio: 2.8, tailStyle: "fork", dorsal: "low", pattern: "glow", hue: 48,
    blurb: "You can read the ledger through it." },
  { id: "copper-ribbon-carp", name: "Copper Ribbon Carp", zone: "shallows", rarity: "epic",
    minKg: 1.2, maxKg: 5.5, baseCoins: 70, active: ["dusk", "midnight"],
    bodyRatio: 3.2, tailStyle: "ribbon", dorsal: "low", pattern: "scales", hue: 18,
    blurb: "Old harbor families swear it grants one wish. It does not." },

  // ---- Tideglass Channel ------------------------------------------------
  { id: "tideglass-herring", name: "Tideglass Herring", zone: "channel", rarity: "common",
    minKg: 0.25, maxKg: 1.4, baseCoins: 14, active: ["dusk", "night"],
    bodyRatio: 3.6, tailStyle: "fork", dorsal: "low", pattern: "stripe", hue: 190,
    blurb: "Silver as the tide turning over." },
  { id: "saffron-jack", name: "Saffron Jack", zone: "channel", rarity: "uncommon",
    minKg: 0.8, maxKg: 4.2, baseCoins: 30, active: ["dusk"],
    bodyRatio: 2.6, tailStyle: "fork", dorsal: "spiky", pattern: "bars", hue: 44,
    blurb: "Fights like it owes the current money." },
  { id: "moonstripe-mackerel", name: "Moonstripe Mackerel", zone: "channel", rarity: "uncommon",
    minKg: 0.5, maxKg: 2.8, baseCoins: 27, active: ["night"],
    bodyRatio: 3.9, tailStyle: "fork", dorsal: "low", pattern: "stripe", hue: 214,
    blurb: "Striped by moonlight, priced by daylight." },
  { id: "harbor-pike", name: "Harbor Pike", zone: "channel", rarity: "rare",
    minKg: 1.5, maxKg: 7.5, baseCoins: 58, active: ["dusk", "night"],
    bodyRatio: 4.4, tailStyle: "paddle", dorsal: "low", pattern: "spots", hue: 140,
    blurb: "The customs officer of the channel." },
  { id: "inkfin-bream", name: "Inkfin Bream", zone: "channel", rarity: "rare",
    minKg: 0.9, maxKg: 4.8, baseCoins: 52, active: ["night", "midnight"],
    bodyRatio: 2.2, tailStyle: "round", dorsal: "sail", pattern: "plain", hue: 252,
    blurb: "Signs the water wherever it goes." },
  { id: "pearlscale-runner", name: "Pearlscale Runner", zone: "channel", rarity: "epic",
    minKg: 2.0, maxKg: 9.0, baseCoins: 110, active: ["midnight"],
    bodyRatio: 3.7, tailStyle: "ribbon", dorsal: "low", pattern: "scales", hue: 320,
    blurb: "Runs the channel once a night. Tonight, perhaps." },

  // ---- Violet Deepwater -------------------------------------------------
  { id: "violet-lanternfish", name: "Violet Lanternfish", zone: "deepwater", rarity: "uncommon",
    minKg: 0.4, maxKg: 2.2, baseCoins: 44, active: ["night", "midnight"],
    bodyRatio: 2.9, tailStyle: "fork", dorsal: "low", pattern: "glow", hue: 272,
    blurb: "Carries its own small dusk with it." },
  { id: "abyssal-ribbon-eel", name: "Abyssal Ribbon Eel", zone: "deepwater", rarity: "rare",
    minKg: 1.0, maxKg: 6.0, baseCoins: 86, active: ["night"],
    bodyRatio: 6.2, tailStyle: "ribbon", dorsal: "sail", pattern: "stripe", hue: 232,
    blurb: "A ribbon the deep tied around itself." },
  { id: "starback-cod", name: "Starback Cod", zone: "deepwater", rarity: "rare",
    minKg: 2.5, maxKg: 11.0, baseCoins: 96, active: ["dusk", "night"],
    bodyRatio: 3.1, tailStyle: "round", dorsal: "spiky", pattern: "spots", hue: 222,
    blurb: "Constellations, but heavier." },
  { id: "obsidian-grouper", name: "Obsidian Grouper", zone: "deepwater", rarity: "epic",
    minKg: 4.0, maxKg: 18.0, baseCoins: 165, active: ["night", "midnight"],
    bodyRatio: 2.3, tailStyle: "round", dorsal: "spiky", pattern: "scales", hue: 258,
    blurb: "Volcanic glass with an appetite." },
  { id: "ghostbell-squid", name: "Ghostbell Squid", zone: "deepwater", rarity: "epic",
    minKg: 1.8, maxKg: 8.5, baseCoins: 150, active: ["midnight"],
    bodyRatio: 2.7, tailStyle: "paddle", dorsal: "low", pattern: "glow", hue: 186,
    blurb: "It rings, faintly, when the tide turns." },
  { id: "crownfin-tuna", name: "Crownfin Tuna", zone: "deepwater", rarity: "legendary",
    minKg: 8.0, maxKg: 32.0, baseCoins: 340, active: ["dusk", "midnight"],
    bodyRatio: 3.5, tailStyle: "fork", dorsal: "sail", pattern: "stripe", hue: 204,
    blurb: "Royalty. The ledger bows when it lands." },

  // ---- Midnight Trench --------------------------------------------------
  { id: "gloam-leviathan", name: "Gloam Leviathan", zone: "trench", rarity: "legendary",
    minKg: 18.0, maxKg: 64.0, baseCoins: 720, active: ["midnight"],
    bodyRatio: 3.3, tailStyle: "paddle", dorsal: "spiky", pattern: "glow", hue: 286,
    blurb: "The hour the harbor forgets, made flesh." },
  { id: "eclipsed-oarfish", name: "Eclipsed Oarfish", zone: "trench", rarity: "epic",
    minKg: 6.0, maxKg: 26.0, baseCoins: 280, active: ["night", "midnight"],
    bodyRatio: 7.0, tailStyle: "ribbon", dorsal: "sail", pattern: "stripe", hue: 340,
    blurb: "A red banner flown by the deep." },
  { id: "void-lantern-ray", name: "Void Lantern Ray", zone: "trench", rarity: "epic",
    minKg: 5.0, maxKg: 22.0, baseCoins: 260, active: ["midnight"],
    bodyRatio: 1.6, tailStyle: "ribbon", dorsal: "low", pattern: "glow", hue: 266,
    blurb: "A kite flown by nobody, lit from within." },
  { id: "nebula-angler", name: "Nebula Angler", zone: "trench", rarity: "rare",
    minKg: 2.2, maxKg: 10.5, baseCoins: 170, active: ["night", "midnight"],
    bodyRatio: 2.1, tailStyle: "round", dorsal: "spiky", pattern: "glow", hue: 300,
    blurb: "It fishes too. You are both patient." },
  { id: "silver-eclipse-shark", name: "Silver Eclipse Shark", zone: "trench", rarity: "legendary",
    minKg: 12.0, maxKg: 45.0, baseCoins: 560, active: ["midnight"],
    bodyRatio: 3.8, tailStyle: "fork", dorsal: "sail", pattern: "plain", hue: 210,
    blurb: "When it circles, the moon goes out politely." },
  { id: "throneback-sturgeon", name: "Throneback Sturgeon", zone: "trench", rarity: "rare",
    minKg: 7.0, maxKg: 30.0, baseCoins: 230, active: ["dusk", "night", "midnight"],
    bodyRatio: 4.0, tailStyle: "paddle", dorsal: "spiky", pattern: "scales", hue: 160,
    blurb: "Armored like it expects a coronation." },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

export function speciesInZone(zoneId) {
  return SPECIES.filter((s) => s.zone === zoneId);
}

// Coins a catch is worth. Weight matters most, rarity multiplies, and a
// specimen near its species maximum earns a quiet premium.
export function fishValue(species, weightKg) {
  const span = Math.max(0.0001, species.maxKg - species.minKg);
  const t = Math.min(1, Math.max(0, (weightKg - species.minKg) / span));
  const rarityMult = (RARITY[species.rarity] || RARITY.common).valueMult;
  const raw = species.baseCoins * rarityMult * (0.55 + 1.15 * t) + weightKg * 2.2;
  return Math.max(1, Math.round(raw));
}

// Roll which species takes the bait. Zone and hour filter the pool;
// lureBonus (0..1+) tilts the weights toward rarer fish.
export function rollSpecies(rng, zoneId, timeOfDay, lureBonus = 0) {
  let pool = speciesInZone(zoneId).filter((s) => s.active.includes(timeOfDay));
  if (pool.length === 0) pool = speciesInZone(zoneId);
  if (pool.length === 0) pool = SPECIES;
  return pickWeighted(rng, pool, (s) => {
    const base = (RARITY[s.rarity] || RARITY.common).weight;
    const rareBoost = s.rarity === "common" ? 1 : 1 + lureBonus * 2.2;
    return base * rareBoost;
  });
}

// A specimen's weight: skewed toward the small end, so giants stay stories.
export function rollWeight(rng, species) {
  const t = Math.pow(rng(), 1.6);
  const kg = species.minKg + t * (species.maxKg - species.minKg);
  return Math.round(kg * 100) / 100;
}

// ---- The tackle shop: 18 upgrades --------------------------------------
// effect numbers are read by main.js: rodPower multiplies cast distance,
// lineStrength slows tension build-up, biteRate shortens the wait,
// rareBonus feeds rollSpecies, valueBonus multiplies ledger prices,
// lantern widens the glow and adds a little rareBonus of its own.
export const UPGRADES = [
  { id: "rod-bamboo", category: "rod", tier: 1, name: "Bamboo Pier Rod", price: 60,
    effect: { rodPower: 1.08 }, text: "+8% cast distance" },
  { id: "rod-ash", category: "rod", tier: 2, name: "Ashwood Harbor Rod", price: 160,
    effect: { rodPower: 1.18 }, text: "+18% cast distance" },
  { id: "rod-carbon", category: "rod", tier: 3, name: "Carbon Tide Rod", price: 380,
    effect: { rodPower: 1.3 }, text: "+30% cast distance" },
  { id: "rod-whalebone", category: "rod", tier: 4, name: "Whalebone Long Rod", price: 820,
    effect: { rodPower: 1.45 }, text: "+45% cast distance" },
  { id: "rod-gloam", category: "rod", tier: 5, name: "Gloamtide Master Rod", price: 1800,
    effect: { rodPower: 1.65 }, text: "+65% cast distance" },

  { id: "line-twine", category: "line", tier: 1, name: "Waxed Twine Line", price: 50,
    effect: { lineStrength: 1.12 }, text: "Tension builds 12% slower" },
  { id: "line-silk", category: "line", tier: 2, name: "Harbor Silk Line", price: 140,
    effect: { lineStrength: 1.28 }, text: "Tension builds 28% slower" },
  { id: "line-braid", category: "line", tier: 3, name: "Braided Current Line", price: 340,
    effect: { lineStrength: 1.5 }, text: "Tension builds 50% slower" },
  { id: "line-steel", category: "line", tier: 4, name: "Steel Leader Line", price: 760,
    effect: { lineStrength: 1.85 }, text: "Tension builds 85% slower" },
  { id: "line-moonwire", category: "line", tier: 5, name: "Moonwire Line", price: 1650,
    effect: { lineStrength: 2.3 }, text: "Tension builds 130% slower" },

  { id: "lure-ember", category: "lure", tier: 1, name: "Ember Bead Lure", price: 70,
    effect: { biteRate: 1.2, rareBonus: 0.06 }, text: "Bites 20% sooner, slightly rarer fish" },
  { id: "lure-moon", category: "lure", tier: 2, name: "Moonstripe Spoon", price: 210,
    effect: { biteRate: 1.4, rareBonus: 0.14 }, text: "Bites 40% sooner, rarer fish" },
  { id: "lure-pearl", category: "lure", tier: 3, name: "Pearlscale Spinner", price: 520,
    effect: { biteRate: 1.65, rareBonus: 0.26 }, text: "Bites 65% sooner, much rarer fish" },
  { id: "lure-eclipse", category: "lure", tier: 4, name: "Eclipse Glow Lure", price: 1250,
    effect: { biteRate: 2.0, rareBonus: 0.45 }, text: "Bites twice as soon, the deep notices" },

  { id: "lantern-oil", category: "lantern", tier: 1, name: "Oil Pier Lantern", price: 90,
    effect: { lantern: 1.25, rareBonus: 0.05 }, text: "Wider glow, night fish drift closer" },
  { id: "lantern-brass", category: "lantern", tier: 2, name: "Brass Storm Lantern", price: 260,
    effect: { lantern: 1.55, rareBonus: 0.12, valueBonus: 1.05 }, text: "Brighter glow, +5% ledger prices" },
  { id: "lantern-violet", category: "lantern", tier: 3, name: "Violet Deep Lantern", price: 640,
    effect: { lantern: 1.9, rareBonus: 0.22, valueBonus: 1.12 }, text: "Deepwater glow, +12% ledger prices" },
  { id: "lantern-gloam", category: "lantern", tier: 4, name: "Gloamtide Beacon", price: 1500,
    effect: { lantern: 2.4, rareBonus: 0.38, valueBonus: 1.25 }, text: "A small second dusk, +25% ledger prices" },
];

export function upgradeById(id) {
  return UPGRADES.find((u) => u.id === id) || null;
}

// Fold owned upgrades into one stat block. Within a category only the best
// tier counts for rod/line/lantern reach; lure and lantern bonuses add up.
export function computeStats(ownedIds) {
  const stats = {
    rodPower: 1,
    lineStrength: 1,
    biteRate: 1,
    rareBonus: 0,
    valueBonus: 1,
    lantern: 1,
  };
  for (const id of ownedIds) {
    const u = upgradeById(id);
    if (!u) continue;
    const e = u.effect;
    if (e.rodPower) stats.rodPower = Math.max(stats.rodPower, e.rodPower);
    if (e.lineStrength) stats.lineStrength = Math.max(stats.lineStrength, e.lineStrength);
    if (e.biteRate) stats.biteRate = Math.max(stats.biteRate, e.biteRate);
    if (e.lantern) stats.lantern = Math.max(stats.lantern, e.lantern);
    if (e.rareBonus) stats.rareBonus += e.rareBonus;
    if (e.valueBonus) stats.valueBonus = Math.max(stats.valueBonus, e.valueBonus);
  }
  return stats;
}
