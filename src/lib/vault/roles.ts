// What each role may do, from "how the front end works" (Organization
// admin). This table is for showing the rule; the service enforces it.
//
// Money and code are kept apart: finance cannot create API keys, and a
// developer cannot move money.
import type { Role } from './types';

/** The roles that can deposit, borrow, repay, withdraw and link wallets. */
export const MONEY_ROLES: readonly Role[] = ['owner', 'finance'];

export const ROLE_ACTIONS: readonly { action: string; roles: readonly Role[] }[] = [
  { action: 'Deposit, change AI share, withdraw', roles: MONEY_ROLES },
  { action: 'Open a loan, draw, repay, close', roles: MONEY_ROLES },
  { action: 'Link or remove a wallet', roles: MONEY_ROLES },
  { action: 'Create API keys, set spend limits', roles: ['owner', 'developer'] },
  { action: 'Invite members, change roles', roles: ['owner'] },
  { action: 'See balances, deposits, loans, statements', roles: ['owner', 'finance', 'developer', 'viewer'] },
];
