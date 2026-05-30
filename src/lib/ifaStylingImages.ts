/**
 * IFA styling visuals — uses existing Gemini image model (gemini-2.5-flash-image).
 * Groq formulates prompts; this module generates the images.
 */

const GEMINI_IMAGE_MODEL = 'gemini-2.5-flash-image';
const DEFAULT_STYLING_VISUAL_COUNT = 2;
const MAX_STYLING_VISUAL_COUNT = 4;

function wrapStylingPrompt(prompt: string): string {
  return (
    `Professional fashion styling photograph for a Pakistani/South Asian fashion assistant app.\n\n` +
    `${prompt.trim()}\n\n` +
    `Requirements: full outfit clearly visible, editorial catalog quality, natural studio or lifestyle lighting, ` +
    `realistic fabric drape and texture, elegant composition. No text, logos, or watermarks.`
  );
}

/** Generate a single styling image from a Groq-crafted prompt. */
export async function runIfaStylingImage(prompt: string): Promise<string> {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) throw new Error('VITE_GEMINI_API_KEY is not set.');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: wrapStylingPrompt(prompt) }] }],
        generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini Image API error ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = await res.json();
  const parts: Array<{ inlineData?: { mimeType: string; data: string } }> =
    json?.candidates?.[0]?.content?.parts ?? [];

  for (const part of parts) {
    if (part.inlineData?.data) {
      return `data:${part.inlineData.mimeType ?? 'image/png'};base64,${part.inlineData.data}`;
    }
  }

  throw new Error('Gemini did not return a styling image.');
}

/** Generate styling images in parallel (best-effort — skips failures). */
export async function generateStylingImages(
  prompts: string[],
  maxCount = DEFAULT_STYLING_VISUAL_COUNT
): Promise<string[]> {
  const cap = Math.min(MAX_STYLING_VISUAL_COUNT, Math.max(1, maxCount));
  const unique = [...new Set(prompts.map((p) => p.trim()).filter(Boolean))].slice(0, cap);
  if (unique.length === 0) return [];

  const results = await Promise.allSettled(unique.map((p) => runIfaStylingImage(p)));

  return results
    .filter((r): r is PromiseFulfilledResult<string> => r.status === 'fulfilled')
    .map((r) => r.value);
}
