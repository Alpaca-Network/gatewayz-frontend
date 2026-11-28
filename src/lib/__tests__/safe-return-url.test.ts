import { safeReturnUrl } from '../safe-return-url';

describe('safeReturnUrl', () => {
  it.each([
    '/',
    '/chat',
    '/chat?model=openai%2Fgpt-4o',
    '/models/openai/gpt-4o#pricing',
    '/settings/keys?tab=api&ref=abc',
    '/chat?q=50%25',
    '/chat?q=100%',
    '/models?q=caf%C3%A9',
    '/chat?model=openai%252Fgpt-4o',
  ])('allows same-origin relative path %s', (value) => {
    expect(safeReturnUrl(value)).toBe(value);
  });

  it.each([
    ['protocol-relative', '//evil.com'],
    ['protocol-relative with path', '//evil.com/chat'],
    ['backslash host', '/\\evil.com'],
    ['backslash anywhere', '/chat\\..\\'],
    ['absolute https', 'https://evil.com'],
    ['absolute http', 'http://evil.com/chat'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['data scheme', 'data:text/html,<script>alert(1)</script>'],
    ['relative without slash', 'chat'],
    ['tab smuggling', '/\t/evil.com'],
    ['newline smuggling', '/\n/evil.com'],
    ['null byte', '/chat\u0000'],
    ['DEL char', '/chat\u007F'],
    ['space', '/ /evil.com'],
    ['empty', ''],
    ['encoded protocol-relative', '/%2F%2Fevil.com'],
    ['encoded protocol-relative (lowercase)', '/%2f%2fevil.com'],
    ['encoded second slash', '/%2Fevil.com'],
    ['double-encoded protocol-relative', '/%252F%252Fevil.com'],
    ['triple-encoded protocol-relative', '/%25252F%25252Fevil.com'],
    ['encoded backslash', '/%5Cevil.com'],
    ['encoded backslash (lowercase)', '/%5cevil.com'],
    ['double-encoded backslash', '/%255Cevil.com'],
    ['encoded tab smuggling', '/%09/evil.com'],
    ['encoded newline smuggling', '/%0A/evil.com'],
    ['encoded null byte', '/chat%00'],
    ['encoded space', '/%20/evil.com'],
    ['encoded backslash with malformed tail', '/%5Cevil.com%'],
    ['encoded leading slash scheme', '%2F%2Fevil.com'],
    ['encoded scheme', 'https%3A%2F%2Fevil.com'],
    ['encoded javascript scheme', 'javascript%3Aalert(1)'],
  ])('rejects %s', (_label, value) => {
    expect(safeReturnUrl(value)).toBe('/');
  });

  it('rejects non-string values', () => {
    expect(safeReturnUrl(null)).toBe('/');
    expect(safeReturnUrl(undefined)).toBe('/');
    expect(safeReturnUrl(42)).toBe('/');
    expect(safeReturnUrl(['/chat'])).toBe('/');
  });

  it('rejects overly long values', () => {
    expect(safeReturnUrl('/' + 'a'.repeat(3000))).toBe('/');
  });

  it('uses the provided fallback', () => {
    expect(safeReturnUrl('//evil.com', '/chat')).toBe('/chat');
    expect(safeReturnUrl(null, '/chat')).toBe('/chat');
  });
});
