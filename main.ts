// THE WORLD TODAY — news-image-20261127 IMPROVE-2 build (28 Nov 2026)
// Written from scratch: 5x7 bitmap font + indexed PNG encoder + schematic
// world map, all hand-built. Node 22/24 stdlib only, no network, deterministic.
// 35 stories: improve-1 base (commit 376ba664) + 4 swaps / 2 corrections
// from news27-improve2-research-20261128.md.
import { writeFileSync, existsSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { createHash } from "node:crypto";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
// 0 white, 1 ink, 2 red, 3 navy, 4 light blue, 5 light grey, 6 grey,
// 7 sea, 8 land, 9 green, 10 gold, 11 off-white panel
const PALETTE: [number, number, number][] = [
  [255, 255, 255], [17, 20, 24], [185, 28, 28], [20, 54, 93],
  [217, 230, 242], [232, 232, 232], [90, 90, 90], [234, 242, 248],
  [159, 184, 204], [47, 107, 51], [138, 109, 0], [245, 245, 245],
];
const C = { WHITE: 0, INK: 1, RED: 2, NAVY: 3, LBLUE: 4, LGREY: 5, GREY: 6, SEA: 7, LAND: 8, GREEN: 9, GOLD: 10, PANEL: 11 };

const px = new Uint8Array(W * H); // all 0 = white
function setPix(x: number, y: number, c: number): void {
  if (x >= 0 && x < W && y >= 0 && y < H) px[y * W + x] = c;
}
function fillRect(x: number, y: number, w: number, h: number, c: number): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPix(i, j, c);
}
function hline(x: number, y: number, w: number, c: number): void { fillRect(x, y, w, 1, c); }
function vline(x: number, y: number, h: number, c: number): void { fillRect(x, y, 1, h, c); }
function circle(cx: number, cy: number, r: number, c: number): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++)
    if (x * x + y * y <= r * r) setPix(cx + x, cy + y, c);
}
function ring(cx: number, cy: number, r: number, c: number): void {
  for (let a = 0; a < 360; a += 2) {
    const t = (a * Math.PI) / 180;
    setPix(Math.round(cx + r * Math.cos(t)), Math.round(cy + r * Math.sin(t)), c);
  }
}
// Even-odd scanline polygon fill (points already in pixel coords).
function fillPoly(pts: [number, number][], c: number): void {
  let minY = Infinity, maxY = -Infinity;
  for (const [, y] of pts) { if (y < minY) minY = y; if (y > maxY) maxY = y; }
  for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.ceil(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) {
        xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      for (let x = Math.max(0, Math.ceil(xs[k])); x <= Math.min(W - 1, Math.floor(xs[k + 1])); x++) setPix(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- 5x7 font
// Each glyph = 7 rows; each row is a 5-bit number, bit 4 = leftmost column.
const FONT: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0a],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  "0": [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  "1": [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  "2": [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  "3": [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  "4": [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  "5": [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  "6": [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  "7": [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  "8": [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  "9": [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  " ": [0, 0, 0, 0, 0, 0, 0],
  ".": [0, 0, 0, 0, 0, 0x0c, 0x0c],
  ",": [0, 0, 0, 0, 0x0c, 0x04, 0x08],
  ":": [0, 0x0c, 0x0c, 0, 0x0c, 0x0c, 0],
  "-": [0, 0, 0, 0x0e, 0, 0, 0],
  "+": [0, 0x04, 0x04, 0x0e, 0x04, 0x04, 0],
  "%": [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  "$": [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  "/": [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  "(": [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ")": [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  "'": [0x04, 0x04, 0x08, 0, 0, 0, 0],
  "~": [0, 0, 0x09, 0x16, 0, 0, 0],
  "=": [0, 0, 0x1f, 0, 0x1f, 0, 0],
  "!": [0x04, 0x04, 0x04, 0x04, 0x04, 0, 0x04],
  "?": [0x0e, 0x11, 0x01, 0x06, 0x04, 0, 0x04],
  "&": [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
};
const missingChars = new Set<string>();
const textBoxes: { x0: number; y0: number; x1: number; y1: number; t: string }[] = [];

function textWidth(t: string, scale: number): number {
  if (t.length === 0) return 0;
  return t.length * 6 * scale - scale;
}
// align: "l" | "c" — records the drawn box for verifyLayout().
function drawText(t: string, x: number, y: number, scale: number, color: number, align: "l" | "c" = "l"): number {
  const w = textWidth(t, scale);
  const x0 = align === "c" ? Math.round(x - w / 2) : x;
  textBoxes.push({ x0, y0: y, x1: x0 + w, y1: y + 7 * scale, t });
  let cx = x0;
  for (const ch of t) {
    const g = FONT[ch];
    if (!g) { missingChars.add(ch); cx += 6 * scale; continue; }
    for (let r = 0; r < 7; r++) {
      const row = g[r];
      for (let col = 0; col < 5; col++) {
        if (row & (1 << (4 - col))) fillRect(cx + col * scale, y + r * scale, scale, scale, color);
      }
    }
    cx += 6 * scale;
  }
  return w;
}
function wrapText(t: string, maxW: number, scale: number): string[] {
  const words = t.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur === "" ? word : cur + " " + word;
    if (textWidth(next, scale) <= maxW) { cur = next; continue; }
    if (cur !== "") lines.push(cur);
    // Hard-split a single over-long word (should not happen with our copy).
    let w = word;
    while (textWidth(w, scale) > maxW) {
      let k = w.length;
      while (k > 0 && textWidth(w.slice(0, k), scale) > maxW) k--;
      lines.push(w.slice(0, k));
      w = w.slice(k);
    }
    cur = w;
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- PNG encoder
const CRC_TABLE = (() => {
  const tab = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tab[n] = c;
  }
  return tab;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const raw = Buffer.alloc(H * (1 + W));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W)] = 0; // filter: none
    raw.set(px.subarray(y * W, (y + 1) * W), y * (1 + W) + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 3; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const plte = Buffer.alloc(PALETTE.length * 3);
  PALETTE.forEach(([r, g, b], i) => { plte[i * 3] = r; plte[i * 3 + 1] = g; plte[i * 3 + 2] = b; });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("PLTE", plte), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- data
// Headlines follow improve-2 research exactly in meaning; source lines
// carry source + first-report UTC time. Hard headline rules:
// #29 "FORECAST" (DGBAS govt forecast, not a result) · #35 no 136-112
// (137-111 in source line) · #11 "TURNS AROUND" (ship sank 22 Nov)
// #25 final result: Pakistan A 233/5 beat Bangladesh A 232/8 by 5 wickets
// (10:00 UTC = verified match START, scorecard; end time not documented)
// #30 "TO LAUNCH" (not "LAUNCHES") · #4 ~11:00 UTC · #26 01:30 UTC.
type Story = { n: number; h: string; s: string; region: string; field: string; market: boolean };
const STORIES: Story[] = [
  { n: 1, h: "BLACK FRIDAY: SHOPPERS HIT MALLS AS STOCKS SURGE", s: "ZACKS/AP - 18:00 UTC - S+P +1.6% FRI", region: "N AMERICA", field: "Retail", market: false },
  { n: 2, h: "NFL: BEARS, EAGLES, BILLS WIN ON FINAL PLAYS", s: "REUTERS - ~06:00 UTC", region: "N AMERICA", field: "Sport", market: false },
  { n: 3, h: "US TRADE DEFICIT WIDENS TO $149.5BN", s: "REUTERS/CENSUS - 13:30 UTC", region: "N AMERICA", field: "Economy", market: false },
  { n: 4, h: "HACKERS BREACH US AIR FORCE CLOUD ONE", s: "REUTERS - ~11:00 UTC", region: "N AMERICA", field: "Tech", market: false },
  { n: 5, h: "STORMS LEAVE 100,000S WITHOUT POWER IN US", s: "BBC - 10:26 UTC", region: "N AMERICA", field: "Weather", market: false },
  { n: 6, h: "MEXICO WEIGHS LIMITS OF WAGE STRATEGY", s: "REUTERS - ~15:00 UTC", region: "N AMERICA", field: "Politics", market: false },
  { n: 7, h: "EU LEADERS FAIL TO BRIDGE BUDGET SPLITS", s: "BBC - 06:46 UTC", region: "EUROPE", field: "Politics", market: false },
  { n: 8, h: "ZELENSKY: TRUMP CALLING PUTIN FRIEND STRANGE", s: "BBC/REUTERS - 27 NOV", region: "EUROPE", field: "Politics", market: false },
  { n: 9, h: "SPAIN VOX LEADER ABASCAL NEARS POWER", s: "REUTERS - ~08:00 UTC", region: "EUROPE", field: "Politics", market: false },
  { n: 10, h: "MAN UTD TRIGGER FERNANDES EXTENSION TO 2028", s: "BBC - 14:22 UTC", region: "EUROPE", field: "Sport", market: false },
  { n: 11, h: "RUSSIAN FLOTILLA TURNS AROUND AFTER WARSHIP SUNK", s: "REUTERS - ~17:00 UTC - SHIP SUNK 22 NOV", region: "AFRICA", field: "Defence", market: false },
  { n: 12, h: "ERDOGAN COMPLETES MECCA DEFENCE PACT", s: "REUTERS - ~06:00 UTC", region: "M EAST", field: "Defence", market: false },
  { n: 13, h: "DEPARDIEU ORDERED TO STAND TRIAL FOR RAPE", s: "NPR - 11:49 UTC", region: "EUROPE", field: "Courts", market: false },
  { n: 14, h: "ENGLAND OUTCLASS AUSSIES IN T20 SERIES", s: "BBC - 11:45 UTC", region: "EUROPE", field: "Sport", market: false },
  { n: 15, h: "FURY CLEARED TO FIGHT JOSHUA AFTER MEDICALS", s: "BBC - 12:13 UTC", region: "EUROPE", field: "Sport", market: false },
  { n: 16, h: "KATE HEAL DOCUMENTARY: CANCER PILGRIMAGE", s: "REUTERS - 27 NOV - FILM HEAL, SUN 29 NOV", region: "EUROPE", field: "Culture", market: false },
  { n: 17, h: "TRUMP BACKS IRAQ LEADER ON STATE CONTROL", s: "REUTERS - ~12:00 UTC", region: "M EAST", field: "Politics", market: false },
  { n: 18, h: "BRENT NEAR MONTH HIGH AS MIDEAST TENSIONS RISE", s: "REUTERS - ~02:00 UTC", region: "M EAST", field: "Energy", market: true },
  { n: 19, h: "OIL GAINS LIFT UAE STOCKS AMID SUPPLY FEARS", s: "REUTERS - ~13:00 UTC", region: "M EAST", field: "Markets", market: true },
  { n: 20, h: "UGANDA TO WITHDRAW TROOPS FROM DR CONGO", s: "BBC - 10:39 UTC", region: "AFRICA", field: "Politics", market: false },
  { n: 21, h: "STARVATION CULT LEADER GUILTY OVER 123 DEATHS", s: "REUTERS - 27 NOV - MOMBASA", region: "AFRICA", field: "Courts", market: false },
  { n: 22, h: "UN: HUNGER TO WORSEN IN 16 HOTSPOTS", s: "FAO/WFP - 27 NOV", region: "AFRICA", field: "Hunger", market: false },
  { n: 23, h: "FASHION BRANDS SHIFT ORDERS FROM BANGLADESH", s: "REUTERS - ~13:00 UTC", region: "S ASIA", field: "Trade", market: false },
  { n: 24, h: "FAMILIES OF SLAIN FILIPINOS SEEK JUSTICE", s: "REUTERS - 27 NOV - THE HAGUE/MANILA", region: "SE ASIA", field: "Courts", market: false },
  { n: 25, h: "PAKISTAN A BEAT BANGLADESH A BY 5 WICKETS", s: "ESPNCRICINFO - 10:00 UTC - 233/5 V 232/8 - FINAL", region: "S ASIA", field: "Sport", market: false },
  { n: 26, h: "CHINA INDUSTRIAL PROFITS JUMP 20.1%", s: "REUTERS/NBS - 01:30 UTC", region: "E ASIA", field: "Economy", market: false },
  { n: 27, h: "CHINA STOCKS SURGE MOST IN TWO YEARS", s: "REUTERS - 27 NOV - CSI 300 +4.2%", region: "E ASIA", field: "Markets", market: true },
  { n: 28, h: "DIDI SWINGS TO Q3 NET LOSS ON OVERSEAS LOSSES", s: "REUTERS - ~11:00 UTC", region: "E ASIA", field: "Business", market: false },
  { n: 29, h: "TAIWAN FORECASTS FASTEST GROWTH SINCE 1978", s: "REUTERS - 27 NOV - GDP +13.28%", region: "E ASIA", field: "Economy", market: false },
  { n: 30, h: "NASA NG-25 TO LAUNCH PIONEERING SPACE CROPS", s: "NASA - 27 NOV - MISSION TO LAUNCH", region: "N AMERICA", field: "Space", market: false },
  { n: 31, h: "CPTPP OPENS TO INDONESIA, PHILIPPINES, UAE", s: "REUTERS - 09:25 UTC - HANOI", region: "SE ASIA", field: "Trade", market: false },
  { n: 32, h: "SARA DUTERTE: NO RESIGNATION", s: "REUTERS - ~07:00 UTC", region: "SE ASIA", field: "Politics", market: false },
  { n: 33, h: "LULA TO TAP VP ALCKMIN AS SECURITY MINISTER", s: "REUTERS - ~15:00 UTC", region: "S AMERICA", field: "Politics", market: false },
  { n: 34, h: "NZ COALITION FALLS ONE SEAT SHORT IN FINAL COUNT", s: "REUTERS - 01:00 UTC", region: "OCEANIA", field: "Politics", market: false },
  { n: 35, h: "ARGENTINA BUDGET PASSES IN 3:30 AM VOTE", s: "BA HERALD - 06:30 UTC - VOTE 137-111", region: "S AMERICA", field: "Politics", market: false },
];
// 6 stat boxes — S&P 500 close 7,297.49 replaces Brent (research §3).
const STATS = [
  { label: "S+P 500 CLOSE", value: "7,297.49", sub: "+1.6% FRI - BEST WEEK SINCE APR 2025" },
  { label: "US TRADE DEFICIT", value: "$149.5 BN", sub: "+10.7% OCT - IMPORTS $365.3BN RECORD" },
  { label: "BLACK FRIDAY", value: "$9.7 BN", sub: "+12.8% BY 6:30PM ET - TOTAL SEEN $13-13.4BN" },
  { label: "CHINA PROFITS", value: "+20.1%", sub: "OCT - FASTEST IN 5 MONTHS" },
  { label: "NZ COALITION", value: "65/130", sub: "ONE SEAT SHORT" },
  { label: "HUNGER HOTSPOTS", value: "16", sub: "UP FROM 13 - 5 WORST AREAS" },
];
// Timeline (research §4) — full-day coverage 01:00 -> 18:00 UTC.
const TIMELINE: [string, string, string][] = [
  ["01:00", "NZ FINAL", "COUNT"],
  ["01:30", "CHINA PROFITS", "+20.1%"],
  ["06:30", "ARG BUDGET", "PASSED 3:30 AM"],
  ["06:46", "EU BUDGET", "TALKS STALL"],
  ["10:39", "UGANDA TO", "PULL TROOPS"],
  ["13:30", "US TRADE GAP", "$149.5BN"],
  ["14:22", "FERNANDES", "EXTENSION"],
  ["18:00", "WALL ST CLOSE", "S+P +1.6%"],
];
// DATE CHECK — traps deliberately NOT in this edition (research §5/§8).
const DATECHECK = [
  "ALL 35 FIRST REPORTED 27 NOV",
  "NOT IN: KUWAIT - JAZAN - KYIV",
  "GAZA - TRUMP-PUTIN - CHIP CURBS",
  "SPACEX - PCE/GDP 25 NOV",
  "EUROPE CLASHES + ARG SENATE",
  "VOTE - BOTH 26 NOV",
  "FLOTILLA: SHIP SUNK 22 NOV -",
  "TURNAROUND IS 27 NOV NEWS",
  "TAIWAN 13.28% IS A FORECAST",
  "NG-25: TO LAUNCH, NOT LAUNCHED",
  "ARG BUDGET VOTE 03:30 FRI",
  "137-111, NOT 136-112",
];

// ---------------------------------------------------------------- layout
const MARGIN = 14;
const COLX = [14, 349, 684];
const COLW = 325;
const NUMW = 26; // number gutter
const TEXTW = COLW - NUMW; // 299
const STORIES_TOP = 168;
const ROWH = 44;
const MAP = { x: 14, y: 700, w: 620, h: 156 };
const DC = { x: 648, y: 700, w: 362, h: 156 };

// Counts computed from the data, never hand-claimed.
function computeCounts() {
  const regions: Record<string, number> = {};
  for (const s of STORIES) regions[s.region] = (regions[s.region] || 0) + 1;
  const fields = new Set(STORIES.map((s) => s.field));
  const markets = STORIES.filter((s) => s.market).length;
  return { regions, nRegions: Object.keys(regions).length, nFields: fields.size, markets, total: STORIES.length };
}
const COUNTS = computeCounts();
const REGION_ORDER = ["N AMERICA", "EUROPE", "M EAST", "AFRICA", "S ASIA", "E ASIA", "SE ASIA", "S AMERICA", "OCEANIA"];

function drawMasthead(): void {
  drawText("THE WORLD TODAY", 512, 8, 5, C.NAVY, "c");
  drawText("FRIDAY 27 NOVEMBER 2026", 512, 50, 2, C.INK, "c");
  drawText(
    `${COUNTS.total} STORIES - ${COUNTS.nRegions} REGIONS - ${COUNTS.nFields} FIELDS - ${COUNTS.markets} MARKETS`,
    512, 68, 1, C.GREY, "c",
  );
  fillRect(MARGIN, 80, W - 2 * MARGIN, 3, C.RED);
}

function drawStats(): void {
  const bw = 161, gap = 6, y = 88, h = 58;
  STATS.forEach((st, i) => {
    const x = MARGIN + i * (bw + gap);
    fillRect(x, y, bw, h, C.PANEL);
    hline(x, y, bw, C.NAVY);
    drawText(st.label, x + 8, y + 6, 1, C.GREY);
    drawText(st.value, x + 8, y + 17, 2, i === 0 ? C.GREEN : C.NAVY);
    const sub = wrapText(st.sub, bw - 16, 1);
    sub.forEach((ln, k) => drawText(ln, x + 8, y + 36 + k * 10, 1, C.INK));
  });
}

function drawStories(): void {
  const heads = ["STORIES 1-12", "STORIES 13-24", "STORIES 25-35"];
  heads.forEach((t, i) => drawText(t, COLX[i], 152, 1, C.GREY));
  hline(MARGIN, 162, W - 2 * MARGIN, C.LGREY);
  STORIES.forEach((s) => {
    const col = s.n <= 12 ? 0 : s.n <= 24 ? 1 : 2;
    const row = s.n <= 12 ? s.n - 1 : s.n <= 24 ? s.n - 13 : s.n - 25;
    const x = COLX[col];
    const y = STORIES_TOP + row * ROWH;
    drawText(String(s.n), x, y, 2, s.n === 1 ? C.RED : C.NAVY);
    const lines = wrapText(s.h, TEXTW, 2);
    lines.forEach((ln, k) => drawText(ln, x + NUMW, y + k * 15, 2, s.n === 1 ? C.RED : C.INK));
    drawText(s.s, x + NUMW, y + 30, 1, C.GREY);
  });
  // Column separators.
  vline(339, 148, 12 * ROWH + 8, C.LGREY);
  vline(674, 148, 12 * ROWH + 8, C.LGREY);
}

// Schematic world map: continents as lon/lat polygons, equirectangular.
function project(lon: number, lat: number): [number, number] {
  return [
    MAP.x + ((lon + 180) / 360) * MAP.w,
    MAP.y + ((75 - lat) / 130) * MAP.h,
  ];
}
const CONTINENTS: [number, number][][] = [
  [[-168, 66], [-140, 70], [-120, 72], [-95, 80], [-85, 73], [-76, 62], [-65, 60], [-55, 52], [-60, 46], [-70, 42], [-75, 35], [-80, 32], [-85, 29], [-90, 21], [-97, 16], [-105, 20], [-110, 23], [-115, 29], [-125, 40], [-125, 49], [-135, 58], [-155, 58], [-165, 60]],
  [[-58, 64], [-45, 60], [-32, 68], [-22, 70], [-30, 76], [-55, 76]],
  [[-80, 10], [-75, 11], [-62, 10], [-52, 5], [-50, 0], [-44, -3], [-35, -8], [-40, -20], [-48, -28], [-58, -38], [-65, -45], [-70, -52], [-73, -37], [-72, -20], [-78, -5]],
  [[-10, 36], [-9, 43], [-2, 48], [-4, 50], [0, 51], [3, 53], [8, 57], [10, 59], [18, 56], [21, 55], [24, 59], [30, 60], [30, 70], [25, 71], [18, 69], [12, 66], [5, 60], [5, 58], [-2, 57], [-5, 50], [-10, 53]],
  [[-17, 15], [-10, 31], [0, 36], [10, 37], [20, 32], [30, 31], [35, 28], [40, 15], [43, 11], [51, 11], [48, 0], [40, -10], [36, -18], [32, -28], [26, -34], [20, -35], [15, -27], [12, -18], [9, -1], [9, 4], [-8, 4], [-13, 8]],
  [[30, 70], [45, 68], [60, 70], [75, 72], [90, 75], [110, 77], [130, 72], [150, 70], [170, 66], [178, 65], [170, 60], [162, 56], [158, 52], [142, 50], [140, 40], [130, 35], [127, 35], [122, 30], [120, 23], [110, 20], [105, 10], [100, 8], [98, 16], [92, 21], [88, 22], [80, 15], [77, 8], [72, 20], [66, 25], [60, 25], [56, 26], [50, 29], [48, 30], [43, 28], [40, 22], [38, 20], [35, 28], [36, 36], [30, 36], [27, 40], [23, 40], [20, 45], [25, 50], [30, 55]],
  [[113, -22], [114, -30], [115, -35], [124, -33], [130, -32], [137, -35], [140, -38], [147, -39], [150, -37], [153, -32], [153, -27], [150, -22], [146, -19], [142, -15], [142, -11], [136, -12], [132, -11], [126, -14], [122, -17]],
  [[-5, 50], [-3, 53], [-2, 55], [-4, 58], [-6, 56]],
  [[130, 31], [133, 34], [137, 35], [140, 38], [142, 42], [144, 44], [141, 45], [139, 40], [136, 37], [132, 33]],
  [[167, -45], [170, -42], [174, -41], [176, -38], [178, -37], [175, -40], [172, -43]],
];
// Pins: [storyNo, lon, lat, dx, dy] — dx/dy shift a pin off its true spot
// only where two capitals would collide (London vs Brussels, Seoul vs Beijing).
const PINS: [number, number, number, number, number][] = [
  [1, -74, 40.7, 0, 0],      // New York — Black Friday
  [7, 4.35, 50.85, 0, 0],    // Brussels — EU budget
  [10, -0.13, 51.5, -15, -13], // London, shifted — Fernandes
  [12, 32.9, 39.9, 0, 0],    // Ankara — Mecca pact
  [20, 32.58, 0.35, 0, 0],   // Kampala — Uganda
  [23, 90.4, 23.8, 0, 0],    // Dhaka — fashion orders
  [26, 116.4, 39.9, 0, 0],   // Beijing — China profits
  [29, 121.5, 25.0, 0, 0],  // Taipei — Taiwan GDP forecast
  [14, 153, -27.5, 0, 0],    // Brisbane — England T20
  [34, 174.8, -41.3, 0, 0],  // Wellington — NZ count
  [33, -47.9, -15.8, 0, 0],  // Brasilia — Lula/Alckmin
  [35, -58.4, -34.6, 0, 0],  // Buenos Aires — Argentina budget
];
function pinXY(p: [number, number, number, number, number]): [number, number, number] {
  const [n, lon, lat, dx, dy] = p;
  const [x, y] = project(lon, lat);
  return [n, Math.round(x + dx), Math.round(y + dy)];
}
function drawMap(): void {
  fillRect(MAP.x, MAP.y, MAP.w, MAP.h, C.SEA);
  for (const poly of CONTINENTS) fillPoly(poly.map(([lo, la]) => project(lo, la)), C.LAND);
  // Faint graticule.
  for (let lo = -150; lo <= 150; lo += 30) {
    const [x] = project(lo, 0);
    vline(Math.round(x), MAP.y, MAP.h, C.WHITE);
  }
  drawText("WORLD MAP - 12 PINS", MAP.x + 8, MAP.y + 6, 1, C.NAVY);
  hline(MAP.x, MAP.y, MAP.w, C.NAVY);
  vline(MAP.x, MAP.y, MAP.h, C.NAVY);
  hline(MAP.x, MAP.y + MAP.h - 1, MAP.w, C.NAVY);
  vline(MAP.x + MAP.w - 1, MAP.y, MAP.h, C.NAVY);
  for (const p of PINS) {
    const [n, x, y] = pinXY(p);
    circle(x, y, 7, C.RED);
    ring(x, y, 7, C.WHITE);
    const label = String(n);
    drawText(label, x - Math.floor(textWidth(label, 1) / 2), y - 3, 1, C.WHITE);
  }
}

function drawDateCheck(): void {
  fillRect(DC.x, DC.y, DC.w, DC.h, C.PANEL);
  hline(DC.x, DC.y, DC.w, C.NAVY);
  drawText("DATE CHECK", DC.x + 8, DC.y + 8, 2, C.NAVY);
  DATECHECK.forEach((ln, k) => drawText(ln, DC.x + 8, DC.y + 28 + k * 10, 1, C.INK));
}

function drawTimeline(): void {
  const y = 864, h = 48;
  fillRect(MARGIN, y, W - 2 * MARGIN, h, C.LBLUE);
  hline(MARGIN, y, W - 2 * MARGIN, C.NAVY);
  drawText("UTC TIMELINE - FRIDAY 27 NOVEMBER 2026", MARGIN + 8, y + 5, 1, C.NAVY);
  hline(MARGIN, y + 16, W - 2 * MARGIN, C.WHITE);
  const slotW = (W - 2 * MARGIN) / TIMELINE.length;
  TIMELINE.forEach(([t, l1, l2], i) => {
    const cx = MARGIN + slotW * i + slotW / 2;
    if (i > 0) vline(Math.round(MARGIN + slotW * i), y + 18, h - 20, C.WHITE);
    drawText(t, cx, y + 19, 1, C.RED, "c");
    drawText(l1, cx, y + 29, 1, C.INK, "c");
    drawText(l2, cx, y + 39, 1, C.INK, "c");
  });
}

function drawRegionBar(): void {
  const y = 920, h = 50;
  fillRect(MARGIN, y, W - 2 * MARGIN, h, C.PANEL);
  hline(MARGIN, y, W - 2 * MARGIN, C.NAVY);
  const line1 = REGION_ORDER.slice(0, 5).map((r) => `${r} ${COUNTS.regions[r] || 0}`).join(" - ");
  const line2 = REGION_ORDER.slice(5).map((r) => `${r} ${COUNTS.regions[r] || 0}`).join(" - ") + ` = ${COUNTS.total}`;
  drawText(line1, 512, y + 8, 2, C.NAVY, "c");
  drawText(line2, 512, y + 26, 2, C.NAVY, "c");
  drawText(
    `${COUNTS.total} STORIES - ${COUNTS.nRegions} REGIONS - ${COUNTS.nFields} FIELDS - ${COUNTS.markets} MARKETS - ALL FIRST REPORTED FRIDAY 27 NOVEMBER 2026 UTC`,
    512, 978, 1, C.GREY, "c",
  );
  drawText("IMPROVE-2 - SOURCES: REUTERS, BBC, NPR, NASA, ESPNCRICINFO, BA HERALD, FAO/WFP", 512, 990, 1, C.GREY, "c");
}

// ---------------------------------------------------------------- verification
function verifyLayout(): string[] {
  const warn: string[] = [];
  // 1. Numbering 1-35 complete and in order.
  if (STORIES.length !== 35) warn.push(`stories=${STORIES.length}, want 35`);
  STORIES.forEach((s, i) => { if (s.n !== i + 1) warn.push(`story #${s.n} at index ${i}`); });
  // 2. Headlines wrap to <= 2 lines; source lines fit the column.
  for (const s of STORIES) {
    const lines = wrapText(s.h, TEXTW, 2);
    if (lines.length > 2) warn.push(`#${s.n} headline wraps to ${lines.length} lines`);
    if (textWidth(s.s, 1) > TEXTW) warn.push(`#${s.n} source line too wide (${textWidth(s.s, 1)} > ${TEXTW})`);
  }
  // 3. Hard headline rules from research §8.
  const byNo = (n: number) => STORIES.find((s) => s.n === n)!;
  if (!byNo(29).h.includes("FORECAST")) warn.push("#29 must say FORECAST (govt forecast)");
  if (byNo(35).h.includes("136-112") || byNo(35).s.includes("136-112")) warn.push("#35 must not use 136-112");
  if (!byNo(11).h.includes("TURNS AROUND")) warn.push("#11 must say TURNS AROUND");
  if (!byNo(25).h.includes("5 WICKETS")) warn.push("#25 must state 5-wicket final result");
  if (!byNo(30).h.includes("TO LAUNCH")) warn.push("#30 must say TO LAUNCH");
  if (!byNo(4).s.includes("~11:00")) warn.push("#4 must be ~11:00 UTC");
  if (!byNo(26).s.includes("01:30")) warn.push("#26 must be 01:30 UTC");
  // 4. All drawn text inside the canvas; every character in the font.
  for (const b of textBoxes) {
    if (b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H) warn.push(`text out of canvas: "${b.t}"`);
  }
  if (missingChars.size > 0) warn.push(`chars missing from font: ${[...missingChars].join("")}`);
  // 5. Pins: >= 10, inside the map rect, pairwise >= 18 px apart.
  const pts = PINS.map(pinXY);
  if (pts.length < 10) warn.push(`only ${pts.length} pins`);
  for (const [n, x, y] of pts) {
    if (x - 7 < MAP.x || x + 7 > MAP.x + MAP.w || y - 7 < MAP.y || y + 7 > MAP.y + MAP.h)
      warn.push(`pin #${n} outside map rect`);
  }
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
    const d = Math.hypot(pts[i][1] - pts[j][1], pts[i][2] - pts[j][2]);
    if (d < 18) warn.push(`pins #${pts[i][0]} and #${pts[j][0]} collide (${d.toFixed(1)} px)`);
  }
  // 6. Stats fit their boxes; timeline labels fit their slots.
  STATS.forEach((st) => {
    if (textWidth(st.value, 2) > 145) warn.push(`stat value too wide: ${st.value}`);
    if (wrapText(st.sub, 145, 1).length > 2) warn.push(`stat sub too long: ${st.sub}`);
  });
  const slotW = (W - 2 * MARGIN) / TIMELINE.length;
  TIMELINE.forEach(([t, l1, l2]) => {
    for (const s of [t, l1, l2]) if (textWidth(s, 1) > slotW - 6) warn.push(`timeline label too wide: ${s}`);
  });
  // 7. Counts reconcile.
  const sumRegions = Object.values(COUNTS.regions).reduce((a, b) => a + b, 0);
  if (sumRegions !== 35) warn.push(`region counts sum to ${sumRegions}, want 35`);
  if (COUNTS.nRegions !== 9) warn.push(`regions=${COUNTS.nRegions}, want 9`);
  if (COUNTS.nFields !== 15) warn.push(`fields=${COUNTS.nFields}, want 15`);
  if (COUNTS.markets !== 3) warn.push(`markets=${COUNTS.markets}, want 3`);
  return warn;
}

// ---------------------------------------------------------------- render
function render(): void {
  drawMasthead();
  drawStats();
  drawStories();
  drawMap();
  drawDateCheck();
  drawTimeline();
  drawRegionBar();
}

function main(): void {
  render();
  const warnings = verifyLayout();
  const png = encodePNG();
  const out = existsSync("/output") ? "/output/entry.png" : "./entry.png";
  writeFileSync(out, png);
  const sha = createHash("sha256").update(png).digest("hex");
  console.log(`out=${out}`);
  console.log(`png bytes=${png.length} sha256=${sha}`);
  console.log(`stories=${COUNTS.total} regions=${COUNTS.nRegions} fields=${COUNTS.nFields} markets=${COUNTS.markets}`);
  console.log(`region counts: ${REGION_ORDER.map((r) => `${r} ${COUNTS.regions[r] || 0}`).join(" - ")} = ${COUNTS.total}`);
  console.log(`pins=${PINS.length}`);
  console.log(`verifyLayout warnings=${warnings.length}`);
  for (const w of warnings) console.log(`  WARN: ${w}`);
  if (warnings.length > 0) process.exit(1);
}
main();
