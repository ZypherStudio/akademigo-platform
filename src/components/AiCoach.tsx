import React, { useState, useRef, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import {
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  RotateCcw,
  BookOpen,
  Check,
  CheckCircle2,
  Camera,
  X,
  Layers,
  CalendarCheck,
  Sliders,
  Brain,
  Zap,
  Clock,
  ChevronRight,
  KeyRound,
  Award,
  PhoneCall,
  PhoneOff,
  Radio,
  History,
  Plus,
  Trash2,
  Cpu,
} from 'lucide-react';
import { sound } from '../utils/audio';
import confetti from 'canvas-confetti';
import { AiChatMessage } from '../types';
import { KnowzaAvatar } from './KnowzaAvatar';
import {
  AiChatSession,
  deleteChatSession,
  formatRelativeTimeTr,
  getActiveChatSessionId,
  loadChatSessions,
  loadLiveTranscripts,
  makeSessionTitle,
  saveLiveTranscripts,
  setActiveChatSessionId,
  upsertChatSession,
} from '../utils/chatHistory';
import {
  GEMMA_ENABLED_STORAGE,
  getOpenSourceLlmConfig,
  OSS_LLM_MODEL_STORAGE,
  OSS_LLM_URL_STORAGE,
} from '../utils/openSourceAi';
import {
  askGeminiCoach,
  generateFlashcardsAndQuizFromNotes,
  generateSmartStudyPlan,
  getAiEngineStatusLabel,
  loadAiTrainingSettings,
  normalizeAiTrack,
  resetTrackInteractionId,
  saveAiTrainingSettings,
  TRACK_AI_PROFILES,
  AiTeachingStyle,
  AiTrackId,
  AiTrainingSettings,
  FlashcardItem,
  GeneratedQuizQuestion,
  StudyPlanTask,
} from '../utils/geminiService';
import {
  hasGeminiLiveCredentials,
  startGeminiLiveTutorSession,
  type LiveTutorController,
  type LiveTutorState,
} from '../utils/geminiLiveTutor';
import {
  speakCoachText,
  startVoiceListening,
  stopAllCoachSpeech,
  stopVoiceListening,
} from '../utils/voiceEngine';

function renderRichCoachText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={i} className="font-black text-slate-950">{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code key={i} className="px-1.5 py-0.5 mx-0.5 rounded-md bg-amber-100/90 text-amber-950 font-mono text-[11px] font-bold">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i} className="italic text-slate-700">{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

type StudioSubTab = 'live_tutor' | 'chat' | 'notes_quiz' | 'study_plan' | 'train_ai';

const TRACK_ORDER: AiTrackId[] = ['yks', 'lgs', 'kpss', 'ehliyet', 'dil', 'kodlama'];

export const AiCoach: React.FC = () => {
  const { stats, selectedCourseId, addXpAndGems, regionCode, appLang } = useGame();
  const initialTrack = normalizeAiTrack(selectedCourseId);

  const buildWelcomeMessage = (tr: AiTrackId): AiChatMessage => ({
    id: `msg-init-${Date.now()}`,
    sender: 'knowza',
    text:
      appLang === 'tr'
        ? `Merhaba! Ben ${TRACK_AI_PROFILES[tr].expertTitle} modundaki Knowza Ayıcık Koçun 🐻🎓\n\nTakıldığın ödev sorusunun fotoğrafını 📷 yükleyebilir, kod/cümle hatası yakalatabilir, sesli sorabilir veya sohbet geçmişinden kaldığın derse dönebilirsin!`
        : `Hi! I'm your Knowza AI Bear Coach (${regionCode} • ${TRACK_AI_PROFILES[tr].badge}) 🐻🎓\n\nUpload a photo 📷, check grammar/code mistakes, or continue any past study session!`,
    timestamp: appLang === 'tr' ? 'Şimdi' : 'Now',
    cardTip: `💡 ${regionCode} • ${TRACK_AI_PROFILES[tr].badge}`,
  });

  const initialSessionSnapshot = React.useMemo(() => {
    const saved = loadChatSessions();
    const activeId = getActiveChatSessionId();
    const matched = saved.find((s) => s.id === activeId) || saved[0] || null;
    if (matched) {
      return { sessions: saved, active: matched };
    }
    const fresh: AiChatSession = {
      id: `chat-${Date.now()}`,
      track: initialTrack,
      title: `${TRACK_AI_PROFILES[initialTrack].shortName} Sohbeti`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [buildWelcomeMessage(initialTrack)],
    };
    return { sessions: upsertChatSession(fresh), active: fresh };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [activeTrack, setActiveTrack] = useState<AiTrackId>(initialSessionSnapshot.active.track);
  const [studioTab, setStudioTab] = useState<StudioSubTab>('chat');

  const profile = TRACK_AI_PROFILES[activeTrack] || TRACK_AI_PROFILES.yks;

  // ── 1. Persistent Multi-Session Chat & Homework Image Solver State ──
  const [chatSessions, setChatSessions] = useState<AiChatSession[]>(initialSessionSnapshot.sessions);
  const [activeSessionId, setActiveSessionId] = useState<string>(initialSessionSnapshot.active.id);
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [messages, setMessages] = useState<AiChatMessage[]>(initialSessionSnapshot.active.messages);
  const [inputText, setInputText] = useState('');
  const [pendingImage, setPendingImage] = useState<{
    previewUrl: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>(() => {
    const saved = localStorage.getItem('knowza_voice_gender');
    return saved === 'male' ? 'male' : 'female';
  });
  const [voiceStatusMsg, setVoiceStatusMsg] = useState<string | null>(null);
  const [mascotMood, setMascotMood] = useState<'idle' | 'thinking' | 'speaking' | 'excited'>('idle');

  const chatBottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stopListenRef = useRef<(() => void) | null>(null);
  const liveControllerRef = useRef<LiveTutorController | null>(null);
  const liveLogBottomRef = useRef<HTMLDivElement>(null);

  // ── 1b. Live Conversational Özel Ders State ──
  const [liveLessonActive, setLiveLessonActive] = useState(false);
  const [liveState, setLiveState] = useState<LiveTutorState>('idle');
  const [liveStatusText, setLiveStatusText] = useState('Konuşmalı özel ders hazır! Konu seçip başlatabilirsin.');
  const [liveTopic, setLiveTopic] = useState<string>(profile.subjects[0]);
  const [handsFreeLoop, setHandsFreeLoop] = useState(true);
  const [livePartialSpeech, setLivePartialSpeech] = useState('');
  const [liveTranscripts, setLiveTranscripts] = useState<
    Array<{ id: string; speaker: 'user' | 'coach'; text: string }>
  >(() => loadLiveTranscripts(initialSessionSnapshot.active.track));
  const liveActiveRef = useRef(false);
  const handsFreeRef = useRef(true);
  const liveHistoryRef = useRef<{ role: 'user' | 'model'; parts: { text: string }[] }[]>([]);
  const [engineBadge, setEngineBadge] = useState(() => getAiEngineStatusLabel());
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [showOssInput, setShowOssInput] = useState(false);
  const [ossUrlDraft, setOssUrlDraft] = useState(() => getOpenSourceLlmConfig().url);
  const [ossModelDraft, setOssModelDraft] = useState(() => getOpenSourceLlmConfig().model);
  const [useGemmaDraft, setUseGemmaDraft] = useState(() => getOpenSourceLlmConfig().useGemmaOpenWeights);

  // ── 2. Note -> Flashcards & Mini Quiz State ──
  const [noteInput, setNoteInput] = useState('');
  const [isGeneratingNotes, setIsGeneratingNotes] = useState(false);
  const [flashcards, setFlashcards] = useState<FlashcardItem[]>([]);
  const [flippedCardIds, setFlippedCardIds] = useState<Record<string, boolean>>({});
  const [generatedQuiz, setGeneratedQuiz] = useState<GeneratedQuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // ── 3. Smart Study Plan State ──
  const [dailyHours, setDailyHours] = useState<1 | 2 | 4>(2);
  const [focusSubject, setFocusSubject] = useState<string>(profile.subjects[0]);
  const [planTasks, setPlanTasks] = useState<StudyPlanTask[]>(() =>
    generateSmartStudyPlan(initialTrack, 2, TRACK_AI_PROFILES[initialTrack].subjects[0])
  );

  // ── 4. AI Training & Settings State ──
  const [trainingSettings, setTrainingSettings] = useState<AiTrainingSettings>(() =>
    loadAiTrainingSettings()
  );
  const [geminiApiKeyDraft, setGeminiApiKeyDraft] = useState<string>(
    () => localStorage.getItem('knowza_gemini_api_key') || ''
  );
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    setActiveChatSessionId(activeSessionId);
  }, [activeSessionId]);

  useEffect(() => {
    const firstUser = messages.find((m) => m.sender === 'user');
    const existing = chatSessions.find((s) => s.id === activeSessionId);
    const updatedSession: AiChatSession = {
      id: activeSessionId,
      track: activeTrack,
      title: firstUser
        ? makeSessionTitle(firstUser.text, profile.shortName)
        : existing?.title || `${profile.shortName} Sohbeti`,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
      messages,
    };
    const nextList = upsertChatSession(updatedSession);
    setChatSessions(nextList);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages, activeSessionId, activeTrack]);

  useEffect(() => {
    saveLiveTranscripts(activeTrack, liveTranscripts);
  }, [liveTranscripts, activeTrack]);

  useEffect(() => {
    handsFreeRef.current = handsFreeLoop;
  }, [handsFreeLoop]);

  useEffect(() => {
    if (studioTab === 'chat') {
      chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    } else if (studioTab === 'live_tutor') {
      liveLogBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, studioTab, liveTranscripts, livePartialSpeech]);

  useEffect(() => {
    return () => {
      liveActiveRef.current = false;
      stopListenRef.current?.();
      stopAllCoachSpeech();
      void liveControllerRef.current?.stop();
    };
  }, []);

  const handleStartNewChat = (targetTrack: AiTrackId = activeTrack) => {
    sound.playClick();
    stopSpeaking();
    resetTrackInteractionId(targetTrack);
    const nextProf = TRACK_AI_PROFILES[targetTrack];
    const fresh: AiChatSession = {
      id: `chat-${Date.now()}`,
      track: targetTrack,
      title: `${nextProf.shortName} Yeni Sohbet`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [buildWelcomeMessage(targetTrack)],
    };
    setActiveSessionId(fresh.id);
    setMessages(fresh.messages);
    setChatSessions(upsertChatSession(fresh));
    setShowHistoryDrawer(false);
  };

  const handleSelectChatSession = (session: AiChatSession) => {
    sound.playClick();
    stopSpeaking();
    setActiveTrack(session.track);
    setFocusSubject(TRACK_AI_PROFILES[session.track].subjects[0]);
    setLiveTopic(TRACK_AI_PROFILES[session.track].subjects[0]);
    setActiveSessionId(session.id);
    setMessages(session.messages);
    setShowHistoryDrawer(false);
  };

  const handleDeleteChatSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    sound.playClick();
    const remaining = deleteChatSession(sessionId);
    setChatSessions(remaining);
    if (sessionId === activeSessionId) {
      if (remaining.length > 0) {
        setActiveSessionId(remaining[0].id);
        setActiveTrack(remaining[0].track);
        setMessages(remaining[0].messages);
      } else {
        handleStartNewChat(activeTrack);
      }
    }
  };

  // Switch Exam Track smoothly & update AI specialization
  const handleSelectTrack = (nextTrack: AiTrackId) => {
    if (nextTrack === activeTrack) return;
    sound.playClick();
    if (liveActiveRef.current) {
      void stopLiveLesson();
    }
    resetTrackInteractionId(activeTrack);
    setActiveTrack(nextTrack);
    const nextProfile = TRACK_AI_PROFILES[nextTrack];
    setFocusSubject(nextProfile.subjects[0]);
    setLiveTopic(nextProfile.subjects[0]);
    setLiveTranscripts(loadLiveTranscripts(nextTrack));
    setPlanTasks(generateSmartStudyPlan(nextTrack, dailyHours, nextProfile.subjects[0]));
    setFlashcards([]);
    setGeneratedQuiz([]);
    setQuizAnswers({});

    setMessages((prev) => [
      ...prev,
      {
        id: 'sys-' + Date.now(),
        sender: 'knowza',
        text: `🔄 **${nextProfile.name}** uzmanlık moduna geçildi! Artık sadece **${nextProfile.expertTitle}** müfredatı ve soru teknikleriyle yardımcı oluyorum.`,
        timestamp: 'Şimdi',
        cardTip: nextProfile.badge,
      },
    ]);
  };

  const VOICE_PACKS = {
    female: { label: '👩 Kadın Sesi', name: 'Kore' },
    male: { label: '👨 Erkek Sesi', name: 'Puck' },
  } as const;

  const toggleVoiceGender = () => {
    sound.playClick();
    const next: 'female' | 'male' = voiceGender === 'female' ? 'male' : 'female';
    setVoiceGender(next);
    localStorage.setItem('knowza_voice_gender', next);
  };

  const stopSpeaking = () => {
    stopAllCoachSpeech();
    setIsSpeaking(false);
    setMascotMood('idle');
  };

  const speakText = async (text: string, onComplete?: () => void) => {
    if (!voiceEnabled) {
      onComplete?.();
      return;
    }
    await speakCoachText({
      text,
      lang: activeTrack === 'dil' ? 'en' : 'tr',
      voiceGender,
      onStart: () => {
        setIsSpeaking(true);
        setMascotMood('speaking');
      },
      onEnd: () => {
        setIsSpeaking(false);
        setMascotMood('idle');
        onComplete?.();
      },
    });
  };

  const showVoiceHint = (msg: string) => {
    setVoiceStatusMsg(msg);
    setTimeout(() => {
      setVoiceStatusMsg((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  // Unified Native Android + Web Speech Voice Input
  const toggleSpeechRecognition = () => {
    if (isListening) {
      stopListenRef.current?.();
      stopListenRef.current = null;
      stopVoiceListening();
      setIsListening(false);
      setMascotMood('idle');
      return;
    }

    sound.playClick();
    stopSpeaking();
    setVoiceStatusMsg(null);
    setIsListening(true);
    setMascotMood('thinking');

    stopListenRef.current = startVoiceListening({
      lang: activeTrack === 'dil' ? 'en' : 'tr',
      onPartial: (partial) => setInputText(partial),
      onResult: (ok, text, errCode) => {
        stopListenRef.current = null;
        setIsListening(false);
        if (ok && text) {
          setInputText(text);
          void handleSendMessage(text);
          return;
        }
        setMascotMood('idle');
        if (errCode === 'permission_denied' || errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          showVoiceHint('Mikrofon izni kapalı — Android ayarlarından mikrofon izni ver.');
        } else if (errCode === 'no_speech' || errCode === 'no-speech') {
          showVoiceHint('Ses algılanamadı, mikrofona yaklaşıp tekrar dene.');
        } else if (errCode === 'unsupported') {
          showVoiceHint('Bu tarayıcı sesli girişi desteklemiyor — Android uygulamasını veya Chrome kullan.');
        } else if (errCode !== 'aborted') {
          showVoiceHint('Sesli giriş tamamlanamadı, tekrar dokun.');
        }
      },
    });
  };

  // ── Live Two-Way Voice Private Lesson ("Konuşmalı Özel Ders") Controller ──
  const stopLiveLesson = async () => {
    liveActiveRef.current = false;
    setLiveLessonActive(false);
    setLiveState('idle');
    setLivePartialSpeech('');
    setLiveStatusText('Özel ders duraklatıldı. Tekrar başlatmak için dokun!');
    stopListenRef.current?.();
    stopListenRef.current = null;
    stopVoiceListening();
    stopSpeaking();
    if (liveControllerRef.current) {
      const ctrl = liveControllerRef.current;
      liveControllerRef.current = null;
      await ctrl.stop();
    }
  };

  const listenNextLiveTurn = () => {
    if (!liveActiveRef.current) return;
    setLiveState('listening');
    setMascotMood('thinking');
    setLivePartialSpeech('');
    setLiveStatusText('🎙️ Seni dinliyorum... Cevabını veya sorunu söyle');

    stopListenRef.current = startVoiceListening({
      lang: activeTrack === 'dil' ? 'en' : 'tr',
      onPartial: (partial) => {
        if (liveActiveRef.current) setLivePartialSpeech(partial);
      },
      onResult: (ok, spokenText, errCode) => {
        stopListenRef.current = null;
        setLivePartialSpeech('');
        if (!liveActiveRef.current) return;

        if (!ok || !spokenText) {
          setLiveState('idle');
          setMascotMood('idle');
          if (errCode === 'permission_denied' || errCode === 'not-allowed') {
            setLiveStatusText('⚠️ Mikrofon izni verilmedi — Ayarlardan mikrofon iznini aç.');
          } else if (errCode === 'unsupported') {
            setLiveStatusText('⚠️ Bu cihazda ses tanıma yok; aşağıdaki hızlı butonları veya sohbeti kullanabilirsin.');
          } else {
            setLiveStatusText('🎧 Ses algılanmadı — konuşmak için "Mikrofona Dokun" butonuna bas.');
          }
          return;
        }

        void runTurnBasedLiveTutor(spokenText);
      },
    });
  };

  const runTurnBasedLiveTutor = async (studentSpokenText: string) => {
    if (!liveActiveRef.current) return;
    setLiveTranscripts((prev) => [
      ...prev.slice(-16),
      { id: `u-${Date.now()}`, speaker: 'user', text: studentSpokenText },
    ]);
    liveHistoryRef.current = [
      ...liveHistoryRef.current.slice(-6),
      { role: 'user', parts: [{ text: studentSpokenText }] },
    ];

    setLiveState('connecting');
    setMascotMood('thinking');
    setLiveStatusText('🧠 Knowza Koç cevabını değerlendiriyor...');

    const res = await askGeminiCoach(studentSpokenText, liveHistoryRef.current, {
      track: activeTrack,
      spokenMode: true,
    });
    setEngineBadge(getAiEngineStatusLabel());
    if (!liveActiveRef.current) return;

    liveHistoryRef.current = [
      ...liveHistoryRef.current.slice(-6),
      { role: 'model', parts: [{ text: res.text }] },
    ];
    setLiveTranscripts((prev) => [
      ...prev.slice(-16),
      { id: `c-${Date.now()}`, speaker: 'coach', text: res.text },
    ]);

    if (/harikasın,\s*doğru\s*cevap|tebrikler.*doğru/i.test(res.text)) {
      addXpAndGems(25, 4);
      sound.playVictory();
      confetti({ particleCount: 50, spread: 60 });
    }

    setLiveState('speaking');
    setLiveStatusText('🔊 Koç konuşuyor...');
    await speakCoachText({
      text: res.text,
      lang: activeTrack === 'dil' ? 'en' : 'tr',
      voiceGender,
      onStart: () => {
        setIsSpeaking(true);
        setMascotMood('speaking');
      },
      onEnd: () => {
        setIsSpeaking(false);
        setMascotMood('idle');
        if (liveActiveRef.current && handsFreeRef.current) {
          listenNextLiveTurn();
        } else if (liveActiveRef.current) {
          setLiveState('idle');
          setLiveStatusText('Sıra sende! Cevaplamak için mikrofona dokun.');
        }
      },
    });
  };

  const startLiveLesson = async (customTopic?: string) => {
    sound.playClick();
    stopSpeaking();
    const chosenTopic = (customTopic || liveTopic || profile.subjects[0]).trim();
    liveActiveRef.current = true;
    liveHistoryRef.current = [];
    setLiveLessonActive(true);
    setLiveTranscripts([]);
    setLivePartialSpeech('');

    // Prefer true real-time Gemini 3.8 Live WebSocket when Gemini key / Live session is ready
    if (hasGeminiLiveCredentials()) {
      try {
        const ctrl = await startGeminiLiveTutorSession({
          track: activeTrack,
          lessonFocus: chosenTopic,
          voiceGender,
          callbacks: {
            onStateChange: (nextState, label) => {
              if (!liveActiveRef.current) return;
              setLiveState(nextState);
              if (label) setLiveStatusText(label);
              setMascotMood(
                nextState === 'speaking'
                  ? 'speaking'
                  : nextState === 'listening'
                    ? 'thinking'
                    : 'idle'
              );
            },
            onUserTranscript: (txt) => {
              setLiveTranscripts((prev) => [
                ...prev.slice(-16),
                { id: `u-${Date.now()}`, speaker: 'user', text: txt },
              ]);
            },
            onModelTranscript: (txt) => {
              setLiveTranscripts((prev) => [
                ...prev.slice(-16),
                { id: `c-${Date.now()}`, speaker: 'coach', text: txt },
              ]);
            },
            onError: (errMsg) => {
              setLiveStatusText(`⚠️ ${errMsg}`);
            },
          },
        });
        liveControllerRef.current = ctrl;
        return;
      } catch {
        // Fall through cleanly to hands-free Android Native + TTS private tutor loop!
      }
    }

    const starterPrompt =
      activeTrack === 'dil'
        ? `Start a friendly spoken mini private lesson on "${chosenTopic}". Greet briefly in 1 sentence and ask me 1 simple question.`
        : `"${chosenTopic}" konusunda bana sıfırdan kısa bir konuşmalı özel ders başlat. Önce kısa ve net ana mantığı anlatıp sonunda sözlü cevaplayabileceğim 1 kontrol sorusu sor.`;
    await runTurnBasedLiveTutor(starterPrompt);
  };

  // Homework Photo Upload Handler
  const handleImagePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIdx = dataUrl.indexOf(',');
      const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
      setPendingImage({
        previewUrl: dataUrl,
        base64,
        mimeType: file.type || 'image/jpeg',
      });
      sound.playClick();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Send Chat / Homework Message
  const handleSendMessage = async (textToSend?: string) => {
    const rawText = (textToSend ?? inputText).trim();
    if (!rawText && !pendingImage) return;
    sound.playClick();

    const displayUserText = pendingImage
      ? `${rawText || 'Bu ödev sorusunu adım adım çözüp anlatır mısın?'} [📷 Görsel Eklendi]`
      : rawText;

    const userMsg: AiChatMessage = {
      id: 'usr-' + Date.now(),
      sender: 'user',
      text: displayUserText,
      timestamp: 'Az önce',
    };

    const imageSnapshot = pendingImage;
    setMessages((prev) => [...prev, userMsg]);
    setInputText('');
    setPendingImage(null);
    setIsTyping(true);
    setMascotMood('thinking');

    const history = messages.slice(-5).map((m) => ({
      role: (m.sender === 'user' ? 'user' : 'model') as 'user' | 'model',
      parts: [{ text: m.text }],
    }));

    const result = await askGeminiCoach(rawText || 'Görseldeki ödev sorusunu çöz.', history, {
      track: activeTrack,
      imageBase64: imageSnapshot?.base64,
      imageMimeType: imageSnapshot?.mimeType,
    });
    setEngineBadge(getAiEngineStatusLabel());

    const providerLabel =
      result.provider === 'gemini_4'
        ? 'Gemini 4 Hydrogen'
        : result.provider === 'oss_llm'
          ? 'Açık Kaynak LLM / Gemma 4'
          : result.provider === 'firebase_ai'
            ? 'Firebase AI Logic'
            : result.provider === 'backend_proxy'
              ? 'Bulut Koç'
              : 'Açık Kaynak AI';

    const aiMsg: AiChatMessage = {
      id: 'ai-' + Date.now(),
      sender: 'knowza',
      text: result.text,
      timestamp: 'Şimdi',
      cardTip: `${profile.shortName} • ${providerLabel}`,
    };

    setIsTyping(false);
    setMessages((prev) => [...prev, aiMsg]);
    if (/harikasın,\s*doğru\s*cevap|tebrikler.*doğru/i.test(result.text)) {
      addXpAndGems(20, 3);
      sound.playVictory();
      confetti({ particleCount: 55, spread: 60 });
    }
    setMascotMood('excited');
    if (voiceEnabled) speakText(result.text);
  };

  // Generate Flashcards & Mini Quiz from Notes
  const handleGenerateFromNotes = async () => {
    const sourceText = noteInput.trim() || profile.sampleNoteText;
    if (!noteInput.trim()) {
      setNoteInput(profile.sampleNoteText);
    }

    sound.playClick();
    setIsGeneratingNotes(true);
    setMascotMood('thinking');

    const res = await generateFlashcardsAndQuizFromNotes(sourceText, activeTrack);
    setFlashcards(res.flashcards);
    setGeneratedQuiz(res.quiz);
    setFlippedCardIds({});
    setQuizAnswers({});
    setIsGeneratingNotes(false);
    setMascotMood('excited');
    sound.playCorrect();
  };

  const handleAnswerGeneratedQuiz = (questionId: string, optionIdx: number, correctIdx: number) => {
    if (quizAnswers[questionId] !== undefined) return;
    setQuizAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
    if (optionIdx === correctIdx) {
      sound.playCorrect();
      addXpAndGems(15, 2);
    } else {
      sound.playWrong();
    }
  };

  // Study Plan Task Toggle
  const handleTogglePlanTask = (taskId: string) => {
    setPlanTasks((prev) => {
      const updated = prev.map((t) => {
        if (t.id !== taskId) return t;
        const nextDone = !t.completed;
        if (nextDone) {
          sound.playCorrect();
          addXpAndGems(t.xpReward, 3);
        } else {
          sound.playClick();
        }
        return { ...t, completed: nextDone };
      });
      if (updated.length > 0 && updated.every((t) => t.completed)) {
        sound.playVictory();
        confetti({ particleCount: 70, spread: 65 });
      }
      return updated;
    });
  };

  const handleRebuildPlan = (hours: 1 | 2 | 4, subject: string) => {
    sound.playClick();
    setDailyHours(hours);
    setFocusSubject(subject);
    setPlanTasks(generateSmartStudyPlan(activeTrack, hours, subject));
  };

  // Save AI Training Preferences
  const handleSaveTraining = () => {
    sound.playCorrect();
    saveAiTrainingSettings(trainingSettings);
    if (geminiApiKeyDraft.trim()) {
      localStorage.setItem('knowza_gemini_api_key', geminiApiKeyDraft.trim());
    } else {
      localStorage.removeItem('knowza_gemini_api_key');
    }
    if (ossUrlDraft.trim()) {
      localStorage.setItem(OSS_LLM_URL_STORAGE, ossUrlDraft.trim());
    } else {
      localStorage.removeItem(OSS_LLM_URL_STORAGE);
    }
    if (ossModelDraft.trim()) {
      localStorage.setItem(OSS_LLM_MODEL_STORAGE, ossModelDraft.trim());
    } else {
      localStorage.removeItem(OSS_LLM_MODEL_STORAGE);
    }
    localStorage.setItem(GEMMA_ENABLED_STORAGE, useGemmaDraft ? 'true' : 'false');
    resetTrackInteractionId(activeTrack);
    setEngineBadge(getAiEngineStatusLabel());
    setSaveFeedback('✅ AI Koç eğitimi & açık kaynak ayarları kaydedildi!');
    setTimeout(() => setSaveFeedback(null), 2600);
  };

  const completedPlanCount = planTasks.filter((t) => t.completed).length;
  const planProgressPct = planTasks.length > 0 ? Math.round((completedPlanCount / planTasks.length) * 100) : 0;

  const mascotImage =
    mascotMood === 'thinking'
      ? '/assets/knowza_thinking.png'
      : mascotMood === 'excited'
      ? '/assets/knowza_cheering.png'
      : studioTab === 'notes_quiz'
      ? '/assets/knowza_reading.png'
      : '/assets/knowza_avatar_3d.png';

  return (
    <div className="w-full max-w-md md:max-w-3xl lg:max-w-5xl mx-auto flex flex-col gap-3 px-3 md:px-6 pt-2 pb-6 select-none">
      {/* ================= 1. MOBILE HERO MASCOT AI CARD ================= */}
      <div className={`bg-gradient-to-br ${profile.accentGradient} rounded-[28px] p-3.5 text-white shadow-lg relative overflow-hidden`}>
        <div className="absolute -right-6 -top-6 w-28 h-28 bg-white/10 rounded-full pointer-events-none" />

        <div className="flex items-center justify-between gap-2.5 relative z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex-shrink-0">
              <KnowzaAvatar
                size="lg"
                animate={
                  mascotMood === 'excited'
                    ? 'dance'
                    : mascotMood === 'thinking'
                    ? 'wiggle'
                    : 'bounce'
                }
                speaking={isSpeaking || mascotMood === 'speaking'}
                costume={stats.selectedCostume}
                frameId={stats.equippedAvatarFrame ?? 'none'}
                customBear={stats.customBear}
              />
            </div>

            <div className="min-w-0">
              <div className="inline-flex items-center gap-1 bg-black/25 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide mb-0.5 max-w-full truncate">
                <Sparkles className="w-2.5 h-2.5 text-yellow-300 shrink-0" />
                <span className="truncate">
                  {engineBadge.provider === 'local_tutor' ? 'Açık Kaynak AI' : engineBadge.label}
                </span>
              </div>
              <h2 className="text-sm font-black leading-tight truncate">
                Knowza AI Koç
              </h2>
              <p className="text-[10px] font-bold text-white/90 truncate">
                {mascotMood === 'thinking'
                  ? '🤔 Sorunu & konuyu inceliyor...'
                  : mascotMood === 'speaking'
                  ? '🔊 Sesli özel ders anlatıyor...'
                  : profile.expertTitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={toggleVoiceGender}
              className="px-2.5 py-1.5 rounded-xl bg-black/20 hover:bg-black/30 border border-white/20 text-[10px] font-black whitespace-nowrap transition active:scale-95"
              title="Kadın / Erkek Sesi Değiştir"
            >
              {VOICE_PACKS[voiceGender].label}
            </button>
            <button
              onClick={() => {
                sound.playClick();
                if (isSpeaking) stopSpeaking();
                setVoiceEnabled((v) => !v);
              }}
              className="w-9 h-9 rounded-xl bg-white/20 hover:bg-white/30 border border-white/25 flex items-center justify-center flex-shrink-0 transition active:scale-95"
              title={voiceEnabled ? 'Sesi Kapat' : 'Sesi Aç'}
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 opacity-70" />}
            </button>
          </div>
        </div>

        {/* Exam Track Specialization Switcher (TYT, LGS, KPSS, EN, KOD) */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {TRACK_ORDER.map((tId) => {
            const p = TRACK_AI_PROFILES[tId];
            const isSel = activeTrack === tId;
            return (
              <button
                key={tId}
                onClick={() => handleSelectTrack(tId)}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-black whitespace-nowrap transition-all ${
                  isSel
                    ? 'bg-white text-slate-900 shadow-sm scale-[1.02]'
                    : 'bg-black/20 text-white/90 hover:bg-black/30'
                }`}
              >
                {p.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* ================= 2. 5-TAB MOBILE STUDIO NAVIGATION ================= */}
      <div className="grid grid-cols-5 gap-1 bg-white p-1 rounded-2xl border border-[#F2E8D5] shadow-xs">
        {(
          [
            { id: 'live_tutor', label: 'Canlı Ders', icon: Mic },
            { id: 'chat', label: 'Soru & Foto', icon: Camera },
            { id: 'notes_quiz', label: 'Not → Quiz', icon: Layers },
            { id: 'study_plan', label: 'Planım', icon: CalendarCheck },
            { id: 'train_ai', label: 'Koç Ayarı', icon: Sliders },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const isActive = studioTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                sound.playClick();
                setStudioTab(tab.id);
              }}
              className={`py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
                isActive
                  ? tab.id === 'live_tutor'
                    ? 'bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-xs font-black'
                    : 'bg-[#FFB800] text-[#2A1E00] shadow-xs font-black'
                  : 'text-slate-500 hover:bg-amber-50 font-bold'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="text-[9.5px] leading-tight truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= TAB 0: KONUŞMALI CANLI ÖZEL DERS STÜDYOSU ================= */}
      {studioTab === 'live_tutor' && (
        <div className="space-y-3 animate-fade">
          <div className="bg-gradient-to-b from-slate-950 via-[#1E1B4B] to-slate-900 rounded-3xl p-4 text-white border border-indigo-400/25 shadow-xl relative overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-black">
                <Radio className={`w-3 h-3 ${liveLessonActive ? 'text-rose-400 animate-pulse' : 'text-amber-300'}`} />
                <span>
                  {hasGeminiLiveCredentials()
                    ? 'Gemini 3.8 Live Sesli Özel Ders'
                    : 'Konuşmalı Özel Ders Stüdyosu'}
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 text-[10px] font-bold text-indigo-100 cursor-pointer">
                <input
                  type="checkbox"
                  checked={handsFreeLoop}
                  onChange={(e) => setHandsFreeLoop(e.target.checked)}
                  className="w-3.5 h-3.5 accent-amber-400"
                />
                <span>Otomatik Dinle</span>
              </label>
            </div>

            {/* Central Animated Speaker / Listener Bear Stage */}
            <div className="flex flex-col items-center text-center py-2">
              <div
                className={`p-2 rounded-full transition-all duration-300 ${
                  liveState === 'listening'
                    ? 'ring-4 ring-rose-400/80 bg-rose-500/20 scale-105'
                    : liveState === 'speaking'
                      ? 'ring-4 ring-emerald-400/80 bg-emerald-500/20 scale-105'
                      : liveState === 'connecting'
                        ? 'ring-4 ring-amber-300/70 bg-amber-400/15'
                        : 'ring-2 ring-white/15 bg-white/5'
                }`}
              >
                <KnowzaAvatar
                  size="lg"
                  animate={
                    liveState === 'speaking'
                      ? 'dance'
                      : liveState === 'listening'
                        ? 'wiggle'
                        : 'bounce'
                  }
                  speaking={liveState === 'speaking' || isSpeaking}
                  costume={stats.selectedCostume}
                  frameId={stats.equippedAvatarFrame ?? 'none'}
                  customBear={stats.customBear}
                />
              </div>

              <p className="mt-2.5 text-xs font-black text-amber-200 leading-snug max-w-xs">
                {liveStatusText}
              </p>

              {livePartialSpeech && (
                <div className="mt-2 px-3 py-1.5 rounded-2xl bg-rose-500/20 border border-rose-300/40 text-[11px] font-bold text-rose-100 max-w-full">
                  🎙️ &ldquo;{livePartialSpeech}&rdquo;
                </div>
              )}

              {/* Topic Picker before / during lesson */}
              <div className="mt-3 w-full space-y-2">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {profile.subjects.map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setLiveTopic(subj);
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black whitespace-nowrap border transition ${
                        liveTopic === subj
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-white/10 text-white/85 border-white/15 hover:bg-white/20'
                      }`}
                    >
                      {subj}
                    </button>
                  ))}
                </div>

                {/* Primary Controls */}
                <div className="flex items-center gap-2 pt-1">
                  {!liveLessonActive ? (
                    <button
                      type="button"
                      onClick={() => void startLiveLesson()}
                      className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FF9800] text-slate-950 font-black text-xs shadow-lg flex items-center justify-center gap-2 active:scale-95 transition"
                    >
                      <PhoneCall className="w-4 h-4" />
                      <span>Konuşmalı Özel Dersi Başlat</span>
                    </button>
                  ) : (
                    <>
                      {!liveControllerRef.current && (
                        <button
                          type="button"
                          onClick={() => {
                            if (liveState === 'listening') {
                              stopListenRef.current?.();
                              stopVoiceListening();
                            } else {
                              stopSpeaking();
                              listenNextLiveTurn();
                            }
                          }}
                          className={`flex-1 py-3 rounded-2xl font-black text-xs shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition ${
                            liveState === 'listening'
                              ? 'bg-rose-500 text-white animate-pulse'
                              : 'bg-emerald-400 text-slate-950'
                          }`}
                        >
                          {liveState === 'listening' ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                          <span>{liveState === 'listening' ? 'Dinlemeyi Bitir' : 'Konuş / Cevapla'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void stopLiveLesson()}
                        className={`${liveControllerRef.current ? 'flex-1' : 'px-4'} py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-md flex items-center justify-center gap-1.5 active:scale-95 transition`}
                      >
                        <PhoneOff className="w-4 h-4" />
                        <span>Bitir</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Voice Prompts during Private Lesson */}
            <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { label: '🎯 Sözlüye Çek', prompt: 'Beni sözlüye çek ve kısa bir soru sor.' },
                { label: '🪜 Basit Anlat', prompt: 'Anlamadım, çok daha basit örnekle anlatır mısın?' },
                { label: '⚡ İkiz Soru', prompt: 'Bu konuyla ilgili 1 ikiz soru sor!' },
                { label: '⏭️ Sıradaki Adım', prompt: 'Tamam anladım, sıradaki adıma geçelim!' },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    if (liveControllerRef.current) {
                      liveControllerRef.current.sendTextTurn(q.prompt);
                      return;
                    }
                    if (!liveActiveRef.current) {
                      liveActiveRef.current = true;
                      setLiveLessonActive(true);
                    }
                    stopListenRef.current?.();
                    stopSpeaking();
                    void runTurnBasedLiveTutor(q.prompt);
                  }}
                  className="flex-shrink-0 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-[10px] font-black text-amber-100 border border-white/10"
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Subtitles / Dialogue History */}
          <div className="bg-white rounded-3xl border border-[#F2E8D5] p-3.5 shadow-xs space-y-2 max-h-60 overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between text-[10px] font-black text-slate-500 uppercase">
              <span>Canlı Ders Konuşma Kaydı</span>
              <span>{profile.shortName} • {liveTopic}</span>
            </div>
            {liveTranscripts.length === 0 ? (
              <p className="text-xs font-bold text-slate-400 text-center py-4">
                &ldquo;Konuşmalı Özel Dersi Başlat&rdquo; dediğinde Koç sesli anlatmaya başlar ve mikrofonunu otomatik dinler.
              </p>
            ) : (
              liveTranscripts.map((item, idx) => {
                const isLastCoachQuiz =
                  idx === liveTranscripts.length - 1 &&
                  item.speaker === 'coach' &&
                  item.text.includes('A)') &&
                  item.text.includes('B)') &&
                  item.text.includes('C)');
                return (
                  <div
                    key={item.id}
                    className={`flex flex-col ${item.speaker === 'user' ? 'items-end' : 'items-start'} gap-1.5`}
                  >
                    <div
                      className={`max-w-[88%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
                        item.speaker === 'user'
                          ? 'bg-amber-100 text-amber-950 font-bold'
                          : 'bg-slate-100 text-slate-800 font-medium'
                      }`}
                    >
                      <span className="text-[9px] font-black uppercase block opacity-60 mb-0.5">
                        {item.speaker === 'user' ? 'Sen' : '🐻 Knowza Koç'}
                      </span>
                      {renderRichCoachText(item.text)}
                    </div>
                    {isLastCoachQuiz && !liveControllerRef.current && (
                      <div className="grid grid-cols-4 gap-1.5 w-full max-w-[88%]">
                        {(['A', 'B', 'C', 'D'] as const).map((letter) => (
                          <button
                            key={letter}
                            type="button"
                            onClick={() => {
                              sound.playClick();
                              stopListenRef.current?.();
                              stopSpeaking();
                              void runTurnBasedLiveTutor(letter);
                            }}
                            className="py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs shadow-2xs active:scale-95 transition"
                          >
                            {letter} Şıkkı
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
            <div ref={liveLogBottomRef} />
          </div>
        </div>
      )}

      {/* ================= TAB 1: ÖDEV ÇÖZÜM & SOHBET ================= */}
      {studioTab === 'chat' && (
        <div className="flex flex-col gap-2.5">
          {/* Quick Track-Specific & Error-Check Prompts */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setInputText(
                  activeTrack === 'kodlama'
                    ? 'if x = 5: print(x)'
                    : activeTrack === 'dil'
                      ? "She don't like coffee and she has went home."
                      : '2x + 3 = 11 ise x = 5 mi?'
                );
              }}
              className="flex-shrink-0 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-[10px] font-black px-3 py-1.5 rounded-full shadow-2xs transition active:scale-95"
            >
              🔍 Hata Yakala Testi
            </button>
            {profile.quickPrompts.map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(q)}
                className="flex-shrink-0 bg-white hover:bg-amber-50 border border-amber-200 text-slate-800 text-[10px] font-bold px-3 py-1.5 rounded-full shadow-2xs transition active:scale-95"
              >
                ✨ {q}
              </button>
            ))}
          </div>

          {/* Persistent Chat Container (Mobile Portrait Sized) */}
          <div className="bg-white rounded-3xl border border-[#F2E8D5] shadow-sm flex flex-col h-[52dvh] min-h-[340px] max-h-[460px] overflow-hidden">
            {/* Sub-header with Chat History & New Chat controls */}
            <div className="px-3 py-2 bg-amber-50/70 border-b border-amber-100 flex items-center justify-between gap-2 text-[10px] font-black text-amber-900">
              <span className="truncate">{profile.shortName} • Ödev &amp; Hata Asistanı</span>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setShowHistoryDrawer((v) => !v);
                  }}
                  className={`px-2 py-1 rounded-lg inline-flex items-center gap-1 transition ${
                    showHistoryDrawer
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white border border-amber-200 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <History className="w-3 h-3" />
                  <span>Geçmiş ({chatSessions.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartNewChat(activeTrack)}
                  className="px-2 py-1 rounded-lg bg-slate-900 text-amber-300 inline-flex items-center gap-1 hover:bg-slate-800 transition"
                >
                  <Plus className="w-3 h-3" />
                  <span>Yeni</span>
                </button>
              </div>
            </div>

            {/* Collapsible Persistent Chat History Drawer */}
            {showHistoryDrawer && (
              <div className="bg-[#FFFBEB] border-b border-amber-200 p-2.5 max-h-48 overflow-y-auto space-y-1.5">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-amber-800 px-1">
                  <span>Kayıtlı Sohbet Geçmişi (Dokun &amp; Devam Et)</span>
                  <button
                    type="button"
                    onClick={() => setShowHistoryDrawer(false)}
                    className="text-amber-700 hover:text-amber-950"
                  >
                    Kapat
                  </button>
                </div>
                {chatSessions.map((sess) => {
                  const isCurr = sess.id === activeSessionId;
                  const sessTrack = TRACK_AI_PROFILES[sess.track]?.shortName || sess.track.toUpperCase();
                  return (
                    <div
                      key={sess.id}
                      onClick={() => handleSelectChatSession(sess)}
                      className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                        isCurr
                          ? 'bg-amber-200/70 border-amber-400'
                          : 'bg-white border-amber-100 hover:border-amber-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-black text-slate-900 truncate">{sess.title}</p>
                        <p className="text-[9px] font-bold text-slate-500">
                          {sessTrack} • {sess.messages.length} mesaj • {formatRelativeTimeTr(sess.updatedAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteChatSession(sess.id, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex-shrink-0"
                        title="Sohbeti Sil"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3 no-scrollbar">
              {messages.map((msg) => {
                const isAi = msg.sender === 'knowza';
                return (
                  <div key={msg.id} className={`flex flex-col ${isAi ? 'items-start' : 'items-end'}`}>
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                        isAi
                          ? 'bg-[#FFF9EB] text-slate-800 border border-amber-200/80 rounded-tl-sm'
                          : 'bg-gradient-to-r from-[#FFB800] to-[#FFA000] text-[#2A1E00] font-bold rounded-tr-sm shadow-xs'
                      }`}
                    >
                      {isAi ? renderRichCoachText(msg.text) : msg.text}
                      {isAi && (
                        <div className="mt-2 pt-1.5 border-t border-amber-200/60 space-y-1.5">
                          {/* Interactive A/B/C/D Answer Buttons when AI asks a Twin Question */}
                          {msg.text.includes('A)') && msg.text.includes('B)') && msg.text.includes('C)') && (
                            <div className="grid grid-cols-4 gap-1.5 pb-1">
                              {(['A', 'B', 'C', 'D'] as const).map((letter) => (
                                <button
                                  key={letter}
                                  type="button"
                                  disabled={isTyping}
                                  onClick={() => handleSendMessage(letter)}
                                  className="py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-black text-xs shadow-2xs active:scale-95 transition"
                                >
                                  {letter} Şıkkı
                                </button>
                              ))}
                            </div>
                          )}

                          <div className="flex items-center justify-between gap-2 text-[10px] font-black text-amber-800 flex-wrap">
                            <span>{msg.cardTip || '🐻 Knowza Koç'}</span>
                            <div className="flex items-center gap-1.5">
                              {!(msg.text.includes('A)') && msg.text.includes('B)')) && (
                                <button
                                  type="button"
                                  disabled={isTyping}
                                  onClick={() => handleSendMessage('Bu konuyu pekiştirmek için bana 1 adet ikiz soru sor!')}
                                  className="px-2 py-0.5 rounded-lg bg-indigo-100 hover:bg-indigo-200 text-indigo-900 inline-flex items-center gap-1"
                                >
                                  <Zap className="w-3 h-3 text-indigo-600" />
                                  <span>🎯 İkiz Soru Sor (+20 XP)</span>
                                </button>
                              )}
                              <button
                                onClick={() => (isSpeaking ? stopSpeaking() : speakText(msg.text))}
                                className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 inline-flex items-center gap-1"
                                title={isSpeaking ? 'Durdur' : 'Sesli Dinle'}
                              >
                                <Volume2 className="w-3 h-3" />
                                <span>{isSpeaking ? 'Durdur' : 'Dinle'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {isTyping && (
                <div className="flex items-center gap-2 text-[11px] font-bold text-amber-700 bg-amber-50 px-3 py-2 rounded-2xl w-fit">
                  <Sparkles className="w-3.5 h-3.5 animate-spin text-amber-500" />
                  <span>{profile.shortName} uzmanı düşünüyor...</span>
                </div>
              )}
              <div ref={chatBottomRef} />
            </div>

            {/* Pending Homework Photo Preview */}
            {pendingImage && (
              <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={pendingImage.previewUrl}
                    alt="Ödev Fotoğrafı"
                    className="w-10 h-10 rounded-xl object-cover border border-amber-300"
                  />
                  <span className="text-[11px] font-black text-slate-700 truncate">
                    📷 Ödev fotoğrafı çözüme hazır
                  </span>
                </div>
                <button
                  onClick={() => setPendingImage(null)}
                  className="p-1 rounded-lg bg-rose-100 text-rose-700"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Live Voice Listening / Status Banner */}
            {(isListening || voiceStatusMsg) && (
              <div
                className={`px-3 py-1.5 border-t text-[11px] font-bold flex items-center justify-between gap-2 ${
                  isListening
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                <span>
                  {isListening
                    ? '🎙️ Dinleniyor... Konuş, bitince otomatik gönderilir!'
                    : `⚠️ ${voiceStatusMsg}`}
                </span>
                {isListening && (
                  <button
                    onClick={() => {
                      stopListenRef.current?.();
                      stopVoiceListening();
                    }}
                    className="px-2 py-0.5 rounded-lg bg-rose-600 text-white text-[10px] font-black"
                  >
                    Durdur
                  </button>
                )}
              </div>
            )}

            {/* Input Bar */}
            <div className="p-2.5 bg-white border-t border-slate-100 flex items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleImagePick}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-9 h-9 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center justify-center flex-shrink-0 transition active:scale-95"
                title="Ödev Fotoğrafı Yükle / Çek"
              >
                <Camera className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={toggleSpeechRecognition}
                className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition active:scale-95 ${
                  isListening
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
                title="Sesli Sor"
              >
                {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>

              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSendMessage();
                }}
                placeholder={`${profile.shortName} sorusu yaz veya 📷 çek...`}
                className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none focus:border-[#FFB800]"
              />

              <button
                type="button"
                onClick={() => handleSendMessage()}
                disabled={isTyping || (!inputText.trim() && !pendingImage)}
                className="w-9 h-9 rounded-xl bg-[#FFB800] hover:brightness-105 disabled:opacity-40 text-[#2A1E00] flex items-center justify-center flex-shrink-0 transition active:scale-95"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 2: NOT / METİN -> OTOMATİK QUIZ & FLASHCARD ================= */}
      {studioTab === 'notes_quiz' && (
        <div className="space-y-3 animate-fade">
          <div className="bg-white rounded-3xl p-4 border border-[#F2E8D5] shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-amber-600" />
                <h3 className="text-xs font-black text-slate-900">
                  Ders Notunu Yapıştır → Kart & Quiz Üret
                </h3>
              </div>
              <button
                onClick={() => {
                  sound.playClick();
                  setNoteInput(profile.sampleNoteText);
                }}
                className="text-[10px] font-black text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full hover:bg-amber-200 transition"
              >
                Örnek {profile.shortName} Notu
              </button>
            </div>

            <textarea
              rows={4}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder={`${profile.sampleNoteTitle} veya kendi defter notunu buraya yapıştır...`}
              className="w-full p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#FFB800]"
            />

            <button
              onClick={handleGenerateFromNotes}
              disabled={isGeneratingNotes}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FFC700] to-[#FFA000] text-[#2A1E00] font-black text-xs shadow-sm border-b-4 border-[#D99000] active:border-b-0 active:translate-y-0.5 transition flex items-center justify-center gap-2"
            >
              <Sparkles className={`w-4 h-4 ${isGeneratingNotes ? 'animate-spin' : ''}`} />
              <span>
                {isGeneratingNotes
                  ? 'Bilgi Kartları & Test Üretiliyor...'
                  : `${profile.shortName} Kartları & Mini Quiz Üret ✨`}
              </span>
            </button>
          </div>

          {/* Interactive Flip Flashcards */}
          {flashcards.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-black text-slate-700 uppercase">
                  🃏 Akıllı Bilgi Kartları (Çevirmek için dokun)
                </span>
                <span className="text-[10px] font-bold text-amber-700">{flashcards.length} Kart</span>
              </div>

              <div className="space-y-2">
                {flashcards.map((card) => {
                  const isFlipped = Boolean(flippedCardIds[card.id]);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setFlippedCardIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }));
                      }}
                      className={`w-full text-left p-4 rounded-2xl border-2 transition-all active:scale-[0.99] ${
                        isFlipped
                          ? 'bg-emerald-50 border-emerald-300 shadow-xs'
                          : 'bg-white border-amber-200 shadow-sm hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span
                          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                            isFlipped ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {isFlipped ? '✅ Cevap & Kural' : '❓ Soru / Kavram'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400">{card.tip}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 leading-relaxed">
                        {isFlipped ? card.back : card.front}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Interactive Generated Quiz */}
          {generatedQuiz.length > 0 && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-black text-slate-700 uppercase">
                  📝 Otomatik Mini Quiz (+15 XP / Doğru)
                </span>
              </div>

              {generatedQuiz.map((q, qIdx) => {
                const picked = quizAnswers[q.id];
                const isAnswered = picked !== undefined;
                return (
                  <div key={q.id} className="bg-white rounded-3xl p-4 border border-[#F2E8D5] shadow-sm space-y-2.5">
                    <p className="text-xs font-black text-slate-900 leading-snug">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="space-y-1.5">
                      {q.options.map((opt, oIdx) => {
                        const isPicked = picked === oIdx;
                        const isCorrect = oIdx === q.correctIndex;
                        let btnStyle = 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-amber-50';
                        if (isAnswered) {
                          if (isCorrect) {
                            btnStyle = 'bg-emerald-100 border-emerald-500 text-emerald-950 font-black';
                          } else if (isPicked) {
                            btnStyle = 'bg-rose-100 border-rose-500 text-rose-950 font-black';
                          } else {
                            btnStyle = 'bg-slate-50 border-slate-200 text-slate-400';
                          }
                        }

                        return (
                          <button
                            key={oIdx}
                            onClick={() => handleAnswerGeneratedQuiz(q.id, oIdx, q.correctIndex)}
                            className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-bold transition flex items-center justify-between gap-2 ${btnStyle}`}
                          >
                            <span>{opt}</span>
                            {isAnswered && isCorrect && <Check className="w-4 h-4 text-emerald-700 flex-shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                    {isAnswered && (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-950">
                        💡 {q.explanation}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 3: GÜNLÜK AKILLI ÖDEV & ÇALIŞMA PLANI ================= */}
      {studioTab === 'study_plan' && (
        <div className="space-y-3 animate-fade">
          <div className="bg-white rounded-3xl p-4 border border-[#F2E8D5] shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-black text-slate-900">
                  {profile.name} • Günlük Akıllı Plan
                </h3>
                <p className="text-[10px] font-bold text-slate-500">
                  Süre ve odak dersini seç, görevleri tamamlayıp XP kazan!
                </p>
              </div>
              <span className="text-xs font-black text-amber-700 bg-amber-100 px-2.5 py-1 rounded-full">
                %{planProgressPct}
              </span>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#FFC700] to-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${planProgressPct}%` }}
              />
            </div>

            {/* Duration Selector */}
            <div className="flex items-center gap-1.5">
              {([1, 2, 4] as const).map((hrs) => (
                <button
                  key={hrs}
                  onClick={() => handleRebuildPlan(hrs, focusSubject)}
                  className={`flex-1 py-2 rounded-xl text-[11px] font-black border transition ${
                    dailyHours === hrs
                      ? 'bg-[#2A1E00] text-amber-300 border-[#2A1E00]'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  ⏱️ {hrs} Saat
                </button>
              ))}
            </div>

            {/* Subject Selector */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {profile.subjects.map((subj) => (
                <button
                  key={subj}
                  onClick={() => handleRebuildPlan(dailyHours, subj)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-black whitespace-nowrap border transition ${
                    focusSubject === subj
                      ? 'bg-amber-100 text-amber-900 border-amber-400'
                      : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          </div>

          {/* Tasks List */}
          <div className="space-y-2">
            {planTasks.map((task) => (
              <button
                key={task.id}
                onClick={() => handleTogglePlanTask(task.id)}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all flex items-center gap-3 ${
                  task.completed
                    ? 'bg-emerald-50/80 border-emerald-300 opacity-85'
                    : 'bg-white border-[#F2E8D5] hover:border-[#FFB800] shadow-xs'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 border-2 transition ${
                    task.completed
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-amber-300 bg-amber-50'
                  }`}
                >
                  {task.completed && <Check className="w-4 h-4 stroke-[3]" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                      {task.tag}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" /> {task.durationMin} dk
                    </span>
                  </div>
                  <p
                    className={`text-xs font-black leading-snug ${
                      task.completed ? 'line-through text-slate-500' : 'text-slate-900'
                    }`}
                  >
                    {task.title}
                  </p>
                </div>

                <span className="text-[10px] font-black text-amber-700 bg-amber-50 px-2 py-1 rounded-xl border border-amber-200 flex-shrink-0">
                  +{task.xpReward} XP
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ================= TAB 4: AI KOÇU EĞİT & KİŞİSELLEŞTİR ================= */}
      {studioTab === 'train_ai' && (
        <div className="space-y-3 animate-fade">
          <div className="bg-white rounded-3xl p-4 border border-[#F2E8D5] shadow-sm space-y-3.5">
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4 text-amber-600" />
              <h3 className="text-xs font-black text-slate-900">
                Knowza Koçunu Kendi Tarzına Göre Ayarla
              </h3>
            </div>

            {/* Teaching Style */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase text-slate-500 block">
                Anlatım & Koçluk Tarzı
              </span>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    {
                      id: 'socratic_tutor' as AiTeachingStyle,
                      title: '🧠 Sokratik Özel Ders Öğretmeni (Önerilen)',
                      desc: 'Konuyu parça parça kavratıp seni konuşturarak ve soru sorarak öğretir.',
                    },
                    {
                      id: 'step_by_step' as AiTeachingStyle,
                      title: '🎓 Sabırlı Öğretmen (Adım Adım)',
                      desc: 'Konuyu hiç bilmeyen birine sıfırdan tane tane anlatır.',
                    },
                    {
                      id: 'fast_tactic' as AiTeachingStyle,
                      title: '⚡ Hızlı Sınav Taktiği & Hap Bilgi',
                      desc: 'Uzun metin yok; direkt net kazandıran kısa formül ve ipucu.',
                    },
                    {
                      id: 'strict_coach' as AiTeachingStyle,
                      title: '🔥 Disiplinli Sınav Koçu',
                      desc: 'Seni zorlar, kontrol soruları sorar ve yüksek tempo kurar.',
                    },
                  ]
                ).map((style) => {
                  const isSel = trainingSettings.teachingStyle === style.id;
                  return (
                    <button
                      key={style.id}
                      onClick={() => {
                        sound.playClick();
                        setTrainingSettings((prev) => ({ ...prev, teachingStyle: style.id }));
                      }}
                      className={`p-2.5 rounded-2xl border text-left transition ${
                        isSel
                          ? 'bg-amber-50 border-[#FFB800] ring-1 ring-[#FFB800]'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <span className="text-xs font-black text-slate-900 block">{style.title}</span>
                      <span className="text-[10px] font-bold text-slate-500 block mt-0.5">{style.desc}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="text-xs font-bold text-slate-800">📐 Formül & Hafıza Kodlaması Ekle</span>
                <input
                  type="checkbox"
                  checked={trainingSettings.includeFormulas}
                  onChange={(e) =>
                    setTrainingSettings((prev) => ({ ...prev, includeFormulas: e.target.checked }))
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                <span className="text-xs font-bold text-slate-800">❓ Her Cevap Sonunda Kontrol Sorusu Sor</span>
                <input
                  type="checkbox"
                  checked={trainingSettings.askFollowUpQuestion}
                  onChange={(e) =>
                    setTrainingSettings((prev) => ({ ...prev, askFollowUpQuestion: e.target.checked }))
                  }
                  className="w-4 h-4 accent-amber-500"
                />
              </label>
            </div>

            {/* Custom Training Instructions */}
            <div className="space-y-1">
              <span className="text-[10px] font-black uppercase text-slate-500 block">
                Özel Eğitim Talimatı (İsteğe Bağlı)
              </span>
              <textarea
                rows={2}
                value={trainingSettings.customInstructions}
                onChange={(e) =>
                  setTrainingSettings((prev) => ({ ...prev, customInstructions: e.target.value }))
                }
                placeholder="Örn: Sayısal problemlerde bana önce ipucu ver, hemen cevabı söyleme."
                className="w-full p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#FFB800]"
              />
            </div>

            {/* Engine Status, Open-Source AI (Gemma 4 / Ollama / mathjs / acorn) & Optional Gemini Key */}
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-[10px] font-black uppercase text-slate-500 block">
                    Aktif Yapay Zeka Motoru
                  </span>
                  <span className="text-xs font-black text-slate-900">{engineBadge.label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowOssInput((v) => !v)}
                    className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[10px] font-black text-emerald-800 inline-flex items-center gap-1"
                  >
                    <Cpu className="w-3 h-3" />
                    <span>{ossUrlDraft ? 'OSS Bağlı' : 'Açık Kaynak AI'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowKeyInput((v) => !v)}
                    className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[10px] font-black text-amber-800 inline-flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{geminiApiKeyDraft ? 'Anahtar Kayıtlı' : 'Gemini Bağla'}</span>
                  </button>
                </div>
              </div>

              <div className="text-[10px] font-bold text-slate-600 bg-white px-2.5 py-2 rounded-xl border border-slate-200/80">
                ✅ Yerleşik Açık Kaynak Modül: <span className="font-mono text-amber-900">mathjs</span> CAS +{' '}
                <span className="font-mono text-amber-900">acorn</span> JS AST + Python/SQL/Dil Hata Analizörü + BM25 Müfredat Motoru
              </div>

              {showOssInput && (
                <div className="space-y-2 pt-1 border-t border-slate-200">
                  <label className="flex items-center justify-between p-2 rounded-xl bg-white border border-slate-200 cursor-pointer">
                    <span className="text-[11px] font-bold text-slate-800">
                      🦙 Gemma 4 Açık Ağırlıklı Model (gemma-4-31b-it)
                    </span>
                    <input
                      type="checkbox"
                      checked={useGemmaDraft}
                      onChange={(e) => setUseGemmaDraft(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600"
                    />
                  </label>
                  <input
                    type="text"
                    value={ossUrlDraft}
                    onChange={(e) => setOssUrlDraft(e.target.value)}
                    placeholder="Ollama / vLLM URL (ör. http://localhost:11434/v1)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-800 outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={ossModelDraft}
                    onChange={(e) => setOssModelDraft(e.target.value)}
                    placeholder="Model adı (ör. qwen2.5:7b-instruct veya gemma3)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-800 outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              {showKeyInput && (
                <div className="space-y-1.5 pt-1 border-t border-slate-200">
                  <input
                    type="password"
                    value={geminiApiKeyDraft}
                    onChange={(e) => setGeminiApiKeyDraft(e.target.value)}
                    placeholder="AIza... (Opsiyonel Gemini 4 / Gemma 4 / 3.8 Live anahtarı)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-mono text-slate-800 outline-none focus:border-[#FFB800]"
                  />
                  <p className="text-[10px] font-medium text-slate-500 leading-snug">
                    Yalnızca bu cihazda yerel olarak saklanır; Gemini 4 Hydrogen, Gemma 4 ve 3.8 Live Sesli Özel Ders aktif olur.
                  </p>
                </div>
              )}
            </div>

            <button
              onClick={handleSaveTraining}
              className="w-full py-3 rounded-2xl bg-[#2A1E00] hover:bg-slate-900 text-amber-300 font-black text-xs transition flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>AI Koç Eğitimini Kaydet</span>
            </button>

            {saveFeedback && (
              <p className="text-center text-xs font-black text-emerald-600 animate-pop">{saveFeedback}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
