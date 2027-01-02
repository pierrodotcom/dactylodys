import { m } from '$lib/paraglide/messages.js';

/*
 * The studies the pages for adults lean on, each with its published address. Only those read for the
 * review of December 2026: nothing is cited from memory.
 */
export const STUDIES = {
	khoury_2026: {
		label: m.info_study_khoury_2026,
		url: 'https://doi.org/10.1007/s11145-025-10694-0'
	},
	weigelt_2015: {
		label: m.info_study_weigelt_2015,
		url: 'https://doi.org/10.1016/j.ridd.2015.09.014'
	},
	sailer_2020: {
		label: m.info_study_sailer_2020,
		url: 'https://doi.org/10.1007/s10648-019-09498-w'
	},
	patall_2008: {
		label: m.info_study_patall_2008,
		url: 'https://doi.org/10.1037/0033-2909.134.2.270'
	}
} as const;

export type StudyId = keyof typeof STUDIES;
