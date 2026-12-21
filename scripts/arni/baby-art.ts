/**
 * Baby dino sprite builder: one base body per species plus swappable parts
 * (palette, pattern, eyes, mouth, crest/antenna/horns, worn items), composed
 * into a plain 64×64 SVG with the feet on the bottom edge, facing right.
 *
 * Old-Safari safe on purpose: only paths, basic shapes, one clipPath and
 * transforms. No filters, CSS, masks or CSS variables.
 */
import { ROCCO_BEAM, type BabyArt, type BabySpecies, type Eyes, type Mouth, type Pattern, type Wear } from "../../src/lib/arni/babies.ts";

type P = [number, number];
interface Box { cx: number; cy: number; rx: number; ry: number }

export interface Colors {
  body: string;
  belly: string;
  accent: string;
  line: string;
  shade: string;
  bellyShade: string;
  accentLine: string;
  glow: string;
  /** Single-colour silhouette mode. */
  sil?: boolean;
}

interface Geo {
  /** Where body patterns go (clipped to this ellipse, or rect for bolt). */
  tb: Box;
  clipRect?: boolean;
  eyes: [P, P];
  eyeR: number;
  mouth: P;
  cheek: P;
  headTop: P;
  headW: number;
  headC: P;
  headR: number;
  neck: P;
  chin: P;
  hand: P;
  above: P;
  back: P;
  tail: P;
  drawBack(c: Colors): string;
  drawLegs(c: Colors): string;
  drawBody(c: Colors): string;
  drawBelly(c: Colors, art: BabyArt): string;
  drawFront(c: Colors): string;
  drawHeadBack(c: Colors): string;
  drawHead(c: Colors): string;
  drawHeadFront(c: Colors): string;
}

// ---------- colour helpers ----------

function hex(c: string): [number, number, number] {
  const h = c.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function toHex([r, g, b]: [number, number, number]): string {
  const p = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${p(r)}${p(g)}${p(b)}`;
}
export function darken(c: string, f: number): string {
  const [r, g, b] = hex(c);
  return toHex([r * (1 - f), g * (1 - f), b * (1 - f)]);
}
export function lighten(c: string, f: number): string {
  const [r, g, b] = hex(c);
  return toHex([r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f]);
}
function luminance(c: string): number {
  const [r, g, b] = hex(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function colorsFor(art: BabyArt): Colors {
  const lum = luminance(art.body);
  // Outlines are a deep shade of the body colour, like the existing sprites.
  const line = lum > 0.8 ? darken(art.body, 0.62) : lum < 0.3 ? darken(art.body, 0.55) : darken(art.body, 0.5);
  return {
    body: art.body,
    belly: art.belly,
    accent: art.accent,
    line,
    shade: lum < 0.3 ? lighten(art.body, 0.12) : darken(art.body, 0.14),
    bellyShade: darken(art.belly, 0.18),
    accentLine: darken(art.accent, 0.45),
    glow: art.glow ?? "#7df9ff",
  };
}

const n = (v: number) => String(Math.round(v * 10) / 10);
const has = (feature: string | undefined, f: string) => (feature ?? "").split(" ").indexOf(f) >= 0;

// ---------- species bases ----------

function raptorCrest(feature: string | undefined, c: Colors): string {
  const fill = `fill="${c.accent}" stroke="${c.accentLine}"`;
  if (has(feature, "spiky")) return `<path d="M30 26 L24 16 L34 19 Z M33 19 L33 7 L41 15 Z M40 15 L47 5 L49 15 Z" ${fill}/>`;
  if (has(feature, "feather"))
    return `<path d="M40 16 Q36 4 46 1 Q43 8 47 15 Z M35 19 Q27 11 31 4 Q34 12 40 17 Z" ${fill}/>`;
  if (has(feature, "mohawk"))
    return `<path d="M30 24 Q25 16 33 16 Q31 8 39 10 Q41 3 47 9 Q53 7 52 15 Z" ${fill}/>`;
  if (has(feature, "rainbow")) {
    const cols = ["#ff5d5d", "#ff9f1c", "#ffe066", "#6bd36b", "#4fb6ff", "#a98bff"];
    return cols
      .map((col, i) => {
        const a = -165 + i * 22;
        const r = (a * Math.PI) / 180;
        const x = 38 + 9 * Math.cos(r);
        const y = 19 + 9 * Math.sin(r);
        return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="3.2" ry="8.5" transform="rotate(${a + 90} ${n(x)} ${n(y)})" fill="${col}" stroke="${darken(col, 0.4)}" stroke-width="1.5"/>`;
      })
      .join("");
  }
  return "";
}

function raptor(feature?: string): Geo {
  return {
    tb: { cx: 31, cy: 47, rx: 13, ry: 10 },
    eyes: [[42, 25], [51, 25]], eyeR: 4.2, mouth: [50, 33], cheek: [37, 31],
    headTop: [43, 14], headW: 28, headC: [44, 27], headR: 13,
    neck: [38, 40], chin: [48, 38], hand: [47, 51], above: [44, 4], back: [24, 40], tail: [3, 35],
    drawBack: (c) => `<path d="M21 49 Q5 49 2 35 Q12 43 24 42 Z" fill="${c.body}"/>`,
    drawLegs: (c) =>
      `<rect x="23" y="52" width="8" height="12" rx="4" fill="${c.shade}"/><rect x="33" y="52" width="8" height="12" rx="4" fill="${c.body}"/>`,
    drawBody: (c) => `<ellipse cx="31" cy="47" rx="13" ry="10" fill="${c.body}"/>`,
    drawBelly: (c) => `<ellipse cx="35" cy="50" rx="7" ry="5.5" fill="${c.belly}" stroke="none"/>`,
    drawFront: () => `<path d="M40 47 q5 1 6 5" fill="none"/>`,
    drawHeadBack: (c) => raptorCrest(feature, c),
    drawHead: (c) =>
      `<path d="M28 33 Q27 15 43 14 Q59 14 59 27 Q59 38 46 39 Q34 41 28 33 Z" fill="${c.body}"/><circle cx="57" cy="25" r="1" fill="${c.line}" stroke="none"/>`,
    drawHeadFront: () => "",
  };
}

function boltAntenna(feature: string | undefined, c: Colors): string {
  const a = `fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1.8"`;
  const stalk = (top: number) => `<path d="M42 15 L42 ${top}" fill="none"/>`;
  const ear = `<circle cx="26.5" cy="26" r="2.6" ${a}/>`;
  if (has(feature, "ball")) return ear + stalk(7) + `<circle cx="42" cy="5" r="3.2" ${a}/>`;
  if (has(feature, "bolt")) return ear + stalk(10) + `<path d="M45 1 L38 7 L42 7 L39 13 L48 5 L44 5 Z" ${a}/>`;
  if (has(feature, "spring"))
    return ear + `<path d="M42 15 l-3 -2 l6 -2 l-6 -2 l6 -2 l-3 -1.5" fill="none" stroke-width="1.8"/><circle cx="42" cy="4" r="2.6" ${a}/>`;
  if (has(feature, "prop"))
    return ear + stalk(6) + `<ellipse cx="36" cy="5" rx="6" ry="2" ${a}/><ellipse cx="48" cy="5" rx="6" ry="2" ${a}/><circle cx="42" cy="5" r="1.8" fill="${c.line}" stroke="none"/>`;
  if (has(feature, "gear")) {
    const pts: string[] = [];
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 5 : 3.6;
      const ang = (i / 16) * Math.PI * 2;
      pts.push(`${n(42 + r * Math.cos(ang))} ${n(6 + r * Math.sin(ang))}`);
    }
    return ear + stalk(10) + `<path d="M${pts.join(" L")} Z" ${a}/><circle cx="42" cy="6" r="1.4" fill="${c.line}" stroke="none"/>`;
  }
  if (has(feature, "dish")) return ear + stalk(8) + `<path d="M35 3 Q42 13 49 3 Z" ${a}/><circle cx="42" cy="5" r="1.2" fill="${c.line}" stroke="none"/>`;
  return ear;
}

function bolt(feature?: string): Geo {
  return {
    tb: { cx: 31, cy: 46, rx: 15, ry: 9 }, clipRect: true,
    eyes: [[38, 24.5], [47, 24.5]], eyeR: 3.6, mouth: [55.5, 32.5], cheek: [30, 34],
    headTop: [42.5, 14], headW: 32, headC: [42.5, 26], headR: 16,
    neck: [41, 39], chin: [52, 37], hand: [50, 49], above: [42, 2], back: [24, 36], tail: [4, 39],
    drawBack: (c) =>
      `<circle cx="4" cy="39" r="3" fill="${c.accent}"/><circle cx="9" cy="43" r="4" fill="${c.shade}"/><rect x="10" y="41" width="10" height="8" rx="3" fill="${c.body}"/>`,
    drawLegs: (c) =>
      `<rect x="21" y="52" width="6" height="8" fill="${c.accent}"/><rect x="35" y="52" width="6" height="8" fill="${c.accent}"/>` +
      `<rect x="18" y="58.5" width="12" height="5.5" rx="2.5" fill="${c.shade}"/><rect x="32" y="58.5" width="12" height="5.5" rx="2.5" fill="${c.body}"/>`,
    drawBody: (c) => `<rect x="16" y="37" width="30" height="18" rx="7" fill="${c.body}"/>`,
    drawBelly: (c, art) => {
      const panel = `<rect x="22" y="41" width="15" height="10" rx="3" fill="${c.belly}" stroke-width="1.8"/>`;
      const pc = art.patternColor ?? c.accent;
      if (art.pattern === "heart") return panel + heartPath(29.5, 46.5, 3.2, pc);
      if (art.pattern === "speaker")
        return panel + `<circle cx="29.5" cy="46" r="3.6" fill="none" stroke="${pc}" stroke-width="1.4"/><circle cx="29.5" cy="46" r="1.6" fill="${pc}" stroke="none"/>`;
      return (
        panel +
        `<circle cx="28" cy="46" r="2.8" fill="#ffffff" stroke-width="1.4"/><path d="M28 46 l1.8 -1.6" fill="none" stroke-width="1.3"/><circle cx="34" cy="44" r="1.3" fill="${c.accent}" stroke="none"/><circle cx="34" cy="48" r="1.3" fill="${c.glow}" stroke="none"/>`
      );
    },
    drawFront: () => `<path d="M45 46 q5 0 6 4 M51 50 l2 -1.5 M51 50 l1.2 2.2" fill="none" stroke-width="2"/>`,
    drawHeadBack: (c) => boltAntenna(feature, c),
    drawHead: (c) =>
      `<rect x="47" y="26" width="15" height="11" rx="4" fill="${c.body}"/><rect x="26" y="14" width="33" height="24" rx="8" fill="${c.body}"/>`,
    drawHeadFront: (c) =>
      `<rect x="31" y="18" width="23" height="13" rx="4" fill="${c.sil ? c.body : "#1d2b3a"}" stroke-width="2"/>${c.sil ? "" : `<path d="M33.5 20.5 h5" stroke="#ffffff" stroke-opacity="0.35" stroke-width="1.5"/>`}` +
      `<circle cx="29" cy="17.5" r="1" fill="${c.line}" stroke="none"/><circle cx="56" cy="17.5" r="1" fill="${c.line}" stroke="none"/>`,
  };
}

function scallop(cx: number, cy: number, rx: number, ry: number, bumps: number, amp: number): string {
  const pt = (a: number, k: number): P => [cx + (rx + k) * Math.cos(a), cy + (ry + k) * Math.sin(a)];
  let d = "";
  for (let i = 0; i < bumps; i++) {
    const a0 = (i / bumps) * Math.PI * 2;
    const a1 = ((i + 1) / bumps) * Math.PI * 2;
    const p0 = pt(a0, 0);
    const p1 = pt(a1, 0);
    const ctl = pt((a0 + a1) / 2, amp * 2);
    if (i === 0) d += `M${n(p0[0])} ${n(p0[1])}`;
    d += ` Q${n(ctl[0])} ${n(ctl[1])} ${n(p1[0])} ${n(p1[1])}`;
  }
  return d + " Z";
}

function woolly(feature?: string): Geo {
  const shaggy = has(feature, "shaggy");
  return {
    tb: { cx: 30, cy: 43, rx: 18, ry: 12 },
    eyes: [[43, 35], [50.5, 35]], eyeR: 3.5, mouth: [47.5, 41.5], cheek: [39.5, 39.5],
    headTop: [46, 24], headW: 24, headC: [46, 35], headR: 12,
    neck: [45, 46.5], chin: [47, 45], hand: [53, 52], above: [42, 8], back: [22, 31], tail: [9, 40],
    drawBack: (c) => `<circle cx="10" cy="41" r="4.5" fill="${c.body}"/>`,
    drawLegs: (c) =>
      `<rect x="13" y="52" width="9" height="12" rx="4" fill="${c.bellyShade}"/><rect x="21" y="53" width="9" height="11" rx="4" fill="${c.belly}"/><rect x="34" y="53" width="9" height="11" rx="4" fill="${c.belly}"/>`,
    drawBody: (c) => `<path d="${shaggy ? scallop(30, 43, 20, 14, 16, 2.2) : scallop(30, 43, 19.5, 13.5, 12, 1.8)}" fill="${c.body}"/>`,
    drawBelly: (c) =>
      `<path d="M17 39 q3 -3 6 0 M27 48 q3 -3 6 0 M18 49 q3 -3 6 0 M27 35 q3 -3 6 0" fill="none" stroke="${c.shade}" stroke-width="1.6"/>`,
    drawFront: () => "",
    drawHeadBack: (c) =>
      has(feature, "horns")
        ? `<path d="M37 31 Q30 27 33 19 Q36 25 41 26 Z M55 31 Q62 27 59 19 Q56 25 51 26 Z" fill="${c.accent}" stroke="${c.accentLine}"/>`
        : "",
    drawHead: (c) => `<ellipse cx="46" cy="36" rx="12" ry="10.5" fill="${c.belly}"/>`,
    drawHeadFront: (c) =>
      `<path d="M34 33 Q32 26 38 26 Q39 20 44 23 Q47 18 51 23 Q57 21 56 27 Q60 29 58 33 Q46 28 34 33 Z" fill="${c.body}"/>` +
      (has(feature, "tusks")
        ? `<path d="M43.5 43 q-2 5 1 7 q0 -4 2 -6 Z M51.5 43 q2 5 -1 7 q0 -4 -2 -6 Z" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1.5"/>`
        : ""),
  };
}

function plesio(feature?: string): Geo {
  const hy = has(feature, "long") ? 14 : 21;
  return {
    tb: { cx: 28, cy: 51, rx: 17, ry: 10 },
    eyes: [[46.5, hy - 1], [53.5, hy - 1]], eyeR: 3.5, mouth: [57, hy + 4.5], cheek: [43.5, hy + 4],
    headTop: [50, hy - 9], headW: 22, headC: [50, hy], headR: 11,
    neck: [41, hy + 16], chin: [53, hy + 8], hand: [41, 58], above: [50, hy - 19], back: [24, 42], tail: [2, 46],
    drawBack: (c) =>
      `<ellipse cx="17" cy="60" rx="8" ry="3.8" transform="rotate(-12 17 60)" fill="${c.shade}"/><path d="M13 50 Q1 53 1 45 Q8 48 15 46 Z" fill="${c.body}"/>`,
    drawLegs: () => "",
    drawBody: (c) =>
      `<ellipse cx="28" cy="51" rx="17" ry="10" fill="${c.body}"/>` +
      `<path d="M31 50 L32 42 Q34 ${hy + 12} 43 ${hy + 3} L53 ${hy + 5} Q44 ${hy + 15} 43 46.5 L43 50 Z" fill="${c.body}" stroke="none"/>` +
      `<path d="M32 42.5 Q34 ${hy + 12} 43 ${hy + 3} M53 ${hy + 5} Q44 ${hy + 15} 43 46.5" fill="none"/>`,
    drawBelly: (c) =>
      `<ellipse cx="27" cy="56" rx="12" ry="4" fill="${c.belly}" stroke="none"/><path d="M41.5 45 Q41 ${hy + 16} 47 ${hy + 8}" fill="none" stroke="${c.belly}" stroke-width="3"/>`,
    drawFront: (c) => `<ellipse cx="40" cy="60" rx="8" ry="3.8" transform="rotate(18 40 60)" fill="${c.body}"/>`,
    drawHeadBack: (c) => {
      if (has(feature, "fin")) return `<path d="M45 ${hy - 7} Q48 ${hy - 14} 55 ${hy - 7} Z" fill="${c.accent}" stroke="${c.accentLine}"/>`;
      if (has(feature, "lure"))
        return `<path d="M48 ${hy - 8} Q49 ${hy - 18} 58 ${hy - 15}" fill="none" stroke-width="2"/><circle cx="59" cy="${hy - 13}" r="5.5" fill="${c.accent}" fill-opacity="0.35" stroke="none"/><circle cx="59" cy="${hy - 13}" r="3" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1.5"/>`;
      return "";
    },
    drawHead: (c) =>
      `<path d="M39 ${hy} Q39 ${hy - 9} 50 ${hy - 9} Q61 ${hy - 9} 62 ${hy + 2} Q62 ${hy + 8} 51 ${hy + 8} Q40 ${hy + 8} 39 ${hy} Z" fill="${c.body}"/><circle cx="60" cy="${hy}" r="0.9" fill="${c.line}" stroke="none"/>`,
    drawHeadFront: () => "",
  };
}

function pteroCrest(feature: string | undefined, c: Colors): string {
  const a = `fill="${c.accent}" stroke="${c.accentLine}"`;
  if (has(feature, "round")) return `<path d="M28 22 Q12 9 9 20 Q13 29 28 29 Z" ${a}/>`;
  if (has(feature, "double")) return `<path d="M27 20 L6 11 L30 27 Z M26 27 L7 27 L28 33 Z" ${a}/>`;
  if (has(feature, "plume"))
    return [-150, -168, -186]
      .map((ang) => {
        const r = (ang * Math.PI) / 180;
        const x = 26 + 10 * Math.cos(r);
        const y = 24 + 10 * Math.sin(r);
        return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="3.2" ry="9" transform="rotate(${ang + 90} ${n(x)} ${n(y)})" ${a} stroke-width="1.5"/>`;
      })
      .join("");
  if (has(feature, "star"))
    return `<path d="M27 21 L9 15 L30 31 Z" ${a}/>` + star(8, 14, 5, "#ffe066", "#c99a00");
  if (has(feature, "long")) return `<path d="M27 21 L5 13 L30 31 Z" ${a}/>`;
  return "";
}

function ptero(feature?: string): Geo {
  const up = has(feature, "up");
  return {
    tb: { cx: 32, cy: 47, rx: 10, ry: 10 },
    eyes: [[30.5, 25], [37.5, 25]], eyeR: 3.6, mouth: [50, 28.5], cheek: [27, 30.5],
    headTop: [33, 17], headW: 22, headC: [34, 27], headR: 10.5,
    neck: [33, 37.5], chin: [36, 36], hand: up ? [46, 44] : [51, 46], above: [34, 5], back: [24, 38], tail: [24, 54],
    drawBack: (c) =>
      up
        ? `<path d="M27 41 Q15 20 3 16 Q7 27 9 35 Q15 34 19 43 Z" fill="${c.shade}"/>`
        : `<path d="M27 41 Q10 29 3 47 Q9 44 13 50 Q17 46 22 52 Z" fill="${c.shade}"/>`,
    drawLegs: (c) =>
      `<path d="M29 55 L29 62 M35 55 L35 62 M26 63.5 L29 61 L32 63.5 M32 63.5 L35 61 L38 63.5" fill="none" stroke="${c.accentLine}" stroke-width="2.2"/>`,
    drawBody: (c) => `<ellipse cx="32" cy="47" rx="10" ry="10" fill="${c.body}"/>`,
    drawBelly: (c) => `<ellipse cx="34" cy="50" rx="6" ry="6" fill="${c.belly}" stroke="none"/>`,
    drawFront: (c) =>
      up
        ? `<path d="M37 41 Q49 20 61 16 Q57 27 55 35 Q49 34 45 43 Z" fill="${c.body}"/>`
        : `<path d="M37 41 Q54 29 61 47 Q55 44 51 50 Q47 46 42 52 Z" fill="${c.body}"/>`,
    drawHeadBack: (c) => pteroCrest(feature, c) + `<path d="M41 23 L61 28 L41 33 Z" fill="${c.accent}" stroke="${c.accentLine}"/>`,
    drawHead: (c) => `<ellipse cx="34" cy="27" rx="11" ry="10" fill="${c.body}"/>`,
    drawHeadFront: () => "",
  };
}

function goatHorns(feature: string | undefined, c: Colors): string {
  // Drawn for the old head spot, then moved onto the chibi head's crown.
  const at = (d: string) => `<g transform="translate(-4.5 -2.5)">${d}</g>`;
  if (has(feature, "curly")) {
    const d = "M43 22 Q38 13 45 12 Q50 13 47 18 M50 21 Q52 12 57 15 Q60 19 55 20";
    return at(`<path d="${d}" fill="none" stroke="${c.accentLine}" stroke-width="5.5"/><path d="${d}" fill="none" stroke="${c.accent}" stroke-width="3"/>`);
  }
  if (has(feature, "long"))
    return at(`<path d="M43 21 Q40 10 33 8 Q38 14 40 22 Z M49 20 Q50 9 44 5 Q47 12 46 21 Z" fill="${c.accent}" stroke="${c.accentLine}"/>`);
  if (has(feature, "nubs"))
    return `<path d="M36.5 20 Q35 12.5 39 12 Q41.5 14.5 41 19 Z M45 18.5 Q46 11 50 12 Q51.5 15.5 49.5 20 Z" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="2"/>`;
  return "";
}

/** Shapes stroked, then filled again inset with no stroke, so they read as one outline with no inner seams. */
function mergedShapes(shapes: string[], insetShapes: string[], fill: string): string {
  return shapes.map((d) => d.replace("/>", ` fill="${fill}"/>`)).join("") + insetShapes.map((d) => d.replace("/>", ` fill="${fill}" stroke="none"/>`)).join("");
}

/**
 * A chibi goat kid mid-boing: a big round head with floppy ears, horn nubs and
 * a fluffy forelock, on a small bean body with a fluffy chest ruff, legs tucked
 * and kicked, and a little tail flicked up. No snout: a small mouth sits under
 * the eyes (a big muzzle oval read as a calf).
 */
function goat(feature?: string): Geo {
  const leg = (c: Colors, x1: number, y1: number, x2: number, y2: number, fill: string) =>
    `<path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${c.line}" stroke-width="7.6"/><path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${fill}" stroke-width="5"/>` +
    `<ellipse cx="${x2}" cy="${y2}" rx="3.2" ry="2.8" fill="${c.sil ? c.body : "#5a4636"}" stroke-width="1.5"/>`;
  const ear = (c: Colors, cx: number, cy: number, rot: number) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="8" ry="3.6" transform="rotate(${rot} ${cx} ${cy})" fill="${c.body}"/>` +
    (c.sil ? "" : `<ellipse cx="${cx}" cy="${cy + 0.4}" rx="5" ry="1.6" transform="rotate(${rot} ${cx} ${cy + 0.4})" fill="${c.belly}" stroke="none"/>`);
  return {
    tb: { cx: 30, cy: 46.5, rx: 14, ry: 9 },
    eyes: [[39.5, 31], [49.5, 31]], eyeR: 4, mouth: [46, 39.5], cheek: [35.5, 37],
    headTop: [43, 16.5], headW: 26, headC: [43, 31], headR: 14.5,
    neck: [41, 45], chin: [46, 45], hand: [52, 41], above: [43, 5], back: [28, 39], tail: [16, 35],
    drawBack: (c) => `<path d="M20 45 Q13 41 15.5 33.5 Q19 38.5 23 41.5 Z" fill="${c.body}"/>`,
    drawLegs: (c) =>
      leg(c, 20, 49, 13.5, 56.5, c.shade) + leg(c, 36, 50, 41.5, 58, c.shade) +
      leg(c, 24.5, 51, 19.5, 60.5, c.body) + leg(c, 39, 49, 46, 55, c.body),
    drawBody: (c) =>
      mergedShapes(
        [`<ellipse cx="30" cy="46.5" rx="14" ry="9" transform="rotate(-6 30 46.5)"/>`, `<circle cx="38" cy="42.5" r="6.5"/>`, `<circle cx="41" cy="48" r="5.5"/>`],
        [`<ellipse cx="30" cy="46.5" rx="12.75" ry="7.75" transform="rotate(-6 30 46.5)"/>`, `<circle cx="38" cy="42.5" r="5.25"/>`, `<circle cx="41" cy="48" r="4.25"/>`],
        c.body,
      ),
    drawBelly: (c) => `<ellipse cx="30" cy="52" rx="7.5" ry="2.3" transform="rotate(-6 30 52)" fill="${c.belly}" stroke="none"/>`,
    drawFront: () => "",
    drawHeadBack: (c) =>
      (has(feature, "beard") ? `<path d="M43.5 42 Q43 51.5 46.5 54 Q49 50 51 42 Z" fill="${c.belly}"/>` : "") +
      ear(c, 29, 33, -28) + ear(c, 55.5, 33, 28) + goatHorns(feature, c),
    drawHead: (c) => `<circle cx="43" cy="31" r="14.5" fill="${c.body}"/>`,
    drawHeadFront: (c) =>
      `<path d="M37 20.5 Q37.5 15.5 41 16.5 Q43 12.5 46.5 15.5 Q50 15 49.5 20" fill="${c.body}"/>` +
      (c.sil ? "" : `<ellipse cx="53.5" cy="37" rx="3.2" ry="2" fill="#ff7aa8" opacity="0.55" stroke="none"/>`),
  };
}

/** A tube with an outline: the parasaur's crest. */
function tube(d: string, w: number, c: Colors): string {
  return `<path d="${d}" fill="none" stroke="${c.accentLine}" stroke-width="${w + 3.6}"/><path d="${d}" fill="none" stroke="${c.accent}" stroke-width="${w}"/>`;
}

/** A trumpet's bell at the end of a crest, opening along +x before rotation. */
function bell(x: number, y: number, rot: number, k: number, c: Colors): string {
  const hole = c.sil ? "" : `<ellipse cx="6.5" cy="0" rx="1.8" ry="4.6" fill="${darken(c.accent, 0.35)}" stroke="none"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><path d="M-3 -2.6 Q3 -3 6.5 -6.6 L6.5 6.6 Q3 3 -3 2.6 Z" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1.8"/>${hole}</g>`;
}

function parasaurCrest(feature: string | undefined, c: Colors): string {
  const a = `fill="${c.accent}" stroke="${c.accentLine}"`;
  if (has(feature, "trumpet")) return tube("M40 20 Q27 18 17 10", 5.5, c) + bell(14, 8, -142, 1, c);
  if (has(feature, "curl")) return tube("M40 20 Q26 21 17 16 Q8 10 13 5 Q19 1 22 7 Q22 11 18 10.5", 4, c);
  if (has(feature, "petals"))
    return [[-128, 25, 9], [-150, 18, 13], [-172, 15, 20]]
      .map(([rot, x, y]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="4.4" transform="rotate(${rot + 180} ${x} ${y})" ${a} stroke-width="1.8"/>`)
      .join("");
  if (has(feature, "twin"))
    return tube("M38 24 Q26 25 15 21", 3.6, c) + bell(13, 20.5, -168, 0.75, c) + tube("M40 19 Q30 15 23 8", 3.6, c) + bell(21, 6.5, -134, 0.75, c);
  if (has(feature, "brush"))
    return (
      tube("M40 20 Q28 18 20 12", 4.6, c) +
      `<path d="M23 9.5 L18 16 Q10 15 4 4 Q15 3 23 9.5 Z" fill="${c.sil ? c.body : "#fff3d0"}" stroke="${c.accentLine}" stroke-width="1.8"/>` +
      (c.sil ? "" : `<path d="M14.5 5.8 Q9 3.6 4 4 Q6.5 9 10 12 Z" fill="${c.body}" stroke="${c.accentLine}" stroke-width="1.2"/>`)
    );
  if (has(feature, "moon")) return `<path d="M41 17 Q28 23 17 17 Q7 10 14 1 Q12 12 24 14 Q33 15 40 11 Z" ${a}/>`;
  return "";
}

/**
 * A baby parasaurolophus: a duck bill and a long crest swept back from its
 * crown. The crest is a trumpet (the real ones tooted through theirs too).
 */
function parasaur(feature?: string): Geo {
  return {
    tb: { cx: 30, cy: 47, rx: 14, ry: 10.5 },
    eyes: [[40, 24.5], [48.5, 24.5]], eyeR: 4, mouth: [54, 33.5], cheek: [36, 31],
    headTop: [43, 14.5], headW: 25, headC: [43, 27], headR: 12.5,
    neck: [37, 40], chin: [49, 38], hand: [47, 50], above: [44, 5], back: [23, 41], tail: [3, 41],
    drawBack: (c) => `<path d="M21 42 Q9 46 1.5 39 Q5 54 23 55 Z" fill="${c.body}"/>`,
    drawLegs: (c) =>
      `<rect x="21" y="52" width="9" height="12" rx="4" fill="${c.shade}"/><rect x="33" y="52" width="9" height="12" rx="4" fill="${c.body}"/>`,
    drawBody: (c) => `<ellipse cx="30" cy="47" rx="14" ry="10.5" fill="${c.body}"/>`,
    drawBelly: (c) => `<ellipse cx="34.5" cy="50" rx="8" ry="6" fill="${c.belly}" stroke="none"/>`,
    drawFront: () => `<path d="M40 46 q5 1 6 5" fill="none"/>`,
    // Pulled in a little so the crest tips stay inside the 64×64 art.
    drawHeadBack: (c) => `<g transform="translate(4 3.4) scale(0.88)">${parasaurCrest(feature, c)}</g>`,
    drawHead: (c) => `<path d="M30 29 Q29 14.5 43 14.5 Q55 14.5 55.5 26 Q55 39 43 39.5 Q32 39.5 30 29 Z" fill="${c.body}"/>`,
    drawHeadFront: (c) =>
      `<path d="M46 33 Q47 28.5 54 28.5 Q63 28 63 32 Q62.5 38 53 38.5 Q46 38.5 46 33 Z" fill="${c.belly}"/>` +
      `<circle cx="59" cy="31" r="0.9" fill="${c.line}" stroke="none"/>`,
  };
}

/** A shiny, rounded plush spike (Rocco's back plates), pointing up before rotation. */
function plushSpike(x: number, y: number, rot: number, k: number, c: Colors): string {
  const hi = c.sil ? "" : `<path d="M-1.2 -3.2 L0 -4.2" fill="none" stroke="${lighten(c.accent, 0.55)}" stroke-width="1.1"/>`;
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${k})"><path d="M-3.2 2 L-2.8 -2.8 L0 -5.4 L2.8 -2.8 L3.2 2 Z" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1.6"/>${hi}</g>`;
}

/** Rocco, the Golden Egg baby: a chubby plush T. rex with a big round head. */
function golden(): Geo {
  return {
    tb: { cx: 31, cy: 47, rx: 14, ry: 12 },
    eyes: [[44.5, 18.5], [55, 17.5]], eyeR: 2, mouth: [53, 29], cheek: [43, 25],
    headTop: [44, 6], headW: 30, headC: [44, 21], headR: 16,
    neck: [40, 37], chin: [52, 35], hand: [53, 40], above: [44, 1], back: [24, 36], tail: [4, 55],
    drawBack: (c) =>
      plushSpike(21, 37, -48, 1, c) + plushSpike(15.5, 42.5, -58, 0.9, c) + plushSpike(10.5, 48, -66, 0.8, c) + plushSpike(6, 52, -72, 0.65, c) +
      `<path d="M22 43 Q10 45 2 56 Q12 60 23 57 Z" fill="${c.body}"/>`,
    drawLegs: (c) => `<ellipse cx="23" cy="58" rx="7" ry="5.5" fill="${c.shade}"/>`,
    drawBody: (c) => `<ellipse cx="31" cy="47" rx="14" ry="12" fill="${c.body}"/>`,
    drawBelly: (c) => `<ellipse cx="35.5" cy="49" rx="8.5" ry="8" fill="${c.belly}" stroke="none"/>`,
    drawFront: (c) => {
      const claw = (x: number, y: number, rot: number) =>
        c.sil ? "" : `<path d="M${x} ${y - 1.4} L${x + 2.8} ${y} L${x} ${y + 1.4} Z" transform="rotate(${rot} ${x} ${y})" fill="${c.accent}" stroke="${c.accentLine}" stroke-width="1"/>`;
      return (
        `<ellipse cx="41" cy="57" rx="8.5" ry="6.5" fill="${c.body}"/>` +
        `<ellipse cx="45.5" cy="57.5" rx="3" ry="4.4" fill="${c.belly}" stroke="none"/>` +
        claw(49.2, 54.8, -20) + claw(49.6, 59, 10) +
        `<ellipse cx="47" cy="41.5" rx="6.2" ry="3.8" transform="rotate(-28 47 41.5)" fill="${c.body}"/>` +
        claw(52.3, 38.6, -40)
      );
    },
    drawHeadBack: (c) => plushSpike(33, 8.5, -38, 1.1, c) + plushSpike(27.5, 14.5, -62, 1, c) + plushSpike(25.5, 21.5, -84, 0.9, c),
    drawHead: (c) =>
      `<path d="M27 26 Q25 6 43 5.5 Q61 5.5 62 22 Q62 35 47 36 Q30 37.5 27 26 Z" fill="${c.body}"/>` +
      (c.sil
        ? ""
        : `<ellipse cx="38" cy="13" rx="7" ry="4" fill="${lighten(c.body, 0.35)}" opacity="0.8" stroke="none"/><ellipse cx="54" cy="29" rx="5" ry="3" fill="${lighten(c.body, 0.4)}" opacity="0.8" stroke="none"/><ellipse cx="33" cy="27" rx="4" ry="5" fill="${darken(c.body, 0.1)}" opacity="0.7" stroke="none"/>`) +
      `<circle cx="60" cy="19.5" r="0.9" fill="${c.line}" stroke="none"/>`,
    drawHeadFront: () => "",
  };
}

function geoFor(species: BabySpecies, feature?: string): Geo {
  switch (species) {
    case "raptor": return raptor(feature);
    case "bolt": return bolt(feature);
    case "woolly": return woolly(feature);
    case "plesio": return plesio(feature);
    case "ptero": return ptero(feature);
    case "goat": return goat(feature);
    case "parasaur": return parasaur(feature);
    case "golden": return golden();
    // The special-edition buddies are pixel people from the credits (scripts/arni/family-draw.ts), never drawn here.
    case "friend": throw new Error("special-edition buddies have no baby art");
  }
}

/** A species' key points in its 64×64 art (for tests and for code that places things on the buddy). */
export interface SpeciesPoints {
  tb: Box;
  headC: P;
  headR: number;
  mouth: P;
  neck: P;
  above: P;
  back: P;
}

export function speciesPoints(species: BabySpecies, feature?: string): SpeciesPoints {
  const { tb, headC, headR, mouth, neck, above, back } = geoFor(species, feature);
  return { tb, headC, headR, mouth, neck, above, back };
}

// ---------- small shapes ----------

function star(x: number, y: number, r: number, fill: string, stroke?: string): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${n(x + rr * Math.cos(a))} ${n(y + rr * Math.sin(a))}`);
  }
  return `<path d="M${pts.join(" L")} Z" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="1"` : `stroke="none"`}/>`;
}

function sparkle(x: number, y: number, r: number): string {
  const q = r * 0.3;
  return `<path d="M${n(x)} ${n(y - r)} Q${n(x + q)} ${n(y - q)} ${n(x + r)} ${n(y)} Q${n(x + q)} ${n(y + q)} ${n(x)} ${n(y + r)} Q${n(x - q)} ${n(y + q)} ${n(x - r)} ${n(y)} Q${n(x - q)} ${n(y - q)} ${n(x)} ${n(y - r)} Z" fill="#fff59d" stroke="#e0a800" stroke-width="1"/>`;
}

function heartPath(x: number, y: number, s: number, fill: string): string {
  return `<path d="M${n(x)} ${n(y + s)} C${n(x - 2.2 * s)} ${n(y - 0.2 * s)} ${n(x - s)} ${n(y - 1.6 * s)} ${n(x)} ${n(y - 0.6 * s)} C${n(x + s)} ${n(y - 1.6 * s)} ${n(x + 2.2 * s)} ${n(y - 0.2 * s)} ${n(x)} ${n(y + s)} Z" fill="${fill}" stroke="none"/>`;
}

// ---------- patterns ----------

function pattern(p: Pattern, g: Geo, pc: string): string {
  const { cx, cy, rx, ry } = g.tb;
  const X = (u: number) => n(cx + u * rx);
  const Y = (v: number) => n(cy + v * ry);
  switch (p) {
    case "spots":
      return [[-0.5, -0.35, 0.3], [0.15, -0.6, 0.22], [0.55, 0.05, 0.25], [-0.05, 0.3, 0.17], [-0.75, 0.4, 0.16]]
        .map(([u, v, r]) => `<circle cx="${X(u)}" cy="${Y(v)}" r="${n(r * ry)}" fill="${pc}" stroke="none"/>`)
        .join("");
    case "stripes":
    case "hazard": {
      const w = p === "hazard" ? 0.3 : 0.2;
      return [-0.75, -0.3, 0.15, 0.6]
        .map((u) => `<path d="M${X(u)} ${Y(-1.1)} L${X(u - 0.3)} ${Y(1.1)}" stroke="${pc}" stroke-width="${n(w * rx)}" fill="none"/>`)
        .join("");
    }
    case "dapple": {
      let s = "";
      for (let row = -1; row <= 1; row++)
        for (let col = -3; col <= 3; col++) {
          const u = col * 0.28 + (row % 2 ? 0.14 : 0);
          s += `<circle cx="${X(u)}" cy="${Y(row * 0.45 - 0.1)}" r="1.3" fill="${pc}" stroke="none"/>`;
        }
      return s;
    }
    case "patches":
      return `<ellipse cx="${X(-0.5)}" cy="${Y(-0.3)}" rx="${n(0.4 * rx)}" ry="${n(0.5 * ry)}" fill="${pc}" stroke="none"/><ellipse cx="${X(0.45)}" cy="${Y(0.25)}" rx="${n(0.3 * rx)}" ry="${n(0.38 * ry)}" fill="${pc}" stroke="none"/>`;
    case "zigzag":
      return `<path d="M${X(-1)} ${Y(-0.1)} L${X(-0.6)} ${Y(-0.45)} L${X(-0.2)} ${Y(0.05)} L${X(0.2)} ${Y(-0.45)} L${X(0.6)} ${Y(0.05)} L${X(1)} ${Y(-0.35)}" fill="none" stroke="${pc}" stroke-width="3"/>`;
    case "stars":
      return [[-0.55, -0.35, 2.6], [0.2, -0.55, 2], [0.5, 0.25, 2.2], [-0.3, 0.35, 1.7]]
        .map(([u, v, r]) => star(cx + u * rx, cy + v * ry, r, pc))
        .join("");
    case "heart":
      return heartPath(cx + 0.25 * rx, cy + 0.2 * ry, 3, pc);
    case "waves":
      return [-0.45, 0.05, 0.55]
        .map((v) => `<path d="M${X(-1)} ${Y(v)} q3 -3 6 0 t6 0 t6 0 t6 0 t6 0 t6 0" fill="none" stroke="${pc}" stroke-width="2"/>`)
        .join("");
    case "cracks":
      return `<path d="M${X(-0.9)} ${Y(-0.2)} l4 2 l3 -3 l4 3 l4 -2 M${X(-0.2)} ${Y(0.5)} l3 -3 l4 1 l3 -3 M${X(0.2)} ${Y(-0.7)} l2 3 l-2 3" fill="none" stroke="${pc}" stroke-width="1.8"/>`;
    case "pixels":
      return [[-0.6, -0.5], [-0.3, 0.2], [0.1, -0.3], [0.5, 0.3], [0.65, -0.45], [-0.85, 0.35]]
        .map(([u, v]) => `<rect x="${X(u)}" y="${Y(v)}" width="3" height="3" fill="${pc}" stroke="none"/>`)
        .join("");
    case "rivets":
      return [[-0.75, -0.55], [-0.75, 0.55], [0.75, -0.55], [0.75, 0.55], [0, -0.75], [0, 0.75]]
        .map(([u, v]) => `<circle cx="${X(u)}" cy="${Y(v)}" r="1.3" fill="${pc}" stroke="none"/>`)
        .join("");
    case "aurora":
      return [
        [pc, -0.5],
        ["#c9a0ff", 0],
        ["#7fd8ff", 0.5],
      ]
        .map(([col, v]) => `<path d="M${X(-1.1)} ${Y(v as number)} q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="${col}" stroke-width="3.5" stroke-opacity="0.85"/>`)
        .join("");
    case "speckles":
      return [[-0.7, -0.3], [-0.4, 0.3], [-0.2, -0.6], [0.05, 0.05], [0.3, -0.35], [0.45, 0.45], [0.7, -0.1], [-0.55, 0.65], [0.15, 0.6], [-0.1, -0.2]]
        .map(([u, v]) => `<circle cx="${X(u)}" cy="${Y(v)}" r="0.9" fill="${pc}" stroke="none"/>`)
        .join("");
    case "glowdots":
      return [[-0.55, -0.3], [0.1, -0.55], [0.5, 0.15], [-0.2, 0.4]]
        .map(([u, v]) => `<circle cx="${X(u)}" cy="${Y(v)}" r="3.4" fill="${pc}" fill-opacity="0.35" stroke="none"/><circle cx="${X(u)}" cy="${Y(v)}" r="1.7" fill="${pc}" stroke="none"/>`)
        .join("");
    case "scribble":
      return `<path d="M${X(-0.9)} ${Y(-0.3)} q3 -5 5 0 q2 5 5 0 q3 -5 5 0 M${X(-0.6)} ${Y(0.4)} q2 -4 4 0 q2 4 4 0" fill="none" stroke="${pc}" stroke-width="1.5"/>`;
    case "diamonds":
      return [[-0.5, -0.2], [0.15, 0.2], [0.65, -0.35]]
        .map(([u, v]) => {
          const x = cx + u * rx;
          const y = cy + v * ry;
          return `<path d="M${n(x)} ${n(y - 3.5)} L${n(x + 2.5)} ${n(y)} L${n(x)} ${n(y + 3.5)} L${n(x - 2.5)} ${n(y)} Z" fill="${pc}" stroke="none"/>`;
        })
        .join("");
    case "snowflakes":
      return [[-0.5, -0.35], [0.25, -0.5], [0.4, 0.35], [-0.25, 0.4]]
        .map(([u, v]) => {
          const x = cx + u * rx;
          const y = cy + v * ry;
          return `<path d="M${n(x - 3)} ${n(y)} h6 M${n(x - 1.5)} ${n(y - 2.6)} l3 5.2 M${n(x + 1.5)} ${n(y - 2.6)} l-3 5.2" fill="none" stroke="${pc}" stroke-width="1.3"/>`;
        })
        .join("");
    case "speaker":
      return "";
  }
}

// ---------- faces ----------

function eye(kind: Eyes, side: 0 | 1, [x, y]: P, r: number, c: Colors, species: BabySpecies): string {
  const line = c.line;
  const white = (rr: number) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rr)}" ry="${n(rr * 1.12)}" fill="#ffffff" stroke="${line}" stroke-width="1.8"/>`;
  const shine = (rr: number) => `<circle cx="${n(x + rr * 0.42)}" cy="${n(y - rr * 0.3)}" r="${n(rr * 0.24)}" fill="#ffffff"/>`;
  const pupil = (rr: number, dx = 0.2, dy = 0.15) =>
    species === "goat"
      ? `<ellipse cx="${n(x + rr * dx * 0.5)}" cy="${n(y + rr * dy * 0.5)}" rx="${n(rr * 0.66)}" ry="${n(rr * 0.74)}" fill="#1b1b1b"/>`
      : `<circle cx="${n(x + rr * dx)}" cy="${n(y + rr * dy)}" r="${n(rr * 0.56)}" fill="#1b1b1b"/>`;
  const closed = `<path d="M${n(x - r)} ${n(y + 1)} Q${n(x)} ${n(y - r * 1.3)} ${n(x + r)} ${n(y + 1)}" fill="none" stroke="${line}" stroke-width="2.2"/>`;
  switch (kind) {
    case "round":
      return white(r) + pupil(r) + shine(r);
    case "big": {
      const R = r * 1.18;
      return white(R) + `<circle cx="${n(x + R * 0.12)}" cy="${n(y + R * 0.12)}" r="${n(R * 0.66)}" fill="#1b1b1b"/>` + shine(R) + `<circle cx="${n(x - R * 0.2)}" cy="${n(y + R * 0.4)}" r="${n(R * 0.13)}" fill="#ffffff"/>`;
    }
    case "sleepy":
      return (
        white(r) + pupil(r, 0.15, 0.4) +
        `<path d="M${n(x - r - 0.4)} ${n(y + 0.6)} A${n(r + 0.4)} ${n(r * 1.12 + 0.4)} 0 0 1 ${n(x + r + 0.4)} ${n(y + 0.6)} Z" fill="${c.body}" stroke="${line}" stroke-width="1.8"/>`
      );
    case "happy":
      return closed;
    case "wink":
      return side === 0 ? white(r) + pupil(r) + shine(r) : closed;
    case "determined": {
      const brow = side === 0
        ? `M${n(x - r)} ${n(y - r * 1.75)} L${n(x + r)} ${n(y - r * 1.2)}`
        : `M${n(x - r)} ${n(y - r * 1.2)} L${n(x + r)} ${n(y - r * 1.75)}`;
      return white(r) + pupil(r) + shine(r) + `<path d="${brow}" fill="none" stroke="${line}" stroke-width="2.2"/>`;
    }
    case "shy":
      return white(r * 0.92) + pupil(r * 0.92, -0.2, 0.38);
    case "star":
      return white(r * 1.1) + star(x + r * 0.1, y + r * 0.1, r * 0.85, "#ffb800", "#7a4a00") + `<circle cx="${n(x + r * 0.5)}" cy="${n(y - r * 0.45)}" r="${n(r * 0.22)}" fill="#ffffff"/>`;
    case "glitch":
      return white(r) + pupil(r) + shine(r);
    case "bead":
      return `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r * 0.8)}" ry="${n(r * 1.05)}" fill="#1b1b1b"/><circle cx="${n(x + r * 0.3)}" cy="${n(y - r * 0.4)}" r="${n(r * 0.28)}" fill="#ffffff"/>`;
  }
}

/** Bolt-babies have glowing eyes on a little screen. */
function screenEye(kind: Eyes, side: 0 | 1, [x, y]: P, g: string): string {
  const oval = (rx: number, ry: number) => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${rx}" ry="${ry}" fill="${g}" stroke="none"/>`;
  const arc = `<path d="M${n(x - 2.6)} ${n(y + 1.2)} Q${n(x)} ${n(y - 2.8)} ${n(x + 2.6)} ${n(y + 1.2)}" fill="none" stroke="${g}" stroke-width="1.8"/>`;
  switch (kind) {
    case "big":
      return oval(3, 3.7) + `<circle cx="${n(x + 1)}" cy="${n(y - 1.2)}" r="0.9" fill="#ffffff"/>`;
    case "sleepy":
      return `<path d="M${n(x - 2.6)} ${n(y + 0.5)} h5.2" fill="none" stroke="${g}" stroke-width="1.8"/>`;
    case "happy":
      return arc;
    case "wink":
      return side === 0 ? oval(2.3, 3) : arc;
    case "determined":
      return oval(2.3, 2.8) + `<path d="M${n(x - 2.6)} ${n(y - (side === 0 ? 4.6 : 3.4))} L${n(x + 2.6)} ${n(y - (side === 0 ? 3.4 : 4.6))}" fill="none" stroke="${g}" stroke-width="1.5"/>`;
    case "shy":
      return `<ellipse cx="${n(x - 0.5)}" cy="${n(y + 1)}" rx="1.8" ry="2.2" fill="${g}" stroke="none"/>`;
    case "star":
      return star(x, y, 3.3, g);
    case "glitch":
      return side === 0 ? `<rect x="${n(x - 2.4)}" y="${n(y - 2.4)}" width="4.8" height="4.8" fill="${g}" stroke="none"/>` : oval(2.3, 3);
    case "round":
    case "bead":
      return oval(2.3, 3);
  }
}

const MOUTH_DARK = "#8a2a3a";

function mouth(kind: Mouth, [x, y]: P, c: Colors, species: BabySpecies): string {
  if (species === "ptero") {
    const ln = `stroke="${c.accentLine}"`;
    if (kind === "open" || kind === "o" || kind === "bleat")
      return `<path d="M43 28 L57 28.3 L43 31.5 Z" fill="${MOUTH_DARK}" ${ln} stroke-width="1.5"/>`;
    const base = `<path d="M43.5 28.6 Q50 ${kind === "grin" || kind === "smile" ? 30 : 28.6} 57 28.3" fill="none" ${ln} stroke-width="1.6"/>`;
    return kind === "tongue" ? base + `<ellipse cx="47" cy="30.6" rx="1.8" ry="1.6" fill="#ff7aa8" stroke="none"/>` : base;
  }
  const s = `stroke="${c.line}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`;
  const X = (d: number) => n(x + d);
  const Y = (d: number) => n(y + d);
  switch (kind) {
    case "smile":
      return `<path d="M${X(-3.5)} ${Y(-1)} Q${X(0)} ${Y(2.5)} ${X(3.5)} ${Y(-1)}" fill="none" ${s}/>`;
    case "open":
      return `<path d="M${X(-3.5)} ${Y(-1.5)} Q${X(0)} ${Y(5)} ${X(3.5)} ${Y(-1.5)} Z" fill="${MOUTH_DARK}" ${s}/>`;
    case "grin":
      return `<path d="M${X(-4)} ${Y(-1.5)} Q${X(0)} ${Y(5)} ${X(4)} ${Y(-1.5)} Z" fill="${MOUTH_DARK}" ${s}/><path d="M${X(-3)} ${Y(-1)} L${X(3)} ${Y(-1)} L${X(2.5)} ${Y(0.7)} L${X(-2.5)} ${Y(0.7)} Z" fill="#ffffff"/>`;
    case "tongue":
      return `<path d="M${X(-3.5)} ${Y(-1)} Q${X(0)} ${Y(2.5)} ${X(3.5)} ${Y(-1)}" fill="none" ${s}/><ellipse cx="${X(1)}" cy="${Y(2.3)}" rx="1.8" ry="2.2" fill="#ff7aa8" stroke="${c.line}" stroke-width="1.1"/>`;
    case "tooth":
      return `<rect x="${X(-1.3)}" y="${Y(0.2)}" width="2.6" height="2.8" rx="0.5" fill="#ffffff" stroke="${c.line}" stroke-width="1"/><path d="M${X(-3.5)} ${Y(-1)} Q${X(0)} ${Y(2.2)} ${X(3.5)} ${Y(-1)}" fill="none" ${s}/>`;
    case "smirk":
      return `<path d="M${X(-3)} ${Y(0)} Q${X(1)} ${Y(1.8)} ${X(4)} ${Y(-2)}" fill="none" ${s}/>`;
    case "o":
      return `<ellipse cx="${X(0)}" cy="${Y(0.5)}" rx="1.6" ry="2" fill="${MOUTH_DARK}" stroke="${c.line}" stroke-width="1.5"/>`;
    case "flat":
      return `<path d="M${X(-3)} ${Y(0)} L${X(3)} ${Y(0)}" fill="none" ${s}/>`;
    case "bleat":
      return `<ellipse cx="${X(0)}" cy="${Y(0.8)}" rx="3" ry="3.4" fill="${MOUTH_DARK}" stroke="${c.line}" stroke-width="1.6"/><ellipse cx="${X(0)}" cy="${Y(2.4)}" rx="1.8" ry="1.2" fill="#ff7aa8"/>`;
    case "teeth": {
      // A long mouth seam with a row of soft felt teeth hanging from it (Rocco).
      const teeth = [[-6, 1.4], [-2, 1.9], [2, 1.6], [5.6, 0.2]]
        .map(([dx, dy]) => `<path d="M${X(dx - 1.7)} ${Y(dy - 0.4)} Q${X(dx)} ${Y(dy + 2.6)} ${X(dx + 1.7)} ${Y(dy - 0.4)} Z" fill="#fbf4e4" stroke="#c9b490" stroke-width="0.7"/>`)
        .join("");
      return `<path d="M${X(-9)} ${Y(0.5)} Q${X(0)} ${Y(3)} ${X(8)} ${Y(-2)}" fill="none" ${s}/>` + teeth;
    }
  }
}

function face(art: BabyArt, g: Geo, c: Colors, species: BabySpecies, withMouth = true): string {
  const [cx, cy] = g.cheek;
  let s = `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="3.2" ry="2" fill="#ff7aa8" opacity="0.55"/>`;
  if (art.freckles)
    s += `<g fill="${darken(c.body, 0.35)}"><circle cx="${n(cx - 2)}" cy="${n(cy - 1.5)}" r="0.8"/><circle cx="${n(cx + 1)}" cy="${n(cy - 2.4)}" r="0.8"/><circle cx="${n(cx + 1.5)}" cy="${n(cy + 0.4)}" r="0.8"/></g>`;
  const eyeFn = (side: 0 | 1) =>
    species === "bolt" ? screenEye(art.eyes, side, g.eyes[side], c.glow) : eye(art.eyes, side, g.eyes[side], g.eyeR, c, species);
  return s + eyeFn(0) + eyeFn(1) + (withMouth ? mouth(art.mouth, g.mouth, c, species) : "");
}

// ---------- worn items ----------

type Slot = "behind" | "onBack" | "neck" | "chin" | "eyes" | "head" | "held" | "above";

const SLOT: Record<Wear, Slot> = {
  leaf: "head", hibiscus: "head", fernSprig: "head", leafHeadband: "head", sweatband: "head",
  coconutHelmet: "head", hardhat: "head", sockHat: "head", headphones: "head", bubbleHelmet: "above",
  beanie: "head", earmuffs: "head", bow: "head", alpineHat: "head", nightcap: "head", bobbleHat: "head",
  tiara: "head", shellHat: "head", pirateHat: "head", cloudHat: "head", propCap: "head", captainHat: "head",
  moonClip: "head", flowerCrown: "head", bandage: "head", crown: "head",
  glasses: "eyes", sunglasses: "eyes", goggles: "eyes", aviator: "eyes", snorkel: "eyes", eyepatch: "eyes",
  lei: "neck", vineScarf: "neck", scarf: "neck", tartanScarf: "neck", bowtie: "neck", pearls: "neck",
  seaweed: "neck", icebeard: "chin", boa: "neck", bell: "neck", bandana: "neck",
  leafSnack: "held", pebble: "held", leafUmbrella: "held", wrench: "held", cookie: "held", mug: "held",
  bucket: "held", pencil: "held", clover: "held",
  smoke: "above", firefly: "above", steam: "above", notes: "above", sparkles: "above", bubbles: "above",
  spout: "above", mist: "above", rainCloud: "above",
  cape: "behind", coral: "onBack", surfboard: "behind", ribbon: "onBack",
};

const at = ([x, y]: P, s: number, inner: string) =>
  `<g transform="translate(${n(x)} ${n(y)})${s !== 1 ? ` scale(${Math.round(s * 100) / 100})` : ""}">${inner}</g>`;

function cloud(fill: string, stroke: string): string {
  return `<path d="M-10 2 Q-13 -4 -7 -5 Q-6 -11 0 -10 Q6 -12 7 -5 Q13 -4 10 2 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`;
}

function wearSvg(w: Wear, g: Geo, c: Colors, wc: string | undefined): string {
  const hs = g.headW / 24;
  const head = (inner: string) => at(g.headTop, hs, inner);
  const [e0, e1] = g.eyes;
  const r = g.eyeR;
  switch (w) {
    // --- head ---
    case "leaf":
      return head(`<path d="M-2 2 Q-6 -9 6 -13 Q8 -3 -2 2 Z" fill="#6cc04a" stroke="#2f7d32" stroke-width="1.5"/><path d="M-1 0 Q2 -6 5 -11" fill="none" stroke="#2f7d32" stroke-width="1.1"/>`);
    case "hibiscus": {
      const petals = [0, 72, 144, 216, 288]
        .map((a) => { const t = (a * Math.PI) / 180; return `<circle cx="${n(-10 + 3 * Math.cos(t))}" cy="${n(5 + 3 * Math.sin(t))}" r="2.6"/>`; })
        .join("");
      return head(`<g fill="#ff4f7a" stroke="#b3123e" stroke-width="1">${petals}</g><circle cx="-10" cy="5" r="1.5" fill="#ffe066"/>`);
    }
    case "fernSprig":
      return head(
        `<path d="M-1 3 Q-2 -5 -8 -11 M1 3 Q3 -5 9 -9" fill="none" stroke="#2f7d32" stroke-width="1.5"/>` +
          [[-3, -2, -40], [-5, -6, -50], [-7, -9, -60], [3, -2, 40], [5, -5, 50], [7, -8, 60], [-1, 0, -20], [1.5, 0, 20]]
            .map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="3" transform="rotate(${a} ${x} ${y})" fill="#7ccf5a" stroke="none"/>`)
            .join(""),
      );
    case "leafHeadband":
      return head(`<path d="M-12 5 Q0 0 12 5" fill="none" stroke="#6b8e23" stroke-width="3"/><path d="M-12 5 Q-18 -2 -13 -6 Q-10 0 -12 5 Z M12 5 Q18 -2 13 -6 Q10 0 12 5 Z" fill="#7ccf5a" stroke="#2f7d32" stroke-width="1.2"/>`);
    case "sweatband":
      return head(`<path d="M-12 6 Q0 1 12 6" fill="none" stroke="${c.line}" stroke-width="6"/><path d="M-12 6 Q0 1 12 6" fill="none" stroke="${wc ?? "#e84a5f"}" stroke-width="4"/><path d="M-11 6 Q0 1.6 11 6" fill="none" stroke="#ffffff" stroke-width="1"/>`);
    case "coconutHelmet":
      return head(`<path d="M-13 6 Q-14 -10 0 -10 Q14 -10 13 6 Z" fill="#7a4a24" stroke="#3e2410" stroke-width="2"/><path d="M-12 5 L12 5" stroke="#fff3d6" stroke-width="2"/><path d="M-7 -4 l2 3 M0 -7 l1 3 M6 -4 l-1 3 M-3 -1 l1 2" fill="none" stroke="#a0703c" stroke-width="1.2"/>`);
    case "hardhat": {
      const col = wc ?? "#ffd23f";
      return head(`<path d="M-11 3 Q-11 -9 0 -9 Q11 -9 11 3 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.8"/><rect x="-14" y="1.5" width="28" height="4" rx="2" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.8"/><path d="M0 -9 L0 1.5" stroke="${darken(col, 0.5)}" stroke-width="1.5"/>`);
    }
    case "sockHat":
      return head(`<path d="M-10 5 Q-11 -6 -3 -9 L4 -9 Q11 -9 13 -4 Q15 1 10 1 Q8 -3 4 -2 L9 5 Z" fill="#ffffff" stroke="${c.line}" stroke-width="1.6"/><path d="M-10 1 L9 1 M-9 -3 L4 -4 M-6 -7 L5 -7.5" fill="none" stroke="#3a86ff" stroke-width="2"/>`);
    case "headphones": {
      const col = wc ?? "#3a86ff";
      return head(`<path d="M-12 7 Q-12 -9 0 -9 Q12 -9 12 7" fill="none" stroke="#2b2b3a" stroke-width="2.6"/><rect x="-15" y="3" width="6" height="10" rx="3" fill="${col}" stroke="#2b2b3a" stroke-width="1.6"/><rect x="9" y="3" width="6" height="10" rx="3" fill="${col}" stroke="#2b2b3a" stroke-width="1.6"/>`);
    }
    case "beanie": {
      const col = wc ?? "#4f8cff";
      return head(`<path d="M-11 5 Q-12 -8 0 -9 Q12 -8 11 5 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.6"/><rect x="-12.5" y="1" width="25" height="5.5" rx="2.7" fill="${lighten(col, 0.3)}" stroke="${darken(col, 0.5)}" stroke-width="1.6"/><circle cx="0" cy="-9.5" r="2.6" fill="#ffffff" stroke="${darken(col, 0.5)}" stroke-width="1.2"/>`);
    }
    case "bobbleHat": {
      const col = wc ?? "#ff6b6b";
      return head(`<path d="M-11 5 Q-12 -8 0 -9 Q12 -8 11 5 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.6"/><path d="M-11 -1 Q0 -4 11 -1 M-8 -5.5 Q0 -8 8 -5.5" fill="none" stroke="#ffffff" stroke-width="1.8"/><rect x="-12.5" y="1" width="25" height="5.5" rx="2.7" fill="#ffffff" stroke="${darken(col, 0.5)}" stroke-width="1.6"/><circle cx="0" cy="-11" r="4.2" fill="#ffffff" stroke="${darken(col, 0.5)}" stroke-width="1.4"/>`);
    }
    case "earmuffs": {
      const col = wc ?? "#e84a5f";
      return head(`<path d="M-12 9 Q-12 -6 0 -6 Q12 -6 12 9" fill="none" stroke="${darken(col, 0.3)}" stroke-width="2.4"/><circle cx="-12.5" cy="9" r="4.6" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.4"/><circle cx="12.5" cy="9" r="4.6" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.4"/>`);
    }
    case "bow": {
      const col = wc ?? "#ff5fa2";
      return head(`<g transform="translate(-8 2) rotate(-20)"><path d="M0 0 L-7 -5 L-7 5 Z M0 0 L7 -5 L7 5 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.4"/><circle r="2" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.2"/></g>`);
    }
    case "alpineHat": {
      const col = wc ?? "#3f8f4a";
      return head(`<path d="M2 -3 Q11 -11 13 -17 Q8 -10 0 -5 Z" fill="#e84a5f" stroke="#8a1c2c" stroke-width="1"/><ellipse cx="0" cy="2" rx="13" ry="3" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.5"/><path d="M-8 2 Q-7 -8 0 -8 Q7 -8 8 2 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.5"/><path d="M-8 -1 L8 -1" stroke="${darken(col, 0.4)}" stroke-width="2"/>`);
    }
    case "nightcap": {
      const col = wc ?? "#5b4bb7";
      return head(`<path d="M-11 5 Q-11 -6 -2 -8 Q8 -10 14 -3 Q16 2 15 7 Q12 -1 8 -2 Q10 2 11 5 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.5"/><rect x="-12" y="2" width="24" height="5" rx="2.5" fill="#ffffff" stroke="${darken(col, 0.5)}" stroke-width="1.4"/><circle cx="15" cy="8.5" r="3" fill="#ffffff" stroke="${darken(col, 0.5)}" stroke-width="1.2"/><circle cx="-4" cy="-3" r="0.9" fill="#fff59d"/><circle cx="5" cy="-5" r="0.9" fill="#fff59d"/>`);
    }
    case "tiara":
      return head(`<path d="M-9 3 L-6 -6 L-3 0 L0 -11 L3 0 L6 -6 L9 3 Z" fill="#bff4ff" stroke="#3f8fb5" stroke-width="1.5"/><circle cx="0" cy="-2" r="1.7" fill="#ff8ad8" stroke="#a0126e" stroke-width="0.8"/>`);
    case "shellHat":
      return head(`<path d="M-11 4 Q-12 -10 0 -12 Q12 -10 11 4 Z" fill="#ffc2c2" stroke="#c0505a" stroke-width="1.5"/><path d="M0 4 L-8 -8 M0 4 L-3 -11 M0 4 L3 -11 M0 4 L8 -8" fill="none" stroke="#e07a7a" stroke-width="1.2"/><ellipse cx="0" cy="4" rx="3.5" ry="1.8" fill="#ffc2c2" stroke="#c0505a" stroke-width="1.2"/>`);
    case "pirateHat":
      return head(`<path d="M-15 4 Q-11 -11 0 -7 Q11 -11 15 4 Q0 0 -15 4 Z" fill="#2b2b3a" stroke="#111118" stroke-width="1.5"/><path d="M-13 2.2 Q0 -1.5 13 2.2" fill="none" stroke="#ffd23f" stroke-width="1.2"/>` + heartPath(0, -3, 2, "#ffffff"));
    case "cloudHat":
      return head(`<g transform="translate(0 -1)">${cloud("#ffffff", "#9fbfe0")}</g>`);
    case "propCap":
      return head(`<path d="M8 3 L16 4.5" stroke="#2b5fb4" stroke-width="3"/><path d="M-10 4 Q-10 -7 0 -7 Q10 -7 10 4 Z" fill="#ff5d5d" stroke="${c.line}" stroke-width="1.5"/><path d="M0 -7 Q10 -7 10 4 L0 4 Z" fill="#3a86ff" stroke="none"/><path d="M-10 4 Q-10 -7 0 -7 Q10 -7 10 4 Z M0 -7 L0 4" fill="none" stroke="${c.line}" stroke-width="1.5"/><path d="M0 -7 L0 -11" stroke="${c.line}" stroke-width="1.5"/><ellipse cx="-5" cy="-11.5" rx="5" ry="1.6" fill="#ffd23f" stroke="${c.line}" stroke-width="1.2"/><ellipse cx="5" cy="-11.5" rx="5" ry="1.6" fill="#6bd36b" stroke="${c.line}" stroke-width="1.2"/>`);
    case "captainHat":
      return head(`<path d="M-12 -1 Q-13 -10 0 -11 Q13 -10 12 -1 Z" fill="#ffffff" stroke="#1b2550" stroke-width="1.5"/><rect x="-11" y="-2" width="22" height="6" rx="2" fill="#2b3a67" stroke="#1b2550" stroke-width="1.5"/><path d="M2 4 Q12 4 15 7.5 Q8 8.5 2 6 Z" fill="#1b1b1b"/><circle cx="0" cy="1" r="2.2" fill="#ffd23f" stroke="#a36b00" stroke-width="0.8"/>`);
    case "moonClip":
      return head(`<g transform="translate(-9 3)"><path d="M0 -5 A5 5 0 1 0 0 5 A3.8 3.8 0 1 1 0 -5 Z" fill="#ffe066" stroke="#c9a227" stroke-width="1.2"/></g>`);
    case "flowerCrown":
      return head(
        `<path d="M-11 4 Q0 -2 11 4" fill="none" stroke="#4caf50" stroke-width="2"/>` +
          [[-9, 3, "#ffffff"], [-3.5, 0.5, "#ffb3d9"], [2.5, 0.3, "#ffffff"], [8.5, 2.5, "#ffb3d9"]]
            .map(([x, y, col]) => `<g transform="translate(${x} ${y})" fill="${col}" stroke="#c98aa5" stroke-width="0.6"><circle cx="0" cy="-1.8" r="1.7"/><circle cx="1.8" cy="0" r="1.7"/><circle cx="0" cy="1.8" r="1.7"/><circle cx="-1.8" cy="0" r="1.7"/><circle r="1.2" fill="#ffd23f" stroke="none"/></g>`)
            .join(""),
      );
    case "bandage":
      return head(`<g transform="translate(-2 1.5)" fill="#ffd9b0" stroke="#c98a5a" stroke-width="1"><rect x="-5" y="-1.8" width="10" height="3.6" rx="1.2" transform="rotate(35)"/><rect x="-5" y="-1.8" width="10" height="3.6" rx="1.2" transform="rotate(-35)"/></g>`);
    case "crown":
      return head(`<path d="M-8 4 L-9 -6 L-4 -2 L0 -10 L4 -2 L9 -6 L8 4 Z" fill="#ffd23f" stroke="#a36b00" stroke-width="1.5"/><circle cx="0" cy="-10" r="1.4" fill="#ff5fa2"/><circle cx="-9" cy="-6" r="1.2" fill="#3ef0d0"/><circle cx="9" cy="-6" r="1.2" fill="#3ef0d0"/>`);

    // --- eyes ---
    case "glasses":
      return `<g fill="none" stroke="#c08a00" stroke-width="1.8"><circle cx="${n(e0[0])}" cy="${n(e0[1])}" r="${n(r + 1.8)}" fill="#ffffff" fill-opacity="0.15"/><circle cx="${n(e1[0])}" cy="${n(e1[1])}" r="${n(r + 1.8)}" fill="#ffffff" fill-opacity="0.15"/><path d="M${n(e0[0] + r + 1.8)} ${n(e0[1])} Q${n((e0[0] + e1[0]) / 2)} ${n(e0[1] - 2)} ${n(e1[0] - r - 1.8)} ${n(e1[1])}"/></g>`;
    case "sunglasses": {
      const lens = ([x, y]: P) => `<rect x="${n(x - r - 1.6)}" y="${n(y - r)}" width="${n(2 * r + 3.2)}" height="${n(2 * r)}" rx="${n(r * 0.8)}" fill="#1b1b2b"/>`;
      return lens(e0) + lens(e1) + `<path d="M${n(e0[0] + r)} ${n(e0[1] - r * 0.4)} L${n(e1[0] - r)} ${n(e1[1] - r * 0.4)}" stroke="#1b1b2b" stroke-width="1.6"/><path d="M${n(e0[0] - 1)} ${n(e0[1] - r * 0.4)} l2 -1.2 M${n(e1[0] - 1)} ${n(e1[1] - r * 0.4)} l2 -1.2" stroke="#ffffff" stroke-width="1.1"/>`;
    }
    case "goggles": {
      const x0 = e0[0] - r - 2;
      const w = e1[0] - e0[0] + 2 * r + 4;
      const h = 2 * r + 3;
      const y0 = e0[1] - h / 2;
      return `<path d="M${n(g.headC[0] - g.headR)} ${n(e0[1])} L${n(g.headC[0] + g.headR)} ${n(e0[1])}" stroke="#333a44" stroke-width="3"/><rect x="${n(x0)}" y="${n(y0)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2)}" fill="#ff9f1c" stroke="#5a3200" stroke-width="1.8"/><path d="M${n(x0 + 3)} ${n(y0 + 3)} l4 0" stroke="#fff3c4" stroke-width="1.5"/>`;
    }
    case "aviator":
      return `<path d="M${n(g.headC[0] - g.headR)} ${n(e0[1] - 1)} L${n(g.headC[0] + g.headR - 2)} ${n(e0[1] - 1)}" stroke="#7a4a24" stroke-width="2.4"/><g fill="#a7d8ff" fill-opacity="0.75" stroke="#7a4a24" stroke-width="1.8"><circle cx="${n(e0[0])}" cy="${n(e0[1])}" r="${n(r + 1.4)}"/><circle cx="${n(e1[0])}" cy="${n(e1[1])}" r="${n(r + 1.4)}"/></g><path d="M${n(e0[0] - 1.5)} ${n(e0[1] - 1.5)} l2 -1.5 M${n(e1[0] - 1.5)} ${n(e1[1] - 1.5)} l2 -1.5" stroke="#ffffff" stroke-width="1.1"/>`;
    case "snorkel": {
      const x0 = e0[0] - r - 2;
      const w = e1[0] - e0[0] + 2 * r + 4;
      const h = 2 * r + 4;
      const tx = e1[0] + r + 2;
      return `<path d="M${n(tx)} ${n(e1[1])} Q${n(tx + 4)} ${n(e1[1] - 4)} ${n(tx + 2)} ${n(e1[1] - 13)}" fill="none" stroke="#ffd23f" stroke-width="3"/><rect x="${n(tx)}" y="${n(e1[1] - 15)}" width="4" height="3" rx="1" fill="#ff8a3d"/><rect x="${n(x0)}" y="${n(e0[1] - h / 2)}" width="${n(w)}" height="${n(h)}" rx="${n(h / 2.4)}" fill="#bfefff" fill-opacity="0.45" stroke="#ffb020" stroke-width="2.2"/>`;
    }
    case "eyepatch":
      return `<path d="M${n(e1[0])} ${n(e1[1])} L${n(g.headC[0] - g.headR * 0.9)} ${n(g.headC[1] - g.headR * 0.75)}" stroke="#1b1b1b" stroke-width="1.4"/><ellipse cx="${n(e1[0])}" cy="${n(e1[1])}" rx="${n(r + 0.9)}" ry="${n(r + 0.6)}" fill="#1b1b1b"/>`;

    // --- neck ---
    case "lei": {
      const cols = ["#ff5fa2", "#ffd23f", "#ff8a3d", "#ffffff"];
      let s = "";
      for (let i = 0; i < 7; i++) {
        const dx = -8 + (i * 16) / 6;
        const dy = 2.5 * Math.cos((dx / 8) * 1.3);
        s += `<circle cx="${n(dx)}" cy="${n(dy)}" r="2.3" fill="${cols[i % cols.length]}" stroke="#b3123e" stroke-width="0.8"/>`;
      }
      return at(g.neck, 1, s);
    }
    case "vineScarf":
      return at(g.neck, 1, `<path d="M-9 0 Q-4 4 0 1 Q4 -2 9 1" fill="none" stroke="#3f8f3a" stroke-width="3"/><g fill="#7ccf5a" stroke="#2f7d32" stroke-width="1"><ellipse cx="-6" cy="3" rx="3" ry="1.6" transform="rotate(30 -6 3)"/><ellipse cx="3" cy="1" rx="3" ry="1.6" transform="rotate(-20 3 1)"/><ellipse cx="-10" cy="6" rx="3" ry="1.6" transform="rotate(70 -10 6)"/></g>`);
    case "scarf":
    case "tartanScarf": {
      const col = w === "tartanScarf" ? "#c0392b" : wc ?? "#3a86ff";
      const plaid = w === "tartanScarf"
        ? `<path d="M-5 -1 L-5 7 M2 0 L2 7 M-9 2 L9 2 M-12 6 L-6 9" fill="none" stroke="#1f5a3a" stroke-width="1.4"/><path d="M-2 -1 L-2 7 M-9 4.5 L9 4.5" fill="none" stroke="#ffd23f" stroke-width="0.7"/>`
        : `<path d="M-6 -0.5 L-6 6 M0 0.5 L0 7 M6 -0.5 L6 6" fill="none" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.8"/>`;
      return at(g.neck, 1, `<path d="M-6 2 L-15 6 L-13 11 L-3 6 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.4"/><path d="M-9 -2 Q0 4 9 -2 L9 3 Q0 9 -9 3 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.4"/>${plaid}`);
    }
    case "bowtie": {
      const col = wc ?? "#e84a5f";
      return at(g.neck, 1, `<path d="M0 0 L-6 -4 L-6 4 Z M0 0 L6 -4 L6 4 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.2"/><circle r="1.8" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1"/>`);
    }
    case "pearls": {
      let s = "";
      for (let i = 0; i < 7; i++) {
        const dx = -7.5 + (i * 15) / 6;
        s += `<circle cx="${n(dx)}" cy="${n(2.4 * Math.cos((dx / 7.5) * 1.3))}" r="1.7" fill="#ffffff" stroke="#b9a6d6" stroke-width="0.8"/>`;
      }
      return at(g.neck, 1, s);
    }
    case "seaweed":
      return at(g.neck, 1, `<path d="M-8 -1 Q0 3 8 -1" fill="none" stroke="#2f7d4a" stroke-width="2.6"/><path d="M-6 0 q-2 3 0 5 t0 5 M0 1.5 q2 3 0 5 t0 5 M6 0 q-2 3 0 5" fill="none" stroke="#3f9a5a" stroke-width="2.2"/>`);
    case "boa": {
      let s = "";
      for (let i = 0; i < 6; i++) s += `<circle cx="${n(-9 + i * 3.6)}" cy="${n(1.5 * Math.cos(i))}" r="3" fill="${i % 2 ? "#e6d2ff" : "#b388ff"}" stroke="#7a52c4" stroke-width="0.8"/>`;
      s += `<circle cx="-11" cy="5" r="2.6" fill="#b388ff" stroke="#7a52c4" stroke-width="0.8"/><circle cx="-12" cy="9" r="2.2" fill="#e6d2ff" stroke="#7a52c4" stroke-width="0.8"/>`;
      return at(g.neck, 1, s);
    }
    case "bell":
      return at(g.neck, 1, `<path d="M-7 -1 Q0 4 7 -1" fill="none" stroke="#e84a5f" stroke-width="3"/><g transform="translate(0 2)"><path d="M-3.2 4.5 Q-3.2 0 0 0 Q3.2 0 3.2 4.5 L4.2 6 L-4.2 6 Z" fill="#ffd23f" stroke="#a36b00" stroke-width="1.1"/><circle cx="0" cy="6.6" r="1" fill="#a36b00"/></g>`);
    case "bandana": {
      const col = wc ?? "#e84a5f";
      return at(g.neck, 1, `<path d="M-8 -2 Q0 1 8 -2 L1 8 Z" fill="${col}" stroke="${darken(col, 0.5)}" stroke-width="1.4"/><circle cx="-2" cy="1.5" r="0.8" fill="#ffffff"/><circle cx="2.5" cy="0.8" r="0.8" fill="#ffffff"/><circle cx="1" cy="4.5" r="0.8" fill="#ffffff"/>`);
    }
    case "icebeard":
      return at(g.chin, 1, `<path d="M-7 -1 L-5 8 L-3 0 Z M-3 0 L-0.5 12 L2 0 Z M2 0 L4.5 9 L6.5 -1 Z" fill="#e3f7ff" stroke="#7ab8d8" stroke-width="1.2"/>`);

    // --- held ---
    case "leafSnack":
      return at(g.hand, 1, `<path d="M0 0 Q4 -9 11 -7 Q10 -4 8 -4.5 Q9 -1 7 0 Q3 3 0 0 Z" fill="#7ccf5a" stroke="#2f7d32" stroke-width="1.2"/><path d="M1 -1 Q5 -4 9 -6" fill="none" stroke="#2f7d32" stroke-width="0.9"/>`);
    case "pebble":
      return at(g.hand, 1, `<ellipse cx="2" cy="-1" rx="3.6" ry="2.8" fill="#a7a9ac" stroke="#5f6266" stroke-width="1.2"/><circle cx="1" cy="-2" r="0.8" fill="#ffffff"/>`);
    case "leafUmbrella":
      return at(g.hand, 1, `<path d="M1 2 L1 -9" stroke="#6b4a2b" stroke-width="1.8"/><path d="M-8 -16 Q1 -1 10 -16 Q1 -12 -8 -16 Z" fill="#6cc04a" stroke="#2f7d32" stroke-width="1.4"/><path d="M1 -9 L1 -14" stroke="#2f7d32" stroke-width="1"/><path d="M-3 -21 q1 2 0 3 q-1 -1 0 -3 Z M5 -23 q1 2 0 3 q-1 -1 0 -3 Z" fill="#7ad0ff" stroke="#3a8fc0" stroke-width="0.7"/>`);
    case "wrench":
      return at(g.hand, 1, `<path d="M0 0 L7 -7" stroke="#5c6870" stroke-width="4"/><path d="M0 0 L7 -7" stroke="#b8c4cc" stroke-width="2.2"/><path d="M6 -11 Q11 -11 11 -6 L8.5 -6.5 L6.5 -8.5 Z" fill="#b8c4cc" stroke="#5c6870" stroke-width="1.2"/>`);
    case "cookie":
      return at(g.hand, 1, `<circle cx="2" cy="-2" r="4.2" fill="#d9a35b" stroke="#8a5a2b" stroke-width="1.2"/><circle cx="0.5" cy="-3" r="0.9" fill="#5a3a1a"/><circle cx="3.5" cy="-1" r="0.9" fill="#5a3a1a"/><circle cx="2.5" cy="-4.5" r="0.7" fill="#5a3a1a"/>`);
    case "mug":
      return at(g.hand, 1, `<path d="M5 -6 q3 0 3 2.5 q0 2.5 -3 2.5" fill="none" stroke="#8a1c2c" stroke-width="1.5"/><rect x="-3" y="-8" width="8" height="9" rx="1.5" fill="#e84a5f" stroke="#8a1c2c" stroke-width="1.3"/><ellipse cx="1" cy="-8" rx="4" ry="1.4" fill="#fff6e8" stroke="#8a1c2c" stroke-width="1"/><path d="M0 -11 q-1.5 -2 0 -4 M3 -11 q-1.5 -2 0 -4" fill="none" stroke="#c9c9c9" stroke-width="1.1"/>`);
    case "bucket":
      return at(g.hand, 1, `<path d="M-4 -7 Q1 -13 6 -7" fill="none" stroke="#5c6870" stroke-width="1.2"/><path d="M-4 -7 L6 -7 L5 1 L-3 1 Z" fill="#e84a5f" stroke="#8a1c2c" stroke-width="1.3"/><path d="M-4 -5 L6 -5" stroke="#ffd23f" stroke-width="1.3"/>`);
    case "pencil":
      return at(g.hand, 1, `<g transform="rotate(-35)"><rect x="-1.8" y="-11" width="3.6" height="12" fill="#ffd23f" stroke="#8a6a00" stroke-width="1"/><path d="M-1.8 1 L0 5 L1.8 1 Z" fill="#f3d2a2" stroke="#8a6a00" stroke-width="1"/><path d="M-0.6 3.6 L0 5 L0.6 3.6 Z" fill="#333333"/><rect x="-1.8" y="-13.5" width="3.6" height="2.5" rx="0.8" fill="#ff8ab8" stroke="#8a6a00" stroke-width="1"/></g>`);
    case "clover":
      return at(g.hand, 1, `<path d="M-1 0 L5 3" stroke="#2f7d32" stroke-width="1.3"/><g fill="#5cc45a" stroke="#2f7d32" stroke-width="0.8"><circle cx="6" cy="1.5" r="2"/><circle cx="8.5" cy="3.5" r="2"/><circle cx="6.5" cy="6" r="2"/><circle cx="4" cy="4" r="2"/></g>`);

    // --- above / around ---
    case "smoke":
      return at(g.above, 1, `<g fill="#d9d9d9" stroke="#8f8f8f" stroke-width="1"><circle cx="-3" cy="8" r="2.4"/><circle cx="1" cy="3.5" r="3.2"/><circle cx="5.5" cy="-1" r="2.3"/></g>`);
    case "firefly":
      return at(g.above, 1, `<circle cx="9" cy="4" r="5.5" fill="#fff59d" fill-opacity="0.45"/><ellipse cx="7.5" cy="1.5" rx="2" ry="1.4" fill="#ffffff" fill-opacity="0.85" stroke="#7a8a2a" stroke-width="0.7"/><ellipse cx="10.5" cy="1.5" rx="2" ry="1.4" fill="#ffffff" fill-opacity="0.85" stroke="#7a8a2a" stroke-width="0.7"/><ellipse cx="9" cy="4" rx="2.4" ry="1.8" fill="#ffe066" stroke="#7a6a00" stroke-width="1"/>`);
    case "steam":
      return at(g.above, 1, `<g fill="#ffffff" stroke="#9aa7b1" stroke-width="1"><circle cx="-7" cy="6" r="2.6"/><circle cx="-10" cy="1.5" r="2"/><circle cx="7" cy="6" r="2.6"/><circle cx="10" cy="1.5" r="2"/></g>`);
    case "notes":
      return at(g.above, 1, `<g fill="#2b2b3a" stroke="#2b2b3a" stroke-width="1.3"><path d="M-12 6 v-7 l5 -1.5 v7" fill="none"/><ellipse cx="-13" cy="6" rx="1.8" ry="1.3"/><ellipse cx="-8" cy="4.5" rx="1.8" ry="1.3"/><path d="M12 3 v-7" fill="none"/><path d="M12 -4 q3 1 2 4" fill="none"/><ellipse cx="11" cy="3" rx="1.8" ry="1.3"/></g>`);
    case "sparkles":
      return sparkle(7, 14, 3.6) + sparkle(59, 50, 3) + sparkle(5, 57, 2.4);
    case "bubbles":
      return at(g.above, 1, `<g fill="#bfefff" fill-opacity="0.6" stroke="#3a9fd0" stroke-width="1"><circle cx="9" cy="10" r="2"/><circle cx="12" cy="4" r="2.8"/><circle cx="9" cy="-2" r="1.6"/></g>`);
    case "spout":
      return at(g.above, 1, `<path d="M0 11 L0 1 M0 3 Q-5 -4 -9 5 M0 3 Q5 -4 9 5" fill="none" stroke="#7fd8ff" stroke-width="2.4"/><g fill="#7fd8ff"><circle cx="-9.5" cy="7.5" r="1.2"/><circle cx="9.5" cy="7.5" r="1.2"/><circle cx="0" cy="-0.5" r="1.4"/></g>`);
    case "mist":
      return `<g fill="#ffffff" fill-opacity="0.7" stroke="none"><ellipse cx="8" cy="60" rx="8" ry="3.5"/><ellipse cx="20" cy="62" rx="7" ry="2.5"/><ellipse cx="53" cy="61" rx="9" ry="3"/><ellipse cx="60" cy="40" rx="4" ry="2.5"/></g>`;
    case "rainCloud":
      return at(g.above, 1, `<path d="M-4 5 l-1 3 M1 5 l-1 3 M6 5 l-1 3" stroke="#4fb6ff" stroke-width="1.5"/><g transform="translate(1 -1) scale(0.85)">${cloud("#9aa3b5", "#5b6378")}</g>`);
    case "bubbleHelmet":
      return `<circle cx="${n(g.headC[0])}" cy="${n(g.headC[1])}" r="${n(g.headR + 5)}" fill="#bfefff" fill-opacity="0.25" stroke="#e8fbff" stroke-width="2"/><path d="M${n(g.headC[0] - g.headR)} ${n(g.headC[1] - 6)} Q${n(g.headC[0] - g.headR + 2)} ${n(g.headC[1] - g.headR - 1)} ${n(g.headC[0] - 4)} ${n(g.headC[1] - g.headR - 2)}" fill="none" stroke="#ffffff" stroke-width="2"/>`;

    // --- behind / on the back ---
    case "cape": {
      const [x, y] = g.back;
      return `<path d="M${x + 8} ${y - 1} Q${x - 10} ${y + 6} ${x - 10} ${y + 24} L${x + 12} ${y + 22} Z" fill="#7b3fc4" stroke="#3f1a73" stroke-width="1.8" stroke-linejoin="round"/><path d="M${x - 10} ${y + 24} L${x + 12} ${y + 22}" stroke="#ffd23f" stroke-width="2"/>`;
    }
    case "surfboard":
      return `<ellipse cx="14" cy="38" rx="4.5" ry="19" transform="rotate(-22 14 38)" fill="#ffd23f" stroke="#a36b00" stroke-width="1.8"/><path d="M8 22 L20 54" transform="rotate(-1 14 38)" stroke="#ff5d5d" stroke-width="2"/>`;
    case "coral":
      return at(g.back, 1, `<path d="M0 6 L0 -4 M0 0 L-5 -5 M0 -2 L4 -8 M-5 -5 L-6 -10 M4 -8 L7 -10" fill="none" stroke="#a0124e" stroke-width="4.4" stroke-linecap="round"/><path d="M0 6 L0 -4 M0 0 L-5 -5 M0 -2 L4 -8 M-5 -5 L-6 -10 M4 -8 L7 -10" fill="none" stroke="#ff5f8a" stroke-width="2.6" stroke-linecap="round"/><g transform="translate(-11 -6)"><path d="M-3 0 L-6 -2.5 L-6 2.5 Z" fill="#ffb020" stroke="#a35a00" stroke-width="0.8"/><ellipse cx="0" cy="0" rx="3.6" ry="2.4" fill="#ffb020" stroke="#a35a00" stroke-width="0.9"/><circle cx="1.5" cy="-0.5" r="0.6" fill="#1b1b1b"/></g>`);
    case "ribbon":
      return at(g.tail, 1, `<path d="M0 0 L-6 -4 L-6 4 Z M0 0 L6 -4 L6 4 Z" fill="#3a86ff" stroke="#1b3f80" stroke-width="1.2"/><path d="M0 0 q-3 6 0 10 q2 3 -1 6" fill="none" stroke="#3a86ff" stroke-width="1.6"/><circle r="1.6" fill="#3a86ff" stroke="#1b3f80" stroke-width="1"/>`);
  }
}

// ---------- compose ----------

export interface RenderOptions {
  /** Draw a single-colour silhouette (for the "not hatched yet" book slot). */
  silhouette?: string;
  /** Glowing spots to light up on the torso (Rocco's roar beam). */
  lights?: ReadonlyArray<readonly [number, number]>;
  /** Swap the mouth for a wide-open roar (Rocco's roar beam). */
  roar?: boolean;
}

const BEAM_GLOW = "#7df9ff";
const BEAM_EDGE = "#2bb8e0";

function torsoLight([x, y]: readonly [number, number]): string {
  return `<circle cx="${x}" cy="${y}" r="5" fill="${BEAM_GLOW}" opacity="0.45" stroke="none"/><circle cx="${x}" cy="${y}" r="2.4" fill="#ffffff" stroke="${BEAM_EDGE}" stroke-width="1"/>`;
}

/**
 * The goat kid's roar: the little mouth under its eyes (the chibi kid has no
 * snout) opens wide, with the beam spark just in front of it
 * (ROCCO_BEAM.beamFromGoat). Placed from the goat's own eyes and mouth.
 */
function goatRoarFace(g: Geo, c: Colors): string {
  const [mx, my] = g.mouth;
  const [bx, by] = ROCCO_BEAM.beamFromGoat;
  const brows = g.eyes
    .map(([x, y], i) => `<path d="M${x - 2.6} ${y - (i === 0 ? 5.6 : 4)} L${x + 2.6} ${y - (i === 0 ? 4 : 5.6)}" fill="none" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`)
    .join("");
  return (
    `<ellipse cx="${mx}" cy="${my + 1}" rx="4.4" ry="4.6" fill="${MOUTH_DARK}" stroke="${c.line}" stroke-width="2"/>` +
    `<ellipse cx="${mx}" cy="${my + 3.4}" rx="2.6" ry="1.5" fill="#ff7aa8" stroke="none"/>` +
    `<path d="M${mx - 3} ${my - 2.6} l1.4 2.4 l1.4 -2.4 Z M${mx + 0.4} ${my - 2.9} l1.4 2.4 l1.4 -2.4 Z" fill="#fbf4e4" stroke="#c9b490" stroke-width="0.7"/>` +
    brows +
    `<circle cx="${bx}" cy="${by}" r="5" fill="${BEAM_GLOW}" opacity="0.5" stroke="none"/><circle cx="${bx}" cy="${by}" r="2.6" fill="#ffffff" stroke="none"/>` +
    `<path d="M${g.above[0]} ${g.above[1] + 4} l2 -3 M${g.above[0] + 5} ${g.above[1] + 6} l3 -2.5" fill="none" stroke="${c.line}" stroke-width="1.6" stroke-linecap="round"/>`
  );
}

/** A wide-open roaring jaw over the snout, angry brows, and the beam's spark at the mouth. */
function roarFace(g: Geo, c: Colors, species: BabySpecies): string {
  if (species === "goat") return goatRoarFace(g, c);
  const tooth = (x: number, y: number, dir: 1 | -1) =>
    `<path d="M${x - 1.6} ${y} L${x} ${y + 2.8 * dir} L${x + 1.6} ${y} Z" fill="#fbf4e4" stroke="#c9b490" stroke-width="0.7"/>`;
  const brows = g.eyes
    .map(([x, y], i) => `<path d="M${x - 2.6} ${y - (i === 0 ? 4.6 : 3)} L${x + 2.6} ${y - (i === 0 ? 3 : 4.6)}" fill="none" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`)
    .join("");
  return (
    `<path d="M44 28.5 Q53 28 62.5 21 L62.5 34.5 Q54 37.5 44.5 31 Z" fill="${MOUTH_DARK}" stroke="${c.line}" stroke-width="2" stroke-linejoin="round"/>` +
    `<ellipse cx="53" cy="33.2" rx="4" ry="1.8" fill="#ff7aa8" stroke="none"/>` +
    tooth(48.5, 28.6, 1) + tooth(53, 27.7, 1) + tooth(57.5, 25.4, 1) + tooth(51, 34.4, -1) + tooth(56, 34.6, -1) +
    brows +
    `<circle cx="62" cy="27.5" r="5.5" fill="${BEAM_GLOW}" opacity="0.5" stroke="none"/><circle cx="62" cy="27.5" r="2.8" fill="#ffffff" stroke="none"/>` +
    `<path d="M50 4 l2 -3 M55 6 l3 -2.5 M59 9.5 l3.5 -1" fill="none" stroke="${c.line}" stroke-width="1.6" stroke-linecap="round"/>`
  );
}

/** Rocco's beam: a 32×24 strip that tiles left to right (no filters, old-Safari safe). */
export function renderBeam(comment: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="24" viewBox="0 0 32 24">
  <!-- ${comment} -->
  <rect x="0" y="1" width="32" height="22" fill="${BEAM_GLOW}" opacity="0.3"/><rect x="0" y="5" width="32" height="14" fill="${BEAM_GLOW}" opacity="0.75"/><rect x="0" y="8.5" width="32" height="7" fill="#ffffff"/><path d="M0 12 q8 -6 16 0 t16 0" fill="none" stroke="${BEAM_EDGE}" stroke-width="1.2" opacity="0.6"/><path d="M0 5 H32 M0 19 H32" stroke="${BEAM_EDGE}" stroke-width="1" opacity="0.6"/>
</svg>
`;
}

export function renderBaby(species: BabySpecies, art: BabyArt, comment: string, opts: RenderOptions = {}): string {
  const sil = opts.silhouette;
  const c: Colors = sil
    ? { body: sil, belly: sil, accent: sil, line: sil, shade: sil, bellyShade: sil, accentLine: sil, glow: sil, sil: true }
    : colorsFor(art);
  const g = geoFor(species, art.feature);
  const wear = sil ? [] : art.wear ?? [];
  const slot = (s: Slot) => wear.filter((w) => SLOT[w] === s && w !== "bubbleHelmet").map((w) => wearSvg(w, g, c, art.wearColor)).join("");
  const { cx, cy, rx, ry } = g.tb;
  const clip = g.clipRect
    ? `<rect x="${n(cx - rx)}" y="${n(cy - ry)}" width="${n(2 * rx)}" height="${n(2 * ry)}" rx="7"/>`
    : `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
  const pat = !sil && art.pattern && art.pattern !== "heart" ? pattern(art.pattern, g, art.patternColor ?? c.shade) : "";
  const bellyHeart = !sil && art.pattern === "heart" && species !== "bolt" ? pattern("heart", g, art.patternColor ?? c.accent) : "";

  const parts = [
    slot("behind"),
    `<g stroke="${c.line}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">`,
    g.drawBack(c),
    g.drawLegs(c),
    g.drawBody(c),
    pat ? `<g clip-path="url(#tb)">${pat}</g>` : "",
    sil ? "" : g.drawBelly(c, art),
    bellyHeart,
    slot("onBack"),
    g.drawFront(c),
    slot("neck"),
    g.drawHeadBack(c),
    g.drawHead(c),
    g.drawHeadFront(c),
    `</g>`,
    opts.lights ? opts.lights.map(torsoLight).join("") : "",
    sil ? "" : opts.roar ? face({ ...art, mouth: "flat" }, g, c, species, false) + roarFace(g, c, species) : face(art, g, c, species),
    slot("chin"),
    slot("eyes"),
    slot("head"),
    wear.indexOf("bubbleHelmet") >= 0 ? wearSvg("bubbleHelmet", g, c, art.wearColor) : "",
    slot("held"),
    slot("above"),
  ].join("");

  const size = art.size ?? 1;
  const inner = size !== 1 ? `<g transform="translate(32 64) scale(${size}) translate(-32 -64)">${parts}</g>` : parts;
  const defs = pat ? `<defs><clipPath id="tb">${clip}</clipPath></defs>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">\n  <!-- ${comment} -->\n  ${defs}${inner}\n</svg>\n`;
}

// ---------- eggs ----------

const EGG_PATH = "M22 2 C36 2 42 26 42 34 C42 45 33 50 22 50 C11 50 2 45 2 34 C2 26 8 2 22 2 Z";
const CRACK = "0 29 5 24 10 30 15 24 20 30 25 24 30 30 35 24 40 30 44 26";

export interface EggStyle { fill: string; stroke: string; deco: string }

export const EGG_STYLES: Record<string, EggStyle> = {
  jungle: {
    fill: "#fff6e0", stroke: "#d68a1f",
    deco: `<path d="M10 20 Q8 12 16 10 Q16 18 10 20 Z M30 36 Q30 28 38 28 Q37 35 30 36 Z M24 44 Q20 38 26 34 Q28 40 24 44 Z" fill="#7ccf5a" stroke="#3f8f3a" stroke-width="1.2"/><circle cx="29" cy="15" r="2.6" fill="#ff8a3d"/><circle cx="12" cy="36" r="2.4" fill="#ff8ab8"/><circle cx="20" cy="26" r="1.8" fill="#ffc93c"/>`,
  },
  factory: {
    fill: "#c9d3da", stroke: "#4a5660",
    deco: `<rect x="0" y="27" width="44" height="8" fill="#ff8a3d"/><path d="M4 35 l6 -8 M12 35 l6 -8 M20 35 l6 -8 M28 35 l6 -8 M36 35 l6 -8" stroke="#333a44" stroke-width="2.4"/><g fill="#8a96a0"><circle cx="12" cy="16" r="1.6"/><circle cx="32" cy="16" r="1.6"/><circle cx="10" cy="42" r="1.6"/><circle cx="34" cy="42" r="1.6"/></g><path d="M24 7 L18 16 L22 16 L19 23 L27 13 L23 13 Z" fill="#ffd23f" stroke="#8a6a00" stroke-width="1"/>`,
  },
  peaks: {
    fill: "#e3f4ff", stroke: "#4f97bd",
    deco: `<path d="M0 0 H44 V13 Q38 18 33 13 Q28 19 22 13 Q16 19 11 13 Q6 18 0 13 Z" fill="#ffffff"/><g fill="none" stroke="#8cc8e8" stroke-width="1.6"><path d="M10 28 h7 M11.7 25 l3.5 6 M15.2 25 l-3.5 6"/><path d="M27 37 h8 M29 34 l4 6.6 M33 34 l-4 6.6"/><path d="M28 22 h5 M29.2 20 l2.5 4.2 M31.7 20 l-2.5 4.2"/></g>`,
  },
  lagoon: {
    fill: "#ffe3d6", stroke: "#d0674d",
    deco: `<g fill="none" stroke="#5ec8ec" stroke-width="2.4"><path d="M0 22 q5.5 -4 11 0 t11 0 t11 0 t11 0"/><path d="M0 36 q5.5 -4 11 0 t11 0 t11 0 t11 0"/></g><g fill="#f0b48a"><circle cx="14" cy="29" r="1.3"/><circle cx="27" cy="28" r="1.1"/><circle cx="20" cy="44" r="1.3"/><circle cx="31" cy="42" r="1.1"/><circle cx="20" cy="13" r="1.2"/></g>`,
  },
  sky: {
    fill: "#dcefff", stroke: "#3f86c9",
    deco: `<path d="M4 24 Q2 19 7 18 Q8 13 13 15 Q17 12 19 17 Q24 17 22 22 Z M22 40 Q20 35 25 34 Q26 29 31 31 Q35 28 37 33 Q42 33 40 38 Z" fill="#ffffff" stroke="#a8c8e8" stroke-width="1.2"/><circle cx="31" cy="15" r="3" fill="#ffe066" stroke="#e0a800" stroke-width="1"/>`,
  },
  // Starry Encore: a night-blue shell with a brushy swirl, two haloed stars and a little sunflower.
  gallery: {
    fill: "#2f4fa8", stroke: "#16245a",
    deco: `<path d="M8 22 Q14 14 22 18 Q29 22 26 28 Q22 33 17 28" fill="none" stroke="#a9c6ff" stroke-width="2.4" stroke-linecap="round"/><path d="M4 32 Q12 28 18 33" fill="none" stroke="#6f93e0" stroke-width="2" stroke-linecap="round"/><g fill="#ffe066"><circle cx="32" cy="14" r="2.6"/><circle cx="12" cy="40" r="2"/></g><g fill="none" stroke="#ffe066" stroke-width="1" opacity="0.8"><circle cx="32" cy="14" r="4.6"/><circle cx="12" cy="40" r="3.8"/></g><g transform="translate(31 38)"><g fill="#f6c431" stroke="#b7791f" stroke-width="0.8"><ellipse cx="0" cy="-4" rx="2" ry="3.2"/><ellipse cx="0" cy="4" rx="2" ry="3.2"/><ellipse cx="-4" cy="0" rx="3.2" ry="2"/><ellipse cx="4" cy="0" rx="3.2" ry="2"/></g><circle r="2.4" fill="#7a4a1c"/></g>`,
  },
  goat: {
    fill: "#f3e6cc", stroke: "#8a6a4a",
    deco: `<path d="M9 24 Q5 15 12 13 Q18 13 16 19 Q14 22 12 19 M35 24 Q39 15 32 13 Q26 13 28 19 Q30 22 32 19" fill="none" stroke="#a9773a" stroke-width="2.4"/><g fill="#a9773a"><ellipse cx="15" cy="38" rx="1.5" ry="2.2" transform="rotate(-10 15 38)"/><ellipse cx="18.5" cy="38" rx="1.5" ry="2.2" transform="rotate(10 18.5 38)"/><ellipse cx="26" cy="43" rx="1.5" ry="2.2" transform="rotate(-10 26 43)"/><ellipse cx="29.5" cy="43" rx="1.5" ry="2.2" transform="rotate(10 29.5 43)"/></g>`,
  },
};

function eggBody(style: EggStyle, variant: "" | "-rare" | "-super" | "golden"): { defs: string; body: string } {
  if (variant === "golden") {
    return {
      defs: `<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3a0"/><stop offset="0.55" stop-color="#ffcf3f"/><stop offset="1" stop-color="#e09a00"/></linearGradient>`,
      body:
        `<path d="${EGG_PATH}" fill="url(#gold)" stroke="#a36b00" stroke-width="3"/>` +
        `<g clip-path="url(#egg)">${star(15, 20, 4, "#fffbe0")}${star(30, 34, 5, "#fffbe0")}${star(16, 41, 3, "#fffbe0")}<path d="M10 12 Q14 6 20 5" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round"/></g>`,
    };
  }
  const outline = variant === "-super" ? "#d99a00" : variant === "-rare" ? "#7b6cf0" : style.stroke;
  let extra = "";
  if (variant === "-rare")
    extra = `<path d="M-2 31 L44 17 L44 23 L-2 37 Z" fill="#ffffff" fill-opacity="0.55"/><path d="M-2 31 L44 17 M-2 37 L44 23" stroke="#b7aeff" stroke-width="1.4"/>`;
  if (variant === "-super")
    extra = `<path d="M0 30 L6 25 L12 31 L18 25 L24 31 L30 25 L36 31 L44 25 L44 31 L36 37 L30 31 L24 37 L18 31 L12 37 L6 31 L0 36 Z" fill="#ffd23f" stroke="#a36b00" stroke-width="1"/>`;
  const glints =
    variant === "-rare"
      ? sparkle(32, 12, 3.5) + sparkle(10, 44, 2.6)
      : variant === "-super"
        ? star(33, 11, 3.6, "#ffe066", "#a36b00") + star(10, 16, 2.6, "#ffe066", "#a36b00") + star(31, 44, 3, "#ffe066", "#a36b00")
        : "";
  const halo = variant === "-super" ? `<path d="${EGG_PATH}" fill="none" stroke="#fff3a0" stroke-width="7"/>` : "";
  return {
    defs: "",
    body: `${halo}<path d="${EGG_PATH}" fill="${style.fill}"/><g clip-path="url(#egg)">${style.deco}${extra}</g>${glints}<path d="${EGG_PATH}" fill="none" stroke="${outline}" stroke-width="3"/>`,
  };
}

function eggSvg(defs: string, body: string, comment: string, part?: "top" | "bottom", edge?: string): string {
  const nums = CRACK.split(" ");
  const reversed: string[] = [];
  for (let i = nums.length - 2; i >= 0; i -= 2) reversed.push(`${nums[i]} ${nums[i + 1]}`);
  const half =
    part === "top"
      ? `<clipPath id="half"><path d="M-4 -4 H48 V26 L${reversed.join(" L")} L-4 29 Z"/></clipPath>`
      : part === "bottom"
        ? `<clipPath id="half"><path d="M-4 29 L${CRACK} L48 26 V56 H-4 Z"/></clipPath>`
        : "";
  const crackLine = part ? `<polyline points="${CRACK}" fill="none" stroke="${edge}" stroke-width="2" stroke-linejoin="round" clip-path="url(#egg)"/>` : "";
  const content = part ? `<g clip-path="url(#half)">${body}${crackLine}</g>` : body;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="52" viewBox="0 0 44 52">\n  <!-- ${comment} -->\n  <defs><clipPath id="egg"><path d="${EGG_PATH}"/></clipPath>${half}${defs}</defs>\n  ${content}\n</svg>\n`;
}

/** All egg files: name → svg. */
export function renderEggs(): Record<string, string> {
  const out: Record<string, string> = {};
  const variants = ["", "-rare", "-super"] as const;
  for (const [areaName, style] of Object.entries(EGG_STYLES)) {
    for (const v of variants) {
      const { defs, body } = eggBody(style, v);
      const label = `${areaName} egg${v ? ` (${v.slice(1)})` : ""}`;
      out[`egg-${areaName}${v}.svg`] = eggSvg(defs, body, label);
      out[`egg-${areaName}${v}-top.svg`] = eggSvg(defs, body, `${label}: top half of the shell, for the hatch`, "top", style.stroke);
      out[`egg-${areaName}${v}-bottom.svg`] = eggSvg(defs, body, `${label}: bottom half of the shell, for the hatch`, "bottom", style.stroke);
    }
  }
  const gold = eggBody(EGG_STYLES.jungle, "golden");
  out["egg-golden.svg"] = eggSvg(gold.defs, gold.body, "The Golden Egg (finale)");
  out["egg-golden-top.svg"] = eggSvg(gold.defs, gold.body, "Golden Egg: top half", "top", "#a36b00");
  out["egg-golden-bottom.svg"] = eggSvg(gold.defs, gold.body, "Golden Egg: bottom half", "bottom", "#a36b00");
  const crack = (d: string, comment: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" width="44" height="52" viewBox="0 0 44 52">\n  <!-- ${comment} -->\n  <path d="${d}" fill="none" stroke="#ffffff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" stroke-opacity="0.8"/><path d="${d}" fill="none" stroke="#4a2c12" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>\n</svg>\n`;
  out["egg-crack-1.svg"] = crack("M17 12 L21 17 L18 21 L23 25", "Hatch overlay: first crack (draw over any egg)");
  out["egg-crack-2.svg"] = crack(`M3 28 L5 24 L10 30 L15 24 L20 30 L25 24 L30 30 L35 24 L40 30 L42 27 M21 17 L18 21 L23 25 M30 30 L32 36`, "Hatch overlay: big crack round the middle");
  return out;
}
