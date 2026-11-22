import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider as JotaiProvider, createStore } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keycloakRespondsWith } from '@/auth/keycloakTestResponses';
import AppLayout from './AppLayout';

vi.mock('react-i18next', () => ({
	useTranslation: () => ({
		t: (key: string) => key,
	}),
}));

type StorageChanges = { [key: string]: browser.storage.StorageChange };
type StorageChangeListener = (changes: StorageChanges) => void;

/**
 * An in-memory `browser.storage` that notifies its `onChanged` listeners like the real one does, so a write
 * stands for a write from any extension page, e.g. the background script.
 */
function createExtensionStorage() {
	const items: Record<string, unknown> = {};
	const listeners = new Set<StorageChangeListener>();
	return {
		local: {
			async get(keys: string | Record<string, unknown>) {
				if (typeof keys === 'string') {
					return keys in items ? { [keys]: items[keys] } : {};
				}
				return { ...keys, ...items };
			},
			async set(newItems: Record<string, unknown>) {
				const changes: StorageChanges = {};
				for (const [key, newValue] of Object.entries(newItems)) {
					changes[key] = { oldValue: items[key], newValue };
				}
				Object.assign(items, newItems);
				listeners.forEach((listener) => listener(changes));
			},
			onChanged: {
				addListener: (listener: StorageChangeListener) => listeners.add(listener),
				removeListener: (listener: StorageChangeListener) => listeners.delete(listener),
			},
		},
	};
}

describe('AppLayout', () => {
	let storage: ReturnType<typeof createExtensionStorage>;

	beforeEach(() => {
		storage = createExtensionStorage();
		vi.stubGlobal('browser', { storage });
	});

	afterEach(() => {
		// unmount while `browser` still exists, the effect cleanup removes its storage listener
		cleanup();
		vi.unstubAllGlobals();
	});

	function renderAppLayout() {
		render(
			<JotaiProvider store={createStore()}>
				<AppLayout />
			</JotaiProvider>,
		);
	}

	it('tells the user that the login failed, when the failure was recorded before the panel opened', async () => {
		await storage.local.set({ loginFailed: true });

		renderAppLayout();

		expect((await screen.findByRole('alert')).textContent).toContain('login.loginFailed');
	});

	it('tells the user that the login failed, when another extension page records the failure while the panel is open', async () => {
		renderAppLayout();
		await screen.findByRole('button', { name: 'login.loginLabel' });

		await act(() => storage.local.set({ loginFailed: true }));

		expect((await screen.findByRole('alert')).textContent).toContain('login.loginFailed');
	});

	describe('in Firefox', () => {
		let launchWebAuthFlow: ReturnType<typeof vi.fn>;

		beforeEach(() => {
			launchWebAuthFlow = vi.fn();
			vi.stubGlobal('browser', {
				storage,
				runtime: { getURL: (path: string) => `moz-extension://extension-uuid/${path}` },
				identity: {
					getRedirectURL: () => 'https://extension-id.extensions.allizom.org/',
					launchWebAuthFlow,
				},
			});
			vi.stubGlobal('fetch', vi.fn());
		});

		it('tells the user that the login failed, when Keycloak refuses the code exchange', async () => {
			launchWebAuthFlow.mockResolvedValue('https://extension-id.extensions.allizom.org/?code=auth-code');
			keycloakRespondsWith(403, { error: 'Invalid origin' });
			const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
			renderAppLayout();

			fireEvent.click(await screen.findByRole('button', { name: 'login.loginLabel' }));

			expect((await screen.findByRole('alert')).textContent).toContain('login.loginFailed');
			expect(consoleError).toHaveBeenCalledWith(
				'Login failed',
				expect.objectContaining({ message: expect.stringContaining('Invalid origin') }),
			);
		});

		it('hides an earlier failure as soon as the user tries to log in again', async () => {
			await storage.local.set({ loginFailed: true });
			launchWebAuthFlow.mockReturnValue(new Promise(() => {})); // the login window stays open
			renderAppLayout();
			await screen.findByRole('alert');

			fireEvent.click(screen.getByRole('button', { name: 'login.loginLabel' }));

			await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
		});
	});
});
