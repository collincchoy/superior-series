/**
 * Short, human-friendly room codes ("K7QM") instead of PeerJS UUIDs.
 *
 * The alphabet drops look-alikes (0/O, 1/I/L) and vowels (so codes never
 * spell words). Codes are namespaced on the shared PeerJS cloud server via
 * `roomCodeToPeerId`. Legacy UUID room codes are still accepted for joining.
 */

export const ROOM_CODE_ALPHABET = "23456789BCDFGHJKMNPQRSTVWXYZ";
export const ROOM_CODE_LENGTH = 4;
const PEER_ID_PREFIX = "ssc-catan-";

const UUID_RE =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const ROOM_PARAM_RE = /[?&]room=([^&\s#]+)/i;
const SHORT_CODE_RE = new RegExp(
  `^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`,
);
/** Upper-case code standing alone in prose ("Code: K7QM"). */
const SHORT_CODE_TOKEN_RE = new RegExp(
  `(?:^|[^A-Za-z0-9])([${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}})(?![A-Za-z0-9])`,
);

function defaultRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0]! / 2 ** 32;
}

export function generateRoomCode(random: () => number = defaultRandom): string {
  let code = "";
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    const idx = Math.floor(random() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[Math.min(idx, ROOM_CODE_ALPHABET.length - 1)];
  }
  return code;
}

/** A bare code or UUID typed by hand: tolerant of case, spaces and dashes. */
function parseBare(text: string): string | null {
  const trimmed = text.trim();
  const uuid = trimmed.match(UUID_RE);
  if (uuid && uuid[0].length === trimmed.length) return uuid[0].toLowerCase();
  const compact = trimmed.replace(/[\s-]/g, "").toUpperCase();
  return SHORT_CODE_RE.test(compact) ? compact : null;
}

/**
 * Pull a room code out of whatever the user pasted, typed or scanned: a bare
 * code, a join link, invite text containing either, or a legacy UUID.
 */
export function parseRoomCode(text: string): string | null {
  if (!text) return null;
  const param = text.match(ROOM_PARAM_RE);
  if (param) {
    let value = param[1]!;
    try {
      value = decodeURIComponent(value);
    } catch {
      /* keep raw */
    }
    return parseBare(value);
  }
  const uuid = text.match(UUID_RE);
  if (uuid) return uuid[0].toLowerCase();
  const bare = parseBare(text);
  if (bare) return bare;
  const token = text.match(SHORT_CODE_TOKEN_RE);
  return token ? token[1]! : null;
}

/** The PeerJS id a room code is registered under. */
export function roomCodeToPeerId(code: string): string {
  return UUID_RE.test(code) ? code : `${PEER_ID_PREFIX}${code}`;
}

export function joinUrlFor(code: string, location: { origin: string; pathname: string }): string {
  return `${location.origin}${location.pathname}?room=${code}`;
}

export function shareInviteText(code: string, url?: string): string {
  const text = `Join my Catan game! Code: ${code}`;
  return url ? `${text}\n${url}` : text;
}
