"use client";

// Who may move money. A member without the role still sees every screen and
// every button, with one line naming who in their organization can act
// ("how the front end works", Organization admin). Until the role is known,
// nobody is taken to be allowed.
import { MONEY_ROLES } from '@/lib/vault/roles';
import { useMe } from '@/lib/vault/use-vault';
import * as copy from './copy';

export type MoneyAccess = 'allowed' | 'not_allowed' | 'unknown';

export function useMoneyAccess(): MoneyAccess {
  const me = useMe();
  if (!me.isSuccess) return 'unknown';
  return MONEY_ROLES.includes(me.data.role) ? 'allowed' : 'not_allowed';
}

/** The one line shown when this member cannot act. Nothing for a member who can, or while the role loads. */
export function AccessNote({ id }: { id?: string }) {
  const me = useMe();
  if (me.isPending) return null;
  if (me.isSuccess && MONEY_ROLES.includes(me.data.role)) return null;
  return (
    <p id={id} role="note" className="rounded-xl border-2 border-foreground p-4 text-sm font-semibold">
      {me.isError ? copy.ROLE_UNKNOWN : copy.ROLE_NOT_ALLOWED}
    </p>
  );
}
