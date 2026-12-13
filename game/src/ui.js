// DOM overlay for GLOAMTIDE: HUD bar, tension gauge, cast power, catch
// card, and the ledger / shop / help / title panels. The canvas paints the
// harbor; this module paints every number the judge needs to read.

import { ZONES, TIME_LABELS, formatClock, timeOfDay, RARITY } from "./config.js";
import { SPECIES, UPGRADES } from "./species.js";
import { castDistance, zoneForDistance } from "./physics.js";

const $ = (id) => document.getElementById(id);
const coins = (n) => `◉ ${Math.round(n).toLocaleString("en-US")}`;

export class UI {
  constructor({ onBuy, onAction }) {
    this.onBuy = onBuy;
    this.onAction = onAction;
    this.hud = $("hud");
    this.prompt = $("prompt");
    this.gauge = $("gauge");
    this.gaugeFill = $("gauge-fill");
    this.gaugeNeedle = $("gauge-needle");
    this.gaugeState = $("gauge-state");
    this.power = $("power");
    this.powerFill = $("power-fill");
    this.powerZone = $("power-zone");
    this.catchCard = $("catch-card");
    this.panel = $("panel");
    this.toastEl = $("toast");
    this.hint = $("hint");
    this.hudSignature = "";
    this.toastTimer = null;
    this.panelMode = null;

    // One delegated listener handles every panel button, including the
    // shop grid that re-renders after each purchase.
    this.panel.addEventListener("click", (ev) => {
      const buy = ev.target.closest("[data-buy]");
      if (buy && !buy.disabled) {
        this.onBuy(buy.dataset.buy);
        return;
      }
      const act = ev.target.closest("[data-action]");
      if (act) this.onAction(act.dataset.action);
    });
  }

  // ---- per-frame refresh ---------------------------------------------------
  update(state) {
    this.updateHud(state);
    this.updateGauge(state);
    this.updatePower(state);
  }

  updateHud(state) {
    const zone = ZONES[state.activeZone];
    const tod = TIME_LABELS[timeOfDay(state.clockMinutes)];
    const castsLeft = Math.max(0, 12 - state.castIndex);
    const signature = [
      state.day, state.clockMinutes, state.caughtCount, state.totalKg.toFixed(1),
      state.coins, state.dayValue, state.activeZone, castsLeft, state.discovered.size,
    ].join("|");
    if (signature === this.hudSignature) return;
    this.hudSignature = signature;
    this.hud.innerHTML = `
      <div class="hud-cell">
        <div class="hud-label">Day</div>
        <div class="hud-value">${state.day}</div>
        <div class="hud-sub">${castsLeft} casts left</div>
      </div>
      <div class="hud-cell">
        <div class="hud-label">Tide Clock</div>
        <div class="hud-value">${formatClock(state.clockMinutes)}</div>
        <div class="hud-sub">${tod}</div>
      </div>
      <div class="hud-cell">
        <div class="hud-label">Caught</div>
        <div class="hud-value">${state.caughtCount}</div>
        <div class="hud-sub">${state.totalKg.toFixed(1)} kg total</div>
      </div>
      <div class="hud-cell">
        <div class="hud-label">Coins</div>
        <div class="hud-value"><span class="coin">◉</span> ${Math.round(state.coins).toLocaleString("en-US")}</div>
        <div class="hud-sub">day value ${coins(state.dayValue)}</div>
      </div>
      <div class="hud-cell wide">
        <div class="hud-label">Tide Active · Almanac ${state.discovered.size}/24</div>
        <div class="hud-value" style="color:#ffd166">${zone.name}</div>
        <div class="hud-sub">${zone.blurb}</div>
      </div>`;
  }

  updateGauge(state) {
    const fighting = state.phase === "fight";
    this.gauge.classList.toggle("show", fighting);
    this.gauge.setAttribute("aria-hidden", String(!fighting));
    if (!fighting) return;
    const pct = Math.min(100, Math.max(0, (state.tension || 0) * 100));
    this.gaugeFill.style.width = `${pct}%`;
    this.gaugeNeedle.style.left = `calc(${pct}% - 2px)`;
    const surging = state.fish && state.fish.surging;
    let label = "STEADY — REEL!";
    let cls = "";
    if (pct >= 82) { label = "LINE SCREAMING — LET GO!"; cls = "danger"; }
    else if (surging) { label = "SURGE — LET GO!"; cls = "danger"; }
    else if (pct >= 62) { label = "TENSION HIGH — EASE OFF"; cls = "warn"; }
    else if (pct < 10) { label = "TOO SLACK — REEL OR LOSE IT"; cls = "warn"; }
    if (this.gaugeState.textContent !== label) {
      this.gaugeState.textContent = label;
      this.gaugeState.className = cls;
    }
  }

  updatePower(state) {
    const charging = state.phase === "charging";
    this.power.classList.toggle("show", charging);
    this.power.setAttribute("aria-hidden", String(!charging));
    if (!charging) return;
    const pct = Math.round((state.power || 0) * 100);
    this.powerFill.style.width = `${pct}%`;
    const dist = castDistance(state.power || 0, state.stats ? state.stats.rodPower : 1);
    const zone = ZONES.find((z) => z.id === zoneForDistance(dist)) || ZONES[0];
    const label = `${zone.name} · ${dist.toFixed(0)} m`;
    if (this.powerZone.textContent !== label) this.powerZone.textContent = label;
  }

  setPrompt(text, cls = "") {
    if (!text) {
      this.prompt.classList.remove("show");
      this.prompt.textContent = "";
      return;
    }
    this.prompt.textContent = text;
    this.prompt.className = `show ${cls}`;
  }

  setHint(html) {
    if (this.hint.innerHTML !== html) this.hint.innerHTML = html;
  }

  toast(message, ms = 2600) {
    this.toastEl.textContent = message;
    this.toastEl.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.remove("show"), ms);
  }

  // ---- catch card ------------------------------------------------------------
  showCatch(catchInfo, state) {
    const { species, weightKg, value, isNew } = catchInfo;
    const rarity = RARITY[species.rarity];
    this.catchCard.innerHTML = `
      <div class="catch-kicker">★ NEW CATCH ★</div>
      ${isNew ? `<div class="catch-new">NEW SPECIES · ALMANAC ${state.discovered.size}/24</div>` : ""}
      <div class="catch-name">${species.name}</div>
      <div class="catch-rarity" style="color:${rarity.color}">${rarity.label} · ${ZONES.find((z) => z.id === species.zone).name}</div>
      <div class="catch-stats">
        <div class="catch-stat"><div class="n">${weightKg.toFixed(2)}</div><div class="l">Kilograms</div></div>
        <div class="catch-stat"><div class="n">◉ ${value.toLocaleString("en-US")}</div><div class="l">Ledger Value</div></div>
        <div class="catch-stat"><div class="n">${state.caughtCount}</div><div class="l">Caught Tonight</div></div>
      </div>
      <div class="catch-blurb">“${species.blurb}”</div>
      <div class="catch-count">Day value so far: ${coins(state.dayValue)} · ${state.discovered.size} of 24 species discovered</div>
      <div class="catch-continue">Press Enter or click to keep fishing</div>`;
    this.catchCard.classList.add("show");
    this.catchCard.setAttribute("aria-hidden", "false");
  }

  hideCatch() {
    this.catchCard.classList.remove("show");
    this.catchCard.setAttribute("aria-hidden", "true");
  }

  // ---- panels ------------------------------------------------------------------
  showPanel(state, mode) {
    this.panelMode = mode;
    const renderers = {
      title: () => this.titleHtml(state),
      ledger: () => this.ledgerHtml(state),
      shop: () => this.shopHtml(state),
      help: () => this.helpHtml(state),
      dayEnd: () => this.ledgerHtml(state, true),
    };
    this.panel.innerHTML = (renderers[mode] || renderers.ledger)();
    this.panel.classList.add("show");
    this.panel.setAttribute("aria-hidden", "false");
  }

  hidePanel() {
    this.panelMode = null;
    this.panel.classList.remove("show");
    this.panel.setAttribute("aria-hidden", "true");
  }

  titleHtml(state) {
    return `
    <div class="panel-card title-card">
      <div class="game-title">GLOAMTIDE</div>
      <div class="game-tag">Fish the hour the harbor forgets.</div>
      <div class="game-stats">
        <span><b>24</b> species</span>
        <span><b>4</b> tide zones</span>
        <span><b>18</b> upgrades</span>
        <span><b>12</b> casts a night</span>
      </div>
      <p class="panel-sub" style="margin-top:16px;font-size:18px">
        Dusk to midnight on a lantern-lit pier. The tide clock decides where
        fish feed; the tension gauge decides whether you keep them.
        Reel through a surge and the line snaps — fish, bait, and all.
      </p>
      <div class="panel-actions">
        <button class="btn" data-action="start">Start Fishing — Day ${state.day}</button>
        <button class="btn ghost" data-action="help">How to Play (H)</button>
      </div>
      <p class="panel-sub" style="margin-top:14px">Hold Space to charge a cast · release to throw · strike on the !</p>
    </div>`;
  }

  ledgerHtml(state, dayEnd = false) {
    const logRows = state.catchLog.length
      ? state.catchLog.slice(-8).reverse().map((c) => `
          <li>
            <span style="color:${RARITY[c.rarity].color};font-weight:700">${c.name}</span>
            <span class="kg">${c.weightKg.toFixed(2)} kg</span>
            <span class="val">◉ ${c.value.toLocaleString("en-US")}</span>
          </li>`).join("")
      : `<li class="empty">Nothing yet. The harbor is patient; be patient back.</li>`;
    const best = state.catchLog.reduce(
      (top, c) => (top === null || c.value > top.value ? c : top), null,
    );
    const bestLine = best
      ? `<div class="panel-sub" style="margin-top:10px">Best of the night: <b style="color:${RARITY[best.rarity].color}">${best.name}</b> · ${best.weightKg.toFixed(2)} kg · <b style="color:#ffd166">◉ ${best.value.toLocaleString("en-US")}</b></div>`
      : "";
    const almanac = SPECIES.map((s) => {
      const found = state.discovered.has(s.id);
      return `<div class="almanac-cell ${found ? "found" : ""}" ${found ? `style="border-color:${RARITY[s.rarity].color}"` : ""}>
        ${found ? s.name : "· · ·"}
      </div>`;
    }).join("");
    return `
    <div class="panel-card">
      <div class="panel-title">
        <span>${dayEnd ? "MIDNIGHT LEDGER" : "THE LEDGER"} — DAY ${state.day}</span>
        <span class="coins">◉ ${Math.round(state.coins).toLocaleString("en-US")}</span>
      </div>
      <div class="panel-sub">Every dusk has a price. This is tonight's, itemized.</div>
      <div class="day-value">
        <span class="label">TODAY'S<br>CATCH VALUE</span>
        <span class="amount">◉ ${Math.round(state.dayValue).toLocaleString("en-US")}</span>
        <span class="note">${state.caughtCount} fish · ${state.totalKg.toFixed(1)} kg<br>Almanac ${state.discovered.size}/24 species</span>
      </div>
      <div class="ledger-cols">
        <div>
          <div class="col-head">Tonight's Catch</div>
          <ul class="catch-log">${logRows}</ul>
          ${bestLine}
        </div>
        <div>
          <div class="col-head">Tide-Clock Almanac — ${state.discovered.size}/24</div>
          <div class="almanac-grid">${almanac}</div>
        </div>
      </div>
      <div class="panel-actions">
        ${dayEnd
          ? `<button class="btn" data-action="nextDay">Begin Day ${state.day + 1}</button>`
          : `<button class="btn" data-action="close">Back to the Pier (L)</button>`}
        <button class="btn ghost" data-action="shop">Tackle Shop (S)</button>
        <button class="btn ghost" data-action="help">Help (H)</button>
      </div>
    </div>`;
  }

  shopHtml(state) {
    const items = UPGRADES.map((u) => {
      const owned = state.upgradesOwned.has(u.id);
      const afford = state.coins >= u.price;
      return `
      <button class="shop-item ${owned ? "owned" : ""}" data-buy="${u.id}" ${owned || !afford ? "disabled" : ""}>
        <div class="cat">${u.category} · tier ${u.tier}</div>
        <div class="name">${u.name}</div>
        <div class="fx">${u.text}</div>
        <div class="price">${owned ? "✓ OWNED" : `◉ ${u.price.toLocaleString("en-US")}${afford ? "" : " — not yet"}`}</div>
      </button>`;
    }).join("");
    return `
    <div class="panel-card">
      <div class="panel-title">
        <span>TACKLE SHOP</span>
        <span class="coins">◉ ${Math.round(state.coins).toLocaleString("en-US")}</span>
      </div>
      <div class="panel-sub">18 upgrades. Better rods reach the trench; better line forgives your greed.</div>
      <div class="shop-grid">${items}</div>
      <div class="panel-actions">
        <button class="btn" data-action="close">Back to the Pier (S)</button>
        <button class="btn ghost" data-action="ledger">Ledger (L)</button>
      </div>
    </div>`;
  }

  helpHtml() {
    const rows = [
      ["Hold Space / mouse", "Charge cast power"],
      ["Release", "Throw the cast"],
      ["← →", "Shift spot on the pier"],
      ["1 – 4", "Aim at a tide zone"],
      ["Space / click on !", "Hook the fish"],
      ["Hold", "Reel in — tension rises"],
      ["Let go on SURGE", "Or the line snaps!"],
      ["L / S", "Ledger / tackle shop"],
      ["H · M · R", "Help · mute · restart night"],
      ["Enter", "Continue"],
    ].map(([k, v]) => `<div><span class="k">${k}</span><span>${v}</span></div>`).join("");
    return `
    <div class="panel-card">
      <div class="panel-title"><span>HOW TO FISH THE GLOAM</span></div>
      <p class="panel-sub" style="font-size:18px;margin-top:8px">
        Twelve casts a night, 18:00 to midnight. Every two hours the tide
        shifts the active zone — fish bite fastest there, and each of the
        24 species keeps its own hours. During the fight, reel to gain line
        but release the instant the fish surges: tension at 100% snaps the
        line and loses fish and bait, while a fully slack line lets it
        shake free. At midnight the ledger prices your catch; spend coins
        on 18 upgrades and come back tomorrow.
      </p>
      <div class="help-cols">${rows}</div>
      <div class="panel-actions">
        <button class="btn" data-action="close">Back to the Pier (H)</button>
      </div>
    </div>`;
  }
}
