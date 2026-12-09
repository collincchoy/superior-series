import { describe, it, expect } from "vitest";
import { bossConfig } from "../../lib/arni/boss.js";
import { BOSS_VOICES, rexSummons, type VoiceApi } from "../../lib/arni/scenes/systems/bossVoices.js";

function recorder(): { api: VoiceApi; said: string[] } {
  const said: string[] = [];
  const api: VoiceApi = { say: (t) => void said.push(t), play: () => {}, shake: () => {}, dust: () => {}, wobble: () => {} };
  return { api, said };
}

describe("Rex's hit lines", () => {
  it("live (no options): unchanged, 'minions' after the second hit", () => {
    const { api, said } = recorder();
    const v = BOSS_VOICES.rex();
    v.onHit(2, api);
    v.onHit(1, api);
    expect(said).toEqual(["OUCH! My peel!", "Grr! Get them, minions!"]);
  });

  it("preview: only a fight that summons minions says 'Get them, minions!'", () => {
    const calls = recorder();
    BOSS_VOICES.rex({ difficulty: 6 }).onHit(1, calls.api);
    expect(calls.said).toEqual(["Grr! Get them, minions!"]);
    const none = recorder();
    BOSS_VOICES.rex({ difficulty: 2 }).onHit(1, none.api);
    expect(none.said).toHaveLength(1);
    expect(none.said[0]).not.toMatch(/minions/i);
  });

  it("a Rex fight summons only with 3 hits to win (levels with difficulty 3 and up)", () => {
    for (const d of [1, 2]) expect(rexSummons(bossConfig(d)), `d=${d}`).toBe(false);
    for (const d of [3, 4, 6, 10]) expect(rexSummons(bossConfig(d)), `d=${d}`).toBe(true);
  });
});
