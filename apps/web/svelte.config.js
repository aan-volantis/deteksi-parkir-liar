import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		// SPA: tanpa SSR, semua rute dilayani index.html (cocok untuk demo statis & Capacitor)
		adapter: adapter({ fallback: 'index.html' }),
		appDir: 'app',
		alias: { $shared: '../../shared/src', $sharedui: '../../shared/ui' },
		router: { type: process.env.HASH_ROUTER ? 'hash' : 'pathname' }
	}
};
export default config;
