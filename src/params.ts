import { defineParams } from '@sveltejs/kit/params';

/**
 * A single file name: docs assets. No slashes, and no dot segments, which URL
 * encoding leaves alone.
 *
 * SvelteKit decodes the param first, so `%2F` arrives as `/` and `100%25.png`
 * as `100%.png`: the name the route will get.
 */
export const matchFilename = (name: string) =>
	name !== '.' && name !== '..' && /^[^/\\]{1,255}$/.test(name);

/**
 * A macro's name, as the bot allows them (its `macro_name_pattern`): letters and underscores, with
 * at least one letter. Its length is the API's to check.
 */
export const matchMacroname = (param: string) => /^_*[A-Za-z][A-Za-z_]*$/.test(param);

/** A MongoDB ObjectId: character and rolepost IDs. */
export const matchObjectid = (param: string) => /^[0-9a-f]{24}$/i.test(param);

/** A Discord snowflake: guild IDs. */
export const matchSnowflake = (param: string) => /^\d{1,20}$/.test(param);

/**
 * A character wizard token, like "frivolous-giraffe-wench". The bot owns the
 * format, so this only keeps out what could change the API path.
 */
export const matchWizardtoken = (param: string) => /^[\w-]{1,100}$/.test(param);

export const params = defineParams({
	filename: (param) => (matchFilename(param) ? param : undefined),
	macroname: (param) => (matchMacroname(param) ? param : undefined),
	objectid: (param) => (matchObjectid(param) ? param : undefined),
	snowflake: (param) => (matchSnowflake(param) ? param : undefined),
	wizardtoken: (param) => (matchWizardtoken(param) ? param : undefined)
});
