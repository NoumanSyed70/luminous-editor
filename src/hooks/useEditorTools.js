import { useState, useRef, useEffect } from 'react';
import { useEditorState, useEditorDispatch } from '../EditorContext';

// ═══════════════════════════════════════════════════════════════════
// Patch-Based Spot Healing Algorithm
// ═══════════════════════════════════════════════════════════════════
// 1. During the stroke we collect all painted pixel coordinates into a mask.
// 2. On mouseUp we:
//    a) Read the full canvas via getImageData.
//    b) Find a nearby source patch whose boundary best matches the
//       clean pixels just outside the painted mask.
//    c) Copy that nearby patch into the masked region.
//    d) Feather the boundary so the repair merges with its surroundings.
// This behaves much more like a spot-heal than a straight color blur.
// ═══════════════════════════════════════════════════════════════════

export function useEditorTools(activeLayer, drawingCanvasRef, onCanvasReady = () => {}) {
  const state = useEditorState();
  const dispatch = useEditorDispatch();
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawingContext, setDrawingContext] = useState(null);
  const lastPosRef = useRef(null);
  const rAF_Id = useRef(null);
  const shapeStartRef = useRef(null);
  const baseImageDataRef = useRef(null);
  const brushStrokeCanvasRef = useRef(null);
  const brushStrokeCtxRef = useRef(null);

  // Mask: collects every pixel coordinate the heal brush touches
  const healMaskRef = useRef(new Set());
  const DEFAULT_LAYER_ADJUSTMENTS = {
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

  // Initialize canvas when activeLayer or tool changes
  useEffect(() => {
    if (!activeLayer || !activeLayer.imageData || !['brush', 'heal', 'eraser', 'shape', 'blur'].includes(state.selectedTool)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const cvs = drawingCanvasRef.current;
      if (!cvs) return;
      cvs.width = img.naturalWidth;
      cvs.height = img.naturalHeight;
      const ctx = cvs.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      if (state.selectedTool === 'brush') {
        // Brush strokes are isolated stickers; keep preview canvas transparent.
        baseImageDataRef.current = null;
      } else {
        ctx.drawImage(img, 0, 0);
        baseImageDataRef.current = ctx.getImageData(0, 0, cvs.width, cvs.height);
      }
      brushStrokeCanvasRef.current = null;
      brushStrokeCtxRef.current = null;
      setDrawingContext(ctx);
      if (onCanvasReady) onCanvasReady(cvs);
    };
    img.src = activeLayer.imageData;
  }, [activeLayer?.imageData, activeLayer?.id, state.selectedTool]);

  // ─── Screen → bitmap pixels (object-contain letterboxing inside the canvas element) ───
  function getCanvasCoords(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    const cw = canvas.width;
    const ch = canvas.height;
    if (cw <= 0 || ch <= 0) return { x: 0, y: 0 };
    const scale = Math.min(rect.width / cw, rect.height / ch);
    const drawW = cw * scale;
    const drawH = ch * scale;
    const offsetX = (rect.width - drawW) / 2;
    const offsetY = (rect.height - drawH) / 2;
    const lx = e.clientX - rect.left - offsetX;
    const ly = e.clientY - rect.top - offsetY;
    return {
      x: Math.max(0, Math.min(cw, lx / scale)),
      y: Math.max(0, Math.min(ch, ly / scale)),
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // BRUSH TOOL — completely independent, uses brushSize / brushColor
  // ═══════════════════════════════════════════════════════════════════
  const handleBrushStroke = (ctx, coords, isMoving) => {
    const size = parseInt(state.brushSize) || 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = state.brushColor;
    ctx.strokeStyle = state.brushColor;
    ctx.shadowColor = state.brushType === 'soft' ? state.brushColor : 'transparent';
    ctx.shadowBlur = state.brushType === 'soft' ? size / 2 : 0;

    if (state.brushType === 'calligraphy') {
      ctx.shadowBlur = 0;
      const angle = -Math.PI / 4; // 45-degree slanted cut
      const tx = (size / 2) * Math.cos(angle);
      const ty = (size / 2) * Math.sin(angle);
      const x1 = lastPosRef.current ? lastPosRef.current.x : coords.x;
      const y1 = lastPosRef.current ? lastPosRef.current.y : coords.y;
      
      // Draw swept parallelogram across the stroke vector representing a flat chisel marker tip
      ctx.beginPath();
      ctx.moveTo(x1 - tx, y1 - ty);
      ctx.lineTo(coords.x - tx, coords.y - ty);
      ctx.lineTo(coords.x + tx, coords.y + ty);
      ctx.lineTo(x1 + tx, y1 + ty);
      ctx.closePath();
      ctx.fill();
    } else if (state.brushType === 'textured') {
      ctx.shadowBlur = 0;
      const x1 = lastPosRef.current ? lastPosRef.current.x : coords.x;
      const y1 = lastPosRef.current ? lastPosRef.current.y : coords.y;
      const dist = Math.hypot(coords.x - x1, coords.y - y1);
      const steps = Math.max(1, dist / 2);
      for (let i = 0; i <= steps; i++) {
        const t = steps === 0 ? 0 : i / steps;
        const x = x1 + (coords.x - x1) * t;
        const y = y1 + (coords.y - y1) * t;
        for (let j = 0; j < Math.max(1, size / 2); j++) {
           const jX = x + (Math.random() - 0.5) * size;
           const jY = y + (Math.random() - 0.5) * size;
           ctx.beginPath();
           ctx.arc(jX, jY, Math.random() * (size / 10 + 1), 0, Math.PI * 2);
           ctx.fill();
        }
      }
    } else {
      if (!isMoving || !lastPosRef.current) {
        ctx.beginPath();
        ctx.arc(coords.x, coords.y, size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
        ctx.lineTo(coords.x, coords.y);
        ctx.stroke();
      }
    }
  };

  // ═══════════════════════════════════════════════════════════════════
  // ERASER TOOL — paints transparency (destination-out)
  // ═══════════════════════════════════════════════════════════════════
  const handleEraserStroke = (ctx, coords, isMoving) => {
    const size = parseInt(state.eraserSize) || 1;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = size;
    ctx.globalCompositeOperation = 'destination-out';

    if (!isMoving || !lastPosRef.current) {
      ctx.beginPath();
      ctx.arc(coords.x, coords.y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  // ═══════════════════════════════════════════════════════════════════
  // BLUR TOOL — local gaussian blur brush for edge softening
  // ═══════════════════════════════════════════════════════════════════
  const applyBlurStamp = (ctx, cx, cy, radius, blurPx) => {
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;
    if (w <= 0 || h <= 0) return;
    const safeRadius = Math.max(1, radius);
    const safeBlur = Math.max(0.8, blurPx);
    const pad = Math.ceil(safeBlur * 3) + 2;
    const sx = Math.max(0, Math.floor(cx - safeRadius - pad));
    const sy = Math.max(0, Math.floor(cy - safeRadius - pad));
    const ex = Math.min(w, Math.ceil(cx + safeRadius + pad));
    const ey = Math.min(h, Math.ceil(cy + safeRadius + pad));
    const sw = Math.max(1, ex - sx);
    const sh = Math.max(1, ey - sy);
    const temp = document.createElement('canvas');
    temp.width = sw;
    temp.height = sh;
    const tempCtx = temp.getContext('2d');
    if (!tempCtx) return;
    tempCtx.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, safeRadius, 0, Math.PI * 2);
    ctx.clip();
    ctx.filter = `blur(${safeBlur.toFixed(2)}px)`;
    ctx.drawImage(temp, 0, 0, sw, sh, sx, sy, sw, sh);
    ctx.restore();
  };

  const handleBlurStroke = (ctx, coords, isMoving) => {
    const size = parseInt(state.blurSize, 10) || 28;
    const radius = Math.max(1, size / 2);
    const blurStrengthPx = Math.max(1.2, size / 7);
    const x1 = lastPosRef.current ? lastPosRef.current.x : coords.x;
    const y1 = lastPosRef.current ? lastPosRef.current.y : coords.y;
    const dist = Math.hypot(coords.x - x1, coords.y - y1);
    const steps = Math.max(1, Math.floor(dist / Math.max(2, radius * 0.4)));
    const drawSteps = isMoving ? steps : 1;
    for (let i = 0; i <= drawSteps; i++) {
      const t = drawSteps === 0 ? 0 : i / drawSteps;
      const px = x1 + (coords.x - x1) * t;
      const py = y1 + (coords.y - y1) * t;
      applyBlurStamp(ctx, px, py, radius, blurStrengthPx);
    }
  };

  const buildPolygonPath = (ctx, points) => {
    if (!points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.closePath();
  };

  const drawShapePath = (ctx, shapeType, start, end) => {
    const left = Math.min(start.x, end.x);
    const right = Math.max(start.x, end.x);
    const top = Math.min(start.y, end.y);
    const bottom = Math.max(start.y, end.y);
    let width = Math.max(1, right - left);
    let height = Math.max(1, bottom - top);
    let x = left;
    let y = top;
    const centerX = x + width / 2;
    const centerY = y + height / 2;
    const radius = Math.min(width, height) / 2;

    if (shapeType === 'square') {
      const size = Math.min(width, height);
      width = size;
      height = size;
      x = centerX - size / 2;
      y = centerY - size / 2;
    }

    if (shapeType === 'rectangle' || shapeType === 'square') {
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      return;
    }

    if (shapeType === 'line') {
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      return;
    }

    if (shapeType === 'oval') {
      ctx.beginPath();
      ctx.ellipse(centerX, centerY, width / 2, height / 2, 0, 0, Math.PI * 2);
      return;
    }

    if (shapeType === 'circle') {
      const circleSize = Math.min(width, height);
      const circleX = centerX - circleSize / 2;
      const circleY = centerY - circleSize / 2;
      ctx.beginPath();
      ctx.arc(circleX + circleSize / 2, circleY + circleSize / 2, circleSize / 2, 0, Math.PI * 2);
      return;
    }

    if (shapeType === 'diamond') {
      buildPolygonPath(ctx, [
        { x: centerX, y },
        { x: x + width, y: centerY },
        { x: centerX, y: y + height },
        { x, y: centerY },
      ]);
      return;
    }

    if (shapeType === 'triangle') {
      buildPolygonPath(ctx, [
        { x: centerX, y },
        { x: x + width, y: y + height },
        { x, y: y + height },
      ]);
      return;
    }

    if (shapeType === 'cross') {
      const armW = width * 0.32;
      const armH = height * 0.32;
      buildPolygonPath(ctx, [
        { x: centerX - armW / 2, y },
        { x: centerX + armW / 2, y },
        { x: centerX + armW / 2, y: centerY - armH / 2 },
        { x: x + width, y: centerY - armH / 2 },
        { x: x + width, y: centerY + armH / 2 },
        { x: centerX + armW / 2, y: centerY + armH / 2 },
        { x: centerX + armW / 2, y: y + height },
        { x: centerX - armW / 2, y: y + height },
        { x: centerX - armW / 2, y: centerY + armH / 2 },
        { x, y: centerY + armH / 2 },
        { x, y: centerY - armH / 2 },
        { x: centerX - armW / 2, y: centerY - armH / 2 },
      ]);
      return;
    }

    if (shapeType === 'parallelogram') {
      const skew = width * 0.2;
      buildPolygonPath(ctx, [
        { x: x + skew, y },
        { x: x + width, y },
        { x: x + width - skew, y: y + height },
        { x, y: y + height },
      ]);
      return;
    }

    if (shapeType === 'heart') {
      ctx.beginPath();
      ctx.moveTo(centerX, y + height);
      ctx.bezierCurveTo(x - width * 0.1, y + height * 0.7, x, y + height * 0.25, centerX, y + height * 0.38);
      ctx.bezierCurveTo(x + width, y + height * 0.25, x + width * 1.1, y + height * 0.7, centerX, y + height);
      ctx.closePath();
      return;
    }
    if (shapeType === 'thought-sky') {
      const l = x;
      const t = y;
      const w = width;
      const h = height;
      ctx.beginPath();
      ctx.moveTo(l + w * 0.18, t + h * 0.74);
      ctx.bezierCurveTo(l + w * 0.05, t + h * 0.7, l + w * 0.02, t + h * 0.5, l + w * 0.12, t + h * 0.36);
      ctx.bezierCurveTo(l + w * 0.12, t + h * 0.2, l + w * 0.26, t + h * 0.1, l + w * 0.4, t + h * 0.15);
      ctx.bezierCurveTo(l + w * 0.48, t + h * 0.03, l + w * 0.66, t + h * 0.03, l + w * 0.74, t + h * 0.14);
      ctx.bezierCurveTo(l + w * 0.89, t + h * 0.12, l + w * 0.98, t + h * 0.24, l + w * 0.96, t + h * 0.39);
      ctx.bezierCurveTo(l + w * 1.03, t + h * 0.5, l + w * 1.02, t + h * 0.66, l + w * 0.88, t + h * 0.73);
      ctx.bezierCurveTo(l + w * 0.84, t + h * 0.88, l + w * 0.67, t + h * 0.95, l + w * 0.52, t + h * 0.9);
      ctx.bezierCurveTo(l + w * 0.45, t + h * 0.99, l + w * 0.28, t + h * 1.01, l + w * 0.2, t + h * 0.89);
      ctx.bezierCurveTo(l + w * 0.12, t + h * 0.86, l + w * 0.14, t + h * 0.79, l + w * 0.18, t + h * 0.74);
      ctx.closePath();

      ctx.moveTo(l + w * 0.28 + Math.max(3, Math.min(w, h) * 0.11), t + h * 0.93);
      ctx.arc(l + w * 0.28, t + h * 0.93, Math.max(3, Math.min(w, h) * 0.11), 0, Math.PI * 2);
      ctx.moveTo(l + w * 0.1 + Math.max(2, Math.min(w, h) * 0.07), t + h * 1.1);
      ctx.arc(l + w * 0.1, t + h * 1.1, Math.max(2, Math.min(w, h) * 0.07), 0, Math.PI * 2);
      return;
    }

    if (shapeType.startsWith('arrow-')) {
      const shaft = shapeType === 'arrow-left' || shapeType === 'arrow-right' ? height * 0.34 : width * 0.34;
      if (shapeType === 'arrow-right') {
        buildPolygonPath(ctx, [
          { x, y: centerY - shaft / 2 },
          { x: x + width * 0.62, y: centerY - shaft / 2 },
          { x: x + width * 0.62, y },
          { x: x + width, y: centerY },
          { x: x + width * 0.62, y: y + height },
          { x: x + width * 0.62, y: centerY + shaft / 2 },
          { x, y: centerY + shaft / 2 },
        ]);
        return;
      }
      if (shapeType === 'arrow-left') {
        buildPolygonPath(ctx, [
          { x: x + width, y: centerY - shaft / 2 },
          { x: x + width * 0.38, y: centerY - shaft / 2 },
          { x: x + width * 0.38, y },
          { x, y: centerY },
          { x: x + width * 0.38, y: y + height },
          { x: x + width * 0.38, y: centerY + shaft / 2 },
          { x: x + width, y: centerY + shaft / 2 },
        ]);
        return;
      }
      if (shapeType === 'arrow-up') {
        buildPolygonPath(ctx, [
          { x: centerX - shaft / 2, y: y + height },
          { x: centerX - shaft / 2, y: y + height * 0.38 },
          { x, y: y + height * 0.38 },
          { x: centerX, y },
          { x: x + width, y: y + height * 0.38 },
          { x: centerX + shaft / 2, y: y + height * 0.38 },
          { x: centerX + shaft / 2, y: y + height },
        ]);
        return;
      }
      buildPolygonPath(ctx, [
        { x: centerX - shaft / 2, y },
        { x: centerX - shaft / 2, y: y + height * 0.62 },
        { x, y: y + height * 0.62 },
        { x: centerX, y: y + height },
        { x: x + width, y: y + height * 0.62 },
        { x: centerX + shaft / 2, y: y + height * 0.62 },
        { x: centerX + shaft / 2, y },
      ]);
      return;
    }

    const polygonSidesByShape = {
      pentagon: 5,
      heptagon: 7,
    };

    if (shapeType === 'star') {
      const size = Math.min(width, height);
      const outerRadius = size / 2;
      const innerRadius = outerRadius * 0.38;
      const points = [];
      for (let i = 0; i < 10; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI) / 5;
        const currentRadius = i % 2 === 0 ? outerRadius : innerRadius;
        points.push({
          x: centerX + Math.cos(angle) * currentRadius,
          y: centerY + Math.sin(angle) * currentRadius,
        });
      }
      buildPolygonPath(ctx, points);
      return;
    }

    const polygonSides = polygonSidesByShape[shapeType];
    if (polygonSides) {
      const points = [];
      for (let i = 0; i < polygonSides; i++) {
        const angle = -Math.PI / 2 + (i * Math.PI * 2) / polygonSides;
        points.push({
          x: centerX + Math.cos(angle) * radius,
          y: centerY + Math.sin(angle) * radius,
        });
      }
      buildPolygonPath(ctx, points);
    }
  };

  const restoreBaseCanvas = (ctx) => {
    if (!baseImageDataRef.current) return;
    ctx.putImageData(baseImageDataRef.current, 0, 0);
  };

  const ensureBrushStrokeCanvas = (width, height) => {
    const needsNew =
      !brushStrokeCanvasRef.current ||
      brushStrokeCanvasRef.current.width !== width ||
      brushStrokeCanvasRef.current.height !== height;
    if (needsNew) {
      const c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      brushStrokeCanvasRef.current = c;
      brushStrokeCtxRef.current = c.getContext('2d', { willReadFrequently: true });
    }
    const strokeCtx = brushStrokeCtxRef.current;
    strokeCtx.clearRect(0, 0, width, height);
  };

  const redrawBrushPreview = (ctx) => {
    const strokeCanvas = brushStrokeCanvasRef.current;
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    restoreBaseCanvas(ctx);
    if (strokeCanvas) {
      ctx.drawImage(strokeCanvas, 0, 0);
    }
  };

  const handleShapePreview = (ctx, start, end) => {
    restoreBaseCanvas(ctx);
    drawShapePath(ctx, state.shapeType, start, end);

    ctx.save();
    ctx.lineWidth = state.shapeStrokeWidth;
    if (state.shapeFillEnabled) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = state.shapeFillColor;
      ctx.fill();
    }
    ctx.strokeStyle = state.shapeStrokeColor;
    ctx.stroke();
    ctx.restore();
  };

  const commitShapeToNewLayer = () => {
    const cvs = drawingCanvasRef.current;
    const ctx = drawingContext;
    if (!cvs || !ctx || !activeLayer || !shapeStartRef.current || !lastPosRef.current) return;

    const shapeCanvas = document.createElement('canvas');
    shapeCanvas.width = cvs.width;
    shapeCanvas.height = cvs.height;
    const shapeCtx = shapeCanvas.getContext('2d');
    if (!shapeCtx) return;

    drawShapePath(shapeCtx, state.shapeType, shapeStartRef.current, lastPosRef.current);
    shapeCtx.lineWidth = state.shapeStrokeWidth;
    if (state.shapeFillEnabled) {
      shapeCtx.fillStyle = state.shapeFillColor;
      shapeCtx.fill();
    }
    shapeCtx.strokeStyle = state.shapeStrokeColor;
    shapeCtx.stroke();

    const shapePixels = shapeCtx.getImageData(0, 0, shapeCanvas.width, shapeCanvas.height).data;
    let minX = shapeCanvas.width;
    let minY = shapeCanvas.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < shapeCanvas.height; y++) {
      for (let x = 0; x < shapeCanvas.width; x++) {
        const alpha = shapePixels[(y * shapeCanvas.width + x) * 4 + 3];
        if (alpha > 0) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) {
      restoreBaseCanvas(ctx);
      baseImageDataRef.current = ctx.getImageData(0, 0, cvs.width, cvs.height);
      return;
    }

    const cropX = minX;
    const cropY = minY;
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const croppedShapeCanvas = document.createElement('canvas');
    croppedShapeCanvas.width = cropW;
    croppedShapeCanvas.height = cropH;
    const croppedShapeCtx = croppedShapeCanvas.getContext('2d');
    if (!croppedShapeCtx) return;
    croppedShapeCtx.drawImage(shapeCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    // Reset preview canvas so the source layer remains untouched.
    restoreBaseCanvas(ctx);
    baseImageDataRef.current = ctx.getImageData(0, 0, cvs.width, cvs.height);

    const activeDocWidth = Math.max(1, activeLayer.width || cvs.width);
    const activeDocHeight = Math.max(1, activeLayer.height || cvs.height);
    const scaleDocX = activeDocWidth / Math.max(1, cvs.width);
    const scaleDocY = activeDocHeight / Math.max(1, cvs.height);
    const layerX = (activeLayer.x || 0) + cropX * scaleDocX;
    const layerY = (activeLayer.y || 0) + cropY * scaleDocY;
    const layerWidth = cropW * scaleDocX;
    const layerHeight = cropH * scaleDocY;

    croppedShapeCanvas.toBlob((blob) => {
      if (!blob) return;
      dispatch({
        type: 'ADD_LAYER',
        payload: {
          layer: {
            id: `shape-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: `${state.shapeType} shape`,
            imageData: URL.createObjectURL(blob),
            opacity: 100,
            isVisible: true,
            blendMode: 'Normal',
            gaussianBlurPx: 0,
            type: 'shape',
            filterPreset: 'none',
            adjustments: DEFAULT_LAYER_ADJUSTMENTS,
            x: layerX,
            y: layerY,
            width: layerWidth,
            height: layerHeight,
          },
          intrinsicWidth: cropW,
          intrinsicHeight: cropH,
          keepCurrentTool: true,
          keepActiveLayerId: activeLayer.id,
        },
      });
    }, 'image/png');
  };

  const commitBrushStrokeToNewLayer = () => {
    const cvs = drawingCanvasRef.current;
    const ctx = drawingContext;
    const strokeCanvas = brushStrokeCanvasRef.current;
    const strokeCtx = brushStrokeCtxRef.current;
    if (!cvs || !ctx || !activeLayer || !strokeCanvas || !strokeCtx) return;

    const pixels = strokeCtx.getImageData(0, 0, strokeCanvas.width, strokeCanvas.height).data;
    let minX = strokeCanvas.width;
    let minY = strokeCanvas.height;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < strokeCanvas.height; y++) {
      for (let x = 0; x < strokeCanvas.width; x++) {
        const alpha = pixels[(y * strokeCanvas.width + x) * 4 + 3];
        if (alpha > 0) {
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    // No visible paint; just clear preview.
    if (maxX < minX || maxY < minY) {
      ctx.clearRect(0, 0, cvs.width, cvs.height);
      restoreBaseCanvas(ctx);
      return;
    }

    const cropX = minX;
    const cropY = minY;
    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = cropW;
    croppedCanvas.height = cropH;
    const croppedCtx = croppedCanvas.getContext('2d');
    if (!croppedCtx) return;
    croppedCtx.drawImage(strokeCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

    // Return preview to original active layer; stroke becomes isolated layer.
    restoreBaseCanvas(ctx);

    const activeDocWidth = Math.max(1, activeLayer.width || cvs.width);
    const activeDocHeight = Math.max(1, activeLayer.height || cvs.height);
    const scaleDocX = activeDocWidth / Math.max(1, cvs.width);
    const scaleDocY = activeDocHeight / Math.max(1, cvs.height);
    const layerX = (activeLayer.x || 0) + cropX * scaleDocX;
    const layerY = (activeLayer.y || 0) + cropY * scaleDocY;
    const layerWidth = cropW * scaleDocX;
    const layerHeight = cropH * scaleDocY;
    const nextStrokeIndex = state.layerStack.filter((l) => l.type === 'paint').length + 1;

    croppedCanvas.toBlob((blob) => {
      if (!blob) return;
      dispatch({
        type: 'ADD_LAYER',
        payload: {
          layer: {
            id: `brush-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: `Brush Stroke ${nextStrokeIndex}`,
            imageData: URL.createObjectURL(blob),
            opacity: 100,
            isVisible: true,
            blendMode: 'Normal',
            gaussianBlurPx: 0,
            type: 'paint',
            filterPreset: 'none',
            adjustments: DEFAULT_LAYER_ADJUSTMENTS,
            x: layerX,
            y: layerY,
            width: layerWidth,
            height: layerHeight,
          },
          intrinsicWidth: cropW,
          intrinsicHeight: cropH,
          keepCurrentTool: true,
          keepActiveLayerId: activeLayer.id,
        },
      });
      strokeCtx.clearRect(0, 0, strokeCanvas.width, strokeCanvas.height);
    }, 'image/png');
  };

  // ═══════════════════════════════════════════════════════════════════
  // HEAL TOOL — completely independent, uses healSize only
  // During stroke: collect mask coordinates (tint area red for preview)
  // On mouseUp: run patch-based inpainting
  // ═══════════════════════════════════════════════════════════════════
  const collectHealMask = (ctx, coords, isMoving) => {
    const size = parseInt(state.healSize) || 1;
    const radius = size / 2;
    const w = ctx.canvas.width;
    const h = ctx.canvas.height;

    // Interpolate between last position and current to avoid gaps
    const x1 = lastPosRef.current ? lastPosRef.current.x : coords.x;
    const y1 = lastPosRef.current ? lastPosRef.current.y : coords.y;
    const dist = Math.hypot(coords.x - x1, coords.y - y1);
    const steps = Math.max(1, Math.floor(dist / 2));

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const cx = Math.round(x1 + (coords.x - x1) * t);
      const cy = Math.round(y1 + (coords.y - y1) * t);

      // Rasterize circle into mask
      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx * dx + dy * dy <= radius * radius) {
            const px = cx + Math.round(dx);
            const py = cy + Math.round(dy);
            if (px >= 0 && px < w && py >= 0 && py < h) {
              healMaskRef.current.add(py * w + px);
            }
          }
        }
      }
    }

    // Draw a semi-transparent red overlay so the user sees where they're painting
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(99, 102, 241, 0.35)';
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (!isMoving || !lastPosRef.current) {
      ctx.beginPath();
      ctx.arc(coords.x, coords.y, radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.35)';
      ctx.beginPath();
      ctx.moveTo(lastPosRef.current.x, lastPosRef.current.y);
      ctx.lineTo(coords.x, coords.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  const getMaskBounds = (maskSet, width) => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const idx of maskSet) {
      const x = idx % width;
      const y = Math.floor(idx / width);
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }

    return { minX, minY, maxX, maxY };
  };

  const getBoundarySamples = (maskSet, width, height, pixels) => {
    const samples = [];
    for (const idx of maskSet) {
      const x = idx % width;
      const y = Math.floor(idx / width);
      let isBoundary = false;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let count = 0;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
          const nIdx = ny * width + nx;
          if (maskSet.has(nIdx)) continue;
          isBoundary = true;
          const off = nIdx * 4;
          r += pixels[off];
          g += pixels[off + 1];
          b += pixels[off + 2];
          a += pixels[off + 3];
          count++;
        }
      }

      if (!isBoundary) continue;
      const ownOff = idx * 4;
      samples.push({
        idx,
        x,
        y,
        targetR: count > 0 ? r / count : pixels[ownOff],
        targetG: count > 0 ? g / count : pixels[ownOff + 1],
        targetB: count > 0 ? b / count : pixels[ownOff + 2],
        targetA: count > 0 ? a / count : pixels[ownOff + 3],
      });
    }
    return samples;
  };

  // ─── Patch-Based Inpainting (runs on mouseUp) ───
  const runPatchInpainting = () => {
    const cvs = drawingCanvasRef.current;
    if (!cvs || !drawingContext || !activeLayer) return;
    const mask = healMaskRef.current;
    if (mask.size === 0) return;

    // 1. Reload the ORIGINAL image (before any preview tinting)
    const origImg = new Image();
    origImg.crossOrigin = 'anonymous';
    origImg.onload = () => {
      const w = cvs.width;
      const h = cvs.height;

      // Draw original onto a scratch canvas to get clean pixel data
      const scratchCvs = document.createElement('canvas');
      scratchCvs.width = w;
      scratchCvs.height = h;
      const scratchCtx = scratchCvs.getContext('2d', { willReadFrequently: true });
      scratchCtx.drawImage(origImg, 0, 0);
      const imgData = scratchCtx.getImageData(0, 0, w, h);
      const sourcePixels = imgData.data;
      const healSize = parseInt(state.healSize) || 20;
      const maskSet = mask;
      const bounds = getMaskBounds(maskSet, w);
      const boundarySamples = getBoundarySamples(maskSet, w, h, sourcePixels);
      const sampleStride = Math.max(1, Math.ceil(boundarySamples.length / 120));
      const sampledBoundary = boundarySamples.filter((_, index) => index % sampleStride === 0);
      const searchRadius = Math.max(18, Math.ceil(healSize * 3));
      const searchStep = Math.max(1, Math.floor(healSize / 5));

      let bestCandidate = null;

      for (let dy = -searchRadius; dy <= searchRadius; dy += searchStep) {
        for (let dx = -searchRadius; dx <= searchRadius; dx += searchStep) {
          if (dx === 0 && dy === 0) continue;
          if (Math.hypot(dx, dy) < Math.max(4, healSize * 0.8)) continue;
          if (
            bounds.minX + dx < 0 ||
            bounds.maxX + dx >= w ||
            bounds.minY + dy < 0 ||
            bounds.maxY + dy >= h
          ) {
            continue;
          }

          let score = 0;
          let valid = true;
          let compared = 0;

          for (const sample of sampledBoundary) {
            const sx = sample.x + dx;
            const sy = sample.y + dy;
            const shiftedIndex = sy * w + sx;
            if (maskSet.has(shiftedIndex)) {
              valid = false;
              break;
            }
            const off = shiftedIndex * 4;
            const dr = sourcePixels[off] - sample.targetR;
            const dg = sourcePixels[off + 1] - sample.targetG;
            const db = sourcePixels[off + 2] - sample.targetB;
            const da = sourcePixels[off + 3] - sample.targetA;
            score += dr * dr + dg * dg + db * db + da * da * 2;
            compared++;
          }

          if (!valid || compared === 0) continue;
          score = score / compared + Math.hypot(dx, dy) * 0.35;

          if (!bestCandidate || score < bestCandidate.score) {
            bestCandidate = { dx, dy, score };
          }
        }
      }

      let resultData = new Uint8ClampedArray(sourcePixels);

      if (bestCandidate) {
        for (const idx of maskSet) {
          const y = Math.floor(idx / w);
          const x = idx % w;
          const sx = x + bestCandidate.dx;
          const sy = y + bestCandidate.dy;
          const shiftedIndex = sy * w + sx;
          if (sx < 0 || sx >= w || sy < 0 || sy >= h || maskSet.has(shiftedIndex)) continue;
          const srcOff = shiftedIndex * 4;
          const dstOff = idx * 4;
          resultData[dstOff] = sourcePixels[srcOff];
          resultData[dstOff + 1] = sourcePixels[srcOff + 1];
          resultData[dstOff + 2] = sourcePixels[srcOff + 2];
          resultData[dstOff + 3] = sourcePixels[srcOff + 3];
        }
      } else {
        for (const sample of boundarySamples) {
          const off = sample.idx * 4;
          resultData[off] = Math.round(sample.targetR);
          resultData[off + 1] = Math.round(sample.targetG);
          resultData[off + 2] = Math.round(sample.targetB);
          resultData[off + 3] = Math.round(sample.targetA);
        }
      }

      // Feather the filled boundary so the copied patch integrates into the image.
      for (let pass = 0; pass < 2; pass++) {
        const nextData = new Uint8ClampedArray(resultData);
        for (const sample of boundarySamples) {
          const off = sample.idx * 4;
          let r = 0;
          let g = 0;
          let b = 0;
          let a = 0;
          let count = 0;

          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nx = sample.x + dx;
              const ny = sample.y + dy;
              if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
              const nOff = (ny * w + nx) * 4;
              r += resultData[nOff];
              g += resultData[nOff + 1];
              b += resultData[nOff + 2];
              a += resultData[nOff + 3];
              count++;
            }
          }

          if (count === 0) continue;
          nextData[off] = Math.round((r / count) * 0.6 + sample.targetR * 0.4);
          nextData[off + 1] = Math.round((g / count) * 0.6 + sample.targetG * 0.4);
          nextData[off + 2] = Math.round((b / count) * 0.6 + sample.targetB * 0.4);
          nextData[off + 3] = Math.round((a / count) * 0.6 + sample.targetA * 0.4);
        }
        resultData = nextData;
      }

      // Gently propagate edge smoothing one pixel inward for a cleaner finish.
      for (const idx of maskSet) {
        const x = idx % w;
        const y = Math.floor(idx / w);
        let touchesBoundary = false;
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
          if (!maskSet.has(ny * w + nx)) {
            touchesBoundary = true;
            break;
          }
        }
        if (touchesBoundary) continue;

        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let count = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
            const nOff = (ny * w + nx) * 4;
            r += resultData[nOff];
            g += resultData[nOff + 1];
            b += resultData[nOff + 2];
            a += resultData[nOff + 3];
            count++;
          }
        }
        if (count === 0) continue;
        const off = idx * 4;
        resultData[off] = Math.round(r / count);
        resultData[off + 1] = Math.round(g / count);
        resultData[off + 2] = Math.round(b / count);
        resultData[off + 3] = Math.round(a / count);
      }

      // 4. Put the healed pixels back and commit
      const finalData = new ImageData(resultData, w, h);
      const ctx = drawingContext;
      ctx.putImageData(finalData, 0, 0);

      cvs.toBlob((blob) => {
        if (blob) {
          healMaskRef.current = new Set();
          dispatch({
            type: 'REPLACE_LAYER_IMAGE',
            payload: { id: activeLayer.id, imageData: URL.createObjectURL(blob) }
          });
        }
      }, 'image/png');
    };
    origImg.src = activeLayer.imageData;
  };

  // ─── Unified draw dispatcher ───
  const drawPoint = (e, isMoving) => {
    const cvs = drawingCanvasRef.current;
    if (!cvs || !drawingContext) return;
    const coords = getCanvasCoords(e, cvs);
    const ctx = drawingContext;

    if (state.selectedTool === 'brush') {
      const strokeCtx = brushStrokeCtxRef.current || ctx;
      handleBrushStroke(strokeCtx, coords, isMoving);
      if (strokeCtx !== ctx) {
        redrawBrushPreview(ctx);
      }
    } else if (state.selectedTool === 'blur') {
      handleBlurStroke(ctx, coords, isMoving);
    } else if (state.selectedTool === 'eraser') {
      handleEraserStroke(ctx, coords, isMoving);
    } else if (state.selectedTool === 'heal') {
      collectHealMask(ctx, coords, isMoving);
    } else if (state.selectedTool === 'shape') {
      if (!shapeStartRef.current) {
        shapeStartRef.current = coords;
      }
      handleShapePreview(ctx, shapeStartRef.current, coords);
    }
    lastPosRef.current = coords;
  };

  // ─── Pointer event handlers ───
  const handlePointerDownTool = (e) => {
    if (!['brush', 'heal', 'eraser', 'shape', 'blur'].includes(state.selectedTool)) return;
    if (state.selectedTool === 'brush') {
      const cvs = drawingCanvasRef.current;
      if (!cvs || !drawingContext) return;
      ensureBrushStrokeCanvas(cvs.width, cvs.height);
      redrawBrushPreview(drawingContext);
    }
    if (state.selectedTool === 'heal') {
      healMaskRef.current = new Set(); // Fresh mask for this stroke
    }
    if (state.selectedTool === 'shape') {
      shapeStartRef.current = null;
      lastPosRef.current = null;
    }
    setIsDrawing(true);
    drawPoint(e, false);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMoveTool = (e) => {
    if (!isDrawing) return;
    if (rAF_Id.current) cancelAnimationFrame(rAF_Id.current);
    const clientX = e.clientX;
    const clientY = e.clientY;
    rAF_Id.current = requestAnimationFrame(() => {
      drawPoint({ clientX, clientY }, true);
    });
  };

  const handlePointerUpTool = (e) => {
    if (!isDrawing) return;
    setIsDrawing(false);
    e.currentTarget.releasePointerCapture(e.pointerId);

    if (state.selectedTool === 'shape') {
      commitShapeToNewLayer();
      shapeStartRef.current = null;
      lastPosRef.current = null;
    } else if (state.selectedTool === 'brush') {
      lastPosRef.current = null;
      commitBrushStrokeToNewLayer();
    } else if (state.selectedTool === 'heal') {
      // Run the patch-based inpainting algorithm
      lastPosRef.current = null;
      runPatchInpainting();
    } else {
      // Brush/Blur/Eraser: just commit the canvas
      lastPosRef.current = null;
      const cvs = drawingCanvasRef.current;
      if (cvs) {
        cvs.toBlob((blob) => {
          if (blob) {
            dispatch({
              type: 'REPLACE_LAYER_IMAGE',
              payload: { id: activeLayer.id, imageData: URL.createObjectURL(blob) }
            });
          }
        }, 'image/png');
      }
    }
  };

  return { handlePointerDownTool, handlePointerMoveTool, handlePointerUpTool };
}
