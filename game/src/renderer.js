// Canvas renderer for GLOAMTIDE. One function, drawScene(ctx, state, time),
// paints the whole harbor: a sky that drains from dusk to midnight, layered
// water, a lantern-lit pier, procedurally-drawn fish, and a line whose sag
// and color tell you exactly how much trouble you are in.

import { VIEW, ZONES, zoneById } from "./config.js";

const W = VIEW.width;
const H = VIEW.height;
const WATER_Y = VIEW.waterY;

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Deterministic pseudo-random from an integer, for stars and windows that
// must not shimmer between frames.
function hash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function mixRgb(c1, c2, t) {
  return `rgb(${Math.round(lerp(c1[0], c2[0], t))},${Math.round(lerp(c1[1], c2[1], t))},${Math.round(lerp(c1[2], c2[2], t))})`;
}

// 0 at 18:00 (full dusk) -> 1 at midnight.
export function darkness(clockMinutes) {
  return clamp((clockMinutes - 18 * 60) / 360, 0, 1);
}

export function rodTip(state) {
  const bend = state.phase === "fight" ? (state.tension || 0) * 46 : (state.power || 0) * 26;
  const baseX = 392 + (state.spot || 0) * 36;
  const baseY = 238 + bend;
  return { x: baseX - bend * 0.55, y: baseY };
}

function drawSky(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y + 40);
  grad.addColorStop(0, mixRgb([58, 48, 110], [7, 10, 34], d));
  grad.addColorStop(0.45, mixRgb([146, 74, 116], [20, 24, 64], d));
  grad.addColorStop(0.78, mixRgb([240, 122, 74], [52, 44, 96], d));
  grad.addColorStop(1, mixRgb([255, 183, 92], [84, 62, 110], d));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, WATER_Y + 2);

  // Stars fade in as the dusk drains.
  if (d > 0.08) {
    for (let i = 0; i < 170; i++) {
      const x = hash(i * 3 + 1) * W;
      const y = hash(i * 3 + 2) * (WATER_Y - 90);
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + i * 1.3);
      ctx.fillStyle = `rgba(255,247,230,${(d * tw * (0.35 + hash(i) * 0.65)).toFixed(3)})`;
      const r = hash(i * 7) > 0.92 ? 2.1 : 1.2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The sun sinks into the harbor mouth; the moon takes its shift.
  const sunX = 1010;
  const sunY = lerp(318, WATER_Y + 66, clamp(d * 1.5, 0, 1));
  if (sunY < WATER_Y + 40) {
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
    glow.addColorStop(0, "rgba(255,190,90,0.85)");
    glow.addColorStop(0.35, "rgba(255,140,70,0.35)");
    glow.addColorStop(1, "rgba(255,120,60,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.fillStyle = "#ffd9a0";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffb84d";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 36, 0, Math.PI * 2);
    ctx.fill();
  }

  const moonT = clamp((d - 0.18) / 0.82, 0, 1);
  if (moonT > 0) {
    const moonX = lerp(1180, 1052, moonT);
    const moonY = lerp(300, 118, moonT);
    const glow = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 130);
    glow.addColorStop(0, `rgba(220,232,255,${0.5 * moonT})`);
    glow.addColorStop(1, "rgba(220,232,255,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(moonX - 140, moonY - 140, 280, 280);
    ctx.fillStyle = "#eef3ff";
    ctx.beginPath();
    ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(170,186,220,0.55)";
    for (const [dx, dy, r] of [[-10, -6, 7], [12, 8, 5], [4, -16, 4], [-16, 12, 4]]) {
      ctx.beginPath();
      ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHarbor(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  const silhouette = mixRgb([64, 44, 84], [10, 13, 36], d);
  const far = mixRgb([96, 64, 104], [16, 20, 50], d);

  // Far headland.
  ctx.fillStyle = far;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  ctx.lineTo(0, 392);
  ctx.quadraticCurveTo(220, 348, 430, 388);
  ctx.quadraticCurveTo(640, 420, 860, 396);
  ctx.quadraticCurveTo(1080, 372, W, 404);
  ctx.lineTo(W, WATER_Y);
  ctx.closePath();
  ctx.fill();

  // Harbor town: rooftops and lit windows along the far shore.
  ctx.fillStyle = silhouette;
  let x = 356;
  let i = 0;
  while (x < 900) {
    const bw = 34 + hash(i * 11 + 5) * 44;
    const bh = 34 + hash(i * 11 + 6) * 62;
    ctx.fillRect(x, WATER_Y - bh, bw, bh);
    ctx.beginPath();
    ctx.moveTo(x - 3, WATER_Y - bh);
    ctx.lineTo(x + bw / 2, WATER_Y - bh - 13);
    ctx.lineTo(x + bw + 3, WATER_Y - bh);
    ctx.closePath();
    ctx.fill();
    for (let wy = 0; wy < Math.floor(bh / 16); wy++) {
      for (let wx = 0; wx < Math.floor(bw / 14); wx++) {
        if (hash(i * 101 + wy * 17 + wx * 7) > 0.45) {
          ctx.fillStyle = `rgba(255,196,96,${0.35 + d * 0.6})`;
          ctx.fillRect(x + 6 + wx * 14, WATER_Y - bh + 8 + wy * 16, 6, 8);
          ctx.fillStyle = silhouette;
        }
      }
    }
    x += bw + 6 + hash(i * 11 + 7) * 14;
    i++;
  }

  // Cranes.
  ctx.strokeStyle = silhouette;
  ctx.lineWidth = 7;
  for (const cx of [468, 742]) {
    ctx.beginPath();
    ctx.moveTo(cx, WATER_Y);
    ctx.lineTo(cx, WATER_Y - 128);
    ctx.lineTo(cx + 96, WATER_Y - 128);
    ctx.moveTo(cx, WATER_Y - 128);
    ctx.lineTo(cx - 44, WATER_Y - 104);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + 82, WATER_Y - 128);
    ctx.lineTo(cx + 82, WATER_Y - 84);
    ctx.stroke();
    ctx.fillStyle = silhouette;
    ctx.fillRect(cx + 70, WATER_Y - 84, 24, 16);
    ctx.lineWidth = 7;
  }

  // Moored ships with mast lights.
  for (const [sx, scale] of [[560, 1], [852, 0.78]]) {
    ctx.fillStyle = silhouette;
    ctx.beginPath();
    ctx.moveTo(sx, WATER_Y - 6);
    ctx.lineTo(sx + 128 * scale, WATER_Y - 6);
    ctx.lineTo(sx + 108 * scale, WATER_Y + 8);
    ctx.lineTo(sx + 16 * scale, WATER_Y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(sx + 30 * scale, WATER_Y - 34 * scale, 44 * scale, 28 * scale);
    ctx.strokeStyle = silhouette;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(sx + 92 * scale, WATER_Y - 8);
    ctx.lineTo(sx + 92 * scale, WATER_Y - 86 * scale);
    ctx.stroke();
    const blink = 0.5 + 0.5 * Math.sin(time * 2.2 + sx);
    ctx.fillStyle = `rgba(255,120,90,${0.35 + blink * 0.6})`;
    ctx.beginPath();
    ctx.arc(sx + 92 * scale, WATER_Y - 88 * scale, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lighthouse on the point, beam sweeping the trench.
  const lx = 1218;
  ctx.fillStyle = silhouette;
  ctx.beginPath();
  ctx.moveTo(lx - 20, WATER_Y + 4);
  ctx.lineTo(lx - 12, WATER_Y - 118);
  ctx.lineTo(lx + 12, WATER_Y - 118);
  ctx.lineTo(lx + 20, WATER_Y + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(255,227,163,${0.55 + d * 0.45})`;
  ctx.fillRect(lx - 9, WATER_Y - 138, 18, 20);
  ctx.fillStyle = silhouette;
  ctx.beginPath();
  ctx.moveTo(lx - 14, WATER_Y - 138);
  ctx.lineTo(lx, WATER_Y - 156);
  ctx.lineTo(lx + 14, WATER_Y - 138);
  ctx.closePath();
  ctx.fill();
  const beamAngle = Math.PI + Math.sin(time * 0.35) * 0.34;
  const beamGrad = ctx.createRadialGradient(lx, WATER_Y - 128, 4, lx, WATER_Y - 128, 420);
  beamGrad.addColorStop(0, `rgba(255,227,163,${0.34 * (0.4 + d)})`);
  beamGrad.addColorStop(1, "rgba(255,227,163,0)");
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(lx, WATER_Y - 128);
  ctx.arc(lx, WATER_Y - 128, 420, beamAngle - 0.07, beamAngle + 0.07);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
  grad.addColorStop(0, mixRgb([214, 110, 84], [38, 44, 92], d));
  grad.addColorStop(0.14, mixRgb([92, 74, 128], [18, 30, 72], d));
  grad.addColorStop(0.5, mixRgb([34, 52, 104], [9, 20, 54], d));
  grad.addColorStop(1, mixRgb([16, 30, 72], [4, 10, 34], d));
  ctx.fillStyle = grad;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

  // Zone bands: a whisper of color per tide zone, the active one lit.
  for (let i = 0; i < ZONES.length; i++) {
    const z = ZONES[i];
    const active = i === state.activeZone;
    const aimed = i === state.aimZone;
    ctx.fillStyle = `hsla(${z.hue}, 80%, 62%, ${active ? 0.13 : 0.045})`;
    ctx.fillRect(z.x0, WATER_Y, z.x1 - z.x0, H - WATER_Y);
    if (active || aimed) {
      ctx.strokeStyle = active ? "rgba(255,209,102,0.75)" : "rgba(255,255,255,0.4)";
      ctx.lineWidth = active ? 2.5 : 1.5;
      ctx.setLineDash(active ? [] : [7, 7]);
      ctx.strokeRect(z.x0 + 3, WATER_Y + 30, z.x1 - z.x0 - 6, H - WATER_Y - 86);
      ctx.setLineDash([]);
    }
    // Zone name pill on the water.
    const label = active ? `${z.name} · TIDE ACTIVE` : z.name;
    ctx.font = `800 ${active ? 17 : 15}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
    const tw = ctx.measureText(label).width;
    const cx = Math.min(Math.max((z.x0 + z.x1) / 2, tw / 2 + 16), W - tw / 2 - 16);
    ctx.fillStyle = active ? "rgba(90,52,0,0.72)" : "rgba(7,11,29,0.55)";
    roundRect(ctx, cx - tw / 2 - 12, WATER_Y + 38, tw + 24, 28, 14);
    ctx.fill();
    if (active) {
      ctx.strokeStyle = "rgba(255,209,102,0.9)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx - tw / 2 - 12, WATER_Y + 38, tw + 24, 28, 14);
      ctx.stroke();
    }
    ctx.fillStyle = active ? "#ffd166" : "rgba(232,238,251,0.82)";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cx, WATER_Y + 53);
  }

  // God rays slanting through the upper water.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 7; i++) {
    const rx = 380 + i * 128 + Math.sin(time * 0.22 + i * 1.7) * 22;
    const rayGrad = ctx.createLinearGradient(rx, WATER_Y, rx - 90, WATER_Y + 300);
    rayGrad.addColorStop(0, `rgba(255,214,150,${0.1 * (1 - d * 0.55)})`);
    rayGrad.addColorStop(1, "rgba(255,214,150,0)");
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(rx, WATER_Y);
    ctx.lineTo(rx + 34, WATER_Y);
    ctx.lineTo(rx - 56, WATER_Y + 300);
    ctx.lineTo(rx - 104, WATER_Y + 300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Layered sine wave lines.
  for (let layer = 0; layer < 9; layer++) {
    const yBase = WATER_Y + 14 + layer * 40;
    const amp = 2.2 + layer * 0.55;
    const speed = 0.7 + layer * 0.16;
    ctx.strokeStyle = `rgba(190,220,255,${0.2 - layer * 0.016})`;
    ctx.lineWidth = layer < 2 ? 2.2 : 1.6;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) {
      const y = yBase + Math.sin(x * 0.016 + time * speed + layer * 1.9) * amp
        + Math.sin(x * 0.045 - time * speed * 1.6) * amp * 0.4;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Moon/sun glitter path.
  const glitterX = d < 0.5 ? 1010 : 1052;
  for (let i = 0; i < 46; i++) {
    const gy = WATER_Y + 12 + hash(i * 13 + 4) * 240;
    const spread = 26 + (gy - WATER_Y) * 0.42;
    const gx = glitterX + (hash(i * 13 + 5) - 0.5) * 2 * spread
      + Math.sin(time * 2.4 + i * 2.1) * 7;
    const wdt = 12 + hash(i * 13 + 6) * 34;
    ctx.fillStyle = d < 0.5
      ? `rgba(255,190,110,${0.16 + hash(i) * 0.2})`
      : `rgba(210,228,255,${0.1 + hash(i) * 0.16})`;
    roundRect(ctx, gx - wdt / 2, gy, wdt, 3.2, 1.6);
    ctx.fill();
  }

  // Rising bubbles.
  for (let i = 0; i < 34; i++) {
    const bx = 340 + hash(i * 19 + 2) * 900;
    const rise = ((time * (14 + hash(i) * 22) + hash(i * 19 + 3) * 320) % 320);
    const by = H - 26 - rise;
    if (by < WATER_Y + 26) continue;
    ctx.strokeStyle = "rgba(190,230,255,0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx + Math.sin(time * 2 + i) * 4, by, 2 + hash(i * 19 + 4) * 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// A fish drawn from its species body plan. `length` is in pixels; weight
// decides it in drawScene. flip = -1 faces left (toward the pier).
export function drawFish(ctx, species, x, y, length, angle, flip, opts = {}) {
  const alpha = opts.alpha ?? 1;
  const glow = opts.glow ?? 0;
  const silhouette = opts.silhouette ?? false;
  const ratio = species ? species.bodyRatio : 3.2;
  const hue = species ? species.hue : 210;
  const height = length / ratio;
  const tailStyle = species ? species.tailStyle : "fork";
  const pattern = species ? species.pattern : "plain";
  const dorsal = species ? species.dorsal : "low";

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(flip, 1);
  ctx.globalAlpha = alpha;

  if (glow > 0 && !silhouette) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, length * 0.85);
    g.addColorStop(0, `hsla(${hue}, 95%, 72%, ${0.4 * glow})`);
    g.addColorStop(1, `hsla(${hue}, 95%, 72%, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-length, -length * 0.7, length * 2, length * 1.4);
  }

  const bodyTop = silhouette ? "rgba(8,12,34,0.92)" : `hsl(${hue}, 62%, 46%)`;
  const bodyBottom = silhouette ? "rgba(8,12,34,0.92)" : `hsl(${hue}, 70%, 72%)`;
  const finColor = silhouette ? "rgba(8,12,34,0.92)" : `hsla(${hue}, 78%, 58%, 0.9)`;

  // Tail.
  ctx.fillStyle = finColor;
  const tailLen = length * (tailStyle === "ribbon" ? 0.42 : 0.3);
  const tailH = height * (tailStyle === "paddle" ? 1.15 : 1.5);
  ctx.beginPath();
  ctx.moveTo(-length * 0.42, 0);
  if (tailStyle === "fork") {
    ctx.lineTo(-length * 0.42 - tailLen, -tailH * 0.62);
    ctx.quadraticCurveTo(-length * 0.42 - tailLen * 0.55, 0, -length * 0.42 - tailLen, tailH * 0.62);
  } else if (tailStyle === "ribbon") {
    ctx.quadraticCurveTo(-length * 0.42 - tailLen, -tailH * 0.3, -length * 0.42 - tailLen * 1.15, tailH * 0.22);
    ctx.quadraticCurveTo(-length * 0.42 - tailLen * 0.5, tailH * 0.42, -length * 0.42, height * 0.16);
  } else if (tailStyle === "paddle") {
    ctx.quadraticCurveTo(-length * 0.42 - tailLen, -tailH * 0.55, -length * 0.42 - tailLen, 0);
    ctx.quadraticCurveTo(-length * 0.42 - tailLen, tailH * 0.55, -length * 0.42, height * 0.14);
  } else {
    ctx.quadraticCurveTo(-length * 0.42 - tailLen * 0.9, -tailH * 0.5, -length * 0.42 - tailLen * 0.75, 0);
    ctx.quadraticCurveTo(-length * 0.42 - tailLen * 0.9, tailH * 0.5, -length * 0.42, height * 0.14);
  }
  ctx.closePath();
  ctx.fill();

  // Dorsal fin.
  ctx.beginPath();
  if (dorsal === "sail") {
    ctx.moveTo(-length * 0.24, -height * 0.4);
    ctx.quadraticCurveTo(length * 0.02, -height * 1.25, length * 0.22, -height * 0.38);
  } else if (dorsal === "spiky") {
    ctx.moveTo(-length * 0.26, -height * 0.38);
    for (let sIdx = 0; sIdx < 5; sIdx++) {
      const sx = -length * 0.26 + (sIdx / 5) * length * 0.5;
      ctx.lineTo(sx + length * 0.05, -height * (0.95 - Math.abs(sIdx - 2) * 0.13));
      ctx.lineTo(sx + length * 0.1, -height * 0.42);
    }
  } else {
    ctx.moveTo(-length * 0.2, -height * 0.42);
    ctx.quadraticCurveTo(length * 0.02, -height * 0.78, length * 0.2, -height * 0.4);
  }
  ctx.quadraticCurveTo(0, -height * 0.3, -length * 0.24, -height * 0.38);
  ctx.closePath();
  ctx.fill();

  // Body: pointed snout, deep belly, narrow tail joint.
  const bodyGrad = ctx.createLinearGradient(0, -height / 2, 0, height / 2);
  bodyGrad.addColorStop(0, bodyTop);
  bodyGrad.addColorStop(0.55, silhouette ? bodyTop : `hsl(${hue}, 66%, 58%)`);
  bodyGrad.addColorStop(1, bodyBottom);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(length * 0.5, 0);
  ctx.quadraticCurveTo(length * 0.28, -height * 0.52, -length * 0.05, -height * 0.46);
  ctx.quadraticCurveTo(-length * 0.34, -height * 0.34, -length * 0.44, -height * 0.1);
  ctx.lineTo(-length * 0.44, height * 0.1);
  ctx.quadraticCurveTo(-length * 0.3, height * 0.4, length * 0.02, height * 0.5);
  ctx.quadraticCurveTo(length * 0.32, height * 0.44, length * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Patterns, clipped to the body.
  if (!silhouette && pattern !== "plain") {
    ctx.save();
    ctx.clip();
    if (pattern === "stripe") {
      ctx.fillStyle = `hsla(${(hue + 40) % 360}, 90%, 78%, 0.75)`;
      ctx.fillRect(-length * 0.45, -height * 0.09, length, height * 0.18);
      ctx.fillStyle = `hsla(${hue}, 80%, 30%, 0.5)`;
      ctx.fillRect(-length * 0.45, height * 0.16, length, height * 0.08);
    } else if (pattern === "bars") {
      ctx.fillStyle = `hsla(${hue}, 70%, 26%, 0.55)`;
      for (let b = 0; b < 5; b++) {
        ctx.fillRect(-length * 0.34 + b * length * 0.17, -height / 2, length * 0.07, height);
      }
    } else if (pattern === "spots" || pattern === "glow") {
      for (let sIdx = 0; sIdx < 16; sIdx++) {
        const sx = (hash(sIdx * 7 + hue) - 0.42) * length * 0.85;
        const sy = (hash(sIdx * 7 + hue + 3) - 0.5) * height * 0.72;
        const sr = length * (0.02 + hash(sIdx + hue) * 0.028);
        ctx.fillStyle = pattern === "glow"
          ? `hsla(${(hue + 30) % 360}, 100%, 80%, ${0.55 + glow * 0.45})`
          : `hsla(${hue}, 75%, 24%, 0.55)`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (pattern === "scales") {
      ctx.strokeStyle = `hsla(${(hue + 24) % 360}, 85%, 82%, 0.5)`;
      ctx.lineWidth = Math.max(1, length * 0.012);
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 7; col++) {
          const sx = -length * 0.36 + col * length * 0.13 + (row % 2) * length * 0.06;
          const sy = -height * 0.3 + row * height * 0.2;
          ctx.beginPath();
          ctx.arc(sx, sy, length * 0.075, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // Gill curve, pectoral fin, eye, mouth.
  if (!silhouette) {
    ctx.strokeStyle = `hsla(${hue}, 70%, 28%, 0.65)`;
    ctx.lineWidth = Math.max(1.4, length * 0.014);
    ctx.beginPath();
    ctx.arc(length * 0.3, 0, height * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.fillStyle = finColor;
    ctx.beginPath();
    ctx.moveTo(length * 0.18, height * 0.14);
    ctx.quadraticCurveTo(length * 0.02, height * 0.52, -length * 0.1, height * 0.4);
    ctx.quadraticCurveTo(length * 0.06, height * 0.2, length * 0.18, height * 0.14);
    ctx.fill();
    ctx.fillStyle = "#fff7e6";
    ctx.beginPath();
    ctx.arc(length * 0.36, -height * 0.14, Math.max(2.4, length * 0.035), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#101736";
    ctx.beginPath();
    ctx.arc(length * 0.375, -height * 0.14, Math.max(1.3, length * 0.019), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(16,23,54,0.7)";
    ctx.lineWidth = Math.max(1.2, length * 0.012);
    ctx.beginPath();
    ctx.moveTo(length * 0.5, height * 0.02);
    ctx.quadraticCurveTo(length * 0.44, height * 0.1, length * 0.38, height * 0.08);
    ctx.stroke();
  }

  ctx.restore();
}

function drawAmbientFish(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  // Silhouettes cruising at several depths; the lantern draws a few close.
  const school = [
    { y: 560, len: 74, speed: 16, off: 0.1, hue: 200 },
    { y: 612, len: 96, speed: -12, off: 0.55, hue: 262 },
    { y: 668, len: 128, speed: 9, off: 0.3, hue: 286 },
    { y: 716, len: 168, speed: -7, off: 0.8, hue: 318 },
    { y: 528, len: 56, speed: 22, off: 0.72, hue: 174 },
    { y: 640, len: 84, speed: 13, off: 0.92, hue: 222 },
  ];
  for (const f of school) {
    const span = 980;
    let fx = 320 + ((f.off * span + time * f.speed) % span + span) % span;
    const fy = f.y + Math.sin(time * 0.8 + f.off * 9) * 9;
    const flip = f.speed >= 0 ? 1 : -1;
    drawFish(ctx, { bodyRatio: 3.4, tailStyle: "fork", dorsal: "low", pattern: "plain", hue: f.hue },
      fx, fy, f.len, Math.sin(time * 1.6 + f.off * 7) * 0.05, flip,
      { silhouette: true, alpha: 0.34 + d * 0.3 });
  }
  // A couple of lit fish near the lantern reflection.
  drawFish(ctx, { bodyRatio: 3.0, tailStyle: "round", dorsal: "low", pattern: "glow", hue: 42 },
    430 + Math.sin(time * 0.6) * 46, 556 + Math.cos(time * 0.9) * 8, 62, 0.04, 1,
    { alpha: 0.85, glow: 0.5 + d * 0.5 });
  drawFish(ctx, { bodyRatio: 3.6, tailStyle: "fork", dorsal: "low", pattern: "stripe", hue: 190 },
    640 + Math.cos(time * 0.45) * 70, 596 + Math.sin(time * 0.7) * 10, 78, -0.03, -1,
    { alpha: 0.8, glow: d * 0.6 });
}

function drawPier(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  const deckY = WATER_Y - 6;
  const wood = mixRgb([92, 58, 52], [26, 22, 44], d);
  const woodDark = mixRgb([64, 40, 40], [16, 14, 34], d);

  // Pilings.
  ctx.fillStyle = woodDark;
  for (const px of [36, 128, 222, 308]) {
    ctx.fillRect(px, deckY, 17, 190);
    ctx.fillStyle = "rgba(190,220,255,0.16)";
    ctx.fillRect(px, WATER_Y + 26 + Math.sin(time * 1.8 + px) * 3, 17, 4);
    ctx.fillStyle = woodDark;
  }

  // Deck planks with a lit edge.
  ctx.fillStyle = wood;
  ctx.fillRect(0, deckY - 16, 348, 18);
  ctx.fillStyle = "rgba(255,196,110,0.5)";
  ctx.fillRect(0, deckY - 16, 348, 3);
  ctx.strokeStyle = "rgba(10,8,24,0.5)";
  ctx.lineWidth = 2;
  for (let px = 24; px < 348; px += 34) {
    ctx.beginPath();
    ctx.moveTo(px, deckY - 16);
    ctx.lineTo(px - 8, deckY + 2);
    ctx.stroke();
  }

  // Crates, bucket, coiled rope.
  ctx.fillStyle = mixRgb([116, 78, 54], [34, 28, 54], d);
  ctx.fillRect(52, deckY - 62, 52, 46);
  ctx.fillRect(66, deckY - 100, 40, 38);
  ctx.strokeStyle = "rgba(10,8,24,0.55)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(52, deckY - 62, 52, 46);
  ctx.strokeRect(66, deckY - 100, 40, 38);
  ctx.beginPath();
  ctx.moveTo(52, deckY - 62); ctx.lineTo(104, deckY - 16);
  ctx.moveTo(104, deckY - 62); ctx.lineTo(52, deckY - 16);
  ctx.stroke();
  ctx.fillStyle = mixRgb([70, 96, 120], [30, 38, 72], d);
  ctx.beginPath();
  ctx.moveTo(268, deckY - 42);
  ctx.lineTo(306, deckY - 42);
  ctx.lineTo(300, deckY - 16);
  ctx.lineTo(274, deckY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,227,163,0.55)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(150, deckY - 18, 30, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(150, deckY - 21, 21, 5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Lantern post: the heart of the pier.
  const lanternX = 322;
  const lanternY = deckY - 118;
  const lanternPower = (state.stats && state.stats.lantern) || 1;
  ctx.strokeStyle = woodDark;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(lanternX, deckY - 14);
  ctx.lineTo(lanternX, lanternY - 16);
  ctx.quadraticCurveTo(lanternX, lanternY - 34, lanternX + 24, lanternY - 34);
  ctx.stroke();
  const flicker = 0.92 + 0.08 * Math.sin(time * 9.3) * Math.sin(time * 3.7);
  const glowR = 150 * lanternPower * flicker;
  const glow = ctx.createRadialGradient(lanternX + 24, lanternY - 12, 4, lanternX + 24, lanternY - 12, glowR);
  glow.addColorStop(0, "rgba(255,214,140,0.85)");
  glow.addColorStop(0.3, "rgba(255,174,80,0.34)");
  glow.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lanternX + 24 - glowR, lanternY - 12 - glowR, glowR * 2, glowR * 2);
  ctx.fillStyle = "#2a2138";
  ctx.fillRect(lanternX + 12, lanternY - 30, 24, 34);
  ctx.fillStyle = "#ffe3a3";
  ctx.fillRect(lanternX + 16, lanternY - 25, 16, 24);
  ctx.fillStyle = "#fff7e6";
  ctx.beginPath();
  ctx.arc(lanternX + 24, lanternY - 13, 5.5 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a2138";
  ctx.beginPath();
  ctx.moveTo(lanternX + 9, lanternY - 30);
  ctx.lineTo(lanternX + 24, lanternY - 42);
  ctx.lineTo(lanternX + 39, lanternY - 30);
  ctx.closePath();
  ctx.fill();

  // Lantern reflection shimmering down the water.
  for (let i = 0; i < 26; i++) {
    const ry = WATER_Y + 10 + i * 11;
    const rw = 16 + i * 3.4 + Math.sin(time * 3 + i * 1.8) * 8;
    ctx.fillStyle = `rgba(255,190,100,${Math.max(0, 0.34 - i * 0.012)})`;
    roundRect(ctx, lanternX + 24 - rw / 2 + Math.sin(time * 2.2 + i) * 5, ry, rw, 3.4, 1.7);
    ctx.fill();
  }
}

function drawFisher(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  const deckY = WATER_Y - 22;
  const fx = 212 + (state.spot || 0) * 36;
  const ink = mixRgb([44, 32, 58], [8, 10, 28], d);
  const coat = mixRgb([120, 52, 66], [46, 30, 62], d);
  const lean = state.phase === "fight" ? (state.tension || 0) * 0.16 : (state.power || 0) * 0.1;
  const bob = Math.sin(time * 1.6) * 1.6;

  // Legs and boots.
  ctx.strokeStyle = ink;
  ctx.lineCap = "round";
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(fx, deckY - 66 + bob);
  ctx.lineTo(fx - 14, deckY);
  ctx.moveTo(fx, deckY - 66 + bob);
  ctx.lineTo(fx + 20, deckY);
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillRect(fx - 26, deckY - 7, 24, 8);
  ctx.fillRect(fx + 12, deckY - 7, 26, 8);

  // Coat body, leaning into the fight.
  const shoulderX = fx + 6 + lean * 60;
  const shoulderY = deckY - 128 + bob;
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(fx - 17, deckY - 58 + bob);
  ctx.quadraticCurveTo(fx - 20, deckY - 118 + bob, shoulderX - 6, shoulderY);
  ctx.quadraticCurveTo(shoulderX + 20, shoulderY + 6, fx + 22, deckY - 56 + bob);
  ctx.quadraticCurveTo(fx, deckY - 44 + bob, fx - 17, deckY - 58 + bob);
  ctx.closePath();
  ctx.fill();
  // Lantern-lit rim on the coat.
  ctx.strokeStyle = "rgba(255,190,110,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 14, shoulderY + 8);
  ctx.quadraticCurveTo(fx + 24, deckY - 84 + bob, fx + 20, deckY - 56 + bob);
  ctx.stroke();

  // Head with a wide harbor hat.
  const headX = shoulderX + 8;
  const headY = shoulderY - 26;
  ctx.fillStyle = mixRgb([214, 164, 128], [120, 92, 84], d);
  ctx.beginPath();
  ctx.arc(headX, headY, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = mixRgb([58, 44, 74], [18, 18, 40], d);
  ctx.beginPath();
  ctx.ellipse(headX, headY - 9, 30, 7.5, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(headX - 2, headY - 16, 17, 11, -0.06, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffb84d";
  ctx.fillRect(headX - 19, headY - 13, 34, 4.5);

  // Arms reaching to the rod grip.
  const gripX = fx + 52 + lean * 40;
  const gripY = deckY - 96 + bob;
  ctx.strokeStyle = coat;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 8, shoulderY + 14);
  ctx.quadraticCurveTo(fx + 38, deckY - 104 + bob, gripX, gripY);
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 20);
  ctx.quadraticCurveTo(fx + 26, deckY - 82 + bob, gripX - 16, gripY + 12);
  ctx.stroke();

  // The rod itself, bending under power or tension.
  const tip = rodTip(state);
  const bendAmt = state.phase === "fight" ? (state.tension || 0) : (state.power || 0);
  ctx.strokeStyle = mixRgb([70, 48, 40], [24, 20, 40], d);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(gripX - 22, gripY + 16);
  ctx.quadraticCurveTo(
    lerp(gripX, tip.x, 0.55),
    lerp(gripY, tip.y, 0.55) - 26 + bendAmt * 34,
    tip.x, tip.y,
  );
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,214,150,0.65)";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(gripX - 22, gripY + 14);
  ctx.quadraticCurveTo(
    lerp(gripX, tip.x, 0.55),
    lerp(gripY, tip.y, 0.55) - 28 + bendAmt * 34,
    tip.x, tip.y,
  );
  ctx.stroke();
  // Reel.
  ctx.fillStyle = "#c8b28a";
  ctx.beginPath();
  ctx.arc(gripX - 8, gripY + 14, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5a4a34";
  ctx.beginPath();
  ctx.arc(gripX - 8, gripY + 14, 3.6, 0, Math.PI * 2);
  ctx.fill();

  return { gripX, gripY, tip };
}

function tensionColor(t) {
  if (t < 0.45) return "rgba(255,247,230,0.92)";
  if (t < 0.65) return "#ffd166";
  if (t < 0.82) return "#ff8a3d";
  return "#ff5a4d";
}

function drawLineAndBobber(ctx, state, time, tip) {
  const bobber = state.bobber;
  const fish = state.fish;
  const fighting = state.phase === "fight" && fish && fish.species;
  const target = fighting
    ? { x: fish.x, y: fish.y - 6 }
    : bobber && bobber.visible
      ? { x: bobber.x, y: bobber.y }
      : null;
  if (!target) return;

  const tension = fighting ? state.tension || 0 : 0.12;
  const sag = lerp(96, 6, clamp(tension, 0, 1));
  const midX = (tip.x + target.x) / 2;
  const midY = (tip.y + target.y) / 2 + sag;
  ctx.strokeStyle = tensionColor(tension);
  ctx.lineWidth = fighting ? 2.6 + tension * 1.6 : 2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  ctx.stroke();
  if (fighting && tension > 0.6) {
    ctx.strokeStyle = `rgba(255,120,70,${(tension - 0.6) * 0.9})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(midX, midY, target.x, target.y);
    ctx.stroke();
  }

  if (!fighting && bobber && bobber.visible) {
    const dip = state.phase === "bite-window" ? 7 : Math.sin(time * 2.6) * 2.4;
    const bx = bobber.x;
    const by = bobber.y + dip;
    // Ripples.
    for (let i = 0; i < 3; i++) {
      const rr = 14 + ((time * 26 + i * 17) % 52);
      ctx.strokeStyle = `rgba(220,240,255,${Math.max(0, 0.5 - rr / 110)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bx, WATER_Y + 8, rr, rr * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Glowing bobber: red top, white belly, lantern halo.
    const halo = ctx.createRadialGradient(bx, by, 2, bx, by, 44);
    halo.addColorStop(0, "rgba(255,214,140,0.65)");
    halo.addColorStop(1, "rgba(255,214,140,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(bx - 46, by - 46, 92, 92);
    ctx.fillStyle = "#f6ecd9";
    ctx.beginPath();
    ctx.arc(bx, by, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff5a4d";
    ctx.beginPath();
    ctx.arc(bx, by, 10, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe3a3";
    ctx.fillRect(bx - 2, by - 22, 4, 13);
    ctx.beginPath();
    ctx.arc(bx, by - 24, 4.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHookedFish(ctx, state, time) {
  const fish = state.fish;
  if (!fish || !fish.species) return;
  if (state.phase !== "fight" && state.phase !== "catch-card") return;
  const d = darkness(state.clockMinutes);
  const length = clamp(52 + Math.sqrt(fish.weightKg || 1) * 30, 64, 252);
  const thrash = state.phase === "fight"
    ? Math.sin(time * 11) * (fish.surging ? 0.34 : 0.16)
    : Math.sin(time * 3) * 0.06;
  const y = fish.y + (state.phase === "fight" ? Math.sin(time * 7.3) * 7 : 0);

  // Splash crown where the fish breaks the surface.
  if (state.phase === "fight") {
    for (let i = 0; i < 22; i++) {
      const a = hash(i * 31 + Math.floor(time * 9)) * Math.PI;
      const dist = 18 + hash(i * 31 + 7 + Math.floor(time * 9)) * (fish.surging ? 96 : 58);
      const sx = fish.x + Math.cos(a) * dist * 1.25;
      const sy = WATER_Y + 4 - Math.sin(a) * dist * 0.72;
      ctx.fillStyle = `rgba(226,244,255,${0.5 + hash(i) * 0.45})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2 + hash(i * 31 + 3) * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 3; i++) {
      const rr = 30 + ((time * 90 + i * 44) % 130);
      ctx.strokeStyle = `rgba(226,244,255,${Math.max(0, 0.55 - rr / 240)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(fish.x, WATER_Y + 10, rr, rr * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawFish(ctx, fish.species, fish.x, y, length, thrash - 0.08, -1, {
    glow: 0.35 + d * 0.85,
    alpha: 1,
  });
}

function drawParticles(ctx, state) {
  if (!state.particles) return;
  for (const p of state.particles) {
    const a = clamp(p.life / (p.maxLife || 1), 0, 1);
    ctx.fillStyle = p.color || `rgba(226,244,255,${a})`;
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r || 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (state.ripples) {
    for (const r of state.ripples) {
      const a = clamp(r.life / (r.maxLife || 1), 0, 1);
      ctx.strokeStyle = `rgba(226,244,255,${a * 0.6})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(r.x, WATER_Y + 9, r.radius, r.radius * 0.25, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

// Harbor moths and fireflies drifting through the lantern light; denser
// and brighter the deeper into the night it gets.
function drawFireflies(ctx, state, time) {
  const d = darkness(state.clockMinutes);
  const count = Math.round(6 + d * 22);
  for (let i = 0; i < count; i++) {
    const orbit = 60 + hash(i * 23 + 1) * 330;
    const speed = 0.14 + hash(i * 23 + 2) * 0.3;
    const fx = 346 + Math.cos(time * speed + i * 2.4) * orbit;
    const fy = 330 + Math.sin(time * speed * 1.7 + i * 1.9) * 74 + hash(i * 23 + 3) * 90;
    if (fy > WATER_Y - 8) continue;
    const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.6 + i * 3.1), 2);
    const glow = ctx.createRadialGradient(fx, fy, 0.5, fx, fy, 13);
    glow.addColorStop(0, `rgba(255,230,150,${0.85 * pulse})`);
    glow.addColorStop(1, "rgba(255,210,110,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 14, fy - 14, 28, 28);
    ctx.fillStyle = `rgba(255,244,200,${pulse})`;
    ctx.beginPath();
    ctx.arc(fx, fy, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawScene(ctx, state, time) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, state, time);
  drawHarbor(ctx, state, time);
  drawWater(ctx, state, time);
  drawAmbientFish(ctx, state, time);
  drawPier(ctx, state, time);
  const { tip } = drawFisher(ctx, state, time);
  drawHookedFish(ctx, state, time);
  drawLineAndBobber(ctx, state, time, tip);
  drawParticles(ctx, state);
  drawFireflies(ctx, state, time);

  // Aim marker while choosing a cast.
  if (state.phase === "aim" || state.phase === "title") {
    const z = ZONES[state.aimZone] || ZONES[0];
    const cx = (z.x0 + z.x1) / 2;
    const pulse = 1 + Math.sin(time * 3.2) * 0.08;
    ctx.strokeStyle = "rgba(255,209,102,0.95)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx, WATER_Y + 66, 54 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(cx, WATER_Y + 40 + Math.sin(time * 3.2) * 5);
    ctx.lineTo(cx - 11, WATER_Y + 22 + Math.sin(time * 3.2) * 5);
    ctx.lineTo(cx + 11, WATER_Y + 22 + Math.sin(time * 3.2) * 5);
    ctx.closePath();
    ctx.fill();
  }

  // Vignette to seat the scene.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, "rgba(4,6,20,0)");
  vig.addColorStop(1, "rgba(4,6,20,0.42)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
