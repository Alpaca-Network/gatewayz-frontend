/**
 * Support requests to the Gatewayz backend.
 *
 * `requestProviderTopup` asks the team to top up a provider account that is out
 * of credit: POST /v1/support/topup-request (authenticated with the user's API
 * key). The backend limits it to 1 per provider per hour and 10 per day.
 * Only our own copy is ever returned for display, never backend text.
 */

import { makeAuthenticatedRequest } from '@/lib/api';
import { API_BASE_URL } from '@/lib/config';

export const TOPUP_REQUEST_PATH = '/v1/support/topup-request';

export type TopupRequestResult =
  | { status: 'sent'; notified: boolean }
  | { status: 'rate_limited'; message: string }
  | { status: 'error'; message: string };

export const TOPUP_MESSAGES = {
  providerLimit: 'You already pinged the team about this provider in the last hour.',
  dailyLimit: "You've reached today's limit of top-up requests. Please try again tomorrow.",
  rateLimited: 'Too many requests. Please try again later.',
  signIn: 'Sign in to ping the team.',
  failed: "Couldn't send your request. Please try again later.",
} as const;

// Mirrors the backend's validation, so a request is never rejected for its shape.
const PROVIDER_RE = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MODEL_RE = /^[A-Za-z0-9][A-Za-z0-9._/:@+-]{0,199}$/;

function cleanProvider(provider?: string): string | undefined {
  const value = provider?.trim().toLowerCase();
  return value && PROVIDER_RE.test(value) ? value : undefined;
}

function cleanModel(model?: string): string | undefined {
  const value = model?.trim();
  return value && MODEL_RE.test(value) ? value : undefined;
}

export async function requestProviderTopup(input: {
  provider?: string;
  model?: string;
  message?: string;
}): Promise<TopupRequestResult> {
  const body: Record<string, string> = {};
  const provider = cleanProvider(input.provider);
  const model = cleanModel(input.model);
  const message = input.message?.trim().slice(0, 500);
  if (provider) body.provider = provider;
  if (model) body.model = model;
  if (message) body.message = message;

  let response: Response;
  try {
    response = await makeAuthenticatedRequest(`${API_BASE_URL}${TOPUP_REQUEST_PATH}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  } catch (error) {
    const noKey = error instanceof Error && error.message.includes('No API key');
    return { status: 'error', message: noKey ? TOPUP_MESSAGES.signIn : TOPUP_MESSAGES.failed };
  }

  if (response.ok) {
    const data = (await response.json().catch(() => ({}))) as { notified?: unknown };
    return { status: 'sent', notified: data.notified === true };
  }

  if (response.status === 429) {
    const data = (await response.json().catch(() => ({}))) as {
      error?: { code?: unknown };
      errorData?: { error?: { code?: unknown } };
    };
    const code = data.error?.code ?? data.errorData?.error?.code;
    if (code === 'topup_request_provider_limit') {
      return { status: 'rate_limited', message: TOPUP_MESSAGES.providerLimit };
    }
    if (code === 'topup_request_daily_limit') {
      return { status: 'rate_limited', message: TOPUP_MESSAGES.dailyLimit };
    }
    return { status: 'rate_limited', message: TOPUP_MESSAGES.rateLimited };
  }

  if (response.status === 401) {
    return { status: 'error', message: TOPUP_MESSAGES.signIn };
  }
  return { status: 'error', message: TOPUP_MESSAGES.failed };
}
