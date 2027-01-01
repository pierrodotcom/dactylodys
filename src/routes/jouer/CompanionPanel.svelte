<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type {
		CompanionChoice,
		RewardCatalogue,
		RewardDefinition,
		RewardKind
	} from '$lib/engine/rewards';
	import { m } from '$lib/paraglide/messages.js';
	import RewardPicture from '$lib/ui/companion/RewardPicture.svelte';
	import { trophyKeys } from '$lib/ui/companion/items';
	import Button from '$lib/ui/components/Button.svelte';
	import Companion from '$lib/ui/components/Companion.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { chosenColorId, groupBySlot } from './companion';
	import CompanionName from './CompanionName.svelte';

	interface Props {
		catalogue: RewardCatalogue;
		/** Identifiers of what the child owns (`ownedRewards`). */
		owned: ReadonlySet<string>;
		choice: CompanionChoice;
		/** Identifiers of the items the companion really wears. */
		wornIds: readonly string[];
		/** Identifiers of the objects set down in the hideout (« Ma cabane »). */
		inHideout: ReadonlySet<string>;
		saveFailed: boolean;
		/** Every change of its name or colour is kept at once. */
		onchange: (choice: CompanionChoice) => void;
		/**
		 * The companion puts an item on (`worn`), out of the hideout if it was there, or takes it
		 * off; kept at once.
		 */
		onwear: (item: RewardDefinition, worn: boolean) => void;
		onback: () => void;
	}

	let {
		catalogue,
		owned,
		choice,
		wornIds,
		inHideout,
		saveFailed,
		onchange,
		onwear,
		onback
	}: Props = $props();

	/** The field of the name: `CompanionName` names it after its prefix. */
	const NAME_INPUT_ID = 'companion-name-input';

	/** The slots in the order of the body, from the head to the feet; another slot goes in "Others". */
	const SLOT_LABELS: Readonly<Record<string, () => string>> = {
		head: m.play_companion_slot_head,
		face: m.play_companion_slot_face,
		neck: m.play_companion_slot_neck,
		body: m.play_companion_slot_body,
		back: m.play_companion_slot_back,
		hand: m.play_companion_slot_hand,
		feet: m.play_companion_slot_feet
	};
	const SLOT_ORDER = Object.keys(SLOT_LABELS);

	let status = $state('');
	/** The trick on show; a new `run` draws the companion again, which plays it once more. */
	let shown = $state<{ readonly artId: string; readonly run: number } | null>(null);

	const slots = $derived(groupBySlot(catalogue.rewards, SLOT_ORDER));
	const colorId = $derived(chosenColorId(catalogue, choice.colorId));
	const tricks = $derived(ofKind('skill'));
	const trophies = $derived(ofKind('trophy'));

	function ofKind(kind: RewardKind): readonly RewardDefinition[] {
		return catalogue.rewards.filter((reward) => reward.kind === kind);
	}

	function slotLabel(slot: string | null): string {
		return (slot === null ? undefined : SLOT_LABELS[slot])?.() ?? m.play_companion_slot_other();
	}

	function toggle(item: RewardDefinition) {
		onwear(item, !wornIds.includes(item.id));
	}

	function rename(name: string) {
		onchange({ ...choice, name });
		status = m.play_companion_named({ name });
	}

	function showTrick(artId: string) {
		shown = { artId, run: (shown?.run ?? 0) + 1 };
	}

	interface Part {
		readonly id: string;
		readonly label: string;
		/** What takes the focus, when it is not the part itself: the field of the name. */
		readonly focusId?: string;
	}

	/** Last: the name is seen under the companion, and « Changer » leads here (audit V-19). */
	const NAME_PART: Part = {
		id: 'companion-part-name',
		label: m.play_companion_name_label(),
		focusId: NAME_INPUT_ID
	};
	const named = $derived(choice.name.trim() !== '');

	/** The parts of the page as they are on it, under their own names (audit E-19). */
	const parts = $derived<readonly Part[]>([
		{ id: 'companion-part-items', label: m.play_companion_items() },
		{ id: 'companion-part-colors', label: m.play_companion_colors() },
		...(tricks.length > 0
			? [{ id: 'companion-part-tricks', label: m.play_companion_tricks() }]
			: []),
		...(trophies.length > 0
			? [{ id: 'companion-part-trophies', label: m.play_companion_trophies() }]
			: []),
		NAME_PART
	]);

	/**
	 * A link brings its part to the top, under the companion, at once (never a scroll that moves),
	 * and puts the focus there. The address of the page does not change: Back keeps its meaning.
	 */
	function goTo(event: MouseEvent, part: Part) {
		const target = document.getElementById(part.id);
		const focus = document.getElementById(part.focusId ?? part.id);
		if (!target || !focus) return;
		event.preventDefault();
		target.scrollIntoView({ block: 'start', behavior: 'instant' });
		focus.focus({ preventScroll: true });
	}

	/**
	 * The companion and the links stay at the top of the page: what the keyboard or a link brings
	 * into view goes below them, never under them (WCAG 2.4.11), however many rows the links take
	 * on a narrow page. A measured length, like a position (rule 7 of the tokens).
	 */
	const keepClear: Attachment<HTMLElement> = (stage) => {
		const root = document.documentElement;
		const measure = () =>
			root.style.setProperty('--dd-companion-stage-height', `${stage.offsetHeight}px`);
		measure();
		const watcher = new ResizeObserver(measure);
		watcher.observe(stage);
		return () => {
			watcher.disconnect();
			root.style.removeProperty('--dd-companion-stage-height');
		};
	};
</script>

<!-- An object set down in the hideout says so: chosen here, the companion wears it instead. -->
{#snippet setDown(reward: RewardDefinition)}
	<span class="in-hideout" data-in-hideout={reward.id}>
		<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
			<path d="M3.5 11.5L12 4L20.5 11.5M6 9.5V20H18V9.5" />
			<path d="M10 20V15H14V20" />
		</svg>
		{m.play_companion_in_hideout()}
	</span>
{/snippet}

{#snippet locked(reward: RewardDefinition)}
	<li class="entry" data-locked>
		<div class="picture">
			<RewardPicture
				artId={reward.artId}
				kind={reward.kind}
				owned={false}
				label={m.play_companion_locked({ title: reward.title })}
				keys={trophyKeys(reward)}
			/>
		</div>
		<span class="how">{reward.description}</span>
	</li>
{/snippet}

<ScreenFrame
	title={m.play_companion_title()}
	wide
	back={{ label: m.play_companion_back(), onclick: onback }}
>
	<div class="stage" data-companion-stage {@attach keepClear}>
		<div class="figure">
			{#key shown?.run}
				<Companion mood="happy" trick={shown?.artId ?? null} />
			{/key}
			<div class="named">
				{#if named}
					<p class="its-name" data-companion-name>{choice.name}</p>
				{/if}
				<a
					class="rename"
					href="#{NAME_PART.id}"
					aria-label={named ? m.play_companion_name_change_label() : undefined}
					onclick={(event) => goTo(event, NAME_PART)}
				>
					{named ? m.play_companion_name_change() : m.play_companion_name_give()}
				</a>
			</div>
		</div>
		<!-- Anchors, not tabs: every part stays on the page, a link only brings it into view. -->
		<nav class="parts" aria-label={m.play_companion_parts_label()} data-companion-parts>
			<ul>
				{#each parts as part (part.id)}
					<li>
						<a href="#{part.id}" onclick={(event) => goTo(event, part)}>{part.label}</a>
					</li>
				{/each}
			</ul>
		</nav>
	</div>

	<section
		class="part collection"
		id="companion-part-items"
		tabindex="-1"
		aria-labelledby="companion-items"
	>
		<h2 id="companion-items">{m.play_companion_items()}</h2>
		{#each slots as group (group.slot)}
			<section class="slot" aria-labelledby="slot-{group.slot ?? 'other'}">
				<h3 id="slot-{group.slot ?? 'other'}">{slotLabel(group.slot)}</h3>
				<ul class="entries">
					{#each group.items as item (item.id)}
						{#if owned.has(item.id)}
							<li class="entry">
								<button
									type="button"
									class="item"
									aria-pressed={wornIds.includes(item.id)}
									onclick={() => toggle(item)}
								>
									<div class="picture" aria-hidden="true">
										<RewardPicture
											artId={item.artId}
											kind={item.kind}
											owned={true}
											label={item.title}
										/>
									</div>
									<span class="title">{item.title}</span>
									{#if inHideout.has(item.id)}
										{@render setDown(item)}
									{/if}
									{#if wornIds.includes(item.id)}
										<svg class="check" viewBox="0 0 24 24" focusable="false" aria-hidden="true">
											<path d="M4 12.5L9.5 18L20 6.5" />
										</svg>
									{/if}
								</button>
							</li>
						{:else}
							{@render locked(item)}
						{/if}
					{/each}
				</ul>
			</section>
		{/each}
	</section>

	<fieldset class="part colors" id="companion-part-colors" tabindex="-1">
		<legend>{m.play_companion_colors()}</legend>
		<div class="swatches">
			{#each catalogue.colors as color (color.id)}
				<label class="swatch" data-checked={colorId === color.id || undefined}>
					<input
						type="radio"
						name="companion-color"
						value={color.id}
						checked={colorId === color.id}
						onchange={() => onchange({ ...choice, colorId: color.id })}
					/>
					<span class="mini" aria-hidden="true">
						<Companion mood="idle" colorId={color.id} itemArtIds={[]} />
					</span>
					<span>{color.title}</span>
				</label>
			{/each}
		</div>
	</fieldset>

	{#if tricks.length > 0}
		<section
			class="part collection"
			id="companion-part-tricks"
			tabindex="-1"
			aria-labelledby="companion-tricks"
		>
			<h2 id="companion-tricks">{m.play_companion_tricks()}</h2>
			<ul class="entries">
				{#each tricks as trick, index (trick.id)}
					{#if owned.has(trick.id)}
						<li class="entry">
							<div class="picture">
								<RewardPicture
									artId={trick.artId}
									kind={trick.kind}
									owned={true}
									label={trick.title}
								/>
							</div>
							<span class="title" id="trick-{index}">{trick.title}</span>
							<Button
								variant="secondary"
								aria-describedby="trick-{index}"
								onclick={() => showTrick(trick.artId)}
							>
								{m.play_companion_trick_show()}
							</Button>
						</li>
					{:else}
						{@render locked(trick)}
					{/if}
				{/each}
			</ul>
		</section>
	{/if}

	{#if trophies.length > 0}
		<section
			class="part collection"
			id="companion-part-trophies"
			tabindex="-1"
			aria-labelledby="companion-trophies"
		>
			<h2 id="companion-trophies">{m.play_companion_trophies()}</h2>
			<ul class="entries">
				{#each trophies as trophy (trophy.id)}
					{#if owned.has(trophy.id)}
						<li class="entry">
							<div class="picture" aria-hidden="true">
								<RewardPicture
									artId={trophy.artId}
									keys={trophyKeys(trophy)}
									kind={trophy.kind}
									owned={true}
									label={trophy.title}
								/>
							</div>
							<span class="title">{trophy.title}</span>
							{#if inHideout.has(trophy.id)}
								{@render setDown(trophy)}
							{/if}
						</li>
					{:else}
						{@render locked(trophy)}
					{/if}
				{/each}
			</ul>
		</section>
	{/if}

	<div class="part name" id="companion-part-name">
		<CompanionName
			id="companion-name"
			name={choice.name}
			suggestions={catalogue.nameSuggestions}
			onname={rename}
		/>
		<p class="status" role="status">{status}</p>
	</div>

	{#if saveFailed}
		<p class="warning" role="alert">{m.play_companion_save_error()}</p>
	{/if}
</ScreenFrame>

<style>
	/*
	 * What the keyboard reaches scrolls into view below the companion and its links, never under
	 * them (2.4.11): their measured height (`keepClear`), the companion alone until it is measured.
	 */
	:global(html:has([data-companion-stage])) {
		--dd-companion-stage-height: var(--dd-size-companion-preview);

		scroll-padding-block-start: calc(var(--dd-companion-stage-height) + var(--dd-space-md));
	}

	/* The companion and the links to the parts stay in view while the child scrolls down the page. */
	.stage {
		position: sticky;
		inset-block-start: 0;
		z-index: var(--dd-z-index-sticky);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: var(--dd-space-sm) var(--dd-space-lg);
		inline-size: 100%;
		padding-block: var(--dd-space-sm);
		border-block-end: var(--dd-border-width-thick) solid var(--dd-color-border-subtle);
		background-color: var(--dd-color-surface-base);
	}

	.stage :global(svg.companion) {
		inline-size: var(--dd-size-companion-preview);
		block-size: var(--dd-size-companion-preview);
	}

	/* The name under the companion; beside it on a narrow page, where the height is short. */
	.figure {
		display: grid;
		justify-items: center;
	}

	.named {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0 var(--dd-space-sm);
	}

	.its-name {
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
		overflow-wrap: anywhere;
	}

	.rename {
		display: inline-flex;
		align-items: center;
		min-block-size: var(--dd-size-touch-target-min);
		padding-inline: var(--dd-space-xs);
		color: var(--dd-color-accent-base);
		font-weight: var(--dd-font-weight-bold);
	}

	@media (max-width: 40rem) {
		.figure {
			grid-template-columns: auto minmax(0, 1fr);
			align-items: center;
		}
	}

	.parts ul {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-xs);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	/*
	 * A link drawn like the buttons around it, small: one row on a laptop, two on a phone, so that
	 * the companion and its links keep most of the screen for the page.
	 */
	.parts a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-block-size: var(--dd-size-touch-target-min);
		min-inline-size: var(--dd-size-touch-target-min);
		padding: var(--dd-space-xs) var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-bold);
		line-height: var(--dd-line-height-tight);
		text-decoration: none;
	}

	.parts a:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	.name {
		display: grid;
		gap: var(--dd-space-lg);
		justify-items: center;
		inline-size: 100%;
	}

	.status {
		min-block-size: calc(var(--dd-font-size-base) * 1.6);
		font-size: var(--dd-font-size-lg);
		font-weight: var(--dd-font-weight-bold);
	}

	.colors {
		display: grid;
		gap: var(--dd-space-sm);
		min-inline-size: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend,
	.collection h2 {
		margin-block-end: var(--dd-space-sm);
		padding: 0;
		font-size: var(--dd-font-size-2xl);
		font-weight: var(--dd-font-weight-bold);
	}

	.swatches {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--dd-space-sm);
	}

	.swatch {
		position: relative;
		display: grid;
		justify-items: center;
		gap: var(--dd-space-xs);
		min-block-size: var(--dd-size-touch-target-min);
		min-inline-size: var(--dd-size-touch-target-min);
		padding: var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-md);
		background-color: var(--dd-color-surface-raised);
		font-weight: var(--dd-font-weight-medium);
		cursor: pointer;
	}

	.swatch:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	.swatch[data-checked] {
		border-color: var(--dd-color-accent-base);
		border-width: var(--dd-border-width-target);
		font-weight: var(--dd-font-weight-bold);
		box-shadow: var(--dd-shadow-md);
	}

	.swatch:has(input:focus-visible),
	.item:focus-visible {
		outline-style: solid;
		outline-width: var(--dd-border-width-focus);
		outline-color: var(--dd-color-focus-ring);
		outline-offset: var(--dd-space-xs);
	}

	.swatch input {
		position: absolute;
		inset: 0;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	.mini :global(svg.companion) {
		inline-size: calc(var(--dd-size-companion) * 0.5);
		block-size: calc(var(--dd-size-companion) * 0.5);
	}

	.collection {
		display: grid;
		gap: var(--dd-space-md);
		justify-items: center;
		inline-size: 100%;
	}

	.slot {
		display: grid;
		gap: var(--dd-space-sm);
		justify-items: center;
		inline-size: 100%;
	}

	.slot h3 {
		font-size: var(--dd-font-size-lg);
		color: var(--dd-color-text-secondary);
	}

	.entries {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(var(--dd-size-choice-card-min), 1fr));
		gap: var(--dd-space-md);
		inline-size: 100%;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.entry {
		display: grid;
		gap: var(--dd-space-xs);
		justify-items: center;
		align-content: start;
	}

	.picture {
		display: block;
		inline-size: var(--dd-size-reward-picture);
	}

	.item {
		position: relative;
		display: grid;
		gap: var(--dd-space-xs);
		justify-items: center;
		inline-size: 100%;
		min-block-size: var(--dd-size-touch-target-min);
		padding: var(--dd-space-sm);
		border-width: var(--dd-border-width-thick);
		border-style: solid;
		border-color: var(--dd-color-border-strong);
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-surface-raised);
		color: var(--dd-color-text-primary);
		font-family: inherit;
		font-size: var(--dd-font-size-base);
		cursor: pointer;
	}

	.item:hover {
		background-color: var(--dd-color-surface-sunken);
	}

	.item[aria-pressed='true'] {
		border-color: var(--dd-color-accent-base);
		border-width: var(--dd-border-width-target);
		box-shadow: var(--dd-shadow-md);
	}

	.title {
		font-weight: var(--dd-font-weight-bold);
	}

	.how {
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-sm);
	}

	.in-hideout {
		display: inline-flex;
		align-items: center;
		gap: var(--dd-space-xs);
		color: var(--dd-color-text-secondary);
		font-size: var(--dd-font-size-sm);
		font-weight: var(--dd-font-weight-bold);
	}

	.in-hideout svg {
		inline-size: var(--dd-size-icon);
		block-size: var(--dd-size-icon);
		fill: transparent;
		stroke: currentColor;
		stroke-width: var(--dd-border-width-thick);
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.check {
		position: absolute;
		inset-block-start: var(--dd-space-xs);
		inset-inline-end: var(--dd-space-xs);
		inline-size: var(--dd-size-star);
		block-size: var(--dd-size-star);
		border-radius: var(--dd-radius-pill);
		background-color: var(--dd-color-accent-base);
	}

	.check path {
		fill: transparent;
		stroke: var(--dd-color-text-on-accent);
		stroke-width: var(--dd-border-width-target);
		stroke-linecap: round;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	.warning {
		color: var(--dd-color-error-text);
		font-weight: var(--dd-font-weight-bold);
	}
</style>
