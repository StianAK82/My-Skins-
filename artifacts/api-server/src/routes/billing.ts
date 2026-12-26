import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { billingInvoicesTable, billingSubscriptionsTable, db, entitlementsTable } from "@workspace/db";
import { getPlanSnapshot } from "../lib/plan-usage";
import { isDemoMode, stripeConfigured } from "../lib/app-config";

const router: IRouter = Router();

router.get("/billing/catalog", (_req, res) => {
  res.json({
    currency: "usd",
    demoMode: isDemoMode() || !stripeConfigured(),
    paymentsReady: stripeConfigured(),
    priceUsd: 1,
    freeCreations: 1,
    plans: [
      {
        id: "free",
        name: "Free trial",
        priceUsd: 0,
        interval: null,
        generationsPerMonth: 1,
        uploadsPerMonth: Number(process.env.FREE_UPLOADS_PER_MONTH ?? 2),
      },
      {
        id: "creation",
        name: "One creation",
        priceUsd: 1,
        interval: null,
        generationsPerMonth: 1,
        uploadsPerMonth: 1,
      },
    ],
    providers: ["stripe"],
    futureProviders: ["vipps"],
  });
});

router.get("/billing/state", async (req, res): Promise<void> => {
  if (!req.isAuthenticated()) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [subscription] = await db
    .select()
    .from(billingSubscriptionsTable)
    .where(eq(billingSubscriptionsTable.userId, req.user.id))
    .orderBy(desc(billingSubscriptionsTable.createdAt))
    .limit(1);

  const entitlements = await db
    .select()
    .from(entitlementsTable)
    .where(eq(entitlementsTable.userId, req.user.id))
    .orderBy(desc(entitlementsTable.createdAt));

  const invoices = subscription
    ? await db
        .select()
        .from(billingInvoicesTable)
        .where(eq(billingInvoicesTable.subscriptionId, subscription.id))
        .orderBy(desc(billingInvoicesTable.createdAt))
        .limit(20)
    : [];

  res.json({
    plans: ["free", "premium"],
    subscription: subscription ?? null,
    entitlements,
    invoices,
    usage: await getPlanSnapshot(req.user.id),
    stripeConfigured: stripeConfigured(),
    demoMode: isDemoMode() || !stripeConfigured(),
  });
});

export default router;
