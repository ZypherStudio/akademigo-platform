// Persistent Multi-Session Chat History & Live Lesson Transcript Store for Knowza AI Coach
import type { AiChatMessage } from '../types';
import type { AiTrackId } from './geminiService';

export interface AiChatSession {
  id: string;
  track: AiTrackId;
  title: string;
  createdAt: number;
  updatedAt: number;
  interactionId?: string;
  messages: AiChatMessage[];
}

export interface LiveTranscriptItem {
  id: string;
  speaker: 'user' | 'coach';
  text: string;
  timestamp?: number;
}

const CHAT_SESSIONS_KEY = 'knowza_ai_chat_sessions_v1';
const ACTIVE_SESSION_KEY = 'knowza_ai_active_session_v1';
const LIVE_TRANSCRIPTS_KEY = 'knowza_ai_live_history_v1';
const MAX_SESSIONS = 28;
const MAX_MESSAGES_PER_SESSION = 60;

export function makeSessionTitle(firstUserMessage: string, fallbackTrackName: string): string {
  const clean = firstUserMessage
    .replace(/\[📷 Görsel Eklendi\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return `${fallbackTrackName} Sohbeti`;
  return clean.length > 42 ? `${clean.slice(0, 40)}…` : clean;
}

export function loadChatSessions(): AiChatSession[] {
  try {
    const raw = localStorage.getItem(CHAT_SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => s && typeof s.id === 'string' && Array.isArray(s.messages))
      .sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
  } catch {
    return [];
  }
}

export function saveChatSessions(sessions: AiChatSession[]): AiChatSession[] {
  const trimmed = [...sessions]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, MAX_SESSIONS)
    .map((s) => ({
      ...s,
      messages: s.messages.slice(-MAX_MESSAGES_PER_SESSION),
    }));
  try {
    localStorage.setItem(CHAT_SESSIONS_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore storage quota errors cleanly
  }
  return trimmed;
}

export function upsertChatSession(session: AiChatSession): AiChatSession[] {
  const existing = loadChatSessions().filter((s) => s.id !== session.id);
  return saveChatSessions([session, ...existing]);
}

export function deleteChatSession(sessionId: string): AiChatSession[] {
  const next = loadChatSessions().filter((s) => s.id !== sessionId);
  return saveChatSessions(next);
}

export function getActiveChatSessionId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setActiveChatSessionId(sessionId: string): void {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, sessionId);
  } catch {
    // ignore
  }
}

export function loadLiveTranscripts(track: AiTrackId): LiveTranscriptItem[] {
  try {
    const raw = localStorage.getItem(`${LIVE_TRANSCRIPTS_KEY}_${track}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
}

export function saveLiveTranscripts(track: AiTrackId, items: LiveTranscriptItem[]): void {
  try {
    localStorage.setItem(`${LIVE_TRANSCRIPTS_KEY}_${track}`, JSON.stringify(items.slice(-30)));
  } catch {
    // ignore
  }
}

export function formatRelativeTimeTr(ts: number): string {
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Az önce';
  if (diffMin < 60) return `${diffMin} dk önce`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} sa önce`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} gün önce`;
}
