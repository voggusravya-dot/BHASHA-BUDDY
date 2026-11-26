import React from 'react';

export default function PictorialDiagram({ unit, term }) {
  // Custom lightweight vector visual diagrams per engineering unit
  if (unit === 'Computing & Algorithms') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-20 bg-indigo-50/70 rounded-xl border border-indigo-100 p-2">
        <rect x="10" y="22" width="46" height="32" rx="6" fill="#4f46e5" />
        <text x="33" y="42" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Input</text>
        <line x1="56" y1="38" x2="82" y2="38" stroke="#4f46e5" strokeWidth="2.5" />
        <polygon points="82,34 90,38 82,42" fill="#4f46e5" />
        <rect x="90" y="16" width="54" height="44" rx="8" fill="#eef2ff" stroke="#4f46e5" strokeWidth="2" />
        <text x="117" y="41" textAnchor="middle" fill="#312e81" fontSize="9" fontWeight="bold">Logic</text>
        <line x1="144" y1="38" x2="168" y2="38" stroke="#4f46e5" strokeWidth="2.5" />
        <polygon points="168,34 176,38 168,42" fill="#4f46e5" />
        <rect x="176" y="22" width="36" height="32" rx="6" fill="#10b981" />
        <text x="194" y="42" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold">Out</text>
      </svg>
    );
  }
  if (unit === 'Data & Databases') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-20 bg-emerald-50/70 rounded-xl border border-emerald-100 p-2">
        <ellipse cx="55" cy="20" rx="34" ry="8" fill="#059669" />
        <path d="M21 20 v34 c0 5 68 5 68 0 v-34" fill="#10b981" opacity="0.85" />
        <ellipse cx="55" cy="20" rx="34" ry="8" fill="#34d399" />
        <text x="55" y="44" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">DB Store</text>
        <line x1="94" y1="38" x2="128" y2="38" stroke="#059669" strokeWidth="2" strokeDasharray="4 2" />
        <rect x="132" y="16" width="76" height="44" rx="6" fill="#fff" stroke="#059669" strokeWidth="1.5" />
        <line x1="132" y1="30" x2="208" y2="30" stroke="#059669" strokeWidth="1" />
        <line x1="132" y1="44" x2="208" y2="44" stroke="#059669" strokeWidth="1" />
        <text x="170" y="26" textAnchor="middle" fill="#065f46" fontSize="8" fontWeight="bold">ID | KEY | VAL</text>
      </svg>
    );
  }
  if (unit === 'Web & Cloud') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-20 bg-sky-50/70 rounded-xl border border-sky-100 p-2">
        <rect x="14" y="22" width="48" height="32" rx="6" fill="#0284c7" />
        <text x="38" y="41" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold">Client</text>
        <line x1="64" y1="33" x2="146" y2="33" stroke="#0284c7" strokeWidth="2" />
        <line x1="146" y1="44" x2="64" y2="44" stroke="#38bdf8" strokeWidth="2" />
        <text x="105" y="27" textAnchor="middle" fill="#0369a1" fontSize="8">HTTP / API</text>
        <rect x="148" y="16" width="58" height="44" rx="10" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
        <text x="177" y="41" textAnchor="middle" fill="#0c4a6e" fontSize="9" fontWeight="bold">Cloud</text>
      </svg>
    );
  }
  if (unit === 'AI & Networks') {
    return (
      <svg viewBox="0 0 220 76" className="w-full h-20 bg-purple-50/70 rounded-xl border border-purple-100 p-2">
        <circle cx="38" cy="22" r="8" fill="#7c3aed" />
        <circle cx="38" cy="54" r="8" fill="#7c3aed" />
        <circle cx="110" cy="38" r="10" fill="#9333ea" />
        <circle cx="182" cy="22" r="8" fill="#ec4899" />
        <circle cx="182" cy="54" r="8" fill="#ec4899" />
        <line x1="46" y1="22" x2="100" y2="38" stroke="#a855f7" strokeWidth="2" />
        <line x1="46" y1="54" x2="100" y2="38" stroke="#a855f7" strokeWidth="2" />
        <line x1="120" y1="38" x2="174" y2="22" stroke="#d946ef" strokeWidth="2" />
        <line x1="120" y1="38" x2="174" y2="54" stroke="#d946ef" strokeWidth="2" />
        <text x="110" y="67" textAnchor="middle" fill="#581c87" fontSize="8" fontWeight="bold">{term}</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 220 76" className="w-full h-20 bg-amber-50/70 rounded-xl border border-amber-100 p-2">
      <rect x="65" y="14" width="90" height="48" rx="6" fill="#d97706" />
      <rect x="77" y="24" width="66" height="28" rx="3" fill="#fef3c7" />
      <text x="110" y="41" textAnchor="middle" fill="#92400e" fontSize="9" fontWeight="bold">SYSTEM CHIP</text>
      <line x1="45" y1="26" x2="65" y2="26" stroke="#b45309" strokeWidth="3" />
      <line x1="45" y1="50" x2="65" y2="50" stroke="#b45309" strokeWidth="3" />
      <line x1="155" y1="26" x2="175" y2="26" stroke="#b45309" strokeWidth="3" />
      <line x1="155" y1="50" x2="175" y2="50" stroke="#b45309" strokeWidth="3" />
    </svg>
  );
}
