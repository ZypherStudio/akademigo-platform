import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useGame } from '../context/GameContext';
import { KAHOOT_QUIZ_SETS, KahootQuizSet } from '../data/kahootData';
import {
  AvatarFrameId,
  KahootQuestion,
  KahootPlayer,
  KahootCategory,
  KnowzaCostume,
} from '../types';
import { KnowzaAvatar } from './KnowzaAvatar';
import { getDisplayIdentity } from '../utils/accountStorage';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import {
  createFirestoreArenaRoom,
  isFirebaseConfigured,
  joinFirestoreArenaRoom,
  leaveFirestoreArenaRoom,
  LiveArenaPlayer,
  LiveArenaRoom,
  normalizeArenaPin,
  submitFirestoreArenaPlayerProgress,
  subscribeFirestoreArenaRoom,
  updateFirestoreArenaRoomState,
} from '../utils/firebaseClient';
import {
  DUEL_QUESTIONS,
  DuelDifficultyTier,
  getDuelDifficultyMeta,
  pickTieredDuelQuestionIndices,
} from '../data/duelQuestions';
import {
  Trophy,
  Users,
  Play,
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Flame,
  Timer,
  Award,
  ArrowRight,
  Share2,
  LogOut,
  Crown,
} from 'lucide-react';

type ArenaPhase = 'lobby' | 'question' | 'round_result' | 'podium';

interface ArenaViewPlayer extends KahootPlayer {
  frameId: AvatarFrameId;
  lastQIndex: number;
  lastEarnedPoints: number;
}

export const KahootArena: React.FC = () => {
  const { stats, updateUsername, addXpAndGems } = useGame();

  const displayIdentity = getDisplayIdentity(stats);
  const difficultyMeta = getDuelDifficultyMeta(stats.eloRating, stats.leagueDivisionIndex);

  // Arena setup & live room state
  const [activeTab, setActiveTab] = useState<'host' | 'join'>('host');
  const [selectedSetId, setSelectedSetId] = useState<KahootCategory>('matematik');
  const [roomPin, setRoomPin] = useState('');
  const [inputPin, setInputPin] = useState('');
  const [myUid, setMyUid] = useState('');
  const [liveRoom, setLiveRoom] = useState<LiveArenaRoom | null>(null);
  const [remotePlayers, setRemotePlayers] = useState<LiveArenaPlayer[]>([]);
  const [roomBusy, setRoomBusy] = useState(false);
  const [nicknameInput, setNicknameInput] = useState(displayIdentity.handle);
  const [pinCopied, setPinCopied] = useState(false);
  const [nameWarning, setNameWarning] = useState<string | null>(null);

  // Game state (synchronized with liveRoom when in multiplayer room)
  const [phase, setPhase] = useState<ArenaPhase>('lobby');
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  const [isAnswerLocked, setIsAnswerLocked] = useState(false);
  const [comboStreak, setComboStreak] = useState(0);
  const [myScore, setMyScore] = useState(0);
  const [arenaQuestionCount, setArenaQuestionCount] = useState<5 | 10 | 15>(10);
  const [soloQuestionIndices, setSoloQuestionIndices] = useState<number[]>(() =>
    pickTieredDuelQuestionIndices(difficultyMeta.tier, 10)
  );

  const autoAdvanceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const podiumRewardedRef = useRef(false);
  const activeRoomPinRef = useRef('');

  const isInLiveRoom = Boolean(roomPin && liveRoom);
  const isHost = Boolean(!roomPin || (liveRoom && myUid && liveRoom.hostId === myUid));

  const effectiveSetId: KahootCategory = liveRoom?.quizSetId || selectedSetId;
  const effectiveTier: number = liveRoom?.difficultyTier || difficultyMeta.tier;
  const effectiveQuestionCount: number = liveRoom?.questionCount || arenaQuestionCount;
  const effectiveIndices: number[] = liveRoom ? liveRoom.questionIndices : soloQuestionIndices;

  const baseQuizSet: KahootQuizSet =
    KAHOOT_QUIZ_SETS.find((s) => s.id === effectiveSetId) || KAHOOT_QUIZ_SETS[0];

  // Deterministic shared question list so Host & all 2-20 friends always see the exact same questions
  const activeArenaQuestions: KahootQuestion[] = useMemo(() => {
    const tierMeta = getDuelDifficultyMeta(
      effectiveTier >= 4 ? 1700 : effectiveTier === 3 ? 1450 : effectiveTier === 2 ? 1250 : 1000,
      effectiveTier - 1
    );
    const mapDuelIndex = (idx: number): KahootQuestion => {
      const dq = DUEL_QUESTIONS[idx] || DUEL_QUESTIONS[0];
      const correctIdx = Math.max(0, dq.options.indexOf(dq.correctAnswer));
      return {
        id: `arena-${dq.id}`,
        prompt: dq.prompt,
        category: `${dq.category} • Seviye ${dq.difficulty}`,
        options: dq.options,
        correctIndex: correctIdx,
        timeLimit: 15,
        explanation: `Doğru cevap "${dq.correctAnswer}" (${tierMeta.badgeTr} sorusu).`,
        funFact: tierMeta.descriptionTr,
      };
    };

    const indexedQs = Array.isArray(effectiveIndices) ? effectiveIndices.map(mapDuelIndex) : [];
    if (effectiveTier >= 2 && indexedQs.length > 0) {
      return indexedQs.slice(0, effectiveQuestionCount);
    }

    const baseSlice = baseQuizSet.questions.slice(0, effectiveQuestionCount);
    if (baseSlice.length >= effectiveQuestionCount || indexedQs.length === 0) {
      return baseSlice;
    }
    return [...baseSlice, ...indexedQs].slice(0, effectiveQuestionCount);
  }, [baseQuizSet, effectiveIndices, effectiveTier, effectiveQuestionCount]);

  const currentQuestion: KahootQuestion =
    activeArenaQuestions[currentQIndex] || activeArenaQuestions[0];

  // Unified real-player roster (Host + up to 19 friends, zero bots)
  const players: ArenaViewPlayer[] = useMemo(() => {
    const meFallback: ArenaViewPlayer = {
      id: myUid || 'me',
      name: displayIdentity.handle,
      costume: (stats.selectedCostume as KnowzaCostume) || 'classic',
      frameId: (stats.equippedAvatarFrame as AvatarFrameId) || 'none',
      score: myScore,
      streak: comboStreak,
      lastAnswerCorrect:
        selectedOptionIndex !== null && selectedOptionIndex === currentQuestion.correctIndex,
      isCurrentUser: true,
      isHost: isHost,
      lastQIndex: isAnswerLocked ? currentQIndex : currentQIndex - 1,
      lastEarnedPoints: 0,
    };

    if (!roomPin || remotePlayers.length === 0) {
      return [meFallback];
    }

    return remotePlayers
      .map((rp) => {
        const isMe = Boolean(myUid && rp.uid === myUid);
        return {
          id: rp.uid,
          name: rp.name,
          costume: rp.costume || 'classic',
          frameId: rp.frameId || 'none',
          score: isMe ? Math.max(myScore, rp.score) : rp.score,
          streak: isMe ? comboStreak : rp.streak,
          lastAnswerCorrect: rp.lastAnswerCorrect,
          isCurrentUser: isMe,
          isHost: Boolean(liveRoom && rp.uid === liveRoom.hostId),
          lastQIndex: rp.lastQIndex,
          lastEarnedPoints: rp.lastEarnedPoints || 0,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [
    roomPin,
    remotePlayers,
    myUid,
    displayIdentity.handle,
    stats.selectedCostume,
    stats.equippedAvatarFrame,
    myScore,
    comboStreak,
    selectedOptionIndex,
    currentQuestion.correctIndex,
    isHost,
    isAnswerLocked,
    currentQIndex,
    liveRoom,
  ]);

  const answeredCurrentCount = useMemo(
    () => players.filter((p) => p.lastQIndex >= currentQIndex).length,
    [players, currentQIndex]
  );

  // Track active room PIN for safe cleanup if user switches tabs while in lobby
  useEffect(() => {
    activeRoomPinRef.current = roomPin;
  }, [roomPin]);

  useEffect(() => {
    return () => {
      if (activeRoomPinRef.current) {
        leaveFirestoreArenaRoom(activeRoomPinRef.current);
      }
    };
  }, []);

  // Subscribe to real-time Firestore room + 2-20 players list
  useEffect(() => {
    if (!roomPin || !isFirebaseConfigured()) return;

    const unsub = subscribeFirestoreArenaRoom(
      roomPin,
      (room) => {
        if (!room) {
          setNameWarning('Oda sahibi odayı kapattı.');
          setRoomPin('');
          setLiveRoom(null);
          setRemotePlayers([]);
          setPhase('lobby');
          return;
        }
        setLiveRoom(room);
        setSelectedSetId(room.quizSetId);
        setCurrentQIndex(room.currentQIndex || 0);
        setPhase(room.status);
      },
      (list) => {
        setRemotePlayers(list);
      }
    );

    return () => {
      if (unsub) unsub();
    };
  }, [roomPin]);

  // Reset question local inputs whenever moving to a new live question
  useEffect(() => {
    if (phase === 'question') {
      setTimeLeft(15);
      setSelectedOptionIndex(null);
      setIsAnswerLocked(false);
    }
  }, [phase, currentQIndex]);

  // Clean 1s countdown without stale closures or nested state updates
  useEffect(() => {
    if (phase !== 'question' || isAnswerLocked) return;
    if (timeLeft <= 0) {
      handleTimeUp();
      return;
    }
    const id = setTimeout(() => {
      if (timeLeft <= 6 && timeLeft > 1) {
        sound.playTick();
      }
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [phase, currentQIndex, timeLeft, isAnswerLocked]);

  // Host auto-advances live room to round_result once ALL friends in the room have answered
  useEffect(() => {
    if (!isInLiveRoom || !isHost || phase !== 'question' || players.length === 0) return;

    if (answeredCurrentCount >= players.length) {
      if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
      autoAdvanceRef.current = setTimeout(() => {
        updateFirestoreArenaRoomState(roomPin, { status: 'round_result' });
      }, 950);
    }

    return () => {
      if (autoAdvanceRef.current) clearTimeout(autoAdvanceRef.current);
    };
  }, [isInLiveRoom, isHost, phase, answeredCurrentCount, players.length, roomPin]);

  // Award XP & Gems once when reaching podium (both solo and live multiplayer)
  useEffect(() => {
    if (phase === 'podium') {
      if (!podiumRewardedRef.current) {
        podiumRewardedRef.current = true;
        sound.playVictory();
        confetti({ particleCount: 120, spread: 100 });
        const iWonMulti = isInLiveRoom && players.length > 1 && players[0]?.isCurrentUser;
        addXpAndGems(iWonMulti ? 120 : 80, iWonMulti ? 40 : 25);
      }
    } else if (phase === 'lobby') {
      podiumRewardedRef.current = false;
    }
  }, [phase, isInLiveRoom, players, addXpAndGems]);

  const submitMyProgress = (nextScore: number, nextStreak: number, isCorrect: boolean, earned: number) => {
    if (!roomPin) return;
    submitFirestoreArenaPlayerProgress(roomPin, {
      score: nextScore,
      streak: nextStreak,
      lastQIndex: currentQIndex,
      lastAnswerCorrect: isCorrect,
      lastEarnedPoints: earned,
      finished: currentQIndex + 1 >= activeArenaQuestions.length,
    });
  };

  const handleTimeUp = () => {
    setIsAnswerLocked((alreadyLocked) => {
      if (alreadyLocked) return true;
      sound.playWrong();
      setComboStreak(0);
      submitMyProgress(myScore, 0, false, 0);

      if (!isInLiveRoom) {
        setTimeout(() => setPhase('round_result'), 900);
      } else if (isHost) {
        setTimeout(() => {
          updateFirestoreArenaRoomState(roomPin, { status: 'round_result' });
        }, 1200);
      }
      return true;
    });
  };

  const handleSelectAnswer = (optionIdx: number) => {
    if (isAnswerLocked || phase !== 'question') return;
    setIsAnswerLocked(true);
    setSelectedOptionIndex(optionIdx);

    const isCorrect = optionIdx === currentQuestion.correctIndex;
    let earnedPoints = 0;
    let nextStreak = 0;

    if (isCorrect) {
      sound.playCorrect();
      earnedPoints = Math.round(500 + (timeLeft / 15) * 500);
      nextStreak = comboStreak + 1;
      setComboStreak(nextStreak);
    } else {
      sound.playWrong();
      nextStreak = 0;
      setComboStreak(0);
    }

    const nextScore = myScore + earnedPoints;
    setMyScore(nextScore);
    submitMyProgress(nextScore, nextStreak, isCorrect, earnedPoints);

    // In solo mode, immediately reveal round_result; in live multiplayer room, wait for all friends or Host
    if (!isInLiveRoom) {
      setTimeout(() => {
        setPhase('round_result');
      }, 900);
    }
  };

  const handleForceRevealRoundResult = async () => {
    if (!isInLiveRoom || !isHost) return;
    sound.playClick();
    await updateFirestoreArenaRoomState(roomPin, { status: 'round_result' });
  };

  const handleNextQuestion = async () => {
    sound.playClick();
    const nextIdx = currentQIndex + 1;
    if (isInLiveRoom) {
      if (!isHost) return;
      if (nextIdx < activeArenaQuestions.length) {
        await updateFirestoreArenaRoomState(roomPin, {
          status: 'question',
          currentQIndex: nextIdx,
          questionStartedAtMs: Date.now(),
        });
      } else {
        await updateFirestoreArenaRoomState(roomPin, {
          status: 'podium',
        });
      }
      return;
    }

    if (nextIdx < activeArenaQuestions.length) {
      setCurrentQIndex(nextIdx);
      setPhase('question');
    } else {
      setPhase('podium');
    }
  };

  const computeTopicIndices = (tier: DuelDifficultyTier, count: number = arenaQuestionCount): number[] => {
    return pickTieredDuelQuestionIndices(tier, count);
  };

  const handleSelectQuestionCount = async (count: 5 | 10 | 15) => {
    sound.playClick();
    setArenaQuestionCount(count);
    const nextIndices = computeTopicIndices(difficultyMeta.tier, count);
    setSoloQuestionIndices(nextIndices);

    if (isInLiveRoom && isHost && phase === 'lobby') {
      await updateFirestoreArenaRoomState(roomPin, {
        questionCount: count,
        questionIndices: nextIndices,
      });
    }
  };

  const handleSelectTopic = async (quizId: KahootCategory) => {
    sound.playClick();
    setSelectedSetId(quizId);
    const nextIndices = computeTopicIndices(difficultyMeta.tier, arenaQuestionCount);
    setSoloQuestionIndices(nextIndices);

    if (isInLiveRoom && isHost && phase === 'lobby') {
      await updateFirestoreArenaRoomState(roomPin, {
        quizSetId: quizId,
        difficultyTier: difficultyMeta.tier,
        questionCount: arenaQuestionCount,
        questionIndices: nextIndices,
      });
    }
  };

  const handleCreateLiveArenaRoom = async () => {
    sound.playClick();
    const nameCheck = updateUsername(nicknameInput);
    if (!nameCheck.success) {
      setNameWarning(nameCheck.error || 'Geçerli bir yarışmacı adı yaz.');
      return;
    }

    setRoomBusy(true);
    setNameWarning(null);
    const initialIndices = computeTopicIndices(difficultyMeta.tier, arenaQuestionCount);
    const res = await createFirestoreArenaRoom({
      playerName: nameCheck.finalUsername,
      costume: (stats.selectedCostume as KnowzaCostume) || 'classic',
      frameId: (stats.equippedAvatarFrame as AvatarFrameId) || 'none',
      quizSetId: selectedSetId,
      difficultyTier: difficultyMeta.tier,
      questionCount: arenaQuestionCount,
      questionIndices: initialIndices,
    });
    setRoomBusy(false);

    if (res.room && res.myUid) {
      setMyScore(0);
      setComboStreak(0);
      setMyUid(res.myUid);
      setLiveRoom(res.room);
      setRoomPin(res.room.pin);
      setInputPin(res.room.pin);
      setPhase('lobby');
    } else {
      setNameWarning(
        res.error || 'Canlı Kahoot odası kurulamadı. İnternet bağlantını kontrol edip tekrar dene.'
      );
    }
  };

  const handleJoinWithPin = async () => {
    sound.playClick();
    const nameCheck = updateUsername(nicknameInput);
    if (!nameCheck.success) {
      setNameWarning(nameCheck.error || 'Geçersiz isim');
      return;
    }
    const normalized = normalizeArenaPin(inputPin);
    if (!normalized) {
      setNameWarning('Önce arkadaşının paylaştığı Kahoot Oda PIN kodunu yaz.');
      return;
    }

    setRoomBusy(true);
    setNameWarning(null);
    const res = await joinFirestoreArenaRoom({
      pin: normalized,
      playerName: nameCheck.finalUsername,
      costume: (stats.selectedCostume as KnowzaCostume) || 'classic',
      frameId: (stats.equippedAvatarFrame as AvatarFrameId) || 'none',
    });
    setRoomBusy(false);

    if (res.error || !res.room || !res.myUid) {
      setNameWarning(res.error || 'Bu PIN koduna sahip canlı Kahoot odası bulunamadı.');
      return;
    }

    setMyScore(0);
    setComboStreak(0);
    setMyUid(res.myUid);
    setLiveRoom(res.room);
    setRoomPin(res.room.pin);
    setSelectedSetId(res.room.quizSetId);
    setCurrentQIndex(res.room.currentQIndex || 0);
    setPhase(res.room.status);
  };

  const handleLeaveRoom = async () => {
    sound.playClick();
    const prevPin = roomPin;
    setRoomPin('');
    setLiveRoom(null);
    setRemotePlayers([]);
    setMyScore(0);
    setComboStreak(0);
    setCurrentQIndex(0);
    setPhase('lobby');
    if (prevPin) {
      await leaveFirestoreArenaRoom(prevPin);
    }
  };

  const handleStartGame = async () => {
    sound.playClick();
    setMyScore(0);
    setComboStreak(0);
    setCurrentQIndex(0);

    if (isInLiveRoom) {
      if (!isHost) return;
      await updateFirestoreArenaRoomState(roomPin, {
        status: 'question',
        currentQIndex: 0,
        questionStartedAtMs: Date.now(),
      });
      return;
    }

    setSoloQuestionIndices(computeTopicIndices(difficultyMeta.tier));
    setPhase('question');
  };

  const handleResetGame = async () => {
    sound.playClick();
    if (isInLiveRoom) {
      await handleLeaveRoom();
      return;
    }
    setMyScore(0);
    setComboStreak(0);
    setCurrentQIndex(0);
    setPhase('lobby');
  };

  const handleCopyPin = () => {
    if (!roomPin) return;
    sound.playClick();
    navigator.clipboard.writeText(roomPin);
    setPinCopied(true);
    setTimeout(() => setPinCopied(false), 2000);
  };

  const handleShareRoomInvite = async () => {
    if (!roomPin) return;
    sound.playClick();
    const shareText = `🏆 Knowza Canlı Kahoot Arenası!\nOda PIN: ${roomPin}\nKonu: ${baseQuizSet.title}\nUygulamada "Soru Arenası -> PIN ile Katıl" kısmına ${roomPin} yaz ve hemen yarışalım! 🔥`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Knowza Canlı Kahoot', text: shareText });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard.writeText(shareText);
    setPinCopied(true);
    setTimeout(() => setPinCopied(false), 2500);
  };

  const KAHOOT_BUTTONS = [
    { shape: '▲', label: 'Üçgen', bg: 'bg-[#e21b3c] hover:bg-[#c91835] border-[#b0132c]', text: 'text-white' },
    { shape: '◆', label: 'Eşkenar', bg: 'bg-[#1368ce] hover:bg-[#105bb5] border-[#0c4488]', text: 'text-white' },
    { shape: '●', label: 'Daire', bg: 'bg-[#d89e00] hover:bg-[#b88600] border-[#996f00]', text: 'text-white' },
    { shape: '■', label: 'Kare', bg: 'bg-[#26890c] hover:bg-[#1f7309] border-[#165506]', text: 'text-white' },
  ];

  return (
    <div className="flex-1 max-w-4xl mx-auto py-4 sm:py-6 px-3 sm:px-4 space-y-6 pb-24 select-none">
      {/* ================= 1. LOBBY PHASE ================= */}
      {phase === 'lobby' && (
        <div className="space-y-6 animate-pop">
          {/* Main Hero Card */}
          <div className="bg-gradient-to-r from-purple-600 via-indigo-600 to-blue-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden text-center">
            <div className="inline-flex items-center gap-2 bg-white/20 px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider mb-3">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>ARKADAŞ GRUBUYLA CANLI KAHOOT (2–20 KİŞİ)</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
              Knowza <span className="text-amber-300">Soru Arenası</span> 🏆
            </h1>
            <p className="text-white/85 text-xs sm:text-sm font-semibold max-w-lg mx-auto mt-1">
              Oda PIN'ini arkadaşlarına at — 20 kişiye kadar herkes aynı anda bağlansın, ODA SAHİBİ başlattığında aynı anda yarışıp podyuma çıkın!
            </p>

            {/* Live Room PIN Badge & League Tier */}
            <div className="mt-4 flex flex-col items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 bg-black/25 px-3 py-1 rounded-full text-[11px] font-black text-amber-200">
                🎯 Konu: {baseQuizSet.icon} {baseQuizSet.title} • {difficultyMeta.badgeTr}
              </span>
              {roomPin ? (
                <div className="inline-flex flex-col items-center gap-2.5 bg-black/30 p-3.5 sm:px-6 rounded-2xl border border-white/25">
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <span className="text-xs font-black uppercase text-amber-300 tracking-wider">
                      CANLI KAHOOT PIN:
                    </span>
                    <span className="text-3xl sm:text-4xl font-black font-mono tracking-widest text-white drop-shadow">
                      {roomPin}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      onClick={handleCopyPin}
                      className="bg-white/20 hover:bg-white/30 text-white font-extrabold text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      {pinCopied ? <Check className="w-4 h-4 text-green-300" /> : <Copy className="w-4 h-4" />}
                      <span>{pinCopied ? 'Kopyalandı!' : 'Kodu Kopyala'}</span>
                    </button>
                    <button
                      onClick={handleShareRoomInvite}
                      className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition-all active:scale-95"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Arkadaşlarını Davet Et</span>
                    </button>
                    <button
                      onClick={handleLeaveRoom}
                      className="bg-rose-500/80 hover:bg-rose-500 text-white font-bold text-xs px-3 py-1.5 rounded-xl flex items-center gap-1 transition-all active:scale-95"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Odadan Çık</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] font-bold text-white/85">
                  Bot yok — sadece gerçek arkadaşlar! Oda kurup PIN paylaşabilir veya arkadaşının PIN'iyle katılabilirsin.
                </p>
              )}
            </div>
          </div>

          {/* Mode Switcher (hidden once joined/hosting live room unless leaving) */}
          {!isInLiveRoom && (
            <div className="flex bg-gray-100 dark:bg-[#1a2c35] p-1.5 rounded-2xl border-2 border-gray-200 dark:border-[#2b3d45]">
              <button
                onClick={() => setActiveTab('host')}
                className={`flex-1 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                  activeTab === 'host'
                    ? 'bg-white dark:bg-[#202f36] text-[#1cb0f6] shadow-md'
                    : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                <Award className="w-4 h-4" />
                <span>Oda Kur & Başlat (Sunucu)</span>
              </button>
              <button
                onClick={() => setActiveTab('join')}
                className={`flex-1 py-2.5 rounded-xl font-black text-xs sm:text-sm transition-all flex items-center justify-center gap-2 ${
                  activeTab === 'join'
                    ? 'bg-white dark:bg-[#202f36] text-[#1cb0f6] shadow-md'
                    : 'text-gray-500 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>PIN ile Katıl (Arkadaş)</span>
              </button>
            </div>
          )}

          {/* Join Card */}
          {!isInLiveRoom && activeTab === 'join' && (
            <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-6 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm space-y-4">
              <h3 className="text-base font-black text-gray-800 dark:text-gray-100">
                Arkadaşının Kahoot Odasına Katıl
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-black text-gray-600 dark:text-gray-300 block mb-1">
                    Takma Adın (Podyumda Görünecek)
                  </label>
                  <input
                    type="text"
                    value={nicknameInput}
                    onChange={(e) => setNicknameInput(e.target.value)}
                    placeholder="Örn: Ali"
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-[#202f36] border-2 border-gray-200 dark:border-gray-700 rounded-2xl text-sm font-bold text-gray-800 dark:text-gray-100 outline-none focus:border-[#1cb0f6]"
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-gray-600 dark:text-gray-300 block mb-1">
                    Oda PIN Kodu (Örn: KA-48291 veya 48291)
                  </label>
                  <input
                    type="text"
                    value={inputPin}
                    onChange={(e) => setInputPin(e.target.value)}
                    placeholder="KA-48291"
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-[#202f36] border-2 border-gray-200 dark:border-gray-700 rounded-2xl text-sm font-mono font-bold text-gray-800 dark:text-gray-100 outline-none focus:border-[#1cb0f6] uppercase"
                  />
                </div>
              </div>

              {nameWarning && (
                <p className="text-xs font-bold text-rose-600 dark:text-rose-400">
                  {nameWarning}
                </p>
              )}

              <button
                onClick={handleJoinWithPin}
                disabled={roomBusy}
                className="w-full py-3.5 bg-[#58cc02] hover:bg-[#46a302] disabled:opacity-60 text-white font-extrabold text-sm rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2"
              >
                <span>{roomBusy ? 'Odaya Bağlanılıyor...' : 'Odaya Bağlan ve Lobiye Gir'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Host Quiz Set Selection (or read-only topic banner for guests) */}
          {(activeTab === 'host' || isInLiveRoom) && (
            <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-6 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h3 className="text-base font-black text-gray-800 dark:text-gray-100">
                    {isHost ? 'Yarışma Konusunu Seç' : `Seçilen Konu: ${baseQuizSet.title}`}
                  </h3>
                  {!isInLiveRoom && (
                    <p className="text-[11px] font-semibold text-gray-500 mt-0.5">
                      Arkadaşlarınla aynı anda yarışmak için önce canlı Kahoot odası kur.
                    </p>
                  )}
                </div>

                {!isInLiveRoom && (
                  <button
                    onClick={handleCreateLiveArenaRoom}
                    disabled={roomBusy}
                    className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-black shadow-md active:scale-95 transition"
                  >
                    {roomBusy ? 'Oda Kuruluyor...' : '+ Canlı Kahoot Odası Kur (2–20 Kişi)'}
                  </button>
                )}
              </div>

              {!isInLiveRoom && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-black text-gray-500 block mb-1">
                      Görünen Adın
                    </label>
                    <input
                      type="text"
                      value={nicknameInput}
                      onChange={(e) => setNicknameInput(e.target.value)}
                      placeholder="Takma adın"
                      className="w-full px-3.5 py-2 bg-gray-50 dark:bg-[#202f36] border border-gray-200 dark:border-gray-700 rounded-xl text-xs font-bold text-gray-800 dark:text-gray-100 outline-none focus:border-indigo-500"
                    />
                  </div>
                  {nameWarning && (
                    <div className="flex items-end">
                      <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{nameWarning}</p>
                    </div>
                  )}
                </div>
              )}

              {isHost && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-2xl px-3.5 py-2.5">
                  <span className="text-xs font-black text-indigo-900 dark:text-indigo-200">
                    📝 Kahoot Soru Sayısı:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {([5, 10, 15] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => handleSelectQuestionCount(cnt)}
                        className={`px-3 py-1 rounded-xl text-xs font-black transition ${
                          effectiveQuestionCount === cnt
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-white dark:bg-[#202f36] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        {cnt} Soru
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {isHost && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {KAHOOT_QUIZ_SETS.map((quiz) => {
                    const isSelected = effectiveSetId === quiz.id;
                    return (
                      <button
                        key={quiz.id}
                        onClick={() => handleSelectTopic(quiz.id)}
                        className={`p-4 rounded-2xl border-2 text-left transition-all ${
                          isSelected
                            ? 'border-[#1cb0f6] bg-blue-50 dark:bg-blue-950/40 shadow-md ring-2 ring-blue-300 dark:ring-blue-700'
                            : 'border-gray-200 dark:border-[#2b3d45] hover:border-gray-300 bg-white dark:bg-[#202f36]'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-3xl">{quiz.icon}</span>
                          <div>
                            <div className="font-black text-xs sm:text-sm text-gray-800 dark:text-gray-100">
                              {quiz.title}
                            </div>
                            <div className="text-[11px] text-gray-500 dark:text-gray-400 font-semibold mt-0.5">
                              {quiz.questions.length} Soru • 15 Sn / Soru
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Live Lobby Grid: 2–20 Players Dancing in Room */}
          <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-6 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-gray-800 dark:text-gray-100 flex items-center gap-2">
                  <Users className="w-5 h-5 text-indigo-500" />
                  <span>
                    Lobideki Oyuncular ({players.length}
                    {isInLiveRoom ? ` / ${liveRoom?.maxPlayers || 20}` : ''} Kişi)
                  </span>
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-semibold">
                  {isInLiveRoom
                    ? isHost
                      ? 'Arkadaşların PIN ile bağlandıkça burada belirir; herkes hazır olunca başlat!'
                      : `Oda sahibi (${liveRoom?.hostName}) yarışmayı başlattığında herkes aynı anda soruya geçecek.`
                    : 'İstersen yukarıdan canlı oda kur, istersen hemen tek başına pratik başlat.'}
                </p>
              </div>

              {isHost ? (
                <button
                  onClick={handleStartGame}
                  className="px-6 py-3 bg-[#58cc02] hover:bg-[#46a302] text-white font-black text-sm rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all shadow-lg flex items-center justify-center gap-2 animate-bounceSubtle"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>{isInLiveRoom ? 'YARIŞMAYI BAŞLAT!' : 'Tek Başına Pratik Başlat'}</span>
                </button>
              ) : (
                <div className="px-4 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-200 font-black text-xs animate-pulse">
                  ⏳ Oda sahibinin başlatması bekleniyor...
                </div>
              )}
            </div>

            {/* Players Roster (supports up to 20 friends cleanly) */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3 pt-2">
              {players.map((p) => (
                <div
                  key={p.id}
                  className={`p-3 rounded-2xl border-2 flex flex-col items-center text-center transition-all ${
                    p.isCurrentUser
                      ? 'border-[#58cc02] bg-green-50 dark:bg-green-950/40 shadow-md ring-2 ring-green-300 dark:ring-green-700'
                      : 'border-gray-200 dark:border-[#2b3d45] bg-gray-50 dark:bg-[#202f36]'
                  }`}
                >
                  <div className="p-1">
                    <KnowzaAvatar size="lg" costume={p.costume} frameId={p.frameId} animate="dance" />
                  </div>
                  <span className="font-black text-xs text-gray-800 dark:text-gray-100 mt-1 truncate max-w-[110px]">
                    {p.name}
                  </span>
                  <div className="flex items-center gap-1 mt-0.5 flex-wrap justify-center">
                    {p.isHost && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-md">
                        <Crown className="w-2.5 h-2.5" /> KURUCU
                      </span>
                    )}
                    {p.isCurrentUser ? (
                      <span className="text-[10px] font-black text-[#58cc02]">SEN ✅</span>
                    ) : (
                      !p.isHost && <span className="text-[10px] font-bold text-gray-400">Hazır</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================= 2. LIVE QUESTION PHASE ================= */}
      {phase === 'question' && (
        <div className="space-y-6 animate-pop">
          {/* Header Bar: Question No, Answered Count & Timer */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#1a2c35] p-4 rounded-3xl border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs font-black px-3 py-1 rounded-full uppercase">
                Soru {currentQIndex + 1} / {activeArenaQuestions.length}
              </span>
              {isInLiveRoom && (
                <span className="bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-200 text-xs font-black px-3 py-1 rounded-full">
                  Yanıt: {answeredCurrentCount} / {players.length}
                </span>
              )}
              <span className="text-xs font-black text-gray-500 dark:text-gray-400 hidden sm:inline">
                {currentQuestion.category}
              </span>
            </div>

            {/* Circular Timer Pill */}
            <div
              className={`flex items-center gap-2 px-4 py-1.5 rounded-2xl font-black text-base shadow-sm transition-all ${
                timeLeft <= 5
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-amber-100 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200'
              }`}
            >
              <Timer className="w-5 h-5" />
              <span className="font-mono text-xl">{timeLeft}s</span>
            </div>

            {/* Streak Bonus */}
            {comboStreak > 1 && (
              <div className="flex items-center gap-1 text-orange-500 font-black text-xs sm:text-sm">
                <Flame className="w-4 h-4 fill-orange-500" />
                <span>{comboStreak}x Seri Ateşi!</span>
              </div>
            )}
          </div>

          {/* Big Kahoot Question Card */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 sm:p-10 border-4 border-indigo-900 shadow-2xl text-center min-h-[160px] flex items-center justify-center">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-black leading-snug max-w-2xl mx-auto">
              {currentQuestion.prompt}
            </h2>
          </div>

          {/* 4 Iconic Kahoot Big Answer Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {currentQuestion.options.map((opt, idx) => {
              const btn = KAHOOT_BUTTONS[idx % KAHOOT_BUTTONS.length];
              const isSelected = selectedOptionIndex === idx;

              return (
                <button
                  key={idx}
                  disabled={isAnswerLocked}
                  onClick={() => handleSelectAnswer(idx)}
                  className={`p-5 sm:p-7 rounded-3xl border-b-6 transition-all text-left flex items-center gap-4 shadow-lg ${btn.bg} ${
                    isAnswerLocked && !isSelected ? 'opacity-60 cursor-not-allowed' : ''
                  } ${
                    isSelected ? 'ring-4 ring-white scale-102 border-b-2 translate-y-1' : 'active:border-b-0 active:translate-y-1.5'
                  }`}
                >
                  <div className="w-12 h-12 rounded-2xl bg-black/20 flex items-center justify-center text-3xl font-black text-white flex-shrink-0 drop-shadow">
                    {btn.shape}
                  </div>
                  <div className="flex-1">
                    <span className="text-lg sm:text-xl font-black text-white leading-tight block">
                      {opt}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {isAnswerLocked && (
            <div className="flex flex-col items-center gap-2.5 text-center">
              <div className="text-xs font-black text-gray-500 dark:text-gray-400 animate-pulse">
                {isInLiveRoom
                  ? `Cevap kilitlendi! (${answeredCurrentCount}/${players.length} arkadaş yanıtladı)`
                  : 'Cevap kilitlendi! Sonuç yükleniyor...'}
              </div>
              {isInLiveRoom && isHost && answeredCurrentCount < players.length && (
                <button
                  onClick={handleForceRevealRoundResult}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-sm"
                >
                  Beklemeden Tur Sonucunu Göster →
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= 3. ROUND RESULT & LIVE MULTIPLAYER SCOREBOARD ================= */}
      {phase === 'round_result' && (
        <div className="space-y-6 animate-pop">
          {/* Result Banner */}
          {selectedOptionIndex === currentQuestion.correctIndex ? (
            <div className="bg-gradient-to-r from-emerald-500 to-green-600 text-white rounded-3xl p-6 text-center shadow-xl">
              <div className="text-4xl mb-1 animate-bounce">🎉</div>
              <h2 className="text-2xl sm:text-3xl font-black">DOĞRU CEVAP!</h2>
              <p className="text-xs sm:text-sm font-semibold opacity-90 mt-1">
                Harika hız! Puanın canlı skor tablosuna eklendi.
              </p>
            </div>
          ) : (
            <div className="bg-gradient-to-r from-red-500 to-rose-600 text-white rounded-3xl p-6 text-center shadow-xl">
              <div className="text-4xl mb-1">💔</div>
              <h2 className="text-2xl sm:text-3xl font-black">
                {selectedOptionIndex === null ? 'SÜRE DOLDU!' : 'YANLIŞ CEVAP!'}
              </h2>
              <p className="text-xs sm:text-sm font-semibold opacity-90 mt-1">
                Doğru Seçenek:{' '}
                <span className="font-black underline">
                  {currentQuestion.options[currentQuestion.correctIndex]}
                </span>
              </p>
            </div>
          )}

          {/* Knowza Ayıcık Explanation Card */}
          <div className="bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-700/80 rounded-3xl p-5 flex items-start gap-4">
            <KnowzaAvatar size="lg" costume={stats.selectedCostume} frameId={stats.equippedAvatarFrame} animate="dance" />
            <div className="flex-1">
              <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                Knowza 3D Maskot Çözüm Notu
              </div>
              <p className="text-xs sm:text-sm text-amber-800 dark:text-amber-300 font-semibold mt-1 leading-relaxed">
                {currentQuestion.explanation}
              </p>
              {currentQuestion.funFact && (
                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-400 mt-2 pt-2 border-t border-amber-200 dark:border-amber-800">
                  💡 {currentQuestion.funFact}
                </div>
              )}
            </div>
          </div>

          {/* Live Scoreboard */}
          <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-6 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-gray-100 dark:border-[#2b3d45]">
              <h3 className="font-black text-base text-gray-800 dark:text-gray-100 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <span>Canlı Skor Tablosu ({players.length} Oyuncu)</span>
              </h3>
              <span className="text-xs font-bold text-gray-400">Hız & Doğruluk Puanı</span>
            </div>

            <div className="space-y-2">
              {players.map((p, idx) => (
                <div
                  key={p.id}
                  className={`p-3 rounded-2xl border-2 flex items-center justify-between transition-all ${
                    p.isCurrentUser
                      ? 'border-[#58cc02] bg-green-50 dark:bg-green-950/40 shadow-sm'
                      : 'border-gray-100 dark:border-[#2b3d45] bg-gray-50 dark:bg-[#202f36]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-black text-sm w-6 text-center text-gray-500">
                      #{idx + 1}
                    </span>
                    <KnowzaAvatar size="sm" costume={p.costume} frameId={p.frameId} animate={idx === 0 ? 'dance' : false} />
                    <div>
                      <div className="font-black text-xs sm:text-sm text-gray-800 dark:text-gray-100 flex items-center gap-1.5 flex-wrap">
                        <span>{p.name}</span>
                        {p.isHost && (
                          <span className="text-[9px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-md">
                            KURUCU
                          </span>
                        )}
                        {p.isCurrentUser && (
                          <span className="text-[10px] bg-green-500 text-white font-black px-1.5 py-0.2 rounded-md">
                            SEN
                          </span>
                        )}
                        {p.lastQIndex >= currentQIndex && p.lastAnswerCorrect && (
                          <span className="text-[10px] text-green-600 font-bold">
                            ✓ Doğru {p.lastEarnedPoints > 0 ? `(+${p.lastEarnedPoints})` : ''}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-gray-400 font-semibold">
                        {p.streak > 1 ? `${p.streak} Soru Üst Üste!` : 'Yarışmacı'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-black text-sm text-[#1cb0f6]">{p.score}</span>
                    <span className="text-[10px] font-bold text-gray-400 ml-1">Puan</span>
                  </div>
                </div>
              ))}
            </div>

            {isHost ? (
              <button
                onClick={handleNextQuestion}
                className="w-full py-3.5 bg-[#1cb0f6] hover:bg-[#1899d6] text-white font-black text-sm rounded-2xl border-b-4 border-[#1899d6] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2 mt-4"
              >
                <span>
                  {currentQIndex + 1 < activeArenaQuestions.length
                    ? 'Sonraki Soruya Geç'
                    : 'Büyük Podyumu Gör 🏆'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="w-full py-3.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-200 font-black text-xs text-center animate-pulse">
                ⏳ Oda sahibi ({liveRoom?.hostName}) sonraki soruya geçtiğinde otomatik ilerleyeceksin...
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= 4. GRAND PODIUM & CELEBRATION ================= */}
      {phase === 'podium' && (
        <div className="space-y-6 animate-pop text-center">
          {/* Champion Banner */}
          <div className="bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 text-white rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="text-5xl mb-2 animate-bounce">👑</div>
            <h1 className="text-3xl sm:text-4xl font-black">ŞAMPİYONLAR PODYUMU!</h1>
            <p className="text-white/90 text-xs sm:text-sm font-semibold max-w-md mx-auto mt-1">
              {players.length > 1
                ? `${players.length} arkadaş arasındaki Kahoot yarışı tamamlandı!`
                : 'Knowza arenasında tüm sorular tamamlandı!'}
            </p>
          </div>

          {/* 3D Olympic Podium Steps */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end pt-8 max-w-lg mx-auto">
            {/* 2nd Place */}
            <div className="flex flex-col items-center">
              {players[1] ? (
                <>
                  <KnowzaAvatar size="lg" costume={players[1].costume || 'classic'} frameId={players[1].frameId} animate="dance" />
                  <span className="font-black text-xs text-gray-800 dark:text-gray-100 mt-2 truncate max-w-[90px]">
                    {players[1].name}
                  </span>
                  <span className="text-[10px] font-bold text-gray-500">{players[1].score} Puan</span>
                </>
              ) : (
                <span className="text-[10px] font-bold text-gray-400 mb-2">—</span>
              )}
              <div className="w-full bg-slate-300 dark:bg-slate-700 h-28 rounded-t-2xl flex flex-col items-center justify-center border-t-4 border-slate-400 mt-2 shadow-lg">
                <span className="text-3xl">🥈</span>
                <span className="font-black text-white text-base">2. SIRA</span>
              </div>
            </div>

            {/* 1st Place */}
            <div className="flex flex-col items-center -translate-y-4">
              <div className="relative">
                <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-3xl animate-bounce">👑</span>
                <KnowzaAvatar size="xl" costume={players[0]?.costume || 'king'} frameId={players[0]?.frameId} animate="dance" />
              </div>
              <span className="font-black text-sm text-amber-600 dark:text-amber-400 mt-2 truncate max-w-[100px]">
                {players[0]?.name || 'Sen'}
              </span>
              <span className="text-xs font-black text-amber-500">{players[0]?.score || 0} Puan</span>
              <div className="w-full bg-gradient-to-t from-amber-500 to-yellow-400 h-36 rounded-t-2xl flex flex-col items-center justify-center border-t-4 border-amber-300 mt-2 shadow-2xl">
                <span className="text-4xl">🥇</span>
                <span className="font-black text-white text-lg">ŞAMPİYON</span>
              </div>
            </div>

            {/* 3rd Place */}
            <div className="flex flex-col items-center">
              {players[2] ? (
                <>
                  <KnowzaAvatar size="lg" costume={players[2].costume || 'classic'} frameId={players[2].frameId} animate="dance" />
                  <span className="font-black text-xs text-gray-800 dark:text-gray-100 mt-2 truncate max-w-[90px]">
                    {players[2].name}
                  </span>
                  <span className="text-[10px] font-bold text-gray-500">{players[2].score} Puan</span>
                </>
              ) : (
                <span className="text-[10px] font-bold text-gray-400 mb-2">—</span>
              )}
              <div className="w-full bg-amber-700/60 dark:bg-amber-900/60 h-20 rounded-t-2xl flex flex-col items-center justify-center border-t-4 border-amber-600 mt-2 shadow-lg">
                <span className="text-2xl">🥉</span>
                <span className="font-black text-white text-sm">3. SIRA</span>
              </div>
            </div>
          </div>

          {/* Remaining 4th–20th Rank List when 4+ friends play */}
          {players.length > 3 && (
            <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 border-2 border-gray-200 dark:border-[#2b3d45] max-w-lg mx-auto space-y-2 text-left">
              <div className="text-xs font-black text-gray-500 uppercase px-1">
                Diğer Yarışmacılar
              </div>
              {players.slice(3).map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-gray-50 dark:bg-[#202f36]"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-black text-xs text-gray-500">#{idx + 4}</span>
                    <KnowzaAvatar size="sm" costume={p.costume} frameId={p.frameId} />
                    <span className="font-bold text-xs text-gray-800 dark:text-gray-100">
                      {p.name} {p.isCurrentUser ? '(SEN)' : ''}
                    </span>
                  </div>
                  <span className="font-black text-xs text-[#1cb0f6]">{p.score} Puan</span>
                </div>
              ))}
            </div>
          )}

          {/* Reward Box */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 border-2 border-amber-300 dark:border-amber-700 rounded-3xl p-5 max-w-md mx-auto">
            <div className="text-xs font-black text-amber-900 dark:text-amber-200">
              🎁 KAZANDIĞIN ÖDÜLLER
            </div>
            <div className="flex items-center justify-center gap-6 mt-2">
              <div className="flex items-center gap-1.5 font-black text-base text-amber-600">
                <span>
                  ⚡ +{isInLiveRoom && players.length > 1 && players[0]?.isCurrentUser ? 120 : 80} XP
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-black text-base text-blue-600">
                <span>
                  💎 +{isInLiveRoom && players.length > 1 && players[0]?.isCurrentUser ? 40 : 25} Elmas
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={handleResetGame}
              className="w-full sm:w-auto px-8 py-3 bg-[#58cc02] hover:bg-[#46a302] text-white font-extrabold text-sm rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all shadow-md flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isInLiveRoom ? 'Yeni Oda İçin Lobiye Dön' : 'Tekrar Yarış'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
