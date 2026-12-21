import Phaser from "phaser";
import { babyKey } from "../../babyAssets.js";
import { BOSS_INFO } from "../../bossInfo.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../../constants.js";
import { HELPER_SCALE, actorPose, creditsPlan, creditsScroll, layoutCredits, paintedShare, paradeBabies, paradeX, rowAgeMs, type CreditsActor, type LaidEntry } from "../../credits.js";
import { FAMILY_ART } from "../../familyArt.js";
import type { SaveData } from "../../save.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
/** Where the parade babies walk, from the top of their credits row (px), and how big they are. */
const PARADE_FEET = 170;
const PARADE_SCALE = 0.45;
/** Actors reach this far outside their row (px): a row is live while any of that is on screen. */
const REACH = 460;

interface LiveRow {
  y: number;
  height: number;
  actors: { actor: CreditsActor; img: Phaser.GameObjects.Image }[];
  /** A title being painted: the coloured copy (cropped to what's painted) and the helper with the brush. */
  painted: { text: Phaser.GameObjects.Text; helper: Phaser.GameObjects.Image } | null;
}

/** The rolling credits (credits.ts decides everything; this draws it). */
export class CreditsRoll {
  private readonly scroller: Phaser.GameObjects.Container;
  private readonly rope: Phaser.GameObjects.Graphics;
  private readonly rows: LiveRow[] = [];
  private readonly walkers: Phaser.GameObjects.Image[] = [];
  private readonly total: number;
  private ms = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    box: Phaser.GameObjects.Container,
    save: SaveData,
  ) {
    box.add(nightSky(scene));
    this.scroller = scene.add.container(0, VIEW_HEIGHT);
    box.add(this.scroller);
    this.rope = scene.add.graphics();
    this.scroller.add(this.rope);
    const laid = layoutCredits(creditsPlan(save));
    this.total = laid.total;
    for (const l of laid.entries) this.build(l, save);
  }

  /** Move everything on by `delta` ms. True once the last line has left the screen. */
  update(delta: number): boolean {
    this.ms += delta;
    const { offset, done } = creditsScroll(this.ms, this.total);
    this.scroller.setY(VIEW_HEIGHT - offset);
    this.rope.clear();
    for (const r of this.rows) {
      const live = offset > r.y - REACH && offset < r.y + r.height + VIEW_HEIGHT + REACH;
      const age = rowAgeMs(offset, r.y);
      for (const a of r.actors) this.pose(a.actor, a.img, r.y, live ? age : -1);
      if (r.painted) this.paint(r.painted, age);
    }
    const n = this.walkers.length;
    for (let i = 0; i < n; i++) this.walkers[i].setX(paradeX(i, this.ms, n));
    return done;
  }

  private pose(actor: CreditsActor, img: Phaser.GameObjects.Image, rowY: number, age: number): void {
    const p = age < 0 ? null : actorPose(actor, age);
    if (!p || !p.visible || !this.scene.textures.exists(p.frame)) {
      img.setVisible(false);
      return;
    }
    if (img.texture.key !== p.frame) img.setTexture(p.frame).setOrigin(0.5, 1);
    img.setVisible(true).setPosition(p.x, rowY + p.y).setAngle(p.angle).setScale(p.scale);
    if (p.rope) {
      const lean = (p.angle * Math.PI) / 180;
      const up = img.displayHeight * 0.75;
      const [hx, hy] = [p.x + Math.sin(lean) * up, rowY + p.y - Math.cos(lean) * up];
      // From well above his knot, so the rope's end is never seen.
      this.rope.lineStyle(9, 0x5c3a1a).lineBetween(p.rope.x, rowY + p.rope.y - 260, hx, hy);
      this.rope.lineStyle(5, 0xc99a5b).lineBetween(p.rope.x, rowY + p.rope.y - 260, hx, hy);
    }
  }

  private paint(o: NonNullable<LiveRow["painted"]>, age: number): void {
    const share = paintedShare(age);
    const { text, helper } = o;
    text.setCrop(0, 0, text.width * share, text.height).setVisible(share > 0);
    // Walks up from the left, paints its way along, and admires the job.
    const left = text.x - text.width / 2;
    const arrive = Math.max(0, Math.min(1, age / 2000));
    const x = share > 0 ? left + text.width * share : -120 + (left + 120) * arrive;
    const busy = share > 0 && share < 1;
    const step = Math.floor(age / (busy ? 130 : 180)) % 2;
    const key = busy ? [FAMILY_ART.helperPaint1, FAMILY_ART.helperPaint2][step] : share === 0 ? [FAMILY_ART.helperWalk1, FAMILY_ART.helperWalk2][step] : FAMILY_ART.helperLift1;
    // The brush is at the art's right edge: keep it on the wet paint.
    helper.setTexture(key).setOrigin(0.5, 1).setX(x - 15 + (share === 1 ? 50 : 0));
  }

  private label(text: string, size: number, color: string, x: number, y: number): Phaser.GameObjects.Text {
    const t = this.scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: "bold", color, stroke: "#271f40", strokeThickness: Math.round(size / 8), align: "center" })
      .setOrigin(0.5, 0);
    this.scroller.add(t);
    return t;
  }

  private build(l: LaidEntry, save: SaveData): void {
    const e = l.entry;
    let painted: LiveRow["painted"] = null;
    switch (e.kind) {
      case "gap":
        return;
      case "title":
        this.label(e.text, 72, "#ffd36a", CX, l.y);
        return;
      case "line":
        this.label(e.text, 40, "#d6ccff", CX, l.y);
        return;
      case "heading":
        this.label(e.text, 42, "#ffffff", CX, l.y);
        break;
      case "star":
        this.label(e.text, 58, "#ffd36a", CX - 40 * (e.actors.some((a) => a.x > CX && a.x < 900) ? 1 : 0), l.y + 130);
        break;
      case "boss":
        this.label(BOSS_INFO[e.boss].name, 48, "#ffffff", e.textX, l.y + 90);
        break;
      case "chase":
        break;
      case "painted": {
        this.label(e.text, 90, "#4a3d78", CX, l.y + 10);
        const text = this.label(e.text, 90, "#ffd36a", CX, l.y + 10);
        const helper = this.scene.add.image(-300, l.y + 148, FAMILY_ART.helperWalk1).setOrigin(0.5, 1).setScale(HELPER_SCALE * 0.75);
        this.scroller.add(helper);
        painted = { text, helper };
        break;
      }
      case "parade":
        for (const id of paradeBabies(save)) {
          const key = babyKey(id);
          if (!this.scene.textures.exists(key)) continue;
          const img = this.scene.add.image(-200, l.y + PARADE_FEET, key).setOrigin(0.5, 1).setScale(PARADE_SCALE);
          this.scroller.add(img);
          this.walkers.push(img);
        }
        return;
    }
    const cast = "actors" in e && e.actors ? e.actors : [];
    const actors = cast.map((actor) => {
      const img = this.scene.add.image(-400, l.y + actor.y, actor.acts[0].frames[0]).setOrigin(0.5, 1).setFlipX(!!actor.flipX).setVisible(false);
      this.scroller.add(img);
      return { actor, img };
    });
    this.rows.push({ y: l.y, height: l.height, actors, painted });
  }
}

/** A few quiet stars behind the credits. */
export function nightSky(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  for (let i = 0; i < 70; i++) {
    // Scattered by the golden ratio: even, and the same every time.
    const x = ((i * 0.618034) % 1) * VIEW_WIDTH;
    const y = ((i * 0.381966 * 1.7) % 1) * VIEW_HEIGHT;
    g.fillStyle(0xd6ccff, 0.15 + (i % 4) * 0.1).fillRect(Math.round(x), Math.round(y), i % 5 === 0 ? 5 : 3, i % 5 === 0 ? 5 : 3);
  }
  return g;
}
