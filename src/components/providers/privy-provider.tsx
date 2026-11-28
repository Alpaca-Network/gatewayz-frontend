"use client";

/**
 * Privy Provider Wrapper with Desktop Support
 *
 * This file provides authentication providers for both web (Privy) and desktop (Tauri).
 *
 * IMPORTANT: The Privy SDK performs HTTPS checks during module initialization.
 * To prevent errors on Tauri desktop (which uses tauri.localhost HTTP), we:
 * 1. Detect Tauri synchronously before any render
 * 2. Use dynamic imports so the Privy SDK is only loaded on non-desktop platforms
 * 3. Use a separate file (desktop-auth-provider.tsx) for desktop that never imports Privy
 */

import type { ReactNode } from "react";
import { createContext, useContext, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { isTauriDesktop } from "@/lib/browser-detection";
import { isServerRenderedPublicRoute } from "@/lib/server-rendered-routes";
import { waitForLocalStorageAccess, canUseLocalStorage } from "@/lib/safe-storage";

interface PrivyProviderWrapperProps {
  children: ReactNode;
  className?: string;
}

// Context to track storage readiness - used by useAuth to provide safe fallback
type StorageStatus = "checking" | "ready" | "blocked";
const StorageStatusContext = createContext<StorageStatus>("checking");

export function useStorageStatus() {
  return useContext(StorageStatusContext);
}

interface PrivyProviderWrapperInnerProps extends PrivyProviderWrapperProps {
  storageStatus: StorageStatus;
}

// Dynamic import of the web provider (with Privy) - only loaded on non-desktop
// This ensures the Privy SDK is never loaded on Tauri desktop
const WebPrivyProviderNoSSR = dynamic<PrivyProviderWrapperInnerProps>(
  () => import("./privy-web-provider").then((mod) => mod.PrivyWebProvider),
  { ssr: false }
);

// Same web provider, but server-rendered. Used only when the first page of the
// visit is a public, server-rendered route (docs, quickstarts; see
// isServerRenderedPublicRoute) so their content is in the initial HTML.
// Every other page keeps the client-only provider above, unchanged.
const WebPrivyProviderSSR = dynamic<PrivyProviderWrapperInnerProps>(
  () => import("./privy-web-provider").then((mod) => mod.PrivyWebProvider)
);

// Dynamic import of the desktop provider (no Privy) - only loaded on desktop
const DesktopAuthProviderNoSSR = dynamic<PrivyProviderWrapperInnerProps>(
  () => import("./desktop-auth-provider").then((mod) => mod.DesktopAuthProvider),
  { ssr: false }
);

// Privy rejects any app ID that is not exactly 25 characters.
function hasWellFormedPrivyAppId(): boolean {
  return process.env.NEXT_PUBLIC_PRIVY_APP_ID?.length === 25;
}

function StorageDisabledNotice() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="space-y-2">
        <p className="text-base font-semibold">Browser storage is disabled</p>
        <p className="text-sm text-muted-foreground max-w-xl mx-auto">
          Gatewayz needs access to localStorage to securely cache your encrypted API key. Please enable browser
          storage or use a standard browser window, then refresh this page to continue.
        </p>
      </div>
    </div>
  );
}

export function PrivyProviderWrapper(props: PrivyProviderWrapperProps) {
  // CRITICAL: Detect Tauri synchronously during initial state to prevent race condition.
  // The Privy SDK checks for HTTPS during import/initialization, BEFORE useEffect runs.
  // If we use useState(false) + useEffect to detect Tauri, the first render will
  // use WebPrivyProviderNoSSR which dynamically imports Privy and triggers the HTTPS check error.
  // By detecting Tauri in useState's initializer, we ensure the correct provider
  // is used from the very first render.
  const [isTauri] = useState(() => {
    if (typeof window === "undefined") {
      return false; // SSR - will be re-evaluated on client
    }
    return isTauriDesktop();
  });

  // Decided once, from the first page of the visit, so the provider is never
  // swapped (and the app never remounted) on client-side navigation. The server
  // and the hydrating client see the same pathname, so they make the same choice.
  // Never server-render it in the desktop static export (the Privy SDK must not
  // load on Tauri), nor without a well-formed app ID (Privy throws on render,
  // which would fail the build instead of degrading to client rendering).
  const pathname = usePathname();
  const [serverRendered] = useState(
    () =>
      process.env.NEXT_STATIC_EXPORT !== "true" &&
      hasWellFormedPrivyAppId() &&
      isServerRenderedPublicRoute(pathname)
  );
  const WebProvider = serverRendered ? WebPrivyProviderSSR : WebPrivyProviderNoSSR;

  // Initialize storage status to "checking" consistently on both server and client
  // to prevent hydration mismatch. The actual status is determined in useEffect.
  const [status, setStatus] = useState<StorageStatus>("checking");

  useEffect(() => {
    // On desktop (Tauri), localStorage is always available - set to ready immediately
    if (isTauri) {
      setStatus("ready");
      return;
    }

    // Check localStorage availability after mount (client-side only)
    if (canUseLocalStorage()) {
      setStatus("ready");
      return;
    }

    // If not immediately available, wait and retry
    let active = true;
    waitForLocalStorageAccess({ attempts: 5, baseDelayMs: 200 }).then((available) => {
      if (!active) return;
      setStatus(available ? "ready" : "blocked");
    });

    return () => {
      active = false;
    };
  }, [isTauri]);

  // For Tauri desktop, use the desktop-specific provider that bypasses Privy
  // This avoids the "Embedded wallet is only available over HTTPS" error
  // The DesktopAuthProviderNoSSR dynamically imports from desktop-auth-provider.tsx
  // which has NO Privy imports, ensuring the Privy SDK is never loaded on desktop
  // IMPORTANT: We wrap with StorageStatusContext.Provider so that useStorageStatus()
  // (imported from this file by useAuth) gets the correct value on desktop
  // Desktop always has localStorage available, so we pass "ready" status directly
  if (isTauri) {
    return (
      <StorageStatusContext.Provider value="ready">
        <DesktopAuthProviderNoSSR {...props} storageStatus="ready" />
      </StorageStatusContext.Provider>
    );
  }

  // Always render the provider to ensure the context chain is never broken.
  // This fixes the "Invalid hook call" error that occurred when hooks like usePrivy
  // were called while the provider was conditionally unmounted during "checking" state.
  // The storageStatus prop allows child components to know the current state and
  // render appropriate loading/blocked UI as needed.

  // When storage is blocked, show the notice instead of children
  if (status === "blocked") {
    return (
      <StorageStatusContext.Provider value={status}>
        <WebProvider {...props} storageStatus={status}>
          <StorageDisabledNotice />
        </WebProvider>
      </StorageStatusContext.Provider>
    );
  }

  // For "checking" and "ready" states, always render the provider with children
  // Children can use useStorageStatus() to show loading states if needed
  // IMPORTANT: Wrap with StorageStatusContext.Provider so that useStorageStatus()
  // (exported from this file and imported by useAuth) gets the correct value on web
  return (
    <StorageStatusContext.Provider value={status}>
      <WebProvider {...props} storageStatus={status} />
    </StorageStatusContext.Provider>
  );
}
