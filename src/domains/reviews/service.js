/** Reglas de negocio de reseñas y calificaciones. */
import { ForbiddenError, NotFoundError } from '../../core/errors.js';
import * as v from '../../core/validation.js';
import { parseReviewInput } from './schemas.js';

export class ReviewService {
  /**
   * @param {import('./repository.js').ReviewRepository} repository
   * @param {{courseService: import('../courses/service.js').CourseService, progressService: import('../progress/service.js').ProgressService}} deps
   */
  constructor(repository, { courseService, progressService }) {
    this.repo = repository;
    this.courses = courseService;
    this.progress = progressService;
  }

  list(user, courseId) {
    const course = this.courses.getVisibleCourse(user, courseId);
    const { average, count } = this.repo.stats(course.id);
    const items = this.repo.listByCourse(course.id).map(({ user_id: authorId, ...r }) => ({ ...r, mine: !!user && authorId === user.id }));
    return { average: count ? average : null, count, items };
  }

  /** Crea o actualiza la reseña propia; `created` indica si es nueva. */
  upsert(user, courseId, body) {
    const course = this.courses.getVisibleCourse(user, courseId);
    if (this.courses.canManage(user, course)) throw new ForbiddenError('No puedes calificar un curso que gestionas');
    if (!this.progress.isEnrolled(user.id, course.id) || !this.progress.contentProgress(user.id, course.id).finished) {
      throw new ForbiddenError('Completa el curso para calificarlo');
    }
    const input = parseReviewInput(body);
    const existing = this.repo.findByUser(course.id, user.id);
    if (existing) {
      this.repo.update(existing.id, input);
      return { id: existing.id, created: false };
    }
    return { id: this.repo.create(course.id, user.id, input), created: true };
  }

  removeMine(user, courseId) {
    const course = this.courses.getCourse(courseId);
    const existing = this.repo.findByUser(course.id, user.id);
    if (!existing) throw new NotFoundError('Aún no has calificado este curso');
    this.repo.delete(existing.id);
  }

  moderate(user, reviewId) {
    const review = this.repo.findById(v.id(reviewId, 'Reseña'));
    if (!review) throw new NotFoundError('Reseña no encontrada');
    this.courses.assertCanManage(user, this.courses.getCourse(review.course_id));
    this.repo.delete(review.id);
  }
}
