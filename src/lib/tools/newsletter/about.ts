import { STYLE } from '$lib/tools/voice';
import type { JsonSchema } from '$lib/server/openai';
import type { NewsletterSnapshot } from '$lib/server/newsletter';
import { normalizeQuoteText, unwrapQuotes, verifyQuote } from '$lib/tools/quotes';
import type { AuditItem } from './rules';

/**
 * The About page, judged and rewritten: the second model call of the audit.
 *
 * This was its own tool (`/tool/substack-about`) until December 2026, and that
 * is why it is a separate call and not more instructions in `prompt.ts`. The
 * main audit reads issues and decides for itself what is worth saying; the About
 * page is the one place where a FIXED list is right, because a visitor arriving
 * cold asks the same five questions of every About page, and because the
 * deliverable is a rewrite that has to answer all five. Running it in parallel
 * costs no wall-clock time.
 *
 * What it adds to the audit:
 *   - each criterion that fails becomes an ordinary `AuditItem` (dimension
 *     `acerca`), sorted with everything else — so «your About doesn't say who it
 *     is for» competes on severity with «you haven't published in 60 days»;
 *   - the criteria that pass become strengths, said with what was seen;
 *   - the rewrite is its own section of the emailed report.
 *
 * THE QUOTE LOCK APPLIES HERE TOO, which the old tool didn't do: a `flojo`
 * criterion has to quote the About page, and a quote that isn't in it drops the
 * finding. A `falta` criterion has nothing to quote — the absence is the
 * evidence, and the reader can check it by opening the page.
 */

/**
 * The five questions, in the order a cold visitor asks them. They survived the
 * December 2026 research intact: across 18 sources the About page is the most
 * agreed-on surface, and «what is it and who is it for» before «who am I» is the
 * order three of them measured or argued for (Thomson found 3 of 10 About pages
 * opening with a greeting or a bio). The claridad and conversion wording in the
 * prompt carries those two refinements.
 */
export const ABOUT_CRITERIA = {
	claridad: 'De qué va',
	lector: 'Para quién es',
	beneficio: 'Qué gana quien se suscribe',
	credibilidad: 'Por qué creerte',
	conversion: 'Qué recibe, cada cuánto, y la llamada'
} as const;

export type AboutCriterion = keyof typeof ABOUT_CRITERIA;

export type AboutStatus = 'bien' | 'flojo' | 'falta';

/** Whether the About page got judged this time: read and judged, unreadable, or the pass failed. */
export type AboutPass = 'judged' | 'unread' | 'failed';

export type AboutRewrite = {
	promise: string;
	intro: string;
	benefits: string[];
	proof: string;
	expectations: string;
	cta: string;
};

/** What the model returns. Every field is required: the strict schema has no optionals. */
export type AboutJudged = {
	criteria: {
		criterion: string;
		status: string;
		quote: string;
		fact: string;
		fix: string;
	}[];
	rewrite: AboutRewrite;
};

/**
 * What the author PASTES goes in the page's own language; the judgement around
 * it stays Spanish, because the report is. MEASURED, December 2026, on an
 * English-language publication, three steps:
 *   - told to rewrite «en español», it got its About page in Spanish, which its
 *     author cannot paste;
 *   - told «the publication's language» (prompt + this description, generic),
 *     it came back English once and Spanish once: the model had to infer the
 *     language and `voice.ts`' «todo en español» won the inference;
 *   - so the language is NAMED, here and in the prompt and the input, from what
 *     the publication declares (`pasteLanguage`).
 */
function pasteDescription(paste: string | null): string {
	return paste
		? `Escrito en ${paste}, el idioma de la publicación, NO en español: el autor lo va a pegar en su página.`
		: 'El autor lo va a pegar en su página.';
}

export function aboutSchema(language = ''): JsonSchema {
	const PASTE_LANGUAGE = pasteDescription(pasteLanguage(language));
	const string = { type: 'string' };
	return {
		name: 'about_audit',
		strict: true,
		schema: {
			type: 'object',
			additionalProperties: false,
			required: ['criteria', 'rewrite'],
			properties: {
				criteria: {
					type: 'array',
					minItems: 5,
					maxItems: 5,
					items: {
						type: 'object',
						additionalProperties: false,
						required: ['criterion', 'status', 'quote', 'fact', 'fix'],
						properties: {
							criterion: { type: 'string', enum: Object.keys(ABOUT_CRITERIA) },
							status: { type: 'string', enum: ['bien', 'flojo', 'falta'] },
							quote: {
								type: 'string',
								description:
									'Copia literal del Acerca de, en su idioma original, sin traducir ni corregir. Vacía si el estado es "falta".'
							},
							fact: string,
							fix: { type: 'string', description: PASTE_LANGUAGE }
						}
					}
				},
				rewrite: {
					type: 'object',
					description: PASTE_LANGUAGE,
					additionalProperties: false,
					required: ['promise', 'intro', 'benefits', 'proof', 'expectations', 'cta'],
					properties: {
						promise: string,
						intro: string,
						benefits: { type: 'array', minItems: 3, maxItems: 5, items: string },
						proof: string,
						expectations: string,
						cta: string
					}
				}
			}
		}
	};
}

const LANGUAGE_NAMES: Record<string, string> = {
	es: 'español',
	en: 'inglés',
	pt: 'portugués',
	fr: 'francés',
	de: 'alemán',
	it: 'italiano',
	ca: 'catalán'
};

/**
 * The language the author pastes in, named in Spanish, or null when it is Spanish
 * or unknown (then the general rule stands). Read from the language the
 * publication DECLARES (`pub.language`), not guessed by the model.
 *
 * MEASURED, December 2026: the IDIOMA section and the schema descriptions were
 * not enough. `voice.ts` says «todo en español, sin una sola excepción; si la
 * página está en inglés, traduces», and an English publication still got its
 * rewrite in Spanish. What worked is naming the language and placing the
 * exception AFTER that rule, so it is the last word.
 */
export function pasteLanguage(code: string): string | null {
	const name = LANGUAGE_NAMES[code.trim().toLowerCase().slice(0, 2)];
	return name && name !== 'español' ? name : null;
}

export function aboutPrompt(language = ''): string {
	const paste = pasteLanguage(language);
	const exception = paste
		? `

## EXCEPCIÓN A «TODO EN ESPAÑOL»

Esta publicación está escrita en ${paste}. Lo que el autor va a pegar en su página —cada
\`fix\` y toda la reescritura— va en ${paste}, no en español. Es la única excepción a la regla
de arriba: \`fact\` sigue en español, porque el informe es en español.`
		: '';

	return `Eres editor de newsletters. Juzgas la página «Acerca de» de una newsletter de Substack y la reescribes.

## IDIOMA

Tu juicio (\`fact\`) va en español, porque el informe es en español. Lo que el autor va a
PEGAR en su página —cada \`fix\` y toda la reescritura— va en el idioma en que está escrita su
publicación: si su Acerca de y sus títulos están en inglés, en inglés. Una reescritura que no
puede pegar no le sirve de nada.

## LOS CINCO CRITERIOS

Devuelve exactamente cinco, uno por criterio y en este orden:

- claridad: ¿se entiende de qué va en la primera frase, sin conocer al autor? Abrir con un
  saludo o con la biografía («Hola, me llamo…») retrasa la respuesta: es flojo.
- lector: ¿dice para quién es, con alguien reconocible y no con un segmento («emprendedores»)?
- beneficio: ¿dice qué gana quien se suscribe, en resultados y no en temas?
- credibilidad: ¿hay un motivo para creer al autor: experiencia, trayectoria, resultados, lectores?
- conversion: ¿dice qué llega, cada cuánto, y pide la suscripción diciendo por qué? Si hay
  plan de pago, ¿dice por separado qué recibe quien no paga y quien paga? «Contenido
  exclusivo» no cuenta como beneficio.

Para cada uno, \`status\`:
- bien: lo hace, y bien. No le pongas pegas por ponerlas.
- flojo: está, pero no funciona. \`quote\` es la frase que lo demuestra, copiada tal cual.
- falta: no aparece. \`quote\` va vacía.

\`fact\`: qué pasa, en una frase, sin adjetivos. Si está bien, di qué hace bien, con lo que has visto.
\`fix\`: qué cambiar, escrito y no descrito: si es una frase, la frase entera. Vacío si está bien.

## LA CITA SE COMPRUEBA

La cita de un criterio flojo se compara letra a letra con la página antes de aceptarlo. Si no
aparece, el criterio entero se descarta. Copia, no parafrasees, no traduzcas y no corrijas.
Al menos quince caracteres.

## SI LA PÁGINA ESTÁ VACÍA

Si no hay Acerca de, los cinco criterios son «falta» y la reescritura se hace desde cero con
el resto del material: el subtítulo, la biografía y los títulos.

## LA REESCRITURA

Primero el lector y después el autor: de qué va y para quién, qué recibe, y solo entonces
quién lo escribe. Es el orden en que se lo pregunta quien llega sin conocerte.

Conserva los hechos que aparecen; no inventes testimonios, cifras, frecuencia, experiencia
ni enlaces. Donde falte una prueba, escribe [añade aquí…] y di qué va ahí.

- promise: la promesa, una frase que se entiende sola.
- intro: quién escribe y por qué le importa esto, en una o dos frases. SIN credenciales: los
  libros, los cargos, los años y las cifras van en proof, no aquí.
- benefits: lo que se lleva el lector; cada uno empieza por un verbo o un resultado.
- proof: solo evidencia real del material. Un dato que ya ha salido en intro no se repite.
  Copia los hechos tal cual: no completes una abreviatura que no entiendas, porque «Product
  Mgmt. en Berkeley» es un curso y «product manager en Berkeley» es un cargo que no tiene.
- expectations: formato y frecuencia, solo si aparecen en el material. Si no, [añade aquí…].
  Si hay plan de pago, qué recibe quien no paga y qué quien paga, por separado.
- cta: por qué suscribirse, no solo «suscríbete».

${STYLE}${exception}`;
}

/** Recent titles help the rewrite say what actually arrives. */
const TITLES_FOR_CONTEXT = 8;

/**
 * The About page plus the material a rewrite may stand on. The criteria are
 * judged ONLY on the first block; the rest is there so a rewrite of an empty or
 * thin page has facts to keep instead of an invitation to invent them.
 */
export function aboutInput(snapshot: NewsletterSnapshot): string {
	const titles = snapshot.posts
		.slice(0, TITLES_FOR_CONTEXT)
		.map((p) => `- ${p.title}${p.subtitle ? ` — ${p.subtitle}` : ''}`)
		.join('\n');
	const paste = pasteLanguage(snapshot.language);

	return `## EL ACERCA DE (lo que juzgas)

${snapshot.aboutText.trim() || '(vacío: el autor no ha escrito ninguno)'}

## MATERIAL PARA LA REESCRITURA (no lo juzgues)

- Publicación: ${snapshot.name.trim()} — ${snapshot.url}
- Subtítulo: ${snapshot.tagline.trim() || '(ninguno)'}
- Autor: ${snapshot.authorName || '(sin nombre)'}
- Biografía: ${snapshot.authorBio.trim() || '(ninguna)'}
- Plan de pago: ${snapshot.paymentsEnabled ? 'sí' : 'no'}

Últimos títulos:
${titles || '- (ninguno)'}${paste ? `\n\nIDIOMA DE LO QUE VA A PEGAR (cada fix y la reescritura): ${paste}.` : ''}`;
}

const STATUSES = new Set<string>(['bien', 'flojo', 'falta']);

/**
 * Severity by status. A missing answer costs subscribers (`medio`); a weak one
 * is noticeable and fixed by pasting the rewrite (`leve`). Nothing here is
 * `grave`: an About page that could be better written is, by the audit's own
 * rubric, never broken.
 */
const SEVERITY = { falta: 'medio', flojo: 'leve' } as const;

/**
 * The model's criteria, as audit findings and strengths.
 *
 * Pure, so it is tested. `aboutText` is the haystack for the quote lock: only
 * the About page itself, never the rewrite material, because a criterion is a
 * claim about the page.
 */
export function aboutFindings(
	judged: AboutJudged | null | undefined,
	aboutText: string
): { items: AuditItem[]; strengths: string[]; dropped: string[] } {
	const items: AuditItem[] = [];
	const strengths: string[] = [];
	const dropped: string[] = [];
	const haystack = normalizeQuoteText(aboutText);
	const seen = new Set<string>();

	for (const c of judged?.criteria ?? []) {
		const criterion = c.criterion as AboutCriterion;
		if (!(criterion in ABOUT_CRITERIA) || seen.has(criterion) || !STATUSES.has(c.status)) {
			dropped.push(`criterio inválido o repetido: ${c.criterion}/${c.status}`);
			continue;
		}
		seen.add(criterion);
		const fact = c.fact?.trim();
		const fix = c.fix?.trim();

		if (c.status === 'bien') {
			if (fact) strengths.push(`Tu «Acerca de» — ${ABOUT_CRITERIA[criterion].toLowerCase()}: ${fact}`);
			continue;
		}
		if (!fact || !fix) {
			dropped.push(`sin hecho o sin arreglo: ${criterion}`);
			continue;
		}

		const status = c.status as Exclude<AboutStatus, 'bien'>;
		const quote = unwrapQuotes(c.quote?.trim() ?? '');
		if (status === 'flojo' && !verifyQuote(quote, haystack)) {
			dropped.push(`cita no encontrada en el Acerca de: ${criterion}`);
			continue;
		}

		items.push({
			rule: `acerca-${criterion}`,
			dimension: 'acerca',
			severity: SEVERITY[status],
			hecho: fact,
			evidencia: status === 'flojo' ? quote : undefined,
			propuesta: fix,
			effort: 'minutos',
			origen: 'abierto'
		});
	}

	return { items, strengths, dropped };
}

/** A rewrite is only worth sending whole. */
export function usableRewrite(rewrite: AboutRewrite | null | undefined): AboutRewrite | null {
	if (!rewrite) return null;
	const filled = [rewrite.promise, rewrite.intro, rewrite.proof, rewrite.expectations, rewrite.cta].every(
		(s) => typeof s === 'string' && s.trim()
	);
	return filled && Array.isArray(rewrite.benefits) && rewrite.benefits.length ? rewrite : null;
}
