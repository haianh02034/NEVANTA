import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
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
