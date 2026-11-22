import { vi } from 'vitest';

/** Answers the next calls of a stubbed global `fetch` the way the Keycloak token endpoint would. */
export function keycloakRespondsWith(status: number, body: unknown) {
	vi.mocked(fetch).mockResolvedValue(
		new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
	);
}
