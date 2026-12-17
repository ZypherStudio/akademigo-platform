import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Layers,
  Mic,
  Clock,
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Sparkles,
  Search,
} from 'lucide-react';
import { useGame } from '../context/GameContext';
import { CourseCategory } from '../types';
import { STUDY_FLASHCARDS, STUDY_TOPIC_GUIDES } from '../data/studyLibraryData';
import { SpeechPractice } from './SpeechPractice';
import { sound } from '../utils/audio';

export type StudyHubSubTab = 'topics' | 'flashcards' | 'speech' | 'pomodoro';

export const StudyHub: React.FC<{
  initialSubTab?: StudyHubSubTab;
}> = ({ initialSubTab = 'topics' }) => {
  const { selectedCourseId, startLesson, addXpAndGems, notes, addNote, deleteNote } = useGame();
  const [subTab, setSubTab] = useState<StudyHubSubTab>(initialSubTab);
  const [filterCat, setFilterCat] = useState<CourseCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedExampleId, setExpandedExampleId] = useState<string | null>(STUDY_TOPIC_GUIDES[0]?.id || null);

  // Flashcards state
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [masteredCardIds, setMasteredCardIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('knowza_mastered_flashcards_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Pomodoro & Personal Notes state
  const [timerMinutes, setTimerMinutes] = useState<25 | 5 | 50>(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [pomodoroDoneBanner, setPomodoroDoneBanner] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (!timerRunning) return;
    if (secondsLeft <= 0) {
      setTimerRunning(false);
      sound.playTestComplete();
      addXpAndGems(30, 5);
      setPomodoroDoneBanner(true);
      return;
    }
    const id = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning, secondsLeft, addXpAndGems]);

  const categoryPills: { id: CourseCategory | 'ALL'; label: string }[] = [
    { id: 'ALL', label: '📚 Tüm Dersler' },
    { id: 'yks', label: '🎓 YKS (TYT/AYT)' },
    { id: 'lgs', label: '📘 LGS' },
    { id: 'kpss', label: '🏛️ KPSS' },
    { id: 'ehliyet', label: '🚗 Ehliyet' },
    { id: 'dil', label: '🇬🇧 İngilizce' },
    { id: 'dil_alm', label: '🇩🇪 Almanca' },
    { id: 'kodlama', label: '💻 Kodlama & SQL' },
    { id: 'satranc', label: '♟️ Satranç' },
  ];

  const visibleGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return STUDY_TOPIC_GUIDES.filter((g) => {
      const catMatch = filterCat === 'ALL' || g.category === filterCat;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.subjectTag.toLowerCase().includes(q) ||
        g.coreSummary.toLowerCase().includes(q) ||
        g.goldenFormulas.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [filterCat, searchQuery]);

  const visibleFlashcards = useMemo(() => {
    return STUDY_FLASHCARDS.filter((c) => filterCat === 'ALL' || c.category === filterCat);
  }, [filterCat]);

  const markCardMastered = (cardId: string) => {
    sound.playCorrect();
    if (!masteredCardIds.includes(cardId)) {
      const updated = [...masteredCardIds, cardId];
      setMasteredCardIds(updated);
      addXpAndGems(5, 0);
      try {
        localStorage.setItem('knowza_mastered_flashcards_v1', JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-3.5 py-4 space-y-4 pb-28 select-none">
      {/* Top 4-Tab Study Switcher */}
      <div className="grid grid-cols-4 gap-1.5 bg-white dark:bg-[#1a2c35] p-1.5 rounded-2xl border-2 border-[#FFE2A3] dark:border-[#2b3d45] shadow-xs">
        {[
          { id: 'topics' as const, label: 'Konu & Formül', icon: BookOpen },
          { id: 'flashcards' as const, label: 'Ezber Kartı', icon: Layers },
          { id: 'speech' as const, label: 'Telaffuz 🎙️', icon: Mic },
          { id: 'pomodoro' as const, label: 'Odak & Not', icon: Clock },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                sound.playClick();
                setSubTab(t.id);
              }}
              className={`py-2 px-1.5 rounded-xl font-black text-[10px] sm:text-xs flex flex-col items-center gap-1 duo-press ${
                active
                  ? 'bg-[#FFB800] text-[#2A1E00] shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-amber-50/60'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Category Filter Strip for Topics & Flashcards */}
      {(subTab === 'topics' || subTab === 'flashcards') && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {categoryPills.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                sound.playClick();
                setFilterCat(c.id);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap border duo-press ${
                filterCat === c.id
                  ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                  : 'bg-white text-slate-700 border-slate-200'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {/* ================= TAB 1: KONU ANLATIMI & HAP FORMÜLLER ================= */}
      {subTab === 'topics' && (
        <div className="space-y-3.5 animate-duo-slide-in">
          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Konu, formül veya kural ara (örn: EBOB, SOMBAHÇEMİ, hız, SQL)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-white border-2 border-[#F2E8D5] focus:border-[#FFB800] text-xs font-bold text-slate-900 outline-none shadow-2xs"
            />
          </div>

          {visibleGuides.map((guide) => {
            const isExpanded = expandedExampleId === guide.id;
            return (
              <div
                key={guide.id}
                className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 sm:p-5 border-2 border-[#FFE2A3] dark:border-[#2b3d45] shadow-sm space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 text-[10px] font-black uppercase">
                      {guide.subjectTag} • {guide.readMinutes} dk okuma
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 leading-snug">
                      {guide.title}
                    </h3>
                  </div>
                </div>

                <p className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-relaxed">
                  {guide.coreSummary}
                </p>

                {/* Golden Formulas Box */}
                <div className="bg-amber-50/90 dark:bg-amber-950/30 rounded-2xl p-3.5 border border-amber-200 dark:border-amber-800 space-y-1.5">
                  <span className="text-[11px] font-black text-amber-900 dark:text-amber-300 uppercase flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Altın Formüller & Kurallar</span>
                  </span>
                  <ul className="space-y-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                    {guide.goldenFormulas.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center flex-shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="leading-snug">{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Exam Trap Warning */}
                <div className="bg-rose-50 dark:bg-rose-950/40 rounded-2xl p-3 border border-rose-200 dark:border-rose-800 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                  <p className="text-xs font-extrabold text-rose-900 dark:text-rose-200 leading-snug">
                    {guide.examTrap}
                  </p>
                </div>

                {/* Solved Example Toggle */}
                <div className="border border-slate-200 dark:border-[#2b3d45] rounded-2xl overflow-hidden">
                  <button
                    onClick={() => {
                      sound.playClick();
                      setExpandedExampleId(isExpanded ? null : guide.id);
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-[#131f24] flex items-center justify-between text-xs font-black text-slate-800 dark:text-slate-200"
                  >
                    <span>✍️ Çözümlü Örnek Soruyu {isExpanded ? 'Gizle' : 'Gör'}</span>
                    <span className="text-indigo-600">{isExpanded ? '▲' : '▼'}</span>
                  </button>
                  {isExpanded && (
                    <div className="p-3.5 bg-white dark:bg-[#1a2c35] space-y-2 text-xs">
                      <p className="font-black text-slate-900 dark:text-white">
                        Soru: {guide.solvedExample.question}
                      </p>
                      <p className="font-bold text-slate-600 dark:text-slate-300">
                        Çözüm: {guide.solvedExample.solution}
                      </p>
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-black">
                        ✓ Cevap: {guide.solvedExample.answer}
                      </span>
                    </div>
                  )}
                </div>

                {/* Direct Practice Test Launch Button */}
                <button
                  onClick={() => {
                    sound.playClick();
                    startLesson(guide.practiceLesson);
                  }}
                  className="w-full py-3 rounded-2xl bg-[#58cc02] hover:bg-[#46a302] text-white font-black text-xs sm:text-sm border-b-4 border-[#46a302] duo-press flex items-center justify-center gap-2 shadow-sm"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>BU KONUNUN TESTİNİ ÇÖZ (+{guide.practiceLesson.xpReward} XP)</span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= TAB 2: AKILLI EZBER KARTLARI ================= */}
      {subTab === 'flashcards' && (
        <div className="space-y-3 animate-duo-slide-in">
          <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-3 flex items-center justify-between text-xs font-black text-indigo-950">
            <span>🃏 Karta dokunarak cevabı çevir!</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900">
              Öğrenilen: {masteredCardIds.length} / {STUDY_FLASHCARDS.length}
            </span>
          </div>

          {visibleFlashcards.map((card) => {
            const isFlipped = Boolean(flippedIds[card.id]);
            const isMastered = masteredCardIds.includes(card.id);
            return (
              <div
                key={card.id}
                className={`rounded-3xl p-4 border-2 transition-colors shadow-xs space-y-3 ${
                  isFlipped
                    ? 'bg-emerald-50/90 border-emerald-300'
                    : 'bg-white border-[#FFE2A3]'
                }`}
              >
                <div
                  onClick={() => {
                    sound.playClick();
                    setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                  }}
                  className="cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      {card.subject} • {isFlipped ? '✅ CEVAP & KURAL' : '❓ SORU'}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">💡 {card.memoryTip}</span>
                  </div>
                  <p className="text-sm font-black text-slate-900 leading-snug">
                    {isFlipped ? card.back : card.front}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-200/70">
                  <button
                    onClick={() => {
                      sound.playClick();
                      setFlippedIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                    }}
                    className="text-xs font-extrabold text-indigo-700"
                  >
                    {isFlipped ? 'Soruya Dön ↺' : 'Cevabı Gör 👁️'}
                  </button>
                  <button
                    onClick={() => markCardMastered(card.id)}
                    disabled={isMastered}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs duo-press flex items-center gap-1 ${
                      isMastered
                        ? 'bg-emerald-200 text-emerald-900'
                        : 'bg-[#58cc02] text-white border-b-2 border-[#46a302]'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isMastered ? 'Öğrenildi ✓' : 'Öğrendim (+5 XP)'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ================= TAB 3: SESLİ TELAFFUZ & OKUMA ================= */}
      {subTab === 'speech' && (
        <div className="animate-duo-slide-in">
          <SpeechPractice />
        </div>
      )}

      {/* ================= TAB 4: POMODORO ODAK SAYACI & DERS NOTLARIM ================= */}
      {subTab === 'pomodoro' && (
        <div className="space-y-4 animate-duo-slide-in">
          {/* Pomodoro Focus Card */}
          <div className="bg-gradient-to-br from-indigo-900 via-purple-900 to-slate-900 rounded-3xl p-5 text-white shadow-lg text-center space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-black uppercase">
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              <span>Pomodoro Ders Odak Sayacı (+30 XP)</span>
            </div>

            <div className="flex items-center justify-center gap-2">
              {([25, 5, 50] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => {
                    sound.playClick();
                    setTimerMinutes(m);
                    setSecondsLeft(m * 60);
                    setTimerRunning(false);
                    setPomodoroDoneBanner(false);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-black duo-press ${
                    timerMinutes === m ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white'
                  }`}
                >
                  {m === 25 ? '25 dk Ders' : m === 5 ? '5 dk Mola' : '50 dk Derin Odak'}
                </button>
              ))}
            </div>

            <div className="text-5xl font-black font-mono tracking-wider text-amber-300">
              {formatTimer(secondsLeft)}
            </div>

            {pomodoroDoneBanner && (
              <div className="p-2.5 rounded-2xl bg-emerald-500/25 border border-emerald-400 text-xs font-black text-emerald-200">
                🎉 Odak seansı tamamlandı! +30 XP & +5 💎 hesabına eklendi!
              </div>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  sound.playClick();
                  setPomodoroDoneBanner(false);
                  setTimerRunning((r) => !r);
                }}
                className="px-6 py-3 rounded-2xl bg-[#58cc02] text-white font-black text-sm border-b-4 border-[#46a302] duo-press flex items-center gap-2"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                <span>{timerRunning ? 'Duraklat' : 'Odaklanmayı Başlat'}</span>
              </button>
              <button
                onClick={() => {
                  sound.playClick();
                  setTimerRunning(false);
                  setSecondsLeft(timerMinutes * 60);
                }}
                className="p-3 rounded-2xl bg-white/15 text-white duo-press"
                title="Sıfırla"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Personal Persistent Study Notes */}
          <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 border-2 border-[#FFE2A3] dark:border-[#2b3d45] shadow-xs space-y-3">
            <h3 className="text-sm font-black text-slate-900 dark:text-white">
              📝 Kişisel Ders Notu Defterim ({notes.length})
            </h3>
            <div className="space-y-2">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Not başlığı (örn: Türev Zincir Kuralı, Tarih Kongreler)..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-[#FFB800]"
              />
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Unutmamak istediğin formülü veya kendi özet notunu buraya yaz..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:border-[#FFB800]"
              />
              <button
                onClick={() => {
                  if (!noteTitle.trim() || !noteContent.trim()) return;
                  sound.playCorrect();
                  addNote(noteTitle.trim(), noteContent.trim(), selectedCourseId);
                  setNoteTitle('');
                  setNoteContent('');
                }}
                className="w-full py-2.5 rounded-xl bg-[#FFB800] text-[#2A1E00] font-black text-xs border-b-3 border-[#D99000] duo-press flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Notu Hesabıma Kaydet</span>
              </button>
            </div>

            {notes.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                {notes.map((n) => (
                  <div key={n.id} className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900">{n.title}</p>
                      <p className="text-xs font-semibold text-slate-700 mt-0.5 whitespace-pre-line">{n.content}</p>
                    </div>
                    <button
                      onClick={() => {
                        sound.playClick();
                        deleteNote(n.id);
                      }}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 flex-shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
