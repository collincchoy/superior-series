import type Phaser from "phaser";
import type { Accolade } from "../../accolades.js";
import { TROPHY_ICON } from "../../trophyRow.js";

const FONT = "system-ui, sans-serif";

/**
 * One trophy medal (trophyRow.ts), the same on the level map, the end screen
 * and the level start; only the radius changes. Earned: a gold ring, the icon
 * in full colour and a green check. Missing: a dim ring and a greyed icon.
 * Returns a container centred on (x, y) for the caller to place or tween.
 */
export function trophyMedal(scene: Phaser.Scene, x: number, y: number, accolade: Accolade, earned: boolean, r: number): Phaser.GameObjects.Container {
  const medal = scene.add.container(x, y);
  const ring = Math.max(3, Math.round(r / 7));
  medal.add(scene.add.circle(0, 0, r, earned ? 0x4a3a7a : 0x3a2f66, earned ? 1 : 0.9).setStrokeStyle(ring, earned ? 0xffd36a : 0x8a7cc0));
  const icon = scene.add.image(0, 0, TROPHY_ICON[accolade]);
  icon.setScale((r * 1.3) / Math.max(icon.width, icon.height));
  if (!earned) icon.setTint(0xc9bfee).setAlpha(0.6);
  medal.add(icon);
  if (earned) {
    const cr = Math.max(7, r * 0.38);
    const cx = r * 0.72;
    const cy = r * 0.72;
    medal.add(scene.add.circle(cx, cy, cr, 0x4fc95b).setStrokeStyle(Math.max(2, ring - 1), 0xffffff));
    medal.add(scene.add.text(cx, cy + 1, "✓", { fontFamily: FONT, fontSize: `${Math.round(cr * 1.5)}px`, fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5));
  }
  return medal;
}
