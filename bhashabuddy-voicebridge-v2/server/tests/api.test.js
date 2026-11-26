const test = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_FILE = ':memory:';

const { resetDbForTests } = require('../src/db/database');
const { createApp } = require('../src/app');
const { evaluatePronunciation, toPhoneticCode } = require('../src/services/pronunciationScorer');

test('Phonetic + Levenshtein scorer tolerates regional Indian English accents', () => {
  const exact = evaluatePronunciation('Algorithm', 'algorithm');
  assert.equal(exact.accuracy, 100);
  assert.equal(exact.passed, true);

  // Regional substitution: v/w and th/t ("algoritm" / "algoridum")
  const accentVariant = evaluatePronunciation('Algorithm', 'algoritm');
  assert.equal(accentVariant.passed, true);
  assert.ok(accentVariant.accuracy >= 88, `Expected >= 88, got ${accentVariant.accuracy}`);

  // Variable with v->w substitution
  assert.equal(toPhoneticCode('Variable'), toPhoneticCode('Wariable'));
  const varEval = evaluatePronunciation('Variable', 'wariable');
  assert.equal(varEval.passed, true);
});

test('SQLite API end-to-end: health, vocabulary filter, auth, pronunciation, progress, rate limit', async (t) => {
  resetDbForTests();
  const app = createApp({ rateLimitMax: 25 });
  const server = app.listen(0);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  t.after(() => server.close());

  // 1. Health check confirms SQLite seeded with 50 words
  const healthRes = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.database, 'sqlite');
  assert.equal(health.vocabularyCount, 50);

  // 2. Vocabulary filter
  const vocabRes = await fetch(`${baseUrl}/api/vocabulary?unit=${encodeURIComponent('Web & Cloud')}`);
  const vocab = await vocabRes.json();
  assert.equal(vocab.count, 10);

  // 3. Create new student session
  const authRes = await fetch(`${baseUrl}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Suresh Reddy', college: 'Nalgonda Poly', preferredLang: 'te' })
  });
  assert.equal(authRes.status, 201);
  const { token } = await authRes.json();
  assert.ok(token.startsWith('bb_'));

  // 4. Reject invalid pronunciation input
  const badEval = await fetch(`${baseUrl}/api/pronunciation/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
    body: JSON.stringify({ targetWord: '', spokenTranscript: '' })
  });
  assert.equal(badEval.status, 400);

  // 5. Evaluate pronunciation and verify SQLite progress update
  const evalRes = await fetch(`${baseUrl}/api/pronunciation/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Session-Token': token },
    body: JSON.stringify({ wordId: 1, targetWord: 'Algorithm', spokenTranscript: 'algorithm' })
  });
  assert.equal(evalRes.status, 200);
  const evalData = await evalRes.json();
  assert.equal(evalData.accuracy, 100);
  assert.ok(evalData.progress.todayWordIds.includes(1));

  // 6. Unauthorized token rejected
  const unauthRes = await fetch(`${baseUrl}/api/progress`, {
    headers: { 'X-Session-Token': 'invalid_token' }
  });
  assert.equal(unauthRes.status, 401);

  // 7. Rate limiter protects against rapid API polling
  let hit429 = false;
  for (let i = 0; i < 30; i++) {
    const r = await fetch(`${baseUrl}/api/health`);
    if (r.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true, 'Expected rate limiter to trigger 429 on rapid polling');
});
