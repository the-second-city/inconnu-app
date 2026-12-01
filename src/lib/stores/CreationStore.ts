import { writable } from 'svelte/store';
import type { Guild } from '#lib/types.ts';

export interface CreationInfo {
	character_id: string;
	guild: Guild;
	character_name: string;
	has_premium: boolean;
}

export const creationInfoStore = writable<CreationInfo | null>(null);
