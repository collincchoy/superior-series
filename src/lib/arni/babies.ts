/**
 * Baby dino roster for the Egg Rescue update: all 90 rescuable babies plus the
 * Golden Egg's legendary baby. Pure data (and one pure hatch picker).
 * Design: docs/arni-babies.md. Art is generated from `art` by
 * `node scripts/arni/build-babies.ts` into public/arni/assets/babies/<id>.svg.
 *
 * Not wired into the game yet. Safe for Safari 12 (plain data, no new APIs).
 */

export const BABY_AREAS = ["jungle", "factory", "peaks", "lagoon", "sky", "goat", "gallery"] as const;
export type BabyArea = (typeof BABY_AREAS)[number];

export type BabySpecies = "raptor" | "bolt" | "woolly" | "plesio" | "ptero" | "goat" | "parasaur" | "golden" | "friend";

export type Rarity = "common" | "rare" | "super" | "legendary" | "special";

/** Which species hatches in each area (and is that area's buddy). */
export const AREA_SPECIES: Record<BabyArea, Exclude<BabySpecies, "golden" | "friend">> = {
  jungle: "raptor",
  factory: "bolt",
  peaks: "woolly",
  lagoon: "plesio",
  sky: "ptero",
  goat: "goat",
  // Starry Encore ends in a concert, and a parasaur's crest is a trumpet.
  gallery: "parasaur",
};

/** Eggs (= babies) per area: 15 per numbered world, 9 in Goat Keep, 6 in Starry Encore (90 in all). */
export const AREA_EGG_COUNT: Record<BabyArea, number> = {
  jungle: 15,
  factory: 15,
  peaks: 15,
  lagoon: 15,
  sky: 15,
  goat: 9,
  gallery: 6,
};

export const AREA_LABEL: Record<BabyArea, string> = {
  jungle: "Volcanic Jungle",
  factory: "Banana Factory",
  peaks: "Frozen Peaks",
  lagoon: "Lagoon",
  sky: "Sky",
  goat: "Goat Keep",
  gallery: "Starry Encore",
};

export const SPECIES_LABEL: Record<BabySpecies, string> = {
  raptor: "Raptor",
  bolt: "Bolt-baby",
  woolly: "Woolly",
  plesio: "Plesiosaur",
  ptero: "Pterodactyl",
  goat: "Goat kid",
  parasaur: "Parasaur",
  golden: "Plush T. rex",
  friend: "Best friend",
};

/** The buddy perk is per species (decided in arni-2-plan.md). */
export const SPECIES_PERK: Record<BabySpecies, string> = {
  raptor: "Coin magnet: pulls in nearby coins",
  bolt: "Egg radar: points at what you still need in the level: eggs first, then the last banana, then the exit",
  woolly: "Fluff guard: blocks the first hit in each level",
  plesio: "Tough powers: your fire, sword and pound survive hits, and Mega Arni and ice last longer",
  ptero: "Catch: once per level, saves you from falling out of the world",
  goat: "Sure-footed: a hit doesn't knock you back, and headwinds and screams push you half as hard (rarer goats feel them even less)",
  parasaur: "Encore: when a hit takes your last heart, a trumpet toot gets you back up right where you are",
  golden: "Roar beam: press SPECIAL, Rocco's three tummy lights flash, he roars and fires a mega beam that clears the way (use it as often as you like)",
  friend: "Just for fun: no power, just great company",
};

/**
 * Idle quirk animations. Each is a short recipe of tweens (hop, tilt, squash,
 * spin, particles, emote bubble); the table is in docs/arni-babies.md.
 */
export type IdleAnim =
  | "wave" | "nod" | "zigzag" | "chomp" | "doze" | "drum" | "shiver" | "peek"
  | "jog" | "bonk" | "puff" | "blink" | "dance" | "flip" | "sparkle" | "bounce"
  | "stomp" | "float" | "glitch" | "roll" | "sing" | "charge" | "slide" | "sway"
  | "dig" | "point" | "vanish" | "spin" | "hop" | "pose" | "topple";

export type Pattern =
  | "spots" | "stripes" | "dapple" | "patches" | "zigzag" | "stars" | "heart"
  | "waves" | "cracks" | "pixels" | "rivets" | "aurora" | "speckles"
  | "glowdots" | "scribble" | "diamonds" | "snowflakes" | "speaker" | "hazard";

export type Eyes =
  | "round" | "big" | "sleepy" | "happy" | "wink" | "determined" | "shy" | "star" | "glitch" | "bead";

export type Mouth = "smile" | "open" | "grin" | "tongue" | "tooth" | "smirk" | "o" | "flat" | "bleat" | "teeth";

export type Wear =
  // on the head
  | "leaf" | "hibiscus" | "fernSprig" | "leafHeadband" | "sweatband" | "coconutHelmet"
  | "hardhat" | "sockHat" | "headphones" | "bubbleHelmet" | "beanie" | "earmuffs"
  | "bow" | "alpineHat" | "nightcap" | "bobbleHat" | "tiara" | "shellHat" | "pirateHat"
  | "cloudHat" | "propCap" | "captainHat" | "moonClip" | "flowerCrown" | "bandage" | "crown"
  // on the eyes
  | "glasses" | "sunglasses" | "goggles" | "aviator" | "snorkel" | "eyepatch"
  // round the neck / chin
  | "lei" | "vineScarf" | "scarf" | "tartanScarf" | "bowtie" | "pearls" | "seaweed"
  | "icebeard" | "boa" | "bell" | "bandana"
  // held (or in the mouth)
  | "leafSnack" | "pebble" | "leafUmbrella" | "wrench" | "cookie" | "mug" | "bucket"
  | "pencil" | "clover"
  // floating above
  | "smoke" | "firefly" | "steam" | "notes" | "sparkles" | "bubbles" | "spout" | "mist"
  | "rainCloud"
  // behind / tail
  | "cape" | "coral" | "surfboard" | "ribbon";

export interface BabyArt {
  /** Main body (wool for woollies, metal for bolt-babies). */
  body: string;
  /** Belly; for woollies the face and legs; for goats the muzzle. */
  belly: string;
  /** Crest, spikes, beak, horns, antenna or pistons. */
  accent: string;
  /** Bolt-baby screen-eye glow. */
  glow?: string;
  pattern?: Pattern;
  patternColor?: string;
  eyes: Eyes;
  mouth: Mouth;
  freckles?: boolean;
  /**
   * Species shape options, space-separated:
   * raptor crest: spiky | feather | mohawk | rainbow, tail: fluffy
   * bolt antenna: ball | bolt | spring | prop | gear | dish
   * woolly: horns | tusks | nub, shaggy
   * plesio: fin | lure, long (neck)
   * ptero crest: long | round | double | plume | star, up (wings)
   * goat horns: nubs | curly | long, beard
   * parasaur crest: trumpet | curl | petals | twin | brush | moon
   */
  feature?: string;
  wear?: Wear[];
  /** Main colour of the first worn item that takes a colour (hats, scarves). */
  wearColor?: string;
  /** 1 = normal; a few babies are extra small. */
  size?: number;
}

/** Where a buddy comes from: a world's eggs, the finale (Rocco), or a secret code (`special`). */
export type BabyHome = BabyArea | "finale" | "special";

export interface Baby {
  id: string;
  name: string;
  species: BabySpecies;
  area: BabyHome;
  rarity: Rarity;
  look: string;
  personality: string;
  quirk: string;
  idle: IdleAnim;
  /** Pitch multiplier for this baby's chirp (species voice × voice). */
  voice: number;
  art: BabyArt;
}

type Entry = Omit<Baby, "species" | "area">;

function area(a: BabyArea, entries: Entry[]): Baby[] {
  return entries.map((e) => ({ ...e, species: AREA_SPECIES[a], area: a }));
}

const JUNGLE = area("jungle", [
  {
    id: "pip", name: "Pip", rarity: "common",
    look: "Lime green with a sunny belly, orange back spikes and a leaf stuck on its head.",
    personality: "First to hatch and first to say hi. To everyone. Twice.",
    quirk: "Waves a tiny arm at anything that moves, coins included.",
    idle: "wave", voice: 1.2,
    art: { body: "#8be05a", belly: "#fff3a8", accent: "#ff8a3d", eyes: "big", mouth: "open", feature: "spiky", wear: ["leaf"] },
  },
  {
    id: "mango", name: "Mango", rarity: "common",
    look: "Orange with golden spots, a feather crest and a pink flower behind its ear.",
    personality: "Sweet, sunny and always smells a little bit like fruit.",
    quirk: "Sniffs the air, closes its eyes and sighs happily.",
    idle: "nod", voice: 1.05,
    art: { body: "#ffa53a", belly: "#ffe27a", accent: "#ff5f6d", pattern: "spots", patternColor: "#ffd05a", eyes: "round", mouth: "smile", feature: "feather", wear: ["hibiscus"] },
  },
  {
    id: "zigzag", name: "Zigzag", rarity: "common",
    look: "Teal with a yellow lightning zigzag down its side and spiky yellow crest.",
    personality: "Can't walk in a straight line and won't try.",
    quirk: "Follows Arni in a left-right-left zigzag instead of a straight line.",
    idle: "zigzag", voice: 1.1,
    art: { body: "#2ec4b6", belly: "#c9fff4", accent: "#ffd23f", pattern: "zigzag", patternColor: "#ffd23f", eyes: "determined", mouth: "grin", feature: "spiky" },
  },
  {
    id: "nibbles", name: "Nibbles", rarity: "common",
    look: "Sandy tan with freckles, one big front tooth and a half-eaten leaf.",
    personality: "Always snacking, never full.",
    quirk: "Chomps its leaf, which gets one bite smaller every time.",
    idle: "chomp", voice: 1.0,
    art: { body: "#c8a46e", belly: "#fff0d0", accent: "#8a5a2b", freckles: true, eyes: "round", mouth: "tooth", wear: ["leafSnack"] },
  },
  {
    id: "fern", name: "Fern", rarity: "common",
    look: "Deep green with pale stripes and a fern sprig on its head; eyes always half shut.",
    personality: "Quiet and calm, and loves the shady spots.",
    quirk: "Keeps falling asleep mid-hop, then wakes up with a start.",
    idle: "doze", voice: 0.9,
    art: { body: "#3f9a4a", belly: "#d9f7b0", accent: "#a6e36a", pattern: "stripes", patternColor: "#6cc35a", eyes: "sleepy", mouth: "smile", wear: ["fernSprig"] },
  },
  {
    id: "bongo", name: "Bongo", rarity: "common",
    look: "Purple with dark patches, an orange mohawk and a leafy headband.",
    personality: "Drums on everything: rocks, logs, Arni's head.",
    quirk: "Taps out a beat with its tail, then answers it with its feet.",
    idle: "drum", voice: 1.0,
    art: { body: "#9b6bdf", belly: "#f3e2ff", accent: "#ffb347", pattern: "patches", patternColor: "#7b4fc4", eyes: "happy", mouth: "grin", feature: "mohawk", wear: ["leafHeadband"] },
  },
  {
    id: "puddle", name: "Puddle", rarity: "common",
    look: "Rain-blue and dappled, holding a leaf umbrella upside down to catch the rain.",
    personality: "Loves puddles. Hates being dry.",
    quirk: "Stomps, splashes, then shakes off like a wet puppy.",
    idle: "shiver", voice: 1.15,
    art: { body: "#4fb6d8", belly: "#e0f8ff", accent: "#2e86ab", pattern: "dapple", patternColor: "#8fdcf5", eyes: "big", mouth: "tongue", wear: ["leafUmbrella"] },
  },
  {
    id: "pebble", name: "Pebble", rarity: "common",
    look: "Mossy grey with speckles, shy eyes and its favourite pebble in hand.",
    personality: "Collects pebbles. Has a favourite. (It's a pebble.)",
    quirk: "Shows you its favourite pebble, then hides it behind its back.",
    idle: "peek", voice: 0.95,
    art: { body: "#8fa39a", belly: "#eef3e8", accent: "#5f7268", pattern: "speckles", patternColor: "#6d8178", eyes: "shy", mouth: "smile", wear: ["pebble"] },
  },
  {
    id: "kiwi", name: "Kiwi", rarity: "common",
    look: "Bright yellow-green with a dark green mohawk and a red sweatband.",
    personality: "Runs everywhere. Even to bed.",
    quirk: "Jogs on the spot whenever Arni stands still.",
    idle: "jog", voice: 1.3,
    art: { body: "#c3e34a", belly: "#fbffd0", accent: "#6b8e23", eyes: "round", mouth: "open", feature: "mohawk", wear: ["sweatband"] },
  },
  {
    id: "coconut", name: "Coconut", rarity: "common",
    look: "Leaf green wearing half a coconut shell as a helmet.",
    personality: "Thinks the coconut helmet makes it brave. It totally does.",
    quirk: "Bonks its helmet on things (clonk!), then checks the helmet is OK.",
    idle: "bonk", voice: 1.0,
    art: { body: "#7cc96b", belly: "#fff3c4", accent: "#ff8a3d", eyes: "determined", mouth: "grin", wear: ["coconutHelmet"] },
  },
  {
    id: "ember", name: "Ember", rarity: "rare",
    look: "Lava red with glowing golden cracks, like a cooling volcano rock.",
    personality: "Born right next to the volcano, and toasty to cuddle.",
    quirk: "Hiccups little puffs of smoke (and once, a spark).",
    idle: "puff", voice: 0.95,
    art: { body: "#e8553a", belly: "#ffd27a", accent: "#ffb020", pattern: "cracks", patternColor: "#ffe066", eyes: "big", mouth: "smile", feature: "spiky", wear: ["smoke"] },
  },
  {
    id: "glowbug", name: "Glowbug", rarity: "rare",
    look: "Dark jungle teal with glowing lime dots and a firefly buzzing over its head.",
    personality: "Best friends with a firefly named Blink.",
    quirk: "Blink blinks, Glowbug blinks back. They never get bored of it.",
    idle: "blink", voice: 1.1,
    art: { body: "#1f6f6b", belly: "#bff5d9", accent: "#9df26a", pattern: "glowdots", patternColor: "#d8ff6a", eyes: "big", mouth: "smile", feature: "feather", wear: ["firefly"] },
  },
  {
    id: "rumba", name: "Rumba", rarity: "rare",
    look: "Bubblegum pink with hot pink stripes, a yellow plume and a flower necklace.",
    personality: "Dances when the music plays, and when it doesn't.",
    quirk: "Wiggles its hips in time with the level music.",
    idle: "dance", voice: 1.15,
    art: { body: "#ff7fb0", belly: "#ffe3ef", accent: "#ffd23f", pattern: "stripes", patternColor: "#ff4f93", eyes: "happy", mouth: "open", feature: "feather", wear: ["lei"] },
  },
  {
    id: "vinny", name: "Vinny", rarity: "rare",
    look: "Jungle green with a leafy vine wound round its neck like a scarf, and a cheeky wink.",
    personality: "Swings from vines, lands on its face, takes a bow anyway.",
    quirk: "Does a front flip, wobbles, and bows.",
    idle: "flip", voice: 1.05,
    art: { body: "#4caf50", belly: "#e8ffd0", accent: "#8d5a2b", pattern: "spots", patternColor: "#2e8b3e", eyes: "wink", mouth: "grin", feature: "mohawk", wear: ["vineScarf"] },
  },
  {
    id: "prismo", name: "Prismo", rarity: "super",
    look: "Sky blue with white star marks, star-shaped pupils and a rainbow feather fan.",
    personality: "A show-off with a heart of gold who shares its shine.",
    quirk: "Fans out its rainbow crest like a peacock every time a coin is picked up.",
    idle: "sparkle", voice: 1.2,
    art: { body: "#5ad1e8", belly: "#fff7d6", accent: "#ff5fa2", pattern: "stars", patternColor: "#ffffff", eyes: "star", mouth: "open", feature: "rainbow", wear: ["sparkles"] },
  },
]);

const FACTORY = area("factory", [
  {
    id: "sprocket", name: "Sprocket", rarity: "common",
    look: "Brushed silver with orange pistons and a little gear on its antenna.",
    personality: "Tinkers with anything it can reach.",
    quirk: "Unscrews its own antenna, looks at it, and screws it back on.",
    idle: "nod", voice: 1.0,
    art: { body: "#b8c4cc", belly: "#ffd08a", accent: "#ff8a3d", glow: "#7df9ff", eyes: "round", mouth: "smile", feature: "gear" },
  },
  {
    id: "beep", name: "Beep", rarity: "common",
    look: "Baby blue with a red ball antenna and big green screen eyes.",
    personality: "Only ever says 'beep', but means a lot by it.",
    quirk: "Beeps a happy three-note tune whenever Arni finds an egg.",
    idle: "bounce", voice: 1.3,
    art: { body: "#8ecae6", belly: "#e6f6ff", accent: "#ff5f6d", glow: "#aaffb0", eyes: "big", mouth: "o", feature: "ball" },
  },
  {
    id: "rivet", name: "Rivet", rarity: "common",
    look: "Shiny copper covered in rivets, with a lightning-bolt antenna.",
    personality: "Tough as nails, soft as a sock.",
    quirk: "Flexes a tiny arm until a bolt pops off. Pretends that didn't happen.",
    idle: "pose", voice: 0.9,
    art: { body: "#c87f4a", belly: "#ffd9b0", accent: "#7a4a2a", glow: "#ffe066", pattern: "rivets", patternColor: "#ffd9b0", eyes: "determined", mouth: "grin", feature: "bolt" },
  },
  {
    id: "widget", name: "Widget", rarity: "common",
    look: "Safety yellow with black hazard stripes and a little hard hat.",
    personality: "Safety first! And safety second, just to be sure.",
    quirk: "Knocks on the ground twice before every step.",
    idle: "stomp", voice: 1.05,
    art: { body: "#ffd23f", belly: "#fff6c7", accent: "#333a44", glow: "#7df9ff", pattern: "hazard", patternColor: "#333a44", eyes: "round", mouth: "smile", wear: ["hardhat"], wearColor: "#ff8a3d" },
  },
  {
    id: "dynamo", name: "Dynamo", rarity: "common",
    look: "Battery green with a yellow lightning stripe and a springy antenna.",
    personality: "Fully charged, all the time.",
    quirk: "Sneezes sparks: a-a-a-ZAP!",
    idle: "puff", voice: 1.25,
    art: { body: "#6bd36b", belly: "#eaffea", accent: "#ffe066", glow: "#ffe066", pattern: "zigzag", patternColor: "#ffe066", eyes: "big", mouth: "open", feature: "spring" },
  },
  {
    id: "clank", name: "Clank", rarity: "common",
    look: "Dented gunmetal grey with a dish antenna and a wrench it never puts down.",
    personality: "Sleepy, clanky and very, very loyal.",
    quirk: "Powers down mid-step (eyes go to dots) and reboots with a ding.",
    idle: "doze", voice: 0.8,
    art: { body: "#6e7b85", belly: "#c9d3da", accent: "#9aa7b1", glow: "#7df9ff", pattern: "patches", patternColor: "#5c6870", eyes: "sleepy", mouth: "flat", feature: "dish", wear: ["wrench"] },
  },
  {
    id: "whirly", name: "Whirly", rarity: "common",
    look: "Lavender with a pink propeller on top.",
    personality: "Wants to fly so badly. Mostly spins.",
    quirk: "Spins up its propeller, lifts one pixel off the ground, and plops down.",
    idle: "float", voice: 1.15,
    art: { body: "#a98bff", belly: "#efe8ff", accent: "#ff8acb", glow: "#7df9ff", eyes: "happy", mouth: "open", feature: "prop" },
  },
  {
    id: "nugget", name: "Nugget", rarity: "common",
    look: "Extra small and minty, with a glowing heart light on its chest.",
    personality: "The smallest bolt-baby with the biggest heart.",
    quirk: "Its heart light blinks faster when Arni is close.",
    idle: "bounce", voice: 1.35,
    art: { body: "#5fd3c6", belly: "#e8fffb", accent: "#ff5f8a", glow: "#ff9ad0", pattern: "heart", patternColor: "#ff5f8a", eyes: "big", mouth: "smile", feature: "ball", size: 0.85 },
  },
  {
    id: "socket", name: "Socket", rarity: "common",
    look: "Fire-engine red wearing a stripy lost sock as a hat.",
    personality: "Collects lost socks from the factory. Never a matching pair.",
    quirk: "Pulls a sock out of nowhere and offers it to you.",
    idle: "wave", voice: 1.1,
    art: { body: "#e85d5d", belly: "#ffe0e0", accent: "#ffd23f", glow: "#7df9ff", eyes: "round", mouth: "tongue", wear: ["sockHat"] },
  },
  {
    id: "piston", name: "Piston", rarity: "common",
    look: "Steel blue with dark stripes and steam puffing from the top.",
    personality: "Never walks when it could stomp.",
    quirk: "Stomps in rhythm and puffs steam out of its ears.",
    idle: "stomp", voice: 0.85,
    art: { body: "#4a6fa5", belly: "#dbe7ff", accent: "#c0c8d0", glow: "#7df9ff", pattern: "stripes", patternColor: "#3a5a8a", eyes: "determined", mouth: "flat", feature: "ball", wear: ["steam"] },
  },
  {
    id: "glitch", name: "Glitch", rarity: "rare",
    look: "Midnight purple with hot pink pixels and one square eye, one round eye.",
    personality: "Its screen-face glitches into silly faces.",
    quirk: "Its face flickers through a heart, a star and a question mark, then back.",
    idle: "glitch", voice: 1.0,
    art: { body: "#3b3f58", belly: "#c6f7ff", accent: "#ff4fd8", glow: "#4ff0ff", pattern: "pixels", patternColor: "#ff4fd8", eyes: "glitch", mouth: "grin", feature: "bolt" },
  },
  {
    id: "jukebolt", name: "Jukebolt", rarity: "rare",
    look: "Tangerine with a speaker in its belly, chunky headphones and music notes floating up.",
    personality: "Plays music from the speaker in its belly.",
    quirk: "Its belly speaker thumps along to the level music.",
    idle: "dance", voice: 1.05,
    art: { body: "#ff9f43", belly: "#2b2b3a", accent: "#2b2b3a", glow: "#7df9ff", pattern: "speaker", patternColor: "#ffd23f", eyes: "happy", mouth: "open", wear: ["headphones", "notes"], wearColor: "#3a86ff" },
  },
  {
    id: "professor-cog", name: "Professor Cog", rarity: "rare",
    look: "Sage green with round glasses, a red bow tie and a brass gear antenna.",
    personality: "Very small, very smart, very polite.",
    quirk: "Pushes up its glasses and goes 'hmm-beep'.",
    idle: "nod", voice: 0.95,
    art: { body: "#9fb7a6", belly: "#fff6dd", accent: "#c9a227", glow: "#7df9ff", eyes: "round", mouth: "smile", feature: "gear", wear: ["glasses", "bowtie"], wearColor: "#e84a5f" },
  },
  {
    id: "shiny", name: "Shiny", rarity: "rare",
    look: "Mirror chrome with sparkles, star eyes and a gold ball antenna.",
    personality: "Polishes itself every five minutes. Squeaky clean.",
    quirk: "Huffs on its tummy and polishes it with a tiny arm.",
    idle: "sparkle", voice: 1.2,
    art: { body: "#dfe9f2", belly: "#ffffff", accent: "#ffcf3f", glow: "#ffe066", pattern: "stars", patternColor: "#ffffff", eyes: "star", mouth: "smile", feature: "ball", wear: ["sparkles"] },
  },
  {
    id: "astro", name: "Astro", rarity: "super",
    look: "Space-suit white with gold stars, a glass bubble helmet and a navy chest panel.",
    personality: "Built for outer space, but likes the hub better.",
    quirk: "Fires its rocket boots, hovers, and drifts down like a feather.",
    idle: "float", voice: 1.1,
    art: { body: "#f4f6fb", belly: "#2a3a7a", accent: "#ff5f6d", glow: "#7df9ff", pattern: "stars", patternColor: "#ffc83d", eyes: "big", mouth: "open", wear: ["bubbleHelmet", "sparkles"] },
  },
]);

const PEAKS = area("peaks", [
  {
    id: "snowball", name: "Snowball", rarity: "common",
    look: "Snow-white wool, a blue-grey face and a blue beanie.",
    personality: "Rolls more than it walks.",
    quirk: "Tucks into a ball, rolls a little way, then pops back up.",
    idle: "roll", voice: 1.1,
    art: { body: "#ffffff", belly: "#9fb3c8", accent: "#e8e0d0", eyes: "round", mouth: "smile", wear: ["beanie"], wearColor: "#4f8cff" },
  },
  {
    id: "mittens", name: "Mittens", rarity: "common",
    look: "Cream wool, a cocoa-brown face and fluffy red earmuffs.",
    personality: "Always a bit cold, always very cuddly.",
    quirk: "Shivers, then fluffs up twice as big.",
    idle: "shiver", voice: 1.15,
    art: { body: "#fff4dc", belly: "#a0785a", accent: "#f0e6d0", eyes: "big", mouth: "o", wear: ["earmuffs"], wearColor: "#e84a5f" },
  },
  {
    id: "biscuit", name: "Biscuit", rarity: "common",
    look: "Golden-tan wool with crumb speckles, little horns and a cookie.",
    personality: "Smells like warm cookies. Nobody knows why.",
    quirk: "Nibbles its cookie; the crumbs fall into its wool and stay there.",
    idle: "chomp", voice: 1.0,
    art: { body: "#e3b77a", belly: "#8a5a3b", accent: "#f5e6c8", pattern: "speckles", patternColor: "#b8834a", eyes: "happy", mouth: "smile", feature: "horns", wear: ["cookie"] },
  },
  {
    id: "puff", name: "Puff", rarity: "common",
    look: "Cotton-candy pink wool, huge eyes and a pink bow.",
    personality: "So fluffy it bounces off walls.",
    quirk: "Sneezes and puffs up into a perfectly round ball.",
    idle: "puff", voice: 1.3,
    art: { body: "#ffd6e8", belly: "#c98aa5", accent: "#fff0f6", eyes: "big", mouth: "open", wear: ["bow"], wearColor: "#ff5fa2", size: 0.92 },
  },
  {
    id: "flurry", name: "Flurry", rarity: "common",
    look: "Ice-blue wool with white snowflakes, tongue always out.",
    personality: "Catches snowflakes on its tongue. Counts them. Loses count.",
    quirk: "Looks up with its tongue out, waiting for snow.",
    idle: "nod", voice: 1.05,
    art: { body: "#cfe9ff", belly: "#7fa6c2", accent: "#ffffff", pattern: "snowflakes", patternColor: "#ffffff", eyes: "round", mouth: "tongue" },
  },
  {
    id: "grumble", name: "Grumble", rarity: "common",
    look: "Storm-grey wool, a frowny brow and two little horns.",
    personality: "Grumpy face, softest heart in the mountains.",
    quirk: "Huffs and turns away, then sneaks back for a hug.",
    idle: "puff", voice: 0.75,
    art: { body: "#7d8590", belly: "#4a4f57", accent: "#e0d8c8", eyes: "determined", mouth: "flat", feature: "horns" },
  },
  {
    id: "cocoa", name: "Cocoa", rarity: "common",
    look: "Chocolate-brown wool, a creamy face and a steaming mug.",
    personality: "Hot cocoa every day, extra marshmallows.",
    quirk: "Sips its cocoa and gets a foam moustache.",
    idle: "chomp", voice: 0.95,
    art: { body: "#8b5a3c", belly: "#e8c8a8", accent: "#fff0dd", eyes: "happy", mouth: "smile", wear: ["mug"] },
  },
  {
    id: "yodel", name: "Yodel", rarity: "common",
    look: "Snowy white wool, little horns and a green mountain hat with a red feather.",
    personality: "Sings from every mountaintop.",
    quirk: "Throws its head back for a 'yo-de-lay-hee!'",
    idle: "sing", voice: 1.1,
    art: { body: "#fffaf0", belly: "#b08060", accent: "#f5e6c8", eyes: "round", mouth: "open", feature: "horns", wear: ["alpineHat"], wearColor: "#3f8f4a" },
  },
  {
    id: "snooze", name: "Snooze", rarity: "common",
    look: "Lavender wool and a droopy purple nightcap.",
    personality: "Hibernates. Whenever. Wherever.",
    quirk: "Falls asleep standing up and blows a snore bubble.",
    idle: "doze", voice: 0.85,
    art: { body: "#cdb8ff", belly: "#7f6aa8", accent: "#ffffff", eyes: "sleepy", mouth: "o", wear: ["nightcap"], wearColor: "#5b4bb7" },
  },
  {
    id: "pom-pom", name: "Pom-Pom", rarity: "common",
    look: "Buttercream wool and a stripy red bobble hat.",
    personality: "Bounces like a pom-pom when it's excited, which is always.",
    quirk: "Bounces so hard its hat's bobble flops around.",
    idle: "bounce", voice: 1.25,
    art: { body: "#fff2c2", belly: "#c08a5a", accent: "#ffffff", eyes: "big", mouth: "grin", wear: ["bobbleHat"], wearColor: "#ff6b6b" },
  },
  {
    id: "twinkle", name: "Twinkle", rarity: "rare",
    look: "Night-sky navy wool full of yellow stars.",
    personality: "Its wool sparkles like the night sky.",
    quirk: "The stars in its fluff twinkle on and off.",
    idle: "sparkle", voice: 1.0,
    art: { body: "#2b2f6b", belly: "#9aa3e0", accent: "#ffe066", pattern: "stars", patternColor: "#ffe066", eyes: "big", mouth: "smile" },
  },
  {
    id: "avalanche", name: "Avalanche", rarity: "rare",
    look: "Extra-shaggy white wool, tiny tusks and a very serious face.",
    personality: "Small, but thinks it's an avalanche.",
    quirk: "Charges three steps, runs out of puff and sits down.",
    idle: "charge", voice: 0.9,
    art: { body: "#f2f7ff", belly: "#8899aa", accent: "#fff8e6", eyes: "determined", mouth: "grin", feature: "tusks shaggy" },
  },
  {
    id: "fuzzbert", name: "Fuzzbert", rarity: "rare",
    look: "Tangerine wool, orange snow goggles and a blue racing scarf.",
    personality: "A downhill daredevil who hasn't learned to stop yet.",
    quirk: "Slides past Arni on its tummy, can't stop, bumps into him.",
    idle: "slide", voice: 1.1,
    art: { body: "#ffb35c", belly: "#8a5a3b", accent: "#ffffff", eyes: "round", mouth: "open", wear: ["goggles", "scarf"], wearColor: "#3a86ff" },
  },
  {
    id: "icebeard", name: "Icebeard", rarity: "rare",
    look: "Frosty white wool, curly horns and a long icicle beard.",
    personality: "Acts like a wise old mountain grandpa. Is three days old.",
    quirk: "Strokes its icicle beard and nods slowly at everything.",
    idle: "nod", voice: 0.7,
    art: { body: "#e6eef5", belly: "#8fa0b0", accent: "#e8f8ff", eyes: "sleepy", mouth: "smile", feature: "horns", wear: ["icebeard"] },
  },
  {
    id: "lumi", name: "Lumi", rarity: "super",
    look: "Shimmering white wool rippling with northern lights, star eyes and an ice tiara.",
    personality: "Lights up the whole mountain when it's happy.",
    quirk: "Waves of green and purple light wash through its wool.",
    idle: "sparkle", voice: 1.2,
    art: { body: "#e9fbff", belly: "#6c8fb8", accent: "#b8f3ff", pattern: "aurora", patternColor: "#8affc1", eyes: "star", mouth: "open", wear: ["tiara", "sparkles"] },
  },
]);

const LAGOON = area("lagoon", [
  {
    id: "splash", name: "Splash", rarity: "common",
    look: "Sky blue with a white tummy and a little blue head fin.",
    personality: "Splashes everyone. It means it as a hug.",
    quirk: "Slaps the ground with a flipper: splish!",
    idle: "stomp", voice: 1.15,
    art: { body: "#4fc3f7", belly: "#e8faff", accent: "#2e86de", eyes: "big", mouth: "open", feature: "fin" },
  },
  {
    id: "bubbles", name: "Bubbles", rarity: "common",
    look: "Sea-glass aqua with pale spots and a stream of bubbles.",
    personality: "Talks in bubbles. Nobody minds.",
    quirk: "Blows a chain of bubbles that pop one by one.",
    idle: "puff", voice: 1.2,
    art: { body: "#6ee7d8", belly: "#e5fffb", accent: "#2bb3a3", pattern: "spots", patternColor: "#a8f5ec", eyes: "round", mouth: "o", wear: ["bubbles"] },
  },
  {
    id: "shelly", name: "Shelly", rarity: "common",
    look: "Coral pink wearing a scallop shell as a hat.",
    personality: "Collects shells and wears the very best one.",
    quirk: "Holds a shell to its ear and listens to the sea.",
    idle: "nod", voice: 1.05,
    art: { body: "#ff9e9e", belly: "#fff0e8", accent: "#ff6f6f", eyes: "round", mouth: "smile", wear: ["shellHat"] },
  },
  {
    id: "kelp", name: "Kelp", rarity: "common",
    look: "Seaweed green with pale stripes and seaweed draped round its neck.",
    personality: "Slow and mellow. Goes with the flow.",
    quirk: "Sways side to side like seaweed in a current.",
    idle: "sway", voice: 0.85,
    art: { body: "#4e9a6b", belly: "#d6f5c8", accent: "#2f6e46", pattern: "stripes", patternColor: "#7cc48f", eyes: "sleepy", mouth: "smile", wear: ["seaweed"] },
  },
  {
    id: "pearl", name: "Pearl", rarity: "common",
    look: "Creamy white with a lilac fin and a pearl necklace; looks at the floor a lot.",
    personality: "Shy and shiny.",
    quirk: "Hides its face behind a flipper, then peeks out.",
    idle: "peek", voice: 1.1,
    art: { body: "#f4efe6", belly: "#ffffff", accent: "#c7a8f2", eyes: "shy", mouth: "smile", feature: "fin", wear: ["pearls"] },
  },
  {
    id: "squirt", name: "Squirt", rarity: "common",
    look: "Extra small and teal, with a little water fountain on top.",
    personality: "Squirts water when it's surprised. Is surprised a lot.",
    quirk: "A tiny fountain spurts out of its head.",
    idle: "puff", voice: 1.35,
    art: { body: "#38b2ac", belly: "#d8fff9", accent: "#1e7f7a", eyes: "big", mouth: "o", wear: ["spout"], size: 0.88 },
  },
  {
    id: "noodle", name: "Noodle", rarity: "common",
    look: "Sunshine yellow with freckles and an extra-long neck.",
    personality: "Neck too long, curiosity longer.",
    quirk: "Stretches its neck way up to peek at things.",
    idle: "peek", voice: 1.0,
    art: { body: "#ffd84d", belly: "#fff8d8", accent: "#ffb020", freckles: true, eyes: "round", mouth: "grin", feature: "long" },
  },
  {
    id: "dipper", name: "Dipper", rarity: "common",
    look: "Deep blue with a yellow snorkel mask.",
    personality: "Always ready for a deep dive.",
    quirk: "Puffs out its cheeks and holds its breath for no reason.",
    idle: "puff", voice: 0.95,
    art: { body: "#3a6fd8", belly: "#dde8ff", accent: "#ffd23f", eyes: "round", mouth: "smile", wear: ["snorkel"] },
  },
  {
    id: "sandy", name: "Sandy", rarity: "common",
    look: "Sandy beige and dappled, with a red sand bucket.",
    personality: "Builds sandcastles, knocks them down, laughs every time.",
    quirk: "Digs a little hole with its flipper and peers into it.",
    idle: "dig", voice: 1.05,
    art: { body: "#e7c78f", belly: "#fff3dc", accent: "#c49a5a", pattern: "dapple", patternColor: "#d4ad6e", eyes: "happy", mouth: "open", feature: "fin", wear: ["bucket"] },
  },
  {
    id: "ripple", name: "Ripple", rarity: "common",
    look: "Lilac with pale wavy lines and a purple fin.",
    personality: "Its giggles come out in little ripples.",
    quirk: "Hums, and rings of ripples spread out around it.",
    idle: "sing", voice: 1.0,
    art: { body: "#b39ddb", belly: "#f3edff", accent: "#7e57c2", pattern: "waves", patternColor: "#d9ccff", eyes: "round", mouth: "smile", feature: "fin" },
  },
  {
    id: "patch", name: "Patch", rarity: "rare",
    look: "Lagoon teal in a pirate hat (with a heart, not a skull) and an eyepatch.",
    personality: "A tiny pirate who only ever steals hugs.",
    quirk: "Squeaks 'Arrr!' and points a flipper at the horizon.",
    idle: "point", voice: 1.15,
    art: { body: "#4fa3a5", belly: "#e8fff4", accent: "#2f6e6f", eyes: "round", mouth: "grin", wear: ["pirateHat", "eyepatch"] },
  },
  {
    id: "glowfin", name: "Glowfin", rarity: "rare",
    look: "Deep-sea navy with glowing cyan dots and a glowing lure on its head.",
    personality: "Lights the way in the dark, deep water.",
    quirk: "The lure on its head blinks on and off.",
    idle: "blink", voice: 0.9,
    art: { body: "#1b2a5c", belly: "#3f57a8", accent: "#ffe066", pattern: "glowdots", patternColor: "#7df9ff", eyes: "big", mouth: "smile", feature: "lure" },
  },
  {
    id: "coral", name: "Coral", rarity: "rare",
    look: "Peachy orange with pink coral growing on its back and a tiny fish living in it.",
    personality: "Has a tiny fish roommate living in the coral on its back.",
    quirk: "The fish peeks out, sees Arni, and ducks back in.",
    idle: "peek", voice: 1.05,
    art: { body: "#ff8c69", belly: "#fff0e6", accent: "#ff5f8a", eyes: "round", mouth: "open", wear: ["coral"] },
  },
  {
    id: "tubular", name: "Tubular", rarity: "rare",
    look: "Turquoise with an orange fin, shades and a surfboard.",
    personality: "Surf's up. Always. Even on land.",
    quirk: "Rides an invisible wave, flippers out, wobbling.",
    idle: "sway", voice: 1.0,
    art: { body: "#29c7ac", belly: "#e6fff9", accent: "#ff7f50", eyes: "round", mouth: "grin", feature: "fin", wear: ["surfboard", "sunglasses"] },
  },
  {
    id: "nessie", name: "Nessie", rarity: "super",
    look: "Misty loch green with pale star marks, a long neck, a tartan scarf and a cloud of mist.",
    personality: "Mysterious, misty, and the most famous baby in the Lagoon.",
    quirk: "Vanishes in a puff of mist and pops up somewhere else.",
    idle: "vanish", voice: 0.8,
    art: { body: "#2e8b74", belly: "#c8f2e0", accent: "#ffd23f", pattern: "stars", patternColor: "#e0fff4", eyes: "wink", mouth: "smirk", feature: "fin long", wear: ["tartanScarf", "mist"] },
  },
]);

const SKY = area("sky", [
  {
    id: "swoop", name: "Swoop", rarity: "common",
    look: "Sky blue with an orange beak and wings always up, ready for a hug.",
    personality: "Swoops in for hugs from very far away.",
    quirk: "Does a loop-the-loop and lands a little dizzy.",
    idle: "spin", voice: 1.15,
    art: { body: "#6ec6ff", belly: "#eef9ff", accent: "#ffb347", eyes: "big", mouth: "open", feature: "long up" },
  },
  {
    id: "breezy", name: "Breezy", rarity: "common",
    look: "Mint green with a round crest and a pink scarf that's always flying.",
    personality: "Light as a breeze and twice as chatty.",
    quirk: "Its scarf flutters even when there's no wind.",
    idle: "sway", voice: 1.1,
    art: { body: "#8ee3c8", belly: "#f0fff8", accent: "#ffcc66", eyes: "happy", mouth: "smile", feature: "round", wear: ["scarf"], wearColor: "#ff6fae" },
  },
  {
    id: "gusty", name: "Gusty", rarity: "common",
    look: "Silver grey with flying goggles and a determined face.",
    personality: "Wants to be a stunt flyer when it grows up.",
    quirk: "Salutes with a wing, then wobbles.",
    idle: "wave", voice: 0.95,
    art: { body: "#9aa7b8", belly: "#eef2f7", accent: "#ff8a3d", eyes: "determined", mouth: "grin", feature: "long", wear: ["aviator"] },
  },
  {
    id: "nimbus", name: "Nimbus", rarity: "common",
    look: "Cloud white with a little cloud resting on its head.",
    personality: "Naps on clouds. Sometimes gets mistaken for one.",
    quirk: "Dozes off and floats up a little while it sleeps.",
    idle: "float", voice: 0.9,
    art: { body: "#f0f6ff", belly: "#ffffff", accent: "#9ec9ff", eyes: "sleepy", mouth: "o", feature: "round", wear: ["cloudHat"] },
  },
  {
    id: "bella", name: "Bella", rarity: "common",
    look: "Extra small and lemon yellow, with a bright orange beak.",
    personality: "Small, loud and very proud.",
    quirk: "Peeps at everything: coins, clouds, its own feet.",
    idle: "hop", voice: 1.4,
    art: { body: "#ffe066", belly: "#fffbe0", accent: "#ff9f1c", eyes: "big", mouth: "open", feature: "round", size: 0.85 },
  },
  {
    id: "kite", name: "Kite", rarity: "common",
    look: "Kite red with yellow diamonds and a ribbon bow on its tail.",
    personality: "Lives for windy days.",
    quirk: "The ribbon on its tail dances in the wind.",
    idle: "sway", voice: 1.05,
    art: { body: "#ff5d5d", belly: "#fff0f0", accent: "#ffd23f", pattern: "diamonds", patternColor: "#ffd23f", eyes: "round", mouth: "smile", feature: "long", wear: ["ribbon"] },
  },
  {
    id: "doodle", name: "Doodle", rarity: "common",
    look: "Purple with white scribbles all over and a pencil under its wing.",
    personality: "Draws pictures in the sky with its contrail.",
    quirk: "Draws a little heart in the air with its wingtip.",
    idle: "sparkle", voice: 1.1,
    art: { body: "#b28dff", belly: "#f6f0ff", accent: "#ffb347", pattern: "scribble", patternColor: "#ffffff", eyes: "round", mouth: "tongue", feature: "double", wear: ["pencil"] },
  },
  {
    id: "sunny", name: "Sunny", rarity: "common",
    look: "Sunset orange with a red beak and cool shades.",
    personality: "Always finds the sunny side.",
    quirk: "Spreads its wings and sunbathes, even indoors.",
    idle: "pose", voice: 1.05,
    art: { body: "#ffb347", belly: "#fff4d6", accent: "#ff6b35", eyes: "round", mouth: "grin", feature: "round", wear: ["sunglasses"] },
  },
  {
    id: "hiccup", name: "Hiccup", rarity: "common",
    look: "Candy pink with freckles and a double crest.",
    personality: "Has the hiccups. Has always had the hiccups.",
    quirk: "Every hiccup bounces it a little into the air: hic!",
    idle: "hop", voice: 1.25,
    art: { body: "#ff9ecf", belly: "#fff0f7", accent: "#ffcc33", freckles: true, eyes: "big", mouth: "o", feature: "double" },
  },
  {
    id: "twirl", name: "Twirl", rarity: "common",
    look: "Turquoise in a rainbow propeller cap.",
    personality: "Spins when it's happy, gets dizzy, stays happy.",
    quirk: "Spins until little stars circle its head.",
    idle: "spin", voice: 1.15,
    art: { body: "#3fd0c9", belly: "#e8fffd", accent: "#ff7aa8", eyes: "happy", mouth: "open", feature: "long", wear: ["propCap"] },
  },
  {
    id: "captain-cumulus", name: "Captain Cumulus", rarity: "rare",
    look: "Navy blue in a white captain's cap with a gold badge.",
    personality: "Captain of a crew of one, and very proud of the crew.",
    quirk: "Points forward heroically and shouts 'Onward!' (it comes out as a squeak).",
    idle: "point", voice: 0.9,
    art: { body: "#4a78c9", belly: "#eaf1ff", accent: "#ffd23f", eyes: "determined", mouth: "smile", feature: "long", wear: ["captainHat"] },
  },
  {
    id: "stormy", name: "Stormy", rarity: "rare",
    look: "Thundercloud grey with a yellow lightning stripe and its own little rain cloud.",
    personality: "A moody little storm with thunder burps.",
    quirk: "Its own tiny rain cloud follows it and drizzles on its head.",
    idle: "shiver", voice: 0.85,
    art: { body: "#5b6378", belly: "#c9cfdc", accent: "#ffe066", pattern: "zigzag", patternColor: "#ffe066", eyes: "determined", mouth: "flat", feature: "double", wear: ["rainCloud"] },
  },
  {
    id: "dusky", name: "Dusky", rarity: "rare",
    look: "Twilight purple with a pink tummy, tiny stars and a crescent-moon clip.",
    personality: "Comes alive at sunset, yawns at sunrise.",
    quirk: "Yawns all day, then sparkles when the hub turns to night.",
    idle: "doze", voice: 1.0,
    art: { body: "#8e5bd6", belly: "#ffd1e8", accent: "#ff9ecf", pattern: "stars", patternColor: "#fff4b0", eyes: "sleepy", mouth: "smile", feature: "round", wear: ["moonClip"] },
  },
  {
    id: "plume", name: "Plume", rarity: "rare",
    look: "Flamingo pink with a feathery purple plume and a fluffy feather boa.",
    personality: "The fanciest flyer in the whole sky.",
    quirk: "Fluffs its feather boa and strikes a pose.",
    idle: "pose", voice: 1.1,
    art: { body: "#ff7fbf", belly: "#fff0f8", accent: "#b388ff", eyes: "wink", mouth: "smile", feature: "plume", wear: ["boa"] },
  },
  {
    id: "comet", name: "Comet", rarity: "super",
    look: "Midnight blue covered in stars, with a shooting-star crest and star eyes.",
    personality: "Says it fell from the stars. Might be true.",
    quirk: "Leaves a trail of sparkles everywhere it flies.",
    idle: "sparkle", voice: 1.2,
    art: { body: "#1e2a5a", belly: "#3c4f9a", accent: "#ffd23f", pattern: "stars", patternColor: "#ffffff", eyes: "star", mouth: "open", feature: "star up", wear: ["sparkles"] },
  },
]);

const GOAT = area("goat", [
  {
    id: "bleat", name: "Bleat", rarity: "common",
    look: "Snowy white with pink cheeks and two tiny horn nubs; mouth wide open.",
    personality: "Bleats at everything, especially nothing.",
    quirk: "Shouts a tiny 'MEH!' and looks very proud of it.",
    idle: "sing", voice: 1.2,
    art: { body: "#f7f5f0", belly: "#ffd8c8", accent: "#c9b59a", eyes: "round", mouth: "bleat", feature: "nubs" },
  },
  {
    id: "clover", name: "Clover", rarity: "common",
    look: "Oatmeal with brown patches and a four-leaf clover in its mouth.",
    personality: "Eats flowers, clovers and, once, a sock.",
    quirk: "Chews and chews and chews and chews.",
    idle: "chomp", voice: 1.05,
    art: { body: "#f0e2c8", belly: "#fff4e6", accent: "#b89a74", pattern: "patches", patternColor: "#a8774f", eyes: "happy", mouth: "smile", feature: "nubs", wear: ["clover"] },
  },
  {
    id: "hopscotch", name: "Hopscotch", rarity: "common",
    look: "Chestnut brown with a light dapple and huge excited eyes.",
    personality: "Can't stop boinging.",
    quirk: "Boings straight up in the air on stiff little legs.",
    idle: "bounce", voice: 1.25,
    art: { body: "#a8774f", belly: "#f3dcc0", accent: "#e8d8b8", pattern: "dapple", patternColor: "#d6b48c", eyes: "big", mouth: "open", feature: "nubs" },
  },
  {
    id: "jingle", name: "Jingle", rarity: "common",
    look: "Silver grey with curly horns and a gold bell on a red collar.",
    personality: "Its bell rings when it giggles, so you always know.",
    quirk: "Shakes its head to jingle its bell, then giggles.",
    idle: "shiver", voice: 1.1,
    art: { body: "#cfd5dc", belly: "#fff0f0", accent: "#8a8f96", eyes: "round", mouth: "smile", feature: "curly", wear: ["bell"] },
  },
  {
    id: "butterscotch", name: "Butterscotch", rarity: "common",
    look: "Golden caramel with freckles, sleepy eyes and a daisy crown.",
    personality: "Sweet and dozy. Naps standing up.",
    quirk: "Nods off, tips over stiff as a board, wakes up and carries on.",
    idle: "topple", voice: 0.95,
    art: { body: "#e8b04f", belly: "#fff1d0", accent: "#a9773a", freckles: true, eyes: "sleepy", mouth: "smile", feature: "nubs", wear: ["flowerCrown"] },
  },
  {
    id: "pickles", name: "Pickles", rarity: "common",
    look: "White with black patches, a little beard and a green bandana.",
    personality: "Climbs everything, including you.",
    quirk: "Hops onto the nearest thing and stands on top, very pleased.",
    idle: "hop", voice: 1.0,
    art: { body: "#fafafa", belly: "#ffd8d8", accent: "#c9b59a", pattern: "patches", patternColor: "#3a3a3a", eyes: "determined", mouth: "grin", feature: "nubs beard", wear: ["bandana"], wearColor: "#4caf50" },
  },
  {
    id: "bonk", name: "Bonk", rarity: "rare",
    look: "Cocoa brown with curly horns and a plaster on its forehead.",
    personality: "Headbutts with love. Lots of love.",
    quirk: "Lowers its head, does a tiny run-up, bonk! Sees stars, very happy.",
    idle: "bonk", voice: 0.95,
    art: { body: "#8c6a52", belly: "#f0d8c0", accent: "#f3e6cc", eyes: "determined", mouth: "grin", feature: "curly", wear: ["bandage"] },
  },
  {
    id: "squeaker", name: "Squeaker", rarity: "rare",
    look: "Extra small and lilac, with huge eyes and a huge open mouth.",
    personality: "Tries to scream like the big goats. Squeaks.",
    quirk: "Takes a huuuuge breath and lets out the tiniest squeak.",
    idle: "puff", voice: 1.45,
    art: { body: "#d8c3e8", belly: "#fff0fa", accent: "#a88cc0", eyes: "big", mouth: "bleat", feature: "nubs", size: 0.88 },
  },
  {
    id: "princess-bleatrice", name: "Princess Bleatrice", rarity: "super",
    look: "Cream white with golden curly horns, star eyes, a little crown and a royal purple cape.",
    personality: "The Goat King's littlest kid: royal, regal and ridiculous.",
    quirk: "Demands that you bow, then bows back even lower.",
    idle: "nod", voice: 1.15,
    art: { body: "#fffaf2", belly: "#ffd8e0", accent: "#ffcf3f", eyes: "star", mouth: "smile", feature: "curly", wear: ["cape", "crown", "sparkles"] },
  },
]);

const GALLERY = area("gallery", [
  {
    id: "daub", name: "Daub", rarity: "common",
    look: "Sunflower yellow with thick brushy dabs of orange all over, like it rolled through wet paint.",
    personality: "Leaves little yellow footprints. Says they're art.",
    quirk: "Dabs a spot of paint on the nearest thing and steps back to admire it.",
    idle: "point", voice: 1.15,
    art: { body: "#f6c431", belly: "#fff1b8", accent: "#e07a1f", pattern: "scribble", patternColor: "#e8902a", eyes: "happy", mouth: "smile", feature: "trumpet", wear: ["pencil"] },
  },
  {
    id: "swirl", name: "Swirl", rarity: "common",
    look: "Deep blue with pale blue curls painted on its tummy and a crest that curls right round.",
    personality: "Gets dizzy on purpose. Thinks it's the best feeling.",
    quirk: "Spins in a slow circle, then wobbles.",
    idle: "spin", voice: 1.1,
    art: { body: "#2f56b0", belly: "#cfe0ff", accent: "#f2d04a", pattern: "waves", patternColor: "#8fb4ff", eyes: "big", mouth: "open", feature: "curl" },
  },
  {
    id: "ochre", name: "Ochre", rarity: "common",
    look: "Warm earthy gold with a crest of green petals and a crown of flowers.",
    personality: "Turns to face the sun wherever it is. Even indoors.",
    quirk: "Tilts its head up, closes its eyes and soaks in the warmth.",
    idle: "sway", voice: 1.0,
    art: { body: "#c98a2b", belly: "#f7dca0", accent: "#5f9a3a", eyes: "sleepy", mouth: "smile", feature: "petals", wear: ["flowerCrown"] },
  },
  {
    id: "sunpetal", name: "Sunpetal", rarity: "common",
    look: "Bright petal orange with yellow spots, two little trumpets for a crest and a painter's scarf.",
    personality: "Wants to paint your portrait. Only owns yellow.",
    quirk: "Holds up a claw like a brush and squints at you.",
    idle: "pose", voice: 1.2,
    art: { body: "#f29a2e", belly: "#ffe7b0", accent: "#ffd23f", pattern: "spots", patternColor: "#ffd84a", eyes: "wink", mouth: "grin", feature: "twin", wear: ["scarf"], wearColor: "#3d6fd1" },
  },
  {
    id: "impasto", name: "Impasto", rarity: "rare",
    look: "Painted in thick strokes of blue and gold, with a crest like a paintbrush and a crescent-moon clip.",
    personality: "Very serious about colour. Hums while it works.",
    quirk: "Paints a tiny swirl in the air, which floats off like a star.",
    idle: "sparkle", voice: 1.05,
    art: { body: "#3a62c4", belly: "#e6eeff", accent: "#f4c543", pattern: "scribble", patternColor: "#f4c543", eyes: "determined", mouth: "smirk", feature: "brush", wear: ["moonClip", "sparkles"] },
  },
  {
    id: "starling", name: "Starling", rarity: "super",
    look: "The night sky itself: deep navy with glowing haloed stars, a golden crescent-moon crest and star eyes.",
    personality: "Stepped out of a painting one night and decided to stay.",
    quirk: "Its stars twinkle in time to any music it hears.",
    idle: "float", voice: 1.25,
    art: { body: "#16245a", belly: "#2f4fa8", accent: "#ffd23f", pattern: "stars", patternColor: "#fff3b0", eyes: "star", mouth: "open", feature: "moon", wear: ["notes", "sparkles"] },
  },
]);

/** All 90 rescuable babies, grouped by area in BABY_AREAS order. */
export const BABIES: readonly Baby[] = [...JUNGLE, ...FACTORY, ...PEAKS, ...LAGOON, ...SKY, ...GOAT, ...GALLERY];

/** The Golden Egg's baby (finale reward). Not one of the 90. Based on a real plush T. rex. */
export const GOLDEN_BABY: Baby = {
  id: "rocco", name: "Rocco", species: "golden", area: "finale", rarity: "legendary",
  look: "A soft, tie-dye blue plush T. rex with a big round head, felt teeth, shiny teal spikes and a few gold stars.",
  personality: "The egg Rex guarded most closely. Squishy, brave, and glad to finally meet everyone.",
  quirk: "Hums a lullaby, and every baby in the nest hums along.",
  idle: "sing", voice: 1.0,
  art: { body: "#5cb8ee", belly: "#d6eefc", accent: "#2f6f9f", pattern: "patches", patternColor: "#8fd0f6", eyes: "bead", mouth: "teeth", wear: ["sparkles"] },
};

export type SpecialBabyId = "madi" | "ella" | "makayla";

/**
 * The special-edition buddies, one per secret code (unlockCodes.ts). For looks
 * only: they have no power, and they aren't among the 90. They wear the pixel
 * people from the credits (babyAssets.ts), so `art` only gives their colours.
 */
export const SPECIAL_BABIES: readonly (Baby & { id: SpecialBabyId })[] = [
  {
    id: "madi", name: "Madi", species: "friend", area: "special", rarity: "special",
    look: "Pixel-perfect: long brown hair with golden ends, a dark buttoned top and light jeans.",
    personality: "Always up for just one more level.",
    quirk: "Hops on the spot, ready to go.",
    idle: "hop", voice: 1.0,
    art: { body: "#2b2f42", belly: "#a9c6de", accent: "#4b3022", eyes: "big", mouth: "smile" },
  },
  {
    id: "ella", name: "Ella", species: "friend", area: "special", rarity: "special",
    look: "Pixel-perfect: long dark hair with minty ends, a cream sweater and blue jeans.",
    personality: "Knows a secret, and might even share it.",
    quirk: "Hops on the spot, looking around for secrets.",
    idle: "hop", voice: 1.12,
    art: { body: "#f3ead3", belly: "#466a96", accent: "#9fe3c4", eyes: "big", mouth: "smile" },
  },
  {
    id: "makayla", name: "Makayla", species: "friend", area: "special", rarity: "special",
    look: "Pixel-perfect: dark hair with bright orange ends, a pink sweater and a huge grin.",
    personality: "The biggest grin in the whole valley.",
    quirk: "Hops on the spot, grinning.",
    idle: "hop", voice: 1.25,
    art: { body: "#f6cfd3", belly: "#2b2836", accent: "#f0a53c", eyes: "big", mouth: "grin" },
  },
];

/**
 * Rocco's buddy ability (the roar beam), as timing and art data for the game.
 * The three tummy lights come on one at a time, all three flash, he roars,
 * then the beam fires straight ahead. Light spots are in the 64×64 sprite's
 * coordinates; the frames are rocco-lights-1..3.svg, rocco-roar.svg and the
 * tileable rocco-beam.svg strip, which starts at `beamFrom`.
 */
export const ROCCO_BEAM = {
  lights: [[28, 40], [37, 46], [27, 51]] as ReadonlyArray<readonly [number, number]>,
  lightBeatMs: 300,
  flashMs: 450,
  roarMs: 550,
  beamMs: 900,
  beamFrom: [62, 27] as readonly [number, number],
  /** The same spot on the goat kid's art (goat mode): just in front of its little mouth (the chibi kid has no snout). */
  beamFromGoat: [52, 40] as readonly [number, number],
  /** Rocco follows behind Arni, so the beam often passes through Arni: it never hurts Arni. */
  hurtsArni: false,
} as const;

export function babiesIn(a: BabyArea): Baby[] {
  return BABIES.filter((b) => b.area === a);
}

export function babyById(id: string): Baby | undefined {
  if (id === GOLDEN_BABY.id) return GOLDEN_BABY;
  return BABIES.find((b) => b.id === id) ?? SPECIAL_BABIES.find((b) => b.id === id);
}
