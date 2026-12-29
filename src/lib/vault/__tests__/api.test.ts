import { addAmounts, compareAmounts } from '../amounts';
import { apiVaultSource, readCycle, readPosition, readVault, VaultApiError } from '../api';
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
  curator: 'A curator',
  deposit_asset: 'USDM',
  status: 'open',
  strategy: 'Lent on a market.',
  total_deposits: '9007199254740993',
  cap: null,
  min_deposit: '100000000',
  fees: { creator_bps: 1000, keeper_fee: '1000000', redemption_bps: 200 },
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
  carried: '175095',
  opened_at: null,
};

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
      curator: 'A curator',
      depositAsset: 'USDM',
      status: 'open',
      strategy: 'Lent on a market.',
      totalDepositsMicros: '9007199254740993',
      capMicros: null,
      minDepositMicros: '100000000',
      fees: { creatorBps: 1000, keeperFeeMicros: '1000000', redemptionBps: 200 },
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
    ['a fee above 100%', { fees: { ...VAULT.fees, creator_bps: 10001 } }],
    ['a fee that is not whole', { fees: { ...VAULT.fees, redemption_bps: 2.5 } }],
    ['no fees', { fees: undefined }],
    ['an id that is not hex', { id: '../positions' }],
    ['an empty name', { name: '' }],
    ['a cycle number sent as text', { cycle: '4' }],
  ])('refuses %s', (_name, change) => {
    expect(() => readVault({ ...VAULT, ...change })).toThrow(VaultApiError);
  });

  it.each([null, undefined, 'vault', [], 5])('refuses %p as a vault', (value) => {
    expect(() => readVault(value)).toThrow(VaultApiError);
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
  ])('refuses a position with %s', (_name, change) => {
    expect(() => readPosition({ ...POSITION, ...change })).toThrow(VaultApiError);
  });

  it('a position that takes no usage has no model', () => {
    expect(readPosition({ ...POSITION, inference_bps: 0, model: null }).model).toBeNull();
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
    expect(mockAuthRequest).not.toHaveBeenCalled();
  });

  it('is plainly labelled as made up', async () => {
    for (const vault of await demoVaultSource.listVaults()) {
      expect(vault.name).toMatch(/^Demo /);
      expect(vault.curator).toMatch(/^Demo /);
    }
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
