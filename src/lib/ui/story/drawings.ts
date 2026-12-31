import type { Component } from 'svelte';
import { lazy, type Lazy } from '../lazy';
import type { StoryArtGroup } from './art-ids';
import type { StoryPhase } from './phase';

export type StoryDrawing = Component<{ art: string; phase: StoryPhase }>;

/** The drawings of each world, a file of its own: a picture fetches those of its world only. */
export const STORY_DRAWINGS: Readonly<Record<StoryArtGroup, Lazy<StoryDrawing>>> = {
	dinosaurs: lazy(() => import('./art/DinosaursArt.svelte')),
	kitchen: lazy(() => import('./art/KitchenArt.svelte')),
	zoo: lazy(() => import('./art/ZooArt.svelte')),
	space: lazy(() => import('./art/SpaceArt.svelte')),
	circuit: lazy(() => import('./art/CircuitArt.svelte')),
	post: lazy(() => import('./art/PostArt.svelte'))
};
