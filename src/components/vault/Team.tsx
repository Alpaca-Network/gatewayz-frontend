"use client";

// Team and limits (key-screens design, screen 5), read-only for now: who is
// in the organization, what each role can do, and the latest financial
// actions. Inviting, changing roles and spend limits are not built yet.
import { formatDollarsShort } from '@/lib/vault/amounts';
import { MONEY_ROLES, ROLE_ACTIONS } from '@/lib/vault/roles';
import { ROLES } from '@/lib/vault/types';
import { useAudit, useMembers } from '@/lib/vault/use-vault';
import * as copy from './copy';
import { formatDate, LoadFailed, LoadingRows } from './parts';
import { LABEL, PageHeader, Panel, ScrollRegion } from './ui';

const CELL = 'px-5 py-3 text-left';
const yesNo = (yes: boolean) => (yes ? copy.YES : copy.NO);

function Members() {
  const members = useMembers();
  return (
    <section aria-labelledby="members-title" className="flex min-w-0 flex-col gap-4">
      <h2 id="members-title" className="text-xl font-bold">{copy.MEMBERS_TITLE}</h2>
      {members.isPending ? (
        <LoadingRows />
      ) : members.isError ? (
        <LoadFailed onRetry={() => void members.refetch()} />
      ) : members.data.length === 0 ? (
        <Panel>{copy.NO_MEMBERS}</Panel>
      ) : (
        <ScrollRegion labelledBy="members-title" className="rounded-2xl border">
          <table aria-labelledby="members-title" className="w-full min-w-[480px]">
            <thead>
              <tr>
                {[copy.COL_MEMBER, copy.COL_ROLE, copy.COL_CAN_MOVE_MONEY].map((heading) => (
                  <th key={heading} scope="col" className={`${CELL} ${LABEL}`}>{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {members.data.map((member) => (
                <tr key={member.id} className="border-t">
                  <th scope="row" className={`${CELL} font-semibold`}>{member.name}</th>
                  <td className={CELL}>{copy.ROLE_NAME[member.role]}</td>
                  <td className={CELL}>{yesNo(MONEY_ROLES.includes(member.role))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
    </section>
  );
}

function RoleTable() {
  return (
    <section aria-labelledby="roles-title" className="flex min-w-0 flex-col gap-4">
      <h2 id="roles-title" className="text-xl font-bold">{copy.ROLES_TITLE}</h2>
      <ScrollRegion labelledBy="roles-title" className="rounded-2xl border">
        <table aria-labelledby="roles-title" className="w-full min-w-[560px]">
          <thead>
            <tr>
              <th scope="col" className={`${CELL} ${LABEL}`}>{copy.COL_ROLE_ACTION}</th>
              {ROLES.map((role) => (
                <th key={role} scope="col" className={`${CELL} ${LABEL}`}>{copy.ROLE_NAME[role]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROLE_ACTIONS.map((line) => (
              <tr key={line.action} className="border-t">
                <th scope="row" className={`${CELL} font-normal`}>{line.action}</th>
                {ROLES.map((role) => (
                  <td key={role} className={`${CELL} ${line.roles.includes(role) ? 'font-bold' : 'text-foreground/65'}`}>
                    {yesNo(line.roles.includes(role))}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      <p className="text-sm text-foreground/65">{copy.ROLES_NOTE}</p>
    </section>
  );
}

function Audit() {
  const audit = useAudit();
  return (
    <Panel className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">{copy.AUDIT_TITLE}</h2>
      {audit.isPending ? (
        <LoadingRows rows={1} />
      ) : audit.isError ? (
        <LoadFailed onRetry={() => void audit.refetch()} />
      ) : audit.data.length === 0 ? (
        <p className="text-foreground/65">{copy.NO_AUDIT}</p>
      ) : (
        <ul role="list" className="flex flex-col">
          {audit.data.map((entry) => (
            <li key={entry.id} className="flex flex-col border-b py-3 last:border-b-0">
              <span className="font-semibold">
                {entry.action}
                {entry.amountMicros !== null && <span className="tabular-nums"> · {formatDollarsShort(entry.amountMicros)}</span>}
              </span>
              <span className="text-sm text-foreground/65">{copy.auditLine(entry.actor, formatDate(entry.at, copy.NOT_SET))}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function Team() {
  return (
    <>
      <PageHeader title={copy.TEAM_TITLE} intro={copy.TEAM_INTRO} />
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-8">
          <Members />
          <RoleTable />
        </div>
        <Audit />
      </div>
    </>
  );
}
