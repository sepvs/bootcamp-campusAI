/** Acceso a datos de cursos y estadísticas del catálogo. */
const LIST_SQL = `SELECT c.*, u.name AS instructor_name,
  (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS students,
  (SELECT COUNT(*) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS lessons_count,
  (SELECT COALESCE(SUM(l.duration_min), 0) FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.course_id = c.id) AS total_minutes,
  (SELECT COUNT(*) FROM responsibilities r WHERE r.course_id = c.id) AS responsibilities_count,
  (SELECT ROUND(AVG(rv.rating), 1) FROM reviews rv WHERE rv.course_id = c.id) AS rating_average,
  (SELECT COUNT(*) FROM reviews rv WHERE rv.course_id = c.id) AS rating_count
  FROM courses c JOIN users u ON u.id = c.instructor_id`;

export class CourseRepository {
  /** @param {import('node:sqlite').DatabaseSync} db */
  constructor(db) { this.db = db; }

  findById(id) {
    return this.db.prepare('SELECT * FROM courses WHERE id = ?').get(id) || null;
  }

  findWithStats(id) {
    return this.db.prepare(`${LIST_SQL} WHERE c.id = ?`).get(id) || null;
  }

  searchPublished({ q, category }) {
    const like = `%${q}%`;
    return this.db.prepare(`${LIST_SQL} WHERE c.published = 1
      AND (c.title LIKE ? OR c.subtitle LIKE ? OR c.description LIKE ? OR c.category LIKE ?)
      AND (? = '' OR c.category = ?) ORDER BY c.id`).all(like, like, like, like, category, category);
  }

  listEnrolled(userId) {
    return this.db.prepare(`${LIST_SQL} JOIN enrollments en ON en.course_id = c.id AND en.user_id = ?
      ORDER BY en.enrolled_at DESC, c.id DESC`).all(userId);
  }

  /** @param {number|null} instructorId null = todos (admin) */
  listForInstructor(instructorId) {
    const pending = `(SELECT COUNT(*) FROM submissions s JOIN responsibilities r ON r.id = s.responsibility_id
      WHERE r.course_id = c.id AND s.status = 'pending') AS pending_reviews`;
    const sql = LIST_SQL.replace('FROM courses c', `, ${pending} FROM courses c`);
    return instructorId === null
      ? this.db.prepare(`${sql} ORDER BY c.id DESC`).all()
      : this.db.prepare(`${sql} WHERE c.instructor_id = ? ORDER BY c.id DESC`).all(instructorId);
  }

  publishedCategories() {
    return this.db.prepare('SELECT DISTINCT category FROM courses WHERE published = 1 ORDER BY category').all().map((r) => r.category);
  }

  create(instructorId, f) {
    return Number(this.db.prepare(`INSERT INTO courses (title, subtitle, description, category, level, color, published, instructor_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(f.title, f.subtitle, f.description, f.category, f.level, f.color, f.published, instructorId).lastInsertRowid);
  }

  update(id, f) {
    this.db.prepare(`UPDATE courses SET title = ?, subtitle = ?, description = ?, category = ?, level = ?, color = ?, published = ? WHERE id = ?`)
      .run(f.title, f.subtitle, f.description, f.category, f.level, f.color, f.published, id);
  }

  delete(id) {
    this.db.prepare('DELETE FROM courses WHERE id = ?').run(id);
  }
}
