/**
 * Indian Regional Phonetic Normalizer (Soundex + Regional Consonant/Vowel Equivalence).
 * Bridges regional pronunciation patterns (e.g., v/w, th/t/d, z/j, ph/f, schwa insertion).
 */
function toPhoneticCode(word = '') {
  let s = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';

  // Regional Indian English phoneme normalizations
  s = s
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/bh/g, 'b')
    .replace(/gh/g, 'g')
    .replace(/kh/g, 'k')
    .replace(/zh/g, 'z')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/q/g, 'k')
    .replace(/x/g, 'ks')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k');

  const firstLetter = s[0];
  // Collapse consecutive duplicate consonants
  const collapsed = s.replace(/(.)\1+/g, '$1');
  // Strip interior vowels while keeping initial sound structure
  const consonantSkeleton = firstLetter + collapsed.slice(1).replace(/[aeiouy]/g, '');
  return consonantSkeleton;
}

/**
 * Standard dynamic programming Levenshtein Edit Distance.
 */
function levenshteinDistance(a = '', b = '') {
  const s1 = a.toLowerCase().replace(/[^a-z0-9]/g, '');
  const s2 = b.toLowerCase().replace(/[^a-z0-9]/g, '');

  const dp = Array.from({ length: s1.length + 1 }, () => Array(s2.length + 1).fill(0));
  for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
  for (let j = 0; j <= s2.length; j++) dp[0][j] = j;

  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[s1.length][s2.length];
}

/**
 * Hybrid Pronunciation Evaluator combining Levenshtein distance + Phonetic Skeleton similarity.
 */
function evaluatePronunciation(targetWord, spokenTranscript) {
  const cleanTarget = String(targetWord || '').toLowerCase().trim();
  const cleanSpoken = String(spokenTranscript || '').toLowerCase().trim();

  if (!cleanTarget || !cleanSpoken) {
    return {
      targetWord,
      spokenTranscript,
      distance: cleanTarget.length,
      phoneticMatch: false,
      accuracy: 0,
      passed: false,
      feedbackKey: 'tryAgain'
    };
  }

  const tokens = cleanSpoken.split(/\s+/);
  let bestDistance = levenshteinDistance(cleanTarget, cleanSpoken);
  let bestToken = cleanSpoken;

  for (const token of tokens) {
    const d = levenshteinDistance(cleanTarget, token);
    if (d < bestDistance) {
      bestDistance = d;
      bestToken = token;
    }
  }

  const targetPhonetic = toPhoneticCode(cleanTarget);
  const spokenPhonetic = toPhoneticCode(bestToken);
  const phoneticDistance = levenshteinDistance(targetPhonetic, spokenPhonetic);
  const phoneticMatch = targetPhonetic === spokenPhonetic || phoneticDistance <= 1;

  const maxLen = Math.max(cleanTarget.length, bestToken.length, 1);
  let accuracy = Math.round(((maxLen - bestDistance) / maxLen) * 100);

  // Accent-aware scoring boost when phonetic skeleton matches regional Indian English
  if (phoneticMatch && bestDistance <= 2) {
    accuracy = Math.max(accuracy, bestDistance === 0 ? 100 : bestDistance === 1 ? 95 : 88);
  } else if (bestDistance === 1) {
    accuracy = Math.max(accuracy, 92);
  } else if (bestDistance === 2) {
    accuracy = Math.max(accuracy, 80);
  }

  accuracy = Math.max(0, Math.min(100, accuracy));
  const passed = bestDistance <= 2 || phoneticMatch || accuracy >= 75;
  const feedbackKey = accuracy >= 90 ? 'excellent' : passed ? 'goodJob' : 'tryAgain';

  return {
    targetWord,
    spokenTranscript,
    matchedToken: bestToken,
    distance: bestDistance,
    phoneticCode: targetPhonetic,
    phoneticMatch,
    accuracy,
    passed,
    feedbackKey
  };
}

module.exports = { toPhoneticCode, levenshteinDistance, evaluatePronunciation };
