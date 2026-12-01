/**
 * requestProviderTopup: POST /v1/support/topup-request with the user's API key,
 * mapping every outcome to our own copy.
 */
import { requestProviderTopup, TOPUP_MESSAGES, TOPUP_REQUEST_PATH } from '@/lib/support-api';
import { makeAuthenticatedRequest } from '@/lib/api';
import { API_BASE_URL } from '@/lib/config';

jest.mock('@/lib/api', () => ({
  makeAuthenticatedRequest: jest.fn(),
}));

const mockRequest = makeAuthenticatedRequest as jest.MockedFunction<typeof makeAuthenticatedRequest>;

function response(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  } as unknown as Response;
}

describe('requestProviderTopup', () => {
  beforeEach(() => mockRequest.mockReset());

  it('posts provider and model to the backend with the authenticated client', async () => {
    mockRequest.mockResolvedValue(response(200, { success: true, notified: true }));
    const result = await requestProviderTopup({ provider: 'Anthropic', model: 'anthropic/claude-sonnet-5' });
    expect(result).toEqual({ status: 'sent', notified: true });
    expect(mockRequest).toHaveBeenCalledWith(`${API_BASE_URL}${TOPUP_REQUEST_PATH}`, {
      method: 'POST',
      body: JSON.stringify({ provider: 'anthropic', model: 'anthropic/claude-sonnet-5' }),
    });
  });

  it('drops values the backend would reject instead of failing the ping', async () => {
    mockRequest.mockResolvedValue(response(200, { success: true, notified: false }));
    await requestProviderTopup({ provider: 'bad provider!', model: 'has spaces' });
    expect(mockRequest.mock.calls[0][1]).toEqual({ method: 'POST', body: '{}' });
  });

  it('maps the per-provider limit', async () => {
    mockRequest.mockResolvedValue(
      response(429, { error: { code: 'topup_request_provider_limit', message: 'backend text' } })
    );
    expect(await requestProviderTopup({ provider: 'anthropic' })).toEqual({
      status: 'rate_limited',
      message: TOPUP_MESSAGES.providerLimit,
    });
  });

  it('maps the daily limit', async () => {
    mockRequest.mockResolvedValue(response(429, { error: { code: 'topup_request_daily_limit' } }));
    expect(await requestProviderTopup({})).toEqual({ status: 'rate_limited', message: TOPUP_MESSAGES.dailyLimit });
  });

  it('asks to sign in when there is no API key', async () => {
    mockRequest.mockRejectedValue(new Error('No API key found. User must be authenticated.'));
    expect(await requestProviderTopup({})).toEqual({ status: 'error', message: TOPUP_MESSAGES.signIn });
  });

  it('reports other failures with generic copy', async () => {
    mockRequest.mockResolvedValue(response(503, { error: { message: 'internal detail' } }));
    expect(await requestProviderTopup({})).toEqual({ status: 'error', message: TOPUP_MESSAGES.failed });
  });
});
