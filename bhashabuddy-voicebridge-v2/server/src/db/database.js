const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, '../../bhashabuddy.sqlite');
const VOCAB_FILE = path.join(__dirname, '../../../client/src/data/vocabulary.json');

let dbInstance = null;

function getDb() {
  if (dbInstance) return dbInstance;

  if (DB_FILE !== ':memory:') {
    fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  }

  const db = new DatabaseSync(DB_FILE);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  // Relational Schema matching SRS: UserProfiles, VocabularyUnits, ProgressLogs, PronunciationScores, PeerChallenges
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      college TEXT DEFAULT 'Rural Engineering College',
      preferred_lang TEXT DEFAULT 'te',
      daily_goal INTEGER DEFAULT 5,
      streak INTEGER DEFAULT 3,
      xp INTEGER DEFAULT 120,
      last_active_date TEXT,
      session_token TEXT UNIQUE,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS vocabulary_units (
      id INTEGER PRIMARY KEY,
      term TEXT NOT NULL UNIQUE,
      phonetic TEXT NOT NULL,
      unit TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      te_word TEXT NOT NULL,
      te_meaning TEXT NOT NULL,
      hi_word TEXT NOT NULL,
      hi_meaning TEXT NOT NULL,
      ta_word TEXT NOT NULL,
      ta_meaning TEXT NOT NULL,
      example TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS progress_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      word_id INTEGER NOT NULL,
      activity_date TEXT NOT NULL,
      source TEXT DEFAULT 'pronunciation',
      mastered INTEGER DEFAULT 1,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, word_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (word_id) REFERENCES vocabulary_units(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pronunciation_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      word_id INTEGER,
      target_word TEXT NOT NULL,
      spoken_transcript TEXT NOT NULL,
      edit_distance INTEGER NOT NULL,
      phonetic_match INTEGER NOT NULL,
      accuracy INTEGER NOT NULL,
      passed INTEGER NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS peer_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alias TEXT NOT NULL,
      region TEXT NOT NULL,
      word_id INTEGER NOT NULL,
      term TEXT NOT NULL,
      phonetic_note TEXT NOT NULL,
      accuracy INTEGER NOT NULL,
      upvotes INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_progress_user_date ON progress_logs(user_id, activity_date);
    CREATE INDEX IF NOT EXISTS idx_scores_user ON pronunciation_scores(user_id);
    CREATE INDEX IF NOT EXISTS idx_vocab_unit ON vocabulary_units(unit, difficulty);
  `);

  seedInitialData(db);
  dbInstance = db;
  return dbInstance;
}

function seedInitialData(db) {
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM vocabulary_units').get();
  if (countRow.cnt === 0 && fs.existsSync(VOCAB_FILE)) {
    const words = JSON.parse(fs.readFileSync(VOCAB_FILE, 'utf-8'));
    const insertWord = db.prepare(`
      INSERT INTO vocabulary_units (
        id, term, phonetic, unit, difficulty,
        te_word, te_meaning, hi_word, hi_meaning, ta_word, ta_meaning, example
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN TRANSACTION;');
    try {
      for (const w of words) {
        insertWord.run(
          w.id,
          w.term,
          w.phonetic,
          w.unit,
          w.difficulty,
          w.te.word,
          w.te.meaning,
          w.hi.word,
          w.hi.meaning,
          w.ta.word,
          w.ta.meaning,
          w.example
        );
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  // Seed default demo student profile
  const today = new Date().toISOString().slice(0, 10);
  const existingUser = db.prepare('SELECT id FROM users WHERE id = ?').get('student_demo');
  if (!existingUser) {
    db.prepare(`
      INSERT INTO users (id, name, college, preferred_lang, daily_goal, streak, xp, last_active_date, session_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'student_demo',
      'Ravi Kumar',
      'JNTU Rural Engineering Campus',
      'te',
      5,
      3,
      140,
      today,
      'bb_demo_token_2026'
    );

    // Pre-seed 2/5 words completed today so demoing the 3rd word ("Algorithm") hits 3/5
    const insertProg = db.prepare(`
      INSERT OR IGNORE INTO progress_logs (user_id, word_id, activity_date, source, mastered)
      VALUES (?, ?, ?, ?, 1)
    `);
    insertProg.run('student_demo', 2, today, 'flashcard');
    insertProg.run('student_demo', 3, today, 'quiz');
  }

  // Seed Peer Pronunciation Challenge entries
  const peerCnt = db.prepare('SELECT COUNT(*) AS cnt FROM peer_challenges').get();
  if (peerCnt.cnt === 0) {
    const insertPeer = db.prepare(`
      INSERT INTO peer_challenges (alias, region, word_id, term, phonetic_note, accuracy, upvotes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    insertPeer.run('Ananya_ECE', 'Warangal, Telangana', 1, 'Algorithm', 'Stress on first syllable: AL-guh-ri-thuhm', 96, 14);
    insertPeer.run('Karthik_CSE', 'Madurai, Tamil Nadu', 22, 'Latency', 'Clear crisp T sound: LAY-tuhn-see', 92, 11);
    insertPeer.run('Priya_IT', 'Gaya, Bihar', 23, 'Authentication', 'Break into 5 beats: aw-then-ti-KAY-shuhn', 94, 19);
  }
}

function resetDbForTests() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = { getDb, resetDbForTests };
