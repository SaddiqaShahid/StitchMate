import { supabase } from '@/integrations/supabase/client';

const BASE = import.meta.env.VITE_FABRIC_API_BASE_URL || 'http://localhost:8001';

async function authFetch(path: string, init: RequestInit = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error('Not signed in — please log in again.');
  console.debug('[studioApi] calling', `${BASE}${path}`, '— token present:', !!token);

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        ...(init.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (networkErr) {
    throw new Error(
      `Cannot reach the backend at ${BASE}. Make sure it is running on port 8001.`
    );
  }

  const text = await res.text();
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `Backend returned non-JSON (${res.status}): ${text.slice(0, 200) || '(empty)'}`
    );
  }

  if (!res.ok) {
    const d = data.detail;
    const detailMsg =
      typeof d === 'string'
        ? d
        : Array.isArray(d)
          ? d.map((x: { msg?: string }) => x?.msg || JSON.stringify(x)).join('; ')
          : JSON.stringify(data).slice(0, 300);

    const fullMsg = `[${res.status}] ${BASE}${path} → ${detailMsg}`;
    console.error('[studioApi] backend error:', { status: res.status, url: `${BASE}${path}`, body: data });
    throw new Error(fullMsg);
  }

  return data;
}

export async function createDesignPreferences(payload: {
  fabric_batch_id?: string | null;
  prompt_text?: string;
  builtin_selections: string[];
  neckline?: string;
  reference_image?: File | null;
}) {
  const form = new FormData();
  form.append(
    'payload',
    JSON.stringify({
      fabric_batch_id: payload.fabric_batch_id || null,
      prompt_text: payload.prompt_text || '',
      builtin_selections: payload.builtin_selections,
      neckline: payload.neckline || '',
    })
  );
  if (payload.reference_image) {
    form.append('reference_image', payload.reference_image);
  }
  return authFetch('/api/design-preferences', { method: 'POST', body: form }) as Promise<{
    id: string;
    fabric_batch_id: string | null;
    reference_image_url: string | null;
  }>;
}

export async function runFeasibilityAnalysis(designPreferenceId: string) {
  return authFetch('/api/feasibility-analysis', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ design_preference_id: designPreferenceId }),
  }) as Promise<{
    feasibility_id: string;
    design_preference_id: string;
    feasibility: Record<string, unknown>;
    generated_design: Record<string, unknown> | null;
  }>;
}

export async function getFeasibilityResult(designPreferenceId: string) {
  return authFetch(`/api/feasibility-result/${designPreferenceId}`) as Promise<{
    design_preference: Record<string, unknown>;
    feasibility: Record<string, unknown> | null;
    generated_design: Record<string, unknown> | null;
  }>;
}

export async function checkFeasibility(payload: {
  fabric_pieces: Array<{
    label?: string | null;
    length?: number | null;
    width?: number | null;
    unit?: string;
    notes?: string | null;
  }>;
  design_description: string;
  selected_design_ids: string[];
  neckline?: string | null;
  meas_card_text?: string | null;
}) {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) throw new Error('VITE_GEMINI_API_KEY is not set in your .env file.');

  // Build fabric summary — prefer measurement card OCR text if available
  let fabricSummary: string;
  if (payload.meas_card_text?.trim()) {
    fabricSummary =
      `Fabric measurements from customer's measurement card:\n${payload.meas_card_text.trim()}` +
      (payload.fabric_pieces.length
        ? `\n\nFabric images uploaded: ${payload.fabric_pieces
            .map((p) => p.label || 'Fabric piece')
            .join(', ')}`
        : '');
  } else if (payload.fabric_pieces.length) {
    fabricSummary = payload.fabric_pieces
      .map(
        (p) =>
          `- ${p.label || 'Fabric'}: ${p.length ?? '?'} × ${p.width ?? '?'} ${p.unit || 'inches'}` +
          (p.notes ? ` (notes: ${p.notes})` : '')
      )
      .join('\n');
  } else {
    fabricSummary = 'No fabric details provided.';
  }

  // Resolve builtin design descriptions from the frontend constant
  const { getDesignTemplateById } = await import('@/lib/designTemplateLoader');
  const designDescriptions = payload.selected_design_ids
    .map((id) => getDesignTemplateById(id)?.description)
    .filter(Boolean)
    .join('\n');

  const designBlock = [
    payload.design_description.trim() && `Customer description: ${payload.design_description.trim()}`,
    designDescriptions && `Selected garment styles:\n${designDescriptions}`,
    payload.neckline && `Neckline preference: ${payload.neckline}`,
  ]
    .filter(Boolean)
    .join('\n') || 'No specific design described.';

  const prompt = `You are an expert Pakistani tailor. A customer has the following fabric:
${fabricSummary}

They want to make:
${designBlock}

Based ONLY on the fabric quantity and dimensions vs the garment's typical fabric requirements, is it physically feasible?

Respond with ONLY this JSON — no markdown, no explanation, nothing else:
{"feasible": true, "reason": "One sentence why it is feasible."}
or
{"feasible": false, "reason": "One sentence why not and what is missing."}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const rawText: string = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

  // Strip any accidental markdown fences
  const cleaned = rawText.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
  try {
    const parsed = JSON.parse(cleaned) as { feasible: boolean; reason: string };
    return parsed;
  } catch {
    throw new Error(`Gemini returned unexpected text: ${rawText.slice(0, 200)}`);
  }
}

// ─────────────────────────────────────────────────────────────────
// Virtual Try-On — gemini-2.5-flash-image (Nano Banana)
// Sends: person photo + fabric photo(s) from DB + garment description
// Gets back: generated image of the person wearing the outfit in that fabric
// ─────────────────────────────────────────────────────────────────

export type FabricImageInput = {
  /** Raw base64 (no data-URL prefix) */
  base64: string;
  mimeType: string;
  label: string | null;
  /** Human-readable size, e.g. "2.5 × 1.2 metres" */
  measurements: string;
};

export type TryOnSource =
  | {
      kind: 'studio';
      /** Saved dress design from Design Studio (image 2) — sole garment reference */
      designImageDataUrl: string;
      photoFraming?: PhotoFraming;
      photoDimensions?: { width: number; height: number };
    }
  | { kind: 'preset'; presetName: string; photoFraming?: PhotoFraming; photoDimensions?: { width: number; height: number } };

export type PhotoFraming = 'full-body' | 'three-quarter' | 'half-body' | 'close-up';

const GEMINI_ASPECT_RATIOS: Array<{ label: string; ratio: number }> = [
  { label: '1:1', ratio: 1 },
  { label: '4:5', ratio: 4 / 5 },
  { label: '3:4', ratio: 3 / 4 },
  { label: '2:3', ratio: 2 / 3 },
  { label: '9:16', ratio: 9 / 16 },
  { label: '5:4', ratio: 5 / 4 },
  { label: '4:3', ratio: 4 / 3 },
  { label: '3:2', ratio: 3 / 2 },
  { label: '16:9', ratio: 16 / 9 },
  { label: '21:9', ratio: 21 / 9 },
];

/** Map input photo dimensions to the closest Gemini-supported output aspect ratio. */
export function pickGeminiAspectRatio(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '9:16';
  const inputRatio = width / height;
  let best = '9:16';
  let bestDiff = Infinity;
  for (const opt of GEMINI_ASPECT_RATIOS) {
    const diff = Math.abs(inputRatio - opt.ratio);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = opt.label;
    }
  }
  return best;
}

function defaultAspectRatioForFraming(framing: PhotoFraming | undefined): string {
  switch (framing) {
    case 'full-body':
      return '9:16';
    case 'three-quarter':
      return '3:4';
    case 'half-body':
      return '4:5';
    case 'close-up':
      return '1:1';
    default:
      return '3:4';
  }
}

function measureImageDimensions(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = dataUrl;
  });
}

/** Returns false when output is noticeably squarer/shorter than the person input (likely crop). */
async function outputFramingMatchesInput(
  personDataUrl: string,
  outputDataUrl: string
): Promise<boolean> {
  const [person, output] = await Promise.all([
    measureImageDimensions(personDataUrl),
    measureImageDimensions(outputDataUrl),
  ]);
  if (person.width === 0 || output.width === 0) return true;

  const personTallness = person.height / person.width;
  const outputTallness = output.height / output.width;

  tryOnPipelineLog('Output framing check', {
    personDims: person,
    outputDims: output,
    personTallness: personTallness.toFixed(3),
    outputTallness: outputTallness.toFixed(3),
    minRequiredTallness: (personTallness * 0.78).toFixed(3),
    passed: outputTallness >= personTallness * 0.78,
  });

  return outputTallness >= personTallness * 0.78;
}

/** Infer full-body vs half-body from uploaded photo aspect ratio. */
export function detectPhotoFraming(dataUrl: string): Promise<{
  framing: PhotoFraming;
  width: number;
  height: number;
  aspectRatio: string;
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { naturalWidth: width, naturalHeight: height } = img;
      const ratio = height / width;
      let framing: PhotoFraming;
      // Tall portraits — full-body photos are often 9:16 (~1.78) or 3:4 (~1.33)
      if (ratio >= 1.35) framing = 'full-body';
      else if (ratio >= 1.1) framing = 'three-quarter';
      else if (ratio >= 0.85) framing = 'half-body';
      else framing = 'close-up';
      resolve({
        framing,
        width,
        height,
        aspectRatio: pickGeminiAspectRatio(width, height),
      });
    };
    img.onerror = () =>
      resolve({ framing: 'three-quarter', width: 0, height: 0, aspectRatio: '3:4' });
    img.src = dataUrl;
  });
}

function buildFramingInstructions(
  framing: PhotoFraming | undefined,
  dims?: { width: number; height: number },
  outputAspectRatio?: string
): string {
  const dimLine =
    dims && dims.width > 0 ? `Input photo size: ${dims.width}×${dims.height}px.\n` : '';
  const aspectLine = outputAspectRatio
    ? `Required output aspect ratio: ${outputAspectRatio} — must match IMAGE 1 composition (do NOT output square or waist-up crop).\n`
    : '';

  switch (framing) {
    case 'full-body':
      return (
        dimLine +
        aspectLine +
        `FRAMING (CRITICAL — highest priority):\n` +
        `- IMAGE 1 is a FULL-BODY standing photo. Output MUST remain FULL-BODY.\n` +
        `- Show the entire person from head to toe (feet/ankles must be visible).\n` +
        `- Do NOT crop to waist-up, bust-only, half-body, knee-up, or portrait close-up.\n` +
        `- Keep the same camera distance, vertical body extent, and overall composition as IMAGE 1.\n` +
        `- The complete dress length must be visible on the full standing figure.\n` +
        `- Output canvas must be equally tall/portrait-oriented as IMAGE 1 — never shorten the frame.\n`
      );
    case 'three-quarter':
      return (
        dimLine +
        aspectLine +
        `FRAMING: IMAGE 1 is a three-quarter length photo. Preserve the same crop — do not tighten to half-body or bust-only.\n`
      );
    case 'half-body':
      return (
        dimLine +
        aspectLine +
        `FRAMING: IMAGE 1 is a half-body/waist-up photo. Match that same framing in the output.\n`
      );
    default:
      return (
        dimLine +
        aspectLine +
        (dimLine
          ? `Match the exact crop and framing of IMAGE 1 in the output.\n`
          : `Match the exact crop, aspect ratio, and framing of IMAGE 1 — do not reframe or crop differently.\n`)
      );
  }
}

export type TryOnResult = {
  /** Generated image as a data-URL (e.g. "data:image/png;base64,...") */
  imageDataUrl: string;
  /** Optional text caption returned alongside the image */
  caption: string | null;
};

function buildTryOnPrompt(source: TryOnSource, options: { aspectRatio: string; retryStrict?: boolean }): string {
  const framingBlock = buildFramingInstructions(
    source.photoFraming,
    source.photoDimensions,
    options.aspectRatio
  );

  const retryBlock = options.retryStrict
    ? `\nRETRY — PREVIOUS OUTPUT WAS CROPPED:\n` +
      `- You MUST output the COMPLETE full-body figure from IMAGE 1.\n` +
      `- Feet and full dress hem MUST be visible.\n` +
      `- Use aspect ratio ${options.aspectRatio} — tall portrait canvas.\n\n`
    : '';

  if (source.kind === 'preset') {
    return (
      retryBlock +
      `You are a virtual try-on photo editor — NOT a dress designer.\n\n` +
      `IMAGE 1 = person photo.\n` +
      framingBlock +
      `TASK: Edit IMAGE 1 so this exact person wears a ${source.presetName}.\n` +
      `Preserve face, hair, skin, pose, background. Replace clothing only.\n` +
      `No text or watermarks.`
    );
  }

  return (
    retryBlock +
    `You are a virtual try-on photo editor — NOT a dress designer or fashion illustrator.\n` +
    `This is VIRTUAL TRY-ON only. Do NOT generate, redesign, or invent a new dress.\n\n` +
    `INPUTS:\n` +
    `  IMAGE 1 — PERSON PHOTO: the customer. Preserve identity, pose, and framing exactly.\n` +
    `  IMAGE 2 — EXACT GARMENT: the ONLY source of truth for the dress design.\n\n` +
    framingBlock +
    `GARMENT FIDELITY (CRITICAL — use IMAGE 2 exactly):\n` +
    `- Transfer the EXACT dress from IMAGE 2 onto the person in IMAGE 1.\n` +
    `- Do NOT change colour, pattern, print, embroidery, lace, beads, neckline, sleeves, hem, or silhouette.\n` +
    `- Do NOT restyle, simplify, modernize, or reimagine the garment.\n` +
    `- Do NOT use IMAGE 2's background/mannequin framing — extract ONLY the garment appearance.\n` +
    `- If IMAGE 2 is flat-lay or ghost mannequin, wrap that exact garment onto the person's body naturally.\n\n` +
    `TASK: Composite the exact garment from IMAGE 2 onto the person in IMAGE 1.\n` +
    `Result = same person, same full-body framing, wearing the identical dress from IMAGE 2.\n\n` +
    `PRESERVE FROM IMAGE 1:\n` +
    `- Face, eyes, hair, skin tone, body shape, pose, hands, feet, background, camera angle\n\n` +
    `REALISM:\n` +
    `- Natural fit, fabric drape, folds, shadows, and lighting matched to IMAGE 1\n` +
    `- No flat overlay, sticker, or cut-out look\n\n` +
    `FORBIDDEN:\n` +
    `- Do NOT return IMAGE 1 unchanged\n` +
    `- Do NOT return IMAGE 2 alone (no person)\n` +
    `- Do NOT redesign or regenerate the dress\n` +
    `- Do NOT crop full-body IMAGE 1 to half-body\n` +
    `- Do NOT output square 1:1 if IMAGE 1 is tall/portrait\n` +
    `- No text or watermarks`
  );
}

/**
 * Sends the person's photo + their actual fabric images from the DB to
 * gemini-2.5-flash-image ("Nano Banana"), and returns a generated image
 * of the person wearing the outfit stitched from that specific fabric.
 *
 * Parts order sent to Gemini:
 *   Studio: [person photo] [saved dress design] [text prompt]
 *   Preset: [person photo] [text prompt]
 *
 * @param personImageDataUrl  Full data-URL from FileReader ("data:image/jpeg;base64,...")
 * @param source              Saved studio design or preset label
 */
/**
 * Sends the person's photo + saved dress image to gemini-2.5-flash-image.
 * Studio path: [person photo] [exact garment image] [try-on prompt]
 */
async function executeVirtualTryOnRequest(
  key: string,
  personImageDataUrl: string,
  source: TryOnSource,
  aspectRatio: string,
  retryStrict: boolean
): Promise<TryOnResult> {
  const personB64 = base64FromDataUrl(personImageDataUrl);
  const personMime = mimeFromDataUrl(personImageDataUrl);

  let garmentDataUrl: string | null = null;
  let garmentB64: string | null = null;

  const parts: Array<Record<string, unknown>> = [toGeminiInlinePart(personImageDataUrl)];

  if (source.kind === 'studio') {
    garmentDataUrl = source.designImageDataUrl;
    garmentB64 = base64FromDataUrl(garmentDataUrl);
    parts.push(toGeminiInlinePart(garmentDataUrl));
  }

  parts.push({ text: buildTryOnPrompt(source, { aspectRatio, retryStrict }) });

  tryOnPipelineLog(retryStrict ? 'Request — strict retry' : 'Request — inputs prepared', {
    personImage: {
      mimeType: personMime,
      base64Length: personB64.length,
      base64Prefix: personB64.slice(0, 24),
    },
    photoFraming: source.photoFraming ?? 'unknown',
    photoDimensions: source.photoDimensions ?? null,
    outputAspectRatio: aspectRatio,
    retryStrict,
    garmentImage: garmentB64
      ? {
          mimeType: mimeFromDataUrl(garmentDataUrl!),
          base64Length: garmentB64.length,
          base64Prefix: garmentB64.slice(0, 24),
        }
      : null,
    sourceKind: source.kind,
    partsOrder: ['person-photo', source.kind === 'studio' ? 'garment-design' : null, 'text-prompt'].filter(
      Boolean
    ),
    model: 'gemini-2.5-flash-image',
  });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['IMAGE', 'TEXT'],
          temperature: 0.25,
          imageConfig: { aspectRatio },
        },
      }),
    }
  );

  const responseText = await res.text().catch(() => '');

  if (!res.ok) {
    tryOnPipelineLog('Request — API error', {
      status: res.status,
      bodyPreview: responseText.slice(0, 400),
    });
    throw new Error(`Gemini Image API error ${res.status}: ${responseText.slice(0, 300)}`);
  }

  let json: Record<string, unknown>;
  try {
    json = JSON.parse(responseText) as Record<string, unknown>;
  } catch {
    throw new Error(`Gemini returned non-JSON response: ${responseText.slice(0, 200)}`);
  }

  const excludeBase64 = [personB64, ...(garmentB64 ? [garmentB64] : [])];
  const { imageDataUrl, caption, partIndex } = extractGeneratedImageFromGeminiResponse(json, {
    excludeBase64,
    logLabel: retryStrict ? 'Try-on retry' : 'Try-on',
  });

  assertTryOnOutputDiffersFromInputs(imageDataUrl, personImageDataUrl, garmentDataUrl);

  const outputB64 = base64FromDataUrl(imageDataUrl);
  tryOnPipelineLog('Result — verified output', {
    selectedPartIndex: partIndex,
    outputMimeType: mimeFromDataUrl(imageDataUrl),
    outputBase64Length: outputB64.length,
    outputBase64Prefix: outputB64.slice(0, 24),
    differsFromPerson: outputB64 !== personB64,
    differsFromGarment: garmentB64 ? outputB64 !== garmentB64 : true,
    outputAspectRatio: aspectRatio,
    retryStrict,
    captionPreview: caption?.slice(0, 120) ?? null,
  });

  return { imageDataUrl, caption };
}

export async function runVirtualTryOn(
  personImageDataUrl: string,
  source: TryOnSource
): Promise<TryOnResult> {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) throw new Error('VITE_GEMINI_API_KEY is not set in your .env file.');

  const aspectRatio =
    source.photoDimensions && source.photoDimensions.width > 0
      ? pickGeminiAspectRatio(source.photoDimensions.width, source.photoDimensions.height)
      : defaultAspectRatioForFraming(source.photoFraming);

  let result = await executeVirtualTryOnRequest(
    key,
    personImageDataUrl,
    source,
    aspectRatio,
    false
  );

  const needsFramingCheck =
    source.photoFraming === 'full-body' || source.photoFraming === 'three-quarter';

  if (needsFramingCheck) {
    const framingOk = await outputFramingMatchesInput(personImageDataUrl, result.imageDataUrl);
    if (!framingOk) {
      tryOnPipelineLog('Framing validation failed — retrying with strict full-body prompt', {
        aspectRatio,
        photoFraming: source.photoFraming,
      });
      result = await executeVirtualTryOnRequest(
        key,
        personImageDataUrl,
        source,
        aspectRatio,
        true
      );
    }
  }

  return result;
}

export type AccessoryOverlayLlmMode = 'reference_style' | 'quick_add';

// ─────────────────────────────────────────────────────────────────
// Gemini image helpers (request + response normalization)
// ─────────────────────────────────────────────────────────────────

function normalizeBase64(b64: string): string {
  return b64.replace(/\s/g, '');
}

function base64FromDataUrl(dataUrl: string): string {
  const sepIdx = dataUrl.indexOf(',');
  if (sepIdx === -1) throw new Error('Invalid image data URL.');
  return normalizeBase64(dataUrl.slice(sepIdx + 1));
}

function mimeFromDataUrl(dataUrl: string): string {
  const sepIdx = dataUrl.indexOf(',');
  if (sepIdx === -1) return 'image/jpeg';
  return dataUrl.slice(0, sepIdx).match(/^data:([^;]+)/)?.[1]?.trim() ?? 'image/jpeg';
}

/** Gemini REST API expects camelCase inlineData on the wire. */
function toGeminiInlinePart(dataUrl: string): { inlineData: { mimeType: string; data: string } } {
  return {
    inlineData: {
      mimeType: mimeFromDataUrl(dataUrl),
      data: base64FromDataUrl(dataUrl),
    },
  };
}

function extractInlineDataFromPart(
  part: Record<string, unknown>
): { mimeType: string; data: string } | null {
  const camel = part.inlineData as { mimeType?: string; data?: string } | undefined;
  if (camel?.data) {
    return { mimeType: camel.mimeType ?? 'image/png', data: normalizeBase64(camel.data) };
  }
  const snake = part.inline_data as { mime_type?: string; data?: string } | undefined;
  if (snake?.data) {
    return { mimeType: snake.mime_type ?? 'image/png', data: normalizeBase64(snake.data) };
  }
  return null;
}

function tryOnPipelineLog(stage: string, payload: Record<string, unknown>) {
  console.info(`[VirtualTryOn Pipeline] ${stage}`, payload);
}

/**
 * Picks the generated image from a Gemini image response.
 * Skips parts that match known input images (API may echo inputs as the first image part).
 * Prefers the last non-input image — generated output is typically last.
 */
function extractGeneratedImageFromGeminiResponse(
  json: Record<string, unknown>,
  options: {
    excludeBase64?: string[];
    logLabel?: string;
  } = {}
): { imageDataUrl: string; caption: string | null; partIndex: number } {
  const exclude = new Set((options.excludeBase64 ?? []).map(normalizeBase64));
  const parts =
    (json?.candidates as Array<{ content?: { parts?: Array<Record<string, unknown>> } }>)?.[0]
      ?.content?.parts ?? [];

  let caption: string | null = null;
  const candidateImages: Array<{ mimeType: string; data: string; index: number; excluded: boolean }> =
    [];

  parts.forEach((part, index) => {
    if (typeof part.text === 'string' && part.text.trim()) {
      caption = part.text.trim();
    }
    const inline = extractInlineDataFromPart(part);
    if (inline?.data) {
      candidateImages.push({
        ...inline,
        index,
        excluded: exclude.has(inline.data),
      });
    }
  });

  if (options.logLabel) {
    tryOnPipelineLog(`${options.logLabel} — API response parsed`, {
      totalParts: parts.length,
      imageParts: candidateImages.map((img) => ({
        partIndex: img.index,
        mimeType: img.mimeType,
        base64Length: img.data.length,
        base64Prefix: img.data.slice(0, 24),
        excludedAsInput: img.excluded,
      })),
      captionPreview: caption?.slice(0, 120) ?? null,
    });
  }

  const nonInputImages = candidateImages.filter((img) => !img.excluded);
  const chosen = nonInputImages.length > 0 ? nonInputImages[nonInputImages.length - 1] : null;

  if (!chosen) {
    if (candidateImages.length > 0) {
      throw new Error(
        'Try-on model returned only the source image(s) — the garment was not applied. ' +
          'Ensure both your photo and dress design were sent, then try again.'
      );
    }
    throw new Error(
      'Gemini did not return a generated image. Try refreshing your API key at aistudio.google.com.'
    );
  }

  return {
    imageDataUrl: `data:${chosen.mimeType};base64,${chosen.data}`,
    caption,
    partIndex: chosen.index,
  };
}

function assertTryOnOutputDiffersFromInputs(
  outputDataUrl: string,
  personDataUrl: string,
  garmentDataUrl?: string | null
) {
  const outputB64 = base64FromDataUrl(outputDataUrl);
  const personB64 = base64FromDataUrl(personDataUrl);

  if (outputB64 === personB64) {
    throw new Error(
      'Try-on model returned your original photo unchanged instead of applying the dress. Please try again.'
    );
  }

  if (garmentDataUrl) {
    const garmentB64 = base64FromDataUrl(garmentDataUrl);
    if (outputB64 === garmentB64) {
      throw new Error(
        'Try-on model returned the dress design only instead of compositing it onto your photo. Please try again.'
      );
    }
  }
}

/** @deprecated Use toGeminiInlinePart — kept for internal callers migrating gradually */
function parseDataUrlToInlinePart(dataUrl: string): { mime_type: string; data: string } {
  return { mime_type: mimeFromDataUrl(dataUrl), data: base64FromDataUrl(dataUrl) };
}

/** Load a public / relative / absolute image URL into a data URL (browser). */
export async function imageRefToDataUrl(imageRef: string): Promise<string> {
  if (imageRef.startsWith('data:')) return imageRef;
  const absUrl =
    imageRef.startsWith('http://') || imageRef.startsWith('https://')
      ? imageRef
      : new URL(imageRef.startsWith('/') ? imageRef : `/${imageRef}`, window.location.origin).href;
  const res = await fetch(absUrl);
  if (!res.ok) throw new Error(`Could not load image (${res.status})`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Accessory overlay — sends the user's dress + accessory (and optional reference dress)
 * to Gemini image model; returns a composited dress preview for the canvas.
 *
 * Image order: [1] user dress, [2] accessory, [3] optional reference dress (reference_style).
 */
export async function runAccessoryOverlayLlm(params: {
  userDressImage: string;
  accessoryImage: string;
  referenceDressImage?: string | null;
  mode: AccessoryOverlayLlmMode;
}): Promise<TryOnResult> {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) throw new Error('VITE_GEMINI_API_KEY is not set in your .env file.');

  const dressDataUrl = await imageRefToDataUrl(params.userDressImage);
  const accessoryDataUrl = await imageRefToDataUrl(params.accessoryImage);
  const refDressDataUrl = params.referenceDressImage
    ? await imageRefToDataUrl(params.referenceDressImage)
    : null;

  const parts: Array<Record<string, unknown>> = [
    { inline_data: parseDataUrlToInlinePart(dressDataUrl) },
    { inline_data: parseDataUrlToInlinePart(accessoryDataUrl) },
  ];

  if (refDressDataUrl) {
    parts.push({ inline_data: parseDataUrlToInlinePart(refDressDataUrl) });
  }

  let prompt: string;
  if (params.mode === 'reference_style' && refDressDataUrl) {
    prompt =
      `You are a Pakistani luxury fashion photo editor.\n\n` +
      `Image 1: The customer's current dress — preserve the garment, pose, and framing unless the edit requires a small adjustment for realism.\n` +
      `Image 2: A reference ACCESSORY (lace, beads, embroidery, buttons, trim, or patch).\n` +
      `Image 3: A reference dress showing how similar accessories are styled and placed.\n\n` +
      `Task: Edit image 1 to photorealistically apply the accessory from image 2, following placement and styling cues from image 3. Match lighting, shadows, and fabric. High-end catalog quality. No text or watermarks.`;
  } else if (params.mode === 'reference_style') {
    prompt =
      `You are a Pakistani luxury fashion photo editor.\n\n` +
      `Image 1: The customer's current dress.\n` +
      `Image 2: A reference accessory.\n\n` +
      `Task: Photorealistically apply the accessory from image 2 onto image 1 in an elegant, appropriate placement. No text or watermarks.`;
  } else {
    prompt =
      `You are a Pakistani luxury fashion photo editor.\n\n` +
      `Image 1: The customer's current dress (outfit photo).\n` +
      `Image 2: The accessory to add (lace, bead, button, patch, or trim).\n\n` +
      `Task: Photorealistically integrate the accessory from image 2 onto image 1 with correct scale, lighting, and shadows. Traditional Pakistani formal-wear aesthetic. No text or watermarks.`;
  }

  parts.push({ text: prompt });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini Image API error ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = await res.json();
  const responseParts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> =
    json?.candidates?.[0]?.content?.parts ?? [];

  let generatedImageDataUrl: string | null = null;
  let caption: string | null = null;

  for (const part of responseParts) {
    if (part.inlineData?.data && !generatedImageDataUrl) {
      generatedImageDataUrl = `data:${part.inlineData.mimeType ?? 'image/png'};base64,${part.inlineData.data}`;
    }
    if (part.text && !caption) {
      caption = part.text.trim() || null;
    }
  }

  if (!generatedImageDataUrl) {
    throw new Error(
      'Gemini did not return a generated image. Try again or check your API key at aistudio.google.com.'
    );
  }

  return { imageDataUrl: generatedImageDataUrl, caption };
}

/**
 * Design Studio — Nano Banana dress-only generation (refined prompt from pipeline).
 * No human model. Reference image = structure only; fabric from uploaded swatches.
 */
export async function runStudioDesignGeneration(payload: {
  refinedPrompt: string;
  fabricImages: FabricImageInput[];
  referenceImageDataUrl?: string | null;
}): Promise<TryOnResult> {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) throw new Error('VITE_GEMINI_API_KEY is not set in your .env file.');

  const parts: Array<Record<string, unknown>> = [];

  for (const fabric of payload.fabricImages.slice(0, 3)) {
    parts.push({ inline_data: { mime_type: fabric.mimeType, data: fabric.base64 } });
  }

  if (payload.referenceImageDataUrl) {
    parts.push({ inline_data: parseDataUrlToInlinePart(payload.referenceImageDataUrl) });
  }

  parts.push({ text: payload.refinedPrompt });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { responseModalities: ['IMAGE', 'TEXT'] },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini Image API error ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = await res.json();
  const responseParts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> =
    json?.candidates?.[0]?.content?.parts ?? [];

  let generatedImageDataUrl: string | null = null;
  let caption: string | null = null;

  for (const part of responseParts) {
    if (part.inlineData?.data && !generatedImageDataUrl) {
      generatedImageDataUrl = `data:${part.inlineData.mimeType ?? 'image/png'};base64,${part.inlineData.data}`;
    }
    if (part.text && !caption) {
      caption = part.text.trim() || null;
    }
  }

  if (!generatedImageDataUrl) {
    throw new Error(
      'Gemini did not return a generated image. Try again or check your API key at aistudio.google.com.'
    );
  }

  return { imageDataUrl: generatedImageDataUrl, caption };
}

/** @deprecated Use generateStudioDesign pipeline + runStudioDesignGeneration */
export async function runDesignPreviewGeneration(payload: {
  fabricImages: FabricImageInput[];
  selectedDesignNames: string;
  designDescription: string;
  neckline?: string | null;
  feasibilityReason: string;
  referenceImageDataUrl?: string | null;
}): Promise<TryOnResult> {
  const garmentDesc = [
    payload.selectedDesignNames || 'Custom Pakistani outfit',
    payload.neckline ? `with a ${payload.neckline} neckline` : null,
    payload.designDescription ? `— ${payload.designDescription}` : null,
  ]
    .filter(Boolean)
    .join(' ');

  const refinedPrompt =
    `Generate a professional Pakistani fashion design visualization of ${garmentDesc}. ` +
    `${payload.feasibilityReason}. Dress garment only, no human model, flat-lay or ghost mannequin, ` +
    `use uploaded fabric for all material appearance, studio lighting, no watermarks.`;

  return runStudioDesignGeneration({
    refinedPrompt,
    fabricImages: payload.fabricImages,
    referenceImageDataUrl: payload.referenceImageDataUrl,
  });
}

/** Detailed design specification — called directly on the result page. */
export async function runDetailedDesignSpec(payload: {
  fabric_pieces: Array<{ label?: string | null; length?: number | null; width?: number | null; unit?: string; notes?: string | null }>;
  meas_card_text?: string | null;
  design_description: string;
  selected_design_ids: string[];
  neckline?: string | null;
  feasibility_reason: string;
}) {
  const key = import.meta.env.VITE_GEMINI_API_KEY as string | undefined;
  if (!key) throw new Error('VITE_GEMINI_API_KEY is not set.');

  const fabricSummary = payload.meas_card_text?.trim()
    ? `Measurement card:\n${payload.meas_card_text.trim()}`
    : payload.fabric_pieces.map(p =>
        `- ${p.label || 'Fabric'}: ${p.length ?? '?'} × ${p.width ?? '?'} ${p.unit || 'inches'}`
      ).join('\n') || 'No fabric details.';

  const { getDesignTemplateById } = await import('@/lib/designTemplateLoader');
  const designDescriptions = payload.selected_design_ids
    .map(id => getDesignTemplateById(id)?.description)
    .filter(Boolean).join('\n');

  const prompt = `You are an expert Pakistani tailor and fashion designer.

Fabric available:
${fabricSummary}

Customer wants to make:
${payload.design_description ? `Description: ${payload.design_description}` : ''}
${designDescriptions ? `Selected styles:\n${designDescriptions}` : ''}
${payload.neckline ? `Neckline: ${payload.neckline}` : ''}

Feasibility confirmed: ${payload.feasibility_reason}

Provide a detailed tailoring plan and design specification. Respond with ONLY valid JSON:
{
  "summary": "2-3 sentence overview of the outfit",
  "reasoning": "why this fabric works for this design",
  "fabric_to_garment_mapping": [
    { "fabric_label": "name", "used_for": "which part of garment", "notes": "cutting notes" }
  ],
  "tailoring_plan_steps": ["Step 1: ...", "Step 2: ..."],
  "measurement_checks": [
    { "piece": "garment part", "check": "what to measure/verify" }
  ],
  "garment_title": "short catchy name for this outfit",
  "key_style_elements": ["element 1", "element 2"],
  "neckline_description": "description of neckline treatment",
  "customer_facing_summary": "2-3 sentences describing how the finished outfit will look"
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini error ${res.status}: ${errText.slice(0, 200)}`);
  }

  const json = await res.json();
  const rawText: string = json?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  const cleaned = rawText.replace(/```(?:json)?/g, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    throw new Error(`Gemini returned unexpected text: ${rawText.slice(0, 200)}`);
  }
}
