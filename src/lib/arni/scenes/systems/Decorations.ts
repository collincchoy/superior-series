import type Phaser from "phaser";
import { SONGS, type SongId } from "../../audio/music.js";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { DECORATIONS, decorAsset, heardSongs, hubDecorations, nextSong, type DecorId } from "../../decorations.js";
import { needsReskin } from "../../goatArt.js";
import { pressGoatStatue } from "../../goatStatue.js";
import type { SaveData } from "../../save.js";
import { loadPreviewSave, updatePreviewSave } from "../../saveStore.js";
import { gameStorage } from "../../storage.js";
import { isPreview } from "../../preview.js";
import type { LevelContext } from "../context.js";
import { goatSkinLoaded, reloadSkins } from "../BootScene.js";
import { sound } from "../sound.js";

const FONT = "system-ui, sans-serif";
const SONG_NAME: Record<SongId, string> = {
  volcano: "Volcanic Jungle",
  factory: "Banana Factory",
  boss: "Rex's Theme",
  peaks: "Frozen Peaks",
  bananaSplit: "Banana Split",
  goatKeep: "Goat Keep",
  goatKing: "The Goat King",
  lagoon: "Lagoon",
};

/** The jukebox's song survives the hub restarting (after the shop, the book…), until the page reloads. */
let jukeboxSong: SongId | null = null;

/** The hub's music: the jukebox's pick, if it has played one. */
export function hubSong(fallback: SongId): SongId {
  return jukeboxSong ?? fallback;
}

/**
 * Nest Valley's decorations (Arni 2 preview): draws the ones the save has
 * unlocked (or all of them with ?dev=decor), and runs the jukebox: JUMP
 * (or ↑) at it plays the next song you've heard. The goat statue switches
 * goat mode on and off the same way (or, until the Goat King, hints at why not).
 */
export class Decorations {
  private jukebox: Rect | null = null;
  private statue: Rect | null = null;
  private statueImg: Phaser.GameObjects.Image | null = null;
  private statuePrompt: Phaser.GameObjects.Text | null = null;
  private statueBubble: Phaser.GameObjects.Text | null = null;
  /** The skin is being switched: ignore more presses. */
  private switching = false;
  private prompt: Phaser.GameObjects.Text | null = null;
  private wasPressed = true; // ignore a button still held from the screen before
  private readonly songs: SongId[];
  /** The "♪ song" label (one at a time: a new press replaces it). */
  private songLabel: Phaser.GameObjects.Text | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
    showAll: boolean,
  ) {
    const scene = ctx.host;
    const on: DecorId[] = showAll ? DECORATIONS.map((d) => d.id) : hubDecorations(save);
    this.songs = showAll ? (Object.keys(SONGS) as SongId[]) : heardSongs(save);
    for (const d of DECORATIONS) {
      const art = decorAsset(d, save);
      if (on.indexOf(d.id) < 0 || !scene.textures.exists(art)) continue;
      const ground = (d.groundTy + 1) * TILE_SIZE;
      if (d.hang) {
        // Tied to the branch above; it sways gently.
        const img = scene.add.image(d.x, (d.groundTy - 4) * TILE_SIZE + 20, d.asset).setOrigin(0.5, 0).setDepth(3);
        scene.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.inOut" });
        continue;
      }
      const img = scene.add.image(d.x, ground, art).setOrigin(0.5, 1).setDepth(d.floor ? 5 : 3);
      if (d.id === "goatStatue") {
        this.statueImg = img;
        this.statue = { left: d.x - d.width / 2, right: d.x + d.width / 2, top: ground - d.height, bottom: ground };
        this.statuePrompt = scene.add
          .text(d.x, ground - d.height - 30, "JUMP for goat mode", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
          .setOrigin(0.5)
          .setDepth(30)
          .setVisible(false);
      }
      if (d.id === "jukebox") {
        this.jukebox = { left: d.x - d.width / 2, right: d.x + d.width / 2, top: ground - d.height, bottom: ground };
        this.prompt = scene.add
          .text(d.x, ground - d.height - 30, "JUMP for a song", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
          .setOrigin(0.5)
          .setDepth(30)
          .setVisible(false);
      }
    }
  }

  /** `pressed`: JUMP or ↑ held this frame. The jukebox plays on the press, not the hold. */
  update(pressed: boolean): void {
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const arni = this.ctx.arniRect();
    if (this.jukebox) {
      const here = overlaps(arni, this.jukebox);
      this.prompt?.setVisible(here);
      if (here && fresh) this.playNext();
    }
    if (this.statue) {
      const here = !this.switching && overlaps(arni, this.statue);
      this.statuePrompt?.setVisible(here);
      if (here && fresh) this.pressStatue();
    }
  }

  /** JUMP at the goat statue: switch goat mode (a bleat and a puff, then everything reskins), or hint at why it won't yet. */
  private pressStatue(): void {
    if (!this.statue) return;
    const scene = this.ctx.host;
    const result = pressGoatStatue(loadPreviewSave(gameStorage()));
    const x = (this.statue.left + this.statue.right) / 2;
    const { top, bottom } = this.statue;
    if (result.kind === "hint") {
      sound(scene).play("locked");
      this.statueBubble?.destroy();
      const t = scene.add
        .text(x, top - 80, result.text, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff", stroke: "#271f40", strokeThickness: 7 })
        .setOrigin(0.5)
        .setDepth(31);
      this.statueBubble = t;
      scene.tweens.add({ targets: t, y: t.y - 26, alpha: 0, delay: 1700, duration: 500, onComplete: () => t.destroy() });
      return;
    }
    this.switching = true;
    this.statuePrompt?.setVisible(false);
    updatePreviewSave(gameStorage(), () => result.save);
    sound(scene).play("cutieBleat");
    this.ctx.dust(x, bottom, 14);
    this.ctx.sparks(x, top + 40, 14);
    if (this.statueImg) scene.tweens.add({ targets: this.statueImg, scaleY: 0.94, duration: 90, yoyo: true });
    // Let the puff show, then reload the textures in the new skin (back to the hub).
    scene.time.delayedCall(450, () => {
      if (needsReskin(goatSkinLoaded(scene), result.save, isPreview())) reloadSkins(scene);
      else this.switching = false;
    });
  }

  private playNext(): void {
    const song = nextSong(this.songs, jukeboxSong);
    if (!song || !this.jukebox) return;
    jukeboxSong = song;
    sound(this.ctx.host).playMusic(song);
    const scene = this.ctx.host;
    const x = (this.jukebox.left + this.jukebox.right) / 2;
    this.songLabel?.destroy();
    const t = scene.add
      .text(x, this.jukebox.top - 70, `♪ ${SONG_NAME[song]}`, { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#ffffff", stroke: "#3e2478", strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(31);
    this.songLabel = t;
    scene.tweens.add({ targets: t, y: t.y - 40, alpha: 0, delay: 900, duration: 700, onComplete: () => t.destroy() });
  }
}
