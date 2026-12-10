# CampusIA: tu primer proyecto en el equipo

> **Bienvenida/o al equipo de CampusIA.** Acabas de entrar a la empresa y te asignaron este repositorio: una plataforma de cursos en línea que **ya está en producción** y que usan estudiantes, instructores y administradores. No empiezas de cero: hay código, convenciones, tests y usuarios que dependen de que nada se rompa.
>
> Tu misión es entregar las **5 tareas** de este documento trabajando con **Claude Code**. Para eso vas a construir tu propio flujo de trabajo: **skills**, **tools**, **harness** (hooks y permisos) y **TDD**.

---

## 1. Ponte en marcha (15 minutos)

```bash
node -v            # necesitas 22.13 o superior
npm start          # corre TODOS los tests y, si pasan, levanta http://localhost:3000
```

Para usar la app y correr `npm test` no hace falta `npm install`: no tiene dependencias externas. Solo las pruebas de interfaz usan una (`@playwright/test`):

```bash
npm install
npx playwright install chromium    # una sola vez
npm run test:ui
```

| Rol | Correo | Contraseña |
|---|---|---|
| Estudiante | estudiante@campusia.local | Estudiante123! |
| Instructor | instructor@campusia.local | Instructor123! |
| Administrador | admin@campusia.local | Admin123! |

La pantalla de inicio de sesión tiene botones para entrar con cada rol. **Antes de escribir código, recorre la app con los tres roles**:
1. **Estudiante:** sigue la "Ruta de Inteligencia Artificial Aplicada", completa lecciones, responde un quiz y escribe en el foro.
2. **Instructor:** en "Enseñar" edita el curso, crea una lección con quiz y revisa el progreso de los estudiantes.
3. **Admin:** mira las métricas y cambia el rol de un usuario.

Luego lee, en este orden:
1. [`docs/CONTEXTO.md`](docs/CONTEXTO.md): la historia del proyecto y lo que vas a hacer, sin tecnicismos. **Empieza por aquí.**
2. [`CLAUDE.md`](CLAUDE.md): las reglas del repo. Claude Code también lo lee.
3. [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md): capas, dominios, modelo de datos y endpoints.

### Comandos útiles
| Comando | Para qué |
|---|---|
| `npm test` | Suite completa (unos 250 tests) |
| `npm run test:unit` · `test:integration` · `test:arch` · `test:e2e` | Por tipo |
| `npm run test:ui` | Pruebas de interfaz en navegador, con base de datos propia |
| `npm run db:reset` | Vuelve a los datos demo |

---

## 2. Reglas del juego

Este repo está hecho para **romperse si se trabaja mal**, igual que un sistema real:

- **`npm start` ejecuta toda la suite antes de arrancar.** Si un test falla, la app **no levanta**.
- **Los tests de arquitectura** (`tests/architecture/`) hacen cumplir las capas `router → service → repository`. Si metes SQL en un router, importas un dominio desde otro o te saltas una convención, la suite falla.
- **Las migraciones tienen checksum.** Si editas una migración ya aplicada, la app se niega a arrancar. Los cambios de esquema van en una migración nueva.
- **Desactivar, saltar o debilitar tests no está permitido** (también lo verifica la suite). Si un test te estorba, o tu código está mal o la regla de negocio cambió; en ese caso, actualiza el test para expresar la nueva regla.
- **TDD siempre:** primero un test que falle por la razón correcta, después el código.

---

## 3. Tus tareas

Hazlas **en orden**: cada una se apoya en la anterior. El detalle completo (contexto, criterios de aceptación y pistas) está en `docs/tareas/`.

| # | Tarea | Tipo | Qué practicas |
|---|---|---|---|
| 1 | [Incidente en producción: dos bugs reportados](docs/tareas/T1-incidente-quiz.md) | Bugfix | TDD de regresión, leer código ajeno, investigar con Claude |
| 2 | [Arma tu harness de Claude Code](docs/tareas/T2-harness.md) | Tooling | **Skills** de proyecto, **hooks**, permisos, `.claude/` |
| 3 | [Reseñas y calificaciones de cursos](docs/tareas/T3-resenas.md) | Feature | Dominio nuevo con migración, API, UI y TDD, usando **tu skill** |
| 4 | [Progresión secuencial por módulos](docs/tareas/T4-progresion-secuencial.md) | Cambio de regla | Modificar comportamiento existente sin romper el sistema |
| 5 | [Pruebas E2E en navegador con Playwright](docs/tareas/T5-e2e-playwright.md) | Tools | Herramientas externas, pruebas de UI, skill de testing |

### Resumen rápido

**Tarea 1: Incidente en producción.** Soporte reportó dos problemas en los quizzes: uno de **seguridad** y uno de **calificación**. Reprodúcelos con tests de regresión que fallen, corrígelos y deja la suite en verde.

**Tarea 2: Tu harness.** Crea en `.claude/` tus propias herramientas para trabajar en este repo: al menos **2 skills de proyecto** (por ejemplo, "nuevo endpoint con TDD" y "nueva migración"), **hooks** que te protejan (bloquear la edición de migraciones aplicadas y correr tests tras editar `src/`) y permisos razonables. Vas a usarlas en las tareas 3 a 5.

**Tarea 3: Reseñas y calificaciones.** Los estudiantes que completaron un curso pueden calificarlo de 1 a 5 estrellas y dejar un comentario. El catálogo muestra el promedio. Es un dominio nuevo con su migración, API, tests e interfaz.

**Tarea 4: Progresión secuencial.** Producto decidió que un módulo se desbloquea solo cuando se completa el anterior. Es un cambio de regla: algunos tests existentes van a contradecirlo y tendrás que actualizarlos con criterio.

**Tarea 5: E2E con Playwright.** Agrega pruebas en navegador real para el flujo crítico del estudiante y una prueba de regresión de la Tarea 1 en la interfaz.

### Bonus (opcional)
- Exportar a CSV el progreso de los estudiantes de un curso (instructor).
- Límite de 3 intentos por quiz cada 24 horas.
- Notificar al estudiante, dentro de la app, cuando revisan su entrega.
- Paginación en el catálogo y en el panel de revisiones.

---

## 4. Cómo se entrega

- **Una rama por tarea** (`tarea/1-incidente-quiz`, `tarea/2-harness`, …) con un PR o resumen que incluya:
  - qué cambiaste y por qué;
  - los tests que agregaste o modificaste y **por qué fallaban antes**;
  - las skills, hooks o herramientas que usaste o creaste;
  - una captura o evidencia de la funcionalidad.
- `npm start` arranca sin errores al final de cada tarea.

### Definición de "terminado" (todas las tareas)
- [ ] Hay tests nuevos que **fallaban antes** del cambio y ahora pasan.
- [ ] `npm test` está en verde, sin tests saltados ni debilitados.
- [ ] Se respetan las capas y convenciones de `CLAUDE.md` (el test de arquitectura pasa).
- [ ] La funcionalidad se probó a mano en el navegador con el rol correspondiente.
- [ ] Si aprendiste algo que el próximo desarrollador necesita saber, quedó en `CLAUDE.md` o en tus skills.

### Cómo se evalúa
| Criterio | Peso |
|---|---|
| Funciona y cumple los criterios de aceptación | 30 % |
| TDD real: tests primero, buena cobertura de casos de error y permisos | 25 % |
| Harness: calidad y reutilización de skills, hooks y herramientas | 25 % |
| Respeto a la arquitectura y calidad del código | 10 % |
| Comunicación: PR, explicación de decisiones y actualización de la documentación | 10 % |
