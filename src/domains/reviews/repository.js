/** Acceso a datos de reseñas. */
export class ReviewRepository {
  /** @param {import('node:sqlite').DatabaseSync} db */
  constructor(db) { this.db = db; }

  findById(id) {
    return this.db.prepare('SELECT * FROM reviews WHERE id = ?').get(id) || null;
  }

  findByUser(courseId, userId) {
    return this.db.prepare('SELECT * FROM reviews WHERE course_id = ? AND user_id = ?').get(courseId, userId) || null;
  }

  stats(courseId) {
    return this.db.prepare('SELECT ROUND(AVG(rating), 1) AS average, COUNT(*) AS count FROM reviews WHERE course_id = ?').get(courseId);
  }

  listByCourse(courseId) {
    return this.db.prepare(`SELECT r.id, r.rating, r.comment, u.name AS author, r.created_at, r.updated_at, r.user_id
      FROM reviews r JOIN users u ON u.id = r.user_id WHERE r.course_id = ?
      ORDER BY r.created_at DESC, r.id DESC`).all(courseId);
  }

  create(courseId, userId, f) {
    return Number(this.db.prepare('INSERT INTO reviews (course_id, user_id, rating, comment) VALUES (?, ?, ?, ?)')
      .run(courseId, userId, f.rating, f.comment).lastInsertRowid);
  }

  update(id, f) {
    this.db.prepare("UPDATE reviews SET rating = ?, comment = ?, updated_at = datetime('now') WHERE id = ?").run(f.rating, f.comment, id);
  }

  delete(id) {
    this.db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
  }
}
