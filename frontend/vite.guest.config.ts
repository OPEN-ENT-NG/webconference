import { mergeConfig } from 'vite';
import appConfig from './vite.config';

// The public page of the guest links, built on its own: the app build inlines its dynamic imports,
// which rollup refuses with a second entry. It lands in the same dist, next to the app.
export default ({ mode }: { mode: string }) =>
  mergeConfig(appConfig({ mode }), {
    build: {
      emptyOutDir: false,
      rollupOptions: { input: 'guest.html' },
    },
  });
