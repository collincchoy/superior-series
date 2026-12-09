import { describe, it, expect } from "vitest";
import { slamOpens } from "../../lib/arni/level/slamAudit.js";
import { parseLevel } from "../../lib/arni/level/parseLevel.js";
import { LEVELS, levelRows } from "../../lib/arni/level/levels/index.js";
import { POUND_TEST_LEVEL } from "../../lib/arni/level/levels/poundTestLevel.js";

const found = (rows: string[]) => slamOpens(parseLevel(rows)).map((f) => `${f.what} ${f.tx},${f.ty}`);

describe("slam sequence-break audit", () => {
  it("a coin sealed under a floor crate is opened by the slam alone", () => {
    expect(found(["P.....", "###X##", "#..o.#", "######"])).toEqual(["coin 3,2"]);
  });

  it("a crate wall the whip reaches from the side is no change", () => {
    expect(found(["P.XXo.", "######"])).toEqual([]);
    expect(found(["P.X.o.", "######"])).toEqual([]);
  });

  it("a crate stack under the open air above it, with the pocket beside its foot, only opens from above", () => {
    // pocket below a 1-wide boulder plug in the floor
    expect(found(["P.....", "###R##", "#E...#", "######"])).toEqual(["egg 1,2"]);
  });

  it("an amber you can only reach from above is reported; one you can bonk or whip is not", () => {
    expect(found(["P.....", "###A##", "######"])).toEqual(["amber(coins) 3,1"]);
    expect(found(["P....A.", "#######"])).toEqual([]);
    expect(found(["......", "..A...", "......", "P.....", "######"])).toEqual([]);
  });

  it("every level in play: the slam opens nothing early (audit of Worlds 1-5 and the Keep)", () => {
    for (const def of LEVELS) expect(slamOpens(parseLevel(levelRows(def, true))), def.id).toEqual([]);
  });

  it("the pound sandbox shows what it opens: nothing is sealed there", () => {
    expect(slamOpens(parseLevel(POUND_TEST_LEVEL))).toEqual([]);
  });
});
