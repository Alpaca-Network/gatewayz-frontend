// The wording of getting started, the deposit flow, Lending and Team and
// limits. Re-exported from copy.ts, so screens and tests read one module.
//
// Two rules from "how the front end works":
//   - customers see "deposit", "AI share", "AI balance", "cycle",
//     "automatic repayment" and "independent check", never the internal words;
//   - no number that belongs to a vault's or a loan's terms is written here.
//     Lengths, fees, limits and thresholds are passed in from the data.

// ---- Getting started
export const START_TITLE = 'Get started with Vault';
export const START_INTRO = 'Six steps. Your first AI credit arrives after your first cycle ends.';
export const stepsDone = (done: number, total: number) => `${done} of ${total} done`;
export const START_WHO = 'Only an owner or finance member can link a wallet, verify the business or deposit.';
export const START_READ_ONLY = 'You can follow progress here. An owner or finance member in your organization does the money steps.';
export const STEP_STATE = { done: 'Done', next: 'Next step', later: 'Later', not_needed: 'Not needed' } as const;
export const STEP_TITLE = {
  eligible: 'Confirm you are eligible',
  terms: 'Read the terms and the risk notice',
  wallet: 'Link a Cardano wallet',
  verification: 'Verify your business',
  first_deposit: 'Make your first deposit',
  first_use: 'Use your AI balance',
} as const;
export const STEP_ELIGIBLE_DONE = 'We checked your country. Vault and Lending are available to you.';
export const STEP_ELIGIBLE_TODO = 'We check your country automatically. If Vault is not available where you are, we say so here.';
export const STEP_TERMS_TODO = 'A plain-words summary sits above the full text.';
export const termsAccepted = (date: string, version: string) => `Accepted on ${date}. Version ${version}.`;
export const STEP_WALLET_TODO = 'You prove you own the wallet by signing a message, which costs nothing. All admins are notified.';
export const walletLinked = (wallet: string) =>
  `${wallet} is linked. You proved you own it by signing a message, which costs nothing. All admins were notified.`;
export const LINK_WALLET = 'Link a wallet';
export const onlyAbove = (amount: string) => `Only above ${amount}`;
export const verificationBody = (amount: string) => `Needed only if your deposits or loans go above ${amount}.`;
export const STEP_DEPOSIT_BODY = 'Choose a vault, an amount and how much of the yield you want as AI. You sign once in your wallet.';
export const MAKE_A_DEPOSIT = 'Make a deposit';
export const STEP_USE_BODY = 'Nothing to change. Your existing API keys spend AI balance first, then your card.';

export const AFTER_TITLE = 'What happens after you deposit';
export const AFTER_STEPS = [
  'Your deposit is confirmed on Cardano.',
  'The vault earns for the rest of the cycle.',
  'When the cycle ends, the yield is measured and checked independently.',
  'Your AI balance is credited. We email you.',
] as const;
export const walletWait = (hours: number) => `A newly linked wallet waits ${hours} hours before its first credit, as a safety check.`;
export const RISKS_TITLE = 'The risks, in plain words';
export const RISKS_BODY =
  'Yield changes every cycle and can be zero. The strategy a vault uses can lose money. Deposits are not insured. You can withdraw at any time the strategy allows.';

// ---- New deposit
export const DEPOSIT_TITLE = 'New deposit';
export const DEPOSIT_INTRO_NONE = 'Choose a vault. You keep your deposit and can withdraw it.';
export const depositIntro = (vault: string, curator: string) =>
  `${vault}, curated by ${curator}. You keep your deposit and can withdraw it.`;
export const FLOW_STEPS = ['Amount', 'AI share', 'Review', 'Sign in wallet'] as const;
export const FLOW_LABEL = 'Steps of this deposit';
export const FIELD_VAULT = 'Vault';
export const FIELD_AMOUNT = 'Amount';
export const amountHint = (minimum: string, room: string | null) =>
  room === null ? `Minimum ${minimum}` : `Minimum ${minimum} · Vault has room for ${room} more`;
export const AMOUNT_PROBLEM = {
  not_open: 'This vault is not taking deposits now. Withdrawals still work.',
  at_cap: 'This vault is full: it has reached its cap. No money moved. You can choose another vault or try again when there is room.',
  empty: 'Enter an amount in dollars, for example 1000 or 1000.50.',
  below_minimum: 'This is below the vault’s minimum.',
  above_room: 'This is more than the vault has room for.',
} as const;
export const NO_OPEN_VAULT = 'No vault is open for deposits right now.';
export const FIELD_SHARE = 'How much of the yield do you want as AI?';
export const SHARE_SCALE_LOW = '0%: all cash';
export const SHARE_SCALE_HIGH = '100%: all AI';
/** What the slider is set to, in words, for a screen reader. */
export const shareInWords = (asAi: string, asCash: string) => `${asAi} as AI, ${asCash} as cash`;
export const REQUIRED = 'required';
export const EST_AS_AI = 'As AI, per cycle';
export const EST_AS_CASH = 'As cash, per cycle';
export const claimableIn = (asset: string) => `claimable in ${asset}`;
export const estimateBasis = (yieldText: string, perText: string) =>
  `Estimate based on the last cycle (${yieldText} on ${perText}). Past results are not a promise. You can change this at any time; it takes effect next cycle.`;
export const NO_ESTIMATE = 'This vault has not finished a cycle yet, so there is no past result to estimate from.';
export const NO_REQUEST_ESTIMATE = 'no request estimate for this model';
export const FIELD_MODEL = 'Which model should the AI be for?';
export const NO_MODELS = 'No model can be paid for with AI balance yet. Set the AI share to 0% to take the yield as cash.';
export const MODEL_NOTE = 'If a model is retired, unused balance moves to its replacement at no cost.';
export const REVIEW_TITLE = 'Review';
export const REVIEW_DEPOSIT = 'You deposit';
export const REVIEW_SHARE = 'Yield taken as AI';
export const REVIEW_AI_FEE = 'Fee when yield becomes AI';
export const REVIEW_NETWORK_FEE = 'Network fee';
export const REVIEW_NETWORK_FEE_VALUE = 'Shown by your wallet';
export const REVIEW_FIRST_CREDIT = 'First credit';
export const REVIEW_FIRST_CREDIT_VALUE = 'After the cycle ends';
export const REVIEW_WITHDRAW = 'Withdraw';
export const REVIEW_WITHDRAW_VALUE = 'Any time the strategy allows';
export const ACKNOWLEDGE = 'I understand that yield varies, that the strategy can lose money, and that deposits are not insured.';
/** Shown under the main button while a box is still unticked, so a button that does nothing says why. */
export const ACK_NEEDED = { one: 'Tick the box above to continue.', both: 'Tick both boxes above to continue.' } as const;
export const REVIEW_AND_SIGN = 'Review and sign in wallet';
export const KEYS_NOTE = 'We never hold your keys. Your wallet shows the exact transaction.';
export const SIGN_NOT_READY_TITLE = 'Nothing was sent';
export const SIGN_NOT_READY_BODY =
  'Signing in a wallet is not connected yet, so this deposit cannot be made from this page. No money moved. What you entered is still in the form.';
export const BACK_TO_FORM = 'Back to the form';
export const MONEY_TITLE = 'Where your money goes';
export const MONEY_BODY = 'Into the vault contract, then the approved strategy. No one, including Gatewayz, can send it anywhere except back to you.';
export const SEE_VAULT_PAGE = 'See the vault’s page';

// ---- Lending
export const LENDING_TITLE = 'Lending';
export const LENDING_INTRO = 'Borrow AI against your Vault deposit. The deposit keeps earning while it backs the loan.';
export const NO_LOAN_TITLE = 'You have no loan';
export const NO_LOAN_BODY =
  'You can borrow AI against a deposit. The loan is in dollars and pays for AI only: you never receive stablecoins, and unused AI cannot be returned for cash. The limit, the rate and the automatic repayment rule are shown before you sign anything.';
export const TILE_PLEDGED = 'Pledged deposit';
export const TILE_PLEDGED_NOTE = 'still earning';
export const TILE_OWED = 'You owe';
export const TILE_OWED_NOTE = 'in dollars, never in AI';
export const TILE_ROOM = 'You can still borrow';
export const limitIs = (share: string) => `limit is ${share} of the deposit`;
export const TILE_HEALTH = 'Loan health';
export const HEALTH_WORD = { safe: 'Safe', close: 'Getting close', warning: 'Warning', at_line: 'At the automatic repayment line' } as const;
export const AT_LINE_NOTE = 'The debt has reached the automatic repayment line. The deposit can repay the loan by itself at any moment. Repaying now is the only way to stop that.';
export const debtIs = (share: string) => `debt is ${share} of deposit`;
export const BAR_TITLE = 'How close is this loan to automatic repayment?';
export const BAR_SUBTITLE = 'Debt as a share of your deposit';
export const barYou = (share: string) => `You: ${share}`;
export const BAR_LIMIT = 'Borrowing limit';
export const BAR_AUTO_REPAY = 'Automatic repayment';
export const autoRepayRule = (line: string, penalty: string, warnings: string) =>
  `If the debt reaches ${line} of your deposit, the deposit repays the whole loan by itself, with a ${penalty} penalty. What is left stays yours. We warn you by email and here at ${warnings}.`;
// PLACEHOLDER, not final wording. A borrower ticks this box before drawing.
// The sentence they agree to has not been written; the automatic repayment
// rule above it (autoRepayRule) is the explanation it refers to.
export const ACKNOWLEDGE_AUTO_REPAY_PLACEHOLDER = '[Placeholder: acknowledgement of the automatic repayment rule. Final wording to come.]';
export const healthNow = (word: string) => `${TILE_HEALTH}: ${word}`;
export const DRAW_TITLE = 'Draw more AI';
export const DRAW_AMOUNT = 'Amount in dollars';
export const DRAW_DEBT_AFTER = 'Debt after this draw';
export const debtAfter = (amount: string, share: string) => `${amount} (${share} of deposit)`;
export const DRAW_INTEREST = 'Interest';
export const DRAW_ABOVE_LIMIT = 'This would take the debt past the borrowing limit.';
export const DRAW_AI = 'Draw AI';
export const REPAY = 'Repay';
export const CLOSE_LOAN = 'Close loan';
export const LOAN_ACTIONS_NOT_READY =
  'Drawing, repaying and closing need a signature in your wallet, which is not connected yet. The figures above are worked out from your loan; nothing is sent from this page.';
export const LOAN_AI_ONLY = 'Loans pay for AI only. You never receive stablecoins, and unused AI cannot be returned for cash.';
export const INTEREST_TITLE = 'Who pays the interest';
export const INTEREST_FROM_YIELD = 'Your deposit’s yield pays it first. Last cycle:';
export const INTEREST_NOT_FROM_YIELD = 'Interest is added to what you owe. Last cycle:';
export const INTEREST_NO_CYCLE = 'No cycle has finished since the loan opened.';
export const INTEREST_YIELD = 'Yield earned';
export const INTEREST_CHARGED = 'Interest';
export const INTEREST_LEFT = 'Left for you, as AI';

// ---- AI balances and statements
export const BALANCES_TITLE = 'AI balances';
export const BALANCES_INTRO = 'What your AI balance pays for, per model. Your API keys spend it first, then your card.';
export const STATEMENTS_TITLE = 'Statements';
export const STATEMENTS_INTRO = 'A record of every cycle, credit, draw and repayment on your account.';
export const STATEMENTS_NOT_READY_TITLE = 'Statements are not available yet';
export const STATEMENTS_NOT_READY_BODY = 'Until they are, every financial action is listed under Team and limits.';

// ---- Team and limits
export const TEAM_TITLE = 'Team and limits';
export const TEAM_INTRO = 'Who can move money, and a record of every financial action.';
export const MEMBERS_TITLE = 'Members';
export const COL_MEMBER = 'Member';
export const COL_ROLE = 'Role';
export const COL_CAN_MOVE_MONEY = 'Can move money';
export const ROLE_NAME = { owner: 'Owner', finance: 'Finance', developer: 'Developer', viewer: 'Viewer' } as const;
export const YES = 'Yes';
export const NO = 'No';
export const NO_MEMBERS = 'No members are listed.';
export const ROLES_TITLE = 'What each role can do';
export const COL_ROLE_ACTION = 'Action';
export const ROLES_NOTE = 'Money and code are kept apart: the people who can move money cannot create API keys, and the reverse.';
export const AUDIT_TITLE = 'Recent financial actions';
export const NO_AUDIT = 'No financial action has been recorded yet.';
export const auditLine = (actor: string, date: string) => `${actor} · ${date}`;

// ---- Who may act
export const ROLE_NOT_ALLOWED =
  'You can see this, but not change it. An owner or finance member in your organization can make deposits, withdraw and borrow.';
export const ROLE_UNKNOWN = 'We could not check your role, so money actions are off for now. Nothing is wrong with your deposits. Please reload.';

// ---- Managing one deposit
export const MANAGE = 'Manage';
export const manageLabel = (vault: string) => `Manage your deposit in ${vault}`;
export const MANAGE_TITLE = 'Your deposit';
export const manageIntro = (vault: string) => `In ${vault}. Change how the yield is taken, or withdraw.`;
export const DEPOSIT_NOT_FOUND_TITLE = 'No such deposit';
export const DEPOSIT_NOT_FOUND_BODY = 'You have no deposit with this address. It may have been mistyped, or fully withdrawn.';
export const BACK_TO_DEPOSITS = 'All your deposits';
export const SHARE_TITLE = 'Change AI share';
export const SHARE_NOW = 'Now';
export const SHARE_NEW = 'New AI share';
export const SHARE_EFFECT = 'Takes effect next cycle. The cycle in progress keeps the share it started with. You can change it back at any time.';
export const SHARE_UNCHANGED = 'This is the share you already have.';
export const REVIEW_SHARE_CHANGE = 'Review and sign in wallet';
export const WITHDRAW_TITLE = 'Withdraw';
export const WITHDRAW_FREE = 'Free to withdraw now';
export const WITHDRAW_LOCKED = 'Must stay, because it backs your loan';
export const WITHDRAW_LEAVING = 'Already being withdrawn';
export const WITHDRAW_LOCKED_NOTE = 'Repay part of the loan to free more.';
export const WITHDRAW_AMOUNT = 'Amount to withdraw';
export const WITHDRAW_ALL = 'All that is free';
export const WITHDRAW_PROBLEM = {
  empty: 'Enter an amount in dollars, for example 1000 or 1000.50.',
  above_free: 'This is more than is free to withdraw now.',
} as const;
export const WITHDRAW_TIMING = 'How long a withdrawal takes depends on the vault’s strategy. If there is a queue, you are told when you are queued and again when you are paid.';
export const REVIEW_WITHDRAW_BUTTON = 'Review and sign in wallet';
export const ACTION_NOT_SENT_TITLE = 'Nothing was sent';
export const ACTION_NOT_SENT_BODY =
  'Signing in a wallet is not connected yet, so this cannot be done from this page. No money moved and nothing about your deposit changed. What you entered is still in the form.';

// ---- Lending to borrowers (the credit vault), and what a deposit needs first
export const LEND_TITLE = 'Lend';
export const LEND_FACTS_TITLE = 'Before you lend';
export const LEND_HOW =
  'This vault lends your deposit to companies that borrow AI usage. They pay interest, and that interest is the vault’s yield. You can take it as cash or as AI, like any vault.';
export const LEND_LENT_OUT = 'Lent out now';
export const lentOf = (share: string, cap: string) => `${share} of the vault. Borrowing stops at ${cap}, so lenders keep room to leave.`;
export const LEND_AVAILABLE = 'Can be withdrawn now';
export const LEND_AVAILABLE_NOTE =
  'A withdrawal is paid after the current cycle ends, up to what is not lent out. The rest waits in a queue and is paid as borrowers repay.';
export const lendQueued = (amount: string) => `${amount} of withdrawals are already waiting in the queue.`;
export const LEND_FUND = 'Insurance fund';
export const lendFundNote = (share: string) => `Built from ${share} of borrowers’ interest, and from penalties.`;
export const LEND_LOSS_TITLE = 'If a loan is not repaid';
export const LEND_LOSS_RULE =
  'The insurance fund pays first. If it is not enough, the loss left is shared by all lenders, each in proportion to their deposit. Gatewayz does not make up the difference.';
export const LEND_AT_CAP = 'Borrowing has reached its cap, so nothing more can be lent out until borrowers repay or lenders deposit.';
export const LEND_FACTS_FAILED =
  'The lending figures could not be loaded, so you cannot lend from this page right now. No money moved. Try again in a moment.';
export const ACKNOWLEDGE_LOSS =
  'I understand that if a loan is not repaid and the insurance fund is not enough, I share the loss with the other lenders, and that a withdrawal can wait in a queue.';

export const pausedNotice = (vault: string, since: string | null) =>
  since
    ? `${vault} has been paused since ${since}. It is not taking deposits. Withdrawals still work.`
    : `${vault} is paused. It is not taking deposits. Withdrawals still work.`;
export const PAUSED_SINCE = 'Paused since';
export const VAULT_FULL = 'Full: at its cap';

export const NOT_READY = {
  eligibility: 'We have not confirmed that Vault and Lending are available to you yet, so you cannot deposit. No money moved.',
  terms: 'The terms have not been accepted yet, so you cannot deposit. No money moved.',
  wallet: 'No wallet is linked yet, so you cannot deposit. No money moved.',
  verification: 'A deposit of this size needs business verification first. No money moved. A smaller deposit does not need it.',
} as const;
export const NOT_READY_UNKNOWN =
  'We could not check whether your account is ready to deposit, so this page will not send anything. No money moved. Try again in a moment.';
export const NOT_READY_LINK = 'Go to getting started';
