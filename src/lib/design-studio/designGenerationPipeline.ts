import type { FabricImageInput } from '@/lib/studioApi';
import { imageRefToDataUrl, runStudioDesignGeneration } from '@/lib/studioApi';
import type { SmartFabricPiece } from '@/contexts/DesignContext';
import { buildRawDesignPrompt } from './promptBuilder';
import { refineDesignPrompt } from './promptRefiner';
import type { PromptBuilderInput, StudioGeneratedDesign } from './types';

export type GenerateStudioDesignParams = {
  userPrompt: string;
  selectedDesignIds: string[];
  selectedNeckline: string;
  smartFabricPieces: SmartFabricPiece[];
  measCardExtractedText?: string | null;
  fabricGeminiSummary?: string | null;
  referenceImageDataUrl?: string | null;
  feasibilityReason?: string;
  feasibilityResultId?: string;
  fabricBatchId?: string | null;
};

export type GenerateStudioDesignResult = {
  design: StudioGeneratedDesign;
  imageDataUrl: string;
};

async function fabricImagesFromPieces(pieces: SmartFabricPiece[]): Promise<FabricImageInput[]> {
  return Promise.all(
    pieces.slice(0, 3).map(async (p) => {
      const dataUrl = await imageRefToDataUrl(p.imageUrl);
      const sepIdx = dataUrl.indexOf(',');
      const mimeType =
        dataUrl.slice(0, sepIdx).match(/^data:([^;]+)/)?.[1]?.trim() ?? 'image/jpeg';
      const base64 = dataUrl.slice(sepIdx + 1);
      const m = p.measurements;
      const measurements =
        m?.length || m?.width
          ? `${[m.length, m.width].filter(Boolean).join(' × ')} ${m.unit || 'meters'}`
          : '';
      return {
        base64,
        mimeType,
        label: p.label ?? p.geminiSuggestedLabel ?? null,
        measurements,
      };
    })
  );
}

/**
 * Full pipeline: Prompt Builder → Prompt Refiner → Nano Banana (dress only).
 */
export async function generateStudioDesign(
  params: GenerateStudioDesignParams
): Promise<GenerateStudioDesignResult> {
  const builderInput: PromptBuilderInput = {
    userPrompt: params.userPrompt,
    selectedDesignIds: params.selectedDesignIds,
    selectedNeckline: params.selectedNeckline,
    smartFabricPieces: params.smartFabricPieces,
    measCardExtractedText: params.measCardExtractedText,
    fabricGeminiSummary: params.fabricGeminiSummary,
    hasReferenceImage: Boolean(params.referenceImageDataUrl),
    feasibilityReason: params.feasibilityReason,
  };

  const { rawPrompt, attributes } = buildRawDesignPrompt(builderInput);
  const refinedPrompt = await refineDesignPrompt(rawPrompt);

  const fabricImages = await fabricImagesFromPieces(params.smartFabricPieces);

  const result = await runStudioDesignGeneration({
    refinedPrompt,
    fabricImages,
    referenceImageDataUrl: params.referenceImageDataUrl,
  });

  const design: StudioGeneratedDesign = {
    imageUrl: result.imageDataUrl,
    refinedPrompt,
    rawPrompt,
    attributes,
    feasibilityResultId: params.feasibilityResultId,
    fabricBatchId: params.fabricBatchId ?? null,
    referenceImageUrl: params.referenceImageDataUrl ?? null,
    savedAt: new Date().toISOString(),
  };

  return { design, imageDataUrl: result.imageDataUrl };
}
