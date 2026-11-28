import { isServerRenderedPublicRoute } from '../server-rendered-routes';

describe('isServerRenderedPublicRoute', () => {
  it.each(['/docs', '/docs/', '/docs/errors', '/docs/quickstart', '/start', '/start/api', '/start/chat'])(
    'is true for public docs route %s',
    (pathname) => {
      expect(isServerRenderedPublicRoute(pathname)).toBe(true);
    }
  );

  it.each(['/', '/chat', '/settings', '/settings/keys', '/login', '/checkout', '/docsearch', '/starter', '/models'])(
    'is false for %s',
    (pathname) => {
      expect(isServerRenderedPublicRoute(pathname)).toBe(false);
    }
  );

  it('is false without a pathname', () => {
    expect(isServerRenderedPublicRoute(null)).toBe(false);
    expect(isServerRenderedPublicRoute(undefined)).toBe(false);
    expect(isServerRenderedPublicRoute('')).toBe(false);
  });
});
