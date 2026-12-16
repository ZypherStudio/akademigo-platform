import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import {
  Swords,
  Trophy,
  Timer,
  CheckCircle2,
  Users,
  Share2,
  Copy,
  KeyRound,
  Play,
  ShieldCheck,
  History,
  Flame,
  RotateCcw,
  TrendingUp,
  BookOpen,
  Search,
  X,
} from 'lucide-react';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import { KnowzaAvatar } from './KnowzaAvatar';
import { BearReaction } from './KnowzaBearModel';
import { KnowzaCostume } from '../types';
import { getDisplayIdentity } from '../utils/accountStorage';
import {
  cancelLiveDuelRoom,
  createLiveDuelRoom,
  fetchLiveDuelRoom,
  findOrJoinPublicDuelMatch,
  joinLiveDuelRoom,
  LiveDuelRoom,
  submitLiveDuelScore,
} from '../utils/apiClient';
import {
  isFirebaseConfigured,
  subscribeFirestoreDuelRoom,
} from '../utils/firebaseClient';
import { getDivisionInfo, getLeagueWeekCountdown } from '../utils/weeklyLeague';
import { AdInterstitialModal } from './AdInterstitialModal';
import {
  DUEL_QUESTIONS,
  DuelDifficultyTier,
  DuelQuestion,
  getDuelDifficultyMeta,
  pickTieredDuelQuestionIndices,
  pickTieredDuelQuestions,
} from '../data/duelQuestions';

interface DuelOpponent {
  name: string;
  elo: number;
  costume: KnowzaCostume;
}

export const QuizDuel: React.FC = () => {
  const { stats, leaderboard, updateElo, addXpAndGems, claimWeeklyLeagueReward } = useGame();
  const displayIdentity = getDisplayIdentity(stats);
  const difficultyMeta = getDuelDifficultyMeta(stats.eloRating, stats.leagueDivisionIndex);

  const [lobbyView, setLobbyView] = useState<'arena' | 'league'>('arena');
  const [phase, setPhase] = useState<'lobby' | 'searching' | 'room_lobby' | 'matchmaking' | 'battle' | 'result'>('lobby');
  const [showPostDuelAd, setShowPostDuelAd] = useState(false);
  const [playerTaunt, setPlayerTaunt] = useState<string | null>(null);
  const [playerBearMood, setPlayerBearMood] = useState<BearReaction>('confident');
  const [opponentBearMood, setOpponentBearMood] = useState<BearReaction>('angry');

  const winStreak = (() => {
    let s = 0;
    for (const m of stats.duelHistory || []) {
      if (m.won) s++;
      else break;
    }
    return s;
  })();

  const sendDuelTaunt = (msg: string) => {
    sound.playClick();
    setPlayerTaunt(msg);
    if (msg.includes('Yandın')) setPlayerBearMood('fire_streak');
    else if (msg.includes('Kolay')) setPlayerBearMood('confident');
    else if (msg.includes('Zor')) setPlayerBearMood('thinking');
    else setPlayerBearMood('angry');
    setTimeout(() => setPlayerTaunt(null), 2200);
  };

  const [opponent, setOpponent] = useState<DuelOpponent>({
    name: 'Gerçek Rakip',
    elo: stats.eloRating || 1000,
    costume: 'classic',
  });
  const [duelQuestionCount, setDuelQuestionCount] = useState<5 | 10 | 15>(15);
  const [activeQuestions, setActiveQuestions] = useState<DuelQuestion[]>(() =>
    pickTieredDuelQuestions(difficultyMeta.tier, 15)
  );
  const [currentRound, setCurrentRound] = useState(0);
  const [userScore, setUserScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [opponentFinished, setOpponentFinished] = useState(false);
  const [roundTimeLeft, setRoundTimeLeft] = useState(difficultyMeta.roundSeconds);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [roundStatus, setRoundStatus] = useState<'answering' | 'revealed'>('answering');
  const [eloDelta, setEloDelta] = useState(0);
  const [searchSeconds, setSearchSeconds] = useState(0);
  const [activeTierUsed, setActiveTierUsed] = useState<DuelDifficultyTier>(difficultyMeta.tier);

  // Live Multiplayer Room State (Real Online Players Only)
  const [roomCode, setRoomCode] = useState('');
  const [roomRole, setRoomRole] = useState<'host' | 'guest'>('host');
  const [liveRoom, setLiveRoom] = useState<LiveDuelRoom | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomError, setRoomError] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomCopied, setRoomCopied] = useState(false);
  const [roomFriendJoined, setRoomFriendJoined] = useState(false);
  const [leagueClaimToast, setLeagueClaimToast] = useState<string | null>(null);
  const divisionInfo = getDivisionInfo(stats.leagueDivisionIndex);
  const weekCountdown = getLeagueWeekCountdown();

  const getEloTier = (elo: number) => {
    if (elo >= 2000) return { title: 'Büyükusta 👑', color: 'text-amber-400 bg-amber-500/20 border-amber-400' };
    if (elo >= 1600) return { title: 'Elmas ⭐', color: 'text-cyan-400 bg-cyan-500/20 border-cyan-400' };
    if (elo >= 1400) return { title: 'Altın 🏆', color: 'text-yellow-500 bg-yellow-500/20 border-yellow-500' };
    if (elo >= 1200) return { title: 'Gümüş 🥈', color: 'text-slate-300 bg-slate-500/20 border-slate-300' };
    return { title: 'Bronz 🥉', color: 'text-orange-400 bg-orange-500/20 border-orange-400' };
  };

  const currentTier = getEloTier(stats.eloRating);
  const q = activeQuestions[currentRound] || DUEL_QUESTIONS[0];
  const currentRoundSeconds = activeTierUsed >= 4 ? 12 : activeTierUsed === 3 ? 11 : 10;

  // Real players only (from Firestore/Server leaderboard)
  const leagueStandings = [...leaderboard].sort((a, b) => b.xp - a.xp);

  // Round countdown timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (phase === 'battle' && roundStatus === 'answering' && roundTimeLeft > 0) {
      timer = setInterval(() => {
        setRoundTimeLeft((t) => t - 1);
      }, 1000);
    } else if (phase === 'battle' && roundStatus === 'answering' && roundTimeLeft === 0) {
      handleTimeOut();
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [phase, roundStatus, roundTimeLeft]);

  // Search elapsed timer
  useEffect(() => {
    if (phase !== 'searching') return;
    setSearchSeconds(0);
    const id = setInterval(() => setSearchSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Auto-cancel public waiting room if component unmounts mid-search
  const activeWaitingRoomRef = React.useRef<string>('');
  useEffect(() => {
    if (phase === 'searching' && roomCode && roomRole === 'host' && !roomFriendJoined) {
      activeWaitingRoomRef.current = roomCode;
    } else {
      activeWaitingRoomRef.current = '';
    }
  }, [phase, roomCode, roomRole, roomFriendJoined]);

  useEffect(() => {
    return () => {
      if (activeWaitingRoomRef.current) {
        cancelLiveDuelRoom(activeWaitingRoomRef.current);
      }
    };
  }, []);

  const startLiveBattleWithRoom = (
    joinedRoom: LiveDuelRoom,
    role: 'host' | 'guest',
    remotePlayer: NonNullable<LiveDuelRoom['guest']>
  ) => {
    const tierFromRoom = Math.max(
      1,
      Math.min(4, Number(joinedRoom.difficultyTier || difficultyMeta.tier))
    ) as DuelDifficultyTier;
    const roundSec = tierFromRoom >= 4 ? 12 : tierFromRoom === 3 ? 11 : 10;
    const sharedQs = joinedRoom.questionIndices?.length
      ? joinedRoom.questionIndices.map((idx) => DUEL_QUESTIONS[idx] || DUEL_QUESTIONS[0])
      : pickTieredDuelQuestions(tierFromRoom, duelQuestionCount);

    setActiveTierUsed(tierFromRoom);
    setActiveQuestions(sharedQs);
    setRoomRole(role);
    setRoomCode(joinedRoom.code);
    setLiveRoom(joinedRoom);
    setRoomFriendJoined(true);
    setOpponent({
      name: remotePlayer.name,
      elo: remotePlayer.elo,
      costume: (remotePlayer.costume as KnowzaCostume) || 'king',
    });
    setPhase('matchmaking');
    setTimeout(() => {
      sound.playVictory();
      setPhase('battle');
      setCurrentRound(0);
      setUserScore(0);
      setOpponentScore(0);
      setOpponentFinished(false);
      setPlayerBearMood('confident');
      setOpponentBearMood('angry');
      setRoundTimeLeft(roundSec);
      setSelectedOption(null);
      setRoundStatus('answering');
    }, 1500);
  };

  // Live room sync (Firestore onSnapshot when configured, or REST polling fallback)
  useEffect(() => {
    if (
      !roomCode ||
      (phase !== 'searching' &&
        phase !== 'room_lobby' &&
        phase !== 'matchmaking' &&
        phase !== 'battle' &&
        phase !== 'result')
    ) {
      return;
    }

    const applyRoomUpdate = (updated: LiveDuelRoom | null) => {
      if (!updated) return;
      setLiveRoom(updated);
      const remoteOpponent = roomRole === 'host' ? updated.guest : updated.host;
      if (remoteOpponent) {
        if (!roomFriendJoined) {
          sound.playCorrect();
          setRoomFriendJoined(true);
          if (phase === 'searching') {
            startLiveBattleWithRoom(updated, roomRole, remoteOpponent);
          }
        }
        setOpponent({
          name: remoteOpponent.name,
          elo: remoteOpponent.elo,
          costume: (remoteOpponent.costume as KnowzaCostume) || 'king',
        });
        setOpponentScore(remoteOpponent.score);
        setOpponentFinished(Boolean(remoteOpponent.finished));
      }
    };

    if (isFirebaseConfigured()) {
      const unsubscribe = subscribeFirestoreDuelRoom(roomCode, applyRoomUpdate);
      if (unsubscribe) return () => unsubscribe();
    }

    const interval = setInterval(async () => {
      const updated = await fetchLiveDuelRoom(roomCode);
      applyRoomUpdate(updated);
    }, 1500);

    return () => clearInterval(interval);
  }, [roomCode, phase, roomRole, roomFriendJoined]);

  // Real Online Player Matchmaking (Zero Bots)
  const handleFindRealOpponent = async () => {
    sound.playClick();
    setRoomError('');
    setRoomBusy(true);
    setRoomFriendJoined(false);

    const indices = pickTieredDuelQuestionIndices(difficultyMeta.tier, duelQuestionCount);
    const matchRes = await findOrJoinPublicDuelMatch({
      playerId: stats.email || stats.googleSub || 'local_' + (stats.uniqueTag || 'user'),
      playerName: displayIdentity.primary,
      playerElo: stats.eloRating,
      frameId: stats.equippedAvatarFrame || 'none',
      costume: (stats.selectedCostume as KnowzaCostume) || 'classic',
      questionPoolSize: DUEL_QUESTIONS.length,
      questionIndices: indices,
      difficultyTier: difficultyMeta.tier,
    });

    setRoomBusy(false);

    if (!matchRes) {
      setRoomError(
        'Canlı eşleşme sunucusuna şu an bağlanılamadı. İnternet bağlantını kontrol et veya oda koduyla arkadaşını davet et.'
      );
      return;
    }

    const { role, room } = matchRes;
    if (role === 'guest' && room.host) {
      startLiveBattleWithRoom(room, 'guest', room.host);
      return;
    }

    setRoomRole('host');
    setLiveRoom(room);
    setRoomCode(room.code);
    setActiveTierUsed(difficultyMeta.tier);
    setPhase('searching');
  };

  const handleCancelSearchOrRoom = async () => {
    sound.playClick();
    if (roomCode && roomRole === 'host' && !roomFriendJoined) {
      await cancelLiveDuelRoom(roomCode);
    }
    setRoomCode('');
    setLiveRoom(null);
    setRoomFriendJoined(false);
    setPhase('lobby');
  };

  // Create Real Server-Backed Private Friend Room
  const handleCreateRoom = async () => {
    sound.playClick();
    setRoomError('');
    setRoomBusy(true);
    setRoomRole('host');
    setRoomFriendJoined(false);

    const indices = pickTieredDuelQuestionIndices(difficultyMeta.tier, duelQuestionCount);
    const created = await createLiveDuelRoom({
      playerId: stats.email || stats.googleSub || 'local_' + (stats.uniqueTag || 'user'),
      playerName: displayIdentity.primary,
      playerElo: stats.eloRating,
      frameId: stats.equippedAvatarFrame || 'none',
      costume: (stats.selectedCostume as KnowzaCostume) || 'classic',
      questionPoolSize: DUEL_QUESTIONS.length,
      questionIndices: indices,
      difficultyTier: difficultyMeta.tier,
    });

    setRoomBusy(false);

    if (created) {
      setActiveTierUsed(difficultyMeta.tier);
      setLiveRoom(created);
      setRoomCode(created.code);
      setPhase('room_lobby');
      return;
    }

    setRoomError('Gerçek oda oluşturulamadı. İnternet bağlantını kontrol edip tekrar dene.');
  };

  const handleStartRoomBattle = () => {
    if (!liveRoom || !liveRoom.guest) {
      setRoomError('Başlamak için gerçek bir arkadaşın veya rakibin odaya katılması gerekiyor.');
      return;
    }
    const remote = roomRole === 'host' ? liveRoom.guest : liveRoom.host;
    if (!remote) return;
    startLiveBattleWithRoom(liveRoom, roomRole, remote);
  };

  const handleJoinWithCode = async () => {
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanCode) return;
    sound.playClick();
    setRoomError('');
    setRoomBusy(true);

    const res = await joinLiveDuelRoom({
      code: cleanCode,
      playerId: stats.email || stats.googleSub || 'local_' + (stats.uniqueTag || 'user'),
      playerName: displayIdentity.primary,
      playerElo: stats.eloRating,
      frameId: stats.equippedAvatarFrame || 'none',
      costume: (stats.selectedCostume as KnowzaCostume) || 'classic',
    });

    setRoomBusy(false);

    if (res.error || !res.room) {
      setRoomError(res.error || 'Oda bulunamadı. Oda kodunu kontrol edip tekrar dene.');
      return;
    }

    startLiveBattleWithRoom(res.room, 'guest', res.room.host);
  };

  const handleCopyRoomLink = () => {
    sound.playClick();
    const text = `⚔️ Knowza'da seninle 1v1 Bilgi Düellosuna girmek istiyorum! 🍯✨\nOda Kodum: *${roomCode}*\nHemen gir ve kapışalım: ${window.location.origin}`;
    navigator.clipboard.writeText(text);
    setRoomCopied(true);
    setTimeout(() => setRoomCopied(false), 2500);
  };

  const handleSelectOption = (opt: string) => {
    if (roundStatus !== 'answering') return;
    sound.playClick();
    setSelectedOption(opt);
    setRoundStatus('revealed');

    const isCorrect = opt === q.correctAnswer;
    const timeBonus = roundTimeLeft * 10;
    const addedUserScore = isCorrect ? 100 + timeBonus : 0;
    const nextUserScore = userScore + addedUserScore;

    if (isCorrect) {
      sound.playCorrect();
      setPlayerBearMood(addedUserScore >= 160 ? 'fire_streak' : 'celebrating');
      setOpponentBearMood('shocked');
    } else {
      sound.playWrong();
      setPlayerBearMood('shocked');
      setOpponentBearMood('confident');
    }

    setUserScore(nextUserScore);

    let syncedOpponentScore = opponentScore;
    if (roomCode) {
      submitLiveDuelScore({
        code: roomCode,
        role: roomRole,
        score: nextUserScore,
        finished: currentRound + 1 >= activeQuestions.length,
      }).then((updated) => {
        if (updated) {
          const remote = roomRole === 'host' ? updated.guest : updated.host;
          if (remote) {
            syncedOpponentScore = remote.score;
            setOpponentScore(remote.score);
            setOpponentFinished(Boolean(remote.finished));
          }
        }
      });
    }

    setTimeout(() => {
      if (currentRound + 1 < activeQuestions.length) {
        setCurrentRound((r) => r + 1);
        setSelectedOption(null);
        setRoundTimeLeft(currentRoundSeconds);
        setRoundStatus('answering');
        setPlayerBearMood(nextUserScore >= syncedOpponentScore ? 'confident' : 'thinking');
        setOpponentBearMood('angry');
      } else {
        finishDuel(nextUserScore, syncedOpponentScore);
      }
    }, 1800);
  };

  const handleTimeOut = () => {
    setRoundStatus('revealed');
    sound.playWrong();
    setPlayerBearMood('melting');
    setOpponentBearMood('confident');
    if (roomCode) {
      submitLiveDuelScore({
        code: roomCode,
        role: roomRole,
        score: userScore,
        finished: currentRound + 1 >= activeQuestions.length,
      });
    }
    setTimeout(() => {
      if (currentRound + 1 < activeQuestions.length) {
        setCurrentRound((r) => r + 1);
        setSelectedOption(null);
        setRoundTimeLeft(currentRoundSeconds);
        setRoundStatus('answering');
        setPlayerBearMood('thinking');
        setOpponentBearMood('angry');
      } else {
        finishDuel(userScore, opponentScore);
      }
    }, 1500);
  };

  const finishDuel = (finalUser: number, finalOpponent: number) => {
    setPhase('result');
    const isTie = finalUser === finalOpponent;
    const won = finalUser > finalOpponent;
    const streakBonus = won && winStreak >= 1 ? 10 : 0;
    const delta = won
      ? (opponent.elo > stats.eloRating ? 40 : 32) + streakBonus
      : isTie
      ? 10
      : -18;
    setEloDelta(delta);
    updateElo(delta, won || isTie, {
      opponentName: opponent.name,
      opponentElo: opponent.elo,
      userScore: finalUser,
      opponentScore: finalOpponent,
      eloDelta: delta,
      won: won || isTie,
      mode: 'room',
      roomCode: roomCode || undefined,
    });

    if (won) {
      addXpAndGems(30, 10);
      sound.playTestComplete();
      confetti({ particleCount: 120, spread: 80 });
    } else if (isTie) {
      addXpAndGems(15, 3);
      sound.playTestComplete();
    } else {
      addXpAndGems(5, 0);
      sound.playWrong();
    }
    if (!stats.isPro && !stats.isFounder && !stats.hasAdFree) {
      setShowPostDuelAd(true);
    }
  };

  return (
    <div className="flex-1 w-full max-w-md md:max-w-3xl lg:max-w-4xl mx-auto py-4 px-3 space-y-4 pb-24 select-none">
      {/* 1. Lobby Phase */}
      {phase === 'lobby' && (
        <div className="space-y-4 animate-pop">
          {/* Arena vs Weekly League Switcher */}
          <div className="flex items-center bg-white dark:bg-[#1a2c35] p-1 rounded-2xl border-2 border-amber-200/80 dark:border-[#2b3d45] shadow-xs">
            <button
              onClick={() => {
                sound.playClick();
                setLobbyView('arena');
              }}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
                lobbyView === 'arena'
                  ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Swords className="w-3.5 h-3.5" />
              <span>1v1 Düello Arenası</span>
            </button>
            <button
              onClick={() => {
                sound.playClick();
                setLobbyView('league');
              }}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black transition flex items-center justify-center gap-1.5 ${
                lobbyView === 'league'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Haftalık Lig Tablosu</span>
            </button>
          </div>

          {lobbyView === 'league' ? (
            <div className="space-y-3 animate-pop">
              {/* Division & Live Season Countdown Banner */}
              <div className={`bg-gradient-to-r ${divisionInfo.gradient} rounded-3xl p-5 text-white text-center shadow-lg relative overflow-hidden`}>
                <div className="flex items-center justify-center gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1 bg-white/20 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">
                    {divisionInfo.emoji} Haftalık Lig
                  </span>
                  <span className="inline-flex items-center gap-1 bg-black/25 px-2.5 py-0.5 rounded-full text-[10px] font-black">
                    ⏳ {weekCountdown.labelTr}
                  </span>
                </div>
                <h3 className="text-xl font-black">{divisionInfo.nameTr}</h3>
                <p className="text-white/90 text-xs font-semibold mt-1">
                  Bu hafta <span className="font-black text-amber-200">{stats.weeklyLeagueXp || 0} Haftalık XP</span> topladın! Lig arttıkça düello soruları zorlaşır.
                </p>
                <div className="mt-3 grid grid-cols-3 gap-1.5 bg-black/20 rounded-2xl p-2 text-[10px] font-black">
                  <div className="text-amber-200">🥇 +{divisionInfo.top1Gems} 💎</div>
                  <div className="text-slate-100">🥈 +{divisionInfo.top2Gems} 💎</div>
                  <div className="text-orange-200">🥉 +{divisionInfo.top3Gems} 💎</div>
                </div>
              </div>

              {stats.pendingLeagueReward && (
                <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 rounded-3xl p-4 text-slate-950 shadow-lg border-2 border-amber-200 flex items-center justify-between gap-3 animate-bounceSubtle">
                  <div>
                    <span className="text-[10px] font-black uppercase bg-slate-950 text-amber-300 px-2 py-0.5 rounded-full">
                      HAFTALIK ÖDÜL HAZIR
                    </span>
                    <h4 className="font-black text-sm mt-1">
                      #{stats.pendingLeagueReward.rank}. Sıra • {stats.pendingLeagueReward.newDivision}
                    </h4>
                    <p className="text-xs font-bold text-slate-900">
                      +{stats.pendingLeagueReward.rewardGems} 💎 ve +{stats.pendingLeagueReward.rewardXp} XP kazan!
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const claimed = claimWeeklyLeagueReward();
                      if (claimed) {
                        setLeagueClaimToast(`🎉 +${claimed.gems} 💎 ve +${claimed.xp} XP hesabına eklendi!`);
                        window.setTimeout(() => setLeagueClaimToast(null), 3500);
                      }
                    }}
                    className="px-4 py-2.5 rounded-2xl bg-slate-950 text-amber-300 font-black text-xs shadow-md active:scale-95 transition whitespace-nowrap"
                  >
                    Ödülü Al 🎁
                  </button>
                </div>
              )}

              {leagueClaimToast && (
                <div className="bg-emerald-600 text-white text-xs font-black px-4 py-2.5 rounded-2xl text-center shadow-md">
                  {leagueClaimToast}
                </div>
              )}

              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center gap-2 min-w-0">
                  <TrendingUp className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span className="leading-snug">
                    Sadece gerçek kayıtlı oyuncular ({leagueStandings.length} aktif) • Aktif Soru Zorluğu: <strong>{difficultyMeta.badgeTr}</strong>
                  </span>
                </div>
              </div>

              {leagueStandings.length > 0 ? (
                <div className="bg-white dark:bg-[#1a2c35] rounded-3xl border-2 border-gray-200 dark:border-[#2b3d45] overflow-hidden divide-y divide-gray-100 dark:divide-[#2b3d45] shadow-xs">
                  {leagueStandings.map((u, idx) => {
                    const rank = idx + 1;
                    const isPromo = rank <= 3;
                    const isDemote = leagueStandings.length >= 5 && rank > leagueStandings.length - 2;
                    return (
                      <div
                        key={u.id}
                        className={`flex items-center justify-between px-4 py-3 ${
                          u.isCurrentUser ? 'bg-amber-50/90 dark:bg-amber-950/30' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 text-center font-black text-sm">
                            {rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank}
                          </span>
                          <div className="flex-shrink-0">
                            <KnowzaAvatar
                              size="xs"
                              costume={u.isCurrentUser ? stats.selectedCostume : u.costume || 'classic'}
                              frameId={u.isCurrentUser ? (stats.equippedAvatarFrame ?? 'none') : (u.frameId ?? 'none')}
                              customBear={u.isCurrentUser ? stats.customBear : undefined}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {u.name}
                              </span>
                              {u.isCurrentUser && (
                                <span className="text-[9px] font-black bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded">
                                  SEN
                                </span>
                              )}
                            </div>
                            <span
                              className={`text-[10px] font-bold ${
                                isPromo ? 'text-emerald-600' : isDemote ? 'text-rose-500' : 'text-slate-400'
                              }`}
                            >
                              {isPromo ? '⬆️ Terfi Bölgesi' : isDemote ? '⬇️ Düşme Hattı' : 'Güvenli Bölge'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <span className="text-xs font-black text-amber-600 dark:text-amber-400 whitespace-nowrap">
                            {u.xp} XP
                          </span>
                          {!u.isCurrentUser && (
                            <button
                              onClick={() => {
                                setLobbyView('arena');
                                handleCreateRoom();
                              }}
                              className="px-2 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[10px] font-black duo-press"
                              title="Gerçek 1v1 Oda Kur & Kod Gönder"
                            >
                              ⚔️
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-6 text-center border-2 border-gray-200 dark:border-[#2b3d45]">
                  <p className="text-xs font-bold text-slate-500 dark:text-slate-300">
                    Canlı lig tablosunda henüz diğer oyuncular yüklenmedi. Ders çözüp XP kazandıkça gerçek oyuncular burada görünür.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-red-600 via-orange-600 to-amber-600 rounded-3xl p-5 text-white shadow-xl text-center relative overflow-hidden">
                <div className="inline-flex items-center gap-1.5 bg-black/20 px-3.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider mb-2">
                  <Swords className="w-3.5 h-3.5 text-amber-300" />
                  %100 Gerçek Oyunculu Canlı Arena
                </div>
                <div className="text-5xl mb-2 animate-bounceSubtle">⚔️</div>
                <h2 className="text-2xl font-black">1v1 Bilgi Düellosu</h2>
                <p className="text-white/90 text-xs font-semibold max-w-xs mx-auto mt-1">
                  Bot yok — sadece gerçek oyuncularla yarış! Lig ve ELO puanın arttıkça soru zorluğu otomatik yükselir.
                </p>
                {winStreak >= 2 && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 bg-amber-300 text-slate-950 px-3 py-1 rounded-full text-[11px] font-black shadow-sm">
                    <Flame className="w-3.5 h-3.5 fill-orange-600 text-orange-600" />
                    <span>{winStreak} Maçlık Galibiyet Serisi (+10 Bonus ELO!)</span>
                  </div>
                )}
              </div>

              {/* Rating Profile Card + League Difficulty Indicator */}
              <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 sm:p-5 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm flex flex-col gap-3.5 transition-colors duration-300">
                <div className="flex items-center gap-3.5">
                  <div className="flex-shrink-0">
                    <KnowzaAvatar size="lg" costume={stats.selectedCostume} frameId={stats.equippedAvatarFrame ?? 'none'} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${currentTier.color}`}>
                        {currentTier.title}
                      </span>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" /> Gerçek Hesap
                      </span>
                    </div>
                    <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate mt-1">
                      {displayIdentity.primary}
                    </p>
                    <h3 className="text-xl font-black text-gray-800 dark:text-gray-100 mt-0.5">{stats.eloRating} ELO</h3>
                    <div className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-0.5">
                      Galibiyet: <span className="text-green-600 font-black">{stats.duelWins}</span> | Mağlubiyet: <span className="text-red-500 font-black">{stats.duelLosses}</span>
                    </div>
                  </div>
                </div>

                {/* Active League Difficulty Card */}
                <div className="rounded-2xl p-3 bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-left space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-indigo-800 dark:text-indigo-200">
                      🎯 {difficultyMeta.badgeTr}
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-indigo-600 text-white">
                      {difficultyMeta.levelLabelTr}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 leading-snug">
                    {difficultyMeta.descriptionTr}
                  </p>
                </div>

                {roomError && (
                  <div className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                    {roomError}
                  </div>
                )}

                {/* Duel Question Count Selector */}
                <div className="flex items-center justify-between gap-2 bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl px-3 py-2">
                  <span className="text-[11px] font-black text-amber-900 dark:text-amber-200">
                    📝 Maç Soru Sayısı:
                  </span>
                  <div className="flex items-center gap-1.5">
                    {([5, 10, 15] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setDuelQuestionCount(cnt);
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[11px] font-black transition ${
                          duelQuestionCount === cnt
                            ? 'bg-orange-600 text-white shadow-xs'
                            : 'bg-white dark:bg-[#202f36] text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        {cnt} Soru
                      </button>
                    ))}
                  </div>
                </div>

                {/* Real Online Matchmaking Button */}
                <button
                  onClick={handleFindRealOpponent}
                  disabled={roomBusy}
                  className="w-full bg-gradient-to-r from-[#ff9600] to-[#ff6b00] hover:brightness-105 disabled:opacity-60 text-white font-black text-sm py-3.5 rounded-2xl border-b-4 border-[#c95500] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 shadow-md"
                >
                  <Search className="w-4 h-4" />
                  <span>{roomBusy ? 'ARENAYA BAĞLANILIYOR...' : 'CANLI RAKİP BUL (GERÇEK OYUNCU)'}</span>
                </button>
              </div>

              {/* Friend Room (Oda Kur & Odaya Katıl) */}
              <div className="grid grid-cols-1 gap-3.5">
                <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl p-5 text-white shadow-md space-y-3 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-blue-200">
                      <Users className="w-3.5 h-3.5" />
                      Özel Arkadaş Odası
                    </div>
                    <h3 className="text-lg font-black mt-1">Arkadaşına Meydan Oku</h3>
                    <p className="text-xs text-blue-100 mt-1 leading-relaxed">
                      Özel oda kodu oluştur ve arkadaşına gönder. İkiniz de gerçek hesabınızla aynı sorularda canlı yarışın!
                    </p>
                  </div>

                  <button
                    onClick={handleCreateRoom}
                    disabled={roomBusy}
                    className="w-full bg-white hover:bg-gray-100 disabled:opacity-60 text-blue-700 font-black py-2.5 rounded-2xl border-b-4 border-blue-200 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 text-xs uppercase shadow-sm"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{roomBusy ? 'ODA OLUŞTURULUYOR...' : 'ODA KUR & KOD AL'}</span>
                  </button>
                </div>

                <div className="bg-white dark:bg-[#1a2c35] border-2 border-gray-200 dark:border-[#2b3d45] rounded-3xl p-5 shadow-sm space-y-3 flex flex-col justify-between transition-colors duration-300">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-gray-400">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                      Mevcut Odaya Bağlan
                    </div>
                    <h3 className="text-lg font-black text-gray-800 dark:text-gray-100 mt-1">Oda Koduyla Katıl</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                      Arkadaşının paylaştığı oda kodunu girerek gerçek zamanlı odasına katıl.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 w-full">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => {
                        setJoinCodeInput(e.target.value.toUpperCase());
                        if (roomError) setRoomError('');
                      }}
                      placeholder="Örn: KZ-4821"
                      maxLength={10}
                      className="min-w-0 flex-1 bg-gray-100 dark:bg-gray-800 border-2 border-gray-200 dark:border-[#2b3d45] rounded-2xl px-3 py-2 text-xs sm:text-sm font-black text-gray-800 dark:text-gray-100 uppercase tracking-widest text-center focus:outline-none focus:border-amber-500"
                    />
                    <button
                      onClick={handleJoinWithCode}
                      disabled={!joinCodeInput.trim() || roomBusy}
                      className="flex-shrink-0 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white font-black px-4 py-2.5 rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all text-xs flex items-center gap-1 shadow-sm"
                    >
                      <Play className="w-3.5 h-3.5 fill-white" />
                      <span>GİR</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Account-Bound Duel Match History */}
              <div className="bg-white dark:bg-[#1a2c35] border-2 border-gray-200 dark:border-[#2b3d45] rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-amber-500" />
                    <h4 className="text-sm font-black text-gray-800 dark:text-gray-100">Hesap Düello Geçmişin</h4>
                  </div>
                  <span className="text-[10px] font-black text-slate-400">
                    {(stats.duelHistory || []).length} Maç Kayıtlı
                  </span>
                </div>

                {stats.duelHistory && stats.duelHistory.length > 0 ? (
                  <div className="space-y-2">
                    {stats.duelHistory.slice(0, 5).map((match) => (
                      <div
                        key={match.id}
                        className="flex items-center justify-between gap-2 rounded-2xl px-3 py-2.5 bg-slate-50 dark:bg-[#202f36] border border-slate-200/80 dark:border-[#2b3d45]"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
                            {match.won ? '🏆 Galibiyet' : '💥 Mağlubiyet'} • {match.opponentName}
                          </p>
                          <p className="text-[10px] font-bold text-slate-400">
                            Skor: {match.userScore} - {match.opponentScore} • Canlı Oyuncu
                          </p>
                        </div>
                        <span
                          className={`text-xs font-black px-2 py-1 rounded-xl flex-shrink-0 ${
                            match.eloDelta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {match.eloDelta >= 0 ? `+${match.eloDelta}` : match.eloDelta} ELO
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs font-bold text-slate-400 text-center py-2">
                    Henüz kayıtlı düello maçın yok. İlk canlı maçını oynadığında sonuçlar ve ELO puanın hesabına kaydedilecek.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* 1.5 Searching Real Online Opponent Phase */}
      {phase === 'searching' && (
        <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-7 border-2 border-amber-300 dark:border-[#2b3d45] shadow-xl text-center max-w-md mx-auto space-y-5 animate-pop">
          <div className="flex items-center justify-center">
            <KnowzaAvatar
              size="lg"
              animate="dance"
              costume={stats.selectedCostume}
              frameId={stats.equippedAvatarFrame ?? 'none'}
              customBear={stats.customBear}
              reaction="thinking"
            />
          </div>

          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[11px] font-black">
              <Search className="w-3.5 h-3.5 animate-spin" />
              Gerçek Oyuncu Aranıyor... ({searchSeconds}s)
            </span>
            <h3 className="text-xl font-black text-gray-800 dark:text-gray-100">
              {difficultyMeta.badgeTr}
            </h3>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">
              Canlı kuyruktaki gerçek rakipler taranıyor. Aynı anda giren başka bir oyuncu veya davet ettiğin arkadaşın bağlanınca maç otomatik başlar.
            </p>
          </div>

          {roomCode && (
            <div className="bg-gray-100 dark:bg-gray-800 rounded-2xl p-3 border border-dashed border-amber-400 space-y-1.5">
              <p className="text-[10px] font-black text-gray-500 uppercase">Hemen Oynamak İçin Arkadaşını Çağır</p>
              <div className="flex items-center justify-center gap-2">
                <span className="text-lg font-black font-mono text-amber-600">{roomCode}</span>
                <button
                  onClick={handleCopyRoomLink}
                  className="bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-black px-2.5 py-1 rounded-xl flex items-center gap-1"
                >
                  <Copy className="w-3 h-3" />
                  <span>{roomCopied ? 'Kopyalandı' : 'Kodu Kopyala'}</span>
                </button>
              </div>
            </div>
          )}

          <button
            onClick={handleCancelSearchOrRoom}
            className="w-full bg-rose-50 hover:bg-rose-100 text-rose-700 font-black py-3 rounded-2xl border border-rose-200 text-xs flex items-center justify-center gap-1.5 transition"
          >
            <X className="w-4 h-4" />
            <span>Aramayı İptal Et</span>
          </button>
        </div>
      )}

      {/* 2. Room Lobby Phase */}
      {phase === 'room_lobby' && (
        <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-8 border-2 border-gray-200 dark:border-[#2b3d45] shadow-xl text-center max-w-md mx-auto space-y-6 animate-pop transition-colors duration-300">
          <div className="text-4xl animate-bounceSubtle">👥</div>
          <div>
            <span className="text-xs font-black uppercase text-blue-500 bg-blue-50 dark:bg-blue-950/40 px-3 py-1 rounded-full">
              Canlı Arkadaş Odası • {difficultyMeta.badgeTr}
            </span>
            <h3 className="text-2xl font-black text-gray-800 dark:text-gray-100 mt-2">Oda Hazır!</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Bu kodu arkadaşına gönder. Gerçek hesabıyla odaya girdiğinde maç başlar.
            </p>
          </div>

          <div className="bg-gray-100 dark:bg-gray-800 border-4 border-dashed border-blue-400 rounded-3xl p-4 flex items-center justify-center gap-3">
            <span className="text-3xl sm:text-4xl font-black font-mono tracking-widest text-blue-600 dark:text-blue-400">
              {roomCode}
            </span>
            <button
              onClick={handleCopyRoomLink}
              className="bg-blue-500 hover:bg-blue-600 text-white p-2.5 rounded-xl shadow active:scale-95 transition-all"
              title="Kodu Kopyala"
            >
              <Copy className="w-4 h-4" />
            </button>
          </div>

          {roomCopied && (
            <div className="text-xs font-black text-green-600 dark:text-green-400 animate-pop">
              Davet mesajı ve link panoya kopyalandı! ✅
            </div>
          )}

          <div className="p-3 rounded-2xl border-2 text-xs font-bold transition-all flex items-center justify-center gap-2">
            {roomFriendJoined ? (
              <span className="text-green-600 dark:text-green-400 flex items-center gap-1.5 font-black">
                <CheckCircle2 className="w-4 h-4" />
                {opponent.name} Odaya Katıldı!
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5 animate-pulse">
                <Timer className="w-4 h-4" />
                Gerçek rakip bekleniyor... (Kod: {roomCode})
              </span>
            )}
          </div>

          <div className="space-y-2">
            {roomFriendJoined ? (
              <button
                onClick={handleStartRoomBattle}
                className="w-full bg-[#58cc02] hover:bg-[#46a302] text-white font-black py-4 rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 shadow-lg text-sm animate-wiggle"
              >
                <Swords className="w-5 h-5" />
                <span>ARKADAŞINLA DÜELLOYU BAŞLAT!</span>
              </button>
            ) : (
              <button
                onClick={handleCopyRoomLink}
                className="w-full bg-green-500 hover:bg-green-600 text-white font-black py-3.5 rounded-2xl border-b-4 border-green-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 text-xs uppercase"
              >
                <Share2 className="w-4 h-4" />
                <span>WHATSAPP / MESAJLA DAVET ET</span>
              </button>
            )}

            <button
              onClick={handleCancelSearchOrRoom}
              className="text-xs font-bold text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 pt-2 block mx-auto"
            >
              İptal Et ve Geri Dön
            </button>
          </div>
        </div>
      )}

      {/* 3. Matchmaking Phase: 3D Bear VS Face-Off */}
      {phase === 'matchmaking' && (
        <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-7 border-2 border-amber-300 dark:border-[#2b3d45] shadow-md text-center max-w-md mx-auto space-y-5 animate-pop transition-colors duration-300">
          <div className="flex items-center justify-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <KnowzaAvatar
                size="lg"
                animate="dance"
                costume={stats.selectedCostume}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                customBear={stats.customBear}
                reaction="confident"
              />
              <span className="text-[11px] font-black text-blue-600">{displayIdentity.handle}</span>
            </div>

            <div className="px-3 py-1.5 rounded-full bg-gradient-to-r from-red-600 to-orange-500 text-white font-black text-sm shadow-md animate-pulse">
              VS ⚔️
            </div>

            <div className="flex flex-col items-center gap-1">
              <KnowzaAvatar
                size="lg"
                animate="wiggle"
                costume={opponent.costume}
                reaction="angry"
              />
              <span className="text-[11px] font-black text-rose-600 truncate max-w-[110px]">
                {opponent.name}
              </span>
            </div>
          </div>

          <div>
            <span className="inline-block text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 mb-1.5">
              Seviye {activeTierUsed} • Gerçek Oyuncu Eşleşmesi
            </span>
            <h3 className="text-xl font-black text-gray-800 dark:text-gray-100">Rakip Bulundu! Arenaya Çıkılıyor!</h3>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-1">
              ELO ({stats.eloRating} vs {opponent.elo}) • 5 Soruluk Canlı Düello Başlıyor...
            </p>
          </div>
        </div>
      )}

      {/* 4. Battle Arena Phase */}
      {phase === 'battle' && (
        <div className="space-y-5 animate-pop">
          {/* Split Screen 3D Bear Score Bar */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-3 sm:p-4 rounded-3xl border-2 border-amber-400/40 shadow-lg relative">
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 relative">
              <div className="flex-shrink-0">
                <KnowzaAvatar
                  size="sm"
                  animate={playerBearMood === 'fire_streak' || playerBearMood === 'celebrating' ? 'dance' : false}
                  costume={stats.selectedCostume}
                  frameId={stats.equippedAvatarFrame ?? 'none'}
                  customBear={stats.customBear}
                  reaction={playerBearMood}
                />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-black text-sky-300 truncate">
                  {displayIdentity.handle} ({stats.eloRating})
                </div>
                <div className="text-lg sm:text-2xl font-black text-amber-300">{userScore} Puan</div>
              </div>
              {playerTaunt && (
                <div className="absolute -bottom-7 left-1 z-20 bg-amber-400 text-slate-950 text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-bounce">
                  {playerTaunt}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 sm:gap-3 text-right min-w-0 relative">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-black text-rose-300 truncate">
                  {opponent.name} ({opponent.elo})
                </div>
                <div className="text-lg sm:text-2xl font-black text-white">{opponentScore} Puan</div>
              </div>
              <div className="flex-shrink-0">
                <KnowzaAvatar
                  size="sm"
                  animate={opponentBearMood === 'celebrating' ? 'bounce' : opponentBearMood === 'angry' ? 'wiggle' : false}
                  costume={opponent.costume}
                  reaction={opponentBearMood}
                />
              </div>
            </div>
          </div>

          {/* Live Duel Taunt Bar */}
          <div className="flex items-center justify-between gap-1.5 bg-white dark:bg-[#1a2c35] px-2.5 py-1.5 rounded-2xl border border-amber-200/80 dark:border-[#2b3d45]">
            <span className="text-[10px] font-black text-slate-500 pl-1">Tepki Gönder:</span>
            <div className="flex items-center gap-1">
              {['🔥 Yandın!', '😎 Kolay!', '🤔 Zor Soru!', '⚡ Hızlan!'].map((emote) => (
                <button
                  key={emote}
                  type="button"
                  onClick={() => sendDuelTaunt(emote)}
                  className="px-2 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-slate-800 text-[10px] font-black text-slate-800 dark:text-slate-100 active:scale-95 transition"
                >
                  {emote}
                </button>
              ))}
            </div>
          </div>

          {/* Question Card with Timer & Difficulty Pill */}
          <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 sm:p-6 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm space-y-3.5 sm:space-y-5 transition-colors duration-300">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-gray-100 dark:border-[#2b3d45]">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-black uppercase text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 rounded-lg">
                  Raunt {currentRound + 1} / {activeQuestions.length} • {q.category}
                </span>
                <span className="text-[10px] font-black uppercase text-indigo-700 bg-indigo-50 px-2 py-1 rounded-lg">
                  Zorluk {q.difficulty}/4
                </span>
              </div>

              <div
                className={`flex items-center gap-1.5 font-mono font-black text-sm px-3 py-1 rounded-xl border ${
                  roundTimeLeft <= 3
                    ? 'bg-red-50 text-red-600 border-red-200 animate-bounce'
                    : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700'
                }`}
              >
                <Timer className="w-4 h-4" />
                <span>{roundTimeLeft}s</span>
              </div>
            </div>

            <div className="max-h-[25dvh] sm:max-h-none overflow-y-auto overscroll-contain">
              <h3 className={`${q.prompt.length > 90 ? 'text-[15px] sm:text-xl' : 'text-lg sm:text-2xl'} font-black text-gray-800 dark:text-gray-100 leading-snug`}>
                {q.prompt}
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3 pt-1">
              {q.options.map((opt) => {
                const isSelected = selectedOption === opt;
                const isCorrect = opt === q.correctAnswer;
                const showFeedback = roundStatus === 'revealed';

                return (
                  <button
                    key={opt}
                    disabled={roundStatus !== 'answering'}
                    onClick={() => handleSelectOption(opt)}
                    className={`p-3 sm:p-4 rounded-2xl font-extrabold text-[13px] sm:text-sm border-2 text-left transition-all ${
                      showFeedback
                        ? isCorrect
                          ? 'border-green-500 bg-green-50 dark:bg-green-950/50 text-green-800 dark:text-green-300'
                          : isSelected
                          ? 'border-red-500 bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300'
                          : 'border-gray-200 dark:border-[#2b3d45] opacity-50'
                        : isSelected
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
                        : 'border-gray-200 dark:border-[#2b3d45] hover:border-gray-300 dark:hover:border-gray-600 hover:bg-gray-50 dark:hover:bg-[#20343f] text-gray-700 dark:text-gray-200 bg-white dark:bg-[#202f36]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 5. Results Screen with 3D Bear Podium */}
      {phase === 'result' && (
        <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-6 sm:p-8 border-2 border-amber-200 dark:border-[#2b3d45] shadow-xl text-center max-w-md mx-auto space-y-5 animate-pop transition-colors duration-300">
          <div className="flex items-center justify-center gap-4">
            <div className="flex flex-col items-center gap-1">
              <KnowzaAvatar
                size="lg"
                animate={userScore >= opponentScore ? 'dance' : false}
                costume={stats.selectedCostume}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                customBear={stats.customBear}
                reaction={userScore >= opponentScore ? 'fire_streak' : 'shocked'}
              />
              <span className="text-[10px] font-black text-blue-600">
                {userScore >= opponentScore ? '👑 Kazanan' : '😵 Yenilen'}
              </span>
            </div>

            <div className="text-4xl animate-bounceSubtle">
              {userScore >= opponentScore ? '🏆' : '⚔️'}
            </div>

            <div className="flex flex-col items-center gap-1">
              <KnowzaAvatar
                size="lg"
                animate={userScore < opponentScore ? 'dance' : false}
                costume={opponent.costume}
                reaction={userScore < opponentScore ? 'celebrating' : 'pleading'}
              />
              <span className="text-[10px] font-black text-rose-600 truncate max-w-[100px]">
                {userScore < opponentScore ? `👑 ${opponent.name}` : opponent.name}
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-3xl font-black text-gray-800 dark:text-gray-100">
              {userScore >= opponentScore ? 'ZAFER! Kazandın!' : 'MAĞLUBİYET!'}
            </h3>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-1">
              Sen: <span className="font-black text-gray-800 dark:text-gray-100">{userScore} Puan</span> vs {opponent.name}:{' '}
              <span className="font-black text-gray-800 dark:text-gray-100">{opponentScore} Puan</span>
            </p>
            {!opponentFinished && (
              <p className="text-[11px] font-bold text-amber-600 mt-1 animate-pulse">
                ⏳ Rakip son soruyu tamamladıkça puanı canlı güncellenir...
              </p>
            )}
          </div>

          <div
            className={`p-4 rounded-2xl border-2 text-center ${
              eloDelta > 0
                ? 'bg-green-50 dark:bg-green-950/40 border-green-300 dark:border-green-800 text-green-800 dark:text-green-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
            }`}
          >
            <span className="text-xs font-black uppercase block">ELO PUANI DEĞİŞİMİ</span>
            <div className="text-3xl font-black mt-1">
              {eloDelta > 0 ? `+${eloDelta}` : eloDelta} ELO
            </div>
            <div className="text-xs font-bold mt-1">
              Yeni Reytingin: <span className="font-black">{stats.eloRating}</span>
            </div>
          </div>

          <div className="text-left bg-amber-50/70 dark:bg-[#202f36] rounded-2xl p-3.5 border border-amber-200/80 dark:border-[#2b3d45] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black text-amber-900 dark:text-amber-300">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Maç Sorularının Doğru Cevap Özeti</span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {activeQuestions.map((dq, i) => (
                <div key={dq.id} className="text-[11px] bg-white dark:bg-[#1a2c35] p-2 rounded-xl border border-amber-100 dark:border-slate-700">
                  <p className="font-bold text-slate-800 dark:text-slate-100">{i + 1}. {dq.prompt}</p>
                  <p className="font-black text-emerald-700 dark:text-emerald-400 mt-0.5">✓ Doğru: {dq.correctAnswer}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              onClick={handleFindRealOpponent}
              className="w-full bg-[#FFB800] hover:bg-amber-400 text-slate-950 font-black py-3.5 rounded-2xl border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-1 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>YENİ RAKİP BUL</span>
            </button>
            <button
              onClick={() => setPhase('lobby')}
              className="w-full bg-[#58cc02] hover:bg-[#46a302] text-white font-black py-3.5 rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all text-xs uppercase tracking-wider"
            >
              ARENAYA DÖN
            </button>
          </div>
        </div>
      )}

      <AdInterstitialModal
        open={showPostDuelAd}
        mode="interstitial"
        onClose={() => setShowPostDuelAd(false)}
      />
    </div>
  );
};
