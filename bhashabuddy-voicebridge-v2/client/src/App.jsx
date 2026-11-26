import React, { useState, useEffect, useCallback } from 'react';
import {
  Languages,
  BookOpen,
  HelpCircle,
  MessageSquareText,
  Users,
  UserCheck,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useLanguage } from './context/LanguageContext.jsx';
import vocabularyData from './data/vocabulary.json';
import HabitTrackerCard from './components/HabitTrackerCard.jsx';
import FlashcardDeck from './components/FlashcardDeck.jsx';
import DailyQuiz from './components/DailyQuiz.jsx';
import PeerChallenge from './components/PeerChallenge.jsx';
import BhashaBot from './components/BhashaBot.jsx';
import { apiRequest } from './services/apiClient.js';

export default function App() {
  const { lang, setLang, t, languages } = useLanguage();
  const [activeTab, setActiveTab] = useState('flashcards');
  const [dbOnline, setDbOnline] = useState(false);
  const [studentName, setStudentName] = useState(
    () => localStorage.getItem('bb_student_name') || 'Ravi Kumar'
  );
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [nameInput, setNameInput] = useState('');

  const todayKey = new Date().toISOString().slice(0, 10);

  const [progress, setProgress] = useState(() => {
    const saved = localStorage.getItem('bb_progress_v2');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.date !== todayKey) {
        return {
          date: todayKey,
          dailyGoal: parsed.dailyGoal || 5,
          todayWordIds: [],
          masteredIds: parsed.masteredIds || [],
          streak: parsed.todayWordIds?.length > 0 ? (parsed.streak || 1) + 1 : parsed.streak || 1,
          xp: parsed.xp || 140,
          habitHistory: parsed.habitHistory || []
        };
      }
      return parsed;
    }
    return {
      date: todayKey,
      dailyGoal: 5,
      todayWordIds: [2, 3], // Pre-seeded with 2/5 so practicing "Algorithm" (id 1) moves bar to 3/5
      masteredIds: [2, 3],
      streak: 3,
      xp: 140,
      habitHistory: [{ date: todayKey, count: 2 }]
    };
  });

  // Sync initial progress from SQLite backend when available
  useEffect(() => {
    apiRequest('/progress')
      .then((data) => {
        setDbOnline(true);
        if (data?.user) {
          setStudentName(data.user.name);
          setProgress((prev) => ({
            ...prev,
            dailyGoal: data.user.dailyGoal || prev.dailyGoal,
            streak: data.user.streak || prev.streak,
            xp: data.user.xp || prev.xp,
            todayWordIds: data.todayWordIds?.length ? data.todayWordIds : prev.todayWordIds,
            masteredIds: data.masteredIds?.length ? data.masteredIds : prev.masteredIds,
            habitHistory: data.habitHistory || prev.habitHistory
          }));
        }
      })
      .catch(() => setDbOnline(false));
  }, []);

  useEffect(() => {
    localStorage.setItem('bb_progress_v2', JSON.stringify(progress));
  }, [progress]);

  const handleWordPracticed = useCallback(
    (wordId, source = 'pronunciation') => {
      setProgress((prev) => {
        const alreadyToday = prev.todayWordIds.includes(wordId);
        const alreadyMastered = prev.masteredIds.includes(wordId);
        const nextToday = alreadyToday ? prev.todayWordIds : [...prev.todayWordIds, wordId];
        return {
          ...prev,
          date: todayKey,
          todayWordIds: nextToday,
          masteredIds: alreadyMastered ? prev.masteredIds : [...prev.masteredIds, wordId],
          xp: alreadyMastered ? prev.xp : prev.xp + 15
        };
      });

      apiRequest('/progress/word', {
        method: 'POST',
        body: JSON.stringify({ wordId, source, mastered: true })
      })
        .then(() => setDbOnline(true))
        .catch(() => {});
    },
    [todayKey]
  );

  const handleToggleMastered = (wordId) => {
    const exists = progress.masteredIds.includes(wordId);
    setProgress((prev) => {
      const nextMastered = exists
        ? prev.masteredIds.filter((id) => id !== wordId)
        : [...prev.masteredIds, wordId];
      const nextToday =
        !exists && !prev.todayWordIds.includes(wordId)
          ? [...prev.todayWordIds, wordId]
          : prev.todayWordIds;
      return {
        ...prev,
        masteredIds: nextMastered,
        todayWordIds: nextToday
      };
    });

    apiRequest('/progress/word', {
      method: 'POST',
      body: JSON.stringify({ wordId, source: 'flashcard', mastered: !exists })
    }).catch(() => {});
  };

  const handleChangeDailyGoal = (newGoal) => {
    setProgress((prev) => ({ ...prev, dailyGoal: newGoal }));
    apiRequest('/progress/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ dailyGoal: newGoal })
    }).catch(() => {});
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    const cleaned = nameInput.replace(/[<>]/g, '').trim();
    if (cleaned.length < 2) return;
    setStudentName(cleaned);
    localStorage.setItem('bb_student_name', cleaned);
    setShowAuthModal(false);

    try {
      const res = await apiRequest('/auth/session', {
        method: 'POST',
        body: JSON.stringify({ name: cleaned, preferredLang: lang })
      });
      if (res?.token) {
        localStorage.setItem('bb_session_token', res.token);
        setDbOnline(true);
      }
    } catch {}
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black text-lg shadow-sm">
              వ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">
                  {t.appTitle}
                </h1>
                <span
                  title={dbOnline ? 'Connected to SQLite API' : 'Offline LocalStorage Mode'}
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    dbOnline
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {dbOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                  {dbOnline ? 'SQLite Sync' : 'Offline Ready'}
                </span>
              </div>
              <p className="text-xs text-slate-500 hidden sm:block">{t.tagline}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Student Session Pill */}
            <button
              onClick={() => {
                setNameInput(studentName);
                setShowAuthModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold border border-indigo-200 transition"
            >
              <UserCheck className="w-3.5 h-3.5" />
              {studentName}
            </button>

            {/* Language Switcher Pills */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
              <Languages className="w-4 h-4 text-indigo-600 ml-1 hidden sm:block" />
              {Object.entries(languages).map(([code, info]) => (
                <button
                  key={code}
                  onClick={() => {
                    setLang(code);
                    apiRequest('/progress/preferences', {
                      method: 'PATCH',
                      body: JSON.stringify({ preferredLang: code })
                    }).catch(() => {});
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                    lang === code
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {info.langName.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Student Profile / Token Auth Modal */}
      {showAuthModal && (
        <div className="fixed inset-0 z-30 bg-slate-900/40 flex items-center justify-center p-4">
          <form
            onSubmit={handleSignIn}
            className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-lg font-extrabold text-slate-900">Student Profile Session</h3>
            <p className="text-xs text-slate-500">
              Enter your name to sync progress & pronunciation scores with your SQLite profile.
            </p>
            <input
              type="text"
              required
              minLength={2}
              maxLength={50}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Your Name"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700"
              >
                Save Session
              </button>
            </div>
          </form>
        </div>
      )}

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 space-y-6">
        {/* Habit & Progress Tracker */}
        <HabitTrackerCard
          todayCount={progress.todayWordIds.length}
          dailyGoal={progress.dailyGoal}
          onChangeDailyGoal={handleChangeDailyGoal}
          streak={progress.streak}
          xp={progress.xp}
          masteredCount={progress.masteredIds.length}
          totalWords={vocabularyData.length}
          habitHistory={progress.habitHistory}
        />

        {/* Navigation Tabs */}
        <nav className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
          <button
            onClick={() => setActiveTab('flashcards')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold transition ${
              activeTab === 'flashcards'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            {t.navFlashcards}
          </button>

          <button
            onClick={() => setActiveTab('quiz')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold transition ${
              activeTab === 'quiz'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            {t.navQuiz}
          </button>

          <button
            onClick={() => setActiveTab('peers')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold transition ${
              activeTab === 'peers'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Users className="w-4 h-4" />
            {t.navPeers}
          </button>

          <button
            onClick={() => setActiveTab('buddy')}
            className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-bold transition ${
              activeTab === 'buddy'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <MessageSquareText className="w-4 h-4" />
            {t.navBuddy}
          </button>
        </nav>

        {/* Active View */}
        {activeTab === 'flashcards' && (
          <FlashcardDeck
            words={vocabularyData}
            masteredIds={progress.masteredIds}
            onWordPracticed={handleWordPracticed}
            onToggleMastered={handleToggleMastered}
          />
        )}

        {activeTab === 'quiz' && (
          <DailyQuiz
            words={vocabularyData}
            masteredIds={progress.masteredIds}
            onQuizWordCorrect={handleWordPracticed}
          />
        )}

        {activeTab === 'peers' && <PeerChallenge words={vocabularyData} />}

        {activeTab === 'buddy' && <BhashaBot words={vocabularyData} />}
      </main>
    </div>
  );
}
