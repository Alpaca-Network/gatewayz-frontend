import React from 'react';
import { render, screen } from '@testing-library/react';

const mockUsePathname = jest.fn(() => '/');

// Tag each dynamic component with what it loads and whether it is server-rendered
jest.mock('next/dynamic', () => ({
  __esModule: true,
  default: (loader: () => unknown, options?: { ssr?: boolean }) => {
    const source = String(loader);
    const kind = source.includes('desktop-auth-provider') ? 'desktop' : 'web';
    const ssr = options?.ssr !== false;
    const Tagged = ({ children }: { children?: React.ReactNode }) => (
      <div data-testid={`${kind}-${ssr ? 'ssr' : 'client-only'}`}>{children}</div>
    );
    return Tagged;
  },
}));

jest.mock('next/navigation', () => ({
  usePathname: () => mockUsePathname(),
}));

jest.mock('@/lib/browser-detection', () => ({
  isTauriDesktop: () => false,
}));

jest.mock('@/lib/safe-storage', () => ({
  canUseLocalStorage: () => true,
  waitForLocalStorageAccess: () => Promise.resolve(true),
}));

const VALID_APP_ID = 'c'.repeat(25);

// The env and pathname are read at render time, so one import is enough
import { PrivyProviderWrapper } from '../privy-provider';

function loadWrapper() {
  return PrivyProviderWrapper;
}

describe('PrivyProviderWrapper server rendering choice', () => {
  const originalAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
  const originalStaticExport = process.env.NEXT_STATIC_EXPORT;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_PRIVY_APP_ID = VALID_APP_ID;
    delete process.env.NEXT_STATIC_EXPORT;
  });

  afterAll(() => {
    process.env.NEXT_PUBLIC_PRIVY_APP_ID = originalAppId;
    if (originalStaticExport === undefined) delete process.env.NEXT_STATIC_EXPORT;
    else process.env.NEXT_STATIC_EXPORT = originalStaticExport;
  });

  it.each(['/docs', '/docs/errors', '/start/api'])('server-renders the provider on %s', (pathname) => {
    mockUsePathname.mockReturnValue(pathname);
    const Wrapper = loadWrapper();
    render(<Wrapper><div data-testid="child" /></Wrapper>);
    expect(screen.getByTestId('web-ssr')).toContainElement(screen.getByTestId('child'));
    expect(screen.queryByTestId('web-client-only')).toBeNull();
  });

  it.each(['/', '/chat', '/settings/keys', '/login'])('keeps the client-only provider on %s', (pathname) => {
    mockUsePathname.mockReturnValue(pathname);
    const Wrapper = loadWrapper();
    render(<Wrapper><div data-testid="child" /></Wrapper>);
    expect(screen.getByTestId('web-client-only')).toBeInTheDocument();
    expect(screen.queryByTestId('web-ssr')).toBeNull();
  });

  it('keeps the first choice on client-side navigation (no remount)', () => {
    mockUsePathname.mockReturnValue('/docs');
    const Wrapper = loadWrapper();
    const { rerender } = render(<Wrapper><div data-testid="child" /></Wrapper>);
    mockUsePathname.mockReturnValue('/chat');
    rerender(<Wrapper><div data-testid="child" /></Wrapper>);
    expect(screen.getByTestId('web-ssr')).toBeInTheDocument();
    expect(screen.queryByTestId('web-client-only')).toBeNull();
  });

  it('stays client-only without a well-formed Privy app ID', () => {
    process.env.NEXT_PUBLIC_PRIVY_APP_ID = 'not-a-real-id';
    mockUsePathname.mockReturnValue('/docs');
    const Wrapper = loadWrapper();
    render(<Wrapper><div /></Wrapper>);
    expect(screen.getByTestId('web-client-only')).toBeInTheDocument();
  });

  it('stays client-only in the desktop static export', () => {
    process.env.NEXT_STATIC_EXPORT = 'true';
    mockUsePathname.mockReturnValue('/docs');
    const Wrapper = loadWrapper();
    render(<Wrapper><div /></Wrapper>);
    expect(screen.getByTestId('web-client-only')).toBeInTheDocument();
  });
});
