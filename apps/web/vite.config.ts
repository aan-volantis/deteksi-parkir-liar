import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	define: { __HASH_ROUTER__: JSON.stringify(!!process.env.HASH_ROUTER) },
	server: { port: 5173, host: true, fs: { allow: ['../../shared'] } }
});
