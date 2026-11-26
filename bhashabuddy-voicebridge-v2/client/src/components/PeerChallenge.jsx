import React, { useState, useEffect } from 'react';
import { ThumbsUp, Volume2, Users, Send } from 'lucide-react';
import { speakEnglish } from '../utils/speechUtils.js';
import { apiRequest } from '../services/apiClient.js';

const FALLBACK_PEERS = [
  {
    id: 1,
    alias: 'Ananya_ECE',
    region: 'Warangal, Telangana',
    term: 'Algorithm',
    phonetic_note: 'Stress on first syllable: AL-guh-ri-thuhm',
    accuracy: 96,
    upvotes: 14
  },
  {
    id: 2,
    alias: 'Karthik_CSE',
    region: 'Madurai, Tamil Nadu',
    term: 'Latency',
    phonetic_note: 'Clear crisp T sound: LAY-tuhn-see',
    accuracy: 92,
    upvotes: 11
  },
  {
    id: 3,
    alias: 'Priya_IT',
    region: 'Gaya, Bihar',
    term: 'Authentication',
    phonetic_note: 'Break into 5 beats: aw-then-ti-KAY-shuhn',
    accuracy: 94,
    upvotes: 19
  }
];

export default function PeerChallenge({ words }) {
  const [challenges, setChallenges] = useState(FALLBACK_PEERS);
  const [term, setTerm] = useState(words[0]?.term || 'Algorithm');
  const [note, setNote] = useState('');

  useEffect(() => {
    apiRequest('/peers')
      .then((data) => {
        if (data?.challenges?.length) setChallenges(data.challenges);
      })
      .catch(() => {});
  }, []);

  const handleUpvote = async (id) => {
    setChallenges((prev) =>
      prev.map((c) => (c.id === id ? { ...c, upvotes: c.upvotes + 1 } : c))
    );
    try {
      await apiRequest(`/peers/${id}/upvote`, { method: 'POST' });
    } catch {}
  };

  const handleShare = async (e) => {
    e.preventDefault();
    const cleanNote = note.replace(/[<>]/g, '').trim();
    if (!cleanNote) return;

    const selectedObj = words.find((w) => w.term === term) || words[0];
    const optimistic = {
      id: Date.now(),
      alias: 'You_Student',
      region: 'Campus Learner',
      term: selectedObj.term,
      phonetic_note: cleanNote,
      accuracy: 95,
      upvotes: 1
    };
    setChallenges((prev) => [optimistic, ...prev]);
    setNote('');

    try {
      const res = await apiRequest('/peers', {
        method: 'POST',
        body: JSON.stringify({
          wordId: selectedObj.id,
          term: selectedObj.term,
          phoneticNote: cleanNote,
          accuracy: 95
        })
      });
      if (res?.challenge) {
        setChallenges((prev) => [res.challenge, ...prev.filter((c) => c.id !== optimistic.id)]);
      }
    } catch {}
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-3xl shadow-md border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-100 text-indigo-600">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">
              Peer Pronunciation Challenge
            </h2>
            <p className="text-xs text-slate-500">
              Listen to peer phonetic breakdowns, practice aloud, and upvote helpful tips
            </p>
          </div>
        </div>

        <form onSubmit={handleShare} className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2">
          <select
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            className="text-sm rounded-xl border border-slate-300 px-3 py-2 bg-slate-50 font-semibold"
          >
            {words.slice(0, 25).map((w) => (
              <option key={w.id} value={w.term}>
                {w.term}
              </option>
            ))}
          </select>
          <input
            type="text"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Share your pronunciation tip (e.g., Stress on AL-go)..."
            className="sm:col-span-2 text-sm px-3.5 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
          >
            <Send className="w-4 h-4" />
            Post Tip
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {challenges.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-600">
                  @{item.alias} · {item.region}
                </span>
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {item.accuracy}% Match
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">{item.term}</h3>
              <p className="text-sm text-slate-700">“{item.phonetic_note}”</p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <button
                onClick={() => speakEnglish(item.term, 0.88)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline"
              >
                <Volume2 className="w-4 h-4" />
                Hear "{item.term}"
              </button>

              <button
                onClick={() => handleUpvote(item.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 text-slate-800 hover:text-indigo-700 text-xs font-bold transition"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                Upvote ({item.upvotes})
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
