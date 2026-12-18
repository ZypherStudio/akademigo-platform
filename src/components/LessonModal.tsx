import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { Lesson, Question, MatchingPair } from '../types';
import { X, Heart, CheckCircle2, XCircle, Lightbulb, Sparkles, Volume2, BookOpen, Flame, Mic, MicOff, Keyboard } from 'lucide-react';
import { sound } from '../utils/audio';
import { speakText, stopSpeech, detectCourseSpeechLang, scorePronunciation } from '../utils/speech';
import { buildSpacedReviewLesson } from '../utils/spacedRepetition';
import { Mascot } from './Mascot';
import { KnowzaAvatar } from './KnowzaAvatar';
import { AdInterstitialModal } from './AdInterstitialModal';
import { KnowzaTestLogo } from './KnowzaTestLogo';
import { t, getGeoPricing } from '../i18n/locale';
import { launchPlayStorePurchase } from '../utils/playBilling';
import { KnowzaReviewPromptModal, shouldShowAutoReviewPrompt } from './KnowzaGrowthModals';

function formatCountdown(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

interface LessonModalProps {
  lesson: Lesson;
  onClose: () => void;
}

export const LessonModal: React.FC<LessonModalProps> = ({ lesson, onClose }) => {
  const { stats, loseHeart, completeLesson, refillHearts, nextHeartInSec, appLang, regionCode, upgradeToPro, addMistake, removeMistake, startLesson } = useGame();
  const [adMode, setAdMode] = useState<'interstitial' | 'rewarded_heart' | null>(null);
  const [showReviewPrompt, setShowReviewPrompt] = useState(false);
  const [heartNotice, setHeartNotice] = useState<string | null>(null);
  const pricing = getGeoPricing(regionCode, appLang);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [showHint, setShowHint] = useState(false);
  const [showTopicSummary, setShowTopicSummary] = useState(false);

  const effectiveSummaryNotes =
    lesson.summaryNotes && lesson.summaryNotes.length > 0
      ? lesson.summaryNotes
      : lesson.questions
          .map((q) => q.explanation)
          .filter((exp): exp is string => Boolean(exp && exp.trim().length > 8))
          .slice(0, 4);
  const [isCompleted, setIsCompleted] = useState(false);
  const [mistakesCount, setMistakesCount] = useState(0);
  const [comboStreak, setComboStreak] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);

  // Matching specific state
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [selectedRight, setSelectedRight] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]); // tracks matched pair.left values
  const [shuffledRight, setShuffledRight] = useState<MatchingPair[]>([]); // shuffled right column

  // Code Fill specific state
  const [selectedFillOption, setSelectedFillOption] = useState<string | null>(null);

  // Speaking / Word-Bank specific state
  const [isSpeakingListening, setIsSpeakingListening] = useState(false);
  const [spokenTranscript, setSpokenTranscript] = useState('');
  const [speakingSilentMode, setSpeakingSilentMode] = useState(false);
  const [pickedWordTiles, setPickedWordTiles] = useState<string[]>([]);
  const [sessionMistakes, setSessionMistakes] = useState<{ prompt: string; correctAnswer: string }[]>([]);

  const currentQ: Question | undefined = lesson.questions[currentIndex];
  const progressPercent = Math.round(
    ((currentIndex + (status === 'correct' ? 1 : 0)) / Math.max(1, lesson.questions.length)) * 100
  );

  useEffect(() => {
    stopSpeech();
    setSelectedAnswer(null);
    setStatus('idle');
    setShowHint(false);
    setSelectedLeft(null);
    setSelectedRight(null);
    setMatchedPairs([]);
    setSelectedFillOption(null);
    setIsSpeakingListening(false);
    setSpokenTranscript('');
    setPickedWordTiles([]);
    // Shuffle right column for matching questions
    if (lesson.questions[currentIndex]?.type === 'matching') {
      const pairs = (lesson.questions[currentIndex] as any).pairs as MatchingPair[];
      const shuffled = [...pairs].sort(() => Math.random() - 0.5);
      setShuffledRight(shuffled);
    } else {
      setShuffledRight([]);
    }
  }, [currentIndex]);

  // Handle Matching logic
  const handleSelectMatchingLeft = (item: string) => {
    sound.playClick();
    setSelectedLeft(item);
    if (selectedRight && currentQ?.type === 'matching') {
      verifyMatch(item, selectedRight, currentQ.pairs);
    }
  };

  const handleSelectMatchingRight = (item: string) => {
    sound.playClick();
    setSelectedRight(item);
    if (selectedLeft && currentQ?.type === 'matching') {
      verifyMatch(selectedLeft, item, currentQ.pairs);
    }
  };

  const verifyMatch = (left: string, right: string, pairs: MatchingPair[]) => {
    const isPair = pairs.some(p => p.left === left && p.right === right);
    if (isPair) {
      sound.playCorrect();
      const updated = [...matchedPairs, left];
      setMatchedPairs(updated);
      setSelectedLeft(null);
      setSelectedRight(null);

      // If all matched
      if (updated.length === pairs.length) {
        setStatus('correct');
        setComboStreak((prev) => {
          const next = prev + 1;
          setMaxCombo((m) => Math.max(m, next));
          return next;
        });
      }
    } else {
      sound.playWrong();
      loseHeart();
      setMistakesCount(m => m + 1);
      setComboStreak(0);
      setSelectedLeft(null);
      setSelectedRight(null);
    }
  };

  // Handle Question Check
  const handleCheck = () => {
    if (!currentQ) return;

    let isCorrect = false;
    let correctText = '';
    let userText = '';

    if (currentQ.type === 'multiple_choice') {
      const option = currentQ.options.find(o => o.id === selectedAnswer);
      const rightOpt = currentQ.options.find(o => o.isCorrect);
      isCorrect = !!option?.isCorrect;
      correctText = rightOpt?.text || '';
      userText = option?.text || '';
    } else if (currentQ.type === 'true_false') {
      const boolAnswer = selectedAnswer === 'true';
      isCorrect = boolAnswer === currentQ.correctAnswer;
      correctText = currentQ.correctAnswer ? 'Doğru' : 'Yanlış';
      userText = boolAnswer ? 'Doğru' : 'Yanlış';
    } else if (currentQ.type === 'code_fill') {
      isCorrect = selectedFillOption === currentQ.correctAnswer;
      correctText = currentQ.correctAnswer;
      userText = selectedFillOption || '';
    } else if (currentQ.type === 'speaking') {
      const attemptText = speakingSilentMode ? pickedWordTiles.join(' ') : spokenTranscript;
      const graded = scorePronunciation(attemptText, currentQ.targetSentence);
      isCorrect = speakingSilentMode ? graded.score >= 85 : graded.passed;
      correctText = currentQ.targetSentence;
      userText = attemptText;
    }

    if (isCorrect) {
      sound.playCorrect();
      setStatus('correct');
      setComboStreak((prev) => {
        const next = prev + 1;
        setMaxCombo((m) => Math.max(m, next));
        return next;
      });
      if (lesson.id === 'smart-spaced-review') {
        removeMistake(currentQ.id);
      }
    } else {
      loseHeart();
      setMistakesCount(m => m + 1);
      setComboStreak(0);
      setStatus('wrong');
      if (correctText) {
        setSessionMistakes((prev) => [...prev, { prompt: currentQ.prompt, correctAnswer: correctText }]);
        addMistake({
          id: currentQ.id || `err_${Date.now()}`,
          prompt: currentQ.prompt,
          correctAnswer: correctText,
          userAnswer: userText || 'Boş / Yanlış',
          explanation: currentQ.explanation || `Doğru cevap: ${correctText}`,
          subject: lesson.title,
          addedAt: new Date().toLocaleDateString('tr-TR'),
        });
      }
    }
  };

  const handleContinue = () => {
    sound.playClick();
    if (currentIndex + 1 < lesson.questions.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      // Finished all questions!
      const total = lesson.questions.length;
      const accuracy = Math.round(Math.max(0, (total - mistakesCount) / total) * 100);
      const comboBonusXp = maxCombo >= 3 ? 10 : 0;
      completeLesson(lesson.id, lesson.xpReward + comboBonusXp, lesson.gemReward, accuracy);
      sound.playTestComplete();
      setIsCompleted(true);
      if (!stats.isPro && !stats.isFounder && !stats.hasAdFree) {
        setAdMode('interstitial');
      }
    }
  };

  // If Out of Hearts
  if (stats.hearts <= 0) {
    const missingHearts = Math.max(1, (stats.maxHearts || 5) - Math.max(0, stats.hearts));
    const remainingSecsForFirst = nextHeartInSec > 0 ? nextHeartInSec : 15 * 60;
    const totalFullSecs = remainingSecsForFirst + Math.max(0, missingHearts - 1) * 15 * 60;
    const fullHours = Math.floor(totalFullSecs / 3600);
    const fullMins = Math.ceil((totalFullSecs % 3600) / 60);
    const fullRegenLabel =
      fullHours > 0 ? `~${fullHours} sa ${fullMins} dk` : `~${Math.max(1, fullMins)} dk`;

    return (
      <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
        <div className="bg-white dark:bg-[#1a2c35] rounded-3xl max-w-md w-full p-6 text-center shadow-2xl animate-pop border-2 border-rose-200 dark:border-rose-900/60">
          {/* Animated Reacting Knowza Bear */}
          <div className="flex flex-col items-center mb-3">
            <div className="relative">
              <KnowzaAvatar
                size="xl"
                costume={stats.selectedCostume}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                customBear={stats.customBear}
                animate="wiggle"
                reaction="melting"
              />
              <span className="absolute -top-1 -right-2 text-2xl animate-bounce">💔</span>
            </div>
            <div className="mt-2 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-2xl px-3.5 py-2 text-xs font-black text-amber-900 dark:text-amber-200 shadow-xs">
              {appLang === 'tr'
                ? 'Eyvah! Canımız tükendi 🫠 Merak etme, yenileniyor veya hemen doldurabilirsin!'
                : 'Oh no! Out of hearts 🫠 Wait for regen or refill right now!'}
            </div>
          </div>

          <h2 className="text-2xl font-black text-gray-800 dark:text-white">{t(appLang, 'hearts_out_title')}</h2>

          {/* Regen Countdown + Full Recovery Time */}
          <div className="mt-3 mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-rose-700 dark:text-rose-300 uppercase tracking-wide">
                ⏳ {t(appLang, 'hearts_wait_label')} (+1 Can)
              </span>
              <span className="text-lg font-black font-mono text-rose-600 dark:text-rose-400">
                {formatCountdown(remainingSecsForFirst)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-bold text-rose-700/80 dark:text-rose-300/80 pt-1.5 border-t border-rose-200/70 dark:border-rose-800/50">
              <span>❤️ Her 15 dk&apos;da +1 Can</span>
              <span>Tam dolum ({stats.maxHearts || 5} Can): {fullRegenLabel}</span>
            </div>
          </div>

          {heartNotice && (
            <div className="mb-3 px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-black">
              {heartNotice}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              onClick={() => setAdMode('rewarded_heart')}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3 rounded-2xl border-b-4 border-indigo-800 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 text-sm"
            >
              <span>🎬 {t(appLang, 'hearts_watch_ad')}</span>
            </button>
            <button
              onClick={() => {
                const ok = refillHearts();
                if (!ok) {
                  setHeartNotice(`💎 Can yenilemek için 50 Elmas gerekli (Sende ${stats.gems} Elmas var). Reklam izleyebilirsin!`);
                }
              }}
              className="w-full bg-[#58cc02] hover:bg-[#46a302] text-white font-black py-3 rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 text-sm"
            >
              <span>{t(appLang, 'hearts_refill_gems')}</span>
            </button>
            <button
              onClick={async () => {
                setHeartNotice(null);
                const res = await launchPlayStorePurchase('knowza_pro_monthly', 'subs', false);
                if (res.status === 'PURCHASED' || stats.isFounder) {
                  upgradeToPro();
                } else if (res.status === 'CANCELED') {
                  setHeartNotice('Satın alma iptal edildi.');
                } else {
                  setHeartNotice(res.message || 'Google Play ödeme penceresi açılamadı.');
                }
              }}
              className="w-full bg-gradient-to-r from-[#FFC700] to-[#FF9500] text-[#2A1E00] font-black py-3 rounded-2xl border-b-4 border-[#CC7700] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 text-xs"
            >
              <span>👑 {t(appLang, 'hearts_go_pro')} ({pricing.proMonthlyLabel}{pricing.proPeriodLabel})</span>
            </button>
            <button
              onClick={onClose}
              className="w-full bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 text-gray-600 dark:text-gray-300 font-black py-2.5 rounded-2xl transition-all text-xs"
            >
              {appLang === 'tr' ? 'ŞİMDİLİK ÇIK' : 'EXIT FOR NOW'}
            </button>
          </div>
        </div>
        <AdInterstitialModal
          open={adMode !== null}
          mode={adMode || 'rewarded_heart'}
          onClose={() => setAdMode(null)}
        />
      </div>
    );
  }

  // Victory / Completed View
  if (isCompleted) {
    const accuracy = Math.round(Math.max(0, (lesson.questions.length - mistakesCount) / lesson.questions.length) * 100);
    const comboBonusXp = maxCombo >= 3 ? 10 : 0;
    return (
      <div className="fixed inset-0 z-50 bg-[#131f24] text-white flex flex-col items-center justify-center p-6 select-none animate-pop">
        <div className="max-w-md w-full text-center space-y-6">
          <Mascot
            size="lg"
            mood={maxCombo >= 3 ? 'fire_streak' : 'cheering'}
            speech={
              maxCombo >= 3
                ? `🔥 ${maxCombo}'lü Süper Seri ile dersi ezip geçtin! (+10 Bonus XP!)`
                : 'Harikasın! Bu dersi ustalıkla bitirdin! 🍯🎉'
            }
          />
          <div>
            <h2 className="text-3xl font-black text-[#58cc02]">Ders Tamamlandı!</h2>
            <p className="text-gray-400 font-semibold mt-1">
              Harika bir azim gösterdin, hedefine bir adım daha yaklaştın.
            </p>
          </div>

          {/* Result Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-[#202f36] border-2 border-[#2b3d45] rounded-2xl p-4 text-center">
              <span className="text-xs font-black uppercase text-amber-400">KAZANILAN XP</span>
              <div className="text-2xl font-black text-amber-400 mt-1">+{lesson.xpReward + comboBonusXp}</div>
            </div>
            <div className="bg-[#202f36] border-2 border-[#2b3d45] rounded-2xl p-4 text-center">
              <span className="text-xs font-black uppercase text-blue-400">ELMASLAR</span>
              <div className="text-2xl font-black text-blue-400 mt-1">+{lesson.gemReward}</div>
            </div>
            <div className="bg-[#202f36] border-2 border-[#2b3d45] rounded-2xl p-4 text-center">
              <span className="text-xs font-black uppercase text-green-400">DOĞRULUK</span>
              <div className="text-2xl font-black text-green-400 mt-1">%{accuracy}</div>
            </div>
          </div>

          {/* Post-Lesson Study Report Card (Ders Karnesi) */}
          {sessionMistakes.length > 0 ? (
            <div className="bg-[#202f36] border-2 border-rose-500/40 rounded-2xl p-3.5 text-left space-y-2 max-h-44 overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-rose-300 uppercase">
                  📝 Ders Karnesi • Dikkat Edilecek {sessionMistakes.length} Nokta
                </span>
                <span className="text-[10px] font-bold text-amber-300">Tekrar Defterine Eklendi ✓</span>
              </div>
              {sessionMistakes.map((m, idx) => (
                <div key={idx} className="text-xs bg-[#131f24] rounded-xl p-2.5 border border-[#2b3d45]">
                  <p className="font-bold text-slate-300 line-clamp-1">{m.prompt}</p>
                  <p className="font-black text-[#58cc02] mt-0.5">✓ Doğru: {m.correctAnswer}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-2xl p-3 text-xs font-black text-emerald-300">
              🏆 Kusursuz Ders Karnesi! Hiç hata yapmadan tüm konuyu kavradın!
            </div>
          )}

          <div className="space-y-2.5">
            {sessionMistakes.length > 0 && (
              <button
                onClick={() => {
                  const review = buildSpacedReviewLesson(stats.errorList);
                  if (review) {
                    startLesson(review);
                  } else {
                    onClose();
                  }
                }}
                className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-black py-3.5 rounded-2xl border-b-4 border-amber-700 duo-press text-sm"
              >
                🧠 YANLIŞLARIMI HEMEN TEKRAR ÇÖZ (+40 XP)
              </button>
            )}
            <div className="flex gap-2.5">
              <button
                onClick={() => setShowReviewPrompt(true)}
                className="px-4 py-4 rounded-2xl bg-[#202f36] hover:bg-[#2b3d45] border-2 border-amber-400/40 text-amber-300 font-black text-xs whitespace-nowrap transition-all"
              >
                ⭐ Puan Ver
              </button>
              <button
                onClick={() => {
                  if (shouldShowAutoReviewPrompt(accuracy)) {
                    setShowReviewPrompt(true);
                  } else {
                    onClose();
                  }
                }}
                className="flex-1 bg-[#58cc02] hover:bg-[#46a302] text-white font-black py-4 rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all text-base tracking-wider"
              >
                DEVAM ET
              </button>
            </div>
          </div>
        </div>
        <AdInterstitialModal
          open={adMode !== null}
          mode={adMode || 'interstitial'}
          onClose={() => setAdMode(null)}
        />
        <KnowzaReviewPromptModal
          open={showReviewPrompt}
          onClose={() => {
            setShowReviewPrompt(false);
            onClose();
          }}
        />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-[#131f24] text-gray-800 dark:text-gray-100 flex flex-col select-none overflow-hidden w-full transition-colors duration-300">
      
      {/* Top Header with Progress and Hearts */}
      <div className="shrink-0 bg-white dark:bg-[#1a2c35] z-30 border-b border-gray-100 dark:border-[#2b3d45] max-w-4xl w-full mx-auto px-3 sm:px-4 py-2.5 sm:py-4 flex items-center justify-between gap-3 shadow-xs">
        <button
          onClick={onClose}
          className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-200 p-1.5 sm:p-2 rounded-xl transition-colors"
          title="Dersi Kapat"
        >
          <X className="w-5 h-5 sm:w-6 sm:h-6 stroke-[3]" />
        </button>

        {/* Dynamic Duolingo-Style 3D Glossy Progress Bar */}
        <div className="flex-1 bg-gray-200 dark:bg-gray-700 h-4 rounded-full overflow-hidden relative">
          <div
            className="bg-[#58cc02] h-full rounded-full relative transition-[width] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${Math.max(6, progressPercent)}%` }}
          >
            <div className="absolute top-1 left-2 right-2 h-1 rounded-full bg-white/35" />
          </div>
        </div>

        {/* Live Combo Streak Pill */}
        {comboStreak >= 2 && (
          <div
            key={comboStreak}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-black shadow-xs animate-pop"
          >
            <Flame className="w-3.5 h-3.5 fill-yellow-200 text-yellow-100" />
            <span>{comboStreak}x</span>
          </div>
        )}

        {/* Hearts */}
        <div className="flex items-center gap-1 font-black text-red-500 text-sm sm:text-base">
          <Heart className="w-5 h-5 sm:w-6 sm:h-6 fill-red-500 text-red-500" />
          <span>{stats.isPro || stats.isFounder ? '∞' : stats.hearts}</span>
        </div>
      </div>

      {/* Scrollable Main Question Body (ensures A, B, C, D stay visible even on extra-long questions) */}
      <div className="max-w-2xl w-full mx-auto px-3 sm:px-4 py-2 sm:py-4 pb-4 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col justify-start">
        {currentQ && (() => {
          const isLongQ =
            currentQ.prompt.length > 90 ||
            (currentQ.type === 'multiple_choice' && currentQ.options.some((o) => o.text.length > 40));
          const useTwoColMobile =
            currentQ.type === 'multiple_choice' &&
            currentQ.options.length <= 4 &&
            currentQ.options.every((o) => o.text.length <= 22);
          const showMascotBanner =
            !isLongQ || status !== 'idle' || showHint || showTopicSummary || comboStreak >= 3;

          return (
          <div key={currentQ.id || currentIndex} className="space-y-2.5 sm:space-y-3.5 animate-duo-slide-in">
            {/* Compact Signature Knowza Test Emblem Banner */}
            <div className="flex items-center justify-between gap-2 bg-gradient-to-r from-[#FFFDF7] via-[#FFF8E7] to-[#FFEABF] dark:from-[#1a2c35] dark:to-[#131f24] px-2.5 py-2 rounded-xl border border-[#FFE2A3] dark:border-amber-500/30 shadow-xs">
              <div className="flex items-center gap-2 min-w-0">
                <KnowzaTestLogo variant={lesson.unitId || lesson.id} size="sm" />
                <div className="min-w-0">
                  <h4 className="text-xs sm:text-sm font-black text-[#2A1E00] dark:text-white truncate">
                    {lesson.title}
                  </h4>
                  <span className="text-[9px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                    Knowza Resmi Konu Testi
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {(stats.isPro || stats.isFounder || (stats.inventory?.doubleXpMinutes || 0) > 0) && (
                  <span className="text-[9px] font-black text-emerald-700 dark:text-emerald-400">
                    ⚡2X
                  </span>
                )}
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFB800] text-[#2A1E00] text-[10px] font-black shadow-2xs">
                  <Sparkles className="w-3 h-3" />
                  <span>
                    +{lesson.xpReward * (stats.isPro || stats.isFounder || (stats.inventory?.doubleXpMinutes || 0) > 0 ? 2 : 1)} XP
                  </span>
                </span>
              </div>
            </div>
            
            {/* Header info / Difficulty Badge / Hint */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">
                  Soru {currentIndex + 1} / {lesson.questions.length}
                </span>

                {currentQ.difficulty && (
                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                    currentQ.difficulty === 'kolay'
                      ? 'bg-green-100 dark:bg-green-950/40 text-green-800 dark:text-green-300 border-green-300 dark:border-green-800'
                      : currentQ.difficulty === 'zor'
                      ? 'bg-red-100 dark:bg-red-950/40 text-red-800 dark:text-red-300 border-red-300 dark:border-red-800'
                      : 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800'
                  }`}>
                    {currentQ.difficulty === 'kolay' ? '🟢 Basit' : currentQ.difficulty === 'zor' ? '🔴 İleri' : '🟡 Orta'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                {effectiveSummaryNotes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setShowTopicSummary(!showTopicSummary);
                    }}
                    className="flex items-center gap-1 text-xs font-black text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{showTopicSummary ? 'Özeti Gizle' : 'Konu Özeti'}</span>
                  </button>
                )}

                {currentQ.hint && (
                  <button
                    onClick={() => setShowHint(!showHint)}
                    className="flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg border border-amber-200 dark:border-amber-800"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    {showHint ? 'İpucunu Gizle' : 'İpucu Gör'}
                  </button>
                )}
              </div>
            </div>

            {/* Special Topic Summary & Formula Notes ("Özel Konu Özeti & Doğru Kurallar") */}
            {showTopicSummary && effectiveSummaryNotes.length > 0 && (
              <div className="p-3.5 bg-indigo-50/90 dark:bg-indigo-950/40 border-2 border-indigo-200 dark:border-indigo-800 rounded-2xl space-y-1.5 animate-pop">
                <div className="text-xs font-black text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  <span>📘 Özel Konu Özeti & Püf Noktaları</span>
                </div>
                <ul className="space-y-1 text-xs font-semibold text-indigo-950 dark:text-indigo-100 list-disc pl-4">
                  {effectiveSummaryNotes.map((note, nIdx) => (
                    <li key={nIdx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Duolingo-Style Reactive Corner Mascot (hidden while reading extra-long stems to keep A-D visible) */}
            {showMascotBanner && (
            <div className="flex items-center justify-between gap-2 bg-amber-50/70 dark:bg-[#1a2c35]/70 px-2.5 py-1.5 rounded-2xl border border-amber-200/70 dark:border-[#2b3d45]">
              <Mascot
                compact
                mood={
                  status === 'correct'
                    ? comboStreak >= 3
                      ? 'fire_streak'
                      : 'cheering'
                    : status === 'wrong'
                    ? stats.hearts <= 1 && !stats.isPro && !stats.isFounder
                      ? 'melting'
                      : 'shocked'
                    : showHint || showTopicSummary
                    ? 'thinking'
                    : comboStreak >= 3
                    ? 'confident'
                    : !stats.isPro && !stats.isFounder && stats.hearts <= 1
                    ? 'melting'
                    : 'idle'
                }
                speech={
                  status === 'correct'
                    ? comboStreak >= 3
                      ? `🔥 ${comboStreak}'lü Süper Seri! Ateş gibisin şampiyon!`
                      : 'Harika! Aynen böyle devam şampiyon! 🎉'
                    : status === 'wrong'
                    ? stats.hearts <= 1 && !stats.isPro && !stats.isFounder
                      ? 'Son canın kaldı! Açıklamayı dikkatli oku! 🫠'
                      : 'Eyvah! Doğrusunu Akıllı Tekrar defterine ekledim! 😱'
                    : showHint || showTopicSummary
                    ? 'Hmm... İpucunu ve kuralı incele, cevabı bulacaksın! 🤔'
                    : comboStreak >= 3
                    ? `🔥 ${comboStreak} soru üst üste bildin! Seriyi bozma! 😎`
                    : 'Soruyu dikkatle oku, yanındayım! 🎓'
                }
              />
            </div>
            )}

            {showHint && currentQ.hint && (
              <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-2xl text-xs font-bold animate-pop">
                💡 İpucu: {currentQ.hint}
              </div>
            )}

            {/* Question Prompt Card (capped scrollable height on long texts so options A-D stay right on screen!) */}
            <div className="flex items-start justify-between gap-2 bg-slate-50/85 dark:bg-[#1a2c35]/70 rounded-2xl p-2.5 sm:p-3.5 border border-slate-200/80 dark:border-[#2b3d45]">
              <div className="flex-1 min-w-0 max-h-[25dvh] sm:max-h-none overflow-y-auto overscroll-contain pr-1">
                <h3 className={`${isLongQ ? 'text-[14px] sm:text-lg' : 'text-[15px] sm:text-xl'} font-black text-gray-800 dark:text-gray-100 leading-snug`}>
                  {currentQ.prompt}
                </h3>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  const lang =
                    currentQ.type === 'speaking' && currentQ.langCode
                      ? currentQ.langCode
                      : detectCourseSpeechLang(lesson.unitId || lesson.id);
                  const textToRead = currentQ.type === 'speaking' ? currentQ.targetSentence : currentQ.prompt;
                  speakText(textToRead, lang);
                }}
                className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 transition-all active:scale-90 flex-shrink-0"
                title="Soruyu Sesli Oku"
              >
                <Volume2 className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
              </button>
            </div>

            {/* 1. Multiple Choice Options with Smart Adaptive Grid & Compact Mobile Fit */}
            {currentQ.type === 'multiple_choice' && (
              <div className={`grid ${useTwoColMobile ? 'grid-cols-2' : 'grid-cols-1 sm:grid-cols-2'} gap-2 sm:gap-3 pt-0.5`}>
                {currentQ.options.map((opt, i) => {
                  const letters = ['A', 'B', 'C', 'D'];
                  const isSelected = selectedAnswer === opt.id;
                  const revealCorrect = status !== 'idle' && opt.isCorrect;
                  const revealWrong = status === 'wrong' && isSelected && !opt.isCorrect;
                  return (
                    <button
                      key={opt.id}
                      disabled={status !== 'idle'}
                      onClick={() => {
                        sound.playClick();
                        setSelectedAnswer(opt.id);
                      }}
                      className={`${isLongQ ? 'py-2.5 px-3 text-[13px]' : 'p-3 text-sm'} sm:p-4 sm:text-base rounded-2xl font-extrabold border-2 border-b-4 text-left duo-press flex items-start gap-2 ${
                        revealCorrect
                          ? 'border-[#58cc02] bg-[#d7ffb8]/70 dark:bg-emerald-950/60 text-[#3c8c00] dark:text-emerald-300 animate-duo-correct-pop'
                          : revealWrong
                          ? 'border-[#ff4b4b] bg-[#ffdfe0]/80 dark:bg-rose-950/60 text-[#d33131] dark:text-rose-300 animate-duo-wrong-shake'
                          : isSelected
                          ? 'border-[#1cb0f6] bg-blue-50 dark:bg-blue-950/50 text-[#1cb0f6] shadow-sm'
                          : 'border-gray-200 dark:border-[#2b3d45] hover:border-gray-300 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#20343f] text-gray-700 dark:text-gray-200 bg-white dark:bg-[#1a2c35]'
                      }`}
                    >
                      <span className={`w-5 h-5 sm:w-6 sm:h-6 rounded-lg text-[11px] sm:text-xs flex items-center justify-center font-black shrink-0 mt-0.5 transition-colors ${
                        revealCorrect
                          ? 'bg-[#58cc02] text-white'
                          : revealWrong
                          ? 'bg-[#ff4b4b] text-white'
                          : isSelected
                          ? 'bg-[#1cb0f6] text-white'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400'
                      }`}>
                        {letters[i]}
                      </span>
                      <span className="flex-1 leading-snug">{opt.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* 2. True / False */}
            {currentQ.type === 'true_false' && (
              <div className="space-y-4 pt-2">
                <div className="bg-gray-50 p-4 rounded-2xl border-2 border-gray-200 font-bold text-gray-800 text-base">
                  "{currentQ.statement}"
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    disabled={status !== 'idle'}
                    onClick={() => {
                      sound.playClick();
                      setSelectedAnswer('true');
                    }}
                    className={`py-4 rounded-2xl font-black text-base border-2 transition-all ${
                      selectedAnswer === 'true'
                        ? 'border-[#58cc02] bg-green-50 text-[#58cc02]'
                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    DOĞRU ✅
                  </button>
                  <button
                    disabled={status !== 'idle'}
                    onClick={() => {
                      sound.playClick();
                      setSelectedAnswer('false');
                    }}
                    className={`py-4 rounded-2xl font-black text-base border-2 transition-all ${
                      selectedAnswer === 'false'
                        ? 'border-red-500 bg-red-50 text-red-500'
                        : 'border-gray-200 hover:border-gray-300 text-gray-700'
                    }`}
                  >
                    YANLIŞ ❌
                  </button>
                </div>
              </div>
            )}

            {/* 3. Code Fill */}
            {currentQ.type === 'code_fill' && (
              <div className="space-y-4 pt-2">
                <div className="bg-gray-900 text-green-400 p-5 rounded-2xl font-mono text-base border-2 border-gray-800 shadow-inner overflow-x-auto whitespace-pre">
                  {currentQ.codeSnippet.replace('___', selectedFillOption ? `[ ${selectedFillOption} ]` : '[ ? ]')}
                </div>

                <div className="text-xs font-black uppercase text-gray-400">Aşağıdaki kelimelerden birini seç:</div>
                <div className="flex flex-wrap gap-2">
                  {currentQ.options.map((opt) => (
                    <button
                      key={opt}
                      disabled={status !== 'idle'}
                      onClick={() => {
                        sound.playClick();
                        setSelectedFillOption(opt);
                      }}
                      className={`px-4 py-2.5 rounded-xl font-mono text-sm font-bold border-2 transition-all ${
                        selectedFillOption === opt
                          ? 'border-[#af72ff] bg-purple-50 text-[#af72ff]'
                          : 'border-gray-200 hover:border-gray-300 text-gray-700 bg-white'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Matching */}
            {currentQ.type === 'matching' && (
              <div className="space-y-3 pt-2">
                <p className="text-xs text-gray-500 font-semibold text-center">Sol ve sağdan birer öğeye tıklayarak eşleştir</p>
                <div className="grid grid-cols-2 gap-3">
                  {/* Left Column — fixed order */}
                  <div className="space-y-2">
                    {currentQ.pairs.map((pair) => {
                      const isMatched = matchedPairs.includes(pair.left);
                      const isSelected = selectedLeft === pair.left;
                      return (
                        <button
                          key={pair.id + '-left'}
                          disabled={isMatched || status !== 'idle'}
                          onClick={() => handleSelectMatchingLeft(pair.left)}
                          className={`w-full p-3 rounded-2xl font-bold text-xs sm:text-sm border-2 text-left transition-all ${
                            isMatched
                              ? 'border-green-400 bg-green-50 text-green-700 opacity-70'
                              : isSelected
                              ? 'border-[#1cb0f6] bg-blue-50 text-[#1cb0f6] ring-2 ring-blue-300'
                              : 'border-gray-200 hover:border-amber-400 text-gray-700 bg-white'
                          }`}
                        >
                          {isMatched ? '✓ ' : ''}{pair.left}
                        </button>
                      );
                    })}
                  </div>

                  {/* Right Column — shuffled */}
                  <div className="space-y-2">
                    {(shuffledRight.length > 0 ? shuffledRight : [...currentQ.pairs].sort(() => Math.random() - 0.5)).map((pair) => {
                      // A right item is matched if the pair it belongs to has its left in matchedPairs
                      const isMatched = matchedPairs.includes(pair.left);
                      const isSelected = selectedRight === pair.right;
                      return (
                        <button
                          key={pair.id + '-right'}
                          disabled={isMatched || status !== 'idle'}
                          onClick={() => handleSelectMatchingRight(pair.right)}
                          className={`w-full p-3 rounded-2xl font-bold text-xs sm:text-sm border-2 text-left transition-all ${
                            isMatched
                              ? 'border-green-400 bg-green-50 text-green-700 opacity-70'
                              : isSelected
                              ? 'border-[#1cb0f6] bg-blue-50 text-[#1cb0f6] ring-2 ring-blue-300'
                              : 'border-gray-200 hover:border-amber-400 text-gray-700 bg-white'
                          }`}
                        >
                          {isMatched ? '✓ ' : ''}{pair.right}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 5. Speaking & Pronunciation / Silent Word-Bank Builder */}
            {currentQ.type === 'speaking' && (() => {
              const lang = currentQ.langCode || detectCourseSpeechLang(lesson.unitId || lesson.id);
              const targetCleanWords = currentQ.targetSentence
                .replace(/[.,!?]/g, '')
                .split(/\s+/)
                .filter(Boolean);
              const allWordTiles = [...targetCleanWords, ...(currentQ.wordBank || [])].sort((a, b) =>
                a.localeCompare(b)
              );

              const startMicReading = () => {
                sound.playClick();
                const SpeechRecognition =
                  (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).SpeechRecognition ||
                  (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).webkitSpeechRecognition;

                if (!SpeechRecognition) {
                  setSpeakingSilentMode(true);
                  return;
                }

                if (isSpeakingListening) {
                  setIsSpeakingListening(false);
                  return;
                }

                const rec = new SpeechRecognition();
                rec.lang = lang;
                rec.interimResults = false;
                rec.maxAlternatives = 1;
                rec.onstart = () => {
                  setIsSpeakingListening(true);
                  setSpokenTranscript('');
                };
                rec.onresult = (ev: any) => {
                  const tr = ev.results?.[0]?.[0]?.transcript || '';
                  setSpokenTranscript(tr);
                  setIsSpeakingListening(false);
                };
                rec.onerror = () => {
                  setIsSpeakingListening(false);
                };
                rec.onend = () => {
                  setIsSpeakingListening(false);
                };
                try {
                  rec.start();
                } catch {
                  setIsSpeakingListening(false);
                  setSpeakingSilentMode(true);
                }
              };

              return (
                <div className="space-y-4 pt-1">
                  <div className="bg-amber-50/70 dark:bg-[#1a2c35] rounded-3xl p-4 border-2 border-amber-200 dark:border-[#2b3d45] space-y-2.5 text-center">
                    <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
                      "{currentQ.targetSentence}"
                    </p>
                    {currentQ.phoneticGuide && (
                      <span className="inline-block text-xs font-extrabold text-indigo-800 dark:text-indigo-200 bg-indigo-100/80 dark:bg-indigo-950/60 px-3 py-1 rounded-full">
                        🗣️ Okunuşu: {currentQ.phoneticGuide}
                      </span>
                    )}
                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
                      🇹🇷 Anlamı: {currentQ.translation}
                    </p>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          speakText(currentQ.targetSentence, lang, 1.0);
                        }}
                        className="py-2 px-3 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 font-black text-xs duo-press flex items-center justify-center gap-1.5"
                      >
                        <Volume2 className="w-4 h-4" />
                        <span>Normal Dinle</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          speakText(currentQ.targetSentence, lang, 0.62);
                        }}
                        className="py-2 px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 font-black text-xs duo-press flex items-center justify-center gap-1.5"
                      >
                        <span>🐢</span>
                        <span>Yavaş Dinle</span>
                      </button>
                    </div>
                  </div>

                  {!speakingSilentMode ? (
                    <div className="flex flex-col items-center gap-2.5">
                      <button
                        type="button"
                        disabled={status !== 'idle'}
                        onClick={startMicReading}
                        className={`w-20 h-20 rounded-full flex items-center justify-center border-b-4 shadow-md duo-press ${
                          isSpeakingListening
                            ? 'bg-rose-500 border-rose-700 text-white animate-pulse'
                            : 'bg-[#1cb0f6] border-[#1899d6] text-white'
                        }`}
                      >
                        {isSpeakingListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                      </button>
                      <span className="text-xs font-black text-slate-600 dark:text-slate-300">
                        {isSpeakingListening
                          ? 'Dinleniyor... Cümleyi sesli oku!'
                          : spokenTranscript
                          ? `Algılanan: "${spokenTranscript}"`
                          : '🎙️ Mikrofona Dokun ve Cümleyi Oku'}
                      </span>
                      {status === 'idle' && (
                        <button
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            setSpeakingSilentMode(true);
                          }}
                          className="text-[11px] font-extrabold text-slate-400 hover:text-slate-700 underline inline-flex items-center gap-1"
                        >
                          <Keyboard className="w-3.5 h-3.5" />
                          <span>Şu an konuşamıyorum (Kelimeleri Dizerek Çöz)</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="min-h-[52px] p-3 rounded-2xl bg-slate-50 dark:bg-[#1a2c35] border-2 border-dashed border-amber-300 flex flex-wrap gap-1.5 items-center">
                        {pickedWordTiles.length === 0 ? (
                          <span className="text-xs font-bold text-slate-400">
                            Cümleyi kurmak için kelimelere sırayla dokun...
                          </span>
                        ) : (
                          pickedWordTiles.map((w, idx) => (
                            <button
                              key={`${w}-${idx}`}
                              type="button"
                              disabled={status !== 'idle'}
                              onClick={() => {
                                sound.playClick();
                                setPickedWordTiles((prev) => prev.filter((_, i) => i !== idx));
                              }}
                              className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 font-black text-xs duo-press"
                            >
                              {w} ✕
                            </button>
                          ))
                        )}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {allWordTiles.map((word, idx) => {
                          const usedCount = pickedWordTiles.filter((x) => x === word).length;
                          const availCount = allWordTiles.filter((x) => x === word).length;
                          const used = usedCount >= availCount;
                          return (
                            <button
                              key={`${word}-${idx}`}
                              type="button"
                              disabled={used || status !== 'idle'}
                              onClick={() => {
                                sound.playClick();
                                setPickedWordTiles((prev) => [...prev, word]);
                              }}
                              className={`px-3 py-1.5 rounded-xl font-black text-xs border-2 border-b-3 duo-press ${
                                used
                                  ? 'bg-slate-100 text-slate-300 border-slate-200'
                                  : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400'
                              }`}
                            >
                              {word}
                            </button>
                          );
                        })}
                      </div>
                      {status === 'idle' && (
                        <button
                          type="button"
                          onClick={() => {
                            sound.playClick();
                            setSpeakingSilentMode(false);
                          }}
                          className="text-[11px] font-extrabold text-indigo-600 underline"
                        >
                          🎙️ Mikrofonla Sesli Okumaya Dön
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

          </div>
          );
        })()}
      </div>

      {/* Bottom Feedback Drawer with Compact Capped Height & Live Mobile 3D Bear */}
      <div
        key={status}
        className={`shrink-0 z-30 p-2.5 sm:p-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t-2 transition-colors duration-200 shadow-lg ${
          status === 'correct'
            ? 'bg-[#d7ffb8] dark:bg-green-950/90 border-[#a2f263] dark:border-green-700 animate-duo-drawer-up'
            : status === 'wrong'
            ? 'bg-[#ffdfe0] dark:bg-red-950/90 border-[#f8a8a8] dark:border-red-700 animate-duo-drawer-up'
            : 'bg-white dark:bg-[#1a2c35] border-gray-200 dark:border-[#2b3d45]'
        }`}
      >
        <div className="max-w-2xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3.5">
          
          {/* Status Message */}
          <div className="w-full sm:w-auto max-h-[16dvh] sm:max-h-none overflow-y-auto">
            {status === 'correct' && (
              <div className="flex items-center gap-3 text-[#58a700] dark:text-emerald-300">
                <KnowzaAvatar
                  size="md"
                  animate="dance"
                  costume={stats.selectedCostume}
                  frameId={stats.equippedAvatarFrame ?? 'none'}
                  customBear={stats.customBear}
                  reaction={comboStreak >= 3 ? 'fire_streak' : 'celebrating'}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <CheckCircle2 className="w-5 h-5 stroke-[3] flex-shrink-0" />
                    <h4 className="text-base sm:text-xl font-black">
                      {comboStreak >= 3 ? `🔥 ${comboStreak}'lü Süper Seri!` : 'Harika! Doğru Cevap!'}
                    </h4>
                  </div>
                  <p className="text-xs font-bold text-green-800 dark:text-emerald-200 mt-0.5 leading-snug">
                    {currentQ?.explanation}
                  </p>
                </div>
              </div>
            )}

            {status === 'wrong' && (
              <div className="flex items-center gap-3 text-[#ea2b2b] dark:text-rose-300">
                <KnowzaAvatar
                  size="md"
                  costume={stats.selectedCostume}
                  frameId={stats.equippedAvatarFrame ?? 'none'}
                  customBear={stats.customBear}
                  reaction="shocked"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <XCircle className="w-5 h-5 stroke-[3] flex-shrink-0" />
                    <h4 className="text-base sm:text-xl font-black">Doğru Cevaba Bakalım</h4>
                  </div>
                  <p className="text-xs font-bold text-red-800 dark:text-rose-200 mt-0.5 leading-snug">
                    {currentQ?.explanation}
                  </p>
                </div>
              </div>
            )}

            {status === 'idle' && (
              <div className="hidden sm:block text-xs font-bold text-gray-400">
                Cevabını seç ve "Kontrol Et" butonuna tıkla.
              </div>
            )}
          </div>

          {/* Action Button */}
          {status === 'idle' ? (
            <button
              disabled={
                currentQ?.type === 'matching'
                  ? matchedPairs.length < currentQ.pairs.length
                  : currentQ?.type === 'code_fill'
                  ? !selectedFillOption
                  : currentQ?.type === 'speaking'
                  ? speakingSilentMode
                    ? pickedWordTiles.length === 0
                    : !spokenTranscript.trim()
                  : !selectedAnswer
              }
              onClick={currentQ?.type === 'matching' ? handleContinue : handleCheck}
              className={`w-full sm:w-44 py-3 sm:py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider transition-all border-b-4 ${
                (
                  currentQ?.type === 'matching'
                    ? matchedPairs.length === currentQ.pairs.length
                    : currentQ?.type === 'speaking'
                    ? speakingSilentMode
                      ? pickedWordTiles.length > 0
                      : Boolean(spokenTranscript.trim())
                    : selectedAnswer || selectedFillOption
                )
                  ? 'bg-[#58cc02] hover:bg-[#46a302] text-white border-[#46a302] active:border-b-0 active:translate-y-1'
                  : 'bg-gray-200 text-gray-400 border-gray-300 cursor-not-allowed'
              }`}
            >
              KONTROL ET
            </button>
          ) : (
            <button
              onClick={handleContinue}
              className={`w-full sm:w-44 py-3 sm:py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider transition-all border-b-4 active:border-b-0 active:translate-y-1 ${
                status === 'correct'
                  ? 'bg-[#58cc02] hover:bg-[#46a302] text-white border-[#46a302]'
                  : 'bg-red-500 hover:bg-red-600 text-white border-red-700'
              }`}
            >
              DEVAM ET
            </button>
          )}

        </div>
      </div>

    </div>
  );
};
