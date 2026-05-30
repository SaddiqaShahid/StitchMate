/** StitchMate app routes for the guidance widget agent. */
export interface SiteGuideRoute {
  path: string;
  labelEn: string;
  labelUr: string;
  descriptionEn: string;
}

export const SITE_GUIDE_ROUTES: SiteGuideRoute[] = [
  {
    path: '/dashboard',
    labelEn: 'Dashboard Home',
    labelUr: 'ڈیش بورڈ',
    descriptionEn: 'Overview of your StitchMate workspace',
  },
  {
    path: '/dashboard/fabric-upload',
    labelEn: 'Fabric Upload',
    labelUr: 'Fabric Upload',
    descriptionEn: 'Upload fabric photos, measurements & start a design project',
  },
  {
    path: '/dashboard/studio',
    labelEn: 'Design Studio',
    labelUr: 'Design Studio',
    descriptionEn: 'AI dress design — pick templates, neckline, generate your outfit',
  },
  {
    path: '/dashboard/feasibility-result',
    labelEn: 'Feasibility Result',
    labelUr: 'Feasibility Result',
    descriptionEn: 'See if your fabric is enough for the chosen design',
  },
  {
    path: '/dashboard/tryon',
    labelEn: 'Virtual Try-On',
    labelUr: 'Virtual Try-On',
    descriptionEn: 'Try your generated dress on your photo',
  },
  {
    path: '/dashboard/tryon-gallery',
    labelEn: 'Try-On Gallery',
    labelUr: 'Try-On Gallery',
    descriptionEn: 'Saved virtual try-on results',
  },
  {
    path: '/dashboard/marketplace',
    labelEn: 'Accessories Marketplace',
    labelUr: 'Accessories',
    descriptionEn: 'Browse lace, buttons, embroidery & add to your dress',
  },
  {
    path: '/dashboard/chatbot',
    labelEn: 'IFA — AI Fashion Assistant',
    labelUr: 'IFA — AI Fashion Assistant',
    descriptionEn: 'Full AI styling, fabric advice, voice chat & styling visuals',
  },
  {
    path: '/dashboard/profile',
    labelEn: 'My Profile',
    labelUr: 'My Profile',
    descriptionEn: 'Profile, saved designs & try-ons',
  },
  {
    path: '/dashboard/orders',
    labelEn: 'My Orders',
    labelUr: 'My Orders',
    descriptionEn: 'Track your stitching orders',
  },
  {
    path: '/dashboard/bidding',
    labelEn: 'Tailor Marketplace',
    labelUr: 'Tailor Marketplace',
    descriptionEn: 'Post your design & receive bids from tailors',
  },
  {
    path: '/dashboard/order-workspace',
    labelEn: 'Order Workspace',
    labelUr: 'Order Workspace',
    descriptionEn: 'Active order progress with your tailor',
  },
  {
    path: '/dashboard?demo=1',
    labelEn: 'Watch Demo',
    labelUr: 'Demo Video',
    descriptionEn: 'Dashboard demo video — opens the Watch Demo player on your home dashboard',
  },
];

export function formatSiteMapForPrompt(): string {
  return SITE_GUIDE_ROUTES.map(
    (r) => `- ${r.labelEn} → ${r.path}: ${r.descriptionEn}`
  ).join('\n');
}

export function getQuickGuidePrompts(lang: 'en' | 'ur'): string[] {
  return lang === 'ur'
    ? [
        'App kaise shuru karun?',
        'Fabric upload kahan hai?',
        'Design Studio kya hai?',
        'Virtual try-on',
        'Full AI assistant (IFA)',
        'Demo video dekho',
      ]
    : [
        'How do I get started?',
        'Where to upload fabric?',
        'What is Design Studio?',
        'Virtual try-on help',
        'Open full AI assistant',
        'Watch demo video',
      ];
}
