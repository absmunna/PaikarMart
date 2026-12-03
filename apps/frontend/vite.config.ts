import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function syncBuildArtifactsPlugin(): Plugin {
  return {
    name: 'sync-build-artifacts',
    closeBundle() {
      const rootDist = path.resolve(import.meta.dirname, '../../dist');
      const feDist = path.resolve(import.meta.dirname, 'dist');
      const buildDir = path.resolve(import.meta.dirname, '../../build');

      if (fs.existsSync(rootDist)) {
        fs.mkdirSync(feDist, { recursive: true });
        fs.cpSync(rootDist, feDist, { recursive: true });

        fs.mkdirSync(buildDir, { recursive: true });
        fs.cpSync(rootDist, buildDir, { recursive: true });
      }
    },
  };
}

export default defineConfig(() => {
  return {
    root: path.resolve(import.meta.dirname),
    plugins: [react(), tailwindcss(), syncBuildArtifactsPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
        '@paikarmart/shared': path.resolve(import.meta.dirname, '../../packages/shared/src/index.ts'),
        '@firebase-config': path.resolve(import.meta.dirname, '../../firebase-applet-config.json'),
      },
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router-dom',
        'lucide-react',
      ],
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      strictPort: false,
      allowedHosts: true as const,
      ...(process.env.VITE_API_PROXY_TARGET
        ? {
            proxy: {
              '/api': {
                target: process.env.VITE_API_PROXY_TARGET,
                changeOrigin: true,
              },
            },
          }
        : {}),
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      ws: process.env.DISABLE_HMR === 'true' ? (false as const) : undefined,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      outDir: path.resolve(import.meta.dirname, '../../dist'),
      emptyOutDir: true,
      chunkSizeWarningLimit: 1200,
    },
    preview: {
      port: 3000,
      host: '0.0.0.0',
      strictPort: true,
      allowedHosts: true as const,
    },
  };
});
