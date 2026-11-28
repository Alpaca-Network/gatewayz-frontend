import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/seo';
import { ProviderPortalClient } from '@/components/gpu/provider/ProviderPortalClient';

export const metadata: Metadata = pageMetadata({
  title: 'GPU Provider Portal | Gatewayz',
  description:
    'Register GPU nodes, monitor status, and track WAYZ earnings as a Gatewayz community compute provider.',
  path: '/gpu/provider',
});

export default function GpuProviderPage() {
  return <ProviderPortalClient />;
}
