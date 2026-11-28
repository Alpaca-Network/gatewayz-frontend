/**
 * Navigates the browser to a `gatewayz://` deep link. Kept in its own module
 * so tests can observe the hand-off without a real navigation.
 */
export function openDeepLink(url: string): void {
  window.location.href = url;
}
