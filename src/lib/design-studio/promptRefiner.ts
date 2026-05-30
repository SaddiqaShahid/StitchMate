/**
 * Refines raw assembled prompts into production-ready Nano Banana (Gemini image) prompts.
 */
export async function refineDesignPrompt(rawPrompt: string): Promise<string> {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) {
    return fallbackRefine(rawPrompt);
  }

  const instruction = `You are a senior Pakistani fashion prompt engineer for AI image generation (Nano Banana / Gemini image).

Refine the RAW PROMPT below into ONE polished English prompt for generating a DRESS-ONLY fashion visualization (no human model, no try-on).

Requirements for your output:
- Correct grammar and professional fashion/tailoring terminology
- Emphasize fabric realism, draping, stitching, and catalog-quality rendering
- Keep reference-image rules: structure only from reference, fabric only from uploaded fabric
- Preserve all customer constraints and garment attributes
- Output ONLY the refined prompt text — no markdown, no labels, no explanation

RAW PROMPT:
${rawPrompt}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: instruction }] }] }),
      }
    );

    if (!res.ok) return fallbackRefine(rawPrompt);

    const json = await res.json();
    const text: string = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    const cleaned = text.replace(/```/g, '').trim();
    return cleaned.length > 80 ? cleaned : fallbackRefine(rawPrompt);
  } catch {
    return fallbackRefine(rawPrompt);
  }
}

function fallbackRefine(rawPrompt: string): string {
  const condensed = rawPrompt
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .join(' ');

  return (
    `Generate a professional Pakistani fashion design visualization: ${condensed.slice(0, 1200)}. ` +
    'Dress garment only, no human model, ghost mannequin or flat-lay, studio lighting, realistic fabric texture and stitching, fashion catalog quality, no text or watermarks.'
  );
}
