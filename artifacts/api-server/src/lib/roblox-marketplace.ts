export const CREATOR_HUB_CLASSICS = "https://create.roblox.com/dashboard/creations?activeTab=Classic";
export const CREATOR_HUB_AVATAR_ITEMS = "https://create.roblox.com/dashboard/creations";

export const SELLING_RULES = {
  uploadFeeRobux: 80,
  classicPublishAdvanceRobux: 10,
  minAgeForIdVerification: 13,
  requiresIdOrLinkedParent: true,
  requiresTwoStepForPublish: true,
  requiresPlusOrPremiumToStayOnSale: true,
  uploadFeeGenerallyNotRefunded: true,
} as const;

export type PublishAttempt = {
  ok: boolean;
  demo?: boolean;
  status: "published" | "needs_creator_hub" | "blocked" | "demo";
  message: string;
  handoffUrl: string;
  robloxStatus?: number;
  detail?: string;
};

export async function publishCollectible(input: {
  accessToken: string;
  assetId: string;
  priceInRobux: number;
}): Promise<PublishAttempt> {
  const response = await fetch("https://itemconfiguration.roblox.com/v1/collectibles", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      targetId: Number(input.assetId) || input.assetId,
      targetType: "Asset",
      publishingType: 2,
      saleLocationType: 1,
      priceInRobux: input.priceInRobux,
      priceOffset: 0,
      isFree: false,
    }),
  });
  const text = await response.text();
  if (!response.ok) {
    return {
      ok: false,
      status: "needs_creator_hub",
      robloxStatus: response.status,
      detail: text.slice(0, 300),
      handoffUrl: CREATOR_HUB_AVATAR_ITEMS,
      message:
        "Roblox did not publish this item automatically. A parent can finish putting it on sale in Creator Hub after moderation, fees, and eligibility checks.",
    };
  }
  return {
    ok: true,
    status: "published",
    handoffUrl: CREATOR_HUB_AVATAR_ITEMS,
    message: "Roblox accepted the publish request. Moderation and sale status still belong to Roblox.",
  };
}

export function demoPublishResult(): PublishAttempt {
  return {
    ok: true,
    demo: true,
    status: "demo",
    handoffUrl: CREATOR_HUB_CLASSICS,
    message:
      "Demo mode: nothing was listed for sale. With Roblox keys, a parent can upload and then publish from Creator Hub.",
  };
}
