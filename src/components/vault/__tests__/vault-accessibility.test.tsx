// Accessibility of the vault screens (WCAG 2.1 AA): what a keyboard and a
// screen reader get. Rendered through the real hooks; data is the demo
// source, or a mocked HTTP answer when a test needs one particular state.
//
// What these tests cannot see is listed in the comment at the end.
import fs from 'fs';
import path from 'path';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_DEPOSIT_VAULT, DEMO_LEND_VAULT } from '@/lib/vault/demo-source';
import { Announcer } from '../announce';
import { Balances, Statements } from '../Balances';
import * as copy from '../copy';
import { GetStarted } from '../GetStarted';
import { Lending } from '../Lending';
import { ManageDeposit } from '../ManageDeposit';
import { NewDeposit } from '../NewDeposit';
import { LoadFailed, LoadingRows } from '../parts';
import { PositionsList } from '../PositionsList';
import { shareAfterKey } from '../ShareSlider';
import { CONTENT_ID, VaultShell } from '../shell';
import { Team } from '../Team';
import { FIELD, SOFT } from '../ui';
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

jest.mock('next/navigation', () => ({ usePathname: () => '/vault' }));

const mockAuthRequest = jest.fn();
jest.mock('@/lib/api', () => ({
  makeAuthenticatedRequest: (...args: unknown[]) => mockAuthRequest(...args),
  getUserData: () => ({ user_id: 7 }),
}));

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

function answer(byPath: Record<string, Response>) {
  mockAuthRequest.mockImplementation(async (url: string) => byPath[new URL(url).pathname] ?? json({}, 500));
}

const ENV = { ...process.env };

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return { client, ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>) };
}

function use(source: 'demo' | 'api') {
  process.env.NEXT_PUBLIC_VAULT_DASHBOARD_ENABLED = 'true';
  process.env.NEXT_PUBLIC_VAULT_DASHBOARD_DATA = source;
}

beforeEach(() => use('demo'));

afterEach(() => {
  jest.clearAllMocks();
  process.env = { ...ENV };
});

const READY = {
  steps: { eligible: 'done', terms: 'done', wallet: 'done', verification: 'not_needed', first_deposit: 'later', first_use: 'later' },
  terms: { accepted_at: '2026-12-22T14:00:00Z', version: '1.0' },
  wallet: 'addr1...test',
  verification_above: '250000000000',
  wallet_wait_hours: 48,
  can_move_money: true,
};
const A_VAULT = {
  id: DEMO_DEPOSIT_VAULT, name: 'V', kind: 'deposit', curator: 'C', risk: null, past_yield: null, last_cycle_rate: null,
  deposit_asset: 'USDM', status: 'open', strategy: 's', total_deposits: '0', cap: null, min_deposit: '0',
  fees: { ai_bps: 0, creator_bps: 0, keeper_fee: '0', redemption_bps: 0 }, cycle: 1, cycle_ends_at: null,
};
const TERMS = { limit_bps: 8000, auto_repay_bps: 8500, penalty_bps: 100, close_bps: 7000, warn_at_bps: [8200, 8400], interest_bps: 1200 };
const loanWith = (change: Record<string, unknown>) =>
  json({ loan: { pledged: '100000000000', debt: '10000000000', terms: TERMS, interest_from_yield: true, last_cycle: null, ...change } });

/** The message a screen reader is given by the always-present region. */
const said = () => document.querySelector('[role="status"][aria-live="polite"][aria-atomic="true"].sr-only') as HTMLElement;

// ---------------------------------------------------------------- the frame

describe('the frame around every screen', () => {
  it('starts with a link that jumps past the menu to the screen', async () => {
    const user = userEvent.setup();
    show(<VaultShell><p>inside</p></VaultShell>);
    await user.tab();
    const skip = screen.getByRole('link', { name: copy.SKIP_TO_CONTENT });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute('href', `#${CONTENT_ID}`);
    const target = document.getElementById(CONTENT_ID) as HTMLElement;
    expect(target).toHaveTextContent('inside');
    expect(target).toHaveAttribute('tabindex', '-1');
    // Seen when it has the focus, not only read.
    expect(skip.className).toMatch(/focus:not-sr-only/);
  });

  it('adds no second main landmark: the app layout already has the one', () => {
    show(<VaultShell><p>inside</p></VaultShell>);
    expect(screen.queryByRole('main')).not.toBeInTheDocument();
  });

  it('has the menu as lists, each group named by its heading', () => {
    show(<VaultShell><p>inside</p></VaultShell>);
    const menu = screen.getByRole('navigation', { name: copy.MENU_LABEL });
    const lists = within(menu).getAllByRole('list');
    expect(lists).toHaveLength(3);
    expect(lists[1]).toHaveAccessibleName(copy.MENU_EARN);
    expect(lists[2]).toHaveAccessibleName(copy.MENU_ORGANIZATION);
    expect(within(lists[1]).getAllByRole('listitem')).toHaveLength(4);
    for (const link of within(menu).getAllByRole('link')) expect(link.closest('li')).not.toBeNull();
  });

  it('gives every menu link a focus mark that shows on the dark menu and on the white current item', () => {
    show(<VaultShell><p>inside</p></VaultShell>);
    for (const link of within(screen.getByRole('navigation')).getAllByRole('link')) {
      expect(link.className).toMatch(/focus-visible:outline-2/);
      expect(link.className).toMatch(link.getAttribute('aria-current') ? /focus-visible:outline-neutral-950/ : /focus-visible:outline-white/);
    }
  });
});

// --------------------------------------------------- what is announced

describe('what a screen reader is told when the page changes by itself', () => {
  it('has one polite region, there before anything is said', () => {
    show(<VaultShell><p>inside</p></VaultShell>);
    expect(said()).toBeInTheDocument();
    expect(said()).toHaveTextContent('');
  });

  it('says a load has started, then that it is done', async () => {
    const { rerender, client } = show(<><Announcer /><LoadingRows /></>);
    await waitFor(() => expect(said()).toHaveTextContent(copy.LOADING));
    rerender(<QueryClientProvider client={client}><Announcer /><p>figures</p></QueryClientProvider>);
    await waitFor(() => expect(said()).toHaveTextContent(copy.LOADED));
  });

  it('does not say "loaded" when the load failed: the failure speaks for itself', async () => {
    const { rerender, client } = show(<><Announcer /><LoadingRows /></>);
    await waitFor(() => expect(said()).toHaveTextContent(copy.LOADING));
    rerender(<QueryClientProvider client={client}><Announcer /><LoadFailed onRetry={() => {}} /></QueryClientProvider>);
    await waitFor(() => expect(said()).not.toHaveTextContent(copy.LOADING));
    expect(said()).not.toHaveTextContent(copy.LOADED);
    expect(screen.getByRole('alert')).toHaveTextContent(copy.LOAD_FAILED_TITLE);
  });

  it('says it when a loan becomes another health word', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({}), '/v1/org/me': json({ me: { role: 'owner' } }) });
    const { client } = show(<><Announcer /><Lending /></>);
    expect(await screen.findByText(copy.HEALTH_WORD.safe)).toBeInTheDocument();
    expect(said()).not.toHaveTextContent(copy.HEALTH_WORD.safe); // nothing changed yet
    answer({ '/v1/loan': loanWith({ debt: '83000000000' }), '/v1/org/me': json({ me: { role: 'owner' } }) });
    await act(async () => {
      await client.refetchQueries();
    });
    await waitFor(() => expect(said()).toHaveTextContent(copy.healthNow(copy.HEALTH_WORD.warning)));
  });

  it('holds the loading blocks still for anyone who asked for less motion', () => {
    const { container } = show(<LoadingRows rows={2} />);
    const blocks = container.querySelectorAll('.animate-pulse');
    expect(blocks).toHaveLength(2);
    blocks.forEach((block) => expect(block.className).toMatch(/motion-reduce:animate-none/));
  });

  it('a failed load is in the page colour, with no stray heading and a full-size button', () => {
    show(<LoadFailed onRetry={() => {}} />);
    const alert = screen.getByRole('alert');
    expect(alert.className).toMatch(/(^| )text-foreground( |$)/);
    expect(alert.className).not.toMatch(/(^| )text-destructive( |$)/);
    expect(within(alert).queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: copy.TRY_AGAIN }).className).toMatch(/min-h-11/);
  });
});

// ------------------------------------------------------------- the slider

describe('the AI share slider', () => {
  const slider = async () => (await screen.findByRole('slider', { name: copy.FIELD_SHARE })) as HTMLInputElement;

  it('is a slider with its range, and says its value in words', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const share = await slider();
    expect(share).toHaveAttribute('type', 'range');
    expect(share).toHaveAttribute('min', '0');
    expect(share).toHaveAttribute('max', '10000');
    expect(share).toHaveAttribute('aria-valuetext', '100% as AI, 0% as cash');
    fireEvent.change(share, { target: { value: '7000' } });
    expect(share).toHaveAttribute('aria-valuetext', '70% as AI, 30% as cash');
  });

  it('moves with the arrow keys, Page Up and Page Down, Home and End', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const share = await slider();
    const press = (key: string) => fireEvent.keyDown(share, { key });
    press('Home');
    expect(share).toHaveValue('0');
    press('ArrowRight');
    press('ArrowUp');
    expect(share).toHaveValue('1000');
    press('PageUp');
    expect(share).toHaveValue('2000');
    press('ArrowLeft');
    expect(share).toHaveValue('1500');
    press('ArrowDown');
    press('PageDown');
    expect(share).toHaveValue('0');
    press('ArrowLeft'); // stays at the end
    expect(share).toHaveValue('0');
    press('End');
    expect(share).toHaveValue('10000');
    expect(share).toHaveAttribute('aria-valuetext', '100% as AI, 0% as cash');
  });

  it('leaves every other key alone, Tab among them', () => {
    expect(shareAfterKey('Tab', 5000)).toBeNull();
    expect(shareAfterKey('a', 5000)).toBeNull();
    expect(shareAfterKey('ArrowRight', 10_000)).toBe(10_000);
    expect(shareAfterKey('PageDown', 500)).toBe(0);
  });

  it('is the same slider when changing a deposit', async () => {
    show(<ManageDeposit id="1" />);
    const share = await screen.findByRole('slider', { name: copy.SHARE_NEW });
    fireEvent.keyDown(share, { key: 'Home' });
    expect(share).toHaveValue('0');
    expect(share).toHaveAttribute('aria-valuetext', '0% as AI, 100% as cash');
    expect(share.className).toMatch(/focus-visible:outline-2/);
    expect(share.className).toMatch(/h-11/);
  });
});

// --------------------------------------------------------- a new deposit

describe('a new deposit, by keyboard and by screen reader', () => {
  const main = () => screen.getByRole('button', { name: copy.REVIEW_AND_SIGN });
  const amount = async () => (await screen.findByLabelText(copy.FIELD_AMOUNT)) as HTMLInputElement;

  it('marks the amount as required, for the eye and for a screen reader', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const field = await amount();
    expect(field).toBeRequired();
    const mark = screen.getByText(`(${copy.REQUIRED})`);
    expect(mark).toHaveAttribute('aria-hidden', 'true'); // said once, by the field
  });

  it('after a refused press, the keyboard is on the field the message is about', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const field = await amount();
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(main());
    expect(field).toHaveFocus();
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field).toHaveAccessibleDescription(expect.stringContaining(copy.AMOUNT_PROBLEM.empty));
    expect(screen.getByRole('alert')).toHaveTextContent(copy.AMOUNT_PROBLEM.empty);
  });

  it('shows the risks in plain words, and the box that says they were read points at them', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await amount();
    expect(screen.getByRole('heading', { name: copy.RISKS_TITLE })).toBeInTheDocument();
    expect(screen.getByText(copy.RISKS_BODY)).toBeInTheDocument();
    const box = screen.getByRole('checkbox', { name: copy.ACKNOWLEDGE });
    expect(box).toHaveAttribute('type', 'checkbox');
    expect(box).toBeRequired();
    expect(box).toHaveAccessibleDescription(expect.stringContaining(copy.RISKS_BODY));
  });

  it('keeps the main button off until the box is ticked, says why, and the box works from the keyboard', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await amount();
    const box = screen.getByRole('checkbox', { name: copy.ACKNOWLEDGE });
    await waitFor(() => expect(main()).toBeDisabled()); // once the member's role is known
    expect(screen.getByText(copy.ACK_NEEDED.one)).toBeInTheDocument();
    box.focus();
    await user.keyboard(' ');
    expect(box).toBeChecked();
    expect(main()).toBeEnabled();
    expect(screen.queryByText(copy.ACK_NEEDED.one)).not.toBeInTheDocument();
    await user.keyboard(' ');
    expect(main()).toBeDisabled();
  });

  it('a lender has two boxes; the one about a loss points at the loss rule', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_LEND_VAULT} />);
    const loss = await screen.findByRole('checkbox', { name: copy.ACKNOWLEDGE_LOSS });
    await waitFor(() => expect(loss).toHaveAccessibleDescription(expect.stringContaining(copy.LEND_LOSS_RULE)));
    expect(screen.getByText(copy.ACK_NEEDED.both)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: copy.ACKNOWLEDGE }));
    expect(main()).toBeDisabled();
    await user.click(loss);
    expect(main()).toBeEnabled();
  });

  it('each box is a whole row to tap, at least 44 px high', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await amount();
    const row = screen.getByRole('checkbox', { name: copy.ACKNOWLEDGE }).closest('label') as HTMLElement;
    expect(row.className).toMatch(/min-h-11/);
    expect(row).toHaveTextContent(copy.ACKNOWLEDGE);
  });

  it('"nothing was sent" takes the focus and shows it; closing it gives the focus back to the button', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), '1000');
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(main());
    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(copy.SIGN_NOT_READY_TITLE);
    expect(notice).toHaveFocus();
    expect(notice.className).toMatch(/focus-visible:outline-2/);
    expect(notice.className).not.toMatch(/outline-none/);
    await user.click(within(notice).getByRole('button', { name: copy.BACK_TO_FORM }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(main()).toHaveFocus();
  });

  it('Escape closes "nothing was sent" too, and the focus is not trapped in it', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), '1000');
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(main());
    const notice = screen.getByRole('alert');
    await user.tab();
    expect(within(notice).getByRole('button', { name: copy.BACK_TO_FORM })).toHaveFocus();
    await user.tab();
    expect(notice).not.toContainElement(document.activeElement as HTMLElement); // Tab leaves it
    await user.tab({ shift: true });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(main()).toHaveFocus();
  });

  it('reads a new estimate out whole, from a region that was there before the estimate', async () => {
    const user = userEvent.setup();
    const { container } = show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const field = await amount();
    const region = container.querySelector('form [aria-live="polite"][aria-atomic="true"]') as HTMLElement;
    expect(region).toBeInTheDocument();
    expect(region).toBeEmptyDOMElement();
    await user.type(field, '100000');
    expect(container.querySelector('form [aria-live="polite"][aria-atomic="true"]')).toBe(region);
    expect(region).toHaveTextContent(copy.EST_AS_AI);
    expect(region).toHaveTextContent(copy.EST_AS_CASH);
  });

  it('ties the model note to the model field', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    expect(await screen.findByLabelText(copy.FIELD_MODEL)).toHaveAccessibleDescription(copy.MODEL_NOTE);
  });

  it('with no model to choose there is no label left pointing at nothing', async () => {
    use('api');
    answer({
      '/v1/vaults': json({ vaults: [A_VAULT] }),
      '/v1/models': json({ models: [] }),
      '/v1/org/me': json({ me: { role: 'owner' } }),
      '/v1/onboarding': json({ onboarding: READY }),
    });
    const { container } = show(<NewDeposit vaultId={null} />);
    expect(await screen.findByText(copy.NO_MODELS)).toBeInTheDocument();
    expect(screen.getByText(copy.FIELD_MODEL).tagName).toBe('P');
    container.querySelectorAll('label[for]').forEach((label) => {
      expect(document.getElementById(label.getAttribute('for') as string)).not.toBeNull();
    });
  });

  it('numbers the steps once: the list counts, the drawn number is for the eye', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const steps = within(await screen.findByRole('list', { name: copy.FLOW_LABEL })).getAllByRole('listitem');
    expect(steps).toHaveLength(copy.FLOW_STEPS.length);
    steps.forEach((step, index) => {
      const number = step.querySelector('[aria-hidden="true"]') as HTMLElement;
      expect(number).toHaveTextContent(String(index + 1));
    });
  });
});

// ------------------------------------------------------ managing a deposit

describe('changing a deposit and withdrawing, by keyboard', () => {
  const form = (title: string) => within(screen.getByRole('heading', { name: title }).closest('form') as HTMLElement);

  it('marks the amount to withdraw as required and ties the timing note to it', async () => {
    show(<ManageDeposit id="1" />);
    const field = await screen.findByLabelText(copy.WITHDRAW_AMOUNT);
    expect(field).toBeRequired();
    expect(field).toHaveAccessibleDescription(copy.WITHDRAW_TIMING);
    expect(field.className).toMatch(/min-w-0/); // can narrow on a 320 px screen
  });

  it('a refused withdrawal puts the keyboard on the amount, with the reason read with it', async () => {
    const user = userEvent.setup();
    show(<ManageDeposit id="1" />);
    const field = await screen.findByLabelText(copy.WITHDRAW_AMOUNT);
    await user.click(form(copy.WITHDRAW_TITLE).getByRole('button', { name: copy.REVIEW_WITHDRAW_BUTTON }));
    expect(field).toHaveFocus();
    expect(field).toHaveAccessibleDescription(expect.stringContaining(copy.WITHDRAW_PROBLEM.empty));
  });

  it('after "nothing was sent", the focus goes back to the button of the form that opened it', async () => {
    const user = userEvent.setup();
    show(<ManageDeposit id="1" />);
    await user.type(await screen.findByLabelText(copy.WITHDRAW_AMOUNT), '10');
    const button = form(copy.WITHDRAW_TITLE).getByRole('button', { name: copy.REVIEW_WITHDRAW_BUTTON });
    await user.click(button);
    expect(screen.getByRole('alert')).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(button).toHaveFocus();

    fireEvent.change(screen.getByRole('slider', { name: copy.SHARE_NEW }), { target: { value: '5000' } });
    const shareButton = form(copy.SHARE_TITLE).getByRole('button', { name: copy.REVIEW_SHARE_CHANGE });
    await user.click(shareButton);
    await user.click(within(screen.getByRole('alert')).getByRole('button', { name: copy.BACK_TO_FORM }));
    expect(shareButton).toHaveFocus();
  });

  it('the share button says when the change takes effect', async () => {
    show(<ManageDeposit id="1" />);
    fireEvent.change(await screen.findByRole('slider', { name: copy.SHARE_NEW }), { target: { value: '5000' } });
    expect(form(copy.SHARE_TITLE).getByRole('button', { name: copy.REVIEW_SHARE_CHANGE })).toHaveAccessibleDescription(copy.SHARE_EFFECT);
  });
});

// ----------------------------------------------------------------- lending

describe('drawing on a loan', () => {
  const draw = () => screen.getByRole('button', { name: copy.DRAW_AI });

  it('keeps Draw off until the box about automatic repayment is ticked; the box points at the rule', async () => {
    const user = userEvent.setup();
    show(<Lending />);
    const box = await screen.findByRole('checkbox', { name: copy.ACKNOWLEDGE_AUTO_REPAY_PLACEHOLDER });
    await waitFor(() => expect(draw()).toBeDisabled()); // once the member's role is known
    expect(box).toHaveAttribute('type', 'checkbox');
    expect(box).toBeRequired();
    expect(box).toHaveAccessibleDescription(copy.autoRepayRule('85%', '1%', '82% and at 84%'));
    expect(screen.getByText(copy.ACK_NEEDED.one)).toBeInTheDocument();
    await user.click(box);
    expect(draw()).toBeEnabled();
    expect(screen.queryByText(copy.ACK_NEEDED.one)).not.toBeInTheDocument();
    // Signing is not connected: it says so, and still sends nothing.
    expect(draw()).toHaveAttribute('aria-disabled', 'true');
    expect(draw()).toHaveAccessibleDescription(copy.LOAN_ACTIONS_NOT_READY);
    await user.click(draw());
    expect(mockAuthRequest).not.toHaveBeenCalled();
  });

  it('never ties Repay or Close to the box: the way out waits for nothing', async () => {
    show(<Lending />);
    await screen.findByRole('checkbox', { name: copy.ACKNOWLEDGE_AUTO_REPAY_PLACEHOLDER });
    await waitFor(() => expect(draw()).toBeDisabled());
    for (const name of [copy.REPAY, copy.CLOSE_LOAN]) {
      expect(screen.getByRole('button', { name })).toBeEnabled();
    }
  });

  it('the words of the box are a marked placeholder until the final ones are written', () => {
    expect(copy.ACKNOWLEDGE_AUTO_REPAY_PLACEHOLDER).toMatch(/^\[Placeholder: /);
  });

  it('a member who may not act can reach every button and hears who can', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({}), '/v1/org/me': json({ me: { role: 'viewer' } }) });
    show(<Lending />);
    expect(await screen.findByRole('note')).toHaveTextContent(copy.ROLE_NOT_ALLOWED);
    for (const name of [copy.DRAW_AI, copy.REPAY, copy.CLOSE_LOAN]) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeEnabled();
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription(expect.stringContaining(copy.ROLE_NOT_ALLOWED));
    }
  });
});

// --------------------------------------------- figures, tables and headings

describe('figures read as words', () => {
  it('reads the countdown as days and hours, and large figures as millions', async () => {
    show(<VaultHome />);
    const summary = await screen.findByRole('region', { name: copy.SUMMARY_LABEL });
    const short = within(summary).getByText(/^\d+d \d+h$/);
    expect(short).toHaveAttribute('aria-hidden', 'true');
    expect(within(summary).getByText(/^\d+ days? \d+ hours?$/).className).toMatch(/sr-only/);
    const table = await screen.findByRole('table', { name: copy.VAULTS_TITLE });
    const compact = within(table).getAllByText(/^\$[\d.]+[KMB] of \$[\d.]+[KMB] cap$/);
    expect(compact.length).toBeGreaterThan(0);
    compact.forEach((figure) => expect(figure).toHaveAttribute('aria-hidden', 'true'));
    expect(within(table).getAllByText(/^\$[\d.]+ (thousand|million|billion) of \$[\d.]+ (thousand|million|billion) cap$/)).toHaveLength(compact.length);
  });

  it('says in words what a balance bar shows', async () => {
    show(<Balances />);
    expect(await screen.findByText(copy.balanceLevel('64%'))).toHaveClass('sr-only');
    expect(screen.getByText(copy.balanceLevel('18%'))).toBeInTheDocument();
  });
});

describe('tables', () => {
  /** Every table has a name, column headings, and a frame the keyboard can scroll. */
  function expectFramed(table: HTMLElement, name: string) {
    expect(table).toHaveAccessibleName(name);
    expect(within(table).getAllByRole('columnheader').length).toBeGreaterThan(1);
    const frame = table.closest('[tabindex="0"]') as HTMLElement;
    expect(frame).not.toBeNull();
    expect(frame).toHaveAttribute('role', 'group');
    expect(frame).toHaveAccessibleName(name);
    expect(frame.className).toMatch(/overflow-x-auto/);
    expect(frame.className).toMatch(/focus-visible:outline-2/);
  }

  it('the vaults', async () => {
    show(<VaultHome />);
    expectFramed(await screen.findByRole('table', { name: copy.VAULTS_TITLE }), copy.VAULTS_TITLE);
  });

  it('the members and the roles', async () => {
    show(<Team />);
    expectFramed(await screen.findByRole('table', { name: copy.MEMBERS_TITLE }), copy.MEMBERS_TITLE);
    expectFramed(screen.getByRole('table', { name: copy.ROLES_TITLE }), copy.ROLES_TITLE);
  });

  it('the finished cycles, each row named "Cycle N"', async () => {
    show(<VaultDetailView id={DEMO_DEPOSIT_VAULT} />);
    const table = await screen.findByRole('table');
    const frame = table.closest('[tabindex="0"]') as HTMLElement;
    expect(frame).toHaveAttribute('role', 'group');
    expect(frame).toHaveAccessibleName(copy.CYCLES_TITLE);
    expect(table.querySelector('caption')).toHaveTextContent(copy.ROOT_NOTE);
    const first = within(table).getAllByRole('rowheader')[0];
    expect(first.querySelector('.sr-only')).toHaveTextContent(/^Cycle \d+$/);
  });

  it('your deposits', async () => {
    show(<PositionsList />);
    const table = await screen.findByRole('table');
    expect(table.querySelector('caption')).toHaveTextContent(copy.YOUR_DEPOSITS);
    expect(table.querySelector('caption')).toHaveClass('sr-only');
  });
});

const SCREENS: [string, () => React.ReactElement][] = [
  ['the Vault page', () => <VaultHome />],
  ['one vault', () => <VaultDetailView id={DEMO_DEPOSIT_VAULT} />],
  ['a lending vault', () => <VaultDetailView id={DEMO_LEND_VAULT} />],
  ['a new deposit', () => <NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />],
  ['lending to borrowers', () => <NewDeposit vaultId={DEMO_LEND_VAULT} />],
  ['your deposits', () => <PositionsList />],
  ['one deposit', () => <ManageDeposit id="1" />],
  ['Lending', () => <Lending />],
  ['getting started', () => <GetStarted />],
  ['AI balances', () => <Balances />],
  ['statements', () => <Statements />],
  ['Team and limits', () => <Team />],
];

/** Waits until nothing on the screen is still loading. */
async function settled() {
  await waitFor(() => expect(screen.queryByRole('status', { name: copy.LOADING })).not.toBeInTheDocument());
}

describe.each(SCREENS)('%s', (name, make) => {
  it('has headings in order, none skipped', async () => {
    show(make());
    await settled();
    const levels = screen.queryAllByRole('heading').map((heading) => Number(heading.tagName.slice(1)));
    if (name !== 'your deposits') expect(levels.filter((level) => level === 1)).toHaveLength(1); // its page adds the heading
    levels.reduce((before, level) => {
      expect(level).toBeLessThanOrEqual(before + 1);
      return level;
    }, name === 'your deposits' ? 1 : 0);
  });

  it('names every field, and every link and button says what it does', async () => {
    const { container } = show(make());
    await settled();
    container.querySelectorAll<HTMLElement>('input, select, textarea').forEach((field) => expect(field).toHaveAccessibleName());
    container.querySelectorAll<HTMLElement>('a, button').forEach((control) => {
      expect(control).toHaveAccessibleName();
      expect(control).not.toHaveAccessibleName(/^(click here|here|more|link)$/i);
    });
  });

  it('makes every link, button and field at least 44 px high to the touch', async () => {
    const { container } = show(make());
    await settled();
    container.querySelectorAll<HTMLElement>('a, button, select, input').forEach((control) => {
      const row = control.getAttribute('type') === 'checkbox' ? (control.closest('label') as HTMLElement) : control;
      expect(row.className).toMatch(/(^| )(min-h-11|h-11)( |$)/);
    });
  });

  it('keeps list semantics where the bullets are removed', async () => {
    const { container } = show(make());
    await settled();
    container.querySelectorAll('ul, ol').forEach((list) => expect(list).toHaveAttribute('role', 'list'));
  });
});

describe('one vault, in every state', () => {
  it.each([
    ['while it loads', null, copy.TITLE],
    ['when the load failed', json({}, 503), copy.TITLE],
    ['when there is no such vault', json({}, 404), copy.VAULT_NOT_FOUND_TITLE],
  ])('has its one main heading %s', async (_name, response, title) => {
    use('api');
    if (response) answer({ [`/v1/vaults/${DEMO_DEPOSIT_VAULT}`]: response });
    else mockAuthRequest.mockImplementation(() => new Promise(() => {}));
    show(<VaultDetailView id={DEMO_DEPOSIT_VAULT} />);
    if (response) await settled();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent(title);
  });

  it('has the vault name as its main heading once loaded', async () => {
    show(<VaultDetailView id={DEMO_DEPOSIT_VAULT} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Demo USDM vault' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

// ---------------------------------------------------------------- colours

// Contrast is worked out here from the theme's own tokens (globals.css), so
// a change of token that takes the text under 4.5:1 fails a test.
describe('contrast, worked out from the theme tokens', () => {
  const css = fs.readFileSync(path.join(process.cwd(), 'src/app/globals.css'), 'utf8');
  const [lightCss, darkCss] = [css.slice(css.indexOf(':root {'), css.indexOf('.dark {')), css.slice(css.indexOf('.dark {'))];
  type Rgb = [number, number, number];
  function token(block: string, name: string): Rgb {
    const found = new RegExp(`--${name}:\\s*([\\d.]+)\\s+([\\d.]+)%\\s+([\\d.]+)%`).exec(block);
    if (!found) throw new Error(`no token --${name}`);
    const [h, s, l] = [Number(found[1]), Number(found[2]) / 100, Number(found[3]) / 100];
    const a = s * Math.min(l, 1 - l);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255;
    };
    return [f(0), f(8), f(4)];
  }
  const luminance = (rgb: Rgb) => {
    const [r, g, b] = rgb.map((c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: Rgb, b: Rgb) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);
  const over = (top: Rgb, under: Rgb, alpha: number) => top.map((c, i) => c * alpha + under[i] * (1 - alpha)) as Rgb;
  const alphaOf = (classes: string, prefix: string) => Number((new RegExp(`${prefix}-foreground/(\\d+)`).exec(classes) as RegExpExecArray)[1]) / 100;

  it.each([
    ['light', lightCss],
    ['dark', darkCss],
  ])('secondary text is at least 4.5:1 on the page, a card and a muted block (%s theme)', (_theme, block) => {
    const foreground = token(block, 'foreground');
    const alpha = alphaOf(SOFT, 'text');
    for (const surface of ['background', 'card', 'muted']) {
      const under = token(block, surface);
      expect(ratio(over(foreground, under, alpha), under)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each([
    ['light', lightCss],
    ['dark', darkCss],
  ])('the edge of a field is at least 3:1 against the page and a card (%s theme)', (_theme, block) => {
    const foreground = token(block, 'foreground');
    const alpha = alphaOf(FIELD, 'border');
    for (const surface of ['background', 'card']) {
      const under = token(block, surface);
      expect(ratio(over(foreground, under, alpha), under)).toBeGreaterThanOrEqual(3);
    }
  });

  it('shows why the theme grey and the theme red are not used for text here', () => {
    expect(ratio(token(lightCss, 'muted-foreground'), token(lightCss, 'card'))).toBeLessThan(4.5);
    expect(ratio(token(lightCss, 'destructive'), token(lightCss, 'background'))).toBeLessThan(4.5);
  });

  it('no vault screen uses the theme grey, the theme red, or a focus mark switched off on something that takes the focus', () => {
    const folder = path.join(process.cwd(), 'src/components/vault');
    for (const file of fs.readdirSync(folder).filter((name) => name.endsWith('.tsx'))) {
      const source = fs.readFileSync(path.join(folder, file), 'utf8');
      expect([file, /text-muted-foreground/.test(source)]).toEqual([file, false]);
      expect([file, /(^|[ '"`])text-destructive/.test(source)]).toEqual([file, false]);
      expect([file, /border-foreground\/40/.test(source)]).toEqual([file, false]);
      // The one place it is allowed: the block the skip link lands on.
      if (file !== 'shell.tsx') expect([file, /outline-none/.test(source)]).toEqual([file, false]);
    }
  });
});

// Not seen by these tests, and to be checked by hand in a browser with a
// screen reader: what is actually spoken and when; the look of the focus
// marks; the real size of touch targets; reflow at 320 px; the native
// drawing of the slider and the checkboxes; reduced motion as the browser
// applies it.
