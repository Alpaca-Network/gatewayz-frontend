"use client";

// AI balances and Statements: two short pages of the "Earn and borrow" menu.
import { AiBalances } from './VaultHome';
import * as copy from './copy';
import { PageHeader, Panel } from './ui';

export function Balances() {
  return (
    <>
      <PageHeader title={copy.BALANCES_TITLE} intro={copy.BALANCES_INTRO} />
      <div className="max-w-2xl">
        <AiBalances />
      </div>
    </>
  );
}

/** Statements are not built. The page says so and points to where the record is today. */
export function Statements() {
  return (
    <>
      <PageHeader title={copy.STATEMENTS_TITLE} intro={copy.STATEMENTS_INTRO} />
      <Panel className="flex max-w-2xl flex-col gap-2">
        <h2 className="text-xl font-bold">{copy.STATEMENTS_NOT_READY_TITLE}</h2>
        <p className="text-muted-foreground">{copy.STATEMENTS_NOT_READY_BODY}</p>
      </Panel>
    </>
  );
}
