"use client";

// The AI share slider, used when depositing and when changing a deposit.
//
// A real range input, so it is a slider to every screen reader and browser.
// Its value is said in words ("70% as AI, 30% as cash"), not as a bare number
// of basis points. The keys are handled here as well as by the browser, so
// they do the same thing everywhere: arrows move one step, Page Up and Page
// Down two, Home and End go to all cash and all AI.
import { formatBps } from '@/lib/vault/amounts';
import * as copy from './copy';
import { FOCUS } from './ui';

export const SHARE_MAX_BPS = 10_000;
export const SHARE_STEP_BPS = 500;

/** Where a key takes the slider from `bps`, or null for a key the slider does not use. */
export function shareAfterKey(key: string, bps: number): number | null {
  const within = (value: number) => Math.min(Math.max(value, 0), SHARE_MAX_BPS);
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return within(bps + SHARE_STEP_BPS);
    case 'ArrowLeft':
    case 'ArrowDown':
      return within(bps - SHARE_STEP_BPS);
    case 'PageUp':
      return within(bps + 2 * SHARE_STEP_BPS);
    case 'PageDown':
      return within(bps - 2 * SHARE_STEP_BPS);
    case 'Home':
      return 0;
    case 'End':
      return SHARE_MAX_BPS;
    default:
      return null;
  }
}

export function ShareSlider({ id, bps, onChange }: { id: string; bps: number; onChange: (bps: number) => void }) {
  return (
    <>
      <input
        id={id}
        type="range"
        min={0}
        max={SHARE_MAX_BPS}
        step={SHARE_STEP_BPS}
        value={bps}
        onChange={(event) => onChange(Number(event.target.value))}
        onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const next = shareAfterKey(event.key, bps);
          if (next === null) return;
          event.preventDefault();
          if (next !== bps) onChange(next);
        }}
        aria-valuetext={copy.shareInWords(formatBps(bps), formatBps(SHARE_MAX_BPS - bps))}
        className={`h-11 w-full cursor-pointer rounded-sm accent-red-600 ${FOCUS}`}
      />
      <div className="flex justify-between text-sm text-foreground/65">
        <span>{copy.SHARE_SCALE_LOW}</span>
        <span>{copy.SHARE_SCALE_HIGH}</span>
      </div>
    </>
  );
}
