// Deterministic staged scenes for screenshots: ?shot=cover|cast|catch|ledger
// Each scene dresses the real game state — same renderer, same HUD — so a
// screenshot is always an honest render of GLOAMTIDE itself.

import { xForDistance } from "./config.js";
import { speciesById, fishValue, computeStats } from "./species.js";

function splashParticles(x, y, count, spread) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI;
    const dist = 26 + ((i * 37) % 70);
    out.push({
      x: x + Math.cos(a) * dist * spread,
      y: y - Math.sin(a) * dist * 0.8,
      vx: Math.cos(a) * 60,
      vy: -Math.sin(a) * 120,
      r: 2.4 + (i % 4),
      life: 0.8,
      maxLife: 1,
      color: "rgba(226,244,255,0.95)",
    });
  }
  return out;
}

function stageBase(state) {
  state.day = 2;
  state.coins = 1240;
  state.caughtCount = 7;
  state.totalKg = 22.5;
  state.dayValue = 986;
  state.castIndex = 8;
  state.spot = 0.55;
  state.upgradesOwned = new Set(["rod-ash", "line-silk", "lure-moon", "lantern-brass"]);
  state.stats = computeStats(state.upgradesOwned);
  state.discovered = new Set([
    "ember-minnow", "candlefin-perch", "tideglass-herring", "saffron-jack",
    "moonstripe-mackerel", "violet-lanternfish", "starback-cod", "inkfin-bream",
  ]);
  state.catchLog = [
    { name: "Candlefin Perch", rarity: "common", weightKg: 1.24, value: 26 },
    { name: "Saffron Jack", rarity: "uncommon", weightKg: 3.4, value: 118 },
    { name: "Moonstripe Mackerel", rarity: "uncommon", weightKg: 2.31, value: 96 },
    { name: "Violet Lanternfish", rarity: "uncommon", weightKg: 1.86, value: 142 },
    { name: "Starback Cod", rarity: "rare", weightKg: 8.74, value: 388 },
    { name: "Tideglass Herring", rarity: "common", weightKg: 1.02, value: 31 },
    { name: "Inkfin Bream", rarity: "rare", weightKg: 3.92, value: 185 },
  ];
  state.particles = [];
  state.ripples = [];
  state.panelMode = null;
  state.promptText = "";
  state.promptClass = "";
  return state;
}

export function applyShot(state, name) {
  stageBase(state);

  if (name === "cover") {
    // The selling moment: a Gloam Leviathan hooked at the surface, line
    // orange and screaming, tension deep in the danger zone.
    const species = speciesById("gloam-leviathan");
    state.clockMinutes = 22 * 60 + 40;
    state.activeZone = 3; // Midnight Trench, tide active
    state.aimZone = 3;
    state.phase = "fight";
    state.tension = 0.78;
    state.fish = {
      species,
      weightKg: 42.6,
      x: 892,
      y: 472,
      distance: 34,
      startDistance: 71,
      surging: true,
      fightTime: 6.4,
      phase: 0.4,
      power: 1.35,
    };
    state.bobber = { x: 892, y: 438, visible: false };
    state.particles = splashParticles(892, 446, 30, 1.5);
    state.ripples = [
      { x: 892, radius: 64, life: 0.9, maxLife: 1 },
      { x: 892, radius: 118, life: 0.55, maxLife: 1 },
    ];
    state.promptText = "HOOKED!";
    state.promptClass = "";
    state.hintHtml = "<b>HOOKED — Gloam Leviathan, 42.6 kg!</b> It is surging: <b>let go</b> or the line snaps!";
  } else if (name === "cast") {
    // Golden hour: the bobber just landed in the Tideglass Channel while
    // the tide still favors the shallows.
    state.day = 1;
    state.clockMinutes = 18 * 60 + 20;
    state.activeZone = 0;
    state.aimZone = 1;
    state.phase = "wait-bite";
    state.tension = 0;
    state.fish = null;
    state.caughtCount = 2;
    state.totalKg = 4.6;
    state.dayValue = 144;
    state.coins = 318;
    state.castIndex = 3;
    state.bobber = { x: xForDistance(29), y: 438, visible: true };
    state.particles = splashParticles(state.bobber.x, 442, 14, 0.8);
    state.ripples = [
      { x: state.bobber.x, radius: 34, life: 0.9, maxLife: 1 },
      { x: state.bobber.x, radius: 72, life: 0.5, maxLife: 1 },
    ];
    state.promptText = "CAST!";
    state.promptClass = "";
    state.hintHtml = "Bobber down in the <b>Tideglass Channel</b> — watch for the <b>!</b>, then strike fast.";
  } else if (name === "catch") {
    // The reward beat: a new species on the card, counter ticking up.
    const species = speciesById("inkfin-bream");
    const weightKg = 4.21;
    const value = fishValue(species, weightKg);
    state.day = 1;
    state.clockMinutes = 21 * 60 + 20;
    state.activeZone = 1;
    state.aimZone = 1;
    state.phase = "catch-card";
    state.tension = 0;
    state.caughtCount = 6;
    state.totalKg = 21.4;
    state.dayValue = 742;
    state.coins = 860;
    state.castIndex = 7;
    state.discovered.add("harbor-pike");
    state.fish = {
      species, weightKg, x: 742, y: 512, distance: 0, startDistance: 29,
      surging: false, fightTime: 9, phase: 0, power: 0.7,
    };
    state.bobber = { x: 742, y: 438, visible: false };
    state.lastCatch = { species, weightKg, value, isNew: true };
    state.particles = splashParticles(742, 470, 16, 1);
    state.hintHtml = "<b>Inkfin Bream</b> joins the almanac — <b>9 of 24</b> species discovered.";
  } else if (name === "ledger") {
    // Midnight accounting: the day priced, the almanac filling, shop next.
    state.clockMinutes = 23 * 60 + 30;
    state.activeZone = 3;
    state.aimZone = 3;
    state.phase = "ledger";
    state.panelMode = "ledger";
    state.tension = 0;
    state.fish = null;
    state.caughtCount = 9;
    state.totalKg = 42.3;
    state.dayValue = 2486;
    state.coins = 1730;
    state.castIndex = 11;
    state.discovered.add("harbor-pike");
    state.discovered.add("abyssal-ribbon-eel");
    state.discovered.add("obsidian-grouper");
    state.catchLog.push(
      { name: "Abyssal Ribbon Eel", rarity: "rare", weightKg: 5.18, value: 402 },
      { name: "Obsidian Grouper", rarity: "epic", weightKg: 14.6, value: 1098 },
    );
    state.bobber = { x: xForDistance(71), y: 438, visible: true };
    state.hintHtml = "Midnight ledger open — spend the day's price on <b>18 tackle upgrades</b> (S).";
  }

  return state;
}
