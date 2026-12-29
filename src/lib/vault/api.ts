// The vault API as a data source (PRD 7.12):
//   GET /v1/vaults          the directory
//   GET /v1/vaults/{id}     one vault with its finished cycles
//   GET /v1/positions       the signed-in account's positions
//
// NOT BUILT YET on the backend. The field names below are this client's
// reading of the PRD and are the one place to change when the API exists.
//
// Reading rule: an answer in any other shape is a fault. A missing list, a
// figure that is not a whole number or a status this client does not know
// raises VaultApiError; it is never shown as "no vaults" or as zero.
import { makeAuthenticatedRequest } from '@/lib/api';
import { isAmount, isBps } from './amounts';
import type { CycleResult, Position, PositionStatus, Vault, VaultDetail, VaultSource, VaultStatus } from './types';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'https://api.gatewayz.ai';
const VAULT_ID = /^[0-9a-f]{2,64}$/;
const ROOT = /^[0-9a-f]{64}$/;
const VAULT_STATUSES: readonly VaultStatus[] = ['open', 'paused', 'closed'];
const POSITION_STATUSES: readonly PositionStatus[] = ['active', 'withdrawing'];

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

function list(value: unknown, what: string): unknown[] {
  if (!Array.isArray(value)) throw unreadable(what);
  return value;
}

function text(value: unknown, what: string): string {
  if (typeof value !== 'string' || value === '') throw unreadable(what);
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
    curator: text(v.curator, "a vault's curator"),
    depositAsset: text(v.deposit_asset, "a vault's deposit asset"),
    status: oneOf(v.status, VAULT_STATUSES, "a vault's status"),
    strategy: text(v.strategy, "a vault's strategy"),
    totalDepositsMicros: amount(v.total_deposits, "a vault's deposits"),
    capMicros: v.cap === null || v.cap === undefined ? null : amount(v.cap, "a vault's cap"),
    minDepositMicros: amount(v.min_deposit, "a vault's smallest deposit"),
    fees: {
      creatorBps: bps(fees.creator_bps, 'a creator fee'),
      keeperFeeMicros: amount(fees.keeper_fee, 'a keeper fee'),
      redemptionBps: bps(fees.redemption_bps, 'a redemption fee'),
    },
    cycle: wholeNumber(v.cycle, 'a cycle number'),
    cycleEndsAt: textOrNull(v.cycle_ends_at, "a cycle's end time"),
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
  return {
    id: text(p.id, 'a position id'),
    vaultId: matching(p.vault_id, VAULT_ID, "a position's vault"),
    principalMicros: amount(p.principal, "a position's principal"),
    inferenceBps: bps(p.inference_bps, "a position's usage share"),
    model: textOrNull(p.model, "a position's model"),
    inputShareBps: bps(p.input_share_bps, "a position's input share"),
    status: oneOf(p.status, POSITION_STATUSES, "a position's status"),
    withdrawingMicros: amount(p.withdrawing, "a position's withdrawal"),
    carriedMicros: amount(p.carried, "a position's carried yield"),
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
    return {
      ...readVault(answer.vault),
      cycles: list(answer.cycles, 'a list of cycles').map(readCycle),
    };
  },

  async listPositions() {
    const answer = await body(await get('/v1/positions'));
    return list(answer.positions, 'a list of positions').map(readPosition);
  },
};
