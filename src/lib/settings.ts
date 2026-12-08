/** A Settings section's text as rendered: its heading, and each setting's label, description, options and lists. */
export interface SettingsSection {
	heading: string;
	settings: string[];
}

/** Which settings show for the query, for each section in order; a match in the heading shows the whole section.
 * Plain substring matching, case ignored: fuzzy matching would hit most of the long descriptions for short queries. */
export function filterSettings(sections: SettingsSection[], query: string) {
	const needle = query.toLowerCase();
	const matches = (text: string) => text.toLowerCase().includes(needle);

	return sections.map(({ heading, settings }) =>
		settings.map((text) => matches(heading) || matches(text)),
	);
}

/** A Settings section's ids as rendered: its own, and the ids inside each setting. */
export interface SettingsIds {
	id: string;
	settings: string[][];
}

/** Which settings show for a link to `id`, for each section in order: the whole section it names, or the setting it's
 * inside. Undefined when nothing has it, so the text filter applies instead. */
export function linkSettings(sections: SettingsIds[], id: string) {
	if (!id) {
		return;
	}

	const visible = sections.map((section) =>
		section.settings.map((ids) => section.id === id || ids.includes(id)),
	);

	return visible.flat().includes(true) ? visible : undefined;
}
