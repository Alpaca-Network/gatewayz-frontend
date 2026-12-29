"use client";

// The frame around every vault screen, from the key-screens design: a dark
// menu on the left (a scrolling row on a phone), the "example figures"
// banner when the data is made up, and the screen itself.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isDemoData } from '@/lib/vault/use-vault';
import * as copy from './copy';

interface MenuItem {
  href: string;
  label: string;
}

/** The menu, in the design's order. Links outside /vault go to pages the app already has. */
export const MENU: readonly { heading: string | null; items: readonly MenuItem[] }[] = [
  {
    heading: null,
    items: [
      { href: '/', label: copy.MENU_OVERVIEW },
      { href: '/models', label: copy.MENU_MODELS },
      { href: '/settings/keys', label: copy.MENU_KEYS },
      { href: '/settings/credits', label: copy.MENU_USAGE },
    ],
  },
  {
    heading: copy.MENU_EARN,
    items: [
      { href: '/vault', label: copy.MENU_VAULT },
      { href: '/vault/lending', label: copy.MENU_LENDING },
      { href: '/vault/balances', label: copy.MENU_BALANCES },
      { href: '/vault/statements', label: copy.MENU_STATEMENTS },
    ],
  },
  {
    heading: copy.MENU_ORGANIZATION,
    items: [
      { href: '/vault/team', label: copy.MENU_TEAM },
      { href: '/settings/wallets', label: copy.MENU_WALLETS },
    ],
  },
];

/** The vault's own sections other than its home, which must not light up "Vault". */
const OTHER_SECTIONS = ['/vault/lending', '/vault/balances', '/vault/statements', '/vault/team'];

/**
 * Is this menu item the page being shown? "Vault" covers its home, a vault's
 * page, the deposit flow and getting started; the other sections are their own.
 */
export function isCurrent(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  const under = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  if (href === '/vault') return under('/vault') && !OTHER_SECTIONS.some(under);
  if (href === '/') return pathname === '/';
  return under(href);
}

function Menu({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label={copy.MENU_LABEL} className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-6 lg:overflow-visible">
      {MENU.map((group, index) => (
        <div key={group.heading ?? index} className="flex shrink-0 gap-1 lg:flex-col">
          {group.heading && (
            <p className="hidden px-4 pb-1 text-xs font-medium uppercase tracking-widest text-neutral-400 lg:block">
              {group.heading}
            </p>
          )}
          {group.items.map((item) => {
            const current = isCurrent(item.href, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-4 text-sm',
                  current ? 'bg-white font-semibold text-neutral-950' : 'text-neutral-200 hover:bg-white/10 hover:text-white',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

export function VaultShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="flex w-full flex-1 flex-col lg:flex-row">
      <aside className="bg-neutral-950 px-3 py-3 lg:w-64 lg:shrink-0 lg:px-4 lg:py-8">
        <Menu pathname={pathname} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-8 px-4 py-8 sm:px-8 lg:px-12">
        {isDemoData() && (
          <div role="note" className="flex items-start gap-3 rounded-xl border border-foreground/30 bg-muted/40 p-4 text-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              <strong className="font-semibold">{copy.DEMO_TITLE}.</strong> {copy.DEMO_BODY}
            </p>
          </div>
        )}
        <main className="flex flex-col gap-8">{children}</main>
      </div>
    </div>
  );
}
