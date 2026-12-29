"use client";

// Settings > Inference balance: the account's balances, the wallet keys
// linked to it (with unlink), and linking one: pick a CIP-30 wallet, connect
// it (the network is checked there), confirm the US / Canada attestation and
// sign one message with the payment key (CIP-8). Rendered by
// src/app/settings/inference-balance/page.tsx only while the build flag is on
// (src/lib/inference-balance/flag.ts).
import Link from 'next/link';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Copy, ShieldCheck, Wallet as WalletIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/hooks/use-toast';
import {
  describeOwnerLinkError,
  describeOwnerUnlinkError,
  type InferenceBalance,
  type InferenceBalanceRow,
  type LinkedOwnerKey,
  type TokenAmounts,
} from '@/lib/inference-balance/api';
import { inferenceBalanceNetwork } from '@/lib/inference-balance/flag';
import { connectOwnerWallet, type ConnectedOwnerWallet } from '@/lib/inference-balance/owner-wallet';
import {
  useInferenceBalance,
  useLinkedOwnerKeys,
  useLinkOwnerKey,
  useUnlinkOwnerKey,
} from '@/lib/inference-balance/use-inference-balance';
import { CardanoLinkApiError, cardanoLinkRefusalOf, isPaymentMethodRequired } from '@/lib/wallet/cardano-link-api';
import { describeCardanoError } from '@/lib/wallet/cardano-wallet';
import { detectCip30Wallets, type Cip30WalletInfo } from '@/lib/wallet/cip30';
import * as copy from './copy';

/** Wallet extensions inject `window.cardano.*` after page load; look again a little later. */
const REDETECT_DELAYS_MS = [400, 1500];

function Amount({ amounts }: { amounts: TokenAmounts }) {
  return (
    <span className="flex flex-col items-end">
      <span className="font-mono tabular-nums">{copy.formatTokens(amounts.available)}</span>
      {amounts.held !== '0' && (
        <span className="text-xs text-muted-foreground">
          {copy.formatTokens(amounts.held)} {copy.IN_USE}
        </span>
      )}
    </span>
  );
}

function BalanceRow({ row }: { row: InferenceBalanceRow }) {
  return (
    <tr className="border-t">
      <th scope="row" className="py-3 pr-3 text-left font-normal">
        <span className="block font-medium">{row.gatewayModels.length > 0 ? row.gatewayModels.join(', ') : row.model}</span>
      </th>
      <td className="py-3 pr-3 text-right tabular-nums">{row.series}</td>
      <td className="py-3 pr-3 text-right"><Amount amounts={row.input} /></td>
      <td className="py-3 text-right"><Amount amounts={row.output} /></td>
    </tr>
  );
}

function AccountId({ orgId }: { orgId: string }) {
  const { toast } = useToast();
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(orgId);
      toast({ title: copy.ACCOUNT_ID_COPIED });
    } catch {
      // Clipboard can be blocked; the identifier is shown in full.
    }
  }
  return (
    <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-4">
      <span className="text-xs text-muted-foreground">{copy.ACCOUNT_ID_LABEL}</span>
      <div className="flex items-center justify-between gap-2">
        <span className="break-all font-mono text-sm">{orgId}</span>
        <Button variant="ghost" size="icon" className="h-10 w-10 shrink-0" onClick={onCopy} aria-label={copy.COPY_ACCOUNT_ID}>
          <Copy className="h-4 w-4" />
        </Button>
      </div>
      <span className="text-xs text-muted-foreground">{copy.ACCOUNT_ID_HELP}</span>
    </div>
  );
}

function BalanceCard({
  balance,
  isLoading,
  isError,
}: {
  balance: InferenceBalance | null | undefined;
  isLoading: boolean;
  isError: boolean;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{copy.BALANCE_TITLE}</CardTitle>
        {balance && balance.balanceShareBps !== null && (
          <CardDescription>{copy.shareLine(balance.balanceShareBps)}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : isError ? (
          <p role="alert" className="text-sm text-destructive">{copy.BALANCE_LOAD_FAILED}</p>
        ) : !balance ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.BALANCE_OFF}</p>
        ) : (
          <>
            {balance.balances.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.BALANCE_NONE}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-xs text-muted-foreground">
                      <th scope="col" className="pb-2 pr-3 text-left font-normal">{copy.COL_MODEL}</th>
                      <th scope="col" className="pb-2 pr-3 text-right font-normal">{copy.COL_SERIES}</th>
                      <th scope="col" className="pb-2 pr-3 text-right font-normal">{copy.COL_INPUT}</th>
                      <th scope="col" className="pb-2 text-right font-normal">{copy.COL_OUTPUT}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {balance.balances.map((row) => (
                      <BalanceRow key={`${row.model}:${row.series}`} row={row} />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {balance.orgId && <AccountId orgId={balance.orgId} />}
            {balance.disclaimer && <p className="text-xs text-muted-foreground">{balance.disclaimer}</p>}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function LinkedKeys({
  keys,
  isLoading,
  isError,
  onUnlink,
}: {
  keys: LinkedOwnerKey[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onUnlink: (keyHash: string) => void;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{copy.LINKED_TITLE}</CardTitle>
        <CardDescription>{copy.LINKED_WAIT_NOTE}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : isError ? (
          <p role="alert" className="text-sm text-destructive">{copy.LINKED_LOAD_FAILED}</p>
        ) : !keys || keys.length === 0 ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{copy.LINKED_NONE}</p>
        ) : (
          <ul className="divide-y rounded-lg border" aria-label={copy.LINKED_TITLE}>
            {keys.map((k) => {
              const since = copy.formatLinkedDate(k.linkedAt);
              return (
                <li key={k.keyHash} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-col">
                    <span className="text-xs text-muted-foreground">{copy.KEY_LABEL}</span>
                    <span className="truncate font-mono text-sm" title={k.keyHash}>
                      <span aria-hidden="true">{copy.shortKey(k.keyHash)}</span>
                      <span className="sr-only">{k.keyHash}</span>
                    </span>
                    {since && (
                      <span className="text-xs text-muted-foreground">
                        {copy.LINKED_SINCE} {since}
                      </span>
                    )}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-10 shrink-0 self-end text-destructive hover:text-destructive sm:self-auto"
                    onClick={() => onUnlink(k.keyHash)}
                  >
                    {copy.UNLINK}
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

type Problem =
  | { kind: 'payment_method' }
  | { kind: 'region'; message: string }
  | { kind: 'attestation'; message: string }
  | { kind: 'error'; message: string };

function problemFromLinkError(error: unknown): Problem {
  if (isPaymentMethodRequired(error)) return { kind: 'payment_method' };
  const refusal = cardanoLinkRefusalOf(error);
  if (refusal === 'region_restricted') return { kind: 'region', message: describeOwnerLinkError(error) };
  if (refusal === 'attestation_required') return { kind: 'attestation', message: describeOwnerLinkError(error) };
  // Wallet-side failures (wrong network, cancelled, script address) have their own copy.
  if (error instanceof CardanoLinkApiError) return { kind: 'error', message: describeOwnerLinkError(error) };
  return { kind: 'error', message: describeCardanoError(error) };
}

function ProblemAlert({ problem }: { problem: Problem }) {
  if (problem.kind === 'payment_method') {
    return (
      <Alert>
        <AlertTitle>{copy.PAYMENT_METHOD_TITLE}</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          <p>{copy.PAYMENT_METHOD_BODY}</p>
          <Button asChild size="sm">
            <Link href={copy.ADD_PAYMENT_METHOD_PATH}>{copy.PAYMENT_METHOD_CTA}</Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <Alert variant="destructive">
      <AlertTitle>{problem.kind === 'region' ? copy.REGION_TITLE : copy.LINK_FAILED}</AlertTitle>
      <AlertDescription>{problem.message}</AlertDescription>
    </Alert>
  );
}

function WalletLogo({ icon }: { icon: string | null }) {
  // Wallet icons are data: URIs the extension provides; anything else is not loaded.
  if (icon && icon.startsWith('data:image/')) {
    return <img src={icon} alt="" className="h-8 w-8 shrink-0 rounded-md" />;
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted" aria-hidden="true">
      <WalletIcon className="h-4 w-4 text-muted-foreground" />
    </span>
  );
}

function LinkFlow({ hasLinked }: { hasLinked: boolean }) {
  const id = useId();
  const { toast } = useToast();
  const link = useLinkOwnerKey();
  const network = inferenceBalanceNetwork();
  const [wallets, setWallets] = useState<Cip30WalletInfo[] | null>(null);
  const [connectingKey, setConnectingKey] = useState<string | null>(null);
  const [connected, setConnected] = useState<ConnectedOwnerWallet | null>(null);
  const [attested, setAttested] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);

  const detect = useCallback(() => setWallets(detectCip30Wallets()), []);

  // The step's content is replaced, so the element that had focus is gone.
  // Focus goes to the new step's heading; not on first render, which would
  // pull the page down to this card.
  const chooseHeading = useRef<HTMLHeadingElement>(null);
  const confirmHeading = useRef<HTMLHeadingElement>(null);
  const stepShown = useRef<'choose' | 'confirm'>('choose');
  useEffect(() => {
    const step = connected ? 'confirm' : 'choose';
    if (step === stepShown.current) return;
    stepShown.current = step;
    (step === 'confirm' ? confirmHeading : chooseHeading).current?.focus();
  }, [connected]);

  useEffect(() => {
    detect();
    const timers = REDETECT_DELAYS_MS.map((ms) => setTimeout(detect, ms));
    return () => timers.forEach(clearTimeout);
  }, [detect]);

  async function onChoose(wallet: Cip30WalletInfo) {
    setProblem(null);
    setConnectingKey(wallet.key);
    try {
      setConnected(await connectOwnerWallet(wallet.key, network));
    } catch (error) {
      setProblem({ kind: 'error', message: describeCardanoError(error) });
    } finally {
      setConnectingKey(null);
    }
  }

  function onReset() {
    setConnected(null);
    setProblem(null);
    link.reset();
  }

  async function onSign() {
    if (!connected || !attested) return;
    setProblem(null);
    try {
      const linked = await link.mutateAsync({ connected, notUsCaPerson: true });
      toast({ title: copy.LINKED_OK, description: copy.shortKey(linked.keyHash) });
      setConnected(null);
      setAttested(false);
    } catch (error) {
      setProblem(problemFromLinkError(error));
    }
  }

  const regionBlocked = problem?.kind === 'region';
  const names = wallets ?? [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{hasLinked ? copy.LINK_ANOTHER_TITLE : copy.LINK_TITLE}</CardTitle>
        <CardDescription className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.WALLET_SAFETY_NOTE}</span>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        {problem && problem.kind !== 'attestation' && <ProblemAlert problem={problem} />}

        {!regionBlocked && !connected && (
          <section aria-labelledby={`${id}-choose`} className="flex flex-col gap-3">
            <h3 id={`${id}-choose`} ref={chooseHeading} tabIndex={-1} className="text-sm font-semibold outline-none">{copy.STEP_CHOOSE}</h3>
            <p className="text-sm text-muted-foreground">
              {network === 'preprod' ? copy.NETWORK_NOTE_PREPROD : copy.NETWORK_NOTE_MAINNET}
            </p>
            {wallets === null ? (
              <p className="text-sm text-muted-foreground">{copy.DETECTING}</p>
            ) : names.length === 0 ? (
              <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed p-4">
                <div>
                  <p className="text-sm font-medium">{copy.NO_WALLETS_TITLE}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{copy.NO_WALLETS_BODY}</p>
                </div>
                <Button variant="outline" size="sm" className="h-10" onClick={detect}>
                  {copy.CHECK_AGAIN}
                </Button>
              </div>
            ) : (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {names.map((w) => (
                  <li key={w.key}>
                    <Button
                      variant="outline"
                      className="h-14 w-full justify-start gap-3 px-3 text-left"
                      disabled={connectingKey !== null}
                      onClick={() => onChoose(w)}
                    >
                      <WalletLogo icon={w.icon} />
                      <span className="truncate">{connectingKey === w.key ? copy.CONNECTING : w.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {!regionBlocked && connected && (
          <section aria-labelledby={`${id}-confirm`} className="flex flex-col gap-4">
            <h3 id={`${id}-confirm`} ref={confirmHeading} tabIndex={-1} className="text-sm font-semibold outline-none">{copy.STEP_CONFIRM}</h3>
            <div className="flex flex-col gap-1 rounded-lg border bg-muted/30 p-4">
              <span className="text-xs text-muted-foreground">{copy.CONNECTED_AS}</span>
              <span className="break-all font-mono text-sm">{connected.address}</span>
              <span className="text-xs text-muted-foreground">{copy.SAME_ADDRESS_NOTE}</span>
            </div>
            <p className="text-sm text-muted-foreground">{copy.READ_BEFORE_SIGNING}</p>

            <div className="flex items-start gap-3">
              <Checkbox
                id={`${id}-attest`}
                checked={attested}
                onCheckedChange={(v) => setAttested(v === true)}
                aria-invalid={problem?.kind === 'attestation'}
                aria-describedby={problem?.kind === 'attestation' ? `${id}-attest-error` : undefined}
                className="mt-0.5 h-5 w-5"
              />
              <Label htmlFor={`${id}-attest`} className="text-sm font-normal leading-snug">
                {copy.ATTESTATION_LABEL}
              </Label>
            </div>
            {problem?.kind === 'attestation' && (
              <p id={`${id}-attest-error`} role="alert" className="text-sm text-destructive">{problem.message}</p>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="ghost" className="h-11 sm:h-10" onClick={onReset} disabled={link.isPending}>
                {copy.USE_ANOTHER_WALLET}
              </Button>
              <Button className="h-11 sm:h-10" onClick={onSign} disabled={!attested || link.isPending}>
                {link.isPending ? copy.SIGNING : copy.SIGN_AND_LINK}
              </Button>
            </div>
          </section>
        )}
      </CardContent>
    </Card>
  );
}

export function InferenceBalancePanel() {
  const { toast } = useToast();
  const balance = useInferenceBalance();
  const keys = useLinkedOwnerKeys();
  const unlink = useUnlinkOwnerKey();
  const [toUnlink, setToUnlink] = useState<string | null>(null);

  async function onConfirmUnlink() {
    const target = toUnlink;
    setToUnlink(null);
    if (!target) return;
    try {
      await unlink.mutateAsync(target);
      toast({ title: copy.UNLINKED, description: copy.shortKey(target) });
    } catch (error) {
      toast({ title: copy.UNLINK_FAILED, description: describeOwnerUnlinkError(error), variant: 'destructive' });
    }
  }

  // The backend answers 404 for an account it has not switched on: nothing can be linked.
  const off = !balance.isLoading && !balance.isError && balance.data === null;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">{copy.PAGE_TITLE}</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">{copy.PAGE_DESCRIPTION}</p>
      </div>

      <BalanceCard balance={balance.data} isLoading={balance.isLoading} isError={balance.isError} />

      {!off && (
        <>
          <LinkedKeys keys={keys.data} isLoading={keys.isLoading} isError={keys.isError} onUnlink={setToUnlink} />
          <LinkFlow hasLinked={(keys.data?.length ?? 0) > 0} />
        </>
      )}

      <AlertDialog open={toUnlink !== null} onOpenChange={(open) => !open && setToUnlink(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{copy.UNLINK_TITLE}</AlertDialogTitle>
            <AlertDialogDescription>
              {toUnlink && <span className="mb-2 block break-all font-mono text-xs">{toUnlink}</span>}
              {copy.UNLINK_BODY}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{copy.CANCEL}</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirmUnlink} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {copy.UNLINK}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
