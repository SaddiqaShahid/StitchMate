import type { DesignAttributes } from './types';
import { getDesignTemplatesByIds } from '@/lib/designTemplateLoader';

const DRESS_PATTERNS: Array<[RegExp, string]> = [
  [/\bshalwar\s*kameez\b/i, 'Shalwar Kameez'],
  [/\bfrock\b/i, 'Frock'],
  [/\bkurti\b/i, 'Kurti'],
  [/\bkurta\b/i, 'Kurta'],
  [/\bangrakha\b/i, 'Angrakha'],
  [/\bmaxi\b/i, 'Maxi'],
  [/\blehenga\b/i, 'Lehenga'],
  [/\banarkali\b/i, 'Anarkali'],
  [/\bplazo\b/i, 'Plazo'],
  [/\bshirt\b/i, 'Shirt'],
  [/\bgown\b/i, 'Gown'],
];

const NECKLINE_PATTERNS: Array<[RegExp, string]> = [
  [/\bboat\s*neck\b/i, 'Boat Neck'],
  [/\bv[\s-]?neck\b/i, 'V Neck'],
  [/\bround\s*neck\b/i, 'Round Neck'],
  [/\bcollar\s*neck\b/i, 'Collar Neck'],
  [/\bcollar\b/i, 'Collar Neck'],
];

const SLEEVE_PATTERNS: Array<[RegExp, string]> = [
  [/\bbell\s*sleeve/i, 'Bell Sleeve'],
  [/\bpuff\s*sleeve/i, 'Puff Sleeve'],
  [/\bfull\s*sleeve/i, 'Full Sleeve'],
  [/\bhalf\s*sleeve/i, 'Half Sleeve'],
  [/\bthree[\s-]?quarter/i, 'Three-Quarter Sleeve'],
];

const BOTTOM_PATTERNS: Array<[RegExp, string]> = [
  [/\bstraight\s*pant/i, 'Straight Pant'],
  [/\bcigarette\s*pant/i, 'Cigarette Pant'],
  [/\bplazo\b/i, 'Plazo'],
  [/\bshalwar\b/i, 'Shalwar'],
  [/\btrouser/i, 'Trouser'],
];

const COLOR_PATTERNS: Array<[RegExp, string]> = [
  [/\bmaroon\b/i, 'Maroon'],
  [/\bnavy\b/i, 'Navy'],
  [/\bbeige\b/i, 'Beige'],
  [/\bwhite\b/i, 'White'],
  [/\bblack\b/i, 'Black'],
  [/\bred\b/i, 'Red'],
  [/\bblue\b/i, 'Blue'],
  [/\bgreen\b/i, 'Green'],
  [/\bpink\b/i, 'Pink'],
  [/\bgold(en)?\b/i, 'Gold'],
];

const EMBROIDERY_PATTERNS: Array<[RegExp, string]> = [
  [/\bheavy\s+embroid/i, 'Heavy Embroidery'],
  [/\blight\s+embroid/i, 'Light Embroidery'],
  [/\bno\s+embroid/i, 'No Embroidery'],
  [/\bembroid/i, 'Embroidery'],
  [/\bzardozi\b/i, 'Zardozi Work'],
];

function matchFirst(text: string, patterns: Array<[RegExp, string]>): string | undefined {
  for (const [re, label] of patterns) {
    if (re.test(text)) return label;
  }
  return undefined;
}

function attributesFromBuiltinSelections(selectedDesignIds: string[]): DesignAttributes {
  const templates = getDesignTemplatesByIds(selectedDesignIds);
  const attrs: DesignAttributes = {};

  for (const t of templates) {
    if (t.category === 'dresses' && !attrs.dressType) attrs.dressType = t.labelEn;
    if (t.category === 'necklines' && !attrs.neckline) attrs.neckline = t.labelEn;
    if (t.category === 'sleeves' && !attrs.sleeves) attrs.sleeves = t.labelEn;
    if (t.category === 'bottoms' && !attrs.bottom) attrs.bottom = t.labelEn;
  }

  return attrs;
}

/** Rule-based NLP extraction from free-text user prompt. */
export function extractAttributesFromUserPrompt(userPrompt: string): DesignAttributes {
  const text = userPrompt.trim();
  if (!text) return { userPrompt: '' };

  return {
    userPrompt: text,
    dressType: matchFirst(text, DRESS_PATTERNS),
    neckline: matchFirst(text, NECKLINE_PATTERNS),
    sleeves: matchFirst(text, SLEEVE_PATTERNS),
    bottom: matchFirst(text, BOTTOM_PATTERNS),
    trouserType: matchFirst(text, BOTTOM_PATTERNS),
    color: matchFirst(text, COLOR_PATTERNS),
    embroidery: matchFirst(text, EMBROIDERY_PATTERNS),
  };
}

/**
 * Merge attributes: user prompt wins over built-in selections over defaults.
 */
export function mergeDesignAttributes(
  fromUser: DesignAttributes,
  fromBuiltin: DesignAttributes,
  explicitNeckline: string
): DesignAttributes {
  const merged: DesignAttributes = {
    ...fromBuiltin,
    ...Object.fromEntries(
      Object.entries(fromUser).filter(([, v]) => v != null && String(v).trim() !== '')
    ),
  };

  if (explicitNeckline.trim()) {
    merged.neckline = explicitNeckline.trim();
  }

  return merged;
}

export function buildAttributes(
  userPrompt: string,
  selectedDesignIds: string[],
  selectedNeckline: string
): DesignAttributes {
  const fromUser = extractAttributesFromUserPrompt(userPrompt);
  const fromBuiltin = attributesFromBuiltinSelections(selectedDesignIds);
  return mergeDesignAttributes(fromUser, fromBuiltin, selectedNeckline);
}
