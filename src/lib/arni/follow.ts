/**
 * Following Arni along his own path (Arni 2 preview): the buddy baby and
 * Cutie both trail where Arni was a moment ago, a little behind him, easing
 * there each frame. They don't collide with anything, so they can't get stuck.
 * Pure: the scene systems (Buddy, Cutie) own the images.
 */

export interface TrailSample {
  /** Scene time (ms). */
  t: number;
  /** Arni's feet. */
  x: number;
  y: number;
  facing: 1 | -1;
}

/** Arni's recent positions, oldest first, kept just long enough to look `lagMs` back. */
export class Trail {
  private samples: TrailSample[] = [];

  constructor(private readonly lagMs: number) {}

  push(s: TrailSample): void {
    this.samples.push(s);
    while (this.samples.length > 2 && this.samples[1].t <= s.t - this.lagMs) this.samples.shift();
  }

  /** Where Arni was about `lagMs` ago (null before the first sample). */
  head(): TrailSample | null {
    return this.samples.length ? this.samples[0] : null;
  }

  /** Forget the path (after a jump cut, so the follower doesn't sweep across the level). */
  reset(): void {
    this.samples = [];
  }
}

/** Where a follower wants to be: `behind` px back from that sample, on its ground. */
export function followTarget(s: TrailSample, behind: number): { x: number; y: number } {
  return { x: s.x - s.facing * behind, y: s.y };
}

/** One frame of easing toward the target (closes dt/90 of the gap, all of it on a long frame). */
export function followStep(pos: { x: number; y: number }, target: { x: number; y: number }, dtMs: number): { x: number; y: number } {
  const k = Math.min(1, dtMs / 90);
  return { x: pos.x + (target.x - pos.x) * k, y: pos.y + (target.y - pos.y) * k };
}
