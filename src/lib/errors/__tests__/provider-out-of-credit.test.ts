/**
 * Provider account out of credit: the backend answers 402 with
 * error.action = { type: "notify_admins", endpoint: "/v1/support/topup-request" }
 * (and capacity_error + the same action mid-stream). The app must classify it as
 * PROVIDER_OUT_OF_CREDIT — not "you don't have enough credits".
 */
import { classifyApiError, classifySseError, ERROR_MESSAGES, isProviderOutOfCreditError } from '../index';
import { parseSSEChunk } from '@/lib/streaming/sse-parser';
import { StreamingError } from '@/lib/streaming/errors';

/** parseSSEChunk throws a StreamingError carrying the classified AppError. */
function streamError(json: string): StreamingError {
  try {
    parseSSEChunk(json);
  } catch (e) {
    if (e instanceof StreamingError) return e;
    throw e;
  }
  throw new Error('expected parseSSEChunk to throw');
}

const ACTION = { type: 'notify_admins', endpoint: '/v1/support/topup-request', method: 'POST' };

const OPENAI_ENVELOPE = {
  error: {
    type: 'provider_error',
    code: 'PROVIDER_ERROR',
    status: 402,
    message: 'Provider returned an error',
    request_id: 'req_123',
    context: { provider: 'anthropic', requested_model: 'claude-sonnet-5' },
    action: ACTION,
  },
};

describe('classifyApiError — provider out of credit', () => {
  it('maps the notify_admins action to PROVIDER_OUT_OF_CREDIT with provider/model', () => {
    const err = classifyApiError(402, OPENAI_ENVELOPE);
    expect(err.code).toBe('PROVIDER_OUT_OF_CREDIT');
    expect(err.message).toBe(ERROR_MESSAGES.PROVIDER_OUT_OF_CREDIT);
    expect(err.message).toContain('The Gatewayz team has been notified');
    expect(err.retryable).toBe(false);
    expect(err.details).toEqual({ provider: 'anthropic', model: 'claude-sonnet-5' });
    expect(err.requestId).toBe('req_123');
  });

  it('unwraps the Next.js proxy envelope', () => {
    const err = classifyApiError(402, { error: 'Backend API Error', status: 402, errorData: OPENAI_ENVELOPE });
    expect(err.code).toBe('PROVIDER_OUT_OF_CREDIT');
  });

  it('recognises an older backend 402 PROVIDER_ERROR without the action', () => {
    const err = classifyApiError(402, { error: { code: 'PROVIDER_ERROR', message: 'x' } });
    expect(err.code).toBe('PROVIDER_OUT_OF_CREDIT');
  });

  it('keeps a real insufficient-credits 402 as API_PAYMENT_REQUIRED', () => {
    const err = classifyApiError(402, { error: { code: 'INSUFFICIENT_CREDITS', message: 'x' } });
    expect(err.code).toBe('API_PAYMENT_REQUIRED');
  });

  it('never shows backend text', () => {
    const err = classifyApiError(402, {
      error: { ...OPENAI_ENVELOPE.error, message: 'secret upstream detail' },
    });
    expect(err.message).not.toContain('secret');
  });

  it('isProviderOutOfCreditError only matches the notify_admins action', () => {
    expect(isProviderOutOfCreditError({ action: ACTION })).toBe(true);
    expect(isProviderOutOfCreditError({ action: { type: 'other' } })).toBe(false);
    expect(isProviderOutOfCreditError(undefined)).toBe(false);
  });
});

describe('classifySseError / parseSSEChunk — provider out of credit', () => {
  it('maps capacity_error to a terminal PROVIDER_OUT_OF_CREDIT', () => {
    const err = classifySseError({ error_type: 'capacity_error', provider: 'anthropic', model: 'm' });
    expect(err.code).toBe('PROVIDER_OUT_OF_CREDIT');
    expect(err.retryable).toBe(false);
    expect(err.details).toEqual({ provider: 'anthropic', model: 'm' });
  });

  it('parses the backend stream error chunk', () => {
    const chunk = JSON.stringify({
      error: {
        message: 'This model is unavailable right now...',
        type: 'capacity_error',
        code: 'CAPACITY_ERROR',
        status: 402,
        provider: 'anthropic',
        model: 'claude-sonnet-5',
        action: ACTION,
      },
    });
    const err = streamError(chunk);
    const appError = err.appError;
    expect(appError?.code).toBe('PROVIDER_OUT_OF_CREDIT');
    expect(appError?.details).toEqual({ provider: 'anthropic', model: 'claude-sonnet-5' });
    expect(err.message).toBe(ERROR_MESSAGES.PROVIDER_OUT_OF_CREDIT);
  });

  it('uses the action even when the error type is unfamiliar', () => {
    const err = streamError(JSON.stringify({ error: { type: 'something_new', action: ACTION } }));
    expect(err.appError?.code).toBe('PROVIDER_OUT_OF_CREDIT');
  });
});
