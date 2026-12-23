import Stripe from "stripe";
import { stripeConfigured } from "./app-config";

let cached: Stripe | null = null;

export function getStripeClient(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  cached ??= new Stripe(secretKey);
  return cached;
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  return getStripeClient();
}

export function stripeWebhookSecret(): string | undefined {
  return process.env.STRIPE_WEBHOOK_SECRET?.trim() || undefined;
}

export { stripeConfigured };
