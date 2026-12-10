/** Acceso a datos del contenido de los cursos (módulos, lecciones, preguntas). */
import { transaction } from '../../database/connection.js';

const ORDERED_TABLES = { modules: 'course_id', lessons: 'module_id' };

export class ContentRepository {
  /** @param {import('node:sqlite').DatabaseSync} db */
  constructor(db) { this.db = db; }

  findModule(id) {
    return this.db.prepare('SELECT * FROM modules WHERE id = ?').get(id) || null;
  }

  findLesson(id) {
    return this.db.prepare('SELECT l.*, m.course_id FROM lessons l JOIN modules m ON m.id = l.module_id WHERE l.id = ?').get(id) || null;
  }

  /** Curso completo para el editor, con respuestas correctas incluidas. */
  fullCourse(courseId) {
    const lessons = this.db.prepare('SELECT * FROM lessons WHERE module_id = ? ORDER BY position, id');
    const questions = this.db.prepare('SELECT * FROM quiz_questions WHERE lesson_id = ? ORDER BY position, id');
    return this.db.prepare('SELECT * FROM modules WHERE course_id = ? ORDER BY position, id').all(courseId).map((m) => ({
      ...m,
      lessons: lessons.all(m.id).map((l) => ({ ...l, questions: questions.all(l.id).map((q) => ({ ...q, options: JSON.parse(q.options) })) })),
    }));
  }

  responsibilities(courseId) {
    return this.db.prepare('SELECT * FROM responsibilities WHERE course_id = ? ORDER BY position, id').all(courseId);
  }

  #nextPosition(table, scopeId) {
    return this.db.prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM ${table} WHERE ${ORDERED_TABLES[table]} = ?`).get(scopeId).p;
  }

  createModule(courseId, { title }) {
    return Number(this.db.prepare('INSERT INTO modules (course_id, title, position) VALUES (?, ?, ?)')
      .run(courseId, title, this.#nextPosition('modules', courseId)).lastInsertRowid);
  }

  updateModule(id, { title }) {
    this.db.prepare('UPDATE modules SET title = ? WHERE id = ?').run(title, id);
  }

  deleteModule(id) {
    this.db.prepare('DELETE FROM modules WHERE id = ?').run(id);
  }

  createLesson(moduleId, f, questions) {
    return transaction(this.db, () => {
      const id = Number(this.db.prepare(`INSERT INTO lessons (module_id, title, type, content, video_url, duration_min, position)
        VALUES (?, ?, ?, ?, ?, ?, ?)`).run(moduleId, f.title, f.type, f.content, f.video_url, f.duration_min, this.#nextPosition('lessons', moduleId)).lastInsertRowid);
      this.#replaceQuestions(id, questions);
      return id;
    });
  }

  updateLesson(id, f, questions) {
    transaction(this.db, () => {
      this.db.prepare('UPDATE lessons SET title = ?, type = ?, content = ?, video_url = ?, duration_min = ? WHERE id = ?')
        .run(f.title, f.type, f.content, f.video_url, f.duration_min, id);
      this.#replaceQuestions(id, questions);
    });
  }

  deleteLesson(id) {
    this.db.prepare('DELETE FROM lessons WHERE id = ?').run(id);
  }

  /** Fija completed_at a las inscripciones que ya no tienen lecciones pendientes. */
  markFinishedEnrollments(courseId) {
    const lessons = 'SELECT l.id FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = enrollments.course_id';
    this.db.prepare(`UPDATE enrollments SET completed_at = datetime('now')
      WHERE course_id = ? AND completed_at IS NULL AND EXISTS (${lessons})
        AND NOT EXISTS (${lessons} AND l.id NOT IN (SELECT lesson_id FROM lesson_progress WHERE user_id = enrollments.user_id))`).run(courseId);
  }

  #replaceQuestions(lessonId, questions) {
    this.db.prepare('DELETE FROM quiz_questions WHERE lesson_id = ?').run(lessonId);
    const insert = this.db.prepare(`INSERT INTO quiz_questions (lesson_id, question, options, correct_index, explanation, position)
      VALUES (?, ?, ?, ?, ?, ?)`);
    questions.forEach((q, i) => insert.run(lessonId, q.question, JSON.stringify(q.options), q.correct_index, q.explanation, i));
  }

  /**
   * Mueve un elemento una posición arriba (-1) o abajo (+1) dentro de su grupo.
   * @param {'modules'|'lessons'} table
   */
  move(table, id, dir) {
    const scope = ORDERED_TABLES[table];
    const row = this.db.prepare(`SELECT id, ${scope} AS scope FROM ${table} WHERE id = ?`).get(id);
    const ids = this.db.prepare(`SELECT id FROM ${table} WHERE ${scope} = ? ORDER BY position, id`).all(row.scope).map((r) => r.id);
    const i = ids.indexOf(row.id);
    const j = i + (dir < 0 ? -1 : 1);
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    transaction(this.db, () => ids.forEach((rid, pos) => this.db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`).run(pos, rid)));
  }
}
