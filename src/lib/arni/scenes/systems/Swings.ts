import type Phaser from "phaser";
import type { Arena } from "../../arena.js";
import { CREW, swingPose, swingSide, swingSpec, type Landing, type SwingSpec } from "../../crew.js";
import { TILE_SIZE } from "../../constants.js";
import { PLANTAIN_ART } from "../../plantainArt.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";
import type { Enemies } from "./Enemies.js";

/** The rope art's own height (px): the image is stretched to the rope's length. */
const ROPE_ART_HEIGHT = 64;
/** The pirate-on-a-rope frame: where the hands grip, down from its top edge (px; the art in plantain/pirate-swing.svg). */
const HAND_Y = 18;
const ART_HEIGHT = 80;

interface Live {
  spec: SwingSpec;
  ms: number;
  rope: Phaser.GameObjects.Image;
  pirate: Phaser.GameObjects.Image;
}

/**
 * Captain Plantain's crew on their ropes (Arni 2 preview only; rules in
 * crew.ts). A pirate swings in from the side on a rope, lets go at the
 * bottom of the arc and drops onto the deck, where Enemies takes over as a
 * boss summon (never a Lucky Amber, never counted for All baddies). While he
 * swings he can't hurt Arni and can't be hit: the rope's bottom shows where
 * he will land.
 */
export class Swings {
  private live: Live[] = [];

  constructor(
    private ctx: LevelContext,
    private enemies: Enemies,
  ) {}

  /** Pirates still on their ropes (they count toward the crew's cap). */
  get pending(): number {
    return this.live.length;
  }

  /** Send a pirate swinging in to each landing. */
  call(landings: Landing[], arena: Arena): void {
    const { host: scene } = this.ctx;
    for (const l of landings) {
      const side = swingSide(l.x, arena.leftTx * TILE_SIZE, (arena.rightTx + 1) * TILE_SIZE);
      const spec = swingSpec(l.x, l.landY, side);
      const pose = swingPose(spec, 0);
      const rope = scene.add.image(spec.pivotX, spec.pivotY, PLANTAIN_ART.rope).setOrigin(0.5, 0).setDepth(9).setScale(1, spec.ropeLen / ROPE_ART_HEIGHT);
      const pirate = scene.add.image(pose.x, pose.y, PLANTAIN_ART.pirateSwing).setOrigin(0.5, HAND_Y / ART_HEIGHT).setDepth(10).setFlipX(side === 1);
      this.live.push({ spec, ms: 0, rope, pirate });
      sound(scene).play("ropeSwing");
    }
  }

  update(dtMs: number): void {
    if (this.live.length === 0) return;
    const { host: scene } = this.ctx;
    this.live = this.live.filter((l) => {
      l.ms += dtMs;
      const pose = swingPose(l.spec, l.ms);
      l.rope.setRotation(-pose.angle);
      l.pirate.setPosition(pose.x, pose.y).setRotation(-pose.angle);
      if (!pose.done) return true;
      // Let go: the pirate drops the last bit and walks on; the rope flicks away up into the rigging.
      this.enemies.summon("pirate", l.spec.landX, pose.y + CREW.hangPx, l.spec.side, Math.floor(Math.random() * 1000), 0);
      l.pirate.destroy();
      const rope = l.rope;
      scene.tweens.add({ targets: rope, y: rope.y - 160, alpha: 0, duration: 320, ease: "Quad.out", onComplete: () => rope.destroy() });
      return false;
    });
  }

  /** The Captain is beaten: ropes and pirates still in the air are gone. */
  clear(): void {
    for (const l of this.live) {
      l.rope.destroy();
      l.pirate.destroy();
    }
    this.live = [];
  }
}
