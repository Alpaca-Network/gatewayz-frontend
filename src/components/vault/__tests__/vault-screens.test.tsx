// The vault screens, rendered through the real hooks and the real readers.
// Data comes from the demo source, or from a mocked HTTP answer when the
// test is about the API path (a refusal, an empty list, a malformed answer).
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_DEPOSIT_VAULT, DEMO_LEND_VAULT, DEMO_PLANNED_VAULT } from '@/lib/vault/demo-source';
import * as copy from '../copy';
import { PositionsList } from '../PositionsList';
import { isCurrent, MENU, VaultShell } from '../shell';
import { VaultDetailView } from '../VaultDetailView';
import { VaultHome } from '../VaultHome';

jest.mock('lucide-react', () => ({
  AlertTriangle: () => <span />,
  ArrowLeft: () => <span />,
  Info: () => <span />,
  SearchX: () => <span />,
  Wallet: () => <span />,
}));

jest.mock('next/link', () => {
  const MockLink = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  );
  return MockLink;
});

let mockPathname = '/vault';
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }));

const mockAuthRequest = jest.fn();
let mockUser: { user_id: number } | null = { user_id: 7 };
jest.mock('@/lib/api', () => ({
  makeAuthenticatedRequest: (...args: unknown[]) => mockAuthRequest(...args),
  getUserData: () => mockUser,
}));

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

/** One answer per endpoint; an endpoint not named answers with an empty list. */
function answer(overrides: Record<string, Response>) {
  mockAuthRequest.mockImplementation(async (url: string) => {
    const path = new URL(url).pathname;
    if (overrides[path]) return overrides[path];
    if (path === '/v1/vaults') return json({ vaults: [] });
    if (path === '/v1/positions') return json({ positions: [] });
    if (path === '/v1/balances/inference') return json({ balances: [] });
    return json({}, 404);
  });
}

const ENV = { ...process.env };

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function use(source: 'demo' | 'api', enabled = true) {
  process.env.NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED = enabled ? 'true' : 'false';
  process.env.NEXT_PUBLIC_VAULT_DASHBOARD_DATA = source;
}

beforeEach(() => {
  mockPathname = '/vault';
  use('demo');
});

afterEach(() => {
  jest.clearAllMocks();
  process.env = { ...ENV };
});

describe('the shell', () => {
  it('says the figures are made up, on demo data only', () => {
    show(<VaultShell>content</VaultShell>);
    expect(screen.getByRole('note')).toHaveTextContent(copy.DEMO_TITLE);
    expect(screen.getByRole('note')).toHaveTextContent(copy.DEMO_BODY);
  });

  it('shows no such note on real data', () => {
    use('api');
    show(<VaultShell>content</VaultShell>);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('has the menu of the design, in its order, with one item marked as current', () => {
    mockPathname = '/vault/lending';
    show(<VaultShell>content</VaultShell>);
    const menu = screen.getByRole('navigation', { name: copy.MENU_LABEL });
    expect(within(menu).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Overview', 'Models', 'API keys', 'Usage', 'Vault', 'Lending', 'AI balances', 'Statements', 'Team and limits', 'Wallets',
    ]);
    const current = within(menu).getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page');
    expect(current.map((link) => link.textContent)).toEqual(['Lending']);
  });

  it.each([
    ['/vault', '/vault', true],
    ['/vault', `/vault/${DEMO_DEPOSIT_VAULT}`, true],
    ['/vault', '/vault/deposits/new', true],
    ['/vault', '/vault/start', true],
    ['/vault', '/vault/deposits', true],
    ['/vault', '/vault/lending', false],
    ['/vault', '/vault/team', false],
    ['/vault/lending', '/vault/lending', true],
    ['/vault/team', '/vault', false],
    ['/', '/vault', false],
    ['/', '/', true],
    ['/vault', null, false],
  ])('menu item %s on %s: %s', (href, pathname, expected) => {
    expect(isCurrent(href, pathname)).toBe(expected);
  });

  it('marks exactly one item for every vault address in the menu', () => {
    const hrefs = MENU.flatMap((group) => group.items.map((item) => item.href));
    for (const pathname of hrefs.filter((href) => href.startsWith('/vault'))) {
      expect(hrefs.filter((href) => isCurrent(href, pathname))).toEqual([pathname]);
    }
  });
});

describe('the Vault page', () => {
  it('has one main heading, the one main action and a way to get started', async () => {
    show(<VaultHome />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.TITLE);
    expect(screen.getByRole('link', { name: copy.NEW_DEPOSIT })).toHaveAttribute('href', '/vault/deposits/new');
    expect(screen.getByRole('link', { name: copy.GET_STARTED })).toHaveAttribute('href', '/vault/start');
    await screen.findByRole('table');
  });

  it('shows what the account deposited and earned, each with what it depends on', async () => {
    show(<VaultHome />);
    const summary = await screen.findByLabelText(copy.SUMMARY_LABEL);
    expect(within(summary).getByText('$100,000')).toBeInTheDocument();
    expect(within(summary).getByText(`USDM · ${copy.TILE_DEPOSITED_NOTE}`)).toBeInTheDocument();
    expect(within(summary).getByText('$109.59')).toBeInTheDocument();
    expect(within(summary).getByText(copy.TILE_LAST_YIELD_NOTE)).toBeInTheDocument();
    expect(within(summary).getByText('100%')).toBeInTheDocument();
    expect(within(summary).getByRole('link', { name: copy.CHANGE_AI_SHARE })).toHaveAttribute('href', '/vault/deposits');
    expect(within(summary).getByText(/^2d [34]h$/)).toBeInTheDocument();
  });

  it('lists each vault as the design does', async () => {
    show(<VaultHome />);
    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(4);

    const deposit = within(rows[1]);
    expect(deposit.getByRole('link', { name: 'Demo USDM vault' })).toHaveAttribute('href', `/vault/${DEMO_DEPOSIT_VAULT}`);
    expect(deposit.getByText(`${copy.curatedBy('Demo curator')} · ${copy.RISK_LABEL.lower}`)).toBeInTheDocument();
    expect(deposit.getByText('$2.1M of $3M cap')).toBeInTheDocument();
    expect(deposit.getByText('7.9% a year')).toBeInTheDocument();
    expect(deposit.getByText('last 6 cycles')).toBeInTheDocument();
    expect(deposit.getByText(copy.STATUS_LABEL.open)).toBeInTheDocument();
    expect(deposit.getByRole('link', { name: 'Deposit: Demo USDM vault' })).toHaveAttribute(
      'href',
      `/vault/deposits/new?vault=${DEMO_DEPOSIT_VAULT}`,
    );

    const lend = within(rows[2]);
    expect(lend.getByText(`${copy.curatedBy('Demo curator')} · ${copy.RISK_LABEL.medium}`)).toBeInTheDocument();
    expect(lend.getByRole('link', { name: 'Lend: Demo credit vault' })).toHaveAttribute(
      'href',
      `/vault/deposits/new?vault=${DEMO_LEND_VAULT}`,
    );
  });

  it('a planned vault offers nothing to do and no rate', async () => {
    show(<VaultHome />);
    const planned = within(within(await screen.findByRole('table')).getAllByRole('row')[3]);
    expect(planned.getByText('Demo ADA vault')).toBeInTheDocument();
    expect(planned.getByText(copy.NOT_OPEN_YET)).toBeInTheDocument();
    expect(planned.getByText(copy.STATUS_LABEL.planned)).toBeInTheDocument();
    expect(planned.queryByRole('link')).not.toBeInTheDocument();
    expect(planned.queryByText(/a year/)).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: new RegExp(DEMO_PLANNED_VAULT) })).not.toBeInTheDocument();
  });

  it('shows the AI balance as estimates, and says when one is low', async () => {
    show(<VaultHome />);
    expect(await screen.findByText(copy.aboutRequests('9,800'))).toBeInTheDocument();
    expect(screen.getByText(copy.daysLeft(12))).toBeInTheDocument();
    expect(screen.getByText(copy.aboutRequests('1,200'))).toBeInTheDocument();
    expect(screen.getByText(copy.daysLeftLow(2))).toBeInTheDocument();
    expect(screen.getByText(copy.AI_BALANCE_NOTE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.BORROW_CTA })).toHaveAttribute('href', '/vault/lending');
  });

  it('an account with nothing yet sees zeros and plain words, not blanks', async () => {
    use('api');
    answer({});
    show(<VaultHome />);
    const summary = await screen.findByLabelText(copy.SUMMARY_LABEL);
    expect(within(summary).getAllByText('$0')).toHaveLength(2);
    expect(within(summary).getAllByText(copy.TILE_NOTHING_DEPOSITED).length).toBeGreaterThan(0);
    expect(within(summary).getByText(copy.TILE_AI_SHARE_NONE)).toBeInTheDocument();
    expect(within(summary).getByText(copy.TILE_NEXT_CYCLE_UNKNOWN)).toBeInTheDocument();
    expect(within(summary).queryByRole('link')).not.toBeInTheDocument();
    expect(await screen.findByText(copy.NO_VAULTS_TITLE)).toBeInTheDocument();
    expect(await screen.findByText(copy.AI_BALANCE_NONE)).toBeInTheDocument();
  });

  it.each([
    ['a refusal', json({}, 503)],
    ['an answer without a list', json({})],
    ['a malformed vault', json({ vaults: [{ id: 'x' }] })],
  ])('reports %s for the vaults as a failure, never as "no vaults"', async (_name, vaults) => {
    use('api');
    answer({ '/v1/vaults': vaults });
    show(<VaultHome />);
    expect((await screen.findAllByText(copy.LOAD_FAILED_TITLE)).length).toBeGreaterThan(0);
    expect(screen.queryByText(copy.NO_VAULTS_TITLE)).not.toBeInTheDocument();
  });

  it('a failed AI balance does not blank the vaults, and is not shown as "no balance"', async () => {
    use('api');
    answer({ '/v1/balances/inference': json({}, 503) });
    show(<VaultHome />);
    expect(await screen.findByText(copy.NO_VAULTS_TITLE)).toBeInTheDocument();
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.AI_BALANCE_NONE)).not.toBeInTheDocument();
  });

  it('tries again on request', async () => {
    use('api');
    answer({ '/v1/balances/inference': json({}, 503) });
    show(<VaultHome />);
    const retry = await screen.findByRole('button', { name: copy.TRY_AGAIN });
    answer({});
    await userEvent.setup().click(retry);
    expect(await screen.findByText(copy.AI_BALANCE_NONE)).toBeInTheDocument();
  });

  it('fetches nothing while the flag is off', () => {
    use('api', false);
    show(<VaultHome />);
    expect(screen.getAllByRole('status', { name: copy.LOADING }).length).toBeGreaterThan(0);
    expect(mockAuthRequest).not.toHaveBeenCalled();
  });
});

describe('one vault', () => {
  it('shows its terms, its fees and every finished cycle', async () => {
    show(<VaultDetailView id={DEMO_DEPOSIT_VAULT} />);
    expect(await screen.findByRole('heading', { name: 'Demo USDM vault' })).toBeInTheDocument();
    expect(screen.getByText('10%')).toBeInTheDocument(); // creator fee
    expect(screen.getByText('$1.00')).toBeInTheDocument(); // keeper fee
    expect(screen.getByText('2%')).toBeInTheDocument(); // redemption fee
    expect(screen.getByText(copy.cycleNumber(7))).toBeInTheDocument();

    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(4); // the header and three cycles
    expect(within(rows[1]).getByText('$2,301.37')).toBeInTheDocument(); // newest first
    expect(within(rows[1]).getByText(copy.WATCHER_WAITING)).toBeInTheDocument();
    expect(within(rows[2]).getByText(copy.WATCHER_SIGNED)).toBeInTheDocument();
    expect(within(rows[3]).getByText('04'.repeat(32))).toBeInTheDocument();
    expect(screen.getByText(copy.CYCLES_NOTE)).toBeInTheDocument();
  });

  it('says so when no cycle has finished', async () => {
    show(<VaultDetailView id={DEMO_PLANNED_VAULT} />);
    expect(await screen.findByText(copy.NO_CYCLES)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it.each(['ff', '../positions', ''])('says "no such vault" for the address %p', async (id) => {
    show(<VaultDetailView id={id} />);
    expect(await screen.findByText(copy.VAULT_NOT_FOUND_TITLE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.BACK_TO_VAULTS })).toHaveAttribute('href', '/vault');
  });

  it('reports a failed load as a failure, not as a missing vault', async () => {
    use('api');
    answer({ [`/v1/vaults/${DEMO_DEPOSIT_VAULT}`]: json({}, 500) });
    show(<VaultDetailView id={DEMO_DEPOSIT_VAULT} />);
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.VAULT_NOT_FOUND_TITLE)).not.toBeInTheDocument();
  });
});

describe('your positions', () => {
  it('lists each position with how its yield is taken and its state', async () => {
    show(<PositionsList />);
    const rows = within(await screen.findByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(2);
    const first = within(rows[1]);
    expect(first.getByText('$100,000.00')).toBeInTheDocument();
    expect(first.getByText('100%')).toBeInTheDocument();
    expect(first.getByText(copy.inputSplit('75%', '25%'))).toBeInTheDocument();
    expect(first.getByText('demo-model-1')).toBeInTheDocument();
    expect(first.getByText(copy.POSITION_ACTIVE)).toBeInTheDocument();
    expect(first.getByText(`$0.175095 ${copy.CARRIED_NOTE}`)).toBeInTheDocument();
    expect(first.getByRole('link', { name: 'Demo USDM vault' })).toHaveAttribute('href', `/vault/${DEMO_DEPOSIT_VAULT}`);
    expect(first.getByRole('link', { name: copy.manageLabel('Demo USDM vault') })).toHaveAttribute('href', '/vault/deposits/1');
  });

  it('says so when there is none', async () => {
    use('api');
    answer({});
    show(<PositionsList />);
    expect(await screen.findByText(copy.NO_POSITIONS_TITLE)).toBeInTheDocument();
  });

  it('reports a failed load as a failure, never as "no positions"', async () => {
    use('api');
    answer({ '/v1/positions': json({}, 503) });
    show(<PositionsList />);
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.NO_POSITIONS_TITLE)).not.toBeInTheDocument();
  });
});

describe('the wording', () => {
  const words = Object.values(copy)
    .flatMap((value) => (typeof value === 'string' ? [value] : typeof value === 'object' ? Object.values(value) : []))
    .join('\n');

  it('promises no rate and no outcome', () => {
    expect(words).not.toMatch(/\bAPY\b|\bAPR\b|guarante|risk[- ]free|you will earn|expected return/i);
  });

  it('labels every past figure as past', () => {
    expect(copy.TILE_LAST_YIELD_NOTE).toMatch(/not a promise/);
    expect(copy.COL_PAST_YIELD).toMatch(/^Past/);
    expect(copy.lastCycles(6)).toBe('last 6 cycles');
    expect(copy.lastCycles(1)).toBe('last cycle');
    expect(copy.CYCLES_NOTE).toMatch(/say nothing about future/);
  });
});
