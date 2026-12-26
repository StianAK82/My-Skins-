function envModel(name: string, fallback: string): string {
  const value = process.env[name]?.trim();
  return value || fallback;
}

/**
 * OpenAI model ids used by My Skins.
 * Override any id with the matching environment variable.
 *
 * Checked against https://developers.openai.com/api/docs/deprecations on 2026-12-24:
 * - gpt-image-1 shut down 2026-10-23
 * - gpt-5-mini shut down 2026-12-11; replacement gpt-6.1-terra
 * - gpt-5.2 and gpt-5.4-mini are not retired
 */
export const OPENAI_MODELS = {
  text: envModel("OPENAI_TEXT_MODEL", "gpt-5.2"),
  classify: envModel("OPENAI_CLASSIFY_MODEL", "gpt-5.4-mini"),
  image: envModel("OPENAI_IMAGE_MODEL", "gpt-image-2.6-sunburst"),
  imageEdit: envModel("OPENAI_IMAGE_EDIT_MODEL", "gpt-image-2.6-sunburst"),
  safety: envModel("OPENAI_SAFETY_MODEL", "gpt-6.1-terra"),
} as const;
