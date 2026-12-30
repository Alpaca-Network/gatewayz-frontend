// /vault/lending: Lending (key-screens design, screen 4).
import type { Metadata } from 'next';
import { Lending } from '@/components/vault/Lending';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.LENDING_TITLE));

export default function VaultLendingPage() {
  return <Lending />;
}
