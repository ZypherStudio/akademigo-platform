// Open-Source AI Module for Knowza:
// - CAS Symbolic Engine (mathjs Apache-2.0)
// - JavaScript AST & Multi-Language Bug Detector (acorn MIT + Python/SQL Diagnostics)
// - Turkish & English Mistake Analyzer
// - Typo-Tolerant BM25 Curriculum Retriever over Knowza's Verified Exam Library
// - Optional Self-Hosted Open-Source LLM Connector (Ollama / vLLM / LM Studio / OpenRouter)
import * as acorn from 'acorn';
import { create, all } from 'mathjs';
import { STUDY_FLASHCARDS, STUDY_TOPIC_GUIDES } from '../data/studyLibraryData';
import type { AiTrackId } from './geminiService';

const math = create(all, {});

export const OSS_LLM_URL_STORAGE = 'knowza_oss_llm_url';
export const OSS_LLM_MODEL_STORAGE = 'knowza_oss_llm_model';
export const GEMMA_ENABLED_STORAGE = 'knowza_use_gemma_open_weights';

export function getOpenSourceLlmConfig(): { url: string; model: string; useGemmaOpenWeights: boolean } {
  const envMeta = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env || {});
  const storedUrl =
    typeof localStorage !== 'undefined' ? (localStorage.getItem(OSS_LLM_URL_STORAGE) || '').trim() : '';
  const storedModel =
    typeof localStorage !== 'undefined' ? (localStorage.getItem(OSS_LLM_MODEL_STORAGE) || '').trim() : '';
  const useGemma =
    typeof localStorage !== 'undefined' ? localStorage.getItem(GEMMA_ENABLED_STORAGE) === 'true' : false;

  return {
    url: storedUrl || (envMeta.VITE_OSS_LLM_URL || '').trim(),
    model: storedModel || (envMeta.VITE_OSS_LLM_MODEL || '').trim() || 'qwen2.5:7b-instruct',
    useGemmaOpenWeights: useGemma,
  };
}

/** Call a self-hosted / local Open-Source LLM (Ollama, LM Studio, vLLM OpenAI-compatible API). */
export async function askOpenSourceEndpoint(
  userText: string,
  systemInstruction: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[] = []
): Promise<{ text: string; model: string } | null> {
  const cfg = getOpenSourceLlmConfig();
  if (!cfg.url) return null;

  const base = cfg.url.replace(/\/+$/, '');
  const endpoint = base.endsWith('/chat/completions')
    ? base
    : base.endsWith('/v1')
      ? `${base}/chat/completions`
      : `${base}/v1/chat/completions`;

  const messages = [
    { role: 'system', content: systemInstruction },
    ...history.slice(-6).map((m) => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: m.parts.map((p) => p.text).join(' ').slice(0, 1500),
    })),
    { role: 'user', content: userText },
  ];

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: 0.3,
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const reply = data?.choices?.[0]?.message?.content?.trim();
    if (!reply) return null;
    return { text: reply, model: cfg.model };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/** Normalize Turkish/ASCII text into search tokens for fuzzy BM25 matching. */
function normalizeTokens(text: string): string[] {
  const trMap: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    i: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
    â: 'a',
    î: 'i',
  };
  return text
    .toLowerCase()
    .replace(/[çğıiöşüâî]/g, (ch) => trMap[ch] || ch)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/** Fuzzy character-bigram Dice similarity for catching user typos (e.g. "algortima" -> "algoritma"). */
function diceSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 3 || b.length < 3) return 0;
  const bigramsA = new Set<string>();
  for (let i = 0; i < a.length - 1; i++) bigramsA.add(a.slice(i, i + 2));
  let hits = 0;
  for (let i = 0; i < b.length - 1; i++) {
    if (bigramsA.has(b.slice(i, i + 2))) hits++;
  }
  return (2 * hits) / (a.length + b.length - 2);
}

function mapCourseCategoryToTrack(cat: string): AiTrackId {
  if (cat === 'satranc') return 'satranc';
  if (cat === 'lgs' || cat === 'kpss' || cat === 'ehliyet' || cat === 'kodlama') return cat;
  if (cat.startsWith('dil')) return 'dil';
  return 'yks';
}

interface CurriculumDoc {
  track: AiTrackId;
  tokens: string[];
  formattedReply: string;
}

let cachedCurriculumDocs: CurriculumDoc[] | null = null;

function getCurriculumDocs(): CurriculumDoc[] {
  if (cachedCurriculumDocs) return cachedCurriculumDocs;
  const docs: CurriculumDoc[] = [];

  for (const guide of STUDY_TOPIC_GUIDES) {
    const raw = `${guide.title} ${guide.subjectTag} ${guide.coreSummary} ${guide.goldenFormulas.join(' ')} ${guide.examTrap}`;
    docs.push({
      track: mapCourseCategoryToTrack(guide.category),
      tokens: normalizeTokens(raw),
      formattedReply:
        `📘 **${guide.title}** *(${guide.subjectTag})*\n\n` +
        `${guide.coreSummary}\n\n` +
        `🔑 **Altın Kurallar:**\n${guide.goldenFormulas.slice(0, 3).map((f) => `• ${f}`).join('\n')}\n\n` +
        `⚠️ **${guide.examTrap}**\n\n` +
        `📝 **Örnek:** ${guide.solvedExample.question}\n➡️ *Çözüm:* ${guide.solvedExample.solution} (**${guide.solvedExample.answer}**)`,
    });
  }

  for (const card of STUDY_FLASHCARDS) {
    const raw = `${card.subject} ${card.front} ${card.back} ${card.memoryTip}`;
    docs.push({
      track: mapCourseCategoryToTrack(card.category),
      tokens: normalizeTokens(raw),
      formattedReply:
        `🃏 **${card.subject} — Akıllı Bilgi Notu:**\n\n` +
        `**Soru / Konu:** ${card.front}\n` +
        `✅ **Cevap:** ${card.back}\n\n` +
        `💡 *İpucu: ${card.memoryTip}*`,
    });
  }

  cachedCurriculumDocs = docs;
  return docs;
}

/** Open-Source BM25 + Fuzzy Typo-Tolerant Search over Knowza's curated study library. */
export function searchCurriculumBm25(queryText: string, track: AiTrackId): string | null {
  const casualChatPattern = /\b(merhaba|selam|naber|nasılsın|nasilsin|slm|sa|sohbet|konuşalım|konusalim|kimsin|canım sık|canim sik|moralim|iyiyim|kötüyüm|napıyorsun|ne haber)\b/i;
  if (casualChatPattern.test(queryText)) return null;

  const stopWords = new Set(['nedir', 'nasil', 'neden', 'kac', 'olan', 'ile', 've', 'icin', 'bir', 'bu', 'su', 'o', 'mi', 'mu', 'mü', 'mı', 'bana', 'anlat', 'acikla', 'ozetle', 'soru', 'merhaba', 'selam', 'lutfen', 'evet', 'hayir', 'tamam']);
  const qTokens = normalizeTokens(queryText).filter((t) => !stopWords.has(t));
  if (qTokens.length === 0) return null;

  const docs = getCurriculumDocs();
  let bestScore = 0;
  let bestDoc: CurriculumDoc | null = null;

  for (const doc of docs) {
    let score = 0;
    let semanticMatches = 0;

    for (const qt of qTokens) {
      let bestTokMatch = 0;
      for (const dt of doc.tokens) {
        if (dt === qt) {
          bestTokMatch = 1;
          break;
        }
        if (qt.length >= 4 && (dt.includes(qt) || qt.includes(dt))) {
          bestTokMatch = Math.max(bestTokMatch, 0.82);
        } else if (qt.length >= 5) {
          const sim = diceSimilarity(qt, dt);
          if (sim >= 0.82) bestTokMatch = Math.max(bestTokMatch, sim * 0.8);
        }
      }
      if (bestTokMatch > 0) {
        semanticMatches++;
        score += bestTokMatch * (qt.length >= 5 ? 1.5 : 1.0);
      }
    }

    if (semanticMatches > 0 && doc.track === track) {
      score += 0.45;
    }

    if (semanticMatches > 0 && score > bestScore) {
      bestScore = score;
      bestDoc = doc;
    }
  }

  // Require meaningful overlap so we never return an unrelated doc
  if (bestDoc && bestScore >= 2.2) {
    return bestDoc.formattedReply;
  }
  return null;
}

/** Symbolic calculus & scientific evaluation powered by open-source `mathjs`. */
export function evaluateSymbolicWithMathJs(raw: string): string | null {
  const norm = raw
    .replace(/(\d),(\d)/g, '$1.$2')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/π/g, 'pi')
    .trim();

  // Symbolic derivative for general expressions including trig/exp/log: e.g. "sin(x^2) + 3x türevi"
  if (/(türev|turev|derivative|d\/dx)/i.test(norm)) {
    const cleaned = norm
      .replace(/[?!,;]+/g, ' ')
      .replace(/^(?:f\(x\)\s*=|y\s*=)\s*/i, '')
      .replace(/(?:fonksiyonunun|ifadesinin|türevi|turevi|türevini|turevini|türev|turev|derivative|d\/dx|hesapla|nedir|kaçtır|kactir|kaç|bul|al|noktasındaki|değeri)\b/gi, ' ')
      .trim();
    const exprMatch = cleaned.match(/([a-zA-Z0-9_+\-*/^().\s]+?)(?=\s*(?:x\s*=|$))/i);
    if (exprMatch) {
      const candidate = exprMatch[1]
        .replace(/(\d)(x)/gi, '$1*$2')
        .replace(/\s+/g, ' ')
        .trim();
      if (candidate && /x/i.test(candidate) && candidate.length <= 60) {
        try {
          const deriv = math.derivative(candidate, 'x');
          const simplified = math.simplify(deriv);
          const evalMatch = norm.match(/x\s*=\s*(-?\d+(?:\.\d+)?)/i);
          let valLine = '';
          if (evalMatch) {
            const xNum = Number(evalMatch[1]);
            const atVal = deriv.evaluate({ x: xNum });
            if (typeof atVal === 'number' && Number.isFinite(atVal)) {
              valLine = `\n3. \`x = ${xNum}\` noktasındaki değer: \`f'(${xNum}) = ${Number(atVal.toFixed(4))}\``;
            }
          }
          return (
            `📈 **Adım Adım Türev Çözümü:**\n\n` +
            `Fonksiyon: \`f(x) = ${candidate}\`\n` +
            `1. Sembolik türev: \`f'(x) = ${deriv.toString()}\`\n` +
            `2. Sadeleştirilmiş hali: \`f'(x) = ${simplified.toString()}\`${valLine}`
          );
        } catch {
          // Fall through if natural language didn't extract clean expression
        }
      }
    }
  }

  // Symbolic algebraic simplification: e.g. "2*x + 3*x + 5 - 2 sadeleştir"
  if (/(sadeleştir|sadelestir|en sade|simplify|düzenle)/i.test(norm) && !/[=]/.test(norm)) {
    const cleaned = norm
      .replace(/[?!,;]+/g, ' ')
      .replace(/(?:ifadesini|ifadenin|ifadesinin|cebir|cebirsel|sadeleştir|sadelestir|en sade|hali|halini|simplify|düzenle|nedir|bul)/gi, ' ')
      .replace(/(\d)([a-zA-Z])/g, '$1*$2')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 3 && cleaned.length <= 60 && /[+\-*/^]/.test(cleaned)) {
      try {
        const simplified = math.simplify(cleaned).toString();
        return (
          `🧮 **Cebirsel Sadeleştirme:**\n\n` +
          `İfade: \`${cleaned}\`\n` +
          `✅ **En Sade Hali:** \`${simplified}\``
        );
      } catch {
        // Ignore unparseable natural language
      }
    }
  }

  // Scientific & combinatoric expression: sin/cos/tan/log/sqrt/factorial/combinations/permutations
  if (
    (/\b(sin|cos|tan|log|log10|sqrt|factorial|abs|combinations|permutations)\b/i.test(norm) ||
      /[CP]\(\s*\d+\s*,\s*\d+\s*\)|\d+!/.test(norm)) &&
    !/[=]/.test(norm)
  ) {
    const cleaned = norm
      .replace(/[?;]+/g, ' ')
      .replace(/(^|\s)!(?=\s|$)/g, ' ')
      .replace(/\bC\(\s*(\d+)\s*,\s*(\d+)\s*\)/g, 'combinations($1, $2)')
      .replace(/\bP\(\s*(\d+)\s*,\s*(\d+)\s*\)/g, 'permutations($1, $2)')
      .replace(/(?:kaçtır|kactir|kaç|nedir|hesapla|çöz|coz|sonucu|değeri)\b/gi, ' ')
      .replace(/(\d+)\s*derece/gi, '$1 deg')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 2 && cleaned.length <= 70) {
      try {
        const evaluated = math.evaluate(cleaned);
        if (typeof evaluated === 'number' && Number.isFinite(evaluated)) {
          const formatted = Number.isInteger(evaluated) ? String(evaluated) : Number(evaluated.toFixed(4)).toString();
          return (
            `🧮 **Bilimsel Matematik Çözümü:**\n\n` +
            `İfade: \`${cleaned}\`\n` +
            `✅ **Sonuç:** **${formatted}**`
          );
        }
      } catch {
        // Ignore unparseable natural language
      }
    }
  }

  return null;
}

// ── Mistake, Code Bug, Grammar & Logic Error Detection Engine ────────────────

interface MistakeEntry {
  wrong: RegExp;
  wrongLabel: string;
  fixed: string;
  rule: string;
}

const TURKISH_SPELLING_MISTAKES: MistakeEntry[] = [
  { wrong: /\bherkez\b/i, wrongLabel: 'herkez', fixed: 'herkes', rule: 'Türkçede kelimenin doğrusu **herkes**tir (sonu "z" ile değil "s" ile biter).' },
  { wrong: /\byanlız\b/i, wrongLabel: 'yanlız', fixed: 'yalnız', rule: 'Kökeni "yalın" olduğu için **yalnız** yazılır ("l" harfi "n"den önce gelir).' },
  { wrong: /\byalnış\b/i, wrongLabel: 'yalnış', fixed: 'yanlış', rule: 'Kökeni "yanılmak" olduğu için **yanlış** yazılır ("n" harfi "l"den önce gelir).' },
  { wrong: /\bherşey\b/i, wrongLabel: 'herşey', fixed: 'her şey', rule: '"Şey" sözcüğü Türkçede **her zaman ayrı** yazılır (*her şey, bir şey, çok şey*).' },
  { wrong: /\bbirşey\b/i, wrongLabel: 'birşey', fixed: 'bir şey', rule: '"Şey" sözcüğü her zaman ayrı yazılır (**bir şey**).' },
  { wrong: /\bbir çok\b/i, wrongLabel: 'bir çok', fixed: 'birçok', rule: '"Birçok", "birkaç", "hiçbir" belgisiz sıfatları **bitişik** yazılır ("pek çok" ise ayrıdır!).' },
  { wrong: /\bhiç bir\b/i, wrongLabel: 'hiç bir', fixed: 'hiçbir', rule: '"Hiçbir" sözcüğü **bitişik** yazılır.' },
  { wrong: /\bpekçok\b/i, wrongLabel: 'pekçok', fixed: 'pek çok', rule: '"Pek çok" sözcüğü **ayrı** yazılır ("birçok" ile karıştırma!).' },
  { wrong: /\bsağol\b/i, wrongLabel: 'sağol', fixed: 'sağ ol', rule: 'TDK kurallarına göre **sağ ol** ve **hoşça kal** **ayrı** yazılır.' },
  { wrong: /\bhoşçakal\b/i, wrongLabel: 'hoşçakal', fixed: 'hoşça kal', rule: '**Hoşça kal** ayrı yazılır.' },
  { wrong: /\borjinal\b/i, wrongLabel: 'orjinal', fixed: 'orijinal', rule: 'Doğru yazımı **orijinal**dir (ilk iki hecede "i" vardır).' },
  { wrong: /\bşarz\b/i, wrongLabel: 'şarz', fixed: 'şarj', rule: 'Doğru yazımı **şarj**dır ("z" değil "j" ile biter).' },
  { wrong: /\bmatamatik\b/i, wrongLabel: 'matamatik', fixed: 'matematik', rule: 'Doğru yazımı **matematik**tir.' },
  { wrong: /\bpiskoloji\b/i, wrongLabel: 'piskoloji', fixed: 'psikoloji', rule: 'Doğru yazımı **psikoloji**dir.' },
  { wrong: /\beylence\b/i, wrongLabel: 'eylence', fixed: 'eğlence', rule: 'Doğru yazımı yumuşak g ile **eğlence**dir.' },
  { wrong: /\btraş\b/i, wrongLabel: 'traş', fixed: 'tıraş', rule: 'TDK kuralına göre arada "ı" vardır: **tıraş**.' },
  { wrong: /\bhalbu\s*ki\b/i, wrongLabel: 'halbu ki', fixed: 'halbuki', rule: '**Halbuki** kalıplaştığı için **bitişik** yazılır (SOMBAHÇEMİ kodlaması).' },
  { wrong: /\böyleki\b/i, wrongLabel: 'öyleki', fixed: 'öyle ki', rule: '**Öyle ki** bağlacı her zaman **ayrı** yazılır.' },
  { wrong: /\bdokuman\b/i, wrongLabel: 'dokuman', fixed: 'doküman', rule: 'Doğru yazımı **doküman**dır ("ü" harfiyle).' },
  { wrong: /\b(ama\s+sende|sende\s+(?:gel|git|yap|oku|çalış|bak|yaz|ol|mi))\b/i, wrongLabel: 'sende ... (bağlaç)', fixed: 'sen de', rule: 'Cümleden çıkarıldığında anlam bozulmuyorsa **"de" bağlaçtır** ve her zaman **ayrı** yazılır (**sen de**).' },
  { wrong: /\b(bende\s+(?:bilmiyorum|geliyorum|gideceğim|yaptım|varım|mi))\b/i, wrongLabel: 'bende ... (bağlaç)', fixed: 'ben de', rule: '"Dahi / bile" anlamındaki **"de"** bağlacı mutlaka **ayrı** yazılır (**ben de**).' },
  { wrong: /\b(oda\s+(?:geldi|biliyor|haklı|yaptı|var|mi))\b/i, wrongLabel: 'oda ... (bağlaç)', fixed: 'o da', rule: 'Zamir olan **o** ile bağlaç **da** birleşmez: doğrusu **o da**!' },
];

const ENGLISH_GRAMMAR_MISTAKES: MistakeEntry[] = [
  {
    wrong: /\b(he|she|it)\s+don't\b/i,
    wrongLabel: "he/she/it don't",
    fixed: "doesn't",
    rule: 'Simple Present Tense tekil 3. şahısta (`he, she, it`) yardımcı fiil **does / doesn\'t** olur (örn: *She doesn\'t like...*).',
  },
  {
    wrong: /\bdid(?:n't|\s*not|\s+)\s+(went|saw|ate|came|took|made|did|wrote|knew)\b/i,
    wrongLabel: 'did / didn\'t + V2',
    fixed: 'did / didn\'t + V1 (yalın fiil)',
    rule: 'Simple Past olumsuz veya soru cümlesinde `did / didn\'t` geldiğinde fiil mutlaka **1. haline (V1)** döner (*didn\'t go*, *did you see*).',
  },
  {
    wrong: /\bi\s+am\s+agree\b/i,
    wrongLabel: 'I am agree',
    fixed: 'I agree',
    rule: '"Agree" bir fiildir (sıfat değildir); bu yüzden **be (`am/is/are`)** almaz: doğrusu **I agree**!',
  },
  {
    wrong: /\bif\s+[^,.]+\bwill\b/i,
    wrongLabel: 'If + will ...',
    fixed: 'If + Present Simple, ... will',
    rule: 'İngilizcede `if` yan cümleciğinin içine **will gelmez**! Koşul kısmında `If I see him`, sonuç kısmında `I will tell him` kullanılır.',
  },
  {
    wrong: /\bmore\s+(better|worse|bigger|smaller|faster|easier)\b/i,
    wrongLabel: 'more + comparative',
    fixed: 'much better / better',
    rule: 'Zaten comparative (`-er / better / worse`) olan kelimenin başına tekrar **more** konmaz; güçlendirmek için **much** kullanılır.',
  },
  {
    wrong: /\blook\s+forward\s+to\s+(see|hear|meet|go)\b/i,
    wrongLabel: 'look forward to + V1',
    fixed: 'look forward to + V-ing',
    rule: '`look forward to` kalıbındaki `to` edat (preposition) olduğu için arkasından fiile mutlaka **-ing** eklenir (*looking forward to seeing/hearing*).',
  },
  {
    wrong: /\bdepend\s+of\b/i,
    wrongLabel: 'depend of',
    fixed: 'depend on',
    rule: '"Depend" fiili **of** değil daima **on** edatıyla kullanılır (*It depends on the weather*).',
  },
  {
    wrong: /\b(have|has)\s+(went|saw|wrote|spoke|broke|took|ate|came)\b/i,
    wrongLabel: 'have/has + V2',
    fixed: 'have/has + V3 (gone/seen/written)',
    rule: 'Present Perfect yapısında `have / has` yardımcı fiilinden sonra daima fiilin **3. hali (V3)** gelir.',
  },
  {
    wrong: /\bsince\s+\d+\s+(?:years?|months?|weeks?|days?|hours?|minutes?)\b/i,
    wrongLabel: 'since + süre',
    fixed: 'for + süre',
    rule: 'Süre uzunluğu (`3 years, 2 hours`) bildirirken **since** değil **for** kullanılır (*for 3 years*); **since** başlangıç noktasıdır (*since 2021*).',
  },
  {
    wrong: /\b(informations|advices|equipments|furnitures|homeworks)\b/i,
    wrongLabel: 'uncountable + -s',
    fixed: 'sayılamayan tekil kullanım',
    rule: '`information, advice, equipment, furniture, homework` sayılamayan isimlerdir; **-s çoğul eki almaz** (*a piece of advice / some information*).',
  },
  {
    wrong: /\b(explain|listen|wait)\s+me\b/i,
    wrongLabel: 'explain/listen/wait me',
    fixed: 'explain to me / listen to me / wait for me',
    rule: 'İngilizcede bu fiiller nesne alırken edat ister: **explain to me**, **listen to me**, **wait for me**.',
  },
];

/** Deep Code Error Analyzer using open-source `acorn` JS parser + Python/SQL structural checks. */
function analyzeCodeMistakes(raw: string): string | null {
  const looksLikeJs =
    /\b(function|const|let|var|console\.log|async|await)\b|=>/.test(raw) && !/\bdef\s+\w+\(/.test(raw);
  const looksLikePython =
    /\b(def\s+\w+|elif\b|print\(|import\s+\w+|for\s+\w+\s+in\b|while\s+)/.test(raw) && !/[{};]/.test(raw);
  const looksLikeSql = /\bSELECT\b.+\bFROM\b/i.test(raw);

  // 1. JavaScript real AST parsing via open-source `acorn`
  if (looksLikeJs) {
    const code = raw
      .replace(/^.*?(?=const|let|var|function|if|for|while|async|console)/i, '')
      .replace(/```[a-z]*\n?|```/gi, '')
      .trim();
    const findings: string[] = [];

    try {
      acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'module' });
    } catch (err: any) {
      findings.push(
        `🔴 **Sözdizimi Hatası:** Satır ${err?.loc?.line || 1}, Sütun ${err?.loc?.column || 0} konumunda \`${err?.message || 'SyntaxError'}\` hatası tespit edildi.`
      );
    }

    if (/if\s*\([^=]*[^=!<>]=[^=][^)]*\)/.test(code)) {
      findings.push('🟡 **Mantık Hatası:** `if (...)` koşulu içinde tek `=` (atama) yapılmış; karşılaştırma için `===` kullanmalısın!');
    }
    if (/[^=!]==[^=]/.test(code)) {
      findings.push('💡 **Güvenlik Önerisi:** Tip güvenli karşılaştırma için `==` yerine `===` kullan.');
    }

    if (findings.length > 0) {
      return (
        `🛠️ **JavaScript Kod Analizi:**\n\n` +
        `${findings.join('\n')}\n\n` +
        `✅ **Nasıl Düzeltilir?** İşaretlenen parantez/noktalı virgül veya koşuldaki \`=\` operatörünü düzelttiğinde kod hatasız çalışır.`
      );
    }
  }

  // 2. Python static bug & logic detector
  if (looksLikePython) {
    const code = raw.replace(/```[a-z]*\n?|```/gi, '').trim();
    const lines = code.split('\n');
    const findings: string[] = [];

    lines.forEach((line, idx) => {
      const trimmed = line.trim();
      const ln = idx + 1;
      if (/^(def\s+\w+\(.*\)|if\s+.+|elif\s+.+|else|for\s+.+\s+in\s+.+|while\s+.+)$/.test(trimmed) && !trimmed.endsWith(':')) {
        findings.push(`🔴 **Satır ${ln} (\`SyntaxError\`):** \`${trimmed}\` ifadesinin sonunda iki nokta (**\`: \`**) unutulmuş!`);
      }
      if (/^(if|elif|while)\s+[^=]*[^=!<>]=[^=].*$/.test(trimmed)) {
        findings.push(`🔴 **Satır ${ln} (\`SyntaxError\`):** Koşulda atama (\`=\`) yerine karşılaştırma (**\`==\`**) kullanmalısın!`);
      }
      if (/def\s+\w+\([^)]*=\s*(\[\]|\{\})/.test(trimmed)) {
        findings.push(`🟡 **Satır ${ln} (Python Tuzağı):** Fonksiyon parametresinde varsayılan olarak boş liste \`[]\` / sözlük \`{}\` verilmiş (mutable default); \`None\` kullan!`);
      }
    });

    if (/\bprint\s+["']/.test(code)) {
      findings.push('🔴 **Python 3 Hatası:** `print "..."` yerine parantezli **`print("...")`** kullanmalısın.');
    }

    if (findings.length > 0) {
      return (
        `🐍 **Python Kod Hata Raporu:**\n\n` +
        `${findings.join('\n')}\n\n` +
        `✨ Düzeltilmiş yapıyı tekrar yazarsan satır satır çalıştırıp kontrol ederim!`
      );
    }
  }

  // 3. SQL static analyzer
  if (looksLikeSql) {
    const findings: string[] = [];
    if (/\bWHERE\b[\s\S]*\b(COUNT|SUM|AVG|MAX|MIN)\s*\(/i.test(raw)) {
      findings.push('🔴 **SQL Hatası:** Toplama fonksiyonları (`COUNT, SUM, AVG...`) **`WHERE` içinde kullanılmaz**; gruplamadan sonra **`HAVING`** kullanmalısın!');
    }
    if (/=\s*NULL\b/i.test(raw)) {
      findings.push('🟡 **SQL Mantık Hatası:** SQL\'de boş değer kontrolü `= NULL` ile yapılmaz, **`IS NULL`** kullanılır!');
    }
    if (findings.length > 0) {
      return `🗄️ **SQL Hata Tespiti:**\n\n${findings.join('\n')}`;
    }
  }

  return null;
}

/**
 * Checks whether the student wrote a wrong claim/answer, code bug, or grammar/spelling mistake.
 * Returns a constructive tutor diagnostic explaining the mistake and teaching the right fix.
 */
export function detectAndExplainMistake(raw: string, _track: AiTrackId): string | null {
  // 1. Code syntax / logic bugs first
  const codeBug = analyzeCodeMistakes(raw);
  if (codeBug) return codeBug;

  // 2. Wrong math claim checker: e.g., "2x + 3 = 11 ise x = 5 mi?" or "3x - 4 = 11 x = 6 doğru mu?"
  const claimMatch = raw
    .replace(/,/g, '.')
    .match(/([0-9xX()+\-*/.\s]+=[0-9xX()+\-*/.\s]+?)[^0-9x=-]*\bx\s*=\s*(-?\d+(?:\.\d+)?)/i);
  if (claimMatch && /\?|\b(doğru mu|yanlış mı|mı|mi|mu|mü|olur mu|eşit mi)\b/i.test(raw)) {
    const eq = claimMatch[1].replace(/\s+/g, '');
    const claimedX = Number(claimMatch[2]);
    const parts = eq.split('=');
    if (parts.length === 2 && !Number.isNaN(claimedX)) {
      try {
        const lhsAtClaim = Number(math.evaluate(parts[0], { x: claimedX }));
        const rhsAtClaim = Number(math.evaluate(parts[1], { x: claimedX }));
        if (Math.abs(lhsAtClaim - rhsAtClaim) > 1e-6) {
          return (
            `⚠️ **Yanlış Çözümü Yakaladım!**\n\n` +
            `Denklemde senin dediğin gibi \`x = ${claimedX}\` yazarsak:\n` +
            `• Sol taraf: \`${Number(lhsAtClaim.toFixed(3))}\`\n` +
            `• Sağ taraf: \`${Number(rhsAtClaim.toFixed(3))}\`\n` +
            `Bunlar birbirine eşit olmadığı için **\`x = ${claimedX}\` hatalı**dır! ❌\n\n` +
            `👉 Doğrusunu bulmak için \`x\` terimlerini bir tarafa, sayıları diğer tarafa atarak denklemi çözelim!`
          );
        }
        return `✅ **Kontrol Tamam:** \`x = ${claimedX}\` değerini \`${parts[0]} = ${parts[1]}\` denkleminde yerine koyduğumuzda her iki taraf **${Number(lhsAtClaim.toFixed(3))}** çıkar; cevabın **doğru**! 🎉`;
      } catch {
        // ignore unparseable equation claim
      }
    }
  }

  // 3. Wrong arithmetic claim: e.g., "2 + 3 * 4 = 20 mi?"
  const arithClaimMatch = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .match(/(\d+(?:\s*[\+\-\*\/]\s*\d+)+)\s*=\s*(-?\d+(?:\.\d+)?)/);
  if (arithClaimMatch && /\?|\b(doğru mu|yanlış mı|mı|mi|mu|mü|değil mi)\b/i.test(raw)) {
    try {
      const trueVal = Number(math.evaluate(arithClaimMatch[1]));
      const claimedVal = Number(arithClaimMatch[2]);
      if (Number.isFinite(trueVal) && Math.abs(trueVal - claimedVal) > 1e-6) {
        return (
          `⚠️ **İşlem Önceliği / Hesap Hatası Yakalandı!**\n\n` +
          `\`${arithClaimMatch[1]}\` işleminin sonucu \`${claimedVal}\` **değildir!** ❌\n` +
          `• Unutma: Önce çarpma/bölme, sonra toplama/çıkarma yapılır.\n` +
          `✅ **Doğru Sonuç:** **${Number(trueVal.toFixed(3))}**`
        );
      }
    } catch {
      // ignore
    }
  }

  // 3b. Division by zero trap check: e.g., "5 / 0 = 0 mı?" or "0'a bölümü nedir"
  if (/(?:\b\d+\s*\/\s*0\b|sıfıra\s+böl)/i.test(raw)) {
    return (
      `⚠️ **Matematik Kritik Hata Tespiti (Sıfıra Bölme):**\n\n` +
      `Herhangi bir sayının **0'a bölümü 0 değildir — TANIMSIZDIR**! ❌\n` +
      `• Örneğin \`5 / 0 = Tanımsız\` (ama \`0 / 5 = 0\` doğrudur!).`
    );
  }

  // 3c. Percentage symmetry trap: "%20 zam sonra %20 indirim aynı kalır mı?"
  const pctSymMatch = raw.match(/%\s*(\d+)[^%]{0,40}(?:zam|art|fazla)[^%]{0,40}%\s*\1[^%]{0,40}(?:indirim|azal|eksi)/i);
  if (pctSymMatch) {
    const p = Number(pctSymMatch[1]);
    const finalPct = Number((((100 + p) * (100 - p)) / 100).toFixed(2));
    const lossPct = Number((100 - finalPct).toFixed(2));
    return (
      `⚠️ **ÖSYM Yüzde Tuzağını Yakaladım!**\n\n` +
      `Önce **%${p} artış** sonra **%${p} azalış** yapılırsa başa dönülmez (**aynı kalmaz**)! ❌\n` +
      `• Başlangıç: \`100\` → +%${p} sonrası: \`${100 + p}\`\n` +
      `• \`${100 + p}\` sayısının %${p}'i indirildiğinde: \`${finalPct}\` kalır.\n` +
      `✅ **Sonuç:** İlk değerine göre toplam **%${lossPct} azalış** olur!`
    );
  }

  // 4. English & Turkish Grammar / Spelling Errors (skip if user specifically asked an "orijinal doğru mu" meta question without misspellings)
  const trMatches = TURKISH_SPELLING_MISTAKES.filter((m) => m.wrong.test(raw));
  if (trMatches.length > 0 && !/\bhangisi|doğrudur\b/i.test(raw)) {
    return (
      `✍️ **Türkçe Yazım Hatası Yakalandı!**\n\n` +
      trMatches
        .map((m) => `• ❌ \`${m.wrongLabel}\` → ✅ **${m.fixed}**: ${m.rule}`)
        .join('\n')
    );
  }

  const enMatches = ENGLISH_GRAMMAR_MISTAKES.filter((m) => m.wrong.test(raw));
  if (enMatches.length > 0) {
    return (
      `🇬🇧 **İngilizce Dilbilgisi Hatası Yakalandı!**\n\n` +
      enMatches
        .map((m) => `• ❌ \`${m.wrongLabel}\` → ✅ **${m.fixed}**: ${m.rule}`)
        .join('\n')
    );
  }

  return null;
}

/**
 * Lazy on-device OCR (`tesseract.js`) for uploaded homework photos when cloud vision is offline/unavailable.
 */
export async function recognizeHomeworkTextFromImage(
  base64: string,
  mimeType = 'image/jpeg'
): Promise<string | null> {
  if (!base64 || typeof window === 'undefined') return null;
  type OcrWorker = { recognize: (img: string) => Promise<{ data?: { text?: string } }>; terminate: () => Promise<void> };
  let worker: OcrWorker | null = null;
  try {
    const tesseract = await import('tesseract.js');
    const dataUrl = base64.startsWith('data:') ? base64 : `data:${mimeType};base64,${base64}`;
    const timeoutPromise = new Promise<null>((resolve) => {
      window.setTimeout(() => resolve(null), 16000);
    });
    const ocrWork = (async () => {
      const created = (await tesseract.createWorker('tur+eng')) as unknown as OcrWorker;
      worker = created;
      if (!created) return null;
      const result = await created.recognize(dataUrl);
      const rawText = (result?.data?.text || '')
        .replace(/\r/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .trim();
      return rawText.length >= 4 ? rawText.slice(0, 700) : null;
    })();
    return await Promise.race([ocrWork, timeoutPromise]);
  } catch {
    return null;
  } finally {
    if (worker) {
      try {
        await (worker as { terminate: () => Promise<void> }).terminate();
      } catch {
        // ignore termination errors
      }
    }
  }
}
