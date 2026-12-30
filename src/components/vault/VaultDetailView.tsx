"use client";

// One vault (vault PRD 7.13, "Vault detail"; PRD TRN-1): its terms, its fees
// and every finished cycle with where the yield went and whether the
// independent watcher has signed the result.
import Link from 'next/link';
import { ArrowLeft, SearchX } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatBps, formatDollars, formatDollarsOwed } from '@/lib/vault/amounts';
import type { CycleResult, VaultDetail } from '@/lib/vault/types';
import { useVault } from '@/lib/vault/use-vault';
import * as copy from './copy';
import { LendFacts } from './LendFacts';
import { Fact, formatDate, LoadFailed, LoadingRows } from './parts';
import { Panel, Pill, ScrollRegion, SOFT } from './ui';

function StatusBadge({ status }: { status: VaultDetail['status'] }) {
  return <Pill tone={status === 'open' ? 'solid' : 'outline'}>{copy.STATUS_LABEL[status]}</Pill>;
}

function BackLink() {
  return (
    <Button asChild variant="ghost" className="min-h-11 self-start px-2">
      <Link href="/vault">
        <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
        {copy.BACK_TO_VAULTS}
      </Link>
    </Button>
  );
}

function Terms({ vault }: { vault: VaultDetail }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">
            {/* The page's one main heading. */}
            <h1>{vault.name}</h1>
          </CardTitle>
          <StatusBadge status={vault.status} />
        </div>
        <CardDescription className={SOFT}>
          {copy.STATUS_NOTE[vault.status]}
          {vault.pausedSince && ` ${copy.PAUSED_SINCE}: ${formatDate(vault.pausedSince, copy.NOT_SET)}.`}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Fact label={copy.DEPOSITS} value={formatDollars(vault.totalDepositsMicros)} />
          <Fact label={copy.CAP} value={vault.capMicros === null ? copy.NO_CAP : formatDollars(vault.capMicros)} />
          <Fact label={copy.MIN_DEPOSIT} value={formatDollarsOwed(vault.minDepositMicros)} />
          <Fact label={copy.DEPOSIT_ASSET} value={vault.depositAsset} />
          <Fact label={copy.CURATOR} value={vault.curator} />
          <Fact
            label={copy.CURRENT_CYCLE}
            value={copy.cycleNumber(vault.cycle)}
            note={`${copy.CYCLE_ENDS}: ${formatDate(vault.cycleEndsAt, copy.NOT_SET)}`}
          />
        </dl>
        <div className="flex flex-col gap-1">
          <h2 className="text-xs text-foreground/65">{copy.STRATEGY}</h2>
          <p className="text-sm">{vault.strategy}</p>
        </div>
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold">{copy.FEES_TITLE}</h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Fact label={copy.FEE_CREATOR} value={formatBps(vault.fees.creatorBps)} note={copy.FEE_CREATOR_NOTE} />
            <Fact label={copy.FEE_KEEPER} value={formatDollarsOwed(vault.fees.keeperFeeMicros)} note={copy.FEE_KEEPER_NOTE} />
            <Fact label={copy.FEE_REDEMPTION} value={formatBps(vault.fees.redemptionBps)} note={copy.FEE_REDEMPTION_NOTE} />
          </dl>
        </div>
      </CardContent>
    </Card>
  );
}

function CycleRow({ cycle }: { cycle: CycleResult }) {
  return (
    <TableRow>
      <TableHead scope="row" className="font-medium text-foreground">
        {/* "Cycle 14" to a screen reader, the bare number to the eye, under the column's heading. */}
        <span className="sr-only">{copy.cycleNumber(cycle.cycle)}</span>
        <span aria-hidden="true">{cycle.cycle}</span>
      </TableHead>
      <TableCell>{formatDate(cycle.closedAt, copy.NOT_SET)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatDollars(cycle.yieldMicros)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatDollars(cycle.creditedAsUsageMicros)}</TableCell>
      <TableCell className="text-right tabular-nums">{formatDollars(cycle.paidAsCashMicros)}</TableCell>
      <TableCell>
        <Badge variant={cycle.watcherSigned ? 'default' : 'secondary'}>
          {cycle.watcherSigned ? copy.WATCHER_SIGNED : copy.WATCHER_WAITING}
        </Badge>
      </TableCell>
      <TableCell className="max-w-40 break-all font-mono text-xs">{cycle.root}</TableCell>
    </TableRow>
  );
}

function Cycles({ cycles }: { cycles: CycleResult[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">
          <h2 id="cycles-title">{copy.CYCLES_TITLE}</h2>
        </CardTitle>
        <CardDescription className={SOFT}>{copy.CYCLES_NOTE}</CardDescription>
      </CardHeader>
      <CardContent>
        {cycles.length === 0 ? (
          <p className="text-sm text-foreground/65">{copy.NO_CYCLES}</p>
        ) : (
          // A plain table in its own frame: the frame scrolls sideways on a narrow screen and takes the keyboard.
          <ScrollRegion labelledBy="cycles-title">
            <table className="w-full caption-bottom text-sm">
              <TableCaption className={`text-left ${SOFT}`}>{copy.ROOT_NOTE}</TableCaption>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col" className={SOFT}>{copy.COL_CYCLE}</TableHead>
                  <TableHead scope="col" className={SOFT}>{copy.COL_CLOSED}</TableHead>
                  <TableHead scope="col" className={`text-right ${SOFT}`}>{copy.COL_YIELD}</TableHead>
                  <TableHead scope="col" className={`text-right ${SOFT}`}>{copy.COL_AS_USAGE}</TableHead>
                  <TableHead scope="col" className={`text-right ${SOFT}`}>{copy.COL_AS_CASH}</TableHead>
                  <TableHead scope="col" className={SOFT}>{copy.COL_CHECK}</TableHead>
                  <TableHead scope="col" className={SOFT}>{copy.COL_ROOT}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cycles.map((cycle) => (
                  <CycleRow key={cycle.cycle} cycle={cycle} />
                ))}
              </TableBody>
            </table>
          </ScrollRegion>
        )}
      </CardContent>
    </Card>
  );
}

export function VaultDetailView({ id }: { id: string }) {
  const vault = useVault(id);
  // Every state of this page has its one main heading, seen or not.
  if (vault.isPending) {
    return (
      <>
        <h1 className="sr-only">{copy.TITLE}</h1>
        <LoadingRows rows={2} />
      </>
    );
  }
  if (vault.isError) {
    return (
      <>
        <h1 className="sr-only">{copy.TITLE}</h1>
        <BackLink />
        <LoadFailed onRetry={() => void vault.refetch()} />
      </>
    );
  }
  if (vault.data === null) {
    return (
      <>
        <BackLink />
        <Panel className="flex flex-col items-center gap-3 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <SearchX className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-medium">{copy.VAULT_NOT_FOUND_TITLE}</h1>
          <p className={`text-sm ${SOFT}`}>{copy.VAULT_NOT_FOUND_BODY}</p>
        </Panel>
      </>
    );
  }
  return (
    <>
      <BackLink />
      <Terms vault={vault.data} />
      {vault.data.pool && <LendFacts pool={vault.data.pool} totalDepositsMicros={vault.data.totalDepositsMicros} />}
      <Cycles cycles={vault.data.cycles} />
    </>
  );
}
