import assert from "node:assert/strict";
import test from "node:test";
import { getDict } from "../i18n.ts";

test("Roblox upload copy distinguishes submission from approval, publication, and sales", () => {
  for (const language of ["no", "en"] as const) {
    const dict = getDict(language);
    const message = dict.directDone("shirt");
    assert.match(message, /approval|godkjenning/i);
    assert.match(message, /publication|publisering/i);
    assert.match(message, /sales|salg/i);
  }
});

test("3D export guidance identifies the GLB as preview-only and avoids unverified fees", () => {
  for (const language of ["no", "en"] as const) {
    const dict = getDict(language);
    const guidance = [dict.guideIntro, ...dict.guideSteps, dict.guideNote].join(" ");
    assert.match(guidance, /preview|forhåndsvisning/i);
    assert.match(guidance, /not a|ikke en/i);
    assert.doesNotMatch(guidance, /\b(?:80|10)\s*Robux\b/i);
  }
});
