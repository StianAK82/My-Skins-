import { pool } from "@workspace/db";
import { PLAN_LIMITS } from "./app-config";

export type PlanName = "free" | "premium";

export function currentPeriod(now = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function periodEnd(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0));
}

export async function getUserPlan(userId: string): Promise<PlanName> {
  const result = await pool.query<{ status: string; plan: string | null; provider: string | null }>(
    `select status, plan, provider from billing_subscriptions
     where user_id=$1 and status in ('active','trialing','past_due')
       and coalesce(provider, 'stripe') <> 'demo'
     order by created_at desc limit 1`,
    [userId],
  );
  const row = result.rows[0];
  if (row && (row.plan === "premium" || row.plan === "pro")) return "premium";
  return "free";
}

export async function getMonthlyUsage(userId: string, period = currentPeriod()) {
  await pool.query(
    `insert into monthly_usage(user_id, period) values ($1,$2)
     on conflict (user_id, period) do nothing`,
    [userId, period],
  );
  const result = await pool.query<{ generations: number; uploads: number }>(
    "select generations, uploads from monthly_usage where user_id=$1 and period=$2",
    [userId, period],
  );
  return result.rows[0] ?? { generations: 0, uploads: 0 };
}

export async function getPlanSnapshot(userId: string) {
  const plan = await getUserPlan(userId);
  const usage = await getMonthlyUsage(userId);
  const limits = PLAN_LIMITS[plan];
  return {
    plan,
    period: currentPeriod(),
    generationsUsed: usage.generations,
    uploadsUsed: usage.uploads,
    generationsLimit: limits.generationsPerMonth,
    uploadsLimit: limits.uploadsPerMonth,
    generationsRemaining: Math.max(0, limits.generationsPerMonth - usage.generations),
    uploadsRemaining: Math.max(0, limits.uploadsPerMonth - usage.uploads),
  };
}

export async function assertGenerationAllowance(userId: string): Promise<{ ok: true } | { ok: false; snapshot: Awaited<ReturnType<typeof getPlanSnapshot>> }> {
  const snapshot = await getPlanSnapshot(userId);
  if (snapshot.generationsRemaining <= 0) return { ok: false, snapshot };
  return { ok: true };
}

export async function recordGeneration(userId: string): Promise<void> {
  const period = currentPeriod();
  await pool.query(
    `insert into monthly_usage(user_id, period, generations) values ($1,$2,1)
     on conflict (user_id, period) do update set generations = monthly_usage.generations + 1, updated_at=now()`,
    [userId, period],
  );
}

export async function consumeUpload(userId: string): Promise<{ ok: true; snapshot: Awaited<ReturnType<typeof getPlanSnapshot>> } | { ok: false; snapshot: Awaited<ReturnType<typeof getPlanSnapshot>> }> {
  const snapshot = await getPlanSnapshot(userId);
  if (snapshot.uploadsRemaining <= 0) return { ok: false, snapshot };
  const period = currentPeriod();
  await pool.query(
    `insert into monthly_usage(user_id, period, uploads) values ($1,$2,1)
     on conflict (user_id, period) do update set uploads = monthly_usage.uploads + 1, updated_at=now()`,
    [userId, period],
  );
  return { ok: true, snapshot: await getPlanSnapshot(userId) };
}

export async function ensureMonthlyPlanCredits(_userId: string): Promise<void> {
  // Pay-per-creation replaced the monthly Premium allowance.
  // Each account still receives one free first creation from the credit ledger.
}
