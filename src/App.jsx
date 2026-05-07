import React, { useState, useEffect, useRef } from 'react';
import { processLocalBackgroundRemoval, preloadModel } from './services/localBgRemoval';
import { useEditorState, useEditorDispatch, useEditorHistory, DEFAULT_DOCUMENT_SIZE } from './EditorContext';
import { useEditorTools } from './hooks/useEditorTools';
import { useSeoMetadata } from './hooks/useSeoMetadata';
import { useDeferredTextFonts } from './hooks/useDeferredTextFonts';
import { 
  MousePointer2, Brush, Eraser, Crop, Type, Shapes, 
  Sparkles, Image as ImageIcon, 
  Minus, Plus, PlusSquare, Eye, EyeOff, ChevronDown, Expand, ChevronUp, Trash2, RotateCcw, RotateCw,
  Download, Droplets
} from 'lucide-react';
import { useMemo } from 'react';

const SHAPE_OPTIONS = [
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

const SHAPE_STROKE_SAMPLES = [1, 2, 4, 6];
const SHAPE_FILL_SWATCHES = [
  '#000000', '#ffffff', '#ef4444', '#f97316',
  '#facc15', '#22c55e', '#06b6d4', '#3b82f6',
  '#6366f1', '#a855f7', '#ec4899', '#f43f5e',
];

const TEXT_FONT_OPTIONS = [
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

const getFontMeta = (family) =>
  TEXT_FONT_OPTIONS.find((font) => font.family === family) || {
    family,
    label: family || 'Inter',
    group: 'Standard',
    isUrdu: false,
  };

const TEXT_SIZE_OPTIONS = [8, 10, 12, 14, 16, 18, 20, 24, 32, 48, 60];
const TEXT_COLOR_SWATCHES = ['#ef4444', '#3b82f6', '#22c55e', '#eab308', '#000000', '#ffffff', '#ec4899', '#06b6d4'];
const TEXT_BOX_PADDING = 8;
const BLEND_MODE_OPTIONS = [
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

const getBlendMode = (mode) => BLEND_MODE_MAP[mode] || BLEND_MODE_MAP.Normal;

const SHAPE_ICON_PATHS = {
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

const FILTER_PRESETS = [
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

const getFilterPreset = (presetId) => FILTER_PRESETS.find((p) => p.id === presetId) || FILTER_PRESETS[0];

const DEFAULT_ADJUSTMENTS = {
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

const ADJUST_SLIDERS = [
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

const SEO_TITLE = 'Luminous Editor | AI Background Removal and Photo Editing';
const SEO_DESCRIPTION =
  'Luminous Editor is a browser-based photo editor with local AI background removal, layered editing, text tools, filters, crop, and export controls.';
const APP_SCHEMA = [
  {
    '@type': 'SoftwareApplication',
    name: 'Luminous Editor',
    applicationCategory: 'PhotoEditorApplication',
    operatingSystem: 'Web',
    description: SEO_DESCRIPTION,
  },
];

export default function App() {
  const state = useEditorState();
  const dispatch = useEditorDispatch();
  const history = useEditorHistory();

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showFileMenu, setShowFileMenu] = useState(false);
  const [showExportOptions, setShowExportOptions] = useState(false);
  const [exportFormat, setExportFormat] = useState('png');
  const [exportQuality, setExportQuality] = useState(90);
  const [cropRect, setCropRect] = useState(null);
  const [cropMode, setCropMode] = useState('square');
  const [textPlacementRect, setTextPlacementRect] = useState(null);
  const [editingTextLayerId, setEditingTextLayerId] = useState(null);
  const inlineEditorRef = useRef(null);
  const gaussianBlurRafRef = useRef(null);
  const gaussianBlurPendingRef = useRef(null);
  const shouldLoadTextFonts = state.selectedTool === 'text' || state.layerStack.some((layer) => layer.type === 'text');

  useDeferredTextFonts(shouldLoadTextFonts);
  useSeoMetadata({
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    canonicalPath: window.location.pathname,
    image: '/og-image.svg',
    schema: APP_SCHEMA,
  });

  const activeLayer = state.layerStack.find(l => l.id === state.activeLayerId);
  const activeTextLayer = activeLayer?.type === 'text' ? activeLayer : null;
  const editingTextLayer = state.layerStack.find((l) => l.id === editingTextLayerId && l.type === 'text') || null;
  const panelTextLayer = editingTextLayer || activeTextLayer;
  const activeAdjustments = { ...DEFAULT_ADJUSTMENTS, ...(activeLayer?.adjustments || {}) };

  const clampAdjustment = (value) => Math.max(-100, Math.min(100, Number(value) || 0));
  const normalized = (value) => clampAdjustment(value) / 100;
  const getLayerVisualEffects = (layer) => {
    const filterPreset = getFilterPreset(layer?.filterPreset || 'none');
    const a = { ...DEFAULT_ADJUSTMENTS, ...(layer?.adjustments || {}) };
    const enhanceBoost = a.enhance >= 50 ? 1 : 0;
    const brightness =
      1 +
      normalized(a.exposure) * 0.75 +
      normalized(a.brightness) * 0.7 +
      normalized(a.brilliance) * 0.45 +
      normalized(a.highlights) * 0.2 +
      normalized(a.shadows) * 0.25 -
      Math.max(0, normalized(a.blackPoint)) * 0.25;
    const contrast =
      1 +
      normalized(a.contrast) * 0.9 +
      normalized(a.brilliance) * 0.3 +
      normalized(a.blackPoint) * 0.45 +
      normalized(a.definition) * 0.35 +
      normalized(a.sharpen) * 0.25 +
      enhanceBoost * 0.12;
    const saturation =
      1 +
      normalized(a.saturation) * 0.9 +
      normalized(a.vibrancy) * 0.6 +
      enhanceBoost * 0.18;
    const sepia = Math.max(0, normalized(a.warmth)) * 0.42;
    const hueRotate = normalized(a.tint) * 28 + normalized(a.warmth) * -10;
    const blurPx = Math.max(0, normalized(a.noiseReduction)) * 1.4;
    const gaussianBlurPx = Math.max(0, Number(layer?.gaussianBlurPx) || 0);
    const combinedBlurPx = blurPx + gaussianBlurPx;

    const adjustmentParts = [
      `brightness(${Math.max(0.2, brightness).toFixed(3)})`,
      `contrast(${Math.max(0.2, contrast).toFixed(3)})`,
      `saturate(${Math.max(0, saturation).toFixed(3)})`,
      `sepia(${Math.max(0, sepia).toFixed(3)})`,
      `hue-rotate(${hueRotate.toFixed(1)}deg)`,
      combinedBlurPx > 0 ? `blur(${combinedBlurPx.toFixed(2)}px)` : '',
    ].filter(Boolean);

    const filterCss = [filterPreset.css, ...adjustmentParts].filter((v) => v && v !== 'none').join(' ') || 'none';
    const overlays = [];
    if (filterPreset.overlay) {
      overlays.push({
        type: 'flat',
        color: filterPreset.overlay.color,
        blendMode: filterPreset.overlay.blendMode,
      });
    }
    const vignetteStrength = Math.max(0, normalized(a.vignette));
    if (vignetteStrength > 0) {
      overlays.push({
        type: 'vignette',
        strength: vignetteStrength,
      });
    }
    return { filterCss, overlays };
  };

  // Preload WASM model on mount so first removal is fast
  useEffect(() => {
    preloadModel().catch(() => {});
  }, []);

  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [layerStartPos, setLayerStartPos] = useState({ x: 0, y: 0 });
  const moveScaleRef = useRef(1);
  const dragLayerIdRef = useRef(null);
  const dragLastPosRef = useRef(null);
  const resizeHandleRef = useRef(null);
  const resizeStartRef = useRef(null);
  const resizeLayerRef = useRef(null);
  const resizeLastBoundsRef = useRef(null);
  const adjustmentStartRef = useRef({});
  const gaussianBlurStartRef = useRef(0);
  const textCommitTimerRef = useRef(null);
  const textDirtyRef = useRef(false);
  const cropStartRef = useRef(null);
  const isCroppingRef = useRef(false);
  const textPlacementStartRef = useRef(null);
  const isPlacingTextRef = useRef(false);
  const fileMenuRef = useRef(null);
  const fileImportInputRef = useRef(null);
  const fileProjectLoadInputRef = useRef(null);

  const compositorRef = useRef(null);
  const workAreaRef = useRef(null);
  const [workAreaContentPx, setWorkAreaContentPx] = useState({ w: 800, h: 600 });
  const [workspaceZoom, setWorkspaceZoom] = useState(1);

  useEffect(() => {
    const el = workAreaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr) return;
      setWorkAreaContentPx({ w: Math.max(32, cr.width), h: Math.max(32, cr.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const docW = Math.max(1, state.documentSize.width);
  const docH = Math.max(1, state.documentSize.height);
  const baseFitToWorkspace = Math.min(workAreaContentPx.w / docW, workAreaContentPx.h / docH);
  /** Document pixels → CSS pixels; one scale for X and Y so there is no warping. */
  const displayScale = Math.max(0.02, baseFitToWorkspace * workspaceZoom);
  const compositorWidthPx = docW * displayScale;
  const compositorHeightPx = docH * displayScale;

  useEffect(() => {
    if (state.layerStack.length > 0) return;
    dispatch({ type: 'SET_DOCUMENT_SIZE', payload: DEFAULT_DOCUMENT_SIZE });
  }, [state.layerStack.length, dispatch]);

  // --- DRAWING STATE & HOOKS ---
  const drawingCanvasRef = useRef(null);
  const { handlePointerDownTool, handlePointerMoveTool, handlePointerUpTool } = useEditorTools(activeLayer, drawingCanvasRef);

  useEffect(() => {
    if (state.selectedTool !== 'crop') {
      isCroppingRef.current = false;
    }
  }, [state.selectedTool]);

  useEffect(() => {
    if (state.selectedTool !== 'text') {
      setTextPlacementRect(null);
      isPlacingTextRef.current = false;
      textPlacementStartRef.current = null;
    }
  }, [state.selectedTool]);

  useEffect(() => {
    if (!editingTextLayerId) return;
    const exists = state.layerStack.some((layer) => layer.id === editingTextLayerId && layer.type === 'text');
    if (!exists) {
      setEditingTextLayerId(null);
    }
  }, [editingTextLayerId, state.layerStack]);

  useEffect(() => {
    if (!editingTextLayerId) return;
    const id = window.requestAnimationFrame(() => {
      const node = inlineEditorRef.current;
      if (!node) return;
      node.focus();
      const end = node.value.length;
      node.setSelectionRange(end, end);
    });
    return () => window.cancelAnimationFrame(id);
  }, [editingTextLayerId]);

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target;
      const isTypingTarget =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (isTypingTarget) return;
      const isMod = event.metaKey || event.ctrlKey;
      if (!isMod) return;
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        dispatch({ type: 'UNDO' });
        return;
      }
      if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        dispatch({ type: 'REDO' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dispatch]);

  useEffect(() => {
    if (!showFileMenu) return;
    const onPointerDown = (event) => {
      if (fileMenuRef.current && !fileMenuRef.current.contains(event.target)) {
        setShowFileMenu(false);
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [showFileMenu]);

  useEffect(() => {
    return () => {
      if (gaussianBlurRafRef.current) {
        cancelAnimationFrame(gaussianBlurRafRef.current);
      }
      if (textCommitTimerRef.current) {
        clearTimeout(textCommitTimerRef.current);
      }
    };
  }, []);

  const selectCursorStyle = useMemo(() => {
    if (state.selectedTool !== 'select') return '';
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='22' height='22' viewBox='0 0 22 22'><path d='M4.8 2.9L15.4 14L10.8 14.6L13.8 20.3L11 21.6L8 15.9L4.5 19.6L4.8 2.9Z' fill='white' stroke='rgba(10,10,10,0.95)' stroke-width='1.4' stroke-linejoin='round'/></svg>`;
    const encoded = encodeURIComponent(svg);
    return `url("data:image/svg+xml,${encoded}") 4 2, default`;
  }, [state.selectedTool]);

  // --- Dynamic circle cursor for Heal tool ---
  const healCursorStyle = useMemo(() => {
    if (state.selectedTool !== 'heal') return '';
    const intrinsicSize = Math.max(4, parseInt(state.healSize) || 30);
    const size = Math.max(4, intrinsicSize * displayScale);
    
    // Generate an SVG circle cursor whose diameter matches the heal brush size
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'><circle cx='${size/2}' cy='${size/2}' r='${Math.max(1, size/2 - 1)}' fill='none' stroke='white' stroke-width='1.5' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/><circle cx='${size/2}' cy='${size/2}' r='1' fill='white' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/></svg>`;
    const encoded = encodeURIComponent(svg);
    return `url("data:image/svg+xml,${encoded}") ${size/2} ${size/2}, crosshair`;
  }, [state.selectedTool, state.healSize, displayScale]);

  const blurCursorStyle = useMemo(() => {
    if (state.selectedTool !== 'blur') return '';
    const intrinsicSize = Math.max(4, parseInt(state.blurSize, 10) || 28);
    const size = Math.max(4, intrinsicSize * displayScale);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'><circle cx='${size/2}' cy='${size/2}' r='${Math.max(1, size/2 - 1)}' fill='none' stroke='white' stroke-width='1.5' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/><path d='M${size/2} ${Math.max(2, size*0.2)} C${size*0.72} ${size*0.42}, ${size*0.62} ${size*0.72}, ${size/2} ${size*0.82} C${size*0.38} ${size*0.72}, ${size*0.28} ${size*0.42}, ${size/2} ${Math.max(2, size*0.2)} Z' fill='rgba(255,255,255,0.55)' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,0.85));'/></svg>`;
    const encoded = encodeURIComponent(svg);
    return `url("data:image/svg+xml,${encoded}") ${size / 2} ${size / 2}, crosshair`;
  }, [state.selectedTool, state.blurSize, displayScale]);

  // --- Dynamic cursor for Brush tool ---
  const brushCursorStyle = useMemo(() => {
    if (state.selectedTool !== 'brush') return '';
    const intrinsicSize = Math.max(4, parseInt(state.brushSize) || 20);
    const size = Math.max(4, intrinsicSize * displayScale);
    
    const padding = 4;
    const boxSize = size + padding * 2;
    const center = boxSize / 2;
    
    let svgContent = '';
    // High contrast styling: white stroke with a hard black drop-shadow to outline it on any background
    const strokeStyle = `stroke="white" stroke-width="1.5" style="filter: drop-shadow(0px 0px 1.5px rgba(0,0,0,1));" fill="none"`;

    if (state.brushType === 'calligraphy') {
      const angle = -Math.PI / 4;
      const tx = (size / 2) * Math.cos(angle);
      const ty = (size / 2) * Math.sin(angle);
      // The cursor maps exactly to the mathematical slanted cut of the calligraphy algorithm
      svgContent = `<line x1="${center - tx}" y1="${center - ty}" x2="${center + tx}" y2="${center + ty}" ${strokeStyle} stroke-linecap="butt" />`;
    } else if (state.brushType === 'textured') {
      // Textured: cloud of dots
      svgContent = `<circle cx="${center}" cy="${center}" r="${size / 2}" stroke="white" stroke-dasharray="2 4" stroke-width="1.5" style="filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));" fill="none" />`;
    } else {
      // Basic / Soft: true radius circle
      svgContent = `<circle cx="${center}" cy="${center}" r="${size / 2}" ${strokeStyle} />`;
    }

    // Add a tiny central crosshair dot for absolute precision
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${boxSize}' height='${boxSize}' viewBox='0 0 ${boxSize} ${boxSize}'>${svgContent}<circle cx='${center}' cy='${center}' r='1' fill='white' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/></svg>`;
    const encoded = encodeURIComponent(svg);
    // If the box size gets massive (e.g > 128px), browsers clip CSS cursors. We must cap the render radius gracefully if needed, but modern Chrome handles up to 128x128.
    return `url("data:image/svg+xml,${encoded}") ${center} ${center}, crosshair`;
  }, [state.selectedTool, state.brushSize, state.brushType, displayScale]);

  const eraserCursorStyle = useMemo(() => {
    if (state.selectedTool !== 'eraser') return '';
    const intrinsicSize = Math.max(4, parseInt(state.eraserSize) || 40);
    const size = Math.max(4, intrinsicSize * displayScale);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}' viewBox='0 0 ${size} ${size}'><circle cx='${size/2}' cy='${size/2}' r='${Math.max(1, size/2 - 1)}' fill='none' stroke='white' stroke-width='1.5' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/><line x1='${size/2}' y1='2' x2='${size/2}' y2='${size-2}' stroke='white' stroke-width='1' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/><line x1='2' y1='${size/2}' x2='${size-2}' y2='${size/2}' stroke='white' stroke-width='1' style='filter: drop-shadow(0px 0px 1px rgba(0,0,0,1));'/></svg>`;
    const encoded = encodeURIComponent(svg);
    return `url("data:image/svg+xml,${encoded}") ${size/2} ${size/2}, crosshair`;
  }, [state.selectedTool, state.eraserSize, displayScale]);

  const shapeCursorStyle = useMemo(() => {
    if (state.selectedTool !== 'shape') return '';
    const svg = state.shapeFillEnabled
      ? `<svg xmlns='http://www.w3.org/2000/svg' width='28' height='28' viewBox='0 0 28 28'><path d='M9 6.5l7.5 7.5-3.2 3.2L5.8 9.7 9 6.5Z' fill='white' stroke='rgba(10,10,10,0.95)' stroke-width='1.5' stroke-linejoin='round'/><path d='M16.8 13.8l3.7 3.7c.9.9.9 2.4 0 3.3l-1.6 1.6H12.8l4-8.6Z' fill='white' stroke='rgba(10,10,10,0.95)' stroke-width='1.5' stroke-linejoin='round'/><path d='M19 22.4c0-1.6 1.2-2.4 2.2-3.6.9 1.1 2.1 2 2.1 3.6 0 1.3-1 2.3-2.1 2.3-1.2 0-2.2-1-2.2-2.3Z' fill='${state.shapeFillColor}' stroke='rgba(10,10,10,0.95)' stroke-width='1.2'/></svg>`
      : `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><path d='M12 3.5v17M3.5 12h17' stroke='white' stroke-width='2.2' stroke-linecap='round'/><path d='M12 3.5v17M3.5 12h17' stroke='rgba(10,10,10,0.9)' stroke-width='4' stroke-linecap='round' opacity='0.45'/></svg>`;
    const encoded = encodeURIComponent(svg);
    return state.shapeFillEnabled
      ? `url("data:image/svg+xml,${encoded}") 5 22, crosshair`
      : `url("data:image/svg+xml,${encoded}") 12 12, crosshair`;
  }, [state.selectedTool, state.shapeFillEnabled, state.shapeFillColor]);

  const cropCursorStyle = state.selectedTool === 'crop' ? 'crosshair' : '';

  const activeCursor =
    state.selectedTool === 'select'
      ? selectCursorStyle
      : state.selectedTool === 'heal'
      ? healCursorStyle
      : state.selectedTool === 'blur'
      ? blurCursorStyle
      : state.selectedTool === 'brush'
        ? brushCursorStyle
        : state.selectedTool === 'eraser'
          ? eraserCursorStyle
          : state.selectedTool === 'shape'
            ? shapeCursorStyle
          : state.selectedTool === 'crop'
            ? cropCursorStyle
          : undefined;

  const sectionCursorStyle =
    activeCursor != null && activeCursor !== ''
      ? { cursor: activeCursor }
      : {};

  const getPointerDocCoords = (e) => {
    const rect = compositorRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: (e.clientX - rect.left) / displayScale,
      y: (e.clientY - rect.top) / displayScale,
    };
  };

  const getClampedDocPoint = (e) => {
    const point = getPointerDocCoords(e);
    if (!point) return null;
    return {
      x: Math.max(0, Math.min(docW, point.x)),
      y: Math.max(0, Math.min(docH, point.y)),
    };
  };

  const getLayerBounds = (layer) => {
    if (!layer) return null;
    const x = layer.x || 0;
    const y = layer.y || 0;
    const width = Math.max(1, layer.width || docW);
    const height = Math.max(1, layer.height || docH);
    return { x, y, width, height, x2: x + width, y2: y + height };
  };

  const clampPointToBounds = (point, bounds) => {
    if (!point || !bounds) return null;
    return {
      x: Math.max(bounds.x, Math.min(bounds.x2, point.x)),
      y: Math.max(bounds.y, Math.min(bounds.y2, point.y)),
    };
  };

  const normalizeCropRect = (start, end, bounds) => {
    if (!start || !end || !bounds) return null;
    let endX = end.x;
    let endY = end.y;
    if (cropMode === 'square' || cropMode === 'circle') {
      const rawDx = end.x - start.x;
      const rawDy = end.y - start.y;
      const side = Math.max(Math.abs(rawDx), Math.abs(rawDy), 1);
      endX = start.x + Math.sign(rawDx || 1) * side;
      endY = start.y + Math.sign(rawDy || 1) * side;
    }
    const clampedStart = clampPointToBounds(start, bounds);
    const clampedEndX = Math.max(bounds.x, Math.min(bounds.x2, endX));
    const clampedEndY = Math.max(bounds.y, Math.min(bounds.y2, endY));
    const x = Math.max(bounds.x, Math.min(clampedStart.x, clampedEndX));
    const y = Math.max(bounds.y, Math.min(clampedStart.y, clampedEndY));
    const width = Math.max(1, Math.abs(clampedEndX - clampedStart.x));
    const height = Math.max(1, Math.abs(clampedEndY - clampedStart.y));
    return {
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    };
  };

  const normalizeFrameRect = (start, end) => {
    if (!start || !end) return null;
    const x = Math.max(0, Math.min(start.x, end.x));
    const y = Math.max(0, Math.min(start.y, end.y));
    const width = Math.max(1, Math.abs(end.x - start.x));
    const height = Math.max(1, Math.abs(end.y - start.y));
    return {
      x: Math.round(Math.min(x, docW - 1)),
      y: Math.round(Math.min(y, docH - 1)),
      width: Math.round(Math.min(width, docW)),
      height: Math.round(Math.min(height, docH)),
    };
  };

  const isPointInsideLayer = (point, layer) => {
    if (!point || !layer || !layer.isVisible) return false;
    const x = layer.x || 0;
    const y = layer.y || 0;
    const width = Math.max(1, layer.width || docW);
    const height = Math.max(1, layer.height || docH);
    return (
      point.x >= x &&
      point.x <= x + width &&
      point.y >= y &&
      point.y <= y + height
    );
  };

  const getTopLayerAtPointer = (e) => {
    const point = getPointerDocCoords(e);
    if (!point) return null;
    return (
      state.layerStack.find((layer) => isPointInsideLayer(point, layer)) || null
    );
  };

  const isTransformTool = state.selectedTool === 'select' || state.selectedTool === 'text';
  const startInlineTextEdit = (layerId) => {
    setEditingTextLayerId(layerId);
    dispatch({ type: 'SET_ACTIVE_LAYER', payload: { id: layerId } });
  };

  const handlePointerDown = (e) => {
    const resizeHandle = e.target?.dataset?.resizeHandle;
    if (resizeHandle && isTransformTool && activeLayer) {
      const point = getPointerDocCoords(e);
      if (!point) return;
      resizeHandleRef.current = resizeHandle;
      resizeStartRef.current = point;
      resizeLayerRef.current = {
        id: activeLayer.id,
        x: activeLayer.x || 0,
        y: activeLayer.y || 0,
        width: Math.max(1, activeLayer.width || docW),
        height: Math.max(1, activeLayer.height || docH),
      };
      resizeLastBoundsRef.current = {
        x: activeLayer.x || 0,
        y: activeLayer.y || 0,
        width: Math.max(1, activeLayer.width || docW),
        height: Math.max(1, activeLayer.height || docH),
      };
      setIsResizing(true);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    const topLayer = getTopLayerAtPointer(e);
    if (topLayer?.type === 'text' && e.detail >= 2) {
      startInlineTextEdit(topLayer.id);
      return;
    }

    if (state.selectedTool === 'text') {
      const point = getClampedDocPoint(e);
      if (!point) return;
      const hitLayer = topLayer;
      if (hitLayer?.type === 'text') {
        if (hitLayer.id !== state.activeLayerId) {
          dispatch({ type: 'SET_ACTIVE_LAYER', payload: { id: hitLayer.id } });
        }
        const el = compositorRef.current;
        const rect = el?.getBoundingClientRect();
        if (rect && rect.width > 0) {
          moveScaleRef.current = state.documentSize.width / rect.width;
        } else {
          moveScaleRef.current = 1;
        }
        setEditingTextLayerId(null);
        setIsDragging(true);
        dragLayerIdRef.current = hitLayer.id;
        setDragStart({ x: e.clientX, y: e.clientY });
        setLayerStartPos({ x: hitLayer.x || 0, y: hitLayer.y || 0 });
        dragLastPosRef.current = { x: hitLayer.x || 0, y: hitLayer.y || 0 };
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        setEditingTextLayerId(null);
        isPlacingTextRef.current = true;
        textPlacementStartRef.current = point;
        setTextPlacementRect(normalizeFrameRect(point, point));
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }

    if (state.selectedTool === 'crop') {
      const pointerDocPoint = getClampedDocPoint(e);
      const targetLayer = getTopLayerAtPointer(e) || activeLayer;
      const targetBounds = getLayerBounds(targetLayer);
      const point = clampPointToBounds(pointerDocPoint, targetBounds);
      if (!point || !targetLayer || !targetBounds) return;
      if (targetLayer.id !== state.activeLayerId) {
        dispatch({ type: 'SET_ACTIVE_LAYER', payload: { id: targetLayer.id } });
      }
      isCroppingRef.current = true;
      cropStartRef.current = point;
      setCropRect(normalizeCropRect(point, point, targetBounds));
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (state.selectedTool === 'select') {
      const hitLayer = topLayer;
      if (hitLayer && hitLayer.id !== state.activeLayerId) {
        dispatch({ type: 'SET_ACTIVE_LAYER', payload: { id: hitLayer.id } });
      }
      if (!hitLayer) return;
      const el = compositorRef.current;
      const rect = el?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        moveScaleRef.current = state.documentSize.width / rect.width;
      } else {
        moveScaleRef.current = 1;
      }
      setIsDragging(true);
      dragLayerIdRef.current = hitLayer.id;
      setDragStart({ x: e.clientX, y: e.clientY });
      setLayerStartPos({ x: hitLayer.x || 0, y: hitLayer.y || 0 });
      dragLastPosRef.current = { x: hitLayer.x || 0, y: hitLayer.y || 0 };
      e.currentTarget.setPointerCapture(e.pointerId);
    } else {
      if (!activeLayer || !isPointInsideLayer(getPointerDocCoords(e), activeLayer)) {
        return;
      }
      handlePointerDownTool(e);
    }
  };

  const handlePointerMove = (e) => {
    if (isResizing) {
      const start = resizeStartRef.current;
      const base = resizeLayerRef.current;
      const handle = resizeHandleRef.current;
      const point = getPointerDocCoords(e);
      if (!start || !base || !handle || !point) return;

      const minSize = 8;
      const left0 = base.x;
      const right0 = base.x + base.width;
      const top0 = base.y;
      const bottom0 = base.y + base.height;
      const isCorner = ['nw', 'ne', 'sw', 'se'].includes(handle);
      let x = left0;
      let y = top0;
      let width = base.width;
      let height = base.height;

      if (isCorner) {
        const ratio = Math.max(0.0001, base.width / Math.max(1, base.height));
        const anchorX = handle.includes('w') ? right0 : left0;
        const anchorY = handle.includes('n') ? bottom0 : top0;
        const dirX = handle.includes('w') ? -1 : 1;
        const dirY = handle.includes('n') ? -1 : 1;
        let rawW = Math.max(minSize, Math.abs(point.x - anchorX));
        let rawH = Math.max(minSize, Math.abs(point.y - anchorY));
        if (rawW / rawH > ratio) {
          rawH = rawW / ratio;
        } else {
          rawW = rawH * ratio;
        }
        width = Math.max(minSize, rawW);
        height = Math.max(minSize, rawH);
        const movedX = anchorX + dirX * width;
        const movedY = anchorY + dirY * height;
        x = Math.min(anchorX, movedX);
        y = Math.min(anchorY, movedY);
      } else {
        let left = left0;
        let right = right0;
        let top = top0;
        let bottom = bottom0;
        if (handle === 'e') right = point.x;
        if (handle === 'w') left = point.x;
        if (handle === 'n') top = point.y;
        if (handle === 's') bottom = point.y;

        width = Math.max(minSize, right - left);
        height = Math.max(minSize, bottom - top);
        if (handle === 'w') {
          left = right0 - width;
        }
        if (handle === 'n') {
          top = bottom0 - height;
        }
        x = left;
        y = top;
      }

      dispatch({
        type: 'UPDATE_LAYER_BOUNDS',
        payload: { id: base.id, x, y, width, height },
        meta: { skipHistory: true },
      });
      resizeLastBoundsRef.current = { x, y, width, height };
      return;
    }

    if (state.selectedTool === 'text' && isPlacingTextRef.current) {
      const point = getClampedDocPoint(e);
      if (!point || !textPlacementStartRef.current) return;
      setTextPlacementRect(normalizeFrameRect(textPlacementStartRef.current, point));
      return;
    }

    if (state.selectedTool === 'crop' && isCroppingRef.current) {
      const point = getClampedDocPoint(e);
      const currentActiveLayer = state.layerStack.find((layer) => layer.id === state.activeLayerId);
      const bounds = getLayerBounds(currentActiveLayer);
      if (!point || !cropStartRef.current) return;
      setCropRect(normalizeCropRect(cropStartRef.current, point, bounds));
    } else if (isDragging && isTransformTool) {
      if (!dragLayerIdRef.current) return;
      const dx = (e.clientX - dragStart.x) * moveScaleRef.current;
      const dy = (e.clientY - dragStart.y) * moveScaleRef.current;
      dispatch({ 
        type: 'UPDATE_POSITION', 
        payload: { id: dragLayerIdRef.current, x: layerStartPos.x + dx, y: layerStartPos.y + dy },
        meta: { skipHistory: true },
      });
      dragLastPosRef.current = { x: layerStartPos.x + dx, y: layerStartPos.y + dy };
    } else {
      if (!activeLayer) return;
      handlePointerMoveTool(e);
    }
  };

  const handlePointerUp = (e) => {
    if (state.selectedTool === 'text' && isPlacingTextRef.current) {
      isPlacingTextRef.current = false;
      textPlacementStartRef.current = null;
      const finalRect = textPlacementRect;
      setTextPlacementRect(null);
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (finalRect) {
        addTextLayerFromFrame({
          ...finalRect,
          width: Math.max(24, finalRect.width),
          height: Math.max(24, finalRect.height),
        });
      }
      return;
    }

    if (isResizing) {
      const base = resizeLayerRef.current;
      const latest = resizeLastBoundsRef.current;
      if (base && latest) {
        const changed =
          Math.round(base.x) !== Math.round(latest.x) ||
          Math.round(base.y) !== Math.round(latest.y) ||
          Math.round(base.width) !== Math.round(latest.width) ||
          Math.round(base.height) !== Math.round(latest.height);
        if (changed) {
          dispatch({
            type: 'UPDATE_LAYER_BOUNDS',
            payload: { id: base.id, x: latest.x, y: latest.y, width: latest.width, height: latest.height },
          });
        }
      }
      setIsResizing(false);
      resizeHandleRef.current = null;
      resizeStartRef.current = null;
      resizeLayerRef.current = null;
      resizeLastBoundsRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
      return;
    }

    if (state.selectedTool === 'crop' && isCroppingRef.current) {
      isCroppingRef.current = false;
      cropStartRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
      return;
    }
    if (isDragging) {
      const latest = dragLastPosRef.current;
      if (dragLayerIdRef.current && latest) {
        const changed =
          Math.round(layerStartPos.x) !== Math.round(latest.x) ||
          Math.round(layerStartPos.y) !== Math.round(latest.y);
        if (changed) {
          dispatch({
            type: 'UPDATE_POSITION',
            payload: { id: dragLayerIdRef.current, x: latest.x, y: latest.y },
          });
        }
      }
      setIsDragging(false);
      dragLayerIdRef.current = null;
      dragLastPosRef.current = null;
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    handlePointerUpTool(e);
  };

  const fitLayerToDocument = (sourceWidth, sourceHeight, targetWidth, targetHeight) => {
    const safeSourceWidth = Math.max(1, sourceWidth || 1);
    const safeSourceHeight = Math.max(1, sourceHeight || 1);
    const safeTargetWidth = Math.max(1, targetWidth || 1);
    const safeTargetHeight = Math.max(1, targetHeight || 1);
    const scale = Math.min(safeTargetWidth / safeSourceWidth, safeTargetHeight / safeSourceHeight);
    const width = Math.max(1, Math.round(safeSourceWidth * scale));
    const height = Math.max(1, Math.round(safeSourceHeight * scale));

    return {
      width,
      height,
      x: Math.round((safeTargetWidth - width) / 2),
      y: Math.round((safeTargetHeight - height) / 2),
    };
  };

  const wrapTextLines = (content, fontFamily, fontSize, maxWidth) => {
    const rawParagraphs = String(content ?? '').split('\n');
    const safeParagraphs = rawParagraphs.length ? rawParagraphs : [''];
    const size = Math.max(1, Number(fontSize) || 1);
    const widthLimit = Math.max(1, maxWidth);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return safeParagraphs;
    }
    ctx.font = `${size}px "${fontFamily}", sans-serif`;
    const output = [];

    safeParagraphs.forEach((paragraph) => {
      const words = paragraph.split(/\s+/).filter(Boolean);
      if (words.length === 0) {
        output.push('');
        return;
      }
      let line = words[0];
      for (let i = 1; i < words.length; i++) {
        const candidate = `${line} ${words[i]}`;
        if (ctx.measureText(candidate).width <= widthLimit) {
          line = candidate;
        } else {
          output.push(line);
          line = words[i];
        }
      }
      output.push(line);
    });

    return output.length ? output : [''];
  };

  const addTextLayerFromFrame = (frameRect) => {
    if (!frameRect) return;

    const frameWidth = Math.max(24, Math.round(frameRect.width));
    const frameHeight = Math.max(24, Math.round(frameRect.height));
    const clampedX = Math.max(0, Math.min(docW - frameWidth, Math.round(frameRect.x)));
    const clampedY = Math.max(0, Math.min(docH - frameHeight, Math.round(frameRect.y)));
    const id = `text-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const placeholderText = 'Double-click to Edit';
    const fontSize = Number(state.textFontSize) || 14;
    const selectedFontMeta = getFontMeta(state.textFontFamily || 'Inter');
    const shouldUseRtl = selectedFontMeta.isUrdu || !!state.textRtlEnabled;

    dispatch({
      type: 'ADD_LAYER',
      payload: {
        layer: {
          id,
          name: `Text ${state.layerStack.filter((l) => l.type === 'text').length + 1}`,
          type: 'text',
          text: placeholderText,
          fontFamily: state.textFontFamily || 'Inter',
          fontSize,
          textColor: state.textColor || '#ffffff',
          textDirection: shouldUseRtl ? 'rtl' : 'ltr',
          textAlign: shouldUseRtl ? 'right' : 'left',
          filterPreset: 'none',
          adjustments: DEFAULT_ADJUSTMENTS,
          baseWidth: frameWidth,
          baseHeight: frameHeight,
          x: clampedX,
          y: clampedY,
          width: frameWidth,
          height: frameHeight,
          opacity: 100,
          isVisible: true,
          blendMode: 'Normal',
          gaussianBlurPx: 0,
        },
        intrinsicWidth: frameWidth,
        intrinsicHeight: frameHeight,
      },
    });
    dispatch({ type: 'SET_TEXT_FONT_SIZE', payload: { size: fontSize } });
    dispatch({ type: 'SET_TEXT_CONTENT', payload: { content: placeholderText } });
    dispatch({ type: 'SET_TEXT_RTL_ENABLED', payload: { enabled: shouldUseRtl } });
    setEditingTextLayerId(id);
  };

  const updateActiveTextStyle = (patch) => {
    const targetId = editingTextLayer?.id || activeTextLayer?.id;
    if (!targetId) return;
    dispatch({
      type: 'UPDATE_TEXT_LAYER',
      payload: {
        id: targetId,
        patch,
      },
    });
  };
  const updateActiveTextStyleLive = (patch) => {
    const targetId = editingTextLayer?.id || activeTextLayer?.id;
    if (!targetId) return;
    dispatch({
      type: 'UPDATE_TEXT_LAYER',
      payload: {
        id: targetId,
        patch,
      },
      meta: { skipHistory: true },
    });
  };
  const commitTextChangeNow = () => {
    if (textCommitTimerRef.current) {
      clearTimeout(textCommitTimerRef.current);
      textCommitTimerRef.current = null;
    }
    if (!textDirtyRef.current) return;
    const targetId = editingTextLayer?.id || activeTextLayer?.id;
    if (!targetId) return;
    const content =
      state.layerStack.find((layer) => layer.id === targetId && layer.type === 'text')?.text ??
      state.textContent ??
      '';
    dispatch({
      type: 'UPDATE_TEXT_LAYER',
      payload: { id: targetId, patch: { text: content } },
    });
    textDirtyRef.current = false;
  };
  const scheduleTextCommit = () => {
    if (textCommitTimerRef.current) clearTimeout(textCommitTimerRef.current);
    textCommitTimerRef.current = setTimeout(() => {
      commitTextChangeNow();
    }, 2000);
  };

  const applyFilterToActiveLayer = (filterPreset) => {
    if (!activeLayer) return;
    dispatch({
      type: 'SET_LAYER_FILTER',
      payload: { id: activeLayer.id, filterPreset },
    });
  };

  const setActiveLayerAdjustment = (key, value, { commit = false } = {}) => {
    if (!activeLayer) return;
    dispatch({
      type: 'SET_LAYER_ADJUSTMENTS',
      payload: {
        id: activeLayer.id,
        adjustments: { [key]: clampAdjustment(value) },
      },
      meta: commit ? undefined : { skipHistory: true },
    });
  };

  const activeGaussianBlur = Math.max(0, Number(activeLayer?.gaussianBlurPx) || 0);
  const setActiveLayerGaussianBlur = (value, { commit = false } = {}) => {
    if (!activeLayer) return;
    const safeValue = Math.max(0, Math.min(20, Number(value) || 0));
    if (commit) {
      if (gaussianBlurRafRef.current) {
        cancelAnimationFrame(gaussianBlurRafRef.current);
        gaussianBlurRafRef.current = null;
      }
      gaussianBlurPendingRef.current = null;
      dispatch({
        type: 'SET_LAYER_GAUSSIAN_BLUR',
        payload: { id: activeLayer.id, value: safeValue },
      });
      return;
    }
    gaussianBlurPendingRef.current = safeValue;
    if (gaussianBlurRafRef.current) return;
    gaussianBlurRafRef.current = requestAnimationFrame(() => {
      gaussianBlurRafRef.current = null;
      const nextValue = gaussianBlurPendingRef.current;
      gaussianBlurPendingRef.current = null;
      dispatch({
        type: 'SET_LAYER_GAUSSIAN_BLUR',
        payload: { id: activeLayer.id, value: nextValue },
        meta: { skipHistory: true },
      });
    });
  };

  const resetActiveLayerAdjustments = () => {
    if (!activeLayer) return;
    dispatch({
      type: 'RESET_LAYER_ADJUSTMENTS',
      payload: {
        id: activeLayer.id,
        defaults: DEFAULT_ADJUSTMENTS,
      },
    });
    dispatch({
      type: 'SET_LAYER_GAUSSIAN_BLUR',
      payload: { id: activeLayer.id, value: 0 },
    });
  };

  const setActiveLayerBlendMode = (blendMode) => {
    if (!activeLayer) return;
    dispatch({
      type: 'SET_LAYER_BLEND_MODE',
      payload: { id: activeLayer.id, blendMode },
    });
  };

  const handleResetProject = () => {
    const confirmed = window.confirm('Reset the full project? This clears layers, text, and history.');
    if (!confirmed) return;
    dispatch({ type: 'RESET_PROJECT' });
    setEditingTextLayerId(null);
    setCropRect(null);
    setTextPlacementRect(null);
    setWorkspaceZoom(1);
    setShowFileMenu(false);
  };

  const addLayer = (file) => {
    const imageData = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const uniqueId = `layer-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const isFirstLayer = state.layerStack.length === 0;
      const fittedLayer = fitLayerToDocument(
        img.naturalWidth,
        img.naturalHeight,
        isFirstLayer ? img.naturalWidth : state.documentSize.width,
        isFirstLayer ? img.naturalHeight : state.documentSize.height,
      );
      dispatch({
        type: 'ADD_LAYER',
        payload: {
          layer: {
            id: uniqueId,
            name: file.name || 'Image layer',
            imageData,
            opacity: 100,
            isVisible: true,
            blendMode: 'Normal',
            gaussianBlurPx: 0,
            type: 'image',
            filterPreset: 'none',
            adjustments: DEFAULT_ADJUSTMENTS,
            x: fittedLayer.x,
            y: fittedLayer.y,
            width: fittedLayer.width,
            height: fittedLayer.height,
          },
          intrinsicWidth: img.naturalWidth,
          intrinsicHeight: img.naturalHeight,
        },
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(imageData);
      alert('Could not load image.');
    };
    img.src = imageData;
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      addLayer(file);
    }
    e.target.value = '';
  };

  const blobUrlToDataUrl = async (url) => {
    if (!url || typeof url !== 'string') return url;
    if (url.startsWith('data:')) return url;
    const response = await fetch(url);
    const blob = await response.blob();
    const reader = new FileReader();
    return await new Promise((resolve, reject) => {
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const serializeLayer = async (layer, cache) => {
    if (!layer?.imageData) return layer;
    if (!cache.has(layer.imageData)) {
      cache.set(layer.imageData, await blobUrlToDataUrl(layer.imageData));
    }
    return {
      ...layer,
      imageData: cache.get(layer.imageData),
    };
  };

  const serializeEditorState = async (editorState, cache) => {
    const serializedLayers = await Promise.all(
      (editorState.layerStack || []).map((layer) => serializeLayer(layer, cache))
    );
    return {
      ...editorState,
      layerStack: serializedLayers,
    };
  };

  const handleSaveProject = async () => {
    try {
      const cache = new Map();
      const historySnapshot = history.snapshot;
      const [present, past, future] = await Promise.all([
        serializeEditorState(historySnapshot.present, cache),
        Promise.all((historySnapshot.past || []).map((entry) => serializeEditorState(entry, cache))),
        Promise.all((historySnapshot.future || []).map((entry) => serializeEditorState(entry, cache))),
      ]);

      const payload = {
        app: 'luminous',
        version: 1,
        savedAt: new Date().toISOString(),
        history: { present, past, future },
      };

      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `project-${Date.now()}.luminous`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setShowFileMenu(false);
    } catch (error) {
      alert(`Save project failed: ${error.message}`);
    }
  };

  const handleLoadProjectFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (parsed?.app !== 'luminous' || !parsed?.history?.present) {
        throw new Error('Invalid .luminous project file.');
      }
      dispatch({
        type: 'LOAD_PROJECT_STATE',
        payload: parsed.history,
      });
      setEditingTextLayerId(null);
      setCropRect(null);
      setTextPlacementRect(null);
      setShowFileMenu(false);
    } catch (error) {
      alert(`Load project failed: ${error.message}`);
    } finally {
      e.target.value = '';
    }
  };

  const handleNewProject = () => {
    const confirmed = window.confirm('Create a new project? Unsaved changes will be lost.');
    if (!confirmed) return;
    dispatch({ type: 'NEW_PROJECT' });
    setEditingTextLayerId(null);
    setCropRect(null);
    setTextPlacementRect(null);
    setWorkspaceZoom(1);
    setShowFileMenu(false);
  };

  const handleRemoveBackground = async () => {
    if (!activeLayer || !activeLayer.imageData || isProcessing) return;
    setIsProcessing(true);
    setProgress(0);

    try {
      const newImageData = await processLocalBackgroundRemoval(activeLayer.imageData, (p) => setProgress(p));

      dispatch({
        type: 'REPLACE_LAYER_IMAGE',
        payload: {
          id: activeLayer.id,
          imageData: newImageData,
        },
      });
    } catch (error) {
      alert("Failed to remove background locally: " + error.message);
    } finally {
      setIsProcessing(false);
      setProgress(0);
    }
  };

  const handleApplyCrop = () => {
    if (!cropRect || !activeLayer || !activeLayer.imageData) return;
    const layerSnapshot = {
      id: activeLayer.id,
      imageData: activeLayer.imageData,
      x: activeLayer.x || 0,
      y: activeLayer.y || 0,
      width: Math.max(1, activeLayer.width || docW),
      height: Math.max(1, activeLayer.height || docH),
    };
    const layerX = layerSnapshot.x;
    const layerY = layerSnapshot.y;
    const layerW = layerSnapshot.width;
    const layerH = layerSnapshot.height;
    const cropX1 = cropRect.x;
    const cropY1 = cropRect.y;
    const cropX2 = cropRect.x + cropRect.width;
    const cropY2 = cropRect.y + cropRect.height;
    const layerX2 = layerX + layerW;
    const layerY2 = layerY + layerH;

    const intersectionX1 = Math.max(layerX, cropX1);
    const intersectionY1 = Math.max(layerY, cropY1);
    const intersectionX2 = Math.min(layerX2, cropX2);
    const intersectionY2 = Math.min(layerY2, cropY2);

    if (intersectionX2 <= intersectionX1 || intersectionY2 <= intersectionY1) {
      return;
    }

    let targetDocX = intersectionX1;
    let targetDocY = intersectionY1;
    let targetDocW = intersectionX2 - intersectionX1;
    let targetDocH = intersectionY2 - intersectionY1;

    if (cropMode === 'circle') {
      const size = Math.min(targetDocW, targetDocH);
      targetDocX = intersectionX1 + (targetDocW - size) / 2;
      targetDocY = intersectionY1 + (targetDocH - size) / 2;
      targetDocW = size;
      targetDocH = size;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const naturalW = Math.max(1, img.naturalWidth || img.width || 1);
      const naturalH = Math.max(1, img.naturalHeight || img.height || 1);
      const sx = ((targetDocX - layerX) / layerW) * naturalW;
      const sy = ((targetDocY - layerY) / layerH) * naturalH;
      const sw = (targetDocW / layerW) * naturalW;
      const sh = (targetDocH / layerH) * naturalH;

      const outW = Math.max(1, Math.round(sw));
      const outH = Math.max(1, Math.round(sh));
      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;

      // Clip only the active layer pixels into the chosen crop shape.
      outCtx.beginPath();
      if (cropMode === 'circle') {
        outCtx.arc(outW / 2, outH / 2, Math.min(outW, outH) / 2, 0, Math.PI * 2);
      } else {
        outCtx.rect(0, 0, outW, outH);
      }
      outCtx.clip();

      outCtx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

      outCanvas.toBlob((blob) => {
        if (!blob) return;
        dispatch({
          type: 'REPLACE_LAYER_IMAGE',
          payload: {
            id: layerSnapshot.id,
            imageData: URL.createObjectURL(blob),
          },
        });
        dispatch({
          type: 'UPDATE_LAYER_BOUNDS',
          payload: {
            id: layerSnapshot.id,
            x: targetDocX,
            y: targetDocY,
            width: targetDocW,
            height: targetDocH,
          },
        });
        setCropRect(null);
        dispatch({ type: 'SET_TOOL', payload: { tool: 'select' } });
      }, 'image/png');
    };
    img.src = layerSnapshot.imageData;
  };

  const handleCancelCrop = () => {
    setCropRect(null);
    isCroppingRef.current = false;
    cropStartRef.current = null;
  };

  // ─── Export: Flatten all visible layers at full document resolution ───
  const handleExport = async ({ format = exportFormat, quality = exportQuality } = {}) => {
    const visibleLayers = state.layerStack.filter(l => l.isVisible);
    if (visibleLayers.length === 0) return;

    const loadImage = (src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });

    try {
      const docW = Math.max(1, state.documentSize.width);
      const docH = Math.max(1, state.documentSize.height);
      const width = Math.max(1, Math.round(docW));
      const height = Math.max(1, Math.round(docH));

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = width;
      exportCanvas.height = height;
      const ctx = exportCanvas.getContext('2d');

      for (let i = visibleLayers.length - 1; i >= 0; i--) {
        const layer = visibleLayers[i];
        const visuals = getLayerVisualEffects(layer);
        ctx.save();
        ctx.globalAlpha = layer.opacity / 100;
        ctx.filter = visuals.filterCss;
        ctx.globalCompositeOperation = getBlendMode(layer.blendMode).canvas;
        const drawW = Math.max(1, layer.width || docW);
        const drawH = Math.max(1, layer.height || docH);
        if (layer.type === 'text') {
          const baseW = Math.max(1, layer.baseWidth || drawW);
          const baseH = Math.max(1, layer.baseHeight || drawH);
          const fontSize = Math.max(1, Number(layer.fontSize) || 48);
          const lineHeight = fontSize * 1.2;
          const textDirection = layer.textDirection || 'ltr';
          const textAlign = layer.textAlign || (textDirection === 'rtl' ? 'right' : 'left');
          const lines = wrapTextLines(
            layer.text || 'Double-click to Edit',
            layer.fontFamily || 'Inter',
            fontSize,
            Math.max(1, baseW - TEXT_BOX_PADDING * 2),
          );
          const maxLines = Math.max(1, Math.floor(Math.max(1, baseH - TEXT_BOX_PADDING * 2) / lineHeight));
          ctx.save();
          ctx.translate(layer.x || 0, layer.y || 0);
          ctx.scale(drawW / baseW, drawH / baseH);
          ctx.beginPath();
          ctx.rect(0, 0, baseW, baseH);
          ctx.clip();
          ctx.fillStyle = layer.textColor || '#ffffff';
          ctx.font = `600 ${fontSize}px "${layer.fontFamily || 'Inter'}", sans-serif`;
          ctx.textBaseline = 'top';
          ctx.textAlign = textAlign;
          if ('direction' in ctx) {
            ctx.direction = textDirection;
          }
          const textX = textAlign === 'right' ? baseW - TEXT_BOX_PADDING : TEXT_BOX_PADDING;
          lines.slice(0, maxLines).forEach((line, idx) => {
            ctx.fillText(line || ' ', textX, TEXT_BOX_PADDING + idx * lineHeight);
          });
          ctx.restore();
        } else {
          const img = await loadImage(layer.imageData);
          ctx.drawImage(img, layer.x || 0, layer.y || 0, drawW, drawH);
        }
        visuals.overlays.forEach((overlay) => {
          if (overlay.type === 'flat') {
            const prevAlpha = ctx.globalAlpha;
            ctx.globalCompositeOperation = overlay.blendMode || 'color';
            ctx.globalAlpha = prevAlpha;
            ctx.fillStyle = overlay.color;
            ctx.fillRect(layer.x || 0, layer.y || 0, drawW, drawH);
            ctx.globalCompositeOperation = 'source-over';
          }
          if (overlay.type === 'vignette') {
            const prevAlpha = ctx.globalAlpha;
            const centerX = (layer.x || 0) + drawW / 2;
            const centerY = (layer.y || 0) + drawH / 2;
            const radius = Math.max(drawW, drawH) * 0.72;
            const grad = ctx.createRadialGradient(centerX, centerY, radius * 0.35, centerX, centerY, radius);
            grad.addColorStop(0, 'rgba(0,0,0,0)');
            grad.addColorStop(1, `rgba(0,0,0,${(overlay.strength * 0.55).toFixed(3)})`);
            ctx.globalCompositeOperation = 'multiply';
            ctx.globalAlpha = prevAlpha;
            ctx.fillStyle = grad;
            ctx.fillRect(layer.x || 0, layer.y || 0, drawW, drawH);
            ctx.globalCompositeOperation = 'source-over';
          }
        });
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.filter = 'none';

      exportCanvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = format === 'jpeg' ? 'Luminous_Edit.jpeg' : 'Luminous_Edit.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }, format === 'jpeg' ? 'image/jpeg' : 'image/png', format === 'jpeg' ? Math.max(0.1, Math.min(1, quality / 100)) : undefined);
      setShowExportOptions(false);
    } catch (err) {
      alert('Export failed: ' + err.message);
    }
  };

  const ToolButton = ({ id, icon: Icon, label }) => {
    const isActive = state.selectedTool === id;
    const handleClick = () => {
      dispatch({ type: 'SET_TOOL', payload: { tool: id } });
    };
    return (
      <button 
        type="button"
        onClick={handleClick}
        aria-pressed={isActive}
        aria-label={label}
        className={`flex flex-col items-center justify-center w-full py-3 transition-all ${
          isActive 
            ? 'bg-primary/10 text-primary border-r-2 border-primary' 
            : 'text-on-surface-variant hover:bg-white/5 hover:text-on-surface border-r-2 border-transparent'
        }`}
      >
        <Icon className="w-5 h-5 mb-1" />
        <span className={`text-[0.6rem] uppercase tracking-tighter ${isActive ? 'font-bold' : 'font-medium'}`}>
          {label}
        </span>
      </button>
    );
  };

  return (
    <>
      <input
        ref={fileImportInputRef}
        type="file"
        className="hidden"
        accept="image/*"
        onChange={handleImageUpload}
      />
      <input
        ref={fileProjectLoadInputRef}
        type="file"
        className="hidden"
        accept=".luminous,application/json"
        onChange={handleLoadProjectFile}
      />
      <header className="fixed top-0 left-0 w-full z-[100] grid grid-cols-[1fr_auto_1fr] items-center px-6 h-14 glass-panel shadow-2xl border-b border-white/5 disabled-select gap-4">
        <div className="flex items-center gap-8 min-w-0">
          <h1 id="app-title" className="text-xl font-extrabold tracking-tighter text-primary font-headline italic">LUMINOUS</h1>
          <nav className="hidden md:flex gap-6 items-center" aria-label="Primary">
            <div className="relative" ref={fileMenuRef}>
              <button
                type="button"
                onClick={() => setShowFileMenu((v) => !v)}
                aria-haspopup="menu"
                aria-expanded={showFileMenu}
                aria-controls="file-menu"
                className="text-primary font-bold border-b-2 border-primary pb-1 text-[0.7rem] uppercase tracking-widest"
              >
                File
              </button>
              {showFileMenu && (
                <div id="file-menu" role="menu" className="absolute left-0 top-7 z-[120] w-64 rounded-xl border border-white/10 bg-zinc-900/95 backdrop-blur-md shadow-[0_20px_60px_rgba(0,0,0,0.6)] p-2 space-y-1">
                  <button
                    type="button"
                    onClick={handleNewProject}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs font-semibold text-on-surface"
                  >
                    New
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      fileImportInputRef.current?.click();
                      setShowFileMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs font-semibold text-on-surface"
                  >
                    Import Image...
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveProject}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs font-semibold text-on-surface"
                  >
                    Save Project (.luminous)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      fileProjectLoadInputRef.current?.click();
                      setShowFileMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs font-semibold text-on-surface"
                  >
                    Load Project...
                  </button>
                  <div className="h-px bg-white/10 my-1" />
                  <div className="px-3 py-1 text-[10px] uppercase tracking-widest text-on-surface-variant/80">Export As</div>
                  <button
                    type="button"
                    onClick={() => {
                      setExportFormat('png');
                      handleExport({ format: 'png' });
                      setShowFileMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs font-semibold text-on-surface"
                  >
                    PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setExportFormat('jpeg');
                      setShowExportOptions(true);
                      setShowFileMenu(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/5 text-xs font-semibold text-on-surface"
                  >
                    JPEG...
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
        <div className="flex items-center gap-3 justify-self-center">
          <button 
            onClick={handleRemoveBackground}
            disabled={isProcessing || !activeLayer?.imageData}
            className="flex items-center gap-2 px-4 py-1.5 text-sm font-bold bg-primary hover:bg-primary-dim text-white rounded-lg shadow-[0_0_15px_rgba(99,102,241,0.35)] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4" />
            {isProcessing ? `Processing... ${progress}%` : "Remove Background"}
          </button>
          <label className="flex items-center gap-2 px-4 py-1.5 text-sm font-bold bg-surface-variant text-on-surface rounded-lg hover:bg-zinc-700 active:scale-95 transition-all cursor-pointer border border-white/5">
            <ImageIcon className="w-4 h-4 text-primary" />
            Upload Image
            <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
          </label>
        </div>
        <div className="flex items-center gap-4 justify-self-end">
          <div className="flex gap-1">
            <button
              onClick={() => dispatch({ type: 'UNDO' })}
              disabled={!history.canUndo}
              className="p-2 text-on-surface-variant hover:bg-white/5 transition-all rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Undo"
              title="Undo (Cmd/Ctrl+Z)"
            >
              <RotateCcw className="w-5 h-5" />
            </button>
            <button
              onClick={() => dispatch({ type: 'REDO' })}
              disabled={!history.canRedo}
              className="p-2 text-on-surface-variant hover:bg-white/5 transition-all rounded-lg disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Redo"
              title="Redo (Cmd/Ctrl+Y)"
            >
              <RotateCw className="w-5 h-5" />
            </button>
          </div>
          <button className="px-4 py-1.5 text-sm font-medium hover:bg-white/5 transition-all rounded-lg border border-white/5">Share</button>
          <button 
            onClick={() => setShowExportOptions(true)}
            className="flex items-center gap-2 px-5 py-1.5 text-sm font-bold bg-primary hover:bg-primary-dim text-white rounded-lg shadow-[0_0_20px_rgba(99,102,241,0.3)] active:scale-95 transition-all"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </header>

      <aside className="fixed left-0 top-14 h-[calc(100vh-3.5rem)] w-16 z-40 flex flex-col items-center py-4 glass-panel border-r border-white/5" aria-label="Tools">
        <div className="flex flex-col w-full gap-2">
          <ToolButton id="select" icon={MousePointer2} label="Select" />
          <ToolButton id="brush" icon={Brush} label="Brush" />
          <ToolButton id="blur" icon={Droplets} label="Blur" />
          <ToolButton id="eraser" icon={Eraser} label="Erase" />
          <ToolButton id="heal" icon={Sparkles} label="Heal" />
          <ToolButton id="crop" icon={Crop} label="Crop" />
          <ToolButton id="text" icon={Type} label="Text" />
          <ToolButton id="shape" icon={Shapes} label="Shape" />
        </div>
      </aside>

      {/* Floating Settings Panel */}
      {state.selectedTool === 'brush' && (
        <div className="fixed left-20 top-20 z-40 w-64 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
             Brush Settings
          </h3>
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase items-center">
                <span>Size</span>
                <div className="flex items-center text-primary font-bold">
                  <input 
                    type="number" 
                    value={state.brushSize}
                    onChange={(e) => {
                      let val = parseInt(e.target.value);
                      if (isNaN(val)) val = "";
                      dispatch({ type: 'SET_BRUSH_SIZE', payload: { size: val } });
                    }}
                    onBlur={(e) => {
                      let val = parseInt(e.target.value);
                      if (isNaN(val) || val < 1) val = 1;
                      if (val > 100) val = 100;
                      dispatch({ type: 'SET_BRUSH_SIZE', payload: { size: val } });
                    }}
                    className="w-8 bg-transparent text-right outline-none focus:bg-white/10 hover:bg-white/5 rounded px-1 -mr-0.5 no-spinners transition-colors"
                  />
                  <span className="pointer-events-none">px</span>
                </div>
              </div>
              <input 
                type="range" min="1" max="100" 
                value={state.brushSize || 1}
                onChange={(e) => dispatch({ type: 'SET_BRUSH_SIZE', payload: { size: parseInt(e.target.value) } })}
                className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            <div>
              <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Color</div>
              <div className="flex items-center gap-3">
                <input 
                  type="color" 
                  value={state.brushColor}
                  onChange={(e) => dispatch({ type: 'SET_BRUSH_COLOR', payload: { color: e.target.value } })}
                  className="w-8 h-8 rounded cursor-pointer bg-transparent border-0 p-0"
                />
                <span className="text-xs font-bold text-on-surface uppercase">{state.brushColor}</span>
              </div>
            </div>
            <div>
              <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Style</div>
              <div className="grid grid-cols-2 bg-surface-variant rounded-lg p-1 gap-1">
                {['basic', 'soft', 'textured', 'calligraphy'].map(type => (
                  <button 
                    key={type}
                    onClick={() => dispatch({ type: 'SET_BRUSH_TYPE', payload: { type } })}
                    className={`flex-1 py-1.5 text-[0.6rem] font-bold uppercase tracking-widest rounded-md transition-all ${
                      state.brushType === type ? 'bg-primary text-white shadow-md' : 'text-on-surface-variant hover:text-white'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {state.selectedTool === 'heal' && (
        <div className="fixed left-20 top-20 z-40 w-64 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
             Healing Settings
          </h3>
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase items-center">
                <span>Size</span>
                <div className="flex items-center text-primary font-bold">
                  <input 
                    type="number" 
                    value={state.healSize}
                    onChange={(e) => {
                      let val = parseInt(e.target.value);
                      if (isNaN(val)) val = "";
                      dispatch({ type: 'SET_HEAL_SIZE', payload: { size: val } });
                    }}
                    onBlur={(e) => {
                      let val = parseInt(e.target.value);
                      if (isNaN(val) || val < 1) val = 1;
                      if (val > 100) val = 100;
                      dispatch({ type: 'SET_HEAL_SIZE', payload: { size: val } });
                    }}
                    className="w-8 bg-transparent text-right outline-none focus:bg-white/10 hover:bg-white/5 rounded px-1 -mr-0.5 no-spinners transition-colors"
                  />
                  <span className="pointer-events-none">px</span>
                </div>
              </div>
              <input 
                type="range" min="1" max="100" 
                value={state.healSize || 1}
                onChange={(e) => dispatch({ type: 'SET_HEAL_SIZE', payload: { size: parseInt(e.target.value) } })}
                className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            <div className="text-[0.55rem] text-on-surface-variant/60 italic leading-relaxed">
              Paint over a blemish, then release to heal. Surrounding texture will be sampled and blended in.
            </div>
          </div>
        </div>
      )}

      {state.selectedTool === 'blur' && (
        <div className="fixed left-20 top-20 z-40 w-64 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
             Blur Settings
          </h3>
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase items-center">
                <span>Brush Size</span>
                <div className="flex items-center text-primary font-bold">
                  <input
                    type="number"
                    value={state.blurSize}
                    onChange={(e) => {
                      let val = parseInt(e.target.value, 10);
                      if (isNaN(val)) val = '';
                      dispatch({ type: 'SET_BLUR_SIZE', payload: { size: val } });
                    }}
                    onBlur={(e) => {
                      let val = parseInt(e.target.value, 10);
                      if (isNaN(val) || val < 1) val = 1;
                      if (val > 120) val = 120;
                      dispatch({ type: 'SET_BLUR_SIZE', payload: { size: val } });
                    }}
                    className="w-10 bg-transparent text-right outline-none focus:bg-white/10 hover:bg-white/5 rounded px-1 -mr-0.5 no-spinners transition-colors"
                  />
                  <span className="pointer-events-none">px</span>
                </div>
              </div>
              <input
                type="range" min="1" max="120"
                value={state.blurSize || 1}
                onChange={(e) => dispatch({ type: 'SET_BLUR_SIZE', payload: { size: parseInt(e.target.value, 10) } })}
                className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            <div className="text-[0.55rem] text-on-surface-variant/60 italic leading-relaxed">
              Paint on hard edges to locally soften cutout transitions and blend the subject naturally.
            </div>
          </div>
        </div>
      )}

      {state.selectedTool === 'eraser' && (
        <div className="fixed left-20 top-20 z-40 w-64 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
             Eraser Settings
          </h3>
          <div className="space-y-5">
            <div>
              <div className="flex justify-between text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase items-center">
                <span>Size</span>
                <div className="flex items-center text-primary font-bold">
                  <input
                    type="number"
                    value={state.eraserSize}
                    onChange={(e) => {
                      let val = parseInt(e.target.value);
                      if (isNaN(val)) val = '';
                      dispatch({ type: 'SET_ERASER_SIZE', payload: { size: val } });
                    }}
                    onBlur={(e) => {
                      let val = parseInt(e.target.value);
                      if (isNaN(val) || val < 1) val = 1;
                      if (val > 200) val = 200;
                      dispatch({ type: 'SET_ERASER_SIZE', payload: { size: val } });
                    }}
                    className="w-10 bg-transparent text-right outline-none focus:bg-white/10 hover:bg-white/5 rounded px-1 -mr-0.5 no-spinners transition-colors"
                  />
                  <span className="pointer-events-none">px</span>
                </div>
              </div>
              <input
                type="range" min="1" max="200"
                value={state.eraserSize || 1}
                onChange={(e) => dispatch({ type: 'SET_ERASER_SIZE', payload: { size: parseInt(e.target.value) } })}
                className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
              />
            </div>
            <div className="text-[0.55rem] text-on-surface-variant/60 italic leading-relaxed">
              Erases to transparency so the checkerboard shows through.
            </div>
          </div>
        </div>
      )}

      {state.selectedTool === 'shape' && (
        <div className="fixed left-20 top-20 z-40 w-80 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
             Shape Settings
          </h3>
          <div className="space-y-5">
            <div>
              <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Shape</div>
            <div className="grid grid-cols-4 gap-2 max-h-52 overflow-y-auto pr-1">
                {SHAPE_OPTIONS.map((shapeId) => (
                  <button
                    key={shapeId}
                    type="button"
                    onClick={() => dispatch({ type: 'SET_SHAPE_TYPE', payload: { shapeType: shapeId } })}
                    className={`h-14 rounded-lg border transition-all flex items-center justify-center ${
                      state.shapeType === shapeId
                        ? 'border-primary bg-primary/20'
                        : 'border-white/10 bg-surface-variant hover:border-white/30'
                    }`}
                    aria-label={shapeId.replace('-', ' ')}
                  >
                      <svg width="32" height="32" viewBox="0 0 24 24">
                      <path
                        d={SHAPE_ICON_PATHS[shapeId] || 'M4 4h16v16H4z'}
                        fill="none"
                          stroke={state.shapeType === shapeId ? '#6366f1' : '#f8fafc'}
                          strokeWidth="1.5"
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Border Color</div>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={state.shapeStrokeColor}
                    onChange={(e) => dispatch({ type: 'SET_SHAPE_STROKE_COLOR', payload: { color: e.target.value } })}
                    className="w-9 h-9 rounded cursor-pointer bg-transparent border-0 p-0"
                  />
                  <span className="text-xs font-bold text-on-surface uppercase">{state.shapeStrokeColor}</span>
                </div>
              </div>
              <div>
                <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Border Size</div>
                <div className="grid grid-cols-4 gap-2">
                  {SHAPE_STROKE_SAMPLES.map((width) => (
                    <button
                      key={width}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_SHAPE_STROKE_WIDTH', payload: { width } })}
                      className={`h-10 rounded-lg border transition-all flex items-center justify-center ${
                        state.shapeStrokeWidth === width
                          ? 'bg-primary/15 border-primary'
                          : 'bg-surface-variant border-white/10 hover:border-white/30'
                      }`}
                    >
                      <svg width="28" height="20" viewBox="0 0 28 20" aria-hidden="true">
                        <rect
                          x="5"
                          y="4"
                          width="18"
                          height="12"
                          rx="2"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={width}
                          className={state.shapeStrokeWidth === width ? 'text-primary' : 'text-white'}
                        />
                      </svg>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <label className="flex items-center justify-between rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs font-bold text-on-surface cursor-pointer">
              <span>Fill Shape</span>
              <input
                type="checkbox"
                checked={state.shapeFillEnabled}
                onChange={(e) => dispatch({ type: 'SET_SHAPE_FILL_ENABLED', payload: { enabled: e.target.checked } })}
                className="accent-primary w-4 h-4"
              />
            </label>
            {state.shapeFillEnabled && (
              <div className="rounded-xl border border-white/10 bg-white/5 p-2">
                <div className="grid grid-cols-8 gap-1.5">
                  {SHAPE_FILL_SWATCHES.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_SHAPE_FILL_COLOR', payload: { color } })}
                      className={`h-5 w-5 rounded border transition-all ${
                        state.shapeFillColor === color ? 'border-white' : 'border-white/20'
                      }`}
                      style={{ backgroundColor: color }}
                      aria-label={`Select fill color ${color}`}
                    />
                  ))}
                  <label className="h-5 w-5 rounded border border-white/20 overflow-hidden cursor-pointer">
                    <input
                      type="color"
                      value={state.shapeFillColor}
                      onChange={(e) => dispatch({ type: 'SET_SHAPE_FILL_COLOR', payload: { color: e.target.value } })}
                      className="w-full h-full p-0 border-0 bg-transparent cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            )}
            <div className="text-[0.55rem] text-on-surface-variant/70 italic leading-relaxed">
              Drag on the active layer to place the selected shape. Border color defaults to black, and when fill is enabled the cursor switches into a paint-bucket style mode.
            </div>
          </div>
        </div>
      )}

      {(state.selectedTool === 'text' || !!editingTextLayer) && (
        <div className="fixed left-20 top-20 z-40 w-80 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
            Text Settings
          </h3>
          <div className="space-y-4">
            <p className="text-[0.6rem] text-on-surface-variant leading-relaxed">
              Drag on canvas to create a text frame, then double-click the text to edit.
            </p>
            {panelTextLayer && (
              <>
                <div>
                  <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Text</div>
                  <textarea
                    value={panelTextLayer.text || ''}
                    onChange={(e) => {
                      const content = e.target.value;
                      dispatch({ type: 'SET_TEXT_CONTENT', payload: { content } });
                      updateActiveTextStyleLive({ text: content });
                      textDirtyRef.current = true;
                      scheduleTextCommit();
                    }}
                    onBlur={commitTextChangeNow}
                    onKeyUp={(e) => {
                      if (e.key === 'Enter') {
                        commitTextChangeNow();
                      }
                    }}
                    className="w-full h-20 rounded-lg bg-surface-variant border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-primary/70"
                    style={{
                      direction: panelTextLayer.textDirection || 'ltr',
                      textAlign: panelTextLayer.textAlign || 'left',
                    }}
                  />
                </div>
                <div>
                  <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Font</div>
                  <select
                    value={panelTextLayer.fontFamily || 'Inter'}
                    onChange={(e) => {
                      const fontFamily = e.target.value;
                      const nextFontMeta = getFontMeta(fontFamily);
                      const autoRtl = nextFontMeta.isUrdu;
                      dispatch({ type: 'SET_TEXT_FONT_FAMILY', payload: { fontFamily } });
                      if (autoRtl) {
                        dispatch({ type: 'SET_TEXT_RTL_ENABLED', payload: { enabled: true } });
                      }
                      updateActiveTextStyle({
                        fontFamily,
                        textDirection: autoRtl ? 'rtl' : panelTextLayer.textDirection || 'ltr',
                        textAlign: autoRtl ? 'right' : panelTextLayer.textAlign || 'left',
                      });
                    }}
                    className="w-full rounded-lg bg-surface-variant border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-primary/70"
                  >
                    <optgroup label="Standard Fonts">
                      {TEXT_FONT_OPTIONS.filter((font) => font.group === 'Standard').map((font) => (
                        <option key={font.family} value={font.family} style={{ fontFamily: `"${font.family}", sans-serif` }}>
                          {font.label}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Urdu Fonts">
                      {TEXT_FONT_OPTIONS.filter((font) => font.group === 'Urdu Fonts').map((font) => (
                        <option key={font.family} value={font.family} style={{ fontFamily: `"${font.family}", sans-serif` }}>
                          {font.label}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                </div>
                <label className="flex items-center justify-between rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs font-bold text-on-surface cursor-pointer">
                  <span>RTL Support</span>
                  <input
                    type="checkbox"
                    checked={(panelTextLayer.textDirection || 'ltr') === 'rtl'}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      dispatch({ type: 'SET_TEXT_RTL_ENABLED', payload: { enabled } });
                      updateActiveTextStyle({
                        textDirection: enabled ? 'rtl' : 'ltr',
                        textAlign: enabled ? 'right' : 'left',
                      });
                    }}
                    className="accent-primary w-4 h-4"
                  />
                </label>
                <div>
                  <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Size</div>
                  <div className="grid grid-cols-[1fr_88px] gap-2">
                    <select
                      value={TEXT_SIZE_OPTIONS.includes(Number(panelTextLayer.fontSize)) ? Number(panelTextLayer.fontSize) : ''}
                      onChange={(e) => {
                        const size = parseInt(e.target.value, 10);
                        if (!Number.isNaN(size)) {
                          dispatch({ type: 'SET_TEXT_FONT_SIZE', payload: { size } });
                          updateActiveTextStyle({ fontSize: size });
                        }
                      }}
                      className="rounded-lg bg-surface-variant border border-white/10 px-3 py-2 text-sm text-white outline-none focus:border-primary/70"
                    >
                      <option value="">Custom</option>
                      {TEXT_SIZE_OPTIONS.map((size) => (
                        <option key={size} value={size}>{size}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={panelTextLayer.fontSize || 48}
                      onChange={(e) => {
                        const size = parseInt(e.target.value, 10);
                        if (!Number.isNaN(size)) {
                          dispatch({ type: 'SET_TEXT_FONT_SIZE', payload: { size } });
                          updateActiveTextStyle({ fontSize: size });
                        }
                      }}
                      className="rounded-lg bg-surface-variant border border-white/10 px-3 py-2 text-sm text-white outline-none no-spinners focus:border-primary/70"
                    />
                  </div>
                </div>
                <div>
                  <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Color</div>
                  <div className="flex items-center gap-2">
                    {TEXT_COLOR_SWATCHES.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          dispatch({ type: 'SET_TEXT_COLOR', payload: { color } });
                          updateActiveTextStyle({ textColor: color });
                        }}
                        className={`w-6 h-6 rounded border ${panelTextLayer.textColor === color ? 'border-primary' : 'border-white/20'}`}
                        style={{ backgroundColor: color }}
                        aria-label={`Set text color ${color}`}
                      />
                    ))}
                    <label className="ml-1 inline-flex items-center gap-2 px-2 py-1 rounded-lg border border-white/20 text-[0.6rem] font-bold text-on-surface cursor-pointer">
                      Picker
                      <input
                        type="color"
                        value={panelTextLayer.textColor || '#ffffff'}
                        onChange={(e) => {
                          const color = e.target.value;
                          dispatch({ type: 'SET_TEXT_COLOR', payload: { color } });
                          updateActiveTextStyle({ textColor: color });
                        }}
                        className="w-5 h-5 p-0 border-0 bg-transparent cursor-pointer"
                      />
                    </label>
                  </div>
                </div>
                <p className="text-[0.55rem] text-on-surface-variant/70 italic leading-relaxed">
                  Double-click text on canvas to edit inline. Drag to move and use all 8 resize points for transform.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {state.selectedTool === 'crop' && (
        <div className="fixed left-20 top-20 z-40 w-72 glass-panel p-4 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.5)] border border-white/5">
          <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
             Crop
          </h3>
          <div className="space-y-4">
            <p className="text-[0.65rem] text-on-surface-variant leading-relaxed">
              Drag on the canvas to crop only the active layer. Parent canvas size and aspect ratio stay unchanged.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCropMode('square')}
                className={`py-2 text-xs font-bold rounded-lg border ${cropMode === 'square' ? 'bg-primary text-white border-primary' : 'bg-surface-variant text-on-surface border-white/10'}`}
              >
                Square
              </button>
              <button
                type="button"
                onClick={() => setCropMode('circle')}
                className={`py-2 text-xs font-bold rounded-lg border ${cropMode === 'circle' ? 'bg-primary text-white border-primary' : 'bg-surface-variant text-on-surface border-white/10'}`}
              >
                Circle
              </button>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[0.65rem] font-bold tracking-wide text-on-surface">
              {cropRect
                ? `${cropRect.width} × ${cropRect.height} px`
                : 'No crop selected'}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCancelCrop}
                className="flex-1 py-2 text-xs font-bold rounded-lg border border-white/10 bg-surface-variant text-on-surface"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleApplyCrop}
                disabled={!cropRect}
                className="flex-1 py-2 text-xs font-bold rounded-lg bg-primary text-white disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Apply Crop
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="ml-16 mt-14 h-[calc(100vh-3.5rem)] relative flex min-h-0 bg-background overflow-hidden" aria-labelledby="app-title">
        
        {showExportOptions && (
          <div className="absolute top-20 right-8 z-40 w-80 glass-panel rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.6)] border border-white/10 p-5">
            <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase mb-4">
              Export Options
            </h3>
            <div className="space-y-4">
              <div>
                <div className="text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">Format</div>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setExportFormat('png')} className={`py-2 text-xs font-bold rounded-lg border ${exportFormat === 'png' ? 'bg-primary text-white border-primary' : 'bg-surface-variant text-on-surface border-white/10'}`}>PNG</button>
                  <button onClick={() => setExportFormat('jpeg')} className={`py-2 text-xs font-bold rounded-lg border ${exportFormat === 'jpeg' ? 'bg-primary text-white border-primary' : 'bg-surface-variant text-on-surface border-white/10'}`}>JPEG</button>
                </div>
              </div>
              {exportFormat === 'jpeg' && (
                <div>
                  <div className="flex justify-between text-[0.6rem] font-bold text-on-surface-variant mb-2 tracking-tighter uppercase">
                    <span>JPEG Quality</span>
                    <span>{exportQuality}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={exportQuality}
                    onChange={(e) => setExportQuality(parseInt(e.target.value, 10))}
                    className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              )}
              <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-[0.62rem] text-on-surface-variant">
                Export uses full document resolution: {state.documentSize.width} × {state.documentSize.height}px
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowExportOptions(false)} className="flex-1 py-2 text-xs font-bold rounded-lg border border-white/10 bg-surface-variant text-on-surface">Cancel</button>
                <button onClick={() => handleExport({ format: exportFormat, quality: exportQuality })} className="flex-1 py-2 text-xs font-bold rounded-lg bg-primary text-white">Export</button>
              </div>
            </div>
          </div>
        )}

        {/* Central Canvas with Pointer Drag Logic */}
        <section 
          className="flex-1 min-h-0 min-w-0 relative overflow-hidden flex flex-col transparency-grid touch-none"
          style={sectionCursorStyle}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          aria-label="Canvas workspace"
        >
          <div
            ref={workAreaRef}
            className="flex-1 min-h-0 w-full flex items-center justify-center p-12 box-border"
          >
          <div
            ref={compositorRef}
            className="relative shrink-0 shadow-[0_60px_120px_-20px_rgba(0,0,0,1)] border border-white/10 rounded-sm overflow-hidden bg-transparent group pointer-events-none"
            style={{
              width: compositorWidthPx,
              height: compositorHeightPx,
            }}
          >
            {state.layerStack.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center p-8 text-center">
                <p className="text-sm font-medium text-on-surface-variant max-w-xs">
                  Upload an image to add a layer. The empty artboard starts at a 1.19:1 ratio and the first image sets the document ratio.
                </p>
              </div>
            )}

            {state.layerStack.slice().reverse().map(layer => {
              const isDrawingLayer = state.activeLayerId === layer.id && ['brush', 'blur', 'heal', 'eraser', 'shape'].includes(state.selectedTool);
              const showSelectionOutline =
                (state.selectedTool === 'select' || state.selectedTool === 'text') && state.activeLayerId === layer.id;
              const isTextLayer = layer.type === 'text';
              const visuals = getLayerVisualEffects(layer);
              const textBaseWidth = Math.max(1, layer.baseWidth || layer.width || 1);
              const textBaseHeight = Math.max(1, layer.baseHeight || layer.height || 1);
              const textFontSize = Math.max(1, Number(layer.fontSize) || 48);
              const textLineHeight = textFontSize * 1.2;
              const textDirection = layer.textDirection || 'ltr';
              const textAlign = layer.textAlign || (textDirection === 'rtl' ? 'right' : 'left');
              const textAnchor = textAlign === 'right' ? 'end' : 'start';
              const textX = textAlign === 'right' ? textBaseWidth - TEXT_BOX_PADDING : TEXT_BOX_PADDING;
              const wrappedTextLines = isTextLayer
                ? wrapTextLines(
                    layer.text || 'Double-click to Edit',
                    layer.fontFamily || 'Inter',
                    textFontSize,
                    Math.max(1, textBaseWidth - TEXT_BOX_PADDING * 2),
                  )
                : [];
              const textMaxLines = Math.max(1, Math.floor(Math.max(1, textBaseHeight - TEXT_BOX_PADDING * 2) / textLineHeight));
              return (
                <React.Fragment key={layer.id}>
                  <div
                    className="absolute pointer-events-none"
                    style={{
                      left: (layer.x || 0) * displayScale,
                      top: (layer.y || 0) * displayScale,
                      width: Math.max(1, layer.width || docW) * displayScale,
                      height: Math.max(1, layer.height || docH) * displayScale,
                      opacity: layer.opacity / 100,
                      display: layer.isVisible ? 'block' : 'none',
                      mixBlendMode: getBlendMode(layer.blendMode).css,
                      filter: visuals.filterCss,
                      transform: 'translateZ(0)',
                      willChange: 'filter',
                      transition: isDragging ? 'none' : 'opacity 0.2s',
                      boxShadow: showSelectionOutline
                        ? 'inset 0 0 0 2px rgba(99, 102, 241, 0.85)'
                        : 'none',
                    }}
                  >
                    {!isTextLayer && (
                      <img 
                          alt={layer.name || 'Editor layer'} 
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        src={layer.imageData}
                          loading="lazy"
                          decoding="async"
                        style={{ display: isDrawingLayer && state.selectedTool !== 'brush' ? 'none' : 'block' }}
                      />
                    )}
                    {isDrawingLayer && !isTextLayer && (
                      <canvas
                        ref={drawingCanvasRef}
                        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                      />
                    )}
                    {isTextLayer && (
                      <svg
                        className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
                        viewBox={`0 0 ${textBaseWidth} ${textBaseHeight}`}
                        preserveAspectRatio="none"
                      >
                        <defs>
                          <clipPath id={`text-clip-${layer.id}`}>
                            <rect x="0" y="0" width={textBaseWidth} height={textBaseHeight} />
                          </clipPath>
                        </defs>
                        <text
                          x={textX}
                          y={TEXT_BOX_PADDING}
                          fill={layer.textColor || '#ffffff'}
                          fontFamily={`"${layer.fontFamily || 'Inter'}", sans-serif`}
                          fontSize={textFontSize}
                          fontWeight="600"
                          textAnchor={textAnchor}
                          direction={textDirection}
                          clipPath={`url(#text-clip-${layer.id})`}
                          style={{ whiteSpace: 'pre', unicodeBidi: 'plaintext' }}
                        >
                          {wrappedTextLines.slice(0, textMaxLines).map((line, index) => (
                            <tspan
                              key={`${layer.id}-line-${index}`}
                              x={textX}
                              dy={index === 0 ? `${textFontSize}px` : `${textLineHeight}px`}
                            >
                              {line || ' '}
                            </tspan>
                          ))}
                        </text>
                      </svg>
                    )}
                    {visuals.overlays.map((overlay, idx) => (
                      <div
                        key={`${layer.id}-overlay-${idx}`}
                        className="absolute inset-0 pointer-events-none"
                        style={
                          overlay.type === 'flat'
                            ? {
                                backgroundColor: overlay.color,
                                mixBlendMode: overlay.blendMode,
                              }
                            : {
                                background: `radial-gradient(circle at 50% 50%, rgba(0,0,0,0) 35%, rgba(0,0,0,${(
                                  overlay.strength * 0.55
                                ).toFixed(3)}) 100%)`,
                                mixBlendMode: 'multiply',
                              }
                        }
                      />
                    ))}
                  </div>
                </React.Fragment>
              );
            })}

            {editingTextLayer && editingTextLayerId === editingTextLayer.id && editingTextLayer.isVisible && (
              <textarea
                ref={inlineEditorRef}
                value={editingTextLayer.text || ''}
                dir={editingTextLayer.textDirection || 'ltr'}
                onChange={(e) => {
                  const content = e.target.value;
                  dispatch({ type: 'SET_TEXT_CONTENT', payload: { content } });
                  updateActiveTextStyleLive({ text: content });
                  textDirtyRef.current = true;
                  scheduleTextCommit();
                }}
                onKeyUp={(e) => {
                  if (e.key === 'Enter') {
                    commitTextChangeNow();
                  }
                }}
                onBlur={() => {
                  commitTextChangeNow();
                  setEditingTextLayerId(null);
                }}
                onPointerDown={(e) => e.stopPropagation()}
                wrap="soft"
                className="absolute z-20 bg-black/35 border border-primary/70 rounded px-2 py-1 text-white outline-none resize-none"
                style={{
                  left: (editingTextLayer.x || 0) * displayScale,
                  top: (editingTextLayer.y || 0) * displayScale,
                  width: Math.max(12, editingTextLayer.width || 12) * displayScale,
                  height: Math.max(12, editingTextLayer.height || 12) * displayScale,
                  fontFamily: `"${editingTextLayer.fontFamily || 'Inter'}", sans-serif`,
                  fontSize: `${Math.max(
                    1,
                    (Number(editingTextLayer.fontSize) || 48) *
                      ((editingTextLayer.height || 1) / Math.max(1, editingTextLayer.baseHeight || editingTextLayer.height || 1))
                  ) * displayScale}px`,
                  lineHeight: 1.2,
                  whiteSpace: 'pre-wrap',
                  overflowWrap: 'break-word',
                  wordBreak: 'break-word',
                  overflow: 'hidden',
                  direction: editingTextLayer.textDirection || 'ltr',
                  textAlign: editingTextLayer.textAlign || 'left',
                }}
              />
            )}

            {(state.selectedTool === 'select' || state.selectedTool === 'text') && activeLayer && activeLayer.isVisible && (
              <div
                className="absolute pointer-events-none"
                style={{
                  left: (activeLayer.x || 0) * displayScale,
                  top: (activeLayer.y || 0) * displayScale,
                  width: Math.max(1, activeLayer.width || docW) * displayScale,
                  height: Math.max(1, activeLayer.height || docH) * displayScale,
                }}
              >
                {[
                  { key: 'nw', className: '-left-1.5 -top-1.5 cursor-nwse-resize' },
                  { key: 'n', className: 'left-1/2 -translate-x-1/2 -top-1.5 cursor-ns-resize' },
                  { key: 'ne', className: '-right-1.5 -top-1.5 cursor-nesw-resize' },
                  { key: 'e', className: '-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                  { key: 'sw', className: '-left-1.5 -bottom-1.5 cursor-nesw-resize' },
                  { key: 's', className: 'left-1/2 -translate-x-1/2 -bottom-1.5 cursor-ns-resize' },
                  { key: 'se', className: '-right-1.5 -bottom-1.5 cursor-nwse-resize' },
                  { key: 'w', className: '-left-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize' },
                ].map((handle) => (
                  <button
                    key={handle.key}
                    type="button"
                    data-resize-handle={handle.key}
                    className={`absolute ${handle.className} pointer-events-auto w-3 h-3 rounded-sm bg-primary border border-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)]`}
                    aria-label={`Resize layer from ${handle.key}`}
                  />
                ))}
              </div>
            )}

            {cropRect && state.selectedTool === 'crop' && (
              <div
                className={`absolute border-2 border-primary bg-primary/10 pointer-events-none ${cropMode === 'circle' ? 'rounded-full' : ''}`}
                style={{
                  left: cropRect.x * displayScale,
                  top: cropRect.y * displayScale,
                  width: cropRect.width * displayScale,
                  height: cropRect.height * displayScale,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.45)',
                }}
              >
                <div className="absolute -top-7 left-0 px-2 py-1 rounded bg-black/80 text-[11px] font-bold text-white whitespace-nowrap">
                  {cropRect.width} × {cropRect.height}
                </div>
              </div>
            )}

            {textPlacementRect && state.selectedTool === 'text' && (
              <div
                className="absolute border-2 border-emerald-400/90 bg-emerald-500/10 pointer-events-none"
                style={{
                  left: textPlacementRect.x * displayScale,
                  top: textPlacementRect.y * displayScale,
                  width: textPlacementRect.width * displayScale,
                  height: textPlacementRect.height * displayScale,
                }}
              >
                <div className="absolute -top-7 left-0 px-2 py-1 rounded bg-black/80 text-[11px] font-bold text-white whitespace-nowrap">
                  Text: {textPlacementRect.width} × {textPlacementRect.height}
                </div>
              </div>
            )}

            <div className="absolute inset-0 pointer-events-none ring-1 ring-inset ring-white/10"></div>
            
            {isProcessing && (
              <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm pointer-events-none">
                 <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-[0_0_15px_rgba(99,102,241,0.5)]"></div>
                 <span className="mt-4 font-bold text-primary tracking-widest text-sm drop-shadow-md lg:text-base">
                   {progress > 0 ? `PROCESSING WASM... ${progress}%` : 'INITIALIZING WASM...'}
                 </span>
              </div>
            )}
          </div>
          </div>
          
          <div className="absolute bottom-6 right-6 flex items-center gap-3 p-2 glass-panel rounded-xl shadow-xl">
            <button
              type="button"
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              onClick={() => setWorkspaceZoom((z) => Math.max(0.25, Math.round((z - 0.1) * 100) / 100))}
              aria-label="Zoom out"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-on-surface w-12 text-center tabular-nums">
              {Math.round(workspaceZoom * 100)}%
            </span>
            <button
              type="button"
              className="p-1.5 hover:bg-white/10 rounded-lg transition-colors"
              onClick={() => setWorkspaceZoom((z) => Math.min(4, Math.round((z + 0.1) * 100) / 100))}
              aria-label="Zoom in"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </section>

        {/* Right Panel (Layers) */}
        <aside className="w-80 glass-panel border-l border-white/5 flex flex-col shadow-[-10px_0_30px_rgba(0,0,0,0.3)] select-none" aria-label="Layers and adjustments">
          <div className="p-5 flex items-center justify-between">
            <h3 className="font-headline font-extrabold text-[0.7rem] tracking-[0.2em] text-on-surface-variant uppercase">LAYERS</h3>
            <div className="flex">
              <label className="p-1.5 hover:text-primary transition-colors hover:bg-primary/5 rounded-lg cursor-pointer">
                <PlusSquare className="w-4 h-4" />
                <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
              </label>
            </div>
          </div>
          <div className="flex-grow overflow-y-auto px-4 pb-4 space-y-2">
            
            {state.layerStack.map((layer) => {
              const isActive = state.activeLayerId === layer.id;
              return (
                <div 
                  key={layer.id}
                  onClick={() => dispatch({ type: 'SET_ACTIVE_LAYER', payload: { id: layer.id } })}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isActive}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      dispatch({ type: 'SET_ACTIVE_LAYER', payload: { id: layer.id } });
                    }
                  }}
                  className={`group p-3 rounded-xl transition-all cursor-pointer ${
                    isActive 
                      ? 'bg-primary/10 border-2 border-primary shadow-[0_0_15px_rgba(99,102,241,0.3)] ring-2 ring-primary/40' 
                      : 'hover:bg-white/5 border-2 border-transparent hover:border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <button 
                      type="button"
                      onClick={(e) => { e.stopPropagation(); dispatch({ type: 'TOGGLE_VISIBILITY', payload: { id: layer.id }}); }} 
                      aria-label={`${layer.isVisible ? 'Hide' : 'Show'} ${layer.name}`}
                      className={isActive ? "text-primary flex-none" : "text-on-surface-variant hover:text-white flex-none"}
                    >
                      {layer.isVisible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                    <span 
                      className={`text-xs flex-grow truncate ${isActive ? 'text-primary font-bold' : 'text-on-surface-variant font-medium'}`}
                    >
                      {layer.name}
                    </span>
                    <div className="flex flex-col gap-1 mx-1 ml-auto">
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); dispatch({ type: 'REORDER_LAYER', payload: { id: layer.id, direction: -1 } }) }} 
                        aria-label={`Move ${layer.name} up`}
                        className="hover:text-primary text-on-surface-variant bg-white/5 rounded"
                      >
                        <ChevronUp className="w-3 h-3" />
                      </button>
                      <button 
                        type="button"
                        onClick={(e) => { e.stopPropagation(); dispatch({ type: 'REORDER_LAYER', payload: { id: layer.id, direction: 1 } }) }} 
                        aria-label={`Move ${layer.name} down`}
                        className="hover:text-primary text-on-surface-variant bg-white/5 rounded"
                      >
                        <ChevronDown className="w-3 h-3" />
                      </button>
                    </div>
                    <button 
                      type="button"
                      onClick={(e) => { e.stopPropagation(); dispatch({ type: 'DELETE_LAYER', payload: { id: layer.id } }) }} 
                      aria-label={`Delete ${layer.name}`}
                      className="mx-1 hover:text-red-400 text-on-surface-variant bg-white/5 rounded p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {layer.type === 'text' ? (
                      <Type className={`w-4 h-4 flex-none ${isActive ? 'text-primary' : 'text-on-surface-variant'}`} />
                    ) : (
                      <ImageIcon className={`w-4 h-4 flex-none ${isActive ? 'text-primary' : 'text-on-surface-variant'}`} />
                    )}
                  </div>
                  <div className="relative h-1 bg-surface-variant rounded-full overflow-hidden">
                    <div className={`absolute inset-y-0 left-0 ${isActive ? 'bg-primary' : 'bg-zinc-600'} rounded-full`} style={{ width: `${layer.opacity}%` }}></div>
                  </div>
                </div>
              );
            })}

            <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3 space-y-3">
              <div className="text-[0.62rem] uppercase tracking-widest text-on-surface-variant font-bold">Filters</div>
              <div className="grid grid-cols-2 gap-2">
                {FILTER_PRESETS.map((preset) => {
                  const selected = (activeLayer?.filterPreset || 'none') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={!activeLayer}
                      onClick={() => applyFilterToActiveLayer(preset.id)}
                      className={`rounded-lg border p-1.5 text-left transition-all ${
                        selected ? 'border-primary bg-primary/15' : 'border-white/10 hover:border-white/20 hover:bg-white/5'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                    >
                      <div className="relative w-full h-10 rounded overflow-hidden border border-white/10 bg-zinc-800">
                        {activeLayer?.imageData ? (
                          <img
                            src={activeLayer.imageData}
                            alt=""
                            className="absolute inset-0 w-full h-full object-cover"
                            style={{ filter: preset.css, transform: 'translateZ(0)', willChange: 'filter' }}
                          />
                        ) : (
                          <div className="absolute inset-0 bg-gradient-to-br from-zinc-700 to-zinc-500" />
                        )}
                        {preset.overlay && (
                          <div
                            className="absolute inset-0 pointer-events-none"
                            style={{ backgroundColor: preset.overlay.color, mixBlendMode: preset.overlay.blendMode }}
                          />
                        )}
                      </div>
                      <div className={`mt-1 text-[0.62rem] font-semibold truncate ${selected ? 'text-primary' : 'text-on-surface'}`}>
                        {preset.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/5 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[0.62rem] uppercase tracking-widest text-on-surface-variant font-bold">Adjust</span>
                <button
                  type="button"
                  disabled={!activeLayer}
                  onClick={() => setActiveLayerAdjustment('enhance', activeAdjustments.enhance >= 50 ? 0 : 100, { commit: true })}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold border transition-all ${
                    activeAdjustments.enhance >= 50
                      ? 'bg-primary/20 border-primary text-primary'
                      : 'bg-surface-variant border-white/10 text-on-surface-variant'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {activeAdjustments.enhance >= 50 ? 'Auto' : 'Original'}
                </button>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[0.58rem] uppercase tracking-wide text-on-surface-variant">
                  <span>Gaussian Blur</span>
                  <span className="font-bold text-on-surface">{activeGaussianBlur.toFixed(1)}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="20"
                  step="0.1"
                  value={activeGaussianBlur}
                  disabled={!activeLayer}
                  onPointerDown={() => {
                    gaussianBlurStartRef.current = activeGaussianBlur;
                  }}
                  onChange={(e) => setActiveLayerGaussianBlur(parseFloat(e.target.value))}
                  onPointerUp={(e) => {
                    const next = parseFloat(e.currentTarget.value);
                    if (Math.abs(next - gaussianBlurStartRef.current) > 0.001) {
                      setActiveLayerGaussianBlur(next, { commit: true });
                    }
                  }}
                  className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                />
              </div>

              {ADJUST_SLIDERS.map((slider) => (
                <div key={slider.key} className="space-y-1">
                  <div className="flex items-center justify-between text-[0.58rem] uppercase tracking-wide text-on-surface-variant">
                    <span>{slider.label}</span>
                    <span className="font-bold text-on-surface">{activeAdjustments[slider.key] || 0}</span>
                  </div>
                  <input
                    type="range"
                    min="-100"
                    max="100"
                    value={activeAdjustments[slider.key] || 0}
                    disabled={!activeLayer}
                    onPointerDown={() => {
                      adjustmentStartRef.current[slider.key] = activeAdjustments[slider.key] || 0;
                    }}
                    onChange={(e) => setActiveLayerAdjustment(slider.key, parseInt(e.target.value, 10))}
                    onPointerUp={(e) => {
                      const next = parseInt(e.currentTarget.value, 10);
                      const start = adjustmentStartRef.current[slider.key];
                      if (Number.isFinite(next) && next !== start) {
                        setActiveLayerAdjustment(slider.key, next, { commit: true });
                      }
                    }}
                    className="w-full accent-primary h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </div>
              ))}
            </div>
          </div>
          
          <div className="mt-auto border-t border-white/5 p-5 glass-panel bg-surface/50">
            <div className="flex items-center justify-between mb-5">
              <span className="text-[0.65rem] uppercase tracking-widest font-bold text-on-surface-variant">Blend Mode</span>
              <div className="relative">
                <select
                  value={activeLayer?.blendMode || 'Normal'}
                  disabled={!activeLayer}
                  onChange={(e) => setActiveLayerBlendMode(e.target.value)}
                  className="appearance-none text-xs font-bold text-on-surface bg-zinc-800/60 pl-3 pr-7 py-1.5 rounded-lg border border-white/10 outline-none focus:border-primary/70 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {BLEND_MODE_OPTIONS.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3 h-3 text-on-surface-variant absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
            <div className="space-y-5">
              <div>
                <div className="flex justify-between text-[0.6rem] font-bold text-on-surface-variant mb-3 tracking-tighter uppercase">
                  <span>Opacity</span>
                  <span>{activeLayer ? activeLayer.opacity : '100'}%</span>
                </div>
                <div className="relative h-6 flex items-center w-full group/slider">
                  <input 
                    type="range" min="0" max="100" 
                    value={activeLayer ? activeLayer.opacity : 100}
                    disabled={!activeLayer}
                    onChange={(e) => dispatch({ type: 'UPDATE_OPACITY', payload: { opacity: parseInt(e.target.value) } })}
                    className="absolute z-10 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
                  />
                  <div className="h-1 bg-surface-variant w-full relative rounded-full pointer-events-none group-active/slider:-translate-y-[0.5px] transition-transform">
                    <div className="absolute h-full bg-primary rounded-full" style={{ width: `${activeLayer ? activeLayer.opacity : 100}%` }}></div>
                    <div 
                      className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full ring-4 ring-primary/20 shadow-[0_0_10px_rgba(0,0,0,0.5)] bg-clip-padding" 
                      style={{ left: `${activeLayer ? activeLayer.opacity : 100}%`, transform: 'translate(-50%, -50%)' }}
                    ></div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  disabled={!activeLayer}
                  onClick={resetActiveLayerAdjustments}
                  className="w-full py-2.5 bg-surface-variant hover:bg-zinc-700 disabled:opacity-50 disabled:cursor-not-allowed text-[0.65rem] font-bold uppercase tracking-widest text-on-surface rounded-lg transition-all border border-white/5"
                >
                  Reset Adjustments
                </button>
                <button
                  onClick={handleResetProject}
                  className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-[0.65rem] font-bold uppercase tracking-widest text-on-surface rounded-lg transition-all border border-white/10"
                >
                  Reset Project
                </button>
              </div>
            </div>
          </div>
        </aside>
      </main>

    </>
  );
}
