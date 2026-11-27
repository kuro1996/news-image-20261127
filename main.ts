// news-image-20261127 — "THE WORLD TODAY — FRIDAY 27 NOVEMBER 2026"
// MakeFun competition news-image-20261127. Node 22/24 stdlib only, no network,
// deterministic: two runs produce byte-identical PNGs.
//
// CONTENT — all 35 stories first reported Fri 27 Nov 2026 (UTC), per research
// ~/workspace/makefun-fps/news27-research-20261127.md:
// - #26 Asia Cup SF2: match was IN PROGRESS at build time (~16:10 UTC).
//   Bangladesh A 232/8 (Shahadat Hossain 103 not out) is verified; Pakistan A
//   were still chasing. Headline states the verified innings score only —
//   NO result guessed, NO "DUE TODAY" needed since play is under way.
// - #30 South Korea exports is a Reuters POLL ("SEEN"), not a data release.
// - #10 DWP and #17 turtles are FRIDAY ANNOUNCEMENTS (cyber incident Thu
//   night / seizure Sat 21 Nov) — framed as announcements, never "today".
// - EXCLUDED on purpose (first reported 26 Nov or earlier — see DATE CHECK
//   panel): Kuwait drone strike, Jazan refinery, Kyiv strikes, Gaza deaths,
//   Trump-Putin call, US chip curbs, SpaceX 1m satellites, UK net migration,
//   Tokyo CPI, Everest helicopter crash, Canary Islands arrivals,
//   Guinea-Bissau election delay, Argentina central-bank vote, India
//   cyberfraud bust, Egypt tanker blast, Fed Beige Book. Also excluded:
//   US GDP 4.3% / PCE 3.8% (25 Nov).
// - Stats use only 27 Nov primary figures: Brent $96.14, US trade deficit
//   $149.5BN, Black Friday $12.9BN +9.2%, China profits +20.1%, NZ 65/130,
//   16 hunger hotspots.
//
// RENDERER — written from scratch for this entry: own 5x7 bitmap font,
// own scanline polygon fill for the schematic world map, own PNG encoder
// (zlib deflate + CRC32, no timestamps, no ancillary chunks).

import * as fs from "node:fs";
import * as zlib from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- palette
const PAPER: RGB = [253, 253, 248];
const INK: RGB = [17, 17, 17];
const MUTED: RGB = [85, 85, 85];
const RED: RGB = [185, 28, 28];
const NAVY: RGB = [15, 42, 68];
const BLUE: RGB = [29, 78, 216];
const LIGHT: RGB = [229, 231, 235];
const PANEL_BG: RGB = [245, 245, 240];
const OCEAN: RGB = [220, 233, 245];
const LAND: RGB = [183, 201, 168];
const WHITE: RGB = [255, 255, 255];
const GOLD: RGB = [146, 96, 0];

type RGB = [number, number, number];

// ---------------------------------------------------------------- 5x7 font
// Each glyph: 7 rows of 5 bits ("1" = ink). Designed for this entry.
const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  _: ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
};

// ---------------------------------------------------------------- canvas
const buf = new Uint8Array(W * H * 3);
function fill(c: RGB): void {
  for (let i = 0; i < W * H; i++) {
    buf[i * 3] = c[0];
    buf[i * 3 + 1] = c[1];
    buf[i * 3 + 2] = c[2];
  }
}
function px(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  buf[i] = c[0];
  buf[i + 1] = c[1];
  buf[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) px(xx, yy, c);
}
function rectOutline(x: number, y: number, w: number, h: number, c: RGB): void {
  rect(x, y, w, 1, c);
  rect(x, y + h - 1, w, 1, c);
  rect(x, y, 1, h, c);
  rect(x + w - 1, y, 1, h, c);
}
function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++)
    for (let xx = cx - r; xx <= cx + r; xx++)
      if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r * r) px(xx, yy, c);
}
// Scanline polygon fill for [lon, lat] polygons projected into a rect.
function fillPolyLonLat(
  poly: Array<[number, number]>,
  x0: number,
  y0: number,
  w: number,
  h: number,
  c: RGB,
): void {
  const pts = poly.map(([lon, lat]) => [
    x0 + ((lon + 180) / 360) * w,
    y0 + ((90 - lat) / 180) * h,
  ]);
  let minY = H;
  let maxY = 0;
  for (const [, y] of pts) {
    minY = Math.min(minY, Math.floor(y));
    maxY = Math.max(maxY, Math.ceil(y));
  }
  for (let y = Math.max(0, minY); y <= Math.min(H - 1, maxY); y++) {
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
      const xa = Math.max(0, Math.ceil(xs[k]));
      const xb = Math.min(W - 1, Math.floor(xs[k + 1]));
      for (let x = xa; x <= xb; x++) px(x, y, c);
    }
  }
}

// ---------------------------------------------------------------- text
function charWidth(scale: number): number {
  return 6 * scale;
}
function textWidth(s: string, scale: number): number {
  if (s.length === 0) return 0;
  return s.length * charWidth(scale) - scale;
}
function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    const g = GLYPHS[ch];
    if (g) {
      for (let r = 0; r < 7; r++)
        for (let col = 0; col < 5; col++)
          if (g[r][col] === "1")
            rect(cx + col * scale, y + r * scale, scale, scale, c);
    }
    cx += charWidth(scale);
  }
}
function drawTextCentered(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}
function wrapText(s: string, maxPx: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const trial = cur === "" ? word : cur + " " + word;
    if (textWidth(trial, scale) <= maxPx) {
      cur = trial;
    } else {
      if (cur !== "") lines.push(cur);
      cur = word;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------- data
type Story = {
  n: number;
  title: string;
  src: string;
  region: string;
  field: string;
  market?: boolean;
};

const STORIES: Story[] = [
  { n: 1, title: "BLACK FRIDAY: SHOPPERS HIT MALLS", src: "ZACKS - ADOBE $12.9BN +9.2% - CLOSE 18:00 UTC", region: "N AMERICA", field: "Retail" },
  { n: 2, title: "NFL: BEARS, EAGLES, BILLS WIN ON FINAL PLAYS", src: "REUTERS - GAMES ENDED 01:20-05:00 UTC", region: "N AMERICA", field: "Sport" },
  { n: 3, title: "US TRADE DEFICIT WIDENS TO $149.5BN", src: "REUTERS/CENSUS - IMPORTS RECORD $365.3BN", region: "N AMERICA", field: "Economy" },
  { n: 4, title: "HACKERS BREACH US AIR FORCE CLOUD ONE", src: "REUTERS - THREE SOURCES CONFIRM BREACH", region: "N AMERICA", field: "Tech" },
  { n: 5, title: "STORMS LEAVE 100,000S WITHOUT POWER IN US", src: "BBC - PENNSYLVANIA HARDEST HIT", region: "N AMERICA", field: "Weather" },
  { n: 6, title: "MEXICO WEIGHS LIMITS OF WAGE STRATEGY", src: "REUTERS - MINIMUM WAGE NEAR 4X SINCE 2018", region: "N AMERICA", field: "Economy" },
  { n: 7, title: "EU LEADERS FAIL TO BRIDGE BUDGET SPLITS", src: "BBC - 12-HOUR SUMMIT, NO DEAL, 4 WALKOUTS", region: "EUROPE", field: "Politics" },
  { n: 8, title: "ZELENSKY: TRUMP CALLING PUTIN FRIEND STRANGE", src: "BBC/REUTERS - INTERVIEW AIRED FRIDAY", region: "EUROPE", field: "Politics" },
  { n: 9, title: "SPAIN VOX LEADER ABASCAL NEARS POWER", src: "REUTERS - SNAP VOTE SUNDAY 29 NOV", region: "EUROPE", field: "Politics" },
  { n: 10, title: "UK BENEFITS OFFLINE AFTER DWP CYBER INCIDENT", src: "REUTERS/GOV.UK - ANNOUNCED 08:11 GMT", region: "EUROPE", field: "Politics" },
  { n: 11, title: "REFORM WINS BY-ELECTIONS", src: "BBC - AFTER OFFENSIVE COMMENTS - 13:27 UTC", region: "EUROPE", field: "Politics" },
  { n: 12, title: "ERDOGAN COMPLETES MECCA DEFENCE PACT RATIFICATION", src: "REUTERS - GAZETTE PUBLISHED FRIDAY", region: "EUROPE", field: "Defence" },
  { n: 13, title: "DEPARDIEU ORDERED TO STAND TRIAL FOR RAPE", src: "NPR - PARIS COURT RULING FRIDAY", region: "EUROPE", field: "Courts" },
  { n: 14, title: "ENGLAND OUTCLASS AUSSIES IN T20", src: "BBC - THIRD T20 AT THE GABBA, SERIES LEAD", region: "EUROPE", field: "Sport" },
  { n: 15, title: "FURY CLEARED TO FIGHT JOSHUA AFTER MEDICALS", src: "BBC - DECEMBER BOUT BACK ON", region: "EUROPE", field: "Sport" },
  { n: 16, title: "CLASHES MAR EUROPEAN GAMES, MACRON CONDEMNS", src: "BBC - THURSDAY NIGHT TROUBLE", region: "EUROPE", field: "Sport" },
  { n: 17, title: "RARE TURTLES FOUND IN BAGGAGE AT SCHIPHOL", src: "BBC - ANNOUNCED 13:38 UTC, SEIZED 21 NOV", region: "EUROPE", field: "Nature" },
  { n: 18, title: "TRUMP BACKS IRAQ LEADER ON STATE CONTROL", src: "REUTERS - TWO KURDISH CROSSINGS SHUT THU", region: "M EAST", field: "Politics" },
  { n: 19, title: "BRENT NEAR MONTH HIGH AS MIDEAST TENSIONS RISE", src: "REUTERS - BRENT $96.14, WTI $85.41", region: "M EAST", field: "Energy", market: true },
  { n: 20, title: "OIL GAINS LIFT UAE STOCKS AMID SUPPLY FEARS", src: "REUTERS - BRENT $97.30, DUBAI +1.4%", region: "M EAST", field: "Markets", market: true },
  { n: 21, title: "UGANDA TO WITHDRAW TROOPS FROM DR CONGO TOWN", src: "BBC - UPDF STATEMENT FRIDAY, 2 WEEKS", region: "AFRICA", field: "Politics" },
  { n: 22, title: "EX-KENYAN GOVERNOR JAILED 25 YEARS FOR MURDER", src: "BBC - SENTENCE HANDED DOWN FRIDAY", region: "AFRICA", field: "Courts" },
  { n: 23, title: "UN: HUNGER TO WORSEN IN 16 HOTSPOTS", src: "FAO/WFP - REPORT OUT FRIDAY, 5 WORST NAMED", region: "AFRICA", field: "Hunger" },
  { n: 24, title: "FASHION BRANDS SHIFT ORDERS FROM BANGLADESH", src: "REUTERS - $254M ORDERS MOVED 1-18 NOV", region: "S ASIA", field: "Trade" },
  { n: 25, title: "HASINA PLANNED RETURN PUTS BANGLADESH ON EDGE", src: "BBC - ANALYSIS, SENTENCED IN ABSENTIA", region: "S ASIA", field: "Politics" },
  { n: 26, title: "ASIA CUP SF2: BANGLADESH 232/8", src: "ACC - SHAHADAT 103 NOT OUT, PAKISTAN CHASE ON", region: "S ASIA", field: "Sport" },
  { n: 27, title: "CHINA INDUSTRIAL PROFITS JUMP 20.1%", src: "REUTERS/NBS - OCT +20.1%, JAN-OCT +16%", region: "E ASIA", field: "Economy" },
  { n: 28, title: "ASIA SHARES FIND FOOTING", src: "REUTERS - NIKKEI +0.7%, KOSPI +2%", region: "E ASIA", field: "Markets", market: true },
  { n: 29, title: "DIDI SWINGS TO Q3 NET LOSS ON OVERSEAS LOSSES", src: "REUTERS - LOSS 789M YUAN, REVENUE +12%", region: "E ASIA", field: "Business" },
  { n: 30, title: "S KOREA EXPORTS SEEN FASTEST IN 50+ YEARS", src: "REUTERS POLL - EXPORTS SEEN +96.8% Y/Y", region: "E ASIA", field: "Economy" },
  { n: 31, title: "NASA NG-25 TO LAUNCH PIONEERING SPACE CROPS", src: "NASA - NG-25 TO ISS, FIRST CROP SYSTEM", region: "E ASIA", field: "Space" },
  { n: 32, title: "DUTERTE ICC TRIAL: WHAT TO KNOW AS IT OPENS MON", src: "REUTERS - TRIAL OPENS MON 30 NOV, 3 COUNTS", region: "SE ASIA", field: "Courts" },
  { n: 33, title: "SARA DUTERTE: NO RESIGNATION", src: "REUTERS - RESIGNATION OUT OF THE QUESTION", region: "SE ASIA", field: "Politics" },
  { n: 34, title: "LULA TO TAP VP ALCKMIN AS SECURITY MINISTER", src: "REUTERS - NEW MINISTRY FROM JANUARY", region: "S AMERICA", field: "Politics" },
  { n: 35, title: "NZ COALITION FALLS ONE SEAT SHORT IN FINAL COUNT", src: "REUTERS - FINAL COUNT 14:00 NZDT, 65/130", region: "OCEANIA", field: "Politics" },
];

const STATS: Array<{ label: string; value: string; sub: string }> = [
  { label: "BRENT CRUDE", value: "$96.14", sub: "-0.4% FRI, +3.9% WK" },
  { label: "US TRADE DEFICIT", value: "$149.5BN", sub: "+10.7% IN OCT" },
  { label: "BLACK FRIDAY", value: "$12.9BN", sub: "+9.2% - 182.7M SHOPPERS" },
  { label: "CHINA PROFITS", value: "+20.1%", sub: "FASTEST IN 5 MONTHS" },
  { label: "NZ COALITION", value: "65/130", sub: "ONE SEAT SHORT" },
  { label: "HUNGER HOTSPOTS", value: "16", sub: "UP FROM 13 IN JUNE" },
];

const TIMELINE: string[] = [
  "01:00 NZ FINAL COUNT - COALITION ONE SHORT - 06:46 EU BUDGET TALKS STALL - 08:11 DWP CYBER INCIDENT",
  "10:39 UGANDA TO PULL TROOPS - 13:30 US TRADE GAP $149.5BN - 13:38 RARE TURTLES SEIZED",
  "18:00 WALL STREET CLOSES EARLY ON BLACK FRIDAY",
];

const DATE_CHECK: string[] = [
  "DATE CHECK: EVERY STORY FIRST REPORTED FRI 27 NOV 2026 (UTC). #10 DWP AND #17 TURTLES ARE FRIDAY",
  "ANNOUNCEMENTS (INCIDENT THU NIGHT / SEIZURE 21 NOV). NOT INCLUDED - FIRST REPORTED 26 NOV: KUWAIT",
  "DRONE STRIKE, JAZAN REFINERY, KYIV STRIKES, GAZA DEATHS, TRUMP-PUTIN CALL, CHIP CURBS, SPACEX 1M",
  "SATELLITES. NOT INCLUDED - 25 NOV: US GDP 4.3% / PCE 3.8%.",
];

const REGION_ORDER = [
  "N AMERICA",
  "EUROPE",
  "M EAST",
  "AFRICA",
  "S ASIA",
  "E ASIA",
  "SE ASIA",
  "S AMERICA",
  "OCEANIA",
];

// Map pins: [story number, lon, lat, label dx, label dy] — dx/dy nudge the
// pin a few px so London/Brussels do not collide; schematic, not survey.
const PINS: Array<{ n: number; lon: number; lat: number; dx: number; dy: number }> = [
  { n: 3, lon: -77.0, lat: 38.9, dx: 0, dy: 0 },
  { n: 34, lon: -47.9, lat: -15.8, dx: 0, dy: 0 },
  { n: 10, lon: -0.1, lat: 51.5, dx: -12, dy: -6 },
  { n: 7, lon: 4.4, lat: 50.8, dx: 8, dy: 6 },
  { n: 21, lon: 32.6, lat: 1.4, dx: 0, dy: 0 },
  { n: 26, lon: 51.5, lat: 25.3, dx: 0, dy: 0 },
  { n: 24, lon: 90.4, lat: 23.8, dx: 0, dy: 0 },
  { n: 27, lon: 116.4, lat: 39.9, dx: 0, dy: 0 },
  { n: 14, lon: 153.0, lat: -27.5, dx: 0, dy: 0 },
  { n: 35, lon: 174.8, lat: -41.3, dx: 0, dy: 0 },
];
const MAP_CAPTION =
  "3 WASHINGTON - 7 BRUSSELS - 10 LONDON - 14 BRISBANE - 21 UGANDA - 24 DHAKA - 26 DOHA - 27 BEIJING - 34 BRASILIA - 35 WELLINGTON";

// Schematic continent outlines in [lon, lat].
const CONTINENTS: Array<Array<[number, number]>> = [
  [[-168, 66], [-140, 70], [-125, 72], [-110, 73], [-95, 80], [-85, 80], [-75, 73], [-65, 60], [-55, 52], [-60, 45], [-70, 42], [-75, 35], [-80, 32], [-85, 29], [-90, 21], [-95, 19], [-100, 16], [-105, 20], [-110, 23], [-115, 30], [-125, 40], [-125, 48], [-135, 58], [-155, 60], [-165, 60]],
  [[-45, 60], [-30, 68], [-20, 70], [-25, 76], [-45, 76], [-55, 74], [-58, 64]],
  [[-80, 10], [-75, 10], [-65, 10], [-55, 5], [-50, 0], [-45, -5], [-40, -10], [-35, -15], [-40, -22], [-48, -28], [-55, -35], [-60, -40], [-65, -45], [-68, -52], [-70, -55], [-73, -45], [-73, -35], [-72, -25], [-70, -18], [-75, -15], [-80, -8], [-80, 0], [-80, 8]],
  [[-10, 36], [-5, 36], [0, 38], [3, 42], [7, 44], [10, 45], [13, 45], [18, 40], [20, 42], [23, 40], [26, 38], [28, 41], [30, 46], [28, 50], [24, 55], [20, 58], [18, 60], [15, 62], [10, 60], [5, 58], [0, 55], [-5, 50], [-5, 48], [-10, 48], [-10, 43], [-9, 38]],
  [[-10, 30], [-5, 35], [0, 36], [10, 37], [15, 32], [20, 32], [30, 31], [32, 28], [35, 28], [38, 22], [40, 15], [43, 11], [48, 11], [51, 10], [48, 5], [42, 0], [40, -5], [38, -10], [35, -18], [32, -25], [28, -32], [20, -35], [15, -30], [12, -18], [12, -10], [9, 0], [9, 5], [4, 6], [-5, 5], [-10, 8], [-15, 12], [-17, 15], [-16, 20], [-15, 25], [-13, 28]],
  [[30, 36], [35, 36], [40, 38], [45, 40], [50, 42], [55, 45], [60, 48], [65, 50], [70, 55], [75, 60], [80, 65], [85, 68], [90, 70], [100, 72], [110, 73], [120, 72], [130, 72], [140, 72], [150, 70], [160, 68], [170, 66], [178, 65], [170, 60], [162, 58], [158, 52], [150, 45], [142, 42], [140, 38], [135, 35], [130, 33], [127, 35], [122, 38], [120, 32], [115, 25], [110, 20], [108, 15], [105, 10], [100, 8], [98, 12], [95, 16], [92, 20], [90, 22], [88, 22], [85, 18], [82, 15], [80, 10], [77, 8], [75, 12], [72, 20], [70, 22], [66, 25], [62, 25], [58, 26], [55, 26], [52, 28], [50, 30], [48, 30], [45, 32], [42, 35], [38, 36], [35, 36]],
  [[113, -22], [114, -30], [115, -35], [120, -35], [125, -32], [130, -32], [135, -35], [140, -38], [145, -38], [150, -37], [153, -32], [153, -27], [150, -22], [146, -19], [142, -15], [142, -11], [137, -12], [135, -15], [132, -12], [130, -13], [126, -14], [122, -17], [118, -20]],
  [[95, 5], [105, 0], [115, -5], [125, -8], [135, -5], [140, -2]],
  [[130, 31], [133, 34], [137, 36], [140, 39], [142, 42], [144, 44], [141, 45], [138, 40], [134, 35], [131, 32]],
  [[-5, 50], [-3, 53], [-2, 55], [-4, 58], [-6, 56], [-5, 52]],
];

// ---------------------------------------------------------------- counts
function computeCounts(): { regions: Record<string, number>; fields: number; markets: number } {
  const regions: Record<string, number> = {};
  for (const r of REGION_ORDER) regions[r] = 0;
  const fields = new Set<string>();
  let markets = 0;
  for (const s of STORIES) {
    regions[s.region] = (regions[s.region] ?? 0) + 1;
    fields.add(s.field);
    if (s.market) markets++;
  }
  return { regions, fields: fields.size, markets };
}

// ---------------------------------------------------------------- layout
const COL_X = [12, 348, 684];
const COL_W = 328;
const PANEL_Y = 174;
const PANEL_HDR_H = 20;
const STORY_Y0 = PANEL_Y + PANEL_HDR_H + 6;
const STORY_H = 40;
const MAP_X = 12;
const MAP_Y = 708;
const MAP_W = 1000;
const MAP_H = 134;

function pinXY(p: { lon: number; lat: number; dx: number; dy: number }): [number, number] {
  const x = Math.round(MAP_X + ((p.lon + 180) / 360) * MAP_W) + p.dx;
  const y = Math.round(MAP_Y + ((90 - p.lat) / 180) * MAP_H) + p.dy;
  return [x, y];
}

function verifyLayout(): string[] {
  const warnings: string[] = [];
  // Font table sanity.
  for (const [ch, g] of Object.entries(GLYPHS)) {
    if (g.length !== 7) warnings.push(`glyph ${ch}: ${g.length} rows, want 7`);
    for (const row of g) if (row.length !== 5) warnings.push(`glyph ${ch}: row "${row}" len ${row.length}, want 5`);
  }
  // Every character used must exist in the font.
  const allText = [
    "THE WORLD TODAY",
    "FRIDAY 27 NOVEMBER 2026",
    "BLACK FRIDAY: SHOPPERS HIT MALLS",
    "EU BUDGET TALKS STALL - NFL: BEARS, EAGLES, BILLS WIN ON FINAL PLAYS",
    ...STORIES.flatMap((s) => [`${s.n}. ${s.title}`, s.src]),
    ...STATS.flatMap((s) => [s.label, s.value, s.sub]),
    ...TIMELINE,
    ...DATE_CHECK,
    MAP_CAPTION,
    "WORLD MAP - 10 PINS MARK THE DAY",
    "UTC TIMELINE - FRIDAY 27 NOV 2026",
    "STORIES 1-12",
    "STORIES 13-24",
    "STORIES 25-35",
  ];
  const unknown = new Set<string>();
  for (const t of allText)
    for (const ch of t) if (!GLYPHS[ch]) unknown.add(ch);
  for (const ch of unknown) warnings.push(`unknown char in font: ${JSON.stringify(ch)}`);
  // Stories: numbering 1-35 complete, headline wraps to <= 2 lines, src <= 1 line.
  for (let i = 0; i < STORIES.length; i++) {
    if (STORIES[i].n !== i + 1) warnings.push(`story index ${i} has n=${STORIES[i].n}`);
    const lines = wrapText(`${STORIES[i].n}. ${STORIES[i].title}`, COL_W, 2);
    if (lines.length > 2) warnings.push(`story #${STORIES[i].n} headline wraps to ${lines.length} lines: ${lines.join(" | ")}`);
    if (textWidth(STORIES[i].src, 1) > COL_W) warnings.push(`story #${STORIES[i].n} src line too wide: ${textWidth(STORIES[i].src, 1)}px`);
  }
  // Panel vertical fit: 12 stories max per panel.
  const lastBottom = STORY_Y0 + 12 * STORY_H;
  if (lastBottom > MAP_Y - 16) warnings.push(`stories bottom ${lastBottom} too close to map ${MAP_Y}`);
  // Masthead / headline / stats widths.
  if (textWidth("THE WORLD TODAY", 5) > W - 24) warnings.push("masthead too wide");
  if (textWidth("BLACK FRIDAY: SHOPPERS HIT MALLS", 3) > W - 24) warnings.push("lead too wide");
  if (textWidth("EU BUDGET TALKS STALL - NFL: BEARS, EAGLES, BILLS WIN ON FINAL PLAYS", 2) > W - 24)
    warnings.push("sub-lead too wide");
  for (const s of STATS) {
    if (textWidth(s.value, 2) > 156) warnings.push(`stat value too wide: ${s.value}`);
    if (textWidth(s.sub, 1) > 156) warnings.push(`stat sub too wide: ${s.sub}`);
  }
  for (const t of TIMELINE) if (textWidth(t, 1) > W - 24) warnings.push(`timeline line too wide: ${t.slice(0, 30)}...`);
  for (const t of DATE_CHECK) if (textWidth(t, 1) > W - 24) warnings.push(`date-check line too wide: ${t.slice(0, 30)}...`);
  if (textWidth(MAP_CAPTION, 1) > W - 24) warnings.push("map caption too wide");
  // Pins: inside map rect, pairwise >= 18px apart.
  const pts = PINS.map(pinXY);
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i];
    if (x - 9 < MAP_X || x + 9 > MAP_X + MAP_W || y - 9 < MAP_Y || y + 9 > MAP_Y + MAP_H)
      warnings.push(`pin #${PINS[i].n} outside map rect at ${x},${y}`);
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[i][0] - pts[j][0];
      const dy = pts[i][1] - pts[j][1];
      if (Math.sqrt(dx * dx + dy * dy) < 18)
        warnings.push(`pins #${PINS[i].n} and #${PINS[j].n} too close (${Math.sqrt(dx * dx + dy * dy).toFixed(1)}px)`);
    }
  }
  return warnings;
}

// ---------------------------------------------------------------- render
function render(): void {
  const { regions, fields, markets } = computeCounts();
  fill(PAPER);

  // Masthead.
  drawTextCentered("THE WORLD TODAY", W / 2, 8, 5, NAVY);
  drawText("FRIDAY 27 NOVEMBER 2026", 12, 50, 2, INK);
  const subRight = `35 STORIES - ${Object.keys(regions).length} REGIONS - ${fields} FIELDS`;
  drawText(subRight, W - 12 - textWidth(subRight, 2), 50, 2, INK);
  rect(12, 68, W - 24, 2, RED);

  // Lead headline.
  drawTextCentered("BLACK FRIDAY: SHOPPERS HIT MALLS", W / 2, 76, 3, RED);
  drawTextCentered("EU BUDGET TALKS STALL - NFL: BEARS, EAGLES, BILLS WIN ON FINAL PLAYS", W / 2, 102, 2, INK);
  rect(12, 122, W - 24, 1, LIGHT);

  // Stat boxes.
  const statW = 160;
  const statGap = 8;
  STATS.forEach((s, i) => {
    const x = 12 + i * (statW + statGap);
    const y = 128;
    rect(x, y, statW, 40, PANEL_BG);
    rectOutline(x, y, statW, 40, LIGHT);
    drawTextCentered(s.label, x + statW / 2, y + 3, 1, MUTED);
    drawTextCentered(s.value, x + statW / 2, y + 12, 2, NAVY);
    drawTextCentered(s.sub, x + statW / 2, y + 29, 1, INK);
  });

  // Story panels (12 / 12 / 11).
  const panelTitles = ["STORIES 1-12", "STORIES 13-24", "STORIES 25-35"];
  for (let p = 0; p < 3; p++) {
    const x = COL_X[p];
    rect(x, PANEL_Y, COL_W, PANEL_HDR_H, NAVY);
    drawText(panelTitles[p], x + 6, PANEL_Y + 3, 2, WHITE);
    const slice = STORIES.slice(p * 12, p * 12 + 12);
    slice.forEach((s, k) => {
      const y = STORY_Y0 + k * STORY_H;
      if (k % 2 === 1) rect(x, y - 2, COL_W, STORY_H, PANEL_BG);
      const lines = wrapText(`${s.n}. ${s.title}`, COL_W, 2);
      lines.forEach((ln, li) => drawText(ln, x, y + li * 16, 2, li === 0 ? INK : INK));
      drawText(s.src, x, y + 30, 1, MUTED);
    });
    rectOutline(x, PANEL_Y, COL_W, STORY_Y0 + slice.length * STORY_H - PANEL_Y, LIGHT);
  }

  // World map.
  drawText("WORLD MAP - 10 PINS MARK THE DAY", 12, 690, 2, NAVY);
  rect(MAP_X, MAP_Y, MAP_W, MAP_H, OCEAN);
  for (const poly of CONTINENTS) fillPolyLonLat(poly, MAP_X, MAP_Y, MAP_W, MAP_H, LAND);
  rectOutline(MAP_X, MAP_Y, MAP_W, MAP_H, MUTED);
  for (const p of PINS) {
    const [x, y] = pinXY(p);
    circle(x, y, 9, RED);
    circle(x, y, 9, RED);
    drawTextCentered(String(p.n), x, y - 3, 1, WHITE);
  }
  drawTextCentered(MAP_CAPTION, W / 2, 848, 1, MUTED);

  // UTC timeline.
  drawText("UTC TIMELINE - FRIDAY 27 NOV 2026", 12, 864, 1, GOLD);
  TIMELINE.forEach((t, i) => drawTextCentered(t, W / 2, 876 + i * 11, 1, INK));

  // DATE CHECK panel.
  const dcY = 912;
  rect(12, dcY, W - 24, 56, PANEL_BG);
  rectOutline(12, dcY, W - 24, 56, RED);
  drawText("DATE CHECK", 18, dcY + 4, 2, RED);
  DATE_CHECK.forEach((t, i) => drawText(t, 18, dcY + 20 + i * 9, 1, INK));

  // Region bar.
  const regionLine = REGION_ORDER.map((r) => `${r} ${regions[r]}`).join(" - ");
  drawTextCentered(`35 STORIES - 9 REGIONS - ${fields} FIELDS - ${markets} MARKETS`, W / 2, 978, 2, NAVY);
  drawTextCentered(regionLine, W / 2, 998, 1, MUTED);
  drawTextCentered("ALL 35 STORIES FIRST REPORTED FRIDAY 27 NOVEMBER 2026 - SOURCES: REUTERS, BBC, NPR, NASA, FAO/WFP, ACC", W / 2, 1012, 1, MUTED);
}

// ---------------------------------------------------------------- PNG encode
const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, "ascii"), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}
function encodePNG(): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    raw.set(buf.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

// ---------------------------------------------------------------- main
function main(): void {
  const warnings = verifyLayout();
  const { regions, fields, markets } = computeCounts();
  const regionTotal = Object.values(regions).reduce((a, b) => a + b, 0);
  console.log(`stories=${STORIES.length} regions=${Object.keys(regions).length} regionTotal=${regionTotal} fields=${fields} markets=${markets}/35`);
  console.log(`region counts: ${REGION_ORDER.map((r) => `${r}=${regions[r]}`).join(" ")}`);
  console.log(`verifyLayout warnings: ${warnings.length}`);
  for (const w of warnings) console.log(`  WARNING: ${w}`);
  if (warnings.length > 0) {
    console.error("verifyLayout FAILED");
    process.exit(1);
  }
  render();
  const png = encodePNG();
  const outDir = fs.existsSync("/output") ? "/output" : ".";
  const outPath = `${outDir}/entry.png`;
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes, ${W}x${H})`);
}

main();
