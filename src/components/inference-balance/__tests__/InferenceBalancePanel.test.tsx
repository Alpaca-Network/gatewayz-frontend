import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { InferenceBalance, LinkedOwnerKey } from '@/lib/inference-balance/api';
import { CardanoLinkApiError } from '@/lib/wallet/cardano-link-api';
import { CardanoWalletError } from '@/lib/wallet/cardano-wallet';
import { InferenceBalancePanel } from '../InferenceBalancePanel';
import * as copy from '../copy';

jest.mock('lucide-react', () => ({
  Check: () => <span />,
  Copy: () => <span />,
  ShieldCheck: () => <span />,
  Wallet: () => <span />,
}));

jest.mock('next/link', () => {
  const MockLink = ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>{children}</a>
  );
  return MockLink;
});

const mockToast = jest.fn();
jest.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast: mockToast }) }));

const mockDetect = jest.fn();
jest.mock('@/lib/wallet/cip30', () => ({
  ...jest.requireActual('@/lib/wallet/cip30'),
  detectCip30Wallets: () => mockDetect(),
}));

const mockConnect = jest.fn();
jest.mock('@/lib/inference-balance/owner-wallet', () => ({
  connectOwnerWallet: (...args: unknown[]) => mockConnect(...args),
}));

type Query<T> = { data: T | undefined; isLoading: boolean; isError: boolean };
let mockBalance: Query<InferenceBalance | null>;
let mockKeys: Query<LinkedOwnerKey[]>;
const mockLink = jest.fn();
const mockUnlink = jest.fn();
jest.mock('@/lib/inference-balance/use-inference-balance', () => ({
  useInferenceBalance: () => mockBalance,
  useLinkedOwnerKeys: () => mockKeys,
  useLinkOwnerKey: () => ({ mutateAsync: mockLink, isPending: false, reset: jest.fn() }),
  useUnlinkOwnerKey: () => ({ mutateAsync: mockUnlink, isPending: false }),
}));

const KEY_HASH = 'ab'.repeat(20) + 'cd'.repeat(8);
const ADDRESS = 'addr1q9f9v0z5zzlldgx58n8tklphu8mf7h4jvp2j2gddluemnssjfnkzz';
const ETERNL = { key: 'eternl', name: 'Eternl', icon: null };
const BALANCE: InferenceBalance = {
  orgId: 'org-123',
  balanceShareBps: 9900,
  balances: [
    {
      model: 'model-a',
      series: 2,
      gatewayModels: ['vendor/model-a'],
      input: { available: '1234567', held: '500' },
      output: { available: '42', held: '0' },
    },
  ],
  disclaimer: 'The words the backend sent.',
};
const NETWORK = 'NEXT_PUBLIC_INFERENCE_BALANCE_CARDANO_NETWORK';

async function connectEternl(user: ReturnType<typeof userEvent.setup>) {
  mockConnect.mockResolvedValueOnce({ key: 'eternl', wallet: {}, address: ADDRESS });
  await user.click(await screen.findByRole('button', { name: /Eternl/ }));
  await screen.findByText(ADDRESS);
}

describe('InferenceBalancePanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env[NETWORK];
    mockBalance = { data: BALANCE, isLoading: false, isError: false };
    mockKeys = { data: [], isLoading: false, isError: false };
    mockDetect.mockReturnValue([ETERNL]);
  });

  describe('the balance', () => {
    it('shows each model with its amounts, what is in use, the share and the backend disclaimer', () => {
      render(<InferenceBalancePanel />);
      const row = screen.getByRole('row', { name: /vendor\/model-a/ });
      expect(within(row).getByText('1,234,567')).toBeInTheDocument();
      expect(within(row).getByText(`500 ${copy.IN_USE}`)).toBeInTheDocument();
      expect(within(row).getByText('42')).toBeInTheDocument();
      expect(within(row).getByText('2')).toBeInTheDocument();
      // Nothing held on the output side: no "in use" line for it.
      expect(within(row).getAllByText(new RegExp(copy.IN_USE))).toHaveLength(1);
      expect(screen.getByText(copy.shareLine(9900))).toBeInTheDocument();
      expect(screen.getByText('The words the backend sent.')).toBeInTheDocument();
      expect(screen.getByText('org-123')).toBeInTheDocument();
    });

    it('names the ledger model when no gateway model spends it', () => {
      mockBalance.data = { ...BALANCE, balances: [{ ...BALANCE.balances[0], gatewayModels: [] }] };
      render(<InferenceBalancePanel />);
      expect(screen.getByRole('row', { name: /model-a/ })).toBeInTheDocument();
    });

    it('says so when there is no balance yet, and still offers linking', () => {
      mockBalance.data = { ...BALANCE, balances: [] };
      render(<InferenceBalancePanel />);
      expect(screen.getByText(copy.BALANCE_NONE)).toBeInTheDocument();
      expect(screen.getByText(copy.LINK_TITLE)).toBeInTheDocument();
    });

    it('shows no share line when the backend sent none', () => {
      mockBalance.data = { ...BALANCE, balanceShareBps: null };
      render(<InferenceBalancePanel />);
      expect(screen.queryByText(/pays for up to/)).not.toBeInTheDocument();
    });

    it('offers nothing to link when the backend has the account switched off', () => {
      mockBalance.data = null;
      render(<InferenceBalancePanel />);
      expect(screen.getByText(copy.BALANCE_OFF)).toBeInTheDocument();
      expect(screen.queryByText(copy.LINK_TITLE)).not.toBeInTheDocument();
      expect(screen.queryByText(copy.LINKED_TITLE)).not.toBeInTheDocument();
      expect(mockDetect).not.toHaveBeenCalled();
    });

    it('reports a failed load as a failure, not as an empty balance', () => {
      mockBalance = { data: undefined, isLoading: false, isError: true };
      render(<InferenceBalancePanel />);
      expect(screen.getByRole('alert')).toHaveTextContent(copy.BALANCE_LOAD_FAILED);
      expect(screen.queryByText(copy.BALANCE_NONE)).not.toBeInTheDocument();
      expect(screen.queryByText(copy.BALANCE_OFF)).not.toBeInTheDocument();
    });
  });

  describe('linked wallets', () => {
    it('lists a linked key with its date and unlinks it after a confirmation', async () => {
      const user = userEvent.setup();
      mockKeys.data = [{ keyHash: KEY_HASH, linkedAt: '2026-12-28T17:05:00+00:00' }];
      mockUnlink.mockResolvedValue(undefined);
      render(<InferenceBalancePanel />);
      expect(screen.getByText(`${copy.LINKED_SINCE} Dec 28, 2026`)).toBeInTheDocument();
      expect(screen.getByText(copy.LINK_ANOTHER_TITLE)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: copy.UNLINK }));
      expect(mockUnlink).not.toHaveBeenCalled();
      const dialog = await screen.findByRole('alertdialog');
      expect(within(dialog).getByText(KEY_HASH)).toBeInTheDocument();
      await user.click(within(dialog).getByRole('button', { name: copy.UNLINK }));
      await waitFor(() => expect(mockUnlink).toHaveBeenCalledWith(KEY_HASH));
      expect(mockToast).toHaveBeenCalledWith(expect.objectContaining({ title: copy.UNLINKED }));
    });

    it('unlinks nothing when the confirmation is cancelled', async () => {
      const user = userEvent.setup();
      mockKeys.data = [{ keyHash: KEY_HASH, linkedAt: null }];
      render(<InferenceBalancePanel />);
      await user.click(screen.getByRole('button', { name: copy.UNLINK }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: copy.CANCEL }));
      expect(mockUnlink).not.toHaveBeenCalled();
    });

    it('says why an unlink failed', async () => {
      const user = userEvent.setup();
      mockKeys.data = [{ keyHash: KEY_HASH, linkedAt: null }];
      mockUnlink.mockRejectedValue(new CardanoLinkApiError(503, 'x'));
      render(<InferenceBalancePanel />);
      await user.click(screen.getByRole('button', { name: copy.UNLINK }));
      await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: copy.UNLINK }));
      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({ title: copy.UNLINK_FAILED, variant: 'destructive' }),
        ),
      );
    });
  });

  describe('linking', () => {
    it('connects on the build network, and signs only after the attestation is ticked', async () => {
      const user = userEvent.setup();
      mockLink.mockResolvedValue({ keyHash: KEY_HASH, linkedAt: null });
      render(<InferenceBalancePanel />);
      expect(screen.getByText(copy.NETWORK_NOTE_MAINNET)).toBeInTheDocument();
      await connectEternl(user);
      expect(mockConnect).toHaveBeenCalledWith('eternl', 'mainnet');

      // The step changed: focus is on its heading, and the user is told what to read.
      expect(screen.getByRole('heading', { name: copy.STEP_CONFIRM })).toHaveFocus();
      expect(screen.getByText(copy.READ_BEFORE_SIGNING)).toBeInTheDocument();

      const sign = screen.getByRole('button', { name: copy.SIGN_AND_LINK });
      expect(sign).toBeDisabled();
      await user.click(sign);
      expect(mockLink).not.toHaveBeenCalled();

      await user.click(screen.getByRole('checkbox', { name: copy.ATTESTATION_LABEL }));
      await user.click(screen.getByRole('button', { name: copy.SIGN_AND_LINK }));
      await waitFor(() =>
        expect(mockLink).toHaveBeenCalledWith({
          connected: { key: 'eternl', wallet: {}, address: ADDRESS },
          notUsCaPerson: true,
        }),
      );
      expect(mockToast).toHaveBeenCalledWith({ title: copy.LINKED_OK, description: copy.shortKey(KEY_HASH) });
      // Back to choosing a wallet, with focus on that step's heading.
      expect(await screen.findByRole('button', { name: /Eternl/ })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: copy.STEP_CHOOSE })).toHaveFocus();
    });

    it('does not take focus when the page first loads', () => {
      render(<InferenceBalancePanel />);
      expect(screen.getByRole('heading', { name: copy.STEP_CHOOSE })).not.toHaveFocus();
    });

    it('asks for the preprod testnet in a test-network build', async () => {
      process.env[NETWORK] = 'preprod';
      const user = userEvent.setup();
      render(<InferenceBalancePanel />);
      expect(screen.getByText(copy.NETWORK_NOTE_PREPROD)).toBeInTheDocument();
      await connectEternl(user);
      expect(mockConnect).toHaveBeenCalledWith('eternl', 'preprod');
    });

    it('shows a wallet-side refusal in its own words', async () => {
      const user = userEvent.setup();
      mockConnect.mockRejectedValueOnce(new CardanoWalletError('Switch your wallet to Cardano mainnet and connect again.'));
      render(<InferenceBalancePanel />);
      await user.click(await screen.findByRole('button', { name: /Eternl/ }));
      expect(await screen.findByText(/Switch your wallet to Cardano mainnet/)).toBeInTheDocument();
    });

    it.each([
      [new CardanoLinkApiError(409, 'x', 'owner_key_linked_to_other_account'), /another Gatewayz account/],
      [new CardanoLinkApiError(401, 'x'), /could not be verified/],
      [new CardanoWalletError('The message to sign did not match. Please try again.'), /did not match/],
    ])('says why a link failed (%#)', async (error, expected) => {
      const user = userEvent.setup();
      mockLink.mockRejectedValue(error);
      render(<InferenceBalancePanel />);
      await connectEternl(user);
      await user.click(screen.getByRole('checkbox', { name: copy.ATTESTATION_LABEL }));
      await user.click(screen.getByRole('button', { name: copy.SIGN_AND_LINK }));
      expect(await screen.findByText(expected)).toBeInTheDocument();
      expect(mockToast).not.toHaveBeenCalled();
    });

    it('sends an account without a payment method to add one', async () => {
      const user = userEvent.setup();
      mockLink.mockRejectedValue(new CardanoLinkApiError(402, 'x', 'payment_method_required'));
      render(<InferenceBalancePanel />);
      await connectEternl(user);
      await user.click(screen.getByRole('checkbox', { name: copy.ATTESTATION_LABEL }));
      await user.click(screen.getByRole('button', { name: copy.SIGN_AND_LINK }));
      expect(await screen.findByRole('link', { name: copy.PAYMENT_METHOD_CTA })).toHaveAttribute(
        'href',
        copy.ADD_PAYMENT_METHOD_PATH,
      );
    });

    it('offers nothing more once the region is refused', async () => {
      const user = userEvent.setup();
      mockLink.mockRejectedValue(new CardanoLinkApiError(451, 'x', 'region_restricted'));
      render(<InferenceBalancePanel />);
      await connectEternl(user);
      await user.click(screen.getByRole('checkbox', { name: copy.ATTESTATION_LABEL }));
      await user.click(screen.getByRole('button', { name: copy.SIGN_AND_LINK }));
      expect(await screen.findByText(copy.REGION_TITLE)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: copy.SIGN_AND_LINK })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Eternl/ })).not.toBeInTheDocument();
    });

    it('says so when no wallet is installed, and looks again on request', async () => {
      const user = userEvent.setup();
      mockDetect.mockReturnValue([]);
      render(<InferenceBalancePanel />);
      expect(await screen.findByText(copy.NO_WALLETS_TITLE)).toBeInTheDocument();
      mockDetect.mockReturnValue([ETERNL]);
      await user.click(screen.getByRole('button', { name: copy.CHECK_AGAIN }));
      expect(await screen.findByRole('button', { name: /Eternl/ })).toBeInTheDocument();
    });
  });
});
