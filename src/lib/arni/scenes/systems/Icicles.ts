import Phaser from "phaser";
import { overlaps } from "../../combat.js";
import { icicleFloorY, icicleRect, icicleTriggered, newIcicle, shatterIcicle, stepIcicle, type Icicle } from "../../icicles.js";
import { PEAKS_ART } from "../../peaksArt.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

interface Hanging {
  ic: Icicle;
  tx: number;
  ty: number;
  floorY: number;
  img: Phaser.GameObjects.Image;
}

/** World 3's icicles (`!`): they drop on Arni when he walks under them, shatter and grow back. */
export class Icicles {
  private items: Hanging[] = [];

  constructor(private ctx: LevelContext) {
    for (const s of ctx.level.spawns) {
      if (s.kind !== "icicle") continue;
      const ic = newIcicle(s.tx, s.ty);
      const img = ctx.host.add.image(ic.x, ic.y, PEAKS_ART.icicle).setOrigin(0.5, 0).setDepth(6);
      this.items.push({ ic, tx: s.tx, ty: s.ty, floorY: icicleFloorY(ctx.level, s.tx, s.ty), img });
    }
  }

  update(dtMs: number): void {
    if (this.items.length === 0) return;
    const arni = this.ctx.arniRect();
    for (const it of this.items) {
      const was = it.ic.phase;
      const triggered = was === "hanging" && icicleTriggered(this.ctx.level, it.tx, it.ty, arni);
      it.ic = stepIcicle(it.ic, dtMs, triggered, it.floorY);
      const hurts = icicleRect(it.ic);
      if (hurts && overlaps(hurts, arni)) {
        it.ic = shatterIcicle(it.ic);
        this.ctx.hurtArni(0);
      }
      this.draw(it, was);
    }
  }

  private draw(it: Hanging, was: Icicle["phase"]): void {
    const { ic, img } = it;
    const scene = this.ctx.host;
    if (ic.phase === "shaking" && was === "hanging") sound(scene).play("icicleCrack");
    if (ic.justShattered) {
      img.setVisible(false);
      this.shatter(ic.x, ic.y + 40);
      return;
    }
    if (ic.phase === "hanging" && was === "gone") {
      // Grows back down from the roof.
      img.setPosition(ic.x, ic.y).setVisible(true).setAlpha(0).setScale(1, 0.2);
      scene.tweens.add({ targets: img, alpha: 1, scaleY: 1, duration: 500, ease: "Quad.out" });
      return;
    }
    if (ic.phase === "shaking") img.setPosition(ic.x + Math.sin(ic.ms / 22) * 3, ic.y);
    else if (ic.phase === "falling") img.setPosition(ic.x, ic.y);
  }

  private shatter(x: number, y: number): void {
    const scene = this.ctx.host;
    sound(scene).play("icicleShatter");
    for (let i = 0; i < 5; i++) {
      const shard = scene.add.image(x, y, PEAKS_ART.icicleShard).setDepth(12);
      scene.tweens.add({
        targets: shard,
        x: x + Phaser.Math.Between(-70, 70),
        y: y - Phaser.Math.Between(10, 60),
        angle: Phaser.Math.Between(-300, 300),
        alpha: 0,
        duration: 450,
        ease: "Quad.out",
        onComplete: () => shard.destroy(),
      });
    }
  }
}
