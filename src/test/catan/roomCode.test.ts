import { describe, expect, it } from "vitest";
import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  generateRoomCode,
  parseRoomCode,
  roomCodeToPeerId,
  shareInviteText,
} from "../../lib/catan/roomCode.js";

const LEGACY_UUID = "3f2b8c1e-9a4d-4e6f-8b2a-1c3d5e7f9a0b";

describe("generateRoomCode", () => {
  it("produces a short code from the unambiguous alphabet", () => {
    for (let i = 0; i < 200; i++) {
      const code = generateRoomCode();
      expect(code).toHaveLength(ROOM_CODE_LENGTH);
      for (const ch of code) expect(ROOM_CODE_ALPHABET).toContain(ch);
    }
  });

  it("uses the injected random source", () => {
    expect(generateRoomCode(() => 0)).toBe(
      ROOM_CODE_ALPHABET[0]!.repeat(ROOM_CODE_LENGTH),
    );
  });

  it("never uses look-alike characters or vowels", () => {
    for (const ch of "01OIL" + "AEU") expect(ROOM_CODE_ALPHABET).not.toContain(ch);
  });
});

describe("parseRoomCode", () => {
  it("accepts a bare code in any case with stray whitespace", () => {
    expect(parseRoomCode("K7QM")).toBe("K7QM");
    expect(parseRoomCode("  k7qm \n")).toBe("K7QM");
    expect(parseRoomCode("k7 qm")).toBe("K7QM");
    expect(parseRoomCode("K7-QM")).toBe("K7QM");
  });

  it("extracts the code from a join link", () => {
    expect(
      parseRoomCode("https://collincchoy.github.io/superior-series/catan/?room=K7QM"),
    ).toBe("K7QM");
    expect(
      parseRoomCode("https://example.com/catan/?room=k7qm&x=1"),
    ).toBe("K7QM");
  });

  it("extracts the code from shared invite text", () => {
    expect(parseRoomCode(shareInviteText("K7QM"))).toBe("K7QM");
    expect(
      parseRoomCode(
        "Join my Catan game! Code: K7QM https://example.com/catan/?room=K7QM",
      ),
    ).toBe("K7QM");
  });

  it("still accepts legacy UUID room codes (links or bare)", () => {
    expect(parseRoomCode(LEGACY_UUID)).toBe(LEGACY_UUID);
    expect(parseRoomCode(LEGACY_UUID.toUpperCase())).toBe(LEGACY_UUID);
    expect(parseRoomCode(`https://x.dev/catan/?room=${LEGACY_UUID}`)).toBe(
      LEGACY_UUID,
    );
  });

  it("rejects text without a code", () => {
    expect(parseRoomCode("")).toBeNull();
    expect(parseRoomCode("hello there")).toBeNull();
    expect(parseRoomCode("K7Q")).toBeNull();
    expect(parseRoomCode("K7QMX")).toBeNull();
    expect(parseRoomCode("https://example.com/catan/")).toBeNull();
    // lower-case words inside prose are not mistaken for codes
    expect(parseRoomCode("why try gym")).toBeNull();
  });
});

describe("roomCodeToPeerId", () => {
  it("namespaces short codes on the shared PeerJS server", () => {
    expect(roomCodeToPeerId("K7QM")).toBe("ssc-catan-K7QM");
  });

  it("passes legacy UUIDs through unchanged", () => {
    expect(roomCodeToPeerId(LEGACY_UUID)).toBe(LEGACY_UUID);
  });
});

describe("shareInviteText", () => {
  it("includes the code, and the link when given", () => {
    expect(shareInviteText("K7QM")).toContain("K7QM");
    const withLink = shareInviteText("K7QM", "https://x.dev/catan/?room=K7QM");
    expect(withLink).toContain("https://x.dev/catan/?room=K7QM");
  });
});
