/**
 * Secret codes (Arni 2 preview): typed in from the start menu, each gives one
 * special-edition buddy (babies.ts SPECIAL_BABIES). They're gifts, not a lock:
 * nothing else in the game needs one. Pure; drawn by scenes/CodeScene.ts.
 */
import { SPECIAL_BABIES, type Baby, type SpecialBabyId } from "./babies.js";
import { BOOK_TITLE } from "./bookLayout.js";
import { VIEW_WIDTH } from "./constants.js";
import { hatchedBabies } from "./nest.js";
import type { SaveData } from "./save.js";

export type UnlockCode = "MADI" | "ELLA" | "MAKA";

export const UNLOCK_CODES: Record<UnlockCode, SpecialBabyId> = { MADI: "madi", ELLA: "ella", MAKA: "makayla" };

/** Every code is this many letters. */
export const CODE_LENGTH = 4;

const isCode = (code: string): code is UnlockCode => Object.keys(UNLOCK_CODES).indexOf(code) >= 0;

/** `new`: just unlocked. `already`: a code this save has used. Both carry the buddy, to show it off. */
export type Redeemed = { kind: "new" | "already"; baby: Baby; save: SaveData } | { kind: "unknown" };

export function redeemCode(s: SaveData, typed: string): Redeemed {
  const code = typed.trim().toUpperCase();
  if (!isCode(code)) return { kind: "unknown" };
  const id = UNLOCK_CODES[code];
  const baby = SPECIAL_BABIES.filter((b) => b.id === id)[0];
  if (s.gifts.indexOf(id) >= 0) return { kind: "already", baby, save: s };
  return { kind: "new", baby, save: { ...s, gifts: [...s.gifts, id] } };
}

/**
 * Where the reward screen says to find the buddy. It's only ever made the
 * buddy in the Buddy Book, which opens after the first hatch, so a code can't
 * skip Nana Tess's introduction to buddies.
 */
export function giftHint(s: SaveData, baby: Baby): string {
  return hatchedBabies(s).length > 0 ? `Find ${baby.name} any time in the ${BOOK_TITLE}!` : `Hatch your first baby, then find ${baby.name} in the ${BOOK_TITLE}!`;
}

/** What's typed so far, after one more key (a letter or "Backspace", from the keyboard or the on-screen keys). */
export function codeKey(typed: string, key: string): string {
  if (key === "Backspace") return typed.slice(0, -1);
  return /^[a-zA-Z]$/.test(key) && typed.length < CODE_LENGTH ? typed + key.toUpperCase() : typed;
}

// ── The on-screen keys (game px) ────────────────────────────────────

export interface CodeKey {
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const KEY_W = 96;
const KEY_H = 82;
const KEY_GAP = 10;
const KEYS_TOP = 450;
const BACK_W = KEY_W * 2 + KEY_GAP;

function keyRow(letters: string, row: number, withBack: boolean): CodeKey[] {
  const keys: Pick<CodeKey, "key" | "label" | "w">[] = letters.split("").map((l) => ({ key: l, label: l, w: KEY_W }));
  if (withBack) keys.push({ key: "Backspace", label: "⌫", w: BACK_W });
  const total = keys.reduce((sum, k) => sum + k.w, 0) + KEY_GAP * (keys.length - 1);
  let left = (VIEW_WIDTH - total) / 2;
  return keys.map((k) => {
    const x = left + k.w / 2;
    left += k.w + KEY_GAP;
    return { ...k, x, y: KEYS_TOP + row * (KEY_H + KEY_GAP), h: KEY_H };
  });
}

export const CODE_KEYS: readonly CodeKey[] = [...keyRow("QWERTYUIOP", 0, false), ...keyRow("ASDFGHJKL", 1, false), ...keyRow("ZXCVBNM", 2, true)];
