import React, { useState } from 'react';
import { Send, Bot, Volume2 } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.jsx';
import { speakEnglish } from '../utils/speechUtils.js';

export default function BhashaBot({ words }) {
  const { lang, t } = useLanguage();
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Namaste! Ask me about any technical English word (e.g., "Algorithm", "Latency", "Bandwidth", "Recursion") and I will explain it bilingually with placement interview tips!',
      englishTerm: null
    }
  ]);

  const handleSend = (e) => {
    e.preventDefault();
    const query = input.trim();
    if (!query) return;

    const userMsg = { sender: 'user', text: query };
    const lower = query.toLowerCase();

    const matched = words.find(
      (w) =>
        lower.includes(w.term.toLowerCase()) ||
        (w.te?.word && lower.includes(w.te.word.toLowerCase())) ||
        (w.hi?.word && lower.includes(w.hi.word.toLowerCase())) ||
        (w.ta?.word && lower.includes(w.ta.word.toLowerCase()))
    );

    let botReply;
    if (matched) {
      const reg = matched[lang] || matched.te;
      botReply = {
        sender: 'bot',
        englishTerm: matched.term,
        text: `${matched.term} (/${matched.phonetic}/) → ${reg.word}

${reg.meaning}

Interview Example: "${matched.example}"`
      };
    } else {
      const suggestions = words
        .slice(0, 4)
        .map((w) => w.term)
        .join(', ');
      botReply = {
        sender: 'bot',
        englishTerm: null,
        text: `I searched our 50-word engineering repository for "${query}". Try asking about terms like: ${suggestions}, Database, Cache, or Bandwidth!`
      };
    }

    setMessages((prev) => [...prev, userMsg, botReply]);
    setInput('');
  };

  return (
    <div className="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden flex flex-col h-[520px]">
      <div className="bg-indigo-600 text-white px-6 py-4 flex items-center gap-3">
        <div className="p-2 bg-white/20 rounded-xl">
          <Bot className="w-6 h-6" />
        </div>
        <div>
          <h2 className="font-extrabold text-lg">{t.buddyTitle}</h2>
          <p className="text-xs text-indigo-100">{t.buddySubtitle}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line shadow-sm ${
                m.sender === 'user'
                  ? 'bg-indigo-600 text-white rounded-br-none'
                  : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none'
              }`}
            >
              <p>{m.text}</p>
              {m.englishTerm && (
                <button
                  onClick={() => speakEnglish(m.englishTerm, 0.9)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-lg hover:bg-indigo-100"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Pronounce "{m.englishTerm}"
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSend}
        className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.buddyPlaceholder}
          className="flex-1 text-sm px-4 py-2.5 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm"
        >
          <Send className="w-4 h-4" />
          {t.send}
        </button>
      </form>
    </div>
  );
}
