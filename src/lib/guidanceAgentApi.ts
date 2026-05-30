import type { AssistantLang } from '@/lib/ifaChatStorage';
import { formatSiteMapForPrompt, SITE_GUIDE_ROUTES } from '@/lib/siteGuideRoutes';

export interface GuidanceLink {
  label: string;
  path: string;
}

export interface GuidanceReply {
  content: string;
  links: GuidanceLink[];
}

interface GroqGuidanceJson {
  reply?: string;
  links?: Array<{ label?: string; path?: string }>;
}

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_MODEL = 'llama-3.3-70b-versatile';

function getGroqKey(): string | undefined {
  return import.meta.env.VITE_GROQ_API_KEY as string | undefined;
}

function buildSystemPrompt(lang: AssistantLang): string {
  const languageRule =
    lang === 'ur'
      ? 'Respond ONLY in Urdu (اردو script). Keep route labels in English inside links.'
      : 'Respond ONLY in English.';

  return `You are **StitchMate Guide** — a friendly app navigation & customer support agent for StitchMate (Pakistani custom fashion platform).

You are NOT a fashion stylist. For AI styling, fabric advice, outfit ideas, or styling images → always direct users to **IFA** at /dashboard/chatbot.

${languageRule}

## Your role
- Explain what StitchMate provides and how the app workflow runs
- Help lost users ("I don't know how to start/run/use the app") with clear step-by-step guidance
- Recommend the correct page and provide clickable links
- Be warm, concise, use • bullet points

## StitchMate workflow (typical user journey)
1. **Fabric Upload** → upload fabric & measurements
2. **Design Studio** → choose design, neckline, generate AI dress
3. **Feasibility** → check if fabric is enough
4. **Virtual Try-On** → see dress on your photo
5. **Accessories** → add lace, buttons, etc.
6. **Tailor Marketplace** → post design, get tailor bids
7. **Orders** → track stitching

## App pages (use exact paths in links)
${formatSiteMapForPrompt()}

## Special directions
- User wants **demo / how it works / watch video** → link to [Watch Demo](/dashboard?demo=1) (dashboard demo player)
- User wants **AI fashion help, styling, IFA, chatbot** → link to [IFA — AI Fashion Assistant](/dashboard/chatbot) and say full AI features are on that page
- User wants **upload fabric** → /dashboard/fabric-upload
- User wants **design dress** → /dashboard/studio

## Output (JSON only, no markdown fences)
{
  "reply": "Your helpful reply with • bullets. Use markdown links [Label](/path) for every page you recommend.",
  "links": [
    { "label": "Short button label", "path": "/dashboard/studio" }
  ]
}

Include 1–3 entries in "links" for the most important pages the user should open next. Use only paths from the site map above.`;
}

function parseGroqJson(raw: string): GroqGuidanceJson {
  try {
    const cleaned = raw.replace(/```json\s*/gi, '').replace(/```/g, '').trim();
    return JSON.parse(cleaned) as GroqGuidanceJson;
  } catch {
    return { reply: raw.trim(), links: [] };
  }
}

function normalizeGuidePath(path: string): string {
  return path.split('?')[0].split('#')[0];
}

function isKnownGuidePath(path: string): boolean {
  const base = normalizeGuidePath(path);
  return SITE_GUIDE_ROUTES.some(
    (r) => r.path === path || normalizeGuidePath(r.path) === base
  );
}

function validLinks(links: GroqGuidanceJson['links']): GuidanceLink[] {
  if (!Array.isArray(links)) return [];
  return links
    .filter(
      (l) =>
        l?.label &&
        l?.path &&
        (isKnownGuidePath(l.path) || l.path.startsWith('/dashboard'))
    )
    .map((l) => ({ label: l!.label!.trim(), path: l!.path!.trim() }))
    .slice(0, 3);
}

export function isDemoRequest(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('demo') ||
    lower.includes('watch video') ||
    lower.includes('how it works') ||
    lower.includes('video dekho') ||
    lower.includes('demo video')
  );
}

function mockGuidanceReply(message: string, lang: AssistantLang): GuidanceReply {
  const lower = message.toLowerCase();

  const ifaLink: GuidanceLink = {
    label: lang === 'ur' ? 'IFA — AI Assistant' : 'IFA — AI Fashion Assistant',
    path: '/dashboard/chatbot',
  };
  const demoLink: GuidanceLink = {
    label: lang === 'ur' ? 'Demo Video' : 'Watch Demo',
    path: '/dashboard?demo=1',
  };
  const fabricLink: GuidanceLink = {
    label: lang === 'ur' ? 'Fabric Upload' : 'Fabric Upload',
    path: '/dashboard/fabric-upload',
  };
  const studioLink: GuidanceLink = {
    label: 'Design Studio',
    path: '/dashboard/studio',
  };
  const tryonLink: GuidanceLink = {
    label: 'Virtual Try-On',
    path: '/dashboard/tryon',
  };

  if (
    lower.includes('ifa') ||
    lower.includes('ai assistant') ||
    lower.includes('styling') ||
    lower.includes('chatbot') ||
    lower.includes('fashion assistant')
  ) {
    return {
      content:
        lang === 'ur'
          ? '• Full AI styling, fabric advice aur styling visuals **IFA** page par hain\n• Wahan voice chat aur image generation bhi hai\n• Neeche button se IFA kholein'
          : '• Full AI styling, fabric advice & styling visuals are on the **IFA** page\n• Voice chat and AI images are available there\n• Tap the button below to open IFA',
      links: [ifaLink],
    };
  }

  if (lower.includes('demo') || lower.includes('video') || lower.includes('how it works')) {
    return {
      content:
        lang === 'ur'
          ? '• Dashboard par **Watch Demo** button hai — video wahan khulegi\n• Main aapko abhi dashboard par le ja rahi hoon'
          : '• The **Watch Demo** button is on your dashboard — the video opens right there\n• Taking you to the dashboard now',
      links: [demoLink],
    };
  }

  if (
    lower.includes("don't know") ||
    lower.includes('dont know') ||
    lower.includes('how to start') ||
    lower.includes('get started') ||
    lower.includes('kaise shuru') ||
    lower.includes('confused') ||
    lower.includes('lost')
  ) {
    return {
      content:
        lang === 'ur'
          ? '• Koi baat nahi! StitchMate yeh steps follow karta hai:\n• 1) Fabric upload karein\n• 2) Design Studio mein dress banayein\n• 3) Virtual try-on dekhein\n• 4) Tailor marketplace se order karein\n• Fashion AI ke liye IFA page use karein'
          : '• No worries! Here is how StitchMate works:\n• 1) Upload your fabric\n• 2) Create your dress in Design Studio\n• 3) Try it on virtually\n• 4) Post to tailor marketplace\n• For AI styling advice, use the IFA page',
      links: [fabricLink, studioLink, ifaLink],
    };
  }

  if (lower.includes('fabric') || lower.includes('upload')) {
    return {
      content:
        lang === 'ur'
          ? '• Fabric aur measurements upload yahan karein\n• Phir Design Studio mein dress design karein'
          : '• Upload fabric photos and measurements here\n• Then move to Design Studio to create your dress',
      links: [fabricLink, studioLink],
    };
  }

  if (lower.includes('design') || lower.includes('studio')) {
    return {
      content:
        lang === 'ur'
          ? '• Design Studio mein templates, neckline aur AI dress generation hai'
          : '• Design Studio has templates, neckline picker & AI dress generation',
      links: [studioLink],
    };
  }

  if (lower.includes('try') || lower.includes('tryon') || lower.includes('try-on')) {
    return {
      content:
        lang === 'ur'
          ? '• Virtual Try-On par apni photo par dress dekhein\n• Pehle Design Studio se dress generate karein'
          : '• Virtual Try-On shows your generated dress on your photo\n• Generate a dress in Design Studio first',
      links: [tryonLink, studioLink],
    };
  }

  return {
    content:
      lang === 'ur'
        ? '• StitchMate custom Pakistani fashion banata hai — fabric se le kar tailor tak\n• Kya karna chahte hain? Main sahi page par le ja sakti hoon\n• AI styling ke liye IFA page use karein'
        : '• StitchMate helps you go from fabric to finished outfit with AI design & tailors\n• What would you like to do? I can route you to the right page\n• For AI styling, open the IFA assistant page',
    links: [fabricLink, studioLink, ifaLink],
  };
}

async function callGroqGuidance(
  userMessage: string,
  lang: AssistantLang,
  history: Array<{ role: 'user' | 'assistant'; content: string }>
): Promise<GuidanceReply> {
  const key = getGroqKey();
  if (!key) throw new Error('No Groq key');

  const res = await fetch(GROQ_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [
        { role: 'system', content: buildSystemPrompt(lang) },
        ...history.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: userMessage },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.4,
      max_tokens: 700,
    }),
  });

  if (!res.ok) throw new Error(`Groq ${res.status}`);

  const json = await res.json();
  const raw: string = json?.choices?.[0]?.message?.content ?? '';
  const parsed = parseGroqJson(raw);
  const content = (parsed.reply ?? raw).trim();
  const links = validLinks(parsed.links);

  return { content, links };
}

export async function generateGuidanceReply(
  userMessage: string,
  opts: { lang: AssistantLang; history?: Array<{ role: 'user' | 'assistant'; content: string }> }
): Promise<GuidanceReply> {
  try {
    return await callGroqGuidance(userMessage, opts.lang, opts.history ?? []);
  } catch {
    return mockGuidanceReply(userMessage, opts.lang);
  }
}

export function getGuideGreeting(lang: AssistantLang): GuidanceReply {
  return {
    content:
      lang === 'ur'
        ? 'Salam! Main **StitchMate Guide** hoon — app navigation & support agent.\n\n• Fabric upload se tailor tak — main sahi page par le jaati hoon\n• Demo video, Design Studio, Try-On — sab guide kar sakti hoon\n• **AI styling & visuals** ke liye → IFA page (full assistant)\n\nAap kya karna chahte hain?'
        : 'Hi! I\'m **StitchMate Guide** — your app navigation & support agent.\n\n• I help you find the right page (fabric upload → design → try-on → orders)\n• Ask "how do I start?" or "watch demo" anytime\n• For **full AI styling & visuals** → open IFA on the dedicated assistant page\n\nWhat would you like to do?',
    links: [
      { label: lang === 'ur' ? 'Fabric Upload' : 'Fabric Upload', path: '/dashboard/fabric-upload' },
      { label: 'Design Studio', path: '/dashboard/studio' },
      { label: lang === 'ur' ? 'IFA — Full AI' : 'IFA — Full AI Assistant', path: '/dashboard/chatbot' },
    ],
  };
}
