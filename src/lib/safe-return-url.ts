/**
 * Open-redirect guard for `returnUrl`-style query params.
 *
 * Only same-origin relative paths are allowed:
 * - must start with exactly one '/' (rejects '//evil.com' protocol-relative URLs)
 * - no backslashes anywhere (browsers treat '/\evil.com' like '//evil.com')
 * - no ASCII control characters or whitespace (the URL parser strips tabs/newlines,
 *   so '/\t/evil.com' would otherwise become '//evil.com')
 * - no scheme ('javascript:', 'https:', ...), which the leading '/' already implies
 * - must still resolve to the same origin when parsed as a URL
 * - the same rules hold after percent-decoding (up to a few rounds), so encoded
 *   forms such as '/%2F%2Fevil.com', '/%5Cevil.com' or '/%09/evil.com' are
 *   rejected even if some later step (a proxy, a rewrite, a second redirect)
 *   decodes the value before using it
 *
 * Anything else returns `fallback`.
 */
const PLACEHOLDER_ORIGIN = 'https://return-url.invalid';

const MAX_DECODE_ROUNDS = 3;

/**
 * Decode only percent-escapes of ASCII characters (%00-%7F). Unlike
 * decodeURIComponent it never throws on a stray '%', so a malformed tail can't
 * be used to skip the decoded check, and it leaves UTF-8 bytes alone, so encoded
 * non-ASCII text isn't mistaken for whitespace.
 */
function decodeAsciiEscapes(value: string): string {
  return value.replace(/%([0-7][0-9a-fA-F])/g, (_match, hex: string) =>
    String.fromCharCode(parseInt(hex, 16))
  );
}

function isSafeRelativePath(value: string): boolean {

  if (value[0] !== '/' || value[1] === '/') {
    return false;
  }

  if (value.includes('\\')) {
    return false;
  }

  // Control characters (C0 + DEL) and any whitespace
  if (/[\u0000-\u001F\u007F\s]/.test(value)) {
    return false;
  }

  try {
    const parsed = new URL(value, PLACEHOLDER_ORIGIN);
    if (parsed.origin !== PLACEHOLDER_ORIGIN) {
      return false;
    }
  } catch {
    return false;
  }

  return true;
}

export function safeReturnUrl(value: unknown, fallback: string = '/'): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 2048) {
    return fallback;
  }

  // Check the value as given, then each percent-decoded form of it.
  let current = value;
  for (let round = 0; round <= MAX_DECODE_ROUNDS; round++) {
    if (!isSafeRelativePath(current)) {
      return fallback;
    }
    const decoded = decodeAsciiEscapes(current);
    if (decoded === current) {
      return value;
    }
    current = decoded;
  }

  // Still changing after several decode rounds: refuse rather than guess
  return fallback;
}
