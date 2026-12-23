const OPEN_CLOUD_ASSETS = "https://apis.roblox.com/assets/v1/assets";
const OPEN_CLOUD_OPERATIONS = "https://apis.roblox.com/assets/v1/operations";

export type OpenCloudUploadResult = {
  ok: boolean;
  demo?: boolean;
  status: string;
  assetId?: string;
  operationId?: string;
  moderationState?: string;
  uploadedAs?: string;
  classicClothingSupported: boolean;
  message: string;
  robloxStatus?: number;
  detail?: string;
};

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function pollOperation(accessToken: string, operationId: string) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const response = await fetch(`${OPEN_CLOUD_OPERATIONS}/${operationId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return { done: true, error: `Operation poll failed (${response.status})`, body };
    }
    if (body.done === true) return { done: true, body };
    await sleep(1000);
  }
  return { done: false, body: { path: `operations/${operationId}` } };
}

export async function uploadClassicTemplateToRoblox(input: {
  accessToken: string;
  robloxUserId: string;
  displayName: string;
  description: string;
  png: Buffer;
  itemType: "shirt" | "pants" | "tshirt";
}): Promise<OpenCloudUploadResult> {
  const form = new FormData();
  const request = {
    assetType: "Image",
    displayName: input.displayName.slice(0, 50),
    description: input.description.slice(0, 1000),
    creationContext: { creator: { userId: input.robloxUserId } },
  };
  form.set("request", JSON.stringify(request));
  form.set("fileContent", new Blob([new Uint8Array(input.png)], { type: "image/png" }), "clothing.png");

  const response = await fetch(OPEN_CLOUD_ASSETS, {
    method: "POST",
    headers: { Authorization: `Bearer ${input.accessToken}` },
    body: form,
  });
  const text = await response.text();
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    parsed = { raw: text.slice(0, 300) };
  }

  if (!response.ok) {
    return {
      ok: false,
      status: "failed",
      classicClothingSupported: false,
      robloxStatus: response.status,
      detail: text.slice(0, 300),
      message:
        response.status === 401 || response.status === 403
          ? "Roblox rejected the upload. Reconnect your Roblox account and confirm asset permissions."
          : "Roblox Open Cloud did not accept this upload.",
    };
  }

  const pathValue = typeof parsed.path === "string" ? parsed.path : "";
  const operationId = pathValue.startsWith("operations/") ? pathValue.slice("operations/".length) : pathValue;
  if (!operationId) {
    return {
      ok: false,
      status: "failed",
      classicClothingSupported: false,
      message: "Roblox accepted the request but did not return an operation id.",
      detail: text.slice(0, 300),
    };
  }

  const polled = await pollOperation(input.accessToken, operationId);
  const operation = (polled.body ?? {}) as Record<string, unknown>;
  const asset = (operation.response ?? {}) as Record<string, unknown>;
  const moderation = (asset.moderationResult ?? {}) as Record<string, unknown>;
  const assetId = typeof asset.assetId === "string" ? asset.assetId : undefined;
  const moderationState = typeof moderation.moderationState === "string" ? moderation.moderationState : "Pending";

  if (operation.error || (!assetId && polled.done)) {
    return {
      ok: false,
      status: "failed",
      operationId,
      classicClothingSupported: false,
      message: "Roblox finished processing but did not create the asset.",
      detail: JSON.stringify(operation).slice(0, 300),
    };
  }

  return {
    ok: true,
    status: polled.done ? "uploaded" : "processing",
    assetId,
    operationId,
    moderationState,
    uploadedAs: "Image",
    classicClothingSupported: false,
    message:
      "Uploaded the 585×559 template as a Roblox Image on your account. Classic Shirt/Pants wearables still have to be submitted in Creator Dashboard, where Roblox charges its own upload fee and runs moderation.",
  };
}

export function demoUploadResult(itemType: string): OpenCloudUploadResult {
  return {
    ok: true,
    demo: true,
    status: "demo",
    assetId: `demo-${itemType}`,
    moderationState: "Reviewing",
    uploadedAs: "Image",
    classicClothingSupported: false,
    message:
      "Demo mode: no Roblox credentials are configured, so this upload was simulated. Add Roblox OAuth keys to send files to a real account.",
  };
}
