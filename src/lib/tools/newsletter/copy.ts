/**
 * The strings /tool/newsletter shows on screen — AND the section labels the
 * emailed report reuses. report.ts imports this same object on purpose: the
 * screen and the email must name the same blocks the same way. Before this was
 * shared, the screen said «De qué va tu newsletter» and the email «Lo que se
 * entiende», and they read as two different reports.
 *
 * It used to live in src/lib/content/tool-newsletter.md and travel through
 * frontmatter parsing; strings in one module turned out simpler.
 *
 * THERE IS NO SCORE KEY, deliberately: any aggregate number over the findings
 * gets worse as discovery improves, and it drifted 37 points from the
 * hand-written reference audit (not in this repo — it names a real publication
 * and the repo is public; ask Damian for it). The long version lives in
 * `tally`, in ./rules.ts.
 */
export const copy = {
	urlPlaceholder: 'tunewsletter.substack.com',
	/** El nombre accesible del campo: el placeholder es un ejemplo, no una etiqueta. */
	urlFieldLabel: 'La dirección de la publicación en Substack',
	urlButton: 'Evaluar',
	urlScanning: 'Leyendo...',
	restart: 'Probar con otra',

	/* The state. */
	readLine: 'Auditado {site}.',
	stateNote:
		'Ordenado por gravedad, no por dimensión: lo de arriba es lo que más cuesta dejar sin arreglar.',

	/* The measured figures. */
	labelPosts: 'Posts',
	labelEvery: 'Cada',
	labelLast: 'Último',
	labelEngagement: 'Interacción',

	/* The share-preview card. */
	labelCard: 'Así te ve quien comparte tu enlace',
	cardNoImage: 'Sin imagen: la tarjeta sale como un enlace de texto pelado',
	cardNoName: '(sin nombre)',
	cardNoTagline: '(sin subtítulo: aquí no sale nada)',

	/* The judgement blocks. */
	labelAudience: 'Para quién escribes',
	audienceNote:
		'Esto sale solo de lo que enseñas. Si no es a quien tenías en la cabeza, el problema no es el lector.',
	labelNiche: 'De qué va tu newsletter',

	/* The first finding, the only one shown whole. {total} is the finding count. */
	labelFirst: 'El primero de {total}',
	labelFix: 'Cómo se arregla',

	/*
	 * What each area covers, printed beside its count. This is what makes the
	 * audit read as complete: «Promesa — nada que señalar» means nothing unless
	 * it says what was looked at. Keep it true to RULES in rules.ts and to the
	 * About criteria in about.ts: a scope that names something no rule or pass
	 * looks at is a lie with a tick next to it.
	 */
	dimensionScope: {
		promesa: 'nombre, subtítulo, frecuencia declarada, remitente, descripción en Google',
		acerca: 'de qué va, para quién, qué gana, por qué creerte, qué llega y cada cuánto',
		prueba: 'biografía, foto, testimonios, recomendaciones, lo que se lee sin pagar',
		constancia: 'ritmo de publicación, huecos, último envío, longitud',
		contenido: 'los números enteros, títulos, subtítulos, imágenes, interacción',
		conversion: 'botones, llamadas dentro de los posts, logo, color, secciones, buscadores'
	},

	/*
	 * What no audit from outside can see. Said out loud instead of skipped:
	 * the reader should know which half of their newsletter this did NOT judge.
	 * The welcome email is the one the research cites most after the About page.
	 */
	labelBlind: 'Lo que desde fuera no se ve',
	blindSpots: [
		'El correo de bienvenida: es privado, y es lo más citado después del «Acerca de». Que diga qué llega y cada cuánto, enlace tus dos o tres mejores números y pida una respuesta.',
		'Tus aperturas y tus clics.',
		'De dónde llegan tus suscriptores, y qué posts los traen. Un post con muchos «me gusta» no es el que más suscriptores convierte.',
		'Qué post tienes fijado en la portada.'
	],
	aboutUnread: 'Tu «Acerca de» no se ha podido leer, así que esta vez queda fuera.',
	aboutFailed: 'Tu «Acerca de» se ha leído pero esta vez no se ha podido juzgar.',
	/* When the model pass failed and only the measured half stands. */
	unreadIssues:
		'Esta vez no he podido leer tus números enteros: lo de abajo es solo lo que se mide. «Nada que señalar» en contenido quiere decir que no lo he leído, no que esté bien.',

	/* The About rewrite, a section of the emailed report. */
	labelRewrite: 'Tu «Acerca de», reescrito',
	rewriteNote:
		'No lo pegues tal cual: léelo en voz alta y cambia dos frases para que suene a ti.',
	/** Appended to `rewriteNote` only when the rewrite carries a «[añade aquí…]». */
	rewriteBrackets: 'Los corchetes son pruebas que tu página no enseñaba y que no me voy a inventar: ponlas tú.',

	/* What stays covered. {rest} is how many. */
	labelLocked: 'Los otros {rest}',

	/* The gate. {rest} and {quickWins} are numbers; {about} is `gateAbout` or nothing. */
	gateAbout: ', y tu «Acerca de» reescrito entero, listo para pegar',
	gateTitle: 'Con su arreglo escrito, uno por uno',
	gateBody:
		'Te mando la auditoría entera por correo: los {rest} hallazgos que quedan, cada uno con la cita de dónde lo he visto y el arreglo escrito{about}. {quickWins} se hacen hoy mismo.',
	gateBodyClean:
		'No he encontrado nada más, y eso ya es raro. Te mando la auditoría entera de todas formas{about}. Dame tu correo.',
	gatePlaceholder: 'tu@email.com',
	gateButton: 'Mándamelo',
	gateSending: 'Enviando...',
	sentTitle: 'Va para tu correo',
	sentBody: 'El informe completo, enviado. Si en un par de minutos no lo ves, mira en spam.',

	/* Errors. */
	errorUnreadable: 'No he podido leer esa dirección. Tiene que ser una publicación de Substack.',
	errorDisposable:
		'Eso es un buzón de usar y tirar. Dame uno de verdad, que es donde te mando el informe.',
	errorInvalidEmail: 'Ese email no parece válido.',
	errorSendFailed: 'No he podido enviarte el correo. Inténtalo otra vez.',
	errorRateLimit: 'Has evaluado unas cuantas ya. Espera un rato y vuelve.',
	errorGeneric: 'Algo ha fallado por mi parte. Inténtalo otra vez.',
	errorOffline: 'No se pudo conectar. Revisa tu conexión.'
};
