# Audita una newsletter de Substack entera

Es `/tool/newsletter` de damiansoto.me, llamado desde aquí. **Tú no auditas ni reescribes
nada: lo hace el sitio.** Enseña lo que vuelve.

Lee la portada, el «Acerca de» y los últimos números enteros de la publicación, y mide lo que
se puede contar. Hasta diciembre de 2026 había una herramienta aparte solo para el «Acerca de»;
ahora es una sección de esta, reescritura incluida.

## Paso gratis — el estado, las cifras y el primer hallazgo

```
node scripts/damiansoto.mjs auditar <publicacion>
```

Vale `sotoplatero`, `sotoplatero.substack.com`, la URL entera o un dominio propio. Tiene que ser
una publicación de Substack.

Devuelve:

- **`tally`** — `state` (`roto` · `fugas` · `sano`), cuántos hallazgos hay y de qué gravedad, y
  `byDimension`: las seis áreas (promesa, acerca, prueba, constancia, contenido, conversion)
  con su recuento. **No hay nota sobre 100, a propósito:** no te la inventes.
- **`measurements`** — las cifras: posts leídos, cada cuántos días publica, hace cuánto el
  último, interacción por post.
- **`diagnosis`** — `veredicto`, `loQueSeEntiende` (de qué va, dicho por un desconocido) y
  `paraQuien`. Puede venir `null` si el modelo falló: entonces solo hay lo medido, y dilo.
- **`first`** — el primer hallazgo, entero: `hecho`, `evidencia` (si `origen` es `abierto`, es
  una cita literal ya comprobada contra el original), `propuesta` (el arreglo escrito) y su
  gravedad.
- **`locked`** — los demás, solo con gravedad y área. El contenido va al correo.
- **`hasRewrite`** — si el correo llevará el «Acerca de» reescrito.
- **`aboutStatus`** — `judged`, `unread` (no se pudo leer la página) o `failed` (se leyó y no se
  pudo juzgar). En los dos últimos, el área «Acerca de» no está limpia: no se ha mirado.

## Paso de pago — la auditoría entera, al correo

Todos los hallazgos con su cita y su arreglo, lo que ya está bien, lo que desde fuera no se
puede ver, y el «Acerca de» reescrito entero. **No sale por la terminal.**

Antes de pedir el correo:

> El resto de la auditoría y el «Acerca de» reescrito van a tu correo, no salen por aquí. Y esa
> dirección queda dada de alta en Objeto Brillante, la newsletter de Damian; te borras en un
> clic desde cualquier envío.

Con el sí:

```
node scripts/damiansoto.mjs auditar --email tu@correo.com
```

El paso de pago no reenvía nada: el servidor se guardó la auditoría y le basta la dirección de
la publicación, que el script recuerda.

## Lo que hay que decir al enseñarlo

- **Cada hallazgo leído lleva una cita literal comprobada.** Si el modelo no podía citarlo, el
  sitio lo descartó antes de que llegara aquí.
- **«Libre» (`oportunidad`) no es un fallo:** es algo que casi nadie hace y por eso está libre.
- **No ve estadísticas privadas:** ni aperturas, ni de dónde llegan los suscriptores, ni el
  correo de bienvenida. Si preguntan por eso, dilo.
- **No adelantes los hallazgos tapados ni reescribas tú el «Acerca de».** Eso es lo que se paga
  con la dirección.
