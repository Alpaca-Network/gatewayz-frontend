import React from 'react';
import { render, screen } from '@testing-library/react';
import { GetCreditsButton } from '../get-credits-button';
import * as api from '@/lib/api';
import * as tierUtils from '@/lib/tier-utils';

jest.mock('@/lib/api', () => ({
  AUTH_REFRESH_COMPLETE_EVENT: 'gatewayz:refresh-complete',
  getUserData: jest.fn(),
}));
jest.mock('@/lib/tier-utils', () => ({ getUserTier: jest.fn() }));
jest.mock('@/components/analytics/twitter-pixel', () => ({ trackTwitterSignupClick: jest.fn() }));
jest.mock('next/link', () => {
  const MockLink = ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>;
  MockLink.displayName = 'MockLink';
  return MockLink;
});

const mockGetUserData = api.getUserData as jest.MockedFunction<typeof api.getUserData>;
const mockGetUserTier = tierUtils.getUserTier as jest.MockedFunction<typeof tierUtils.getUserTier>;

describe('GetCreditsButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetUserTier.mockReturnValue('basic');
  });

  it('is hidden for a basic user with $9.62 (credits are dollars, not cents)', () => {
    mockGetUserData.mockReturnValue({ user_id: 1, credits: 9.62, total_credits: 9.62 } as unknown as api.UserData);
    const { container } = render(<GetCreditsButton />);
    expect(container).toBeEmptyDOMElement();
  });

  it('is shown for a basic user with no credits', () => {
    mockGetUserData.mockReturnValue({ user_id: 1, credits: 0, total_credits: 0 } as unknown as api.UserData);
    render(<GetCreditsButton />);
    expect(screen.getByRole('link')).toBeInTheDocument();
  });
});
