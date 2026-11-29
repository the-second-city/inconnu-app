/**
 * Where the header's sign-in returns, when the page has a better place than itself. Signing in
 * leaves the site for Discord, so a page whose content lives only in memory (the wizard's
 * success page) would come back empty; it names where to go instead.
 */
export const signInReturn = $state<{ path: string | null }>({ path: null });

/**
 * While the calling component is mounted, the header's sign-in returns to `path()` (null for the
 * page itself). Call it while the component initializes, as it sets up an effect.
 */
export const returnSignInTo = (path: () => string | null): void => {
	$effect(() => {
		signInReturn.path = path();
		return () => {
			signInReturn.path = null;
		};
	});
};
