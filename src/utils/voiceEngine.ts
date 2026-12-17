// Unified Voice Engine: Gemini 3.8 TTS (Firebase AI + GenAI SDK) + Native Android Google/MediaPlayer Bridge + Web Audio Fallback
import { generateGeminiTtsAudioData } from './geminiService';

export type VoiceGender = 'female' | 'male';

interface NativeVoiceBridge {
  isTtsAvailable?: () => boolean;
  isSpeechRecognitionAvailable?: () => boolean;
  hasMicPermission?: () => boolean;
  ensureMicPermission?: () => void;
  speak?: (text: string, langCode: string, pitch: number, rate: number, callbackId: string) => void;
  playAudioBase64?: (base64Audio: string, callbackId: string) => void;
  stopSpeaking?: () => void;
  startListening?: (langTag: string, callbackId: string) => void;
  stopListening?: () => void;
}

declare global {
  interface Window {
    KnowzaNativeVoice?: NativeVoiceBridge;
    __knowzaNativeTtsDone?: (callbackId: string) => void;
    __knowzaNativeVoicePartial?: (callbackId: string, text: string) => void;
    __knowzaNativeVoiceResult?: (callbackId: string, ok: boolean, text: string, error: string) => void;
    __knowzaMicPermissionResult?: (granted: boolean) => void;
  }
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeCtxSource: AudioBufferSourceNode | null = null;
let activeTtsCallbackId = '';
let activeWebRecognition: any = null;
const ttsMemoryCache = new Map<string, { base64: string; mimeType: string }>();
const pendingTtsDone = new Map<string, () => void>();
const pendingVoiceHandlers = new Map<
  string,
  {
    onPartial?: (text: string) => void;
    onResult: (ok: boolean, text: string, error: string) => void;
  }
>();

if (typeof window !== 'undefined') {
  window.__knowzaNativeTtsDone = (callbackId: string) => {
    const resolve = pendingTtsDone.get(callbackId);
    if (resolve) {
      pendingTtsDone.delete(callbackId);
      resolve();
    }
  };
  window.__knowzaNativeVoicePartial = (callbackId: string, text: string) => {
    const h = pendingVoiceHandlers.get(callbackId);
    if (h?.onPartial && text) h.onPartial(text);
  };
  window.__knowzaNativeVoiceResult = (callbackId: string, ok: boolean, text: string, error: string) => {
    const h = pendingVoiceHandlers.get(callbackId);
    if (h) {
      pendingVoiceHandlers.delete(callbackId);
      h.onResult(ok, text, error);
    }
  };
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' kod örneği ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_#`📸🎯📘🏛️🌍💻✨💡❓•👩👨🎙️🐻🎓🔥⚡📐📅🧪🧬📜🗺️✍️📊🚗🚑🚦🪜🎉🍯🔄🤖🧠]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isNativeVoiceAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = window.KnowzaNativeVoice;
  return Boolean(bridge && (bridge.isSpeechRecognitionAvailable?.() || bridge.isTtsAvailable?.()));
}

export function stopAllCoachSpeech(): void {
  if (activeTtsCallbackId && pendingTtsDone.has(activeTtsCallbackId)) {
    const cb = pendingTtsDone.get(activeTtsCallbackId);
    pendingTtsDone.delete(activeTtsCallbackId);
    cb?.();
  }
  activeTtsCallbackId = '';

  if (activeCtxSource) {
    try {
      activeCtxSource.stop();
      activeCtxSource.disconnect();
    } catch {
      // ignore
    }
    activeCtxSource = null;
  }
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  try {
    window.KnowzaNativeVoice?.stopSpeaking?.();
  } catch {
    // ignore native stop failure
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function speakCoachText(options: {
  text: string;
  lang: 'tr' | 'en';
  voiceGender: VoiceGender;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  stopAllCoachSpeech();
  const cleanText = cleanTextForSpeech(options.text).slice(0, 750);
  if (!cleanText) {
    options.onEnd?.();
    return;
  }

  options.onStart?.();

  // Pre-unlock Web AudioContext synchronously on user tap before async network call
  if (typeof window !== 'undefined') {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      try {
        if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
          sharedAudioCtx = new AudioCtx();
        }
        if (sharedAudioCtx.state === 'suspended') {
          void sharedAudioCtx.resume();
        }
      } catch {
        // ignore audio context unlock errors
      }
    }
  }

  const playBase64ViaNative = (base64: string): Promise<boolean> => {
    const bridge = typeof window !== 'undefined' ? window.KnowzaNativeVoice : undefined;
    if (!bridge?.playAudioBase64) return Promise.resolve(false);
    return new Promise((resolve) => {
      const cbId = `gem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeTtsCallbackId = cbId;
      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        pendingTtsDone.delete(cbId);
        if (activeTtsCallbackId === cbId) activeTtsCallbackId = '';
        resolve(ok);
      };
      const safetyTimer = window.setTimeout(() => done(true), 45000);
      pendingTtsDone.set(cbId, () => {
        window.clearTimeout(safetyTimer);
        done(true);
      });
      try {
        bridge.playAudioBase64!(base64, cbId);
      } catch {
        window.clearTimeout(safetyTimer);
        done(false);
      }
    });
  };

  const playBase64ViaWebAudio = async (base64: string, mimeType: string): Promise<boolean> => {
    try {
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      if (sharedAudioCtx && sharedAudioCtx.state !== 'closed') {
        try {
          if (sharedAudioCtx.state === 'suspended') await sharedAudioCtx.resume();
          const copyBuf = bytes.buffer.slice(0);
          const decoded = await sharedAudioCtx.decodeAudioData(copyBuf);
          return await new Promise<boolean>((resolve) => {
            const src = sharedAudioCtx!.createBufferSource();
            src.buffer = decoded;
            src.connect(sharedAudioCtx!.destination);
            activeCtxSource = src;
            src.onended = () => {
              if (activeCtxSource === src) activeCtxSource = null;
              resolve(true);
            };
            src.start(0);
          });
        } catch {
          // fall through to <audio> element
        }
      }

      const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
      return await playBlobAudio(blob);
    } catch {
      return false;
    }
  };

  const playBlobAudio = (blob: Blob): Promise<boolean> =>
    new Promise((resolve) => {
      if (!blob || blob.size < 100) {
        resolve(false);
        return;
      }
      const objUrl = URL.createObjectURL(blob);
      activeAudioUrl = objUrl;
      const audio = new Audio(objUrl);
      activeAudioEl = audio;
      const finish = (ok: boolean) => {
        if (activeAudioUrl === objUrl) {
          URL.revokeObjectURL(objUrl);
          activeAudioUrl = null;
        }
        if (activeAudioEl === audio) activeAudioEl = null;
        resolve(ok);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      audio.play().catch(() => finish(false));
    });

  // 1. Gemini 3.8 Studio Human Voice (`gemini-3.8-flash-lite-tts` via Firebase AI or API key)
  try {
    const cacheKey = `${options.voiceGender}|${options.lang}|${cleanText}`;
    let audioData = ttsMemoryCache.get(cacheKey) || null;
    if (!audioData) {
      audioData = await generateGeminiTtsAudioData(cleanText, options.voiceGender, options.lang);
      if (audioData) {
        if (ttsMemoryCache.size >= 16) {
          const oldestKey = ttsMemoryCache.keys().next().value;
          if (oldestKey) ttsMemoryCache.delete(oldestKey);
        }
        ttsMemoryCache.set(cacheKey, audioData);
      }
    }
    if (audioData) {
      if (await playBase64ViaNative(audioData.base64)) {
        options.onEnd?.();
        return;
      }
      if (await playBase64ViaWebAudio(audioData.base64, audioData.mimeType)) {
        options.onEnd?.();
        return;
      }
    }
  } catch {
    // Fall through cleanly to backend / Google neural native TTS
  }

  // 2. Optional Node / custom TTS backend (/api/tts)
  const customOrigin = (
    ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_ORIGIN) || ''
  ).trim();
  const isStaticMobile =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'file:' ||
      window.location.hostname.endsWith('github.io') ||
      window.location.port === '4173' ||
      ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
        window.location.port === ''));
  const ttsEndpoint = customOrigin ? `${customOrigin}/api/tts` : isStaticMobile ? '' : '/api/tts';
  if (ttsEndpoint) {
    try {
      const res = await fetch(ttsEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: cleanText, voiceGender: options.voiceGender }),
      });
      if (res.ok) {
        const blob = await res.blob();
        if (await playBlobAudio(blob)) {
          options.onEnd?.();
          return;
        }
      }
    } catch {
      // Fall through to Native Android Google TTS
    }
  }

  // 3. Native Android Google Neural TextToSpeech Bridge
  const bridge = typeof window !== 'undefined' ? window.KnowzaNativeVoice : undefined;
  if (bridge?.speak && bridge.isTtsAvailable?.()) {
    await new Promise<void>((resolve) => {
      const cbId = `tts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      activeTtsCallbackId = cbId;
      const safetyTimer = window.setTimeout(() => {
        if (pendingTtsDone.has(cbId)) {
          pendingTtsDone.delete(cbId);
          resolve();
        }
      }, 28000);
      pendingTtsDone.set(cbId, () => {
        window.clearTimeout(safetyTimer);
        resolve();
      });
      const pitch = options.voiceGender === 'female' ? 1.02 : 0.9;
      bridge.speak!(cleanText, options.lang, pitch, 0.98, cbId);
    });
    activeTtsCallbackId = '';
    options.onEnd?.();
    return;
  }

  // 4. Web Speech Synthesis Fallback
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    await new Promise<void>((resolve) => {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.lang = options.lang === 'en' ? 'en-US' : 'tr-TR';
      utterance.pitch = options.voiceGender === 'female' ? 1.08 : 0.92;
      utterance.rate = 1.0;
      const safetyTimer = window.setTimeout(resolve, 25000);
      utterance.onend = () => {
        window.clearTimeout(safetyTimer);
        resolve();
      };
      utterance.onerror = () => {
        window.clearTimeout(safetyTimer);
        resolve();
      };
      window.speechSynthesis.speak(utterance);
    });
    options.onEnd?.();
    return;
  }

  options.onEnd?.();
}

export function stopVoiceListening(): void {
  try {
    window.KnowzaNativeVoice?.stopListening?.();
  } catch {
    // ignore
  }
  if (activeWebRecognition) {
    try {
      activeWebRecognition.stop();
    } catch {
      // ignore
    }
    activeWebRecognition = null;
  }
}

export function startVoiceListening(options: {
  lang: 'tr' | 'en';
  onPartial?: (text: string) => void;
  onResult: (ok: boolean, text: string, error?: string) => void;
}): () => void {
  stopVoiceListening();
  const langTag = options.lang === 'en' ? 'en-US' : 'tr-TR';
  const bridge = typeof window !== 'undefined' ? window.KnowzaNativeVoice : undefined;

  // Prefer Native Android SpeechRecognizer inside APK when available
  if (bridge?.startListening && bridge.isSpeechRecognitionAvailable?.()) {
    const cbId = `stt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    pendingVoiceHandlers.set(cbId, {
      onPartial: options.onPartial,
      onResult: (ok, text, err) => options.onResult(ok, text, err),
    });
    bridge.startListening(langTag, cbId);
    return () => {
      pendingVoiceHandlers.delete(cbId);
      bridge.stopListening?.();
    };
  }

  const SpeechRecognitionCtor =
    (typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)) ||
    null;

  if (!SpeechRecognitionCtor) {
    options.onResult(false, '', 'unsupported');
    return () => {};
  }

  let finished = false;
  let lastTranscript = '';
  const recognition = new SpeechRecognitionCtor();
  recognition.lang = langTag;
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  activeWebRecognition = recognition;

  recognition.onresult = (event: any) => {
    let combined = '';
    let hasFinal = false;
    for (let i = 0; i < event.results.length; i++) {
      combined += event.results[i][0].transcript;
      if (event.results[i].isFinal) hasFinal = true;
    }
    const cleaned = combined.trim();
    lastTranscript = cleaned;
    if (cleaned) options.onPartial?.(cleaned);
    if (hasFinal && cleaned && !finished) {
      finished = true;
      activeWebRecognition = null;
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      options.onResult(true, cleaned);
    }
  };

  recognition.onerror = (event: any) => {
    if (finished) return;
    finished = true;
    activeWebRecognition = null;
    const code = String(event?.error || 'error');
    if (lastTranscript && code !== 'aborted') {
      options.onResult(true, lastTranscript);
      return;
    }
    options.onResult(false, '', code);
  };

  recognition.onend = () => {
    if (activeWebRecognition === recognition) activeWebRecognition = null;
    if (finished) return;
    finished = true;
    if (lastTranscript) {
      options.onResult(true, lastTranscript);
    } else {
      options.onResult(false, '', 'no_speech');
    }
  };

  try {
    recognition.start();
  } catch {
    finished = true;
    activeWebRecognition = null;
    options.onResult(false, '', 'start_failed');
  }

  return () => {
    finished = true;
    if (activeWebRecognition === recognition) activeWebRecognition = null;
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
