"use client";

// One deposit: change its AI share, or withdraw. Both follow the pattern
// behind every money action (fill in, review, sign), and both stop before
// "sign": this page builds no transaction and sends nothing.
//
// Withdraw is always on the page, never hidden and never switched off by a
// pause: the way out stays visible.
import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { dollarsToMicros, formatBps, formatDollars } from '@/lib/vault/amounts';
import type { Position, VaultModel } from '@/lib/vault/types';
import { useModels, usePositions, useVaults } from '@/lib/vault/use-vault';
import { freeToWithdrawMicros, withdrawProblem } from '@/lib/vault/withdraw';
import { AccessNote, useMoneyAccess, type MoneyAccess } from './access';
import * as copy from './copy';
import { LoadFailed, LoadingRows } from './parts';
import { ACCENT_BUTTON, LABEL, PageHeader, Panel, PLAIN_BUTTON, TEXT_LINK } from './ui';

const FIELD =
  'min-h-11 w-full rounded-lg border border-foreground/40 bg-background px-4 text-base focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground';
const SHARE_STEP_BPS = 500;

/** Says nothing was sent, in the three parts every error has, and takes the focus. */
function NotSent({ onBack }: { onBack: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div ref={box} tabIndex={-1} role="alert" className="flex flex-col gap-2 rounded-xl border-2 border-foreground p-4 outline-none">
      <p className="font-bold">{copy.ACTION_NOT_SENT_TITLE}</p>
      <p className="text-sm">{copy.ACTION_NOT_SENT_BODY}</p>
      <button type="button" className={PLAIN_BUTTON} onClick={onBack}>
        {copy.BACK_TO_FORM}
      </button>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0">
      <dt className="text-muted-foreground">
        {label}
        {note && <span className="block text-sm">{note}</span>}
      </dt>
      <dd className="text-right font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

function ChangeShare({ position, models, access, noteId }: { position: Position; models: VaultModel[]; access: MoneyAccess; noteId: string }) {
  const [shareBps, setShareBps] = useState(position.inferenceBps);
  const [modelId, setModelId] = useState(position.model ?? models[0]?.id ?? '');
  const [notSent, setNotSent] = useState(false);
  const shareId = useId();
  const modelFieldId = useId();
  const wantsAi = shareBps > 0;
  const model = models.find((m) => m.id === modelId) ?? null;
  const unchanged = shareBps === position.inferenceBps && (!wantsAi || modelId === position.model);
  const blocked = access !== 'allowed';

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked || unchanged || (wantsAi && !model)) return;
    setNotSent(true);
  }

  return (
    <Panel>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <h2 className="text-xl font-bold">{copy.SHARE_TITLE}</h2>
        <dl>
          <Figure label={copy.SHARE_NOW} value={formatBps(position.inferenceBps)} />
        </dl>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor={shareId} className={LABEL}>{copy.SHARE_NEW}</label>
            <span className="text-2xl font-extrabold tabular-nums">{formatBps(shareBps)}</span>
          </div>
          <input
            id={shareId}
            type="range"
            min={0}
            max={10_000}
            step={SHARE_STEP_BPS}
            value={shareBps}
            onChange={(e) => {
              setShareBps(Number(e.target.value));
              setNotSent(false);
            }}
            aria-valuetext={formatBps(shareBps)}
            className="h-11 w-full accent-red-600"
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>{copy.SHARE_SCALE_LOW}</span>
            <span>{copy.SHARE_SCALE_HIGH}</span>
          </div>
        </div>
        {wantsAi &&
          (models.length === 0 ? (
            <p role="alert" className="text-sm font-semibold">{copy.NO_MODELS}</p>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor={modelFieldId} className={LABEL}>{copy.FIELD_MODEL}</label>
              <select id={modelFieldId} className={FIELD} value={modelId} onChange={(e) => setModelId(e.target.value)}>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
          ))}
        <p className="text-sm text-muted-foreground">{unchanged ? copy.SHARE_UNCHANGED : copy.SHARE_EFFECT}</p>
        <button
          type="submit"
          className={PLAIN_BUTTON}
          disabled={!blocked && (unchanged || (wantsAi && !model))}
          aria-disabled={blocked || undefined}
          aria-describedby={blocked ? noteId : undefined}
        >
          {copy.REVIEW_SHARE_CHANGE}
        </button>
        {notSent && <NotSent onBack={() => setNotSent(false)} />}
      </form>
    </Panel>
  );
}

function Withdraw({ position, access, noteId }: { position: Position; access: MoneyAccess; noteId: string }) {
  const [typed, setTyped] = useState('');
  const [pressed, setPressed] = useState(false);
  const [notSent, setNotSent] = useState(false);
  const amountId = useId();
  const problemId = useId();
  const free = freeToWithdrawMicros(position);
  const amountMicros = dollarsToMicros(typed);
  const problem = withdrawProblem(amountMicros, position);
  const showProblem = problem !== null && (pressed || (typed !== '' && problem !== 'empty'));
  const blocked = access !== 'allowed';

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked) return;
    setPressed(true);
    if (problem) return;
    setNotSent(true);
  }

  /** The free amount as typed dollars, exact to the millionth. */
  function fillAll() {
    const whole = BigInt(free) / BigInt(1_000_000);
    const fraction = (BigInt(free) % BigInt(1_000_000)).toString().padStart(6, '0').replace(/0+$/, '');
    setTyped(fraction ? `${whole}.${fraction}` : whole.toString());
    setNotSent(false);
  }

  return (
    <Panel>
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <h2 className="text-xl font-bold">{copy.WITHDRAW_TITLE}</h2>
        <dl>
          <Figure label={copy.WITHDRAW_FREE} value={formatDollars(free)} />
          {position.lockedMicros !== '0' && (
            <Figure label={copy.WITHDRAW_LOCKED} note={copy.WITHDRAW_LOCKED_NOTE} value={formatDollars(position.lockedMicros)} />
          )}
          {position.withdrawingMicros !== '0' && (
            <Figure label={copy.WITHDRAW_LEAVING} value={formatDollars(position.withdrawingMicros)} />
          )}
        </dl>
        <div className="flex flex-col gap-2">
          <label htmlFor={amountId} className={LABEL}>{copy.WITHDRAW_AMOUNT}</label>
          <div className="flex flex-wrap items-center gap-3">
            <input
              id={amountId}
              className={`${FIELD} flex-1 text-xl font-bold tabular-nums`}
              inputMode="decimal"
              autoComplete="off"
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setNotSent(false);
              }}
              aria-invalid={showProblem}
              aria-describedby={showProblem ? problemId : undefined}
            />
            <button type="button" className={PLAIN_BUTTON} onClick={fillAll}>
              {copy.WITHDRAW_ALL}
            </button>
          </div>
          {showProblem && problem && (
            <p id={problemId} role="alert" className="text-sm font-semibold">{copy.WITHDRAW_PROBLEM[problem]}</p>
          )}
        </div>
        <p className="text-sm text-muted-foreground">{copy.WITHDRAW_TIMING}</p>
        <button type="submit" className={ACCENT_BUTTON} aria-disabled={blocked || undefined} aria-describedby={blocked ? noteId : undefined}>
          {copy.REVIEW_WITHDRAW_BUTTON}
        </button>
        {notSent && <NotSent onBack={() => setNotSent(false)} />}
      </form>
    </Panel>
  );
}

export function ManageDeposit({ id }: { id: string }) {
  const positions = usePositions();
  const vaults = useVaults();
  const models = useModels();
  const access = useMoneyAccess();
  const noteId = useId();
  const loads = [positions, vaults, models];
  const position = positions.data?.find((p) => p.id === id);
  const vaultName = position ? (vaults.data?.find((v) => v.id === position.vaultId)?.name ?? copy.unknownVault(position.vaultId)) : null;

  return (
    <>
      <PageHeader title={copy.MANAGE_TITLE} intro={vaultName ? copy.manageIntro(vaultName) : copy.YOUR_DEPOSITS_INTRO} />
      {loads.some((load) => load.isPending) ? (
        <LoadingRows />
      ) : loads.some((load) => load.isError) ? (
        <LoadFailed onRetry={() => loads.forEach((load) => void load.refetch())} />
      ) : !position ? (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{copy.DEPOSIT_NOT_FOUND_TITLE}</h2>
          <p className="text-muted-foreground">{copy.DEPOSIT_NOT_FOUND_BODY}</p>
          <Link href="/vault/deposits" className={TEXT_LINK}>{copy.BACK_TO_DEPOSITS}</Link>
        </Panel>
      ) : (
        <>
          <AccessNote id={noteId} />
          <div className="grid grid-cols-1 gap-8 xl:grid-cols-2">
            <ChangeShare position={position} models={models.data ?? []} access={access} noteId={noteId} />
            <Withdraw position={position} access={access} noteId={noteId} />
          </div>
        </>
      )}
    </>
  );
}
