/**
 * Utility functions for model pricing and free model detection.
 *
 * Free Model Policy:
 * Only OpenRouter models with the `:free` suffix in their ID are considered free.
 * The `is_free` field from the backend is NOT used for determining free status.
 *
 * Pricing Unit Normalization:
 * The backend catalog (`GET /v1/models`) normalizes every gateway's pricing to
 * USD per token (e.g. 0.00000015 = $0.15 per million tokens) before returning
 * it. The frontend therefore does NOT keep a per-gateway list of units: a stale
 * list is how DeepInfra, Groq and xAI prices ended up displayed as $0.00.
 *
 * Instead the unit is inferred from the value itself (see inferPricingUnit):
 * no real model costs $1,000+ per million tokens, so a per-token price is
 * always below PER_TOKEN_PRICE_CEILING (0.001). A value at or above that can
 * only be a per-million-tokens price from an un-normalized source, and is
 * treated as such. Final prices are capped at MAX_PRICE_PER_MILLION as a
 * safety net.
 *
 * This approach prevents order-of-magnitude errors from reaching users while
 * allowing the system to gracefully handle unknown gateways.
 */

/**
 * Maximum allowed price per million tokens for display.
 * Prices exceeding this are capped to prevent display of unrealistic values
 * caused by pricing unit mismatches between gateways.
 */
export const MAX_PRICE_PER_MILLION = 100;

/**
 * Platform markup multiplier applied to all displayed prices.
 * Matches the backend PRICING_MARKUP env var (default 1.25 = 25% margin).
 * Configured via NEXT_PUBLIC_PRICING_MARKUP so it stays in sync with the backend.
 * Users see the price they will actually be charged, not the raw provider cost.
 */
export const PRICING_MARKUP: number = (() => {
  const raw = process.env.NEXT_PUBLIC_PRICING_MARKUP;
  if (!raw) return 1.25; // matches backend default
  const parsed = parseFloat(raw);
  return isNaN(parsed) || parsed <= 0 ? 1.25 : parsed;
})();

/**
 * Track gateways that have been warned about per-million (un-normalized) prices.
 * Prevents flooding logs with repeated warnings for the same gateway.
 */
const warnedGateways = new Set<string>();

export interface ModelPricingInfo {
  id?: string;
  is_free?: boolean;
  source_gateway?: string;
  source_gateways?: string[];
  pricing?: {
    prompt?: string | number | null;
    completion?: string | number | null;
  } | null;
}

/**
 * A per-token price at or above this value would mean $1,000+ per million
 * tokens, which no real model costs. Values at or above it are therefore
 * per-million-tokens prices (un-normalized source), values below it are
 * per-token prices (the backend's normalized format).
 */
export const PER_TOKEN_PRICE_CEILING = 0.001;

export type PricingUnit = 'per-token' | 'per-million';

/**
 * Infer the unit of a raw price value from the API.
 *
 * The backend returns per-token prices for every gateway, so this is
 * 'per-token' for all normalized data. It only returns 'per-million' for a value
 * that is impossible as a per-token price (>= PER_TOKEN_PRICE_CEILING), which
 * protects the display if an un-normalized per-million price ever slips through.
 */
export function inferPricingUnit(price: number): PricingUnit {
  return Math.abs(price) >= PER_TOKEN_PRICE_CEILING ? 'per-million' : 'per-token';
}

/**
 * Determines the source gateway for a model, with fallback logic.
 * Priority: source_gateway > source_gateways[0] > empty string
 */
export function getSourceGateway(model: ModelPricingInfo): string {
  return model.source_gateway || model.source_gateways?.[0] || '';
}

/**
 * Determines if a model is free based on OpenRouter :free suffix.
 *
 * Only OpenRouter models with IDs ending in ':free' are considered free.
 * The is_free field from the backend is intentionally ignored.
 *
 * @param model - Model with id and gateway information
 * @returns true if the model is a free OpenRouter model
 */
export function isFreeModel(model: ModelPricingInfo): boolean {
  const sourceGateway = getSourceGateway(model);
  return sourceGateway === 'openrouter' && model.id?.endsWith(':free') === true;
}

/**
 * Determines the pricing category for a model.
 *
 * Categories:
 * - 'Portkey': Models from the portkey gateway
 * - 'Free': OpenRouter models with :free suffix
 * - 'Paid': All other models
 *
 * @param model - Model with id and gateway information
 * @returns The pricing category string
 */
export function getModelPricingCategory(model: ModelPricingInfo): 'Free' | 'Paid' | 'Portkey' {
  const sourceGateway = getSourceGateway(model);

  if (sourceGateway === 'portkey') {
    return 'Portkey';
  }

  return isFreeModel(model) ? 'Free' : 'Paid';
}

/**
 * Normalize a raw API price to USD per million tokens, with markup and cap.
 *
 * Shared by formatPricingForDisplay and getNormalizedPerTokenPrice so display,
 * filtering and sorting always agree.
 *
 * 1. Infer the unit from the value (inferPricingUnit), not from the gateway.
 * 2. Apply the platform markup (PRICING_MARKUP).
 * 3. Cap at MAX_PRICE_PER_MILLION.
 *
 * @param numPrice - Numeric price value from the API
 * @param sourceGateway - Gateway the model comes from (only used for logging)
 * @returns Price per million tokens, capped at MAX_PRICE_PER_MILLION
 */
function normalizeToPerMillion(numPrice: number, sourceGateway: string): number {
  const unit = inferPricingUnit(numPrice);
  let perMillionPrice = unit === 'per-million' ? numPrice : numPrice * 1_000_000;

  if (unit === 'per-million' && !warnedGateways.has(sourceGateway) && typeof console !== 'undefined') {
    // The backend contract is per-token for every gateway; flag the outlier once per gateway.
    warnedGateways.add(sourceGateway);
    console.warn(
      `[model-pricing-utils] Price ${numPrice} from gateway "${sourceGateway || 'unknown'}" ` +
      `looks like a per-million-tokens value (expected per-token); displaying it as per-million.`
    );
  }

  // Apply platform markup so displayed prices match what users are actually charged.
  // The backend charges: provider_cost × PRICING_MARKUP, so the frontend must show
  // the same multiplied value. Free models (price === 0) are unaffected.
  if (perMillionPrice > 0) {
    perMillionPrice *= PRICING_MARKUP;
  }

  // Cap price at MAX_PRICE_PER_MILLION as a safety net
  if (perMillionPrice > MAX_PRICE_PER_MILLION) {
    perMillionPrice = MAX_PRICE_PER_MILLION;
  }

  return perMillionPrice;
}

/**
 * Convert pricing to per-million-tokens format for display.
 *
 * The backend returns per-token prices (e.g. 0.00000015) for every gateway;
 * they are multiplied by 1,000,000. A value that can only be per-million
 * (>= PER_TOKEN_PRICE_CEILING) is shown as-is. See inferPricingUnit.
 * The platform markup is applied and the result is capped at
 * MAX_PRICE_PER_MILLION ($100/MTok).
 *
 * @param price - Price string from the API
 * @param sourceGateway - Gateway the model comes from
 * @returns Formatted price string for display (per-million-tokens), capped at $100, or null
 */
export function formatPricingForDisplay(price: string | undefined, sourceGateway: string): string | null {
  if (!price) return null;
  const numPrice = parseFloat(price);
  if (isNaN(numPrice)) return null;

  const perMillionPrice = normalizeToPerMillion(numPrice, sourceGateway);
  return perMillionPrice.toFixed(2);
}

/**
 * Get normalized per-token price for filtering/sorting.
 * Returns price in per-token format regardless of gateway pricing convention.
 *
 * Uses the same normalization logic as formatPricingForDisplay to ensure
 * consistent behavior between display and filtering. A model showing $X/MTok
 * will be filtered/sorted using the same $X/MTok value.
 *
 * Returns null for missing or invalid pricing data, allowing consumers to
 * distinguish between "free" (0) and "unknown/missing" (null) pricing.
 *
 * @param price - Price string from the API
 * @param sourceGateway - Gateway the model comes from
 * @returns Normalized per-token price as number (capped per-million / 1,000,000), or null if missing/invalid
 */
export function getNormalizedPerTokenPrice(price: string | undefined, sourceGateway: string): number | null {
  if (!price) return null;
  const numPrice = parseFloat(price);
  if (isNaN(numPrice)) return null;

  // Use the shared normalization logic (includes mismatch detection and capping)
  const perMillionPrice = normalizeToPerMillion(numPrice, sourceGateway);

  // Convert per-million to per-token
  return perMillionPrice / 1000000;
}
