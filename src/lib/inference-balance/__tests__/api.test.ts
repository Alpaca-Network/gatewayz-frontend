import { CardanoLinkApiError } from '@/lib/wallet/cardano-link-api';
import {
  describeOwnerLinkError,
  describeOwnerUnlinkError,
  getInferenceBalance,
  getLinkedOwnerKeys,
  linkOwnerKey,
  requestOwnerLinkNonce,
  unlinkOwnerKey,
} from '../api';

const mockAuthRequest = jest.fn();
jest.mock('@/lib/api', () => ({
  makeAuthenticatedRequest: (...args: unknown[]) => mockAuthRequest(...args),
}));

const json = (body: unknown, status = 200) =>
  ({ ok: status >= 200 && status < 300, status, statusText: 'x', json: async () => body }) as Response;

const KEY_HASH = 'ab'.repeat(28);
const ADDRESS = 'addr1qxyz';
const ROW = {
  model: 'model-a',
  series: 1,
  gateway_models: ['vendor/model-a'],
  input: { available: '9007199254740993', held: '10' },
  output: { available: '0', held: '0' },
};

afterEach(() => jest.clearAllMocks());

describe('getInferenceBalance', () => {
  it('reads the balances and keeps large amounts exact, as strings', async () => {
    mockAuthRequest.mockResolvedValue(
      json({ success: true, data: { org_id: 'org-1', balance_share_bps: 9900, balances: [ROW], disclaimer: 'As sent.' } }),
    );
    await expect(getInferenceBalance()).resolves.toEqual({
      orgId: 'org-1',
      balanceShareBps: 9900,
      balances: [
        {
          model: 'model-a',
          series: 1,
          gatewayModels: ['vendor/model-a'],
          // Above 2^53: a number would have rounded it.
          input: { available: '9007199254740993', held: '10' },
          output: { available: '0', held: '0' },
        },
      ],
      disclaimer: 'As sent.',
    });
    expect(mockAuthRequest.mock.calls[0][0]).toMatch(/\/inference-balance$/);
  });

  it('is null when the backend has it switched off for the account (404)', async () => {
    mockAuthRequest.mockResolvedValue(json({ detail: 'Not Found' }, 404));
    await expect(getInferenceBalance()).resolves.toBeNull();
  });

  it('throws on any other failure', async () => {
    mockAuthRequest.mockResolvedValue(json({ detail: 'inference_balance_unavailable' }, 503));
    await expect(getInferenceBalance()).rejects.toMatchObject({ status: 503 });
  });

  it.each(['1.5', '-1', '01', '1e3', '', 12, null, undefined])('refuses an amount of %p rather than show it', async (bad) => {
    mockAuthRequest.mockResolvedValue(json({ data: { balances: [{ ...ROW, input: { available: bad, held: '0' } }] } }));
    await expect(getInferenceBalance()).rejects.toBeInstanceOf(CardanoLinkApiError);
  });

  it.each([99.5, -1, 10_001, '9900', null])('shows no share when it is %p', async (share) => {
    mockAuthRequest.mockResolvedValue(json({ data: { balance_share_bps: share, balances: [] } }));
    await expect(getInferenceBalance()).resolves.toMatchObject({ balanceShareBps: null, balances: [] });
  });
});

describe('an answer in another shape is a fault, not an empty balance', () => {
  it.each([
    ['no balances', { org_id: 'org-1' }],
    ['balances that are not a list', { balances: {} }],
    ['a row without a model', { balances: [{ ...ROW, model: '' }] }],
    ['a row whose model is not text', { balances: [{ ...ROW, model: 5 }] }],
    ['a series that is not a whole number', { balances: [{ ...ROW, series: 1.5 }] }],
    ['a series sent as text', { balances: [{ ...ROW, series: '1' }] }],
    ['a negative series', { balances: [{ ...ROW, series: -1 }] }],
    ['a missing series', { balances: [{ ...ROW, series: undefined }] }],
  ])('%s', async (_name, data) => {
    mockAuthRequest.mockResolvedValue(json({ success: true, data }));
    await expect(getInferenceBalance()).rejects.toThrow(/could not be read/);
  });

  it('an account with no balance yet is an empty list, which is fine', async () => {
    mockAuthRequest.mockResolvedValue(json({ success: true, data: { org_id: 'org-1', balances: [] } }));
    await expect(getInferenceBalance()).resolves.toMatchObject({ balances: [] });
  });
});

describe('owner keys', () => {
  it('lists the linked keys', async () => {
    mockAuthRequest.mockResolvedValue(
      json({ data: { owner_keys: [{ key_hash: KEY_HASH, linked_at: '2026-12-28T17:05:00+00:00' }] } }),
    );
    await expect(getLinkedOwnerKeys()).resolves.toEqual([{ keyHash: KEY_HASH, linkedAt: '2026-12-28T17:05:00+00:00' }]);
  });

  it.each([
    ['a malformed key among good ones', { owner_keys: [{ key_hash: KEY_HASH }, { key_hash: 'zz' }] }],
    ['no list', {}],
    ['a list that is not one', { owner_keys: 'none' }],
  ])('fails on %s rather than showing fewer links than there are', async (_name, data) => {
    mockAuthRequest.mockResolvedValue(json({ data }));
    await expect(getLinkedOwnerKeys()).rejects.toThrow(/linked wallets could not be read/);
  });

  it('lists nothing when the backend has it switched off (404)', async () => {
    mockAuthRequest.mockResolvedValue(json({ detail: 'Not Found' }, 404));
    await expect(getLinkedOwnerKeys()).resolves.toEqual([]);
  });

  it('posts the address for a nonce and the COSE pair to link', async () => {
    mockAuthRequest
      .mockResolvedValueOnce(json({ data: { nonce: 'n1', message: 'Link it', payload_hex: '4c696e6b206974', expires_at: null } }))
      .mockResolvedValueOnce(json({ data: { owner_key: { key_hash: KEY_HASH, linked_at: '2026-12-28T17:05:00+00:00' } } }));
    await expect(requestOwnerLinkNonce(ADDRESS, true)).resolves.toEqual({
      nonce: 'n1',
      message: 'Link it',
      payload_hex: '4c696e6b206974',
      expires_at: null,
    });
    await expect(linkOwnerKey({ address: ADDRESS, signature: '84a4', key: 'a401', notUsCaPerson: true })).resolves.toEqual({
      keyHash: KEY_HASH,
      linkedAt: '2026-12-28T17:05:00+00:00',
    });
    const [nonceUrl, nonceInit] = mockAuthRequest.mock.calls[0];
    expect(nonceUrl).toMatch(/\/auth\/wallet\/cardano\/owner\/nonce$/);
    expect(JSON.parse(nonceInit.body)).toEqual({ address: ADDRESS, not_us_ca_person: true });
    const [linkUrl, linkInit] = mockAuthRequest.mock.calls[1];
    expect(linkUrl).toMatch(/\/auth\/wallet\/cardano\/owner\/link$/);
    expect(JSON.parse(linkInit.body)).toEqual({ address: ADDRESS, signature: '84a4', key: 'a401', not_us_ca_person: true });
  });

  it('refuses a nonce answer without a message', async () => {
    mockAuthRequest.mockResolvedValue(json({ data: { nonce: 'n1' } }));
    await expect(requestOwnerLinkNonce(ADDRESS)).rejects.toMatchObject({ status: 500 });
  });

  it('drops a payload that is not hex', async () => {
    mockAuthRequest.mockResolvedValue(json({ data: { nonce: 'n1', message: 'm', payload_hex: 'not hex' } }));
    await expect(requestOwnerLinkNonce(ADDRESS)).resolves.toMatchObject({ payload_hex: null });
  });

  it('never reports a link the backend did not confirm', async () => {
    mockAuthRequest.mockResolvedValue(json({ success: true, data: {} }));
    await expect(linkOwnerKey({ address: ADDRESS, signature: 's', key: 'k' })).rejects.toThrow('not confirmed');
  });

  it('unlinks by key hash, and sends nothing for a malformed one', async () => {
    mockAuthRequest.mockResolvedValue(json({ data: { unlinked: KEY_HASH } }));
    await expect(unlinkOwnerKey(KEY_HASH)).resolves.toBeUndefined();
    const [url, init] = mockAuthRequest.mock.calls[0];
    expect(url).toMatch(new RegExp(`/inference-balance/owner-keys/${KEY_HASH}$`));
    expect(init.method).toBe('DELETE');
    await expect(unlinkOwnerKey('../other')).rejects.toMatchObject({ status: 400 });
    expect(mockAuthRequest).toHaveBeenCalledTimes(1);
  });

  it('throws the backend refusal on a failed unlink', async () => {
    mockAuthRequest.mockResolvedValue(json({ error: { type: 'owner_key_not_linked', message: 'This key is not linked.' } }, 404));
    const error = await unlinkOwnerKey(KEY_HASH).catch((e) => e);
    expect(error).toMatchObject({ status: 404, code: 'owner_key_not_linked' });
    expect(describeOwnerUnlinkError(error)).toMatch(/no longer linked/);
  });
});

describe('error copy', () => {
  it.each([
    [409, 'owner_key_linked_to_other_account', /another Gatewayz account/],
    [404, null, /not available for this account/],
    [422, null, /cannot be linked/],
    [401, null, /could not be verified/],
    [400, null, /expired/],
    [429, null, /Too many attempts/],
    [402, 'payment_method_required', /payment method/],
    [451, 'region_restricted', /not available in your region/],
    [451, 'attestation_required', /Confirm you are not/],
  ])('a %s (%s) link failure', (status, code, expected) => {
    expect(describeOwnerLinkError(new CardanoLinkApiError(status, 'x', code))).toMatch(expected);
  });

  it('says what to do when a hardware wallet signed a shortened message', () => {
    const error = new CardanoLinkApiError(401, 'hashed_payload_unsupported');
    expect(describeOwnerLinkError(error)).toMatch(/Hardware wallets often do this/);
  });

  it('has a plain line for anything else', () => {
    expect(describeOwnerLinkError(new Error('boom'))).toBe('Something went wrong. Please try again.');
    expect(describeOwnerUnlinkError(new Error('boom'))).toBe('Something went wrong. Please try again.');
  });
});
