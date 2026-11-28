/**
 * One-time `state` value for the desktop deep-link login.
 *
 * Flow:
 *   1. The desktop app calls `createDesktopAuthState()` and opens
 *      `https://beta.gatewayz.ai/login?desktop=true&state=<state>` in the
 *      system browser.
 *   2. The web login page echoes `state` back in
 *      `gatewayz://auth/callback?token=...&state=<state>` after the user
 *      confirms with a click.
 *   3. The desktop app accepts the callback only if `state` matches the value
 *      it stored in step 1 and is less than DESKTOP_AUTH_STATE_TTL_MS old
 *      (`consumeDesktopAuthState`). A callback that some other page or app
 *      triggered therefore cannot sign the desktop app into another account.
 */

export const DESKTOP_AUTH_STATE_STORAGE_KEY = 'gatewayz_desktop_auth_state';
export const DESKTOP_AUTH_STATE_TTL_MS = 10 * 60 * 1000;
export const DESKTOP_LOGIN_BASE_URL = 'https://beta.gatewayz.ai/login';

const STATE_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

interface StoredState {
  state: string;
  createdAt: number;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** True if `value` has the shape of a state this module generates. */
export function isWellFormedDesktopAuthState(value: unknown): value is string {
  return typeof value === 'string' && STATE_PATTERN.test(value);
}

/** Generates a new state, stores it for the callback check, and returns it. */
export function createDesktopAuthState(now: number = Date.now()): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const state = toBase64Url(bytes);
  const stored: StoredState = { state, createdAt: now };
  localStorage.setItem(DESKTOP_AUTH_STATE_STORAGE_KEY, JSON.stringify(stored));
  return state;
}

/** Login URL the desktop app opens in the system browser. */
export function buildDesktopLoginUrl(state: string): string {
  const params = new URLSearchParams({ desktop: 'true', state });
  return `${DESKTOP_LOGIN_BASE_URL}?${params.toString()}`;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function readStored(): StoredState | null {
  try {
    const raw = localStorage.getItem(DESKTOP_AUTH_STATE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    if (!isWellFormedDesktopAuthState(parsed.state) || typeof parsed.createdAt !== 'number') {
      return null;
    }
    return { state: parsed.state, createdAt: parsed.createdAt };
  } catch {
    return null;
  }
}

/**
 * Checks a callback's `state` against the pending one.
 *
 * Returns true (and clears the pending state, so it works once) only when
 * they match and the pending state has not expired. A wrong or missing state
 * leaves the pending one in place, so a stray callback cannot cancel a login
 * the user actually started. An expired state is cleared.
 */
export function consumeDesktopAuthState(received: string | null | undefined, now: number = Date.now()): boolean {
  const stored = readStored();
  if (!stored) return false;

  if (now - stored.createdAt > DESKTOP_AUTH_STATE_TTL_MS || now < stored.createdAt) {
    localStorage.removeItem(DESKTOP_AUTH_STATE_STORAGE_KEY);
    return false;
  }

  if (!isWellFormedDesktopAuthState(received) || !timingSafeEqual(received, stored.state)) {
    return false;
  }

  localStorage.removeItem(DESKTOP_AUTH_STATE_STORAGE_KEY);
  return true;
}
