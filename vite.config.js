import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site from /Jungle-Dash/; everywhere else (local dev, Netlify, Vercel) uses /.
export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/Jungle-Dash/' : '/',
  plugins: [react()],
  server: { port: 5173 },
});
