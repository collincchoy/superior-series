import { describe, expect, it } from "vitest";
import { crc32, makeStoredZip } from "../lib/storedZip";

const enc = new TextEncoder();
const u32 = (b: Uint8Array, at: number) =>
  new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(at, true);
const u16 = (b: Uint8Array, at: number) =>
  new DataView(b.buffer, b.byteOffset, b.byteLength).getUint16(at, true);

describe("crc32", () => {
  it("matches the standard check value", () => {
    expect(crc32(enc.encode("123456789"))).toBe(0xcbf43926);
  });
  it("is 0 for empty input", () => {
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe("makeStoredZip", () => {
  const files = [
    { name: "arni-idle.svg", data: enc.encode("<svg/>") },
    { name: "babies/bella.svg", data: enc.encode("<svg>bella</svg>") },
  ];
  const zip = makeStoredZip(files);

  it("starts with a local file header", () => {
    expect(u32(zip, 0)).toBe(0x04034b50);
  });

  it("ends with an end-of-central-directory record listing every file", () => {
    const eocd = zip.length - 22;
    expect(u32(zip, eocd)).toBe(0x06054b50);
    expect(u16(zip, eocd + 8)).toBe(2);
    expect(u16(zip, eocd + 10)).toBe(2);
    const cdSize = u32(zip, eocd + 12);
    const cdOffset = u32(zip, eocd + 16);
    expect(cdOffset + cdSize).toBe(eocd);
    expect(u32(zip, cdOffset)).toBe(0x02014b50);
  });

  it("stores each file uncompressed with its name, size and crc", () => {
    // First entry: 30-byte header, then name, then data.
    const name = "arni-idle.svg";
    expect(u16(zip, 8)).toBe(0); // method: stored
    expect(u32(zip, 14)).toBe(crc32(files[0].data));
    expect(u32(zip, 18)).toBe(files[0].data.length);
    expect(u32(zip, 22)).toBe(files[0].data.length);
    expect(u16(zip, 26)).toBe(name.length);
    const nameBytes = zip.subarray(30, 30 + name.length);
    expect(new TextDecoder().decode(nameBytes)).toBe(name);
    const data = zip.subarray(30 + name.length, 30 + name.length + files[0].data.length);
    expect(new TextDecoder().decode(data)).toBe("<svg/>");
  });

  it("keeps folder paths in entry names", () => {
    const text = new TextDecoder().decode(zip);
    expect(text).toContain("babies/bella.svg");
  });

  it("makes a valid empty archive", () => {
    const empty = makeStoredZip([]);
    expect(empty.length).toBe(22);
    expect(u32(empty, 0)).toBe(0x06054b50);
  });
});
