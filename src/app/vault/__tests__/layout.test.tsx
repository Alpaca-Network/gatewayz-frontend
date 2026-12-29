// The layout is the only thing that makes every address under /vault a 404
// in a build without the flag.
import React from 'react';
import { render, screen } from '@testing-library/react';

const mockNotFound = jest.fn(() => {
  throw new Error('NEXT_NOT_FOUND');
});
jest.mock('next/navigation', () => ({ notFound: () => mockNotFound() }));
jest.mock('@/components/vault/shell', () => ({
  VaultShell: ({ children }: { children: React.ReactNode }) => <div data-testid="shell">{children}</div>,
}));
jest.mock('@/lib/seo', () => ({ privatePageMetadata: () => ({}) }));

import VaultLayout from '../layout';

const FLAG = 'NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED';
const original = process.env[FLAG];

afterEach(() => {
  if (original === undefined) delete process.env[FLAG];
  else process.env[FLAG] = original;
  jest.clearAllMocks();
});

describe('the vault layout', () => {
  it.each([undefined, 'false', '1', 'TRUE', ' true'])('is a 404 when the flag is %p', (value) => {
    if (value === undefined) delete process.env[FLAG];
    else process.env[FLAG] = value;
    expect(() => VaultLayout({ children: <p>inside</p> })).toThrow('NEXT_NOT_FOUND');
  });

  it('shows the screens only for exactly "true"', () => {
    process.env[FLAG] = 'true';
    render(VaultLayout({ children: <p>inside</p> }));
    expect(screen.getByTestId('shell')).toHaveTextContent('inside');
    expect(mockNotFound).not.toHaveBeenCalled();
  });
});
