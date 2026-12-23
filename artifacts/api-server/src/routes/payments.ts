import { Router, type IRouter, type Request, type Response } from "express";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { billingSubscriptionsTable, db, userProfilesTable } from "@workspace/db";
import { pool } from "@workspace/db";
import { appBaseUrl, premiumPriceNok, stripeConfigured } from "../lib/app-config";
import { getPlanSnapshot } from "../lib/plan-usage";
import { getStripeClient, stripeWebhookSecret } from "../lib/stripeClient";
import { normalizeSubscriptionUpdate } from "../lib/billing-lifecycle";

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

async function resolvePremiumPriceId(): Promise<string> {
  const configured = process.env.STRIPE_PREMIUM_PRICE_ID?.trim();
  if (configured) return configured;
  const stripe = getStripeClient();
  const amount = Math.round(premiumPriceNok() * 100);
  const products = await stripe.products.search({
    query: "name:'My Skins Premium' AND active:'true'",
  });
  const product =
    products.data[0] ??
    (await stripe.products.create({
      name: "My Skins Premium",
      description: "Monthly Premium subscription for My Skins.",
      metadata: { kind: "premium_monthly" },
    }));
  const prices = await stripe.prices.list({ product: product.id, active: true, limit: 20 });
  const match = prices.data.find(
    (price) => price.unit_amount === amount && price.currency === "nok" && price.recurring?.interval === "month",
  );
  const price =
    match ??
    (await stripe.prices.create({
      product: product.id,
      unit_amount: amount,
      currency: "nok",
      recurring: { interval: "month" },
    }));
  return price.id;
}

async function upsertSubscription(input: {
  userId: string;
  subscriptionId: string;
  status: string;
  currentPeriodEnd: Date | null;
  customerId?: string | null;
  cancelAtPeriodEnd?: boolean;
}) {
  await db
    .insert(billingSubscriptionsTable)
    .values({
      id: input.subscriptionId,
      userId: input.userId,
      providerSubscriptionId: input.subscriptionId,
      status: input.status,
      currentPeriodEnd: input.currentPeriodEnd,
      plan: "premium",
      provider: "stripe",
      providerCustomerId: input.customerId ?? null,
      cancelAtPeriodEnd: Boolean(input.cancelAtPeriodEnd),
    })
    .onConflictDoUpdate({
      target: billingSubscriptionsTable.providerSubscriptionId,
      set: {
        status: input.status,
        currentPeriodEnd: input.currentPeriodEnd,
        providerCustomerId: input.customerId ?? null,
        cancelAtPeriodEnd: Boolean(input.cancelAtPeriodEnd),
      },
    });
  const premium = ["active", "trialing", "past_due"].includes(input.status);
  await db
    .insert(userProfilesTable)
    .values({ userId: input.userId, plan: premium ? "premium" : "free" })
    .onConflictDoUpdate({
      target: userProfilesTable.userId,
      set: { plan: premium ? "premium" : "free" },
    });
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
    priceAmount: Math.round(premiumPriceNok() * 100),
    priceCurrency: "nok",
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
  const parentEmail = typeof req.body?.parentEmail === "string" ? req.body.parentEmail.trim().toLowerCase() : "";
  if (!parentEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(parentEmail)) {
    res.status(400).json({ error: "A parent email is required for checkout." });
    return;
  }
  if (!stripeConfigured()) {
    await pool.query(
      `insert into billing_subscriptions(id, user_id, provider_subscription_id, status, plan, provider, current_period_end)
       values ($1,$2,$3,'active','premium','demo', now() + interval '30 days')
       on conflict (provider_subscription_id) do update set status='active'`,
      [`demo-${req.user.id}`, req.user.id, `demo-sub-${req.user.id}`],
    );
    await db
      .insert(userProfilesTable)
      .values({ userId: req.user.id, plan: "premium" })
      .onConflictDoUpdate({ target: userProfilesTable.userId, set: { plan: "premium" } });
    res.json({ checkoutUrl: `${appBaseUrl(req)}/account?demoPremium=1`, demo: true });
    return;
  }
  try {
    const stripe = getStripeClient();
    const customerId = await ensureStripeCustomer(req.user.id, req.user.email);
    const priceId = await resolvePremiumPriceId();
    const base = appBaseUrl(req);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: req.user.id,
      customer_email: undefined,
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${base}/account?checkout=success`,
      cancel_url: `${base}/pricing?checkout=cancelled`,
      allow_promotion_codes: true,
      metadata: { userId: req.user.id, plan: "premium", parentEmail },
      subscription_data: { metadata: { userId: req.user.id, plan: "premium" } },
    });
    await stripe.customers.update(customerId, { email: parentEmail });
    res.json({ checkoutUrl: session.url });
  } catch (error) {
    req.log.error({ err: error }, "create premium checkout session failed");
    res.status(500).json({ error: "Could not start checkout. Try again." });
  }
});

router.post("/payments/create-portal-session", async (req: Request, res: Response): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  if (!stripeConfigured()) {
    res.json({ portalUrl: `${appBaseUrl(req)}/account`, demo: true });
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
      const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      if (userId && subscriptionId) {
        const subscription = await stripe.subscriptions.retrieve(subscriptionId);
        const normalized = normalizeSubscriptionUpdate(subscription);
        await upsertSubscription({
          userId,
          subscriptionId,
          status: normalized.status,
          currentPeriodEnd: normalized.currentPeriodEnd,
          customerId: typeof session.customer === "string" ? session.customer : session.customer?.id,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
        });
      }
    }
    if (
      event.type === "customer.subscription.updated" ||
      event.type === "customer.subscription.deleted" ||
      event.type === "customer.subscription.created"
    ) {
      const subscription = event.data.object;
      const userId = subscription.metadata?.userId;
      if (userId) {
        const normalized = normalizeSubscriptionUpdate(subscription);
        await upsertSubscription({
          userId,
          subscriptionId: subscription.id,
          status: event.type === "customer.subscription.deleted" ? "canceled" : normalized.status,
          currentPeriodEnd: normalized.currentPeriodEnd,
          customerId: typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id,
          cancelAtPeriodEnd: subscription.cancel_at_period_end,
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
