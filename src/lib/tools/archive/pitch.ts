import type { ArchivePost } from '$lib/server/substack-archive';
import type { ToolPitch } from '$lib/tools/pitch';
import { analyze, type Analysis } from './analysis';
import { BODY_CAP, minutesPhrase } from './export';

/**
 * The archive tool's pitch: what sits under its form for whoever arrives cold.
 * See `ToolPitch` for the order and for what is deliberately absent.
 */

/**
 * THE EXAMPLE IS A REAL RUN, not a mock-up. These are Objeto Brillante's own
 * posts — Damian's publication, so nobody else's writing is republished here —
 * as `/api/v1/archive` returned them on 21 October 2026, cut to the fields the
 * analysis reads. The analysis below is computed from them with the same
 * function the tool runs, so the example cannot drift from what the tool does:
 * if the ranking rule changes, the example changes with it.
 *
 * It is a snapshot ON PURPOSE. Fetching it live would put a Substack request on
 * every page view, and a page whose example moves under the reader's eyes reads
 * as a demo, not as evidence. Refreshing it is re-running the walk and pasting.
 * Columns: title, slug, date, words, likes, comments, restacks. All free, all
 * newsletter issues, no sections.
 */
const SNAPSHOT_AT = new Date('2026-10-21T12:00:00.000Z');
const SNAPSHOT_PUB = {
	name: 'Objeto Brillante',
	origin: 'https://sotoplatero.substack.com',
	createdAt: '2026-06-10T01:57:08.139Z'
};
const SNAPSHOT: [string, string, string, number, number, number, number][] = [
	["Cómo suscribirte a newsletters que no vas a leer sin llenar tu Gmail.", "como-suscribirte-a-newsletters-que", "2026-10-21T04:58:34.374Z", 768, 0, 0, 0],
	["Empieza por algo pequeño que puedas terminar hoy con Claude", "7-minutos-para-construir-tu-primera", "2026-10-10T07:40:42.722Z", 1166, 0, 0, 1],
	["No pierdas el tiempo eligiedo fecha y hora para cada nota de Substack", "no-pierdas-el-tiempo-eligiedo-fecha", "2026-10-04T11:39:16.136Z", 843, 4, 2, 0],
	["Construye el Sistema Operativo de tu Newsletter", "sistema-operativo", "2026-09-18T02:04:02.060Z", 625, 4, 3, 0],
	["Chatea con tu Substack en vez de mirar gráficos. StackChat", "chatea-con-tu-substack-en-vez-de", "2026-09-13T03:50:08.353Z", 842, 4, 0, 0],
	["Me hice PlotStack: una herramienta para ver las estadísticas de Substack sin descargar CSV", "plotstack-dashboard-estadisticas-substack", "2026-09-05T11:54:29.300Z", 889, 11, 5, 3],
	["Cómo dejar de preguntar lo que ya sabes", "como-dejar-de-preguntar-lo-que-ya", "2026-08-29T15:43:50.584Z", 1823, 1, 0, 2],
	["La forma más inteligente de aprender a escribir un Newsletter", "la-forma-mas-inteligente-de-aprender", "2026-08-15T14:08:46.592Z", 1588, 9, 5, 2],
	["Escribir con IA es un sistema.", "escribir-con-ia-no-es-un-prompt-es", "2026-08-08T13:16:58.407Z", 1177, 6, 2, 5],
	["La herramienta que necesitas no existe", "no-necesitas-un-curso-necesitas-un", "2026-08-02T03:59:09.805Z", 1294, 0, 0, 0],
	["No necesitas ser el primero en Google", "no-necesitas-ser-el-primero-en-google", "2026-07-25T17:05:19.883Z", 3228, 4, 4, 1],
	["Los leads que te venden por $500 cuestan 45 centavos", "de-donde-salen-los-leads-que-todos", "2026-07-18T04:27:59.900Z", 2676, 3, 1, 5],
	["12 skills que ya existen para escribir con IA", "no-necesitas-un-prompt-mejor-solo", "2026-07-11T04:01:38.043Z", 1085, 1, 0, 0],
	["SKILL: convierte esta carpeta en mi newsletter", "prompt-convierte-esta-carpeta-en", "2026-07-04T10:59:53.310Z", 1132, 1, 0, 3],
	["Cómo crear videos 360 de un producto a partir una foto", "vende-videos-360-de-producto-por", "2026-06-29T05:01:10.229Z", 1311, 0, 0, 3],
	["Cómo construir un newsletter de $3,000/mes trabajando 15 minutos a la semana", "como-construir-un-imperio-de-newsletters", "2026-06-26T05:37:00.925Z", 2215, 46, 12, 7],
	["Convierte tu trabajo aburrido en negocio.", "el-trabajo-aburrido-que-dominas-puede", "2026-06-22T14:38:52.124Z", 1553, 1, 0, 3],
	["Cada semana un objeto brillante. Cada semana un negocio.", "cada-semana-un-objeto-brillante", "2026-06-10T11:15:04.449Z", 609, 0, 0, 2]
];

function toPost([title, slug, date, words, reactions, comments, restacks]: (typeof SNAPSHOT)[number]): ArchivePost {
	return {
		title,
		subtitle: '',
		slug,
		date,
		audience: 'everyone',
		type: 'newsletter',
		words,
		reactions,
		comments,
		childComments: 0,
		restacks,
		coverImage: '',
		sectionName: ''
	};
}

export const EXAMPLE: { analysis: Analysis; origin: string } = {
	// Non-null by construction: 18 dated posts with figures. The test pins it.
	analysis: analyze(SNAPSHOT.map(toPost), SNAPSHOT_PUB.createdAt, SNAPSHOT_AT)!,
	origin: SNAPSHOT_PUB.origin
};

export const PITCH: ToolPitch = {
	example: {
		title: 'Así queda con mi newsletter.',
		mark: 'mi newsletter',
		intro:
			'Objeto Brillante tal como estaba el 21 de octubre de 2026. Es la herramienta corriendo sobre lo mío, no un dibujo.'
	},
	contents: {
		title: 'Te llevas tres cosas.',
		mark: 'tres cosas',
		intro: 'En un zip con un solo markdown dentro, que es lo que mejor se come un modelo.',
		rows: [
			{
				name: 'Lo que le funcionó',
				text: 'Los posts que doblaron lo normal de su momento, con el cálculo a la vista.'
			},
			{
				name: 'El índice entero',
				text: 'Cada entrada con su fecha, sus likes, sus comentarios y sus restacks.'
			},
			{
				name: 'Los posts, en un archivo',
				text: `Enteros y en markdown, uno detrás de otro. Los ${BODY_CAP} más recientes de entrada, que en una newsletter semanal es el último año, y todos si los pides.`
			}
		]
	},
	method: {
		title: 'Cada post contra los suyos, no contra todo el archivo.',
		mark: 'no contra todo el archivo.',
		points: [
			'Un post de hace tres años se escribió para mucha menos gente. Contarlo contra lo de hoy es medir el crecimiento, no el post. Por eso cada uno se compara con los que publicó alrededor.',
			'Para destacar tiene que doblar lo normal de su momento y pasarlo por al menos diez interacciones. Si ninguno lo hace, lo digo: «ningún post se despega» también es una respuesta.',
			'Los de pago, los de la última semana y los que traen fecha de un archivo importado se quedan fuera. Los tres torcerían la cuenta.',
			'No hay ningún modelo de por medio. Son las cifras que Substack ya enseña en público, contadas.'
		],
		refusalsTitle: 'Para qué no sirve',
		refusals: [
			'Para bajar tu propia newsletter. Substack ya te la exporta desde los ajustes de tu publicación.',
			'Para leer posts de pago. De esos solo llega lo que se ve sin estar suscrito.',
			'Para publicar lo que bajes como si fuera tuyo. Lo escribió quien lo escribió, y el archivo lo dice en la primera línea.'
		]
	},
	faq: {
		title: 'Lo que te estarás preguntando.',
		mark: 'preguntando',
		rows: [
			{
				name: '¿Cuánto cuesta?',
				text: 'Nada. A cambio, el email que dejas te suscribe a Objeto Brillante, mi newsletter. Es una descarga por dirección.'
			},
			{
				name: '¿Cuánto tarda?',
				text: `El análisis sale en cuanto llega el índice, en segundos. Los posts van uno a uno, al ritmo que Substack permite: ${BODY_CAP} son ${minutesPhrase(BODY_CAP)}.`
			},
			{
				name: '¿Y si cierro la pestaña?',
				text: 'Se pierde lo que llevaba. El archivo se arma en tu navegador, así que tiene que seguir abierto hasta el final. Al acabar también te lo mando por correo.'
			},
			{
				name: '¿Sirve para cualquier newsletter?',
				text: 'Para cualquiera de Substack que sea pública, también las que tienen dominio propio.'
			}
		]
	},
	close: {
		title: 'Pega una dirección. Mira qué le funcionó.',
		mark: 'Mira qué le funcionó.',
		text: 'La newsletter que quieras estudiar, de Substack y pública. El análisis sale en segundos; el archivo, mientras lees.'
	}
};
