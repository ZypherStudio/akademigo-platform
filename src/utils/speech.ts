// Multi-Language Voice Reader & Pronunciation Scorer (TR, EN, DE, FR, ES, BOS)

export function detectCourseSpeechLang(idOrUnit: string = ''): string {
  const s = idOrUnit.toLowerCase();
  if (s.includes('dil_alm') || s.includes('alm')) return 'de-DE';
  if (s.includes('dil_fra') || s.includes('fra')) return 'fr-FR';
  if (s.includes('dil_isp') || s.includes('isp')) return 'es-ES';
  if (s.includes('dil_bos') || s.includes('bos')) return 'hr-HR';
  if (s.includes('dil') || s.includes('eng')) return 'en-US';
  return 'tr-TR';
}

export const speakText = (text: string, lang: string = 'tr-TR', rate: number = 1.0) => {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }

  window.speechSynthesis.cancel();

  const cleanText = text.replace(/[*_#`~[\]]/g, ' ').trim();
  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = lang;
  utterance.rate = Math.max(0.5, Math.min(1.4, rate));
  utterance.pitch = 1.03;

  const voices = window.speechSynthesis.getVoices();
  const prefix = lang.slice(0, 2).toLowerCase();
  const matchingVoice =
    voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matchingVoice) {
    utterance.voice = matchingVoice;
  }

  window.speechSynthesis.speak(utterance);
};

export const stopSpeech = () => {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
};

function normalizeSpeechToken(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/ı/g, 'i')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function scorePronunciation(
  spoken: string,
  target: string
): {
  score: number;
  passed: boolean;
  wordMatches: { word: string; matched: boolean }[];
} {
  const rawTargetWords = target.trim().split(/\s+/).filter(Boolean);
  const spokenTokens = normalizeSpeechToken(spoken).split(' ').filter(Boolean);

  let matchedCount = 0;
  const wordMatches = rawTargetWords.map((rawWord) => {
    const cleanTargetWord = normalizeSpeechToken(rawWord);
    const matched =
      cleanTargetWord.length > 0 &&
      spokenTokens.some(
        (tok) =>
          tok === cleanTargetWord ||
          (cleanTargetWord.length >= 4 && (tok.includes(cleanTargetWord) || cleanTargetWord.includes(tok)))
      );
    if (matched) matchedCount++;
    return { word: rawWord, matched };
  });

  const score = rawTargetWords.length > 0 ? Math.round((matchedCount / rawTargetWords.length) * 100) : 0;
  return {
    score,
    passed: score >= 65 || (rawTargetWords.length <= 3 && matchedCount >= Math.max(1, rawTargetWords.length - 1)),
    wordMatches,
  };
}
