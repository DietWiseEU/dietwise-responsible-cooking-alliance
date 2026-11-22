import { atom } from 'jotai';
import { authService, TokenRequestRejectedError } from '@/auth/authService';
import { get } from '@/configuration/storage';
import type { Tokens } from '@/configuration/model';

export const tokensAtom = atom<Tokens | null>(null);

export const loadTokensAtom = atom(null, async (_, set) => {
	const tokens = await get<Tokens>('tokens');
	set(tokensAtom, tokens);
});

/** The last login attempt failed, possibly in another extension page, e.g. the background script. */
export const loginFailedAtom = atom(false);

export const loadLoginFailedAtom = atom(null, async (_, set) => {
	set(loginFailedAtom, (await get<boolean>('loginFailed')) === true);
});

export const loginAtom = atom(null, async (_, set) => {
	try {
		const tokens = await authService.login();
		if (tokens) {
			set(tokensAtom, tokens);
		}
	} catch (e) {
		console.error('Login failed', e);
	}
});

export const logoutAtom = atom(null, async (_, set) => {
	await authService.logout();
	set(tokensAtom, null);
});

export const ensureValidTokenAtom = atom(
	(get) => get(tokensAtom),
	async (get, set) => {
		const tokens = get(tokensAtom);
		if (!tokens) return null;

		if (Date.now() < tokens.expiresAt - 30_000) {
			return tokens.accessToken;
		}

		let refreshed: Tokens;
		try {
			refreshed = await authService.refresh(tokens.refreshToken);
		} catch (e) {
			if (e instanceof TokenRequestRejectedError) {
				await set(logoutAtom);
			}
			throw e;
		}
		set(tokensAtom, refreshed);
		return refreshed.accessToken;
	},
);
