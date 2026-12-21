import type Phaser from "phaser";
import { freshPress } from "../../input.js";
import { moveSelection } from "../../menu.js";
import type { MenuOption } from "../../startMenu.js";
import { TOUCH_MODE_KEY } from "../HudScene.js";
import { sound } from "../sound.js";

const FONT = "system-ui, sans-serif";
const FILL = 0x4b3e74;
const DANGER = 0xc62f45;

export interface MenuButton<Id extends string> extends MenuOption<Id> {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Enter or Space pressed on a page button (Install App): that's the button's own press, not the menu's. */
function onPageButton(e?: { target?: EventTarget | null }): boolean {
  return !!e && e.target instanceof HTMLElement && e.target.closest("button") !== null;
}

/**
 * A column of big buttons, first one selected: ↑ ↓ and Enter / Space, or tap.
 * `cancel` is Esc. Returns a way to change a button's words (the On / Off switches).
 */
export function menuButtons<Id extends string>(
  scene: Phaser.Scene,
  buttons: readonly MenuButton<Id>[],
  choose: (id: Id) => void,
  cancel?: () => void,
): { setLabel(id: Id, text: string): void } {
  let selected = 0;
  const drawn = buttons.map((b, i) => {
    const bg = scene.add.rectangle(b.x, b.y, b.w, b.h, FILL).setInteractive({ useHandCursor: true });
    const label = scene.add.text(b.x, b.y, b.label, { fontFamily: FONT, fontSize: "30px", fontStyle: "bold", color: "#ffffff" }).setOrigin(0.5);
    bg.on("pointerover", () => select(i));
    bg.on("pointerdown", () => choose(b.id));
    return { bg, label };
  });

  const paint = () =>
    drawn.forEach(({ bg, label }, i) => {
      const on = i === selected;
      const danger = !!buttons[i].danger;
      // A danger button stays red when selected; its gold edge shows the selection.
      bg.setFillStyle(danger ? DANGER : on ? 0xffd36a : FILL).setStrokeStyle(on && danger ? 6 : 4, on && danger ? 0xffd36a : 0xffffff);
      label.setColor(on && !danger ? "#271f40" : "#ffffff");
      bg.setScale(on ? 1.04 : 1);
      label.setScale(on ? 1.04 : 1);
    });
  function select(i: number): void {
    if (i === selected) return;
    sound(scene).play("menuMove");
    selected = i;
    paint();
  }
  paint();

  // A touchscreen laptop counts as a touch screen from its first tap, as in the HUD.
  const onTouch = (p: Phaser.Input.Pointer) => {
    if (p.wasTouch) scene.registry.set(TOUCH_MODE_KEY, true);
  };
  scene.input.on("pointerdown", onTouch);

  const kb = scene.input.keyboard;
  if (kb) {
    const move = (d: number) => () => select(moveSelection(selected, d, buttons.length));
    kb.on("keydown-UP", move(-1));
    kb.on("keydown-W", move(-1));
    kb.on("keydown-DOWN", move(1));
    kb.on("keydown-S", move(1));
    // Fresh presses only: a key held from the screen before mustn't choose here.
    const confirm = (e?: KeyboardEvent) => {
      if (!onPageButton(e)) freshPress(() => choose(buttons[selected].id))(e);
    };
    kb.on("keydown-ENTER", confirm);
    kb.on("keydown-SPACE", confirm);
    if (cancel) kb.on("keydown-ESC", freshPress(cancel));
  }
  scene.events.once("shutdown", () => {
    scene.input.off("pointerdown", onTouch);
    kb?.removeAllListeners();
  });

  return {
    setLabel: (id, text) => buttons.forEach((b, i) => b.id === id && drawn[i].label.setText(text)),
  };
}

/** The jungle backdrop both menu screens share. */
export function menuBackdrop(scene: Phaser.Scene, width: number, height: number): void {
  scene.add.image(0, 0, "bg-sky").setOrigin(0).setDisplaySize(width, height);
  scene.add.image(0, height, "bg-jungle").setOrigin(0, 1);
  scene.add.rectangle(0, 0, width, height, 0x1b1433, 0.25).setOrigin(0);
}
