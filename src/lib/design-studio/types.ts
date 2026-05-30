import type { SmartFabricPiece } from '@/contexts/DesignContext';

export type DesignAttributes = {
  dressType?: string;
  neckline?: string;
  sleeves?: string;
  bottom?: string;
  trouserType?: string;
  color?: string;
  embroidery?: string;
  fabricType?: string;
  fabricTexture?: string;
  fabricColor?: string;
  fabricPattern?: string;
  userPrompt?: string;
};

export type StudioGeneratedDesign = {
  imageUrl: string;
  refinedPrompt: string;
  rawPrompt: string;
  attributes: DesignAttributes;
  feasibilityResultId?: string;
  fabricBatchId?: string | null;
  referenceImageUrl?: string | null;
  savedAt: string;
};

export type PromptBuilderInput = {
  userPrompt: string;
  selectedDesignIds: string[];
  selectedNeckline: string;
  smartFabricPieces: SmartFabricPiece[];
  measCardExtractedText?: string | null;
  fabricGeminiSummary?: string | null;
  hasReferenceImage: boolean;
  feasibilityReason?: string;
};

export type MergedAttributes = DesignAttributes;
