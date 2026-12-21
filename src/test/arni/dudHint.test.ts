import { describe, it, expect } from "vitest";
import { dudHintAfter, newDudHint, promptDud, promptStomp, STOMP_PROMPT_DELAY_MS, type DudHintState } from "../../lib/arni/dudHint.js";
import { BOSS_VOICES } from "../../lib/arni/scenes/systems/bossVoices.js";

const st = (over: Partial<DudHintState> = {}): DudHintState => ({ ...newDudHint(), ...over });

describe("the 'Whip it!' prompt", () => {
  it("Captain Plantain: from the very first dud, until Arni has whipped a ball back", () => {
    const after = dudHintAfter("plantain")!;
    expect(promptDud(st(), after)).toBe(false);
    expect(promptDud(st({ landed: 1 }), after)).toBe(true);
    expect(promptDud(st({ landed: 9 }), after)).toBe(true);
    expect(promptDud(st({ landed: 9, whipped: true }), after)).toBe(false);
  });
  it("Sky Rex: only once a few duds have gone unused", () => {
    const after = dudHintAfter("skyRex")!;
    expect(promptDud(st({ landed: 2 }), after)).toBe(false);
    expect(promptDud(st({ landed: 3 }), after)).toBe(true);
  });
  it("no other boss has one", () => {
    for (const b of ["rex", "bananaSplit", "goatKing"] as const) expect(dudHintAfter(b)).toBeNull();
  });
});

describe("the 'Now stomp him!' prompt", () => {
  it("shows while he is stunned, after his own line, until Arni has landed a hit", () => {
    const late = STOMP_PROMPT_DELAY_MS;
    expect(promptStomp(st(), "plantain", "stunned", late - 1)).toBe(false);
    expect(promptStomp(st(), "plantain", "stunned", late)).toBe(true);
    expect(promptStomp(st({ hit: true }), "plantain", "stunned", late)).toBe(false);
    expect(promptStomp(st(), "plantain", "reload", late)).toBe(false);
    expect(promptStomp(st(), "skyRex", "dizzy", late)).toBe(false);
  });
});

describe("Captain Plantain's taunt", () => {
  it("says what can hurt him, long enough to read", () => {
    const said: { text: string; ms: number }[] = [];
    const api = { say: (text: string, _c: string, ms: number) => said.push({ text, ms }), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} };
    BOSS_VOICES.plantain().onImmune("reload", api as never);
    expect(said[0].text).toContain("cannonballs can hurt me");
    expect(said[0].ms).toBeGreaterThanOrEqual(1800);
  });
});
