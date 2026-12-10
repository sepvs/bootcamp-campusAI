---
name: reporte-cambios
description: Genera un reporte breve en Markdown de los cambios que un agente hizo en el proyecto (archivos creados, modificados o borrados, qué cambió y qué conviene revisar) y lo guarda en la carpeta reportes/ para consultarlo después. Úsala cuando el usuario pida "reporte de cambios", "resumen de lo que hizo el agente", "qué cambió", "/reporte-cambios", o al terminar una tarea si pide dejar constancia.
argument-hint: "[rango git opcional, p. ej. HEAD~3..HEAD o main..mi-rama]"
---

# Reporte de cambios

Tu trabajo es **documentar** cambios, no modificarlos. No edites, reviertas ni hagas commit de ningún archivo del proyecto; lo único que escribes es el archivo del reporte.

## 1. Determinar qué cambios reportar

Argumento recibido: `$ARGUMENTS`

- **Si hay argumento**: trátalo como un rango o referencia de git (`HEAD~3..HEAD`, `main..feature`, un hash). Usa `git diff --stat <rango>`, `git diff <rango>` y `git log --oneline <rango>`.
- **Si no hay argumento**: reporta los cambios sin commit:
  - `git status --porcelain` (incluye archivos nuevos sin seguimiento)
  - `git diff HEAD --stat` y `git diff HEAD` (si el repo aún no tiene commits, usa `git diff --cached` y lee directamente los archivos nuevos)
  - Si no hay nada sin commit, reporta el último commit (`git show --stat HEAD` y `git show HEAD`).
- Si no hay ningún cambio, dilo en una línea y no generes archivo.

Para archivos nuevos o sin seguimiento, lee su contenido (o las primeras ~80 líneas si es largo) para entender qué hacen. Ignora la carpeta `reportes/` en el análisis.

## 2. Analizar

Por cada archivo, entiende **qué cambió y para qué**, no copies el diff. Agrupa cambios relacionados. Busca especialmente puntos que merezcan atención humana:

- Archivos o funciones borradas, tests eliminados o desactivados
- Posibles secretos (claves, tokens, contraseñas, `.env`)
- Cambios en dependencias (`package.json`, `requirements.txt`, etc.), configuración, CI o permisos
- Código incompleto: `TODO`, `FIXME`, funciones vacías, `console.log`/`print` de depuración
- Cambios grandes o fuera del alcance aparente de la tarea

No inventes intenciones: si no está claro por qué se hizo algo, dilo.

## 3. Escribir el reporte

Guárdalo en `reportes/AAAA-MM-DD_HHMM_<tema-corto>.md` (crea la carpeta si no existe; obtén la fecha con `date +%Y-%m-%d_%H%M`). Usa esta plantilla y mantenlo **breve: idealmente menos de 40 líneas**.

```markdown
# Reporte de cambios — <tema en pocas palabras>

**Fecha:** AAAA-MM-DD HH:MM · **Alcance:** <cambios sin commit | rango git> · **Archivos:** N (+X / −Y líneas)

## Resumen
<2–3 frases: qué se hizo y con qué propósito.>

## Cambios
| Archivo | Tipo | Qué cambió |
|---|---|---|
| ruta/archivo.ext | Nuevo / Modificado / Borrado | una línea |

## ⚠️ Para revisar
- <punto concreto con archivo:línea> — o "Nada destacable."

## Cómo verificar
- <comando o paso concreto para probar el cambio, si aplica>
```

## 4. Responder al usuario

En el chat, da solo: la ruta del reporte, el resumen de 2–3 frases y los puntos de "Para revisar" (si hay). No repitas la tabla completa.
