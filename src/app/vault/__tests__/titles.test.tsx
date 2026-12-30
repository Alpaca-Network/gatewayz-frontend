// Each screen has its own name in the browser tab. It is what a screen
// reader hears when a page opens, and what tells two tabs apart.
import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as copy from '@/components/vault/copy';

jest.mock('@/components/vault/Balances', () => ({ Balances: () => null, Statements: () => null }));
jest.mock('@/components/vault/GetStarted', () => ({ GetStarted: () => null }));
jest.mock('@/components/vault/Lending', () => ({ Lending: () => null }));
jest.mock('@/components/vault/ManageDeposit', () => ({ ManageDeposit: () => null }));
jest.mock('@/components/vault/NewDeposit', () => ({ NewDeposit: () => null }));
jest.mock('@/components/vault/PositionsList', () => ({ PositionsList: () => null }));
jest.mock('@/components/vault/Team', () => ({ Team: () => null }));
jest.mock('next/link', () => {
  const MockLink = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  );
  return MockLink;
});

import * as balances from '../balances/page';
import * as manage from '../deposits/[id]/page';
import * as newDeposit from '../deposits/new/page';
import * as deposits from '../deposits/page';
import VaultError from '../error';
import * as lending from '../lending/page';
import * as start from '../start/page';
import * as statements from '../statements/page';
import * as team from '../team/page';

describe('the name of each screen in the browser tab', () => {
  const pages = [
    [deposits, copy.YOUR_DEPOSITS],
    [newDeposit, copy.DEPOSIT_TITLE],
    [manage, copy.MANAGE_TITLE],
    [lending, copy.LENDING_TITLE],
    [balances, copy.BALANCES_TITLE],
    [statements, copy.STATEMENTS_TITLE],
    [team, copy.TEAM_TITLE],
    [start, copy.START_TITLE],
  ] as const;

  it.each(pages)('%#: is the screen\u2019s own heading, and stays out of search engines', (page, heading) => {
    expect(page.metadata.title).toBe(`${heading} | Gatewayz`);
    expect(page.metadata.robots).toMatchObject({ index: false, follow: false });
  });

  it('no two screens share a name', () => {
    const titles = pages.map(([page]) => page.metadata.title);
    expect(new Set(titles).size).toBe(titles.length);
    expect(titles).not.toContain('Vault | Gatewayz'); // the Vault page's own
  });
});

describe('the screen shown when a vault screen fails to draw', () => {
  it('is announced, has one main heading, and both ways on work from the keyboard', async () => {
    const user = userEvent.setup();
    const reset = jest.fn();
    render(<VaultError error={new Error('x')} reset={reset} />);
    expect(screen.getByRole('alert')).toHaveTextContent(copy.SCREEN_FAILED_BODY);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await user.tab();
    expect(screen.getByRole('button', { name: copy.TRY_AGAIN })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(reset).toHaveBeenCalledTimes(1);
    await user.tab();
    const back = screen.getByRole('link', { name: copy.BACK_TO_VAULTS });
    expect(back).toHaveFocus();
    expect(back.className).toMatch(/min-h-11/);
    expect(back.className).toMatch(/focus-visible:outline-2/);
  });
});
