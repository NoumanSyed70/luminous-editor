import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    headers: {
      // CRITICAL: These headers enable SharedArrayBuffer in the browser,
      // which unlocks multi-threaded WASM execution in ONNX Runtime.
      // Without these, WASM runs single-threaded and is ~3-4x slower.
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web'],  // Prevent Vite from pre-bundling ONNX (causes issues)
  },
})
