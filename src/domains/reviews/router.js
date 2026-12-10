/** Rutas de reseñas y calificaciones de cursos. */
import { requireUser } from '../../core/guards.js';

export function registerReviewRoutes(router, { reviewService }) {
  const ok = () => ({ ok: true });

  router.get('/api/courses/:id/reviews', (ctx) => reviewService.list(ctx.user, ctx.params.id));
  router.put('/api/courses/:id/reviews/me', (ctx) => {
    const { id, created } = reviewService.upsert(requireUser(ctx.user), ctx.params.id, ctx.body);
    ctx.status = created ? 201 : 200;
    return { id };
  });
  router.delete('/api/courses/:id/reviews/me', (ctx) => ok(reviewService.removeMine(requireUser(ctx.user), ctx.params.id)));
  router.delete('/api/reviews/:id', (ctx) => ok(reviewService.moderate(requireUser(ctx.user), ctx.params.id)));
}
