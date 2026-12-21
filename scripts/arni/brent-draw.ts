/**
 * Brent, the rocker NPC: a big-headed toy-style singer, facing right. One
 * drawing with swappable arms, mouth and body pose, so the idle/sing sprites
 * (the first two poses) and the concert's perform frames and portrait all match.
 */

const INK = "#14161f";
const SK = "#6b3a24";
const SKIN = "#f4c3a0";

const sleeve = (d: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="18"/><path d="${d}" fill="none" stroke="#3b4258" stroke-width="12.5"/>`;
const mic = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})">
      <path d="M-3.6 -4 L3.6 -4 L2.6 19 L-2.6 19 Z" fill="#2a2e3a" stroke="${INK}" stroke-width="2"/>
      <circle cy="-9" r="7" fill="#b9c0cc" stroke="${INK}" stroke-width="2.5"/>
      <path d="M-5 -12 L3 -4 M-1.5 -15 L6 -7.5 M5 -12 L-3 -4 M1.5 -15 L-6 -7.5" stroke="#7d8594" stroke-width="1.1"/>
      <path d="M-6.4 -5.2 H6.4" stroke="${INK}" stroke-width="2.4"/>
    </g>`;
const hand = (x: number, y: number, tat = "") => `<circle cx="${x}" cy="${y}" r="7.5" fill="${SKIN}" stroke="${SK}" stroke-width="2.5"/>${tat}`;
const fingers = (x: number, y: number, r: number) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-6.5" y="-6.5" width="13" height="13" rx="6" fill="${SKIN}" stroke="${SK}" stroke-width="2.5"/><path d="M-1 -2.2 H6 M-1 2.2 H6" stroke="${SK}" stroke-width="1.6"/></g>`;
const ink = (x: number, y: number) => `<path d="M${x - 3} ${y + 1} q2 -5 4 -1 q2 3 3 -2" fill="none" stroke="#3f7f8c" stroke-width="1.8"/>`;

export type BrentPose = "idle" | "sing" | "perform-1" | "perform-2" | "perform-3";

const SING_MOUTH = `<path d="M61 69 Q72 65 83 69 Q83 84 72 84 Q61 84 61 69 Z" fill="#7a2430" stroke="${SK}" stroke-width="2.4"/><path d="M63.5 69.6 Q72 67 80.5 69.6 L80 73 H64 Z" fill="#fff"/><path d="M65.5 80 Q72 75 78.5 80 Q75 83 72 83 Q68 83 65.5 80 Z" fill="#f0808c"/>`;
const BIG_MOUTH = `<path d="M59 67 Q72 62 85 67 Q86 90 72 90 Q58 90 59 67 Z" fill="#7a2430" stroke="${SK}" stroke-width="2.4"/><path d="M61 67.6 Q72 64 83 67.6 L82 72 H62 Z" fill="#fff"/><path d="M63 85 Q72 77 81 85 Q77 89 72 89 Q67 89 63 85 Z" fill="#f0808c"/>`;
const SMILE = `<path d="M60 70 Q73 73 84 67 Q82 79 71 79 Q62 78 60 70 Z" fill="#fff" stroke="${SK}" stroke-width="2.4"/>`;

const DEFS = `<defs>
    <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbd3b3"/><stop offset="1" stop-color="#efb48e"/></linearGradient>
    <linearGradient id="hair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8703f"/><stop offset="1" stop-color="#7c4c2a"/></linearGradient>
    <linearGradient id="jacket" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#454d66"/><stop offset="1" stop-color="#2d3346"/></linearGradient>
  </defs>`;

const LEGS = `<path d="M41 128 H85 L88 151 H67 L63 139 L59 151 H38 Z" fill="#262b3a" stroke="${INK}" stroke-width="3"/>
    <path d="M36 158.5 Q33 147 44 147 H53 Q61 150 62 158.5 Z M65 158.5 Q64 147 73 147 H81 Q91 150 93 158.5 Z" fill="#fbfbf6" stroke="${INK}" stroke-width="3"/>
    <path d="M38 155.5 H60 M67 155.5 H91" stroke="#c3c8d2" stroke-width="2"/>
    <path d="M49 149 l4 2 M78 149 l4 2" stroke="#d8343f" stroke-width="2"/>`;

/** Everything from the neck up and the shirt and jacket (no arms, legs or mic). */
function torsoAndHead(mouth: string, brows: string): string {
  return `<!-- neck, with its tattoo -->
    <path d="M47 80 H79 V98 H47 Z" fill="#e6a982" stroke="${SK}" stroke-width="2.5"/>
    <path d="M50 93 q0 -7 5 -5 q4 3 0 5 M59 94 q1 -6 5 -5" fill="none" stroke="#2f8f9d" stroke-width="2.6"/>
    <!-- shirt: white buttons, striped trim -->
    <path d="M48 95 L64 101 L80 95 L84 134 H46 Z" fill="#1d212d" stroke="${INK}" stroke-width="2.5"/>
    <path d="M66 101 V134" stroke="#fff" stroke-width="6" stroke-linecap="butt"/>
    <path d="M64 101 V134" stroke="#d8343f" stroke-width="2.2" stroke-linecap="butt"/>
    <path d="M68 101 V134" stroke="#3568c9" stroke-width="2.2" stroke-linecap="butt"/>
    <g fill="#fff"><circle cx="59" cy="107" r="1.5"/><circle cx="59" cy="115" r="1.5"/><circle cx="59" cy="123" r="1.5"/></g>
    <!-- open jacket -->
    <path d="M48 93 Q35 96 34 108 L36 135 Q44 138 53 136 L55 112 Z M80 93 Q92 96 93 108 L91 135 Q84 138 76 136 L74 112 Z" fill="url(#jacket)" stroke="${INK}" stroke-width="3"/>
    <path d="M47 91 L40 99 L53 110 L57 100 Z M81 91 L88 99 L76 110 L71 100 Z" fill="#4d5672" stroke="${INK}" stroke-width="2.5"/>
    <path d="M40 115 H50 M78 115 H88" stroke="#1b1f2b" stroke-width="2.2"/>
    <rect x="79" y="119" width="9" height="7" rx="1.5" fill="#f2b632" stroke="${INK}" stroke-width="1.6"/>
    <path d="M54 113 L52 134 M75 113 L77 134" stroke="#aeb6c6" stroke-width="1.6" stroke-dasharray="1.5 2.5"/>
    <!-- head -->
    <path d="M22 48 Q22 14 64 14 Q106 14 106 48 V58 Q106 90 66 90 Q24 90 22 58 Z" fill="url(#skin)" stroke="${SK}" stroke-width="3"/>
    <!-- short ginger beard -->
    <path d="M30 60 Q37 64 41 70 Q49 62 60 64 Q72 59 84 64 Q93 62 97 69 Q101 64 104.500 59 Q104 88.500 66 88.500 Q32 88.500 30 60 Z" fill="#c9824a"/>
    <path d="M41 76 l2 3 M48 80 l2 3 M91 78 l-2 3 M56 84 l1 2 M83 83 l-1 2" stroke="#a5622f" stroke-width="1.8"/>
    ${mouth}
    <!-- ear with a stage earpiece -->
    <ellipse cx="25" cy="57" rx="8" ry="10" fill="#f4c3a0" stroke="${SK}" stroke-width="3"/>
    <path d="M22 62 Q17 78 35 94" fill="none" stroke="${INK}" stroke-width="2"/>
    <circle cx="26" cy="58" r="4.600" fill="#262b3a" stroke="${INK}" stroke-width="1.5"/><circle cx="25" cy="56.800" r="1.400" fill="#6fd3e0"/>
    <!-- hair: cropped side, choppy fringe swept forward -->
    <path d="M21 50 Q18 30 30 20 L38 34 L34 49 Q28 45 21 50 Z" fill="#94633b" stroke="#4a2a16" stroke-width="2.5"/>
    <path d="M27 33 Q22 14 42 10 Q50 2 66 6 Q88 3 99 16 Q109 24 106 43 L99 34 L94 39 L87 31 L80 37 L72 30 L64 37 L56 30 L48 38 L42 33 L34 43 Z" fill="url(#hair)" stroke="#4a2a16" stroke-width="3"/>
    <path d="M40 25 Q48 14 62 13 M60 24 Q70 14 84 15 M82 24 Q90 18 97 25" fill="none" stroke="#c98f58" stroke-width="2.6"/>
    <!-- face -->
    <ellipse cx="55" cy="54" rx="7.500" ry="8.500" fill="#17181f"/><ellipse cx="87" cy="54" rx="7" ry="8.500" fill="#17181f"/>
    <path d="M50.500 57.500 Q55 63.500 59.500 57.500 M83 57.500 Q87 63.500 91 57.500" fill="none" stroke="#4f9fd6" stroke-width="2.4"/>
    <circle cx="57.500" cy="50.500" r="2.600" fill="#fff"/><circle cx="89.500" cy="50.500" r="2.600" fill="#fff"/>
    <path d="${brows}" fill="none" stroke="#7c4c2a" stroke-width="3.600"/>
    <path d="M71 57 Q77 60 72 62" fill="none" stroke="${SK}" stroke-width="2.200"/>`;
}

const tidy = (s: string) => s.replace(/(\.\d)00/g, "$1");

function frame(w: number, h: number, viewBox: string, note: string, inner: string): string {
  return tidy(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}">
  <!-- ${note} -->
  ${DEFS}
  <g stroke-linejoin="round" stroke-linecap="round">
    ${inner}
  </g>
</svg>
`);
}

/** The original idle/sing sprites, unchanged. */
function classic(pose: "idle" | "sing"): string {
  const sing = pose === "sing";
  const back = sing
    ? `${sleeve("M38 108 Q24 106 17 92")}${hand(14, 83, ink(14, 84))}<path d="M9 78 l-3 -5 M14 76 v-6 M19 78 l3 -5" stroke="${SK}" stroke-width="6.5"/><path d="M9 78 l-3 -5 M14 76 v-6 M19 78 l3 -5" stroke="${SKIN}" stroke-width="3"/>`
    : `${sleeve("M38 106 Q28 114 27 126")}${hand(27, 135, ink(27, 136))}`;
  const patchB = sing
    ? `<rect x="22" y="97" width="9" height="7" rx="1.5" transform="rotate(35 26 100)" fill="#9bc53d" stroke="${INK}" stroke-width="1.6"/>`
    : `<rect x="26.5" y="111" width="9" height="7.5" rx="1.5" transform="rotate(20 31 115)" fill="#9bc53d" stroke="${INK}" stroke-width="1.6"/>`;
  const front = sing ? `${sleeve("M86 106 Q101 114 104 98")}${mic(96, 82, -58)}${fingers(105, 88, -20)}` : `${sleeve("M86 106 Q98 112 100 122")}${mic(103, 126, 28)}${fingers(101, 130, 20)}`;
  const brows = sing ? `M46 42 Q54 35 62 40 M79 40 Q87 35 94 41` : `M46 44 Q54 39 62 43 M79 43 Q87 38 94 42`;
  return frame(
    128,
    160,
    "0 0 128 160",
    `The rocker: a big-headed toy-style rock singer NPC, facing right. ${pose} pose. Feet touch the bottom edge.`,
    `${back}
    ${patchB}
    <!-- jeans and white sneakers -->
    ${LEGS}
    ${torsoAndHead(sing ? SING_MOUTH : SMILE, brows)}
    ${front}`,
  );
}

const jacketPatch = (x: number, y: number, r: number) => `<rect x="${x}" y="${y}" width="9" height="7.5" rx="1.5" transform="rotate(${r} ${x + 4.5} ${y + 3.75})" fill="#9bc53d" stroke="${INK}" stroke-width="1.6"/>`;

function perform(n: 1 | 2 | 3): string {
  if (n === 1) {
    // Bob: knees bent, the upper body a few px down, mic at the mouth, free fist pumping.
    const arms = `${sleeve("M38 108 Q22 110 16 96")}${hand(14, 88, ink(14, 89))}`;
    const front = `${sleeve("M86 106 Q102 108 100 90")}${mic(100, 74, -34)}${fingers(100, 82, -30)}`;
    return frame(
      128,
      160,
      "0 0 128 160",
      "Brent performing, frame 1: a knees-bent bob with the mic at his mouth. Feet touch the bottom edge.",
      `${LEGS}
    <g transform="translate(0 5)">
      ${arms}
      ${jacketPatch(24, 100, 35)}
      ${torsoAndHead(SING_MOUTH, "M46 42 Q54 35 62 40 M79 40 Q87 35 94 41")}
      ${front}
    </g>`,
    );
  }
  if (n === 2) {
    // Mic up high, head thrown back a little, big open mouth.
    const back = `${sleeve("M38 106 Q18 100 14 78")}${fingers(13, 70, -90)}<path d="M9 62 l-4 -4 M14 60 v-7 M19 62 l4 -4" stroke="${SK}" stroke-width="6.5"/><path d="M9 62 l-4 -4 M14 60 v-7 M19 62 l4 -4" stroke="${SKIN}" stroke-width="3"/>`;
    const front = `${sleeve("M86 104 Q112 96 106 54")}${mic(108, 28, 8)}${fingers(107, 42, 0)}`;
    return frame(
      128,
      160,
      "0 0 128 160",
      "Brent performing, frame 2: the mic held high, one fist in the air, head back, mouth wide. Feet touch the bottom edge.",
      `${back}
    ${LEGS}
    <g transform="rotate(-5 64 130)">
      ${jacketPatch(24, 98, 35)}
      ${torsoAndHead(BIG_MOUTH, "M46 40 Q54 32 62 38 M79 38 Q87 32 94 39")}
    </g>
    ${front}`,
    );
  }
  // 3: the knee slide. He's on his knees sliding right, leaning way back, mic to the sky.
  const kneeLegs = `<path d="M62 124 L82 148 L32 152" fill="none" stroke="${INK}" stroke-width="25"/>
    <path d="M62 124 L82 148 L32 152" fill="none" stroke="#262b3a" stroke-width="19"/>
    <path d="M82 148 L32 152" fill="none" stroke="#323a50" stroke-width="4" opacity="0.6"/>
    <path d="M26 142 Q16 143 14 152 Q14 158.5 24 158.5 H36 Q38 148 34 142 Z" fill="#fbfbf6" stroke="${INK}" stroke-width="3"/>
    <path d="M18 154 H34" stroke="#c3c8d2" stroke-width="2"/>
    <path d="M20 148 l-4 2 M24 146 l-4 2" stroke="#d8343f" stroke-width="2"/>
    <ellipse cx="84" cy="152" rx="11" ry="6" fill="#262b3a" stroke="${INK}" stroke-width="3"/>`;
  const back = `${sleeve("M38 108 Q28 110 25 101")}${hand(24, 94, ink(24, 95))}`;
  const front = `${sleeve("M86 106 Q112 96 108 66")}${mic(108, 40, 6)}${fingers(108, 55, 0)}`;
  return frame(
    128,
    160,
    "0 0 128 160",
    "Brent performing, frame 3: the rock-out knee slide, leaning back with the mic up. Feet (and knees) touch the bottom edge.",
    `${kneeLegs}
    <g transform="rotate(-16 64 126) translate(2 12)">
      ${back}
      ${jacketPatch(26, 111, 20)}
      ${torsoAndHead(BIG_MOUTH, "M46 40 Q54 32 62 38 M79 38 Q87 32 94 39")}
      ${front}
    </g>`,
  );
}

/** Head and shoulders, square, for a dialogue box. */
function portrait(): string {
  return frame(
    128,
    128,
    "10 2 108 108",
    "Brent's portrait: head and shoulders, square, for a dialogue box.",
    `<path d="M8 126 Q8 98 40 94 H88 Q122 98 122 126 Z" fill="#454d66" stroke="${INK}" stroke-width="3"/>
    ${torsoAndHead(SMILE, "M46 44 Q54 39 62 43 M79 43 Q87 38 94 42")}`,
  );
}

/** Brent's sprites by file name (under public/arni/assets/rocker/). */
export function brentFiles(): Record<string, string> {
  return {
    "rocker/idle.svg": classic("idle"),
    "rocker/sing.svg": classic("sing"),
    "rocker/perform-1.svg": perform(1),
    "rocker/perform-2.svg": perform(2),
    "rocker/perform-3.svg": perform(3),
    "rocker/portrait.svg": portrait(),
  };
}
