import type {
  Accessory,
  FabricAnalysis,
  SmartFabricPiece,
} from '@/contexts/DesignContext';
import type { StudioGeneratedDesign } from '@/lib/design-studio/types';
import { getDesignTemplateById } from '@/lib/designTemplateLoader';

export interface IfaDesignContext {
  fromDesignStudio: boolean;
  fabricSummary: string | null;
  fabricAnalysis: string | null;
  selectedDesignNames: string | null;
  neckline: string | null;
  userPrompt: string | null;
  feasibilityStatus: string | null;
  generatedDressType: string | null;
  generatedDressNotes: string | null;
  accessoryLabels: string | null;
  hasGeneratedPreview: boolean;
}

export type IfaNavigationState = {
  fromDesignStudio?: boolean;
} | null;

export interface IfaDesignContextSource {
  smartFabricPieces: SmartFabricPiece[];
  fabricAnalysis: FabricAnalysis | null;
  fabricGeminiSummary: string | null;
  measCardExtractedText: string | null;
  lastDesignSelections: {
    prompt: string;
    builtinIds: string[];
    neckline: string;
    measCardText: string | null;
  } | null;
  lastFeasibilityResult: { feasible: boolean; reason: string } | null;
  studioGeneratedDesign: StudioGeneratedDesign | null;
  selectedAccessories: Accessory[];
}

export function buildIfaDesignContext(
  design: IfaDesignContextSource,
  navState: IfaNavigationState
): IfaDesignContext {
  const selections = design.lastDesignSelections;
  const studio = design.studioGeneratedDesign;

  const selectedNames = selections?.builtinIds
    ?.map((id) => getDesignTemplateById(id)?.labelEn)
    .filter(Boolean)
    .join(', ');

  const fabricParts = design.smartFabricPieces
    .map((p) => {
      const label = p.label || p.geminiSuggestedLabel || 'Fabric';
      const m = p.measurements;
      const dims =
        m.length && m.width ? `${m.length}×${m.width} ${m.unit || 'in'}` : null;
      return dims ? `${label} (${dims})` : label;
    })
    .join('; ');

  const fabricSummary =
    design.fabricGeminiSummary?.trim() ||
    fabricParts ||
    design.measCardExtractedText?.trim() ||
    null;

  const fabricAnalysis = design.fabricAnalysis
    ? [design.fabricAnalysis.type, design.fabricAnalysis.color, design.fabricAnalysis.pattern]
        .filter(Boolean)
        .join(', ')
    : null;

  const accessoryLabels =
    design.selectedAccessories.length > 0
      ? design.selectedAccessories.map((a) => a.name).join(', ')
      : null;

  return {
    fromDesignStudio: Boolean(navState?.fromDesignStudio),
    fabricSummary,
    fabricAnalysis: fabricAnalysis || design.fabricGeminiSummary || null,
    selectedDesignNames: selectedNames || studio?.attributes.dressType || null,
    neckline: selections?.neckline || studio?.attributes.neckline || null,
    userPrompt: selections?.prompt?.trim() || studio?.attributes.userPrompt?.trim() || null,
    feasibilityStatus: design.lastFeasibilityResult
      ? design.lastFeasibilityResult.feasible
        ? `Feasible — ${design.lastFeasibilityResult.reason}`
        : `Not feasible — ${design.lastFeasibilityResult.reason}`
      : null,
    generatedDressType: studio?.attributes.dressType ?? null,
    generatedDressNotes: studio?.refinedPrompt?.slice(0, 200) ?? null,
    accessoryLabels,
    hasGeneratedPreview: Boolean(studio?.imageUrl),
  };
}

export function formatDesignContextForAssistant(
  ctx: IfaDesignContext,
  lang: 'en' | 'ur'
): string {
  const lines: string[] = [];
  if (ctx.fromDesignStudio) {
    lines.push(lang === 'ur' ? '• صارف Design Studio سے آیا ہے' : '• User arrived from Design Studio');
  }
  if (ctx.generatedDressType) {
    lines.push(
      lang === 'ur'
        ? `• موجودہ ڈیزائن: ${ctx.generatedDressType}`
        : `• Active design: ${ctx.generatedDressType}`
    );
  }
  if (ctx.neckline) {
    lines.push(lang === 'ur' ? `• گلہ (neckline): ${ctx.neckline}` : `• Neckline: ${ctx.neckline}`);
  }
  if (ctx.fabricSummary) {
    lines.push(lang === 'ur' ? `• کپڑا: ${ctx.fabricSummary}` : `• Fabric: ${ctx.fabricSummary}`);
  }
  if (ctx.selectedDesignNames) {
    lines.push(
      lang === 'ur'
        ? `• منتخب اسٹائل: ${ctx.selectedDesignNames}`
        : `• Selected styles: ${ctx.selectedDesignNames}`
    );
  }
  if (ctx.feasibilityStatus) {
    lines.push(
      lang === 'ur' ? `• feasibility: ${ctx.feasibilityStatus}` : `• Feasibility: ${ctx.feasibilityStatus}`
    );
  }
  if (ctx.accessoryLabels) {
    lines.push(
      lang === 'ur' ? `• accessories: ${ctx.accessoryLabels}` : `• Accessories: ${ctx.accessoryLabels}`
    );
  }
  if (ctx.hasGeneratedPreview) {
    lines.push(lang === 'ur' ? '• AI dress preview تیار ہے' : '• AI dress preview is ready');
  }
  return lines.join('\n');
}

/** True when the user is clearly asking about their Design Studio dress/fabric. */
export function userReferencesStudioDesign(message: string): boolean {
  const lower = message.toLowerCase();
  const phrases = [
    'this design',
    'my design',
    'current design',
    'studio dress',
    'studio design',
    'design studio',
    'dress i made',
    'dress i generated',
    'dress from studio',
    'my generated dress',
    'uploaded fabric',
    'my fabric',
    'this dress',
    'this neckline',
    'my neckline',
    'change in my',
    'modify my',
    'update my dress',
    'my studio',
    'the dress i',
    'that dress i',
    'یہ ڈیزائن',
    'موجودہ ڈیزائن',
    'میرا ڈیزائن',
    'میرا کپڑا',
    'اس ڈیزائن',
    'اس dress',
    'studio والی',
    'meri dress',
    'yeh design',
    'is dress mein',
    'studio mein',
    'mera design',
  ];
  return phrases.some((p) => lower.includes(p));
}

/** True when the user is asking about a different/new outfit — not the studio dress. */
export function userAsksNewFashionTopic(message: string): boolean {
  const lower = message.toLowerCase();
  const phrases = [
    'different dress',
    'another dress',
    'new dress',
    'other dress',
    'different outfit',
    'another outfit',
    'new outfit',
    'other look',
    'separate look',
    'something else',
    'not this dress',
    'not my studio',
    'unrelated',
    'general styling',
    'casual look',
    'evening look',
    'show me styling',
    'suggest a',
    'what about a',
    'lehenga for',
    'saree for',
    'gown for',
    'how to style a',
    'ideas for a',
    'alag dress',
    'dusri dress',
    'nayi dress',
    'کوئی اور',
    'نیا لباس',
    'الگ dress',
    'doosri dress',
  ];
  return phrases.some((p) => lower.includes(p));
}

/** Should IFA apply Design Studio background context to this message? */
export function shouldApplyStudioContext(
  message: string,
  ctx: IfaDesignContext | null | undefined
): boolean {
  if (!ctx?.fromDesignStudio && !ctx?.generatedDressType && !ctx?.fabricSummary) return false;
  if (userAsksNewFashionTopic(message)) return false;
  return userReferencesStudioDesign(message);
}
