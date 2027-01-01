import type { Component } from 'svelte';
import GarageRoom from './GarageRoom.svelte';
import GardenRoom from './GardenRoom.svelte';
import KitchenRoom from './KitchenRoom.svelte';
import PostRoom from './PostRoom.svelte';
import StarsRoom from './StarsRoom.svelte';
import TravelRoom from './TravelRoom.svelte';
import TreeRoom from './TreeRoom.svelte';

/** The drawing of each room of `content/common/hideout.json` (tested). */
export const ROOM_DRAWINGS: Readonly<Record<string, Component<{ uid: string }>>> = {
	tree: TreeRoom,
	kitchen: KitchenRoom,
	stars: StarsRoom,
	garden: GardenRoom,
	garage: GarageRoom,
	post: PostRoom,
	travel: TravelRoom
};
