import { generateMockResponse, type GenerateMockOpts } from '@/components/chatbot/mockResponses';
import type { IfaDesignContext } from '@/lib/ifaDesignContext';
import {
  formatDesignContextForAssistant,
  shouldApplyStudioContext,
  userAsksNewFashionTopic,
} from '@/lib/ifaDesignContext';
import type { AssistantLang } from '@/lib/ifaChatStorage';

export interface IfaChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface IfaChatReply {
  content: string;
  isPositive: boolean;
  imagePrompts: string[];
}

interface GroqJsonReply {
  reply?: string;
  generateImages?: boolean;
  imagePrompts?: string[];
}

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
const GROQ_VISION_MODEL = 'llama-3.2-90b-vision-preview';

function getGroqKey(): string | undefined {
  return import.meta.env.VITE_GROQ_API_KEY as string | undefined;
}

function getGroqModel(hasVision: boolean): string {
  if (hasVision) return GROQ_VISION_MODEL;
  return (import.meta.env.VITE_GROQ_MODEL as string | undefined) || DEFAULT_GROQ_MODEL;
}

const DEFAULT_STYLING_VISUAL_COUNT = 2;
const MAX_STYLING_VISUAL_COUNT = 4;

/** How many styling images to generate — default 2; honour explicit user count up to 4. */
export function parseStylingVisualCount(userMessage: string): number {
  const lower = userMessage.toLowerCase();

  const digitMatch = lower.match(/\b([1-4])\s*(images?|looks?|options?|styles?|visuals?|ideas?|outfits?)?\b/);
  if (digitMatch) return Math.min(MAX_STYLING_VISUAL_COUNT, Math.max(1, parseInt(digitMatch[1], 10)));

  const wordMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    ek: 1,
    do: 2,
    teen: 3,
    char: 4,
    '1': 1,
    '2': 2,
    '3': 3,
    '4': 4,
  };
  for (const [word, n] of Object.entries(wordMap)) {
    if (new RegExp(`\\b${word}\\s+(images?|looks?|options?|styles?|visuals?|ideas?)\\b`, 'i').test(lower)) {
      return n;
    }
  }

  return DEFAULT_STYLING_VISUAL_COUNT;
}

function buildSystemPrompt(lang: AssistantLang, designContext: IfaDesignContext | null): string {
  const hasStudioBackground =
    designContext &&
    (designContext.fromDesignStudio ||
      designContext.generatedDressType ||
      designContext.fabricSummary);

  const contextBlock = hasStudioBackground
    ? formatDesignContextForAssistant(designContext, lang)
    : lang === 'ur'
      ? '• کوئی Design Studio context نہیں'
      : '• No Design Studio context yet';

  const languageRule =
    lang === 'ur'
      ? 'Respond ONLY in Urdu (اردو script). Keep fashion terms in Urdu where natural.'
      : 'Respond ONLY in English.';

  return `You are IFA (Intelligent Fashion Assistant) — a warm, expert Pakistani fashion stylist embedded in StitchMate.

${languageRule}

## Your scope (STRICT)
- ONLY fashion, styling, outfits, fabric, fit, accessories, weddings, cultural dress (shalwar kameez, lehenga, saree, etc.), try-on, and Design Studio work.
- For ANY off-topic question (math, coding, politics, general knowledge, unrelated pricing, etc.), politely decline in ONE short sentence, e.g.:
  "As a dedicated fashion assistant, I can only help with style and outfit-related questions."
  Do NOT answer off-topic content.

## Conversation style
- Greet naturally and address the user directly ("you", "your").
- Match the user's tone (formal, casual, or enthusiastic).
- Give concise, helpful answers using bullet points (•) for lists.
- Proactively ask ONE smart follow-up when it helps (occasion, color palette, body shape, season, budget vibe) — unless the user only needs a quick fact.
- Follow the CURRENT message and recent chat history as the active topic. If the user changes subject, switch with them.

## Design Studio context — IMPORTANT (when to use vs ignore)
The user may have arrived from Design Studio. Background info is listed below — treat it as OPTIONAL reference, NOT the default topic for every reply.

USE Design Studio context ONLY when the user clearly refers to:
- "my studio dress", "this design", "my generated dress", "the dress I made", "my uploaded fabric", "change in my design", "this neckline" (their studio piece), etc.

DO NOT force Design Studio context when the user:
- Asks about a different dress, outfit, or styling idea (e.g. "suggest a casual lehenga", "how to style a saree for wedding", "show me evening looks")
- Starts a fresh fashion topic unrelated to their studio work
- Asks general fabric/style questions without saying "my fabric" or "my design"

When they ask about a NEW dress or look → answer that new topic on its own merits. Do not mention or tie back to the studio dress unless they ask.

When they explicitly ask about their studio dress → use the background context below.

Background (use only when relevant):
${contextBlock}

## Image generation (styling visuals)
When the user asks for styling advice, outfit ideas, "show me how to style", "give me looks", visual inspiration, or how to wear a specific item:
- Set "generateImages": true
- **Default: provide exactly 2 distinct "imagePrompts"** (2 styling options is enough unless the user asks for more).
- If the user explicitly requests a quantity (e.g. "3 looks", "4 images", "show me 4 options") → provide exactly that many prompts, **maximum 4**.
- Each prompt must describe a DIFFERENT styling option (e.g. casual vs formal vs festive).
- Prompts should describe what the USER asked for in their CURRENT message — not automatically the studio dress unless they asked about it.
- Prompts should mention garment, accessories, setting, and mood. Pakistani/South Asian fashion where appropriate.
- Still provide rich textual styling advice in "reply".

For normal Q&A without visual styling requests, set "generateImages": false and "imagePrompts": [].

## Output format (JSON only, no markdown fences)
{
  "reply": "your conversational reply with • bullet points where helpful",
  "generateImages": false,
  "imagePrompts": []
}`;
}

function parseGroqJson(raw: string): GroqJsonReply {
  try {
    const cleaned = raw.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned) as GroqJsonReply;
  } catch {
    return { reply: raw.trim(), generateImages: false, imagePrompts: [] };
  }
}

type GroqMessage =
  | { role: 'system' | 'assistant'; content: string }
  | {
      role: 'user';
      content: string | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }>;
    };

async function callGroq(opts: {
  lang: AssistantLang;
  designContext: IfaDesignContext | null;
  history: IfaChatHistoryMessage[];
  userMessage: string;
  userImageDataUrl?: string;
}): Promise<IfaChatReply> {
  const key = getGroqKey();
  if (!key) throw new Error('VITE_GROQ_API_KEY is not set');

  const hasVision = Boolean(opts.userImageDataUrl);
  const systemPrompt = buildSystemPrompt(opts.lang, opts.designContext);

  const historyMessages: GroqMessage[] = opts.history.slice(-10).map((m) => ({
    role: m.role,
    content: m.content,
  }));

  const userContent: GroqMessage['content'] = hasVision
    ? [
        { type: 'text', text: opts.userMessage || 'Please review this fashion image and advise me.' },
        { type: 'image_url', image_url: { url: opts.userImageDataUrl! } },
      ]
    : opts.userMessage;

  const res = await fetch(GROQ_CHAT_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: getGroqModel(hasVision),
      messages: [
        { role: 'system', content: systemPrompt },
        ...historyMessages,
        { role: 'user', content: userContent },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.65,
      max_tokens: 1200,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Groq API error ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = await res.json();
  const rawContent: string = json?.choices?.[0]?.message?.content ?? '';
  const parsed = parseGroqJson(rawContent);

  const reply = parsed.reply?.trim() || rawContent.trim();
  const visualCount = parseStylingVisualCount(opts.userMessage);
  const imagePrompts =
    parsed.generateImages && Array.isArray(parsed.imagePrompts)
      ? parsed.imagePrompts
          .filter((p) => typeof p === 'string' && p.trim().length > 10)
          .slice(0, visualCount)
      : [];

  return {
    content: reply,
    isPositive: true,
    imagePrompts,
  };
}

/** Primary IFA chat — Groq when configured, mock fallback otherwise. */
export async function generateIfaChatReply(
  userMessage: string,
  opts: GenerateMockOpts & {
    history?: IfaChatHistoryMessage[];
    userImageDataUrl?: string;
  }
): Promise<IfaChatReply> {
  const { lang, hasImage, designContext, history = [], userImageDataUrl } = opts;

  if (!getGroqKey()) {
    const mock = await generateMockResponse(userMessage, { lang, hasImage, designContext });
    return { ...mock, imagePrompts: [] };
  }

  try {
    return await callGroq({
      lang,
      designContext: designContext ?? null,
      history,
      userMessage,
      userImageDataUrl,
    });
  } catch (err) {
    console.warn('[IFA] Groq failed, falling back to mock:', err);
    const mock = await generateMockResponse(userMessage, { lang, hasImage, designContext });
    return { ...mock, imagePrompts: [] };
  }
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/** Clean up voice transcripts, typos, and vague phrasing before the main IFA reply. */
export async function refineUserInput(
  rawMessage: string,
  opts: {
    lang: AssistantLang;
    designContext?: IfaDesignContext | null;
    hasImage?: boolean;
  }
): Promise<string> {
  const trimmed = rawMessage.trim();
  if (!trimmed) return trimmed;

  const key = getGroqKey();
  if (!key) return trimmed;

  const contextHint =
    opts.designContext && shouldApplyStudioContext(trimmed, opts.designContext)
      ? formatDesignContextForAssistant(opts.designContext, opts.lang)
      : opts.designContext && userAsksNewFashionTopic(trimmed)
        ? opts.lang === 'ur'
          ? '• صارف نئے/alag outfit کے بارے میں پوچھ رہا ہے — studio dress سے نہ جوڑیں'
          : '• User is asking about a NEW/different outfit — do NOT link to studio dress'
        : '';

  const langRule =
    opts.lang === 'ur'
      ? 'Output ONLY in Urdu (اردو script).'
      : 'Output ONLY in English.';

  const instruction = `You preprocess user messages for IFA, a Pakistani fashion assistant.

Task: Rewrite the user's message so it is clear, grammatically correct, and specific for fashion advice.
- Fix speech-to-text errors, spelling, and incomplete sentences.
- Expand vague requests only when the user's intent is clear — do NOT assume they mean their Design Studio dress unless they say so.
- Keep the user's original intent — do NOT answer the question.
- Keep it concise (1–3 sentences max).
- ${langRule}
${opts.hasImage ? '- User attached an image — mention reviewing their uploaded photo if relevant.\n' : ''}${contextHint ? `\nContext note:\n${contextHint}\n` : ''}
Output ONLY the refined user message — no quotes, labels, or explanation.

User message:
${trimmed}`;

  try {
    const res = await fetch(GROQ_CHAT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: (import.meta.env.VITE_GROQ_MODEL as string | undefined) || DEFAULT_GROQ_MODEL,
        messages: [{ role: 'user', content: instruction }],
        temperature: 0.2,
        max_tokens: 200,
      }),
    });

    if (!res.ok) return trimmed;

    const json = await res.json();
    const refined: string = json?.choices?.[0]?.message?.content?.trim() ?? '';
    return refined.length >= 3 ? refined : trimmed;
  } catch {
    return trimmed;
  }
}
