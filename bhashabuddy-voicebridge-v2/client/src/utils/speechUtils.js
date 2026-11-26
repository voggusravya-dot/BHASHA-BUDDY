/**
 * Indian Regional Phonetic Normalizer (matches backend scorer for offline parity).
 */
export function toPhoneticCode(word = '') {
  let s = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';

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
  const collapsed = s.replace(/(.)\1+/g, '$1');
  return firstLetter + collapsed.slice(1).replace(/[aeiouy]/g, '');
}

/**
 * Computes Levenshtein edit distance between two strings.
 */
export function levenshteinDistance(a = '', b = '') {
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
 * Evaluates spoken transcript against target technical word using Hybrid Phonetic + Levenshtein matching.
 */
export function evaluatePronunciation(targetWord, spokenTranscript) {
  const cleanTarget = String(targetWord || '').toLowerCase().trim();
  const cleanSpoken = String(spokenTranscript || '').toLowerCase().trim();

  if (!cleanTarget || !cleanSpoken) {
    return {
      accuracy: 0,
      distance: cleanTarget.length,
      phoneticMatch: false,
      passed: false,
      feedbackKey: 'tryAgain',
      matchedText: spokenTranscript || ''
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
    accuracy,
    distance: bestDistance,
    phoneticMatch,
    passed,
    feedbackKey,
    matchedText: spokenTranscript
  };
}

/**
 * Maps Web Speech API error codes to clear, user-friendly hardware diagnostics.
 */
export function mapSpeechHardwareError(errorCode) {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return {
        code: 'MIC_PERMISSION_DENIED',
        title: 'Microphone Permission Blocked',
        advice: 'Click the lock icon in your browser address bar, allow Microphone access, or use the phonetic text box below.'
      };
    case 'audio-capture':
      return {
        code: 'NO_MICROPHONE_HARDWARE',
        title: 'No Microphone Detected',
        advice: 'Check that your headset or device microphone is plugged in and not used by another app.'
      };
    case 'no-speech':
      return {
        code: 'NO_SPEECH_DETECTED',
        title: 'No Voice Detected',
        advice: 'We could not hear anything. Move closer to the mic, tap "Speak Word", and pronounce clearly.'
      };
    case 'network':
      return {
        code: 'SPEECH_NETWORK_ERROR',
        title: 'Offline / Speech Service Unreachable',
        advice: 'Browser cloud speech recognition needs internet. Use the offline phonetic text check below!'
      };
    default:
      return {
        code: 'SPEECH_UNAVAILABLE',
        title: 'Voice Capture Interrupted',
        advice: 'Please try speaking again or type the word in the fallback box below.'
      };
  }
}

/**
 * Speaks text using native browser Web Speech Synthesis with graceful error reporting.
 */
export function speakEnglish(text, rate = 0.92, { onEnd, onError } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onError) onError('Text-to-Speech is unavailable in this browser.');
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = rate;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.includes('en-IN')) ||
      voices.find((v) => v.lang.startsWith('en'));
    if (preferredVoice) utterance.voice = preferredVoice;

    if (onEnd) utterance.onend = onEnd;
    utterance.onerror = () => {
      if (onError) onError('Audio playback interrupted. Check device speaker volume.');
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    if (onError) onError('Audio output failed.');
    return false;
  }
}
