import { BUILTIN_DESIGNS, type BuiltinDesign } from '@/constants/builtinDesigns';

export type DesignTemplateCategory = 'dresses' | 'sleeves' | 'bottoms' | 'necklines';

export type DesignTemplate = {
  id: string;
  category: DesignTemplateCategory;
  labelEn: string;
  labelKey?: string;
  image: string;
  minLength: number;
  description: string;
  fileName: string;
};

const modules = {
  ...import.meta.glob('../assets/designs/dresses/*.{png,jpg,jpeg,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  ...import.meta.glob('../assets/designs/sleeves/*.{png,jpg,jpeg,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  ...import.meta.glob('../assets/designs/bottoms/*.{png,jpg,jpeg,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
  ...import.meta.glob('../assets/designs/necklines/*.{png,jpg,jpeg,webp}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
} as Record<string, string>;

function slugFromPath(path: string): string {
  const file = path.split('/').pop() ?? path;
  return file.replace(/\.[^.]+$/, '');
}

function humanizeSlug(slug: string): string {
  return slug
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function categoryFromPath(path: string): DesignTemplateCategory | null {
  if (path.includes('/dresses/')) return 'dresses';
  if (path.includes('/sleeves/')) return 'sleeves';
  if (path.includes('/bottoms/')) return 'bottoms';
  if (path.includes('/necklines/')) return 'necklines';
  return null;
}

function defaultMinLength(category: DesignTemplateCategory): number {
  if (category === 'dresses') return 4;
  if (category === 'sleeves') return 1;
  if (category === 'bottoms') return 2;
  return 0.5;
}

function buildDescription(label: string, category: DesignTemplateCategory): string {
  const kind =
    category === 'dresses'
      ? 'dress silhouette'
      : category === 'sleeves'
        ? 'sleeve style'
        : category === 'bottoms'
          ? 'bottom / trouser style'
          : 'neckline style';
  return `${label}: Built-in ${kind} template for StitchMate design studio.`;
}

/** Dress assets that are accessories or standalone pieces, not full dress silhouettes */
const EXCLUDED_DRESS_SLUGS = new Set([
  'anarkali-frock',
  'bridal-frock',
  'lehenga',
  'long-a-line-shirt',
  'maxi',
  'salwar-kameez',
  'shirt-trouser',
  'simple-kurta',
  'koti',
  'heavy-dupata-look',
  'plain-maxi-with-koti',
  'shirt-plazo',
  'shirt',
]);

function isExcludedDressAsset(slug: string): boolean {
  return EXCLUDED_DRESS_SLUGS.has(slug);
}

function loadFromAssetFolders(): DesignTemplate[] {
  const templates: DesignTemplate[] = [];

  for (const [path, imageUrl] of Object.entries(modules)) {
    const category = categoryFromPath(path);
    if (!category) continue;
    const slug = slugFromPath(path);
    if (category === 'dresses' && isExcludedDressAsset(slug)) continue;
    const labelEn = humanizeSlug(slug);
    templates.push({
      id: `${category}-${slug}`,
      category,
      labelEn,
      image: imageUrl,
      minLength: defaultMinLength(category),
      description: buildDescription(labelEn, category),
      fileName: path.split('/').pop() ?? slug,
    });
  }

  return templates.sort((a, b) => a.labelEn.localeCompare(b.labelEn));
}

/** Legacy flat list mapped into dress category when asset folders are empty */
function legacyAsDressTemplates(): DesignTemplate[] {
  return BUILTIN_DESIGNS.map((d) => ({
    id: d.id,
    category: 'dresses' as const,
    labelEn: d.labelEn,
    labelKey: d.labelKey,
    image: d.image,
    minLength: d.minLength,
    description: d.description,
    fileName: d.image.split('/').pop() ?? d.id,
  }));
}

let cached: DesignTemplate[] | null = null;

export function getAllDesignTemplates(): DesignTemplate[] {
  if (cached) return cached;
  const fromFolders = loadFromAssetFolders();
  cached = fromFolders.length > 0 ? fromFolders : legacyAsDressTemplates();
  return cached;
}

export function getTemplatesByCategory(category: DesignTemplateCategory): DesignTemplate[] {
  return getAllDesignTemplates().filter((t) => t.category === category);
}

export function getDesignTemplateById(id: string): DesignTemplate | undefined {
  return getAllDesignTemplates().find((t) => t.id === id);
}

export function getDesignTemplatesByIds(ids: string[]): DesignTemplate[] {
  const set = new Set(ids);
  return getAllDesignTemplates().filter((t) => set.has(t.id));
}

/** Backward-compatible flat list for APIs still importing BUILTIN_DESIGNS shape */
export function getBuiltinDesignsCompat(): BuiltinDesign[] {
  return getAllDesignTemplates().map((t) => ({
    id: t.id,
    labelEn: t.labelEn,
    labelKey: t.labelKey,
    image: t.image,
    minLength: t.minLength,
    description: t.description,
  }));
}

export const DESIGN_TEMPLATE_CATEGORIES: {
  id: DesignTemplateCategory;
  label: string;
}[] = [
  { id: 'dresses', label: 'Dresses' },
  { id: 'sleeves', label: 'Sleeves' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'necklines', label: 'Necklines' },
];
