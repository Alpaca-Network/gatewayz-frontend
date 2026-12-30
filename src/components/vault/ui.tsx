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

/**
 * Secondary text. The theme's muted grey is 4.45:1 on a card in the light
 * theme, under the 4.5:1 that small text needs; this is 6.28:1 there and
 * 7.98:1 in the dark theme (worked out from the tokens in globals.css).
 */
export const SOFT = 'text-foreground/65';

/** The keyboard focus mark on anything that is not a button. */
export const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground';

export const TEXT_LINK = `rounded-sm font-semibold underline underline-offset-4 hover:no-underline ${FOCUS}`;

/** A link that stands alone, not inside a sentence: tall enough for a finger. */
export const TOUCH_LINK = `inline-flex min-h-11 items-center ${TEXT_LINK}`;

/** The small capital label above a figure or a field. */
export const LABEL = `text-xs font-semibold uppercase tracking-wider ${SOFT}`;

/** A text field or a select. Its edge is 5.24:1 against a card, above the 3:1 a control's edge needs. */
export const FIELD = `min-h-11 w-full rounded-lg border border-foreground/60 bg-background px-4 text-base ${FOCUS}`;

export function PageHeader({ title, intro, actions }: { title: string; intro: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{title}</h1>
        <p className={cn('max-w-3xl text-base', SOFT)}>{intro}</p>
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
      <dd className={cn('text-sm', dark ? 'text-neutral-300' : SOFT)}>{note}</dd>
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

/**
 * A short form for the eye and the full words for a screen reader: "2d 4h"
 * is read as "2 days 4 hours", "$2.1M" as "$2.1 million".
 */
export function Spoken({ show, say }: { show: ReactNode; say: string }) {
  if (show === say) return <>{show}</>;
  return (
    <>
      <span aria-hidden="true">{show}</span>
      <span className="sr-only">{say}</span>
    </>
  );
}

/**
 * A wide table's frame. On a narrow screen it scrolls sideways by itself, so
 * it takes the keyboard focus and has a name: without both, a keyboard user
 * cannot reach the columns that are off screen.
 */
export function ScrollRegion({ labelledBy, label, className, children }: { labelledBy?: string; label?: string; className?: string; children: ReactNode }) {
  return (
    <div role="group" aria-labelledby={labelledBy} aria-label={label} tabIndex={0} className={cn('overflow-x-auto', FOCUS, className)}>
      {children}
    </div>
  );
}

/**
 * The box a user ticks to say they have read a rule. A real checkbox with
 * its sentence as the label; the whole row takes the tap.
 */
export function Acknowledge({
  id,
  label,
  checked,
  onChange,
  describedBy,
  invalid,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The id of the rule this box is about, so it is read with the box. */
  describedBy?: string;
  invalid?: boolean;
}) {
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
      <input
        id={id}
        type="checkbox"
        required
        className={cn('mt-0.5 h-5 w-5 shrink-0 accent-red-600', FOCUS)}
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      />
      <span>{label}</span>
    </label>
  );
}
