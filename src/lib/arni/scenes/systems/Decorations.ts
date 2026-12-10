import type Phaser from "phaser";
import { SONGS, type SongId } from "../../audio/music.js";
import { overlaps, type Rect } from "../../combat.js";
import { TILE_SIZE } from "../../constants.js";
import { DECORATIONS, decorAsset, decorShowcase, heardSongs, nextSong, type Decoration } from "../../decorations.js";
import { needsReskin } from "../../goatArt.js";
import { GOAT_STATUE_TAUNT, pressGoatStatue } from "../../goatStatue.js";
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
  sky: "Sky",
  finalBoss: "Sky Rex's Theme",
  ending: "Home at Last",
};

/** The jukebox's song survives the hub restarting (after the shop, the book…), until the page reloads. */
let jukeboxSong: SongId | null = null;

/** The hub's music: the jukebox's pick, if it has played one. */
export function hubSong(fallback: SongId): SongId {
  return jukeboxSong ?? fallback;
}

/**
 * World Hub's decorations (Arni 2 preview): draws the ones the save has
 * unlocked (or all of them with ?dev=decor), a "Someday…" sign where each
 * locked one will stand (secret ones excepted), and a caption naming the
 * achievement (or what unlocks it) while Arni is near. Runs the jukebox: WHIP
 * at it plays the next song you've heard. The goat statue switches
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
  /** Each decoration spot's caption, shown while Arni is near it. */
  private captions: { rect: Rect; label: Phaser.GameObjects.Text }[] = [];
  private readonly songs: SongId[];
  /** The "♪ song" label (one at a time: a new press replaces it). */
  private songLabel: Phaser.GameObjects.Text | null = null;

  constructor(
    private ctx: LevelContext,
    save: SaveData,
    showAll: boolean,
  ) {
    const scene = ctx.host;
    this.songs = showAll ? (Object.keys(SONGS) as SongId[]) : heardSongs(save);
    const shows = decorShowcase(save, showAll);
    DECORATIONS.forEach((d, i) => {
      const show = shows[i];
      if (show.state === "hidden") return;
      const ground = (d.groundTy + 1) * TILE_SIZE;
      const art = decorAsset(d, save);
      if (show.state === "someday" || !scene.textures.exists(art)) {
        if (show.state === "someday") this.addCaption(d, show.text, d.hang ? this.drawHangingSign(d) : this.drawSign(d.floor ? d.x + d.width / 2 - 10 : d.x, ground));
        return;
      }
      if (d.hang) {
        // Tied to the branch above; it sways gently.
        const img = scene.add.image(d.x, (d.groundTy - 4) * TILE_SIZE + 20, d.asset).setOrigin(0.5, 0).setDepth(3);
        scene.tweens.add({ targets: img, angle: { from: -6, to: 6 }, duration: 1400, yoyo: true, repeat: -1, ease: "Sine.inOut" });
        this.addCaption(d, show.text, (d.groundTy - 4) * TILE_SIZE - 10);
        return;
      }
      const img = scene.add.image(d.x, ground, art).setOrigin(0.5, 1).setDepth(d.floor ? 5 : 3);
      // The jukebox and the statue have a "WHIP for…" prompt above them: the caption goes over it.
      const interactive = d.id === "goatStatue" || d.id === "jukebox";
      this.addCaption(d, show.text, ground - d.height - (interactive ? 66 : 30));
      if (d.id === "goatStatue") {
        this.statueImg = img;
        this.statue = { left: d.x - d.width / 2, right: d.x + d.width / 2, top: ground - d.height, bottom: ground };
        this.statuePrompt = scene.add
          .text(d.x, ground - d.height - 30, "WHIP for goat mode", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
          .setOrigin(0.5)
          .setDepth(30)
          .setVisible(false);
      }
      if (d.id === "jukebox") {
        this.jukebox = { left: d.x - d.width / 2, right: d.x + d.width / 2, top: ground - d.height, bottom: ground };
        this.prompt = scene.add
          .text(d.x, ground - d.height - 30, "WHIP for a song", { fontFamily: FONT, fontSize: "24px", fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 6 })
          .setOrigin(0.5)
          .setDepth(30)
          .setVisible(false);
      }
    });
  }

  /**
   * The line shown while Arni is near a decoration's spot: the achievement it
   * marks ("★ Rescue 25 babies"), or what will unlock it ("Someday…").
   * `bottomY`: where the caption's bottom edge sits.
   */
  private addCaption(d: Decoration, text: string, bottomY: number): void {
    const ground = (d.groundTy + 1) * TILE_SIZE;
    const half = Math.max(d.width, 96) / 2;
    const top = d.hang ? (d.groundTy - 4) * TILE_SIZE : ground - Math.max(d.height, 128);
    const label = this.ctx.host.add
      .text(d.x, bottomY, text, { fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#271f40", backgroundColor: "#fff6e0", padding: { x: 10, y: 5 }, align: "center" })
      .setOrigin(0.5, 1)
      .setDepth(29)
      .setVisible(false);
    this.captions.push({ rect: { left: d.x - half, right: d.x + half, top, bottom: ground }, label });
  }

  /** A little wooden "?" signpost where a locked decoration will stand. Returns the caption's bottom y. */
  private drawSign(x: number, ground: number): number {
    const g = this.ctx.host.add.graphics().setDepth(3);
    g.fillStyle(0x5c3a1a).fillRect(x - 5, ground - 64, 10, 64);
    g.fillStyle(0x5c3a1a).fillRoundedRect(x - 32, ground - 92, 64, 40, 6);
    g.fillStyle(0xd99a55).fillRoundedRect(x - 28, ground - 88, 56, 32, 4);
    this.ctx.host.add.text(x, ground - 72, "?", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5).setDepth(4);
    return ground - 100;
  }

  /** The same sign, hanging on two ropes from the branch (where the swing will hang). Returns the caption's bottom y. */
  private drawHangingSign(d: Decoration): number {
    const top = (d.groundTy - 4) * TILE_SIZE + 20;
    const g = this.ctx.host.add.graphics().setDepth(3);
    g.lineStyle(3, 0x8a6a3a).lineBetween(d.x - 22, top, d.x - 22, top + 40).lineBetween(d.x + 22, top, d.x + 22, top + 40);
    g.fillStyle(0x5c3a1a).fillRoundedRect(d.x - 32, top + 36, 64, 40, 6);
    g.fillStyle(0xd99a55).fillRoundedRect(d.x - 28, top + 40, 56, 32, 4);
    this.ctx.host.add.text(d.x, top + 56, "?", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#5c3a1a" }).setOrigin(0.5).setDepth(4);
    return top - 30;
  }

  /** `pressed`: WHIP held this frame. The jukebox plays on the press, not the hold. */
  update(pressed: boolean): boolean {
    const fresh = pressed && !this.wasPressed;
    this.wasPressed = pressed;
    const arni = this.ctx.arniRect();
    let used = false;
    for (const c of this.captions) c.label.setVisible(overlaps(arni, c.rect));
    if (this.jukebox) {
      const here = overlaps(arni, this.jukebox);
      this.prompt?.setVisible(here);
      if (here && fresh) {
        used = true;
        this.playNext();
      }
    }
    if (this.statue) {
      const here = !this.switching && overlaps(arni, this.statue);
      this.statuePrompt?.setVisible(here);
      if (here && fresh) {
        used = true;
        this.pressStatue();
      }
    }
    return used;
  }

  /**
   * Out of the Keep after the Goat King: the golden statue wakes. It shudders,
   * bleats three times and booms its taunt, one line then the other, so Arni
   * knows to give it a whack (that's goat mode).
   */
  taunt(): void {
    const img = this.statueImg;
    if (!this.statue || !img) return;
    const scene = this.ctx.host;
    const x = (this.statue.left + this.statue.right) / 2;
    const { top } = this.statue;
    const [first, second] = GOAT_STATUE_TAUNT;
    const line = (text: string, y: number, size: number, at: number) =>
      scene.time.delayedCall(at, () => {
        const t = scene.add
          .text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: "bold", color: "#ffd36a", stroke: "#271f40", strokeThickness: 9, align: "center" })
          .setOrigin(0.5)
          .setDepth(31)
          .setScale(0.3);
        scene.tweens.add({ targets: t, scale: 1, duration: 260, ease: "Back.out" });
        scene.tweens.add({ targets: t, alpha: 0, delay: 3800 - at, duration: 600, onComplete: () => t.destroy() });
      });
    // Three bleats, deeper each time, the statue shuddering with each.
    [0, 420, 840].forEach((at, i) =>
      scene.time.delayedCall(500 + at, () => {
        sound(scene).play("goatBaa", 0.8 - i * 0.12);
        scene.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 70, yoyo: true, repeat: 1, onComplete: () => img.setAngle(0) });
        this.ctx.sparks(x, top + 30, 6);
      }),
    );
    scene.time.delayedCall(1400, () => scene.cameras.main.shake(260, 0.006));
    line(first, top - 215, 56, 1400);
    line(second, top - 155, 34, 2300);
  }

  /** WHIP at the goat statue: switch goat mode (a bleat and a puff, then everything reskins), or hint at why it won't yet. */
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
