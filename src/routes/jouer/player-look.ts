import { ownedRewards, resolveCompanion } from '$lib/engine/rewards';
import { readBelongings } from '$lib/state/belongings';
import type { Profile } from '$lib/state/types';
import { PLAIN_APPEARANCE, type CompanionAppearance } from '$lib/ui/companion/appearance';
import { appearanceOf } from './companion';
import { progressionFor } from './content';
import { belongingRules, HIDEOUT_RULES } from './hideout';
import { rewardCatalogueFor } from './rewards';

/**
 * How the companion of a player looks before the player is chosen (« Qui joue ? »): its colour and
 * what it wears, worked out as on the map, so that each child knows their own at a glance. Without a
 * progression or a catalogue for the player's keyboard, the companion keeps the colour it comes with.
 */
export function playerAppearance(profile: Profile): CompanionAppearance {
	const progression = progressionFor(profile.settings.layoutId);
	const catalogue = progression ? rewardCatalogueFor(progression) : undefined;
	if (!progression || !catalogue) return PLAIN_APPEARANCE;
	const owned = ownedRewards(catalogue, progression, profile.progress, profile.earnedRewardIds);
	const spots = readBelongings(profile, belongingRules(HIDEOUT_RULES, catalogue, owned));
	return appearanceOf(resolveCompanion(catalogue, owned, spots.companion));
}
