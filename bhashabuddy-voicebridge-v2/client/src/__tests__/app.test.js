import { describe, it, expect } from 'vitest';
import {
  evaluatePronunciation,
  levenshteinDistance,
  mapSpeechHardwareError,
  toPhoneticCode
} from '../utils/speechUtils.js';
import { buildAdaptiveQuiz } from '../components/DailyQuiz.jsx';
import vocabularyData from '../data/vocabulary.json';

describe('BhashaBuddy Frontend Pronunciation & Adaptive Quiz Engine', () => {
  it('computes accurate Levenshtein distance and phonetic equivalence', () => {
    expect(levenshteinDistance('Algorithm', 'Algorithm')).toBe(0);
    expect(toPhoneticCode('Variable')).toBe(toPhoneticCode('Wariable'));

    const res = evaluatePronunciation('Algorithm', 'algoritm');
    expect(res.passed).toBe(true);
    expect(res.accuracy).toBeGreaterThanOrEqual(88);
  });

  it('provides actionable hardware error diagnostics when mic is blocked or missing', () => {
    const denied = mapSpeechHardwareError('not-allowed');
    expect(denied.code).toBe('MIC_PERMISSION_DENIED');
    expect(denied.advice).toContain('Microphone');

    const missing = mapSpeechHardwareError('audio-capture');
    expect(missing.code).toBe('NO_MICROPHONE_HARDWARE');
  });

  it('builds adaptive quizzes prioritizing unmastered vocabulary words', () => {
    const masteredIds = [1, 2, 3, 4, 5];
    const quiz = buildAdaptiveQuiz(vocabularyData, masteredIds, 6);
    expect(quiz).toHaveLength(6);
    for (const q of quiz) {
      expect(masteredIds.includes(q.target.id)).toBe(false);
      expect(q.options).toHaveLength(4);
      expect(q.options.some((o) => o.id === q.target.id)).toBe(true);
    }
  });
});
