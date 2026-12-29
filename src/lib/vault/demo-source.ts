// Made-up vault data, for looking at the dashboard before the vault API
// exists. Used only when a build asks for it by name (see flag.ts), and every
// screen then carries a banner saying the figures are not real.
//
// The data goes through the same readers as an API answer (api.ts), so the
// demo cannot show a shape the real client would refuse. Names are plainly
// fictional. No figure here is a forecast or a promised rate.
import { readCycle, readPosition, readVault } from './api';
import type { VaultDetail, VaultSource } from './types';

const VAULT_A = '0a'.repeat(16);
const VAULT_B = '0b'.repeat(16);
const root = (n: number) => n.toString(16).padStart(2, '0').repeat(32);

const VAULTS = [
  {
    id: VAULT_A,
    name: 'Demo vault one',
    curator: 'Demo curator',
    deposit_asset: 'USDM',
    status: 'open',
    strategy: 'Deposits are lent on an example lending market.',
    total_deposits: '513433000000',
    cap: '1000000000000',
    min_deposit: '100000000',
    fees: { creator_bps: 1000, keeper_fee: '1000000', redemption_bps: 200 },
    cycle: 4,
    cycle_ends_at: '2027-01-12T00:00:00Z',
  },
  {
    id: VAULT_B,
    name: 'Demo vault two',
    curator: 'Demo curator',
    deposit_asset: 'USDM',
    status: 'paused',
    strategy: 'Deposits are held in an example savings product.',
    total_deposits: '42000000000',
    cap: null,
    min_deposit: '100000000',
    fees: { creator_bps: 500, keeper_fee: '1000000', redemption_bps: 200 },
    cycle: 1,
    cycle_ends_at: null,
  },
];

const CYCLES: Record<string, unknown[]> = {
  [VAULT_A]: [
    { cycle: 3, closed_at: '2027-01-07T00:00:00Z', yield: '1210000000', credited_as_usage: '318400000', paid_as_cash: '769600000', root: root(3), watcher_signed: false },
    { cycle: 2, closed_at: '2027-01-02T00:00:00Z', yield: '1105000000', credited_as_usage: '290100000', paid_as_cash: '703400000', root: root(2), watcher_signed: true },
    { cycle: 1, closed_at: '2026-12-28T00:00:00Z', yield: '1000000007', credited_as_usage: '262643812', paid_as_cash: '636181317', root: root(1), watcher_signed: true },
  ],
  [VAULT_B]: [],
};

const POSITIONS = [
  { id: '1', vault_id: VAULT_A, principal: '100000000000', inference_bps: 10000, model: 'model-a', input_share_bps: 7500, status: 'active', withdrawing: '0', carried: '175095', opened_at: '2026-12-20T15:04:00Z' },
  { id: '2', vault_id: VAULT_A, principal: '25000000000', inference_bps: 0, model: null, input_share_bps: 7500, status: 'withdrawing', withdrawing: '5000000000', carried: '0', opened_at: '2026-12-27T09:30:00Z' },
];

export const demoVaultSource: VaultSource = {
  async listVaults() {
    return VAULTS.map(readVault);
  },

  async getVault(id): Promise<VaultDetail | null> {
    const found = VAULTS.find((v) => v.id === id);
    if (!found) return null;
    return { ...readVault(found), cycles: (CYCLES[id] ?? []).map(readCycle) };
  },

  async listPositions() {
    return POSITIONS.map(readPosition);
  },
};
