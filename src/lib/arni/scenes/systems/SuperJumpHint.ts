import type Phaser from "phaser";
import { TILE_SIZE } from "../../constants.js";
import type { TilePos } from "../../level/parseLevel.js";
import { superJumpHintNear, superJumpHintText, superJumpReady } from "../../superJumpHint.js";
import type { LevelContext } from "../context.js";
import { isTouchMode } from "../HudScene.js";
import { floatPrompt } from "./floatPrompt.js";

/** Where the words float: this far left of the wall and above its foot (over the coins there). */
const LEFT_PX = TILE_SIZE * 3.5;
const RISE_PX = TILE_SIZE * 3;

/** The "Super jump: hold ↓" prompt by a wall. When to show it, and what it says, is decided in superJumpHint.ts. */
export class SuperJumpHint {
  private text: Phaser.GameObjects.Text | null = null;

  constructor(
    private ctx: LevelContext,
    private wall: TilePos,
  ) {}

  update(): void {
    const near = superJumpHintNear(this.wall, this.ctx.arniRect());
    if (!near && !this.text) return;
    const words = superJumpHintText(isTouchMode(this.ctx.host.registry), superJumpReady(this.ctx.player));
    if (this.text && this.text.text !== words) this.text.setText(words);
    this.text = floatPrompt(this.ctx, this.text, near, words, this.wall.tx * TILE_SIZE - LEFT_PX, (this.wall.ty + 1) * TILE_SIZE - RISE_PX);
  }
}
