"use client";

// New deposit (key-screens design, screen 3): the "fill in" and "review"
// steps of the one pattern behind every money action.
//
// The "sign" step is NOT connected: this page builds no transaction and
// sends nothing. Pressing the main button says so, in the three parts every
// error has (what happened, whether money moved, what to do next), and
// keeps what was typed.
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { dollarsToMicros, formatBps, formatCount, formatDollars, formatDollarsShort } from '@/lib/vault/amounts';
import { amountProblem, estimateDeposit, roomLeft } from '@/lib/vault/estimate';
import type { Vault, VaultModel } from '@/lib/vault/types';
import { useModels, useVaults } from '@/lib/vault/use-vault';
import { AccessNote, useMoneyAccess } from './access';
import * as copy from './copy';
import { LoadFailed, LoadingRows } from './parts';
import { ACCENT_BUTTON, LABEL, PageHeader, Panel, PLAIN_BUTTON, TEXT_LINK } from './ui';

const FIELD =
  'min-h-11 w-full rounded-lg border border-foreground/40 bg-background px-4 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground';
const SHARE_STEP_BPS = 500;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function Form({ vaults, models, firstVaultId }: { vaults: Vault[]; models: VaultModel[]; firstVaultId: string | null }) {
  const open = vaults.filter((vault) => vault.status === 'open');
  const [vaultId, setVaultId] = useState(() => (open.some((v) => v.id === firstVaultId) ? firstVaultId : open[0]?.id) ?? '');
  const [typed, setTyped] = useState('');
  const [shareBps, setShareBps] = useState(10_000);
  const [modelId, setModelId] = useState(models[0]?.id ?? '');
  const [acknowledged, setAcknowledged] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [notSent, setNotSent] = useState(false);
  const ids = { vault: useId(), amount: useId(), hint: useId(), problem: useId(), share: useId(), model: useId(), ack: useId() };
  const notice = useRef<HTMLDivElement>(null);
  const access = useMoneyAccess();
  const blocked = access !== 'allowed';
  const accessNoteId = useId();

  useEffect(() => {
    if (notSent) notice.current?.focus();
  }, [notSent]);

  const vault = open.find((v) => v.id === vaultId);
  if (!vault) return <Panel>{copy.NO_OPEN_VAULT}</Panel>;

  const model = models.find((m) => m.id === modelId) ?? null;
  const amountMicros = dollarsToMicros(typed);
  const problem = amountProblem(amountMicros, vault);
  const estimate = amountMicros && !problem ? estimateDeposit(amountMicros, vault, shareBps, model) : null;
  const room = roomLeft(vault);
  const showProblem = problem !== null && (pressed || (typed !== '' && problem !== 'empty'));
  const wantsAi = shareBps > 0;

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked) return;
    setPressed(true);
    if (problem || !acknowledged || (wantsAi && !model)) return;
    // Nothing is built or sent: signing is not connected.
    setNotSent(true);
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Panel className="flex min-w-0 flex-col gap-6">
        <ol aria-label={copy.FLOW_LABEL} className="flex flex-wrap gap-2 text-sm">
          {copy.FLOW_STEPS.map((step, index) => (
            <li key={step} className="rounded-full border px-3 py-1 text-muted-foreground">
              {index + 1} {step}
            </li>
          ))}
        </ol>

        {open.length > 1 && (
          <div className="flex flex-col gap-2">
            <label htmlFor={ids.vault} className={LABEL}>{copy.FIELD_VAULT}</label>
            <select id={ids.vault} className={FIELD} value={vault.id} onChange={(e) => setVaultId(e.target.value)}>
              {open.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <label htmlFor={ids.amount} className={LABEL}>{copy.FIELD_AMOUNT}</label>
          <div className="flex items-center gap-3">
            <input
              id={ids.amount}
              className={`${FIELD} text-2xl font-bold tabular-nums`}
              inputMode="decimal"
              autoComplete="off"
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setNotSent(false);
              }}
              aria-invalid={showProblem}
              aria-describedby={showProblem ? `${ids.hint} ${ids.problem}` : ids.hint}
            />
            <span className="font-semibold">{vault.depositAsset}</span>
          </div>
          <p id={ids.hint} className="text-sm text-muted-foreground">
            {copy.amountHint(formatDollarsShort(vault.minDepositMicros), room === null ? null : formatDollarsShort(room))}
          </p>
          {showProblem && problem && (
            <p id={ids.problem} role="alert" className="text-sm font-semibold">{copy.AMOUNT_PROBLEM[problem]}</p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor={ids.share} className={LABEL}>{copy.FIELD_SHARE}</label>
            <span className="text-2xl font-extrabold tabular-nums">{formatBps(shareBps)}</span>
          </div>
          <input
            id={ids.share}
            type="range"
            min={0}
            max={10_000}
            step={SHARE_STEP_BPS}
            value={shareBps}
            onChange={(e) => setShareBps(Number(e.target.value))}
            aria-valuetext={formatBps(shareBps)}
            className="h-11 w-full accent-red-600"
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>{copy.SHARE_SCALE_LOW}</span>
            <span>{copy.SHARE_SCALE_HIGH}</span>
          </div>
        </div>

        {estimate ? (
          <div className="flex flex-col gap-3" aria-live="polite">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-4">
                <dt className={LABEL}>{copy.EST_AS_AI}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{formatDollars(estimate.asAiMicros)}</dd>
                <dd className="text-sm text-muted-foreground">
                  {estimate.approxRequests === null ? copy.NO_REQUEST_ESTIMATE : copy.aboutRequests(formatCount(estimate.approxRequests))}
                </dd>
              </div>
              <div className="rounded-xl border p-4">
                <dt className={LABEL}>{copy.EST_AS_CASH}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{formatDollars(estimate.asCashMicros)}</dd>
                <dd className="text-sm text-muted-foreground">{copy.claimableIn(vault.depositAsset)}</dd>
              </div>
            </dl>
            {vault.lastCycleRate && (
              <p className="text-sm text-muted-foreground">
                {copy.estimateBasis(formatDollars(vault.lastCycleRate.yieldMicros), formatDollarsShort(vault.lastCycleRate.perMicros))}
              </p>
            )}
          </div>
        ) : (
          !vault.lastCycleRate && <p className="text-sm text-muted-foreground">{copy.NO_ESTIMATE}</p>
        )}

        {wantsAi && (
          <div className="flex flex-col gap-2">
            <label htmlFor={ids.model} className={LABEL}>{copy.FIELD_MODEL}</label>
            {models.length === 0 ? (
              <p role="alert" className="text-sm font-semibold">{copy.NO_MODELS}</p>
            ) : (
              <>
                <select id={ids.model} className={FIELD} value={modelId} onChange={(e) => setModelId(e.target.value)}>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
                <p className="text-sm text-muted-foreground">{copy.MODEL_NOTE}</p>
              </>
            )}
          </div>
        )}
      </Panel>

      <div className="flex flex-col gap-4">
        <Panel className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">{copy.REVIEW_TITLE}</h2>
          <dl>
            <Row label={copy.REVIEW_DEPOSIT} value={amountMicros && !problem ? `${formatDollars(amountMicros)} ${vault.depositAsset}` : copy.NOT_SET} />
            <Row label={copy.REVIEW_SHARE} value={formatBps(shareBps)} />
            <Row label={copy.REVIEW_AI_FEE} value={formatBps(vault.fees.aiBps)} />
            <Row label={copy.REVIEW_NETWORK_FEE} value={copy.REVIEW_NETWORK_FEE_VALUE} />
            <Row label={copy.REVIEW_FIRST_CREDIT} value={copy.REVIEW_FIRST_CREDIT_VALUE} />
            <Row label={copy.REVIEW_WITHDRAW} value={copy.REVIEW_WITHDRAW_VALUE} />
          </dl>
          <div className="flex items-start gap-3">
            <input
              id={ids.ack}
              type="checkbox"
              className="mt-1 h-5 w-5 shrink-0 accent-red-600"
              checked={acknowledged}
              onChange={(e) => setAcknowledged(e.target.checked)}
              aria-invalid={pressed && !acknowledged}
            />
            <label htmlFor={ids.ack} className="text-sm">{copy.ACKNOWLEDGE}</label>
          </div>
          <AccessNote id={accessNoteId} />
          <button
            type="submit"
            className={ACCENT_BUTTON}
            disabled={!blocked && (!acknowledged || (wantsAi && !model))}
            aria-disabled={blocked || undefined}
            aria-describedby={blocked ? accessNoteId : undefined}
          >
            {copy.REVIEW_AND_SIGN}
          </button>
          <p className="text-sm text-muted-foreground">{copy.KEYS_NOTE}</p>
          {notSent && (
            <div ref={notice} tabIndex={-1} role="alert" className="flex flex-col gap-2 rounded-xl border-2 border-foreground p-4 outline-none">
              <p className="font-bold">{copy.SIGN_NOT_READY_TITLE}</p>
              <p className="text-sm">{copy.SIGN_NOT_READY_BODY}</p>
              <button type="button" className={PLAIN_BUTTON} onClick={() => setNotSent(false)}>
                {copy.BACK_TO_FORM}
              </button>
            </div>
          )}
        </Panel>
        <Panel className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{copy.MONEY_TITLE}</h2>
          <p className="text-muted-foreground">{copy.MONEY_BODY}</p>
          <Link href={`/vault/${vault.id}`} className={TEXT_LINK}>{copy.SEE_VAULT_PAGE}</Link>
        </Panel>
      </div>
    </form>
  );
}

export function NewDeposit({ vaultId }: { vaultId: string | null }) {
  const vaults = useVaults();
  const models = useModels();
  const chosen = vaults.data?.find((vault) => vault.id === vaultId && vault.status === 'open');
  return (
    <>
      <PageHeader
        title={copy.DEPOSIT_TITLE}
        intro={chosen ? copy.depositIntro(chosen.name, chosen.curator) : copy.DEPOSIT_INTRO_NONE}
      />
      {vaults.isPending || models.isPending ? (
        <LoadingRows />
      ) : vaults.isError || models.isError ? (
        <LoadFailed
          onRetry={() => {
            void vaults.refetch();
            void models.refetch();
          }}
        />
      ) : (
        <Form vaults={vaults.data} models={models.data} firstVaultId={vaultId} />
      )}
    </>
  );
}
