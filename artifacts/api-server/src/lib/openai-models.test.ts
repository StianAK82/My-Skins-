import assert from "node:assert/strict";
import test from "node:test";
import { OPENAI_MODELS } from "@workspace/integrations-openai-ai-server";

test("retired OpenAI image and safety models are not the defaults", () => {
  assert.equal(OPENAI_MODELS.image, "gpt-image-2.6-sunburst");
  assert.equal(OPENAI_MODELS.imageEdit, "gpt-image-2.6-sunburst");
  assert.equal(OPENAI_MODELS.safety, "gpt-6.1-terra");
  assert.equal(OPENAI_MODELS.text, "gpt-5.2");
  assert.equal(OPENAI_MODELS.classify, "gpt-5.4-mini");
});
