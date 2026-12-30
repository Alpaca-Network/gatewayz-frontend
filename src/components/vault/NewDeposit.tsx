"use client";

// New deposit (key-screens design, screen 3): the "fill in" and "review"
// steps of the one pattern behind every money action.
//
// The "sign" step is NOT connected: this page builds no transaction and
// sends nothing. Pressing the main button says so, in the three parts every
// error has (what happened, whether money moved, what to do next), and
// keeps what was typed.
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { dollarsToMicros, formatBps, formatCount, formatDollars, formatDollarsOwedShort, formatDollarsShort, formatDollarsSigned } from '@/lib/vault/amounts';
import { amountProblem, estimateDeposit, roomLeft } from '@/lib/vault/estimate';
import { notReadyFor } from '@/lib/vault/ready';
import type { Onboarding, Vault, VaultModel } from '@/lib/vault/types';
import { useModels, useOnboarding, useVault, useVaults } from '@/lib/vault/use-vault';
import { AccessNote, useMoneyAccess } from './access';
import * as copy from './copy';
import { LendFacts } from './LendFacts';
import { formatDate, LoadFailed, LoadingRows, NotSent } from './parts';
import { ShareSlider } from './ShareSlider';
import { ACCENT_BUTTON, Acknowledge, FIELD, LABEL, PageHeader, Panel, PLAIN_BUTTON, TOUCH_LINK } from './ui';

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0">
      <dt className="text-foreground/65">{label}</dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

interface FormProps {
  vaults: Vault[];
  models: VaultModel[];
  firstVaultId: string | null;
  /** Null when the getting-started state could not be loaded: then nothing can be sent. */
  onboarding: Onboarding | null;
}

/** The lending figures of the chosen credit vault. They must be on screen before anyone lends. */
function useLendFacts(vault: Vault | undefined) {
  const lend = vault?.kind === 'lend';
  const detail = useVault(lend && vault ? vault.id : '');
  if (!lend) return { needed: false, pool: null } as const;
  return { needed: true, pool: detail.data?.pool ?? null, failed: detail.isError || detail.data === null, retry: () => void detail.refetch() } as const;
}

function Form({ vaults, models, firstVaultId, onboarding }: FormProps) {
  const open = vaults.filter((vault) => vault.status === 'open');
  const [vaultId, setVaultId] = useState(() => (open.some((v) => v.id === firstVaultId) ? firstVaultId : open[0]?.id) ?? '');
  const [typed, setTyped] = useState('');
  const [shareBps, setShareBps] = useState(10_000);
  const [modelId, setModelId] = useState(models[0]?.id ?? '');
  const [acknowledged, setAcknowledged] = useState(false);
  const [acknowledgedLoss, setAcknowledgedLoss] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [notSent, setNotSent] = useState(false);
  const ids = {
    vault: useId(), amount: useId(), hint: useId(), problem: useId(), share: useId(), model: useId(), modelNote: useId(),
    ack: useId(), ackLoss: useId(), ready: useId(), risks: useId(), lossRule: useId(), ackHint: useId(),
  };
  const amountField = useRef<HTMLInputElement>(null);
  const mainButton = useRef<HTMLButtonElement>(null);
  const access = useMoneyAccess();
  const accessNoteId = useId();
  const lend = useLendFacts(open.find((v) => v.id === vaultId));

  const vault = open.find((v) => v.id === vaultId);
  if (!vault) return <Panel>{copy.NO_OPEN_VAULT}</Panel>;

  const model = models.find((m) => m.id === modelId) ?? null;
  const amountMicros = dollarsToMicros(typed);
  const problem = amountProblem(amountMicros, vault);
  const estimate = amountMicros && !problem ? estimateDeposit(amountMicros, vault, shareBps, model) : null;
  const room = roomLeft(vault);
  const full = problem === 'at_cap';
  const showProblem = problem !== null && (full || pressed || (typed !== '' && problem !== 'empty'));
  const wantsAi = shareBps > 0;
  // What the account still has to do first. Unknown counts as not ready.
  const notReady = onboarding ? notReadyFor(onboarding, amountMicros) : null;
  const readyKnown = onboarding !== null;
  // A lender must have the lending figures and the loss rule in front of them.
  const lendBlocked = lend.needed && lend.pool === null;
  const blocked = access !== 'allowed' || !readyKnown || notReady !== null || lendBlocked;
  const missingAck = !acknowledged || (lend.needed && !acknowledgedLoss);
  const describedBy = [access !== 'allowed' ? accessNoteId : null, !readyKnown || notReady ? ids.ready : null].filter(Boolean).join(' ');

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked) return;
    setPressed(true);
    if (problem) {
      // The message is beside the field; the keyboard goes to the field it is about.
      amountField.current?.focus();
      return;
    }
    if (missingAck || (wantsAi && !model)) return;
    // Nothing is built or sent: signing is not connected.
    setNotSent(true);
  }

  /** Closing the notice puts the keyboard back on the button that opened it, not nowhere. */
  function backToForm() {
    setNotSent(false);
    mainButton.current?.focus();
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col gap-6">
      {lend.needed &&
        (lend.pool ? (
          <LendFacts pool={lend.pool} totalDepositsMicros={vault.totalDepositsMicros} ruleId={ids.lossRule} />
        ) : lend.failed ? (
          <Panel className="flex flex-col gap-3">
            <p role="alert" className="font-semibold">{copy.LEND_FACTS_FAILED}</p>
            <button type="button" className={PLAIN_BUTTON} onClick={lend.retry}>{copy.TRY_AGAIN}</button>
          </Panel>
        ) : (
          <LoadingRows rows={1} />
        ))}
      <Panel className="flex min-w-0 flex-col gap-6">
        {/* The list gives each step its number; the drawn number is for the eye only. */}
        <ol role="list" aria-label={copy.FLOW_LABEL} className="flex flex-wrap gap-2 text-sm">
          {copy.FLOW_STEPS.map((step, index) => (
            <li key={step} className="rounded-full border px-3 py-1 text-foreground/65">
              <span aria-hidden="true">{index + 1} </span>
              {step}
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
          <div className="flex items-baseline gap-2">
            <label htmlFor={ids.amount} className={LABEL}>{copy.FIELD_AMOUNT}</label>
            {/* For the eye. A screen reader gets "required" from the field itself. */}
            <span aria-hidden="true" className={LABEL}>({copy.REQUIRED})</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              id={ids.amount}
              ref={amountField}
              className={`${FIELD} min-w-0 text-2xl font-bold tabular-nums`}
              inputMode="decimal"
              autoComplete="off"
              required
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
          <p id={ids.hint} className="text-sm text-foreground/65">
            {copy.amountHint(formatDollarsOwedShort(vault.minDepositMicros), room === null ? null : formatDollarsShort(room))}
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
          <ShareSlider id={ids.share} bps={shareBps} onChange={setShareBps} />
        </div>

        {/* Always on the page, so a new estimate is read out; read whole, so each figure comes with its label. */}
        <div aria-live="polite" aria-atomic="true">
          {estimate && (
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border p-4">
                <dt className={LABEL}>{copy.EST_AS_AI}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{formatDollars(estimate.asAiMicros)}</dd>
                <dd className="text-sm text-foreground/65">
                  {estimate.approxRequests === null ? copy.NO_REQUEST_ESTIMATE : copy.aboutRequests(formatCount(estimate.approxRequests))}
                </dd>
              </div>
              <div className="rounded-xl border p-4">
                <dt className={LABEL}>{copy.EST_AS_CASH}</dt>
                <dd className="text-2xl font-extrabold tabular-nums">{formatDollars(estimate.asCashMicros)}</dd>
                <dd className="text-sm text-foreground/65">{copy.claimableIn(vault.depositAsset)}</dd>
              </div>
            </dl>
          )}
        </div>
        {estimate && vault.lastCycleRate && (
          <p className="text-sm text-foreground/65">
            {copy.estimateBasis(formatDollars(vault.lastCycleRate.yieldMicros), formatDollarsShort(vault.lastCycleRate.perMicros))}
          </p>
        )}
        {!estimate && !vault.lastCycleRate && <p className="text-sm text-foreground/65">{copy.NO_ESTIMATE}</p>}

        {wantsAi &&
          (models.length === 0 ? (
            // No field to label: the question is said with the reason there is nothing to choose.
            <div className="flex flex-col gap-2">
              <p className={LABEL}>{copy.FIELD_MODEL}</p>
              <p role="alert" className="text-sm font-semibold">{copy.NO_MODELS}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor={ids.model} className={LABEL}>{copy.FIELD_MODEL}</label>
              <select id={ids.model} className={FIELD} value={modelId} onChange={(e) => setModelId(e.target.value)} aria-describedby={ids.modelNote}>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <p id={ids.modelNote} className="text-sm text-foreground/65">{copy.MODEL_NOTE}</p>
            </div>
          ))}
      </Panel>
      </div>

      <div className="flex flex-col gap-4">
        <Panel className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">{copy.REVIEW_TITLE}</h2>
          <dl>
            <Row label={copy.REVIEW_DEPOSIT} value={amountMicros && !problem ? `${formatDollarsSigned(amountMicros)} ${vault.depositAsset}` : copy.NOT_SET} />
            <Row label={copy.REVIEW_SHARE} value={formatBps(shareBps)} />
            <Row label={copy.REVIEW_AI_FEE} value={formatBps(vault.fees.aiBps)} />
            <Row label={copy.REVIEW_NETWORK_FEE} value={copy.REVIEW_NETWORK_FEE_VALUE} />
            <Row label={copy.REVIEW_FIRST_CREDIT} value={copy.REVIEW_FIRST_CREDIT_VALUE} />
            <Row label={copy.REVIEW_WITHDRAW} value={copy.REVIEW_WITHDRAW_VALUE} />
          </dl>
          {/* What can go wrong, in plain words, before the box that says it was read. */}
          <div id={ids.risks} className="flex flex-col gap-1 rounded-xl border-2 border-foreground p-4">
            <h3 className="font-bold">{copy.RISKS_TITLE}</h3>
            <p className="text-sm">{copy.RISKS_BODY}</p>
          </div>
          {lend.needed && (
            <Acknowledge
              id={ids.ackLoss}
              label={copy.ACKNOWLEDGE_LOSS}
              checked={acknowledgedLoss}
              onChange={setAcknowledgedLoss}
              describedBy={lend.pool ? ids.lossRule : undefined}
              invalid={pressed && !acknowledgedLoss}
            />
          )}
          <Acknowledge
            id={ids.ack}
            label={copy.ACKNOWLEDGE}
            checked={acknowledged}
            onChange={setAcknowledged}
            describedBy={ids.risks}
            invalid={pressed && !acknowledged}
          />
          <AccessNote id={accessNoteId} />
          {(!readyKnown || notReady) && (
            <div id={ids.ready} role="note" className="flex flex-col gap-2 rounded-xl border-2 border-foreground p-4 text-sm">
              <p className="font-semibold">{notReady ? copy.NOT_READY[notReady] : copy.NOT_READY_UNKNOWN}</p>
              <Link href="/vault/start" className={`self-start ${TOUCH_LINK}`}>{copy.NOT_READY_LINK}</Link>
            </div>
          )}
          <button
            ref={mainButton}
            type="submit"
            className={ACCENT_BUTTON}
            disabled={!blocked && (missingAck || (wantsAi && !model))}
            aria-disabled={blocked || undefined}
            aria-describedby={describedBy || undefined}
          >
            {copy.REVIEW_AND_SIGN}
          </button>
          {!blocked && missingAck && (
            <p id={ids.ackHint} className="text-sm font-semibold">{lend.needed ? copy.ACK_NEEDED.both : copy.ACK_NEEDED.one}</p>
          )}
          <p className="text-sm text-foreground/65">{copy.KEYS_NOTE}</p>
          {notSent && <NotSent title={copy.SIGN_NOT_READY_TITLE} body={copy.SIGN_NOT_READY_BODY} onBack={backToForm} />}
        </Panel>
        <Panel className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{copy.MONEY_TITLE}</h2>
          <p className="text-foreground/65">{copy.MONEY_BODY}</p>
          <Link href={`/vault/${vault.id}`} className={`self-start ${TOUCH_LINK}`}>{copy.SEE_VAULT_PAGE}</Link>
        </Panel>
      </div>
    </form>
  );
}

export function NewDeposit({ vaultId }: { vaultId: string | null }) {
  const vaults = useVaults();
  const models = useModels();
  const onboarding = useOnboarding();
  const asked = vaults.data?.find((vault) => vault.id === vaultId);
  const chosen = asked?.status === 'open' ? asked : undefined;
  return (
    <>
      <PageHeader
        title={chosen?.kind === 'lend' ? copy.LEND_TITLE : copy.DEPOSIT_TITLE}
        intro={chosen ? copy.depositIntro(chosen.name, chosen.curator) : copy.DEPOSIT_INTRO_NONE}
      />
      {asked?.status === 'paused' && (
        <p role="status" className="rounded-xl border-2 border-foreground p-4 font-semibold">
          {copy.pausedNotice(asked.name, asked.pausedSince ? formatDate(asked.pausedSince, '') || null : null)}
        </p>
      )}
      {vaults.isPending || models.isPending || onboarding.isPending ? (
        <LoadingRows />
      ) : vaults.isError || models.isError ? (
        <LoadFailed
          onRetry={() => {
            void vaults.refetch();
            void models.refetch();
          }}
        />
      ) : (
        <Form vaults={vaults.data} models={models.data} firstVaultId={vaultId} onboarding={onboarding.data ?? null} />
      )}
    </>
  );
}
