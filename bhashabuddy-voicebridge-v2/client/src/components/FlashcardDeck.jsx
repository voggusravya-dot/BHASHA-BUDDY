import React, { useState, useEffect, useRef } from 'react';
import {
  Volume2,
  Mic,
  MicOff,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Sparkles,
  BookOpen,
  Gauge,
  AlertTriangle,
  ShieldCheck
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import {
  speakEnglish,
  evaluatePronunciation,
  mapSpeechHardwareError
} from '../utils/speechUtils.js';
import { apiRequest } from '../services/apiClient.js';
import PictorialDiagram from './PictorialDiagram.jsx';

export default function FlashcardDeck({
  words,
  masteredIds,
  onWordPracticed,
  onToggleMastered
}) {
  const { lang, t } = useLanguage();
  const [selectedUnit, setSelectedUnit] = useState('All');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [hardwareError, setHardwareError] = useState(null);
  const [evalResult, setEvalResult] = useState(null);
  const [fallbackInput, setFallbackInput] = useState('');
  const recognitionRef = useRef(null);

  const units = ['All', ...Array.from(new Set(words.map((w) => w.unit)))];
  const filteredWords =
    selectedUnit === 'All' ? words : words.filter((w) => w.unit === selectedUnit);

  const currentWord = filteredWords[currentIndex] || filteredWords[0];

  useEffect(() => {
    setCurrentIndex(0);
    setEvalResult(null);
    setHardwareError(null);
    setFallbackInput('');
  }, [selectedUnit]);

  const handleScoreAndSync = async (transcript) => {
    const localRes = evaluatePronunciation(currentWord.term, transcript);
    setEvalResult(localRes);
    if (localRes.passed) {
      onWordPracticed(currentWord.id);
    }
    // Sync pronunciation attempt with SQLite backend (gracefully continues offline if server stopped)
    try {
      const remoteRes = await apiRequest('/pronunciation/evaluate', {
        method: 'POST',
        body: JSON.stringify({
          wordId: currentWord.id,
          targetWord: currentWord.term,
          spokenTranscript: transcript
        })
      });
      if (remoteRes && typeof remoteRes.accuracy === 'number') {
        setEvalResult((prev) => ({
          ...prev,
          accuracy: remoteRes.accuracy,
          distance: remoteRes.distance,
          phoneticMatch: remoteRes.phoneticMatch,
          passed: remoteRes.passed,
          feedbackKey: remoteRes.feedbackKey,
          syncedToDb: true
        }));
      }
    } catch {
      // Offline mode preserved
    }
  };

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setHardwareError(mapSpeechHardwareError('unsupported'));
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event) => {
      setHardwareError(null);
      const transcripts = [];
      for (let i = 0; i < event.results[0].length; i++) {
        transcripts.push(event.results[0][i].transcript);
      }
      let bestTranscript = transcripts[0];
      let bestEval = evaluatePronunciation(currentWord.term, transcripts[0]);
      for (const tr of transcripts.slice(1)) {
        const candidate = evaluatePronunciation(currentWord.term, tr);
        if (candidate.accuracy > bestEval.accuracy) {
          bestEval = candidate;
          bestTranscript = tr;
        }
      }
      setIsListening(false);
      handleScoreAndSync(bestTranscript);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setHardwareError(mapSpeechHardwareError(event?.error));
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    return () => {
      try {
        recognition.abort();
      } catch {}
    };
  }, [currentWord]);

  const handleStartListening = async () => {
    setEvalResult(null);
    setHardwareError(null);

    if (!recognitionRef.current) {
      setSpeechSupported(false);
      setHardwareError(mapSpeechHardwareError('unsupported'));
      return;
    }

    // Explicitly probe microphone permissions/hardware before starting recognition
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (err) {
        const errCode =
          err?.name === 'NotAllowedError'
            ? 'not-allowed'
            : err?.name === 'NotFoundError'
            ? 'audio-capture'
            : 'unknown';
        setHardwareError(mapSpeechHardwareError(errCode));
        return;
      }
    }

    setIsListening(true);
    try {
      recognitionRef.current.start();
    } catch {
      setIsListening(false);
      setHardwareError(mapSpeechHardwareError('unknown'));
    }
  };

  const handleFallbackSubmit = (e) => {
    e.preventDefault();
    const cleaned = fallbackInput.replace(/[<>]/g, '').trim();
    if (!cleaned) return;
    handleScoreAndSync(cleaned);
  };

  const goPrev = () => {
    setEvalResult(null);
    setHardwareError(null);
    setFallbackInput('');
    setCurrentIndex((prev) => (prev === 0 ? filteredWords.length - 1 : prev - 1));
  };

  const goNext = () => {
    setEvalResult(null);
    setHardwareError(null);
    setFallbackInput('');
    setCurrentIndex((prev) => (prev === filteredWords.length - 1 ? 0 : prev + 1));
  };

  if (!currentWord) return null;

  const regionalData = currentWord[lang] || currentWord.te;
  const isMastered = masteredIds.includes(currentWord.id);

  return (
    <div className="space-y-5">
      {/* Unit Filter & Card Counter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <label className="text-sm font-semibold text-slate-700">{t.unitFilter}:</label>
          <select
            value={selectedUnit}
            onChange={(e) => setSelectedUnit(e.target.value)}
            className="text-sm rounded-lg border border-slate-300 px-3 py-1.5 bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {u === 'All' ? t.allUnits : u}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700">
            {currentWord.difficulty}
          </span>
          <span className="text-sm font-bold text-slate-600">
            {currentIndex + 1} / {filteredWords.length}
          </span>
        </div>
      </div>

      {/* Main Flashcard */}
      <div className="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-indigo-600 to-blue-600 px-6 py-4 text-white flex items-center justify-between">
          <span className="text-xs uppercase tracking-wider font-semibold bg-white/20 px-3 py-1 rounded-full">
            {currentWord.unit}
          </span>
          <button
            onClick={() => onToggleMastered(currentWord.id)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full transition ${
              isMastered
                ? 'bg-emerald-400 text-slate-900'
                : 'bg-white/20 hover:bg-white/30 text-white'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            {isMastered ? t.masteredBadge : t.markMastered}
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* English Term + Phonetic + Pictorial Diagram */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-center">
            <div className="md:col-span-2 space-y-2">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {currentWord.term}
              </h2>
              <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1 rounded-lg text-sm font-medium">
                <Gauge className="w-4 h-4 text-amber-600" />
                <span>{t.phoneticGuide}:</span>
                <span className="font-mono font-bold">/{currentWord.phonetic}/</span>
              </div>
            </div>
            <div>
              <PictorialDiagram unit={currentWord.unit} term={currentWord.term} />
            </div>
          </div>

          {/* Regional Bilingual Explanation Box */}
          <div className="bg-indigo-50/70 border border-indigo-100 rounded-2xl p-5 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
              {t.regionalExplanation}
            </p>
            <p className="text-xl sm:text-2xl font-bold text-indigo-950">
              {regionalData.word}
            </p>
            <p className="text-base text-slate-700 leading-relaxed">
              {regionalData.meaning}
            </p>
          </div>

          {/* Contextual Engineering Sentence */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                {t.engineeringContext}
              </p>
              <p className="text-slate-800 font-medium italic">
                “{currentWord.example}”
              </p>
            </div>
            <button
              onClick={() =>
                speakEnglish(currentWord.example, 0.92, {
                  onError: (msg) =>
                    setHardwareError({
                      code: 'TTS_ERROR',
                      title: 'Audio Output Notice',
                      advice: msg
                    })
                })
              }
              className="shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-sm font-semibold shadow-sm transition"
            >
              <Volume2 className="w-4 h-4 text-indigo-600" />
              {t.listenSentence}
            </button>
          </div>

          {/* Audio Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <button
              onClick={() => speakEnglish(currentWord.term, 0.95)}
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-sm transition"
            >
              <Volume2 className="w-5 h-5" />
              {t.listenWord}
            </button>

            <button
              onClick={() => speakEnglish(currentWord.term, 0.65)}
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-sky-100 hover:bg-sky-200 text-sky-900 font-bold transition"
            >
              <Volume2 className="w-5 h-5" />
              {t.listenSlow}
            </button>

            <button
              onClick={handleStartListening}
              disabled={isListening}
              className={`relative flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl font-bold text-white shadow-sm transition ${
                isListening
                  ? 'bg-rose-600 mic-pulse'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              {isListening ? t.listening : t.speakNow}
            </button>
          </div>

          {/* Granular Hardware / Permission Diagnostic Alert */}
          {hardwareError && (
            <div
              role="alert"
              className="rounded-2xl p-4 bg-rose-50 border border-rose-300 text-rose-950 flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="font-bold">
                  {hardwareError.title}{' '}
                  <span className="font-mono text-xs text-rose-700">({hardwareError.code})</span>
                </p>
                <p className="text-rose-800 mt-0.5">{hardwareError.advice}</p>
              </div>
            </div>
          )}

          {/* Pronunciation Feedback Card */}
          {evalResult && (
            <div
              className={`rounded-2xl p-5 border-2 transition-all ${
                evalResult.passed
                  ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                  : 'bg-amber-50 border-amber-400 text-amber-950'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles
                    className={`w-6 h-6 ${
                      evalResult.passed ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  />
                  <span className="text-lg font-extrabold">
                    {t.pronunciationMatch}: {evalResult.accuracy}%
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {evalResult.phoneticMatch && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold bg-indigo-100 text-indigo-800 px-2 py-1 rounded-md">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Phonetic Match
                    </span>
                  )}
                  <span className="text-xs font-mono bg-white/80 px-2.5 py-1 rounded-md border border-slate-200">
                    Heard: "{evalResult.matchedText}" (Edit dist: {evalResult.distance})
                  </span>
                </div>
              </div>
              <p className="mt-2 text-sm font-medium">{t[evalResult.feedbackKey]}</p>
            </div>
          )}

          {/* Text Fallback */}
          <form
            onSubmit={handleFallbackSubmit}
            className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <span className="text-xs text-slate-500 font-medium">
              {!speechSupported ? '⚠️ Browser Speech API unavailable. ' : ''}
              {t.fallbackLabel}
            </span>
            <div className="flex flex-1 gap-2">
              <input
                type="text"
                maxLength={60}
                value={fallbackInput}
                onChange={(e) => setFallbackInput(e.target.value)}
                placeholder={`e.g. ${currentWord.term}`}
                className="flex-1 text-sm px-3 py-1.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold"
              >
                {t.checkText}
              </button>
            </div>
          </form>
        </div>

        {/* Bottom Navigation Bar */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={goPrev}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-sm transition"
          >
            <ChevronLeft className="w-4 h-4" />
            {t.prevWord}
          </button>

          <button
            onClick={goNext}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition"
          >
            {t.nextWord}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
