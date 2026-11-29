/**
 * Documentation content for /docs.
 *
 * Kept as structured data rather than MDX so pages stay statically generated,
 * indexable, and greppable — and so the Concierge support agent can be pointed
 * at the same source the docs site renders, rather than a second copy that
 * drifts.
 *
 * Editorial rule: document what the gateway actually does today, including the
 * gaps. A doc that overstates support turns into a support ticket and a refund.
 */

export type DocSection = {
  heading: string;
  body: string;
  code?: { language: string; content: string };
};

export type DocPage = {
  slug: string;
  title: string;
  description: string;
  category: 'Getting started' | 'API reference' | 'Guides' | 'Billing';
  order: number;
  sections: DocSection[];
};

const BASE = 'https://api.gatewayz.ai';

export const DOC_PAGES: DocPage[] = [
  {
    slug: 'quickstart',
    title: 'Quickstart',
    description: 'Make your first request through Gatewayz in under two minutes.',
    category: 'Getting started',
    order: 1,
    sections: [
      {
        heading: 'Get a key',
        body: 'Create an account and issue an API key from settings. New accounts start with a $0 balance and there are no trial credits: every request, whatever the key, is billed from your credit balance and returns `402 insufficient_credits` while it is empty. Add credit from $5; your first top-up of $5 or more gets a one-time $5 bonus. A `test` key is free to create and rate limited; a `live` key requires a payment on the account.',
      },
      {
        heading: 'Make a request',
        body: 'Gatewayz is OpenAI-compatible. Point any OpenAI client at the base URL below.',
        code: {
          language: 'bash',
          content: `curl ${BASE}/v1/chat/completions \\
  -H "Authorization: Bearer $GATEWAYZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "anthropic/claude-sonnet-4-6",
    "messages": [{"role": "user", "content": "Hello"}]
  }'`,
        },
      },
      {
        heading: 'Use the OpenAI SDK',
        body: 'Change two lines. Everything else works unchanged.',
        code: {
          language: 'python',
          content: `from openai import OpenAI

client = OpenAI(
    base_url="${BASE}/v1",
    api_key=os.environ["GATEWAYZ_API_KEY"],
)

response = client.chat.completions.create(
    model="anthropic/claude-sonnet-4-6",
    messages=[{"role": "user", "content": "Hello"}],
)`,
        },
      },
    ],
  },
  {
    slug: 'endpoints',
    title: 'Endpoints',
    description: 'Every API surface Gatewayz exposes, and which clients each one is for.',
    category: 'API reference',
    order: 1,
    sections: [
      {
        heading: 'POST /v1/chat/completions',
        body: 'The primary inference endpoint. OpenAI-compatible: streaming, tool calling, structured output, vision. Used by Cline, Aider, OpenCode, Continue and any OpenAI SDK.',
      },
      {
        heading: 'POST /v1/messages',
        body: 'Anthropic Messages API. Native, not a translation proxy — set `ANTHROPIC_BASE_URL` and Claude Code works directly. Supports streaming, tools and prompt caching. Accepts either `x-api-key` or `Authorization: Bearer`.',
      },
      {
        heading: 'POST /v1/embeddings',
        body: 'OpenAI-compatible embeddings, proxied to the owning provider. Model IDs must be namespaced (for example `openai/text-embedding-3-small`) — an unroutable model returns a 400 naming the supported prefixes rather than guessing. Embeddings are metered: each call is billed per input token and deducted from your credit balance, like chat requests.',
      },
      {
        heading: 'POST /v1/completions',
        body: 'Legacy text completions, translated to a chat request internally. Provided for tools that have not migrated. Streaming is not supported here — use /v1/chat/completions. Batched prompt arrays return one choice and say so in `gatewayz_warnings`.',
      },
      {
        heading: 'GET /v1/models',
        body: 'The model catalog, in OpenAI list shape. Each entry carries `supported_parameters` and a `capabilities` object so a client can check for tool, vision or caching support before sending a request.',
      },
    ],
  },
  {
    slug: 'prompt-caching',
    title: 'Prompt caching',
    description: 'How to cut the cost of a replayed context, and what it actually saves.',
    category: 'Guides',
    order: 1,
    sections: [
      {
        heading: 'Why it matters',
        body: 'A coding agent replays a large, mostly-static prefix on every turn: system prompt, tool definitions, file context. Without caching you pay full input price for those tokens every single turn. With caching you pay a one-off premium to write them, then a fraction of the input rate on every subsequent read.',
      },
      {
        heading: 'Mark a cache breakpoint',
        body: 'Add `cache_control` to the content block you want cached. Everything before the breakpoint is cached; put it at the end of your static prefix.',
        code: {
          language: 'json',
          content: `{
  "model": "anthropic/claude-sonnet-4-6",
  "messages": [
    {
      "role": "system",
      "content": [
        {
          "type": "text",
          "text": "<your long, stable system prompt>",
          "cache_control": {"type": "ephemeral"}
        }
      ]
    },
    {"role": "user", "content": "the varying instruction"}
  ]
}`,
        },
      },
      {
        heading: 'Confirm it worked',
        body: 'The response `usage` object reports cache activity. If `cache_read_input_tokens` is zero on a repeat request, your breakpoint is not taking effect — usually because the prefix is below the provider’s minimum cacheable length or because it changed between turns.',
        code: {
          language: 'json',
          content: `"usage": {
  "prompt_tokens": 12450,
  "completion_tokens": 320,
  "cache_read_input_tokens": 11200,
  "cache_creation_input_tokens": 0
}`,
        },
      },
      {
        heading: 'Billing',
        body: 'Cache reads are billed at the provider’s cache rate, not the full input rate, and cache writes at the write rate. Models without caching support are billed at the normal input rate — check `capabilities.prompt_caching` on the model in the catalog before assuming.',
      },
    ],
  },
  {
    slug: 'tool-calling',
    title: 'Tool calling',
    description: 'Function calling, forced tool choice and structured output.',
    category: 'Guides',
    order: 2,
    sections: [
      {
        heading: 'Supported parameters',
        body: '`tools`, `tool_choice`, `parallel_tool_calls` and `response_format` are forwarded to the provider unmodified. Parameters a given provider does not accept are pruned rather than passed through as an error — check `supported_parameters` on the model to see what will reach it.',
      },
      {
        heading: 'Forcing a specific tool',
        body: 'Set `tool_choice` to force a call. This is honoured end to end.',
        code: {
          language: 'json',
          content: `{
  "tools": [{"type": "function", "function": {"name": "read_file", "parameters": {}}}],
  "tool_choice": {"type": "function", "function": {"name": "read_file"}}
}`,
        },
      },
      {
        heading: 'The agent loop is yours',
        body: 'Gatewayz returns `tool_calls` and expects you to execute them and send the results back as `role: "tool"` messages. It does not run the loop for you — every target agent tool runs its own.',
      },
    ],
  },
  {
    slug: 'api-keys',
    title: 'API keys and environments',
    description: 'Key environments, what each allows, and why live keys require credits.',
    category: 'Billing',
    order: 1,
    sections: [
      {
        heading: 'Environments',
        body: '`test` and `development` keys are free to create and rate limited. `live` and `staging` keys require a payment signal on the account (a completed top-up of $5 or more). The key environment does not change billing: every request is paid from the account’s credit balance, so a new account with a $0 balance needs a top-up before its first successful request.',
      },
      {
        heading: 'Why live keys require payment',
        body: 'Free API keys are farmable, and a farmed key table makes every account metric meaningless. Requiring credits before issuing a live key is the cheapest filter that a bot cannot manufacture. If you hit this, top up and retry, or create a `test` key, which is free to issue (its requests are still billed from your balance).',
      },
      {
        heading: 'Credits',
        body: 'New accounts start at $0; there are no trial credits. Credits are purchased through Stripe checkout with a $5 minimum. Your first top-up of $5 or more gets a one-time $5 bonus. Credits are granted as soon as the payment settles; if the confirmation is slow, reloading the success page reconciles it immediately.',
      },
    ],
  },
  {
    slug: 'spend-tracking',
    title: 'Tracking spend',
    description: 'Check your balance, see the cost of each request, tag calls and export a signed usage report.',
    category: 'Billing',
    order: 2,
    sections: [
      {
        heading: 'GET /user/balance',
        body: 'Your spendable balance in US dollars (1 credit = $1). Authenticate with any of your API keys; the examples on this page read it from `GATEWAYZ_API_KEY` (for example `export GATEWAYZ_API_KEY=gw_live_...your-key...`). The response carries `credits` (the balance), `status` and `user_id`.',
        code: {
          language: 'bash',
          content: `curl ${BASE}/user/balance \\
  -H "Authorization: Bearer $GATEWAYZ_API_KEY"

# {"api_key": "gw_live_ab...", "credits": 12.48, "status": "active", "user_id": 123}`,
        },
      },
      {
        heading: 'Cost of each request',
        body: 'A non-streaming `/v1/chat/completions` response includes a `gateway_usage` object next to `usage`: `cost_usd` is what the request cost your balance, `tokens_charged` the tokens billed and `request_ms` the time spent in the gateway.',
        code: {
          language: 'json',
          content: `"gateway_usage": {
  "tokens_charged": 1834,
  "request_ms": 2210,
  "cost_usd": 0.004125
}`,
        },
      },
      {
        heading: 'Tag requests with x-gatewayz-tag',
        body: 'Send an `x-gatewayz-tag` header on `/v1/chat/completions` to attribute the call to a project, customer, job or experiment. Up to 128 characters from `A-Z a-z 0-9 . _ : / @ = -`. An invalid tag is dropped and the request still runs, untagged.',
        code: {
          language: 'bash',
          content: `curl ${BASE}/v1/chat/completions \\
  -H "Authorization: Bearer $GATEWAYZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -H "x-gatewayz-tag: project-alpha" \\
  -d '{"model": "anthropic/claude-sonnet-4-6", "messages": [{"role": "user", "content": "Hello"}]}'`,
        },
      },
      {
        heading: 'GET /v1/usage',
        body: 'Usage rolled up by tag, newest activity first. Optional `tag` narrows to one tag; optional `since` (ISO-8601, epoch seconds or epoch milliseconds) bounds the window. Each row has `tag`, `calls`, `failed`, `input_tokens`, `output_tokens`, `cost_usd`, `first_at` and `last_at`. Failed calls are counted separately and not included in the token and cost totals. Untagged traffic is not listed here. `measured: false` with an empty `data` list means no tagged usage was found; a 503 means the rollup could not run, which is not the same as zero.',
        code: {
          language: 'bash',
          content: `curl "${BASE}/v1/usage?tag=project-alpha&since=2026-11-01T00:00:00Z" \\
  -H "Authorization: Bearer $GATEWAYZ_API_KEY"

# {"object": "list", "tag": "project-alpha", "since": "2026-11-01T00:00:00+00:00",
#  "data": [{"tag": "project-alpha", "calls": 42, "failed": 1, "input_tokens": 51200,
#            "output_tokens": 9100, "cost_usd": 0.31, "first_at": "...", "last_at": "..."}],
#  "measured": true}`,
        },
      },
      {
        heading: 'GET /v1/usage/export — signed usage report',
        body: 'The same rollup (same `tag` and `since` parameters), signed with Ed25519 so a third party can verify it offline. The response body is the exact bytes that were signed; the signature travels in the `x-gatewayz-signature` header (base64), with `x-gatewayz-key-id` and `x-gatewayz-alg`. Do not re-serialize the JSON before verifying. The public key is at `GET /v1/usage/export/key`, which needs no authentication.',
        code: {
          language: 'bash',
          content: `# Save the body and headers exactly as received
curl -sD headers.txt -o usage.json "${BASE}/v1/usage/export?tag=project-alpha" \\
  -H "Authorization: Bearer $GATEWAYZ_API_KEY"

# Fetch the verifying key (no auth): {"alg": "...", "key_id": "...", "public_key": "<base64>"}
curl ${BASE}/v1/usage/export/key`,
        },
      },
      {
        heading: 'Per-key request limits',
        body: 'Each API key can carry an optional request limit, set in Settings > Keys. It counts requests, not dollars: one large request costs more than one small request but uses the same single unit of the limit. When the limit is used up the key returns `402 request_cap_exhausted`. To bound dollar spend, keep only the balance you are prepared to spend on the account.',
      },
    ],
  },
  {
    slug: 'errors',
    title: 'Errors',
    description: 'What each status code means and what to do about it.',
    category: 'API reference',
    order: 2,
    sections: [
      {
        heading: '400 — invalid request',
        body: 'Malformed body, or a model that cannot be routed. An unknown model id returns `model_not_found` — the gateway never swaps in the nearest model. Embedding models must be namespaced; the error names the supported prefixes. Retrying the same request will not help.',
      },
      {
        heading: '402 — payment required',
        body: 'Retrying will not help until something changes on the account. `insufficient_credits`: no credits on the account, or you asked for a live key without them — the response body names the free alternative. `request_cap_exhausted`: the key has used the request limit set on it (a count of requests, not a dollar amount); raise the limit or use another key.',
      },
      {
        heading: '429 — rate limited',
        body: 'Either your key’s limit or an upstream provider’s. `Retry-After` is set when the upstream supplied one. Upstream 429s are surfaced as 429 rather than 502 so retry logic behaves correctly.',
      },
      {
        heading: '502 / 503 — provider trouble',
        body: 'The upstream provider failed or is unavailable. These are retryable — back off and try again. Check /health for current provider status.',
      },
      {
        heading: 'Errors inside a stream',
        body: 'If an upstream fails after a stream has started, the stream ends with an explicit error event rather than simply stopping — so a truncated response is never mistaken for a complete one. Treat a stream that closes without a finish reason or an error event as a client-side problem.',
      },
    ],
  },
];

export function getDocPage(slug: string): DocPage | undefined {
  return DOC_PAGES.find((p) => p.slug === slug);
}

export function getDocSlugs(): string[] {
  return DOC_PAGES.map((p) => p.slug);
}

export function getDocsByCategory(): Record<string, DocPage[]> {
  const grouped: Record<string, DocPage[]> = {};
  for (const page of DOC_PAGES) {
    (grouped[page.category] ??= []).push(page);
  }
  for (const pages of Object.values(grouped)) {
    pages.sort((a, b) => a.order - b.order);
  }
  return grouped;
}
