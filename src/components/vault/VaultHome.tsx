"use client";

// The Vault page (key-screens design, screen 2): what the account has
// deposited and earned, the vaults it can use, and its AI balance.
//
// Three independent loads: each part shows its own loading and failure, so
// one failed answer never blanks or falsifies the rest.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatBps, formatCount, formatDollarsCompact, formatDollarsCompactWords, formatDollarsShort } from '@/lib/vault/amounts';
import { summarize, timeLeft, timeLeftParts } from '@/lib/vault/summary';
import type { AiBalance, Vault } from '@/lib/vault/types';
import { useAiBalances, usePositions, useVaults } from '@/lib/vault/use-vault';
import * as copy from './copy';
import { LoadFailed, LoadingRows } from './parts';
import { ACCENT_BUTTON, LABEL, LevelBar, PageHeader, Panel, Pill, PLAIN_BUTTON, ScrollRegion, Spoken, TOUCH_LINK, Tile } from './ui';

/** The time now, refreshed every minute, so the countdown moves without a reload. */
function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Summary() {
  const positions = usePositions();
  const vaults = useVaults();
  const now = useNow();
  if (positions.isPending || vaults.isPending) return <LoadingRows rows={1} />;
  if (positions.isError || vaults.isError) {
    return (
      <LoadFailed
        onRetry={() => {
          void positions.refetch();
          void vaults.refetch();
        }}
      />
    );
  }
  const summary = summarize(positions.data, vaults.data);
  const none = positions.data.length === 0;
  const assets = [...new Set(vaults.data.filter((v) => positions.data.some((p) => p.vaultId === v.id)).map((v) => v.depositAsset))];
  const left = timeLeft(summary.nextCycleEndsAt, now);
  const leftParts = timeLeftParts(summary.nextCycleEndsAt, now);
  return (
    // The name is on a section: a name on the list itself is not read by every screen reader.
    <section aria-label={copy.SUMMARY_LABEL}>
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Tile
        label={copy.TILE_DEPOSITED}
        value={formatDollarsShort(summary.depositedMicros)}
        note={none ? copy.TILE_NOTHING_DEPOSITED : `${assets.join(', ')} · ${copy.TILE_DEPOSITED_NOTE}`}
      />
      <Tile
        label={copy.TILE_LAST_YIELD}
        value={formatDollarsShort(summary.lastCycleYieldMicros)}
        note={copy.TILE_LAST_YIELD_NOTE}
      />
      <Tile
        label={copy.TILE_AI_SHARE}
        value={
          summary.inferenceBps !== null
            ? formatBps(summary.inferenceBps)
            : summary.mixedShares
              ? copy.TILE_AI_SHARE_MIXED
              : copy.TILE_AI_SHARE_NONE
        }
        note={
          none ? (
            copy.TILE_NOTHING_DEPOSITED
          ) : (
            <>
              {summary.mixedShares && <span className="block">{copy.TILE_AI_SHARE_MIXED_NOTE}</span>}
              <Link href="/vault/deposits" className={TOUCH_LINK}>
                {copy.CHANGE_AI_SHARE}
              </Link>
            </>
          )
        }
      />
      <Tile
        tone="dark"
        label={copy.TILE_NEXT_CYCLE}
        value={left && leftParts ? <Spoken show={left} say={copy.timeLeftInWords(leftParts)} /> : copy.TILE_NEXT_CYCLE_UNKNOWN}
        note={copy.TILE_NEXT_CYCLE_NOTE}
      />
    </dl>
    </section>
  );
}

function describe(vault: Vault): string {
  const parts = [copy.curatedBy(vault.curator)];
  if (vault.risk) parts.push(copy.RISK_LABEL[vault.risk]);
  return parts.join(' · ');
}

/** What a vault holds, written with a given way of shortening a figure. */
function deposits(vault: Vault, format: (micros: string) => string): string {
  if (vault.status === 'planned') return copy.NOT_OPEN_YET;
  const held = format(vault.totalDepositsMicros);
  return vault.capMicros === null ? held : copy.ofCap(held, format(vault.capMicros));
}

function VaultRow({ vault }: { vault: Vault }) {
  const planned = vault.status === 'planned';
  const action = vault.kind === 'lend' ? copy.ACTION_LEND : copy.ACTION_DEPOSIT;
  return (
    <tr className="border-t">
      <th scope="row" className="px-5 py-4 text-left align-top font-normal">
        {planned ? (
          <span className="font-semibold text-foreground/65">{vault.name}</span>
        ) : (
          <Link href={`/vault/${vault.id}`} className={TOUCH_LINK}>
            {vault.name}
          </Link>
        )}
        <span className="block text-sm text-foreground/65">{planned ? copy.STATUS_NOTE.planned : describe(vault)}</span>
      </th>
      <td className="whitespace-nowrap px-5 py-4 align-top tabular-nums">
        <Spoken show={deposits(vault, formatDollarsCompact)} say={deposits(vault, formatDollarsCompactWords)} />
      </td>
      <td className="whitespace-nowrap px-5 py-4 align-top">
        {vault.pastYield && (
          <>
            <span className="block tabular-nums">{copy.aYear(formatBps(vault.pastYield.bps))}</span>
            <span className="block text-sm text-foreground/65">{copy.lastCycles(vault.pastYield.cycles)}</span>
          </>
        )}
      </td>
      <td className="px-5 py-4 align-top">
        <Pill tone={vault.status === 'open' ? 'solid' : 'outline'}>{copy.STATUS_LABEL[vault.status]}</Pill>
      </td>
      <td className="px-5 py-4 text-right align-top">
        {vault.status === 'open' && (
          <Link
            href={`/vault/deposits/new?vault=${vault.id}`}
            aria-label={`${action}: ${vault.name}`}
            className={TOUCH_LINK}
          >
            {action}
          </Link>
        )}
      </td>
    </tr>
  );
}

function Vaults() {
  const vaults = useVaults();
  return (
    <section aria-labelledby="vaults-title" className="flex min-w-0 flex-col gap-4">
      <h2 id="vaults-title" className="text-xl font-bold">{copy.VAULTS_TITLE}</h2>
      {vaults.isPending ? (
        <LoadingRows />
      ) : vaults.isError ? (
        <LoadFailed onRetry={() => void vaults.refetch()} />
      ) : vaults.data.length === 0 ? (
        <Panel>
          <p className="font-semibold">{copy.NO_VAULTS_TITLE}</p>
          <p className="text-sm text-foreground/65">{copy.NO_VAULTS_BODY}</p>
        </Panel>
      ) : (
        <>
          <ScrollRegion labelledBy="vaults-title" className="relative rounded-2xl border">
            <table aria-labelledby="vaults-title" className="w-full min-w-[720px] text-base">
              <thead>
                <tr>
                  {[copy.COL_VAULT, copy.COL_DEPOSITS, copy.COL_PAST_YIELD, copy.COL_STATUS].map((heading) => (
                    <th key={heading} scope="col" className={`whitespace-nowrap px-5 py-4 text-left ${LABEL}`}>
                      {heading}
                    </th>
                  ))}
                  <th scope="col" className="px-5 py-4">
                    <span className="sr-only">{copy.COL_ACTION}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {vaults.data.map((vault) => (
                  <VaultRow key={vault.id} vault={vault} />
                ))}
              </tbody>
            </table>
          </ScrollRegion>
          <p className="text-sm text-foreground/65">{copy.VAULTS_FOOTNOTE}</p>
        </>
      )}
    </section>
  );
}

function BalanceRow({ balance }: { balance: AiBalance }) {
  const note =
    balance.daysLeft === null
      ? copy.AI_BALANCE_NO_USE
      : balance.low
        ? copy.daysLeftLow(balance.daysLeft)
        : copy.daysLeft(balance.daysLeft);
  return (
    <li className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 font-semibold">
        <span>{balance.model}</span>
        <span className="tabular-nums">{copy.aboutRequests(formatCount(balance.approxRequests))}</span>
      </div>
      <LevelBar bps={balance.fullBps} />
      {/* The bar, in words. */}
      <span className="sr-only">{copy.balanceLevel(formatBps(balance.fullBps))}</span>
      <p className="text-sm text-foreground/65">{note}</p>
    </li>
  );
}

export function AiBalances() {
  const balances = useAiBalances();
  return (
    <Panel className="flex flex-col gap-5">
      <h2 className="text-xl font-bold">{copy.AI_BALANCE_TITLE}</h2>
      {balances.isPending ? (
        <LoadingRows rows={1} />
      ) : balances.isError ? (
        <LoadFailed onRetry={() => void balances.refetch()} />
      ) : balances.data.length === 0 ? (
        <p className="text-sm text-foreground/65">{copy.AI_BALANCE_NONE}</p>
      ) : (
        <ul role="list" className="flex flex-col gap-5">
          {balances.data.map((balance) => (
            <BalanceRow key={balance.model} balance={balance} />
          ))}
        </ul>
      )}
      <p className="border-t pt-4 text-sm text-foreground/65">{copy.AI_BALANCE_NOTE}</p>
      <Link href="/vault/lending" className={`${PLAIN_BUTTON} py-2 text-center`}>
        {copy.BORROW_CTA}
      </Link>
    </Panel>
  );
}

export function VaultHome() {
  return (
    <>
      <PageHeader
        title={copy.TITLE}
        intro={copy.INTRO}
        actions={
          <>
            <Link href="/vault/start" className={PLAIN_BUTTON}>
              {copy.GET_STARTED}
            </Link>
            <Link href="/vault/deposits/new" className={ACCENT_BUTTON}>
              {copy.NEW_DEPOSIT}
            </Link>
          </>
        }
      />
      <Summary />
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Vaults />
        <AiBalances />
      </div>
    </>
  );
}
