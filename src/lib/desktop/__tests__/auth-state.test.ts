import {
  DESKTOP_AUTH_STATE_STORAGE_KEY,
  DESKTOP_AUTH_STATE_TTL_MS,
  buildDesktopLoginUrl,
  consumeDesktopAuthState,
  createDesktopAuthState,
  isWellFormedDesktopAuthState,
} from '../auth-state';

describe('desktop auth state', () => {
  beforeEach(() => {
    localStorage.removeItem(DESKTOP_AUTH_STATE_STORAGE_KEY);
  });

  it('generates a well-formed, random, stored state', () => {
    const a = createDesktopAuthState();
    const b = createDesktopAuthState();
    expect(isWellFormedDesktopAuthState(a)).toBe(true);
    expect(a).toHaveLength(43); // 32 bytes, base64url without padding
    expect(a).not.toBe(b);
    expect(JSON.parse(localStorage.getItem(DESKTOP_AUTH_STATE_STORAGE_KEY)!).state).toBe(b);
  });

  it('builds the login URL with desktop=true and the state', () => {
    const url = new URL(buildDesktopLoginUrl('A'.repeat(43)));
    expect(url.origin).toBe('https://beta.gatewayz.ai');
    expect(url.pathname).toBe('/login');
    expect(url.searchParams.get('desktop')).toBe('true');
    expect(url.searchParams.get('state')).toBe('A'.repeat(43));
  });

  it('accepts the matching state once', () => {
    const state = createDesktopAuthState();
    expect(consumeDesktopAuthState(state)).toBe(true);
    expect(consumeDesktopAuthState(state)).toBe(false);
  });

  it('rejects a wrong or missing state and keeps the pending one', () => {
    const state = createDesktopAuthState();
    expect(consumeDesktopAuthState(null)).toBe(false);
    expect(consumeDesktopAuthState('')).toBe(false);
    expect(consumeDesktopAuthState('B'.repeat(43))).toBe(false);
    expect(consumeDesktopAuthState('short')).toBe(false);
    expect(consumeDesktopAuthState(state)).toBe(true);
  });

  it('rejects when nothing is pending', () => {
    expect(consumeDesktopAuthState('A'.repeat(43))).toBe(false);
  });

  it('rejects and clears an expired state', () => {
    const now = 1_000_000;
    const state = createDesktopAuthState(now);
    expect(consumeDesktopAuthState(state, now + DESKTOP_AUTH_STATE_TTL_MS + 1)).toBe(false);
    expect(localStorage.getItem(DESKTOP_AUTH_STATE_STORAGE_KEY)).toBeNull();
  });

  it('ignores corrupt storage', () => {
    localStorage.setItem(DESKTOP_AUTH_STATE_STORAGE_KEY, '{not json');
    expect(consumeDesktopAuthState('A'.repeat(43))).toBe(false);
  });

  it.each(['', 'a b', 'x'.repeat(31), 'x'.repeat(129), 'abc&token=1'.padEnd(40, 'x'), null, 5])(
    'treats %p as malformed',
    (v) => {
      expect(isWellFormedDesktopAuthState(v)).toBe(false);
    }
  );
});
