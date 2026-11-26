const { getDb } = require('../db/database');

class VocabularyRepository {
  findAll({ unit, difficulty, search } = {}) {
    const db = getDb();
    let sql = 'SELECT * FROM vocabulary_units WHERE 1=1';
    const params = [];

    if (unit && unit !== 'All') {
      sql += ' AND unit = ?';
      params.push(unit);
    }
    if (difficulty && difficulty !== 'All') {
      sql += ' AND difficulty = ?';
      params.push(difficulty);
    }
    if (search) {
      sql += ' AND (LOWER(term) LIKE ? OR LOWER(example) LIKE ?)';
      const termLike = `%${search.toLowerCase()}%`;
      params.push(termLike, termLike);
    }
    sql += ' ORDER BY id ASC';

    const rows = db.prepare(sql).all(...params);
    return rows.map((r) => ({
      id: r.id,
      term: r.term,
      phonetic: r.phonetic,
      unit: r.unit,
      difficulty: r.difficulty,
      te: { word: r.te_word, meaning: r.te_meaning },
      hi: { word: r.hi_word, meaning: r.hi_meaning },
      ta: { word: r.ta_word, meaning: r.ta_meaning },
      example: r.example
    }));
  }
}

class ProgressRepository {
  getUserSummary(userId) {
    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) return null;

    const today = new Date().toISOString().slice(0, 10);
    const todayRows = db
      .prepare('SELECT word_id FROM progress_logs WHERE user_id = ? AND activity_date = ?')
      .all(userId, today);
    const masteredRows = db
      .prepare('SELECT word_id FROM progress_logs WHERE user_id = ? AND mastered = 1')
      .all(userId);

    // 7-day habit history
    const historyRows = db
      .prepare(`
        SELECT activity_date AS date, COUNT(*) AS count
        FROM progress_logs
        WHERE user_id = ?
        GROUP BY activity_date
        ORDER BY activity_date DESC
        LIMIT 7
      `)
      .all(userId);

    const recentScores = db
      .prepare(`
        SELECT target_word, spoken_transcript, accuracy, edit_distance, phonetic_match, passed, created_at
        FROM pronunciation_scores
        WHERE user_id = ?
        ORDER BY id DESC
        LIMIT 10
      `)
      .all(userId);

    return {
      user: {
        id: user.id,
        name: user.name,
        college: user.college,
        preferredLang: user.preferred_lang,
        dailyGoal: user.daily_goal,
        streak: user.streak,
        xp: user.xp
      },
      todayWordIds: todayRows.map((r) => r.word_id),
      masteredIds: masteredRows.map((r) => r.word_id),
      habitHistory: historyRows,
      recentScores
    };
  }

  recordWordProgress(userId, wordId, source = 'pronunciation', mastered = true) {
    const db = getDb();
    const today = new Date().toISOString().slice(0, 10);

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare(`
        INSERT INTO progress_logs (user_id, word_id, activity_date, source, mastered, updated_at)
        VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id, word_id) DO UPDATE SET
          activity_date = excluded.activity_date,
          source = excluded.source,
          mastered = excluded.mastered,
          updated_at = CURRENT_TIMESTAMP
      `).run(userId, wordId, today, source, mastered ? 1 : 0);

      if (mastered) {
        db.prepare('UPDATE users SET xp = xp + 15, last_active_date = ? WHERE id = ?').run(today, userId);
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    return this.getUserSummary(userId);
  }

  savePronunciationScore(userId, payload) {
    const db = getDb();
    db.prepare(`
      INSERT INTO pronunciation_scores (
        user_id, word_id, target_word, spoken_transcript, edit_distance, phonetic_match, accuracy, passed
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userId,
      payload.wordId || null,
      payload.targetWord,
      payload.spokenTranscript,
      payload.distance,
      payload.phoneticMatch ? 1 : 0,
      payload.accuracy,
      payload.passed ? 1 : 0
    );
  }

  updateUserPreferences(userId, { preferredLang, dailyGoal }) {
    const db = getDb();
    if (preferredLang) {
      db.prepare('UPDATE users SET preferred_lang = ? WHERE id = ?').run(preferredLang, userId);
    }
    if (dailyGoal) {
      db.prepare('UPDATE users SET daily_goal = ? WHERE id = ?').run(dailyGoal, userId);
    }
    return this.getUserSummary(userId);
  }

  getPeerChallenges() {
    const db = getDb();
    return db.prepare('SELECT * FROM peer_challenges ORDER BY upvotes DESC, id DESC LIMIT 12').all();
  }

  upvotePeerChallenge(challengeId) {
    const db = getDb();
    db.prepare('UPDATE peer_challenges SET upvotes = upvotes + 1 WHERE id = ?').run(challengeId);
    return db.prepare('SELECT * FROM peer_challenges WHERE id = ?').get(challengeId);
  }

  submitPeerChallenge({ alias, region, wordId, term, phoneticNote, accuracy }) {
    const db = getDb();
    const res = db.prepare(`
      INSERT INTO peer_challenges (alias, region, word_id, term, phonetic_note, accuracy, upvotes)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `).run(alias, region, wordId, term, phoneticNote, accuracy);
    return db.prepare('SELECT * FROM peer_challenges WHERE id = ?').get(res.lastInsertRowid);
  }
}

module.exports = { VocabularyRepository, ProgressRepository };
