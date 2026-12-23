import OpenAI from "openai";

const apiKey = process.env.OPENAI_API_KEY?.trim() || "not-configured";

export const openai = new OpenAI({ apiKey });

/** Validate configuration at request time so the server and safe health endpoint can still start. */
export function assertOpenAiConfigured() {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    throw Object.assign(new Error("OpenAI API key is not configured"), { code: "AI_CONFIGURATION" });
  }
}

export function isOpenAiConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}
