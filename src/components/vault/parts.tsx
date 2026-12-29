"use client";

// Small pieces every vault screen uses: the states of a load, a labelled
// figure and a date. The frame is in shell.tsx and the look in ui.tsx.
import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import * as copy from './copy';

export function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label={copy.LOADING} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-24 w-full" />
      ))}
    </div>
  );
}

/** A failed load is said to be one. It is never shown as an empty list. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert variant="destructive">
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
      <AlertTitle>{copy.LOAD_FAILED_TITLE}</AlertTitle>
      <AlertDescription className="flex flex-col items-start gap-3">
        <span>{copy.LOAD_FAILED_BODY}</span>
        <Button variant="outline" size="sm" className="min-h-11" onClick={onRetry}>
          {copy.TRY_AGAIN}
        </Button>
      </AlertDescription>
    </Alert>
  );
}

/** One labelled figure, with the assumption or unit it depends on beside it. */
export function Fact({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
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
