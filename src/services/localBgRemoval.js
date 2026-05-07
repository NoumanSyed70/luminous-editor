// ═══════════════════════════════════════════════════════════════════
// ⚡ LOCAL BACKGROUND REMOVAL — PERMANENT FIX
// ═══════════════════════════════════════════════════════════════════
// All model files are served from /public/models/ (same-origin).
// This eliminates ALL CDN/COEP/CORS/QUIC issues permanently.
//
// The /public/models/ folder contains:
//   - resources.json (manifest mapping model paths → hash chunks)
//   - 59 hash-named chunk files (WASM binaries + ONNX models)
// ═══════════════════════════════════════════════════════════════════

// ---------- GPU Detection ----------
async function detectBestDevice() {
  if (typeof navigator !== 'undefined' && navigator.gpu) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (adapter) return 'gpu';
    } catch (_) { /* fall through */ }
  }
  return 'cpu';
}

// ---------- Build Config (cached) ----------
let resolvedDevice = null;
let backgroundRemovalRuntimePromise = null;

async function loadBackgroundRemovalRuntime() {
  if (!backgroundRemovalRuntimePromise) {
    backgroundRemovalRuntimePromise = import('@imgly/background-removal');
  }
  return backgroundRemovalRuntimePromise;
}

async function getConfig(onProgress) {
  if (!resolvedDevice) resolvedDevice = await detectBestDevice();

  return {
    // PERMANENT FIX: Serve models from same-origin local files.
    // window.location.origin makes it an absolute URL (required by the library's
    // internal `new URL(resource, publicPath)` call).
    publicPath: `${window.location.origin}/models/`,
    model: 'isnet_quint8',    // explicitly match 1.7.0 model name
    device: resolvedDevice,
    proxyToWorker: true,      // Run in Web Worker to avoid main-thread blocking + chunk format bugs
    rescale: true,            // Rescale output mask back to original image dimensions
    output: {
      format: 'image/png',
      quality: 0.8,
    },
    progress: (key, current, total) => {
      if (onProgress && total > 0) {
        onProgress(Math.round((current / total) * 100));
      }
    }
  };
}

function shouldRetryOnCpu(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  return msg.includes('jsep') || msg.includes('/onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm');
}

// ---------- Model Preloader (call once on app startup) ----------
let preloaded = false;
export async function preloadModel() {
  if (preloaded) return;
  try {
    const { preload } = await loadBackgroundRemovalRuntime();
    const cfg = await getConfig();
    delete cfg.progress;
    await preload(cfg);
    preloaded = true;
  } catch {
    // Silent fail: preload is optional and will retry during first removal call.
  }
}

// ---------- Fast Image Resizer ----------
function resizeIfNeeded(blob, maxDim = 1024) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width <= maxDim && img.height <= maxDim) return resolve(blob);

      const scale = maxDim / Math.max(img.width, img.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => resolve(b), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(blob); };
    img.src = url;
  });
}

// ---------- URL-to-Blob converter ----------
async function ensureBlob(src) {
  if (src instanceof Blob || src instanceof File) return src;
  if (typeof src === 'string') return (await fetch(src)).blob();
  throw new Error('Unsupported image source');
}

async function decodeBitmap(source) {
  if (source instanceof ImageBitmap) return source;
  if (typeof createImageBitmap === 'function') {
    return createImageBitmap(source);
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(source);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      createImageBitmap(canvas).then(resolve).catch(reject);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function createSurface(width, height) {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function get2d(canvasLike, opts = {}) {
  const ctx = canvasLike.getContext('2d', opts);
  if (!ctx) throw new Error('Could not create 2D canvas context');
  return ctx;
}

function setHighQualitySmoothing(ctx) {
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}

async function canvasToPngBlob(canvasLike) {
  if (typeof canvasLike.convertToBlob === 'function') {
    return canvasLike.convertToBlob({ type: 'image/png', quality: 0.95 });
  }
  return new Promise((resolve, reject) => {
    canvasLike.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to encode output image'));
        return;
      }
      resolve(blob);
    }, 'image/png', 0.95);
  });
}

async function composeHighResCutout(originalBlob, lowResResultBlob, onProgress) {
  onProgress?.(70);

  const [originalBitmap, lowResResultBitmap] = await Promise.all([
    decodeBitmap(originalBlob),
    decodeBitmap(lowResResultBlob),
  ]);
  const outputW = originalBitmap.width;
  const outputH = originalBitmap.height;

  const rawMaskCanvas = createSurface(outputW, outputH);
  const rawMaskCtx = get2d(rawMaskCanvas, { willReadFrequently: true });
  setHighQualitySmoothing(rawMaskCtx);
  rawMaskCtx.clearRect(0, 0, outputW, outputH);
  // Low-res WASM result carries alpha matte. Upscale to full original size.
  rawMaskCtx.drawImage(lowResResultBitmap, 0, 0, outputW, outputH);

  const refinedMaskCanvas = createSurface(outputW, outputH);
  const refinedMaskCtx = get2d(refinedMaskCanvas);
  setHighQualitySmoothing(refinedMaskCtx);
  refinedMaskCtx.clearRect(0, 0, outputW, outputH);
  // Subtle anti-alias pass for edge smoothness.
  refinedMaskCtx.filter = 'blur(1.4px)';
  refinedMaskCtx.drawImage(rawMaskCanvas, 0, 0);
  refinedMaskCtx.filter = 'none';

  onProgress?.(82);

  const outputCanvas = createSurface(outputW, outputH);
  const outputCtx = get2d(outputCanvas);
  setHighQualitySmoothing(outputCtx);
  outputCtx.clearRect(0, 0, outputW, outputH);
  // Preserve original high-resolution RGB details.
  outputCtx.drawImage(originalBitmap, 0, 0, outputW, outputH);
  // Apply refined alpha matte.
  outputCtx.globalCompositeOperation = 'destination-in';
  outputCtx.drawImage(refinedMaskCanvas, 0, 0, outputW, outputH);
  outputCtx.globalCompositeOperation = 'source-over';

  onProgress?.(90);

  // Light micro-detail recovery after masking.
  const sharpenCanvas = createSurface(outputW, outputH);
  const sharpenCtx = get2d(sharpenCanvas);
  setHighQualitySmoothing(sharpenCtx);
  sharpenCtx.filter = 'contrast(1.05) saturate(1.02)';
  sharpenCtx.drawImage(outputCanvas, 0, 0, outputW, outputH);
  sharpenCtx.filter = 'none';

  onProgress?.(96);
  const finalBlob = await canvasToPngBlob(sharpenCanvas);
  onProgress?.(100);

  if (typeof originalBitmap.close === 'function') originalBitmap.close();
  if (typeof lowResResultBitmap.close === 'function') lowResResultBitmap.close();
  return finalBlob;
}

// ═══════════════════════════════════════════════════════════════════
// 🎯 MAIN EXPORT
// ═══════════════════════════════════════════════════════════════════
export async function processLocalBackgroundRemoval(imageSource, onProgress) {
  const originalBlob = await ensureBlob(imageSource);
  const inferenceBlob = await resizeIfNeeded(originalBlob, 1024);
  try {
    const { removeBackground } = await loadBackgroundRemovalRuntime();
    const config = await getConfig(onProgress);
    onProgress?.(8);
    const lowResResultBlob = await removeBackground(inferenceBlob, config);
    const finalBlob = await composeHighResCutout(originalBlob, lowResResultBlob, onProgress);
    return URL.createObjectURL(finalBlob);
  } catch (error) {
    // Some local model packs can have incomplete GPU/JSEP chunks.
    // Retry on CPU so removal still works instead of hard failing.
    if (!shouldRetryOnCpu(error) || resolvedDevice === 'cpu') throw error;
    resolvedDevice = 'cpu';
    const { removeBackground } = await loadBackgroundRemovalRuntime();
    const cpuConfig = await getConfig(onProgress);
    onProgress?.(12);
    const lowResResultBlob = await removeBackground(inferenceBlob, cpuConfig);
    const finalBlob = await composeHighResCutout(originalBlob, lowResResultBlob, onProgress);
    return URL.createObjectURL(finalBlob);
  }
}
