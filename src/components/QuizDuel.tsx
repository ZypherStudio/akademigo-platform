import React, { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { Swords, Trophy, Timer, CheckCircle2, Users, Share2, Copy, KeyRound, Play, Bot, ShieldCheck, History, Flame, RotateCcw, TrendingUp, BookOpen } from 'lucide-react';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import { KnowzaAvatar } from './KnowzaAvatar';
import { BearReaction } from './KnowzaBearModel';
import { KnowzaCostume } from '../types';
import { getDisplayIdentity } from '../utils/accountStorage';
import {
  createLiveDuelRoom,
  fetchLiveDuelRoom,
  joinLiveDuelRoom,
  LiveDuelRoom,
  submitLiveDuelScore,
} from '../utils/apiClient';
import {
  isFirebaseConfigured,
  subscribeFirestoreDuelRoom,
} from '../utils/firebaseClient';
import { getDivisionInfo, getLeagueWeekCountdown } from '../utils/weeklyLeague';

interface DuelQuestion {
  id: number;
  prompt: string;
  options: string[];
  correctAnswer: string;
  category: string;
}

const DUEL_QUESTIONS: DuelQuestion[] = [
  {
    id: 1,
    prompt: '2³ + 3² işleminin sonucu kaçtır?',
    options: ['15', '17', '18', '19'],
    correctAnswer: '17',
    category: 'Matematik'
  },
  {
    id: 2,
    prompt: 'Türkiye\'nin ilk astronotu Alper Gezeravcı hangi uzay misyonu ile uçmuştur?',
    options: ['Ax-3', 'Apollo 11', 'Artemis 2', 'Crew Dragon 1'],
    correctAnswer: 'Ax-3',
    category: 'Güncel Bilgi'
  },
  {
    id: 3,
    prompt: 'Python\'da listeye sonradan eleman eklemek için hangi metod kullanılır?',
    options: ['.append()', '.push()', '.add()', '.insertEnd()'],
    correctAnswer: '.append()',
    category: 'Kodlama'
  },
  {
    id: 4,
    prompt: '"Nice to meet you" diyen birine en kibar karşılık nedir?',
    options: ['Nice to meet you too', 'Yes, I do', 'Goodbye now', 'I am student'],
    correctAnswer: 'Nice to meet you too',
    category: 'İngilizce'
  },
  {
    id: 5,
    prompt: 'Kurtuluş Savaşı\'nda Doğu Cephesi hangi antlaşma ile kapanmıştır?',
    options: ['Gümrü Antlaşması', 'Lozan Barış', 'Mudanya Mütarekesi', 'Ankara Antlaşması'],
    correctAnswer: 'Gümrü Antlaşması',
    category: 'Tarih'
  },
  {
    id: 6,
    prompt: 'En küçük ve tek çift asal sayı kaçtır?',
    options: ['1', '2', '3', '0'],
    correctAnswer: '2',
    category: 'Matematik'
  },
  {
    id: 7,
    prompt: 'Hücrenin enerji santrali olarak bilinen organel hangisidir?',
    options: ['Mitokondri', 'Ribozom', 'Golgi', 'Koful'],
    correctAnswer: 'Mitokondri',
    category: 'Biyoloji'
  },
  {
    id: 8,
    prompt: '2024 Paris Olimpiyatları\'nda dünya çapında viral olan efsanevi Türk atıcı kimdir?',
    options: ['Yusuf Dikeç', 'Mete Gazoz', 'Servet Tazegül', 'Rıza Kayaalp'],
    correctAnswer: 'Yusuf Dikeç',
    category: 'Güncel Bilgi'
  },
  {
    id: 9,
    prompt: 'Python\'da bir sözlüğün anahtarlarını listeleyen metod hangisidir?',
    options: ['.keys()', '.values()', '.items()', '.get()'],
    correctAnswer: '.keys()',
    category: 'Kodlama'
  },
  {
    id: 10,
    prompt: 'Türkiye Cumhuriyeti\'nin ilk Başbakanı kimdir?',
    options: ['İsmet İnönü', 'Fevzi Çakmak', 'Kazım Karabekir', 'Celal Bayar'],
    correctAnswer: 'İsmet İnönü',
    category: 'Tarih'
  },
  {
    id: 11,
    prompt: 'Bir dik üçgende dik kenarlar 6 ve 8 cm ise hipotenüs kaç cm\'dir?',
    options: ['10', '12', '14', '16'],
    correctAnswer: '10',
    category: 'Geometri'
  },
  {
    id: 12,
    prompt: '"Break a leg!" İngilizce deyimi ne anlama gelir?',
    options: ['Şansın bol olsun!', 'Bacağını kır!', 'Hemen dur!', 'Sakin ol!'],
    correctAnswer: 'Şansın bol olsun!',
    category: 'İngilizce'
  },
  {
    id: 13,
    prompt: 'UNESCO Dünya Mirası listesine 2023 yılında giren Gordion Antik Kenti hangi ilimizdedir?',
    options: ['Ankara', 'Konya', 'Eskişehir', 'Nevşehir'],
    correctAnswer: 'Ankara',
    category: 'KPSS Genel Kültür'
  },
  {
    id: 14,
    prompt: 'Maddenin 4. hali olarak kabul edilen plazmaya günlük hayattan örnek hangisidir?',
    options: ['Yıldırım & Şimşek', 'Buz küpü', 'Su buharı', 'Kaya parçası'],
    correctAnswer: 'Yıldırım & Şimşek',
    category: 'Fizik'
  },
  {
    id: 15,
    prompt: 'x² - 16 = 0 denkleminin pozitif kökü kaçtır?',
    options: ['4', '2', '8', '16'],
    correctAnswer: '4',
    category: 'Matematik'
  },
  {
    id: 16,
    prompt: 'Türkçe yazım kurallarına göre hangi sözcük daima ayrı yazılır?',
    options: ['Şey', 'Biraz', 'Birkaç', 'Birtakım'],
    correctAnswer: 'Şey',
    category: 'Türkçe'
  },
  {
    id: 17,
    prompt: '1 Megabayt (MB) kaç Kilobayttır (KB)?',
    options: ['1024 KB', '1000 KB', '512 KB', '2048 KB'],
    correctAnswer: '1024 KB',
    category: 'Bilgisayar'
  },
  {
    id: 18,
    prompt: 'Ünlü "Mona Lisa" ve "Son Akşam Yemeği" tablolarının ressamı kimdir?',
    options: ['Leonardo da Vinci', 'Pablo Picasso', 'Vincent van Gogh', 'Michelangelo'],
    correctAnswer: 'Leonardo da Vinci',
    category: 'Sanat & Kültür'
  },
  {
    id: 19,
    prompt: 'Dünyanın en derin noktası olan Mariana Çukuru hangi okyanustadır?',
    options: ['Büyük Okyanus (Pasifik)', 'Atlas Okyanusu', 'Hint Okyanusu', 'Arktik Okyanus'],
    correctAnswer: 'Büyük Okyanus (Pasifik)',
    category: 'Coğrafya'
  },
  {
    id: 20,
    prompt: 'DNA molekülünde Guanin bazının karşısına hangi baz eşleşir?',
    options: ['Sitozin', 'Adenin', 'Timin', 'Urasil'],
    correctAnswer: 'Sitozin',
    category: 'Biyoloji'
  },
  {
    id: 21,
    prompt: 'Lozan Barış Antlaşması hangi yılda imzalanmıştır?',
    options: ['1923', '1920', '1922', '1924'],
    correctAnswer: '1923',
    category: 'Tarih'
  },
  {
    id: 22,
    prompt: 'Periyodik tabloda sembolü "Au" olan değerli element hangisidir?',
    options: ['Altın', 'Gümüş', 'Bakır', 'Demir'],
    correctAnswer: 'Altın',
    category: 'Kimya'
  },
  {
    id: 23,
    prompt: 'x + y = 10 ve x - y = 4 ise x sayısı kaçtır?',
    options: ['7', '6', '8', '5'],
    correctAnswer: '7',
    category: 'Matematik'
  },
  {
    id: 24,
    prompt: 'JavaScript\'te değeri sonradan değiştirilemeyen sabit tanımlamak için ne kullanılır?',
    options: ['const', 'let', 'var', 'static'],
    correctAnswer: 'const',
    category: 'Kodlama'
  },
  {
    id: 25,
    prompt: '"Carry out" İngilizce phrasal verb\'ünün en yakın eş anlamlısı nedir?',
    options: ['Execute / Perform', 'Cancel', 'Delay', 'Forget'],
    correctAnswer: 'Execute / Perform',
    category: 'İngilizce'
  },
  {
    id: 26,
    prompt: 'Dünyanın yüzölçümü bakımından en büyük okyanusu hangisidir?',
    options: ['Büyük Okyanus (Pasifik)', 'Atlas Okyanusu', 'Hint Okyanusu', 'Arktik Okyanusu'],
    correctAnswer: 'Büyük Okyanus (Pasifik)',
    category: 'Genel Kültür'
  },
  {
    id: 27,
    prompt: 'Mona Lisa tablosu hangi ünlü müzede sergilenmektedir?',
    options: ['Louvre Müzesi (Paris)', 'British Museum', 'Prado Müzesi', 'Uffizi Galerisi'],
    correctAnswer: 'Louvre Müzesi (Paris)',
    category: 'Genel Kültür'
  },
  {
    id: 28,
    prompt: 'Güneş sisteminde halkalarıyla en belirgin gezegen hangisidir?',
    options: ['Satürn', 'Mars', 'Venüs', 'Merkür'],
    correctAnswer: 'Satürn',
    category: 'Genel Kültür'
  },
  {
    id: 29,
    prompt: 'Bir satranç tahtasında toplam kaç kare vardır?',
    options: ['64', '48', '81', '100'],
    correctAnswer: '64',
    category: 'Genel Kültür'
  },
  {
    id: 30,
    prompt: 'Işık yılı neyi ölçmek için kullanılan bir birimdir?',
    options: ['Mesafe (Uzunluk)', 'Zaman', 'Hız', 'Parlaklık'],
    correctAnswer: 'Mesafe (Uzunluk)',
    category: 'Genel Kültür'
  }
];

function pickRandomDuelQuestions(count = 5): DuelQuestion[] {
  const copy = [...DUEL_QUESTIONS];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

interface DuelOpponent {
  name: string;
  avatar: string;
  elo: number;
  isBot: boolean;
  costume: KnowzaCostume;
}

const getTrainingOpponents = (userElo: number): DuelOpponent[] => [
  { name: 'Knowza Bot • Hızlı Çırak', avatar: '🤖', elo: Math.max(800, userElo - 35), isBot: true, costume: 'cyber' },
  { name: 'Knowza Bot • Odaklı Uzman', avatar: '🧠', elo: userElo + 15, isBot: true, costume: 'graduate' },
  { name: 'Knowza Bot • Stratejist', avatar: '⚡', elo: userElo + 45, isBot: true, costume: 'shadow_raven' },
  { name: 'Knowza Bot • Akademi Ustası', avatar: '🎓', elo: Math.max(900, userElo - 10), isBot: true, costume: 'king' },
];

export const QuizDuel: React.FC = () => {
  const { stats, leaderboard, updateElo, addXpAndGems } = useGame();
  const displayIdentity = getDisplayIdentity(stats);
  const trainingPool = getTrainingOpponents(stats.eloRating);

  const [lobbyView, setLobbyView] = useState<'arena' | 'league'>('arena');
  const [phase, setPhase] = useState<'lobby' | 'matchmaking' | 'room_lobby' | 'battle' | 'result'>('lobby');
  const [playerTaunt, setPlayerTaunt] = useState<string | null>(null);
  const [opponentTaunt, setOpponentTaunt] = useState<string | null>(null);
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
    if (duelMode === 'bot') {
      const replies = ['😤 Göreceğiz!', '⚡ Hızımı izle!', '🤔 İyi hamle!', '🔥 Pes etmem!'];
      setTimeout(() => {
        setOpponentTaunt(replies[Math.floor(Math.random() * replies.length)]);
        setOpponentBearMood('angry');
        setTimeout(() => setOpponentTaunt(null), 2000);
      }, 650);
    }
  };
  const [opponent, setOpponent] = useState<DuelOpponent>(trainingPool[0]);
  const [duelMode, setDuelMode] = useState<'bot' | 'live_room'>('bot');
  const [activeQuestions, setActiveQuestions] = useState<DuelQuestion[]>(() => pickRandomDuelQuestions(5));
  const [currentRound, setCurrentRound] = useState(0);
  const [userScore, setUserScore] = useState(0);
  const [opponentScore, setOpponentScore] = useState(0);
  const [roundTimeLeft, setRoundTimeLeft] = useState(10);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [roundStatus, setRoundStatus] = useState<'answering' | 'revealed'>('answering');
  const [eloDelta, setEloDelta] = useState(0);

  // Live Multiplayer Room State
  const [roomCode, setRoomCode] = useState('');
  const [roomRole, setRoomRole] = useState<'host' | 'guest'>('host');
  const [liveRoom, setLiveRoom] = useState<LiveDuelRoom | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [roomError, setRoomError] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomCopied, setRoomCopied] = useState(false);
  const [roomFriendJoined, setRoomFriendJoined] = useState(false);
  const [leagueClaimToast, setLeagueClaimToast] = useState<string | null>(null);
  const { claimWeeklyLeagueReward } = useGame();
  const divisionInfo = getDivisionInfo(stats.leagueDivisionIndex);
  const weekCountdown = getLeagueWeekCountdown();

  // ELO Tier Name
  const getEloTier = (elo: number) => {
    if (elo >= 2000) return { title: 'Büyükusta 👑', color: 'text-amber-400 bg-amber-500/20 border-amber-400' };
    if (elo >= 1600) return { title: 'Elmas ⭐', color: 'text-cyan-400 bg-cyan-500/20 border-cyan-400' };
    if (elo >= 1400) return { title: 'Altın 🏆', color: 'text-yellow-500 bg-yellow-500/20 border-yellow-500' };
    if (elo >= 1200) return { title: 'Gümüş 🥈', color: 'text-slate-300 bg-slate-500/20 border-slate-300' };
    return { title: 'Bronz 🥉', color: 'text-orange-400 bg-orange-500/20 border-orange-400' };
  };

  const currentTier = getEloTier(stats.eloRating);
  const q = activeQuestions[currentRound] || DUEL_QUESTIONS[0];

  const leagueStandings = (() => {
    const base = [...leaderboard];
    if (base.length < 8) {
      const baseXp = Math.max(120, stats.xp || 0);
      const cohortRivals = [
        { id: 'lg-1', name: 'Zeynep K. (1140 ELO)', avatar: '🐻', xp: baseXp + 180, tier: 'silver' as const, isCurrentUser: false, costume: 'dragon_emperor' as const, frameId: 'royal_crown' as const },
        { id: 'lg-2', name: 'Kerem A. (1095 ELO)', avatar: '🐻', xp: baseXp + 95, tier: 'bronze' as const, isCurrentUser: false, costume: 'cyber' as const, frameId: 'cyber_neon' as const },
        { id: 'lg-3', name: 'Elif S. (1060 ELO)', avatar: '🐻', xp: baseXp + 40, tier: 'bronze' as const, isCurrentUser: false, costume: 'graduate' as const, frameId: 'gold_flame' as const },
        { id: 'lg-4', name: 'Mert T. (1020 ELO)', avatar: '🐻', xp: Math.max(60, baseXp - 25), tier: 'bronze' as const, isCurrentUser: false, costume: 'shadow_raven' as const, frameId: 'dark_moon_crows' as const },
        { id: 'lg-5', name: 'Defne Y. (995 ELO)', avatar: '🐻', xp: Math.max(45, baseXp - 50), tier: 'bronze' as const, isCurrentUser: false, costume: 'party' as const, frameId: 'cherry_blossom' as const },
        { id: 'lg-6', name: 'Can B. (970 ELO)', avatar: '🐻', xp: Math.max(30, baseXp - 75), tier: 'bronze' as const, isCurrentUser: false, costume: 'crimson_samurai' as const, frameId: 'dragon_fire' as const },
        { id: 'lg-7', name: 'Ece D. (940 ELO)', avatar: '🐻', xp: Math.max(15, baseXp - 100), tier: 'bronze' as const, isCurrentUser: false, costume: 'astronaut' as const, frameId: 'eous_astronaut' as const },
      ];
      for (const rival of cohortRivals) {
        if (base.length >= 8) break;
        if (!base.some((u) => u.name === rival.name)) {
          base.push(rival);
        }
      }
    }
    return base.sort((a, b) => b.xp - a.xp);
  })();

  // Round countdown timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    if (phase === 'battle' && roundStatus === 'answering' && roundTimeLeft > 0) {
      timer = setInterval(() => {
        setRoundTimeLeft(t => t - 1);
      }, 1000);
    } else if (phase === 'battle' && roundStatus === 'answering' && roundTimeLeft === 0) {
      handleTimeOut();
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [phase, roundStatus, roundTimeLeft]);

  // Live room sync (Firestore onSnapshot when configured, or REST polling fallback)
  useEffect(() => {
    if (!roomCode || (phase !== 'room_lobby' && phase !== 'battle' && phase !== 'result')) return;
    if (duelMode !== 'live_room') return;

    const applyRoomUpdate = (updated: LiveDuelRoom | null) => {
      if (!updated) return;
      setLiveRoom(updated);
      if (updated.guest) {
        if (!roomFriendJoined) {
          sound.playCorrect();
        }
        setRoomFriendJoined(true);
        const remoteOpponent = roomRole === 'host' ? updated.guest : updated.host;
        setOpponent({
          name: remoteOpponent.name,
          avatar: '🧑',
          elo: remoteOpponent.elo,
          isBot: false,
          costume: 'king',
        });
        setOpponentScore(remoteOpponent.score);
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
  }, [roomCode, phase, duelMode, roomRole, roomFriendJoined]);

  // Start Solo AI Sparring Matchmaking
  const handleStartMatchmaking = () => {
    sound.playClick();
    setDuelMode('bot');
    setRoomCode('');
    setLiveRoom(null);
    setPhase('matchmaking');
    const pool = getTrainingOpponents(stats.eloRating);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setOpponent(chosen);
    const shuffled = [...DUEL_QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 5);
    setActiveQuestions(shuffled);

    setTimeout(() => {
      sound.playVictory();
      setPhase('battle');
      setCurrentRound(0);
      setUserScore(0);
      setOpponentScore(0);
      setPlayerBearMood('confident');
      setOpponentBearMood('angry');
      setRoundTimeLeft(10);
      setSelectedOption(null);
      setRoundStatus('answering');
    }, 1500);
  };

  const handleChallengeRivalBear = (rivalName: string, rivalElo: number, costume: KnowzaCostume = 'graduate') => {
    sound.playClick();
    setDuelMode('bot');
    setRoomCode('');
    setLiveRoom(null);
    setOpponent({
      name: `${rivalName} (Gölge Ayıcık)`,
      avatar: '🐻',
      elo: rivalElo,
      isBot: true,
      costume,
    });
    setPhase('matchmaking');
    const shuffled = [...DUEL_QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 5);
    setActiveQuestions(shuffled);
    setTimeout(() => {
      sound.playVictory();
      setPhase('battle');
      setCurrentRound(0);
      setUserScore(0);
      setOpponentScore(0);
      setPlayerBearMood('confident');
      setOpponentBearMood('angry');
      setRoundTimeLeft(10);
      setSelectedOption(null);
      setRoundStatus('answering');
    }, 1200);
  };

  // Create Real Server-Backed Live Room
  const handleCreateRoom = async () => {
    sound.playClick();
    setRoomError('');
    setRoomBusy(true);
    setRoomRole('host');
    setRoomFriendJoined(false);

    const created = await createLiveDuelRoom({
      playerId: stats.email || stats.googleSub || 'local',
      playerName: displayIdentity.primary,
      playerElo: stats.eloRating,
      frameId: stats.equippedAvatarFrame || 'none',
      questionPoolSize: DUEL_QUESTIONS.length,
    });

    setRoomBusy(false);

    if (created) {
      setDuelMode('live_room');
      setLiveRoom(created);
      setRoomCode(created.code);
      setPhase('room_lobby');
      return;
    }

    // Offline fallback code
    const fallbackCode = 'GO-' + Math.floor(100 + Math.random() * 900);
    setDuelMode('bot');
    setRoomCode(fallbackCode);
    setPhase('room_lobby');
  };

  const handleStartRoomBattle = (overrideQuestions?: DuelQuestion[], customOpponent?: DuelOpponent, mode: 'bot' | 'live_room' = duelMode) => {
    sound.playVictory();
    const qs =
      overrideQuestions ||
      (liveRoom?.questionIndices?.length
        ? liveRoom.questionIndices.map((idx) => DUEL_QUESTIONS[idx] || DUEL_QUESTIONS[0])
        : [...DUEL_QUESTIONS].sort(() => 0.5 - Math.random()).slice(0, 5));

    setActiveQuestions(qs);
    if (customOpponent) {
      setOpponent(customOpponent);
    } else if (liveRoom) {
      const remote = roomRole === 'host' ? liveRoom.guest : liveRoom.host;
      setOpponent({
        name: remote?.name || `Knowza Bot (${roomCode})`,
        avatar: remote ? '🧑' : '🤖',
        elo: remote?.elo ?? stats.eloRating,
        isBot: !remote,
        costume: remote ? 'king' : 'cyber',
      });
    } else {
      setOpponent({
        name: `Knowza Antrenman Botu (${roomCode})`,
        avatar: '🤖',
        elo: stats.eloRating,
        isBot: true,
        costume: 'cyber',
      });
    }
    setDuelMode(mode);
    setPhase('battle');
    setCurrentRound(0);
    setUserScore(0);
    setOpponentScore(0);
    setPlayerBearMood('confident');
    setOpponentBearMood('angry');
    setRoundTimeLeft(10);
    setSelectedOption(null);
    setRoundStatus('answering');
  };

  const handleJoinWithCode = async () => {
    const cleanCode = joinCodeInput.trim().toUpperCase();
    if (!cleanCode) return;
    sound.playClick();
    setRoomError('');
    setRoomBusy(true);

    const res = await joinLiveDuelRoom({
      code: cleanCode,
      playerId: stats.email || stats.googleSub || 'local',
      playerName: displayIdentity.primary,
      playerElo: stats.eloRating,
      frameId: stats.equippedAvatarFrame || 'none',
    });

    setRoomBusy(false);

    if (res.error || !res.room) {
      setRoomError(res.error || 'Oda bulunamadı. Oda kodunu kontrol edip tekrar dene.');
      return;
    }

    const joinedRoom = res.room;
    setRoomRole('guest');
    setRoomCode(joinedRoom.code);
    setLiveRoom(joinedRoom);
    setRoomFriendJoined(true);
    const sharedQs = joinedRoom.questionIndices.map((idx) => DUEL_QUESTIONS[idx] || DUEL_QUESTIONS[0]);
    handleStartRoomBattle(
      sharedQs,
      {
        name: joinedRoom.host.name,
        avatar: '🧑',
        elo: joinedRoom.host.elo,
        isBot: false,
        costume: 'king',
      },
      'live_room'
    );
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

    let nextBotScore = opponentScore;
    if (duelMode === 'live_room' && roomCode) {
      submitLiveDuelScore({
        code: roomCode,
        role: roomRole,
        score: nextUserScore,
        finished: currentRound + 1 >= activeQuestions.length,
      }).then((updated) => {
        if (updated) {
          const remote = roomRole === 'host' ? updated.guest : updated.host;
          if (remote) setOpponentScore(remote.score);
        }
      });
    } else {
      const botCorrect = Math.random() > 0.3;
      const addedBotScore = botCorrect ? 100 + Math.floor(Math.random() * 60) : 0;
      nextBotScore = opponentScore + addedBotScore;
      setOpponentScore(nextBotScore);
    }

    // Advance to next round or finish
    setTimeout(() => {
      if (currentRound + 1 < activeQuestions.length) {
        setCurrentRound(r => r + 1);
        setSelectedOption(null);
        setRoundTimeLeft(10);
        setRoundStatus('answering');
        setPlayerBearMood(nextUserScore >= (duelMode === 'live_room' ? opponentScore : nextBotScore) ? 'confident' : 'thinking');
        setOpponentBearMood('angry');
      } else {
        finishDuel(nextUserScore, duelMode === 'live_room' ? opponentScore : nextBotScore);
      }
    }, 1800);
  };

  const handleTimeOut = () => {
    setRoundStatus('revealed');
    sound.playWrong();
    setPlayerBearMood('melting');
    setOpponentBearMood('confident');
    if (duelMode === 'live_room' && roomCode) {
      submitLiveDuelScore({
        code: roomCode,
        role: roomRole,
        score: userScore,
        finished: currentRound + 1 >= activeQuestions.length,
      });
    }
    setTimeout(() => {
      if (currentRound + 1 < activeQuestions.length) {
        setCurrentRound(r => r + 1);
        setSelectedOption(null);
        setRoundTimeLeft(10);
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
      mode: duelMode === 'live_room' ? 'room' : 'solo',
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
  };

  return (
    <div className="flex-1 w-full max-w-md md:max-w-3xl lg:max-w-4xl mx-auto py-4 px-3 space-y-4 pb-24 select-none">
      
      {/* 1. Lobby Phase: Quick Play, Friend Room, or Weekly League */}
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
                  Bu hafta <span className="font-black text-amber-200">{stats.weeklyLeagueXp || 0} Haftalık XP</span> topladın! İlk 3 üst kümeye çıkar.
                </p>
                {/* Exact Division Rewards Row */}
                <div className="mt-3 grid grid-cols-3 gap-1.5 bg-black/20 rounded-2xl p-2 text-[10px] font-black">
                  <div className="text-amber-200">🥇 +{divisionInfo.top1Gems} 💎</div>
                  <div className="text-slate-100">🥈 +{divisionInfo.top2Gems} 💎</div>
                  <div className="text-orange-200">🥉 +{divisionInfo.top3Gems} 💎</div>
                </div>
              </div>

              {/* Claimable Pending Weekly Reward Card (when ISO week rolls over) */}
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
                    {leaderboard.length > 1
                      ? `Canlı Sıralama (${leaderboard.length} oyuncu) • Hafta bitince ödüller otomatik verilir!`
                      : `Sezon Grubu Aktif • İlk 3'e girip hafta bitiminde +${divisionInfo.top3Gems}–${divisionInfo.top1Gems} 💎 kazan!`}
                  </span>
                </div>
              </div>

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
                          {(() => {
                            const fallbackCostumes: KnowzaCostume[] = ['dragon_emperor', 'cyber', 'graduate', 'shadow_raven', 'party', 'crimson_samurai', 'astronaut'];
                            const bearCostume = u.isCurrentUser ? stats.selectedCostume : (u.costume || fallbackCostumes[idx % fallbackCostumes.length]);
                            const bearFrame = u.isCurrentUser ? (stats.equippedAvatarFrame ?? 'none') : (u.frameId ?? 'none');
                            return (
                              <KnowzaAvatar
                                size="xs"
                                costume={bearCostume}
                                frameId={bearFrame}
                                customBear={u.isCurrentUser ? stats.customBear : undefined}
                              />
                            );
                          })()}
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
                          <span className={`text-[10px] font-bold ${
                            isPromo ? 'text-emerald-600' : isDemote ? 'text-rose-500' : 'text-slate-400'
                          }`}>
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
                              const cleanName = u.name.replace(/\s*\(\d+\s*ELO\)/i, '').trim();
                              const eloMatch = u.name.match(/(\d+)\s*ELO/i);
                              const rivalElo = eloMatch ? Number(eloMatch[1]) : 1020;
                              const fallbackCostumes: KnowzaCostume[] = ['dragon_emperor', 'cyber', 'graduate', 'shadow_raven', 'party', 'crimson_samurai', 'astronaut'];
                              handleChallengeRivalBear(cleanName, rivalElo, u.costume || fallbackCostumes[idx % fallbackCostumes.length]);
                            }}
                            className="px-2 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-[10px] font-black duo-press"
                            title="Bu rakibin 3D Ayıcığıyla düello yap"
                          >
                            ⚔️
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-red-600 via-orange-600 to-amber-600 rounded-3xl p-5 text-white shadow-xl text-center relative overflow-hidden">
            <div className="inline-flex items-center gap-1.5 bg-black/20 px-3.5 py-1 rounded-full text-[11px] font-black uppercase tracking-wider mb-2">
              <Swords className="w-3.5 h-3.5 text-amber-300" />
              Knowza Canlı Bilgi Arenası
            </div>
            <div className="text-5xl mb-2 animate-bounceSubtle">⚔️</div>
            <h2 className="text-2xl font-black">1v1 Bilgi Düellosu</h2>
            <p className="text-white/90 text-xs font-semibold max-w-xs mx-auto mt-1">
              Rakiplerinle veya arkadaşlarınla canlı yarış, soruları ışık hızında cevapla ve zirveye tırman!
            </p>
            {winStreak >= 2 && (
              <div className="mt-2.5 inline-flex items-center gap-1.5 bg-amber-300 text-slate-950 px-3 py-1 rounded-full text-[11px] font-black shadow-sm">
                <Flame className="w-3.5 h-3.5 fill-orange-600 text-orange-600" />
                <span>{winStreak} Maçlık Galibiyet Serisi (+10 Bonus ELO!)</span>
              </div>
            )}
          </div>

          {/* Rating Profile Card */}
          <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 sm:p-5 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm flex flex-col gap-4 transition-colors duration-300">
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
                    <ShieldCheck className="w-3 h-3" /> Kayıtlı Hesap
                  </span>
                </div>
                <p className="text-xs font-black text-slate-800 dark:text-slate-100 truncate mt-1">
                  {displayIdentity.primary}
                </p>
                {stats.email && (
                  <p className="text-[10px] font-bold text-slate-400 truncate">
                    {stats.email}
                  </p>
                )}
                <h3 className="text-xl font-black text-gray-800 dark:text-gray-100 mt-0.5">{stats.eloRating} ELO</h3>
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-0.5">
                  Galibiyet: <span className="text-green-600 font-black">{stats.duelWins}</span> | Mağlubiyet: <span className="text-red-500 font-black">{stats.duelLosses}</span>
                </div>
              </div>
            </div>

            {/* Quick Matchmaking Button */}
            <button
              onClick={handleStartMatchmaking}
              className="w-full bg-[#ff9600] hover:bg-[#e08300] text-white font-black text-sm py-3.5 rounded-2xl border-b-4 border-[#e08300] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 shadow-md"
            >
              <Bot className="w-4 h-4" />
              <span>HIZLI ELO DÜELLOSU (ANTRENMAN BOTU)</span>
            </button>
          </div>

          {/* Viral Feature: Friend Room (Oda Kur & Odaya Katıl) - Vertical Stack on Mobile! */}
          <div className="grid grid-cols-1 gap-3.5">
            
            {/* Create Room Card */}
            <div className="bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl p-5 text-white shadow-md space-y-3 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-blue-200">
                  <Users className="w-3.5 h-3.5" />
                  Gerçek Arkadaş Odası
                </div>
                <h3 className="text-lg font-black mt-1">Arkadaşına Meydan Oku</h3>
                <p className="text-xs text-blue-100 mt-1 leading-relaxed">
                  Özel oda kodu oluştur ve arkadaşına gönder. İkiniz de kendi hesabınızla aynı sorularda canlı yarışın!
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

            {/* Join Room Card */}
            <div className="bg-white dark:bg-[#1a2c35] border-2 border-gray-200 dark:border-[#2b3d45] rounded-3xl p-5 shadow-sm space-y-3 flex flex-col justify-between transition-colors duration-300">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-400">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-500" />
                  Mevcut Odaya Bağlan
                </div>
                <h3 className="text-lg font-black text-gray-800 dark:text-gray-100 mt-1">Oda Koduyla Katıl</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                  Arkadaşının paylaştığı oda kodunu girerek gerçek zamanlı odasına katıl.
                </p>
              </div>

              {roomError && (
                <div className="text-xs font-bold text-rose-600 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
                  {roomError}
                </div>
              )}

              <div className="flex items-center gap-2 w-full">
                <input
                  type="text"
                  value={joinCodeInput}
                  onChange={(e) => {
                    setJoinCodeInput(e.target.value.toUpperCase());
                    if (roomError) setRoomError('');
                  }}
                  placeholder="Örn: GO-742"
                  maxLength={8}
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
                        Skor: {match.userScore} - {match.opponentScore} • {match.mode === 'room' ? 'Canlı Oda' : 'Antrenman'}
                      </p>
                    </div>
                    <span className={`text-xs font-black px-2 py-1 rounded-xl flex-shrink-0 ${
                      match.eloDelta >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}>
                      {match.eloDelta >= 0 ? `+${match.eloDelta}` : match.eloDelta} ELO
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs font-bold text-slate-400 text-center py-2">
                Henüz kayıtlı düello maçın yok. İlk maçını oynadığında sonuçlar ve ELO puanın hesabına kaydedilecek.
              </p>
            )}
          </div>
          </>
          )}
        </div>
      )}

      {/* 2. Room Lobby Phase */}
      {phase === 'room_lobby' && (
        <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-8 border-2 border-gray-200 dark:border-[#2b3d45] shadow-xl text-center max-w-md mx-auto space-y-6 animate-pop transition-colors duration-300">
          <div className="text-4xl animate-bounceSubtle">👥</div>
          <div>
            <span className="text-xs font-black uppercase text-blue-500 bg-blue-50 dark:bg-blue-950/40 px-3 py-1 rounded-full">
              Canlı Arkadaş Odası
            </span>
            <h3 className="text-2xl font-black text-gray-800 dark:text-gray-100 mt-2">Oda Hazır!</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Bu kodu arkadaşına gönder. Odaya girdiğinde maç başlayacak.
            </p>
          </div>

          {/* Big Room Code Box */}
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

          {/* Friend Connection Status */}
          <div className="p-3 rounded-2xl border-2 text-xs font-bold transition-all flex items-center justify-center gap-2">
            {roomFriendJoined ? (
              <span className="text-green-600 dark:text-green-400 flex items-center gap-1.5 font-black">
                <CheckCircle2 className="w-4 h-4" />
                Arkadaşın Odaya Katıldı!
              </span>
            ) : (
              <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1.5 animate-pulse">
                <Timer className="w-4 h-4" />
                Arkadaşın bekleniyor... (Kod: {roomCode})
              </span>
            )}
          </div>

          {/* Start Battle or WhatsApp Share Button */}
          <div className="space-y-2">
            {roomFriendJoined ? (
              <button
                onClick={() => handleStartRoomBattle()}
                className="w-full bg-[#58cc02] hover:bg-[#46a302] text-white font-black py-4 rounded-2xl border-b-4 border-[#46a302] active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 shadow-lg text-sm animate-wiggle"
              >
                <Swords className="w-5 h-5" />
                <span>ARKADAŞINLA DÜELLOYU BAŞLAT!</span>
              </button>
            ) : (
              <>
                <button
                  onClick={handleCopyRoomLink}
                  className="w-full bg-green-500 hover:bg-green-600 text-white font-black py-3.5 rounded-2xl border-b-4 border-green-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 text-xs uppercase"
                >
                  <Share2 className="w-4 h-4" />
                  <span>WHATSAPP'TA ARKADAŞINA GÖNDER</span>
                </button>
                <button
                  onClick={() => handleStartRoomBattle(undefined, undefined, 'bot')}
                  className="w-full bg-slate-100 hover:bg-slate-200 dark:bg-[#202f36] text-slate-700 dark:text-slate-200 font-black py-2.5 rounded-2xl text-xs transition-all"
                >
                  Beklemeden Bot ile Alıştırma Yap
                </button>
              </>
            )}

            <button
              onClick={() => setPhase('lobby')}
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
                {opponent.name.split('•')[0]}
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-xl font-black text-gray-800 dark:text-gray-100">Ayıcıklar Arenaya Çıkıyor!</h3>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-1">
              ELO ({stats.eloRating} vs {opponent.elo}) • 5 Soruluk Kapışma Başlıyor...
            </p>
          </div>
        </div>
      )}

      {/* 4. Battle Arena Phase */}
      {phase === 'battle' && (
        <div className="space-y-5 animate-pop">
          
          {/* Split Screen 3D Bear Score Bar: Player Bear vs Opponent Bear */}
          <div className="grid grid-cols-2 gap-2 sm:gap-3 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-3 sm:p-4 rounded-3xl border-2 border-amber-400/40 shadow-lg relative">
            {/* Player 3D Bear */}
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

            {/* Opponent 3D Bear */}
            <div className="flex items-center justify-end gap-2 sm:gap-3 text-right min-w-0 relative">
              <div className="min-w-0">
                <div className="text-[10px] sm:text-xs font-black text-rose-300 truncate">{opponent.name} ({opponent.elo})</div>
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
              {opponentTaunt && (
                <div className="absolute -bottom-7 right-1 z-20 bg-rose-500 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full shadow-md animate-bounce">
                  {opponentTaunt}
                </div>
              )}
            </div>
          </div>

          {/* Live Duel Taunt / Reaction Bar */}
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

          {/* Question Card with Timer */}
          <div className="bg-white dark:bg-[#1a2c35] rounded-3xl p-4 sm:p-6 border-2 border-gray-200 dark:border-[#2b3d45] shadow-sm space-y-3.5 sm:space-y-5 transition-colors duration-300">
            <div className="flex items-center justify-between pb-2.5 border-b border-gray-100 dark:border-[#2b3d45]">
              <span className="text-xs font-black uppercase text-amber-600 bg-amber-50 dark:bg-amber-950/40 px-3 py-1 rounded-lg">
                Raunt {currentRound + 1} / {activeQuestions.length} • {q.category}
              </span>

              {/* Countdown Clock */}
              <div className={`flex items-center gap-1.5 font-mono font-black text-sm px-3 py-1 rounded-xl border ${
                roundTimeLeft <= 3 ? 'bg-red-50 text-red-600 border-red-200 animate-bounce' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700'
              }`}>
                <Timer className="w-4 h-4" />
                <span>{roundTimeLeft}s</span>
              </div>
            </div>

            <div className="max-h-[25dvh] sm:max-h-none overflow-y-auto overscroll-contain">
              <h3 className={`${q.prompt.length > 90 ? 'text-[15px] sm:text-xl' : 'text-lg sm:text-2xl'} font-black text-gray-800 dark:text-gray-100 leading-snug`}>
                {q.prompt}
              </h3>
            </div>

            {/* Options */}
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
              <span className="text-[10px] font-black text-rose-600">
                {userScore < opponentScore ? '👑 Rakip' : '🥺 Rakip'}
              </span>
            </div>
          </div>

          <div>
            <h3 className="text-3xl font-black text-gray-800 dark:text-gray-100">
              {userScore >= opponentScore ? 'ZAFER! Kazandın!' : 'MAĞLUBİYET!'}
            </h3>
            <p className="text-xs font-bold text-gray-500 dark:text-gray-400 mt-1">
              Sen: <span className="font-black text-gray-800 dark:text-gray-100">{userScore} Puan</span> vs Rakip: <span className="font-black text-gray-800 dark:text-gray-100">{opponentScore} Puan</span>
            </p>
          </div>

          {/* ELO Rating Delta Box */}
          <div className={`p-4 rounded-2xl border-2 text-center ${
            eloDelta > 0 ? 'bg-green-50 dark:bg-green-950/40 border-green-300 dark:border-green-800 text-green-800 dark:text-green-300' : 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 text-red-800 dark:text-red-300'
          }`}>
            <span className="text-xs font-black uppercase block">ELO PUANI DEĞİŞİMİ</span>
            <div className="text-3xl font-black mt-1">
              {eloDelta > 0 ? `+${eloDelta}` : eloDelta} ELO
            </div>
            <div className="text-xs font-bold mt-1">
              Yeni Reytingin: <span className="font-black">{stats.eloRating}</span>
            </div>
          </div>

          {/* Pedagogical Duel Question Review ("Doğru Şeyleri Öğren") */}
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
              onClick={handleStartMatchmaking}
              className="w-full bg-[#FFB800] hover:bg-amber-400 text-slate-950 font-black py-3.5 rounded-2xl border-b-4 border-[#CC8800] active:border-b-0 active:translate-y-1 transition-all text-xs uppercase tracking-wider flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              <span>RÖVANŞ OYNA</span>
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

    </div>
  );
};
