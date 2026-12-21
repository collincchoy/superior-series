import { describe, expect, it } from "vitest";
import { DECORATIONS, type DecorId } from "../../lib/arni/decorations.js";
import { endingReturn } from "../../lib/arni/ending.js";
import { choseSpot, hubDoors, hubStartDoor, type HubArrival } from "../../lib/arni/hub.js";
import { arrivalTile, standingTile } from "../../lib/arni/hubArrival.js";
import { HUB_LEVEL } from "../../lib/arni/level/levels/hubLevel.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { emptySave } from "../../lib/arni/save.js";
import { bootLanding, landingArrival } from "../../lib/arni/startMenu.js";

const T = 64;
const level = parseLevel(HUB_LEVEL);
const save = { ...emptySave("w1-1"), movedIn: true, tourDone: true };
const decor = (id: DecorId) => DECORATIONS.filter((d) => d.id === id)[0];
const land = (hub: HubArrival, last: string | null = null) => arrivalTile(hub, level, { brent: true, door: hubStartDoor({ hub, last, save }) });

describe("landing in the World Hub", () => {
  it("the end of the credits: the party, right beside the new family photo without covering it", () => {
    const hub = endingReturn(false);
    expect(hub.party).toBe(true);
    const at = land(hub, "5");
    const photo = decor("familyPhoto");
    const gap = Math.abs((at!.tx + 0.5) * T - photo.x) - photo.width / 2;
    expect(gap).toBeGreaterThan(0);
    expect(gap).toBeLessThanOrEqual(2 * T);
    expect(at!.ty).toBe(photo.groundTy);
  });

  it("the credits again, from the photo: back at the photo, with no second party", () => {
    const hub = endingReturn(true);
    expect(hub.party).toBeFalsy();
    expect(Math.abs((land(hub)!.tx + 0.5) * T - decor("familyPhoto").x)).toBeLessThan(T);
  });

  it("switching goat mode keeps him at the statue, and only leaving the Keep makes it taunt", () => {
    const landing = bootLanding(true, { to: "statue" });
    expect(landing).toBe("statue");
    const hub = landingArrival(landing);
    expect(hub).toEqual({ atGoatStatue: true });
    expect(Math.abs((land(hub!, "5")!.tx + 0.5) * T - decor("goatStatue").x)).toBeLessThan(3 * T);
    expect(landingArrival("home")).toBeNull();
    expect(landingArrival("menu")).toBeNull();
  });

  it("a new buddy picked from the pause menu leaves him where he stood", () => {
    const at = standingTile({ x: 70.3 * T, bottom: 12 * T });
    expect(at).toEqual({ tx: 70, ty: 11 });
    expect(land({ at }, "1")).toEqual(at);
    // Upstairs too: a branch's top sits 2 px down its tile.
    expect(standingTile({ x: 10.5 * T, bottom: 7 * T + 2 })).toEqual({ tx: 10, ty: 6 });
  });

  it("every asked-for spot beats the last door; a plain return uses it", () => {
    const spots: HubArrival[] = [{ atNest: true }, { atShop: true }, { atGoatStatue: true }, { atBrent: true }, { atBoard: true }, { atTimes: true }, { atPhoto: true }, { at: { tx: 5, ty: 11 } }];
    for (const h of spots) {
      expect(choseSpot(h), JSON.stringify(h)).toBe(true);
      expect(hubStartDoor({ hub: h, last: "3", save })).toBeUndefined();
      expect(land(h, "3"), JSON.stringify(h)).toBeTruthy();
    }
    expect(choseSpot({})).toBe(false);
    const door3 = hubDoors(level).filter((d) => d.world === "3")[0];
    expect(land({}, "3")).toMatchObject({ tx: door3.tx, ty: door3.ty });
    expect(land({})).toBeNull();
  });
});
