import './globals.css';
import 'katex/dist/katex.min.css';
import Script from 'next/script';
import { Suspense } from 'react';
import { Toaster } from "@/components/ui/toaster";
import { AppHeader } from '@/components/layout/app-header';
import { AppFooter } from '@/components/layout/app-footer';
import { ThemeProvider } from '@/components/theme-provider';
import { PrivyProviderWrapper } from '@/components/providers/privy-provider';
import { OnboardingBanner } from '@/components/onboarding/onboarding-banner';
import { WelcomeDialog } from '@/components/dialogs/welcome-dialog';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Inter } from 'next/font/google';
import { GoogleAnalytics } from '@/components/analytics/google-analytics';
import { TwitterPixel } from '@/components/analytics/twitter-pixel';
import { SessionInitializer } from '@/components/SessionInitializer';
import { PreviewHostnameRestorer } from '@/components/auth/preview-hostname-restorer';
import { GTMLoader } from '@/components/analytics/gtm-loader';
import { ErrorSuppressor } from '@/components/error-suppressor';
import { AnalyticsProvidersWrapper } from '@/components/providers/analytics-providers-wrapper';
import { SafeStorageShim } from '@/components/safe-storage-shim';
import { EarlyErrorSuppressor } from '@/components/early-error-suppressor';
import { OrganizationSchema } from './organization-schema';
import { FloatingNewChatButton } from '@/components/chat-v2/FloatingNewChatButton';
import { DesktopProvider, WebOnly } from '@/components/providers/desktop-provider';

// Re-export metadata and viewport from dedicated file for cleaner organization
export { metadata, viewport } from './metadata';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  preload: true,
  fallback: ['system-ui', 'arial'],
  adjustFontFallback: true,
});

import { ReactQueryProvider } from "@/lib/providers/query-provider";

// ... (other imports)

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="scroll-smooth">
      <head>
        <OrganizationSchema />
        {/* Early error suppressor must run before wallet extensions inject ethereum */}
        <EarlyErrorSuppressor />
        {/* Rybbit Analytics */}
        <Script
          src="https://app.rybbit.io/api/script.js"
          data-site-id="c9d633bbdaac"
          strategy="afterInteractive"
        />
      </head>
        <body className={`${inter.className} antialiased bg-background min-h-screen flex flex-col`} suppressHydrationWarning>
          <SafeStorageShim />
        <ErrorSuppressor />
        {/* ... (script) */}
        {/* Analytics components wrapped in WebOnly to prevent CSP issues on desktop */}
        <WebOnly>
          <GoogleAnalytics />
          <TwitterPixel />
        </WebOnly>
        <ThemeProvider
          defaultTheme="system"
          storageKey="ui-theme"
        >
          <ReactQueryProvider>
            {/* Preview hostname restoration - handles Vercel preview OAuth redirects */}
            <PreviewHostnameRestorer />
            <PrivyProviderWrapper>
              <AnalyticsProvidersWrapper>
                <DesktopProvider>
                {/* Session transfer from main domain - handles automatic authentication */}
                <SessionInitializer />
                {/* GTM wrapped in WebOnly to prevent CSP issues on desktop */}
                <WebOnly>
                  <GTMLoader />
                </WebOnly>
                {/* Own Suspense boundary: on server-rendered routes the header is
                    rendered signed-out on the server, so for a signed-in visitor a
                    hydration mismatch re-renders only the header, not the page. */}
                <Suspense fallback={null}>
                  <AppHeader />
                </Suspense>
                <OnboardingBanner />
                <div data-header-spacer aria-hidden="true" className="flex-shrink-0 h-[65px] has-onboarding-banner:h-[115px]" style={{ transition: 'height 0.3s ease' }} />
                <main className="flex-1 flex flex-col w-full overflow-x-hidden">
                  {children}
                </main>
                {/* Keak-script disabled for performance optimization - unclear purpose and no documentation */}
                {/* Enable if needed for analytics: re-enable this script and its source */}
                {/* <Script
                  id="keak-script"
                  src="https://zzontar2hsjaawcn.public.blob.vercel-storage.com/scripts/domain-542-httpsgatewayz.ai.js"
                  data-domain="542"
                  strategy="afterInteractive"
                /> */}
                <Toaster />
                <AppFooter />
                <WelcomeDialog />
                <FloatingNewChatButton />
                <Analytics />
                <SpeedInsights />
                </DesktopProvider>
              </AnalyticsProvidersWrapper>
            </PrivyProviderWrapper>
          </ReactQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
