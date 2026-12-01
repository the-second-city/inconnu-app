// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { AppSession } from '#lib/server/auth.ts';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			/** The signed-in viewer, or null (looked up once per request). */
			auth: () => Promise<AppSession | null>;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
