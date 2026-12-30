"use client";

// Get started with Vault (key-screens design, screen 1): the six steps, how
// far the organization is, and what happens after the first deposit.
//
// The state of every step comes from the service. This screen decides
// nothing: it never marks a step done by itself.
import Link from 'next/link';
import { formatDollarsShort } from '@/lib/vault/amounts';
import { ONBOARDING_STEPS, type Onboarding, type OnboardingStepKey } from '@/lib/vault/types';
import { useOnboarding } from '@/lib/vault/use-vault';
import { cn } from '@/lib/utils';
import * as copy from './copy';
import { formatDate, LoadFailed, LoadingRows } from './parts';
import { ACCENT_BUTTON, PageHeader, Panel, Pill, PLAIN_BUTTON } from './ui';

function body(key: OnboardingStepKey, state: Onboarding): string {
  const done = state.steps[key] === 'done';
  switch (key) {
    case 'eligible':
      return done ? copy.STEP_ELIGIBLE_DONE : copy.STEP_ELIGIBLE_TODO;
    case 'terms':
      return done && state.terms
        ? copy.termsAccepted(formatDate(state.terms.acceptedAt, copy.NOT_SET), state.terms.version)
        : copy.STEP_TERMS_TODO;
    case 'wallet':
      return done && state.wallet ? copy.walletLinked(state.wallet) : copy.STEP_WALLET_TODO;
    case 'verification':
      return copy.verificationBody(formatDollarsShort(state.verificationAboveMicros));
    case 'first_deposit':
      return copy.STEP_DEPOSIT_BODY;
    case 'first_use':
      return copy.STEP_USE_BODY;
  }
}

/** The one action a "next" step offers, if this member may take it. */
function action(key: OnboardingStepKey, state: Onboarding) {
  if (state.steps[key] !== 'next' || !state.canMoveMoney) return null;
  if (key === 'wallet') {
    return (
      <Link href="/settings/inference-balance" className={PLAIN_BUTTON}>
        {copy.LINK_WALLET}
      </Link>
    );
  }
  if (key === 'first_deposit') {
    return (
      <Link href="/vault/deposits/new" className={ACCENT_BUTTON}>
        {copy.MAKE_A_DEPOSIT}
      </Link>
    );
  }
  return null;
}

function Step({ index, stepKey, state }: { index: number; stepKey: OnboardingStepKey; state: Onboarding }) {
  const stepState = state.steps[stepKey];
  const done = stepState === 'done';
  const next = stepState === 'next';
  const word =
    stepKey === 'verification' && stepState === 'not_needed'
      ? copy.onlyAbove(formatDollarsShort(state.verificationAboveMicros))
      : copy.STEP_STATE[stepState];
  return (
    <li className={cn('flex gap-4 rounded-2xl border p-5', next && 'border-2 border-foreground')}>
      <span
        aria-hidden="true"
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold',
          done && 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950',
          next && 'bg-red-600 text-white',
          !done && !next && 'border border-foreground/60 text-foreground/65',
        )}
      >
        {index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">{copy.STEP_TITLE[stepKey]}</h2>
          <Pill tone={done ? 'solid' : next ? 'accent' : 'outline'}>{word}</Pill>
        </div>
        <p className="text-foreground/65">{body(stepKey, state)}</p>
        <div>{action(stepKey, state)}</div>
      </div>
    </li>
  );
}

function Steps({ state }: { state: Onboarding }) {
  const done = ONBOARDING_STEPS.filter((key) => state.steps[key] === 'done').length;
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Pill>{copy.stepsDone(done, ONBOARDING_STEPS.length)}</Pill>
        <p className="text-sm text-foreground/65">{state.canMoveMoney ? copy.START_WHO : copy.START_READ_ONLY}</p>
      </div>
      <ol role="list" className="flex flex-col gap-3">
        {ONBOARDING_STEPS.map((key, index) => (
          <Step key={key} index={index} stepKey={key} state={state} />
        ))}
      </ol>
    </div>
  );
}

function Aside({ state }: { state: Onboarding }) {
  return (
    <div className="flex flex-col gap-4">
      <Panel tone="dark" className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">{copy.AFTER_TITLE}</h2>
        <ol role="list" className="flex flex-col gap-3">
          {copy.AFTER_STEPS.map((line, index) => (
            <li key={line} className="flex gap-3">
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-neutral-950">
                {index + 1}
              </span>
              <span>{line}</span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-neutral-300">{copy.walletWait(state.walletWaitHours)}</p>
      </Panel>
      <Panel className="flex flex-col gap-2">
        <h2 className="text-lg font-bold">{copy.RISKS_TITLE}</h2>
        <p className="text-foreground/65">{copy.RISKS_BODY}</p>
      </Panel>
    </div>
  );
}

export function GetStarted() {
  const onboarding = useOnboarding();
  return (
    <>
      <PageHeader title={copy.START_TITLE} intro={copy.START_INTRO} />
      {onboarding.isPending ? (
        <LoadingRows rows={6} />
      ) : onboarding.isError ? (
        <LoadFailed onRetry={() => void onboarding.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Steps state={onboarding.data} />
          <Aside state={onboarding.data} />
        </div>
      )}
    </>
  );
}
