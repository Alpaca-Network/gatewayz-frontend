'use client';

import dynamic from 'next/dynamic';
import { ReactNode, Suspense } from 'react';
import { PostHogProvider } from './posthog-provider';

// Defer heavy analytics to after the initial render.
//
// Nothing that wraps `children` may be `ssr: false`: that would force every page
// to render client-side only, so no page could ever be server-rendered.
// - PostHogProvider renders its children as-is until PostHog has initialized
//   (client-side, in an effect), so it is safe to render on the server.
// - Statsig is only used for automatic capture; nothing reads its React context,
//   so it is rendered next to `children` instead of around them.
const StatsigProviderWrapper = dynamic(() => import('./statsig-provider').then(mod => ({ default: mod.StatsigProviderWrapper })), { ssr: false });
const ReactScanProvider = dynamic(() => import('./react-scan-provider').then(mod => ({ default: mod.ReactScanProvider })), { ssr: false });
const PostHogPageViewComponent = dynamic(() => import('./posthog-provider').then(mod => ({ default: mod.PostHogPageView })), { ssr: false });

export function AnalyticsProvidersWrapper({ children }: { children: ReactNode }) {
  return (
    <>
      <StatsigProviderWrapper>{null}</StatsigProviderWrapper>
      <PostHogProvider>
        <Suspense fallback={null}>
          <PostHogPageViewComponent />
        </Suspense>
        <ReactScanProvider />
        {children}
      </PostHogProvider>
    </>
  );
}
