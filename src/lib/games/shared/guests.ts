/**
 * The themes of world that have a guest drawn in `WorldGuest.svelte` (`WorldDefinition.themeId`):
 * a theme added to the progression needs its guest here and its drawing there (a test checks it).
 */
export const GUEST_THEMES = [
	'dinos',
	'cuisine',
	'espace',
	'animaux',
	'vehicules',
	'general'
] as const;

export type GuestTheme = (typeof GUEST_THEMES)[number];

export function isGuestTheme(theme: string): theme is GuestTheme {
	return (GUEST_THEMES as readonly string[]).includes(theme);
}
