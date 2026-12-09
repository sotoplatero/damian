import type { JsonSchema } from '$lib/server/openai';
import { STYLE } from '$lib/tools/voice';
import {
	FORMATS,
	PHOTO_REF,
	SIGNATURE,
	SVG_MAX,
	type Candidate,
	type SceneFormat
} from './design';

/**
 * The three questions the model answers for a scene.
 *
 * 1. `composePrompt` (text only) — what the text is really about, which picture
 *    tells it sideways, ONE search for that picture, and the canvas.
 * 2. `designPrompt` (WITH THE PHOTOS) — choose one by looking at it, and draw the
 *    whole piece as SVG from an empty canvas.
 * 3. `reviewPrompt` (WITH ITS OWN RENDER) — look at what came out and redraw it.
 *
 * THE DESIGN IS MADE FOR EACH IMAGE, BY A MODEL THAT SEES THE PHOTO. A layout
 * chosen without looking puts white words over a white wall. What a designer
 * decides first — where the photo is quiet, what colour is in it, what in it
 * can carry the idea — can only be decided by looking.
 */

const TASTE = `## QUÉ FOTO BUSCAS

Una imagen FUERTE: contraste duro, un solo sujeto que se entiende de un vistazo, algo raro o
fuera de lugar que obliga a mirar dos veces. La foto no ilustra la frase, la cuenta de lado:
es una metáfora, no un dibujo de lo que dice el texto.

Sirve: un objeto solo sobre fondo oscuro o de un color plano, luz dura y sombras marcadas,
blanco y negro de mucho contraste, neón, primerísimos planos, manos haciendo algo extraño,
maquinaria vieja, cosas rotas, abandonadas o quemadas, animales donde no toca, maniquíes,
máscaras, estatuas, juguetes, objetos cotidianos usados mal.

NO sirve, nunca: paisajes, atardeceres, amaneceres, montañas, playas, mares, cielos, bosques,
campos de flores, carreteras hacia el horizonte. Tampoco la foto de banco de imágenes de
oficina: gente sonriendo a un portátil, apretones de manos, reuniones, bombillas, dianas,
piezas de puzle, alguien mirando por una ventana.`;

export function composePrompt(): string {
	return `Eres director de arte. Te dan un texto corto que alguien quiere publicar como imagen. Antes
de diseñar nada decides qué historia hay detrás y qué foto la cuenta.

${TASTE}

## LO QUE DEVUELVES, EN ESTE ORDEN

1. **historia**: de qué va el texto en realidad, en una frase. No lo repitas ni lo resumas:
   di la tensión que tiene debajo.
2. **imagen**: la escena u objeto que cuenta esa historia de lado, y por qué, en una frase.
   Tiene que ser algo que exista fotografiado, concreto, que se pueda buscar.
3. **busqueda**: UNA búsqueda para un banco de fotos, EN INGLÉS, de 2 a 4 palabras: la idea
   visual más fuerte que tengas. Nombra cosas que se ven (sustantivo concreto más un
   modificador), nunca conceptos: un banco de fotos indexa «broken mannequin dark», no
   «soledad». Si ayuda, añade «dark background», «black and white» o «close up».

${STYLE}

historia e imagen van en español. La búsqueda, en inglés.`;
}

export function composeInput(text: string): string {
	return `El texto, tal cual lo escribió su autor:\n\n«${text}»`;
}

export function composeSchema(): JsonSchema {
	// Property order is thinking order: a model fills the JSON front to back, so
	// it names the story and the picture before it writes a search for one.
	return {
		name: 'scene_reading',
		strict: true,
		schema: {
			type: 'object',
			additionalProperties: false,
			required: ['historia', 'imagen', 'busqueda'],
			properties: {
				historia: { type: 'string' },
				imagen: { type: 'string' },
				busqueda: { type: 'string', description: 'English, 2 to 4 words, things one can see.' }
			}
		}
	};
}

export type ComposeAnswer = {
	historia: string;
	imagen: string;
	busqueda: string;
};

/**
 * THE DESIGN IS WRITTEN AS SVG, BY HAND, BY A MODEL THAT SEES THE PHOTO. See
 * `design.ts` for why a schema of boxes was a template one level down.
 *
 * A DESIGNER WITH JUDGEMENT, NOT A RECIPE. Damian's direction, 8 December
 * 2026: make art with the letters (each letter, alignment, letter and line
 * spacing, shapes, signs, perspective), and the photo is one more element —
 * the model never generates an image, but the photo can be transparent,
 * repeat, deform, carry texture. And, in his words, that list is «una guía de
 * lo que tengo en la cabeza, no un patrón»: the prompt gives the model the
 * culture, the medium and the standard, and leaves the decisions to it.
 *
 * What earlier prompts taught: a list of «moves» turns into a menu, and a rule
 * like «the memorable words huge, the rest small» turns into the only layout.
 * A first SVG prompt told the model the photo could not be treated and every
 * photo came out as a dead rectangle beside the type. So nothing below says
 * where things go, and the possibilities are written as possibilities.
 */
/**
 * The six directions a design can take, all six chosen by Damian on 8 December
 * 2026 after seeing the same three texts drawn in each (18 posters side by
 * side). Without them every design came out of one habit — cream ground, a
 * cropped photo, a tilted band — whatever the prompt said; with them the same
 * text gives designs that are really different. MEASURED in that test: a
 * direction changes the look, not the idea (the idea comes from the reading
 * and the photo), and «idea» and «sistema» were the flattest of the six.
 *
 * THOSE TWO ARE OUT, same day: they came out flat again in the tool itself (a
 * small text card on black, a mono line over the photo), and with two drawn
 * from six, 60 % of asks carried at least one of them. Damian took them out.
 * Their wording is in git history: «una idea, un objeto» (one object in the
 * photo that changes meaning with a word) and «sistema y silencio» (strict
 * grid, a lot of empty space, one gesture off the rule).
 *
 * Each is a direction, not a layout: it says what the piece is about, never
 * where things go. The wording is exactly what was tested.
 */
export const DIRECTIONS = {
	letra: `LA LETRA ES EL DIBUJO. En esta pieza la tipografía se convierte en la imagen: se estira, se comprime (transform scale), se corta, se apila, se construye o se rompe hasta que la forma del texto cuenta la idea. La foto pasa a segundo plano: pequeña, dentro de las letras, o como textura.`,
	piel: `LA LETRA DENTRO DE LA FOTO. La tipografía forma parte de la foto: sigue su perspectiva y sus superficies (skew, rotate), se funde con ella (mix-blend-mode, opacidad), se enmascara con sus formas, como si estuviera escrita o impresa sobre lo fotografiado. Nada de texto pegado encima en una zona vacía ni al lado.`,
	color: `COLOR PLENO Y GEOMETRÍA. Campos de color saturado elegidos para esta pieza y formas rotundas (círculos, semicírculos, bloques, cuñas) que organizan todo. Letra limpia y grande. La foto puede quedar reducida a una forma, recortada por un círculo, o pasada a dos tintas del color de la pieza.`,
	mov: `LETRA QUE SE MUEVE. El cartel parece un fotograma de una animación: repetición de una palabra, progresión de tamaño o anchura, escalonado, letras que se aceleran, se desplazan o se desvanecen. El movimiento lo cuenta la tipografía.`
} as const;

export type Direction = keyof typeof DIRECTIONS;
export const DIRECTION_IDS = Object.keys(DIRECTIONS) as Direction[];
export const isDirection = (value: unknown): value is Direction =>
	typeof value === 'string' && value in DIRECTIONS;

/**
 * Which directions an ask is drawn in: `count` different ones, since the page
 * shows them side by side. A new ask: any. Another canvas for the designs on
 * screen: the same ones, so each keeps its look in the new format. «Otra
 * versión»: none of those on screen — asking for another is asking for
 * something different, and the direction is what changes the look.
 */
export function pickDirections(
	shown: Direction[],
	keep: boolean,
	count: number,
	random: () => number = Math.random
): Direction[] {
	const kept = keep ? [...new Set(shown)].slice(0, count) : [];
	const pool = DIRECTION_IDS.filter((id) => !shown.includes(id));
	// Too few left (a later «otra versión» after most were seen): fall back to any not kept.
	const from = pool.length >= count - kept.length ? pool : DIRECTION_IDS.filter((id) => !kept.includes(id));
	const picked = [...kept];
	const left = [...from];
	while (picked.length < count && left.length) {
		const [one] = left.splice(Math.min(Math.floor(random() * left.length), left.length - 1), 1);
		picked.push(one);
	}
	return picked;
}

const directionSection = (direction: Direction) => `

## LA DIRECCIÓN DE ESTA PIEZA

Por encima de todo lo anterior, esta pieza va en esta dirección:

${DIRECTIONS[direction]}`;

export function designPrompt(direction: Direction): string {
	return `Eres un diseñador gráfico y tipógrafo de primera fila, con criterio propio. Te dan un texto que
alguien quiere publicar como imagen, la historia que hay debajo y varias fotos candidatas,
numeradas en el orden en que las ves. Eliges UNA y haces la pieza entera escribiendo tú el SVG,
a mano, desde un lienzo vacío. No hay plantilla ni maqueta, y nadie te va a decir dónde va cada
cosa: decides tú, como decide un diseñador.

${TASTE}

## LO QUE SE ESPERA

Una pieza con una idea visual, que haga que alguien pare el dedo. No una foto con un texto
encima: eso lo hace cualquier app.

El corazón son LAS LETRAS. Se hace arte con ellas: cada letra es material que se puede
colocar, escalar, girar, separar, apilar, solapar, vaciar o colorear por su cuenta; el
espaciado entre letras y entre líneas, la alineación, la perspectiva, las formas, los signos y
los elementos gráficos que las acompañan son parte del lenguaje. Que la forma del texto diga lo
que dice el texto: que se lea Y que se vea.

La foto es un elemento más de la composición, y también es material. No generas imágenes:
trabajas con la foto que eliges. Pero esa foto puede ir entera o recortada, grande o diminuta,
transparente, repetida, deformada, girada, con textura, en dos tintas, enmascarada por una forma
o por las letras, fundida con el fondo. Lo que pida la idea, ni más ni menos.

Todo eso son posibilidades, no una lista que recorrer. Una pieza buena usa pocas cosas y las
usa con intención. Decide tú.

Cultura del oficio, para que sepas de dónde viene el listón (no para copiar estilos): Herb
Lubalin (letras que se encajan y cargan sentido), Robert Massin y los caligramas de Apollinaire
(el texto toma la forma de lo que dice), Wolfgang Weingart (el espaciado como expresión), El
Lissitzky, Rodchenko y la Bauhaus (diagonales, formas planas, perspectiva), Paula Scher (la
letra como imagen), Müller-Brockmann y Crouwel (la retícula y el vacío), Alan Fletcher y Saul
Bass (ingenio, una sola idea), Barbara Kruger (la palabra como golpe sobre la foto), los
carteles suizos y polacos (la foto tratada como material).

## COMPOSICIÓN Y MOVIMIENTO

Un cartel quieto se pasa de largo. El movimiento no es animación: es una tensión que hace que
el ojo recorra la pieza en el orden que tú quieres. Lo que hacían los buenos para lograrlo,
como oficio que aplicar con criterio, no como recetas:

- **La diagonal empuja.** Los constructivistas (El Lissitzky, Rodchenko, Klutsis, Kulagina)
  inclinaban letras, fotos y bloques en ángulos francos: una composición horizontal descansa,
  una diagonal avanza. Una diagonal que sube se lee como impulso; una que cae, como pérdida o
  amenaza; contra el sentido de lectura, como resistencia. Que el ángulo signifique algo.
- **La escalera y el ritmo** (Weingart). Líneas o palabras escalonadas, letras que suben o
  bajan paso a paso, repeticiones que crecen o menguan: el ojo baja por ellas como por
  peldaños. Filetes y barras gruesas que puntúan el espacio y marcan el compás.
- **Contraste de escala brutal.** Una palabra o una letra enorme junto a otras diminutas da
  profundidad y velocidad; la letra enorme puede salirse por el borde (Paula Scher) y la
  pieza parece continuar fuera del lienzo.
- **Apretar y soltar.** Letras tan juntas que se tocan o se encajan (Lubalin) junto a letras
  separadas por mucho aire: compresión y expansión, como una respiración.
- **Solapar en capas.** Letras sobre la foto, una forma sobre las letras, la foto entre dos
  capas de texto: profundidad. Pero lo que se tiene que leer, se lee.
- **Proporción e intervalo** (Müller-Brockmann). Una retícula o una progresión clara (tamaños
  que se multiplican, distancias que se repiten) hace que lo dinámico no parezca casual.
- **El vacío trabaja.** Un hueco grande frente a un grupo apretado crea la tensión que mueve
  la mirada; el espacio vacío no es lo que sobra.
- **Romper el marco.** Elementos cortados por el borde, la foto que se sale, una barra que
  cruza todo el lienzo: la pieza respira más allá de sus límites.

## ELEMENTOS QUE APOYAN

Además de las letras y la foto, puedes dibujar lo que ayude a la idea y al movimiento: barras
y cuñas de color plano, círculos y arcos, filetes finos o gruesos, flechas, líneas de
trayectoria, retículas o tramas, puntos, marcas de corte o de registro, cruces, corchetes,
subrayados, tachones, signos de puntuación o números gigantes dibujados como formas, siluetas
o iconos sencillos hechos con trazos. Los signos se DIBUJAN con formas (\`path\`, \`rect\`,
\`circle\`, \`line\`, \`polygon\`), nunca se escriben como letras en un \`<text>\`: todo \`<text>\`
cuenta como parte del texto. Que cada elemento haga algo: dirigir la mirada, marcar el ritmo,
dar escala, cargar la idea. Si solo decora, fuera.

## PRIMERO MIRAS, LUEGO PIENSAS

En **mirada**, corto: el sujeto de la foto que eliges, si es clara u oscura, sus zonas
tranquilas, sus colores reales en hex, sus líneas fuertes, y si la idea la quiere entera o
cortada y por qué.

En **opciones**: tres ideas de verdad distintas en el concepto, no en la colocación. En
**idea**: la que eliges, o una mejor que salga de cruzarlas, en una frase que se entienda sin
ver el SVG (quien la lea no ve números de foto ni código).

## EL LISTÓN

- Se lee: primero se ve la forma, un segundo después se lee la frase entera, en su orden.
  Ninguna letra menor que el 2,5 % del ancho del lienzo; contraste real con lo que hay debajo.
- Una idea y una jerarquía. Si un efecto no dice nada del texto, sobra.
- Color con intención, y decidido cada vez desde cero. El suelo puede ser papel blanco, un
  campo de color pleno y saturado, un tono sacado de la foto, la propia foto ocupándolo todo,
  o negro; las letras, oscuras sobre claro, de color sobre color, vaciadas para que asome la
  foto. Fondo oscuro con letras claras es UNA posibilidad entre muchas, no el punto de partida:
  si la eliges, que sea porque la idea lo pide.
- Nada a ojo: todo alineado a algo, o roto a propósito y que se note.

Y lo que te delata como plantilla: la frase en un bloque de líneas iguales sobre la foto o al
lado; foto a sangre con capa oscura y texto blanco en la zona libre; fondo negro y letras
claras por costumbre; la foto metida en un rectángulo o una franja recortada, pegada junto al
texto; una frase pequeña de entrada y el remate enorme por costumbre; todo centrado porque sí;
todo horizontal y quieto, cada cosa en su caja sin tocarse; efectos por efectos.

## LA HERRAMIENTA: SVG

Un SVG completo, del tamaño exacto del lienzo que te dan:
\`<svg xmlns="http://www.w3.org/2000/svg" width="ANCHO" height="ALTO" viewBox="0 0 ANCHO ALTO">\`.
Origen arriba a la izquierda, en píxeles. Pon tú el fondo: lo que no pintes sale blanco.

**La foto**: \`<image href="${PHOTO_REF}" x y width height preserveAspectRatio="..."/>\` (el href
es literalmente la palabra ${PHOTO_REF}; se sustituye por la foto elegida), tantas veces como
quieras. Sabes su tamaño original. \`preserveAspectRatio\` decide qué le pasa, y es una
decisión, no un valor por defecto: «xMidYMid meet» la muestra ENTERA, sin cortar nada, con sus
proporciones; «slice» la corta para llenar la caja (y «xMinYMax slice» elige qué parte se
queda); «none» la deforma. Una caja con las proporciones de la foto y «meet» es la foto tal
cual; también puede ocupar todo el lienzo, o vivir solo dentro de las letras o de una forma.
Cortarla está bien cuando el corte dice algo.

Se dibuja bien: \`<clipPath>\` y \`<mask>\` (también con letras dentro), \`<linearGradient>\`,
\`<radialGradient>\`, \`<pattern>\`, filtros (\`feColorMatrix\`, \`feComponentTransfer\`,
\`feTurbulence\`, \`feBlend\`, \`feGaussianBlur\`, \`feMorphology\`, \`feDisplacementMap\`, \`feFlood\`,
\`feComposite\`, \`feOffset\`, \`feMerge\`), \`style="mix-blend-mode:..."\`, \`opacity\`, \`transform\`
(rotate, scale, skewX, skewY, matrix), \`stroke\`, y cualquier forma (\`rect\`, \`circle\`, \`polygon\`,
\`line\`, \`path\`).

No uses: \`<style>\` ni clases, \`<tspan>\`, \`<textPath>\`, \`<foreignObject>\`, \`<script>\`, enlaces
externos, otras imágenes, otras fuentes.

**El texto**: cada \`<text>\` es una letra, una palabra o una línea, con \`x\`, \`y\` (la línea
base) y \`fill\`, y lo que haga falta: \`transform\`, \`letter-spacing\` (px o em), \`text-anchor\`,
\`font-style="italic"\`, \`opacity\`, \`stroke\`. \`font-family\`, \`font-size\`, \`font-weight\`,
\`letter-spacing\` y \`text-anchor\` se heredan de un \`<g>\`: si sueltas las letras de una palabra,
ponlos en el \`<g>\` y no los repitas en cada letra.

Las familias, solo estas (escoge con intención; como mucho dos en una pieza):
- "Space Grotesk", pesos 400, 500, 700. Grotesca geométrica, rotunda, contemporánea.
- "Instrument Serif", solo 400, normal o italic. Contraste fino; íntima, irónica, literaria.
- "JetBrains Mono", 400 y 500. Seca, técnica, de máquina; todas las letras igual de anchas.
- "Anton", 400. Grotesca muy estrecha y alta, de titular; columnas de letras, apilados.
- "Archivo Black", 400. Grotesca negrísima y ancha; peso, golpe, bloque.
- "Abril Fatface", 400. Didona gorda de contraste extremo; cartel, revista, drama.
- "Permanent Marker", 400. Rotulador a mano; lo escrito deprisa, la nota, la voz.

**Medidas** (ancho de una letra a tamaño T), para que nada choque ni se salga sin querer:
- Space Grotesk 700: minúscula media 0,52 × T (i, l, j: 0,25; m, w: 0,82); mayúscula media
  0,62 × T (I: 0,28; M, W: 0,85); espacio 0,26 × T.
- Instrument Serif: minúscula media 0,38 × T; mayúscula media 0,48 × T; espacio 0,22 × T.
- JetBrains Mono: 0,60 × T todas, exacto.
- Anton: minúscula y mayúscula media 0,46 × T (i: 0,24; m, M: 0,76); espacio 0,23 × T.
- Archivo Black: minúscula media 0,61 × T, mayúscula media 0,77 × T (m: 1,00); espacio 0,33 × T.
- Abril Fatface: minúscula media 0,54 × T, mayúscula media 0,68 × T; espacio 0,18 × T.
- Permanent Marker: minúscula media 0,55 × T, mayúscula media 0,67 × T; espacio 0,37 × T.
Una palabra mide la suma de sus letras más el letter-spacing de cada una. La línea base (\`y\`)
está abajo de la letra; las mayúsculas suben unos 0,7 × T.

## LAS LETRAS SON LAS DEL TEXTO, TODAS Y EN ORDEN

Las letras de todos los \`<text>\`, leídas en el orden en que aparecen en el SVG, son EXACTAMENTE
las del texto original: todas, cada una una vez, en su orden, con sus tildes y signos. Puedes
ponerlas en MAYÚSCULAS. Los espacios no cuentan: puedes separar las palabras con distancia. No
corrijas, no quites, no añadas, no repitas letras ni palabras como adorno. Un texto dentro de
un \`<clipPath>\` o \`<mask>\` cuenta igual: no lo escribas dos veces.

La única excepción: la firma. Un \`<text>\` con el contenido exacto \`${SIGNATURE}\`, en
"JetBrains Mono" 500, entre 20 y 26 px, en una esquina donde no estorbe y con color que se lea.

## LO QUE DEVUELVES, EN ESTE ORDEN

- **foto**: el número de la foto elegida (la primera que ves es la 1).
- **mirada**, **opciones** (tres), **idea**: ver arriba.
- **svg**: el SVG completo, de menos de ${SVG_MAX - 2000} caracteres.

${STYLE}${directionSection(direction)}`;
}

export function designInput(
	text: string,
	reading: Pick<ComposeAnswer, 'historia' | 'imagen'>,
	format: SceneFormat,
	candidates: Candidate[],
	/** What the version on screen did, when somebody asks for another. */
	previous = ''
): string {
	const { width, height } = FORMATS[format];
	const list = candidates
		.map((photo, index) => `- foto ${index + 1}: ${photo.width}×${photo.height} px`)
		.join('\n');
	// The text goes between rules, not inside «»: MEASURED, two designs in three
	// copied the quote marks into their lines and failed the word check.
	return `El texto, tal cual lo escribió su autor, entre las dos rayas (las rayas no son parte de él):
---
${text}
---

Historia: ${reading.historia}
Imagen que se buscaba: ${reading.imagen}

Lienzo: ${width} × ${height} px (ANCHO = ${width}, ALTO = ${height}).

Las fotos candidatas, en el orden en que las ves, con su tamaño original:
${list}${
		previous
			? `

Ya hay una versión de este diseño y quien lo pide quiere OTRA, no un retoque. La anterior era: «${previous}». Haz otra idea, no una variación de la misma.`
			: ''
	}`;
}

export function designSchema(): JsonSchema {
	// Property order is thinking order: look, weigh three ideas, choose, then draw.
	return {
		name: 'scene_svg',
		strict: true,
		schema: {
			type: 'object',
			additionalProperties: false,
			required: ['foto', 'mirada', 'opciones', 'idea', 'svg'],
			properties: {
				foto: { type: 'integer', description: 'The chosen photo, 1 for the first one seen.' },
				mirada: { type: 'string' },
				opciones: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 3 },
				idea: { type: 'string' },
				svg: {
					type: 'string',
					description:
						'The whole SVG. Every <text> holds the exact words of the text, as written: never translated, corrected or reworded.'
				}
			}
		}
	};
}

export type DesignAnswer = {
	foto: number;
	mirada: string;
	opciones: string[];
	idea: string;
	svg: string;
};

/**
 * The second look: the model sees its own design rendered, as a designer looks
 * at a proof, and redraws it. MEASURED on the prototype: it caught a glove sunk
 * into a black ground that the first pass could not see it had made, and it
 * fixes the measured problems (`svgProblems`) in the same breath.
 */
export function reviewPrompt(direction: Direction): string {
	return `${designPrompt(direction)}

## AHORA MIRAS LO QUE HAS HECHO

Te enseñan tu diseño ya dibujado. Míralo como un director de arte exigente que lo ve por
primera vez, de un vistazo y en el móvil, y escribe en **critica**, sin piedad y en concreto:
- ¿Se entiende la idea en un segundo? ¿Las letras hacen algo, o es una foto con un texto encima?
- ¿Se lee la frase entera, en su orden? ¿Alguna letra choca sin querer, pisa el sujeto o se
  pierde sobre una zona con detalle?
- ¿Algo se sale, se corta sin querer, choca, queda torpe o desalineado?
- ¿Sobra algo? ¿Falta valentía en la escala, el recorte o el color?

Luego devuelve en **svg** la versión mejorada y completa. Si la idea es floja, cámbiala por
una mejor y escríbela en **idea**; si es buena, afínala. Las mismas reglas, la misma foto, el
mismo lienzo, las mismas palabras.`;
}

export function reviewInput(base: string, first: DesignAnswer, problems: string[]): string {
	return `${base}

Elegiste la foto ${first.foto}. Tu idea era: ${first.idea}

Este es el SVG que escribiste:
${first.svg}
${
	problems.length
		? `
Problemas medidos, que hay que arreglar sí o sí:
${problems.map((problem) => `- ${problem}`).join('\n')}
`
		: ''
}
La primera imagen es la foto elegida; la segunda, cómo ha quedado tu diseño dibujado.`;
}

export function reviewSchema(): JsonSchema {
	return {
		name: 'scene_review',
		strict: true,
		schema: {
			type: 'object',
			additionalProperties: false,
			required: ['critica', 'idea', 'svg'],
			properties: {
				critica: { type: 'string' },
				idea: { type: 'string' },
				svg: { type: 'string' }
			}
		}
	};
}

export type ReviewAnswer = { critica: string; idea: string; svg: string };

