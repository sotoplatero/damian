import { describe, expect, it } from 'vitest';
import { aboutFindings, aboutPrompt, pasteLanguage, usableRewrite, type AboutJudged, type AboutRewrite } from './about';

const ABOUT =
	'Cada martes te mando una herramienta que he montado con IA en un negocio real. Soy Damian y llevo diez años programando.';

const REWRITE: AboutRewrite = {
	promise: 'Una herramienta de IA probada en un negocio real, cada martes.',
	intro: 'Soy Damian.',
	benefits: ['Ahorra una tarde a la semana.'],
	proof: '[añade aquí…]',
	expectations: 'Un correo cada martes.',
	cta: 'Suscríbete para recibir la del martes.'
};

function judged(criteria: AboutJudged['criteria']): AboutJudged {
	return { criteria, rewrite: REWRITE };
}

describe('aboutFindings', () => {
	it('turns a weak criterion into a finding only when its quote is on the page', () => {
		const { items, dropped } = aboutFindings(
			judged([
				{
					criterion: 'lector',
					status: 'flojo',
					quote: '«te mando una herramienta que he montado»',
					fact: 'No dice para quién.',
					fix: 'Para quien lleva un negocio pequeño.'
				},
				{
					criterion: 'beneficio',
					status: 'flojo',
					quote: 'una frase que no está en la página',
					fact: 'No dice qué gana.',
					fix: 'Escribe qué gana.'
				}
			]),
			ABOUT
		);

		expect(items).toHaveLength(1);
		expect(items[0]).toMatchObject({
			rule: 'acerca-lector',
			dimension: 'acerca',
			severity: 'leve',
			origen: 'abierto',
			evidencia: 'te mando una herramienta que he montado'
		});
		expect(dropped).toHaveLength(1);
	});

	it('accepts a missing criterion with no quote, as a medium finding', () => {
		const { items } = aboutFindings(
			judged([
				{ criterion: 'credibilidad', status: 'falta', quote: '', fact: 'No hay prueba.', fix: 'Di qué has hecho.' }
			]),
			ABOUT
		);
		expect(items[0]).toMatchObject({ severity: 'medio', evidencia: undefined });
	});

	it('keeps what passes as a strength, not a finding', () => {
		const { items, strengths } = aboutFindings(
			judged([{ criterion: 'conversion', status: 'bien', quote: '', fact: 'Dice que llega cada martes.', fix: '' }]),
			ABOUT
		);
		expect(items).toHaveLength(0);
		expect(strengths[0]).toContain('Dice que llega cada martes.');
	});

	it('drops unknown and repeated criteria', () => {
		const { items, dropped } = aboutFindings(
			judged([
				{ criterion: 'claridad', status: 'falta', quote: '', fact: 'a', fix: 'b' },
				{ criterion: 'claridad', status: 'falta', quote: '', fact: 'a', fix: 'b' },
				{ criterion: 'inventado', status: 'falta', quote: '', fact: 'a', fix: 'b' }
			]),
			ABOUT
		);
		expect(items).toHaveLength(1);
		expect(dropped).toHaveLength(2);
	});

	it('survives a failed pass', () => {
		expect(aboutFindings(null, ABOUT)).toEqual({ items: [], strengths: [], dropped: [] });
	});
});

describe('usableRewrite', () => {
	it('sends a rewrite only when it is whole', () => {
		expect(usableRewrite(REWRITE)).toBe(REWRITE);
		expect(usableRewrite({ ...REWRITE, cta: ' ' })).toBeNull();
		expect(usableRewrite({ ...REWRITE, benefits: [] })).toBeNull();
		expect(usableRewrite(null)).toBeNull();
	});
});

describe('the language the author pastes in', () => {
	it('names a declared language other than Spanish, and nothing for Spanish or the unknown', () => {
		expect(pasteLanguage('en')).toBe('inglés');
		expect(pasteLanguage('pt-BR')).toBe('portugués');
		expect(pasteLanguage('es')).toBeNull();
		expect(pasteLanguage('')).toBeNull();
		expect(pasteLanguage('xx')).toBeNull();
	});

	it('puts the exception after the «todo en español» rule, so it is the last word', () => {
		const prompt = aboutPrompt('en');
		expect(prompt.lastIndexOf('va en inglés')).toBeGreaterThan(prompt.indexOf('Todo en español'));
		expect(aboutPrompt('es')).not.toContain('EXCEPCIÓN');
	});
});
