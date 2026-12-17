import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { FreeModelsBanner } from '../free-models-banner';
import * as api from '@/lib/api';
import * as tierUtils from '@/lib/tier-utils';
import * as useMobileHook from '@/hooks/use-mobile';

// Mock the getUserData function
jest.mock('@/lib/api', () => ({
  USER_DATA_UPDATED_EVENT: 'gatewayz-user-updated',
  getUserData: jest.fn(),
}));

// Mock the tier-utils functions
jest.mock('@/lib/tier-utils', () => ({
  getUserTier: jest.fn(),
}));

// Mock the useIsMobile hook
jest.mock('@/hooks/use-mobile', () => ({
  useIsMobile: jest.fn(),
}));

// Mock next/link
jest.mock('next/link', () => {
  return ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  );
});

// Mock the Button component
jest.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: { children: React.ReactNode }) => (
    <button {...props}>{children}</button>
  ),
}));

// Mock lucide-react icons
jest.mock('lucide-react', () => ({
  AlertCircle: () => <span data-testid="alert-circle-icon" />,
  Sparkles: () => <span data-testid="sparkles-icon" />,
  X: () => <span data-testid="x-icon" />,
}));

const mockGetUserData = api.getUserData as jest.MockedFunction<typeof api.getUserData>;
const mockGetUserTier = tierUtils.getUserTier as jest.MockedFunction<typeof tierUtils.getUserTier>;
const mockUseIsMobile = useMobileHook.useIsMobile as jest.MockedFunction<typeof useMobileHook.useIsMobile>;

// Mock localStorage
const mockLocalStorage: Record<string, string> = {};
beforeAll(() => {
  Object.defineProperty(window, 'localStorage', {
    value: {
      getItem: jest.fn((key: string) => mockLocalStorage[key] || null),
      setItem: jest.fn((key: string, value: string) => {
        mockLocalStorage[key] = value;
      }),
      removeItem: jest.fn((key: string) => {
        delete mockLocalStorage[key];
      }),
      clear: jest.fn(() => {
        Object.keys(mockLocalStorage).forEach(key => delete mockLocalStorage[key]);
      }),
    },
    writable: true,
  });
});

beforeEach(() => {
  jest.clearAllMocks();
  Object.keys(mockLocalStorage).forEach(key => delete mockLocalStorage[key]);
  // Default to desktop view
  mockUseIsMobile.mockReturnValue(false);
});

describe('FreeModelsBanner', () => {
  describe('Pro/Max user handling', () => {
    it('should NOT show banner for Pro users even with low credits', () => {
      const proUserData = {
        credits: 3, // $3
        tier: 'pro',
        subscription_status: 'active' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(proUserData as api.UserData);
      mockGetUserTier.mockReturnValue('pro');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered for Pro users
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });

    it('should NOT show banner for Pro users with 0 credits', () => {
      const proUserData = {
        credits: 0,
        tier: 'pro',
        subscription_status: 'active' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(proUserData as api.UserData);
      mockGetUserTier.mockReturnValue('pro');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered for Pro users
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });

    it('should NOT show banner for Max users even with low credits', () => {
      const maxUserData = {
        credits: 2, // $2
        tier: 'max',
        subscription_status: 'active' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(maxUserData as api.UserData);
      mockGetUserTier.mockReturnValue('max');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered for Max users
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });

    it('should NOT show banner for Max users with 0 credits', () => {
      const maxUserData = {
        credits: 0,
        tier: 'max',
        subscription_status: 'active' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(maxUserData as api.UserData);
      mockGetUserTier.mockReturnValue('max');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered for Max users
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });

    it('should NOT show banner for Pro users with case-insensitive tier check', () => {
      const proUserData = {
        credits: 1, // $1
        tier: 'Pro', // Uppercase
        subscription_status: 'active' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(proUserData as api.UserData);
      mockGetUserTier.mockReturnValue('pro'); // getUserTier normalizes to lowercase

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered for Pro users
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });
  });

  describe('Basic/Trial user handling', () => {
    it('should show banner for basic users with low credits ($5 or fewer)', () => {
      const basicUserData = {
        credits: 3, // $3
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Banner should be rendered for basic users with low credits (displays as $3.00)
      expect(screen.getByText(/Low Balance \(\$3\.00 remaining\)/)).toBeInTheDocument();
    });

    it('should show banner for basic users with 0 credits', () => {
      const basicUserData = {
        credits: 0,
        tier: 'basic',
        subscription_status: 'expired' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Banner should show "No credits on your account" for 0 credits
      expect(screen.getByText(/No credits on your account/)).toBeInTheDocument();
    });

    it('should show banner for basic users with exactly $5', () => {
      const basicUserData = {
        credits: 5, // $5
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Banner should be rendered for exactly $5 (threshold is <= $5)
      expect(screen.getByText(/Low Balance \(\$5\.00 remaining\)/)).toBeInTheDocument();
    });

    it('should NOT show banner for basic users with more than $5', () => {
      const basicUserData = {
        credits: 6, // $6
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered when credits > $5
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
    });
  });

  describe('Edge cases', () => {
    it('should NOT show banner when userData is null', () => {
      mockGetUserData.mockReturnValue(null);

      render(<FreeModelsBanner />);

      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });

    it('should NOT show banner when banner was dismissed within 24 hours', () => {
      const basicUserData = {
        credits: 3, // $3
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      // Set dismissal timestamp to 12 hours ago (within 24 hours)
      const twelveHoursAgo = Date.now() - (12 * 60 * 60 * 1000);
      mockLocalStorage['gatewayz_free_models_banner_dismissed'] = twelveHoursAgo.toString();

      render(<FreeModelsBanner />);

      // Banner should NOT be shown because it was dismissed less than 24 hours ago
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
    });

    it('should show banner when banner was dismissed more than 24 hours ago', () => {
      const basicUserData = {
        credits: 3, // $3
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      // Set dismissal timestamp to 25 hours ago (outside 24 hour window)
      const twentyFiveHoursAgo = Date.now() - (25 * 60 * 60 * 1000);
      mockLocalStorage['gatewayz_free_models_banner_dismissed'] = twentyFiveHoursAgo.toString();

      render(<FreeModelsBanner />);

      // Banner should be shown because dismissal was more than 24 hours ago (displays as $3.00)
      expect(screen.getByText(/Low Balance \(\$3\.00 remaining\)/)).toBeInTheDocument();
    });

    it('should handle decimal credit values correctly', () => {
      const basicUserData = {
        credits: 3.7, // $3.70
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Credits should display as $3.70
      expect(screen.getByText(/Low Balance \(\$3\.70 remaining\)/)).toBeInTheDocument();
    });
  });

  describe('getUserTier integration', () => {
    it('should use getUserTier to determine tier accurately', () => {
      const userData = {
        credits: 2, // $2
        tier: 'basic', // Tier says basic
        subscription_status: 'active' as const, // But has active subscription
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(userData as api.UserData);
      // getUserTier correctly returns 'pro' because of active subscription
      mockGetUserTier.mockReturnValue('pro');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered because getUserTier correctly identifies as pro
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();

      // Verify getUserTier was called with the correct userData
      expect(mockGetUserTier).toHaveBeenCalledWith(userData);
    });

    it('should handle tier inference from tier_display_name', () => {
      const userData = {
        credits: 1, // $1
        tier: 'basic',
        tier_display_name: 'Pro',
        subscription_status: 'active' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(userData as api.UserData);
      // getUserTier infers 'pro' from tier_display_name
      mockGetUserTier.mockReturnValue('pro');

      render(<FreeModelsBanner />);

      // Banner should NOT be rendered for inferred pro users
      expect(screen.queryByText(/Low Balance/)).not.toBeInTheDocument();
    });
  });

  describe('Mobile view', () => {
    beforeEach(() => {
      mockUseIsMobile.mockReturnValue(true);
    });

    it('should show compact banner on mobile with low credits', () => {
      const basicUserData = {
        credits: 4.7, // $4.70
        tier: 'basic',
        subscription_status: 'trial' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Mobile banner should show compact format
      expect(screen.getByText(/\$4\.70 left/)).toBeInTheDocument();
      expect(screen.getByText(/FREE models available/)).toBeInTheDocument();
      // Should have compact "Add" button text
      expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    });

    it('should show "Credits used" on mobile when credits are 0', () => {
      const basicUserData = {
        credits: 0,
        tier: 'basic',
        subscription_status: 'expired' as const,
        user_id: '123',
      };

      mockGetUserData.mockReturnValue(basicUserData as api.UserData);
      mockGetUserTier.mockReturnValue('basic');

      render(<FreeModelsBanner />);

      // Mobile banner should show "Credits used" for 0 credits
      expect(screen.getByText(/Credits used/)).toBeInTheDocument();
      expect(screen.getByText(/FREE models available/)).toBeInTheDocument();
    });
  });

  describe('balance updates after page load', () => {
    it('hides "No credits" once a top-up is saved, without a reload', () => {
      mockGetUserTier.mockReturnValue('basic');
      mockGetUserData.mockReturnValue({ user_id: '1', credits: 0, total_credits: 0 } as unknown as api.UserData);
      render(<FreeModelsBanner />);
      expect(screen.getByText(/No credits on your account/)).toBeInTheDocument();

      mockGetUserData.mockReturnValue({ user_id: '1', credits: 10, total_credits: 10 } as unknown as api.UserData);
      act(() => { window.dispatchEvent(new Event('gatewayz-user-updated')); });

      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });

    it('uses total_credits over the legacy credits field', () => {
      mockGetUserTier.mockReturnValue('basic');
      mockGetUserData.mockReturnValue({ user_id: '1', credits: 0, total_credits: 12 } as unknown as api.UserData);
      render(<FreeModelsBanner />);
      expect(screen.queryByText(/No credits on your account/)).not.toBeInTheDocument();
    });
  });
});
