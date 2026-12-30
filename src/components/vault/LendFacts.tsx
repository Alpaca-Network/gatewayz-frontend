"use client";

// What a lender is shown before lending ("how the front end works", Lend;
// vault PRD LND-12): how lending earns, how much is lent out, what can be
// withdrawn now, the insurance fund, and the rule for sharing a loss.
// Every figure comes from the service. The rule is stated in words, always.
import { formatBps, formatDollars } from '@/lib/vault/amounts';
import { atLentCap, lentShareBps } from '@/lib/vault/lend';
import type { LendingPool } from '@/lib/vault/types';
import * as copy from './copy';
import { Fact } from './parts';
import { Panel } from './ui';

/** `ruleId` names the loss rule, so the box a lender ticks can point at it. */
export function LendFacts({ pool, totalDepositsMicros, ruleId }: { pool: LendingPool; totalDepositsMicros: string; ruleId?: string }) {
  const share = lentShareBps(pool, totalDepositsMicros);
  const queued = pool.queuedWithdrawalsMicros !== '0';
  return (
    <Panel className="flex flex-col gap-5">
      <h2 className="text-xl font-bold">{copy.LEND_FACTS_TITLE}</h2>
      <p>{copy.LEND_HOW}</p>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Fact
          label={copy.LEND_LENT_OUT}
          value={formatDollars(pool.lentOutMicros)}
          note={share === null ? undefined : copy.lentOf(formatBps(share), formatBps(pool.lentCapBps))}
        />
        <Fact label={copy.LEND_AVAILABLE} value={formatDollars(pool.availableNowMicros)} note={copy.LEND_AVAILABLE_NOTE} />
        <Fact
          label={copy.LEND_FUND}
          value={formatDollars(pool.insuranceFundMicros)}
          note={copy.lendFundNote(formatBps(pool.interestToFundBps))}
        />
      </dl>
      {queued && <p className="text-sm font-semibold">{copy.lendQueued(formatDollars(pool.queuedWithdrawalsMicros))}</p>}
      {atLentCap(pool, totalDepositsMicros) && <p className="text-sm font-semibold">{copy.LEND_AT_CAP}</p>}
      <div id={ruleId} className="flex flex-col gap-1 rounded-xl border-2 border-foreground p-4">
        <h3 className="font-bold">{copy.LEND_LOSS_TITLE}</h3>
        <p>{copy.LEND_LOSS_RULE}</p>
      </div>
    </Panel>
  );
}
