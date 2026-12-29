// Which account the figures on screen belong to. It is part of every cache
// key, so one account's deposits, loan and role are never shown to the next
// person who signs in on the same tab.
import { getUserData } from '@/lib/api';

export function accountKey(): string {
  const id = getUserData()?.user_id;
  return id === undefined || id === null ? 'signed-out' : String(id);
}
