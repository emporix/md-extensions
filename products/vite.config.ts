/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import federation from '@originjs/vite-plugin-federation'

const corsOrigins = [
  'https://admin.emporix.io',
  'https://dev-admin.emporix.io',
  'https://stage-admin.emporix.io',
  'https://admin-preprod.emporix.io',
  'http://localhost:4200',
]

export default defineConfig({
  plugins: [
    react(),
    federation({
      // Must equal the MD route `key` and ExternalModule.moduleName.
      name: 'products',
      filename: 'remoteEntry.js',
      exposes: {
        './RemoteComponent': './src/RemoteComponent',
      },
      shared: ['react', 'react-dom', 'react-router', 'react-i18next'],
    }),
  ],
  resolve: {
    alias: {
      components: '/src/components',
      api: '/src/api',
      helpers: '/src/helpers',
      hooks: '/src/hooks',
      context: '/src/context',
      models: '/src/models',
      configs: '/src/configs',
      '@emporix/md-audit-log': decodeURIComponent(
        new URL('../audit-log/src/index.ts', import.meta.url).pathname
      ),
    },
    // The shared audit-log source sits outside this remote; resolve its imports from this remote's node_modules
    dedupe: [
      'react',
      'react-dom',
      '@emporix/component-library',
      '@emporix/api-calls',
    ],
  },
  build: {
    modulePreload: false,
    target: 'esnext',
    // Keep minify off: @originjs/vite-plugin-federation 1.4.1 mis-parses Oxc
    // template literals and emits broken dynamicLoadingCss() calls (issue #740).
    minify: false,
    cssCodeSplit: false,
    // Inline the module's few images (AI icons, product placeholder): a
    // root-relative `/assets/x.png` URL resolves against the host origin when
    // the remote is mounted in MD and 404s there.
    assetsInlineLimit: 20 * 1024,
  },
  server: {
    // Pinned so the remote does not collide with other md-extensions remotes
    // on Vite's default ports; matches VITE_PRODUCTS_URL in the MD .env.local-* files.
    port: 5178,
    strictPort: true,
    fs: { allow: ['..'] },
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  },
  preview: {
    port: 5178,
    strictPort: true,
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  },
  test: {
    server: {
      deps: {
        // api-calls ships ESM with extensionless imports, which Node cannot
        // resolve; let Vite transform it in tests, as it does in the build.
        inline: ['@emporix/api-calls'],
      },
    },
  },
})
