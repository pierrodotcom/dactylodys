<script lang="ts">
	import { parseRewardCatalogue } from '$lib/engine/rewards/catalogue';
	import { m } from '$lib/paraglide/messages.js';
	import { trophyKeys } from '$lib/ui/companion/items';
	import Button from '$lib/ui/components/Button.svelte';
	import HideoutScene, { type SceneObject } from '$lib/ui/hideout/HideoutScene.svelte';
	import catalogueData from '../../../../content/fr/rewards/azerty-decouverte.json';
	import { poseOf, zoneOf } from '$lib/ui/hideout/layout';
	import { HIDEOUT_AMBIENCES } from '$lib/state/profile';
	import type { HideoutAmbience } from '$lib/state/types';
	import { HIDEOUT_RULES, isDecoration, spotsFor } from '../../jouer/hideout';

	const catalogue = parseRewardCatalogue(catalogueData);
	const NO_VALUE = '';
	const THEMES = [
		{ value: NO_VALUE, label: m.dev_ui_theme_system },
		{ value: 'light', label: m.dev_ui_theme_light },
		{ value: 'dark', label: m.dev_ui_theme_dark }
	];
	const MOTIONS = [
		{ value: NO_VALUE, label: m.dev_ui_motion_system },
		{ value: 'reduced', label: m.dev_ui_motion_reduced },
		{ value: 'full', label: m.dev_ui_motion_full }
	];
	const objectsOfCatalogue = catalogue.rewards.filter((reward) =>
		isDecoration(HIDEOUT_RULES, reward)
	);

	let theme = $state(NO_VALUE);
	let motion = $state(NO_VALUE);
	let ambience = $state<HideoutAmbience | typeof NO_VALUE>(NO_VALUE);
	let marked = $state(NO_VALUE);
	let roomId = $state(HIDEOUT_RULES.rooms[0]?.id ?? '');
	/** Negative: nothing set down. */
	let series = $state(-1);

	const room = $derived(HIDEOUT_RULES.rooms.find(({ id }) => id === roomId));
	/** Every object of the catalogue that fits each place, in the order of the catalogue. */
	const candidates = $derived(
		(room?.spots ?? []).map((spot) => ({
			spotId: spot.id,
			rewards: objectsOfCatalogue.filter(
				(reward) => room && spotsFor(HIDEOUT_RULES, room, reward).includes(spot)
			)
		}))
	);
	const seriesCount = $derived(Math.max(...candidates.map(({ rewards }) => rewards.length)));
	/** Series n: each place has the next object that fits it, no object twice while there are enough. */
	const objects = $derived<readonly SceneObject[]>(
		series < 0
			? []
			: candidates.flatMap(({ spotId, rewards }, index) => {
					const reward = rewards[(series + index * 3) % rewards.length];
					if (!reward) return [];
					const pose = poseOf(
						{ roomId, at: { spotId }, flipped: false, size: 'normal' },
						reward.artId
					);
					return pose
						? [
								{
									id: `${spotId}-${reward.id}`,
									artId: reward.artId,
									keys: trophyKeys(reward),
									pose,
									free: false
								}
							]
						: [];
				})
	);
	const marks = $derived.by(() => {
		const frame = marked === NO_VALUE ? null : zoneOf(roomId, { kind: 'spot', spotId: marked });
		return frame ? [{ id: marked, frame, aimed: true }] : [];
	});

	$effect(() => {
		const root = document.documentElement;
		for (const [name, value] of [
			['data-theme', theme],
			['data-motion', motion]
		] as const) {
			if (value === NO_VALUE) root.removeAttribute(name);
			else root.setAttribute(name, value);
		}
		return () => {
			root.removeAttribute('data-theme');
			root.removeAttribute('data-motion');
		};
	});
</script>

<svelte:head>
	<title>{m.dev_hideout_title()}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main>
	<header>
		<h1>{m.dev_hideout_title()}</h1>
		<p>{m.dev_hideout_intro()}</p>
	</header>

	<div class="scene" data-testid="hideout-scene">
		<HideoutScene {roomId} {objects} {marks} ambience={ambience === NO_VALUE ? null : ambience} />
	</div>

	<section class="controls" aria-labelledby="controls-heading">
		<h2 id="controls-heading">{m.dev_ui_controls_heading()}</h2>
		<div class="row">
			<Button onclick={() => (series = (series + 1) % seriesCount)} data-testid="next-series">
				{m.dev_hideout_series_next()}
			</Button>
			<Button variant="secondary" onclick={() => (series = -1)}>
				{m.dev_hideout_empty()}
			</Button>
			<span data-testid="series">
				{series < 0
					? m.dev_hideout_none()
					: m.dev_hideout_series_value({ number: series + 1, total: seriesCount })}
			</span>
		</div>
		<div class="row">
			<label>
				<span>{m.dev_ui_theme_label()}</span>
				<select bind:value={theme}>
					{#each THEMES as option (option.value)}
						<option value={option.value}>{option.label()}</option>
					{/each}
				</select>
			</label>
			<label>
				<span>{m.dev_ui_motion_label()}</span>
				<select bind:value={motion}>
					{#each MOTIONS as option (option.value)}
						<option value={option.value}>{option.label()}</option>
					{/each}
				</select>
			</label>
			<label>
				<span>{m.play_hideout_rooms()}</span>
				<select bind:value={roomId} data-testid="room" onchange={() => (marked = NO_VALUE)}>
					{#each HIDEOUT_RULES.rooms as one (one.id)}
						<option value={one.id}>{one.id}</option>
					{/each}
				</select>
			</label>
			<label>
				<span>{m.play_hideout_ambience()}</span>
				<select bind:value={ambience} data-testid="ambience">
					<option value={NO_VALUE}>{m.dev_hideout_none()}</option>
					{#each HIDEOUT_AMBIENCES as one (one)}
						<option value={one}>{one}</option>
					{/each}
				</select>
			</label>
			<label>
				<span>{m.dev_hideout_choosing()}</span>
				<select bind:value={marked}>
					<option value={NO_VALUE}>{m.dev_hideout_none()}</option>
					{#each room?.spots ?? [] as spot (spot.id)}
						<option value={spot.id}>{spot.id}</option>
					{/each}
				</select>
			</label>
		</div>
	</section>
</main>

<style>
	main {
		display: grid;
		gap: var(--dd-space-xl);
		max-inline-size: var(--dd-size-page-wide);
		margin: auto;
		padding: var(--dd-space-lg);
	}

	header,
	.controls {
		display: grid;
		gap: var(--dd-space-md);
	}

	.scene {
		overflow: hidden;
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-subtle);
		border-radius: var(--dd-radius-lg);
	}

	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--dd-space-md);
	}

	label {
		display: grid;
		gap: var(--dd-space-xs);
	}

	select {
		min-block-size: var(--dd-size-touch-target-min);
		font: inherit;
	}
</style>
