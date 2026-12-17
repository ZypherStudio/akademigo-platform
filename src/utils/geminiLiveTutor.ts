// Bidirectional Real-Time Voice Private Tutor powered by Gemini 3.8 Live WebSocket API & Firebase AI Logic
import {
  AudioTranscriptionConfigMode,
  GoogleGenAI,
  Modality,
  type LiveServerMessage,
} from '@google/genai';
import { getAI, getLiveGenerativeModel, GoogleAIBackend, ResponseModality } from 'firebase/ai';
import { getFirebaseAppInstance } from './firebaseClient';
import {
  buildSpokenTutorInstruction,
  resolveGeminiApiKey,
  type AiTrackId,
} from './geminiService';
import type { VoiceGender } from './voiceEngine';

export type LiveTutorState = 'idle' | 'connecting' | 'listening' | 'speaking' | 'error';

export interface LiveTutorCallbacks {
  onStateChange: (state: LiveTutorState, statusLabel?: string) => void;
  onUserTranscript: (text: string) => void;
  onModelTranscript: (text: string) => void;
  onError: (message: string) => void;
}

export interface LiveTutorController {
  stop: () => Promise<void>;
  sendTextTurn: (text: string) => void;
}

function downsampleTo16kPcmBase64(input: Float32Array, sourceSampleRate: number): string {
  const targetRate = 16000;
  const ratio = sourceSampleRate / targetRate;
  const outputLen = Math.max(1, Math.round(input.length / ratio));
  const pcm16 = new Int16Array(outputLen);
  for (let i = 0; i < outputLen; i++) {
    const idx = Math.min(input.length - 1, Math.floor(i * ratio));
    const clamped = Math.max(-1, Math.min(1, input[idx]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decodeBase64ToFloat32Pcm24k(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLen = binary.length;
  const bytes = new Uint8Array(byteLen);
  for (let i = 0; i < byteLen; i++) bytes[i] = binary.charCodeAt(i);
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 0x8000;
  return float32;
}

/** Check if real-time Live API WebSocket should be attempted (either custom Gemini key or Firebase AI Logic) */
export function hasGeminiLiveCredentials(): boolean {
  return Boolean(resolveGeminiApiKey() || getFirebaseAppInstance());
}

/**
 * Connects to Gemini 3.8 Live (`gemini-3.8-live`) over `@google/genai` with full-duplex 16kHz mic input,
 * 24kHz PCM audio output queue, barge-in interruption handling, and smart Turkish/English transcripts.
 * If no Gemini API key is configured, falls back to Firebase AI Logic Live session if enabled in Console.
 */
export async function startGeminiLiveTutorSession(options: {
  track: AiTrackId;
  lessonFocus: string;
  voiceGender: VoiceGender;
  callbacks: LiveTutorCallbacks;
}): Promise<LiveTutorController> {
  const { track, lessonFocus, voiceGender, callbacks } = options;
  callbacks.onStateChange('connecting', 'Canlı özel ders odası açılıyor...');

  const systemText = buildSpokenTutorInstruction(track, lessonFocus);
  const apiKey = resolveGeminiApiKey();

  // Ensure Android native mic permission first if inside APK
  if (typeof window !== 'undefined' && window.KnowzaNativeVoice?.hasMicPermission) {
    if (!window.KnowzaNativeVoice.hasMicPermission()) {
      const granted = await new Promise<boolean>((resolve) => {
        const prev = window.__knowzaMicPermissionResult;
        const timer = window.setTimeout(() => {
          window.__knowzaMicPermissionResult = prev;
          resolve(false);
        }, 12000);
        window.__knowzaMicPermissionResult = (ok: boolean) => {
          window.clearTimeout(timer);
          window.__knowzaMicPermissionResult = prev;
          resolve(Boolean(ok));
        };
        window.KnowzaNativeVoice?.ensureMicPermission?.();
      });
      if (!granted) {
        callbacks.onStateChange('error');
        callbacks.onError('Mikrofon izni verilmedi. Lütfen uygulama ayarlarından mikrofon iznini aç.');
        throw new Error('mic_permission_denied');
      }
    }
  }

  let closed = false;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let processor: ScriptProcessorNode | null = null;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let activeSession: any = null;
  const activeAudioSources = new Set<AudioBufferSourceNode>();
  let nextPlayTime = 0;
  let pendingUserText = '';
  let pendingModelText = '';

  const clearAudioQueue = () => {
    activeAudioSources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
    });
    activeAudioSources.clear();
    if (audioCtx) nextPlayTime = audioCtx.currentTime;
  };

  const enqueuePcm24kAudio = (base64Audio: string) => {
    if (!audioCtx || closed) return;
    try {
      const samples = decodeBase64ToFloat32Pcm24k(base64Audio);
      if (samples.length === 0) return;
      const buffer = audioCtx.createBuffer(1, samples.length, 24000);
      buffer.copyToChannel(new Float32Array(samples), 0);
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(audioCtx.destination);
      const now = audioCtx.currentTime;
      const startAt = Math.max(now + 0.02, nextPlayTime);
      nextPlayTime = startAt + buffer.duration;
      activeAudioSources.add(src);
      callbacks.onStateChange('speaking', 'Knowza Koç anlatıyor...');
      src.onended = () => {
        activeAudioSources.delete(src);
        if (activeAudioSources.size === 0 && !closed) {
          callbacks.onStateChange('listening', 'Seni dinliyorum, konuşabilirsin...');
        }
      };
      src.start(startAt);
    } catch {
      // skip malformed chunk
    }
  };

  const cleanup = async () => {
    if (closed) return;
    closed = true;
    clearAudioQueue();
    try {
      processor?.disconnect();
      sourceNode?.disconnect();
    } catch {
      // ignore
    }
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      try {
        await audioCtx.close();
      } catch {
        // ignore
      }
    }
    try {
      activeSession?.sendRealtimeInput?.({ audioStreamEnd: true });
      activeSession?.close?.();
    } catch {
      // ignore
    }
    callbacks.onStateChange('idle');
  };

  try {
    if (!navigator?.mediaDevices?.getUserMedia) {
      throw new Error('Bu cihaz canlı mikrofon akışını desteklemiyor.');
    }

    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtx();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    if (apiKey) {
      const ai = new GoogleGenAI({ apiKey });
      activeSession = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceGender === 'male' ? 'Puck' : 'Kore' },
            },
          },
          enableAffectiveDialog: true,
          inputAudioTranscription: { mode: AudioTranscriptionConfigMode.SMART },
          outputAudioTranscription: {},
          systemInstruction: { parts: [{ text: systemText }] },
        },
        callbacks: {
          onopen: () => {
            if (!closed) {
              callbacks.onStateChange('listening', 'Gemini 3.8 Live bağlandı — Konuşabilirsin!');
            }
          },
          onmessage: (msg: LiveServerMessage) => {
            const content = msg.serverContent;
            if (!content) return;
            if (content.interrupted) {
              clearAudioQueue();
              callbacks.onStateChange('listening', 'Sözün alındı — dinliyorum...');
            }
            if (content.modelTurn?.parts) {
              for (const part of content.modelTurn.parts) {
                if (part.inlineData?.data) {
                  enqueuePcm24kAudio(part.inlineData.data);
                }
              }
            }
            if (content.inputTranscription?.text) {
              pendingUserText = `${pendingUserText} ${content.inputTranscription.text}`.trim();
              if (content.inputTranscription.finished !== false) {
                callbacks.onUserTranscript(pendingUserText);
                pendingUserText = '';
              }
            }
            if (content.outputTranscription?.text) {
              pendingModelText = `${pendingModelText} ${content.outputTranscription.text}`.trim();
            }
            if (content.turnComplete && pendingModelText) {
              callbacks.onModelTranscript(pendingModelText);
              pendingModelText = '';
            }
          },
          onerror: (err: ErrorEvent) => {
            callbacks.onError(err?.message || 'Canlı bağlantı kesildi.');
            void cleanup();
          },
          onclose: () => {
            void cleanup();
          },
        },
      });

      // Stream 16kHz PCM microphone audio chunks to Gemini 3.8 Live
      sourceNode = audioCtx.createMediaStreamSource(stream);
      processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (evt) => {
        if (closed || !activeSession) return;
        const inputData = evt.inputBuffer.getChannelData(0);
        const base64Pcm = downsampleTo16kPcmBase64(inputData, audioCtx!.sampleRate);
        try {
          activeSession.sendRealtimeInput({
            audio: { data: base64Pcm, mimeType: 'audio/pcm;rate=16000' },
          });
        } catch {
          // ignore transient frame error
        }
      };
      sourceNode.connect(processor);
      processor.connect(audioCtx.destination);

      // Greet immediately to start the private lesson dialogue
      activeSession.sendRealtimeInput({
        text: `Merhaba! ${lessonFocus || 'Seçili sınavım'} konusunda benimle sesli özel ders başlat. Kısa bir merhaba de ve ilk soruyu sor.`,
      });

      return {
        stop: cleanup,
        sendTextTurn: (text: string) => {
          if (!closed && activeSession && text.trim()) {
            activeSession.sendRealtimeInput({ text: text.trim() });
          }
        },
      };
    }

    // Fallback: Firebase AI Logic Live Generative Model (`gemini-3.8-live`) without client secret
    const app = getFirebaseAppInstance();
    if (app) {
      const fbAi = getAI(app, { backend: new GoogleAIBackend() });
      const liveModel = getLiveGenerativeModel(fbAi, {
        model: 'gemini-3.8-live',
        generationConfig: {
          responseModalities: [ResponseModality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: voiceGender === 'male' ? 'Puck' : 'Aoede' },
            },
          },
        },
        systemInstruction: systemText,
      });
      const fbSession = await liveModel.connect();
      activeSession = fbSession;

      const receiveLoop = async () => {
        try {
          for await (const msg of fbSession.receive()) {
            if (closed) break;
            if (msg.type === 'serverContent') {
              const parts = msg.modelTurn?.parts || [];
              for (const p of parts) {
                if ('inlineData' in p && p.inlineData?.data) {
                  enqueuePcm24kAudio(p.inlineData.data);
                }
                if ('text' in p && p.text) {
                  callbacks.onModelTranscript(p.text);
                }
              }
            }
          }
        } catch {
          // stream ended
        }
      };
      void receiveLoop();

      sourceNode = audioCtx.createMediaStreamSource(stream);
      processor = audioCtx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = (evt) => {
        if (closed) return;
        const base64Pcm = downsampleTo16kPcmBase64(evt.inputBuffer.getChannelData(0), audioCtx!.sampleRate);
        try {
          void fbSession.sendAudioRealtime({ data: base64Pcm, mimeType: 'audio/pcm;rate=16000' });
        } catch {
          // ignore
        }
      };
      sourceNode.connect(processor);
      processor.connect(audioCtx.destination);
      callbacks.onStateChange('listening', 'Firebase Live Sesli Ders Aktif — Konuşabilirsin!');
      await fbSession.send(
        `Merhaba! ${lessonFocus || 'Bu konu'} hakkında benimle sesli özel ders başlat.`,
        true
      );

      return {
        stop: cleanup,
        sendTextTurn: (text: string) => {
          if (!closed && text.trim()) {
            void fbSession.send(text.trim(), true);
          }
        },
      };
    }

    throw new Error('live_unavailable');
  } catch (err) {
    await cleanup();
    throw err;
  }
}
