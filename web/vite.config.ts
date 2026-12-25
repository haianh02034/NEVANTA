import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // PLAN-SEC-04: Fail-fast guard against shipping UAT switcher/credentials in production builds
  if (mode === 'production') {
    const uatEnabled = String(env.VITE_ENABLE_UAT_SWITCHER || '').toLowerCase() === 'true';
    const hasUatPassword = Boolean(String(env.VITE_UAT_PASSWORD || '').trim());
    if (uatEnabled || hasUatPassword) {
      throw new Error(
        '[PLAN-SEC-04] Production build aborted: VITE_ENABLE_UAT_SWITCHER and VITE_UAT_PASSWORD must be unset/false in production.'
      );
    }
    const hasTurnstileSiteKey = Boolean(String(env.VITE_TURNSTILE_SITE_KEY || '').trim());
    if (!hasTurnstileSiteKey) {
      throw new Error(
        '[WEB-03/SEC-04] Production build aborted: VITE_TURNSTILE_SITE_KEY must be set in production.'
      );
    }
  }
  const supabaseOrigin = (() => {
    try {
      return env.VITE_SUPABASE_URL ? new URL(env.VITE_SUPABASE_URL).origin : '';
    } catch {
      return '';
    }
  })();

  return {
    plugins: [
      react(),
      {
        name: 'inject-supabase-preconnect',
        transformIndexHtml(html) {
          if (!supabaseOrigin) return html;
          const tags =
            `    <link rel="dns-prefetch" href="${supabaseOrigin}" />\n` +
            `    <link rel="preconnect" href="${supabaseOrigin}" crossorigin />\n`;
          return html.replace('</head>', `${tags}  </head>`);
        },
      },
    ],
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router-dom'],
            'vendor-supabase': ['@supabase/supabase-js'],
          },
        },
      },
    },
    server: {
      port: 5173,
      host: true,
    },
  };
});
