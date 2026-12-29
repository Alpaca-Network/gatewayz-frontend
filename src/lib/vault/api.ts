// The vault API as a data source (PRD 7.12):
//   GET /v1/vaults          the directory
//   GET /v1/vaults/{id}     one vault with its finished cycles
//   GET /v1/positions       the signed-in account's positions
//   GET /v1/balances/inference   the account's AI balances, as estimates
//   GET /v1/models               the models an AI share can be for
//   GET /v1/onboarding           the getting-started state
//   GET /v1/loan                 the account's loan (404: none)
//   GET /v1/org/members, /v1/org/audit   the organization's members and audit log
//
// NOT BUILT YET on the backend. The field names below are this client's
// reading of the PRD and are the one place to change when the API exists.
//
// Reading rule: an answer in any other shape is a fault. A missing list, a
// figure that is not a whole number or a status this client does not know
// raises VaultApiError; it is never shown as "no vaults" or as zero.
import { makeAuthenticatedRequest } from '@/lib/api';
import { isAmount, isBps } from './amounts';
import type {
  AiBalance,
  AuditEntry,
  CycleResult,
  LendingPool,
  Loan,
  LoanTerms,
  Member,
  Onboarding,
  OnboardingStepKey,
  Position,
  PositionStatus,
  StepState,
  Vault,
  VaultDetail,
  VaultKind,
  VaultModel,
  VaultRisk,
  VaultSource,
  VaultStatus,
} from './types';
import { ONBOARDING_STEPS, ROLES } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.gatewayz.ai';
const VAULT_ID = /^[0-9a-f]{2,64}$/;
const ROOT = /^[0-9a-f]{64}$/;
const VAULT_STATUSES: readonly VaultStatus[] = ['open', 'paused', 'closed', 'planned'];
const VAULT_KINDS: readonly VaultKind[] = ['deposit', 'lend'];
const VAULT_RISKS: readonly VaultRisk[] = ['lower', 'medium', 'higher'];
const POSITION_STATUSES: readonly PositionStatus[] = ['active', 'withdrawing'];
const STEP_STATES: readonly StepState[] = ['done', 'next', 'later', 'not_needed'];

export class VaultApiError extends Error {
  /** The HTTP status, or 0 when the answer arrived and could not be read. */
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'VaultApiError';
    this.status = status;
  }
}

type Row = Record<string, unknown>;

const unreadable = (what: string) => new VaultApiError(0, `The vault service sent ${what} this page cannot read.`);

function row(value: unknown, what: string): Row {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw unreadable(what);
  return value as Row;
}

// Upper bounds on what one answer may hold. They are far above anything the
// service should send; an answer past them is a fault, not something to
// render (a name of a million characters, a list that never ends).
const MAX_TEXT = 200;
const MAX_LIST = 1000;

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value) || value.length > MAX_LIST) throw unreadable(what);
  return value;
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || value === '' || value.length > MAX_TEXT) throw unreadable(what);
  return value;
}

function textOrNull(value: unknown, what: string): string | null {
  return value === null || value === undefined ? null : text(value, what);
}

function amount(value: unknown, what: string): string {
  if (!isAmount(value)) throw unreadable(what);
  return value;
}

function bps(value: unknown, what: string): number {
  if (!isBps(value)) throw unreadable(what);
  return value;
}

function wholeNumber(value: unknown, what: string): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw unreadable(what);
  return value;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], what: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) throw unreadable(what);
  return value as T;
}

function matching(value: unknown, pattern: RegExp, what: string): string {
  if (typeof value !== 'string' || !pattern.test(value)) throw unreadable(what);
  return value;
}

export function readVault(value: unknown): Vault {
  const v = row(value, 'a vault');
  const fees = row(v.fees, "a vault's fees");
  return {
    id: matching(v.id, VAULT_ID, 'a vault id'),
    name: text(v.name, "a vault's name"),
    kind: oneOf(v.kind, VAULT_KINDS, "a vault's kind"),
    curator: text(v.curator, "a vault's curator"),
    risk: v.risk === null || v.risk === undefined ? null : oneOf(v.risk, VAULT_RISKS, "a vault's risk label"),
    pastYield: readPastYield(v.past_yield),
    lastCycleRate: readLastCycleRate(v.last_cycle_rate),
    depositAsset: text(v.deposit_asset, "a vault's deposit asset"),
    status: oneOf(v.status, VAULT_STATUSES, "a vault's status"),
    pausedSince: v.status === 'paused' ? textOrNull(v.paused_since, 'when a vault was paused') : null,
    strategy: text(v.strategy, "a vault's strategy"),
    totalDepositsMicros: amount(v.total_deposits, "a vault's deposits"),
    capMicros: v.cap === null || v.cap === undefined ? null : amount(v.cap, "a vault's cap"),
    minDepositMicros: amount(v.min_deposit, "a vault's smallest deposit"),
    fees: {
      aiBps: bps(fees.ai_bps, 'a fee on yield taken as AI'),
      creatorBps: bps(fees.creator_bps, 'a creator fee'),
      keeperFeeMicros: amount(fees.keeper_fee, 'a keeper fee'),
      redemptionBps: bps(fees.redemption_bps, 'a redemption fee'),
    },
    cycle: wholeNumber(v.cycle, 'a cycle number'),
    cycleEndsAt: textOrNull(v.cycle_ends_at, "a cycle's end time"),
  };
}

/**
 * The lending figures of a credit vault. A credit vault without them is
 * unreadable: nobody lends on figures that are missing. Any other vault has none.
 */
export function readPool(value: unknown, vault: Pick<Vault, 'kind' | 'totalDepositsMicros'>): LendingPool | null {
  if (vault.kind !== 'lend') return null;
  const p = row(value, "a credit vault's lending figures");
  const pool: LendingPool = {
    lentOutMicros: amount(p.lent_out, 'the amount lent out'),
    availableNowMicros: amount(p.available_now, 'the amount that can be withdrawn now'),
    queuedWithdrawalsMicros: amount(p.queued_withdrawals, 'the withdrawals waiting'),
    insuranceFundMicros: amount(p.insurance_fund, 'the insurance fund'),
    lentCapBps: bps(p.lent_cap_bps, 'the cap on the share lent'),
    interestToFundBps: bps(p.interest_to_fund_bps, "the fund's share of interest"),
  };
  const total = BigInt(vault.totalDepositsMicros);
  const lent = BigInt(pool.lentOutMicros);
  // What can leave now is never more than what is not lent. No amount is
  // negative, so this also refuses more lent than the vault holds.
  if (BigInt(pool.availableNowMicros) > total - lent) {
    throw unreadable("a credit vault's lending figures");
  }
  return pool;
}

function readPastYield(value: unknown): Vault['pastYield'] {
  if (value === null || value === undefined) return null;
  const y = row(value, "a vault's past yield");
  const cycles = wholeNumber(y.cycles, 'a number of cycles');
  // A rate over no cycles is not a past result.
  if (cycles === 0) throw unreadable("a vault's past yield");
  return { bps: bps(y.bps, 'a past yield'), cycles };
}

function readLastCycleRate(value: unknown): Vault['lastCycleRate'] {
  if (value === null || value === undefined) return null;
  const r = row(value, "a vault's last cycle rate");
  const perMicros = amount(r.per, 'the deposit a rate is quoted on');
  // A rate on a deposit of nothing cannot be scaled to any amount.
  if (perMicros === '0') throw unreadable("a vault's last cycle rate");
  return { yieldMicros: amount(r.yield, "a last cycle's yield"), perMicros };
}

function flag(value: unknown, what: string): boolean {
  if (typeof value !== 'boolean') throw unreadable(what);
  return value;
}

export function readModel(value: unknown): VaultModel {
  const m = row(value, 'a model');
  const perDollar = m.approx_requests_per_dollar;
  return {
    id: text(m.id, "a model's id"),
    name: text(m.name, "a model's name"),
    approxRequestsPerDollar: perDollar === null || perDollar === undefined ? null : amount(perDollar, 'requests per dollar'),
  };
}

export function readOnboarding(value: unknown): Onboarding {
  const o = row(value, 'the getting-started state');
  const sent = row(o.steps, 'the getting-started steps');
  const steps = {} as Record<OnboardingStepKey, StepState>;
  // Every step must be there: a missing one is never taken as "done" or "later".
  for (const key of ONBOARDING_STEPS) steps[key] = oneOf(sent[key], STEP_STATES, `the step "${key}"`);
  let terms: Onboarding['terms'] = null;
  if (o.terms !== null && o.terms !== undefined) {
    const accepted = row(o.terms, 'the accepted terms');
    terms = { acceptedAt: text(accepted.accepted_at, 'when the terms were accepted'), version: text(accepted.version, "the terms' version") };
  }
  return {
    steps,
    terms,
    wallet: textOrNull(o.wallet, 'the linked wallet'),
    verificationAboveMicros: amount(o.verification_above, 'the verification threshold'),
    walletWaitHours: wholeNumber(o.wallet_wait_hours, 'the wallet wait'),
    canMoveMoney: flag(o.can_move_money, 'whether this member can move money'),
  };
}

function readLoanTerms(value: unknown): LoanTerms {
  const t = row(value, "a loan's terms");
  const terms: LoanTerms = {
    limitBps: bps(t.limit_bps, 'a borrowing limit'),
    autoRepayBps: bps(t.auto_repay_bps, 'the automatic repayment line'),
    penaltyBps: bps(t.penalty_bps, 'a penalty'),
    closeBps: bps(t.close_bps, 'the "getting close" line'),
    warnAtBps: list(t.warn_at_bps, 'the warning lines').map((line) => bps(line, 'a warning line')),
    interestBps: bps(t.interest_bps, 'an interest rate'),
  };
  // The lines must be in the order the screen draws and explains them. Terms
  // that are not are refused: a health word built on them could be wrong.
  const lines = [terms.closeBps, ...terms.warnAtBps, terms.autoRepayBps];
  const rising = lines.every((line, i) => i === 0 || line > lines[i - 1]);
  if (terms.warnAtBps.length === 0 || !rising || terms.limitBps === 0 || terms.limitBps >= terms.autoRepayBps) {
    throw unreadable("a loan's terms");
  }
  return terms;
}

export function readLoan(value: unknown): Loan {
  const l = row(value, 'a loan');
  let lastCycle: Loan['lastCycle'] = null;
  if (l.last_cycle !== null && l.last_cycle !== undefined) {
    const c = row(l.last_cycle, "a loan's last cycle");
    lastCycle = { yieldMicros: amount(c.yield, "a last cycle's yield"), interestMicros: amount(c.interest, "a last cycle's interest") };
  }
  const pledgedMicros = amount(l.pledged, 'a pledged deposit');
  // A loan backed by nothing has no health to show.
  if (pledgedMicros === '0') throw unreadable('a loan');
  return {
    pledgedMicros,
    debtMicros: amount(l.debt, 'a debt'),
    terms: readLoanTerms(l.terms),
    interestFromYield: flag(l.interest_from_yield, 'who pays the interest'),
    lastCycle,
  };
}

export function readMember(value: unknown): Member {
  const m = row(value, 'a member');
  return { id: text(m.id, "a member's id"), name: text(m.name, "a member's name"), role: oneOf(m.role, ROLES, "a member's role") };
}

export function readAuditEntry(value: unknown): AuditEntry {
  const e = row(value, 'an audit entry');
  return {
    id: text(e.id, "an audit entry's id"),
    at: text(e.at, "an audit entry's time"),
    actor: text(e.actor, 'who acted'),
    action: text(e.action, 'what was done'),
    amountMicros: e.amount === null || e.amount === undefined ? null : amount(e.amount, "an audit entry's amount"),
  };
}

export function readAiBalance(value: unknown): AiBalance {
  const b = row(value, 'an AI balance');
  if (typeof b.low !== 'boolean') throw unreadable("an AI balance's low mark");
  return {
    model: text(b.model, "an AI balance's model"),
    approxRequests: amount(b.approx_requests, 'a number of requests'),
    daysLeft: b.days_left === null || b.days_left === undefined ? null : wholeNumber(b.days_left, 'a number of days'),
    fullBps: bps(b.full_bps, "an AI balance's level"),
    low: b.low,
  };
}

export function readCycle(value: unknown): CycleResult {
  const c = row(value, 'a cycle result');
  if (typeof c.watcher_signed !== 'boolean') throw unreadable("a cycle's watcher status");
  return {
    cycle: wholeNumber(c.cycle, 'a cycle number'),
    closedAt: textOrNull(c.closed_at, "a cycle's closing time"),
    yieldMicros: amount(c.yield, "a cycle's yield"),
    creditedAsUsageMicros: amount(c.credited_as_usage, "a cycle's usage"),
    paidAsCashMicros: amount(c.paid_as_cash, "a cycle's cash"),
    root: matching(c.root, ROOT, "a cycle's root"),
    watcherSigned: c.watcher_signed,
  };
}

export function readPosition(value: unknown): Position {
  const p = row(value, 'a position');
  const principalMicros = amount(p.principal, "a position's principal");
  const lockedMicros = amount(p.locked, "a position's locked part");
  // More locked than deposited cannot be true: refuse it rather than show a free amount built on it.
  if (BigInt(lockedMicros) > BigInt(principalMicros)) throw unreadable("a position's locked part");
  return {
    id: text(p.id, 'a position id'),
    vaultId: matching(p.vault_id, VAULT_ID, "a position's vault"),
    principalMicros,
    lockedMicros,
    inferenceBps: bps(p.inference_bps, "a position's usage share"),
    model: textOrNull(p.model, "a position's model"),
    inputShareBps: bps(p.input_share_bps, "a position's input share"),
    status: oneOf(p.status, POSITION_STATUSES, "a position's status"),
    withdrawingMicros: amount(p.withdrawing, "a position's withdrawal"),
    carriedMicros: amount(p.carried, "a position's carried yield"),
    lastCycleYieldMicros: amount(p.last_cycle_yield, "a position's last yield"),
    openedAt: textOrNull(p.opened_at, "a position's opening time"),
  };
}

async function get(path: string): Promise<Response> {
  return makeAuthenticatedRequest(`${API_BASE_URL}${path}`);
}

async function body(response: Response): Promise<Row> {
  if (!response.ok) throw new VaultApiError(response.status, `The vault service answered ${response.status}.`);
  let parsed: unknown;
  try {
    parsed = await response.json();
  } catch {
    throw unreadable('an answer');
  }
  return row(parsed, 'an answer');
}

export const apiVaultSource: VaultSource = {
  async listVaults() {
    const answer = await body(await get('/v1/vaults'));
    return list(answer.vaults, 'a list of vaults').map(readVault);
  },

  async getVault(id) {
    // The id goes into a path: only a well-formed one is ever sent.
    if (!VAULT_ID.test(id)) return null;
    const response = await get(`/v1/vaults/${id}`);
    if (response.status === 404) return null;
    const answer = await body(response);
    const vault = readVault(answer.vault);
    return {
      ...vault,
      cycles: list(answer.cycles, 'a list of cycles').map(readCycle),
      pool: readPool(answer.pool, vault),
    };
  },

  async listPositions() {
    const answer = await body(await get('/v1/positions'));
    return list(answer.positions, 'a list of positions').map(readPosition);
  },

  async listAiBalances() {
    const answer = await body(await get('/v1/balances/inference'));
    return list(answer.balances, 'a list of AI balances').map(readAiBalance);
  },

  async listModels() {
    const answer = await body(await get('/v1/models'));
    return list(answer.models, 'a list of models').map(readModel);
  },

  async getOnboarding() {
    return readOnboarding((await body(await get('/v1/onboarding'))).onboarding);
  },

  async getLoan() {
    const response = await get('/v1/loan');
    if (response.status === 404) return null;
    return readLoan((await body(response)).loan);
  },

  async listMembers() {
    const answer = await body(await get('/v1/org/members'));
    return list(answer.members, 'a list of members').map(readMember);
  },

  async getMe() {
    const me = row((await body(await get('/v1/org/me'))).me, 'your membership');
    return { role: oneOf(me.role, ROLES, 'your role') };
  },

  async listAudit() {
    const answer = await body(await get('/v1/org/audit'));
    return list(answer.entries, 'a list of audit entries').map(readAuditEntry);
  },
};
