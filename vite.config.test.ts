// @vitest-environment node

import path from 'path';
import { resolveConfig } from 'vite';
import { describe, it, expect } from 'vitest';

async function getActivePluginNames(command: 'build' | 'serve', mode: string): Promise<string[]> {
	const configFile = path.resolve(import.meta.dirname, 'vite.config.ts');
	const config = await resolveConfig({ configFile }, command, mode);
	return config.plugins.map((plugin) => plugin.name);
}

describe('vite config', () => {
	it('writes the browser static files, including the manifest, when building', async () => {
		expect(await getActivePluginNames('build', 'production')).toContain('browser-static-files');
	});

	it('leaves the built extension alone when serving, which is also how Vitest runs', async () => {
		expect(await getActivePluginNames('serve', 'development')).not.toContain('browser-static-files');
		expect(await getActivePluginNames('serve', 'test')).not.toContain('browser-static-files');
	});

	it('lints in the dev server', async () => {
		expect(await getActivePluginNames('serve', 'development')).toContain('vite-plugin-eslint');
	});

	it('does not lint in test runs, where the worker thread of the plugin would keep the process alive', async () => {
		expect(await getActivePluginNames('serve', 'test')).not.toContain('vite-plugin-eslint');
	});
});
