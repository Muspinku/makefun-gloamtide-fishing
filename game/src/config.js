// GLOAMTIDE tuning constants. Pure data — no DOM, safe to import anywhere.

export const VIEW = { width: 1280, height: 800, waterY: 438 };

export const NIGHT = {
  startMinutes: 18 * 60, // 18:00, first cast
  endMinutes: 24 * 60, // midnight, ledger closes
  minutesPerCast: 30,
  castsPerNight: 12,
};

// The four tide zones, nearest to farthest from the pier. `x0`/`x1` are the
// screen columns the zone occupies; `min`/`max` are cast distances in metres.
export const ZONES = [
  {
    id: "shallows",
    name: "Lantern Shallows",
    short: "Shallows",
    min: 0,
    max: 18,
    x0: 318,
    x1: 540,
    hue: 38,
    blurb: "Warm water under the pier lamps.",
  },
  {
    id: "channel",
    name: "Tideglass Channel",
    short: "Channel",
    min: 18,
    max: 38,
    x0: 540,
    x1: 772,
    hue: 174,
    blurb: "The current carries everything past here.",
  },
  {
    id: "deepwater",
    name: "Violet Deepwater",
    short: "Deepwater",
    min: 38,
    max: 58,
    x0: 772,
    x1: 1024,
    hue: 262,
    blurb: "Lantern light barely reaches the bottom.",
  },
  {
    id: "trench",
    name: "Midnight Trench",
    short: "Trench",
    min: 58,
    max: 999,
    x0: 1024,
    x1: 1252,
    hue: 318,
    blurb: "What rises here was never meant to be priced.",
  },
];

export function zoneById(id) {
  return ZONES.find((z) => z.id === id) || ZONES[0];
}

// Which slice of the night a clock reading belongs to.
export function timeOfDay(clockMinutes) {
  if (clockMinutes < 20 * 60) return "dusk";
  if (clockMinutes < 22 * 60) return "night";
  return "midnight";
}

export const TIME_LABELS = {
  dusk: "Dusk",
  night: "Nightfall",
  midnight: "Midnight",
};

// The tide clock: the active zone rotates every two hours, and each new
// day starts the rotation one zone later — so across a few nights every
// zone, the Midnight Trench included, gets its hours of favor.
export function activeZoneIndex(clockMinutes, day = 1) {
  const slot = Math.floor((clockMinutes - NIGHT.startMinutes) / 120);
  const offset = Math.max(0, day - 1);
  return (((slot + offset) % ZONES.length) + ZONES.length) % ZONES.length;
}

export function formatClock(clockMinutes) {
  const m = ((Math.round(clockMinutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(m / 60)).padStart(2, "0");
  const mm = String(m % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

// Screen x for a cast distance, interpolated across zone columns so the
// bobber always lands inside the band its distance belongs to.
export function xForDistance(distance) {
  for (const z of ZONES) {
    if (distance < z.max || z === ZONES[ZONES.length - 1]) {
      const cap = z.id === "trench" ? 92 : z.max;
      const t = Math.min(1, Math.max(0, (distance - z.min) / (cap - z.min)));
      return z.x0 + t * (z.x1 - z.x0);
    }
  }
  return ZONES[ZONES.length - 1].x1;
}

export const RARITY = {
  common: { label: "Common", color: "#b8c7d9", weight: 100, valueMult: 1 },
  uncommon: { label: "Uncommon", color: "#7fe0a8", weight: 52, valueMult: 1.6 },
  rare: { label: "Rare", color: "#5cc8ff", weight: 24, valueMult: 2.6 },
  epic: { label: "Epic", color: "#c792ff", weight: 10, valueMult: 4.5 },
  legendary: { label: "Legendary", color: "#ffd166", weight: 3.5, valueMult: 8 },
};

export const PALETTE = {
  ink: "#0b1026",
  paper: "#f6ecd9",
  lantern: "#ffb84d",
  lanternHot: "#ffe3a3",
  teal: "#2dd4bf",
  danger: "#ff5a4d",
  warning: "#ffb84d",
  safe: "#7fe0a8",
};
