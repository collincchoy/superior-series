/**
 * Draws the credits' cast: the family and Brent as pixel people, the little
 * helper, and the smooth family portrait in its embossed gold frame.
 * `familyFiles()` returns every file by its path under public/arni/assets/.
 *
 * Pixel people are painted on a small grid, one block at a time, then outlined
 * and written out as runs of <rect>s, so they stay sharp at any whole scale.
 */

type Shade = readonly [at: number, color: string];

// ── Pixels ──────────────────────────────────────────────────────────

const PIXEL = 5;
const PERSON_W = 50;
const PERSON_H = 73;
/** People are drawn in a 32-wide box, set this far into the canvas. */
const PERSON_X = 9;
const OUTLINE = "#1a1420";

class Grid {
  readonly cells: (string | null)[][];
  readonly w: number;
  readonly h: number;
  private readonly ox: number;
  private readonly oy: number;
  /** `mirror` reflects about the middle of a box this wide. */
  private readonly mw: number;

  constructor(w: number, h: number, ox = 0, oy = 0, mw = w) {
    this.w = w;
    this.h = h;
    this.ox = ox;
    this.oy = oy;
    this.mw = mw;
    this.cells = Array.from({ length: h }, () => Array<string | null>(w).fill(null));
  }

  rect(x: number, y: number, w: number, h: number, c: string | null): void {
    for (let j = y + this.oy; j < y + this.oy + h; j++) for (let i = x + this.ox; i < x + this.ox + w; i++) if (this.cells[j] && i >= 0 && i < this.w) this.cells[j][i] = c;
  }

  dots(c: string, ...at: (readonly [number, number])[]): void {
    for (const [x, y] of at) this.rect(x, y, 1, 1, c);
  }

  mirror(x: number, y: number, w: number, h: number, c: string): void {
    this.rect(x, y, w, h, c);
    this.rect(this.mw - x - w, y, w, h, c);
  }

  outline(c: string): void {
    const edge: [number, number][] = [];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (this.cells[y][x]) continue;
        if (this.cells[y][x + 1] || this.cells[y][x - 1] || (this.cells[y + 1] && this.cells[y + 1][x]) || (this.cells[y - 1] && this.cells[y - 1][x])) edge.push([x, y]);
      }
    for (const [x, y] of edge) this.cells[y][x] = c;
  }

  svg(width: number, height: number): string {
    let s = "";
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; ) {
        const c = this.cells[y][x];
        let n = 1;
        while (x + n < this.w && this.cells[y][x + n] === c) n++;
        if (c) s += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${c}"/>`;
        x += n;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${this.w} ${this.h}" shape-rendering="crispEdges">${s}</svg>\n`;
  }
}

interface Pixel {
  legs: number;
  /** Row the hair reaches down to, and its colours from the top (0) to there (1). */
  hairEnd: number;
  hair: readonly Shade[];
  shine: string;
  skin?: string;
  iris?: string;
  top: string;
  topDark: string;
  pants: string;
  pantsDark: string;
  shoe: string;
  shoeDark: string;
  /** A long top over the hips. */
  tunic?: boolean;
  /** The parting is at the side. */
  side?: boolean;
  wide?: boolean;
  braces?: boolean;
  /** Short hair, ears and stubble of this colour. */
  short?: string;
  /** Cropped hair that stands up in tufts (not Brent's choppy fringe). */
  crop?: boolean;
  detail(g: Grid, skin: string): void;
}

interface Pose {
  arms?: "down" | "up" | "claws" | "swipe" | "clasp" | "hug" | "mic" | "sing";
  eyes?: "open" | "happy" | "star";
  look?: number;
  step?: 0 | 1 | 2;
  shy?: boolean;
  fierce?: boolean;
  hat?: boolean;
  earpiece?: boolean;
  openMouth?: boolean;
}

function goatHat(g: Grid): void {
  const w = "#fffaf3";
  g.mirror(2, 2, 5, 3, w);
  g.mirror(3, 3, 3, 1, "#ffb6c8");
  g.rect(6, -6, 20, 14, w);
  g.rect(8, -8, 16, 2, w);
  g.rect(5, 6, 22, 3, w);
  g.rect(5, 8, 22, 1, "#d9cfc6");
  g.mirror(9, -12, 3, 4, "#e8d3ab");
  g.mirror(10, -13, 2, 1, "#cdb487");
  g.rect(13, -9, 6, 2, w);
  g.mirror(10, -3, 3, 4, "#1b1b1b");
  g.dots("#ffffff", [10, -3], [19, -3]);
  g.mirror(8, 2, 2, 1, "#ffabc4");
  g.dots("#6b5d5b", [14, 3], [15, 4], [16, 4], [17, 3]);
  g.rect(5, -7, 2, 4, "#ff5a8a");
  g.rect(9, -7, 2, 4, "#ff5a8a");
  g.rect(7, -6, 2, 2, "#d63f70");
}

function mic(g: Grid, x: number, y: number): void {
  g.rect(x, y, 3, 3, "#b9c0cc");
  g.dots("#7d8594", [x + 1, y], [x, y + 1], [x + 2, y + 2]);
  g.rect(x + 1, y + 3, 1, 5, "#5a6072");
}

function person(o: Pixel, p: Pose = {}): string {
  const H = 47 + o.legs;
  const g = new Grid(PERSON_W, PERSON_H, PERSON_X, PERSON_H - H, 32);
  const skin = o.skin ?? "#f3c79f";
  const shade = "#dca077";
  const brow = o.hair[0][1];
  const at = (y: number) => {
    let c = brow;
    for (const [from, color] of o.hair) if ((y - 2) / (o.hairEnd - 2) >= from) c = color;
    return c;
  };
  const hair = (x: number, y: number, w: number, h: number) => {
    for (let j = y; j < y + h; j++) g.mirror(x, j, w, 1, at(j));
  };
  const arms = p.arms ?? "down";
  if (!o.short) {
    hair(4, 8, 4, o.hairEnd - 8);
    hair(5, o.hairEnd, 2, 1);
  }
  // Legs and shoes (a step lifts one foot).
  const hip = o.tunic ? 38 : 36;
  const sx = o.wide ? 8 : 9;
  ([1, 2] as const).forEach((leg) => {
    const up = p.step === leg ? 3 : 0;
    const x = leg === 1 ? 10 : 17;
    g.rect(x, hip, 5, H - hip - 3 - up, o.pants);
    g.rect(leg === 1 ? 10 : 21, hip, 1, H - hip - 3 - up, o.pantsDark);
    const shoeX = leg === 1 ? sx : 32 - sx - 6;
    g.rect(shoeX, H - 3 - up, 6, 1, o.shoe);
    g.rect(shoeX, H - 2 - up, 6, 1, o.shoeDark);
  });
  if (!o.tunic) g.rect(15, hip, 2, 2, o.pants);
  // The top, and arms that hang behind the detail.
  g.rect(10, 26, 12, hip - 26, o.top);
  g.rect(10, hip - 1, 12, 1, o.topDark);
  if (o.tunic) {
    g.rect(9, 34, 14, 5, o.top);
    g.rect(9, 38, 14, 1, o.topDark);
  }
  const hanging = (x: number, inner: number, outer: number) => {
    g.rect(x, 27, 3, 9, o.top);
    g.rect(outer, 27, 1, 9, o.topDark);
    g.rect(inner, 29, 1, 7, o.topDark);
    g.rect(x, 36, 3, 2, skin);
  };
  if (arms === "down") hanging(22, 22, 24);
  if (arms === "down" || arms === "mic" || arms === "sing") hanging(7, 9, 7);
  g.rect(14, 24, 4, 3, shade);
  o.detail(g, skin);
  // The head.
  if (o.short) g.mirror(6, 14, 1, 5, skin);
  g.rect(7, 6, 18, 17, skin);
  g.rect(8, 23, 16, 1, skin);
  g.rect(10, 24, 12, 1, shade);
  if (o.short) {
    g.rect(7, 19, 18, 4, o.short);
    g.rect(8, 23, 16, 1, o.short);
  }
  g.rect(8, 4, 16, 2, at(4));
  const l = p.look ?? 0;
  if (p.eyes === "happy") {
    g.dots("#1b1a22", [10, 16], [11, 15], [12, 16], [19, 16], [20, 15], [21, 16]);
  } else {
    for (const x of [10 + l, 19 + l]) {
      g.rect(x, 14, 3, 4, "#1b1a22");
      if (p.eyes === "star") g.dots("#ffffff", [x + 1, 14], [x, 15], [x + 1, 15], [x + 2, 15], [x + 1, 16]);
      else g.rect(x, 17, 3, 1, o.iris ?? "#7a4a2c");
    }
    if (p.eyes !== "star") g.dots("#ffffff", [11 + l, 14], [20 + l, 14]);
  }
  if (p.fierce) g.dots(brow, [9, 11], [10, 11], [11, 12], [12, 13], [22, 11], [21, 11], [20, 12], [19, 13]);
  else g.mirror(10, 12, 3, 1, brow);
  if (p.shy) g.mirror(9, 19, 3, 2, "#ee8272");
  else if (!o.short) g.mirror(10, 19, 1, 1, "#ee9d88");
  g.dots(shade, [15, 18], [16, 18]);
  if (p.shy) {
    g.dots("#8a4a34", [14, 21], [15, 22], [16, 22], [17, 21]);
  } else if (p.openMouth) {
    g.rect(13, 19, 6, 4, "#5a2420");
    g.rect(14, 19, 4, 1, "#ffffff");
    g.rect(14, 22, 4, 1, "#d9626a");
  } else {
    g.rect(13, 20, 6, 1, "#ffffff");
    g.rect(14, 21, 4, 1, "#ffffff");
    g.dots("#8a4a34", [12, 19], [19, 19], [13, 21], [18, 21], [14, 22], [15, 22], [16, 22], [17, 22]);
    if (o.braces) g.dots("#7e96b4", [13, 20], [15, 20], [17, 20], [14, 21], [16, 21]);
  }
  // Hair over the face.
  if (o.crop) {
    // Short sides, and a short even top standing up in little tufts.
    const dark = at(20);
    g.mirror(6, 5, 1, 7, dark);
    g.mirror(7, 3, 1, 7, dark);
    g.rect(8, 2, 16, 4, at(2));
    g.dots(skin, [11, 5], [15, 5], [16, 5], [20, 5]);
    g.rect(9, 1, 14, 1, at(2));
    for (const x of [9, 13, 17, 21]) g.rect(x, 0, 2, 1, at(2));
    g.dots(dark, [11, 2], [14, 2], [17, 2], [20, 2], [12, 4], [18, 4]);
  } else if (o.short) {
    hair(7, 2, 9, 4);
    hair(6, 4, 2, 8);
    for (const [x, w] of [[9, 4], [15, 3], [20, 3]]) g.rect(x, 6, w, 1, at(6));
    g.rect(9, 1, 13, 1, at(4));
  } else {
    hair(7, 3, 9, 3);
    hair(9, 2, 7, 1);
    hair(5, 5, 3, 4);
    hair(6, 6, 3, 5);
    hair(6, 9, 2, 10);
    hair(5, 20, 3, o.hairEnd - 22);
    if (o.side) {
      g.rect(9, 6, 9, 2, at(6));
      g.rect(9, 8, 6, 1, at(8));
      g.rect(9, 9, 3, 2, at(9));
    } else {
      hair(9, 6, 4, 1);
      hair(9, 7, 2, 2);
    }
  }
  g.dots(o.shine, [10, 4], [11, 4], [12, 3], [20, 3], [21, 4], [22, 4]);
  if (p.earpiece) {
    g.rect(5, 15, 2, 3, "#262b3a");
    g.dots("#6fd3e0", [5, 16]);
  }
  // Arms in front.
  if (arms === "up") {
    g.mirror(6, 27, 4, 3, o.top);
    g.mirror(3, 25, 4, 3, o.top);
    g.mirror(1, 21, 3, 5, o.top);
    g.mirror(1, 18, 3, 3, skin);
  }
  if (arms === "claws" || arms === "swipe") {
    const low = arms === "swipe" ? 5 : 0;
    g.mirror(4, 29, 6, 3, o.top);
    g.mirror(0, 27 + low, 4, 5, o.top);
    g.mirror(0, 24 + low, 4, 3, skin);
    for (const x of [-1, 1, 3]) g.mirror(x, (x === 1 ? 12 : 14) + low, 1, 24 - (x === 1 ? 12 : 14), "#fff6e0");
    g.mirror(0, 14 + low, 1, 10, "#4a3418");
    g.mirror(2, 14 + low, 1, 10, "#4a3418");
  }
  if (arms === "clasp" || arms === "hug") {
    g.mirror(7, 27, 3, 6, o.top);
    g.mirror(7, 31, 6, 3, o.top);
    g.mirror(7, 34, 6, 1, o.topDark);
    if (arms === "clasp") {
      g.rect(13, 27, 6, 5, skin);
      g.rect(15, 27, 1, 5, shade);
    } else g.mirror(13, 31, 2, 3, skin);
  }
  if (arms === "mic") {
    g.rect(22, 27, 3, 6, o.top);
    g.rect(24, 30, 4, 3, o.top);
    mic(g, 27, 23);
    g.rect(27, 27, 3, 3, skin);
  }
  if (arms === "sing") {
    g.rect(22, 27, 4, 4, o.top);
    g.rect(24, 24, 3, 4, o.top);
    mic(g, 20, 20);
    g.rect(21, 23, 4, 3, skin);
  }
  if (p.hat) goatHat(g);
  g.outline(OUTLINE);
  return g.svg(PERSON_W * PIXEL, PERSON_H * PIXEL);
}

const MADI: Pixel = {
  legs: 5,
  hairEnd: 39,
  hair: [[0, "#4b3022"], [0.5, "#5d3d2a"], [0.7, "#96653f"], [0.85, "#c99559"]],
  shine: "#7d5338",
  top: "#2f323f",
  topDark: "#20222c",
  pants: "#a9c6dd",
  pantsDark: "#83a6c3",
  shoe: "#fbfbf6",
  shoeDark: "#c3c8d2",
  detail(g, skin) {
    g.rect(13, 26, 6, 1, skin);
    g.rect(14, 27, 4, 1, skin);
    g.rect(15, 28, 2, 1, skin);
    g.dots("#e8bd55", [14, 27], [17, 27]);
    g.dots("#efe9dc", [15, 30], [15, 32], [15, 34]);
  },
};
const MAKAYLA: Pixel = {
  legs: 0,
  tunic: true,
  side: true,
  braces: true,
  hairEnd: 37,
  hair: [[0, "#3a261d"], [0.4, "#50321f"], [0.6, "#b06a2c"], [0.78, "#eda548"]],
  shine: "#6f472f",
  top: "#f3cfd0",
  topDark: "#dba9ae",
  pants: "#2b2d39",
  pantsDark: "#1d1f28",
  shoe: "#eeb6bd",
  shoeDark: "#b9a3aa",
  detail(g) {
    g.rect(13, 26, 6, 1, "#dba9ae");
    g.dots("#d3a545", [15, 29], [16, 29], [14, 30], [15, 30], [16, 30], [17, 30], [15, 31], [16, 31], [14, 32], [17, 32]);
  },
};
const ELLA: Pixel = {
  legs: 6,
  wide: true,
  hairEnd: 34,
  hair: [[0, "#2a211f"], [0.55, "#3a2c28"], [0.7, "#6fae93"], [0.84, "#a9e6cd"]],
  shine: "#5d4a44",
  top: "#f1e6cf",
  topDark: "#d3c4a4",
  pants: "#46648a",
  pantsDark: "#334c6d",
  shoe: "#fbfbf6",
  shoeDark: "#c3c8d2",
  detail(g) {
    g.rect(13, 26, 6, 1, "#d3c4a4");
    for (const x of [11, 14, 17, 20]) for (let y = 28; y < 35; y += 2) g.dots("#dccdb0", [x, y]);
  },
};
const MOM: Pixel = {
  legs: 6,
  side: true,
  skin: "#ecbb8c",
  hairEnd: 29,
  hair: [[0, "#1f1a1e"], [0.6, "#2c252a"]],
  shine: "#5a4d57",
  top: "#c9252d",
  topDark: "#97181f",
  pants: "#2b2f3d",
  pantsDark: "#1f222d",
  shoe: "#8a5a3c",
  shoeDark: "#64402a",
  detail(g, skin) {
    g.rect(13, 26, 6, 1, skin);
    g.rect(14, 27, 4, 1, skin);
    g.rect(15, 28, 2, 1, skin);
    g.dots("#6d1218", [11, 28], [13, 31], [11, 33], [19, 29], [17, 32], [20, 33]);
    g.dots("#e8b08a", [12, 28], [20, 29], [18, 32]);
  },
};
const DAD: Pixel = {
  legs: 10,
  short: "#dda27c",
  crop: true,
  skin: "#f5c4a2",
  iris: "#5b9bc9",
  hairEnd: 14,
  hair: [[0, "#8d5f3c"], [0.6, "#7a4f30"]],
  shine: "#b98558",
  top: "#3a4468",
  topDark: "#2a3250",
  pants: "#20263a",
  pantsDark: "#171b2b",
  shoe: "#8b6a4a",
  shoeDark: "#65492f",
  detail(g) {
    g.rect(12, 26, 8, 2, "#2a3250");
    g.dots("#dfe3ee", [14, 28], [14, 29], [14, 30], [17, 28], [17, 29], [17, 30]);
    g.mirror(12, 33, 1, 3, "#2a3250");
  },
};
/** Brent, as he looks in the game (rocker/idle.svg): choppy ginger hair, beard, denim jacket, earpiece and mic. */
const BRENT: Pixel = {
  legs: 7,
  short: "#c9824a",
  skin: "#f7cba8",
  iris: "#4f9fd6",
  hairEnd: 14,
  hair: [[0, "#a06a3b"], [0.5, "#8a5730"]],
  shine: "#d09a62",
  top: "#454d66",
  topDark: "#2d3346",
  pants: "#2c3142",
  pantsDark: "#1f2330",
  shoe: "#fbfbf6",
  shoeDark: "#d8343f",
  detail(g) {
    g.rect(13, 26, 6, 10, "#1d212d");
    g.rect(15, 27, 1, 9, "#d8343f");
    g.rect(16, 27, 1, 9, "#ffffff");
    g.rect(17, 27, 1, 9, "#3568c9");
    g.mirror(12, 27, 1, 9, "#5a6380");
    g.dots("#f2b632", [20, 32], [21, 32]);
    g.dots("#9bc53d", [8, 30], [8, 31]);
  },
};

type HelperPose = { step?: 1 | 2; arms: "down" | "up" | "brush"; bob?: number };

/** The little helper: a small orange fellow with a square head, four legs and a lot of energy. */
function helper(p: HelperPose): string {
  const g = new Grid(32, 30, 2, 3);
  const body = "#d97757";
  const b = p.bob ?? 0;
  g.rect(5, 8 + b, 17, 11, body);
  [6, 9, 16, 19].forEach((x, i) => {
    const up = p.step && i % 2 === p.step - 1 ? 2 : 0;
    g.rect(x, 19, 2, 7 - up, body);
  });
  if (p.arms === "down") g.rect(2, 13 + b, 3, 3, body);
  if (p.arms === "down") g.rect(22, 13 + b, 3, 3, body);
  if (p.arms === "up") {
    for (const x of [2, 22]) g.rect(x, 11 + b, 3, 3, body);
    g.rect(1, 3 + b, 2, 10, body);
    g.rect(24, 3 + b, 2, 10, body);
  }
  g.rect(8, 11 + b, 2, 3, OUTLINE);
  g.rect(17, 11 + b, 2, 3, OUTLINE);
  if (p.arms === "brush") {
    const y = p.step === 2 ? 3 : 0;
    g.rect(2, 13, 3, 3, body);
    g.rect(22, 12, 3, 3, body);
    g.rect(24, 8 + y, 2, 6 - y, body);
    g.rect(25, 3 + y, 1, 5, "#b98348");
    g.rect(24, y, 3, 3, "#ffd36a");
  }
  g.outline("#4d2015");
  return g.svg(160, 150);
}

function star(): string {
  const g = new Grid(9, 9);
  g.rect(4, 0, 1, 9, "#ffe27a");
  g.rect(0, 4, 9, 1, "#ffe27a");
  g.rect(3, 3, 3, 3, "#fff6c8");
  return g.svg(45, 45);
}

function note(): string {
  const g = new Grid(9, 9);
  g.rect(3, 0, 1, 7, "#9fd8ff");
  g.rect(7, 0, 1, 6, "#9fd8ff");
  g.rect(3, 0, 5, 2, "#9fd8ff");
  g.rect(1, 6, 3, 2, "#9fd8ff");
  g.rect(5, 5, 3, 2, "#9fd8ff");
  return g.svg(45, 45);
}

function rug(): string {
  const g = new Grid(140, 36);
  const oval = (rx: number, ry: number, c: string) => {
    for (let y = 0; y < 36; y++) for (let x = 0; x < 140; x++) if (((x - 69.5) / rx) ** 2 + ((y - 17.5) / ry) ** 2 <= 1) g.cells[y][x] = c;
  };
  oval(70, 18, "#22333a");
  oval(66, 16, "#c9b25e");
  oval(63, 14.5, "#2f5660");
  oval(44, 9.5, "#c9b25e");
  oval(41, 8, "#3f6f6a");
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    g.rect(Math.round(69 + Math.cos(a) * 53), Math.round(17 + Math.sin(a) * 12), 2, 1, "#e0a85a");
  }
  return g.svg(700, 180);
}

// ── The smooth portrait ─────────────────────────────────────────────

const INK = "#14161f";
const SKIN_LINE = "#6b3a24";

interface Smooth {
  id: string;
  k: number;
  legs: number;
  hairLen: number;
  /** Where the back hair's outer edge ends (long hair only). */
  back?: number;
  wide: number;
  hair: readonly Shade[];
  line: string;
  brow: string;
  skin?: readonly [string, string];
  top: string;
  pants: string;
  shoe: string;
  neckY: number;
  tunic?: boolean;
  braces?: boolean;
  dad?: boolean;
  /** How much broader than the others his body is. */
  broad?: number;
  /** Arms: both hugging (the usual), only the one on our right, hanging down, or none (photo() draws the rest). */
  arms?: "hug" | "one" | "none";
  detail: string;
  fringe: readonly string[];
  shine: string;
  shineColor: string;
}

/** Dad's hair: short and even, standing up in little tufts, over an uneven hairline. */
function shortHair(line: string): string {
  const n1 = (n: number) => Math.round(n * 10) / 10;
  /** Each tuft's tip, and which way it leans. */
  const tips = [[38, 15, -1], [47, 10.5, -1], [56, 8, 0], [65, 7, 0], [75, 7, 0], [84, 8, 0], [93, 10.5, 1], [102, 15, 1]] as const;
  const top = tips
    .map(([x, y, lean], k) => {
      const next = tips[k + 1];
      const dip = next ? `${n1((x + next[0]) / 2 + 0.8)} ${n1((y + next[1]) / 2 + 4)}` : "107 23";
      return `Q${n1(x - 3.5 + lean * 0.4)} ${n1(y + 2)} ${n1(x + lean)} ${y} Q${n1(x + 2.5 + lean)} ${n1(y + 1.5)} ${dip}`;
    })
    .join(" ");
  // Up one side of the head, along the tufts, down the other, and back along the hairline.
  const outer = `26.8 57 Q24.5 34 33 23 ${top} Q115.5 34 113.2 57`;
  const inner = "107.5 57 Q107 45 103 38 Q100 32 94 30 Q90 32.5 85 29.5 Q80 32 75 29 Q70 31.5 65 29 Q60 32 55 29.5 Q50 32.5 46 30 Q40 32 37 38 Q33 45 32.5 57";
  const strands = tips.slice(1, -1).map(([x, y, lean]) => `M${n1(x - lean * 0.4)} 25 Q${x} ${n1((31 + y) / 2)} ${n1(x + lean)} ${y + 6}`).join(" ");
  return [
    `<defs><linearGradient id="dadcrop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a6a42"/><stop offset="0.45" stop-color="#8a5c38"/><stop offset="1" stop-color="#a97a55"/></linearGradient></defs>`,
    `<path d="M${outer} L${inner} Z" fill="url(#dadcrop)"/><path d="M${inner}" fill="none" stroke="#6b4428" stroke-width="1.6"/><path d="M${outer}" fill="none" stroke="${line}" stroke-width="3"/>`,
    `<path d="${strands}" fill="none" stroke="#bb8a5c" stroke-width="2.2"/><path d="M30 50 L31 44 M31.5 40 L33.5 34 M110 50 L109 44 M108.5 40 L106.5 34" stroke="#7a5030" stroke-width="1.6"/>`,
  ].join("");
}

function smooth(o: Smooth): string {
  const foot = 178 + o.legs;
  const hg = `url(#${o.id}h)`;
  const hip = o.tunic ? 150 : 142;
  const [s1, s2] = o.skin ?? ["#fad7b4", "#ecb68d"];
  const arm = (flip: boolean) =>
    `<g${flip ? ` transform="translate(140 0) scale(-1 1)"` : ""}><path d="M97 112 Q116 124 96 132" fill="none" stroke="${INK}" stroke-width="19"/><path d="M97 112 Q116 124 96 132" fill="none" stroke="${o.top}" stroke-width="13.5"/><circle cx="88" cy="133" r="7.5" fill="#f2c29b" stroke="${SKIN_LINE}" stroke-width="2.5"/></g>`;
  const eye = (x: number) => `<path d="M${x - 7} 64 Q${x} 53 ${x + 7} 64" fill="none" stroke="#17181f" stroke-width="3.6"/>`;
  const back = o.back
    ? `<path d="M24 50 Q20 90 ${o.back} ${o.hairLen - 6} Q34 ${o.hairLen + 3} 44 ${o.hairLen - 4} L70 ${o.hairLen - 14} L96 ${o.hairLen - 4} Q106 ${o.hairLen + 3} ${140 - o.back} ${o.hairLen - 6} Q120 90 116 50 Z" fill="${hg}" stroke="${o.line}" stroke-width="3"/>`
    : "";
  const ears = o.dad ? [26, 114].map((x) => `<ellipse cx="${x}" cy="64" rx="7" ry="9" fill="#f2c29b" stroke="${SKIN_LINE}" stroke-width="3"/>`).join("") : "";
  const crop = o.dad ? shortHair(o.line) : "";
  // Dad's face is a little longer, with a squarer jaw.
  const skull = o.dad ? "M28 52 Q27 17 70 17 Q113 17 112 52 V66 Q112 83 99 92 Q87 100 70 100 Q53 100 41 92 Q28 83 28 66 Z" : "M26 54 Q26 18 70 18 Q114 18 114 54 V60 Q114 96 70 96 Q26 96 26 60 Z";
  const stubble = o.dad ? `<path d="M29.5 66 Q34 76 46 75 Q58 71 70 72.5 Q82 71 94 75 Q106 76 110.5 66 Q111 82.5 98.5 90.8 Q86 98.5 70 98.5 Q54 98.5 41.5 90.8 Q29 82.5 29.5 66 Z" fill="#c4805a" opacity="0.5"/>` : "";
  const braces = o.braces
    ? `<path d="M60 83.5 Q70 86 80 83.5" fill="none" stroke="#8fa3ba" stroke-width="1.3"/><g fill="#7e96b4"><rect x="62" y="82.5" width="2.6" height="2.6"/><rect x="66.5" y="83.3" width="2.6" height="2.6"/><rect x="71" y="83.3" width="2.6" height="2.6"/><rect x="75.5" y="82.5" width="2.6" height="2.6"/></g>`
    : "";
  return [
    `<defs><linearGradient id="${o.id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s1}"/><stop offset="1" stop-color="${s2}"/></linearGradient>`,
    `<linearGradient id="${o.id}h" gradientUnits="userSpaceOnUse" x1="0" y1="8" x2="0" y2="${o.hairLen}">${o.hair.map(([q, c]) => `<stop offset="${q}" stop-color="${c}"/>`).join("")}</linearGradient></defs>`,
    `<g stroke-linejoin="round" stroke-linecap="round">${back}`,
    o.broad ? `<g transform="translate(70 0) scale(${o.broad} 1) translate(-70 0)">` : "",
    `<path d="M${48 - o.wide} ${foot - 6} L48 134 H92 L${92 + o.wide} ${foot - 6} H74 L70 152 L66 ${foot - 6} Z" fill="${o.pants}" stroke="${INK}" stroke-width="3"/>`,
    `<path d="M${43 - o.wide} ${foot} q-2 -11 10 -11 h7 q8 2 8 11 Z M${97 + o.wide} ${foot} q2 -11 -10 -11 h-7 q-8 2 -8 11 Z" fill="${o.shoe}" stroke="${INK}" stroke-width="3"/>`,
    o.arms === "one" ? `<path d="M96 111 Q109 120 109 136" fill="none" stroke="${INK}" stroke-width="19"/><path d="M96 111 Q109 120 109 136" fill="none" stroke="${o.top}" stroke-width="13.5"/><circle cx="109" cy="146" r="7.5" fill="#f2c29b" stroke="${SKIN_LINE}" stroke-width="2.5"/>` : "",
    `<path d="M58 88 H82 V106 H58 Z" fill="#e3aa80" stroke="${SKIN_LINE}" stroke-width="2.5"/>`,
    `<path d="M52 100 Q42 102 41 114 L${o.tunic ? 39 : 44} ${hip} Q70 ${hip + 6} ${o.tunic ? 101 : 96} ${hip} L99 114 Q98 102 88 100 Q70 ${o.neckY} 52 100 Z" fill="${o.top}" stroke="${INK}" stroke-width="3"/>${o.detail}${o.broad ? "</g>" : ""}${ears}`,
    `<path d="${skull}" fill="url(#${o.id}s)" stroke="${SKIN_LINE}" stroke-width="3"/>${stubble}${crop}`,
    `<g fill="#f07f70" opacity="0.5"><ellipse cx="39" cy="76" rx="6.5" ry="4"/><ellipse cx="101" cy="76" rx="6.5" ry="4"/></g>${eye(53)}${eye(87)}`,
    `<path d="M46 48 Q53 44 60 47 M80 47 Q87 44 94 48" fill="none" stroke="${o.brow}" stroke-width="3"/><path d="M68 70 q3 2 5 0" fill="none" stroke="#b9734c" stroke-width="2.2"/>`,
    `<path d="M57 78 Q70 82 83 78 Q81 90 70 90 Q59 90 57 78 Z" fill="#fff" stroke="${SKIN_LINE}" stroke-width="2.4"/>${braces}`,
    o.fringe.map((d) => `<path d="${d}" fill="${hg}" stroke="${o.line}" stroke-width="3"/>`).join(""),
    `${o.shine && `<path d="${o.shine}" fill="none" stroke="${o.shineColor}" stroke-width="2.6"/>`}${o.arms ? "" : arm(true) + arm(false)}</g>`,
  ].join("\n");
}

const S_MADI: Smooth = {
  id: "madi", k: 1, legs: 10, hairLen: 152, back: 22, wide: 3,
  hair: [[0, "#4b3022"], [0.5, "#5d3d2a"], [0.78, "#96653f"], [1, "#c99559"]], line: "#2c1a12", brow: "#432a1d", top: "#2a2d38", pants: "#a9c6dd", shoe: "#fbfbf6", neckY: 122,
  detail: `<path d="M57 101 L70 119 L83 101" fill="#f2c29b" stroke="${INK}" stroke-width="2.5"/><path d="M60 103 Q70 114 80 103" fill="none" stroke="#e8bd55" stroke-width="1.5"/><path d="M70 119 V143" stroke="#0c0d13" stroke-width="2"/><g fill="#efe9dc"><circle cx="70" cy="123" r="1.9"/><circle cx="70" cy="130" r="1.9"/><circle cx="70" cy="137" r="1.9"/></g>`,
  fringe: ["M70 14 Q38 12 25 38 Q19 60 25 90 Q27 118 32 142 Q41 146 45 138 Q42 110 37 82 Q36 54 72 25 Z", "M70 14 Q102 12 115 38 Q121 60 115 90 Q113 118 108 142 Q99 146 95 138 Q98 110 103 82 Q104 54 68 25 Z"],
  shine: "M38 38 Q46 25 58 21 M102 38 Q94 25 82 21", shineColor: "#86593b",
};
const S_MAKAYLA: Smooth = {
  id: "mak", k: 0.9, legs: 0, tunic: true, hairLen: 148, back: 22, wide: 0, braces: true,
  hair: [[0, "#3a261d"], [0.48, "#50321f"], [0.68, "#b06a2c"], [1, "#eda548"]], line: "#2c1a12", brow: "#38241a", top: "#f3cfd0", pants: "#23252f", shoe: "#eeb6bd", neckY: 108,
  detail: `<path d="M55 101 Q70 111 85 101" fill="none" stroke="#dca6ab" stroke-width="3"/><path d="M70 115 l2.7 5.6 6.1 0.8 -4.5 4.2 1.2 6.1 -5.5 -3 -5.5 3 1.2 -6.1 -4.5 -4.2 6.1 -0.8 Z" fill="#dcb45c" stroke="#a9812f" stroke-width="1.5"/>`,
  fringe: ["M84 15 Q40 8 25 38 Q19 60 25 90 Q27 116 33 138 Q42 142 45 133 Q41 108 37 80 Q37 58 47 46 Q64 36 84 26 Z", "M80 14 Q106 14 115 40 Q121 60 115 90 Q113 116 107 138 Q98 142 95 133 Q99 108 103 80 Q104 48 80 26 Z"],
  shine: "M38 40 Q50 24 70 21 M103 40 Q100 28 92 23", shineColor: "#7a4e33",
};
const S_ELLA: Smooth = {
  id: "ella", k: 1.04, legs: 10, arms: "one", hairLen: 138, back: 25, wide: 6,
  hair: [[0, "#2a211f"], [0.52, "#3a2c28"], [0.68, "#7fbfa3"], [0.85, "#a9e6cd"]], line: "#17110f", brow: "#271d1a", top: "#f1e6cf", pants: "#46648a", shoe: "#fbfbf6", neckY: 106,
  detail: `<path d="M55 100 Q70 109 85 100" fill="none" stroke="#d9caab" stroke-width="5"/><path d="M53 114 V140 M61 112 V143 M70 121 V144 M79 112 V143 M87 114 V140" stroke="#dccdb0" stroke-width="2" stroke-dasharray="3 2.5"/>`,
  fringe: ["M74 14 Q38 10 25 40 Q20 60 26 90 Q28 108 36 128 Q44 128 43 118 Q38 100 36 80 Q38 50 76 25 Z", "M72 14 Q104 12 115 40 Q120 60 114 90 Q112 108 104 128 Q96 128 97 118 Q102 100 104 80 Q104 48 70 25 Z"],
  shine: "M38 40 Q46 26 60 21 M103 40 Q97 27 86 22", shineColor: "#5d4a44",
};
const FLOWERS: readonly (readonly [number, number])[] = [[50, 112], [62, 120], [52, 130], [80, 112], [90, 120], [78, 130], [66, 138], [89, 136]];
const S_MOM: Smooth = {
  id: "mom", k: 1.08, legs: 10, tunic: true, arms: "none", hairLen: 116, back: 22, wide: 2,
  hair: [[0, "#1c181b"], [1, "#2e272b"]], line: "#0d0a0c", brow: "#1c181b", skin: ["#f3c99c", "#dfa273"], top: "#c9252d", pants: "#2b2f3d", shoe: "#8a5a3c", neckY: 118,
  detail: `<path d="M58 101 L70 116 L82 101" fill="#eab588" stroke="${INK}" stroke-width="2.5"/>${FLOWERS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#6d1218"/><circle cx="${x + 3}" cy="${y + 2}" r="1.5" fill="#ff8d8d"/>`).join("")}`,
  fringe: ["M82 14 Q38 8 25 40 Q19 66 24 106 Q32 114 42 106 Q36 88 37 72 Q42 46 82 25 Z", "M78 14 Q106 12 115 40 Q121 66 116 106 Q108 114 98 106 Q104 88 103 72 Q102 44 78 25 Z"],
  shine: "M38 42 Q48 26 66 21 M103 42 Q99 28 91 22", shineColor: "#574b54",
};
const S_DAD: Smooth = {
  id: "dad", k: 1.22, legs: 22, hairLen: 60, wide: 3, dad: true, broad: 1.3, arms: "none",
  hair: [[0, "#8d5f3c"], [1, "#6b4428"]], line: "#3f2514", brow: "#7c4f2e", skin: ["#fbd0b0", "#efab88"], top: "#3a4468", pants: "#20263a", shoe: "#8b6a4a", neckY: 108,
  detail: `<path d="M52 101 Q70 116 88 101" fill="none" stroke="#2a3250" stroke-width="6"/><path d="M63 111 V124 M77 111 V124" stroke="#dfe3ee" stroke-width="2"/>`,
  fringe: [],
  shine: "", shineColor: "none",
};

/** The photo itself, 640×480: the family's hug, in a warm hallway. */
function photo(): string {
  const place = (o: Smooth, x: number, foot: number, turn: number, z: number) => `<g transform="translate(${x} ${foot}) rotate(${turn}) scale(${Math.round(o.k * z * 1000) / 1000}) translate(-70 ${-(180 + o.legs)})">${smooth(o)}</g>`;
  // An arm round someone goes behind them (hair and all), with just the hand in front.
  const sleeve = (d: string, color: string, w: number, cap: string) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="${cap}"/>`;
  const behind = (d: string, c: string, w: number) => sleeve(d, INK, w, "round") + sleeve(d, c, w - 6, "round");
  const hand = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f2c29b" stroke="${SKIN_LINE}" stroke-width="2.5"/>`;
  return [
    `<defs><linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c6d3d8"/><stop offset="1" stop-color="#9db0b8"/></linearGradient>`,
    `<radialGradient id="glow" cx="0.5" cy="0.45" r="0.65"><stop offset="0" stop-color="#fff3cf" stop-opacity="0.75"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient></defs>`,
    `<rect width="640" height="480" fill="url(#wall)"/>`,
    `<g stroke="#b9c3c6" stroke-width="3"><rect x="206" y="24" width="228" height="376" fill="#f3f3ee"/><rect x="236" y="58" width="168" height="300" fill="#dfe9ee"/></g>`,
    `<path d="M238 78 H402 M238 98 H402 M238 118 H402 M238 138 H402 M238 158 H402 M238 178 H402" stroke="#c3d3dc" stroke-width="2"/>`,
    `<rect y="396" width="640" height="84" fill="#a67c58"/><path d="M0 398 H640 M0 424 H640 M0 452 H640 M120 398 V424 M380 398 V424 M60 424 V452 M300 424 V452 M540 424 V452" stroke="#8a6343" stroke-width="2"/>`,
    `<ellipse cx="320" cy="446" rx="292" ry="32" fill="#22333a"/><ellipse cx="320" cy="446" rx="282" ry="27" fill="#c9b25e"/><ellipse cx="320" cy="446" rx="272" ry="23" fill="#2f5660"/>`,
    `<rect width="640" height="480" fill="url(#glow)"/>`,
    `<g transform="translate(-22 22) scale(1.5)">`,
    behind("M120 160 Q97 174 93 202 Q91 220 103 229", S_DAD.top, 24),
    place(S_DAD, 163, 262, 1, 1.06),
    place(S_MOM, 254, 270, -2, 1.12),
    place(S_ELLA, 334, 280, -6, 0.92),
    place(S_MADI, 137, 284, 3, 0.95),
    place(S_MAKAYLA, 234, 289, 0, 0.88),
    hand(105, 230, 9.6),
    // Her whole arm is in front, over her hair; the sleeve's fill runs into the sweater, so they join.
    sleeve("M302 209 Q299 230 270 237", INK, 19, "round"),
    sleeve("M308 207 L302 209 Q299 230 270 237", S_ELLA.top, 13, "round"),
    hand(266, 238, 7.6),
    `</g>`,
  ].join("\n");
}

/** The embossed gold frame, 800×640, its 640×480 opening empty. */
function frame(): string {
  const beads: string[] = [];
  const bead = (x: number, y: number) => beads.push(`<circle cx="${x}" cy="${y}" r="5" fill="#8f641a"/><circle cx="${x - 0.8}" cy="${y - 1}" r="4" fill="#ffe79a"/>`);
  for (let i = 0; i <= 44; i++) {
    const x = 70 + (660 * i) / 44;
    bead(x, 70);
    bead(x, 570);
  }
  for (let i = 1; i < 33; i++) {
    const y = 70 + (500 * i) / 33;
    bead(70, y);
    bead(730, y);
  }
  // A raised leaf scroll: a dark copy below, a light one above, the gold between.
  const raised = (d: string) => `<path d="${d}" transform="translate(2 3)" fill="#7d5512"/><path d="${d}" transform="translate(-1 -1.5)" fill="#fff0b3"/><path d="${d}" fill="#e2b13c"/>`;
  const leaf = "M0 0 Q14 -20 40 -14 Q30 -4 40 6 Q16 14 0 0 Z";
  const scroll = `${raised(leaf)}<g transform="scale(-1 1)">${raised(leaf)}</g>${raised("M-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0 Z")}<circle r="5" fill="#fff0b3"/>`;
  const at = (x: number, y: number, turn = 0, k = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${scroll}</g>`;
  const corner = (x: number, y: number, turn: number) =>
    `<g transform="translate(${x} ${y}) rotate(${turn})">${raised("M-30 -30 H42 Q30 -12 6 -8 Q-8 -8 -8 6 Q-12 30 -30 42 Z")}<g transform="translate(-12 -12)">${raised("M-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0 Z")}<circle r="4.5" fill="#fff0b3"/></g></g>`;
  const ring = (a: number, b: number, fill: string) => `<path fill-rule="evenodd" d="M${a} ${a} H${800 - a} V${640 - a} H${a} Z M${b} ${b} V${640 - b} H${800 - b} V${b} Z" fill="${fill}"/>`;
  return [
    `<defs><linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe48a"/><stop offset="0.3" stop-color="#d9a22e"/><stop offset="0.55" stop-color="#f7d266"/><stop offset="0.8" stop-color="#b57d1c"/><stop offset="1" stop-color="#e9bd4c"/></linearGradient>`,
    `<linearGradient id="gold2" x1="1" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffe9a0"/><stop offset="0.5" stop-color="#c48f26"/><stop offset="1" stop-color="#8f641a"/></linearGradient></defs>`,
    ring(2, 80, "#6e4a10"),
    ring(6, 80, "url(#gold)"),
    ring(14, 18, "#8f641a"),
    ring(18, 21, "#fff0b3"),
    ring(60, 63, "#8f641a"),
    ring(63, 78, "url(#gold2)"),
    ring(76, 80, "#5a3c0c"),
    beads.join(""),
    [140, 270, 400, 530, 660].map((x) => at(x, 40, 0, x === 400 ? 1.15 : 0.85) + at(x, 600, 180, x === 400 ? 1.15 : 0.85)).join(""),
    [180, 320, 460].map((y) => at(40, y, -90, y === 320 ? 1.1 : 0.85) + at(760, y, 90, y === 320 ? 1.1 : 0.85)).join(""),
    corner(48, 48, 0),
    corner(752, 48, 90),
    corner(752, 592, 180),
    corner(48, 592, 270),
  ].join("\n");
}

const doc = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n${body}\n</svg>\n`;

/** The framed photo on its easel, for the World Hub (128×176, feet at the bottom edge). */
function easel(): string {
  return doc(
    128,
    176,
    [
      `<g stroke="#3b2410" stroke-width="3" stroke-linejoin="round"><path d="M60 20 L66 4 L72 20 L70 170 H62 Z" fill="#7a4a22"/><path d="M34 60 L42 60 L26 175 H16 Z M86 60 H94 L112 175 H102 Z" fill="#9a6230"/><path d="M12 118 H116 V127 H12 Z" fill="#b57a3e"/></g>`,
      `<g transform="translate(2 18) scale(0.155)">${frame()}</g>`,
      `<svg x="14.4" y="30.4" width="99.2" height="74.4" viewBox="0 0 640 480">${photo()}</svg>`,
    ].join("\n"),
  );
}

export function familyFiles(): Record<string, string> {
  const out: Record<string, string> = {};
  const put = (name: string, svg: string) => {
    out[`family/${name}.svg`] = svg;
  };
  const everyone: readonly (readonly [string, Pixel])[] = [["madi", MADI], ["makayla", MAKAYLA], ["ella", ELLA], ["mom", MOM], ["dad", DAD]];
  for (const [name, o] of everyone) {
    put(`${name}-stand`, person(o));
    put(`${name}-walk-1`, person(o, { step: 1 }));
    put(`${name}-walk-2`, person(o, { step: 2 }));
    put(`${name}-hug`, person(o, { arms: "hug", eyes: "happy" }));
  }
  put("madi-goat-walk-1", person(MADI, { hat: true, step: 1 }));
  put("madi-goat-walk-2", person(MADI, { hat: true, step: 2 }));
  put("madi-goat-1", person(MADI, { hat: true, arms: "up" }));
  put("madi-goat-2", person(MADI, { hat: true, arms: "up", eyes: "happy" }));
  put("makayla-claws-1", person(MAKAYLA, { arms: "claws", fierce: true }));
  put("makayla-claws-2", person(MAKAYLA, { arms: "swipe", fierce: true }));
  put("ella-shy", person(ELLA, { arms: "clasp", shy: true, look: 1 }));
  put("ella-star", person(ELLA, { arms: "clasp", shy: true, look: -1, eyes: "star" }));
  put("brent-idle", person(BRENT, { arms: "mic", earpiece: true }));
  put("brent-sing", person(BRENT, { arms: "sing", earpiece: true, eyes: "happy", openMouth: true }));
  put("helper-walk-1", helper({ arms: "down", step: 1 }));
  put("helper-walk-2", helper({ arms: "down", step: 2, bob: 1 }));
  put("helper-lift-1", helper({ arms: "up", step: 1 }));
  put("helper-lift-2", helper({ arms: "up", step: 2, bob: 1 }));
  put("helper-paint-1", helper({ arms: "brush", step: 1 }));
  put("helper-paint-2", helper({ arms: "brush", step: 2 }));
  put("star", star());
  put("note", note());
  put("rug", rug());
  put("portrait", doc(640, 480, photo()));
  put("frame", doc(800, 640, frame()));
  out["decor/family-photo.svg"] = easel();
  return out;
}
