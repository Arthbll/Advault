import Stripe from "stripe";

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: "2025-02-24.acacia",
  maxNetworkRetries: 1,
  timeout: 8000,
});

// Price IDs — test mode
// Fallback sur les anciennes variables (OPERATOR/DOMINION) tant que Vercel n'est pas mis à jour
export const STRIPE_PRICES = {
  solo: {
    monthly: process.env.STRIPE_PRICE_SOLO_MONTHLY ?? process.env.STRIPE_PRICE_OPERATOR_MONTHLY!,
    annual:  process.env.STRIPE_PRICE_SOLO_ANNUAL  ?? process.env.STRIPE_PRICE_OPERATOR_ANNUAL!,
  },
  pro: {
    monthly: process.env.STRIPE_PRICE_PRO_MONTHLY ?? process.env.STRIPE_PRICE_DOMINION_MONTHLY!,
    annual:  process.env.STRIPE_PRICE_PRO_ANNUAL  ?? process.env.STRIPE_PRICE_DOMINION_ANNUAL!,
  },
} as const;

// Mapping price ID → plan name
export function planIdFromPriceId(priceId: string): string {
  const { solo, pro } = STRIPE_PRICES;
  if ([solo.monthly, solo.annual].includes(priceId)) return "solo";
  if ([pro.monthly,  pro.annual ].includes(priceId)) return "pro";
  return "free";
}
