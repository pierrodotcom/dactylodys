import { describe, expect, it } from 'vitest';
import { LAYOUT_IDS } from '$lib/keyboard/layout-ids';
import { progressionFor } from './content';
import { WORLD_STAGES } from './world-stage';

/** Drawn by the landscape of the hatching (`WorldStage.svelte`). */
const DINOSAURS = 'dinos';

describe('WORLD_STAGES', () => {
	it('has a place for the result of every world of every progression', () => {
		for (const layoutId of LAYOUT_IDS) {
			for (const { themeId } of progressionFor(layoutId)?.worlds ?? []) {
				if (themeId === DINOSAURS) continue;
				expect(WORLD_STAGES[themeId]?.length, themeId).toBeGreaterThan(0);
			}
		}
	});
});
