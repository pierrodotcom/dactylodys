<script lang="ts">
	import { onMount, tick, untrack, type Component } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { beforeNavigate, pushState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import {
		createAmbiencePlayer,
		createVoicePlayer,
		loadVoiceManifest,
		withSpeakingSignal,
		type VoicePlayer
	} from '$lib/audio';
	import { voiceLocale } from '$lib/audio/voice-texts';
	import { isLessonUnlocked } from '$lib/engine/progression/progress';
	import {
		findLesson,
		freshChars,
		learnedChars,
		lessonIds,
		lessonNumber
	} from '$lib/engine/progression/definition';
	import { errorPolicyFor, isErasingNew } from '$lib/engine/progression/error-policy';
	import { guideMode } from '$lib/engine/progression/guide';
	import { aidedContext, supportLevel, type SupportLevel } from '$lib/engine/progression/support';
	import { passedLessonCount, unlockedScenes } from '$lib/engine/rewards/scenes';
	import { generateExercise } from '$lib/engine/progression/exercise';
	import { withAnswerChoices } from '$lib/engine/progression/answer-choices';
	import { withHiddenWords } from '$lib/engine/progression/hidden-words';
	import { keyNeighbors } from '$lib/engine/progression/repair';
	import { wordLimits } from '$lib/engine/progression/word-limits';
	import { isJourneyOpen, lastLessonId } from '$lib/engine/journey/opening';
	import { withReturn } from '$lib/engine/journey/state';
	import { isNoteOfferedAfter, isNoteOpen } from '$lib/engine/free-note';
	import { generateFreeExercise } from '$lib/engine/free-practice/exercise';
	import type { ErrorPolicy } from '$lib/engine/types';
	import type { GhostRun } from '$lib/engine/ghost/types';
	import { storyBeforeLesson, storySoFar, type StoryMoment } from '$lib/engine/story';
	import {
		generateHelpExercise,
		helpQuestFor,
		ownedRewards,
		resolveCompanion,
		type CompanionChoice,
		type HelpQuest,
		type RewardDefinition
	} from '$lib/engine/rewards';
	import type {
		Exercise,
		ExerciseContext,
		ProgressionDefinition,
		WorldDefinition
	} from '$lib/engine/progression/types';
	import { providePauseRequests } from '$lib/games/shared/pause-request';
	import type { GameDefinition, GameGuide, GameOutcome, GameProps } from '$lib/games/types';
	import { findUnproducible } from '$lib/keyboard/layout';
	import type { LayoutId } from '$lib/keyboard/layout-ids';
	import type { KeyCode } from '$lib/keyboard/types';
	import { m } from '$lib/paraglide/messages.js';
	import { getLocale } from '$lib/paraglide/runtime.js';
	import { applySettings } from '$lib/state/apply-settings';
	import { moveObject, readBelongings, type HideoutChange } from '$lib/state/belongings';
	import {
		createProfile,
		defaultSettings,
		localDay,
		markCalibrated,
		updateSettings,
		withCompanion,
		withGamePlayed,
		withJourney,
		withLastGame
	} from '$lib/state/profile';
	import { isFirstOfDay, sessionPaces, utcOffsetAt, withPracticeDay } from '$lib/state/journal';
	import {
		createProfileNotices,
		withNotices,
		type ProfileNotices
	} from '$lib/state/profile-notices';
	import { isSameData } from '$lib/state/same-data';
	import { requestStorageProtectionOnce } from '$lib/state/storage-persistence';
	import { openProfileStore } from '$lib/state/open-store';
	import { createIndexedDbProfileStore, createMemoryProfileStore } from '$lib/state/stores';
	import type {
		AgeBand,
		Profile,
		ProfileStore,
		Settings,
		UnreadableProfile
	} from '$lib/state/types';
	import { createWriteQueue } from '$lib/state/write-queue';
	import Button from '$lib/ui/components/Button.svelte';
	import ScreenFrame from '$lib/ui/components/ScreenFrame.svelte';
	import { loadInTurn } from '$lib/ui/lazy';
	import { readDurationToken } from '$lib/ui/motion';
	import { provideCompanionAppearance } from '$lib/ui/companion/appearance';
	import { loadKeyboardAssets, type KeyboardAssets } from './assets';
	import { loadBanks, settleWithin, type LoadedBanks } from './banks';
	import {
		createPlayClock,
		finishPlaying,
		isEarlyLesson,
		shouldSuggestBreak,
		startPlaying,
		stopPlaying,
		withTyping
	} from './break';
	import {
		appearanceOf,
		earnRewards,
		keyLabel,
		prizeOfLesson,
		recordHelpOutcome,
		tourPrizes
	} from './companion';
	import { belongingRules, HIDEOUT_RULES, openRooms } from './hideout';
	import { progressionFor } from './content';
	import { INITIAL_SCREEN, transition, type FlowEvent, type Screen, type StopFace } from './flow';
	import { recordJourneyPart, type JourneyGame, type JourneyRun } from './journey';
	import {
		FREE_PRACTICE_RULES,
		freePracticeWorld,
		freeWordsFor,
		recordFreePractice
	} from './free-practice';
	import { gameForLesson, gameOptions, selectedGame } from './game-choice';
	import { answerToBrowser, isPlayGuard, needsEntry, PLAY_GUARD, wayBackOf } from './history';
	import {
		fadedKeysFor,
		hesitationFor,
		isMotionReduced,
		rewardRhythmFor,
		toGameSettings
	} from './game-settings';
	import { SCENE_SCHEDULE } from './scenes';
	import { screenTitle } from './screen-title';
	import { gameTitle } from '$lib/games/labels';
	import { findGame } from '$lib/games/registry';
	import {
		forgetLastPlayerId,
		readLastPlayerId,
		returningPlayer,
		writeLastPlayerId
	} from './last-player';
	import { LATER_SCREENS, laterScreen } from './later-screens';
	import LessonIntro from './LessonIntro.svelte';
	import { RESULT_RULES } from './lesson-outcome';
	import { ghostGreetingFor, raceGhostFor } from './race';
	import LoadingNotice from './LoadingNotice.svelte';
	import { focusLessonId, followingLessonId, layoutMap, worldOfLesson } from './map';
	import { resultOfPlay, unrecordedResult, type ResultView } from './play-result';
	import { platformFromUserAgent } from './player';
	import { createPlayRequests } from './play-requests';
	import PlayerSelect from './PlayerSelect.svelte';
	import { PLAY_RULES } from './play-rules';
	import RewardNews from './RewardNews.svelte';
	import { HELP_QUEST_RULES, rewardCatalogueFor } from './rewards';
	import { createProfileSounds } from './sounds';
	import { isAmbienceScreen } from './ambience';
	import { notYetTold, openingArts, storyFor } from './story';
	import WorldFrieze from './WorldFrieze.svelte';
	import { worldThemeOf } from './world-theme';
	import TopBar from './TopBar.svelte';
	import WorldMap from './WorldMap.svelte';

	/**
	 * Screens with the bar of the player and the settings at the top: never during a game, nor on the
	 * steps of a result, all for what was just won (V-10): their way out leads to the map, which has
	 * it. The screen before a lesson has them on the row of its way out: it needs its whole height
	 * (audit V-05).
	 */
	const TOP_BAR_SCREENS: ReadonlySet<Screen['name']> = new Set([
		'map',
		'break',
		'help-done',
		'free-intro',
		'free-done',
		'journey',
		'journey-stop',
		'journey-notebook',
		'journey-pace'
	]);
	/** Moment left to the first screen to be drawn, before the others are fetched. */
	const LATER_DELAY_TOKEN = '--dd-duration-base';
	const NO_WORDS: readonly string[] = [];
	const NO_REWARDS: ReadonlySet<string> = new Set();

	interface HelpDoneView {
		readonly rewards: readonly RewardDefinition[];
		readonly dance: number;
		readonly saveFailed: boolean;
	}

	let screen = $state.raw<Screen>(INITIAL_SCREEN);
	/** Pictures of the story already told during this visit (ADR-051). */
	let toldThisVisit: ReadonlySet<string> = new Set();
	let store: ProfileStore = createMemoryProfileStore();
	let writes = createWriteQueue(store);
	/** What the other pages of the app say of the profiles (the adult space in another tab). */
	let notices: ProfileNotices | null = null;
	/** Changes on their way to the device, and how many were ever started. */
	let pendingWrites = 0;
	let startedWrites = 0;
	let profiles = $state.raw<readonly Profile[]>([]);
	/** The player who played last on this device: offered first when the game asks who plays. */
	let lastPlayerId = $state<string | null>(null);
	let profile = $state.raw<Profile | null>(null);
	let assets = $state.raw<KeyboardAssets | null>(null);
	// The keys next to each key of the layout of the child: where a lesson of repairs takes its mistakes.
	const neighbors = $derived(assets ? keyNeighbors(assets.layout, assets.geometry) : undefined);
	let exercise = $state.raw<Exercise | null>(null);
	/** The ghost of the game being played, when the child chose to race it; never kept for a replay. */
	let raceGhost = $state.raw<GhostRun | null>(null);
	let raceGreeting = $state(0);
	let result = $state.raw<ResultView | null>(null);
	/** The play on screen is typed to its end, and already kept: what it typed, else `null`. */
	let keptPlay: GameOutcome | null = null;
	/**
	 * What the child had done when the game started. The play is kept while its last reward still
	 * shows: nothing of the game may change for it (its decor, its scenes, its faded keys).
	 */
	let doneBefore = $state.raw<Pick<Profile, 'progress' | 'gamePlays'> | null>(null);
	const gameProfile = $derived(profile && doneBefore ? { ...profile, ...doneBefore } : profile);
	/** The step of the result on screen (E-04), kept while the settings are open over it. */
	let resultStep = $state(0);
	/** The game on screen is an aided play of its lesson (P-11): decided when it starts. */
	let gameSupport = $state<SupportLevel>('none');
	/** What a play won of the story and a replay put off: told on the way to the next lesson. */
	let storyPutOff: { readonly lessonId: string; readonly moments: readonly StoryMoment[] } | null =
		null;
	let playClock = createPlayClock();
	let memoryOnly = $state(false);
	/** Records the app cannot open: listed on the player screen, deleted only on request. */
	let unreadable = $state.raw<readonly UnreadableProfile[]>([]);
	let forgetFailed = $state(false);
	let loadFailed = $state(false);
	let saveState = $state<'idle' | 'saved' | 'error'>('idle');
	/** Followed while the page is open: a child may turn it on during the visit (audit N-08). */
	const systemPrefersReduced = $derived(prefersReducedMotion.current);
	let ActiveGame = $state.raw<Component<GameProps> | null>(null);
	let activeGameId = $state('');
	let gameLoadFailed = $state(false);
	/** The files of a game asked for are on their way: the buttons that start one are busy. */
	let gameLoading = $state(false);
	const playRequests = createPlayRequests((waiting) => (gameLoading = waiting));
	/** The help quest being played. */
	let helpRun = $state.raw<HelpQuest | null>(null);
	let helpDone = $state.raw<HelpDoneView | null>(null);
	/** The end of a free practice: the same as the thanks of a help quest. */
	let freeDone = $state.raw<HelpDoneView | null>(null);
	/** The part of a stop being played, and what the last one brought. */
	let journeyRun = $state.raw<JourneyGame | null>(null);
	let journeyNews = $state.raw<{
		readonly stopId: string;
		readonly rewards: readonly RewardDefinition[];
		readonly saveFailed: boolean;
	} | null>(null);
	/** "Later" to the name of the companion: not asked again during this visit. */
	let nameLater = $state(false);
	let companionSaveFailed = $state(false);
	let hideoutSaveFailed = $state(false);

	const sounds = createProfileSounds(() => profile?.settings ?? null);
	/** The soft background sound, when the profile asks for it (ADR-057). */
	const ambience = createAmbiencePlayer();
	/** The game on screen is paused by the child. */
	let gamePaused = $state(false);
	let pageVisible = $state(true);
	/** A recorded instruction is being said: the background sound goes down under it. */
	let voiceSpeaking = $state(false);
	const progression = $derived(profile ? progressionFor(profile.settings.layoutId) : undefined);
	const catalogue = $derived(progression ? rewardCatalogueFor(progression) : undefined);
	const story = $derived(progression ? storyFor(progression) : undefined);
	/** What the child owns: what the profile kept, and what the progress earns (ADR-027). */
	const owned = $derived(
		profile && progression && catalogue
			? ownedRewards(catalogue, progression, profile.progress, profile.earnedRewardIds)
			: NO_REWARDS
	);
	/** Where each object may go: in the hideout, on the companion or in « Mes objets ». */
	const belongings = $derived(
		catalogue ? belongingRules(HIDEOUT_RULES, catalogue, owned) : undefined
	);
	/** Where each object is; one set down in the hideout and worn too stays in the hideout. */
	const objectSpots = $derived(profile && belongings ? readBelongings(profile, belongings) : null);
	const setDownIds = $derived(
		new Set(objectSpots?.hideout.objects.map(({ objectId }) => objectId) ?? [])
	);
	const look = $derived(
		catalogue && objectSpots ? resolveCompanion(catalogue, owned, objectSpots.companion) : null
	);
	const wornIds = $derived(look?.items.map((item) => item.id) ?? []);
	const appearance = $derived(appearanceOf(look));
	// Every companion of the route, on every screen and in every game, wears the same things.
	provideCompanionAppearance(() => appearance);
	const helpQuest = $derived(
		profile && progression
			? helpQuestFor(progression, profile.progress, HELP_QUEST_RULES, profile.helpQuest)
			: null
	);
	/** The words of the adult that this keyboard types; none: no free practice on the map. */
	const freeWords = $derived(
		profile && assets ? freeWordsFor(profile, assets.charIndex) : NO_WORDS
	);
	const freeWorld = $derived(
		profile && progression ? freePracticeWorld(progression, profile) : undefined
	);

	/** The last lesson on the way: the journey keeps its keys, its helps and its rhythm. */
	const journeyLessonId = $derived(progression ? (lastLessonId(progression) ?? '') : '');
	const journeyOpen = $derived(
		profile !== null &&
			progression !== undefined &&
			isJourneyOpen(progression, profile.progress, profile.setAsideLessonIds, profile.journey)
	);
	/** What a stop of the journey asks this child: the keys it knows and types, and its own pace. */
	const journeyChild = $derived.by(() => {
		if (!profile || !progression || !assets) return null;
		const typed = assets.charIndex;
		return {
			progress: profile.progress,
			chars: new Set(
				learnedChars(progression, journeyLessonId).filter(
					(char) => findUnproducible(typed, char).length === 0
				)
			),
			ageBand: profile.settings.ageBand,
			paces: [
				...sessionPaces(profile.sessions),
				...profile.journey.copies.map((copy) => copy.correctCharsPerMinute)
			]
		};
	});

	const noteOpen = $derived.by(() => {
		const current = profile;
		return (
			current !== null &&
			progression !== undefined &&
			isNoteOpen(progression, (lessonId) => isOpenFor(current, lessonId))
		);
	});
	/** Times the note was opened during this visit: another beginning each time. Nothing else is kept. */
	let notesOpened = $state(0);
	/** The first beginning offered: it moves on with the plays, without anything more in the profile. */
	const noteRank = $derived(
		notesOpened +
			Object.values(profile?.progress.lessons ?? {}).reduce(
				(sum, { attempts }) => sum + attempts,
				0
			)
	);

	const showsBar = $derived(profile !== null && TOP_BAR_SCREENS.has(screen.name));

	/** The world of the screen, seen on every screen of its lessons and not on the map alone (V-03). */
	const worldTheme = $derived(
		progression ? worldThemeOf(screen, progression, helpRun?.lessonId) : undefined
	);

	/** Each screen has its own title, for a screen reader and among the tabs (audit N-09). */
	const pageTitle = $derived(
		screenTitle(screen, {
			lesson: (id) => (progression ? findLesson(progression, id)?.title : undefined),
			world: (id) => progression?.worlds.find((world) => world.id === id)?.title,
			game: activeGameId === '' ? undefined : gameTitle(activeGameId)
		})
	);

	let banksRequest: { progression: ProgressionDefinition; ready: Promise<LoadedBanks> } | null =
		null;

	/** Starts loading the banks of the progression once; they are awaited only when a game starts. */
	function requestBanks(source: ProgressionDefinition): Promise<LoadedBanks> {
		if (banksRequest?.progression !== source) {
			banksRequest = { progression: source, ready: loadBanks(source) };
		}
		return banksRequest.ready;
	}

	$effect(() => {
		if (progression) void requestBanks(progression);
	});

	function go(event: FlowEvent) {
		const next = transition(screen, event);
		if (next === screen) return;
		// A game still on its way was asked for on the screen the child leaves.
		playRequests.giveUp();
		screen = next;
		// Each screen opens at its top, whatever the one before was scrolled to; the map and the
		// lesson screen then bring the lesson to play and its games into view themselves.
		window.scrollTo(0, 0);
		syncHistory();
	}

	// The screen reached is fetched if it is not there yet; the others, while the child chooses.
	$effect(() => void laterScreen(screen)?.load());
	/** A game can be asked for: only there, a region says the wait; a game has its own, alone. */
	const startsGames = $derived(
		screen.name === 'map' ||
			screen.name === 'intro' ||
			screen.name === 'result' ||
			screen.name === 'free-intro' ||
			screen.name === 'journey-stop' ||
			screen.name === 'journey-notebook'
	);
	const choosing = $derived(screen.name === 'map' || screen.name === 'players');
	$effect(() => {
		if (!choosing) return;
		// Once the screen is drawn: what the child sees comes first.
		const timer = setTimeout(
			() => void loadInTurn(new Set(Object.values(LATER_SCREENS))),
			readDurationToken(LATER_DELAY_TOKEN)
		);
		return () => clearTimeout(timer);
	});

	/** The history of the browser is on the entry added for a screen with a way out (`history.ts`). */
	let guarded = false;
	/** How to pause the game on screen, handed over by its shell. */
	let pauseGame: (() => void) | null = null;

	providePauseRequests((pause) => {
		pauseGame = pause;
		return () => {
			if (pauseGame === pause) pauseGame = null;
		};
	});

	function syncHistory() {
		if (!needsEntry(screen, guarded)) return;
		guarded = true;
		pushState('', PLAY_GUARD);
	}

	// The Back and Forward buttons of the browser: the address stays the same, only the entry changes.
	$effect(() => {
		const onGuard = isPlayGuard(page.state);
		untrack(() => {
			const answer = answerToBrowser(screen, guarded, onGuard);
			guarded = onGuard;
			if (answer === 'leave') {
				leave();
			} else if (answer === 'exit') {
				history.back();
			} else if (answer === 'undo') {
				guarded = false;
				history.back();
			}
		});
	});

	// Back by more than one entry would leave the route (a browser skips an entry added without a
	// gesture of the child, and its history menu reaches any page): the way out of the screen is
	// taken instead, so that a game is never lost. Leaving the site itself is never held back.
	beforeNavigate((navigation) => {
		if (navigation.type !== 'popstate' || navigation.willUnload || navigation.delta >= 0) return;
		if (navigation.to?.route.id === navigation.from?.route.id) return;
		if (wayBackOf(screen) === null) return;
		navigation.cancel();
		leave();
	});

	/**
	 * Back does what the way out at the top of the screen does. In a game it opens the pause: the
	 * game is not lost, and the child chooses to go on or to quit.
	 */
	function leave() {
		switch (wayBackOf(screen)) {
			case 'cancel-new-player':
				go({ type: 'cancel-new-player' });
				break;
			case 'change-player':
				changePlayer();
				break;
			case 'close-settings':
				void closeSettings();
				break;
			case 'close-companion':
				go({ type: 'close-companion' });
				break;
			case 'close-hideout':
				go({ type: 'close-hideout' });
				break;
			case 'back-to-map':
				leaveStoryUntold();
				go({ type: 'back-to-map' });
				break;
			case 'back-to-journey':
				go({ type: 'back-to-journey' });
				break;
			case 'back-to-stop':
				go({ type: 'back-to-stop' });
				break;
			case 'back-to-notebook':
				go({ type: 'back-to-notebook' });
				break;
			case 'pause-game':
				pauseGame?.();
				break;
			case null:
				break;
		}
		// A screen that stays (a game, now paused) takes its entry of the history again.
		syncHistory();
	}

	/** A story left before its end is told again on the way to the next lesson. */
	function leaveStoryUntold() {
		if (screen.name !== 'story') return;
		const left = new Set(screen.moments.map((moment) => moment.art));
		toldThisVisit = new Set([...toldThisVisit].filter((art) => !left.has(art)));
	}

	function now(): number {
		return performance.now();
	}

	function useStore(next: ProfileStore) {
		store = next;
		writes = createWriteQueue(next);
	}

	onMount(async () => {
		notices = createProfileNotices();
		notices.listen(() => void readAgain());
		const device = withNotices(createIndexedDbProfileStore(), notices);
		useStore(device);
		// Refused, or silent for too long: the game is played without it, and says so.
		const opened = await openProfileStore(device, PLAY_RULES.storageTimeoutMs);
		({ profiles, unreadable, memoryOnly } = opened);
		if (memoryOnly) useStore(opened.store);
		if (!(await resumeLastPlayer())) go({ type: 'profiles-loaded' });
	});

	onMount(() => () => sounds.dispose());
	onMount(() => () => notices?.close());
	onMount(() => {
		pageVisible = document.visibilityState === 'visible';
		return () => ambience.dispose();
	});

	$effect(() => {
		ambience.update({
			ambience: profile?.settings.ambience ?? 'none',
			audible: pageVisible && isAmbienceScreen(screen, gamePaused),
			voiceSpeaking
		});
	});

	const SILENT_VOICE = createVoicePlayer({ manifest: null, baseUrl: '', isEnabled: () => false });
	/** The recorded voice of the language of the lessons; silent until its files are found, or without them. */
	let voice = $state.raw<VoicePlayer>(SILENT_VOICE);

	$effect(() => {
		if (!progression) return;
		const baseUrl = `${resolve('/')}voice/${voiceLocale(progression)}/`;
		let cancelled = false;
		let created: VoicePlayer | undefined;
		void loadVoiceManifest(fetch, baseUrl)
			.catch(() => null)
			.then((manifest) => {
				if (cancelled) return;
				created = createVoicePlayer({
					manifest,
					baseUrl,
					isEnabled: () => profile?.settings.voiceEnabled ?? false
				});
				voice = withSpeakingSignal(created, (speaking) => (voiceSpeaking = speaking));
			});
		return () => {
			cancelled = true;
			created?.dispose();
			voice = SILENT_VOICE;
			voiceSpeaking = false;
		};
	});

	async function resumeLastPlayer(): Promise<boolean> {
		const { last, resume, gone } = returningPlayer(profiles, readLastPlayerId());
		if (gone) forgetLastPlayerId();
		lastPlayerId = last?.id ?? null;
		return last !== null && resume ? enter(last) : false;
	}

	$effect(() => {
		applySettings(profile?.settings ?? defaultSettings('pc'), document.documentElement);
	});

	function showProfile(next: Profile) {
		profile = next;
		profiles = profiles.map((item) => (item.id === next.id ? next : item));
	}

	/**
	 * Shows the change at once, so that the game goes on even if the device refuses to store it,
	 * then stores it from the profile as the device holds it now, never from the copy kept here:
	 * what another page stored meanwhile (the adult space in another tab) is not written over. A
	 * change the device refuses is made again before the next one (`createWriteQueue`).
	 */
	async function commit(change: (current: Profile) => Profile): Promise<boolean> {
		if (!profile) return false;
		const { id } = profile;
		try {
			showProfile(change(profile));
		} catch {
			return false;
		}
		pendingWrites += 1;
		startedWrites += 1;
		const outcome = await writes.write(id, (current) => change(withEarnedSoFar(current)));
		pendingWrites -= 1;
		if (outcome.kind !== 'stored') return false;
		// The last change on its way gives the profile as the device holds it, the others included.
		if (pendingWrites === 0) void showStored(outcome.profile);
		return true;
	}

	/**
	 * The profile as the device holds it takes the place of the one on screen, with its keyboard
	 * when another page changed it. The screen is drawn again only when the two differ.
	 */
	async function showStored(stored: Profile) {
		const shown = profile;
		if (!shown || shown.id !== stored.id) return;
		const next = withEarnedSoFar(stored);
		if (isSameData(next, shown)) return;
		const { layoutId, fingeringProfileId } = next.settings;
		if (
			layoutId !== shown.settings.layoutId ||
			fingeringProfileId !== shown.settings.fingeringProfileId
		) {
			try {
				const loaded = await loadKeyboardAssets(next.settings);
				// A change made meanwhile will bring its own stored profile.
				if (profile !== shown) return;
				assets = loaded;
			} catch {
				return;
			}
		}
		showProfile(next);
	}

	/** Another page of the app changed the profiles: they are read again, the one on screen too. */
	async function readAgain() {
		const writesBefore = startedWrites;
		const asked = store;
		let fresh: readonly Profile[];
		let freshUnreadable: readonly UnreadableProfile[];
		try {
			// What the device has not taken yet stays on screen.
			fresh = (await store.list()).map(writes.withWaiting);
			freshUnreadable = await store.listUnreadable();
		} catch {
			return;
		}
		// The game went on in memory meanwhile: this late answer is not about what it holds.
		if (store !== asked) return;
		unreadable = freshUnreadable;
		// A change of this page stored meanwhile gave, or will give, a more recent profile.
		const outdated = pendingWrites > 0 || startedWrites !== writesBefore;
		const shown = profile;
		profiles = fresh.map((item) => (outdated && item.id === shown?.id ? shown : item));
		if (!shown || outdated) return;
		const stored = fresh.find((item) => item.id === shown.id);
		if (!stored) {
			leaveRemovedPlayer();
			return;
		}
		await showStored(stored);
	}

	/** The player on screen was deleted from the adult space: back to the players, whatever the screen. */
	function leaveRemovedPlayer() {
		if (isGame(screen)) playClock = stopPlaying(playClock, now());
		nameLater = false;
		helpRun = null;
		profile = null;
		assets = null;
		saveState = 'idle';
		go({ type: 'player-removed' });
	}

	async function enter(chosen: Profile): Promise<boolean> {
		loadFailed = false;
		toldThisVisit = new Set();
		try {
			assets = await loadKeyboardAssets(chosen.settings);
		} catch {
			loadFailed = true;
			return false;
		}
		profile = withEarnedSoFar(chosen);
		writeLastPlayerId(chosen.id);
		lastPlayerId = chosen.id;
		go({ type: 'player-chosen', calibrated: chosen.calibrated });
		return true;
	}

	/**
	 * What the progress already earns goes into the profile without being announced. It is kept
	 * in memory and stored with the next change: opening a profile never rewrites its record.
	 */
	function withEarnedSoFar(chosen: Profile): Profile {
		const source = progressionFor(chosen.settings.layoutId);
		if (!source) return chosen;
		return earnRewards(chosen, rewardCatalogueFor(source), source).profile;
	}

	async function createPlayer(name: string, ageBand: AgeBand | null): Promise<boolean> {
		const blank = createProfile({
			id: crypto.randomUUID(),
			name,
			now: Date.now(),
			platform: platformFromUserAgent(navigator.userAgent)
		});
		const created = ageBand === null ? blank : updateSettings(blank, { ageBand });
		try {
			await store.save(created);
		} catch {
			return false;
		}
		profiles = [...profiles, created];
		return enter(created);
	}

	/** Deletes, after the confirmation of the person, a record the app cannot open. */
	async function forgetUnreadable(id: string) {
		forgetFailed = false;
		try {
			await store.removeUnreadable(id);
			unreadable = await store.listUnreadable();
		} catch {
			forgetFailed = true;
		}
	}

	function changePlayer() {
		nameLater = false;
		helpRun = null;
		profile = null;
		assets = null;
		saveState = 'idle';
		go({ type: 'change-player' });
	}

	async function changeSettings(patch: Partial<Settings>) {
		if (!profile) return;
		const next = updateSettings(profile, patch);
		if (patch.layoutId !== undefined || patch.fingeringProfileId !== undefined) {
			try {
				assets = await loadKeyboardAssets(next.settings);
			} catch {
				loadFailed = true;
				return;
			}
		}
		saveState = (await commit((current) => updateSettings(current, patch))) ? 'saved' : 'error';
	}

	async function chooseKeyboardLayout(layoutId: LayoutId) {
		await changeSettings({ layoutId });
	}

	async function finishKeyboardCheck() {
		if (profile) await commit(markCalibrated);
		const first = firstLessonToPlay();
		if (first === null) go({ type: 'keyboard-checked' });
		else tellOnTheWay(openingOf(first), first);
	}

	/** For a child who has played no lesson yet, the one the map would propose; `null` otherwise. */
	function firstLessonToPlay(): string | null {
		if (!profile || !progression || Object.keys(profile.progress.lessons).length > 0) return null;
		return focusLessonId(
			progression,
			profile.progress,
			profile.openedWorldIds,
			profile.keptOpenLessonIds,
			profile.setAsideLessonIds
		);
	}

	/**
	 * Where the screen was scrolled when the settings opened. The settings start at their top and,
	 * once closed, give the screen back its own position: neither scroll leaks into the other.
	 */
	let scrollBeforeSettings = 0;

	async function openSettings() {
		saveState = 'idle';
		const fromGame = isGame(screen);
		scrollBeforeSettings = fromGame ? 0 : window.scrollY;
		if (fromGame) playClock = stopPlaying(playClock, now());
		go({ type: 'open-settings' });
		await tick();
		window.scrollTo(0, 0);
	}

	async function closeSettings() {
		go({ type: 'close-settings' });
		// The paused game is given back as it was: its play time goes on.
		if (isGame(screen)) {
			playClock = startPlaying(playClock, now());
		}
		await tick();
		window.scrollTo(0, scrollBeforeSettings);
	}

	function isGame(current: Screen): boolean {
		return (
			current.name === 'game' ||
			current.name === 'help-game' ||
			current.name === 'free-game' ||
			current.name === 'journey-game'
		);
	}

	function openCompanion() {
		companionSaveFailed = false;
		go({ type: 'open-companion' });
	}

	/** Every choice about the companion is kept at once. */
	async function saveCompanion(choice: CompanionChoice) {
		if (!profile) return;
		try {
			withCompanion(profile, choice);
		} catch {
			return;
		}
		companionSaveFailed = !(await commit((current) => withCompanion(current, choice)));
	}

	function openHideout() {
		hideoutSaveFailed = false;
		go({ type: 'open-hideout' });
	}

	/**
	 * An object set down, worn or put away, kept at once; it is in one spot only, so wearing it
	 * takes it out of the hideout and setting it down takes it off the companion. `false`: it could
	 * not be kept on this device.
	 */
	async function moveBelonging(move: HideoutChange): Promise<boolean> {
		const rules = belongings;
		if (!profile || !rules) return true;
		try {
			moveObject(profile, move, rules);
		} catch {
			return true;
		}
		return commit((current) => moveObject(current, move, rules));
	}

	async function moveInHideout(move: HideoutChange) {
		hideoutSaveFailed = !(await moveBelonging(move));
	}

	async function wearOrTakeOff(item: RewardDefinition, worn: boolean) {
		const move: HideoutChange = worn
			? { kind: 'wear', objectId: item.id }
			: { kind: 'put-away', objectId: item.id };
		companionSaveFailed = !(await moveBelonging(move));
	}

	function wear(item: RewardDefinition) {
		void wearOrTakeOff(item, true);
	}

	function nameCompanion(name: string) {
		if (profile) void saveCompanion({ ...profile.companion, name });
	}

	function isOpenFor(current: Profile, lessonId: string): boolean {
		return (
			progression !== undefined &&
			isLessonUnlocked(
				progression,
				current.progress,
				lessonId,
				current.openedWorldIds,
				current.keptOpenLessonIds
			)
		);
	}

	/** Where "next lesson" leads this child after a lesson; `null` after the last one. */
	function followingFor(current: Profile, lessonId: string): string | null {
		if (!progression) return null;
		return followingLessonId(
			progression,
			current.progress,
			lessonId,
			current.openedWorldIds,
			current.keptOpenLessonIds,
			current.setAsideLessonIds
		);
	}

	function openLesson(lessonId: string) {
		if (!profile || !progression) return;
		gameLoadFailed = false;
		if (!isOpenFor(profile, lessonId)) return;
		tellOnTheWay(openingOf(lessonId), lessonId);
	}

	/** Each moment is told once per visit: back to the map and in again, the child is not told twice. */
	function tellOnTheWay(moments: readonly StoryMoment[], lessonId: string) {
		const fresh = notYetTold(moments, toldThisVisit);
		toldThisVisit = new Set([...toldThisVisit, ...fresh.map((moment) => moment.art)]);
		go({ type: 'tell', moments: fresh, then: { name: 'intro', lessonId } });
	}

	/** The opening of the world of the lesson, while the child has played none of its lessons. */
	function openingOf(lessonId: string): readonly StoryMoment[] {
		if (!profile || !progression || !story) return [];
		return storyBeforeLesson(story, progression, profile.progress, lessonId);
	}

	/** A break starts the play time again. */
	function takeBreak() {
		playClock = createPlayClock();
		go({ type: 'take-break' });
	}

	function continueStory() {
		if (screen.name !== 'story') return;
		go({ type: 'story-next' });
	}

	function worldTitle(worldId: string): string {
		return progression?.worlds.find((world) => world.id === worldId)?.title ?? '';
	}

	/** The choice is kept in the profile, so that the child finds the same game at the next visit. */
	function chooseGame(worldId: string, lessonId: string, gameId: string) {
		gameLoadFailed = false;
		if (profile) void commit((current) => withGames(current, worldId, lessonId, gameId));
	}

	/** A picture of a game was chosen on the lesson screen: it is kept, and the lesson starts with it. */
	function playLesson(worldId: string, lessonId: string, gameId: string, race: boolean) {
		if (playRequests.isWaiting()) return;
		chooseGame(worldId, lessonId, gameId);
		void beginGame(lessonId, { type: 'start' }, gameId, race);
	}

	/** The game is kept for the world and for the lesson, so that a return finds it. */
	function withGames(current: Profile, worldId: string, lessonId: string, gameId: string): Profile {
		return withLastGame(withLastGame(current, worldId, gameId), lessonId, gameId);
	}

	function gameFor(world: WorldDefinition, lessonId: string, current: Profile) {
		return gameForLesson(world, lessonId, current.lastGameByWorld);
	}

	/**
	 * The hand of the free practice: that of the lesson the map proposes, with no key new to it.
	 */
	function freeGuideFor(current: Profile): GameGuide {
		if (!progression) return { mode: 'none', freshChars: [], hesitationMs: 0 };
		const focus = focusLessonId(
			progression,
			current.progress,
			current.openedWorldIds,
			current.keptOpenLessonIds,
			current.setAsideLessonIds
		);
		return { ...guideFor(current, focus ?? ''), freshChars: [] };
	}

	/** The keys whose letter fades in a game of this lesson, for this child (ADR-057). */
	function fadedFor(current: Profile, lessonId: string): readonly KeyCode[] {
		if (!progression || !assets) return [];
		return fadedKeysFor(
			current.settings,
			progression,
			current.progress,
			lessonId,
			assets.charIndex
		);
	}

	/** The keys that fade in the free practice: those of the lesson the map proposes. */
	function freeFadedFor(current: Profile): readonly KeyCode[] {
		if (!progression) return [];
		const focus = focusLessonId(
			progression,
			current.progress,
			current.openedWorldIds,
			current.keptOpenLessonIds,
			current.setAsideLessonIds
		);
		return focus === null ? [] : fadedFor(current, focus);
	}

	/**
	 * What the hand on the keyboard shows in this lesson, for this child; every key in an aided play.
	 * The wait before it helps a child who hesitates follows the time this child takes (P-07).
	 */
	function guideFor(current: Profile, lessonId: string, support: SupportLevel = 'none'): GameGuide {
		if (!progression) return { mode: 'none', freshChars: [], hesitationMs: 0 };
		const number = lessonIds(progression).indexOf(lessonId) + 1;
		return {
			mode: guideMode(progression.rules, number, current.settings.handGuide, support),
			freshChars: freshChars(progression, lessonId),
			hesitationMs: hesitationFor(progression, current.progress, assets?.charIndex)
		};
	}

	/**
	 * Loads the game and the banks, while the child is told to wait. `given-up`: the child went to
	 * another screen meanwhile, or a game is already on its way; nothing must happen then.
	 */
	async function loadGame(
		definition: GameDefinition,
		source: ProgressionDefinition
	): Promise<LoadedBanks | 'failed' | 'given-up'> {
		const request = playRequests.ask();
		if (request === null) return 'given-up';
		try {
			const [module, loaded] = await Promise.all([
				definition.load(),
				settleWithin(requestBanks(source), PLAY_RULES.bankLoadTimeoutMs, {})
			]);
			if (!request.isWanted()) return 'given-up';
			ActiveGame = module.default;
			activeGameId = definition.id;
			gameLoadFailed = false;
			return loaded;
		} catch {
			if (!request.isWanted()) return 'given-up';
			gameLoadFailed = true;
			return 'failed';
		} finally {
			request.close();
		}
	}

	/**
	 * `gameId`: the picture the child took; without it (a replay) the game proposed for the lesson.
	 * `putOff`: what the play before won of the story, kept for after this one.
	 */
	async function beginGame(
		lessonId: string,
		event: FlowEvent,
		gameId?: string,
		race = false,
		putOff: readonly StoryMoment[] = []
	) {
		if (!profile || !progression || playRequests.isWaiting()) return;
		const world = worldOfLesson(progression, lessonId);
		const definition = world
			? ((gameId === undefined ? undefined : findGame(gameId)) ?? gameFor(world, lessonId, profile))
			: undefined;
		if (!world || !definition) return;
		if (
			profile.lastGameByWorld[world.id] !== definition.id ||
			profile.lastGameByWorld[lessonId] !== definition.id
		) {
			const worldId = world.id;
			const gameChosen = definition.id;
			void commit((current) => withGames(current, worldId, lessonId, gameChosen));
		}
		const banks = await loadGame(definition, progression);
		if (banks === 'given-up') return;
		if (banks === 'failed') {
			if (event.type === 'replay') go({ type: 'back-to-map' });
			return;
		}
		// After plays under the threshold, this one is aided: every key shown, the simplest words,
		// never longer than the lesson (audit P-11). Read from the plays kept, nothing is stored.
		const support = supportLevel(profile.sessions, lessonId, RESULT_RULES.support);
		const startsAt = Date.now();
		try {
			const context: ExerciseContext = {
				...banks,
				progress: profile.progress,
				themeId: world.themeId,
				...wordLimits(PLAY_RULES, progression, lessonId, profile.settings.ageBand),
				ageBand: profile.settings.ageBand,
				neighbors,
				// The exercise grows with the pace of the latest plays; nothing on screen says so.
				paces: sessionPaces(profile.sessions),
				// The keys hardly typed so far come back once a day; nothing on screen says so either.
				firstOfDay: isFirstOfDay(profile.sessions, startsAt, utcOffsetAt(startsAt))
			};
			const drawnFrom = support === 'aided' ? aidedContext(context, RESULT_RULES.support) : context;
			const copied = generateExercise(progression, lessonId, Math.random, drawnFrom);
			const made = definition.asksQuestions
				? withAnswerChoices(
						progression,
						copied,
						Math.random,
						drawnFrom,
						playsOf(profile, definition.id)
					)
				: copied;
			// A race is run on the pace alone: no word hides in it.
			exercise =
				profile.settings.hiddenWords && !race
					? withHiddenWords(progression, made, Math.random, drawnFrom)
					: made;
		} catch {
			// No exercise could be made: the child is told, as when the game itself does not load.
			gameLoadFailed = true;
			if (event.type === 'replay') go({ type: 'back-to-map' });
			return;
		}
		raceGhost = race
			? raceGhostFor(profile, progression.rules, lessonId, PLAY_RULES.ghostPaceFactor)
			: null;
		raceGreeting = ghostGreetingFor(profile, lessonId);
		gameSupport = support;
		storyPutOff = putOff.length > 0 ? { lessonId, moments: putOff } : null;
		openGame(profile);
		go(event);
	}

	/** Plays of a game the child has finished. */
	function playsOf({ gamePlays }: Pick<Profile, 'gamePlays'>, gameId: string): number {
		return Object.hasOwn(gamePlays, gameId) ? (gamePlays[gameId] ?? 0) : 0;
	}

	/** What every game starts with, whatever it is played for. */
	function openGame({ progress, gamePlays }: Profile) {
		doneBefore = { progress, gamePlays };
		keptPlay = null;
		gamePaused = false;
		playClock = startPlaying(playClock, now());
	}

	/** The game leaves the screen: its time is counted, and what it typed if it went to its end. */
	function stopGameClock() {
		const typedMs = keptPlay?.metrics.elapsedMs ?? 0;
		playClock =
			keptPlay !== null && screen.name === 'game'
				? finishPlaying(playClock, now(), typedMs)
				: withTyping(stopPlaying(playClock, now()), typedMs);
		keptPlay = null;
	}

	/** Left during the last reward, the play is kept already: only its result is not shown. */
	function quitGame() {
		stopGameClock();
		storyPutOff = null;
		go({ type: 'quit' });
	}

	/**
	 * The same lesson again, from its result. What the play won of the story waits for the next
	 * lesson, as when the child goes on at once (ADR-051): one more play to tame keys is often
	 * proposed first, and the story must not be lost to it.
	 */
	function replayLesson(lessonId: string) {
		const putOff = result?.lessonId === lessonId ? result.story : [];
		void beginGame(lessonId, { type: 'replay' }, undefined, false, putOff);
	}

	/** The last group is typed: the play is kept at once, before its last reward (N-04). */
	async function keepLesson(lessonId: string, outcome: GameOutcome) {
		if (!profile || !progression) return;
		keptPlay = outcome;
		const putOff = storyPutOff?.lessonId === lessonId ? storyPutOff.moments : [];
		storyPutOff = null;
		resultStep = 0;
		let record: (current: Profile) => Profile;
		try {
			const played = resultOfPlay(profile, {
				progression,
				catalogue,
				story,
				lessonId,
				gameId: activeGameId,
				outcome,
				finishedAt: Date.now(),
				putOff,
				nameLater
			});
			result = played.view;
			record = played.record;
		} catch {
			// The child is never left on a finished game: the result is shown, said not to be kept.
			result = unrecordedResult(progression, lessonId, outcome);
			return;
		}
		if (!(await commit(record)) && result) result = { ...result, saveFailed: true };
	}

	/** The last reward is over: the result of the play kept meanwhile opens. */
	function showLessonResult(lessonId: string) {
		if (!profile || !progression || !result) return;
		stopGameClock();
		result = {
			...result,
			suggestBreak: shouldSuggestBreak(
				playClock,
				now(),
				PLAY_RULES.sessionLengths[profile.settings.sessionLength],
				isEarlyLesson(PLAY_RULES, progression, lessonId)
			)
		};
		go({ type: 'completed' });
		// Asked once, after a first lesson: never on the first screen, and nothing waits for the answer.
		if (!memoryOnly) void requestStorageProtectionOnce();
	}

	/** "Yes!" to the companion: a short game on the key it lost, in the game of the lesson of that key. */
	async function startHelp() {
		if (!profile || !progression || !helpQuest) return;
		const quest = helpQuest;
		const world = worldOfLesson(progression, quest.lessonId);
		const definition = world ? gameFor(world, quest.lessonId, profile) : undefined;
		if (!world || !definition) return;
		const banks = await loadGame(definition, progression);
		if (banks === 'given-up' || banks === 'failed') return;
		try {
			exercise = generateHelpExercise(progression, quest, HELP_QUEST_RULES, Math.random, {
				...banks,
				progress: profile.progress,
				themeId: world.themeId,
				...wordLimits(PLAY_RULES, progression, quest.lessonId, profile.settings.ageBand),
				ageBand: profile.settings.ageBand
			});
		} catch {
			return;
		}
		helpRun = quest;
		raceGhost = null;
		openGame(profile);
		go({ type: 'start-help' });
	}

	/** Whatever the result, the companion thanks the child: no stars, no lesson, no ghost. */
	async function keepHelp(outcome: GameOutcome) {
		if (!profile || !progression || !helpRun) return;
		const quest = helpRun;
		keptPlay = outcome;
		const source = progression;
		const rewards = catalogue;
		const gameId = activeGameId;
		const helped = (current: Profile) =>
			recordHelpOutcome(current, source, rewards, quest, outcome.metrics);
		// Not a play of a lesson (no stars, one key): its day is counted, the journal does not keep it.
		const finishedAt = Date.now();
		const day = localDay(finishedAt, utcOffsetAt(finishedAt));
		const { announced } = helped(profile);
		helpDone = {
			rewards: announced,
			dance: lessonIds(progression).indexOf(quest.lessonId),
			saveFailed: false
		};
		const stored = await commit((current) =>
			withPracticeDay(withGamePlayed(helped(current).profile, gameId), day)
		);
		if (!stored && helpDone) helpDone = { ...helpDone, saveFailed: true };
	}

	/** The words of the adult, in the game the child took: no lesson, no stars, no ghost. */
	async function startFree(gameId: string) {
		if (!profile || !progression || freeWords.length === 0) return;
		const definition = findGame(gameId);
		if (!definition) return;
		const words = freeWords;
		const loaded = await loadGame(definition, progression);
		if (loaded === 'given-up' || loaded === 'failed') return;
		exercise = generateFreeExercise(words, FREE_PRACTICE_RULES, Math.random);
		raceGhost = null;
		openGame(profile);
		go({ type: 'start' });
	}

	/** Whatever the result, the child is told well done: the keys and the day count, nothing else. */
	async function keepFree(outcome: GameOutcome) {
		if (!profile || !progression) return;
		keptPlay = outcome;
		const finishedAt = Date.now();
		const source = progression;
		const rewards = catalogue;
		const play = {
			metrics: outcome.metrics,
			gameId: activeGameId,
			finishedAt,
			utcOffsetMinutes: utcOffsetAt(finishedAt)
		};
		const practised = (current: Profile) => recordFreePractice(current, source, rewards, play);
		freeDone = {
			rewards: practised(profile).announced,
			dance: freeWorld ? progression.worlds.indexOf(freeWorld) : 0,
			saveFailed: false
		};
		const stored = await commit((current) => practised(current).profile);
		if (!stored && freeDone) freeDone = { ...freeDone, saveFailed: true };
	}

	function openJourney() {
		journeyNews = null;
		go({ type: 'open-journey' });
	}

	function openStop(stop: StopFace) {
		gameLoadFailed = false;
		journeyNews = null;
		go({ type: 'open-stop', stop });
	}

	function openNotebook() {
		gameLoadFailed = false;
		journeyNews = null;
		go({ type: 'open-notebook' });
	}

	/**
	 * A part of a stop, in the game it names: no lesson, no stars, no ghost. `again`: a text of the
	 * notebook, copied once more.
	 */
	async function playJourney(run: JourneyGame, again = false) {
		if (!profile || !progression) return;
		const definition = findGame(run.gameId);
		if (!definition) return;
		const loaded = await loadGame(definition, progression);
		if (loaded === 'given-up' || loaded === 'failed') return;
		journeyRun = run;
		journeyNews = null;
		exercise = run.exercise;
		raceGhost = null;
		openGame(profile);
		go(again ? { type: 'copy-again', stop: run.stop } : { type: 'start' });
	}

	/** The part is kept at once, whatever its result; the third one brings the keepsake of the stop. */
	async function keepJourney(run: JourneyRun, outcome: GameOutcome | null) {
		if (!profile || !progression) return;
		keptPlay = outcome;
		const finishedAt = Date.now();
		const source = progression;
		const rewards = catalogue;
		const play =
			outcome === null
				? null
				: {
						metrics: outcome.metrics,
						gameId: activeGameId,
						finishedAt,
						utcOffsetMinutes: utcOffsetAt(finishedAt)
					};
		const done = (current: Profile) => recordJourneyPart(current, source, rewards, run, play);
		const stopId = run.stop.id;
		journeyNews = { stopId, rewards: done(profile).announced, saveFailed: false };
		const stored = await commit((current) => done(current).profile);
		if (!stored && journeyNews) journeyNews = { ...journeyNews, saveFailed: true };
	}

	function keepWriting(run: JourneyRun) {
		void keepJourney(run, null);
		go({ type: 'back-to-stop' });
	}

	function returnToStop(stopId: string) {
		journeyNews = null;
		void commit((current) => withJourney(current, withReturn(current.journey, stopId)));
	}

	/** The last reward of a help quest, of a free practice or of a part of a stop is over. */
	function showThanks() {
		stopGameClock();
		go({ type: 'completed' });
	}

	function openNote() {
		notesOpened += 1;
		go({ type: 'open-note' });
	}

	function openFree() {
		gameLoadFailed = false;
		go({ type: 'open-free' });
	}

	function playNext() {
		if (!profile || !result) return;
		const followingId = followingFor(profile, result.lessonId);
		if (followingId === null) return;
		// The ending of a world leads into the opening of the next one.
		tellOnTheWay([...result.story, ...openingOf(followingId)], followingId);
	}
</script>

{#snippet playing(
	current: Profile,
	guide: GameGuide,
	ontyped: (outcome: GameOutcome) => void,
	oncomplete: () => void,
	suspended: boolean,
	faded: readonly KeyCode[],
	errorPolicy: ErrorPolicy
)}
	{#if exercise && ActiveGame && assets && progression}
		<ActiveGame
			{suspended}
			{exercise}
			layout={assets.layout}
			charIndex={assets.charIndex}
			geometry={assets.geometry}
			fingering={assets.fingering}
			settings={{
				...toGameSettings(
					current.settings,
					systemPrefersReduced,
					guide,
					PLAY_RULES.lookReminder,
					unlockedScenes(
						SCENE_SCHEDULE,
						activeGameId,
						passedLessonCount(progression, current.progress)
					),
					faded,
					errorPolicy
				),
				idlePauseMs: PLAY_RULES.idlePauseMs,
				rewardRhythm: rewardRhythmFor(
					PLAY_RULES,
					progression,
					journeyRun?.exercise === exercise ? journeyLessonId : exercise.lessonId
				)
			}}
			{sounds}
			playCount={playsOf(current, activeGameId)}
			ghost={raceGhost ?? undefined}
			ghostGreeting={raceGreeting}
			onTyped={ontyped}
			onComplete={oncomplete}
			onSettings={openSettings}
			onPauseChange={(paused) => (gamePaused = paused)}
			{voice}
			onQuit={quitGame}
		/>
	{/if}
{/snippet}

{#snippet rewardNews(rewards: readonly RewardDefinition[], askName: boolean)}
	<RewardNews
		{rewards}
		{wornIds}
		{askName}
		suggestions={catalogue?.nameSuggestions ?? []}
		onwear={wear}
		onname={nameCompanion}
		onlater={() => (nameLater = true)}
	/>
{/snippet}

<!-- A screen still on its way: a moment on a slow network, or a way out when it cannot come. -->
{#snippet notYet()}
	{#if laterScreen(screen)?.failed}
		<ScreenFrame title={m.play_error_load()}>
			<Button onclick={leave}>{m.play_help_back()}</Button>
		</ScreenFrame>
	{:else}
		<p class="loading" role="status">{m.play_loading()}</p>
	{/if}
{/snippet}

<svelte:document
	onvisibilitychange={() => {
		pageVisible = document.visibilityState === 'visible';
		// Back on this page: what another page stored meanwhile is read, even if it could not say so.
		if (pageVisible) void readAgain();
	}}
/>

<svelte:head>
	<title>{pageTitle}</title>
</svelte:head>

<!-- The world the child is in gives its ground to its screens, the bar of the player included. -->
<div class="page" data-world-theme={worldTheme} data-bar={showsBar || undefined}>
	{#if profile && showsBar}
		<TopBar
			name={profile.name}
			oncompanion={catalogue ? openCompanion : undefined}
			onhideout={catalogue && screen.name === 'map' ? openHideout : undefined}
			onsettings={openSettings}
			onchangeplayer={changePlayer}
			sticky={screen.name === 'map'}
		/>
	{/if}
	<main>
		{#if screen.name === 'loading'}
			<p class="loading" role="status">{m.play_loading()}</p>
		{:else if screen.name === 'players'}
			<PlayerSelect
				{profiles}
				{lastPlayerId}
				{memoryOnly}
				{loadFailed}
				onchoose={enter}
				onnew={() => go({ type: 'new-player' })}
				{unreadable}
				{forgetFailed}
				onforget={forgetUnreadable}
			/>
		{:else if screen.name === 'new-player'}
			{@const Later = LATER_SCREENS['new-player'].current}
			{#if Later}
				<Later
					oncreate={createPlayer}
					onback={() => go({ type: 'cancel-new-player' })}
					takenNames={profiles.map((profile) => profile.name)}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if !profile || !assets || !progression}
			<p class="loading" role="alert">{m.play_error_content()}</p>
		{:else if screen.name === 'keyboard-check'}
			{@const Later = LATER_SCREENS['keyboard-check'].current}
			{#if Later}
				<Later
					layoutId={profile.settings.layoutId}
					codes={PLAY_RULES.keyboardCheckCodes}
					{voice}
					onlayout={chooseKeyboardLayout}
					ondone={finishKeyboardCheck}
					onchangeplayer={changePlayer}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'map'}
			<WorldMap
				{profile}
				{progression}
				helpKey={helpQuest
					? keyLabel(helpQuest.char, m.ui_key_space(), getLocale(), m.ui_key_enter())
					: null}
				{voice}
				onopen={openLesson}
				onhelp={startHelp}
				busy={gameLoading}
				onstory={story ? () => go({ type: 'open-story-so-far' }) : undefined}
				onfree={freeWords.length > 0 && freeWorld ? openFree : undefined}
				onnote={noteOpen ? openNote : undefined}
				onjourney={journeyOpen ? openJourney : undefined}
				onchangeplayer={changePlayer}
				tourPrizes={tourPrizes(catalogue, owned)}
				pictures={openingArts(story)}
			/>
		{:else if screen.name === 'settings'}
			{@const Later = LATER_SCREENS['settings'].current}
			{#if Later}
				<Later
					settings={profile.settings}
					{saveState}
					onchange={changeSettings}
					onback={closeSettings}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'companion'}
			{#if catalogue}
				{@const Later = LATER_SCREENS['companion'].current}
				{#if Later}
					<Later
						{catalogue}
						{owned}
						choice={profile.companion}
						{wornIds}
						inHideout={setDownIds}
						saveFailed={companionSaveFailed}
						onchange={saveCompanion}
						onwear={(item, worn) => void wearOrTakeOff(item, worn)}
						onback={() => go({ type: 'close-companion' })}
					/>
				{:else}
					{@render notYet()}
				{/if}
			{/if}
		{:else if screen.name === 'hideout'}
			{#if catalogue}
				{@const Later = LATER_SCREENS['hideout'].current}
				{#if Later}
					<Later
						{catalogue}
						{owned}
						rooms={openRooms(
							HIDEOUT_RULES,
							{ progression, progress: profile.progress, journeyOpen },
							profile.hideout.objects
						)}
						hideout={profile.hideout}
						chosenItemIds={profile.companion.wornItemIds}
						still={isMotionReduced(profile.settings, systemPrefersReduced)}
						{wornIds}
						{sounds}
						{voice}
						saveFailed={hideoutSaveFailed}
						onchange={(change) => void moveInHideout(change)}
						onback={() => go({ type: 'close-hideout' })}
					/>
				{:else}
					{@render notYet()}
				{/if}
			{/if}
		{:else if screen.name === 'intro'}
			{@const lesson = findLesson(progression, screen.lessonId)}
			{@const lessonId = screen.lessonId}
			{@const world = worldOfLesson(progression, lessonId)}
			{@const playerName = profile.name}
			{#if lesson && world}
				{#snippet tools()}
					<TopBar
						name={playerName}
						oncompanion={catalogue ? openCompanion : undefined}
						onsettings={openSettings}
						onchangeplayer={changePlayer}
						inline
					/>
				{/snippet}
				<LessonIntro
					{tools}
					{lesson}
					fresh={freshChars(progression, lessonId)}
					number={lessonNumber(progression, lessonId)}
					{assets}
					games={gameOptions(world)}
					gameId={gameFor(world, lessonId, profile)?.id ?? ''}
					guide={guideFor(profile, lessonId).mode}
					handDrawing={profile.settings.handDrawing}
					still={isMotionReduced(profile.settings, systemPrefersReduced)}
					{voice}
					loadFailed={gameLoadFailed}
					busy={gameLoading}
					prize={prizeOfLesson(catalogue, lessonId, owned)}
					erasingNew={isErasingNew(
						profile.settings.errorPolicy,
						progression,
						profile.progress,
						lessonId
					)}
					canRace={raceGhostFor(
						profile,
						progression.rules,
						lessonId,
						PLAY_RULES.ghostPaceFactor
					) !== null}
					onplay={(gameId, race) => playLesson(world.id, lessonId, gameId, race)}
					onback={() => go({ type: 'back-to-map' })}
				/>
			{/if}
		{:else if screen.name === 'result' && result}
			{@const lessonId = screen.lessonId}
			{@const view = result}
			{@const Later = LATER_SCREENS['result'].current}
			{#if Later}
				<Later
					stars={view.stars}
					summary={view.summary}
					facts={{
						passed: view.passed,
						close: view.close,
						hasOpenNext: view.hasOpenNext,
						suggestBreak: view.suggestBreak,
						tameKeys: view.tame,
						tameFirst: view.tameFirst,
						setAside: view.setAside,
						worldDone: view.worldDone,
						race: view.race,
						asAccurateAsGhost: view.asAccurateAsGhost,
						almost: view.almost,
						perfect: view.summary.total > 0 && view.summary.correct === view.summary.total
					}}
					saveFailed={view.saveFailed}
					tourOpened={view.tourOpened}
					dance={lessonIds(progression).indexOf(lessonId)}
					theme={worldTheme}
					date={new Date()}
					worldLessons={worldOfLesson(progression, lessonId)?.lessons.length ?? 0}
					still={isMotionReduced(profile.settings, systemPrefersReduced)}
					{sounds}
					{voice}
					rewards={view.rewards}
					{wornIds}
					askName={view.askName}
					companionName={profile.companion.name}
					suggestions={catalogue?.nameSuggestions ?? []}
					bind:step={resultStep}
					onwear={wear}
					onname={nameCompanion}
					onlater={() => (nameLater = true)}
					onnext={playNext}
					onreplay={() => replayLesson(lessonId)}
					busy={gameLoading}
					onmap={() => go({ type: 'back-to-map' })}
					onbreak={takeBreak}
					onnote={view.passed && !view.suggestBreak && isNoteOfferedAfter(progression, lessonId)
						? openNote
						: undefined}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'story'}
			{@const moment = screen.moments[screen.index]}
			{#if moment}
				{#key `${screen.index}-${moment.art}`}
					{@const Later = LATER_SCREENS['story'].current}
					{#if Later}
						<Later
							{moment}
							worldTitle={worldTitle(moment.worldId)}
							{voice}
							oncontinue={continueStory}
						/>
					{:else}
						{@render notYet()}
					{/if}
				{/key}
			{/if}
		{:else if screen.name === 'story-so-far' && story}
			{@const Later = LATER_SCREENS['story-so-far'].current}
			{#if Later}
				<Later
					moments={storySoFar(story, progression, profile.progress)}
					layout={layoutMap(
						progression,
						profile.progress,
						profile.openedWorldIds,
						profile.keptOpenLessonIds,
						profile.setAsideLessonIds
					)}
					tourPrizes={tourPrizes(catalogue, owned)}
					{voice}
					onback={() => go({ type: 'back-to-map' })}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'break'}
			{@const Later = LATER_SCREENS['break'].current}
			{#if Later}
				<Later {voice} onreturn={() => go({ type: 'back-to-map' })} />
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'help-done' && helpDone}
			{@const done = helpDone}
			{@const Later = LATER_SCREENS['help-done'].current}
			{#if Later}
				<Later
					dance={done.dance}
					saveFailed={done.saveFailed}
					{voice}
					onmap={() => go({ type: 'back-to-map' })}
				>
					{#snippet news()}
						{@render rewardNews(done.rewards, false)}
					{/snippet}
				</Later>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'free-note'}
			{@const Later = LATER_SCREENS['free-note'].current}
			{#if Later}
				<Later
					rank={noteRank}
					still={isMotionReduced(profile.settings, systemPrefersReduced)}
					onback={() => go({ type: 'back-to-map' })}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'journey'}
			{@const Later = LATER_SCREENS['journey'].current}
			{#if Later}
				<Later
					journey={profile.journey}
					{catalogue}
					{owned}
					{voice}
					onopen={openStop}
					onnotebook={openNotebook}
					onback={() => go({ type: 'back-to-map' })}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'journey-notebook' && journeyChild}
			{@const Later = LATER_SCREENS['journey-notebook'].current}
			{#if Later}
				<Later
					journey={profile.journey}
					{progression}
					child={journeyChild}
					saveFailed={journeyNews?.saveFailed ?? false}
					loadFailed={gameLoadFailed}
					busy={gameLoading}
					{voice}
					oncopy={(run) => void playJourney(run, true)}
					onpace={() => go({ type: 'open-pace' })}
					onback={() => go({ type: 'back-to-journey' })}
				>
					{#snippet news()}
						{#if journeyNews && journeyNews.rewards.length > 0}
							{@render rewardNews(journeyNews.rewards, false)}
						{/if}
					{/snippet}
				</Later>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'journey-pace'}
			{@const Later = LATER_SCREENS['journey-pace'].current}
			{#if Later}
				<Later
					copies={profile.journey.copies}
					samples={profile.keyboardSamples}
					hand={profile.handwritingSamples.at(-1)?.wordsPerMinute ?? null}
					{voice}
					onback={() => go({ type: 'back-to-notebook' })}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'journey-stop' && journeyChild}
			{@const stop = screen.stop}
			{@const brought = journeyNews?.stopId === stop.id ? journeyNews : null}
			{@const Later = LATER_SCREENS['journey-stop'].current}
			{#if Later}
				<Later
					{stop}
					journey={profile.journey}
					{progression}
					child={journeyChild}
					hiddenWords={profile.settings.hiddenWords}
					{catalogue}
					{owned}
					{voice}
					saveFailed={brought?.saveFailed ?? false}
					loadFailed={gameLoadFailed}
					busy={gameLoading}
					onplay={(run) => void playJourney(run)}
					onwrite={() => go({ type: 'open-writing' })}
					onreturn={() => returnToStop(stop.id)}
					onback={() => go({ type: 'back-to-journey' })}
				>
					{#snippet news()}
						{#if brought && brought.rewards.length > 0}
							{@render rewardNews(brought.rewards, false)}
						{/if}
					{/snippet}
				</Later>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'journey-write' && journeyChild}
			{@const Later = LATER_SCREENS['journey-write'].current}
			{#if Later}
				<Later
					stop={screen.stop}
					journey={profile.journey}
					{progression}
					child={journeyChild}
					{voice}
					ondone={keepWriting}
					onback={() => go({ type: 'back-to-stop' })}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'free-intro' && freeWorld}
			{@const Later = LATER_SCREENS['free-intro'].current}
			{#if Later}
				<Later
					games={gameOptions(freeWorld)}
					gameId={selectedGame(freeWorld, profile.lastGameByWorld)?.id ?? ''}
					loadFailed={gameLoadFailed}
					busy={gameLoading}
					onplay={startFree}
					onback={() => go({ type: 'back-to-map' })}
				/>
			{:else}
				{@render notYet()}
			{/if}
		{:else if screen.name === 'free-done' && freeDone}
			{@const done = freeDone}
			{@const Later = LATER_SCREENS['help-done'].current}
			{#if Later}
				<Later
					title={m.play_free_done()}
					dance={done.dance}
					saveFailed={done.saveFailed}
					{voice}
					onmap={() => go({ type: 'back-to-map' })}
				>
					{#snippet news()}
						{@render rewardNews(done.rewards, false)}
					{/snippet}
				</Later>
			{:else}
				{@render notYet()}
			{/if}
		{/if}

		<!--
		Outside the chain of screens: a game paused for the settings stays mounted, hidden, and comes
		back as it was when they close.
	-->
		{#if profile && gameProfile && progression}
			{@const settingsOver = screen.name === 'settings'}
			{@const shown = settingsOver && screen.name === 'settings' ? screen.back : screen}
			{#if shown.name === 'game'}
				{@const lessonId = shown.lessonId}
				<div hidden={settingsOver}>
					{@render playing(
						gameProfile,
						guideFor(gameProfile, lessonId, gameSupport),
						(outcome) => void keepLesson(lessonId, outcome),
						() => showLessonResult(lessonId),
						settingsOver,
						fadedFor(gameProfile, lessonId),
						errorPolicyFor(profile.settings.errorPolicy, progression, lessonId)
					)}
				</div>
			{:else if shown.name === 'journey-game' && journeyRun}
				{@const run = journeyRun}
				<div hidden={settingsOver}>
					{@render playing(
						gameProfile,
						{ ...guideFor(gameProfile, journeyLessonId), freshChars: [] },
						(outcome) => void keepJourney(run, outcome),
						showThanks,
						settingsOver,
						fadedFor(gameProfile, journeyLessonId),
						errorPolicyFor(profile.settings.errorPolicy, progression, journeyLessonId)
					)}
				</div>
			{:else if shown.name === 'help-game' && helpRun}
				<div hidden={settingsOver}>
					{@render playing(
						gameProfile,
						guideFor(gameProfile, helpRun.lessonId),
						(outcome) => void keepHelp(outcome),
						showThanks,
						settingsOver,
						fadedFor(gameProfile, helpRun.lessonId),
						errorPolicyFor(profile.settings.errorPolicy, progression, helpRun.lessonId)
					)}
				</div>
			{:else if shown.name === 'free-game'}
				<div hidden={settingsOver}>
					{@render playing(
						gameProfile,
						freeGuideFor(gameProfile),
						(outcome) => void keepFree(outcome),
						showThanks,
						settingsOver,
						freeFadedFor(gameProfile),
						errorPolicyFor(profile.settings.errorPolicy, progression)
					)}
				</div>
			{/if}
		{/if}
	</main>
	{#if worldTheme !== undefined}
		<WorldFrieze theme={worldTheme} />
	{/if}
</div>
{#if startsGames}
	<LoadingNotice loading={gameLoading} />
{/if}

<style>
	/* What is drawn on the ground of the page, the pause of a game for one, takes the world's. */
	.page[data-world-theme] {
		--dd-color-surface-base: var(--dd-color-world-ground);

		background-color: var(--dd-color-world-ground);
	}

	/*
	 * On a tall screen, the band of the world stands at the foot of the page and the screens take what
	 * it leaves: it never covers anything, nor makes a page scroll. A lower screen goes without it.
	 */
	@media (min-height: 60rem) {
		.page[data-world-theme] {
			--dd-size-viewport-full: var(--dd-size-viewport-above-frieze);
		}

		.page[data-world-theme][data-bar] {
			--dd-size-viewport-full: var(--dd-size-viewport-between-bars);
		}
	}

	@media (max-height: 59.99rem) {
		.page > :global([data-world-frieze]) {
			display: none;
		}
	}

	main {
		min-block-size: var(--dd-size-viewport-full);
	}

	.loading {
		display: grid;
		place-content: center;
		min-block-size: var(--dd-size-viewport-full);
		font-size: var(--dd-font-size-xl);
	}
</style>
