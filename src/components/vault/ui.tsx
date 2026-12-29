// The look of the vault dashboard, from the key-screens design: white cards
// with a thin border and round corners, small capital labels, heavy figures,
// black for "done" and for emphasis, one red for the single main action.
//
// Every screen builds from these pieces, so a change of look is made here.
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** The one main action on a screen. Used once per screen, as in the design. */
export const ACCENT_BUTTON =
  'inline-flex min-h-11 items-center justify-center rounded-lg bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50';

/** Any other action. */
export const PLAIN_BUTTON =
  'inline-flex min-h-11 items-center justify-center rounded-lg border border-foreground bg-background px-5 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground disabled:cursor-not-allowed disabled:opacity-50';

export const TEXT_LINK = 'font-semibold underline underline-offset-4 hover:no-underline';

/** The small capital label above a figure or a field. */
export const LABEL = 'text-xs font-semibold uppercase tracking-wider text-muted-foreground';

export function PageHeader({ title, intro, actions }: { title: string; intro: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className="max-w-3xl text-base text-muted-foreground">{intro}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

export function Panel({
  children,
  className,
  tone = 'plain',
}: {
  children: ReactNode;
  className?: string;
  /** `dark`: white on black, for the one block that explains what happens next. */
  tone?: 'plain' | 'dark';
}) {
  return (
    <div
      className={cn(
        'rounded-2xl border p-6',
        tone === 'dark' ? 'border-neutral-950 bg-neutral-950 text-white' : 'bg-card text-card-foreground',
        className,
      )}
    >
      {children}
    </div>
  );
}

/** One figure with its label above and what it depends on below. */
export function Tile({
  label,
  value,
  note,
  tone = 'plain',
}: {
  label: string;
  value: ReactNode;
  note: ReactNode;
  tone?: 'plain' | 'dark';
}) {
  const dark = tone === 'dark';
  return (
    <Panel tone={tone} className="flex flex-col gap-1">
      <dt className={cn(LABEL, dark && 'text-neutral-300')}>{label}</dt>
      <dd className="text-3xl font-extrabold tabular-nums tracking-tight">{value}</dd>
      <dd className={cn('text-sm', dark ? 'text-neutral-300' : 'text-muted-foreground')}>{note}</dd>
    </Panel>
  );
}

/** A short status word in a rounded shape. Never the only way a state is told: the word says it. */
export function Pill({ children, tone = 'solid' }: { children: ReactNode; tone?: 'solid' | 'outline' | 'accent' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold',
        tone === 'solid' && 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950',
        tone === 'outline' && 'border border-foreground/60 text-foreground',
        tone === 'accent' && 'bg-red-600 text-white',
      )}
    >
      {children}
    </span>
  );
}

/**
 * A bar that shows a level out of 10,000 basis points. Decorative: the
 * figure it stands for is always written beside it, so it is hidden from
 * screen readers.
 */
export function LevelBar({ bps, tone = 'accent' }: { bps: number; tone?: 'accent' | 'solid' }) {
  const width = Math.min(Math.max(bps, 0), 10_000) / 100;
  return (
    <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div
        className={cn('h-full rounded-full', tone === 'accent' ? 'bg-red-600' : 'bg-neutral-950 dark:bg-white')}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
