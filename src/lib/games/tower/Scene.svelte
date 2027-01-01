<script lang="ts">
	import StoryDino from '$lib/ui/story/StoryDino.svelte';
	import type { DecorOf } from '../shared/decor';
	import { isOver, isRewarded, type GameView } from '../shared/game-view';
	import { stageFor } from '../shared/stage';
	import BlockShape from './BlockShape.svelte';
	import { blockDepth } from './block-art';
	import {
		DROP_STAGES,
		GROUND_Y,
		FAR_VIEW,
		HOVER_GAP,
		SCENE,
		TOWER_X,
		blockLook,
		blockSize,
		blockSpot,
		flagSpot,
		hoverOffset
	} from './blocks';
	import {
		APEX,
		APEX_ALL_HOLES,
		APEX_OUTLINE,
		BALLOONS,
		BIRD,
		BUSHES,
		CAB,
		CAB_GLINT,
		CAB_SHADE,
		CAB_WINDOW,
		CLOUD,
		CLOUDS,
		CLOUD_LIGHT,
		CLOUD_SHADE,
		CONE,
		COUNTERWEIGHT,
		COUNTERWEIGHT_SEAMS,
		COUNTERWEIGHT_SHADE,
		CRANE,
		CROWN,
		CROWN_LIGHT,
		CROWN_SHADE,
		FLAG,
		FOOTING,
		FOOTING_SHADE,
		FOOTING_TOP,
		GRASS,
		HILL_FAR,
		HILL_NEAR,
		HILL_RIMS,
		HOOK_REACH,
		JIB,
		JIB_ALL_HOLES,
		JIB_OUTLINE,
		JIB_SHADE,
		MAGNET,
		MAST,
		MAST_HOLES,
		MAST_LIGHT,
		MAST_OUTLINE,
		MAST_SHADE,
		NIGHT_STARS,
		PEBBLES,
		PENDANTS,
		POOF,
		PUFF,
		ROCKET,
		SLING,
		SOIL,
		SPARKS,
		SPATULA,
		SPEED_LINES,
		STOMPER,
		STRATA,
		SUN_DISC,
		SUN_LIGHT,
		SUN_RAYS,
		SUN_SHADE,
		TAIL,
		TAIL_ALL_HOLES,
		TAIL_OUTLINE,
		TOP_HAT,
		TREES,
		TRUNK,
		TRUNK_SHADE,
		TUFTS,
		WAND,
		cablePath,
		hookBlockPath,
		hookPath,
		parachute,
		trolleyPath,
		tuftPath,
		twinkle
	} from './shapes';
	import {
		BUNTING,
		CROWN_SNOW,
		FALLING_LEAVES,
		PARTY_STARS,
		SNOWFLAKES,
		SNOWMAN,
		SNOW_DOTS,
		SUNSET_BIRDS,
		SUNSET_SUN
	} from './decor';

	interface Props {
		view: GameView;
		/** The place and the moment of this play (`shared/decor.ts`): sky, hills, ground and props. */
		decor?: DecorOf<'tower'>;
	}

	let { view, decor = 'summer' }: Props = $props();

	const uid = $props.id();

	const size = $derived(blockSize(view.total));
	const depth = $derived(blockDepth(size));
	const over = $derived(isOver(view));
	const rewarded = $derived(isRewarded(view));
	const stage = $derived(
		view.phase === 'typing' ? stageFor(view.position, view.group.length, DROP_STAGES) : DROP_STAGES
	);
	const sceneId = $derived(
		rewarded && !over && view.scene.kind === 'scene' ? view.scene.id : undefined
	);
	const entrance = $derived(
		rewarded && !over && view.scene.kind === 'variant' ? view.scene.index : null
	);
	const below = $derived(Array.from({ length: view.groupIndex }, (_, index) => index));
	const spot = $derived(blockSpot(view.groupIndex, size));
	const lift = $derived(rewarded ? 0 : hoverOffset(stage));
	const place = $derived(`translate(${spot.x} ${spot.y + lift})`);
	const planted = $derived(rewarded && view.groupIndex === view.total - 1);
	const flag = $derived(flagSpot(view.total));

	/** The top of the block, halfway back: where the slings, the dino and the flag meet it. */
	const topMiddle = $derived(spot.y + lift - size.height - depth.y / 2);
	const hookX = $derived(spot.x + depth.x / 2);
	const magnetOn = $derived(sceneId === 'magnet-snap');
	const hookY = $derived(
		!rewarded
			? topMiddle - SLING - HOOK_REACH
			: magnetOn
				? topMiddle - 1 - MAGNET.height - HOOK_REACH + 1
				: CRANE.rest
	);
	const slingSpread = $derived(size.width * 0.3);
	const ropeTop = ROCKET.belly * ROCKET.scale;
	const ropeDrop = ropeTop + 8;
	/** The top of the block that lands, halfway back, in its own place: where visitors stand. */
	const top = $derived({ x: depth.x / 2, y: -size.height - depth.y / 2 });
	const chute = $derived(parachute(size.width));

	function placed(x: number, y: number, scale = 1): string {
		return scale === 1 ? `translate(${x} ${y})` : `translate(${x} ${y}) scale(${scale})`;
	}
</script>

<svg
	class="scene"
	viewBox="0 0 {SCENE.width} {SCENE.height}"
	focusable="false"
	aria-hidden="true"
	data-probe={stage}
	data-still={view.reducedMotion || undefined}
	data-scene={sceneId}
	data-decor={decor}
>
	<!-- Sky: the sun by day, the moon and stars in the dark theme. -->
	<rect class="sky" x="0" y="0" width={SCENE.width} height={SCENE.height} />
	{#if decor !== 'summer'}
		<linearGradient id="{uid}-sky" x1="0" y1="0" x2="0" y2="1">
			<stop class="sky-high" offset="0" />
			<stop class="sky-low" offset="0.75" />
		</linearGradient>
		<rect x="0" y="0" width={SCENE.width} height={SCENE.height} fill="url(#{uid}-sky)" />
	{/if}
	<path class="night-star" d={NIGHT_STARS} />
	{#if decor === 'sunset'}
		<path class="halo" d={SUNSET_SUN.halo} data-effect />
		<path class="sun" d={SUNSET_SUN.disc} />
		<path class="shine" d={SUNSET_SUN.light} />
		<path class="line" d={SUNSET_SUN.disc} />
		<path class="bird" d={SUNSET_BIRDS} />
	{:else}
		<path class="ray" d={SUN_RAYS} />
		<path class="sun" d={SUN_DISC} />
		<path class="shade" d={SUN_SHADE} />
		<path class="shine" d={SUN_LIGHT} />
		<path class="line" d={SUN_DISC} />
	{/if}
	{#if decor === 'winter'}
		<path class="flake" d={SNOWFLAKES} />
		<path class="snow-dot" d={SNOW_DOTS} />
	{/if}
	{#each CLOUDS as cloud (cloud.x)}
		<g transform={placed(cloud.x, cloud.y, cloud.scale)}>
			<path class="cloud" d={CLOUD} />
			<path class="soft-shade" d={CLOUD_SHADE} />
			<path class="shine" d={CLOUD_LIGHT} />
			<path class="line" d={CLOUD} />
		</g>
	{/each}

	<!-- Hills, trees and the ground the tower stands on. -->
	<path class="hill-far" d={HILL_FAR} />
	<path class="hill-near" d={HILL_NEAR} />
	<path class="rim" d={HILL_RIMS} />
	{#each TREES as tree (tree.x)}
		<g transform={placed(tree.x, tree.y, tree.scale)}>
			<path class="trunk" d={TRUNK} />
			<path class="shade" d={TRUNK_SHADE} />
			<path class="line" d={TRUNK} />
			<path class="leaf" d={CROWN} />
			<path class="shade" d={CROWN_SHADE} />
			<path class="shine" d={CROWN_LIGHT} />
			{#if decor === 'winter'}
				<path class="snow outlined" d={CROWN_SNOW} />
			{/if}
			<path class="line" d={CROWN} />
		</g>
	{/each}
	<path class="soil" d={SOIL} />
	<path class="fine" d={STRATA} />
	<path class="pebble" d={PEBBLES} />
	<path class="grass" d={GRASS} />
	<path class="line" d={GRASS} />
	{#each BUSHES as bush (bush.x)}
		<g transform={placed(bush.x, bush.y, bush.scale)}>
			<path class="leaf" d={CROWN} />
			<path class="shade" d={CROWN_SHADE} />
			{#if decor === 'winter'}
				<path class="snow outlined" d={CROWN_SNOW} />
			{/if}
			<path class="line" d={CROWN} />
		</g>
	{/each}
	{#each TUFTS as x (x)}
		<path class="tuft" d={tuftPath(x)} />
	{/each}
	{#if decor === 'sunset'}
		{#each FALLING_LEAVES as leaf (leaf.shape)}
			<path class="fallen outlined" data-tone={leaf.tone} d={leaf.shape} />
			<path class="fine" d={leaf.vein} />
		{/each}
	{/if}
	{#if decor === 'winter'}
		<path class="fine" d={SNOWMAN.twigs} />
		<path class="snow" d={SNOWMAN.body} />
		<path class="soft-shade" d={SNOWMAN.bodyShade} />
		<path class="line" d={SNOWMAN.body} />
		<path class="snow" d={SNOWMAN.head} />
		<path class="soft-shade" d={SNOWMAN.headShade} />
		<path class="shine" d={SNOWMAN.light} />
		<path class="line" d={SNOWMAN.head} />
		<path class="scarf outlined" d={SNOWMAN.scarf} />
		<path class="carrot outlined" d={SNOWMAN.carrot} />
		<path class="coal" d={SNOWMAN.coal} />
	{/if}
	<g transform={placed(CONE.x, CONE.y)}>
		<path class="cone" d={CONE.body} />
		<path class="band" d={CONE.band} />
		<path class="shade" d={CONE.shade} />
		<path class="shine" d={CONE.light} />
		<path class="line" d={CONE.body} />
		<path class="cone" d={CONE.base} />
		<path class="line" d={CONE.base} />
	</g>

	<!-- The crane, right of the speech bubble: its arm runs above the tower. -->
	{#if !over}
		<path class="fine" d={PENDANTS} />
		<path class="crane" fill-rule="evenodd" d={TAIL} />
		<path class="fine" d={TAIL_ALL_HOLES} />
		<path class="line" d={TAIL_OUTLINE} />
		<path class="concrete" d={COUNTERWEIGHT} />
		<path class="shade" d={COUNTERWEIGHT_SHADE} />
		<path class="fine" d={COUNTERWEIGHT_SEAMS} />
		<path class="line" d={COUNTERWEIGHT} />
		<path class="crane" fill-rule="evenodd" d={JIB} />
		<path class="shade" d={JIB_SHADE} />
		<path class="fine" d={JIB_ALL_HOLES} />
		<path class="line" d={JIB_OUTLINE} />
		<path class="crane" fill-rule="evenodd" d={APEX} />
		<path class="fine" d={APEX_ALL_HOLES} />
		<path class="line" d={APEX_OUTLINE} />
		<path class="crane" fill-rule="evenodd" d={MAST} />
		<path class="shade" d={MAST_SHADE} />
		<path class="shine" d={MAST_LIGHT} />
		<path class="fine" d={MAST_HOLES} />
		<path class="line" d={MAST_OUTLINE} />
		<path class="crane" d={CAB} />
		<path class="shade" d={CAB_SHADE} />
		<path class="glass" d={CAB_WINDOW} />
		<path class="shine" d={CAB_GLINT} />
		<path class="fine" d={CAB_WINDOW} />
		<path class="line" d={CAB} />
		<path class="concrete" d={FOOTING} />
		<path class="soft-shine" d={FOOTING_TOP} />
		<path class="shade" d={FOOTING_SHADE} />
		<path class="line" d={FOOTING} />
	{:else}
		<!-- The end (V-06): the crane is gone, a garland is up, and one steps back to see it all. -->
		<path class="fine open" d={BUNTING.string} />
		{#each BUNTING.pennants as pennant (pennant.d)}
			<path class="balloon outlined" data-tone={pennant.tone} d={pennant.d} />
		{/each}
		{#each PARTY_STARS as star, index (star)}
			<path
				class="poof-star outlined"
				d={star}
				data-reward
				data-reward-variant={index % 4}
				data-effect
			/>
		{/each}
		<g transform={placed(424, 196, 1.5)}>
			{#each BALLOONS as balloon (balloon.tone)}
				<path class="fine" d={balloon.string} />
				<path class="balloon" data-tone={balloon.tone} d={balloon.body} />
				<path class="balloon" data-tone={balloon.tone} d={balloon.knot} />
				<path class="shine" d={balloon.light} />
				<path class="line" d={balloon.body} />
			{/each}
		</g>
		<StoryDino x={60} y={104} size={104} mood="cheer" />
	{/if}

	<g class="tower" data-far={over || undefined}>
		<g transform={over ? FAR_VIEW : undefined}>
			<ellipse
				class="ground-shadow"
				cx={TOWER_X + depth.x}
				cy={GROUND_Y - 1}
				rx={size.width / 2 + 10}
				ry="3.6"
			/>

			<g class="stack">
				{#each below as index (index)}
					{@const at = blockSpot(index, size)}
					<g transform="translate({at.x} {at.y})">
						<BlockShape {size} look={blockLook(view.playOffset + index)} />
					</g>
				{/each}

				{#if !rewarded}
					<!-- Where the block will land: its shadow grows as it comes down. -->
					<ellipse
						class="drop-shadow"
						cx={spot.x + depth.x / 2}
						cy={spot.y - depth.y / 2}
						rx={size.width * (0.28 + 0.04 * stage)}
						ry={depth.y * 0.45}
					/>
				{/if}

				<g transform={place}>
					{#if sceneId === 'drop-land'}
						{#each [-1, 1] as side (side)}
							<g class="dust" data-side={side}>
								<g transform={placed(side * (size.width / 2 + 4) + (side > 0 ? depth.x : 0), 0)}>
									<path class="dust-fill" d={PUFF.body} />
									<path class="soft-shade" d={PUFF.shade} />
									<path class="thin-line" d={PUFF.body} />
								</g>
							</g>
						{/each}
					{/if}

					{#if sceneId === 'spatula-flip'}
						<g transform={placed(-size.width / 2 - 31, 22 - HOVER_GAP)}>
							<g class="spatula">
								<path class="handle" d={SPATULA.handle} />
								<path class="line" d={SPATULA.handle} />
								<path class="line" d={SPATULA.neck} />
								<path class="metal" d={SPATULA.blade} />
								<path class="shine" d={SPATULA.slots} />
								<path class="fine" d={SPATULA.slots} />
								<path class="line" d={SPATULA.blade} />
							</g>
						</g>
					{/if}

					{#if sceneId === 'magnet-snap'}
						{#each SPARKS as spark (`${spark.side}${spark.rise}`)}
							{@const x = spark.side * (size.width / 2 + 4) + (spark.side > 0 ? depth.x : 0)}
							{@const y = -size.height * spark.rise}
							<g class="spark">
								<path class="spark-line" d="M {x} {y} l {spark.dx} {spark.dy}" />
								<path
									class="spark-star"
									d={twinkle(x + spark.dx * 1.35, y + spark.dy * 1.35, 2.6)}
								/>
							</g>
						{/each}
					{/if}

					<g
						class="landing"
						data-reward={entrance === null ? undefined : true}
						data-reward-variant={entrance ?? undefined}
					>
						<BlockShape {size} look={blockLook(view.rewardIndex)} />

						{#if sceneId === 'parachute-land'}
							<g transform={placed(top.x, top.y)}>
								<g class="chute">
									<path class="fine" d={chute.strings} />
									<path class="canopy" d={chute.canopy} />
									<path class="canopy-stripe" d={chute.stripes} />
									<path class="line" d={chute.canopy} />
								</g>
							</g>
						{/if}

						{#if sceneId === 'balloon-drop'}
							<g transform={placed(top.x, top.y)}>
								<g class="balloons">
									{#each BALLOONS as balloon (balloon.tone)}
										<path class="fine" d={balloon.string} />
										<path class="balloon" data-tone={balloon.tone} d={balloon.body} />
										<path class="balloon" data-tone={balloon.tone} d={balloon.knot} />
										<path class="shine" d={balloon.light} />
										<path class="line" d={balloon.body} />
									{/each}
								</g>
							</g>
						{/if}

						{#if sceneId === 'slide-in'}
							<g class="speed">
								{#each SPEED_LINES as speed (speed.rise)}
									{@const x = size.width / 2 + depth.x + 5}
									<path
										class="speed-line"
										d="M {x} {-size.height * speed.rise} l {speed.length} 0"
									/>
								{/each}
							</g>
						{/if}

						{#if sceneId === 'rocket-crane'}
							<g
								class="rocket"
								transform="translate({depth.x / 2} {-size.height - depth.y / 2 - ropeDrop})"
							>
								{#each [-1, 1] as side (side)}
									<path
										class="rope"
										d="M {side * ROCKET.ropeSpread * ROCKET.scale} {ropeTop} L {side *
											size.width *
											0.3} {ropeDrop}"
									/>
								{/each}
								<g transform="scale({ROCKET.scale})">
									<path class="flame-outer" d={ROCKET.flameOuter} />
									<path class="flame-inner" d={ROCKET.flameInner} />
									{#each ROCKET.fins as fin (fin)}
										<path class="fin" d={fin} />
										<path class="line" d={fin} />
									{/each}
									<path class="rocket-body" d={ROCKET.body} />
									<path class="fin" d={ROCKET.nose} />
									<path class="shade" d={ROCKET.shade} />
									<path class="shine" d={ROCKET.light} />
									<path class="fine" d={ROCKET.band} />
									<path class="fine" d={ROCKET.nose} />
									<path class="metal" d={ROCKET.ring} />
									<path class="glass" d={ROCKET.window} />
									<path class="shine" d={ROCKET.glint} />
									<path class="fine" d={ROCKET.window} />
									<path class="line" d={ROCKET.body} />
								</g>
							</g>
						{/if}
					</g>

					{#if sceneId === 'dino-stomp'}
						<g transform="translate({depth.x / 2} {-size.height - depth.y / 2})">
							<g class="dino">
								<StoryDino
									x={-STOMPER.size / 2}
									y={-STOMPER.size * STOMPER.feet}
									size={STOMPER.size}
									mood="happy"
								/>
							</g>
						</g>
					{/if}

					{#if sceneId === 'hat-bow'}
						<g transform={placed(top.x, top.y)}>
							<g class="hat">
								<path class="hat-felt" d={TOP_HAT.crown} />
								<path class="hat-band" d={TOP_HAT.band} />
								<path class="shine" d={TOP_HAT.light} />
								<path class="line" d={TOP_HAT.crown} />
								<path class="hat-felt" d={TOP_HAT.brim} />
								<path class="line" d={TOP_HAT.brim} />
							</g>
						</g>
					{/if}

					{#if sceneId === 'bird-visit'}
						<g transform={placed(top.x, top.y, 1.5)}>
							<g class="visitor">
								<path class="thin-line" d={BIRD.legs} />
								<path class="bird-wing" d={BIRD.tail} />
								<path class="line" d={BIRD.tail} />
								<path class="bird-body" d={BIRD.body} />
								<path class="line" d={BIRD.body} />
								<path class="bird-body" d={BIRD.head} />
								<path class="line" d={BIRD.head} />
								<path class="beak" d={BIRD.beak} />
								<path class="thin-line" d={BIRD.beak} />
								<path class="bird-wing" d={BIRD.wing} />
								<path class="line" d={BIRD.wing} />
								<path class="eye" d={BIRD.eye} />
							</g>
						</g>
					{/if}

					{#if sceneId === 'wand-poof'}
						{#each POOF as star (star.x)}
							<path
								class="poof"
								d={twinkle(
									top.x + star.x * size.width,
									-star.y * size.height - HOVER_GAP / 2,
									star.size
								)}
							/>
						{/each}
						<g transform={placed(size.width / 2 + 6, top.y - HOVER_GAP - 6, 1.6)}>
							<g class="wand">
								<path class="wand-stick" d={WAND.stick} />
								<path class="wand-tip" d={WAND.tip} />
								<path class="poof" d={WAND.star} />
							</g>
						</g>
					{/if}
				</g>

				{#if planted}
					<g transform="translate({flag.x + depth.x / 2} {flag.y - depth.y / 2})">
						<g
							class="flag"
							data-reward={sceneId === undefined ? true : undefined}
							data-reward-variant={sceneId === undefined ? 0 : undefined}
						>
							<path class="metal" d={FLAG.pole} />
							<path class="shade" d={FLAG.poleShade} />
							<path class="cloth" d={FLAG.cloth} />
							<path class="shade" d={FLAG.fold} />
							<path class="shine" d={FLAG.light} />
							<path class="gold" d={FLAG.star} />
							<path class="fine" d={FLAG.star} />
							<path class="line" d={FLAG.cloth} />
							<path class="fine" d={FLAG.pole} />
							<path class="gold" d={FLAG.knob} />
							<path class="shine" d={FLAG.knobLight} />
							<path class="line" d={FLAG.knob} />
						</g>
					</g>
				{/if}
			</g>
		</g>
	</g>

	<!-- The trolley, its cable and its hook: they hold the block until the group is typed. -->
	{#if !over}
		<path class="cable" d={cablePath(hookX, CRANE.trolley + 3, hookY + 0.5)} />
		<path class="metal" d={trolleyPath(hookX)} />
		<path class="line" d={trolleyPath(hookX)} />
		<path class="crane" d={hookBlockPath(hookX, hookY)} />
		<path class="shade" d={`M ${hookX + 1} ${hookY + 0.6} h 3 v 4.8 h -3 z`} />
		<path class="line" d={hookBlockPath(hookX, hookY)} />
		<path class="hook-under" d={hookPath(hookX, hookY)} />
		<path class="hook" d={hookPath(hookX, hookY)} />
		{#if !rewarded}
			<path
				class="sling"
				d="M {hookX - slingSpread} {topMiddle} L {hookX} {hookY + HOOK_REACH - 1} L {hookX +
					slingSpread} {topMiddle}"
			/>
		{:else if magnetOn}
			<g transform={placed(hookX, topMiddle - 1)}>
				<path class="magnet" d={MAGNET.body} />
				<path class="shade" d={MAGNET.shade} />
				<path class="shine" d={MAGNET.light} />
				<path class="metal" d={MAGNET.poles} />
				<path class="line" d={MAGNET.body} />
				<path class="thin-line" d={MAGNET.shackle} />
			</g>
		{/if}
	{/if}
</svg>

<style>
	/* One steps back: the tower was close, it is now whole, its flag on top. */
	.tower[data-far] {
		transform-box: view-box;
		transform-origin: 50% 85%;
		animation-name: step-back;
		animation-duration: var(--dd-duration-reward);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	.scene[data-still] .tower {
		animation-name: none;
	}

	@keyframes step-back {
		0% {
			scale: 1.7;
		}

		100% {
			scale: 1;
		}
	}

	.poof-star {
		fill: var(--dd-color-star-fill);
	}

	.scene {
		--dd-tower-gap: var(--dd-space-md);

		display: block;
		inline-size: 100%;
		max-inline-size: var(--dd-size-scene-fit);
		block-size: auto;
		overflow: hidden;
		border-radius: var(--dd-radius-lg);
		background-color: var(--dd-color-tower-sky);
	}

	path,
	ellipse {
		stroke-linejoin: round;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.sky {
		fill: var(--dd-color-tower-sky);
	}

	/*
	 * Decors (ADR-057): each one gives the sky, the hills and the ground their own colours; the
	 * crane, the blocks and what they tell are never touched.
	 */
	.scene[data-decor='sunset'] {
		--dd-decor-sky-high: var(--dd-color-decor-sunset-sky-high);
		--dd-decor-sky-low: var(--dd-color-decor-sunset-sky-low);
		--dd-color-tower-sun: var(--dd-color-decor-sunset-sun);
		--dd-color-tower-cloud: var(--dd-color-decor-sunset-cloud);
		--dd-color-tower-hill-far: var(--dd-color-decor-autumn-hill-far);
		--dd-color-tower-hill-near: var(--dd-color-decor-autumn-hill-near);
		--dd-color-tower-grass: var(--dd-color-decor-autumn-grass);
		--dd-color-tower-leaf: var(--dd-color-decor-autumn-leaf);
	}

	.scene[data-decor='winter'] {
		--dd-decor-sky-high: var(--dd-color-decor-winter-sky-high);
		--dd-decor-sky-low: var(--dd-color-decor-winter-sky-low);
		--dd-color-tower-sun: var(--dd-color-decor-winter-sun);
		--dd-color-tower-hill-far: var(--dd-color-decor-winter-snow-far);
		--dd-color-tower-hill-near: var(--dd-color-decor-winter-snow);
		--dd-color-tower-grass: var(--dd-color-decor-winter-snow);
		--dd-color-tower-leaf: var(--dd-color-decor-winter-evergreen);
	}

	.sky-high {
		stop-color: var(--dd-decor-sky-high);
	}

	.sky-low {
		stop-color: var(--dd-decor-sky-low);
	}

	.halo {
		fill: var(--dd-color-decor-sunset-halo);
		fill-opacity: var(--dd-opacity-decor-halo);
	}

	.bird {
		fill: transparent;
		stroke: var(--dd-color-tower-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.fallen {
		fill: var(--dd-color-decor-autumn-leaf);
	}

	.fallen[data-tone='red'] {
		fill: var(--dd-color-decor-autumn-leaf-red);
	}

	.fallen[data-tone='gold'] {
		fill: var(--dd-color-decor-autumn-leaf-gold);
	}

	.flake {
		fill: transparent;
		stroke: var(--dd-color-decor-winter-flake);
		stroke-width: var(--dd-border-width-thick);
	}

	.snow {
		fill: var(--dd-color-decor-winter-snow);
	}

	.snow-dot {
		fill: var(--dd-color-decor-winter-flake);
	}

	.scarf {
		fill: var(--dd-color-decor-winter-scarf);
	}

	.carrot {
		fill: var(--dd-color-decor-winter-carrot);
	}

	.coal {
		fill: var(--dd-color-decor-winter-coal);
	}

	/* A filled prop with a fine outline of its own. */
	.outlined {
		stroke: var(--dd-color-tower-line);
		stroke-width: var(--dd-border-width-thin);
	}

	.night-star {
		fill: var(--dd-color-tower-night-star);
		fill-opacity: var(--dd-opacity-tower-night);
	}

	.ray {
		fill: var(--dd-color-tower-sun);
		fill-opacity: var(--dd-opacity-tower-day);
	}

	.sun {
		fill: var(--dd-color-tower-sun);
	}

	.cloud {
		fill: var(--dd-color-tower-cloud);
	}

	.hill-far {
		fill: var(--dd-color-tower-hill-far);
	}

	.hill-near {
		fill: var(--dd-color-tower-hill-near);
	}

	.rim {
		fill: transparent;
		stroke: var(--dd-color-tower-light);
		stroke-opacity: var(--dd-opacity-tower-light);
		stroke-width: var(--dd-border-width-thick);
	}

	.leaf {
		fill: var(--dd-color-tower-leaf);
	}

	.trunk {
		fill: var(--dd-color-tower-trunk);
	}

	.soil {
		fill: var(--dd-color-tower-soil);
	}

	.pebble {
		fill: var(--dd-color-tower-pebble);
	}

	.grass {
		fill: var(--dd-color-tower-grass);
	}

	.tuft {
		fill: transparent;
		stroke: var(--dd-color-tower-line);
		stroke-width: var(--dd-border-width-thick);
	}

	.cone {
		fill: var(--dd-color-tower-cone);
	}

	.band {
		fill: var(--dd-color-tower-light);
	}

	.crane {
		fill: var(--dd-color-tower-crane);
	}

	.concrete {
		fill: var(--dd-color-tower-concrete);
	}

	.glass {
		fill: var(--dd-color-tower-glass);
	}

	.metal {
		fill: var(--dd-color-tower-metal);
	}

	.gold {
		fill: var(--dd-color-tower-gold);
	}

	.cloth {
		fill: var(--dd-color-tower-flag);
	}

	.magnet {
		fill: var(--dd-color-tower-magnet);
	}

	.rocket-body {
		fill: var(--dd-color-tower-rocket);
	}

	.fin {
		fill: var(--dd-color-tower-rocket-fin);
	}

	.flame-outer {
		fill: var(--dd-color-tower-spark);
	}

	.flame-inner {
		fill: var(--dd-color-tower-gold);
	}

	.dust-fill {
		fill: var(--dd-color-tower-dust);
	}

	.shade {
		fill: var(--dd-color-tower-shade);
		fill-opacity: var(--dd-opacity-tower-side);
	}

	.soft-shade {
		fill: var(--dd-color-tower-shade);
		fill-opacity: var(--dd-opacity-tower-shade);
	}

	.shine {
		fill: var(--dd-color-tower-light);
		fill-opacity: var(--dd-opacity-tower-light);
	}

	.soft-shine {
		fill: var(--dd-color-tower-light);
		fill-opacity: var(--dd-opacity-tower-top);
	}

	.ground-shadow,
	.drop-shadow {
		fill: var(--dd-color-tower-shadow);
	}

	.line,
	.fine,
	.thin-line,
	.cable,
	.sling,
	.rope,
	.speed-line,
	.spark-line,
	.hook-under,
	.hook {
		fill: transparent;
		stroke: var(--dd-color-tower-line);
	}

	.line,
	.hook {
		stroke-width: var(--dd-border-width-thick);
	}

	.fine,
	.thin-line,
	.cable,
	.sling,
	.rope {
		stroke-width: var(--dd-border-width-thin);
	}

	.hook-under {
		stroke-width: var(--dd-border-width-target);
	}

	.hook {
		stroke: var(--dd-color-tower-metal);
	}

	.metal,
	.dust-fill {
		stroke: var(--dd-color-tower-line);
		stroke-width: var(--dd-border-width-thin);
	}

	.speed-line {
		stroke-width: var(--dd-border-width-thick);
	}

	.spark-line {
		stroke: var(--dd-color-tower-spark);
		stroke-width: var(--dd-border-width-target);
	}

	.spark-star {
		fill: var(--dd-color-tower-gold);
		stroke: var(--dd-color-tower-line);
		stroke-width: var(--dd-border-width-thin);
	}

	/* Surprise scenes (ADR-034): a moment after the last key, long enough to be seen. */
	[data-scene] .stack,
	[data-scene] .landing,
	[data-scene] .dino,
	[data-scene] .rocket,
	[data-scene] .speed,
	[data-scene] .dust,
	[data-scene] .spark,
	[data-scene] .rope,
	[data-scene] .flag {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	[data-scene] .flag {
		animation-name: plant;
	}

	/* Calm entrance of the flag: after the block, never together. */
	.flag[data-reward] {
		animation-delay: calc(var(--dd-duration-reward-delay) + var(--dd-duration-reward) * 0.6);
	}

	[data-scene='drop-land'] .landing {
		animation-name: drop-land;
	}

	[data-scene='drop-land'] .dust[data-side='-1'] {
		transform-origin: 50% 50%;
		animation-name: dust-left;
	}

	[data-scene='drop-land'] .dust[data-side='1'] {
		transform-origin: 50% 50%;
		animation-name: dust-right;
	}

	[data-scene='wobble-settle'] .landing {
		animation-name: wobble-drop;
	}

	[data-scene='wobble-settle'] .stack {
		animation-name: wobble;
	}

	[data-scene='dino-stomp'] .landing {
		animation-name: stomped;
	}

	[data-scene='dino-stomp'] .dino {
		animation-name: dino-hop;
	}

	[data-scene='spin-land'] .landing {
		transform-origin: 50% 50%;
		animation-name: spin-land;
	}

	[data-scene='bounce-land'] .landing {
		animation-name: bounce-land;
	}

	[data-scene='rocket-crane'] .landing {
		animation-name: crane-carries;
	}

	[data-scene='rocket-crane'] .rocket {
		transform-origin: 50% 50%;
		animation-name: rocket-leaves;
	}

	[data-scene='rocket-crane'] .rope {
		animation-name: ropes-off;
	}

	[data-scene='slide-in'] .landing {
		animation-name: slide-in;
	}

	[data-scene='slide-in'] .speed {
		animation-name: speed-fades;
	}

	[data-scene='magnet-snap'] .landing {
		transform-origin: 50% 50%;
		animation-name: magnet-snap;
	}

	[data-scene='magnet-snap'] .spark {
		transform-origin: 50% 50%;
		animation-name: spark;
	}

	/* The scenes of 2026-12-14: their props, then their movements. */
	.handle {
		fill: var(--dd-color-tower-handle);
	}

	.canopy {
		fill: var(--dd-color-tower-canopy);
	}

	.canopy-stripe {
		fill: transparent;
		stroke: var(--dd-color-tower-canopy-stripe);
		stroke-width: var(--dd-border-width-target);
	}

	.balloon {
		fill: var(--dd-color-tower-balloon-a);
	}

	.balloon[data-tone='b'] {
		fill: var(--dd-color-tower-balloon-b);
	}

	.balloon[data-tone='c'] {
		fill: var(--dd-color-tower-balloon-c);
	}

	.hat-felt {
		fill: var(--dd-color-tower-hat);
	}

	.hat-band {
		fill: var(--dd-color-tower-hat-band);
	}

	.bird-body {
		fill: var(--dd-color-tower-bird);
	}

	.bird-wing {
		fill: var(--dd-color-tower-bird-wing);
	}

	.beak {
		fill: var(--dd-color-tower-beak);
	}

	.eye {
		fill: var(--dd-color-tower-line);
	}

	.wand-stick,
	.wand-tip {
		fill: transparent;
		stroke-width: calc(var(--dd-border-width-thick) * 2);
	}

	.wand-stick {
		stroke: var(--dd-color-tower-wand);
	}

	.wand-tip {
		stroke: var(--dd-color-tower-light);
	}

	.poof {
		fill: var(--dd-color-tower-gold);
		stroke: var(--dd-color-tower-line);
		stroke-width: var(--dd-border-width-thin);
	}

	[data-scene] .spatula,
	[data-scene] .chute,
	[data-scene] .balloons,
	[data-scene] .hat,
	[data-scene] .visitor,
	[data-scene] .wand,
	[data-scene] .poof {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation-duration: var(--dd-duration-scene);
		animation-delay: var(--dd-duration-reward-delay);
		animation-timing-function: var(--dd-easing-standard);
		animation-fill-mode: both;
	}

	/* A visit from the cooking world: a spatula flips the block like a pancake. */
	[data-scene='spatula-flip'] .landing {
		transform-origin: 50% 50%;
		animation-name: flipped;
	}

	[data-scene='spatula-flip'] .spatula {
		transform-origin: 0 100%;
		animation-name: flip-up;
	}

	/* The block floats down under a parachute, which folds away once it is down. */
	[data-scene='parachute-land'] .landing {
		animation-name: float-down;
	}

	[data-scene='parachute-land'] .chute {
		animation-name: chute-folds;
	}

	/* The block lands like a jelly and wobbles before it sets. */
	[data-scene='jelly-land'] .landing {
		animation-name: jelly;
	}

	/* Three balloons lower the block gently, then fly off once it is down. */
	[data-scene='balloon-drop'] .landing {
		animation-name: lowered;
	}

	[data-scene='balloon-drop'] .balloons {
		animation-name: balloons-off;
	}

	/* A top hat lands on the new block; the whole tower bows, the hat is raised. */
	[data-scene='hat-bow'] .landing {
		animation-name: quick-land;
	}

	[data-scene='hat-bow'] .hat {
		animation-name: hat-tip;
	}

	[data-scene='hat-bow'] .stack {
		transform-origin: 30% 100%;
		animation-name: bow;
	}

	/* A bird lands on the new block, hops twice and flies off. */
	[data-scene='bird-visit'] .landing {
		animation-name: quick-land;
	}

	[data-scene='bird-visit'] .visitor {
		animation-name: bird-stop;
	}

	/* The block goes off to the left and comes back like a boomerang. */
	[data-scene='boomerang'] .landing {
		transform-origin: 50% 50%;
		animation-name: boomerang;
	}

	/* A wand taps the air: the block vanishes in stars and appears in its place. */
	[data-scene='wand-poof'] .landing {
		transform-origin: 50% 50%;
		animation-name: poof;
	}

	[data-scene='wand-poof'] .wand {
		transform-origin: 100% 0;
		animation-name: wand-taps;
	}

	[data-scene='wand-poof'] .poof {
		transform-origin: 50% 50%;
		animation-name: twinkle-out;
	}

	@keyframes flipped {
		0%,
		22% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			rotate: 0deg;
			scale: 1;
		}

		46% {
			translate: 0 calc(var(--dd-tower-gap) * -4.5);
			rotate: 180deg;
		}

		66% {
			translate: 0 0;
			rotate: 360deg;
			scale: 1;
		}

		72% {
			scale: 1.08 0.9;
		}

		82%,
		100% {
			translate: 0 0;
			rotate: 360deg;
			scale: 1;
		}
	}

	@keyframes flip-up {
		0% {
			opacity: 0;
			translate: calc(var(--dd-space-xl) * -1) 0;
			rotate: 0deg;
		}

		12%,
		22% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
		}

		28% {
			rotate: -32deg;
		}

		40%,
		60% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
		}

		80%,
		100% {
			opacity: 0;
			translate: calc(var(--dd-space-xl) * -1) 0;
		}
	}

	@keyframes float-down {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -4);
			rotate: 0deg;
		}

		20% {
			translate: calc(var(--dd-space-md) * -1) calc(var(--dd-tower-gap) * -3);
			rotate: -6deg;
		}

		40% {
			translate: var(--dd-space-md) calc(var(--dd-tower-gap) * -2);
			rotate: 5deg;
		}

		58% {
			translate: calc(var(--dd-space-sm) * -1) calc(var(--dd-tower-gap) * -0.8);
			rotate: -3deg;
		}

		70%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes chute-folds {
		0%,
		70% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
			scale: 1;
		}

		85% {
			opacity: 100%;
			scale: 1 0.5;
			rotate: 30deg;
		}

		100% {
			opacity: 0;
			translate: var(--dd-space-lg) 0;
			scale: 1 0.2;
			rotate: 70deg;
		}
	}

	@keyframes jelly {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
		}

		18% {
			translate: 0 0;
			scale: 1;
		}

		28% {
			scale: 1.3 0.7;
		}

		38% {
			scale: 0.82 1.25;
		}

		48% {
			scale: 1.15 0.88;
		}

		58% {
			scale: 0.93 1.08;
		}

		68% {
			scale: 1.04 0.97;
		}

		78%,
		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes lowered {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -5);
			rotate: 0deg;
		}

		25% {
			rotate: -3deg;
		}

		45% {
			rotate: 3deg;
		}

		60%,
		100% {
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes balloons-off {
		0%,
		62% {
			opacity: 100%;
			translate: 0 0;
		}

		90% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: var(--dd-space-lg) calc(var(--dd-space-3xl) * -2);
		}
	}

	@keyframes quick-land {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
		}

		14% {
			translate: 0 0;
			scale: 1;
		}

		20% {
			scale: 1.05 0.92;
		}

		28%,
		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes hat-tip {
		0%,
		22% {
			opacity: 0;
			translate: 0 calc(var(--dd-tower-gap) * -3);
		}

		34% {
			opacity: 100%;
			translate: 0 0;
		}

		56% {
			translate: 0 0;
			rotate: 0deg;
		}

		64%,
		74% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			rotate: -14deg;
		}

		84%,
		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
		}
	}

	@keyframes bow {
		0%,
		40%,
		92%,
		100% {
			rotate: 0deg;
		}

		58%,
		76% {
			rotate: -5deg;
		}
	}

	@keyframes bird-stop {
		0%,
		18% {
			opacity: 0;
			translate: calc(var(--dd-space-3xl) * -1.5) calc(var(--dd-space-2xl) * -1);
		}

		24% {
			opacity: 100%;
		}

		38% {
			translate: 0 0;
		}

		46% {
			translate: 0 calc(var(--dd-tower-gap) * -0.6);
		}

		52% {
			translate: 0 0;
		}

		58% {
			translate: 0 calc(var(--dd-tower-gap) * -0.6);
		}

		64%,
		76% {
			opacity: 100%;
			translate: 0 0;
		}

		100% {
			opacity: 0;
			translate: calc(var(--dd-space-3xl) * 1.5) calc(var(--dd-space-2xl) * -1.5);
		}
	}

	@keyframes boomerang {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			rotate: 0deg;
		}

		25% {
			translate: calc(var(--dd-space-3xl) * -2) calc(var(--dd-space-2xl) * -1);
			rotate: -360deg;
		}

		45% {
			translate: calc(var(--dd-space-3xl) * -3) calc(var(--dd-space-lg) * -1);
			rotate: -540deg;
		}

		68% {
			translate: var(--dd-space-xl) calc(var(--dd-tower-gap) * -1.5);
			rotate: -900deg;
		}

		80% {
			translate: 0 0;
			rotate: -1080deg;
			scale: 1;
		}

		86% {
			scale: 1.05 0.93;
		}

		94%,
		100% {
			translate: 0 0;
			rotate: -1080deg;
			scale: 1;
		}
	}

	@keyframes poof {
		0%,
		24% {
			opacity: 100%;
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
		}

		32% {
			opacity: 0;
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 0;
		}

		40% {
			opacity: 0;
			translate: 0 0;
			scale: 0;
		}

		52% {
			opacity: 100%;
			scale: 1.2;
		}

		62%,
		100% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes wand-taps {
		0% {
			opacity: 0;
			translate: var(--dd-space-lg) calc(var(--dd-space-lg) * -1);
			rotate: 0deg;
		}

		10% {
			opacity: 100%;
			translate: 0 0;
		}

		16%,
		28% {
			rotate: 0deg;
		}

		22% {
			rotate: 18deg;
		}

		70% {
			opacity: 100%;
			translate: 0 0;
		}

		85%,
		100% {
			opacity: 0;
			translate: var(--dd-space-lg) calc(var(--dd-space-lg) * -1);
		}
	}

	@keyframes twinkle-out {
		0%,
		24% {
			opacity: 0;
			scale: 0;
		}

		34% {
			opacity: 100%;
			scale: 1.3;
		}

		56% {
			opacity: 100%;
			scale: 1;
		}

		72%,
		100% {
			opacity: 0;
			scale: 0.4;
		}
	}

	@keyframes drop-land {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
		}

		12% {
			translate: 0 calc(var(--dd-tower-gap) * -1.6);
			animation-timing-function: var(--dd-easing-exit);
		}

		36% {
			translate: 0 0;
			scale: 1;
		}

		42% {
			translate: 0 0;
			scale: 1.1 0.82;
		}

		56% {
			translate: 0 calc(var(--dd-space-xs) * -2);
			scale: 0.97 1.05;
		}

		72%,
		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes dust-left {
		0%,
		38% {
			opacity: 0;
			translate: 0 0;
			scale: 0.4;
		}

		44% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: calc(var(--dd-space-lg) * -1) calc(var(--dd-space-xs) * -1);
			scale: 1.8;
		}
	}

	@keyframes dust-right {
		0%,
		38% {
			opacity: 0;
			translate: 0 0;
			scale: 0.4;
		}

		44% {
			opacity: 100%;
		}

		100% {
			opacity: 0;
			translate: var(--dd-space-lg) calc(var(--dd-space-xs) * -1);
			scale: 1.8;
		}
	}

	@keyframes wobble-drop {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
			animation-timing-function: var(--dd-easing-exit);
		}

		16% {
			translate: 0 0;
			scale: 1.06 0.9;
		}

		30%,
		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes wobble {
		0%,
		14% {
			rotate: 0deg;
		}

		26% {
			rotate: 4deg;
		}

		40% {
			rotate: -4deg;
		}

		54% {
			rotate: 2.5deg;
		}

		68% {
			rotate: -1.5deg;
		}

		82% {
			rotate: 0.6deg;
		}

		100% {
			rotate: 0deg;
		}
	}

	@keyframes stomped {
		0%,
		44% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
		}

		52% {
			translate: 0 0;
			scale: 1.08 0.84;
		}

		64% {
			translate: 0 0;
			scale: 1.02 0.97;
		}

		76%,
		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	/* The dino jumps on the block, stamps it down, hops for joy and stays on top. */
	@keyframes dino-hop {
		0% {
			opacity: 0;
			translate: calc(var(--dd-space-3xl) * -1.7) calc(var(--dd-space-xs) * -1);
			rotate: 0deg;
		}

		8% {
			opacity: 100%;
		}

		26% {
			translate: calc(var(--dd-space-3xl) * -0.85) calc(var(--dd-space-xl) * -1);
			rotate: -10deg;
		}

		44% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			rotate: 6deg;
		}

		52% {
			translate: 0 0;
			rotate: 0deg;
			scale: 1.08 0.9;
		}

		60% {
			translate: 0 0;
			scale: 1;
		}

		72% {
			translate: 0 calc(var(--dd-space-md) * -1);
			rotate: -6deg;
		}

		84% {
			translate: 0 0;
			rotate: 0deg;
			scale: 1.04 0.95;
		}

		92%,
		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
			scale: 1;
		}
	}

	@keyframes spin-land {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			rotate: 0deg;
			scale: 1;
		}

		24% {
			translate: 0 calc(var(--dd-tower-gap) * -1.6);
			rotate: 130deg;
			animation-timing-function: var(--dd-easing-exit);
		}

		62% {
			translate: 0 0;
			rotate: 360deg;
			scale: 1;
		}

		68% {
			translate: 0 0;
			rotate: 360deg;
			scale: 1.08 0.88;
		}

		82%,
		100% {
			translate: 0 0;
			rotate: 360deg;
			scale: 1;
		}
	}

	@keyframes bounce-land {
		0% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
			scale: 1;
			animation-timing-function: var(--dd-easing-exit);
		}

		22% {
			translate: 0 0;
			scale: 1.1 0.86;
		}

		30% {
			translate: 0 0;
			scale: 1;
			animation-timing-function: var(--dd-easing-enter);
		}

		46% {
			translate: 0 calc(var(--dd-tower-gap) * -1.8);
			scale: 0.97 1.04;
			animation-timing-function: var(--dd-easing-exit);
		}

		62% {
			translate: 0 0;
			scale: 1.08 0.9;
		}

		70% {
			translate: 0 0;
			scale: 1;
			animation-timing-function: var(--dd-easing-enter);
		}

		80% {
			translate: 0 calc(var(--dd-space-sm) * -1.25);
			animation-timing-function: var(--dd-easing-exit);
		}

		90%,
		100% {
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes crane-carries {
		0% {
			opacity: 0;
			translate: calc(var(--dd-space-3xl) * 1.6) calc(var(--dd-space-2xl) * -1);
		}

		12% {
			opacity: 100%;
		}

		44% {
			opacity: 100%;
			translate: 0 calc(var(--dd-tower-gap) * -1);
		}

		54% {
			translate: 0 calc(var(--dd-tower-gap) * -1);
		}

		76% {
			translate: 0 0;
			scale: 1;
		}

		82% {
			scale: 1.04 0.94;
		}

		92%,
		100% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}
	}

	/* Its delivery made, the rocket backs away to the right, beside the bubble, and waits there. */
	@keyframes rocket-leaves {
		0%,
		76% {
			translate: 0 0;
			rotate: 0deg;
			animation-timing-function: var(--dd-easing-standard);
		}

		88% {
			translate: calc(var(--dd-space-3xl) * 0.9) calc(var(--dd-space-sm) * -2.5);
			rotate: -8deg;
		}

		100% {
			translate: calc(var(--dd-space-3xl) * 1.1) calc(var(--dd-space-sm) * -2);
			rotate: 0deg;
		}
	}

	/* The ropes are let go once the block is down. */
	@keyframes ropes-off {
		0%,
		72% {
			opacity: 100%;
		}

		80%,
		100% {
			opacity: 0;
		}
	}

	@keyframes slide-in {
		0% {
			opacity: 0;
			translate: calc(var(--dd-space-3xl) * 2) 0;
		}

		10% {
			opacity: 100%;
		}

		58% {
			opacity: 100%;
			translate: calc(var(--dd-space-sm) * -1) 0;
			scale: 1;
		}

		68% {
			translate: 0 0;
			scale: 0.94 1.05;
		}

		82%,
		100% {
			opacity: 100%;
			translate: 0 0;
			scale: 1;
		}
	}

	@keyframes speed-fades {
		0%,
		40% {
			opacity: 100%;
		}

		62%,
		100% {
			opacity: 0;
		}
	}

	@keyframes magnet-snap {
		0% {
			opacity: 0;
			translate: calc(var(--dd-space-2xl) * -1.5) calc(var(--dd-space-2xl) * -1.2);
			rotate: -14deg;
		}

		14% {
			opacity: 100%;
		}

		40% {
			translate: calc(var(--dd-space-xl) * -1.2) calc(var(--dd-space-lg) * -1.2);
			rotate: 6deg;
		}

		56% {
			translate: calc(var(--dd-space-md) * -1) calc(var(--dd-space-md) * -1);
			rotate: -4deg;
			animation-timing-function: var(--dd-easing-exit);
		}

		71% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
			scale: 1;
		}

		76% {
			translate: 0 0;
			scale: 1.07 0.9;
		}

		88%,
		100% {
			opacity: 100%;
			translate: 0 0;
			rotate: 0deg;
			scale: 1;
		}
	}

	@keyframes spark {
		0%,
		70% {
			opacity: 0;
			translate: 0 0;
			scale: 0.5;
		}

		74% {
			opacity: 100%;
			scale: 1;
		}

		100% {
			opacity: 0;
			scale: 1.2;
		}
	}

	@keyframes plant {
		0%,
		76% {
			opacity: 0;
			scale: 1 0.2;
		}

		90% {
			opacity: 100%;
			scale: 1 1.1;
		}

		100% {
			opacity: 100%;
			scale: 1;
		}
	}
</style>
