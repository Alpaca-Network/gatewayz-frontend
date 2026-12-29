"use client";

// React Query hooks for the vault dashboard. Nothing is fetched while the
// build flag is off. The data source (the API, or made-up demo data when a
// build asks for it by name) is chosen in one place: vaultSource().
import { accountKey } from './account';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { apiVaultSource } from './api';
import { demoVaultSource } from './demo-source';
import { isVaultDashboardEnabled, vaultDataSourceName } from './flag';
import type {
  AiBalance,
  AuditEntry,
  Loan,
  Member,
  Onboarding,
  Position,
  Role,
  Vault,
  VaultDetail,
  VaultModel,
  VaultSource,
} from './types';

export function vaultSource(): VaultSource {
  return vaultDataSourceName() === 'demo' ? demoVaultSource : apiVaultSource;
}

/** True when the figures on screen are made up. Screens show a banner. */
export function isDemoData(): boolean {
  return vaultDataSourceName() === 'demo';
}

// The source is part of every key, so demo figures are never served from a
// cache filled by the API, or the other way round.
// So is the account: see account.ts.
const key = (...parts: string[]) => ['vault', vaultDataSourceName(), accountKey(), ...parts] as const;

// Read on every call, not once at load, so a test can switch the flag.
// Money on screen must not be older than the screen suggests: the app's
// default keeps data until a reload, so these ask again on every visit and
// when the tab is looked at again.
const settings = () => ({
  enabled: isVaultDashboardEnabled(),
  staleTime: 30_000,
  retry: false,
  refetchOnMount: true,
  refetchOnWindowFocus: true,
});
// A loan can cross a line while its page is open.
const LOAN_REFRESH_MS = 60_000;

export function useVaults(): UseQueryResult<Vault[]> {
  return useQuery({ queryKey: key('vaults'), queryFn: () => vaultSource().listVaults(), ...settings() });
}

/** `data` is null when no vault has this id. */
export function useVault(id: string): UseQueryResult<VaultDetail | null> {
  return useQuery({ queryKey: key('vault', id), queryFn: () => vaultSource().getVault(id), ...settings() });
}

export function usePositions(): UseQueryResult<Position[]> {
  return useQuery({ queryKey: key('positions'), queryFn: () => vaultSource().listPositions(), ...settings() });
}

export function useAiBalances(): UseQueryResult<AiBalance[]> {
  return useQuery({ queryKey: key('ai-balances'), queryFn: () => vaultSource().listAiBalances(), ...settings() });
}

export function useModels(): UseQueryResult<VaultModel[]> {
  return useQuery({ queryKey: key('models'), queryFn: () => vaultSource().listModels(), ...settings() });
}

export function useOnboarding(): UseQueryResult<Onboarding> {
  return useQuery({ queryKey: key('onboarding'), queryFn: () => vaultSource().getOnboarding(), ...settings() });
}

/** `data` is null when the account has no loan. */
export function useLoan(): UseQueryResult<Loan | null> {
  return useQuery({ queryKey: key('loan'), queryFn: () => vaultSource().getLoan(), ...settings(), refetchInterval: LOAN_REFRESH_MS });
}

export function useMembers(): UseQueryResult<Member[]> {
  return useQuery({ queryKey: key('members'), queryFn: () => vaultSource().listMembers(), ...settings() });
}

export function useAudit(): UseQueryResult<AuditEntry[]> {
  return useQuery({ queryKey: key('audit'), queryFn: () => vaultSource().listAudit(), ...settings() });
}

/** The signed-in member's role. Until it is known, nobody is taken to be allowed to move money. */
export function useMe(): UseQueryResult<{ role: Role }> {
  return useQuery({ queryKey: key('me'), queryFn: () => vaultSource().getMe(), ...settings() });
}
