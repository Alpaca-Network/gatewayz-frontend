"use client";

// One deposit: change its AI share, or withdraw. Both follow the pattern
// behind every money action (fill in, review, sign), and both stop before
// "sign": this page builds no transaction and sends nothing.
//
// Withdraw is always on the page, never hidden and never switched off by a
// pause: the way out stays visible.
import Link from 'next/link';
import { useId, useRef, useState } from 'react';
import { dollarsToMicros, formatBps, formatDollars } from '@/lib/vault/amounts';
import type { Position, VaultModel } from '@/lib/vault/types';
import { useModels, usePositions, useVaults } from '@/lib/vault/use-vault';
import { freeToWithdrawMicros, withdrawProblem } from '@/lib/vault/withdraw';
import { AccessNote, useMoneyAccess, type MoneyAccess } from './access';
import * as copy from './copy';
import { LoadFailed, LoadingRows, NotSent } from './parts';
import { ShareSlider } from './ShareSlider';
import { ACCENT_BUTTON, FIELD, LABEL, PageHeader, Panel, PLAIN_BUTTON, TOUCH_LINK } from './ui';

const notSentWords = { title: copy.ACTION_NOT_SENT_TITLE, body: copy.ACTION_NOT_SENT_BODY };

function Figure({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b py-2 last:border-b-0">
      <dt className="text-foreground/65">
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
  const effectId = useId();
  const button = useRef<HTMLButtonElement>(null);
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
          <ShareSlider
            id={shareId}
            bps={shareBps}
            onChange={(bps) => {
              setShareBps(bps);
              setNotSent(false);
            }}
          />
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
        <p id={effectId} className="text-sm text-foreground/65">{unchanged ? copy.SHARE_UNCHANGED : copy.SHARE_EFFECT}</p>
        <button
          ref={button}
          type="submit"
          className={PLAIN_BUTTON}
          disabled={!blocked && (unchanged || (wantsAi && !model))}
          aria-disabled={blocked || undefined}
          aria-describedby={blocked ? `${noteId} ${effectId}` : effectId}
        >
          {copy.REVIEW_SHARE_CHANGE}
        </button>
        {notSent && (
          <NotSent
            {...notSentWords}
            onBack={() => {
              setNotSent(false);
              button.current?.focus();
            }}
          />
        )}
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
  const timingId = useId();
  const field = useRef<HTMLInputElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const free = freeToWithdrawMicros(position);
  const amountMicros = dollarsToMicros(typed);
  const problem = withdrawProblem(amountMicros, position);
  const showProblem = problem !== null && (pressed || (typed !== '' && problem !== 'empty'));
  const blocked = access !== 'allowed';

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (blocked) return;
    setPressed(true);
    if (problem) {
      // The message is beside the field; the keyboard goes to the field it is about.
      field.current?.focus();
      return;
    }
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
          <div className="flex items-baseline gap-2">
            <label htmlFor={amountId} className={LABEL}>{copy.WITHDRAW_AMOUNT}</label>
            {/* For the eye. A screen reader gets "required" from the field itself. */}
            <span aria-hidden="true" className={LABEL}>({copy.REQUIRED})</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              id={amountId}
              ref={field}
              className={`${FIELD} min-w-0 flex-1 basis-40 text-xl font-bold tabular-nums`}
              inputMode="decimal"
              autoComplete="off"
              required
              value={typed}
              onChange={(e) => {
                setTyped(e.target.value);
                setNotSent(false);
              }}
              aria-invalid={showProblem}
              aria-describedby={showProblem ? `${problemId} ${timingId}` : timingId}
            />
            <button type="button" className={PLAIN_BUTTON} onClick={fillAll}>
              {copy.WITHDRAW_ALL}
            </button>
          </div>
          {showProblem && problem && (
            <p id={problemId} role="alert" className="text-sm font-semibold">{copy.WITHDRAW_PROBLEM[problem]}</p>
          )}
        </div>
        <p id={timingId} className="text-sm text-foreground/65">{copy.WITHDRAW_TIMING}</p>
        <button ref={button} type="submit" className={ACCENT_BUTTON} aria-disabled={blocked || undefined} aria-describedby={blocked ? noteId : undefined}>
          {copy.REVIEW_WITHDRAW_BUTTON}
        </button>
        {notSent && (
          <NotSent
            {...notSentWords}
            onBack={() => {
              setNotSent(false);
              button.current?.focus();
            }}
          />
        )}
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
          <p className="text-foreground/65">{copy.DEPOSIT_NOT_FOUND_BODY}</p>
          <Link href="/vault/deposits" className={`self-start ${TOUCH_LINK}`}>{copy.BACK_TO_DEPOSITS}</Link>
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
