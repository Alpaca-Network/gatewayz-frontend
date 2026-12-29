import { addAmounts, compareAmounts } from '../amounts';
import {
  apiVaultSource,
  readAiBalance,
  readAuditEntry,
  readCycle,
  readLoan,
  readMember,
  readModel,
  readOnboarding,
  readPosition,
  readPool,
  readVault,
  VaultApiError,
} from '../api';
import { demoVaultSource } from '../demo-source';
import { isVaultDashboardEnabled, vaultDataSourceName } from '../flag';
import { vaultSource } from '../use-vault';

const mockAuthRequest = jest.fn();
jest.mock('@/lib/api', () => ({
  makeAuthenticatedRequest: (...args: unknown[]) => mockAuthRequest(...args),
}));

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

const ID = '0a'.repeat(16);
const VAULT = {
  id: ID,
  name: 'A vault',
  kind: 'deposit',
  curator: 'A curator',
  risk: 'lower',
  past_yield: { bps: 790, cycles: 6 },
  deposit_asset: 'USDM',
  status: 'open',
  strategy: 'Lent on a market.',
  total_deposits: '9007199254740993',
  cap: null,
  min_deposit: '100000000',
  last_cycle_rate: { yield: '109590000', per: '100000000000' },
  fees: { ai_bps: 300, creator_bps: 1000, keeper_fee: '1000000', redemption_bps: 200 },
  cycle: 4,
  cycle_ends_at: null,
};
const CYCLE = {
  cycle: 3,
  closed_at: null,
  yield: '1000000007',
  credited_as_usage: '262643812',
  paid_as_cash: '636181317',
  root: 'ab'.repeat(32),
  watcher_signed: true,
};
const POSITION = {
  id: '1',
  vault_id: ID,
  principal: '100000000000',
  inference_bps: 10000,
  model: 'model-a',
  input_share_bps: 7500,
  status: 'active',
  withdrawing: '0',
  locked: '0',
  carried: '175095',
  last_cycle_yield: '109590000',
  opened_at: null,
};
const BALANCE = { model: 'model-a', approx_requests: '9800', days_left: 12, full_bps: 6400, low: false };

const ENV = { ...process.env };
afterEach(() => {
  jest.clearAllMocks();
  process.env = { ...ENV };
});

describe('the flags', () => {
  it('the dashboard is off unless the build says exactly "true"', () => {
    delete process.env.NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED;
    expect(isVaultDashboardEnabled()).toBe(false);
    for (const value of ['1', 'TRUE', 'yes', ' true']) {
      process.env.NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED = value;
      expect(isVaultDashboardEnabled()).toBe(false);
    }
    process.env.NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED = 'true';
    expect(isVaultDashboardEnabled()).toBe(true);
  });

  it('demo figures appear only when asked for by name', () => {
    delete process.env.NEXT_PUBLIC_VAULT_DASHBOARD_DATA;
    expect(vaultDataSourceName()).toBe('api');
    expect(vaultSource()).toBe(apiVaultSource);
    for (const value of ['Demo', 'true', 'mock', '']) {
      process.env.NEXT_PUBLIC_VAULT_DASHBOARD_DATA = value;
      expect(vaultSource()).toBe(apiVaultSource);
    }
    process.env.NEXT_PUBLIC_VAULT_DASHBOARD_DATA = 'demo';
    expect(vaultSource()).toBe(demoVaultSource);
  });
});

describe('reading a vault', () => {
  it('keeps amounts exact, as strings', () => {
    expect(readVault(VAULT)).toEqual({
      id: ID,
      name: 'A vault',
      kind: 'deposit',
      curator: 'A curator',
      risk: 'lower',
      pastYield: { bps: 790, cycles: 6 },
      depositAsset: 'USDM',
      status: 'open',
      pausedSince: null,
      strategy: 'Lent on a market.',
      totalDepositsMicros: '9007199254740993',
      capMicros: null,
      minDepositMicros: '100000000',
      lastCycleRate: { yieldMicros: '109590000', perMicros: '100000000000' },
      fees: { aiBps: 300, creatorBps: 1000, keeperFeeMicros: '1000000', redemptionBps: 200 },
      cycle: 4,
      cycleEndsAt: null,
    });
  });

  it.each([
    ['an amount sent as a number', { total_deposits: 5 }],
    ['an amount with a decimal point', { total_deposits: '5.5' }],
    ['a negative amount', { min_deposit: '-1' }],
    ['a cap that is not an amount', { cap: 'none' }],
    ['a status this page does not know', { status: 'frozen' }],
    ['a kind this page does not know', { kind: 'stake' }],
    ['no kind', { kind: undefined }],
    ['a risk label this page does not know', { risk: 'none' }],
    ['a past yield over no cycles', { past_yield: { bps: 790, cycles: 0 } }],
    ['a past yield that is not whole', { past_yield: { bps: 7.9, cycles: 6 } }],
    ['a past yield above 100% a year', { past_yield: { bps: 10001, cycles: 6 } }],
    ['a fee above 100%', { fees: { ...VAULT.fees, creator_bps: 10001 } }],
    ['a fee that is not whole', { fees: { ...VAULT.fees, redemption_bps: 2.5 } }],
    ['no fees', { fees: undefined }],
    ['no fee on yield taken as AI', { fees: { ...VAULT.fees, ai_bps: undefined } }],
    ['a last cycle rate on a deposit of nothing', { last_cycle_rate: { yield: '1', per: '0' } }],
    ['a last cycle rate sent as numbers', { last_cycle_rate: { yield: 1, per: 100 } }],
    ['an id that is not hex', { id: '../positions' }],
    ['an empty name', { name: '' }],
    ['a cycle number sent as text', { cycle: '4' }],
  ])('refuses %s', (_name, change) => {
    expect(() => readVault({ ...VAULT, ...change })).toThrow(VaultApiError);
  });

  it('a vault may have no risk label and no past yield, and may be planned', () => {
    const planned = readVault({ ...VAULT, risk: null, past_yield: null, last_cycle_rate: null, status: 'planned' });
    expect(planned).toMatchObject({ risk: null, pastYield: null, lastCycleRate: null, status: 'planned' });
  });

  it.each([null, undefined, 'vault', [], 5])('refuses %p as a vault', (value) => {
    expect(() => readVault(value)).toThrow(VaultApiError);
  });
});

describe('upper bounds on an answer', () => {
  it('a name at the limit is read, one character more is a fault', () => {
    expect(readVault({ ...VAULT, name: 'n'.repeat(200) }).name).toHaveLength(200);
    expect(() => readVault({ ...VAULT, name: 'n'.repeat(201) })).toThrow(VaultApiError);
  });

  it('a list at the limit is read', async () => {
    mockAuthRequest.mockResolvedValue(json({ vaults: Array.from({ length: 1000 }, () => VAULT) }));
    await expect(apiVaultSource.listVaults()).resolves.toHaveLength(1000);
  });
});

describe('reading a cycle and a position', () => {
  it('reads both', () => {
    expect(readCycle(CYCLE)).toMatchObject({ cycle: 3, yieldMicros: '1000000007', watcherSigned: true });
    expect(readPosition(POSITION)).toMatchObject({ id: '1', inferenceBps: 10000, model: 'model-a', carriedMicros: '175095' });
  });

  it.each([
    ['a watcher status that is not yes or no', { watcher_signed: 'yes' }],
    ['a missing watcher status', { watcher_signed: undefined }],
    ['a root of the wrong length', { root: 'ab' }],
    ['a yield that is not an amount', { yield: '1e9' }],
  ])('refuses a cycle with %s', (_name, change) => {
    expect(() => readCycle({ ...CYCLE, ...change })).toThrow(VaultApiError);
  });

  it.each([
    ['a status this page does not know', { status: 'closed' }],
    ['a usage share above 100%', { inference_bps: 10001 }],
    ['a principal that is not an amount', { principal: 100 }],
    ['a vault id that is not hex', { vault_id: 'x' }],
    ['a missing withdrawal amount', { withdrawing: undefined }],
    ['no last yield', { last_cycle_yield: undefined }],
    ['no locked part', { locked: undefined }],
    ['more locked than deposited', { principal: '5', locked: '6' }],
  ])('refuses a position with %s', (_name, change) => {
    expect(() => readPosition({ ...POSITION, ...change })).toThrow(VaultApiError);
  });

  it('a position that takes no usage has no model', () => {
    expect(readPosition({ ...POSITION, inference_bps: 0, model: null }).model).toBeNull();
  });
});

describe('reading an AI balance', () => {
  it('reads it, and keeps the request count exact', () => {
    expect(readAiBalance(BALANCE)).toEqual({ model: 'model-a', approxRequests: '9800', daysLeft: 12, fullBps: 6400, low: false });
    expect(readAiBalance({ ...BALANCE, days_left: null }).daysLeft).toBeNull();
  });

  it.each([
    ['a request count sent as a number', { approx_requests: 9800 }],
    ['a level above 100%', { full_bps: 10001 }],
    ['a low mark that is not yes or no', { low: 'no' }],
    ['days that are not whole', { days_left: 1.5 }],
    ['no model', { model: '' }],
  ])('refuses %s', (_name, change) => {
    expect(() => readAiBalance({ ...BALANCE, ...change })).toThrow(VaultApiError);
  });
});

const ONBOARDING = {
  steps: { eligible: 'done', terms: 'done', wallet: 'next', verification: 'not_needed', first_deposit: 'later', first_use: 'later' },
  terms: { accepted_at: '2026-12-22T14:00:00Z', version: '1.0' },
  wallet: null,
  verification_above: '100000000000',
  wallet_wait_hours: 24,
  can_move_money: false,
};
const TERMS = { limit_bps: 8000, auto_repay_bps: 8500, penalty_bps: 100, close_bps: 7000, warn_at_bps: [8200, 8400], interest_bps: 1200 };
const LOAN = { pledged: '100000000000', debt: '10000000000', terms: TERMS, interest_from_yield: true, last_cycle: null };

describe('reading the getting-started state', () => {
  it('reads every step and the facts beside them', () => {
    expect(readOnboarding(ONBOARDING)).toEqual({
      steps: { eligible: 'done', terms: 'done', wallet: 'next', verification: 'not_needed', first_deposit: 'later', first_use: 'later' },
      terms: { acceptedAt: '2026-12-22T14:00:00Z', version: '1.0' },
      wallet: null,
      verificationAboveMicros: '100000000000',
      walletWaitHours: 24,
      canMoveMoney: false,
    });
  });

  it.each([
    ['a missing step', { steps: { ...ONBOARDING.steps, wallet: undefined } }],
    ['a step state this page does not know', { steps: { ...ONBOARDING.steps, wallet: 'skipped' } }],
    ['no steps', { steps: undefined }],
    ['a permission that is not yes or no', { can_move_money: 'yes' }],
    ['no permission', { can_move_money: undefined }],
    ['a threshold sent as a number', { verification_above: 100000 }],
    ['terms without a version', { terms: { accepted_at: '2026-12-22T14:00:00Z' } }],
  ])('refuses %s', (_name, change) => {
    expect(() => readOnboarding({ ...ONBOARDING, ...change })).toThrow(VaultApiError);
  });
});

describe('reading a loan', () => {
  it('reads it with its terms', () => {
    expect(readLoan({ ...LOAN, last_cycle: { yield: '109590000', interest: '16440000' } })).toEqual({
      pledgedMicros: '100000000000',
      debtMicros: '10000000000',
      terms: { limitBps: 8000, autoRepayBps: 8500, penaltyBps: 100, closeBps: 7000, warnAtBps: [8200, 8400], interestBps: 1200 },
      interestFromYield: true,
      lastCycle: { yieldMicros: '109590000', interestMicros: '16440000' },
    });
  });

  it.each([
    ['nothing pledged', { pledged: '0' }],
    ['a debt sent as a number', { debt: 10 }],
    ['no word on who pays the interest', { interest_from_yield: undefined }],
    ['no terms', { terms: undefined }],
    ['no warning lines', { terms: { ...TERMS, warn_at_bps: [] } }],
    ['warning lines out of order', { terms: { ...TERMS, warn_at_bps: [8400, 8200] } }],
    ['a warning line at the automatic repayment line', { terms: { ...TERMS, warn_at_bps: [8200, 8500] } }],
    ['a "getting close" line above the first warning', { terms: { ...TERMS, close_bps: 8300 } }],
    ['a limit at or above automatic repayment', { terms: { ...TERMS, limit_bps: 8500 } }],
    ['a limit of nothing', { terms: { ...TERMS, limit_bps: 0 } }],
    ['a line above 100%', { terms: { ...TERMS, auto_repay_bps: 10001 } }],
  ])('refuses %s', (_name, change) => {
    expect(() => readLoan({ ...LOAN, ...change })).toThrow(VaultApiError);
  });
});

describe('reading models, members and audit entries', () => {
  it('reads a model, with or without an estimate', () => {
    expect(readModel({ id: 'm', name: 'M', approx_requests_per_dollar: '92' })).toEqual({ id: 'm', name: 'M', approxRequestsPerDollar: '92' });
    expect(readModel({ id: 'm', name: 'M', approx_requests_per_dollar: null }).approxRequestsPerDollar).toBeNull();
    expect(() => readModel({ id: 'm', name: 'M', approx_requests_per_dollar: 92 })).toThrow(VaultApiError);
    expect(() => readModel({ id: '', name: 'M' })).toThrow(VaultApiError);
  });

  it('reads a member, and refuses a role this page does not know', () => {
    expect(readMember({ id: '1', name: 'A', role: 'finance' })).toEqual({ id: '1', name: 'A', role: 'finance' });
    expect(() => readMember({ id: '1', name: 'A', role: 'admin' })).toThrow(VaultApiError);
  });

  it('reads an audit entry, with or without an amount', () => {
    const entry = { id: '1', at: '2026-12-23T10:12:00Z', actor: 'A', action: 'Deposited', amount: '5' };
    expect(readAuditEntry(entry).amountMicros).toBe('5');
    expect(readAuditEntry({ ...entry, amount: null }).amountMicros).toBeNull();
    expect(() => readAuditEntry({ ...entry, amount: 5 })).toThrow(VaultApiError);
    expect(() => readAuditEntry({ ...entry, actor: '' })).toThrow(VaultApiError);
  });
});

describe('the API source', () => {
  it('lists the vaults', async () => {
    mockAuthRequest.mockResolvedValue(json({ vaults: [VAULT] }));
    await expect(apiVaultSource.listVaults()).resolves.toHaveLength(1);
    expect(mockAuthRequest).toHaveBeenCalledWith(expect.stringMatching(/\/v1\/vaults$/));
  });

  it('an empty directory is an empty list', async () => {
    mockAuthRequest.mockResolvedValue(json({ vaults: [] }));
    await expect(apiVaultSource.listVaults()).resolves.toEqual([]);
  });

  it.each([
    ['no list', {}],
    ['a list that is not one', { vaults: 'none' }],
    ['one malformed vault among good ones', { vaults: [VAULT, { ...VAULT, status: 'frozen' }] }],
    ['a list past the limit', { vaults: Array.from({ length: 1001 }, () => VAULT) }],
  ])('fails on %s rather than showing fewer vaults than there are', async (_name, answer) => {
    mockAuthRequest.mockResolvedValue(json(answer));
    await expect(apiVaultSource.listVaults()).rejects.toThrow(VaultApiError);
  });

  it('fails on a refusal, with its status', async () => {
    mockAuthRequest.mockResolvedValue(json({ detail: 'x' }, 503));
    await expect(apiVaultSource.listVaults()).rejects.toMatchObject({ status: 503 });
  });

  it('fails on an answer that is not JSON', async () => {
    mockAuthRequest.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('bad');
      },
    } as unknown as Response);
    await expect(apiVaultSource.listVaults()).rejects.toThrow(VaultApiError);
  });

  it('reads one vault with its cycles', async () => {
    mockAuthRequest.mockResolvedValue(json({ vault: VAULT, cycles: [CYCLE] }));
    const vault = await apiVaultSource.getVault(ID);
    expect(vault?.cycles).toHaveLength(1);
    expect(mockAuthRequest).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`/v1/vaults/${ID}$`)));
  });

  it('a vault that does not exist is null', async () => {
    mockAuthRequest.mockResolvedValue(json({}, 404));
    await expect(apiVaultSource.getVault(ID)).resolves.toBeNull();
  });

  it.each(['../positions', 'abc/def', '', 'ZZ', `${ID}?x=1`])('never sends the id %p', async (id) => {
    await expect(apiVaultSource.getVault(id)).resolves.toBeNull();
    expect(mockAuthRequest).not.toHaveBeenCalled();
  });

  it('lists the AI balances, and fails rather than show fewer than there are', async () => {
    mockAuthRequest.mockResolvedValue(json({ balances: [BALANCE] }));
    await expect(apiVaultSource.listAiBalances()).resolves.toHaveLength(1);
    expect(mockAuthRequest).toHaveBeenCalledWith(expect.stringMatching(/\/v1\/balances\/inference$/));
    mockAuthRequest.mockResolvedValue(json({ balances: [BALANCE, { ...BALANCE, low: 1 }] }));
    await expect(apiVaultSource.listAiBalances()).rejects.toThrow(VaultApiError);
    mockAuthRequest.mockResolvedValue(json({}));
    await expect(apiVaultSource.listAiBalances()).rejects.toThrow(VaultApiError);
  });

  it('reads the member\'s own role, and refuses one it does not know', async () => {
    mockAuthRequest.mockResolvedValue(json({ me: { role: 'finance' } }));
    await expect(apiVaultSource.getMe()).resolves.toEqual({ role: 'finance' });
    for (const bad of [{ me: { role: 'admin' } }, { me: {} }, {}]) {
      mockAuthRequest.mockResolvedValue(json(bad));
      await expect(apiVaultSource.getMe()).rejects.toThrow(VaultApiError);
    }
  });

  it('a 404 for the loan means no loan; any other refusal is a failure', async () => {
    mockAuthRequest.mockResolvedValue(json({}, 404));
    await expect(apiVaultSource.getLoan()).resolves.toBeNull();
    mockAuthRequest.mockResolvedValue(json({}, 500));
    await expect(apiVaultSource.getLoan()).rejects.toThrow(VaultApiError);
    mockAuthRequest.mockResolvedValue(json({ loan: LOAN }));
    await expect(apiVaultSource.getLoan()).resolves.toMatchObject({ debtMicros: '10000000000' });
    mockAuthRequest.mockResolvedValue(json({}));
    await expect(apiVaultSource.getLoan()).rejects.toThrow(VaultApiError);
  });

  it('reads the getting-started state, the models, the members and the audit log', async () => {
    mockAuthRequest.mockResolvedValue(json({ onboarding: ONBOARDING }));
    await expect(apiVaultSource.getOnboarding()).resolves.toMatchObject({ canMoveMoney: false });
    mockAuthRequest.mockResolvedValue(json({ models: [{ id: 'm', name: 'M' }] }));
    await expect(apiVaultSource.listModels()).resolves.toHaveLength(1);
    mockAuthRequest.mockResolvedValue(json({ members: [{ id: '1', name: 'A', role: 'owner' }] }));
    await expect(apiVaultSource.listMembers()).resolves.toHaveLength(1);
    mockAuthRequest.mockResolvedValue(json({ entries: [] }));
    await expect(apiVaultSource.listAudit()).resolves.toEqual([]);
    for (const call of [apiVaultSource.getOnboarding, apiVaultSource.listModels, apiVaultSource.listMembers, apiVaultSource.listAudit]) {
      mockAuthRequest.mockResolvedValue(json({}));
      await expect(call()).rejects.toThrow(VaultApiError);
    }
  });

  it('lists the positions, and fails on a malformed one', async () => {
    mockAuthRequest.mockResolvedValue(json({ positions: [POSITION] }));
    await expect(apiVaultSource.listPositions()).resolves.toHaveLength(1);
    mockAuthRequest.mockResolvedValue(json({ positions: [{ ...POSITION, principal: 1 }] }));
    await expect(apiVaultSource.listPositions()).rejects.toThrow(VaultApiError);
  });
});

describe('the demo source', () => {
  it('answers without a network call, in the same shapes as the API', async () => {
    const vaults = await demoVaultSource.listVaults();
    expect(vaults.length).toBeGreaterThan(0);
    for (const vault of vaults) {
      const detail = await demoVaultSource.getVault(vault.id);
      expect(detail).toMatchObject({ id: vault.id });
    }
    expect(await demoVaultSource.getVault('ff')).toBeNull();
    expect((await demoVaultSource.listAiBalances()).length).toBeGreaterThan(0);
    expect(mockAuthRequest).not.toHaveBeenCalled();
  });

  it('is plainly labelled as made up', async () => {
    for (const vault of await demoVaultSource.listVaults()) {
      expect(vault.name).toMatch(/^Demo /);
      expect(vault.curator).toMatch(/^Demo /);
    }
    for (const balance of await demoVaultSource.listAiBalances()) expect(balance.model).toMatch(/^demo-/);
    for (const position of await demoVaultSource.listPositions()) expect(position.model ?? 'demo-').toMatch(/^demo-/);
  });

  it('adds up: no cycle hands out more than its yield, and every position names a demo vault', async () => {
    const vaults = await demoVaultSource.listVaults();
    for (const vault of vaults) {
      const detail = await demoVaultSource.getVault(vault.id);
      for (const cycle of detail?.cycles ?? []) {
        const handedOut = addAmounts(cycle.creditedAsUsageMicros, cycle.paidAsCashMicros);
        expect(compareAmounts(handedOut, cycle.yieldMicros)).not.toBe(1);
      }
    }
    const ids = new Set(vaults.map((v) => v.id));
    for (const position of await demoVaultSource.listPositions()) {
      expect(ids.has(position.vaultId)).toBe(true);
      expect(compareAmounts(position.withdrawingMicros, position.principalMicros)).not.toBe(1);
    }
  });
});

describe('a paused vault', () => {
  it('keeps since when, and only while it is paused', () => {
    expect(readVault({ ...VAULT, status: 'paused', paused_since: '2026-12-20T10:00:00Z' }).pausedSince).toBe('2026-12-20T10:00:00Z');
    expect(readVault({ ...VAULT, status: 'paused' }).pausedSince).toBeNull();
    expect(readVault({ ...VAULT, status: 'open', paused_since: '2026-12-20T10:00:00Z' }).pausedSince).toBeNull();
  });
});

describe("reading a credit vault's lending figures", () => {
  const lend = { kind: 'lend' as const, totalDepositsMicros: '1000' };
  const POOL = { lent_out: '600', available_now: '400', queued_withdrawals: '0', insurance_fund: '50', lent_cap_bps: 8500, interest_to_fund_bps: 1000 };

  it('reads them exactly', () => {
    expect(readPool(POOL, lend)).toEqual({
      lentOutMicros: '600',
      availableNowMicros: '400',
      queuedWithdrawalsMicros: '0',
      insuranceFundMicros: '50',
      lentCapBps: 8500,
      interestToFundBps: 1000,
    });
  });

  it('a vault that is not a credit vault has none, whatever is sent', () => {
    expect(readPool(POOL, { kind: 'deposit', totalDepositsMicros: '1000' })).toBeNull();
    expect(readPool(undefined, { kind: 'deposit', totalDepositsMicros: '1000' })).toBeNull();
  });

  it.each([
    ['no figures at all', undefined],
    ['more lent than the vault holds', { ...POOL, lent_out: '1001', available_now: '0' }],
    ['more withdrawable than is not lent', { ...POOL, available_now: '401' }],
    ['an amount sent as a number', { ...POOL, insurance_fund: 50 }],
    ['a missing queue', { ...POOL, queued_withdrawals: undefined }],
    ['a cap above 100%', { ...POOL, lent_cap_bps: 10001 }],
    ['a share that is not whole', { ...POOL, interest_to_fund_bps: 10.5 }],
  ])('refuses %s', (_name, sent) => {
    expect(() => readPool(sent, lend)).toThrow();
  });
});
