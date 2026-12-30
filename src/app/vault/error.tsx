"use client";

// A screen under /vault failed to draw. The way back stays on screen, and
// the message says what every error says: what happened, whether money
// moved, what to do next.
import Link from 'next/link';
import * as copy from '@/components/vault/copy';
import { PLAIN_BUTTON, TOUCH_LINK } from '@/components/vault/ui';

export default function VaultError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 rounded-xl border-2 border-foreground p-6">
      <h1 className="text-xl font-bold">{copy.SCREEN_FAILED_TITLE}</h1>
      <p>{copy.SCREEN_FAILED_BODY}</p>
      <button type="button" className={PLAIN_BUTTON} onClick={reset}>{copy.TRY_AGAIN}</button>
      <Link href="/vault" className={TOUCH_LINK}>{copy.BACK_TO_VAULTS}</Link>
    </div>
  );
}
