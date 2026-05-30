import type { AssistantLang } from '@/lib/ifaChatStorage';
import type { IfaDesignContext } from '@/lib/ifaDesignContext';
import {
  shouldApplyStudioContext,
  userAsksNewFashionTopic,
  userReferencesStudioDesign,
} from '@/lib/ifaDesignContext';

interface MockResponse {
  content: string;
  isPositive: boolean;
}

export interface GenerateMockOpts {
  lang: AssistantLang;
  hasImage?: boolean;
  designContext?: IfaDesignContext | null;
}

function pick(lang: AssistantLang, en: string, ur: string, positive = true): MockResponse {
  return { content: lang === 'ur' ? ur : en, isPositive: positive };
}

function ctxRef(ctx: IfaDesignContext | null | undefined, lang: AssistantLang): string {
  if (!ctx?.fromDesignStudio && !ctx?.generatedDressType) return '';
  const dress = ctx.generatedDressType || ctx.selectedDesignNames || (lang === 'ur' ? 'موجودہ ڈیزائن' : 'your current design');
  return dress;
}

export const generateMockResponse = async (
  userMessage: string,
  opts: GenerateMockOpts
): Promise<MockResponse> => {
  await new Promise((resolve) => setTimeout(resolve, 700 + Math.random() * 500));

  const { lang, hasImage, designContext: ctx } = opts;
  const lower = userMessage.toLowerCase();
  const dress = ctxRef(ctx, lang);

  if (hasImage) {
    const lead =
      lang === 'ur'
        ? '• تصویر موصول ہوئی — شکریہ!\n• تفصیل سے دیکھ کر جواب دے رہی ہوں\n'
        : '• Image received — thank you!\n• Reviewing it for tailored advice\n';
    if (lower.includes('fabric') || lower.includes('کپڑ') || lower.includes('fabric')) {
      return pick(
        lang,
        `${lead}• Check weave, drape, and colour under natural light\n• Match weight to your design silhouette\n• Share occasion for a sharper pick`,
        `${lead}• بناوٹ، گراوٹی اور رنگ natural light میں دیکھیں\n• Silhouette کے لیے fabric weight ملائیں\n• occasion بتائیں تو بہتر مشورہ`,
        true
      );
    }
  }

  // ── Design Studio context: only when user explicitly refers to their studio piece ──
  if (
    ctx &&
    shouldApplyStudioContext(userMessage, ctx) &&
    (lower.includes('neckline') ||
      lower.includes('neck') ||
      lower.includes('گلہ') ||
      lower.includes('کالر'))
  ) {
    const nl = ctx.neckline || (lang === 'ur' ? 'منتخب گلہ' : 'your selected neckline');
    return pick(
      lang,
      `For **${dress}** with **${nl}**:\n• Flatters oval & heart face shapes\n• Works well with your uploaded fabric\n• Keep embroidery light near the collarbone`,
      `**${dress}** کے **${nl}** کے لیے:\n• oval اور heart face shapes پر اچھا لگتا ہے\n• آپ کے fabric کے ساتھ match کرتا ہے\n• گلے کے قریب embroidery ہلکی رکھیں`,
      true
    );
  }

  if (
    ctx &&
    shouldApplyStudioContext(userMessage, ctx) &&
    (lower.includes('this design') ||
      lower.includes('current design') ||
      lower.includes('my design') ||
      lower.includes('یہ ڈیزائن') ||
      lower.includes('موجودہ'))
  ) {
    const fabric = ctx.fabricSummary?.slice(0, 80) || (lang === 'ur' ? 'آپ کا کپڑا' : 'your fabric');
    return pick(
      lang,
      `Your active studio design — **${dress}**:\n• Fabric: ${fabric}\n• ${ctx.feasibilityStatus ? ctx.feasibilityStatus.split('—')[0].trim() : 'Ready for refinement'}\n• Ask about fit, neckline, or accessories anytime`,
      `آپ کا فعال studio design — **${dress}**:\n• Fabric: ${fabric}\n• ${ctx.feasibilityStatus ? 'feasibility چیک ہو چکی' : 'بہتر بنانے کے لیے تیار'}\n• fit، neckline یا accessories پوچھیں`,
      true
    );
  }

  if (
    ctx?.fabricSummary &&
    userReferencesStudioDesign(userMessage) &&
    (lower.includes('fabric') ||
      lower.includes('silk') ||
      lower.includes('cotton') ||
      lower.includes('کپڑ') ||
      lower.includes('فیبرک'))
  ) {
    return pick(
      lang,
      `About **your uploaded fabric**:\n• ${ctx.fabricSummary.slice(0, 100)}\n• ${ctx.feasibilityStatus || 'Good for structured & flowing cuts'}\n• Tell me the occasion to narrow styling`,
      `**آپ کے کپڑے** کے بارے میں:\n• ${ctx.fabricSummary.slice(0, 100)}\n• ${ctx.feasibilityStatus || 'structured اور flowing دونوں cuts کے لیے موزوں'}\n• occasion بتائیں styling واضح ہو`,
      true
    );
  }

  if (lower.includes('fabric') || lower.includes('silk') || lower.includes('cotton') || lower.includes('کپڑ')) {
    return pick(
      lang,
      `Fabric quick guide:\n• Summer → cotton lawn, chiffon\n• Winter → khaddar, velvet\n• Formal → organza, raw silk`,
      `Fabric گائیڈ:\n• گرمی → cotton lawn, chiffon\n• سردی → khaddar, velvet\n• formal → organza, raw silk`,
      true
    );
  }

  if (lower.includes('design') || lower.includes('style') || lower.includes('pattern') || lower.includes('ڈیزائن')) {
    return pick(
      lang,
      `Design pointers:\n• Trending: angrakha cuts, A-line kurtas\n• Match print scale to body frame\n• Share minimal / bridal vibe for specifics`,
      `Design tips:\n• Trend: angrakha cut، A-line kurta\n• print scale body frame کے مطابق\n• minimal یا bridal vibe بتائیں`,
      true
    );
  }

  if (lower.includes('wedding') || lower.includes('bridal') || lower.includes('shaadi') || lower.includes('شادی')) {
    return pick(
      lang,
      `Bridal styling:\n• Classic: maroon lehenga + zardozi\n• Soft: blush/peach + kundan\n• Balance jewellery with neckline depth`,
      `Bridal styling:\n• Classic: maroon lehenga + zardozi\n• Soft: blush/peach + kundan\n• jewellery neckline depth کے ساتھ balance`,
      true
    );
  }

  if (lower.includes('tailor') || lower.includes('stitch') || lower.includes('order') || lower.includes('سلائی')) {
    return pick(
      lang,
      `StitchMate flow:\n• Upload fabric → Design Studio\n• Feasibility check → generate dress\n• Post to marketplace → choose tailor`,
      `StitchMate flow:\n• Fabric upload → Design Studio\n• Feasibility → dress generate\n• Marketplace → tailor select`,
      true
    );
  }

  if (
    lower.includes('accessori') ||
    lower.includes('button') ||
    lower.includes('lace') ||
    lower.includes('embroid') ||
    lower.includes('لوازم')
  ) {
    const acc = ctx?.accessoryLabels;
    return pick(
      lang,
      acc
        ? `Your accessories (${acc}):\n• Keep focal point at neckline or sleeves\n• Match metal tone to fabric warmth\n• Less is more for daily wear`
        : `Accessory tips:\n• Gota/zari for formal edges\n• Pearl buttons for soft fabrics\n• Tell me your base outfit to pair`,
      acc
        ? `آپ کے accessories (${acc}):\n• focal point neckline یا sleeves پر\n• metal tone fabric warmth سے match\n• daily wear میں less is more`
        : `Accessory tips:\n• formal edges: gota/zari\n• soft fabric: pearl buttons\n• base outfit بتائیں pairing کے لیے`,
      true
    );
  }

  if (lower.includes('try on') || lower.includes('try-on') || lower.includes('ٹرائی')) {
    return pick(
      lang,
      `Virtual try-on tips:\n• Use a full-body, well-lit photo\n• Generate dress in Design Studio first\n• Save result to your profile`,
      `Virtual try-on:\n• full-body، اچھی light والی photo\n• پہلے Design Studio میں dress generate\n• result profile میں save کریں`,
      true
    );
  }

  if (lower.includes('hi') || lower.includes('hello') || lower.includes('hey') || lower.includes('سلام') || lower.includes('السلام')) {
    const studioNote =
      ctx?.fromDesignStudio && !userAsksNewFashionTopic(userMessage)
        ? lang === 'ur'
          ? '\n• studio dress یا کوئی بھی fashion سوال — دونوں پوچھ سکتے ہیں'
          : '\n• Ask about your studio dress OR any new styling idea'
        : '';
    return pick(
      lang,
      `Hello! I'm **IFA**, your fashion assistant.${studioNote}\n• Ask about fit, fabric, or styling\n• Short, clear answers — always here to help`,
      `سلام! میں **IFA** ہوں — آپ کی fashion assistant.${studioNote}\n• fit، fabric یا styling پوچھیں\n• مختصر اور واضح جوابات`,
      true
    );
  }

  if (lower.includes('thank') || lower.includes('thanks') || lower.includes('شکری')) {
    return pick(
      lang,
      `You're welcome!\n• Ask anytime about fabric or design\n• I'm here for your StitchMate journey`,
      `خوش آمدید!\n• fabric یا design کبھی بھی پوچھیں\n• StitchMate journey میں مدد کے لیے حاضر`,
      true
    );
  }

  const studioHint =
    ctx?.fromDesignStudio && shouldApplyStudioContext(userMessage, ctx)
      ? lang === 'ur'
        ? '• آپ کا studio design دستیاب ہے — جب چاہیں اس کے بارے میں پوچھیں\n'
        : '• Your studio design is available — ask about it whenever you want\n'
      : '';

  return pick(
    lang,
    `${studioHint}• Design Studio & fabric guidance\n• Virtual try-on & order tips\n• What would you like help with?`,
    `${studioHint}• Design Studio اور fabric guidance\n• Virtual try-on اور order tips\n• کس چیز میں مدد چاہیے؟`,
    false
  );
};
