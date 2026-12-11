import { paraglideVitePlugin } from '@inlang/paraglide-js';
import { sveltekit } from '@sveltejs/kit/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { ALL_DEV_PAGES, isInternalDevPageFile } from './tools/lib/dev-pages.js';
import { STATIC_FINGERPRINTS_GLOBAL, staticFingerprints } from './tools/lib/static-fingerprints.js';

// 5173/4173 (Vite defaults) belong to another project on the maintainer's machine.
const DEV_PORT = 5273;
const PREVIEW_PORT = 4273;

/**
 * The published site leaves out the internal trial pages of `/dev` (ADR-075). Their address
 * answers « not found » (`src/routes/dev/+layout.ts`); here their code is replaced by nothing, so
 * that no child downloads it nor keeps it for playing offline.
 */
function withoutInternalDevPages(): Plugin {
	return {
		name: 'dactylodys:without-internal-dev-pages',
		enforce: 'pre',
		apply: 'build',
		load(id) {
			if (process.env[ALL_DEV_PAGES.variable] === ALL_DEV_PAGES.value) return null;
			if (!isInternalDevPageFile(id)) return null;
			return id.endsWith('.svelte') ? '<!-- Left out of the published site. -->' : 'export {};';
		}
	};
}

export default defineConfig({
	// The service worker of a new version copies a voice kept by the previous one only when its bytes
	// are those of this build (audit Q-07). SvelteKit builds the worker with this `define` alone.
	define: {
		[STATIC_FINGERPRINTS_GLOBAL]: JSON.stringify(
			staticFingerprints(fileURLToPath(new URL('./static', import.meta.url)))
		)
	},
	server: { port: DEV_PORT, strictPort: true },
	preview: { port: PREVIEW_PORT, strictPort: true },
	plugins: [
		withoutInternalDevPages(),
		paraglideVitePlugin({ project: './project.inlang' }),
		sveltekit()
	]
});
