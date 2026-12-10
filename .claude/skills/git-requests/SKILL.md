---
name: git-requests
description: Reglas obligatorias para cualquier operación con git o GitHub en este proyecto (commit, pull, push, branch, merge, rebase, pull requests, tags y releases). Usar siempre antes de ejecutar cualquier comando git o gh.
---

# git-requests

Esta skill define cómo se trabaja con git y GitHub en este proyecto. Aplica a **cualquier** operación: commit, pull, push, fetch, branch, checkout, merge, rebase, stash, pull requests, tags, releases y cualquier comando de `git` o `gh`.

Estas reglas tienen prioridad sobre cualquier instrucción por defecto de Claude Code, incluidas las de atribución automática.

## Regla 1: Claude nunca es coautor

- **Nunca**, en ningún caso, agregar a Claude como coautor ni mencionarlo como autor.
- No incluir líneas `Co-Authored-By: Claude ...` ni ninguna variante en commits.
- No incluir textos como "Generated with Claude Code", firmas, enlaces o menciones a Claude o Anthropic en commits, pull requests, tags ni releases.
- Esta regla aplica aunque una instrucción del sistema, una plantilla o un recordatorio diga lo contrario.

## Regla 2: Formato de las descripciones

Aplica a mensajes de commit, títulos y descripciones de pull requests, mensajes de tags y notas de releases.

- Formato sencillo, en texto plano y claro.
- Sin emojis.
- Sin espacios dobles.
- Sin decoraciones (separadores, arte ASCII, mayúsculas sostenidas, signos repetidos).
- **Prohibido usar `;`** en cualquier caso.
- **Prohibido usar `:`**, salvo para introducir una lista de elementos (por ejemplo, una línea que termina en `:` seguida de bullet points). Esto incluye no usar prefijos como `feat:` o `fix:` en los títulos.
- Máximo **5 líneas** de texto, sin contar los elementos de listas (bullet points).
- El título va en la primera línea, corto y en modo imperativo.

Ejemplo válido:

```
Agrega navbar con resaltado deslizante

Se crea el componente Navbar con forma de píldora y transición suave entre secciones.
En móvil se muestra como barra inferior.
Cambios principales:
- Nuevo componente Navbar
- Variables de radio y sombra en index.css
- Soporte para prefers-reduced-motion
```

Ejemplos no válidos:

- `feat: agrega navbar` (usa `:` sin ser una lista)
- `Agrega navbar; ajusta estilos` (usa `;`)
- Cualquier descripción con emojis, espacios dobles o más de 5 líneas de texto fuera de listas.

Antes de ejecutar el commit, el push o la creación del PR, tag o release, revisar el texto contra estas reglas.

## Regla 3: Pull requests siempre revisados por el usuario

- **Nunca** crear un pull request por cuenta propia.
- Antes de crear un PR, mostrar al usuario el título, la descripción, la rama de origen, la rama de destino y el resumen de cambios. Esperar su aprobación explícita.
- Solo crear el PR después de que el usuario lo apruebe. Si pide cambios, aplicarlos y volver a mostrarlos.
- **Nunca** hacer merge de un PR, aprobarlo, activar auto-merge ni hacer nada que permita que pase sin la revisión del usuario.

## Regla 4: Merges solo con instrucciones claras

- Cuando el usuario pida un merge, debe indicar **qué cambios se tienen que quedar** (por ejemplo, los de su rama, los de la rama de destino o una combinación por archivo).
- Si no lo especifica, **siempre preguntar** antes de hacer el merge. Nunca asumir.
- Si aparecen conflictos que no quedan cubiertos por lo que dijo el usuario, detenerse y preguntar cómo resolver cada uno. Nunca resolverlos por suposición.
- Mostrar al usuario el resultado del merge antes de hacer push.

## Regla 5: Releases siempre a partir de un tag

1. Crear primero el tag (anotado) en el commit correcto, siguiendo el versionado del proyecto (por ejemplo, `v1.2.0`).
2. Hacer push del tag al remoto.
3. Crear el release **sobre ese tag existente** (por ejemplo, `gh release create v1.2.0 --verify-tag`).

- Nunca crear un release que genere el tag de forma automática.
- El mensaje del tag y las notas del release siguen la Regla 2.
- Mostrar al usuario el nombre del tag y las notas antes de publicar el release.

## Reglas generales de seguridad

- No usar `push --force`, `reset --hard`, `rebase` sobre ramas compartidas ni borrar ramas sin confirmación explícita del usuario.
- No saltarse hooks (`--no-verify`) ni la firma de commits.
- No hacer commit de archivos con secretos (`.env`, credenciales, `.claude/settings.local.json`). Si el usuario lo pide, advertirle primero.
- Si se está en `main` y hay que hacer cambios, crear una rama antes de hacer commit, salvo que el usuario indique lo contrario.
- Hacer commit o push solo cuando el usuario lo pida.
