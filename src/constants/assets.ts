/**
 * Curated local image assets generated for Notion Mirror covers and gallery previews.
 */
export interface CoverPreset {
  id: string;
  label: string;
  category: 'editorial' | 'gradient' | 'solid';
  url: string;
  cssBackground?: string;
}

export const GENERATED_COVERS = {
  architecture: '/src/assets/images/cover_minimal_architecture_1798439124156.jpg',
  alpine: '/src/assets/images/cover_alpine_mist_1798439123952.jpg',
  botanical: '/src/assets/images/cover_paper_botanical_1798439124157.jpg',
  studio: '/src/assets/images/cover_modern_studio_1798439128174.jpg',
} as const;

export const COVER_PRESETS: CoverPreset[] = [
  {
    id: 'architecture',
    label: 'Travertine Light',
    category: 'editorial',
    url: GENERATED_COVERS.architecture,
  },
  {
    id: 'alpine',
    label: 'Alpine Mist',
    category: 'editorial',
    url: GENERATED_COVERS.alpine,
  },
  {
    id: 'botanical',
    label: 'Archival Botanical',
    category: 'editorial',
    url: GENERATED_COVERS.botanical,
  },
  {
    id: 'studio',
    label: 'Architect Desk',
    category: 'editorial',
    url: GENERATED_COVERS.studio,
  },
  {
    id: 'solid-sand',
    label: 'Warm Linen',
    category: 'solid',
    url: 'css:linear-gradient(135deg, #ede9e3 0%, #dcd4c8 100%)',
    cssBackground: 'linear-gradient(135deg, #ede9e3 0%, #dcd4c8 100%)',
  },
  {
    id: 'solid-slate',
    label: 'Muted Slate',
    category: 'solid',
    url: 'css:linear-gradient(135deg, #cbd5e1 0%, #94a3b8 100%)',
    cssBackground: 'linear-gradient(135deg, #cbd5e1 0%, #94a3b8 100%)',
  },
  {
    id: 'solid-sage',
    label: 'Soft Sage',
    category: 'solid',
    url: 'css:linear-gradient(135deg, #d8e2dc 0%, #b7c9bd 100%)',
    cssBackground: 'linear-gradient(135deg, #d8e2dc 0%, #b7c9bd 100%)',
  },
  {
    id: 'solid-charcoal',
    label: 'Graphite Paper',
    category: 'solid',
    url: 'css:linear-gradient(135deg, #333533 0%, #1f2120 100%)',
    cssBackground: 'linear-gradient(135deg, #333533 0%, #1f2120 100%)',
  },
];

export const EMOJI_GROUPS: Array<{ label: string; emojis: string[] }> = [
  {
    label: 'Documents',
    emojis: ['📄', '📝', '📘', '📗', '📙', '📚', '🗂️', '📋', '📌', '📎', '🔖', '🗒️'],
  },
  {
    label: 'Work & Strategy',
    emojis: ['🎯', '🧭', '📊', '📈', '🗺️', '⚙️', '🧱', '🧩', '🔬', '🧪', '🏗️', '📅'],
  },
  {
    label: 'Creative & Calm',
    emojis: ['🌿', '☕', '🕯️', '🪨', '🌊', '🏔️', '☀️', '🌙', '✉️', '💬', '🎧', '🎨'],
  },
  {
    label: 'Symbols',
    emojis: ['✓', '★', '◆', '●', '▲', '⚡', '🔒', '🔑', '🏠', '🌍', '🤝', '🚀'],
  },
];

export const SELECT_COLOR_MAP: Record<string, { bg: string; text: string; darkBg: string; darkText: string }> = {
  gray: { bg: '#efefed', text: '#4a4946', darkBg: '#373737', darkText: '#d4d4d2' },
  brown: { bg: '#eee0da', text: '#5c3c2e', darkBg: '#44322a', darkText: '#e0b9a6' },
  orange: { bg: '#fadec9', text: '#7a4218', darkBg: '#4d321c', darkText: '#f0b685' },
  yellow: { bg: '#f9f0cf', text: '#6e5612', darkBg: '#4a3d18', darkText: '#e8d084' },
  green: { bg: '#dbeddb', text: '#23593a', darkBg: '#233d2e', darkText: '#8fd1a8' },
  blue: { bg: '#d3e5ef', text: '#1d4f6b', darkBg: '#203847', darkText: '#8ec4e2' },
  purple: { bg: '#e8deee', text: '#4c3263', darkBg: '#362845', darkText: '#c5a6e0' },
  pink: { bg: '#f5e0e9', text: '#6d2a49', darkBg: '#462635', darkText: '#e6a3c0' },
  red: { bg: '#ffe2dd', text: '#7b2820', darkBg: '#4a2521', darkText: '#f19c94' },
};

export function isValidSafeUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/') || url.startsWith('css:')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
