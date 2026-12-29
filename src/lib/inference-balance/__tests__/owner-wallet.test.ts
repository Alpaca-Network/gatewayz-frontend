import { CardanoWalletError } from '@/lib/wallet/cardano-wallet';
import { inferenceBalanceNetwork, isInferenceBalanceEnabled } from '../flag';
import { connectOwnerWallet, isKeyPaymentAddress, signOwnerLinkMessage, type ConnectedOwnerWallet } from '../owner-wallet';

const mockEnable = jest.fn();
jest.mock('@meshsdk/wallet', () => ({
  BrowserWallet: { enable: (...args: unknown[]) => mockEnable(...args) },
}));

const ADDRESS = 'addr1qxyz';
const hex = (text: string) => Buffer.from(text, 'utf8').toString('hex');
// The backend's wording (build_owner_link_message), shortened.
const MESSAGE = `gatewayz.ai wants you to link a Cardano wallet.\n\nLink the payment key of this address to Gatewayz account 7.\nOnly sign if account 7 is yours.\n\nAddress: ${ADDRESS}\nNonce: n1`;

function fakeWallet(over: Record<string, unknown> = {}) {
  return {
    getNetworkId: jest.fn().mockResolvedValue(1),
    getChangeAddress: jest.fn().mockResolvedValue(ADDRESS),
    signData: jest.fn().mockResolvedValue({ signature: '84a4', key: 'a401' }),
    ...over,
  };
}

afterEach(() => jest.clearAllMocks());

describe('isKeyPaymentAddress', () => {
  it.each(['addr1q', 'addr1y', 'addr1g', 'addr1v'])('accepts a key payment address (%s...)', (start) => {
    expect(isKeyPaymentAddress(`${start}xyz`, 'mainnet')).toBe(true);
  });

  it.each(['addr1zxyz', 'addr1xxyz', 'addr1wxyz', 'addr12xyz', 'stake1uxyz', 'addr1', ''])('refuses %p', (address) => {
    expect(isKeyPaymentAddress(address, 'mainnet')).toBe(false);
  });

  it('keeps the two networks apart', () => {
    expect(isKeyPaymentAddress('addr_test1qxyz', 'preprod')).toBe(true);
    expect(isKeyPaymentAddress('addr_test1qxyz', 'mainnet')).toBe(false);
    expect(isKeyPaymentAddress('addr1qxyz', 'preprod')).toBe(false);
  });
});

describe('connectOwnerWallet', () => {
  it('enables the wallet and reads its address, lower case', async () => {
    const wallet = fakeWallet({ getChangeAddress: jest.fn().mockResolvedValue('ADDR1QXYZ') });
    mockEnable.mockResolvedValue(wallet);
    await expect(connectOwnerWallet('eternl', 'mainnet')).resolves.toEqual({ key: 'eternl', wallet, address: ADDRESS });
    expect(mockEnable).toHaveBeenCalledWith('eternl');
  });

  it('refuses a wallet on the other network before reading an address', async () => {
    const wallet = fakeWallet({ getNetworkId: jest.fn().mockResolvedValue(0) });
    mockEnable.mockResolvedValue(wallet);
    await expect(connectOwnerWallet('eternl', 'mainnet')).rejects.toThrow(/Cardano mainnet/);
    expect(wallet.getChangeAddress).not.toHaveBeenCalled();
    mockEnable.mockResolvedValue(fakeWallet());
    await expect(connectOwnerWallet('eternl', 'preprod')).rejects.toThrow(/preprod testnet/);
  });

  it('refuses a wallet that shares no address', async () => {
    mockEnable.mockResolvedValue(fakeWallet({ getChangeAddress: jest.fn().mockResolvedValue('') }));
    await expect(connectOwnerWallet('eternl', 'mainnet')).rejects.toBeInstanceOf(CardanoWalletError);
  });

  it('refuses a script address', async () => {
    mockEnable.mockResolvedValue(fakeWallet({ getChangeAddress: jest.fn().mockResolvedValue('addr1zxyz') }));
    await expect(connectOwnerWallet('eternl', 'mainnet')).rejects.toThrow(/script address/);
  });
});

describe('signOwnerLinkMessage', () => {
  const connected = () => ({ key: 'eternl', wallet: fakeWallet(), address: ADDRESS }) as unknown as ConnectedOwnerWallet;

  it('signs exactly the message shown, with the connected address', async () => {
    const c = connected();
    await expect(signOwnerLinkMessage(c, { message: MESSAGE, payload_hex: hex(MESSAGE) }, 7)).resolves.toEqual({
      signature: '84a4',
      key: 'a401',
    });
    expect(c.wallet.signData).toHaveBeenCalledWith(hex(MESSAGE), ADDRESS, false);
  });

  it('signs the message text when the backend sent no payload', async () => {
    const c = connected();
    await signOwnerLinkMessage(c, { message: MESSAGE, payload_hex: null }, 7);
    expect(c.wallet.signData).toHaveBeenCalledWith(hex(MESSAGE), ADDRESS, false);
  });

  it('signs nothing when the payload is not the message shown', async () => {
    const c = connected();
    await expect(signOwnerLinkMessage(c, { message: MESSAGE, payload_hex: hex('Send all funds') }, 7)).rejects.toThrow(/did not match/);
    expect(c.wallet.signData).not.toHaveBeenCalled();
  });

  it('signs nothing when the message names another address', async () => {
    const c = connected();
    const other = MESSAGE.replace(ADDRESS, 'addr1qother');
    await expect(signOwnerLinkMessage(c, { message: other, payload_hex: hex(other) }, 7)).rejects.toThrow(/another address/);
    expect(c.wallet.signData).not.toHaveBeenCalled();
  });

  it.each([
    ['another account', 8],
    ['an account whose number only starts the same', 70],
    ['no account at all', null],
  ])('signs nothing when the message names %s', async (_name, account) => {
    const c = connected();
    await expect(signOwnerLinkMessage(c, { message: MESSAGE, payload_hex: hex(MESSAGE) }, account)).rejects.toThrow(/did not name your account/);
    expect(c.wallet.signData).not.toHaveBeenCalled();
  });
});

describe('signOwnerLinkMessage and account numbers that share digits', () => {
  it('signs nothing when the message names account 70 and the signed-in account is 7', async () => {
    const wallet = fakeWallet();
    const other = MESSAGE.split('account 7').join('account 70');
    const connected = { key: 'eternl', wallet, address: ADDRESS } as unknown as ConnectedOwnerWallet;
    await expect(signOwnerLinkMessage(connected, { message: other, payload_hex: hex(other) }, 7)).rejects.toThrow(/did not name your account/);
    expect(wallet.signData).not.toHaveBeenCalled();
  });
});

describe('build settings', () => {
  const FLAG = 'NEXT_PUBLIC_INFERENCE_BALANCE_ENABLED';
  const NETWORK = 'NEXT_PUBLIC_INFERENCE_BALANCE_CARDANO_NETWORK';
  const original = { flag: process.env[FLAG], network: process.env[NETWORK] };
  afterEach(() => {
    for (const [name, value] of [[FLAG, original.flag], [NETWORK, original.network]] as const) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it.each([undefined, 'false', '1', 'TRUE'])('is off when the flag is %p', (value) => {
    if (value === undefined) delete process.env[FLAG];
    else process.env[FLAG] = value;
    expect(isInferenceBalanceEnabled()).toBe(false);
  });

  it('is on only for exactly "true"', () => {
    process.env[FLAG] = 'true';
    expect(isInferenceBalanceEnabled()).toBe(true);
  });

  it.each([[undefined, 'mainnet'], ['mainnet', 'mainnet'], ['Preprod', 'mainnet'], ['preprod', 'preprod']])(
    'network %p means %s',
    (value, expected) => {
      if (value === undefined) delete process.env[NETWORK];
      else process.env[NETWORK] = value;
      expect(inferenceBalanceNetwork()).toBe(expected);
    },
  );
});
