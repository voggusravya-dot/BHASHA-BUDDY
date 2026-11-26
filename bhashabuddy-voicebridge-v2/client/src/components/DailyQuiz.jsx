import React, { useState, useMemo } from 'react';
import { CheckCircle2, XCircle, Award, RotateCcw, Volume2, Headphones, Sparkles } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { speakEnglish } from '../utils/speechUtils.js';

export function buildAdaptiveQuiz(words, masteredIds = [], count = 6) {
  // Prioritize unmastered words first for spaced-repetition reinforcement
  const unmastered = words.filter((w) => !masteredIds.includes(w.id));
  const mastered = words.filter((w) => masteredIds.includes(w.id));
  const pool = [
    ...[...unmastered].sort(() => 0.5 - Math.random()),
    ...[...mastered].sort(() => 0.5 - Math.random())
  ].slice(0, count);

  const drillTypes = ['meaning', 'sentence', 'listening'];

  return pool.map((target, idx) => {
    // Pick distractors from same unit when possible for higher educational rigor
    const sameUnit = words.filter((w) => w.id !== target.id && w.unit === target.unit);
    const others = words.filter((w) => w.id !== target.id && w.unit !== target.unit);
    const distractors = [
      ...[...sameUnit].sort(() => 0.5 - Math.random()),
      ...[...others].sort(() => 0.5 - Math.random())
    ].slice(0, 3);

    const options = [...distractors, target].sort(() => 0.5 - Math.random());
    const type = drillTypes[idx % drillTypes.length];
    return { target, options, type };
  });
}

export default function DailyQuiz({ words, masteredIds = [], onQuizWordCorrect }) {
  const { lang, t } = useLanguage();
  const [seed, setSeed] = useState(0);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [missedWords, setMissedWords] = useState([]);
  const [finished, setFinished] = useState(false);

  const questions = useMemo(() => buildAdaptiveQuiz(words, masteredIds, 6), [words, seed]);

  const currentQ = questions[qIndex];
  const regional = currentQ.target[lang] || currentQ.target.te;

  const handleSubmit = () => {
    if (!selectedOption || isSubmitted) return;
    setIsSubmitted(true);
    if (selectedOption.id === currentQ.target.id) {
      setScore((s) => s + 1);
      onQuizWordCorrect(currentQ.target.id, 'quiz');
    } else {
      setMissedWords((prev) => [...prev, currentQ.target]);
    }
  };

  const handleNext = () => {
    if (qIndex + 1 >= questions.length) {
      setFinished(true);
    } else {
      setQIndex((i) => i + 1);
      setSelectedOption(null);
      setIsSubmitted(false);
    }
  };

  const handleRestart = () => {
    setSeed((s) => s + 1);
    setQIndex(0);
    setSelectedOption(null);
    setIsSubmitted(false);
    setScore(0);
    setMissedWords([]);
    setFinished(false);
  };

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="bg-white rounded-3xl shadow-md border border-slate-200 p-8 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 flex items-center justify-center">
          <Award className="w-9 h-9 text-amber-600" />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-900">{t.quizComplete}</h2>
        <div className="flex items-center justify-center gap-4">
          <p className="text-4xl font-black text-indigo-600">
            {score} / {questions.length}
          </p>
          <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-sm">
            {pct}% Accuracy (+{score * 15} XP)
          </span>
        </div>

        {missedWords.length > 0 && (
          <div className="max-w-lg mx-auto text-left bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
            <p className="text-xs font-bold uppercase text-amber-800">Review Missed Terms:</p>
            {missedWords.map((w) => (
              <div key={w.id} className="text-sm text-slate-800 flex justify-between">
                <span className="font-bold">{w.term}</span>
                <span className="text-slate-600">{(w[lang] || w.te).word}</span>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={handleRestart}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm transition"
        >
          <RotateCcw className="w-4 h-4" />
          {t.restartQuiz}
        </button>
      </div>
    );
  }

  const maskedSentence = currentQ.target.example.replace(
    new RegExp(currentQ.target.term, 'gi'),
    '________'
  );

  return (
    <div className="bg-white rounded-3xl shadow-md border border-slate-200 p-6 sm:p-8 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">{t.quizTitle}</h2>
          <p className="text-xs text-slate-500">{t.quizSubtitle}</p>
        </div>
        <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-sm font-bold">
          {t.questionOf} {qIndex + 1} / {questions.length}
        </span>
      </div>

      {/* Prompt Box */}
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
        {currentQ.type === 'meaning' && (
          <>
            <span className="text-xs font-bold uppercase text-indigo-600">
              Drill 1: Bilingual Concept Match
            </span>
            <p className="text-xl font-bold text-slate-900">{regional.word}</p>
            <p className="text-sm text-slate-700">{regional.meaning}</p>
          </>
        )}

        {currentQ.type === 'sentence' && (
          <>
            <span className="text-xs font-bold uppercase text-emerald-600">
              Drill 2: Engineering Context Completion ({regional.word})
            </span>
            <p className="text-lg font-semibold text-slate-900">“{maskedSentence}”</p>
          </>
        )}

        {currentQ.type === 'listening' && (
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase text-purple-600">
              Drill 3: Audio Comprehension Challenge
            </span>
            <p className="text-sm text-slate-700">
              Listen to the spoken engineering term and select the matching written word:
            </p>
            <button
              onClick={() => speakEnglish(currentQ.target.term, 0.85)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-bold shadow-sm"
            >
              <Headphones className="w-4 h-4" />
              Play Spoken Word
            </button>
          </div>
        )}
      </div>

      {/* Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {currentQ.options.map((opt) => {
          const isSelected = selectedOption?.id === opt.id;
          const isCorrect = opt.id === currentQ.target.id;

          let btnStyle =
            'border-slate-200 hover:border-indigo-400 bg-white text-slate-800';
          if (isSubmitted) {
            if (isCorrect) {
              btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold';
            } else if (isSelected) {
              btnStyle = 'border-rose-500 bg-rose-50 text-rose-950';
            }
          } else if (isSelected) {
            btnStyle = 'border-indigo-600 bg-indigo-50 text-indigo-950 font-bold';
          }

          return (
            <button
              key={opt.id}
              onClick={() => !isSubmitted && setSelectedOption(opt)}
              className={`p-4 rounded-2xl border-2 text-left flex items-center justify-between transition ${btnStyle}`}
            >
              <div>
                <p className="text-base font-bold">{opt.term}</p>
                <p className="text-xs text-slate-500 font-mono">/{opt.phonetic}/</p>
              </div>
              {isSubmitted && isCorrect && (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              )}
              {isSubmitted && isSelected && !isCorrect && (
                <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Post-answer Bilingual Explanation */}
      {isSubmitted && (
        <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 text-sm text-slate-800 flex items-start gap-2.5">
          <Sparkles className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-indigo-950">
              {currentQ.target.term} — {regional.word}
            </p>
            <p className="mt-0.5">{regional.meaning}</p>
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex items-center justify-between pt-2">
        {isSubmitted ? (
          <button
            onClick={() => speakEnglish(currentQ.target.example, 0.9)}
            className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline"
          >
            <Volume2 className="w-4 h-4" />
            {t.listenSentence}
          </button>
        ) : (
          <div />
        )}

        {!isSubmitted ? (
          <button
            onClick={handleSubmit}
            disabled={!selectedOption}
            className="px-6 py-2.5 rounded-xl bg-indigo-600 disabled:opacity-40 hover:bg-indigo-700 text-white font-bold text-sm transition"
          >
            {t.submitAnswer}
          </button>
        ) : (
          <button
            onClick={handleNext}
            className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition"
          >
            {t.nextQuestion}
          </button>
        )}
      </div>
    </div>
  );
}
