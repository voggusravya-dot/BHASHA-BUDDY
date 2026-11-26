const express = require('express');
const cors = require('cors');
const { getDb } = require('./db/database');
const { VocabularyRepository, ProgressRepository } = require('./services/repositories');
const { evaluatePronunciation } = require('./services/pronunciationScorer');
const {
  createRateLimiter,
  securityHeaders,
  sanitizeText,
  authenticateSession,
  generateSessionToken
} = require('./middleware/security');

function createApp({ rateLimitMax = 120 } = {}) {
  const app = express();
  const vocabRepo = new VocabularyRepository();
  const progressRepo = new ProgressRepository();

  app.use(securityHeaders);
  app.use(cors());
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', createRateLimiter({ windowMs: 60_000, maxRequests: rateLimitMax }));

  // Healthcheck
  app.get('/api/health', (req, res) => {
    const db = getDb();
    const { cnt } = db.prepare('SELECT COUNT(*) AS cnt FROM vocabulary_units').get();
    res.json({ status: 'ok', database: 'sqlite', vocabularyCount: cnt });
  });

  // Student Session Login / Registration
  app.post('/api/auth/session', (req, res) => {
    const name = sanitizeText(req.body?.name, 60);
    const college = sanitizeText(req.body?.college || 'Rural Engineering Institute', 80);
    const preferredLang = ['en', 'te', 'hi', 'ta'].includes(req.body?.preferredLang)
      ? req.body.preferredLang
      : 'te';

    if (!name || name.length < 2) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Student name must be at least 2 characters long.'
      });
    }

    const db = getDb();
    const existing = db.prepare('SELECT * FROM users WHERE LOWER(name) = LOWER(?)').get(name);
    if (existing) {
      return res.json({
        token: existing.session_token,
        user: {
          id: existing.id,
          name: existing.name,
          college: existing.college,
          preferredLang: existing.preferred_lang,
          dailyGoal: existing.daily_goal,
          streak: existing.streak,
          xp: existing.xp
        }
      });
    }

    const id = 'student_' + Date.now().toString(36);
    const token = generateSessionToken();
    const today = new Date().toISOString().slice(0, 10);

    db.prepare(`
      INSERT INTO users (id, name, college, preferred_lang, daily_goal, streak, xp, last_active_date, session_token)
      VALUES (?, ?, ?, ?, 5, 1, 50, ?, ?)
    `).run(id, name, college, preferredLang, today, token);

    res.status(201).json({
      token,
      user: { id, name, college, preferredLang, dailyGoal: 5, streak: 1, xp: 50 }
    });
  });

  // Vocabulary Repository Endpoint with validated filters
  app.get('/api/vocabulary', (req, res) => {
    const unit = sanitizeText(req.query.unit || 'All', 50);
    const difficulty = sanitizeText(req.query.difficulty || 'All', 30);
    const search = sanitizeText(req.query.search || '', 60);

    const words = vocabRepo.findAll({ unit, difficulty, search });
    res.json({ count: words.length, words });
  });

  // Hybrid Phonetic + Levenshtein Pronunciation Evaluator
  app.post('/api/pronunciation/evaluate', authenticateSession, (req, res) => {
    const targetWord = sanitizeText(req.body?.targetWord, 60);
    const spokenTranscript = sanitizeText(req.body?.spokenTranscript, 120);
    const wordId = Number.isInteger(req.body?.wordId) ? req.body.wordId : null;

    if (!targetWord || !spokenTranscript) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Both targetWord and spokenTranscript are required non-empty strings.'
      });
    }

    const result = evaluatePronunciation(targetWord, spokenTranscript);
    progressRepo.savePronunciationScore(req.user.id, { ...result, wordId });

    let summary = null;
    if (result.passed && wordId) {
      summary = progressRepo.recordWordProgress(req.user.id, wordId, 'pronunciation', true);
    }

    res.json({ ...result, progress: summary });
  });

  // Authenticated User Progress & Habit Summary
  app.get('/api/progress', authenticateSession, (req, res) => {
    const summary = progressRepo.getUserSummary(req.user.id);
    res.json(summary);
  });

  // Log Word Mastery / Quiz Completion
  app.post('/api/progress/word', authenticateSession, (req, res) => {
    const wordId = Number(req.body?.wordId);
    const source = ['flashcard', 'pronunciation', 'quiz'].includes(req.body?.source)
      ? req.body.source
      : 'flashcard';
    const mastered = req.body?.mastered !== false;

    if (!Number.isInteger(wordId) || wordId < 1 || wordId > 500) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Valid integer wordId is required.'
      });
    }

    const summary = progressRepo.recordWordProgress(req.user.id, wordId, source, mastered);
    res.json(summary);
  });

  // Update User Preferences (Daily Goal / Preferred Language)
  app.patch('/api/progress/preferences', authenticateSession, (req, res) => {
    const preferredLang = ['en', 'te', 'hi', 'ta'].includes(req.body?.preferredLang)
      ? req.body.preferredLang
      : undefined;
    const rawGoal = Number(req.body?.dailyGoal);
    const dailyGoal = Number.isInteger(rawGoal) && rawGoal >= 1 && rawGoal <= 25 ? rawGoal : undefined;

    const summary = progressRepo.updateUserPreferences(req.user.id, { preferredLang, dailyGoal });
    res.json(summary);
  });

  // Stretch Feature: Peer Pronunciation Challenge Board
  app.get('/api/peers', (req, res) => {
    const challenges = progressRepo.getPeerChallenges();
    res.json({ challenges });
  });

  app.post('/api/peers', authenticateSession, (req, res) => {
    const term = sanitizeText(req.body?.term, 50);
    const phoneticNote = sanitizeText(req.body?.phoneticNote, 140);
    const wordId = Number(req.body?.wordId) || 1;
    const accuracy = Math.min(100, Math.max(50, Number(req.body?.accuracy) || 90));

    if (!term || !phoneticNote) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'term and phoneticNote are required.'
      });
    }

    const entry = progressRepo.submitPeerChallenge({
      alias: req.user.name.replace(/\s+/g, '_'),
      region: req.user.college,
      wordId,
      term,
      phoneticNote,
      accuracy
    });
    res.status(201).json({ challenge: entry });
  });

  app.post('/api/peers/:id/upvote', authenticateSession, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ error: 'ValidationError', message: 'Invalid challenge ID' });
    }
    const updated = progressRepo.upvotePeerChallenge(id);
    if (!updated) {
      return res.status(404).json({ error: 'NotFound', message: 'Peer challenge not found' });
    }
    res.json({ challenge: updated });
  });

  return app;
}

module.exports = { createApp };
