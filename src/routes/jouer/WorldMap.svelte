<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { VoicePlayer } from '$lib/audio/voice-types';
	import type { ProgressionDefinition } from '$lib/engine/progression/types';
	import type { Profile } from '$lib/state/types';
	import { m } from '$lib/paraglide/messages.js';
	import Button from '$lib/ui/components/Button.svelte';
	import Companion from '$lib/ui/components/Companion.svelte';
	import ListenButton from '$lib/ui/components/ListenButton.svelte';
	import ScreenFrame, { SCREEN_TITLE_ID } from '$lib/ui/components/ScreenFrame.svelte';
	import Stars from '$lib/ui/components/Stars.svelte';
	import TrophyArt from '$lib/ui/companion/TrophyArt.svelte';
	import { isInView, revealInView } from '$lib/ui/focus';
	import StoryPicture from '$lib/ui/story/StoryPicture.svelte';
	import type { TourPrize } from './companion';
	import { isMotionReduced } from './game-settings';
	import {
		companionSpot,
		foldedOnArrival,
		isOpenOnMap,
		layoutMap,
		mapMoveForKey,
		mapWorldOf,
		moveOnMap,
		showsKeysHint,
		tourOfWorld,
		worldStars,
		worldsToCome,
		type MapLesson,
		type MapWorld
	} from './map';
	import WorldFold from './WorldFold.svelte';

	interface Props {
		profile: Profile;
		progression: ProgressionDefinition;
		/** The key the companion asks help for, as named to the child; `null`: no help quest. */
		helpKey: string | null;
		/**
		 * Says the request of the companion, on demand, once it is recorded (audit P-12): the sentence
		 * shown names no key, so that one recording does for every key; the key is drawn beside it.
		 */
		voice: VoicePlayer;
		onopen: (lessonId: string) => void;
		onhelp: () => void;
		/** A game is on its way: its button, busy, asks for nothing more. */
		busy?: boolean;
		/** Opens the travel notebook; absent when the progression has no story. */
		onstory?: () => void;
		/** Opens the free practice of the words of the adult; absent without any word. */
		onfree?: () => void;
		/** Opens « Le petit mot libre »; absent before the world that brings it. */
		onnote?: () => void;
		/** « Le grand voyage », once the lessons are done; absent before. */
		onjourney?: () => void;
		onchangeplayer: () => void;
		/** The stamp each grand tour gives, by lesson: announced beside the tour (`tourPrizes`). */
		tourPrizes?: ReadonlyMap<string, TourPrize>;
		/** The picture that opens each world in the story, by world (`openingArts`): seen at a glance. */
		pictures?: ReadonlyMap<string, string>;
	}

	let {
		profile,
		progression,
		helpKey,
		voice,
		onopen,
		onhelp,
		busy = false,
		onstory,
		onfree,
		onnote,
		onjourney,
		onchangeplayer,
		tourPrizes = new Map(),
		pictures = new Map()
	}: Props = $props();

	/** The theme of each world gives it its ground on the map (`color.world.<theme>`). */
	const themes = $derived(new Map(progression.worlds.map((world) => [world.id, world.themeId])));

	/** "Later" hides the bubble until the map is shown again. */
	let helpLater = $state(false);
	let hero = $state<HTMLElement | null>(null);

	async function postponeHelp() {
		helpLater = true;
		await tick();
		hero?.focus();
	}

	const layout = $derived(
		layoutMap(
			progression,
			profile.progress,
			profile.openedWorldIds,
			profile.keptOpenLessonIds,
			profile.setAsideLessonIds
		)
	);
	/** The map scrolls to the bubble rather than to the lesson, so that the child sees the request. */
	const asking = $derived(helpKey !== null && !helpLater);
	/** Every lesson is passed: what the map proposes is the journey, no longer the last lesson. */
	const travelling = $derived(onjourney !== undefined && !asking);

	/** The finished worlds, folded in one line on arrival (audit E-19); never the world to play. */
	const foldable = $derived(foldedOnArrival(layout));
	/** The worlds still to come, postcards on arrival (audit V-04), each with the title before it. */
	const toCome = $derived(worldsToCome(layout));
	/** The folded worlds the child opened during this visit: nothing is kept in the profile. */
	let unfolded = $state<readonly string[]>([]);

	function isFolded(worldId: string): boolean {
		return (foldable.has(worldId) || toCome.has(worldId)) && !unfolded.includes(worldId);
	}

	/** The lesson chosen with the arrows, Tab or the mouse; `null`: the lesson the map proposes. */
	let chosenId = $state<string | null>(null);

	function isShown(lessonId: string): boolean {
		const world = mapWorldOf(layout, lessonId);
		return world !== undefined && !isFolded(world.id);
	}

	/** Where the companion stands: the only lesson of the map in the Tab order (roving focus). */
	const companionId = $derived(
		chosenId !== null && isOpenOnMap(layout, chosenId) && isShown(chosenId)
			? chosenId
			: layout.focusId
	);

	/** A folded world shows its lessons, a shown one folds; the companion never stays in a folded one. */
	function toggleWorld(worldId: string) {
		if (isFolded(worldId)) {
			unfolded = [...unfolded, worldId];
			return;
		}
		unfolded = unfolded.filter((id) => id !== worldId);
		if (chosenId !== null && mapWorldOf(layout, chosenId)?.id === worldId) chosenId = null;
	}

	function stampOf(world: MapWorld): TourPrize | undefined {
		const tourId = tourOfWorld(world);
		return tourId === null ? undefined : tourPrizes.get(tourId);
	}
	const companionLesson = $derived(
		layout.worlds.flatMap((world) => world.lessons).find((lesson) => lesson.id === companionId)
	);
	/** Reactive: the companion is placed again once the button of its lesson is drawn. */
	const lessonButtons = $state<Record<string, HTMLButtonElement>>({});

	/** Shown, and allowed to walk, once it stands somewhere: it never walks in from a corner. */
	let placed = $state(false);
	const still = $derived(isMotionReduced(profile.settings, prefersReducedMotion.current));

	onMount(() => {
		// The bubble of a help quest keeps the focus it has; otherwise the proposed lesson takes it.
		if (travelling) {
			const journey = hero?.querySelector<HTMLElement>('[data-journey]');
			journey?.focus({ preventScroll: true });
			if (journey && !isInView(journey)) journey.scrollIntoView({ block: 'center' });
			return;
		}
		if (!asking && companionId !== null) lessonButtons[companionId]?.focus({ preventScroll: true });
	});

	/**
	 * The arrows walk the companion from one open lesson to another, between the exercises (ADR-027),
	 * through every world: a folded world on the way opens to show the lesson reached.
	 */
	async function walkFrom(event: KeyboardEvent, lessonId: string) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const move = mapMoveForKey(event.key);
		if (move === null) return;
		event.preventDefault();
		const target = moveOnMap(layout, lessonId, move);
		if (target === null) return;
		const world = mapWorldOf(layout, target);
		if (world !== undefined && isFolded(world.id)) {
			unfolded = [...unfolded, world.id];
			await tick();
		}
		const button = lessonButtons[target];
		if (!button) return;
		chosenId = target;
		button.focus({ preventScroll: true });
		keepInView(button);
	}

	/** Scrolls only when the lesson leaves the screen (or goes under the bar), then brings it to the middle. */
	function keepInView(element: HTMLElement) {
		if (isInView(element)) return;
		element.scrollIntoView({ block: 'center', behavior: still ? 'instant' : 'smooth' });
	}

	/** The place comes from the measured lesson: the style sheet reads it in two custom properties. */
	function standBeside(lesson: MapLesson | undefined): Attachment<HTMLElement> {
		return (walker) => {
			const button = lesson ? lessonButtons[lesson.id] : undefined;
			const room = button?.closest('section');
			const trail = walker.parentElement;
			if (!lesson || !button || !room || !trail) return;
			const place = () => {
				const spot = companionSpot(
					trail.getBoundingClientRect(),
					room.getBoundingClientRect(),
					button.getBoundingClientRect(),
					{ width: walker.offsetWidth, height: walker.offsetHeight },
					lesson.side
				);
				walker.style.setProperty('--dd-map-companion-x', `${spot.x}px`);
				walker.style.setProperty('--dd-map-companion-y', `${spot.y}px`);
			};
			place();
			const frame = requestAnimationFrame(() => (placed = true));
			const resize = new ResizeObserver(place);
			resize.observe(trail);
			return () => {
				cancelAnimationFrame(frame);
				resize.disconnect();
			};
		};
	}
</script>

{#if layout.worlds.length > 0}
	<ScreenFrame title={m.play_map_title()} focusHeading={asking || companionId === null}>
		<div class="hero" tabindex="-1" bind:this={hero}>
			<Companion mood="idle" />
			<p class="greeting">{m.play_map_greeting({ name: profile.name })}</p>
			{#if onstory}
				<Button variant="secondary" onclick={onstory}>{m.play_story_so_far_open()}</Button>
			{/if}
			<!-- Outside the path: the arrows keep walking from lesson to lesson, Tab reaches it. -->
			{#if onfree}
				<Button variant="secondary" onclick={onfree} data-free-practice>{m.play_free_open()}</Button
				>
			{/if}
			{#if onjourney}
				<Button onclick={onjourney} data-journey>{m.play_journey_open()}</Button>
			{/if}
			{#if onnote}
				<Button variant="secondary" onclick={onnote} data-free-note>{m.play_note_open()}</Button>
			{/if}
			{#if asking && helpKey !== null}
				<!-- The sentence is the one the voice says; the key lost is drawn beside it, and named with it. -->
				<section
					class="help"
					aria-labelledby="help-ask help-key"
					data-help-ask
					{@attach revealInView}
				>
					<ListenButton text={m.play_help_ask()} player={voice} />
					<div class="ask-line">
						<p id="help-ask" class="ask">{m.play_help_ask()}</p>
						<kbd id="help-key" class="key lost-key" data-help-key>{helpKey}</kbd>
					</div>
					<div class="help-actions">
						<Button onclick={onhelp} aria-disabled={busy || undefined}>{m.play_help_yes()}</Button>
						<Button variant="secondary" onclick={postponeHelp}>{m.play_help_later()}</Button>
					</div>
				</section>
			{/if}
		</div>

		{#if showsKeysHint(layout)}
			<p class="keys-hint" data-keys-hint>
				<span class="dd-visually-hidden">{m.play_map_keys_hint()}</span>
				<!-- Up and down: the path of the map goes down. -->
				<span class="keys" aria-hidden="true">
					<kbd class="key">{@render arrow('up')}</kbd>
					<kbd class="key">{@render arrow('down')}</kbd>
					<span>{m.play_map_keys_choose()}</span>
					<kbd class="key">{m.ui_key_enter()}</kbd>
					<span>{m.play_map_keys_play()}</span>
				</span>
			</p>
		{/if}

		<div class="trail">
			{#each layout.worlds as world (world.id)}
				{@const folded = isFolded(world.id)}
				{@const art = pictures.get(world.id)}
				{@const underWay = world.current && !layout.finished}
				<section
					class="world"
					data-current={underWay || undefined}
					data-folded={folded || undefined}
					data-to-come={toCome.has(world.id) || undefined}
					data-world-theme={themes.get(world.id)}
					aria-labelledby="world-{world.id}"
				>
					{#if foldable.has(world.id) || toCome.has(world.id)}
						<WorldFold
							worldId={world.id}
							title={world.title}
							titleId="world-{world.id}"
							stars={worldStars(world)}
							stamp={stampOf(world)}
							{art}
							after={toCome.get(world.id)}
							open={!folded}
							controls="world-path-{world.id}"
							ontoggle={() => toggleWorld(world.id)}
						/>
					{:else}
						<!-- The picture that opens the world in the story, beside its title: decorative. -->
						<div class="world-head">
							{#if art}
								<span class="world-picture" aria-hidden="true" data-world-picture={art}>
									<StoryPicture {art} size="small" phase="after" />
								</span>
							{/if}
							<div class="world-name">
								<h2 id="world-{world.id}">{world.title}</h2>
								{#if underWay}
									<p class="current-badge">{m.play_world_current()}</p>
								{/if}
							</div>
						</div>
					{/if}

					{#if !folded}
						<ol class="path" id="world-path-{world.id}" aria-labelledby="world-{world.id}">
							{#each world.lessons as lesson, index (lesson.id)}
								<li
									class="stop"
									data-status={lesson.status}
									data-side={lesson.side}
									data-detour={lesson.detour || undefined}
									data-tour={lesson.tour || undefined}
									data-companion={lesson.id === companionId || undefined}
									{@attach lesson.id === layout.focusId && !asking && !travelling
										? revealInView
										: undefined}
								>
									{#if index < world.lessons.length - 1}
										{@render steps(lesson.side)}
									{/if}
									{#if lesson.status === 'locked'}
										<div class="node">
											<svg class="lock" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
												<path d="M7 11V8a5 5 0 0 1 10 0v3" />
												<rect x="4.5" y="11" width="15" height="10" rx="2" />
											</svg>
											<span class="info">
												{@render label(lesson)}
												<span class="name">{lesson.title}</span>
												<span class="state">{m.play_lesson_locked()}</span>
												{@render prize(lesson)}
											</span>
										</div>
									{:else}
										<button
											type="button"
											class="node"
											tabindex={lesson.id === companionId ? 0 : -1}
											aria-describedby={lesson.id === layout.focusId ? SCREEN_TITLE_ID : undefined}
											bind:this={lessonButtons[lesson.id]}
											onclick={() => onopen(lesson.id)}
											onfocus={() => (chosenId = lesson.id)}
											onkeydown={(event) => walkFrom(event, lesson.id)}
										>
											<span class="info">
												{@render label(lesson)}
												<span class="name">{lesson.title}</span>
												<span class="state">
													{#if lesson.status === 'done'}
														{m.play_lesson_done()}
													{:else if lesson.tour}
														{m.play_lesson_tour_open()}
													{:else if lesson.detour}
														{m.play_lesson_detour_open()}
													{:else}
														{m.play_lesson_current()}
													{/if}
												</span>
												{@render prize(lesson)}
											</span>
											<Stars count={lesson.stars} />
										</button>
									{/if}
								</li>
							{/each}
						</ol>
					{/if}
				</section>
			{/each}
			<!-- After the lessons: it is placed beside one of them once they are drawn. -->
			<div
				class="walker"
				aria-hidden="true"
				data-map-companion
				data-placed={placed || undefined}
				data-still={still || undefined}
				{@attach standBeside(companionLesson)}
			>
				<Companion mood="idle" />
			</div>
		</div>
	</ScreenFrame>
{:else}
	<ScreenFrame title={m.play_error_content()}>
		<Button onclick={onchangeplayer}>{m.play_change_player()}</Button>
	</ScreenFrame>
{/if}

<!-- A detour has no number: it is not a step of the way, and no number is missing after it. -->
{#snippet label(lesson: MapLesson)}
	<span class="number">
		{lesson.tour
			? m.play_lesson_tour()
			: lesson.number === null
				? m.play_lesson_detour()
				: m.play_lesson_number({ number: lesson.number })}
	</span>
{/snippet}

<!-- The stamp a grand tour gives, known before it is won (ADR-075, choice 3): a picture in a button. -->
{#snippet prize(lesson: MapLesson)}
	{@const stamp = lesson.tour ? tourPrizes.get(lesson.id) : undefined}
	{#if stamp}
		<span class="prize" data-tour-prize={stamp.owned ? 'won' : 'to-win'}>
			<svg
				class="stamp"
				viewBox="0 0 120 120"
				aria-hidden="true"
				focusable="false"
				data-silhouette={stamp.owned ? undefined : ''}
			>
				<TrophyArt artId={stamp.reward.artId} />
			</svg>
			<span>{stamp.owned ? m.play_tour_prize_won() : m.play_tour_prize()}</span>
		</span>
	{/if}
{/snippet}

<!-- The way from a lesson to the next, dotted: decorative, the list says the order. -->
{#snippet steps(side: 0 | 1)}
	<svg
		class="steps"
		viewBox="0 0 100 100"
		preserveAspectRatio="none"
		focusable="false"
		aria-hidden="true"
		data-map-steps
	>
		<path d={side === 0 ? 'M50 12C50 60 62 40 62 88' : 'M50 12C50 60 38 40 38 88'} />
	</svg>
{/snippet}

{#snippet arrow(direction: 'up' | 'down')}
	<svg class="arrow" data-arrow={direction} viewBox="0 0 24 24" focusable="false">
		<path d={direction === 'up' ? 'M12 19V5M6 11l6-6 6 6' : 'M12 5v14M6 13l6 6 6-6'} />
	</svg>
{/snippet}

<style>
	.hero {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	.hero:focus {
		outline: none;
	}

	.greeting {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
		/* A long nickname without a space is cut rather than wider than the page (320 pixels). */
		overflow-wrap: anywhere;
	}

	/* A speech bubble of the companion. */
	.help {
		display: grid;
		gap: var(--dd-space-sm);
		justify-items: center;
		max-inline-size: var(--dd-size-panel-max);
		padding: var(--dd-space-md) var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-help-border);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-help-surface);
		color: var(--dd-color-help-text);
	}

	.ask {
		font-size: var(--dd-font-size-xl);
		font-weight: var(--dd-font-weight-bold);
	}

	.ask-line {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	/* The key lost, as large as the sentence it goes with. */
	.key.lost-key {
		min-inline-size: var(--dd-size-key-unit);
		min-block-size: var(--dd-size-key-unit);
		padding: var(--dd-space-xs) var(--dd-space-md);
		font-size: var(--dd-font-size-xl);
	}

	.help-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-md);
	}

	.keys-hint {
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-sm);
	}

	.keys {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-xs);
	}

	.keys > span + .key {
		margin-inline-start: var(--dd-space-md);
	}

	/* A key drawn as on the keyboard, small: the hint shows, it does not explain. */
	.key {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-inline-size: var(--dd-size-key-hint);
		min-block-size: var(--dd-size-key-hint);
		padding: 0 var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-block-end-width: var(--dd-border-width-target);
		border-style: solid;
		border-color: var(--dd-color-key-border);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-key-surface);
		color: var(--dd-color-key-text);
		font-family: inherit;
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-bold);
	}

	.arrow {
		inline-size: var(--dd-size-icon);
		block-size: var(--dd-size-icon);
	}

	.arrow path {
		fill: transparent;
		stroke: currentColor;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	.trail {
		position: relative;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(var(--dd-size-map-postcard-min), 1fr));
		gap: var(--dd-space-lg);
		justify-items: center;
		inline-size: 100%;
	}

	/* The companion beside the chosen lesson: it walks from one lesson to the other (ADR-027). */
	.walker {
		position: absolute;
		top: 0;
		left: 0;
		z-index: var(--dd-z-index-raised);
		inline-size: var(--dd-size-map-walker);
		aspect-ratio: 1;
		translate: var(--dd-map-companion-x) var(--dd-map-companion-y);
		visibility: hidden;
		pointer-events: none;
	}

	.walker[data-placed] {
		visibility: visible;
		transition-property: translate;
		transition-duration: var(--dd-duration-walk);
		transition-timing-function: var(--dd-easing-standard);
	}

	/* Calm motion: it is at once beside the new lesson. */
	.walker[data-still] {
		transition-property: none;
	}

	.walker :global(svg.companion) {
		inline-size: 100%;
		block-size: 100%;
	}

	/* On a narrow page the path zigzags less, so that nothing scrolls sideways (1.4.10). */
	.world {
		display: grid;
		grid-column: 1 / -1;
		gap: var(--dd-space-md);
		justify-items: center;
		inline-size: 100%;
		padding: var(--dd-size-map-world-padding);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-lg);
	}

	/* A finished world folded in one line: its button takes the whole frame. */
	.world[data-folded] {
		padding: var(--dd-space-xs);
	}

	/* A world still to come: a postcard, beside another one where the page has the room. */
	.world[data-to-come][data-folded] {
		grid-column: auto;
		align-content: stretch;
		border-style: dashed;
		border-color: var(--dd-color-border-strong);
	}

	.world[data-current] {
		border-color: var(--dd-color-accent-base);
		border-width: var(--dd-border-width-target);
		background-color: var(--dd-color-surface-raised);
		box-shadow: var(--dd-shadow-md);
	}

	/*
	 * Each world on its own ground, by its theme: with its picture, it is known at a glance. A theme
	 * without a ground keeps the page's. The world to play keeps its frame, its shadow and its badge.
	 */
	.world[data-world-theme] {
		background-color: var(--dd-color-world-ground);
	}

	/* The picture at the left of the title; on a narrow page, above it. */
	.world-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-sm) var(--dd-space-lg);
	}

	.world-picture {
		flex: none;
		inline-size: var(--dd-size-map-world-picture);
		border-radius: var(--dd-radius-sm);
		box-shadow: var(--dd-shadow-sm);
		rotate: -2deg;
	}

	.world-name {
		display: grid;
		gap: var(--dd-space-sm);
		justify-items: center;
	}

	.world h2 {
		font-size: var(--dd-font-size-2xl);
	}

	.current-badge {
		padding: var(--dd-space-xs) var(--dd-space-md);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-accent-base);
		color: var(--dd-color-text-on-accent);
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-bold);
	}

	.path {
		display: grid;
		gap: var(--dd-space-xl);
		inline-size: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.stop {
		position: relative;
		display: grid;
	}

	/* In the gap under the lesson, as wide as it: from its middle to the middle of the next one. */
	.steps {
		position: absolute;
		inset-block-start: 100%;
		inset-inline-start: 0;
		inline-size: 100%;
		block-size: var(--dd-space-xl);
		pointer-events: none;
	}

	.steps path {
		fill: transparent;
		stroke: var(--dd-color-border-strong);
		stroke-width: var(--dd-border-width-target);
		stroke-linecap: round;
		stroke-dasharray: 0 var(--dd-space-sm);
		vector-effect: non-scaling-stroke;
	}

	.stop[data-side='1'] {
		margin-inline-start: var(--dd-size-map-shift);
	}

	.stop[data-side='0'] {
		margin-inline-end: var(--dd-size-map-shift);
	}

	.node {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--dd-space-md);
		min-block-size: var(--dd-size-lesson-node);
		padding: var(--dd-space-sm) var(--dd-space-lg);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-family: inherit;
		font-size: var(--dd-font-size-base);
		text-align: start;
	}

	button.node {
		cursor: pointer;
		transition-property: background-color, scale;
		transition-duration: var(--dd-duration-fast);
		transition-timing-function: var(--dd-easing-standard);
	}

	/* The arrows move the focus by script: it stays visible whatever the last device used. */
	button.node:focus {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-space-xs);
	}

	button.node:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	button.node:active {
		scale: var(--dd-scale-press);
	}

	.stop[data-status='current'] .node {
		border-color: var(--dd-color-accent-base);
		border-width: var(--dd-border-width-target);
		box-shadow: var(--dd-shadow-md);
		font-size: var(--dd-font-size-lg);
	}

	/* A detour to play is offered, never asked: it does not stand out like the lesson to play. */
	.stop[data-detour][data-status='current'] .node {
		border-color: var(--dd-color-border-strong);
		border-width: var(--dd-border-width-thick);
		box-shadow: none;
		font-size: var(--dd-font-size-base);
	}

	.stop[data-detour] .node {
		border-style: dotted;
	}

	/* A grand tour closes its world: framed twice, apart from the detours that go further. */
	.stop[data-tour]:not([data-status='locked']) .node {
		border-style: double;
		border-width: var(--dd-border-width-target);
	}

	.stop[data-status='locked'] .node {
		border-style: dashed;
		background-color: var(--dd-color-surface-sunken);
		color: var(--dd-color-text-secondary);
	}

	.prize {
		display: flex;
		align-items: center;
		gap: var(--dd-space-xs);
		font-size: var(--dd-font-size-sm);
	}

	.stamp {
		flex: none;
		inline-size: var(--dd-size-star);
		block-size: var(--dd-size-star);
	}

	.info {
		display: grid;
		gap: var(--dd-space-xs);
	}

	.number {
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-bold);
	}

	.name {
		font-weight: var(--dd-font-weight-bold);
	}

	.state {
		font-size: var(--dd-font-size-sm);
	}

	.stop[data-status='current'] .state {
		color: var(--dd-color-accent-base);
		font-weight: var(--dd-font-weight-bold);
	}

	.stop[data-detour][data-status='current'] .state {
		color: var(--dd-color-text-secondary);
		font-weight: var(--dd-font-weight-regular);
	}

	.lock {
		flex: none;
		order: 2;
		inline-size: var(--dd-size-star);
		block-size: var(--dd-size-star);
	}

	.lock path,
	.lock rect {
		fill: transparent;
		stroke: currentColor;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}
</style>
