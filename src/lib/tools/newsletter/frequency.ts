/**
 * A stated rhythm: «cada martes», «de lunes a viernes», «un email a la semana»,
 * «every Thursday», «weekly». Spanish and English, because publications on
 * Substack write in both and a frequency stated in English is still stated.
 *
 * Its own module because `rules.ts` uses it and may only take TYPES from
 * `checks.ts` (which takes values from `rules.ts`): see `ABANDONED_DAYS`.
 *
 * Deliberately generous: the rule built on it reports an ABSENCE, so a false
 * match costs one missed finding and a false miss costs a false accusation.
 * Measured December 2026 on eight live publications: it finds the rhythm in
 * seven (in the tagline or the About page) and misses it in honest-broker.com,
 * which really doesn't state one.
 *
 * PRICES LOOK LIKE RHYTHMS. honest-broker's About says «$6 per month», and the
 * first version read that as a frequency and stayed quiet. Paid publications
 * almost always print their price on the About page, so «per month», «al mes»
 * and friends only count when no figure or currency sits right before them.
 */
const FREQUENCY =
	/(diari[ao]s?|cada (d[ií]a|semana|mes|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|\d+ d[ií]as|quince d[ií]as|dos semanas)|semanal(es|mente)?|quincenal(es|mente)?|mensual(es|mente)?|todos los (d[ií]as|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados|domingos|meses)|(los|el) (lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?)|de lunes a (viernes|s[aá]bado|domingo)|(?<![\d$€£]\s?)((a la|por|cada) semana|(al|por) mes|(a|per) (week|month))|\bdaily\b|\bweekly\b|\bmonthly\b|\bbiweekly\b|\bfortnightly\b|every (day|week|month|other|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\w+ (days|weeks))|each (day|week|month)|once a (week|month)|on (mondays|tuesdays|wednesdays|thursdays|fridays|saturdays|sundays))/i;

export function statesFrequency(text: string): boolean {
	return FREQUENCY.test(text);
}
