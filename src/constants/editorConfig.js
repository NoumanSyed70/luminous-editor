export const SHAPE_OPTIONS = [
  'square',
  'rectangle',
  'oval',
  'circle',
  'thought-sky',
  'cross',
  'triangle',
  'pentagon',
  'diamond',
  'heptagon',
  'star',
  'line',
  'heart',
  'arrow-up',
  'arrow-right',
  'arrow-down',
  'arrow-left',
  'parallelogram',
];

export const SHAPE_STROKE_SAMPLES = [1, 2, 4, 6];

export const SHAPE_FILL_SWATCHES = [
  '#000000', '#ffffff', '#ef4444', '#f97316',
  '#facc15', '#22c55e', '#06b6d4', '#3b82f6',
  '#6366f1', '#a855f7', '#ec4899', '#f43f5e',
];

export const TEXT_FONT_OPTIONS = [
  { family: 'Inter', label: 'Inter', group: 'Standard', isUrdu: false },
  { family: 'Montserrat', label: 'Montserrat', group: 'Standard', isUrdu: false },
  { family: 'Playfair Display', label: 'Playfair Display', group: 'Standard', isUrdu: false },
  { family: 'Bebas Neue', label: 'Bebas Neue', group: 'Standard', isUrdu: false },
  { family: 'Lobster', label: 'Lobster', group: 'Standard', isUrdu: false },
  { family: 'Poppins', label: 'Poppins', group: 'Standard', isUrdu: false },
  { family: 'Merriweather', label: 'Merriweather', group: 'Standard', isUrdu: false },
  { family: 'Oswald', label: 'Oswald', group: 'Standard', isUrdu: false },
  { family: 'Raleway', label: 'Raleway', group: 'Standard', isUrdu: false },
  { family: 'Nunito', label: 'Nunito', group: 'Standard', isUrdu: false },
  { family: 'Lato', label: 'Lato', group: 'Standard', isUrdu: false },
  { family: 'Roboto Slab', label: 'Roboto Slab', group: 'Standard', isUrdu: false },
  { family: 'Fira Sans', label: 'Fira Sans', group: 'Standard', isUrdu: false },
  { family: 'Anton', label: 'Anton', group: 'Standard', isUrdu: false },
  { family: 'DM Sans', label: 'DM Sans', group: 'Standard', isUrdu: false },
  { family: 'Cabin', label: 'Cabin', group: 'Standard', isUrdu: false },
  { family: 'Abril Fatface', label: 'Abril Fatface', group: 'Standard', isUrdu: false },
  { family: 'Source Sans 3', label: 'Source Sans 3', group: 'Standard', isUrdu: false },
  { family: 'Space Grotesk', label: 'Space Grotesk', group: 'Standard', isUrdu: false },
  { family: 'PT Serif', label: 'PT Serif', group: 'Standard', isUrdu: false },
  { family: 'Noto Naskh Arabic', label: 'Kasheeda (Fallback)', group: 'Urdu Fonts', isUrdu: true },
  { family: 'Noto Nastaliq Urdu', label: 'Noto Nastaliq Urdu', group: 'Urdu Fonts', isUrdu: true },
  { family: 'Gulzar', label: 'Gulzar', group: 'Urdu Fonts', isUrdu: true },
  { family: 'Amiri', label: 'Amiri', group: 'Urdu Fonts', isUrdu: true },
  { family: 'Aref Ruqaa', label: 'Aref Ruqaa', group: 'Urdu Fonts', isUrdu: true },
  { family: 'Baloo Bhaijaan 2', label: 'Baloo Bhaijaan 2', group: 'Urdu Fonts', isUrdu: true },
];

export const getFontMeta = (family) =>
  TEXT_FONT_OPTIONS.find((font) => font.family === family) || {
    family,
    label: family || 'Inter',
    group: 'Standard',
    isUrdu: false,
  };

export const TEXT_SIZE_OPTIONS = [8, 10, 12, 14, 16, 18, 20, 24, 32, 48, 60];

export const TEXT_COLOR_SWATCHES = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#000000', '#ffffff', '#ec4899', '#06b6d4'];

export const TEXT_BOX_PADDING = 8;

export const BLEND_MODE_OPTIONS = [
  'Normal',
  'Multiply',
  'Screen',
  'Overlay',
  'Darken',
  'Lighten',
  'Color Dodge',
  'Color Burn',
  'Hard Light',
  'Soft Light',
  'Difference',
];

const BLEND_MODE_MAP = {
  Normal: { css: 'normal', canvas: 'source-over' },
  Multiply: { css: 'multiply', canvas: 'multiply' },
  Screen: { css: 'screen', canvas: 'screen' },
  Overlay: { css: 'overlay', canvas: 'overlay' },
  Darken: { css: 'darken', canvas: 'darken' },
  Lighten: { css: 'lighten', canvas: 'lighten' },
  'Color Dodge': { css: 'color-dodge', canvas: 'color-dodge' },
  'Color Burn': { css: 'color-burn', canvas: 'color-burn' },
  'Hard Light': { css: 'hard-light', canvas: 'hard-light' },
  'Soft Light': { css: 'soft-light', canvas: 'soft-light' },
  Difference: { css: 'difference', canvas: 'difference' },
};

export const getBlendMode = (mode) => BLEND_MODE_MAP[mode] || BLEND_MODE_MAP.Normal;

export const SHAPE_ICON_PATHS = {
  square: 'M5 5h14v14H5z',
  rectangle: 'M4 7h16v10H4z',
  oval: 'M4 12c0-4 3.6-7 8-7s8 3 8 7-3.6 7-8 7-8-3-8-7z',
  circle: 'M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16z',
  'thought-sky': 'M6 13c0-3.6 3-6.6 6.7-6.6 1.7 0 3.1.5 4.2 1.6 1.1 1 1.8 2.4 1.8 4 1.8.4 3.3 2 3.3 4.1 0 2.5-2 4.5-4.6 4.5H10.6C8 20.6 6 18.5 6 16c0-1.1.3-2 .9-3z M8.8 20.8a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 1 0 0-3.2z M12.4 18.2a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 1 0 0-4.4z',
  cross: 'M11 5h2v5h5v2h-5v5h-2v-5H6v-2h5z',
  triangle: 'M12 5l8 14H4z',
  pentagon: 'M12 4l8 7-3 9H7l-3-9z',
  diamond: 'M12 4l8 8-8 8-8-8z',
  heptagon: 'M12 3l7 3 3.2 7-3.2 7-7 3-7-3-3.2-7L5 6z',
  star: 'M12 4l1.9 4 4.4.4-3.4 2.8 1.3 4.4-3.8-2.3-3.8 2.3 1.3-4.4-3.4-2.8 4.4-.4z',
  line: 'M4 20L20 4',
  heart: 'M12 20l-7-7c-1.5-1.5-1.5-3.8 0-5.3 1.5-1.5 3.9-1.5 5.4 0L12 11l1.6-1.6c1.5-1.5 3.9-1.5 5.4 0 1.5 1.5 1.5 3.8 0 5.3z',
  'arrow-up': 'M12 5v14M12 5l5 5M12 5l-5 5',
  'arrow-right': 'M19 12H5M19 12l-6 6M19 12l-6-6',
  'arrow-down': 'M12 19V5M12 19l5-6M12 19l-5-6',
  'arrow-left': 'M5 12h14M5 12l6-6M5 12l6 6',
  parallelogram: 'M8 5h11l-3.5 14H4.5z',
};

export const FILTER_PRESETS = [
  { id: 'none', label: 'Original', css: 'none' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.5) contrast(1.2)' },
  { id: 'vivid-warm', label: 'Vivid Warm', css: 'saturate(1.4) sepia(0.2) hue-rotate(-10deg)' },
  { id: 'vivid-cool', label: 'Vivid Cool', css: 'saturate(1.4) hue-rotate(10deg) brightness(1.1)' },
  { id: 'dramatic', label: 'Dramatic', css: 'contrast(1.6) brightness(0.9)' },
  {
    id: 'cinematic',
    label: 'Cinematic',
    css: 'contrast(1.3) sepia(0.1) hue-rotate(170deg)',
    overlay: { color: 'rgba(27, 96, 108, 0.12)', blendMode: 'color' },
  },
  { id: 'mono', label: 'Mono', css: 'grayscale(1) contrast(1.1)' },
  { id: 'silvertone', label: 'Silvertone', css: 'grayscale(1) contrast(1.4) brightness(1.2)' },
  {
    id: 'nori',
    label: 'Nori',
    css: 'saturate(0.5) contrast(1.3) brightness(0.95) hue-rotate(185deg)',
    overlay: { color: 'rgba(20, 40, 78, 0.2)', blendMode: 'color' },
  },
];

export const getFilterPreset = (presetId) => FILTER_PRESETS.find((p) => p.id === presetId) || FILTER_PRESETS[0];

export const DEFAULT_ADJUSTMENTS = {
  enhance: 0,
  exposure: 0,
  brilliance: 0,
  highlights: 0,
  shadows: 0,
  contrast: 0,
  brightness: 0,
  saturation: 0,
  blackPoint: 0,
  vibrancy: 0,
  warmth: 0,
  tint: 0,
  sharpen: 0,
  definition: 0,
  noiseReduction: 0,
  vignette: 0,
};

export const ADJUST_SLIDERS = [
  { key: 'exposure', label: 'Exposure' },
  { key: 'brilliance', label: 'Brilliance' },
  { key: 'highlights', label: 'Highlights' },
  { key: 'shadows', label: 'Shadows' },
  { key: 'contrast', label: 'Contrast' },
  { key: 'brightness', label: 'Brightness' },
  { key: 'saturation', label: 'Saturation' },
  { key: 'blackPoint', label: 'Black Point' },
  { key: 'vibrancy', label: 'Vibrancy' },
  { key: 'warmth', label: 'Warmth' },
  { key: 'tint', label: 'Tint' },
  { key: 'sharpen', label: 'Sharpen' },
  { key: 'definition', label: 'Definition' },
  { key: 'noiseReduction', label: 'Noise Reduction' },
  { key: 'vignette', label: 'Vignette' },
];
