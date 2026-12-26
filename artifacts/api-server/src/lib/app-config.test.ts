import assert from "node:assert/strict";
import test from "node:test";
import { robloxRedirectUri } from "./app-config.ts";

test("published Roblox callbacks stay on the registered app URLs", () => {
  const previousApp = process.env.APP_URL;
  const previousRedirect = process.env.ROBLOX_REDIRECT_URI;
  delete process.env.APP_URL;
  delete process.env.ROBLOX_REDIRECT_URI;
  try {
    const req = { headers: { host: "skins.apps.grok.bot" }, protocol: "https" };
    assert.equal(robloxRedirectUri(req, "/api/auth/roblox/callback"), "https://skins.apps.grok.bot/api/auth/roblox/callback");
    assert.equal(robloxRedirectUri(req, "/api/roblox/callback"), "https://skins.apps.grok.bot/api/roblox/callback");
  } finally {
    if (previousApp === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = previousApp;
    if (previousRedirect === undefined) delete process.env.ROBLOX_REDIRECT_URI;
    else process.env.ROBLOX_REDIRECT_URI = previousRedirect;
  }
});

test("a configured redirect is used only for its own callback path", () => {
  const previous = process.env.ROBLOX_REDIRECT_URI;
  process.env.ROBLOX_REDIRECT_URI = "https://skins.apps.grok.bot/api/auth/roblox/callback";
  try {
    const req = { headers: { host: "127.0.0.1:8080" }, protocol: "http" };
    assert.equal(robloxRedirectUri(req, "/api/auth/roblox/callback"), "https://skins.apps.grok.bot/api/auth/roblox/callback");
    assert.equal(robloxRedirectUri(req, "/api/roblox/callback"), "http://127.0.0.1:8080/api/roblox/callback");
  } finally {
    if (previous === undefined) delete process.env.ROBLOX_REDIRECT_URI;
    else process.env.ROBLOX_REDIRECT_URI = previous;
  }
});
