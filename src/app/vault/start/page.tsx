// /vault/start: Get started with Vault (key-screens design, screen 1).
import type { Metadata } from 'next';
import { GetStarted } from '@/components/vault/GetStarted';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.START_TITLE));

export default function VaultGetStartedPage() {
  return <GetStarted />;
}
