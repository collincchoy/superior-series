/**
 * Art for the end-of-level exit portal (Arni 2 preview; replaces the goal nest).
 * Theme-neutral stone so it sits in every world. Files live in
 * public/arni/assets/exit/. Keys are all `exit-*`.
 */
export const EXIT_ART = {
  // Stone gate arch, feet on the bottom edge, open middle. Draw it above glow and swirl.
  portalFrame: "exit-portal-frame",
  // Arch-shaped glow that fills the opening exactly. Keep it upright; pulse alpha/scale.
  portalGlow: "exit-portal-glow",
  // Round glowing spiral over the glow: spin and pulse it about its centre.
  portalSwirl: "exit-portal-swirl",
  // Particles
  portalSparkle: "exit-portal-sparkle",
  eggGlow: "exit-egg-glow",
} as const;

/**
 * Where the glow's and swirl's top-left corners sit in the frame (frame-local
 * pixels; both are 128×160). Their centre is then (80, 120) in the frame, the
 * middle of the opening (x 28–132, arch top y 40, sill y 200).
 */
export const EXIT_SWIRL_OFFSET = { x: 16, y: 40 } as const;

export type ExitArtKey = (typeof EXIT_ART)[keyof typeof EXIT_ART];

export interface ExitAsset {
  key: ExitArtKey;
  /** Relative to public/arni/assets/. */
  file: string;
  width: number;
  height: number;
}

/** Every exit-portal texture with its file and size, ready for a loader. */
export function exitAssetList(): ExitAsset[] {
  const a = (key: ExitArtKey, width: number, height: number): ExitAsset => ({
    key,
    file: `exit/${key.slice("exit-".length)}.svg`,
    width,
    height,
  });
  const E = EXIT_ART;
  return [
    a(E.portalFrame, 160, 224),
    a(E.portalGlow, 128, 160),
    a(E.portalSwirl, 128, 160),
    a(E.portalSparkle, 24, 24),
    a(E.eggGlow, 64, 64),
  ];
}
