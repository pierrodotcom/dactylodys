<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import { spokenGrapheme } from '$lib/ui/components/spoken';
	import type { GameProps } from '../types';
	import GameShell from '../shared/GameShell.svelte';
	import { decorFor } from '../shared/decor';
	import { lessonRankOf } from '../shared/lesson-flavor';
	import { isOver, isRewarded, type GameView } from '../shared/game-view';
	import Album from './Album.svelte';
	import Progress from './Progress.svelte';
	import Scene from './Scene.svelte';
	import { questionAnnouncement, questionOf, reactionOf, type QuestionWords } from './talk';
	import { QUESTIONS, REACTIONS } from './texts';

	const props: GameProps = $props();

	const decor = $derived(
		decorFor('dialogue', props.playCount, lessonRankOf(props.exercise.lessonId))
	);

	const QUESTION_WORDS: QuestionWords = {
		question: (question, text) => m.game_dialogue_announce_question({ question, text }),
		repair: (question, text, char) =>
			m.game_dialogue_announce_question_repair({ question, text, char }),
		spoken: spokenGrapheme
	};

	function announce(view: GameView): string {
		if (isOver(view)) return m.game_dialogue_announce_finale();
		if (isRewarded(view)) {
			const quip = reactionOf(REACTIONS, view)?.line() ?? '';
			return view.groupIndex === view.total - 1
				? m.game_dialogue_announce_last({ quip })
				: m.game_dialogue_announce_group({ quip });
		}
		return questionAnnouncement(view, questionOf(QUESTIONS, view)?.() ?? '', QUESTION_WORDS);
	}
</script>

<GameShell
	{...props}
	title={m.game_dialogue_title()}
	pauseText={m.game_dialogue_pause_text()}
	arrangement="wide"
	{progress}
	{scene}
	{finale}
	{announce}
/>

{#snippet progress(view: GameView)}
	<Progress
		total={view.total}
		done={view.completed}
		current={isRewarded(view) ? -1 : view.groupIndex}
	/>
{/snippet}

{#snippet scene(view: GameView)}
	{#if isOver(view)}
		<Album {view} {decor} />
	{:else}
		<Scene {view} {decor} voice={props.voice} />
	{/if}
{/snippet}

{#snippet finale()}
	<h2>{m.game_dialogue_finale_title()}</h2>
	<p>{m.game_dialogue_finale_intro()}</p>
{/snippet}
