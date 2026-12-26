import { robloxConfigured, stripeConfigured } from "./app-config";

export const serverFeatureFlags = Object.freeze({
  internalPromotions: process.env.INTERNAL_PROMOTIONS_ENABLED === "true",
  stripePurchase: true,
  robloxOAuth: true,
  robloxDelivery: true,
  marketplace: process.env.MARKETPLACE_ENABLED === "true",
  production3dExport: process.env.PRODUCTION_3D_EXPORT_ENABLED === "true",
  stripeLive: stripeConfigured(),
  robloxLive: robloxConfigured(),
});

export function validateFeatureConfiguration() {
  if (serverFeatureFlags.internalPromotions) {
    if ((process.env.PROMOTION_CODE_PEPPER ?? "").length < 32)
      throw new Error(
        "PROMOTION_CODE_PEPPER must be at least 32 characters when internal promotions are enabled",
      );
    if (!(process.env.PROMOTION_ADMIN_USER_IDS ?? "").trim())
      throw new Error(
        "PROMOTION_ADMIN_USER_IDS is required when internal promotions are enabled",
      );
  }
}
