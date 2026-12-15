/** Add verified public destinations here when the store listings are ready. */
export const site = {
  name: 'SetCraft',
  appStoreUrl: 'https://apps.apple.com/app/setcraft-ai-workout-planner/id6831456886',
  googlePlayUrl: '',
  privacyUrl: '/privacy.html',
  termsUrl: '/terms.html',
  supportEmail: 'support@setcraft.fit',
  instagramUrl: 'https://www.instagram.com/setcraft.fit/',
} as const;

export const navigation = [
  { label: 'Mochi', href: '#mochi' },
  { label: 'Features', href: '#features' },
  { label: 'Languages', href: '#languages' },
  { label: 'Membership', href: '#membership' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Become a creator', href: '/creator' },
] as const;
