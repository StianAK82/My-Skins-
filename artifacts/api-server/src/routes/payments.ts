import { Router, type IRouter, type Request, type Response } from "express";
import { pool } from "@workspace/db";
import { appBaseUrl, stripeConfigured } from "../lib/app-config";
import { getPlanSnapshot } from "../lib/plan-usage";
import { generationEntitlements } from "../lib/generation-entitlements";
import { getStripeClient, stripeWebhookSecret } from "../lib/stripeClient";

const CREATION_PRICE_CENTS = 100;
const PAYMENT_SOON = "Betaling kommer snart";

const router: IRouter = Router();

async function ensureStripeCustomer(userId: string, email?: string | null) {
  const existing = await pool.query<{ provider_customer_id: string }>(
    "select provider_customer_id from billing_customers where user_id=$1",
    [userId],
  );
  if (existing.rows[0]?.provider_customer_id) return existing.rows[0].provider_customer_id;
  const stripe = getStripeClient();
  const customer = await stripe.customers.create({
    email: email ?? undefined,
    metadata: { userId },
  });
  await pool.query(
    `insert into billing_customers(user_id, provider, provider_customer_id)
     values ($1,'stripe',$2)
     on conflict (user_id) do update set provider_customer_id=excluded.provider_customer_id, updated_at=now()`,
    [userId, customer.id],
  );
  return customer.id;
}


router.get("/payments/skin-status", async (req: Request, res: Response): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.json({
      plan: "free",
      remainingFree: 0,
      paidCredits: 0,
      generationsRemaining: 0,
      uploadsRemaining: 0,
    });
    return;
  }
  const snapshot = await getPlanSnapshot(req.user.id);
  res.json({
    ...snapshot,
    freeUsed: snapshot.uploadsUsed,
    freeLimit: snapshot.uploadsLimit,
    remainingFree: snapshot.uploadsRemaining,
    paidCredits: snapshot.plan === "premium" ? snapshot.uploadsRemaining : 0,
    creditsPerPurchase: 0,
    priceAmount: CREATION_PRICE_CENTS,
    priceCurrency: "usd",
  });
});

router.post("/payments/consume-free", async (req: Request, res: Response): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const snapshot = await getPlanSnapshot(req.user.id);
  if (snapshot.uploadsRemaining <= 0) {
    res.status(402).json({ error: "UPLOAD_LIMIT_REACHED", needsPayment: snapshot.plan !== "premium", snapshot });
    return;
  }
  res.json({ ok: true, remainingFree: snapshot.uploadsRemaining, paidCredits: snapshot.uploadsRemaining, snapshot });
});

router.post("/payments/create-checkout-session", async (req: Request, res: Response): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Sign in to upgrade." });
    return;
  }
  if (!stripeConfigured()) {
    res.status(503).json({
      error: PAYMENT_SOON,
      comingSoon: true,
    });
    return;
  }
  const parentEmail = typeof req.body?.parentEmail === "string" ? req.body.parentEmail.trim().toLowerCase() : "";
  if (!parentEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
    res.status(400).json({ error: "A parent email is required for checkout." });
    return;
  }
  try {
    const stripe = getStripeClient();
    const customerId = await ensureStripeCustomer(req.user.id, req.user.email);
    const base = appBaseUrl(req);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      client_reference_id: req.user.id,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: CREATION_PRICE_CENTS,
          product_data: {
            name: "My Skins creation",
            description: "One skin, clothing item, avatar, or Roblox product.",
          },
        },
      }],
      success_url: `${base}/account?checkout=success`,
      cancel_url: `${base}/pricing?checkout=cancelled`,
      metadata: { userId: req.user.id, credits: "1", parentEmail },
    });
    await stripe.customers.update(customerId, { email: parentEmail });
    res.json({ checkoutUrl: session.url });
  } catch (error) {
    req.log.error({ err: error }, "create creation checkout session failed");
    res.status(500).json({ error: "Could not start checkout. Try again." });
  }
});

router.post("/payments/create-portal-session", async (req: Request, res: Response): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!stripeConfigured()) {
    res.status(503).json({
      error: PAYMENT_SOON,
      comingSoon: true,
    });
    return;
  }
  try {
    const customerId = await ensureStripeCustomer(req.user.id, req.user.email);
    const stripe = getStripeClient();
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${appBaseUrl(req)}/account`,
    });
    res.json({ portalUrl: portal.url });
  } catch (error) {
    req.log.error({ err: error }, "create billing portal failed");
    res.status(500).json({ error: "Could not open the billing portal." });
  }
});

router.get("/payments/verify", async (req: Request, res: Response): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const snapshot = await getPlanSnapshot(req.user.id);
  res.json({ paid: snapshot.plan === "premium", plan: snapshot.plan, snapshot });
});

router.post("/payments/webhook", async (req: Request, res: Response): Promise<void> => {
  if (!stripeConfigured()) {
    res.status(503).json({ error: "Stripe is not configured" });
    return;
  }
  const secret = stripeWebhookSecret();
  const signature = req.headers["stripe-signature"];
  if (!secret || typeof signature !== "string") {
    res.status(400).json({ error: "Missing webhook signature" });
    return;
  }
  const stripe = getStripeClient();
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, signature, secret);
  } catch (error) {
    req.log.error({ err: error }, "stripe.webhook.invalid_signature");
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  const inserted = await pool.query(
    "insert into stripe_events(event_id, event_type, payload) values ($1,$2,$3) on conflict do nothing returning event_id",
    [event.id, event.type, JSON.stringify({ id: event.id, type: event.type })],
  );
  if (inserted.rows.length === 0) {
    res.json({ received: true, duplicate: true });
    return;
  }

  try {
    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const userId = session.metadata?.userId ?? session.client_reference_id;
      const paid = session.payment_status === "paid" && session.mode === "payment";
      const amountOk = session.amount_total === CREATION_PRICE_CENTS && session.currency === "usd";
      if (userId && paid && amountOk && session.id) {
        const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
        await generationEntitlements.grantPurchaseCredit({
          userId,
          checkoutSessionId: session.id,
          paymentIntentId,
        });
      }
    }
    res.json({ received: true });
  } catch (error) {
    req.log.error({ err: error, eventId: event.id }, "stripe.webhook.handler_failed");
    res.status(500).json({ error: "Webhook handler failed" });
  }
});

export default router;
