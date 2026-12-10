import { describe, expect, it } from "vitest";
import { BABIES, babiesIn } from "../../lib/arni/babies.js";
import { DECORATIONS, decorShowcase } from "../../lib/arni/decorations.js";
import { emptySave, recordWin, type SaveData } from "../../lib/arni/save.js";
import { WISH_SECTIONS, wishBook, wishCount, type WishEntry } from "../../lib/arni/wishBook.js";

const win = (s: SaveData, id: string): SaveData => recordWin(s, id, { coins: 0, eggs: [false, false, false], trophies: { goal: true, eggs: false, coins: false, foes: false } }, null);

function withHatched(s: SaveData, ids: readonly string[]): SaveData {
  const hatched: Record<string, string> = {};
  ids.forEach((id, i) => (hatched[`w1-1#${i}`] = id));
  return { ...s, hatched };
}

const entry = (s: SaveData, id: string, showAll = false): WishEntry => {
  const e = wishBook(s, showAll)
    .flatMap((sec) => sec.entries)
    .filter((x) => x.id === id)[0];
  if (!e) throw new Error(`no entry ${id}`);
  return e;
};

describe("Barnaby's Wish Book: every hub decoration in one place", () => {
  it("lists every decoration exactly once, in its sections' order", () => {
    const ids = wishBook(emptySave("w1-1"), false).flatMap((sec) => sec.entries.map((e) => e.id));
    expect(ids.slice().sort()).toEqual(DECORATIONS.map((d) => d.id).sort());
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a page per section: boss trophies, baby rewards, secrets", () => {
    expect(WISH_SECTIONS.map((s) => s.id)).toEqual(["trophies", "babies", "secrets"]);
    const book = wishBook(emptySave("w1-1"), false);
    expect(book.map((s) => s.title)).toEqual(WISH_SECTIONS.map((s) => s.title));
    for (const sec of book) expect(sec.entries.length).toBeGreaterThan(0);
  });

  it("every decoration has a name to show on its card", () => {
    for (const d of DECORATIONS) expect(d.name.length, d.id).toBeGreaterThan(2);
  });

  it("a locked decoration is a wish: its silhouette, its name and how to get it", () => {
    const e = entry(emptySave("w1-1"), "rexStatue");
    expect(e.state).toBe("wish");
    expect(e.name).toBe("Rex Statue");
    expect(e.hint).toBe("Beat Rex at Volcano Peak");
  });

  it("an unlocked one is got", () => {
    const e = entry(win(emptySave("w1-1"), "w1-5"), "rexStatue");
    expect(e.state).toBe("got");
  });

  it("baby milestones count up towards their goal", () => {
    const s = withHatched(emptySave("w1-1"), BABIES.slice(0, 12).map((b) => b.id));
    expect(entry(s, "fountain").progress).toEqual({ have: 12, need: 25 });
    expect(entry(s, "jukebox").progress).toEqual({ have: 12, need: 50 });
    expect(entry(s, "goldenArni").progress).toEqual({ have: 12, need: BABIES.length });
  });

  it("progress never reads past its goal once it's got", () => {
    const s = withHatched(emptySave("w1-1"), BABIES.slice(0, 30).map((b) => b.id));
    expect(entry(s, "fountain")).toMatchObject({ state: "got", progress: { have: 25, need: 25 } });
  });

  it("set rewards count that area's babies", () => {
    const raptors = babiesIn("jungle");
    const s = withHatched(emptySave("w1-1"), raptors.slice(0, 3).map((b) => b.id));
    expect(entry(s, "raptorSwing").progress?.have).toBe(3);
    expect(entry(s, "raptorSwing").progress?.need).toBeGreaterThan(3);
  });

  it("boss trophies have no counter (you beat him or you haven't)", () => {
    expect(entry(emptySave("w1-1"), "plantainStatue").progress).toBeNull();
  });

  it("a secret not found yet gives nothing away: no name, no art, just a nudge", () => {
    const e = entry(emptySave("w1-1"), "goatStatue");
    expect(e.state).toBe("secret");
    expect(e.name).toBe("???");
    expect(e.hint).not.toMatch(/goat/i);
    expect(e.progress).toBeNull();
  });

  it("a found secret shows like any other", () => {
    const e = entry({ ...emptySave("w1-1"), goatKeepFound: true }, "goatStatue");
    expect(e.state).toBe("got");
    expect(e.name).toBe("Goat Statue");
  });

  it("the dev switch shows everything got", () => {
    const all = wishBook(emptySave("w1-1"), true).flatMap((sec) => sec.entries);
    expect(all.every((e) => e.state === "got")).toBe(true);
  });

  it("counts what you've got out of everything", () => {
    expect(wishCount(emptySave("w1-1"), false)).toEqual({ got: 0, total: DECORATIONS.length });
    expect(wishCount(win(emptySave("w1-1"), "w1-5"), false).got).toBe(1);
  });
});

describe("the hub's placeholders: a faint outline, not a signpost", () => {
  it("a locked spot is an outline with a short caption", () => {
    const show = decorShowcase(emptySave("w1-1"), false).filter((d) => d.id === "fountain")[0];
    expect(show.state).toBe("outline");
    expect(show.text).toBe("Someday…\nRescue 25 babies");
  });
});
