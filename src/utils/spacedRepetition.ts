import { Lesson, MistakeItem, MultipleChoiceQuestion } from '../types';

const GENERIC_DISTRACTORS = [
  'Yalnız I ve II',
  'Verilen öncüllerin tamamı yanlıştır',
  'İşlem sonucu tanımsızdır',
  'Kurallara aykırı kullanım vardır',
  'Sadece dar kapsamlı durumlarda geçerlidir',
  'Hiçbiri doğru değildir',
];

/**
 * Builds an interactive Spaced Repetition (Unutma Eğrisi) Lesson directly from the student's real missed questions.
 */
export function buildSpacedReviewLesson(mistakes: MistakeItem[]): Lesson | null {
  if (!mistakes || mistakes.length === 0) return null;

  const targetMistakes = mistakes.slice(0, 6);
  const allCorrectPool = mistakes.map((m) => m.correctAnswer).filter(Boolean);

  const questions: MultipleChoiceQuestion[] = targetMistakes.map((m, idx) => {
    const distractors = new Set<string>();
    if (m.userAnswer && m.userAnswer !== m.correctAnswer && m.userAnswer !== 'Hatalı Cevap') {
      distractors.add(m.userAnswer);
    }
    for (const candidate of allCorrectPool) {
      if (distractors.size >= 3) break;
      if (candidate && candidate !== m.correctAnswer) {
        distractors.add(candidate);
      }
    }
    for (const fallback of GENERIC_DISTRACTORS) {
      if (distractors.size >= 3) break;
      if (fallback !== m.correctAnswer) {
        distractors.add(fallback);
      }
    }

    const rawOptions = [
      { id: `${m.id}_correct`, text: m.correctAnswer, isCorrect: true },
      ...Array.from(distractors).slice(0, 3).map((d, dIdx) => ({
        id: `${m.id}_dist_${dIdx}`,
        text: d,
        isCorrect: false,
      })),
    ];

    // Deterministic rotation so correct option isn't always A
    const shift = (idx + m.prompt.length) % rawOptions.length;
    const rotated = [...rawOptions.slice(shift), ...rawOptions.slice(0, shift)];

    return {
      id: m.id,
      type: 'multiple_choice',
      prompt: m.prompt,
      difficulty: 'orta',
      hint: m.explanation,
      explanation: m.explanation || `Doğru cevap: ${m.correctAnswer}`,
      options: rotated,
    };
  });

  const summaryNotes = targetMistakes
    .map((m) => `${m.subject}: ${m.explanation}`)
    .filter(Boolean)
    .slice(0, 4);

  return {
    id: 'smart-spaced-review',
    unitId: 'spaced-review',
    title: 'Unutma Eğrisi: Akıllı Tekrar Testi 🧠',
    description: 'Yanlış yaptığın soruları doğru çözerek kalıcı hafızaya aktar ve Hata Defterinden temizle!',
    xpReward: 40,
    gemReward: 12,
    type: 'practice',
    summaryNotes,
    questions,
  };
}
