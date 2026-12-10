/**
 * Experiencia de aprendizaje del estudiante: inscripción, ficha del curso,
 * lecciones, quizzes y avance. Cuando el estudiante termina todo el
 * contenido, se marca la inscripción como completada y se intenta emitir
 * el certificado.
 */
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../core/errors.js';
import * as v from '../../core/validation.js';
import { withModuleLocks } from './helpers.js';

/** Pregunta tal como la recibe el cliente. La respuesta correcta solo va a quien gestiona el curso. */
const toQuestionDto = (q, withAnswer) => ({
  id: q.id,
  question: q.question,
  options: q.options,
  ...(withAnswer && { correct_index: q.correct_index, explanation: q.explanation }),
});

export class LearningService {
  /**
   * @param {import('./repository.js').LearningRepository} repository
   * @param {{courseService: import('../courses/service.js').CourseService,
   *          progressService: import('../progress/service.js').ProgressService,
   *          certificateService: import('../certificates/service.js').CertificateService,
   *          passScore: number}} deps
   */
  constructor(repository, { courseService, progressService, certificateService, passScore }) {
    this.repo = repository;
    this.courses = courseService;
    this.progress = progressService;
    this.certificates = certificateService;
    this.passScore = passScore;
  }

  // ---- ficha del curso ------------------------------------------------------
  getCourseOverview(user, courseId) {
    const course = this.courses.getVisibleCourse(user, courseId);
    const enrolled = user ? this.progress.isEnrolled(user.id, course.id) : false;
    const canManage = this.courses.canManage(user, course);
    const outline = this.repo.outline(course.id, user?.id);
    return {
      course: this.courses.findWithStats(course.id),
      modules: enrolled && !canManage ? withModuleLocks(outline) : outline.map((m) => ({ ...m, locked: false })),
      responsibilities: this.repo.responsibilitySummaries(course.id),
      enrolled,
      canManage,
      progress: enrolled ? this.progress.contentProgress(user.id, course.id) : null,
      responsibilityStats: enrolled ? this.progress.responsibilityStats(user.id, course.id) : null,
      certificate: enrolled ? this.certificates.find(user.id, course.id) : null,
    };
  }

  enroll(user, courseId) {
    const course = this.courses.getVisibleCourse(user, courseId);
    this.repo.enroll(user.id, course.id);
    // El progreso se conserva al cancelar: quien vuelve puede tener ya todo el contenido.
    this.#afterProgress(user.id, course.id);
  }

  unenroll(user, courseId) {
    const course = this.courses.getCourse(courseId);
    if (this.certificates.find(user.id, course.id)) throw new ConflictError('No puedes cancelar un curso que ya certificaste');
    this.repo.unenroll(user.id, course.id);
  }

  myCourses(user) {
    return this.courses.listEnrolled(user.id).map((c) => ({
      ...c,
      progress: this.progress.contentProgress(user.id, c.id),
      responsibilityStats: this.progress.responsibilityStats(user.id, c.id),
      certificate: this.certificates.find(user.id, c.id),
    }));
  }

  // ---- lecciones ------------------------------------------------------------
  #lessonForUser(user, lessonId) {
    const lesson = this.repo.findLesson(v.id(lessonId, 'Lección'));
    if (!lesson) throw new NotFoundError('Lección no encontrada');
    const course = this.courses.getCourse(lesson.course_id);
    this.courses.assertCanAccess(user, course);
    if (!this.courses.canManage(user, course)) {
      const module = withModuleLocks(this.repo.outline(course.id, user.id)).find((m) => m.id === lesson.module_id);
      if (module?.locked) throw new ForbiddenError('Completa el módulo anterior para desbloquear esta lección');
    }
    return { lesson, course };
  }

  getLesson(user, lessonId) {
    const { lesson, course } = this.#lessonForUser(user, lessonId);
    const withAnswers = this.courses.canManage(user, course);
    const stats = this.repo.attemptStats(user.id, lesson.id);
    return {
      lesson,
      questions: this.repo.questions(lesson.id).map((q) => toQuestionDto(q, withAnswers)),
      completed: this.repo.isLessonCompleted(user.id, lesson.id),
      bestScore: stats.best,
      attempts: stats.attempts,
      passScore: this.passScore,
    };
  }

  completeLesson(user, lessonId) {
    const { lesson, course } = this.#lessonForUser(user, lessonId);
    if (lesson.type === 'quiz') throw new ValidationError('Los quizzes se completan aprobándolos');
    this.repo.markLessonCompleted(user.id, lesson.id);
    this.#afterProgress(user.id, course.id);
    return { ok: true, progress: this.progress.contentProgress(user.id, course.id) };
  }

  submitQuiz(user, lessonId, answers) {
    const { lesson, course } = this.#lessonForUser(user, lessonId);
    if (lesson.type !== 'quiz') throw new ValidationError('Esta lección no es un quiz');
    const questions = this.repo.questions(lesson.id);
    if (!questions.length) throw new ValidationError('El quiz no tiene preguntas');
    if (!Array.isArray(answers) || answers.length !== questions.length || answers.some((a) => a === null || a === undefined || a === '')) {
      throw new ValidationError('Responde todas las preguntas');
    }

    const normalized = answers.map((a) => v.integer(a, { fallback: -1 }));
    const results = questions.map((q, i) => ({ correct: normalized[i] === q.correct_index, correct_index: q.correct_index, explanation: q.explanation }));
    const correct = results.filter((r) => r.correct).length;
    const score = Math.round((correct / questions.length) * 100);
    const passed = score >= this.passScore;

    this.repo.insertAttempt({ userId: user.id, lessonId: lesson.id, score, answers: normalized, passed });
    if (passed) {
      this.repo.markLessonCompleted(user.id, lesson.id);
      this.#afterProgress(user.id, course.id);
    }
    return { score, passed, correct, total: questions.length, results, passScore: this.passScore, progress: this.progress.contentProgress(user.id, course.id) };
  }

  #afterProgress(userId, courseId) {
    if (!this.progress.contentProgress(userId, courseId).finished) return;
    this.repo.markCourseCompleted(userId, courseId);
    this.certificates.issueIfEligible(userId, courseId);
  }

  // ---- instructor -------------------------------------------------------------
  listStudents(actor, courseId) {
    const course = this.courses.getCourse(courseId);
    this.courses.assertCanManage(actor, course);
    return this.repo.enrolledStudents(course.id).map((s) => ({
      ...s,
      progress: this.progress.contentProgress(s.id, course.id),
      responsibilityStats: this.progress.responsibilityStats(s.id, course.id),
      certificate: this.certificates.find(s.id, course.id),
    }));
  }
}
