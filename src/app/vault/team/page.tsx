// /vault/team: Team and limits (key-screens design, screen 5).
import type { Metadata } from 'next';
import { Team } from '@/components/vault/Team';
import * as copy from '@/components/vault/copy';
import { privatePageMetadata } from '@/lib/seo';

// Its own name in the browser tab, and in what is read out when the page opens.
export const metadata: Metadata = privatePageMetadata(copy.pageTitle(copy.TEAM_TITLE));

export default function VaultTeamPage() {
  return <Team />;
}
