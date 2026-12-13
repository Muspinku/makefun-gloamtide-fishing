// GLOAMTIDE main: the night state machine, input, and the tide clock.
// Title -> aim -> charge -> cast -> wait -> bite -> fight -> catch card ->
// ledger/shop -> midnight -> next day. Progress lives in memory only.

import { ZONES, NIGHT, activeZoneIndex, timeOfDay, xForDistance } from "./config.js";
import { createRng } from "./random.js";
import { rollSpecies, rollWeight, fishValue, computeStats, upgradeById } from "./species.js";
import {
  castDistance, zoneForDistance, biteTiming, hookWindowSeconds,
  tensionStep, fightDistance, isSurging, fishPower,
} from "./physics.js";
import { HarborAudio } from "./audio.js";
import { drawScene, rodTip } from "./renderer.js";
import { UI } from "./ui.js";
import { applyShot } from "./shots.js";

const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const audio = new HarborAudio();

const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") || "gloamtide-harbor";
const shotName = params.get("shot");

function freshState() {
  return {
    day: 1,
    clockMinutes: NIGHT.startMinutes,
    castIndex: 0,
    coins: 120,
    caughtCount: 0,
    totalKg: 0,
    dayValue: 0,
    discovered: new Set(),
    catchLog: [],
    upgradesOwned: new Set(),
    stats: computeStats([]),
    phase: "title",
    returnPhase: "aim",
    panelMode: null,
    spot: 0.45,
    aimZone: 1,
    activeZone: 0,
    power: 0,
    powerDir: 1,
    tension: 0,
    bobber: { x: xForDistance(29), y: 438, visible: true },
    fish: null,
    lastCatch: null,
    particles: [],
    ripples: [],
    promptText: "",
    promptClass: "",
    promptTimer: 0,
    hintHtml: "",
    shotMode: false,
    // per-cast scratch
    castZoneId: "channel",
    castDist: 0,
    flight: null,
    biteTimer: 0,
    hookTimer: 0,
    pendingSpecies: null,
    pendingWeight: 0,
    wasSurging: false,
    nibbleTimer: 2,
  };
}

const state = freshState();
let rng = createRng(seed);
const held = new Set(); // input sources currently held: "space" | "pointer"
const isHolding = () => held.size > 0;

const ui = new UI({
  onBuy: buyUpgrade,
  onAction: handleAction,
});

function refreshTide() {
  state.activeZone = activeZoneIndex(state.clockMinutes, state.day);
}

function setPrompt(text, cls = "", seconds = 0) {
  state.promptText = text;
  state.promptClass = cls;
  state.promptTimer = seconds;
  ui.setPrompt(text, cls);
}

function splashAt(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const a = rng.range(0.15, Math.PI - 0.15);
    const speed = rng.range(60, 230);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: -Math.sin(a) * speed,
      r: rng.range(1.8, 4.6),
      life: rng.range(0.45, 0.95),
      maxLife: 0.95,
      color: color || "rgba(226,244,255,0.95)",
    });
  }
  state.ripples.push({ x, radius: 16, life: 1, maxLife: 1 });
}

function resetNight(keepDay) {
  state.clockMinutes = NIGHT.startMinutes;
  state.castIndex = 0;
  state.caughtCount = 0;
  state.totalKg = 0;
  state.dayValue = 0;
  state.catchLog = [];
  state.fish = null;
  state.power = 0;
  state.tension = 0;
  state.bobber = { x: xForDistance(29), y: 438, visible: true };
  if (!keepDay) state.day = 1;
  refreshTide();
}

// ---- panels ---------------------------------------------------------------
function openPanel(mode) {
  if (state.phase !== "panel") state.returnPhase = state.phase;
  state.phase = "panel";
  state.panelMode = mode;
  ui.showPanel(state, mode);
}

function closePanel() {
  ui.hidePanel();
  state.panelMode = null;
  if (state.returnPhase === "title") {
    state.phase = "title";
    openPanel("title");
  } else if (state.returnPhase === "day-end") {
    state.phase = "day-end";
    openPanel("dayEnd");
  } else {
    state.phase = state.returnPhase || "aim";
  }
}

function handleAction(action) {
  audio.unlock();
  if (action === "start") {
    ui.hidePanel();
    state.panelMode = null;
    state.phase = "aim";
    ui.toast(`Day ${state.day} — the tide favors the ${ZONES[state.activeZone].name}.`);
  } else if (action === "close") {
    closePanel();
  } else if (action === "ledger" || action === "shop" || action === "help") {
    openPanel(action);
  } else if (action === "nextDay") {
    state.day += 1;
    resetNight(true);
    ui.hidePanel();
    state.panelMode = null;
    state.phase = "aim";
    ui.toast(`Day ${state.day} dusk. The harbor forgets; the ledger remembers.`);
  }
}

function buyUpgrade(id) {
  const upgrade = upgradeById(id);
  if (!upgrade || state.upgradesOwned.has(id)) return;
  if (state.coins < upgrade.price) {
    audio.denied();
    ui.toast(`Not enough coins for the ${upgrade.name}.`);
    return;
  }
  state.coins -= upgrade.price;
  state.upgradesOwned.add(id);
  state.stats = computeStats(state.upgradesOwned);
  audio.coin();
  ui.toast(`${upgrade.name} equipped — ${upgrade.text}.`);
  ui.showPanel(state, "shop");
}

// ---- cast flow --------------------------------------------------------------
function beginCharge() {
  state.phase = "charging";
  state.power = 0;
  state.powerDir = 1;
}

function releaseCast() {
  // Aim matters: the cast is read toward the aimed zone's heart, so
  // picking a spot (1-4) genuinely shapes where the bobber lands.
  const aimed = ZONES[state.aimZone];
  const aimHeart = aimed.id === "trench" ? 66 : (aimed.min + aimed.max) / 2;
  const raw = castDistance(state.power, state.stats.rodPower);
  const dist = Math.round((raw * 0.72 + aimHeart * 0.28) * 10) / 10;
  state.castDist = dist;
  state.castZoneId = zoneForDistance(dist);
  state.castIndex += 1;
  state.clockMinutes = Math.min(NIGHT.endMinutes, state.clockMinutes + NIGHT.minutesPerCast);
  refreshTide();
  const tip = rodTip(state);
  state.flight = {
    t: 0,
    dur: 0.55 + dist / 90,
    fromX: tip.x,
    fromY: tip.y,
    toX: xForDistance(dist),
    toY: 438,
  };
  state.bobber.visible = true;
  state.phase = "cast-flight";
  setPrompt("", "", 0);
  audio.castWhoosh();
}

function landBobber() {
  state.bobber.x = state.flight.toX;
  state.bobber.y = 438;
  state.flight = null;
  state.phase = "wait-bite";
  const zoneIdx = ZONES.findIndex((z) => z.id === state.castZoneId);
  state.pendingSpecies = rollSpecies(
    rng, state.castZoneId, timeOfDay(state.clockMinutes), state.stats.rareBonus,
  );
  state.pendingWeight = rollWeight(rng, state.pendingSpecies);
  state.biteTimer = biteTiming(rng, {
    biteRate: state.stats.biteRate,
    inActiveZone: zoneIdx === state.activeZone,
    zoneId: state.castZoneId,
  });
  state.nibbleTimer = rng.range(1, 2.4);
  splashAt(state.bobber.x, 442, 16);
  audio.plop();
  const zone = ZONES[zoneIdx];
  ui.toast(
    zoneIdx === state.activeZone
      ? `${zone.name} — tide active. Something is already curious…`
      : `${zone.name}. The tide favors elsewhere, but patience pays.`,
    2200,
  );
}

function hookFish() {
  const species = state.pendingSpecies;
  // A strike in the first slice of the window is a perfect hook: the fish
  // starts the fight calmer, and the harbor notices.
  const windowTotal = hookWindowSeconds(species);
  const perfect = state.hookTimer > windowTotal * 0.68;
  state.fish = {
    species,
    weightKg: state.pendingWeight,
    x: state.bobber.x,
    y: 472,
    distance: state.castDist,
    startDistance: state.castDist,
    surging: false,
    fightTime: 0,
    phase: rng.range(0, 2),
    power: fishPower(species, state.pendingWeight),
  };
  state.tension = perfect ? 0.18 : 0.32;
  state.wasSurging = false;
  state.phase = "fight";
  setPrompt(perfect ? "PERFECT STRIKE!" : "HOOKED!", "", 1.1);
  if (perfect) ui.toast("Perfect strike — it barely knows it's hooked. Yet.", 2000);
  splashAt(state.fish.x, 452, 26);
  audio.splash(true);
}

function resolveCast() {
  state.fish = null;
  state.tension = 0;
  state.power = 0;
  state.bobber.visible = false;
  setPrompt("", "", 0);
  if (state.castIndex >= NIGHT.castsPerNight) {
    state.phase = "day-end";
    state.returnPhase = "day-end";
    openPanel("dayEnd");
    audio.catchChime(false);
  } else {
    state.phase = "aim";
  }
}

function landCatch() {
  const { species, weightKg } = state.fish;
  const value = Math.round(fishValue(species, weightKg) * state.stats.valueBonus);
  const isNew = !state.discovered.has(species.id);
  state.discovered.add(species.id);
  state.coins += value;
  state.dayValue += value;
  state.caughtCount += 1;
  state.totalKg += weightKg;
  state.catchLog.push({ name: species.name, rarity: species.rarity, weightKg, value });
  state.lastCatch = { species, weightKg, value, isNew };
  state.phase = "catch-card";
  setPrompt("", "", 0);
  splashAt(state.fish.x, 458, 34, "rgba(255,227,163,0.95)");
  audio.splash(true);
  audio.catchChime(species.rarity === "legendary" || species.rarity === "epic");
  ui.showCatch(state.lastCatch, state);
}

function loseFish(kind) {
  const name = state.fish ? state.fish.species.name : "fish";
  if (kind === "broken") {
    audio.snap();
    ui.toast(`The line snapped! The ${name} keeps your bait as a trophy.`, 3200);
    setPrompt("SNAPPED!", "danger", 1.4);
  } else {
    audio.escape();
    ui.toast(`Too slack — the ${name} shook the hook free.`, 3200);
    setPrompt("IT SLIPPED AWAY", "danger", 1.4);
  }
  if (state.fish) splashAt(state.fish.x, 452, 22);
  // Let the prompt land before the next cast begins.
  state.phase = "lost";
  state.lostTimer = 1.15;
}

// ---- input ------------------------------------------------------------------
function press() {
  audio.unlock();
  if (state.shotMode) return;
  switch (state.phase) {
    case "title":
      handleAction("start");
      break;
    case "aim":
      beginCharge();
      break;
    case "bite-window":
      hookFish();
      break;
    case "wait-bite":
      ui.toast("Too soon — let the bobber settle…", 1400);
      state.biteTimer += 0.8;
      break;
    case "catch-card":
      ui.hideCatch();
      resolveCast();
      break;
    default:
      break;
  }
}

function release() {
  if (state.shotMode) return;
  if (state.phase === "charging") releaseCast();
}

window.addEventListener("keydown", (ev) => {
  if (ev.code === "Space") ev.preventDefault();
  if (ev.repeat) return;
  audio.unlock();
  if (state.shotMode) return;
  const key = ev.key.toLowerCase();
  if (ev.code === "Space") {
    held.add("space");
    press();
  } else if (key === "enter") {
    if (state.phase === "title") handleAction("start");
    else if (state.phase === "catch-card") press();
    else if (state.phase === "day-end" || (state.phase === "panel" && state.panelMode === "dayEnd")) {
      handleAction("nextDay");
    }
  } else if (key === "arrowleft") {
    state.spot = Math.max(0, state.spot - 0.18);
  } else if (key === "arrowright") {
    state.spot = Math.min(1, state.spot + 0.18);
  } else if (["1", "2", "3", "4"].includes(key)) {
    state.aimZone = Number(key) - 1;
    ui.toast(`Aiming at the ${ZONES[state.aimZone].name}.`, 1500);
  } else if (key === "l" && canOpenPanel()) {
    state.phase === "panel" && state.panelMode === "ledger" ? closePanel() : openPanel("ledger");
  } else if (key === "s" && canOpenPanel()) {
    state.phase === "panel" && state.panelMode === "shop" ? closePanel() : openPanel("shop");
  } else if (key === "h" && canOpenPanel()) {
    state.phase === "panel" && state.panelMode === "help" ? closePanel() : openPanel("help");
  } else if (key === "m") {
    ui.toast(audio.toggleMute() ? "Sound off. The harbor holds its breath." : "Sound on.", 1500);
  } else if (key === "r" && state.phase !== "panel") {
    state.coins = Math.max(0, state.coins - state.dayValue);
    resetNight(true);
    ui.hideCatch();
    state.phase = "aim";
    ui.toast(`Day ${state.day} restarted at dusk.`, 1800);
  } else if (key === "escape" && state.phase === "panel") {
    closePanel();
  }
});

window.addEventListener("keyup", (ev) => {
  if (ev.code === "Space") {
    held.delete("space");
    if (!isHolding()) release();
  }
});

function canOpenPanel() {
  return ["aim", "title", "panel", "day-end", "catch-card"].includes(state.phase);
}

const wrap = document.getElementById("game-wrap");
wrap.addEventListener("pointerdown", (ev) => {
  if (ev.target.closest("#panel") || ev.target.closest("button")) return;
  held.add("pointer");
  press();
});
window.addEventListener("pointerup", () => {
  if (held.delete("pointer") && !isHolding()) release();
});

// ---- per-frame update ---------------------------------------------------------
function hintForPhase() {
  switch (state.phase) {
    case "title":
      return "Hold <b>Space</b> to charge a cast · release to throw · strike on the <b>!</b>";
    case "aim": {
      const zone = ZONES[state.aimZone];
      const active = ZONES[state.activeZone];
      return `Hold <b>Space / click</b> to charge — aim: <b>${zone.name}</b> (1–4) · tide active: <b>${active.name}</b> · L ledger · S shop`;
    }
    case "charging":
      return "Release to throw! Longer charge = deeper zone — the <b>Midnight Trench</b> wants full power.";
    case "cast-flight":
      return "There it goes…";
    case "wait-bite":
      return "Watch the bobber. When the <b>!</b> flashes, strike with <b>Space / click</b> — fast!";
    case "bite-window":
      return "<b>NOW!</b> Strike!";
    case "fight":
      return "Hold to <b>reel</b> · <b>let go</b> the instant it surges · slack line lets it escape";
    case "catch-card":
      return "Press <b>Enter</b> to keep fishing.";
    case "lost":
      return "The harbor giveth, the harbor fileth a claim…";
    default:
      return "L ledger · S shop · H help · M mute";
  }
}

function update(dt) {
  if (state.shotMode) return;

  // Particles and ripples always drift.
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 520 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const r of state.ripples) {
    r.radius += 64 * dt;
    r.life -= dt * 0.8;
  }
  state.ripples = state.ripples.filter((r) => r.life > 0);

  if (state.promptTimer > 0) {
    state.promptTimer -= dt;
    if (state.promptTimer <= 0 && state.phase !== "bite-window" && state.phase !== "fight") {
      setPrompt("", "", 0);
    }
  }

  switch (state.phase) {
    case "charging": {
      state.power += state.powerDir * dt * 0.85;
      if (state.power >= 1) { state.power = 1; state.powerDir = -1; }
      if (state.power <= 0) { state.power = 0; state.powerDir = 1; }
      break;
    }
    case "cast-flight": {
      const f = state.flight;
      f.t += dt / f.dur;
      const t = Math.min(1, f.t);
      state.bobber.x = f.fromX + (f.toX - f.fromX) * t;
      state.bobber.y = f.fromY + (f.toY - f.fromY) * t - Math.sin(t * Math.PI) * 150;
      if (f.t >= 1) landBobber();
      break;
    }
    case "wait-bite": {
      state.biteTimer -= dt;
      state.nibbleTimer -= dt;
      if (state.nibbleTimer <= 0) {
        state.nibbleTimer = rng.range(0.9, 2.2);
        state.ripples.push({ x: state.bobber.x + rng.range(-26, 26), radius: 10, life: 0.8, maxLife: 0.8 });
      }
      if (state.biteTimer <= 0) {
        state.phase = "bite-window";
        state.hookTimer = hookWindowSeconds(state.pendingSpecies);
        setPrompt("!", "bite", 0);
        splashAt(state.bobber.x, 444, 10);
        audio.biteBlip();
      }
      break;
    }
    case "bite-window": {
      state.hookTimer -= dt;
      if (state.hookTimer <= 0) {
        setPrompt("TOO SLOW…", "danger", 1.2);
        audio.escape();
        ui.toast("It tasted the bait and left a review. Cast again.", 2600);
        state.phase = "lost";
        state.lostTimer = 1.0;
      }
      break;
    }
    case "fight": {
      const fish = state.fish;
      fish.fightTime += dt;
      fish.surging = isSurging(fish.fightTime, fish.phase, Math.min(1.2, fish.power / 1.3));
      if (fish.surging && !state.wasSurging) {
        audio.splash(false);
        splashAt(fish.x, 452, 14);
      }
      state.wasSurging = fish.surging;
      const next = tensionStep(
        { tension: state.tension, distance: fish.distance, slackTime: fish.slackTime || 0 },
        {
          reeling: isHolding(),
          surging: fish.surging,
          lineStrength: state.stats.lineStrength,
          fishPower: fish.power,
        },
        dt,
      );
      state.tension = next.tension;
      fish.distance = next.distance;
      fish.slackTime = next.slackTime;
      const frac = fightDistance(fish.distance, fish.startDistance);
      const startX = xForDistance(fish.startDistance);
      fish.x = 372 + (startX - 372) * frac;
      fish.y = 472 + Math.sin(fish.fightTime * 5.2) * 6;
      if (isHolding()) audio.reelClick();
      if (next.broken) loseFish("broken");
      else if (next.escaped) loseFish("escaped");
      else if (next.landed) landCatch();
      else if (fish.surging) setPrompt("SURGE — LET GO!", "danger", 0);
      else if (state.tension > 0.82) setPrompt("LET GO!", "danger", 0);
      else if (state.promptTimer <= 0) setPrompt("", "", 0);
      break;
    }
    case "lost": {
      state.lostTimer -= dt;
      if (state.lostTimer <= 0) resolveCast();
      break;
    }
    default:
      break;
  }
}

// ---- boot ---------------------------------------------------------------------
refreshTide();
if (shotName && ["cover", "cast", "catch", "ledger"].includes(shotName)) {
  state.shotMode = true;
  document.body.classList.add("shot-mode");
  rng = createRng(`shot-${shotName}`);
  applyShot(state, shotName);
  if (state.panelMode) ui.showPanel(state, state.panelMode);
  if (state.phase === "catch-card" && state.lastCatch) ui.showCatch(state.lastCatch, state);
  if (state.promptText) ui.setPrompt(state.promptText, state.promptClass);
  if (state.hintHtml) ui.setHint(state.hintHtml);
} else {
  openPanel("title");
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  drawScene(ctx, state, now / 1000);
  ui.update(state);
  if (!state.shotMode) ui.setHint(hintForPhase());
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
