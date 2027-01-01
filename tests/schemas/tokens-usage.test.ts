import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * A `var(--dd-…)` whose name exists nowhere is silently empty in the browser: the style it feeds is
 * dropped and no tool says so (L-118, Q-16). Every name read by a style must be a design token, a
 * property a component declares for its own drawing, or one of the few positions set by script.
 */
const SOURCE_DIR = 'src';
const GENERATED_CSS = 'src/lib/generated/tokens.css';
const SKIPPED_DIRS = new Set(['generated', 'paraglide']);
const STYLE_SOURCE = /\.(svelte|css|ts)$/;
const TEST_FILE = /\.test\.ts$/;

/**
 * Geometry measured at run time and handed to the style sheet by an attachment (rule 7 of
 * `.claude/rules/ui-tokens.md`): never a colour, a design size nor a duration.
 */
const SET_BY_SCRIPT = [
	'--dd-greeting-x',
	'--dd-greeting-y',
	'--dd-hideout-companion-x',
	'--dd-hideout-drag-x',
	'--dd-hideout-drag-y',
	'--dd-hideout-scene-top',
	'--dd-hideout-stuck-height',
	'--dd-hideout-zone-height',
	'--dd-hideout-zone-width',
	'--dd-hideout-zone-x',
	'--dd-hideout-zone-y',
	'--dd-keyboard-zoom',
	'--dd-map-companion-x',
	'--dd-map-companion-y'
];

/*
 * Tokens nothing reads, kept on purpose (Q-16): a step of a scale whose other steps are read. Any
 * other token must be read by a style or a script, by a tool, or be part of another token.
 */
const KEPT_UNREAD = [
	// The layer every other one is counted from: the floor of the scale of the z-indexes.
	'--dd-z-index-base',
	// The wide step of the spacing of the interface text, beside `base`: a scale of two steps.
	'--dd-letter-spacing-wide',
	'--dd-word-spacing-wide'
];
/** The tools that cannot read CSS read the resolved tokens by name (`token-values.json`). */
const TOOLS_DIR = 'tools';
const TOOL_SOURCE = /\.(js|json)$/;
const TOKEN_FILES = [
	'tokens/primitives.tokens.json',
	'tokens/semantic.tokens.json',
	'tokens/themes/dark.tokens.json'
];
const PREFIX = '--dd-';

const READ = /var\(\s*(--dd-[a-z0-9-]+)/g;
const DECLARED = /(?<![\w(-])(--dd-[a-z0-9-]+)\s*:/g;
const QUOTED = /['"`](--dd-[a-z0-9-]+)['"`]/g;
/** `{size.scene-min}` in the value of another token. */
const REFERENCE = /\{([a-z0-9.-]+)\}/g;
/** `'color-surface-base'`, or `"dark.color-surface-base"` in the configuration of the icons. */
const TOOL_NAME = /['"](?:light\.|dark\.)?([a-z][a-z0-9-]*)['"]/g;

function filesIn(dir: string, kept: RegExp): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : filesIn(path, kept);
		return kept.test(entry.name) && !TEST_FILE.test(entry.name) ? [path] : [];
	});
}

function sourceFiles(dir: string): string[] {
	return filesIn(dir, STYLE_SOURCE);
}

function namesIn(text: string, pattern: RegExp): string[] {
	return [...text.matchAll(pattern)].map((match) => match[1] ?? '');
}

const tokens = new Set(namesIn(readFileSync(GENERATED_CSS, 'utf8'), DECLARED));
const sources = sourceFiles(SOURCE_DIR).map((file) => ({
	file: file.replaceAll('\\', '/'),
	text: readFileSync(file, 'utf8')
}));
const declaredByComponents = new Set(sources.flatMap(({ text }) => namesIn(text, DECLARED)));
const writtenByScripts = new Set(sources.flatMap(({ text }) => namesIn(text, QUOTED)));

describe('the custom properties read by the styles', () => {
	it('finds the design tokens and the styles that read them', () => {
		expect(tokens.size).toBeGreaterThan(500);
		expect(sources.length).toBeGreaterThan(100);
		expect(tokens.has('--dd-color-surface-base')).toBe(true);
	});

	it('are all defined: a token, a property of a component, or a position set by script', () => {
		const known = new Set([...tokens, ...declaredByComponents, ...SET_BY_SCRIPT]);
		const unknown = sources.flatMap(({ file, text }) =>
			[...new Set(namesIn(text, READ))]
				.filter((name) => !known.has(name))
				.map((name) => `${file}: ${name}`)
		);
		expect(unknown).toEqual([]);
	});

	it('lists as set by script only properties that a script really sets', () => {
		for (const name of SET_BY_SCRIPT) {
			expect(writtenByScripts.has(name), name).toBe(true);
			expect(tokens.has(name), name).toBe(false);
		}
	});
});

const readBySources = new Set(sources.flatMap(({ text }) => namesIn(text, READ)));
const composing = new Set(
	TOKEN_FILES.flatMap((file) =>
		namesIn(readFileSync(file, 'utf8'), REFERENCE).map(
			(path) => `${PREFIX}${path.replaceAll('.', '-')}`
		)
	)
);
const readByTools = new Set(
	filesIn(TOOLS_DIR, TOOL_SOURCE).flatMap((file) =>
		namesIn(readFileSync(file, 'utf8'), TOOL_NAME).map((name) => `${PREFIX}${name}`)
	)
);
const read = new Set([...readBySources, ...writtenByScripts, ...composing, ...readByTools]);

describe('the design tokens, light and dark', () => {
	it('are each read by a style, a script or a tool, or part of another token', () => {
		const unread = [...tokens].filter((name) => !read.has(name) && !KEPT_UNREAD.includes(name));
		expect(unread).toEqual([]);
	});

	it('keep unread on purpose only tokens that exist and that nothing reads', () => {
		for (const name of KEPT_UNREAD) {
			expect(tokens.has(name), name).toBe(true);
			expect(read.has(name), name).toBe(false);
		}
	});

	it('see the tokens a tool reads by name', () => {
		expect(readByTools.has('--dd-color-surface-base')).toBe(true);
		expect(readByTools.has('--dd-color-companion-line')).toBe(true);
	});
});
