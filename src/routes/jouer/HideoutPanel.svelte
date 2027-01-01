<script lang="ts">
	import { tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import type { SoundPlayer } from '$lib/audio';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import type { RewardCatalogue, RewardDefinition } from '$lib/engine/rewards';
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import type { ObjectMove } from '$lib/state/belongings';
	import type { Frame } from '$lib/ui/companion/geometry';
	import { trophyKeys } from '$lib/ui/companion/items';
	import RewardPicture from '$lib/ui/companion/RewardPicture.svelte';
	import Button from '$lib/ui/components/Button.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { draggable, type DragCallbacks, type DragPoint } from '$lib/ui/hideout/drag';
	import {
		COMPANION_TARGET,
		dropZones,
		objectFrame,
		sameTarget,
		scenePoint,
		shareOf,
		targetAt,
		zoneOf,
		type HideoutTarget
	} from '$lib/ui/hideout/drop';
	import HideoutScene, { type SceneObject } from '$lib/ui/hideout/HideoutScene.svelte';
	import {
		arrangeHideout,
		HIDEOUT_RULES,
		isWearable,
		placesOf,
		storedObjects,
		type HideoutLayout
	} from './hideout';

	/*
	 * « Ma cabane » (ADR-071): the child takes an object and sets it down in the cabin. An object is
	 * dragged with a mouse, a finger or a pen, or taken by a click, a touch or Enter and set down by
	 * another on a place that lights up (WCAG 2.5.7). « Mes objets » holds what is not in the cabin;
	 * the companion wears what is dropped on it. Every change is kept at once.
	 */

	interface Props {
		catalogue: RewardCatalogue;
		/** Identifiers of what the child owns (`ownedRewards`). */
		owned: ReadonlySet<string>;
		/** What the profile keeps (`Profile.hideout`). */
		layout: HideoutLayout;
		/** Identifiers of the items the companion really wears, none of them in the cabin. */
		wornIds: readonly string[];
		saveFailed: boolean;
		/** Every move is kept at once. */
		onmove: (move: ObjectMove) => void;
		onback: () => void;
		/** Heard, softly, when an object lands (it follows the sound setting of the profile). */
		sounds?: SoundPlayer;
		/** Says the sentence of the cabin when the child asks for it, once it is recorded; never by itself. */
		voice: VoicePlayer;
	}

	let { catalogue, owned, layout, wornIds, saveFailed, onmove, onback, sounds, voice }: Props =
		$props();

	const PLACE_LABELS: Readonly<Record<string, () => string>> = {
		ceiling: m.play_hideout_place_ceiling,
		wall: m.play_hideout_place_wall,
		pegs: m.play_hideout_place_pegs,
		window: m.play_hideout_place_window,
		shelf: m.play_hideout_place_shelf,
		'coat-stand': m.play_hideout_place_coat_stand,
		chest: m.play_hideout_place_chest,
		desk: m.play_hideout_place_desk,
		rug: m.play_hideout_place_rug,
		corner: m.play_hideout_place_corner
	};
	const rules = HIDEOUT_RULES;
	/** Places of the data that this screen can name: an unknown one is not offered. */
	const places = rules.places.filter((place) => Object.hasOwn(PLACE_LABELS, place));

	type Origin = { readonly kind: 'place'; readonly place: string } | { readonly kind: 'stored' };
	const STORED: Origin = { kind: 'stored' };

	function placeOrigin(place: string): Origin {
		return { kind: 'place', place };
	}

	interface Held {
		readonly reward: RewardDefinition;
		readonly from: Origin;
	}

	/** Where an object can be let go: a target of the cabin, or « Mes objets ». */
	type Aim = HideoutTarget | 'store';

	let held = $state<Held | null>(null);
	/** The object held is being dragged, under the hand at `hand`. */
	let dragging = $state(false);
	let hand = $state<DragPoint | null>(null);
	let aimed = $state<Aim | null>(null);
	let landed = $state<{ readonly place: string; readonly run: number } | null>(null);
	let status = $state('');
	/** The object of « Mes objets » reached by Tab (roving focus). */
	let currentTile = $state<string | null>(null);
	let root = $state<HTMLElement>();
	let sceneBox = $state<HTMLElement>();
	let storage = $state<HTMLElement>();
	let sceneSticky = $state(false);
	let sceneStuck = $state(false);
	/** « Mes objets » is beside the cabin: it scrolls by itself, the page stays (audit V-18). */
	let storageBeside = $state(false);

	const arranged = $derived(arrangeHideout(layout, rules, catalogue, owned));
	const objects = $derived<Readonly<Record<string, SceneObject>>>(
		Object.fromEntries(
			[...arranged].map(([place, reward]) => [
				place,
				{ artId: reward.artId, keys: trophyKeys(reward) }
			])
		)
	);
	const stored = $derived(storedObjects(arranged, rules, catalogue, owned));
	const worn = $derived(new Set(wornIds));
	const ownsAnything = $derived(arranged.size > 0 || stored.length > 0);
	const hint = m.play_hideout_hint();
	/** The sentence that tells what to do is on screen: nothing held or just done replaces it. */
	const hinting = $derived(status === '' && ownsAnything);
	const targets = $derived(held === null ? [] : targetsOf(held));
	/** The object held can go back to « Mes objets »: it is in the cabin, or on the companion. */
	const canStore = $derived(
		held !== null && (held.from.kind === 'place' || worn.has(held.reward.id))
	);
	const heldPlace = $derived(held?.from.kind === 'place' ? held.from.place : null);
	const tabTile = $derived(
		stored.some((reward) => reward.id === currentTile) ? currentTile : (stored[0]?.id ?? null)
	);

	function placeLabel(place: string): string {
		return PLACE_LABELS[place]?.() ?? place;
	}

	/** A title of the catalogue inside a sentence: « la toque de chef ». */
	function inSentence(title: string): string {
		return title.charAt(0).toLocaleLowerCase(getLocale()) + title.slice(1);
	}

	function placeName(place: string): string {
		const reward = arranged.get(place);
		return reward
			? m.play_hideout_place_with({ place: placeLabel(place), item: inSentence(reward.title) })
			: m.play_hideout_place_free({ place: placeLabel(place) });
	}

	function targetKey(target: HideoutTarget): string {
		return target.kind === 'place' ? target.place : target.kind;
	}

	function targetName(target: HideoutTarget): string {
		return target.kind === 'place' ? placeName(target.place) : m.play_hideout_companion();
	}

	function canWearNow(reward: RewardDefinition): boolean {
		return isWearable(reward) && !worn.has(reward.id);
	}

	/** Where the object held may go, in the order of the cabin: never where it already is. */
	function targetsOf({ reward, from }: Held): readonly HideoutTarget[] {
		const fits = placesOf(rules, reward);
		const list: HideoutTarget[] = places
			.filter((place) => fits.includes(place) && !(from.kind === 'place' && from.place === place))
			.map((place) => ({ kind: 'place', place }));
		if (canWearNow(reward)) list.push(COMPANION_TARGET);
		return list;
	}

	/** Where the object held was: let go there, it simply stays. */
	function homeOf({ reward, from }: Held): HideoutTarget | null {
		if (from.kind === 'place') return { kind: 'place', place: from.place };
		return worn.has(reward.id) ? COMPANION_TARGET : null;
	}

	function isLit(place: string): boolean {
		return targets.some((target) => target.kind === 'place' && target.place === place);
	}

	function inside(point: DragPoint, box: DOMRect): boolean {
		return (
			point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
		);
	}

	/** What a release at this point of the screen does; `null`: the object goes back. */
	function aimAt(point: DragPoint): Aim | null {
		if (held === null) return null;
		if (canStore && storage && inside(point, storage.getBoundingClientRect())) return 'store';
		if (!sceneBox) return null;
		const home = homeOf(held);
		const zones = dropZones(home === null ? targets : [...targets, home]);
		const found = targetAt(scenePoint(point.x, point.y, sceneBox.getBoundingClientRect()), zones);
		return found === null || sameTarget(found, home) ? null : found;
	}

	/** The element of an object, wherever it is now: in the cabin or in « Mes objets ». */
	function elementOf(rewardId: string): HTMLElement | null {
		const id = CSS.escape(rewardId);
		return (
			root?.querySelector<HTMLElement>(
				`[data-hideout-object="${id}"], [data-hideout-tile="${id}"]`
			) ?? null
		);
	}

	function take(reward: RewardDefinition, from: Origin) {
		held = { reward, from };
		aimed = null;
		const said = canWearNow(reward) ? m.play_hideout_taken_wearable : m.play_hideout_taken;
		status = said({ item: reward.title });
	}

	/** Taken without dragging: the places it may go become buttons, the first one focused. */
	async function takeToChoose(reward: RewardDefinition, from: Origin) {
		take(reward, from);
		await tick();
		root?.querySelector<HTMLElement>('[data-hideout-target]')?.focus();
	}

	/** The object held goes back where it was; nothing changes. */
	async function putBack() {
		const was = held;
		held = null;
		dragging = false;
		hand = null;
		aimed = null;
		status = '';
		if (was === null) return;
		await tick();
		elementOf(was.reward.id)?.focus();
	}

	async function land(aim: Aim) {
		const was = held;
		if (was === null) return;
		const { reward } = was;
		const item = inSentence(reward.title);
		held = null;
		dragging = false;
		hand = null;
		aimed = null;
		if (aim === 'store') {
			const takenOff = worn.has(reward.id);
			onmove({ kind: 'put-away', objectId: reward.id });
			status = takenOff
				? m.play_hideout_done_take_off({ item })
				: m.play_hideout_done_store({ item });
		} else if (aim.kind === 'companion') {
			onmove({ kind: 'wear', objectId: reward.id });
			status = m.play_hideout_done_wear({ item });
			sounds?.play('correct');
		} else {
			const place = placeLabel(aim.place);
			const before = arranged.get(aim.place);
			onmove({ kind: 'set-down', objectId: reward.id, place: aim.place });
			const done = m.play_hideout_done_put({ place, item });
			status =
				before && before.id !== reward.id
					? `${done} ${m.play_hideout_returned({ item: inSentence(before.title) })}`
					: done;
			landed = { place: aim.place, run: (landed?.run ?? 0) + 1 };
			sounds?.play('correct');
		}
		currentTile = reward.id;
		await tick();
		elementOf(reward.id)?.focus();
	}

	/** A click, a touch or Enter on an object takes it, or puts it back if it was held. */
	function press(reward: RewardDefinition, from: Origin) {
		if (held?.reward.id === reward.id) void putBack();
		else void takeToChoose(reward, from);
	}

	function dragOf(reward: RewardDefinition, from: Origin): () => DragCallbacks {
		return () => ({
			start: (point) => {
				take(reward, from);
				dragging = true;
				hand = point;
			},
			move: (point) => {
				hand = point;
				aimed = aimAt(point);
			},
			drop: (point) => {
				const aim = aimAt(point);
				void (aim === null ? putBack() : land(aim));
			},
			cancel: () => void putBack()
		});
	}

	/** Arrows go from one button to the next of a list, Home and End to its ends. */
	function rove(event: KeyboardEvent, selector: string) {
		const list = [...(root?.querySelectorAll<HTMLElement>(selector) ?? [])];
		const index = list.findIndex((button) => button === event.currentTarget);
		if (index < 0) return;
		const last = list.length - 1;
		const next =
			event.key === 'ArrowDown' || event.key === 'ArrowRight'
				? Math.min(index + 1, last)
				: event.key === 'ArrowUp' || event.key === 'ArrowLeft'
					? Math.max(index - 1, 0)
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? last
							: null;
		if (next === null) return;
		event.preventDefault();
		list[next]?.focus();
	}

	/** Escape puts the object held back, before it would leave the screen (`ScreenFrame`). */
	function escapeFirst(event: KeyboardEvent) {
		if (event.key !== 'Escape' || held === null) return;
		event.preventDefault();
		void putBack();
	}

	/** A click beside the objects, the places and « Ranger » puts the object held back. */
	function clickElsewhere(event: MouseEvent) {
		if (held === null || dragging || event.defaultPrevented) return;
		const target = event.target;
		if (target instanceof Element && target.closest('[data-hideout-hold]')) return;
		void putBack();
	}

	/**
	 * A zone of the cabin, as hundredths of its drawing, for the button laid over it: a position
	 * computed from the drawing (rule 7 of the tokens), never a design size.
	 */
	function over(frame: Frame | null): Attachment<HTMLElement> {
		return (node) => {
			if (frame === null) return;
			const share = shareOf(frame);
			node.style.setProperty('--dd-hideout-zone-x', `${share.x}%`);
			node.style.setProperty('--dd-hideout-zone-y', `${share.y}%`);
			node.style.setProperty('--dd-hideout-zone-width', `${share.width}%`);
			node.style.setProperty('--dd-hideout-zone-height', `${share.height}%`);
		};
	}

	/** The object dragged follows the hand. */
	function follow(point: DragPoint): Attachment<HTMLElement> {
		return (node) => {
			node.style.setProperty('--dd-hideout-drag-x', `${point.x}px`);
			node.style.setProperty('--dd-hideout-drag-y', `${point.y}px`);
		};
	}

	/** Stacked under « Mes objets », the cabin stays at the top only if it leaves most of the screen. */
	const STICKY_SHARE_MAX = 0.5;

	/**
	 * The cabin is as large as the height of the screen allows, « Mes objets » in view beside or
	 * under it (ADR-085): the room measures where it starts on the page. While the child goes down
	 * « Mes objets », the cabin stays in view; stacked above it, only when it takes less than half
	 * the screen, and what the keyboard reaches then scrolls into view below it (WCAG 2.4.11).
	 */
	const fitRoom: Attachment<HTMLElement> = (room) => {
		const html = document.documentElement;
		const measure = () => {
			const top = room.getBoundingClientRect().top + window.scrollY;
			room.style.setProperty('--dd-hideout-scene-top', `${top}px`);
			const drawing = room.querySelector('[data-hideout-scene]');
			const column = room.querySelector('[data-hideout-side]');
			if (!drawing || !column) return;
			const scene = drawing.getBoundingClientRect();
			const stacked = column.getBoundingClientRect().top >= scene.bottom - 1;
			sceneSticky = stacked
				? scene.height < window.innerHeight * STICKY_SHARE_MAX
				: scene.height <= window.innerHeight;
			sceneStuck = stacked && sceneSticky;
			storageBeside = !stacked;
			if (sceneStuck) html.style.setProperty('--dd-hideout-stuck-height', `${scene.height}px`);
			else html.style.removeProperty('--dd-hideout-stuck-height');
		};
		measure();
		const watcher = new ResizeObserver(measure);
		watcher.observe(room);
		window.addEventListener('resize', measure);
		return () => {
			watcher.disconnect();
			window.removeEventListener('resize', measure);
			html.style.removeProperty('--dd-hideout-stuck-height');
		};
	};
</script>

<svelte:window onkeydowncapture={escapeFirst} onclick={clickElsewhere} />

{#snippet dino()}
	<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
		<path d="M7 9L8.5 4.5L11 8M11 8L13 3.5L15 8M15 8L17.5 5L18 10" />
		<circle cx="12" cy="14.5" r="6.5" />
	</svg>
{/snippet}

<ScreenFrame
	title={m.play_hideout_title()}
	roomy
	back={{ label: m.play_hideout_back(), onclick: onback }}
>
	<div class="room" bind:this={root} {@attach fitRoom}>
		<div
			class="scene"
			data-hideout-scene
			data-sticky={sceneSticky || undefined}
			data-stuck={sceneStuck || undefined}
			data-holding={held !== null || undefined}
			bind:this={sceneBox}
		>
			<HideoutScene
				{objects}
				lit={targets}
				aimed={aimed === 'store' ? null : aimed}
				held={heldPlace}
				{dragging}
				{landed}
				still={held !== null}
			/>
			<div class="layer">
				{#each places as place (place)}
					{@const reward = arranged.get(place)}
					{#if reward && !isLit(place)}
						{@const from = placeOrigin(place)}
						<button
							type="button"
							class="object"
							data-hideout-object={reward.id}
							data-hideout-hold
							data-place={place}
							data-held={held?.reward.id === reward.id || undefined}
							aria-pressed={held?.reward.id === reward.id}
							aria-label={placeName(place)}
							{@attach over(objectFrame(place, reward.artId))}
							{@attach draggable(dragOf(reward, from))}
							onclick={() => press(reward, from)}
						></button>
					{/if}
				{/each}
				{#each targets as target (targetKey(target))}
					<button
						type="button"
						class="target"
						data-hideout-target={targetKey(target)}
						data-hideout-hold
						aria-label={targetName(target)}
						{@attach over(zoneOf(target))}
						onclick={() => land(target)}
						onfocus={() => (aimed = target)}
						onblur={() => (aimed = null)}
						onpointerenter={() => {
							if (!dragging) aimed = target;
						}}
						onpointerleave={() => {
							if (!dragging) aimed = null;
						}}
						onkeydown={(event) => rove(event, '[data-hideout-target]')}
					></button>
				{/each}
			</div>
		</div>

		<div class="side" data-hideout-side data-beside={storageBeside || undefined}>
			<!-- « Écouter » beside the sentence that tells what to do, once it is recorded (answer C4). -->
			<div class="said" data-hideout-said>
				{#if hinting}
					<ListenButton text={hint} player={voice} />
				{/if}
				<p class="status" role="status" data-hideout-status>
					{status || (ownsAnything ? hint : m.play_hideout_welcome())}
				</p>
			</div>
			{#if ownsAnything}
				<section
					class="storage"
					aria-labelledby="hideout-storage"
					data-hideout-storage
					data-lit={(canStore && dragging) || undefined}
					data-aimed={aimed === 'store' || undefined}
					bind:this={storage}
				>
					<div class="storage-head">
						<h2 id="hideout-storage">{m.play_hideout_storage()}</h2>
						{#if canStore}
							<Button
								variant="secondary"
								size="sm"
								data-hideout-hold
								data-hideout-put-away
								onclick={() => land('store')}
							>
								{m.play_hideout_put_away()}
							</Button>
						{/if}
					</div>
					{#if stored.length === 0}
						<p class="hint">{m.play_hideout_storage_empty()}</p>
					{:else}
						<ul class="tiles">
							{#each stored as reward (reward.id)}
								{@const wornNow = worn.has(reward.id)}
								{@const isHeld = held?.reward.id === reward.id}
								<li>
									<button
										type="button"
										class="tile"
										data-hideout-tile={reward.id}
										data-hideout-hold
										data-held={isHeld || undefined}
										data-dragging={(isHeld && dragging) || undefined}
										data-worn={wornNow || undefined}
										tabindex={reward.id === tabTile ? 0 : -1}
										aria-pressed={isHeld}
										aria-label={wornNow
											? m.play_hideout_object_worn({ item: reward.title })
											: reward.title}
										{@attach draggable(dragOf(reward, STORED))}
										onclick={() => press(reward, STORED)}
										onfocus={() => (currentTile = reward.id)}
										onkeydown={(event) => rove(event, '[data-hideout-tile]')}
									>
										<span class="thumb" aria-hidden="true">
											<RewardPicture
												artId={reward.artId}
												kind={reward.kind}
												owned
												label={reward.title}
												keys={trophyKeys(reward)}
											/>
										</span>
										{#if wornNow}
											<span class="badge" aria-hidden="true">{@render dino()}</span>
										{/if}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</section>
			{/if}
			{#if saveFailed}
				<p class="warning" role="alert">{m.play_hideout_save_error()}</p>
			{/if}
		</div>
	</div>

	{#if dragging && held && hand}
		<div class="ghost" aria-hidden="true" data-hideout-ghost {@attach follow(hand)}>
			<RewardPicture
				artId={held.reward.artId}
				kind={held.reward.kind}
				owned
				label={held.reward.title}
				keys={trophyKeys(held.reward)}
			/>
		</div>
	{/if}
</ScreenFrame>

<style>
	/*
	 * What the keyboard reaches scrolls into view below the cabin when it stays at the top above
	 * « Mes objets », never under it (2.4.11): its measured height (`fitRoom`).
	 */
	:global(html:has([data-hideout-scene][data-stuck])) {
		scroll-padding-block-start: calc(var(--dd-hideout-stuck-height) + var(--dd-space-md));
	}

	.room {
		display: flex;
		flex-wrap: wrap;
		align-items: start;
		gap: var(--dd-space-lg);
		inline-size: 100%;
	}

	/*
	 * The cabin takes all the room it can: as wide as the page beside « Mes objets », as tall as
	 * the screen below the title (1.75 times as wide as tall), never narrower than its minimum.
	 */
	.scene {
		position: relative;
		z-index: var(--dd-z-index-sticky);
		flex: 1000 1 var(--dd-size-hideout-scene);
		min-inline-size: var(--dd-size-hideout-scene-min);
		max-inline-size: calc(
			var(--dd-size-viewport-full) * 1.75 - var(--dd-hideout-scene-top) * 1.75 -
				var(--dd-space-xl) * 1.75 - var(--dd-border-width-target)
		);
		overflow: hidden;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-base);
		box-shadow: var(--dd-shadow-md);
	}

	.scene[data-sticky] {
		position: sticky;
		inset-block-start: 0;
	}

	/* The buttons laid over the drawing, each over its object, its place or the companion. */
	.layer {
		position: absolute;
		inset: 0;
	}

	.object,
	.target {
		position: absolute;
		inset-block-start: var(--dd-hideout-zone-y);
		inset-inline-start: var(--dd-hideout-zone-x);
		inline-size: var(--dd-hideout-zone-width);
		min-inline-size: var(--dd-size-touch-target-min);
		block-size: var(--dd-hideout-zone-height);
		min-block-size: var(--dd-size-touch-target-min);
		padding: 0;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: transparent;
		border-radius: var(--dd-radius-md);
		background-color: transparent;
		cursor: pointer;
		translate: -50% -50%;
	}

	/* A finger on an object drags it; elsewhere on the cabin, it scrolls the page. */
	.object,
	.tile {
		cursor: grab;
		touch-action: none;
		user-select: none;
	}

	.object:hover {
		border-style: dashed;
		border-color: var(--dd-color-hideout-mark);
	}

	.target {
		z-index: var(--dd-z-index-raised);
	}

	.object[data-held] {
		border-style: solid;
		border-color: var(--dd-color-hideout-mark);
		border-width: var(--dd-border-width-target);
	}

	/* Inside the button: the cabin clips what goes beyond its rounded edge. */
	.object:focus-visible,
	.target:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: calc(var(--dd-border-width-focus) * -1);
	}

	.tile:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-border-width-thick);
	}

	.side {
		display: grid;
		flex: 1 1 var(--dd-size-hideout-storage);
		gap: var(--dd-space-sm);
		text-align: start;
	}

	/*
	 * Beside the cabin, « Mes objets » goes down to the foot of the screen and scrolls by itself: the
	 * cabin, where the objects go, never leaves the screen.
	 */
	.side[data-beside] {
		grid-template-rows: auto minmax(0, 1fr) auto;
		min-block-size: var(--dd-size-hideout-storage-min);
		max-block-size: calc(
			var(--dd-size-viewport-full) - var(--dd-hideout-scene-top) - var(--dd-space-xl)
		);
	}

	.side[data-beside] .storage {
		grid-template-rows: auto minmax(0, 1fr);
		min-block-size: 0;
	}

	/*
	 * Room for what an object draws around itself: its mark, its frame, its shadow once lifted. The
	 * frame says that the list is a box of its own, with more in it, where the scroll bar hides.
	 */
	.side[data-beside] .tiles {
		border-color: var(--dd-color-border-subtle);
		border-style: solid;
		border-width: var(--dd-border-width-thin);
		border-radius: var(--dd-radius-md);
		align-content: start;
		overflow-y: auto;
		padding: var(--dd-space-sm);
	}

	/* A screen taller than wide: the cabin over the whole width, the objects under it. */
	@media (orientation: portrait) {
		.scene {
			flex-basis: 100%;
			max-inline-size: none;
		}

		.side {
			flex-basis: 100%;
		}
	}

	.said {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-sm) var(--dd-space-md);
	}

	.status {
		flex: 1 1 auto;
		min-block-size: calc(var(--dd-font-size-base) * 1.6);
		font-weight: var(--dd-font-weight-bold);
	}

	.storage {
		display: grid;
		gap: var(--dd-space-sm);
		padding: var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: dashed;
		border-color: transparent;
		border-radius: var(--dd-radius-lg);
	}

	/* An object of the cabin dragged can go back here: the frame shows it, fuller under the hand. */
	.storage[data-lit] {
		border-color: var(--dd-color-hideout-mark);
	}

	.storage[data-aimed] {
		border-style: solid;
		border-width: var(--dd-border-width-target);
		background-color: var(--dd-color-surface-sunken);
	}

	.storage-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--dd-space-sm);
		min-block-size: var(--dd-size-touch-target-min);
	}

	h2 {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
	}

	.hint {
		color: var(--dd-color-text-secondary);
	}

	/* Room between the objects: a finger there scrolls the page. */
	.tiles {
		display: flex;
		flex-wrap: wrap;
		gap: var(--dd-space-md);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.tile {
		position: relative;
		display: grid;
		place-items: center;
		inline-size: var(--dd-size-hideout-tile);
		block-size: var(--dd-size-hideout-tile);
		padding: 0;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		transition-property: translate, scale, box-shadow, opacity;
		transition-duration: var(--dd-duration-hideout-lift);
		transition-timing-function: var(--dd-easing-standard);
	}

	.tile:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	/* Taken, the object rises; dragged away, it leaves its trace until it lands. */
	.tile[data-held] {
		border-color: var(--dd-color-hideout-mark);
		border-width: var(--dd-border-width-target);
		box-shadow: var(--dd-shadow-lg);
		translate: 0 calc(var(--dd-space-xs) * -1);
		scale: var(--dd-scale-lift);
	}

	.tile[data-dragging] {
		box-shadow: none;
		opacity: var(--dd-opacity-hideout-left);
		translate: 0 0;
		scale: 1;
	}

	.thumb {
		display: block;
		inline-size: var(--dd-size-hideout-thumb);
		pointer-events: none;
	}

	/* What the companion wears carries its mark: a shape, not only a colour. */
	.badge {
		position: absolute;
		inset-block-start: calc(var(--dd-space-xs) * -1);
		inset-inline-end: calc(var(--dd-space-xs) * -1);
		display: grid;
		place-items: center;
		inline-size: var(--dd-size-hideout-badge);
		block-size: var(--dd-size-hideout-badge);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-surface-raised);
		padding: var(--dd-space-xs);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-accent-base);
	}

	.badge svg {
		inline-size: 100%;
		block-size: 100%;
		fill: transparent;
		stroke: var(--dd-color-text-on-accent);
		stroke-width: var(--dd-border-width-drawing-bold);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	/* The object under the hand, lifted above everything, never in the way of what is below. */
	@keyframes dd-hideout-lift {
		0% {
			scale: 1;
		}

		100% {
			scale: var(--dd-scale-lift);
		}
	}

	.ghost {
		position: fixed;
		inset-block-start: var(--dd-hideout-drag-y);
		inset-inline-start: var(--dd-hideout-drag-x);
		z-index: var(--dd-z-index-overlay);
		inline-size: var(--dd-size-hideout-ghost);
		padding: var(--dd-space-xs);
		border-width: var(--dd-border-width-target);
		border-style: solid;
		border-color: var(--dd-color-hideout-mark);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		box-shadow: var(--dd-shadow-lg);
		pointer-events: none;
		translate: -50% -75%;
		scale: var(--dd-scale-lift);
		animation-name: dd-hideout-lift;
		animation-duration: var(--dd-duration-hideout-lift);
		animation-timing-function: var(--dd-easing-standard);
	}

	.warning {
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}
</style>
