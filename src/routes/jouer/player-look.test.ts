import { describe, expect, it } from 'vitest';
import { createProfile, withCompanion, withEarnedRewards } from '$lib/state/profile';
import type { Profile } from '$lib/state/types';
import { PLAIN_APPEARANCE } from '$lib/ui/companion/appearance';
import { playerAppearance } from './player-look';
import { REWARD_CATALOGUE } from './rewards';

const ITEM = REWARD_CATALOGUE.rewards.find((reward) => reward.kind === 'item');
const COLOR = REWARD_CATALOGUE.colors.at(-1);
if (!ITEM || !COLOR) throw new Error('expected an item and a colour in the catalogue');

function newPlayer(): Profile {
	return createProfile({ id: 'kid', name: 'Kid', now: 1, platform: 'pc' });
}

function dressed(profile: Profile, colorId: string | null, wornItemIds: readonly string[]) {
	return withCompanion(profile, { ...profile.companion, colorId, wornItemIds });
}

describe('playerAppearance', () => {
	it('gives a new player the companion as it comes', () => {
		expect(playerAppearance(newPlayer())).toEqual(PLAIN_APPEARANCE);
	});

	it('gives the colour the player chose and what the companion wears, as on the map', () => {
		const owner = withEarnedRewards(newPlayer(), [ITEM.id]);
		expect(playerAppearance(dressed(owner, COLOR.id, [ITEM.id]))).toEqual({
			colorId: COLOR.id,
			itemArtIds: [ITEM.artId]
		});
	});

	it('never shows on the companion an object the player does not own', () => {
		expect(playerAppearance(dressed(newPlayer(), null, [ITEM.id])).itemArtIds).toEqual([]);
	});
});
