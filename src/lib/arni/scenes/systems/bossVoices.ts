import type { SoundId } from "../../audio/sfx.js";
import type { BossId } from "../../bossDef.js";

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
  onHit(hitsLeft: number, v: VoiceApi): void;
  hitSound: SoundId;
  defeatSound: SoundId;
  defeatLine: string;
}

/** What Rex shouts from the throne while the guards fight. */
const THRONE_TAUNTS = ["Guards! Get that dino!", "Ha! You'll never reach my throne!", "More bananas! Attack!", "Peel that dino!"];

function rexVoice(): BossVoice {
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
      v.say(hitsLeft === 2 ? "OUCH! My peel!" : "Grr! Get them, minions!", "#ff4f7b", 1200);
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

export const BOSS_VOICES: Record<BossId, () => BossVoice> = {
  rex: rexVoice,
};
