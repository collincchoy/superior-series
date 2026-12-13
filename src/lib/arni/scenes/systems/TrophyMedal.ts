import type Phaser from "phaser";
import type { Accolade } from "../../accolades.js";
import { TROPHY_ICON } from "../../trophyRow.js";

const FONT = "system-ui, sans-serif";

/**
 * One trophy medal (trophyRow.ts), the same on the level map, the end screen
 * and the level start; only the radius changes. Earned: a gold ring, the icon
 * in full colour and a green check. Missing: a dim ring and a greyed icon.
 * `check` apart from `earned`: the end screen's "earned before, not this run"
 * keeps the check on a dim medal (endHatch.ts medalLook).
 * Returns a container centred on (x, y) for the caller to place or tween.
 */
export function trophyMedal(scene: Phaser.Scene, x: number, y: number, accolade: Accolade, earned: boolean, r: number, check = earned): Phaser.GameObjects.Container {
  const medal = scene.add.container(x, y);
  const ring = Math.max(3, Math.round(r / 7));
  medal.add(scene.add.circle(0, 0, r, earned ? 0x4a3a7a : 0x3a2f66, earned ? 1 : 0.9).setStrokeStyle(ring, earned ? 0xffd36a : 0x8a7cc0));
  const icon = scene.add.image(0, 0, TROPHY_ICON[accolade]);
  icon.setScale((r * 1.3) / Math.max(icon.width, icon.height));
  if (!earned) icon.setTint(0xc9bfee).setAlpha(0.6);
  medal.add(icon);
  if (check) {
    const cr = Math.max(7, r * 0.38);
    const cx = r * 0.72;
    const cy = r * 0.72;
    medal.add(scene.add.circle(cx, cy, cr, 0x4fc95b).setStrokeStyle(Math.max(2, ring - 1), 0xffffff));
    medal.add(scene.add.text(cx, cy + 1, "✓", { fontFamily: FONT, fontSize: `${Math.round(cr * 1.5)}px`, fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5));
  }
  return medal;
}

/**
 * The stopwatch badge (levelTimes.ts), drawn like a trophy medal so it sits
 * beside them: a stopwatch face (crown, dial, hands) on the same ring. It is
 * not a trophy: no egg, no count. Earned: gold ring and a green check (`check`
 * false: lit without one, as the hub's Best Times board is).
 */
export function stopwatchMedal(scene: Phaser.Scene, x: number, y: number, earned: boolean, r: number, check = earned): Phaser.GameObjects.Container {
  const medal = scene.add.container(x, y);
  const ring = Math.max(2, Math.round(r / 7));
  medal.add(scene.add.circle(0, 0, r, earned ? 0x4a3a7a : 0x3a2f66, earned ? 1 : 0.9).setStrokeStyle(ring, earned ? 0xffd36a : 0x8a7cc0));
  const face = r * 0.52;
  const metal = earned ? 0xdfe6f0 : 0x9a91c0;
  const g = scene.add.graphics();
  const lw = Math.max(1.5, r / 12);
  // Crown and the side button.
  g.fillStyle(metal, earned ? 1 : 0.7);
  g.fillRect(-face * 0.22, -face - face * 0.42, face * 0.44, face * 0.3);
  g.fillRect(-face * 0.08, -face - face * 0.18, face * 0.16, face * 0.2);
  g.fillCircle(face * 0.78, -face * 0.78, face * 0.16);
  // Dial.
  g.fillStyle(earned ? 0xffffff : 0xc9bfee, earned ? 1 : 0.6);
  g.fillCircle(0, 0, face);
  g.lineStyle(lw, metal, 1);
  g.strokeCircle(0, 0, face);
  // Hands: a long one up, a short one to the right.
  g.lineStyle(lw, earned ? 0xe0533d : 0x6b5b9a, 1);
  g.lineBetween(0, 0, 0, -face * 0.78);
  g.lineStyle(lw, 0x271f40, earned ? 1 : 0.6);
  g.lineBetween(0, 0, face * 0.5, face * 0.12);
  medal.add(g);
  if (check) {
    const cr = Math.max(6, r * 0.38);
    const cx = r * 0.72;
    const cy = r * 0.72;
    medal.add(scene.add.circle(cx, cy, cr, 0x4fc95b).setStrokeStyle(Math.max(2, ring - 1), 0xffffff));
    medal.add(scene.add.text(cx, cy + 1, "✓", { fontFamily: FONT, fontSize: `${Math.round(cr * 1.5)}px`, fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5));
  }
  return medal;
}
