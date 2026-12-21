import type { SoundId } from "../../audio/sfx.js";
import { bossConfig, type BossConfig } from "../../boss.js";
import type { BossId, HitHow } from "../../bossDef.js";
import type { SongId } from "../../audio/music.js";
import { FINAL_BOSS_SONG } from "../../decorations.js";

/** What a boss's voice can do to the scene. */
export interface VoiceApi {
  say(text: string, color: string, ms: number): void;
  play(id: SoundId): void;
  shake(ms: number, intensity: number): void;
  /** Dust at an offset from the boss's feet (x forward in facing direction). */
  dust(forward: number, up: number, count: number): void;
  /** A quick side-to-side wobble (e.g. seeing stars). */
  wobble(): void;
}

/**
 * A boss's personality: the lines and sounds for its events. Kept out of the
 * shared runtime so each boss can have its own catchphrases.
 */
export interface BossVoice {
  onEvents(events: readonly string[], v: VoiceApi): void;
  /** A hit bounced off; `mode` is the boss's mode at the time. */
  onImmune(mode: string, v: VoiceApi): void;
  /** `how`: what landed the blow (a whipped cannonball stuns Captain Plantain; the rest hurt). `was`: the mode it caught him in. */
  onHit(hitsLeft: number, v: VoiceApi, how?: HitHow, was?: string): void;
  hitSound: SoundId;
  defeatSound: SoundId;
  defeatLine: string;
  /** The fight's tune (default: Rex's boss tune). */
  music?: SongId;
}

/** What Rex shouts from the throne while the guards fight. */
const THRONE_TAUNTS = ["Guards! Get that dino!", "Ha! You'll never reach my throne!", "More bananas! Attack!", "Peel that dino!"];

/** Does a Rex fight with this config ever summon minions? (Only the full 3-hit fight reaches phase 3.) */
export function rexSummons(cfg: BossConfig): boolean {
  return cfg.hits >= 3;
}

/** Given (preview only): the level's difficulty. Without it Rex is the live game's Rex. */
export interface VoiceOpts {
  difficulty: number;
}

/** With a difficulty whose fight summons nothing (a short fight): Rex doesn't call minions, so he doesn't say so. */
function rexVoice(opts?: VoiceOpts): BossVoice {
  const summons = opts ? rexSummons(bossConfig(opts.difficulty)) : true;
  let tauntIndex = 0;
  return {
    hitSound: "rexHit",
    defeatSound: "rexDefeat",
    defeatLine: "Nooo! My bananas!",
    onImmune(mode, v) {
      // Not dizzy: a cheeky "ha!" so kids learn to wait for the stars.
      if (mode === "throne") v.say("Beat my guards first!", "#ffd36a", 900);
      else if (mode !== "hurt" && mode !== "intro") v.say("Ha! Too slow!", "#ffd36a", 700);
    },
    onHit(hitsLeft, v) {
      v.say(hitsLeft === 2 ? "OUCH! My peel!" : summons ? "Grr! Get them, minions!" : "Grr! You got me!", "#ff4f7b", 1200);
    },
    onEvents(events, v) {
      const rising = events.indexOf("rise") >= 0;
      for (const e of events) {
        switch (e) {
          case "taunt":
            if (!rising) {
              v.play("rexTaunt");
              v.say("Ha! You'll never catch me, dino!", "#ffd36a", 1500);
            }
            break;
          case "throneTaunt":
            v.play("rexTaunt");
            v.say(THRONE_TAUNTS[tauntIndex++ % THRONE_TAUNTS.length], "#ffd36a", 1600);
            break;
          case "rise":
            v.play("rexCharge");
            v.say("Fine! I'll squash you myself!", "#ff7a2e", 1800);
            v.shake(300, 0.01);
            v.dust(0, 0, 14);
            break;
          case "charge":
            v.play("rexCharge");
            v.say("BANANA CHARGE!", "#ff7a2e", 700);
            v.dust(0, 0, 10);
            break;
          case "slam":
            v.play("rexSlam");
            v.shake(250, 0.012);
            v.dust(40, 40, 16);
            break;
          case "dizzy":
            v.wobble();
            break;
          case "summon":
            v.say("Minions! ATTACK!", "#9be35a", 1200);
            break;
          case "throw":
            v.play("peelThrow");
            break;
          default:
            break;
        }
      }
    },
  };
}

/** Banana Split: a giant frozen banana, cheerful and very cold. */
function bananaSplitVoice(): BossVoice {
  return {
    hitSound: "rexHit",
    defeatSound: "rexDefeat",
    defeatLine: "Brain freeze!",
    music: "bananaSplit",
    onImmune(mode, v) {
      if (mode === "slide") v.say("Too slippery!", "#bfeaff", 700);
      else if (mode === "split") v.say("Hit the wobbly half!", "#bfeaff", 900);
    },
    onHit(hitsLeft, v) {
      if (hitsLeft > 0) v.say(hitsLeft % 3 === 2 ? "SPLIT!" : "Brrr!", "#ff4f7b", 1000);
    },
    onEvents(events, v) {
      for (const e of events) {
        if (e === "slide") v.say("Wheee! Out of my way!", "#bfeaff", 1100);
        else if (e === "crash") {
          v.play("rexSlam");
          v.shake(260, 0.012);
          v.dust(60, 20, 14);
          v.wobble();
        } else if (e === "land") v.shake(90, 0.004);
        else if (e === "thaw") v.play("thaw");
      }
    },
  };
}

/** What the Goat King bellows from his throne before the fight. */
const KING_TAUNTS = ["Who dares climb to my throne?", "A dino? In MY keep?", "Bleeeh! Begone!"];

/** The Goat King: grand, loud, and very fond of his crown. */
function goatKingVoice(): BossVoice {
  let tauntIndex = 0;
  // After his first wall crash he gives the goat trick away, once.
  let hinted = false;
  return {
    hitSound: "rexHit",
    defeatSound: "rexDefeat",
    defeatLine: "My crown! Bleh…",
    music: "goatKing",
    onImmune(mode, v) {
      if (mode === "dizzy" || mode === "kneel" || mode === "breath") v.say("Stomp my crown!", "#ffd36a", 900);
      else if (mode !== "hurt" && mode !== "rise" && mode !== "throne") v.say("Ha! A king's crown is up HIGH!", "#ffd36a", 900);
    },
    onHit(hitsLeft, v) {
      v.say(hitsLeft === 4 ? "MEHH! My crown!" : hitsLeft === 2 ? "Enough! Now you'll see my RAGE!" : "Bleeat! Not the crown!", "#ff4f7b", 1300);
    },
    onEvents(events, v) {
      for (const e of events) {
        switch (e) {
          case "throneTaunt":
            v.play("guardNo");
            v.say(KING_TAUNTS[tauntIndex++ % KING_TAUNTS.length], "#ffd36a", 1600);
            break;
          case "rise":
            v.play("guardNo");
            v.say("Goats! To your KING!", "#ff7a2e", 1600);
            v.shake(300, 0.01);
            v.dust(0, 0, 14);
            break;
          case "stamp":
            v.play("rexSlam");
            v.shake(200, 0.008);
            v.dust(0, 0, 10);
            break;
          case "paw":
            v.play("minionAlert");
            v.dust(-30, 0, 6);
            break;
          case "charge":
            v.play("rexCharge");
            v.say("ROYAL CHARGE!", "#ff7a2e", 700);
            v.dust(0, 0, 10);
            break;
          case "crash":
            v.play("rexSlam");
            v.shake(250, 0.012);
            v.dust(50, 60, 16);
            break;
          case "goatCrash":
            v.say("Oof! A goat?!", "#ffffff", 900);
            break;
          case "wallCrash":
            if (!hinted) {
              hinted = true;
              v.say("Ha! No goat to stop me!", "#ffd36a", 1500);
            }
            break;
          case "dizzy":
          case "kneel":
            v.wobble();
            break;
          case "screamWindup":
            v.say("Mmmm…", "#ffd36a", 600);
            break;
          case "scream":
            v.play("goatScream");
            v.say("BLEEEEAAAT!", "#ff7a2e", 900);
            v.shake(400, 0.012);
            break;
          case "breath":
            v.say("*pant* *pant*", "#bfeaff", 1400);
            break;
          case "herd":
            v.say("Kids! Charge!", "#9be35a", 1000);
            break;
          default:
            break;
        }
      }
    },
  };
}

/** Captain Plantain: a pirate banana, gruff and a little too proud of his cannon. */
function plantainVoice(): BossVoice {
  return {
    hitSound: "plantainHit",
    defeatSound: "rexDefeat",
    defeatLine: "Me ship! Me bananas!",
    onImmune(mode, v) {
      if (mode === "reload" || mode === "aim") v.say("Ha! Only me own cannonballs can hurt me!", "#ffd36a", 2200);
      else if (mode === "stunned" || mode === "hurt" || mode === "flood" || mode === "warn") return;
    },
    onHit(hitsLeft, v, how, was) {
      if (was === "swing") v.say("Me rope! Waaah!", "#ff4f7b", 1100);
      else if (how === "reflect") v.say("Me own cannonball?!", "#ff4f7b", 1100);
      else if (hitsLeft > 0) v.say("Shiver me timbers!", "#ff4f7b", 1100);
    },
    onEvents(events, v) {
      for (const e of events) {
        switch (e) {
          case "aim":
            // A roller can't be whipped back, so he shouts it out: jump it.
            if (events.indexOf("aimRoll") >= 0) v.say("Roll 'em! Jump, landlubber!", "#ff7a2e", 900);
            else if (events.indexOf("aimLob") >= 0) v.say("Up she goes!", "#ffd36a", 800);
            else if (events.indexOf("aimSkip") >= 0) v.say("Skip 'em across the waves!", "#ffd36a", 900);
            else if (events.indexOf("aimRake") >= 0) v.say("Rake the waves!", "#ff7a2e", 900);
            else v.say("Fire!", "#ffd36a", 600);
            break;
          case "swing":
            v.say("Yo ho, away!", "#ffd36a", 800);
            break;
          case "fire":
            v.play("cannon");
            v.shake(160, 0.006);
            v.dust(40, 40, 8);
            break;
          case "floodWarn":
            v.play("floodRumble");
            v.say("Abandon ship?! Har har!", "#bfeaff", 1400);
            break;
          case "flood":
            v.shake(900, 0.005);
            break;
          case "wash":
            v.say("Man overboard!", "#bfeaff", 1000);
            break;
          case "crew":
            v.say("All hands! Swing in!", "#ffd36a", 1200);
            break;
          case "perch":
            v.say("To the crow's nest!", "#ffd36a", 1400);
            break;
          case "recover":
            v.say("Arr, that stung.", "#ffd36a", 900);
            break;
          default:
            break;
        }
      }
    },
  };
}

/** What Sky Rex shouts between moves (one short line each, as Rex's taunts always were). */
const SKY_REX_TAUNTS = ["Ha! Up here I'm unbeatable!", "No peel can touch me up here!", "Wind in my scarf!", "You'll never catch me, dino!"];

/** Sky Rex: Rex again, delighted with his new helmet and still smug about everything else. */
/** Over the climb: he can't be hit there, so he says so first. */
const CLIMB_TAUNTS = ["Can't reach me up here!", "Climb all you like, dino!", "You'll never catch me, dino!"];

function skyRexVoice(): BossVoice {
  let tauntIndex = 0;
  let climbIndex = 0;
  return {
    music: FINAL_BOSS_SONG,
    hitSound: "skyRexHit",
    defeatSound: "rexDefeat",
    defeatLine: "My airship! My helmet!",
    onImmune(mode, v) {
      // A kid who stomps too early learns to wait for the stars (or whip the ball back).
      if (mode === "pause" || mode === "aim" || mode === "hover") v.say("Ha! Too slow!", "#ffd36a", 700);
    },
    onHit(hitsLeft, v, how) {
      if (how === "reflect") v.say("My own cannonball?!", "#ff4f7b", 1100);
      else if (hitsLeft > 0) v.say("OUCH! My helmet!", "#ff4f7b", 1100);
    },
    onEvents(events, v) {
      for (const e of events) {
        switch (e) {
          case "taunt":
            v.play("rexTaunt");
            v.say(SKY_REX_TAUNTS[tauntIndex++ % SKY_REX_TAUNTS.length], "#ffd36a", 1500);
            break;
          case "climbTaunt":
            v.play("rexTaunt");
            v.say(CLIMB_TAUNTS[climbIndex++ % CLIMB_TAUNTS.length], "#ffd36a", 2200);
            break;
          case "climbSpikes":
            v.say("Mind the spikes!", "#ff7a2e", 900);
            break;
          case "climbBomb":
            v.say("Bombs away!", "#ff7a2e", 900);
            break;
          case "jump":
            v.play("rexCharge");
            break;
          case "land":
            v.play("rexSlam");
            v.shake(180, 0.008);
            v.dust(0, 0, 10);
            break;
          case "windup":
            v.say("Here I come!", "#ff7a2e", 600);
            break;
          case "dashWindup":
            v.play("rexTaunt");
            v.say("SPLIT DASH!", "#9be3ff", 600);
            break;
          case "charge":
            v.play("rexCharge");
            v.say("SKY CHARGE!", "#ff7a2e", 700);
            v.dust(0, 0, 10);
            break;
          case "dash":
            v.play("skyRexDash");
            v.say("ZOOM!", "#9be3ff", 600);
            break;
          case "slam":
          case "crash":
            v.play("rexSlam");
            v.shake(250, 0.012);
            v.dust(40, 40, 16);
            break;
          case "dizzy":
            v.wobble();
            break;
          case "aim":
            // A roller can't be whipped back, so he shouts it out: jump it.
            if (events.indexOf("aimRoll") >= 0) v.say("Low ball! Jump, dino!", "#ff7a2e", 900);
            else v.say("Fire the cannon!", "#ffd36a", 700);
            break;
          case "takeoff":
            v.play("jet");
            v.dust(0, 0, 14);
            break;
          case "bombAim":
            v.say("Bombs away!", "#ff7a2e", 900);
            break;
          case "bomb":
            v.play("fireball");
            break;
          case "diveMark":
            v.play("rexTaunt");
            v.say("DIVE BOMB!", "#ff4f7b", 800);
            break;
          case "dive":
            v.play("skyRexDash");
            break;
          case "stuck":
            v.play("rexSlam");
            v.shake(260, 0.012);
            v.dust(0, 0, 18);
            v.say("Mmf! I'm stuck!", "#ffffff", 1100);
            break;
          case "thud":
            v.play("rexSlam");
            v.shake(220, 0.01);
            v.dust(0, 0, 14);
            break;
          case "fire":
            v.play("cannon");
            v.shake(160, 0.006);
            v.dust(40, 40, 8);
            break;
          case "recover":
            v.say("Hmph. Again!", "#ffd36a", 800);
            break;
          case "phase2":
            v.say("Time for the cannon!", "#ff7a2e", 1500);
            v.shake(300, 0.01);
            break;
          case "phase3":
            v.say("Catch me if you can!", "#ff4f7b", 1500);
            v.shake(300, 0.01);
            break;
          default:
            break;
        }
      }
    },
  };
}

export const BOSS_VOICES: Record<BossId, (opts?: VoiceOpts) => BossVoice> = {
  plantain: plantainVoice,
  rex: rexVoice,
  bananaSplit: bananaSplitVoice,
  goatKing: goatKingVoice,
  skyRex: skyRexVoice,
};
