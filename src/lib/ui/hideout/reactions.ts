import type { DecorationArt } from './decorations';

/** How an object answers when the child touches it: once, briefly, never by itself. */
export type Reaction = 'swing' | 'hop' | 'shake' | 'rise';

/** The objects that do not simply swing (hung) or hop (standing), by `artId`. */
const OWN_REACTIONS: Readonly<Record<string, Reaction>> = {
	'alarm-clock': 'shake',
	'bulb-horn': 'shake',
	'souvenir-snow-globe': 'shake',
	'souvenir-marbles': 'shake',
	'souvenir-volcano': 'shake',
	'souvenir-pot': 'shake',
	'party-balloons': 'rise',
	'souvenir-balloon': 'rise',
	'souvenir-submarine': 'rise',
	'astronaut-helmet': 'rise'
};

export function reactionOf(artId: string, { mount }: Pick<DecorationArt, 'mount'>): Reaction {
	return OWN_REACTIONS[artId] ?? (mount === 'hang' ? 'swing' : 'hop');
}
