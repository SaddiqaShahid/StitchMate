/**
 * Legacy predefined designs for Design Studio (multi-select).
 * Prefer `getAllDesignTemplates()` from `@/lib/designTemplateLoader` for
 * dynamic folder-based templates. This list is kept for backward-compatible IDs.
 *
 * labelKey: i18n when present; labelEn always for display fallback.
 * description: sent to Gemini as plain text so no image upload is needed.
 */
export type BuiltinDesign = {
  id: string;
  labelEn: string;
  labelKey?: string;
  image: string;
  minLength: number;
  description: string;
};

export const BUILTIN_DESIGNS: BuiltinDesign[] = [
  {
    id: 'fusion',
    labelEn: 'Shirt & Plazo',
    labelKey: 'shirtPlazo',
    image: '/images/plzo.jpg',
    minLength: 5,
    description:
      'Shirt & Plazo: A two-piece outfit with a mid-thigh to knee-length kameez (shirt) paired with wide-leg palazzo trousers. Requires ~3–3.5 m for the shirt and ~1.5–2 m for the palazzo, totalling ~5 m of 44-inch fabric.',
  },
  {
    id: 'bridal',
    labelEn: 'Bridal Frock',
    labelKey: 'frock',
    image: '/images/frock.PNG',
    minLength: 3,
    description:
      'Bridal Frock: A floor-length A-line or ball-gown with a fitted bodice and heavily embellished flared skirt. Bodice needs ~3 m; full skirt layers need 4–6 m. Total: 6–9 m.',
  },
  {
    id: 'casual',
    labelEn: 'Simple Kurta',
    labelKey: 'simpleKurta',
    image: '/images/K.png',
    minLength: 2.5,
    description:
      'Simple Kurta: A straight or slightly A-line knee-length tunic with round or V-neck and full sleeves. Minimal embellishment. Requires ~2.5 m of 44-inch fabric.',
  },
  {
    id: 'anarkali',
    labelEn: 'Anarkali',
    labelKey: 'anarkali',
    image: '/images/angrapkha.jpg',
    minLength: 4.5,
    description:
      'Anarkali: A long floor-length flared kurta with a fitted bodice and dramatic flared skirt from the waist. Worn with churidar. Needs ~4–5 m for the anarkali + 2–2.5 m for the bottom. Total: ~6–7 m.',
  },
  {
    id: 'lehenga',
    labelEn: 'Lehenga',
    labelKey: 'lehenga',
    image: '/images/lengha.PNG',
    minLength: 6,
    description:
      'Lehenga: Three-piece — short blouse/choli (0.5–1 m), heavily gathered long skirt (4–5 m), dupatta (2–2.5 m). Very high fabric consumption due to gathering. Total: 6–8 m.',
  },
  {
    id: 'salwar',
    labelEn: 'Salwar Kameez',
    labelKey: 'salwarKameez',
    image: '/images/shalwarkamez.jpg',
    minLength: 4,
    description:
      'Salwar Kameez: Classic three-piece — long straight or A-line shirt (2.5–3 m), straight or tapered salwar (2–2.5 m), dupatta (2–2.5 m). Total: ~4–5 m.',
  },
  {
    id: 'gents-kurta',
    labelEn: 'Gents Kurta',
    image: '/images/K.png',
    minLength: 3,
    description:
      "Gents Kurta: A men's knee-length straight-cut shirt with small stand collar, button placket, and full sleeves. Worn with shalwar or trouser. Requires ~3 m.",
  },
  {
    id: 'gents-suit',
    labelEn: 'Gents Suit 2-pc',
    image: '/images/plzo.jpg',
    minLength: 5,
    description:
      "Gents Suit (2-piece): Men's formal long kurta/shirt + matching straight trouser or shalwar, both cut from the same fabric. Requires ~5 m total.",
  },
  {
    id: 'maxi',
    labelEn: 'Maxi / Gown',
    image: '/images/frock.PNG',
    minLength: 5,
    description:
      'Maxi / Gown: A Western-influenced floor-length dress with a fitted or empire bodice and gently flared skirt. Can have full sleeves or be sleeveless. Requires 4–5 m.',
  },
  {
    id: 'peplum',
    labelEn: 'Peplum Top',
    image: '/images/frock.PNG',
    minLength: 3,
    description:
      'Peplum Top: A short fitted top with a flared ruffle at the waist. Paired with cigarette pants or skirt. Requires ~2.5–3 m for top + bottom wear.',
  },
  {
    id: 'sharara',
    labelEn: 'Sharara',
    image: '/images/lengha.PNG',
    minLength: 5,
    description:
      'Sharara: Three-piece — short knee-length shirt (1.5–2 m), very wide flared split-leg sharara trousers (3–3.5 m), dupatta (2 m). Total: ~5–6 m.',
  },
  {
    id: 'gharara',
    labelEn: 'Gharara',
    image: '/images/lengha.PNG',
    minLength: 5,
    description:
      'Gharara: Similar to sharara but the dramatic flare begins at the knee. Worn with a knee-length shirt (2 m) + gharara (3–3.5 m) + dupatta (2 m). Total: ~5–6 m.',
  },
  {
    id: 'palazzo',
    labelEn: 'Palazzo Set',
    image: '/images/plzo.jpg',
    minLength: 4,
    description:
      'Palazzo Set: Wide-leg palazzo trousers (2–2.5 m) + short or mid-length top (1.5–2 m). Lighter and more casual than sharara. Total: ~4 m.',
  },
  {
    id: 'straight-pants',
    labelEn: 'Straight Trouser',
    image: '/images/plzo.jpg',
    minLength: 2,
    description:
      'Straight Trouser: Simple straight-cut full-length trousers with flat front or elasticated waist. Usually paired with a kurta. Requires ~2 m.',
  },
  {
    id: 'churidar',
    labelEn: 'Churidar Pajama',
    image: '/images/shalwarkamez.jpg',
    minLength: 2.5,
    description:
      'Churidar Pajama: Slim-fit tapered trousers that gather at the ankle in soft folds. Worn under anarkali or kurta. Requires ~2.5 m.',
  },
  {
    id: 'koti',
    labelEn: 'Koti / Waistcoat',
    image: '/images/K.png',
    minLength: 2,
    description:
      'Koti / Waistcoat: A sleeveless open-front jacket worn over a kurta or shirt. Overlay garment, not standalone. Requires ~1.5–2 m.',
  },
  {
    id: 'long-open',
    labelEn: 'Open Gown Front',
    image: '/images/frock.PNG',
    minLength: 4,
    description:
      'Open-Front Gown: A floor-length open-front overlay coat worn over an inner outfit. Full sleeves, no buttons. Abaya-style. Requires ~4 m.',
  },
  {
    id: 'kids-frock',
    labelEn: 'Kids Frock',
    image: '/images/frock.PNG',
    minLength: 2,
    description:
      'Kids Frock: A short A-line or gathered dress for a child aged 3–10. Much smaller than adult garments. Requires ~1.5–2 m depending on child size.',
  },
  {
    id: 'dupatta-heavy',
    labelEn: 'Heavy Dupatta Set',
    image: '/images/angrapkha.jpg',
    minLength: 2,
    description:
      'Heavy Dupatta Set: The dupatta is the focal piece (heavily embroidered/zari-work). Paired with a simple shirt (1.5 m) and trouser (1.5 m). Dupatta: 2.5 m. Total: ~5 m but shirt/trouser are intentionally simple.',
  },
  {
    id: 'sari-blouse',
    labelEn: 'Sari Blouse',
    image: '/images/K.png',
    minLength: 1,
    description:
      'Sari Blouse: A short fitted blouse (choli) with a deep back, short sleeves, hook-and-eye closure. Worn under a sari. Requires only 0.75–1 m.',
  },
  {
    id: 'prince-suit',
    labelEn: 'Prince Suit',
    image: '/images/shalwarkamez.jpg',
    minLength: 4,
    description:
      "Prince Suit: A men's formal Sherwani-inspired structured coat with mandarin collar, straight silhouette, reaching mid-thigh or knee. Often paired with churidar. Coat: 3.5–4.5 m + 2 m for bottom.",
  },
  {
    id: 'pathani',
    labelEn: 'Pathani Set',
    image: '/images/shalwarkamez.jpg',
    minLength: 4,
    description:
      "Pathani Set: Traditional Afghan/Pathan-inspired men's outfit — loose long kameez + loose shalwar in the same fabric, with simple collar and front button placket. Total: ~4 m.",
  },
];
