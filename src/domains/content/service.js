/** Edición del contenido de un curso por su instructor (o un admin). */
import { NotFoundError } from '../../core/errors.js';
import * as v from '../../core/validation.js';
import { parseLessonInput, parseModuleInput, parseQuestions } from './schemas.js';

export class ContentService {
  /**
   * @param {import('./repository.js').ContentRepository} repository
   * @param {{courseService: import('../courses/service.js').CourseService,
   *          certificateService: import('../certificates/service.js').CertificateService}} deps
   */
  constructor(repository, { courseService, certificateService }) {
    this.repo = repository;
    this.courses = courseService;
    this.certificates = certificateService;
  }

  /** Al quitar contenido, algunos estudiantes pueden quedar con el 100 %. */
  #afterRemoval(courseId) {
    this.repo.markFinishedEnrollments(courseId);
    this.certificates.issueForAllEligible(courseId);
  }

  #managedCourse(actor, courseId) {
    const course = this.courses.getCourse(courseId);
    this.courses.assertCanManage(actor, course);
    return course;
  }

  #managedModule(actor, moduleId) {
    const mod = this.repo.findModule(v.id(moduleId, 'Módulo'));
    if (!mod) throw new NotFoundError('Módulo no encontrado');
    this.#managedCourse(actor, mod.course_id);
    return mod;
  }

  #managedLesson(actor, lessonId) {
    const lesson = this.repo.findLesson(v.id(lessonId, 'Lección'));
    if (!lesson) throw new NotFoundError('Lección no encontrada');
    this.#managedCourse(actor, lesson.course_id);
    return lesson;
  }

  /** Curso completo para el editor (incluye respuestas correctas). */
  getFullCourse(actor, courseId) {
    const course = this.#managedCourse(actor, courseId);
    return { course, modules: this.repo.fullCourse(course.id), responsibilities: this.repo.responsibilities(course.id) };
  }

  createModule(actor, courseId, body) {
    const course = this.#managedCourse(actor, courseId);
    return { id: this.repo.createModule(course.id, parseModuleInput(body)) };
  }

  updateModule(actor, moduleId, body) {
    const mod = this.#managedModule(actor, moduleId);
    this.repo.updateModule(mod.id, parseModuleInput(body));
  }

  deleteModule(actor, moduleId) {
    const mod = this.#managedModule(actor, moduleId);
    this.repo.deleteModule(mod.id);
    this.#afterRemoval(mod.course_id);
  }

  moveModule(actor, moduleId, dir) {
    this.repo.move('modules', this.#managedModule(actor, moduleId).id, v.integer(dir));
  }

  createLesson(actor, moduleId, body) {
    const mod = this.#managedModule(actor, moduleId);
    const fields = parseLessonInput(body);
    const questions = fields.type === 'quiz' ? parseQuestions(body.questions) : [];
    return { id: this.repo.createLesson(mod.id, fields, questions) };
  }

  updateLesson(actor, lessonId, body) {
    const lesson = this.#managedLesson(actor, lessonId);
    const fields = parseLessonInput(body);
    const questions = fields.type === 'quiz' ? parseQuestions(body.questions) : [];
    this.repo.updateLesson(lesson.id, fields, questions);
  }

  deleteLesson(actor, lessonId) {
    const lesson = this.#managedLesson(actor, lessonId);
    this.repo.deleteLesson(lesson.id);
    this.#afterRemoval(lesson.course_id);
  }

  moveLesson(actor, lessonId, dir) {
    this.repo.move('lessons', this.#managedLesson(actor, lessonId).id, v.integer(dir));
  }
}
