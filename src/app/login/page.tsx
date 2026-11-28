"use client";

import { useEffect, Suspense, useRef, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { usePrivy } from '@privy-io/react-auth';
import { safeReturnUrl } from '@/lib/safe-return-url';
import { syncPrivyToGatewayz } from '@/integrations/privy/auth-sync';
import { getUserMessage } from '@/lib/errors';
import { useActiveWallet } from '@/lib/hooks/use-active-wallet';
import { isTauriDesktop } from '@/lib/browser-detection';
import { isWellFormedDesktopAuthState } from '@/lib/desktop/auth-state';
import { openDeepLink } from '@/lib/desktop/open-deep-link';
import { Button } from '@/components/ui/button';
import { Wallet } from 'lucide-react';

/**
 * Build a redirect URL with optional ref code, handling edge cases
 * for malformed URLs that end with '?' or '&'
 */
function buildRedirectUrl(baseUrl: string, refCode: string | null): string {
  if (!refCode) {
    return baseUrl;
  }

  // Clean up any trailing ? or & from the base URL
  const cleanedUrl = baseUrl.replace(/[?&]+$/, '');

  // Determine the appropriate separator
  const separator = cleanedUrl.includes('?') ? '&' : '?';

  return `${cleanedUrl}${separator}ref=${encodeURIComponent(refCode)}`;
}

/**
 * Build desktop deep link callback URL with auth data
 */
function buildDesktopCallbackUrl(
  apiKey: string,
  userId: number,
  email: string | null,
  privyUserId: string,
  state: string | null
): string {
  const params = new URLSearchParams({
    token: apiKey,
    user_id: String(userId),
    privy_user_id: privyUserId,
    ...(email && { email }),
    // One-time value from the desktop app; it rejects callbacks whose state
    // does not match the login it started (src/lib/desktop/auth-state.ts).
    ...(state && { state }),
  });
  return `gatewayz://auth/callback?${params.toString()}`;
}

/**
 * Deep link redirect timeout in milliseconds.
 * If the deep link doesn't trigger app navigation within this time,
 * we show an error to the user.
 */
const DEEP_LINK_TIMEOUT_MS = 5000;

function LoginContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { login, authenticated, ready, user, getAccessToken } = usePrivy();
  // useActiveWallet().connect() opens Privy's wallet-only login flow when unauthenticated —
  // see src/lib/hooks/use-active-wallet.ts. Hidden on Tauri desktop below (Privy never mounts
  // there, per showWalletButton).
  const { connect: connectWallet } = useActiveWallet();
  const hasAutoTriggeredLogin = useRef(false);
  const hasHandledDesktopAuth = useRef(false);
  const [isProcessingDesktopAuth, setIsProcessingDesktopAuth] = useState(false);
  const [desktopAuthError, setDesktopAuthError] = useState<string | null>(null);
  // Deep link holding the API key, built after sync but only opened after
  // the user clicks "Continue to desktop app". Any site can open
  // /login?desktop=true, so the key is never handed to the gatewayz://
  // handler without an explicit click.
  const [desktopCallbackUrl, setDesktopCallbackUrl] = useState<string | null>(null);
  const [isRedirectingToDesktop, setIsRedirectingToDesktop] = useState(false);
  // Computed in an effect (not at module scope) so the server-rendered and first client
  // render both show `false`, avoiding a hydration mismatch.
  const [showWalletButton, setShowWalletButton] = useState(false);

  // Get the return URL from query params (defaults to /chat)
  // Validated to a same-origin relative path to prevent open redirects
  const returnUrl = safeReturnUrl(searchParams?.get('returnUrl'), '/chat');
  const refCode = searchParams?.get('ref');
  // Check if this is a desktop app login request
  const isDesktopLogin = searchParams?.get('desktop') === 'true';
  // One-time state from the desktop app. Builds that predate the state check
  // send none; a value that is present but malformed is refused.
  const desktopStateParam = searchParams?.get('state') ?? null;
  const desktopState = isWellFormedDesktopAuthState(desktopStateParam) ? desktopStateParam : null;
  const hasInvalidDesktopState = isDesktopLogin && desktopStateParam !== null && desktopState === null;

  useEffect(() => {
    // Handle authenticated users
    if (ready && authenticated && user) {
      // For desktop logins, sync with backend and redirect via deep link
      if (isDesktopLogin && !hasHandledDesktopAuth.current) {
        hasHandledDesktopAuth.current = true;

        if (hasInvalidDesktopState) {
          setDesktopAuthError('This sign-in link is invalid. Start sign-in again from the desktop app.');
          return;
        }

        setIsProcessingDesktopAuth(true);

        (async () => {
          try {
            console.log('[Login] Desktop auth: syncing with backend...');

            // Sync with Gatewayz backend to get API key. syncPrivyToGatewayz calls
            // getAccessToken() itself (with retries) — the backend requires a verified
            // Privy token on every /auth call now (W0).
            const { authResponse } = await syncPrivyToGatewayz(user, getAccessToken, null);

            if (!authResponse.api_key) {
              throw new Error('No API key received from backend');
            }

            // Get user email from linked accounts
            const emailAccount = user.linkedAccounts?.find(
              (account: any) => account.type === 'email'
            );
            const email = emailAccount ? (emailAccount as any).email : null;

            // Build the deep link callback URL
            const callbackUrl = buildDesktopCallbackUrl(
              authResponse.api_key,
              authResponse.user_id,
              email,
              user.id,
              desktopState
            );

            // Wait for the user to confirm before opening the deep link.
            setDesktopCallbackUrl(callbackUrl);
            setIsProcessingDesktopAuth(false);
          } catch (error) {
            console.error('[Login] Desktop auth error:', error);
            setDesktopAuthError(getUserMessage(error));
            setIsProcessingDesktopAuth(false);
          }
        })();
        return;
      }

      // For web logins, redirect to the return URL
      if (!isDesktopLogin) {
        const redirectUrl = buildRedirectUrl(returnUrl, refCode);
        router.push(redirectUrl);
      }
    }
  }, [ready, authenticated, user, router, returnUrl, refCode, isDesktopLogin, getAccessToken, desktopState, hasInvalidDesktopState]);

  useEffect(() => {
    // Auto-trigger Privy login modal for unauthenticated users
    // Only trigger once to avoid repeated modal opens
    if (ready && !authenticated && !hasAutoTriggeredLogin.current) {
      hasAutoTriggeredLogin.current = true;
      login();
    }
  }, [ready, authenticated, login]);

  useEffect(() => {
    setShowWalletButton(!isTauriDesktop());
  }, []);

  const openDesktopApp = () => {
    if (!desktopCallbackUrl) return;
    console.log('[Login] Desktop auth: redirecting to deep link...');
    setIsRedirectingToDesktop(true);

    // Show an error if the deep link doesn't work (protocol handler not
    // registered or the app isn't installed).
    const timeoutId = setTimeout(() => {
      console.error('[Login] Desktop auth: deep link redirect timed out');
      setDesktopAuthError(
        'Could not connect to desktop app. Please ensure GatewayZ is installed and running.'
      );
      setIsRedirectingToDesktop(false);
    }, DEEP_LINK_TIMEOUT_MS);
    (window as any).__desktopAuthTimeoutId = timeoutId;
    window.addEventListener('beforeunload', () => clearTimeout(timeoutId));

    const url = desktopCallbackUrl;
    // Drop the key from component state once it has been handed off.
    setDesktopCallbackUrl(null);
    openDeepLink(url);
  };

  if (!ready) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (desktopAuthError) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center max-w-md px-4">
          <p className="text-destructive font-medium mb-2">Authentication Failed</p>
          <p className="text-muted-foreground text-sm mb-4">{desktopAuthError}</p>
          <button
            onClick={() => {
              setDesktopAuthError(null);
              setDesktopCallbackUrl(null);
              setIsRedirectingToDesktop(false);
              hasHandledDesktopAuth.current = false;
              hasAutoTriggeredLogin.current = false;
            }}
            className="text-primary underline text-sm"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (desktopCallbackUrl && !isRedirectingToDesktop) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center max-w-md px-4 space-y-4">
          <p className="font-medium">Sign in to the GatewayZ desktop app?</p>
          <p className="text-muted-foreground text-sm">
            This signs the GatewayZ desktop app on this computer into your account.
            Only continue if you started sign-in from the desktop app.
          </p>
          <div className="flex justify-center gap-2">
            <Button onClick={openDesktopApp}>Continue to desktop app</Button>
            <Button variant="outline" onClick={() => router.push('/chat')}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isProcessingDesktopAuth || isRedirectingToDesktop) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Connecting to desktop app...</p>
          <p className="text-muted-foreground text-sm mt-2">You can close this window after being redirected.</p>
        </div>
      </div>
    );
  }

  if (authenticated) {
    return (
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Redirecting...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
      <div className="text-center space-y-4">
        <p className="text-muted-foreground">Redirecting to login...</p>
        {showWalletButton && (
          <Button
            variant="outline"
            onClick={() => connectWallet()}
          >
            <Wallet className="h-4 w-4 mr-2" />
            Continue with wallet
          </Button>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex min-h-[calc(100vh-200px)] items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
