import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createStore } from 'jotai';
import { get, set } from '@/configuration/storage';
import type { Tokens } from '@/configuration/model';
import { ensureValidTokenAtom, tokensAtom } from './atoms';
import { keycloakRespondsWith } from './keycloakTestResponses';

const EXPIRED_TOKENS: Tokens = {
	accessToken: 'expired-access-token',
	refreshToken: 'stored-refresh-token',
	expiresAt: 0,
};

describe('ensureValidTokenAtom', () => {
	let store: ReturnType<typeof createStore>;

	beforeEach(async () => {
		window.localStorage.clear();
		vi.stubGlobal('fetch', vi.fn());
		await set('tokens', EXPIRED_TOKENS);
		store = createStore();
		store.set(tokensAtom, EXPIRED_TOKENS);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('logs the user out when Keycloak rejects the refresh token', async () => {
		keycloakRespondsWith(400, { error: 'invalid_grant', error_description: 'Invalid refresh token' });

		await expect(store.set(ensureValidTokenAtom)).rejects.toThrow('Invalid refresh token');
		expect(store.get(tokensAtom)).toBeNull();
		expect(await get('tokens')).toBeNull();
	});

	it('keeps the user logged in when Keycloak cannot be reached', async () => {
		vi.mocked(fetch).mockRejectedValue(new TypeError('Failed to fetch'));

		await expect(store.set(ensureValidTokenAtom)).rejects.toThrow('Failed to fetch');
		expect(store.get(tokensAtom)).toEqual(EXPIRED_TOKENS);
		expect(await get('tokens')).toEqual(EXPIRED_TOKENS);
	});

	it('keeps the user logged in when Keycloak is down behind the reverse proxy, reporting the HTTP status', async () => {
		vi.mocked(fetch).mockResolvedValue(
			new Response('<html><body>502 Bad Gateway</body></html>', {
				status: 502,
				headers: { 'Content-Type': 'text/html' },
			}),
		);

		await expect(store.set(ensureValidTokenAtom)).rejects.toThrow('HTTP 502');
		expect(store.get(tokensAtom)).toEqual(EXPIRED_TOKENS);
		expect(await get('tokens')).toEqual(EXPIRED_TOKENS);
	});
});
