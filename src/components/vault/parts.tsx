"use client";

// Small pieces every vault screen uses: the states of a load, a labelled
// figure and a date. The frame is in shell.tsx and the look in ui.tsx.
import { useEffect, useRef, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAnnounceFailed, useAnnounceLoading } from './announce';
import * as copy from './copy';
import { FOCUS, PLAIN_BUTTON } from './ui';

/** The grey blocks shown while something loads. They hold still for anyone who asked for less motion. */
export function LoadingRows({ rows = 3 }: { rows?: number }) {
  useAnnounceLoading();
  return (
    <div role="status" aria-label={copy.LOADING} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full motion-reduce:animate-none" />
      ))}
    </div>
  );
}

/**
 * A failed load is said to be one. It is never shown as an empty list.
 * Black on the page, not the theme's red: that red is 3.76:1 on white and
 * 2:1 on the dark theme, and the title already says what happened.
 */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  useAnnounceFailed();
  return (
    <Alert variant="destructive" className="border-foreground text-foreground dark:border-foreground [&>svg]:text-foreground">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      {/* A paragraph, not the alert's own title: that one is a level-5 heading, far below the page's. */}
      <p className="mb-1 font-medium leading-none tracking-tight">{copy.LOAD_FAILED_TITLE}</p>
      <AlertDescription className="flex flex-col items-start gap-3">
        <span>{copy.LOAD_FAILED_BODY}</span>
        <button type="button" className={PLAIN_BUTTON} onClick={onRetry}>
          {copy.TRY_AGAIN}
        </button>
      </AlertDescription>
    </Alert>
  );
}

/**
 * Says nothing was sent, in the three parts every error has. It takes the
 * focus when it appears, shows that it has it, and "Back to the form" or
 * Escape hands the focus back to where the caller says.
 */
export function NotSent({ title, body, onBack }: { title: string; body: string; onBack: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alert"
      className={`flex flex-col gap-2 rounded-xl border-2 border-foreground p-4 ${FOCUS}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onBack();
        }
      }}
    >
      <p className="font-bold">{title}</p>
      <p className="text-sm">{body}</p>
      <button type="button" className={PLAIN_BUTTON} onClick={onBack}>
        {copy.BACK_TO_FORM}
      </button>
    </div>
  );
}

/** One labelled figure, with the assumption or unit it depends on beside it. */
export function Fact({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-foreground/65">{label}</dt>
      <dd className="text-sm font-medium tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-foreground/65">{note}</dd>}
    </div>
  );
}

/** A date for reading, or the fallback when there is none or it cannot be read. */
export function formatDate(iso: string | null, fallback: string): string {
  if (!iso) return fallback;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
}
