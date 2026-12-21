import type Phaser from "phaser";
import { ASSETS } from "../../assets.js";
import { overlaps, type Rect } from "../../combat.js";
import { doorState, hubDoors, previousWorld, type DoorState } from "../../hub.js";
import { hubDoorKey } from "../../hubDoorArt.js";
import { WORLDS, isSecretWorld, worldLabel, type WorldId } from "../../level/levels/index.js";
import { KEEP_EXTRA_ART } from "../../keepExtraArt.js";
import { spawnPoint } from "../../level/parseLevel.js";
import type { SaveData } from "../../save.js";
import { worldTrophyCount } from "../../trophyRow.js";
import type { LevelContext } from "../context.js";
import { sound } from "../sound.js";

const FONT = "system-ui, sans-serif";

interface DoorView {
  world: WorldId;
  state: DoorState;
  rect: Rect;
  prompt: Phaser.GameObjects.Text;
  /** The trophy count over it, if it has one. */
  count: Phaser.GameObjects.Text | null;
}

/**
 * World Hub's world doors. Stand in front of one and press WHIP
 * to open that world's level list. Locked doors say what opens them;
 * worlds without levels yet are boarded up ("coming soon"). A secret
 * world's door (Goat Keep) isn't there at all until it's found, then stands open.
 */
export class Doors {
  private doors: DoorView[] = [];
  private wasPressed = true; // ignore a button still held from the screen before
  /** Called when Arni goes through an open door. */
  onEnter: ((world: WorldId) => void) | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
  ) {
    const scene = ctx.host;
    const a = ASSETS["hub-door"];
    for (const d of hubDoors(ctx.level)) {
      const { x, y } = spawnPoint(d.tx, d.ty);
      const state = doorState(save, d.world);
      if (state === "hidden") continue;
      if (isSecretWorld(d.world)) {
        this.addSecretDoor(save, d.world, x, y);
        continue;
      }
      const img = scene.add.image(x, y, hubDoorKey(d.world, (k) => scene.textures.exists(k))).setOrigin(a.originX, a.originY).setDepth(3);
      const signY = y - a.height + 65;
      scene.add
        .text(x, signY, String(d.world), { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#5c3a1a" })
        .setOrigin(0.5)
        .setDepth(4);
      const world = WORLDS.filter((w) => w.id === d.world)[0];
      scene.add
        .text(x, y - a.height - 42, world ? world.name : "???", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 5 })
        .setOrigin(0.5)
        .setDepth(4);
      const count = state === "open" ? this.addCount(save, d.world, x, y - a.height) : null;
      if (state === "locked") this.drawLock(x, y - 40);
      if (state === "soon") {
        img.setTint(0x9a90b0);
        this.drawBoards(x, y);
      }
      const prompt = scene.add
        .text(x, y - a.height - 78, this.promptText(state, d.world), { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
        .setOrigin(0.5)
        .setDepth(30)
        .setVisible(false);
      this.doors.push({ world: d.world, state, prompt, count, rect: { left: x - 36, right: x + 36, top: y - a.height, bottom: y } });
    }
  }

  /**
   * A secret world's door: the Keep's gatehouse (same size and anchor as
   * hub-door), always open, with the world's name instead of a number.
   */
  private addSecretDoor(save: SaveData, world: WorldId, x: number, y: number): void {
    const scene = this.ctx.host;
    const img = scene.add.image(x, y, KEEP_EXTRA_ART.hubDoor).setOrigin(0.5, 1).setDepth(3);
    const h = img.displayHeight;
    const w = WORLDS.filter((v) => v.id === world)[0];
    scene.add
      .text(x, y - h - 42, w ? w.name : "???", { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(4);
    const count = this.addCount(save, world, x, y - h);
    const prompt = scene.add
      .text(x, y - h - 78, this.promptText("open", world), { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6, align: "center" })
      .setOrigin(0.5)
      .setDepth(30)
      .setVisible(false);
    this.doors.push({ world, state: "open", prompt, count, rect: { left: x - 36, right: x + 36, top: y - h, bottom: y } });
  }

  /** The world's trophies earned of possible ("11/15"), just under its name above the door. */
  private addCount(save: SaveData, world: WorldId, x: number, top: number): Phaser.GameObjects.Text | null {
    const { earned, total } = worldTrophyCount(save, world);
    if (total === 0) return null;
    return this.ctx.host.add
      .text(x, top - 2, `${earned}/${total}`, { fontFamily: FONT, fontSize: "18px", fontStyle: "bold", color: earned === total ? "#ffd36a" : "#d6ccff", stroke: "#271f40", strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(4);
  }

  private promptText(state: DoorState, world: WorldId): string {
    if (state === "open") return "WHIP to go in!";
    if (state === "locked") {
      const previous = previousWorld(world);
      return `Beat World ${previous ? worldLabel(previous) : "?"} first`;
    }
    return "Coming soon…";
  }

  /**
   * A door that has just opened, shown with its lock still on. The answer
   * takes it off: the lock drops away in a burst of sparks. `x`: the door's middle.
   */
  relock(world: WorldId): { x: number; unlock: () => void } | null {
    const d = this.doors.filter((v) => v.world === world && v.state === "open")[0];
    if (!d) return null;
    const x = (d.rect.left + d.rect.right) / 2;
    const y = d.rect.bottom - 40;
    const lock = this.drawLock(x, y);
    d.count?.setVisible(false);
    return {
      x,
      unlock: () => {
        const scene = this.ctx.host;
        sound(scene).play("unlock");
        this.ctx.sparks(x, y, 24);
        d.count?.setVisible(true);
        scene.tweens.add({ targets: lock, y: 60, alpha: 0, duration: 420, ease: "Quad.in", onComplete: () => lock.destroy() });
      },
    };
  }

  private drawLock(x: number, y: number): Phaser.GameObjects.Graphics {
    const g = this.ctx.host.add.graphics().setDepth(4);
    g.lineStyle(7, 0x5c5470).strokeRoundedRect(x - 14, y - 28, 28, 30, 12);
    g.fillStyle(0xffd36a).fillRoundedRect(x - 21, y - 8, 42, 34, 7);
    g.lineStyle(3, 0x5c3a1a).strokeRoundedRect(x - 21, y - 8, 42, 34, 7);
    g.fillStyle(0x5c3a1a).fillCircle(x, y + 6, 5);
    return g;
  }

  /** Two planks nailed across the door: not built yet. */
  private drawBoards(x: number, y: number): void {
    const g = this.ctx.host.add.graphics().setDepth(4);
    for (const [y0, y1] of [
      [-122, -98],
      [-52, -72],
    ]) {
      g.lineStyle(22, 0x5c3a1a).lineBetween(x - 48, y + y0, x + 48, y + y1);
      g.lineStyle(16, 0xd99a55).lineBetween(x - 46, y + y0, x + 46, y + y1);
    }
  }

  /** `pressed`: WHIP held this frame. Enters on the press, not the hold. */
  update(pressed: boolean): boolean {
    const arni = this.ctx.arniRect();
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    let used = false;
    for (const d of this.doors) {
      const here = overlaps(arni, d.rect);
      if (here && fresh) used = true;
      d.prompt.setVisible(here);
      if (here && fresh && d.state === "open") this.onEnter?.(d.world);
    }
    return used;
  }
}
