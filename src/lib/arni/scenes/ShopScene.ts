import Phaser from "phaser";
import { goatSkinLoaded } from "./BootScene.js";
import { tileTextureKey } from "../assets.js";
import { VIEW_HEIGHT, VIEW_WIDTH } from "../constants.js";
import { BABIES, type Baby } from "../babies.js";
import { babyKey } from "../babyAssets.js";
import { ACCESSORY_LOAD_SCALE, accessoryAnchor, accessoryById, accessoryKey, accessoryPlacement, accessorySpecies } from "../buddyAccessories.js";
import { currentBuddy } from "../buddy.js";
import { trailKey, TRAILS } from "../cosmetics.js";
import { FURNITURE, GOLDEN_NEST } from "../hubFurniture.js";
import { freshPress } from "../input.js";
import { CLASSIC_POWERS, type ClassicPower } from "../powerups.js";
import type { SaveData } from "../save.js";
import { loadPreviewSave, updatePreviewSave } from "../saveStore.js";
import { HELLO_LINE, SOLD_LINES, SUITS_LINE, BROKE_LINE, itemLine, specialLine } from "../shopLines.js";
import { shopCardLayout, shopTabLayout, SHOP_TABS } from "../shopLayout.js";
import { specialIdFor } from "../shopSpecial.js";
import { buy, cosmeticId, equip, itemById, owns, priceOf, shopStock, wornSlot, type ShopItem } from "../shop.js";
import { gameStorage } from "../storage.js";
import type { LevelStartData } from "./LevelScene.js";
import { sound } from "./sound.js";
import { dressedArni, lookOf, type Look } from "./systems/Outfit.js";

const FONT = "system-ui, sans-serif";
const CX = VIEW_WIDTH / 2;
const CARD_Y = 300;
/** Cards narrower than this use the small text. */
const NARROW_CELL = 130;
const TABS = SHOP_TABS;
const POWER_NAME: Record<ClassicPower, string> = { fire: "Fire Roar", pound: "Ground Pound", sword: "Sword" };
const UPGRADE_ICON: Record<string, string> = { "up-heart": "heart-full", "up-powers": "powerup-pound", "up-lucky": tileTextureKey("amber", "single"), "up-start-power": "powerup-fire", "treat-feather": "shop-treat-feather", "treat-heart": "shop-treat-heart" };
/** Barnaby's lines (shopLines.ts) in his voice. */
const say = (text: string): string => `Barnaby: "${text}"`;

/**
 * Barnaby's shop (Arni 2 preview), opened at his stall in the World Hub: spend
 * the coin wallet on hats, colours, trails, buddy accessories, hub furniture,
 * one-run treats and upgrades (a quarter off the day's special). A tab per kind, a
 * card per item (cosmetics show Arni trying it on), and one button for the
 * selected item: Buy, Wear / Take off, or (Power Pack) which power to start
 * with. ← → choose, Tab / Q / E change tab, Enter presses the button, B opens
 * the Wish Book (wishBook.ts), Esc closes.
 */
export class ShopScene extends Phaser.Scene {
  private save!: SaveData;
  private tab = 0;
  private selected = 0;
  private page: Phaser.GameObjects.Container | null = null;
  private wallet!: Phaser.GameObjects.Text;
  private line!: Phaser.GameObjects.Text;
  private frames: Phaser.GameObjects.Rectangle[] = [];
  private closing = false;
  /** Today's special (shopSpecial.ts), fixed when the shop opens. */
  private special = "";

  constructor() {
    super("shop");
  }

  create(): void {
    this.closing = false;
    this.page = null;
    this.save = loadPreviewSave(gameStorage());
    this.tab = 0;
    this.selected = 0;
    this.special = specialIdFor(new Date());

    this.add.rectangle(0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0x1b1433, 0.85).setOrigin(0).setInteractive();
    this.add.rectangle(CX, VIEW_HEIGHT / 2, 1040, 680, 0xfff1d6).setStrokeStyle(8, 0xc0602a);
    this.add.text(CX, 52, "Barnaby's Shop", { fontFamily: FONT, fontSize: "44px", fontStyle: "bold", color: "#7a3510" }).setOrigin(0.5);
    this.add.image(CX + 400, 52, "coin").setScale(0.9);
    this.wallet = this.add.text(CX + 490, 52, "", { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#7a3510" }).setOrigin(1, 0.5);
    const close = this.add.text(CX - 490, 52, "◀ Back", { fontFamily: FONT, fontSize: "26px", fontStyle: "bold", color: "#7a3510" }).setOrigin(0, 0.5);
    close.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.close());
    const deal = itemById(this.special);
    const hello = deal && !owns(this.save, deal.id) ? specialLine(deal, priceOf(deal, this.special)) : HELLO_LINE;
    this.line = this.add.text(CX, 660, say(hello), { fontFamily: FONT, fontSize: "20px", fontStyle: "italic", color: "#8a5a2a" }).setOrigin(0.5);

    // The Wish Book: every hub decoration, and how to get the ones still missing.
    const wish = this.add.rectangle(CX + 400, 612, 196, 46, 0xd8e6fa).setStrokeStyle(3, 0x3f6fb0);
    wish.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.openWishBook());
    this.add.text(CX + 400, 612, "★ Wish Book", { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#24497a" }).setOrigin(0.5);

    this.draw();

    const kb = this.input.keyboard;
    if (kb) {
      kb.on("keydown-LEFT", () => this.select(this.selected - 1));
      kb.on("keydown-RIGHT", () => this.select(this.selected + 1));
      // Fresh presses only: JUMP held from the stall mustn't buy something straight away.
      kb.on("keydown-ENTER", freshPress(() => this.press()));
      kb.on("keydown-SPACE", freshPress(() => this.press()));
      kb.addCapture("TAB"); // or the browser moves focus off the game (and Enter would press whatever it lands on)
      kb.on("keydown-TAB", freshPress(() => this.turnTo(this.tab + 1)));
      kb.on("keydown-E", freshPress(() => this.turnTo(this.tab + 1)));
      kb.on("keydown-Q", freshPress(() => this.turnTo(this.tab - 1)));
      kb.on("keydown-ESC", freshPress(() => this.close()));
      kb.on("keydown-B", freshPress(() => this.openWishBook()));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
        kb.removeAllListeners();
        kb.removeCapture("TAB");
      });
    }
  }

  private items(): ShopItem[] {
    return shopStock(this.save).filter((i) => i.kind === TABS[this.tab].kind);
  }

  private draw(): void {
    this.page?.destroy();
    this.frames = [];
    const box = this.add.container(0, 0);
    this.page = box;
    this.wallet.setText(String(this.save.wallet));

    const tabs = shopTabLayout(TABS.length, CX);
    TABS.forEach((t, i) => {
      const x = tabs.xs[i];
      const on = i === this.tab;
      const tab = this.add.rectangle(x, 112, tabs.tabW, 46, on ? 0xffb35a : 0xf2d6aa).setStrokeStyle(3, 0xc0602a);
      tab.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.turnTo(i));
      box.add([tab, this.add.text(x, 112, t.label, { fontFamily: FONT, fontSize: "22px", fontStyle: "bold", color: "#7a3510" }).setOrigin(0.5)]);
    });

    const items = this.items();
    const look = lookOf(this.save, goatSkinLoaded(this));
    const layout = shopCardLayout(items.length, CX);
    const CELL_W = layout.cellW;
    // A full shelf (all nine hats) has narrow cards: smaller words, and Arni a little smaller so his hat stays in the frame.
    const narrow = CELL_W < NARROW_CELL;
    items.forEach((item, i) => {
      const x = layout.xs[i];
      const frame = this.add.rectangle(x, CARD_Y, CELL_W - 16, 230, 0xfff8ea).setStrokeStyle(5, 0xd9a066);
      frame.setInteractive({ useHandCursor: true });
      // A tap or click only picks the card; the big button below buys (so one click never spends coins).
      frame.on("pointerdown", () => this.select(i));
      this.frames.push(frame);
      box.add(frame);
      box.add(this.preview(item, look, x, CARD_Y + 30, narrow ? 0.85 : 1));
      box.add(this.add.text(x, CARD_Y + 50, item.name, { fontFamily: FONT, fontSize: narrow ? "15px" : "18px", fontStyle: "bold", color: "#5c3a1a", align: "center", wordWrap: { width: CELL_W - 30 } }).setOrigin(0.5, 0));
      const slot = wornSlot(item);
      const worn = !!slot && this.save.equipped[slot] === item.id;
      const have = owns(this.save, item.id);
      const deal = item.id === this.special && !have;
      const tag = have ? (worn ? "Wearing ✓" : slot ? "Owned" : item.kind === "treat" ? "Packed ✓" : item.kind === "furniture" ? "In the hub ✓" : "Owned ✓") : `${priceOf(item, this.special)}`;
      const tagText = this.add.text(x, CARD_Y + 96, tag, { fontFamily: FONT, fontSize: narrow ? "17px" : "20px", fontStyle: "bold", color: have ? "#3f8a2a" : deal ? "#c0182e" : "#7a3510" }).setOrigin(0.5);
      box.add(tagText);
      if (!have) {
        tagText.setX(x + 12);
        box.add(this.add.image(x - tagText.width / 2 - 6, CARD_Y + 96, "coin").setScale(0.6));
      }
      if (deal) {
        // Today's special: a red ribbon over the card's corner and the old price crossed out.
        box.add(this.add.rectangle(x, CARD_Y - 102, CELL_W - 36, 24, 0xd62d44).setStrokeStyle(2, 0x7a1a28));
        box.add(this.add.text(x, CARD_Y - 102, "SPECIAL -25%", { fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5));
        const was = this.add.text(x, CARD_Y + 74, `${item.price}`, { fontFamily: FONT, fontSize: "15px", color: "#8a7a6a" }).setOrigin(0.5);
        box.add(was);
        box.add(this.add.rectangle(x, CARD_Y + 74, was.width + 4, 2, 0x8a7a6a));
      }
    });
    if (goatSkinLoaded(this) && TABS[this.tab].kind === "color") {
      const note = "Goat Arni keeps his own goat colours: these show when goat mode is off.";
      box.add(this.add.text(CX, CARD_Y - 140, note, { fontFamily: FONT, fontSize: "17px", fontStyle: "bold", color: "#7a3510" }).setOrigin(0.5));
    }
    this.select(Math.min(this.selected, items.length - 1), false);
  }

  /** The card's picture: Arni trying it on, the trail's sparkle, or the upgrade's icon. */
  private preview(item: ShopItem, look: Look, x: number, y: number, scale: number): Phaser.GameObjects.GameObject {
    const id = cosmeticId(item);
    if (item.kind === "hat") return dressedArni(this, x, y, { ...look, hat: id }, scale);
    // Goat mode: goat Arni has his own colours, so the cards show each colour on the dino.
    if (item.kind === "color") return dressedArni(this, x, y, { ...look, color: id }, scale, goatSkinLoaded(this));
    if (item.kind === "trail") {
      const t = TRAILS.filter((tr) => tr.id === id)[0];
      const c = this.add.container(x, y - 50);
      // White ones show up in a level, not on the cream card.
      const tints = t.tints.filter((tint) => tint !== 0xffffff);
      [-36, 0, 36].forEach((dx, j) => c.add(this.add.image(dx, (j % 2) * 16 - 8, trailKey(t.id)).setScale(1.8 - j * 0.3).setTint(tints[j % tints.length])));
      return c;
    }
    if (item.kind === "accessory") return this.accessoryPreview(item, x, y);
    if (item.kind === "furniture") {
      const f = FURNITURE.filter((fu) => fu.id === item.id)[0];
      const art = f ? f.asset : GOLDEN_NEST.asset;
      const w = f ? f.width : GOLDEN_NEST.width;
      const h = f ? f.height : GOLDEN_NEST.height;
      const k = Math.min(1, 110 / h, 150 / w);
      return this.add.image(x, y - 40, art).setOrigin(0.5, 0.5).setScale(k);
    }
    const icon = this.add.image(x, y - 50, UPGRADE_ICON[item.id] ?? "coin");
    icon.setDisplaySize(72, 72 * (icon.height / icon.width));
    return icon;
  }

  /** An accessory on a buddy: yours, or the first raptor when you have none. Goat mode draws goat kids, so it uses the goat's spots. */
  private accessoryPreview(item: ShopItem, x: number, y: number): Phaser.GameObjects.Container {
    const acc = accessoryById(item.id);
    const baby: Baby | undefined = currentBuddy(this.save) ?? BABIES[0];
    const box = this.add.container(x, y);
    if (!acc || !baby) return box;
    const k = 1.6;
    const body = this.add.image(0, 0, babyKey(baby.id)).setOrigin(0.5, 1).setDisplaySize(64 * k, 64 * k);
    const a = accessoryPlacement(accessoryAnchor(accessorySpecies(baby.species, goatSkinLoaded(this)), acc.anchor, baby.art.feature, baby.art.size), { x: 0, y: 0, flip: false, angle: 0, sx: k, sy: k });
    const art = this.add.image(a.x, a.y, accessoryKey(acc.id)).setOrigin(acc.originX, acc.originY).setScale((k * (baby.art.size ?? 1)) / ACCESSORY_LOAD_SCALE);
    box.add(acc.behind ? [art, body] : [body, art]);
    return box;
  }

  private select(i: number, blip = true): void {
    const n = this.items().length;
    if (i < 0 || i >= n) return;
    const changed = i !== this.selected;
    if (blip && changed) sound(this).play("menuMove");
    this.selected = i;
    if (blip && changed) this.sayItem();
    this.frames.forEach((f, j) => f.setScale(j === i ? 1.06 : 1).setStrokeStyle(5, j === i ? 0xff8a00 : 0xd9a066));
    this.drawButton();
  }

  private button: Phaser.GameObjects.Container | null = null;

  /** The selected item's blurb and its one button. */
  private drawButton(): void {
    this.button?.destroy();
    const item = this.items()[this.selected];
    if (!item) return;
    const box = this.add.container(CX, 520);
    this.button = box;
    box.add(this.add.text(0, -60, item.blurb, { fontFamily: FONT, fontSize: "22px", color: "#5c3a1a" }).setOrigin(0.5));
    const { label, enabled } = this.buttonFor(item);
    const rect = this.add.rectangle(0, 20, 460, 70, enabled ? 0xffd36a : 0xd8c8b0).setStrokeStyle(4, 0xc0602a);
    box.add([rect, this.add.text(0, 20, label, { fontFamily: FONT, fontSize: "28px", fontStyle: "bold", color: enabled ? "#4a2f1a" : "#8a7a6a" }).setOrigin(0.5)]);
    rect.setInteractive({ useHandCursor: true }).on("pointerdown", () => this.press());
  }

  private buttonFor(item: ShopItem): { label: string; enabled: boolean } {
    if (!owns(this.save, item.id)) {
      const price = priceOf(item, this.special);
      const short = price - this.save.wallet;
      return short > 0 ? { label: `Need ${short} more coins`, enabled: false } : { label: `Buy for ${price}`, enabled: true };
    }
    if (item.id === "up-start-power") {
      const p = this.save.equipped.power;
      return { label: p ? `Start with: ${POWER_NAME[p]} ▸` : "Start with: nothing ▸", enabled: true };
    }
    const slot = wornSlot(item);
    if (!slot) return { label: item.kind === "treat" ? "Packed for your next level ✓" : item.kind === "furniture" ? "In the hub ✓" : "Owned ✓", enabled: false };
    return this.save.equipped[slot] === item.id ? { label: "Take it off", enabled: true } : { label: "Wear it", enabled: true };
  }

  /** The button: buy, wear or take off, or pick the next start power. */
  private press(): void {
    const item = this.items()[this.selected];
    if (!item) return;
    const st = gameStorage();
    if (!owns(this.save, item.id)) {
      const r = buy(this.save, item.id, this.special);
      if (!r.ok) {
        sound(this).play("hurt");
        if (this.frames[this.selected]) this.tweens.add({ targets: this.frames[this.selected], x: "+=8", duration: 50, yoyo: true, repeat: 3 });
        this.line.setText(say(BROKE_LINE));
        return;
      }
      this.save = updatePreviewSave(st, () => r.save);
      sound(this).play("coin");
      sound(this).play("hatchFanfare");
      this.line.setText(say(wornSlot(item) && Math.random() < 0.5 ? SUITS_LINE : SOLD_LINES[Math.floor(Math.random() * SOLD_LINES.length)]));
    } else if (item.id === "up-start-power") {
      const order: (ClassicPower | null)[] = [...CLASSIC_POWERS, null];
      const next = order[(order.indexOf(this.save.equipped.power) + 1) % order.length];
      this.save = updatePreviewSave(st, (s) => equip(s, "power", next));
      sound(this).play("menuMove");
    } else if (wornSlot(item)) {
      const slot = wornSlot(item) as "hat" | "color" | "trail" | "accessory";
      const on = this.save.equipped[slot] === item.id;
      this.save = updatePreviewSave(st, (s) => equip(s, slot, on ? null : item.id));
      sound(this).play("menuSelect");
    } else return;
    this.draw();
  }

  private turnTo(i: number): void {
    this.tab = (i + TABS.length) % TABS.length;
    this.selected = 0;
    sound(this).play("menuMove");
    this.draw();
    this.sayItem();
  }

  /** Barnaby's line about the picked item (today's special gets announced instead). */
  private sayItem(): void {
    const item = this.items()[this.selected];
    if (!item) return;
    this.line.setText(say(item.id === this.special && !owns(this.save, item.id) ? specialLine(item, priceOf(item, this.special)) : itemLine(item)));
  }

  /** Barnaby's Wish Book, over the same paused hub (its ◀ comes back here). */
  private openWishBook(): void {
    if (this.closing) return;
    this.closing = true;
    sound(this).play("menuSelect");
    this.scene.start("wishBook");
  }

  /** Back to the World Hub at the stall (so Arni shows off what he bought). */
  private close(): void {
    if (this.closing) return;
    this.closing = true;
    sound(this).play("menuSelect");
    this.scene.stop("hud");
    this.scene.stop("level");
    this.scene.start("level", { hub: { atShop: true } } satisfies LevelStartData);
  }
}
