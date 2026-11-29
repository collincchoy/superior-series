import { describe, expect, it } from "vitest";
import {
  PLAYER_COLOR_PRESETS,
  applyColorRequest,
  canTakeColor,
  colorHex,
  colorLabel,
  contrastRatio,
  fillSeatColors,
  isPlayerColorId,
  pickColor,
  pieceStrokeFor,
  roadCasingFor,
  playerTextColor,
  type PlayerColorId,
} from "../../lib/catan/playerColors.js";
import { PLAYER_COLORS } from "../../lib/catan/constants.js";
import { deltaE2000 } from "./colorMath.js";

const HUD_PANEL = "#1a3a1a";

describe("player color presets", () => {
  it("has 12 presets with unique ids and hexes", () => {
    expect(PLAYER_COLOR_PRESETS).toHaveLength(12);
    expect(new Set(PLAYER_COLOR_PRESETS.map((p) => p.id)).size).toBe(12);
    expect(new Set(PLAYER_COLOR_PRESETS.map((p) => p.hex)).size).toBe(12);
  });

  it("keeps the four original colors first, unchanged", () => {
    expect(PLAYER_COLOR_PRESETS.slice(0, 4).map((p) => p.hex)).toEqual([
      "#e74c3c",
      "#3498db",
      "#f39c12",
      "#2ecc71",
    ]);
    expect(PLAYER_COLORS).toEqual(PLAYER_COLOR_PRESETS.slice(0, 4).map((p) => p.hex));
  });

  it("keeps every pair of presets visibly different (ΔE2000 ≥ 8)", () => {
    for (const a of PLAYER_COLOR_PRESETS) {
      for (const b of PLAYER_COLOR_PRESETS) {
        if (a === b) continue;
        expect(
          deltaE2000(a.hex, b.hex),
          `${a.label} vs ${b.label}`,
        ).toBeGreaterThanOrEqual(8);
      }
    }
  });

  it("validates ids and looks up hex and label", () => {
    expect(isPlayerColorId("red")).toBe(true);
    expect(isPlayerColorId("chartreuse")).toBe(false);
    expect(isPlayerColorId(7)).toBe(false);
    expect(colorHex("blue")).toBe("#3498db");
    expect(colorLabel("black")).toBe("Black");
  });
});

describe("pickColor", () => {
  it("returns the requested color when free", () => {
    expect(pickColor("purple", ["red", "blue"])).toBe("purple");
  });

  it("cycles to the next free color after a taken request", () => {
    // Blue is taken; next in palette order after blue is orange.
    expect(pickColor("blue", ["blue"])).toBe("orange");
    // Skips taken colors while cycling.
    expect(pickColor("blue", ["blue", "orange", "green"])).toBe("white");
  });

  it("wraps around the end of the palette", () => {
    expect(pickColor("black", ["black"])).toBe("red");
  });

  it("gives the first free color for a missing or invalid request", () => {
    expect(pickColor(null, [])).toBe("red");
    expect(pickColor("chartreuse", ["red"])).toBe("blue");
    expect(pickColor(undefined, ["red", "blue"])).toBe("orange");
  });

  it("never hands two seats the same color", () => {
    const taken: PlayerColorId[] = [];
    for (let i = 0; i < 4; i++) taken.push(pickColor("red", taken));
    expect(new Set(taken).size).toBe(4);
  });
});

describe("canTakeColor", () => {
  it("rejects taken and invalid colors", () => {
    expect(canTakeColor("red", ["red"])).toBe(false);
    expect(canTakeColor("nope", [])).toBe(false);
    expect(canTakeColor("pink", ["red"])).toBe(true);
  });
});

describe("applyColorRequest", () => {
  type Seat = { name: string; color: PlayerColorId };
  const seats: Seat[] = [
    { name: "A", color: "blue" },
    { name: "B", color: "green" },
  ];

  it("changes only the requesting seat when the color is free", () => {
    const next = applyColorRequest(seats, 0, "red");
    expect(next).toEqual([
      { name: "A", color: "red" },
      { name: "B", color: "green" },
    ]);
    expect(seats[0]!.color).toBe("blue"); // input untouched
  });

  it("rejects a color another seat already switched to", () => {
    const afterA = applyColorRequest(seats, 0, "red")!;
    expect(applyColorRequest(afterA, 1, "red")).toBeNull();
    // B keeps their color.
    expect(afterA[1]!.color).toBe("green");
  });

  it("frees the old color once a seat switches away", () => {
    const afterA = applyColorRequest(seats, 0, "red")!;
    expect(applyColorRequest(afterA, 1, "blue")?.[1]?.color).toBe("blue");
  });

  it("treats re-picking your own color as a no-op success", () => {
    expect(applyColorRequest(seats, 0, "blue")).toEqual(seats);
  });

  it("rejects invalid colors and unknown seats", () => {
    expect(applyColorRequest(seats, 0, "chartreuse")).toBeNull();
    expect(applyColorRequest(seats, 5, "red")).toBeNull();
  });
});

describe("fillSeatColors", () => {
  it("keeps colors a host sent", () => {
    expect(
      fillSeatColors([
        { name: "Host", color: "pink" },
        { name: "A", color: "red" },
      ]).map((s) => s.color),
    ).toEqual(["pink", "red"]);
  });

  it("fills missing colors (older host) with unique defaults in seat order", () => {
    expect(
      fillSeatColors([{ name: "Host" }, { name: "A" }, { name: "Bot 3" }]).map(
        (s) => s.color,
      ),
    ).toEqual(["red", "blue", "orange"]);
  });
});

describe("readability helpers", () => {
  it("gives light pieces a dark outline", () => {
    expect(pieceStrokeFor(colorHex("white"))).not.toBe("#fff");
    expect(pieceStrokeFor(colorHex("red"))).toBe("#fff");
    expect(pieceStrokeFor(colorHex("black"))).toBe("#fff");
  });

  it("gives dark roads a light casing so they show on the dark hex borders", () => {
    expect(roadCasingFor(colorHex("black"))).not.toBeNull();
    expect(roadCasingFor(colorHex("red"))).toBeNull();
    expect(roadCasingFor(colorHex("white"))).toBeNull();
    expect(roadCasingFor("not-a-hex")).toBeNull();
  });

  it("lightens dark colors used as text on the HUD panel", () => {
    const black = playerTextColor(colorHex("black"));
    expect(black).not.toBe(colorHex("black"));
    expect(contrastRatio(black, HUD_PANEL)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(playerTextColor(colorHex("brown")), HUD_PANEL)).toBeGreaterThanOrEqual(3);
  });

  it("leaves readable colors unchanged", () => {
    expect(playerTextColor(colorHex("red"))).toBe(colorHex("red"));
    expect(playerTextColor(colorHex("white"))).toBe(colorHex("white"));
  });

  it("falls back gracefully for non-hex input", () => {
    expect(playerTextColor("rgb(1,2,3)")).toBe("rgb(1,2,3)");
    expect(pieceStrokeFor("")).toBe("#fff");
  });
});
