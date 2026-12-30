"use client";

// Your deposits ("positions" in the PRD and the code; customers see
// "deposit"): each deposit, how its yield
// is taken, and whether a withdrawal is open. Read-only for now: changing an
// allocation or withdrawing needs a transaction, which is not built yet.
import Link from 'next/link';
import { Wallet } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatBps, formatDollars, formatDollarsExact } from '@/lib/vault/amounts';
import type { Position, Vault } from '@/lib/vault/types';
import { usePositions, useVaults } from '@/lib/vault/use-vault';
import * as copy from './copy';
import { LoadFailed, LoadingRows } from './parts';
import { SOFT, TOUCH_LINK } from './ui';

/** A column heading. The table's own grey is 4.45:1 on a card; this is 6.28:1. */
const HEAD = SOFT;

function PositionRow({ position, vaultName }: { position: Position; vaultName: string }) {
  const takesUsage = position.inferenceBps > 0;
  return (
    <TableRow>
      <TableHead scope="row" className="font-medium text-foreground">{position.id}</TableHead>
      <TableCell>
        <Link href={`/vault/${position.vaultId}`} className={TOUCH_LINK}>
          {vaultName}
        </Link>
      </TableCell>
      <TableCell className="text-right tabular-nums">{formatDollars(position.principalMicros)}</TableCell>
      <TableCell>
        <div className="flex flex-col">
          <span className="tabular-nums">{formatBps(position.inferenceBps)}</span>
          {takesUsage && (
            <span className="text-xs text-foreground/65">
              {copy.inputSplit(formatBps(position.inputShareBps), formatBps(10_000 - position.inputShareBps))}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell>{takesUsage && position.model ? position.model : copy.NO_MODEL}</TableCell>
      <TableCell>
        <div className="flex flex-col">
          <span>
            {position.status === 'withdrawing'
              ? copy.positionWithdrawing(formatDollars(position.withdrawingMicros))
              : copy.POSITION_ACTIVE}
          </span>
          {position.carriedMicros !== '0' && (
            <span className="text-xs text-foreground/65">
              {formatDollarsExact(position.carriedMicros)} {copy.CARRIED_NOTE}
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="text-right">
        <Link
          href={`/vault/deposits/${encodeURIComponent(position.id)}`}
          aria-label={copy.manageLabel(vaultName)}
          className={TOUCH_LINK}
        >
          {copy.MANAGE}
        </Link>
      </TableCell>
    </TableRow>
  );
}

export function PositionsList() {
  const positions = usePositions();
  const vaults = useVaults();
  if (positions.isPending || vaults.isPending) return <LoadingRows rows={2} />;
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
  if (positions.data.length === 0) {
    return (
      <EmptyState
        icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
        title={copy.NO_POSITIONS_TITLE}
        description={copy.NO_POSITIONS_BODY}
      />
    );
  }
  const names = new Map(vaults.data.map((vault: Vault) => [vault.id, vault.name]));
  return (
    <Card>
      <CardContent className="relative overflow-x-auto pt-6">
        <Table>
          <TableCaption className="sr-only">{copy.YOUR_DEPOSITS}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead scope="col" className={HEAD}>{copy.COL_POSITION}</TableHead>
              <TableHead scope="col" className={HEAD}>{copy.COL_VAULT}</TableHead>
              <TableHead scope="col" className={`text-right ${HEAD}`}>{copy.COL_PRINCIPAL}</TableHead>
              <TableHead scope="col" className={HEAD}>{copy.COL_TAKEN_AS_USAGE}</TableHead>
              <TableHead scope="col" className={HEAD}>{copy.COL_MODEL}</TableHead>
              <TableHead scope="col" className={HEAD}>{copy.COL_STATE}</TableHead>
              <TableHead scope="col"><span className="sr-only">{copy.COL_ACTION}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {positions.data.map((position) => (
              <PositionRow
                key={`${position.vaultId}/${position.id}`}
                position={position}
                vaultName={names.get(position.vaultId) ?? copy.unknownVault(position.vaultId)}
              />
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
