// Made-up vault data, for looking at the dashboard before the vault API
// exists. Used only when a build asks for it by name (see flag.ts), and every
// screen then carries a banner saying the figures are not real.
//
// The data goes through the same readers as an API answer (api.ts), so the
// demo cannot show a shape the real client would refuse. Every name starts
// with "Demo": no real vault, curator or model is named beside a made-up
// figure. No figure here is a forecast or a promised rate.
import {
  readAiBalance,
  readAuditEntry,
  readCycle,
  readLoan,
  readMember,
  readModel,
  readOnboarding,
  readPool,
  readPosition,
  readVault,
} from './api';
import type { VaultDetail, VaultSource } from './types';

export const DEMO_DEPOSIT_VAULT = '0a'.repeat(16);
export const DEMO_LEND_VAULT = '0b'.repeat(16);
export const DEMO_PLANNED_VAULT = '0c'.repeat(16);
const root = (n: number) => n.toString(16).padStart(2, '0').repeat(32);

/** A time some days from now, so the countdown on screen is never in the past. */
const fromNow = (days: number, hours: number) =>
  new Date(Date.now() + (days * 24 + hours) * 3_600_000).toISOString();

const vaults = () => [
  {
    id: DEMO_DEPOSIT_VAULT,
    name: 'Demo USDM vault',
    kind: 'deposit',
    curator: 'Demo curator',
    risk: 'lower',
    past_yield: { bps: 790, cycles: 6 },
    last_cycle_rate: { yield: '109590000', per: '100000000000' },
    deposit_asset: 'USDM',
    status: 'open',
    strategy: 'Deposits are lent on an example lending market.',
    total_deposits: '2100000000000',
    cap: '3000000000000',
    min_deposit: '100000000',
    fees: { ai_bps: 300, creator_bps: 1000, keeper_fee: '1000000', redemption_bps: 200 },
    cycle: 7,
    cycle_ends_at: fromNow(2, 4),
  },
  {
    id: DEMO_LEND_VAULT,
    name: 'Demo credit vault',
    kind: 'lend',
    curator: 'Demo curator',
    risk: 'medium',
    past_yield: { bps: 840, cycles: 6 },
    last_cycle_rate: { yield: '115070000', per: '100000000000' },
    deposit_asset: 'USDM',
    status: 'open',
    strategy: 'Deposits are lent to example borrowers of AI usage.',
    total_deposits: '640000000000',
    cap: '1000000000000',
    min_deposit: '100000000',
    fees: { ai_bps: 300, creator_bps: 500, keeper_fee: '1000000', redemption_bps: 200 },
    cycle: 7,
    cycle_ends_at: fromNow(2, 4),
  },
  {
    id: DEMO_PLANNED_VAULT,
    name: 'Demo ADA vault',
    kind: 'deposit',
    curator: 'Demo curator',
    risk: null,
    past_yield: null,
    last_cycle_rate: null,
    deposit_asset: 'ADA',
    status: 'planned',
    strategy: 'Planned. Not open yet.',
    total_deposits: '0',
    cap: null,
    min_deposit: '0',
    fees: { ai_bps: 300, creator_bps: 0, keeper_fee: '0', redemption_bps: 0 },
    cycle: 0,
    cycle_ends_at: null,
  },
];

const CYCLES: Record<string, unknown[]> = {
  [DEMO_DEPOSIT_VAULT]: [
    { cycle: 6, closed_at: '2026-12-22T09:44:00Z', yield: '2301370000', credited_as_usage: '1611000000', paid_as_cash: '690370000', root: root(6), watcher_signed: false },
    { cycle: 5, closed_at: '2026-12-17T09:41:00Z', yield: '2284100000', credited_as_usage: '1598870000', paid_as_cash: '685230000', root: root(5), watcher_signed: true },
    { cycle: 4, closed_at: '2026-12-12T09:39:00Z', yield: '2240000007', credited_as_usage: '1568000000', paid_as_cash: '672000000', root: root(4), watcher_signed: true },
  ],
  [DEMO_LEND_VAULT]: [
    { cycle: 6, closed_at: '2026-12-22T09:44:00Z', yield: '736440000', credited_as_usage: '220900000', paid_as_cash: '515540000', root: root(22), watcher_signed: true },
  ],
  [DEMO_PLANNED_VAULT]: [],
};

const POSITIONS = [
  {
    id: '1',
    vault_id: DEMO_DEPOSIT_VAULT,
    principal: '100000000000',
    locked: '12500000000',
    inference_bps: 10000,
    model: 'demo-model-1',
    input_share_bps: 7500,
    status: 'active',
    withdrawing: '0',
    carried: '175095',
    last_cycle_yield: '109590000',
    opened_at: '2026-12-02T15:04:00Z',
  },
];

const AI_BALANCES = [
  { model: 'demo-model-1', approx_requests: '9800', days_left: 12, full_bps: 6400, low: false },
  { model: 'demo-model-2', approx_requests: '1200', days_left: 2, full_bps: 1800, low: true },
];

const MODELS = [
  { id: 'demo-model-1', name: 'Demo model 1', approx_requests_per_dollar: '92' },
  { id: 'demo-model-2', name: 'Demo model 2', approx_requests_per_dollar: null },
];

const ONBOARDING = {
  steps: { eligible: 'done', terms: 'done', wallet: 'done', verification: 'not_needed', first_deposit: 'next', first_use: 'later' },
  terms: { accepted_at: '2026-12-22T14:00:00Z', version: '1.0' },
  wallet: 'addr1...demo',
  verification_above: '100000000000',
  wallet_wait_hours: 24,
  can_move_money: true,
};

// Example lending terms only: the real figures come from the lending terms.
const LOAN = {
  pledged: '100000000000',
  debt: '10000000000',
  terms: { limit_bps: 8000, auto_repay_bps: 8500, penalty_bps: 100, close_bps: 7000, warn_at_bps: [8200, 8400], interest_bps: 1200 },
  interest_from_yield: true,
  last_cycle: { yield: '109590000', interest: '16440000' },
};

const MEMBERS = [
  { id: '1', name: 'Demo owner', role: 'owner' },
  { id: '2', name: 'Demo finance lead', role: 'finance' },
  { id: '3', name: 'Demo developer', role: 'developer' },
  { id: '4', name: 'Demo viewer', role: 'viewer' },
];

const AUDIT = [
  { id: '3', at: '2026-12-23T10:12:00Z', actor: 'Demo finance lead', action: 'Drew AI on the loan', amount: '10000000000' },
  { id: '2', at: '2026-12-22T15:30:00Z', actor: 'Demo owner', action: 'Linked a wallet', amount: null },
  { id: '1', at: '2026-12-02T15:04:00Z', actor: 'Demo finance lead', action: 'Deposited into Demo USDM vault', amount: '100000000000' },
];

// Example lending figures only, for the demo credit vault.
const POOLS: Record<string, unknown> = {
  [DEMO_LEND_VAULT]: {
    lent_out: '416000000000',
    available_now: '224000000000',
    queued_withdrawals: '0',
    insurance_fund: '12500000000',
    lent_cap_bps: 8500,
    interest_to_fund_bps: 1000,
  },
};

export const demoVaultSource: VaultSource = {
  async listVaults() {
    return vaults().map(readVault);
  },

  async getVault(id): Promise<VaultDetail | null> {
    const found = vaults().find((v) => v.id === id);
    if (!found) return null;
    const vault = readVault(found);
    return { ...vault, cycles: (CYCLES[id] ?? []).map(readCycle), pool: readPool(POOLS[id], vault) };
  },

  async listPositions() {
    return POSITIONS.map(readPosition);
  },

  async listAiBalances() {
    return AI_BALANCES.map(readAiBalance);
  },

  async listModels() {
    return MODELS.map(readModel);
  },

  async getOnboarding() {
    return readOnboarding(ONBOARDING);
  },

  async getLoan() {
    return readLoan(LOAN);
  },

  async listMembers() {
    return MEMBERS.map(readMember);
  },

  async getMe() {
    return { role: 'owner' as const };
  },

  async listAudit() {
    return AUDIT.map(readAuditEntry);
  },
};
