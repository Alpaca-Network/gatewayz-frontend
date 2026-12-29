"use client";

// Lending (key-screens design, screen 4): what is pledged, what is owed, how
// much room is left, and how close the loan is to automatic repayment.
//
// Every limit, line, penalty and rate comes from the loan's terms in the
// data. The health is always a word as well as a bar. Drawing, repaying and
// closing need a wallet signature, which is not connected: the buttons are
// shown, never hidden, and the page says why they do nothing yet.
import { useId, useState } from 'react';
import { dollarsToMicros, formatBps, formatDollars, formatDollarsOwed, formatDollarsOwedShort, formatDollarsShort, formatShare } from '@/lib/vault/amounts';
import { debtShareBps, healthOf, leftAfterInterestMicros, previewDraw, roomToBorrowMicros } from '@/lib/vault/loan';
import type { Loan } from '@/lib/vault/types';
import { useLoan } from '@/lib/vault/use-vault';
import { AccessNote } from './access';
import * as copy from './copy';
import { LoadFailed, LoadingRows } from './parts';
import { ACCENT_BUTTON, LABEL, PageHeader, Panel, PLAIN_BUTTON, Tile } from './ui';

/** Where a share sits along the bar, as a CSS percentage. The bar runs from 0% to 100% of the deposit. */
const at = (bps: number) => `${Math.min(Math.max(bps, 0), 10_000) / 100}%`;

function HealthBar({ loan, shareBps }: { loan: Loan; shareBps: number }) {
  const { terms } = loan;
  const warnings = terms.warnAtBps.map(formatBps).join(' and at ');
  return (
    <Panel className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">{copy.BAR_TITLE}</h2>
        <p className="text-sm text-muted-foreground">{copy.BAR_SUBTITLE}</p>
      </div>
      {/* The drawing repeats what the three lines below say in words. */}
      <div aria-hidden="true" className="relative mt-2 h-4 rounded-full bg-muted">
        <div className="h-full rounded-full bg-neutral-950 dark:bg-white" style={{ width: at(shareBps) }} />
        <div className="absolute -top-2 h-8 w-1 bg-neutral-950 dark:bg-white" style={{ left: at(terms.limitBps) }} />
        <div className="absolute -top-2 h-8 w-1 bg-red-600" style={{ left: at(terms.autoRepayBps) }} />
      </div>
      <ul className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
        <li className="font-bold">{copy.barYou(formatShare(shareBps))}</li>
        <li>
          <span className="font-bold">{formatBps(terms.limitBps)}</span> {copy.BAR_LIMIT}
        </li>
        <li>
          <span className="font-bold text-red-700 dark:text-red-400">{formatBps(terms.autoRepayBps)}</span> {copy.BAR_AUTO_REPAY}
        </li>
      </ul>
      <p className="text-muted-foreground">
        {copy.autoRepayRule(formatBps(terms.autoRepayBps), formatBps(terms.penaltyBps), warnings)}
      </p>
    </Panel>
  );
}

function Draw({ loan }: { loan: Loan }) {
  const [typed, setTyped] = useState('');
  const amountId = useId();
  const noteId = useId();
  const drawMicros = dollarsToMicros(typed);
  const preview = drawMicros ? previewDraw(loan, drawMicros) : null;
  const tooMuch = preview !== null && drawMicros !== '0' && !preview.allowed;
  return (
    <Panel className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">{copy.DRAW_TITLE}</h2>
      <div className="flex flex-col gap-2">
        <label htmlFor={amountId} className={LABEL}>{copy.DRAW_AMOUNT}</label>
        <input
          id={amountId}
          className="min-h-11 w-full rounded-lg border border-foreground/40 bg-background px-4 text-xl font-bold tabular-nums focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
          inputMode="decimal"
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          aria-invalid={tooMuch}
          aria-describedby={tooMuch ? `${amountId}-problem` : undefined}
        />
        {tooMuch && <p id={`${amountId}-problem`} role="alert" className="text-sm font-semibold">{copy.DRAW_ABOVE_LIMIT}</p>}
      </div>
      <dl aria-live="polite" className="flex flex-col gap-1">
        {preview && preview.allowed && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{copy.DRAW_DEBT_AFTER}</dt>
            <dd className="text-right font-semibold tabular-nums">
              {copy.debtAfter(formatDollarsOwedShort(preview.debtAfterMicros), formatShare(preview.shareAfterBps))} ·{' '}
              {copy.HEALTH_WORD[preview.healthAfter]}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{copy.DRAW_INTEREST}</dt>
          <dd className="font-semibold tabular-nums">{copy.aYear(formatBps(loan.terms.interestBps))}</dd>
        </div>
      </dl>
      {/* Shown, not hidden: a hidden button looks like a missing feature. Repay and close stay in reach. */}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={ACCENT_BUTTON} aria-disabled="true" aria-describedby={noteId}>{copy.DRAW_AI}</button>
        <button type="button" className={PLAIN_BUTTON} aria-disabled="true" aria-describedby={noteId}>{copy.REPAY}</button>
        <button type="button" className={PLAIN_BUTTON} aria-disabled="true" aria-describedby={noteId}>{copy.CLOSE_LOAN}</button>
      </div>
      <p id={noteId} className="text-sm">{copy.LOAN_ACTIONS_NOT_READY}</p>
      <p className="text-sm text-muted-foreground">{copy.LOAN_AI_ONLY}</p>
    </Panel>
  );
}

function Interest({ loan }: { loan: Loan }) {
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{copy.INTEREST_TITLE}</h2>
      {loan.lastCycle === null ? (
        <p className="text-muted-foreground">{copy.INTEREST_NO_CYCLE}</p>
      ) : (
        <>
          <p className="text-muted-foreground">{loan.interestFromYield ? copy.INTEREST_FROM_YIELD : copy.INTEREST_NOT_FROM_YIELD}</p>
          <dl className="flex flex-col gap-1 tabular-nums">
            <div className="flex justify-between gap-4">
              <dt>{copy.INTEREST_YIELD}</dt>
              <dd className="font-semibold">{formatDollars(loan.lastCycle.yieldMicros)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt>{copy.INTEREST_CHARGED}</dt>
              <dd className="font-semibold">− {formatDollarsOwed(loan.lastCycle.interestMicros)}</dd>
            </div>
            {loan.interestFromYield && (
              <div className="flex justify-between gap-4 border-t pt-1">
                <dt className="font-bold">{copy.INTEREST_LEFT}</dt>
                <dd className="font-bold">{formatDollars(leftAfterInterestMicros(loan.lastCycle))}</dd>
              </div>
            )}
          </dl>
        </>
      )}
    </Panel>
  );
}

function LoanView({ loan }: { loan: Loan }) {
  const shareBps = debtShareBps(loan.debtMicros, loan.pledgedMicros);
  const health = healthOf(shareBps, loan.terms);
  return (
    <>
      <AccessNote />
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label={copy.TILE_PLEDGED} value={formatDollarsShort(loan.pledgedMicros)} note={copy.TILE_PLEDGED_NOTE} />
        <Tile label={copy.TILE_OWED} value={formatDollarsOwedShort(loan.debtMicros)} note={copy.TILE_OWED_NOTE} />
        <Tile
          label={copy.TILE_ROOM}
          value={formatDollarsShort(roomToBorrowMicros(loan))}
          note={copy.limitIs(formatBps(loan.terms.limitBps))}
        />
        <Tile
          tone={health === 'safe' ? 'plain' : 'dark'}
          label={copy.TILE_HEALTH}
          value={copy.HEALTH_WORD[health]}
          note={copy.debtIs(formatShare(shareBps))}
        />
      </dl>
      {health === 'at_line' && (
        <p role="alert" className="rounded-xl border-2 border-foreground p-4 font-semibold">{copy.AT_LINE_NOTE}</p>
      )}
      <HealthBar loan={loan} shareBps={shareBps} />
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Draw loan={loan} />
        <Interest loan={loan} />
      </div>
    </>
  );
}

export function Lending() {
  const loan = useLoan();
  return (
    <>
      <PageHeader title={copy.LENDING_TITLE} intro={copy.LENDING_INTRO} />
      {loan.isPending ? (
        <LoadingRows />
      ) : loan.isError ? (
        <LoadFailed onRetry={() => void loan.refetch()} />
      ) : loan.data === null ? (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{copy.NO_LOAN_TITLE}</h2>
          <p className="max-w-3xl text-muted-foreground">{copy.NO_LOAN_BODY}</p>
        </Panel>
      ) : (
        <LoanView loan={loan.data} />
      )}
    </>
  );
}
