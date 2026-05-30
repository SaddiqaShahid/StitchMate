import type { PromptBuilderInput } from './types';
import type { DesignAttributes } from './types';
import { buildAttributes } from './nlpAttributeExtractor';

const REFERENCE_STRUCTURE_RULE =
  'Use the reference image ONLY for garment silhouette, stitching pattern, dress construction, sleeve shape, and cut style. ' +
  'Do NOT copy fabric material, fabric texture, fabric color, embroidery, prints, lace, beads, or any decorative surface details from the reference image. ' +
  'All fabric appearance must come exclusively from the uploaded fabric image(s).';

function fabricAnalysisBlock(input: PromptBuilderInput): string {
  const pieces = input.smartFabricPieces;
  const lines: string[] = [];

  if (input.measCardExtractedText?.trim()) {
    lines.push(`Measurement card: ${input.measCardExtractedText.trim()}`);
  }

  if (input.fabricGeminiSummary?.trim()) {
    lines.push(`Fabric analysis: ${input.fabricGeminiSummary.trim()}`);
  }

  for (const p of pieces.slice(0, 3)) {
    const label = p.label || p.geminiSuggestedLabel || 'Fabric';
    const m = p.measurements;
    const dims =
      m?.length || m?.width
        ? `${[m.length, m.width].filter(Boolean).join(' × ')} ${m.unit || 'meters'}`
        : '';
    const mapping = p.geminiMapping as Record<string, unknown> | null | undefined;
    const type = mapping?.fabric_type ?? mapping?.type ?? mapping?.material;
    const texture = mapping?.texture;
    const color = mapping?.color ?? mapping?.dominant_color;
    const pattern = mapping?.pattern;

    lines.push(
      [
        `Fabric piece: ${label}${dims ? ` (${dims})` : ''}`,
        type ? `Type: ${type}` : null,
        texture ? `Texture: ${texture}` : null,
        color ? `Color: ${color}` : null,
        pattern ? `Pattern: ${pattern}` : null,
        p.notes ? `Notes: ${p.notes}` : null,
      ]
        .filter(Boolean)
        .join('. ')
    );
  }

  if (!lines.length) {
    return 'Use realistic Pakistani formal-wear fabric with natural drape and tailoring detail.';
  }

  return (
    lines.join('\n') +
    '\nRender the uploaded fabric with accurate color, weave, texture, pattern, and draping behavior.'
  );
}

function garmentDescriptionFromAttributes(attrs: DesignAttributes): string {
  const parts: string[] = [];

  if (attrs.dressType) {
    parts.push(`Create an elegant Pakistani ${attrs.dressType.toLowerCase()}`);
  } else {
    parts.push('Create an elegant Pakistani formal garment');
  }

  const details: string[] = [];
  if (attrs.neckline) details.push(`a ${attrs.neckline.toLowerCase()} neckline`);
  if (attrs.sleeves) details.push(`${attrs.sleeves.toLowerCase()} sleeves`);
  if (attrs.bottom) details.push(`paired with ${attrs.bottom.toLowerCase()}`);
  if (attrs.color) details.push(`in ${attrs.color.toLowerCase()} tones from the uploaded fabric`);

  if (details.length) {
    parts.push(`featuring ${details.join(', ')}`);
  }

  if (attrs.embroidery) {
    parts.push(`with ${attrs.embroidery.toLowerCase()} only if compatible with the uploaded fabric`);
  }

  return parts.join(' ') + '.';
}

/**
 * Assembles the raw prompt before refinement.
 */
export function buildRawDesignPrompt(input: PromptBuilderInput): {
  rawPrompt: string;
  attributes: DesignAttributes;
} {
  const attributes = buildAttributes(
    input.userPrompt,
    input.selectedDesignIds,
    input.selectedNeckline
  );

  const sections: string[] = [
    'TASK: Generate a professional dress design visualization for a Pakistani tailoring studio.',
    '',
    'GARMENT:',
    garmentDescriptionFromAttributes(attributes),
    '',
    'FABRIC (must control all material appearance):',
    fabricAnalysisBlock(input),
  ];

  if (input.hasReferenceImage) {
    sections.push('', 'REFERENCE IMAGE RULES:', REFERENCE_STRUCTURE_RULE);
  }

  if (input.userPrompt.trim()) {
    sections.push('', 'CUSTOMER INSTRUCTIONS (highest priority):', input.userPrompt.trim());
  }

  if (input.feasibilityReason?.trim()) {
    sections.push('', 'FABRIC FEASIBILITY NOTE:', input.feasibilityReason.trim());
  }

  sections.push(
    '',
    'OUTPUT REQUIREMENTS:',
    '- Dress/garment only — professional fashion catalog visualization.',
    '- Flat-lay or ghost mannequin garment display.',
    '- NO human model, NO face, NO body, NO virtual try-on.',
    '- Studio lighting, high-quality textile rendering, realistic stitching.',
    '- No text or watermarks.'
  );

  return {
    rawPrompt: sections.join('\n'),
    attributes,
  };
}
