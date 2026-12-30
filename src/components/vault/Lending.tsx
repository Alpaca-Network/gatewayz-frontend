"use client";

// Lending (key-screens design, screen 4): what is pledged, what is owed, how
// much room is left, and how close the loan is to automatic repayment.
//
// Every limit, line, penalty and rate comes from the loan's terms in the
// data. The health is always a word as well as a bar. Drawing, repaying and
// closing need a wallet signature, which is not connected: the buttons are
// shown, never hidden, and the page says why they do nothing yet.
import { useEffect, useId, useRef, useState } from 'react';
import { dollarsToMicros, formatBps, formatDollars, formatDollarsOwed, formatDollarsOwedShort, formatDollarsShort, formatShare } from '@/lib/vault/amounts';
import { debtShareBps, healthOf, leftAfterInterestMicros, previewDraw, roomToBorrowMicros } from '@/lib/vault/loan';
import type { Loan } from '@/lib/vault/types';
import { useLoan } from '@/lib/vault/use-vault';
import { AccessNote, useMoneyAccess, type MoneyAccess } from './access';
import { announce } from './announce';
import * as copy from './copy';
import { LoadFailed, LoadingRows } from './parts';
import { ACCENT_BUTTON, Acknowledge, FIELD, LABEL, PageHeader, Panel, PLAIN_BUTTON, Tile } from './ui';

/** Where a share sits along the bar, as a CSS percentage. The bar runs from 0% to 100% of the deposit. */
const at = (bps: number) => `${Math.min(Math.max(bps, 0), 10_000) / 100}%`;

/** `ruleId` names the automatic repayment rule, so the box a borrower ticks can point at it. */
function HealthBar({ loan, shareBps, ruleId }: { loan: Loan; shareBps: number; ruleId: string }) {
  const { terms } = loan;
  const warnings = terms.warnAtBps.map(formatBps).join(' and at ');
  return (
    <Panel className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-bold">{copy.BAR_TITLE}</h2>
        <p className="text-sm text-foreground/65">{copy.BAR_SUBTITLE}</p>
      </div>
      {/* The drawing repeats what the three lines below say in words. */}
      <div aria-hidden="true" className="relative mt-2 h-4 rounded-full bg-muted">
        <div className="h-full rounded-full bg-neutral-950 dark:bg-white" style={{ width: at(shareBps) }} />
        <div className="absolute -top-2 h-8 w-1 bg-neutral-950 dark:bg-white" style={{ left: at(terms.limitBps) }} />
        <div className="absolute -top-2 h-8 w-1 bg-red-600" style={{ left: at(terms.autoRepayBps) }} />
      </div>
      <ul role="list" className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
        <li className="font-bold">{copy.barYou(formatShare(shareBps))}</li>
        <li>
          <span className="font-bold">{formatBps(terms.limitBps)}</span> {copy.BAR_LIMIT}
        </li>
        <li>
          <span className="font-bold text-red-700 dark:text-red-400">{formatBps(terms.autoRepayBps)}</span> {copy.BAR_AUTO_REPAY}
        </li>
      </ul>
      <p id={ruleId}>
        {copy.autoRepayRule(formatBps(terms.autoRepayBps), formatBps(terms.penaltyBps), warnings)}
      </p>
    </Panel>
  );
}

/**
 * Drawing more. The main button stays switched off until the borrower has
 * ticked the box about automatic repayment; the rule the box is about is the
 * sentence under the bar, and is read with the box. Repay and Close are never
 * tied to the box: the way out does not wait for anything.
 */
function Draw({ loan, access, accessNoteId, ruleId }: { loan: Loan; access: MoneyAccess; accessNoteId: string; ruleId: string }) {
  const [typed, setTyped] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const amountId = useId();
  const noteId = useId();
  const ackId = useId();
  const drawMicros = dollarsToMicros(typed);
  const preview = drawMicros ? previewDraw(loan, drawMicros) : null;
  const tooMuch = preview !== null && drawMicros !== '0' && !preview.allowed;
  // A member who may not act keeps a button that can be reached and says why, as on every other screen.
  const blocked = access !== 'allowed';
  const why = blocked ? `${accessNoteId} ${noteId}` : noteId;
  return (
    <Panel className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">{copy.DRAW_TITLE}</h2>
      <div className="flex flex-col gap-2">
        <label htmlFor={amountId} className={LABEL}>{copy.DRAW_AMOUNT}</label>
        <input
          id={amountId}
          className={`${FIELD} text-xl font-bold tabular-nums`}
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
            <dt className="text-foreground/65">{copy.DRAW_DEBT_AFTER}</dt>
            <dd className="text-right font-semibold tabular-nums">
              {copy.debtAfter(formatDollarsOwedShort(preview.debtAfterMicros), formatShare(preview.shareAfterBps))} ·{' '}
              {copy.HEALTH_WORD[preview.healthAfter]}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-4">
          <dt className="text-foreground/65">{copy.DRAW_INTEREST}</dt>
          <dd className="font-semibold tabular-nums">{copy.aYear(formatBps(loan.terms.interestBps))}</dd>
        </div>
      </dl>
      <Acknowledge
        id={ackId}
        label={copy.ACKNOWLEDGE_AUTO_REPAY_PLACEHOLDER}
        checked={acknowledged}
        onChange={setAcknowledged}
        describedBy={ruleId}
      />
      {/* Shown, not hidden: a hidden button looks like a missing feature. Repay and close stay in reach. */}
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={ACCENT_BUTTON}
          disabled={!blocked && !acknowledged}
          aria-disabled={blocked || acknowledged ? 'true' : undefined}
          aria-describedby={why}
        >
          {copy.DRAW_AI}
        </button>
        <button type="button" className={PLAIN_BUTTON} aria-disabled="true" aria-describedby={why}>{copy.REPAY}</button>
        <button type="button" className={PLAIN_BUTTON} aria-disabled="true" aria-describedby={why}>{copy.CLOSE_LOAN}</button>
      </div>
      {!blocked && !acknowledged && <p className="text-sm font-semibold">{copy.ACK_NEEDED.one}</p>}
      <p id={noteId} className="text-sm">{copy.LOAN_ACTIONS_NOT_READY}</p>
      <p className="text-sm text-foreground/65">{copy.LOAN_AI_ONLY}</p>
    </Panel>
  );
}

function Interest({ loan }: { loan: Loan }) {
  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{copy.INTEREST_TITLE}</h2>
      {loan.lastCycle === null ? (
        <p className="text-foreground/65">{copy.INTEREST_NO_CYCLE}</p>
      ) : (
        <>
          <p className="text-foreground/65">{loan.interestFromYield ? copy.INTEREST_FROM_YIELD : copy.INTEREST_NOT_FROM_YIELD}</p>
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
  const access = useMoneyAccess();
  const accessNoteId = useId();
  const ruleId = useId();
  // The loan is read again every minute. When its health becomes another
  // word, a screen reader is told; at the line itself the alert below speaks.
  const lastHealth = useRef(health);
  useEffect(() => {
    if (lastHealth.current === health) return;
    lastHealth.current = health;
    if (health !== 'at_line') announce(copy.healthNow(copy.HEALTH_WORD[health]));
  }, [health]);
  return (
    <>
      <AccessNote id={accessNoteId} />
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
      <HealthBar loan={loan} shareBps={shareBps} ruleId={ruleId} />
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Draw loan={loan} access={access} accessNoteId={accessNoteId} ruleId={ruleId} />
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
          <p className="max-w-3xl text-foreground/65">{copy.NO_LOAN_BODY}</p>
        </Panel>
      ) : (
        <LoanView loan={loan.data} />
      )}
    </>
  );
}
