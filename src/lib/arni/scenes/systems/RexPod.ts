import type Phaser from "phaser";
import { REX_POD } from "../../rigging.js";
import { SKY_REX_ART } from "../../skyRexArt.js";

/**
 * Rex's sky pod over the rigging (Arni 2 preview only): a little propeller tub he sits in, drawn in
 * front of his legs, with a cannon on the front and a spinning propeller underneath. It follows his
 * feet (placement is in rigging.ts, REX_POD), wobbles when he takes aim, kicks back when he fires,
 * and flies off once he has hopped down onto the deck.
 */
export class RexPod {
  private hull: Phaser.GameObjects.Image;
  private prop: Phaser.GameObjects.Image;
  /** A short tilt (degrees) from a wobble or a kick, added to the gentle sway. */
  private tilt = 0;
  private kick: Phaser.Tweens.Tween | null = null;
  private leaving = false;

  constructor(
    private scene: Phaser.Scene,
    feetX: number,
    feetY: number,
  ) {
    // The rim sits `rimAboveFeet` above his feet: origin at the top middle of the hull.
    this.hull = scene.add.image(feetX, feetY - REX_POD.rimAboveFeet, SKY_REX_ART.pod).setOrigin(0.5, 0).setDepth(9);
    this.prop = scene.add.image(feetX, feetY + REX_POD.prop.belowFeet, SKY_REX_ART.podProp).setDepth(8.9);
    // Edge-on, a spinning propeller is a squash in and out.
    scene.tweens.add({ targets: this.prop, scaleX: 0.15, duration: 70, yoyo: true, repeat: -1 });
  }

  /** Every frame while he rides it: under his feet, facing his way (the art faces left). */
  place(feetX: number, feetY: number, facing: 1 | -1): void {
    if (this.leaving) return;
    const sway = Math.sin(this.scene.time.now / 520) * 2.5;
    this.hull.setPosition(feetX, feetY - REX_POD.rimAboveFeet).setFlipX(facing > 0).setAngle(sway + this.tilt * -facing);
    this.prop.setPosition(feetX, feetY + REX_POD.prop.belowFeet).setAngle(sway);
  }

  /** The warning before a shot: the pod rocks as he swings the cannon round. */
  aim(): void {
    this.rock(7, 90, 2);
  }

  /** The shot: the pod kicks back. */
  recoil(): void {
    this.rock(-10, 70, 0);
  }

  private rock(to: number, ms: number, repeat: number): void {
    this.kick?.stop();
    this.tilt = 0;
    this.kick = this.scene.tweens.add({ targets: this, tilt: to, duration: ms, yoyo: true, repeat, ease: "Sine.inOut", onComplete: () => (this.tilt = 0) });
  }

  /** He is on the deck: the empty pod lifts away out of the sky and is gone. */
  flyAway(facing: 1 | -1): void {
    if (this.leaving) return;
    this.leaving = true;
    this.kick?.stop();
    const away = -facing;
    this.hull.setFlipX(away > 0);
    this.scene.tweens.add({
      targets: [this.hull, this.prop],
      x: `+=${away * 520}`,
      y: "-=420",
      angle: away * -12,
      duration: 1600,
      ease: "Quad.in",
      onComplete: () => this.destroy(),
    });
  }

  destroy(): void {
    this.kick?.stop();
    this.scene.tweens.killTweensOf(this.prop);
    this.hull.destroy();
    this.prop.destroy();
  }
}
