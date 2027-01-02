<!-- The studies a page cites, with the way to each of them. On the screen only: paper has no links. -->
<script lang="ts">
	import { m } from '$lib/paraglide/messages.js';
	import { STUDIES, type StudyId } from '$lib/ui/studies';

	interface Props {
		studies: readonly StudyId[];
	}

	let { studies }: Props = $props();
</script>

<section aria-labelledby="studies-title" data-studies data-print-hidden>
	<h2 id="studies-title">{m.info_studies_title()}</h2>
	<p>{m.info_studies_note()}</p>
	<ul>
		{#each studies as id (id)}
			<li><a href={STUDIES[id].url} rel="external">{STUDIES[id].label()}</a></li>
		{/each}
	</ul>
</section>
