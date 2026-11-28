/**
 * Public routes whose content must be in the server-rendered HTML, so plain
 * HTTP clients (AI agents, curl, crawlers without JavaScript) can read them.
 *
 * On these routes the root providers render on the server too. Everything else
 * (chat, settings, checkout, ...) stays client-rendered as before.
 *
 * Keep this list to static, public content: a page listed here is rendered on
 * the server without any user session.
 */
const SERVER_RENDERED_PREFIXES = ['/docs', '/start'] as const;

export function isServerRenderedPublicRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return SERVER_RENDERED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}
