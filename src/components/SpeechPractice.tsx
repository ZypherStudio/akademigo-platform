import React, { useMemo, useState } from 'react';
import { useGame } from '../context/GameContext';
import { Mic, MicOff, Volume2, CheckCircle2, RotateCcw, Award, Keyboard } from 'lucide-react';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import { Mascot } from './Mascot';
import { scorePronunciation, speakText } from '../utils/speech';

interface SpeechExercise {
  id: string;
  langLabel: string;
  langFlag: string;
  langCode: string;
  level: string;
  targetSentence: string;
  phoneticGuide: string;
  translation: string;
  distractors: string[];
}

const SPEECH_EXERCISES: SpeechExercise[] = [
  {
    id: 'sp-en-1',
    langLabel: 'İngilizce',
    langFlag: '🇬🇧',
    langCode: 'en-US',
    level: 'A1 • Günlük Konuşma',
    targetSentence: 'Nice to meet you, I am ready to learn.',
    phoneticGuide: 'Nays tu miit yuu, ay em redi tu lörn.',
    translation: 'Tanıştığıma memnun oldum, öğrenmeye hazırım.',
    distractors: ['never', 'going', 'sleep'],
  },
  {
    id: 'sp-en-2',
    langLabel: 'İngilizce',
    langFlag: '🇬🇧',
    langCode: 'en-US',
    level: 'B2 • Akademik & İş',
    targetSentence: 'Consistency and daily practice lead to mastery.',
    phoneticGuide: 'Kınsistınsi end deyli prektis liid tu mestıri.',
    translation: 'İstikrar ve günlük pratik ustalığa götürür.',
    distractors: ['without', 'rarely', 'forget'],
  },
  {
    id: 'sp-de-1',
    langLabel: 'Almanca',
    langFlag: '🇩🇪',
    langCode: 'de-DE',
    level: 'A1 • Tanışma',
    targetSentence: 'Guten Tag, ich lerne jeden Tag Deutsch.',
    phoneticGuide: 'Guutın taag, ih lerne yedın taag Doyç.',
    translation: 'İyi günler, her gün Almanca öğreniyorum.',
    distractors: ['nicht', 'gestern', 'auto'],
  },
  {
    id: 'sp-fr-1',
    langLabel: 'Fransızca',
    langFlag: '🇫🇷',
    langCode: 'fr-FR',
    level: 'A1 • Günlük İfade',
    targetSentence: 'Bonjour, je voudrais un café s’il vous plaît.',
    phoneticGuide: 'Bonjur, jö vudre ön kafe sil vu ple.',
    translation: 'Merhaba, bir kahve rica ediyorum lütfen.',
    distractors: ['jamais', 'voiture', 'demain'],
  },
  {
    id: 'sp-es-1',
    langLabel: 'İspanyolca',
    langFlag: '🇪🇸',
    langCode: 'es-ES',
    level: 'A1 • Seyahat & Sohbet',
    targetSentence: 'Hola, muchas gracias por tu ayuda hoy.',
    phoneticGuide: 'Ola, muças grasyas por tu ayuda oy.',
    translation: 'Merhaba, bugünkü yardımın için çok teşekkürler.',
    distractors: ['nunca', 'libro', 'tarde'],
  },
  {
    id: 'sp-bs-1',
    langLabel: 'Boşnakça',
    langFlag: '🇧🇦',
    langCode: 'hr-HR',
    level: 'A1 • Balkan Günlük',
    targetSentence: 'Dobar dan, drago mi je što se vidimo.',
    phoneticGuide: 'Dobar dan, drago mi ye şto se vidimo.',
    translation: 'İyi günler, görüştüğümüze memnun oldum.',
    distractors: ['sutra', 'kuća', 'hladno'],
  },
];

export const SpeechPractice: React.FC = () => {
  const { addXpAndGems } = useGame();
  const [selectedLang, setSelectedLang] = useState<string>('ALL');
  const [exerciseIndex, setExerciseIndex] = useState(0);
  const [isListening, setIsListening] = useState(false);
  const [silentMode, setSilentMode] = useState(false);
  const [pickedWords, setPickedWords] = useState<string[]>([]);
  const [spokenText, setSpokenText] = useState('');
  const [accuracyScore, setAccuracyScore] = useState<number | null>(null);
  const [wordResults, setWordResults] = useState<{ word: string; matched: boolean }[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  const filteredList = useMemo(
    () =>
      selectedLang === 'ALL'
        ? SPEECH_EXERCISES
        : SPEECH_EXERCISES.filter((e) => e.langCode === selectedLang),
    [selectedLang]
  );

  const currentExercise = filteredList[exerciseIndex % filteredList.length] || SPEECH_EXERCISES[0];

  const cleanTargetWords = useMemo(
    () =>
      currentExercise.targetSentence
        .replace(/[.,!?]/g, '')
        .split(/\s+/)
        .filter(Boolean),
    [currentExercise.id]
  );

  const shuffledTiles = useMemo(() => {
    const all = [...cleanTargetWords, ...currentExercise.distractors];
    return all
      .map((word, i) => ({ id: `${currentExercise.id}-${i}-${word}`, word }))
      .sort((a, b) => a.word.localeCompare(b.word));
  }, [currentExercise.id, cleanTargetWords]);

  const resetAttempt = () => {
    setSpokenText('');
    setAccuracyScore(null);
    setWordResults([]);
    setPickedWords([]);
    setFeedbackMsg('');
  };

  const handleToggleListening = () => {
    sound.playClick();
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).SpeechRecognition ||
      (window as unknown as { SpeechRecognition: any; webkitSpeechRecognition: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setSilentMode(true);
      setFeedbackMsg('Cihaz mikrofon ses tanımayı kısıtlıyor — Sessiz Kelime Dizme Modu otomatik açıldı!');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = currentExercise.langCode;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setSpokenText('');
      setAccuracyScore(null);
      setWordResults([]);
      setFeedbackMsg('');
    };

    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      setSpokenText(transcript);
      const graded = scorePronunciation(transcript, currentExercise.targetSentence);
      setAccuracyScore(graded.score);
      setWordResults(graded.wordMatches);
      setIsListening(false);

      if (graded.passed) {
        sound.playCorrect();
        addXpAndGems(20, 4);
        confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
        setFeedbackMsg(`Harika telaffuz! (%${graded.score}) +20 XP & +4 💎 kazandın!`);
      } else {
        sound.playWrong();
        setFeedbackMsg(`Yaklaştın (%${graded.score}). Yavaş dinle 🐢 butonuna basıp tekrar deneyebilirsin!`);
      }
    };

    recognition.onerror = () => {
      setIsListening(false);
      setFeedbackMsg('Mikrofon sesi alınamadı. İstersen alttan "Kelime Dizerek Çöz" modunu kullanabilirsin.');
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setSilentMode(true);
    }
  };

  const handleCheckSilentWords = () => {
    const built = pickedWords.join(' ');
    const graded = scorePronunciation(built, currentExercise.targetSentence);
    setSpokenText(built);
    setAccuracyScore(graded.score);
    setWordResults(graded.wordMatches);
    if (graded.score >= 85) {
      sound.playCorrect();
      addXpAndGems(15, 3);
      confetti({ particleCount: 60, spread: 55, origin: { y: 0.7 } });
      setFeedbackMsg('Mükemmel cümle dizilimi! +15 XP & +3 💎 kazandın!');
    } else {
      sound.playWrong();
      setFeedbackMsg('Kelime sırasını kontrol edip tekrar dene!');
    }
  };

  return (
    <div className="space-y-4">
      {/* Language Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[
          { code: 'ALL', label: '🌍 Tümü' },
          { code: 'en-US', label: '🇬🇧 İngilizce' },
          { code: 'de-DE', label: '🇩🇪 Almanca' },
          { code: 'fr-FR', label: '🇫🇷 Fransızca' },
          { code: 'es-ES', label: '🇪🇸 İspanyolca' },
          { code: 'hr-HR', label: '🇧🇦 Boşnakça' },
        ].map((l) => (
          <button
            key={l.code}
            onClick={() => {
              sound.playClick();
              setSelectedLang(l.code);
              setExerciseIndex(0);
              resetAttempt();
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap border duo-press ${
              selectedLang === l.code
                ? 'bg-[#FFB800] text-[#2A1E00] border-[#D99000] shadow-2xs'
                : 'bg-white text-slate-700 border-amber-200'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      {/* Main Pronunciation Card */}
      <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-5 border-2 border-[#FFE2A3] dark:border-[#2b3d45] shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-950 text-xs font-black">
            <span>{currentExercise.langFlag}</span>
            <span>{currentExercise.langLabel} • {currentExercise.level}</span>
          </span>
          <span className="text-xs font-black text-slate-400">
            {(exerciseIndex % filteredList.length) + 1} / {filteredList.length}
          </span>
        </div>

        <Mascot
          compact
          mood={
            accuracyScore !== null
              ? accuracyScore >= 65
                ? 'fire_streak'
                : 'thinking'
              : isListening
              ? 'confident'
              : 'idle'
          }
          speech={
            isListening
              ? 'Seni dinliyorum! Cümleyi yüksek sesle oku 🎙️'
              : feedbackMsg || 'Önce normal veya 🐢 yavaş dinle, sonra oku!'
          }
        />

        {/* Target Sentence + Phonetic Guide */}
        <div className="bg-[#FFFDF7] dark:bg-[#131f24] rounded-2xl p-4 border border-amber-200/80 dark:border-[#2b3d45] space-y-2 text-center">
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug">
            {wordResults.length > 0
              ? wordResults.map((w, idx) => (
                  <span
                    key={idx}
                    className={`inline-block mx-0.5 px-1 rounded ${
                      w.matched ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {w.word}
                  </span>
                ))
              : `"${currentExercise.targetSentence}"`}
          </p>
          <p className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 inline-block px-3 py-1 rounded-full">
            🗣️ Okunuşu: {currentExercise.phoneticGuide}
          </p>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400 block">
            🇹🇷 Anlamı: {currentExercise.translation}
          </p>
        </div>

        {/* Normal & Slow Turtle Audio Buttons */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => {
              sound.playClick();
              speakText(currentExercise.targetSentence, currentExercise.langCode, 1.0);
            }}
            className="py-2.5 px-3 rounded-2xl bg-blue-50 text-blue-700 border-2 border-blue-200 font-black text-xs duo-press flex items-center justify-center gap-1.5"
          >
            <Volume2 className="w-4 h-4" />
            <span>Normal Dinle</span>
          </button>
          <button
            onClick={() => {
              sound.playClick();
              speakText(currentExercise.targetSentence, currentExercise.langCode, 0.62);
            }}
            className="py-2.5 px-3 rounded-2xl bg-emerald-50 text-emerald-800 border-2 border-emerald-200 font-black text-xs duo-press flex items-center justify-center gap-1.5"
          >
            <span>🐢</span>
            <span>Yavaş Dinle</span>
          </button>
        </div>

        {/* Mode A: Microphone Voice Reading OR Mode B: Silent Word-Bank Builder */}
        {!silentMode ? (
          <div className="flex flex-col items-center gap-2.5 pt-1">
            <button
              onClick={handleToggleListening}
              className={`w-20 h-20 rounded-full flex items-center justify-center border-b-4 shadow-lg duo-press ${
                isListening
                  ? 'bg-rose-500 border-rose-700 text-white animate-pulse'
                  : 'bg-[#58cc02] border-[#46a302] text-white'
              }`}
            >
              {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
            </button>
            <span className="text-xs font-black text-slate-600 dark:text-slate-300">
              {isListening ? 'Dinleniyor... Konuşmayı bitirince durur' : '🎙️ Mikrofona Dokun ve Cümleyi Oku'}
            </span>
            <button
              onClick={() => {
                sound.playClick();
                setSilentMode(true);
                resetAttempt();
              }}
              className="text-[11px] font-extrabold text-slate-400 hover:text-slate-700 underline flex items-center gap-1"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Şu an konuşamıyorum (Kelimeleri Dizerek Çöz)</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="min-h-[52px] p-3 rounded-2xl bg-slate-50 dark:bg-[#131f24] border-2 border-dashed border-amber-300 flex flex-wrap gap-1.5 items-center">
              {pickedWords.length === 0 ? (
                <span className="text-xs font-bold text-slate-400">
                  Cümleyi kurmak için alttaki kelimelere sırayla dokun...
                </span>
              ) : (
                pickedWords.map((w, idx) => (
                  <button
                    key={`${w}-${idx}`}
                    onClick={() => {
                      sound.playClick();
                      setPickedWords((prev) => prev.filter((_, i) => i !== idx));
                    }}
                    className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 font-black text-xs duo-press"
                  >
                    {w} ✕
                  </button>
                ))
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {shuffledTiles.map((tile) => {
                const usedCount = pickedWords.filter((w) => w === tile.word).length;
                const totalAvailable = shuffledTiles.filter((t) => t.word === tile.word).length;
                const disabled = usedCount >= totalAvailable;
                return (
                  <button
                    key={tile.id}
                    disabled={disabled}
                    onClick={() => {
                      sound.playClick();
                      setPickedWords((prev) => [...prev, tile.word]);
                    }}
                    className={`px-3 py-1.5 rounded-xl font-black text-xs border-2 border-b-3 duo-press ${
                      disabled
                        ? 'bg-slate-100 text-slate-300 border-slate-200'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    {tile.word}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  sound.playClick();
                  setSilentMode(false);
                  resetAttempt();
                }}
                className="text-[11px] font-extrabold text-indigo-600 underline"
              >
                🎙️ Sesli Okuma Moduna Dön
              </button>
              <button
                disabled={pickedWords.length === 0}
                onClick={handleCheckSilentWords}
                className="px-4 py-2 rounded-xl bg-[#58cc02] disabled:opacity-40 text-white font-black text-xs border-b-3 border-[#46a302] duo-press"
              >
                Kontrol Et ✓
              </button>
            </div>
          </div>
        )}

        {/* Result & Next Button */}
        {accuracyScore !== null && (
          <div
            className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 animate-duo-slide-in ${
              accuracyScore >= 65
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {accuracyScore >= 65 ? (
                <Award className="w-6 h-6 text-emerald-600 flex-shrink-0" />
              ) : (
                <CheckCircle2 className="w-6 h-6 text-amber-600 flex-shrink-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-black">Doğruluk: %{accuracyScore}</p>
                {spokenText && (
                  <p className="text-[11px] font-bold opacity-80 truncate">"{spokenText}"</p>
                )}
              </div>
            </div>
            <button
              onClick={() => {
                sound.playClick();
                setExerciseIndex((i) => i + 1);
                resetAttempt();
              }}
              className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-black text-xs duo-press flex items-center gap-1 flex-shrink-0"
            >
              <span>Sonraki</span>
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
