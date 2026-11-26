import React from 'react';
import { Flame, Target, Trophy, Calendar, Sliders } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function HabitTrackerCard({
  todayCount,
  dailyGoal,
  onChangeDailyGoal,
  streak,
  xp,
  masteredCount,
  totalWords,
  habitHistory = []
}) {
  const { t } = useLanguage();
  const goalPct = Math.min(100, Math.round((todayCount / dailyGoal) * 100));
  const level = Math.floor(xp / 100) + 1;

  // Build 7-day habit calendar strip
  const last7Days = Array.from({ length: 7 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    const iso = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 2);
    const found = habitHistory.find((h) => h.date === iso);
    const count = iso === new Date().toISOString().slice(0, 10) ? todayCount : found?.count || 0;
    return { iso, label, count, metGoal: count >= dailyGoal, active: count > 0 };
  });

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Daily Goal + 7-Day Habit Strip */}
      <div className="lg:col-span-2 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-600" />
            <span className="text-sm font-bold text-slate-800">{t.dailyGoal}</span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
              Level {level} · {xp} XP
            </span>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1 text-xs text-slate-500 font-semibold">
              <Sliders className="w-3.5 h-3.5" />
              Target:
              <select
                value={dailyGoal}
                onChange={(e) => onChangeDailyGoal(Number(e.target.value))}
                className="ml-1 rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-slate-800 font-bold"
              >
                {[3, 5, 8, 10].map((g) => (
                  <option key={g} value={g}>
                    {g}/day
                  </option>
                ))}
              </select>
            </label>
            <span className="text-sm font-extrabold text-indigo-600">
              {todayCount} / {dailyGoal} {t.wordsCompleted}
            </span>
          </div>
        </div>

        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 rounded-full transition-all duration-500"
            style={{ width: `${goalPct}%` }}
          />
        </div>

        {/* 7-Day Habit Consistency Strip */}
        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Calendar className="w-3.5 h-3.5 text-indigo-500" />
            7-Day Habit Log
          </span>
          <div className="flex items-center gap-1.5">
            {last7Days.map((day) => (
              <div
                key={day.iso}
                title={`${day.iso}: ${day.count} words`}
                className={`w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-bold border ${
                  day.metGoal
                    ? 'bg-emerald-500 border-emerald-600 text-white'
                    : day.active
                    ? 'bg-indigo-100 border-indigo-300 text-indigo-800'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                {day.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Streak & Mastery Counters */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-600">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xl font-black text-slate-900">{streak}</p>
            <p className="text-xs font-semibold text-slate-500">{t.streak}</p>
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-600">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xl font-black text-slate-900">
              {masteredCount}/{totalWords}
            </p>
            <p className="text-xs font-semibold text-slate-500">{t.mastered}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
