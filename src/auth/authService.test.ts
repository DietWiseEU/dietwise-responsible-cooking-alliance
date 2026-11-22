import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get, set } from '@/configuration/storage';
import type { Tokens } from '@/configuration/model';
import { authService } from './authService';
import { keycloakRespondsWith } from './keycloakTestResponses';

const STORED_TOKENS: Tokens = {
	accessToken: 'stored-access-token',
	refreshToken: 'stored-refresh-token',
	expiresAt: 1_000,
};

describe('authService', () => {
	beforeEach(() => {
		window.localStorage.clear();
		vi.stubGlobal('fetch', vi.fn());
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	describe('refresh', () => {
		it('rejects when Keycloak rejects the refresh token, keeping the stored tokens', async () => {
			await set('tokens', STORED_TOKENS);
			keycloakRespondsWith(400, { error: 'invalid_grant', error_description: 'Invalid refresh token' });

			await expect(authService.refresh('stored-refresh-token')).rejects.toThrow('Invalid refresh token');
			expect(await get('tokens')).toEqual(STORED_TOKENS);
		});
	});

	describe('handleCallback', () => {
		beforeEach(async () => {
			await set('pkce_verifier', 'pkce-verifier');
		});

		it('rejects when Keycloak refuses the code exchange, storing no tokens', async () => {
			keycloakRespondsWith(403, { error: 'Invalid origin' });

			await expect(authService.handleCallback('auth-code', 'https://example.com/callback')).rejects.toThrow(
				'Invalid origin',
			);
			expect(await get('tokens')).toBeNull();
		});

		it('records the failed login in storage, where every extension page can see it', async () => {
			keycloakRespondsWith(403, { error: 'Invalid origin' });

			await expect(authService.handleCallback('auth-code', 'https://example.com/callback')).rejects.toThrow();
			expect(await get('loginFailed')).toBe(true);
		});

		it('stores the tokens of a successful exchange and clears an earlier failed login', async () => {
			await set('loginFailed', true);
			keycloakRespondsWith(200, {
				access_token: 'new-access-token',
				refresh_token: 'new-refresh-token',
				expires_in: 300,
			});

			await authService.handleCallback('auth-code', 'https://example.com/callback');

			expect(await get('tokens')).toMatchObject({
				accessToken: 'new-access-token',
				refreshToken: 'new-refresh-token',
			});
			expect(await get('loginFailed')).toBeNull();
		});
	});
});
