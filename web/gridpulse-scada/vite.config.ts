import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 720,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          // Rule 5: Mandatory Windows backslash normalization so vendor chunks never collapse into index.js
          const n = id.split('\\').join('/');
          if (
            n.includes('/node_modules/react/') ||
            n.includes('/node_modules/react-dom/') ||
            n.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          if (n.includes('/node_modules/three/')) {
            return 'three';
          }
          if (
            n.includes('/src/graphics/') ||
            n.includes('/src/scene/') ||
            n.includes('/src/components/MicrogridScene3D.tsx')
          ) {
            return 'graphics-aaa';
          }
          if (
            n.includes('/src/components/WorkbenchDeep.tsx') ||
            n.includes('/src/components/FrequencyOscilloscope.tsx') ||
            n.includes('/src/components/DuckCurveChart.tsx') ||
            n.includes('/src/components/V2gBlackStartTab.tsx') ||
            n.includes('/src/components/NodalLmpTab.tsx') ||
            n.includes('/src/components/TelemetryExportTab.tsx') ||
            n.includes('/src/engines/nodalLmpEngine.ts')
          ) {
            return 'workbench-deep';
          }
          return undefined;
        },
      },
    },
  },
});
