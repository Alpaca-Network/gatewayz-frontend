// Build flags for the vault dashboard (Gatewayz Vault; PRD 7.13).
//
// The dashboard exists only in builds that set
// NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED to exactly "true". Every other build
// serves a 404 at its addresses and fetches nothing.
//
// Where its data comes from is a second, separate choice. The vault API
// (PRD 7.12) is not built yet, so a build may set
// NEXT_PUBLIC_VAULT_DASHBOARD_DATA to exactly "demo" to show made-up
// figures, with a banner on every screen that says so. Anything else means
// the real API: demo figures can never appear by leaving a setting out.

export type VaultDataSourceName = 'api' | 'demo';

export function isVaultDashboardEnabled(): boolean {
  return process.env.NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED === 'true';
}

export function vaultDataSourceName(): VaultDataSourceName {
  return process.env.NEXT_PUBLIC_VAULT_DASHBOARD_DATA === 'demo' ? 'demo' : 'api';
}
