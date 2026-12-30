// Getting started, the deposit flow, Lending and Team and limits, rendered
// through the real hooks and readers. Data is the demo source, or a mocked
// HTTP answer when the test is about one particular state.
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEMO_DEPOSIT_VAULT, DEMO_LEND_VAULT, DEMO_PLANNED_VAULT } from '@/lib/vault/demo-source';
import { Balances, Statements } from '../Balances';
import * as copy from '../copy';
import { GetStarted } from '../GetStarted';
import { Lending } from '../Lending';
import { ManageDeposit } from '../ManageDeposit';
import { NewDeposit } from '../NewDeposit';
import { Team } from '../Team';

jest.mock('lucide-react', () => ({ AlertTriangle: () => <span />, Info: () => <span /> }));

jest.mock('next/link', () => {
  const MockLink = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  );
  return MockLink;
});

const mockAuthRequest = jest.fn();
let mockUser: { user_id: number } | null = { user_id: 7 };
jest.mock('@/lib/api', () => ({
  makeAuthenticatedRequest: (...args: unknown[]) => mockAuthRequest(...args),
  getUserData: () => mockUser,
}));

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as Response;

function answer(byPath: Record<string, Response>) {
  mockAuthRequest.mockImplementation(async (url: string) => byPath[new URL(url).pathname] ?? json({}, 500));
}

const ENV = { ...process.env };

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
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

const STEPS = { eligible: 'done', terms: 'done', wallet: 'next', verification: 'not_needed', first_deposit: 'later', first_use: 'later' };
const ONBOARDING = {
  steps: STEPS,
  terms: { accepted_at: '2026-12-22T14:00:00Z', version: '1.0' },
  wallet: null,
  verification_above: '250000000000',
  wallet_wait_hours: 48,
  can_move_money: true,
};

describe('getting started', () => {
  it('shows the six steps in order, each with its state as a word', async () => {
    show(<GetStarted />);
    await screen.findByText(copy.stepsDone(3, 6));
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles.slice(0, 6)).toEqual(Object.values(copy.STEP_TITLE));
    expect(screen.getByText(copy.stepsDone(3, 6))).toBeInTheDocument();
    expect(screen.getAllByText(copy.STEP_STATE.done)).toHaveLength(3);
    expect(screen.getByText(copy.STEP_STATE.next)).toBeInTheDocument();
    expect(screen.getByText(copy.STEP_STATE.later)).toBeInTheDocument();
  });

  it('says what was done, with the facts from the service', async () => {
    show(<GetStarted />);
    expect(await screen.findByText(copy.walletLinked('addr1...demo'))).toBeInTheDocument();
    expect(screen.getByText(/^Accepted on .*2026.* Version 1\.0\.$/)).toBeInTheDocument();
    expect(screen.getByText(copy.onlyAbove('$100,000'))).toBeInTheDocument();
    expect(screen.getByText(copy.walletWait(24))).toBeInTheDocument();
    expect(screen.getByText(copy.RISKS_BODY)).toBeInTheDocument();
  });

  it('offers the one next action: the first deposit', async () => {
    show(<GetStarted />);
    expect(await screen.findByRole('link', { name: copy.MAKE_A_DEPOSIT })).toHaveAttribute('href', '/vault/deposits/new');
    expect(screen.queryByRole('link', { name: copy.LINK_WALLET })).not.toBeInTheDocument();
  });

  it('takes the threshold and the wait from the service, not from this page', async () => {
    use('api');
    answer({ '/v1/onboarding': json({ onboarding: ONBOARDING }) });
    show(<GetStarted />);
    expect(await screen.findByText(copy.onlyAbove('$250,000'))).toBeInTheDocument();
    expect(screen.getByText(copy.walletWait(48))).toBeInTheDocument();
    expect(screen.getByText(copy.stepsDone(2, 6))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.LINK_WALLET })).toHaveAttribute('href', '/settings/inference-balance');
    expect(screen.queryByRole('link', { name: copy.MAKE_A_DEPOSIT })).not.toBeInTheDocument();
  });

  it('a member who cannot move money sees the steps, no action, and who can act', async () => {
    use('api');
    answer({ '/v1/onboarding': json({ onboarding: { ...ONBOARDING, can_move_money: false } }) });
    show(<GetStarted />);
    expect(await screen.findByText(copy.START_READ_ONLY)).toBeInTheDocument();
    expect(screen.getByText(copy.STEP_TITLE.wallet)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: copy.LINK_WALLET })).not.toBeInTheDocument();
  });

  it.each([
    ['a refusal', json({}, 503)],
    ['a state with a step missing', json({ onboarding: { ...ONBOARDING, steps: { ...STEPS, wallet: undefined } } })],
  ])('shows %s as a failure and marks no step done', async (_name, response) => {
    use('api');
    answer({ '/v1/onboarding': response });
    show(<GetStarted />);
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.STEP_STATE.done)).not.toBeInTheDocument();
  });
});

const READY = { ...ONBOARDING, steps: { ...STEPS, wallet: 'done' }, wallet: 'addr1...test' };
const A_VAULT = {
  id: DEMO_DEPOSIT_VAULT, name: 'V', kind: 'deposit', curator: 'C', risk: null, past_yield: null, last_cycle_rate: null,
  deposit_asset: 'USDM', status: 'open', strategy: 's', total_deposits: '0', cap: null, min_deposit: '0',
  fees: { ai_bps: 0, creator_bps: 0, keeper_fee: '0', redemption_bps: 0 }, cycle: 1, cycle_ends_at: null,
};
const depositAnswers = (vaults: unknown[], onboarding: Response | null = json({ onboarding: READY })) => ({
  '/v1/vaults': json({ vaults }),
  '/v1/models': json({ models: [{ id: 'm1', name: 'Model one' }] }),
  '/v1/org/me': json({ me: { role: 'owner' } }),
  ...(onboarding ? { '/v1/onboarding': onboarding } : {}),
});

describe('what stands between an account and a deposit', () => {
  const main = () => screen.getByRole('button', { name: copy.REVIEW_AND_SIGN });
  const fillAndPress = async (user: ReturnType<typeof userEvent.setup>, typed: string) => {
    await user.type(await screen.findByLabelText(copy.FIELD_AMOUNT), typed);
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(main());
  };

  it.each([
    ['eligible', 'eligibility'],
    ['terms', 'terms'],
    ['wallet', 'wallet'],
  ] as const)('with the step "%s" not done, it says so, links to getting started and sends nothing', async (step, missing) => {
    const user = userEvent.setup();
    use('api');
    answer(depositAnswers([A_VAULT], json({ onboarding: { ...READY, steps: { ...READY.steps, [step]: 'next' } } })));
    show(<NewDeposit vaultId={null} />);
    await fillAndPress(user, '1000');
    expect(screen.getByText(copy.NOT_READY[missing])).toHaveTextContent(/No money moved/);
    expect(screen.getByRole('link', { name: copy.NOT_READY_LINK })).toHaveAttribute('href', '/vault/start');
    expect(main()).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
  });

  it('when the account state cannot be loaded, nobody is taken to be ready', async () => {
    const user = userEvent.setup();
    use('api');
    answer(depositAnswers([A_VAULT], json({}, 503)));
    show(<NewDeposit vaultId={null} />);
    await fillAndPress(user, '1000');
    expect(screen.getByText(copy.NOT_READY_UNKNOWN)).toBeInTheDocument();
    expect(main()).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
  });

  it('asks for verification above the threshold only, and a smaller amount goes on', async () => {
    const user = userEvent.setup();
    use('api');
    answer(depositAnswers([A_VAULT]));
    show(<NewDeposit vaultId={null} />);
    await fillAndPress(user, '250000.01');
    expect(screen.getByText(copy.NOT_READY.verification)).toBeInTheDocument();
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText(copy.FIELD_AMOUNT));
    await user.type(screen.getByLabelText(copy.FIELD_AMOUNT), '250000');
    expect(screen.queryByText(copy.NOT_READY.verification)).not.toBeInTheDocument();
    await user.click(main());
    expect(screen.getByText(copy.SIGN_NOT_READY_TITLE)).toBeInTheDocument();
  });

  it('a paused vault says since when, that withdrawals still work, and is not offered', async () => {
    use('api');
    const paused = { ...A_VAULT, id: DEMO_LEND_VAULT, name: 'Stopped', status: 'paused', paused_since: '2026-12-20T10:00:00Z' };
    answer(depositAnswers([A_VAULT, paused]));
    show(<NewDeposit vaultId={DEMO_LEND_VAULT} />);
    const notice = await screen.findByText(copy.pausedNotice('Stopped', 'Dec 20, 2026'));
    expect(notice).toHaveAttribute('role', 'status');
    expect(notice).toHaveTextContent(/Withdrawals still work/);
    expect(screen.queryByLabelText(copy.FIELD_VAULT)).not.toBeInTheDocument(); // one open vault: nothing to choose
    expect(screen.queryByText('Stopped', { selector: 'option' })).not.toBeInTheDocument();
  });

  it('a paused vault with no date still says it is paused', async () => {
    use('api');
    answer(depositAnswers([A_VAULT, { ...A_VAULT, id: DEMO_LEND_VAULT, name: 'Stopped', status: 'paused' }]));
    show(<NewDeposit vaultId={DEMO_LEND_VAULT} />);
    expect(await screen.findByText(copy.pausedNotice('Stopped', null))).toBeInTheDocument();
  });

  it('a full vault says it is full before anything is typed, and sends nothing', async () => {
    const user = userEvent.setup();
    use('api');
    answer(depositAnswers([{ ...A_VAULT, total_deposits: '5000000', cap: '5000000' }]));
    show(<NewDeposit vaultId={null} />);
    expect(await screen.findByText(copy.AMOUNT_PROBLEM.at_cap)).toHaveTextContent(/No money moved/);
    await fillAndPress(user, '1');
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
  });
});

describe('lending to borrowers', () => {
  const main = () => screen.getByRole('button', { name: copy.REVIEW_AND_SIGN });

  it('shows how lending earns, what is lent, what can leave now, the fund and the loss rule, before the form', async () => {
    show(<NewDeposit vaultId={DEMO_LEND_VAULT} />);
    expect(await screen.findByRole('heading', { name: copy.LEND_TITLE })).toBeInTheDocument();
    const facts = within((await screen.findByRole('heading', { name: copy.LEND_FACTS_TITLE })).parentElement as HTMLElement);
    expect(facts.getByText(copy.LEND_HOW)).toBeInTheDocument();
    expect(facts.getByText('$416,000.00')).toBeInTheDocument();
    expect(facts.getByText(copy.lentOf('65%', '85%'))).toBeInTheDocument();
    expect(facts.getByText('$224,000.00')).toBeInTheDocument();
    expect(facts.getByText(copy.LEND_AVAILABLE_NOTE)).toBeInTheDocument();
    expect(facts.getByText('$12,500.00')).toBeInTheDocument();
    expect(facts.getByText(copy.lendFundNote('10%'))).toBeInTheDocument();
    expect(facts.getByText(copy.LEND_LOSS_RULE)).toBeInTheDocument();
  });

  it('cannot go on without the loss acknowledgment as well as the risk one', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_LEND_VAULT} />);
    await user.type(await screen.findByLabelText(copy.FIELD_AMOUNT), '1000');
    await screen.findByRole('heading', { name: copy.LEND_FACTS_TITLE });
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    expect(main()).toBeDisabled();
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE_LOSS));
    expect(main()).toBeEnabled();
    await user.click(main());
    expect(screen.getByText(copy.SIGN_NOT_READY_TITLE)).toBeInTheDocument();
  });

  it('an ordinary vault asks for no loss acknowledgment and shows no lending panel', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await screen.findByLabelText(copy.FIELD_AMOUNT);
    expect(screen.queryByLabelText(copy.ACKNOWLEDGE_LOSS)).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: copy.LEND_FACTS_TITLE })).not.toBeInTheDocument();
  });

  it('without the lending figures nobody can lend, and it says no money moved', async () => {
    const user = userEvent.setup();
    use('api');
    const lend = { ...A_VAULT, kind: 'lend', total_deposits: '1000' };
    answer({ ...depositAnswers([lend]), [`/v1/vaults/${DEMO_DEPOSIT_VAULT}`]: json({ vault: lend, cycles: [] }) });
    show(<NewDeposit vaultId={null} />);
    expect(await screen.findByText(copy.LEND_FACTS_FAILED)).toHaveTextContent(/No money moved/);
    await user.type(screen.getByLabelText(copy.FIELD_AMOUNT), '1');
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE_LOSS));
    expect(main()).toHaveAttribute('aria-disabled', 'true');
    await user.click(main());
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
  });

  it('says when withdrawals are already queued and when borrowing is at its cap', async () => {
    use('api');
    const lend = { ...A_VAULT, kind: 'lend', total_deposits: '1000000000' };
    const pool = { lent_out: '850000000', available_now: '0', queued_withdrawals: '40000000', insurance_fund: '0', lent_cap_bps: 8500, interest_to_fund_bps: 1000 };
    answer({ ...depositAnswers([lend]), [`/v1/vaults/${DEMO_DEPOSIT_VAULT}`]: json({ vault: lend, cycles: [], pool }) });
    show(<NewDeposit vaultId={null} />);
    expect(await screen.findByText(copy.lendQueued('$40.00'))).toBeInTheDocument();
    expect(screen.getByText(copy.LEND_AT_CAP)).toBeInTheDocument();
  });
});

describe('a new deposit', () => {
  const amount = () => screen.findByLabelText(copy.FIELD_AMOUNT);
  const main = () => screen.getByRole('button', { name: copy.REVIEW_AND_SIGN });

  it('names the vault it is for and its curator', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    expect(await screen.findByText(copy.depositIntro('Demo USDM vault', 'Demo curator'))).toBeInTheDocument();
    expect(screen.getByText(copy.amountHint('$100', '$900,000'))).toBeInTheDocument();
  });

  it('offers only open vaults, and ignores an address that is not one', async () => {
    show(<NewDeposit vaultId={DEMO_PLANNED_VAULT} />);
    const select = await screen.findByLabelText(copy.FIELD_VAULT);
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(['Demo USDM vault', 'Demo credit vault']);
    expect(select).toHaveValue(DEMO_DEPOSIT_VAULT);
    expect(screen.getByText(copy.DEPOSIT_INTRO_NONE)).toBeInTheDocument();
  });

  it('shows the estimate with the cycle it is based on, and that it is not a promise', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), '100000');
    expect(screen.getByText('$106.30')).toBeInTheDocument();
    expect(screen.getByText(copy.aboutRequests('9,779'))).toBeInTheDocument();
    expect(screen.getByText('$0.00')).toBeInTheDocument();
    expect(screen.getByText(copy.estimateBasis('$109.59', '$100,000'))).toHaveTextContent(/not a promise/);
    const review = within(screen.getByRole('heading', { name: copy.REVIEW_TITLE }).parentElement as HTMLElement);
    expect(review.getByText('$100,000.00 USDM')).toBeInTheDocument();
    expect(review.getByText('3%')).toBeInTheDocument(); // the fee, from the vault's data
  });

  it('takes the fee and the estimate from the chosen vault', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), '100000');
    await user.selectOptions(screen.getByLabelText(copy.FIELD_VAULT), DEMO_LEND_VAULT);
    expect(screen.getByText(copy.estimateBasis('$115.07', '$100,000'))).toBeInTheDocument();
    expect(screen.getByText('$111.61')).toBeInTheDocument();
  });

  it.each([
    ['50', copy.AMOUNT_PROBLEM.below_minimum],
    ['900000.01', copy.AMOUNT_PROBLEM.above_room],
  ])('refuses %s with a plain reason and no estimate', async (typed, reason) => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), typed);
    expect(screen.getByRole('alert')).toHaveTextContent(reason);
    expect(screen.queryByText(copy.EST_AS_AI)).not.toBeInTheDocument();
    expect(await amount()).toHaveAttribute('aria-invalid', 'true');
  });

  it('cannot go on without the risk acknowledgment', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), '1000');
    expect(main()).toBeDisabled();
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    expect(main()).toBeEnabled();
  });

  it('with the acknowledgment but no valid amount, it says what is wrong and sends nothing', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await amount();
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(main());
    expect(screen.getByRole('alert')).toHaveTextContent(copy.AMOUNT_PROBLEM.empty);
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
  });

  it('says plainly that nothing was sent, keeps what was typed, and calls no service', async () => {
    const user = userEvent.setup();
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    await user.type(await amount(), '1000');
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    await user.click(main());
    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(copy.SIGN_NOT_READY_TITLE);
    expect(notice).toHaveTextContent(/No money moved/);
    expect(notice).toHaveFocus();
    expect(await amount()).toHaveValue('1000');
    expect(mockAuthRequest).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: copy.BACK_TO_FORM }));
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
    expect(await amount()).toHaveValue('1000');
  });

  it('asks for no model when all the yield is taken as cash', async () => {
    show(<NewDeposit vaultId={DEMO_DEPOSIT_VAULT} />);
    const share = await screen.findByLabelText(copy.FIELD_SHARE);
    expect(screen.getByLabelText(copy.FIELD_MODEL)).toBeInTheDocument();
    // A range input is set through its value: userEvent cannot drag it.
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.change(share, { target: { value: '0' } });
    expect(screen.queryByLabelText(copy.FIELD_MODEL)).not.toBeInTheDocument();
    expect(share).toHaveAttribute('aria-valuetext', copy.shareInWords('0%', '100%'));
  });

  it('says so when no vault is open', async () => {
    use('api');
    answer({ '/v1/vaults': json({ vaults: [] }), '/v1/models': json({ models: [] }) });
    show(<NewDeposit vaultId={null} />);
    expect(await screen.findByText(copy.NO_OPEN_VAULT)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: copy.REVIEW_AND_SIGN })).not.toBeInTheDocument();
  });

  it('a failed load is a failure, not an empty form', async () => {
    use('api');
    answer({ '/v1/vaults': json({}, 503), '/v1/models': json({ models: [] }) });
    show(<NewDeposit vaultId={null} />);
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByLabelText(copy.FIELD_AMOUNT)).not.toBeInTheDocument();
  });
});

const TERMS = { limit_bps: 8000, auto_repay_bps: 8500, penalty_bps: 100, close_bps: 7000, warn_at_bps: [8200, 8400], interest_bps: 1200 };
const loanWith = (change: Record<string, unknown>) =>
  json({ loan: { pledged: '100000000000', debt: '10000000000', terms: TERMS, interest_from_yield: true, last_cycle: null, ...change } });

describe('Lending', () => {
  it('shows what is pledged, owed and left, each with what it depends on', async () => {
    show(<Lending />);
    expect(await screen.findByText('$100,000')).toBeInTheDocument();
    expect(screen.getByText('$10,000')).toBeInTheDocument();
    expect(screen.getByText(copy.TILE_OWED_NOTE)).toBeInTheDocument();
    expect(screen.getByText('$70,000')).toBeInTheDocument();
    expect(screen.getByText(copy.limitIs('80%'))).toBeInTheDocument();
    expect(screen.getByText(copy.HEALTH_WORD.safe)).toBeInTheDocument();
    expect(screen.getByText(copy.debtIs('10%'))).toBeInTheDocument();
  });

  it('states the two lines and the rule in words, with the numbers from the terms', async () => {
    show(<Lending />);
    expect(await screen.findByText(copy.barYou('10%'))).toBeInTheDocument();
    expect(screen.getByText(copy.BAR_LIMIT)).toBeInTheDocument();
    expect(screen.getByText(copy.BAR_AUTO_REPAY)).toBeInTheDocument();
    expect(screen.getByText(copy.autoRepayRule('85%', '1%', '82% and at 84%'))).toBeInTheDocument();
  });

  it.each([
    ['69990000000', copy.HEALTH_WORD.safe, '69.99%'],
    ['69999999999', copy.HEALTH_WORD.close, '70%'], // rounded up onto the line: never looks safer than it is
    ['70000000000', copy.HEALTH_WORD.close, '70%'],
    ['81999999999', copy.HEALTH_WORD.warning, '82%'],
    ['82000000000', copy.HEALTH_WORD.warning, '82%'],
    ['84990000000', copy.HEALTH_WORD.warning, '84.99%'],
    ['85000000000', copy.HEALTH_WORD.at_line, '85%'],
    ['90000000000', copy.HEALTH_WORD.at_line, '90%'],
  ])('a debt of %s reads "%s"', async (debt, word, share) => {
    use('api');
    answer({ '/v1/loan': loanWith({ debt }) });
    show(<Lending />);
    expect(await screen.findByText(word)).toBeInTheDocument();
    expect(screen.getByText(copy.debtIs(share))).toBeInTheDocument();
  });

  it('a debt past the whole deposit still shows the loan, the way out and the notice', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({ pledged: '100000000', debt: '100000001' }) });
    show(<Lending />);
    expect(await screen.findByText(copy.debtIs('100.01%'))).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(copy.AT_LINE_NOTE);
    expect(screen.getByRole('button', { name: copy.REPAY })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: copy.CLOSE_LOAN })).toBeInTheDocument();
  });

  it('below the line there is no such notice', async () => {
    show(<Lending />);
    await screen.findByText(copy.HEALTH_WORD.safe);
    expect(screen.queryByText(copy.AT_LINE_NOTE)).not.toBeInTheDocument();
  });

  it('what is owed is never shown as less than it is', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({ debt: '10000009999' }) });
    show(<Lending />);
    expect(await screen.findByText('$10,000.01')).toBeInTheDocument();
  });

  it('one account never sees the figures loaded for another', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({ debt: '10000000000' }) });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const page = () => <QueryClientProvider client={client}><Lending /></QueryClientProvider>;
    const first = render(page());
    expect(await screen.findByText('$10,000')).toBeInTheDocument();
    first.unmount();
    mockUser = { user_id: 8 };
    answer({ '/v1/loan': json({}, 404) });
    render(page());
    expect(await screen.findByText(copy.NO_LOAN_TITLE)).toBeInTheDocument();
    expect(screen.queryByText('$10,000')).not.toBeInTheDocument();
    mockUser = { user_id: 7 };
  });

  it('reads different terms as different lines', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({ terms: { ...TERMS, limit_bps: 5000, auto_repay_bps: 6000, close_bps: 4000, warn_at_bps: [5500], penalty_bps: 250 } }) });
    show(<Lending />);
    expect(await screen.findByText(copy.limitIs('50%'))).toBeInTheDocument();
    expect(screen.getByText('$40,000')).toBeInTheDocument();
    expect(screen.getByText(copy.autoRepayRule('60%', '2.5%', '55%'))).toBeInTheDocument();
  });

  it('previews a draw, and refuses one past the limit', async () => {
    const user = userEvent.setup();
    show(<Lending />);
    const field = await screen.findByLabelText(copy.DRAW_AMOUNT);
    await user.type(field, '5000');
    expect(screen.getByText(new RegExp(`\\$15,000 \\(15% of deposit\\) · ${copy.HEALTH_WORD.safe}`))).toBeInTheDocument();
    await user.clear(field);
    await user.type(field, '70000.01');
    expect(screen.getByRole('alert')).toHaveTextContent(copy.DRAW_ABOVE_LIMIT);
    expect(screen.queryByText(copy.DRAW_DEBT_AFTER)).not.toBeInTheDocument();
  });

  it('keeps repay and close in sight, says why they do nothing yet, and sends nothing', async () => {
    const user = userEvent.setup();
    show(<Lending />);
    // Drawing waits for the box about automatic repayment; repaying and closing never do.
    await user.click(await screen.findByLabelText(copy.ACKNOWLEDGE_AUTO_REPAY_PLACEHOLDER));
    for (const name of [copy.DRAW_AI, copy.REPAY, copy.CLOSE_LOAN]) {
      const button = await screen.findByRole('button', { name });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription(copy.LOAN_ACTIONS_NOT_READY);
      await user.click(button);
    }
    expect(mockAuthRequest).not.toHaveBeenCalled();
    expect(screen.getByText(copy.LOAN_AI_ONLY)).toBeInTheDocument();
  });

  it('shows who paid the interest last cycle', async () => {
    show(<Lending />);
    expect(await screen.findByText(copy.INTEREST_FROM_YIELD)).toBeInTheDocument();
    expect(screen.getByText('$109.59')).toBeInTheDocument();
    expect(screen.getByText('− $16.44')).toBeInTheDocument();
    expect(screen.getByText('$93.15')).toBeInTheDocument();
  });

  it('with no loan it explains borrowing, and shows no figures', async () => {
    use('api');
    answer({ '/v1/loan': json({}, 404) });
    show(<Lending />);
    expect(await screen.findByText(copy.NO_LOAN_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.TILE_OWED)).not.toBeInTheDocument();
  });

  it.each([
    ['a refusal', json({}, 500)],
    ['terms whose lines are out of order', loanWith({ terms: { ...TERMS, warn_at_bps: [8600] } })],
    ['a loan backed by nothing', loanWith({ pledged: '0' })],
  ])('shows %s as a failure, never as "no loan" or a health word', async (_name, response) => {
    use('api');
    answer({ '/v1/loan': response });
    show(<Lending />);
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.NO_LOAN_TITLE)).not.toBeInTheDocument();
    expect(screen.queryByText(copy.HEALTH_WORD.safe)).not.toBeInTheDocument();
  });
});

const POSITION = {
  id: '7', vault_id: DEMO_DEPOSIT_VAULT, principal: '100000000000', locked: '0', inference_bps: 2500, model: 'm1',
  input_share_bps: 7500, status: 'active', withdrawing: '0', carried: '0', last_cycle_yield: '0', opened_at: null,
};
const manageAnswers = (role: string | null, position: Record<string, unknown> = POSITION) => ({
  '/v1/positions': json({ positions: [position] }),
  '/v1/vaults': json({ vaults: [] }),
  '/v1/models': json({ models: [{ id: 'm1', name: 'Model one' }, { id: 'm2', name: 'Model two' }] }),
  '/v1/org/me': role === null ? json({}, 503) : json({ me: { role } }),
});

describe('managing one deposit', () => {
  const withdrawButton = () => within(screen.getByRole('heading', { name: copy.WITHDRAW_TITLE }).closest('form') as HTMLElement).getByRole('button', { name: copy.REVIEW_WITHDRAW_BUTTON });
  const shareButton = () => within(screen.getByRole('heading', { name: copy.SHARE_TITLE }).closest('form') as HTMLElement).getByRole('button', { name: copy.REVIEW_SHARE_CHANGE });

  it('shows what is free and what must stay behind because of a loan', async () => {
    show(<ManageDeposit id="1" />);
    expect(await screen.findByText(copy.manageIntro('Demo USDM vault'))).toBeInTheDocument();
    expect(screen.getByText('$87,500.00')).toBeInTheDocument();
    expect(screen.getByText('$12,500.00')).toBeInTheDocument();
    expect(screen.getByText(copy.WITHDRAW_LOCKED_NOTE)).toBeInTheDocument();
    expect(screen.getByText(copy.WITHDRAW_TIMING)).toBeInTheDocument();
  });

  it('fills in exactly what is free, and refuses one cent more', async () => {
    const user = userEvent.setup();
    show(<ManageDeposit id="1" />);
    const field = await screen.findByLabelText(copy.WITHDRAW_AMOUNT);
    await user.click(screen.getByRole('button', { name: copy.WITHDRAW_ALL }));
    expect(field).toHaveValue('87500');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.clear(field);
    await user.type(field, '87500.01');
    expect(screen.getByRole('alert')).toHaveTextContent(copy.WITHDRAW_PROBLEM.above_free);
    await user.click(withdrawButton());
    expect(screen.queryByText(copy.ACTION_NOT_SENT_TITLE)).not.toBeInTheDocument();
  });

  it('a withdrawal says nothing was sent, keeps the amount, and calls no service', async () => {
    const user = userEvent.setup();
    show(<ManageDeposit id="1" />);
    const field = await screen.findByLabelText(copy.WITHDRAW_AMOUNT);
    await user.type(field, '1000');
    await user.click(withdrawButton());
    const notice = screen.getByRole('alert');
    expect(notice).toHaveTextContent(copy.ACTION_NOT_SENT_TITLE);
    expect(notice).toHaveTextContent(/No money moved/);
    expect(notice).toHaveFocus();
    expect(field).toHaveValue('1000');
    expect(mockAuthRequest).not.toHaveBeenCalled();
  });

  it('with no amount, the withdrawal says what is missing', async () => {
    const user = userEvent.setup();
    show(<ManageDeposit id="1" />);
    await screen.findByLabelText(copy.WITHDRAW_AMOUNT);
    await user.click(withdrawButton());
    expect(screen.getByRole('alert')).toHaveTextContent(copy.WITHDRAW_PROBLEM.empty);
  });

  it('the AI share can be changed, takes effect next cycle, and an unchanged share cannot be sent', async () => {
    const user = userEvent.setup();
    const { fireEvent } = await import('@testing-library/react');
    show(<ManageDeposit id="1" />);
    const slider = await screen.findByLabelText(copy.SHARE_NEW);
    expect(screen.getByText(copy.SHARE_UNCHANGED)).toBeInTheDocument();
    expect(shareButton()).toBeDisabled();
    fireEvent.change(slider, { target: { value: '5000' } });
    expect(screen.getByText(copy.SHARE_EFFECT)).toBeInTheDocument();
    await user.click(shareButton());
    expect(screen.getByRole('alert')).toHaveTextContent(copy.ACTION_NOT_SENT_TITLE);
  });

  it('a change of model alone is a change', async () => {
    const user = userEvent.setup();
    use('api');
    answer(manageAnswers('finance'));
    show(<ManageDeposit id="7" />);
    await user.selectOptions(await screen.findByLabelText(copy.FIELD_MODEL), 'm2');
    expect(shareButton()).toBeEnabled();
  });

  it.each([
    ['developer', copy.ROLE_NOT_ALLOWED],
    ['viewer', copy.ROLE_NOT_ALLOWED],
    [null, copy.ROLE_UNKNOWN],
  ])('a member with role %p sees everything, cannot act, and is told who can', async (role, line) => {
    const user = userEvent.setup();
    use('api');
    answer(manageAnswers(role));
    show(<ManageDeposit id="7" />);
    const note = await screen.findByRole('note');
    expect(note).toHaveTextContent(line);
    expect(screen.getByText('$100,000.00')).toBeInTheDocument();
    await user.type(screen.getByLabelText(copy.WITHDRAW_AMOUNT), '1000');
    expect(withdrawButton()).toHaveAttribute('aria-disabled', 'true');
    expect(withdrawButton()).toHaveAccessibleDescription(line);
    await user.click(withdrawButton());
    // A real change, so only the role stands in the way.
    await user.selectOptions(screen.getByLabelText(copy.FIELD_MODEL), 'm2');
    await user.click(shareButton());
    expect(screen.queryByText(copy.ACTION_NOT_SENT_TITLE)).not.toBeInTheDocument();
  });

  it.each(['owner', 'finance'])('a member with role %s sees no such line', async (role) => {
    use('api');
    answer(manageAnswers(role));
    show(<ManageDeposit id="7" />);
    await screen.findByLabelText(copy.WITHDRAW_AMOUNT);
    await screen.findByRole('button', { name: copy.WITHDRAW_ALL });
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    expect(withdrawButton()).not.toHaveAttribute('aria-disabled');
  });

  it('says so when there is no such deposit', async () => {
    show(<ManageDeposit id="../1" />);
    expect(await screen.findByText(copy.DEPOSIT_NOT_FOUND_TITLE)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: copy.BACK_TO_DEPOSITS })).toHaveAttribute('href', '/vault/deposits');
  });

  it('a failed load is a failure, not "no such deposit"', async () => {
    use('api');
    answer({ ...manageAnswers('owner'), '/v1/positions': json({}, 503) });
    show(<ManageDeposit id="7" />);
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.DEPOSIT_NOT_FOUND_TITLE)).not.toBeInTheDocument();
  });
});

describe('who may act, on the other money screens', () => {
  it('a developer can fill in a deposit but not send it, and is told who can', async () => {
    const user = userEvent.setup();
    use('api');
    answer({
      '/v1/vaults': json({ vaults: [{
        id: DEMO_DEPOSIT_VAULT, name: 'V', kind: 'deposit', curator: 'C', risk: null, past_yield: null, last_cycle_rate: null,
        deposit_asset: 'USDM', status: 'open', strategy: 's', total_deposits: '0', cap: null, min_deposit: '0',
        fees: { ai_bps: 0, creator_bps: 0, keeper_fee: '0', redemption_bps: 0 }, cycle: 1, cycle_ends_at: null,
      }] }),
      '/v1/models': json({ models: [{ id: 'm1', name: 'Model one' }] }),
      '/v1/org/me': json({ me: { role: 'developer' } }),
      '/v1/onboarding': json({ onboarding: READY }),
    });
    show(<NewDeposit vaultId={null} />);
    await user.type(await screen.findByLabelText(copy.FIELD_AMOUNT), '1000');
    await user.click(screen.getByLabelText(copy.ACKNOWLEDGE));
    expect(await screen.findByRole('note')).toHaveTextContent(copy.ROLE_NOT_ALLOWED);
    const button = screen.getByRole('button', { name: copy.REVIEW_AND_SIGN });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    await user.click(button);
    expect(screen.queryByText(copy.SIGN_NOT_READY_TITLE)).not.toBeInTheDocument();
    expect(screen.getByText(copy.NO_ESTIMATE)).toBeInTheDocument();
  });

  it('a viewer sees the loan and the line naming who can act', async () => {
    use('api');
    answer({ '/v1/loan': loanWith({}), '/v1/org/me': json({ me: { role: 'viewer' } }) });
    show(<Lending />);
    expect(await screen.findByRole('note')).toHaveTextContent(copy.ROLE_NOT_ALLOWED);
    expect(screen.getByText(copy.HEALTH_WORD.safe)).toBeInTheDocument();
  });
});

describe('Team and limits', () => {
  it('lists the members with their role and whether they can move money', async () => {
    show(<Team />);
    await screen.findByRole('rowheader', { name: 'Demo owner' });
    const table = screen.getAllByRole('table')[0];
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(5);
    expect(within(rows[1]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Owner', 'Yes']);
    expect(within(rows[2]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Finance', 'Yes']);
    expect(within(rows[3]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Developer', 'No']);
    expect(within(rows[4]).getAllByRole('cell').map((c) => c.textContent)).toEqual(['Viewer', 'No']);
  });

  it('keeps money and code apart in the role table', async () => {
    show(<Team />);
    await screen.findByRole('rowheader', { name: 'Demo owner' });
    const table = screen.getAllByRole('table')[1];
    const line = (name: RegExp) => within(within(table).getByRole('row', { name })).getAllByRole('cell').map((c) => c.textContent);
    //                                        Owner  Finance Developer Viewer
    expect(line(/^Deposit, change AI share/)).toEqual(['Yes', 'Yes', 'No', 'No']);
    expect(line(/^Open a loan/)).toEqual(['Yes', 'Yes', 'No', 'No']);
    expect(line(/^Link or remove a wallet/)).toEqual(['Yes', 'Yes', 'No', 'No']);
    expect(line(/^Create API keys/)).toEqual(['Yes', 'No', 'Yes', 'No']);
    expect(line(/^Invite members/)).toEqual(['Yes', 'No', 'No', 'No']);
    expect(line(/^See balances/)).toEqual(['Yes', 'Yes', 'Yes', 'Yes']);
  });

  it('lists the recent financial actions, newest first, with who and when', async () => {
    show(<Team />);
    const log = within((await screen.findByRole('heading', { name: copy.AUDIT_TITLE })).parentElement as HTMLElement);
    const lines = (await log.findAllByRole('listitem')).map((li) => li.textContent);
    expect(lines).toHaveLength(3);
    expect(lines[0]).toMatch(/^Drew AI on the loan · \$10,000Demo finance lead · /);
    expect(lines[1]).toMatch(/^Linked a walletDemo owner · /);
  });

  it('a failed audit log does not hide the members, and is not shown as "nothing recorded"', async () => {
    use('api');
    answer({ '/v1/org/members': json({ members: [{ id: '1', name: 'A', role: 'owner' }] }), '/v1/org/audit': json({}, 503) });
    show(<Team />);
    expect(await screen.findByRole('rowheader', { name: 'A' })).toBeInTheDocument();
    expect(await screen.findByText(copy.LOAD_FAILED_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(copy.NO_AUDIT)).not.toBeInTheDocument();
  });
});

describe('AI balances and statements', () => {
  it('lists the AI balances on their own page', async () => {
    show(<Balances />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(copy.BALANCES_TITLE);
    expect(await screen.findByText(copy.aboutRequests('9,800'))).toBeInTheDocument();
  });

  it('says statements are not available yet, and where the record is', () => {
    show(<Statements />);
    expect(screen.getByText(copy.STATEMENTS_NOT_READY_TITLE)).toBeInTheDocument();
    expect(screen.getByText(copy.STATEMENTS_NOT_READY_BODY)).toBeInTheDocument();
  });
});

describe('the wording of the flows', () => {
  const words = Object.values(copy)
    .flatMap((value): unknown[] => (typeof value === 'string' ? [value] : typeof value === 'object' ? Object.values(value as object) : []))
    .filter((value): value is string => typeof value === 'string')
    .join('\n');

  it('uses the customer words, never the internal ones', () => {
    expect(words).not.toMatch(/\bepoch|\bLTV\b|liquidat|\bwatcher\b|\bposition|redemption|redeem|inference|mint price/i);
  });

  it('writes no rate, limit, fee or cycle length of its own', () => {
    // Percentages and day counts must be passed in from the data. The only
    // ones written here are the two ends of the AI share scale.
    const numbers = words.match(/\d+(\.\d+)? ?%|\d+[- ]day/g) ?? [];
    expect(numbers.sort()).toEqual(['0%', '0%', '100%']);
  });

  it('promises no rate and no outcome', () => {
    expect(words).not.toMatch(/\bAPY\b|\bAPR\b|guarante|risk[- ]free|you will earn|expected return/i);
  });
});
