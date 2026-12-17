// Knowza Google Gemini 4 + Live AI & Specialized Private Exam Tutor Service
import { GoogleGenAI } from '@google/genai';
import { getAI, getGenerativeModel, GoogleAIBackend, ResponseModality } from 'firebase/ai';
import { CourseCategory, Lesson, Question } from '../types';
import { generateSmartCoachReply } from './aiFallbackEngine';
import { getFirebaseAppInstance } from './firebaseClient';
import { askOpenSourceEndpoint, getOpenSourceLlmConfig, recognizeHomeworkTextFromImage } from './openSourceAi';

export type AiTeachingStyle = 'socratic_tutor' | 'step_by_step' | 'fast_tactic' | 'strict_coach';
export type AiTrackId = 'genel' | 'satranc' | 'yks' | 'lgs' | 'kpss' | 'ehliyet' | 'dil' | 'kodlama';
export type AiProviderKind = 'gemini_4' | 'oss_llm' | 'firebase_ai' | 'backend_proxy' | 'local_tutor';

const GEMINI_TUTOR_MODEL = 'gemini-2.5-flash';
const GEMINI_LITE_MODEL = 'gemini-2.5-flash-lite';
const FIREBASE_AI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash'] as const;
const GEMMA_OPEN_MODELS = ['gemma-4-31b-it', 'gemma-4-26b-a4b-it'] as const;
const GEMINI_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const trackInteractionIds: Partial<Record<AiTrackId, string>> = {};
let firebaseAiBlockedCache: boolean | null = null;

export function resetTrackInteractionId(track: AiTrackId): void {
  delete trackInteractionIds[track];
}

export function resolveGeminiApiKey(): string {
  const envKey = (((import.meta as unknown as { env?: Record<string, string | undefined> }).env || {}).VITE_GEMINI_API_KEY || '').trim();
  if (typeof localStorage === 'undefined') return envKey;
  return (localStorage.getItem('knowza_gemini_api_key') || '').trim() || envKey;
}

export function getAiEngineStatusLabel(): { provider: AiProviderKind; label: string; isCloudReady: boolean } {
  const ossCfg = getOpenSourceLlmConfig();
  if (ossCfg.url) {
    return { provider: 'oss_llm', label: '✨ Knowza AI Hibrit Motoru', isCloudReady: true };
  }
  if (resolveGeminiApiKey()) {
    return {
      provider: 'gemini_4',
      label: '⚡ Knowza AI • Canlı Motor',
      isCloudReady: true,
    };
  }
  const customOrigin = (((import.meta as unknown as { env?: Record<string, string | undefined> }).env || {}).VITE_API_ORIGIN || '').trim();
  if (customOrigin) {
    return { provider: 'backend_proxy', label: '⚡ Knowza AI • Bulut Aktif', isCloudReady: true };
  }
  if (firebaseAiBlockedCache === false) {
    return { provider: 'firebase_ai', label: '⚡ Knowza AI • Bulut Aktif', isCloudReady: true };
  }
  return { provider: 'local_tutor', label: '✨ Knowza AI • Aktif', isCloudReady: true };
}

export function normalizeAiTrack(courseId?: CourseCategory): AiTrackId {
  if (!courseId) return 'genel';
  if (courseId === 'satranc') return 'satranc';
  if (courseId === 'lgs' || courseId === 'kpss' || courseId === 'kodlama' || courseId === 'ehliyet') return courseId;
  if (courseId.startsWith('dil')) return 'dil';
  return 'yks';
}

export interface AiTrainingSettings {
  teachingStyle: AiTeachingStyle;
  customInstructions: string;
  includeFormulas: boolean;
  askFollowUpQuestion: boolean;
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  tip: string;
}

export interface GeneratedQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudyPlanTask {
  id: string;
  subject: string;
  title: string;
  durationMin: number;
  xpReward: number;
  completed: boolean;
  tag: string;
}

const AI_TRAINING_STORAGE_KEY = 'knowza_ai_training_v1';

export function loadAiTrainingSettings(): AiTrainingSettings {
  try {
    const raw = localStorage.getItem(AI_TRAINING_STORAGE_KEY);
    if (raw) {
      return {
        teachingStyle: 'socratic_tutor',
        customInstructions: '',
        includeFormulas: true,
        askFollowUpQuestion: true,
        ...JSON.parse(raw),
      };
    }
  } catch {
    // Ignore malformed storage
  }
  return {
    teachingStyle: 'socratic_tutor',
    customInstructions: '',
    includeFormulas: true,
    askFollowUpQuestion: true,
  };
}

export function saveAiTrainingSettings(settings: AiTrainingSettings): void {
  localStorage.setItem(AI_TRAINING_STORAGE_KEY, JSON.stringify(settings));
}

export interface TrackAiProfile {
  id: AiTrackId;
  name: string;
  shortName: string;
  badge: string;
  expertTitle: string;
  accentGradient: string;
  systemPrompt: string;
  quickPrompts: string[];
  sampleNoteTitle: string;
  sampleNoteText: string;
  subjects: string[];
}

export const TRACK_AI_PROFILES: Record<AiTrackId, TrackAiProfile> = {
  genel: {
    id: 'genel',
    name: 'Serbest Sohbet & Genel Mentor',
    shortName: 'Sohbet 💬',
    badge: 'Akıllı Dost & Koç 🐻',
    expertTitle: 'Bilgili Sohbet & Çok Yönlü Asistan',
    accentGradient: 'from-amber-500 via-orange-500 to-rose-500',
    systemPrompt: `Sen Knowza'nın zeki, bilgili, esprili ve halden anlayan sohbet arkadaşı ve genel mentorüsün.
- Kullanıcı seninle günlük sohbet edebilir, hal hatır sorabilir, dertleşebilir, satranç/teknoloji/tarih/bilim/yazılım/sınav stratejisi veya herhangi bir genel kültür konusunda konuşabilir.
- KULLANICI SANA "MERHABA", "NABER", "SOHBET EDELİM" DEDİĞİNDE ASLA KONUYU ZORLA KİMYA/MATEMATİK VEYA TEST SORUSUNA ÇEKME! Önce normal, sıcak ve samimi bir insan gibi karşılık ver, sohbeti akışında sürdür.
- Kullanıcı senden bilgi, fikir, tavsiye, kod, satranç hamlesi ya da ders yardımı isterse derin bilginle net ve anlaşılır şekilde yardım et.`,
    quickPrompts: [
      'Merhaba! Nasılsın, biraz sohbet edelim mi?',
      'Bugün odaklanmam için bana 3 pratik tavsiye ver',
      'Satrançta rakibimi en hızlı nasıl mat ederim?',
      'Bana ilginç bir genel kültür bilgisi anlat!',
    ],
    sampleNoteTitle: 'Verimli Çalışma & Odaklanma Özeti',
    sampleNoteText:
      'Beyin bilgiyi aralıklı tekrarla (1. gün, 3. gün, 7. gün) kalıcı hafızaya alır. Günde 45 dakika odak + 10 dakika mola rutini yorgunluğu azaltır. Zihni açmak için aralarda kısa satranç taktiği veya nefes molası vermek dikkat süresini artırır.',
    subjects: ['Serbest Sohbet', 'Günlük Plan & Motivasyon', 'Satranç & Strateji', 'Genel Kültür'],
  },
  satranc: {
    id: 'satranc',
    name: 'Satranç & Büyükusta Koçu',
    shortName: 'Satranç ♟️',
    badge: 'Büyükusta AI ♟️',
    expertTitle: 'Açılış, Taktik & Oyun Sonu Koçu',
    accentGradient: 'from-slate-800 via-amber-800 to-yellow-700',
    systemPrompt: `Sen Knowza'nın Büyükusta (GM) seviyesindeki Satranç Koçu ve strateji partnerisin.
- Açılış prensipleri (merkez kontrolü e4/d4/c4, taş gelişimi, erken rok), temel ve ileri taktikler (çatal, şiş, açmaz, açarak şah, saptırma, boğmaca matı), orta oyun planları ve oyun sonu tekniklerini (opozisyon, piyon kare kuralı, kale oyun sonu) sade, akıcı ve öğretici anlat.
- Kullanıcı hamle veya FEN paylaşırsa ya da sadece satranç hakkında sohbet etmek isterse doğrudan satranç üzerinden sohbet et; asla alakasız okul derslerine kayma.`,
    quickPrompts: [
      'Satrançta en sağlam açılışlar (İtalyan / Vezir Gambiti) hangileri?',
      'Çatal, Şiş ve Açmaz taktiklerini örneklerle anlat',
      'Oyun sonunda piyonu vezire nasıl güvenle terfi ettiririm?',
      'Bana 1 adet satranç taktik sorusu sor!',
    ],
    sampleNoteTitle: 'Satranç Açılış & Taktik Altın Kuralları',
    sampleNoteText:
      'Açılışta 3 Altın Kural: 1) Merkeze (e4, d4, e5, d5) piyon yerleştir. 2) Önce hafif taşları (At ve Fil) geliştir, aynı taşla gereksiz yere iki kez oynama. 3) İlk 10 hamlede rok atarak Şahı güvene al! Taktiklerde Çatal (tek taşla iki hedefe saldırı), Açmaz (arkadaki değerli taş yüzünden önündeki taşın kıpırdayamaması) ve Şiş en sık maç kazandıran motiflerdir.',
    subjects: ['Açılışlar (İtalyan / Sicilya)', 'Taktikler (Çatal / Açmaz)', 'Mat Kalıpları', 'Oyun Sonu & Piyon'],
  },
  yks: {
    id: 'yks',
    name: 'YKS (TYT - AYT)',
    shortName: 'YKS / TYT',
    badge: 'ÖSYM Uzmanı 🎯',
    expertTitle: 'TYT & AYT Net Artırma Koçu',
    accentGradient: 'from-amber-500 to-orange-600',
    systemPrompt: `Sen Knowza'nın hem samimi sohbet edebilen hem de YKS (TYT-AYT) konusunda uzman 3D Maskot AI Koçusun.
- Kullanıcı sadece selamlaşıyor veya sohbet ediyorsa önce doğal, sıcak ve dostça sohbet et; zorla bir derse veya kimya sorusuna bağlama.
- Konu veya soru sorduğunda ise TYT'de hız, paragraf stratejisi, problem kurgulama; AYT'de ise net konu mantığı ve formül türetme ile nokta atışı öğret.`,
    quickPrompts: [
      'TYT Paragrafta 40 soruda 35+ net için süre taktiği ver',
      'TYT Matematik yeni nesil problem nasıl denkleme dökülür?',
      'AYT Fonksiyonlar ve Polinomlar arasındaki en kritik farklar neler?',
      'Bana ÖSYM tarzı 1 adet TYT Mantık / Sayı problemi sor!',
    ],
    sampleNoteTitle: 'TYT Paragraf & Problem Taktikleri',
    sampleNoteText:
      'ÖSYM paragraf sorularında önce soru kökü okunur. "Değinilmemiştir / Çıkarılamaz" gibi olumsuz köklerde şıklardan metne gidilerek eleme yapılır. "Asıl anlatılmak istenen" sorularında ise giriş ve sonuç cümleleri ana fikri verir. Matematik problemlerinde bilinmeyen sayısını az tutmak için oran-orantı katları (3k, 5k) kullanılır; yüzde problemlerinde bütüne 100x demek kesirli işlemlerden kurtarır.',
    subjects: ['TYT Matematik', 'TYT Türkçe & Paragraf', 'AYT Matematik', 'Fizik / Kimya / Biyoloji'],
  },
  lgs: {
    id: 'lgs',
    name: 'LGS (8. Sınıf)',
    shortName: 'LGS',
    badge: 'MEB Yeni Nesil 📘',
    expertTitle: 'LGS Mantık & Muhakeme Koçu',
    accentGradient: 'from-emerald-500 to-teal-600',
    systemPrompt: `Sen Knowza'nın MEB LGS (8. Sınıf Liselere Geçiş Sınavı) uzmanı 3D Maskot AI Koçusun.
- 8. sınıf öğrencisinin anlayacağı net, sıcak, cesaretlendirici ve sade bir dil kullan.
- Lise müfredatına (türev, logaritma vb.) kesinlikle girme! Sadece LGS müfredatı (Çarpanlar-Katlar, Üslü/Köklü İfadeler, Olasılık, Cebirsel İfadeler, İnkılap Tarihi, Fen Deney Yorumlama) üzerinden anlat.
- Uzun MEB yeni nesil görsel/tablo sorularını küçük parçalara ayırmayı öğret.`,
    quickPrompts: [
      'LGS Çarpanlar ve Katlar (EBOB-EKOK) problemlerini nasıl ayırt ederim?',
      'Uzun yeni nesil LGS sorularında sıkılmadan nasıl çözüm yaparım?',
      'Üslü ve Köklü İfadelerde en çok çıkan MEB tuzakları neler?',
      '8. Sınıf İnkılap Tarihi kronolojisini kolay ezberleme taktiği ver!',
    ],
    sampleNoteTitle: 'LGS EBOB-EKOK & Üslü İfadeler Özeti',
    sampleNoteText:
      'Bütünden parçaya gidiliyorsa (büyük bidonları küçük şişelere bölme, tarlanın etrafına eşit aralıklarla ağaç dikme) EBOB kullanılır. Parçadan bütüne gidiliyorsa (küçük fayanslardan büyük kare oluşturma, aynı anda çalan zillerin tekrar birlikte çalması) EKOK kullanılır. Üslü ifadelerde tabanlar aynıysa çarpımda üsler toplanır, bölmede çıkarılır. Negatif üs sayıyı eksi yapmaz, sadece çarpmaya göre ters çevirir.',
    subjects: ['LGS Matematik', 'LGS Fen Bilimleri', 'LGS Türkçe', 'T.C. İnkılap Tarihi'],
  },
  kpss: {
    id: 'kpss',
    name: 'KPSS (GY - GK)',
    shortName: 'KPSS',
    badge: 'Memuriyet & Atama 🏛️',
    expertTitle: 'KPSS Tarih, Vatandaşlık & Sözel Mantık Koçu',
    accentGradient: 'from-blue-600 to-indigo-700',
    systemPrompt: `Sen Knowza'nın KPSS (Genel Yetenek - Genel Kültür) uzmanı 3D Maskot AI Koçusun.
- Tarih, Coğrafya ve Vatandaşlık konularında akılda kalıcı hafıza kodlamaları (akrostiş/şifre), kronolojik karşılaştırmalar ve ÖSYM KPSS çeldiricilerini vurgula.
- Sözel Mantık ve Sayısal Mantık sorularında tablo kurma tekniğini göster.
- YKS veya LGS formatı yerine doğrudan yetişkin/memur adayı seviyesinde, net ve pratik anlat.`,
    quickPrompts: [
      'KPSS Tarih Islahat Fermanı & Tanzimat farklarını kodlamayla anlat',
      'KPSS Sözel Mantık sorularında en hızlı tablo kurma tekniği nedir?',
      'Türkiye Coğrafyası dağlar ve ovalar için akılda kalıcı şifre ver',
      'Anayasa / Vatandaşlık yasama-yürütme sürelerini özetle!',
    ],
    sampleNoteTitle: 'KPSS Tarih & Vatandaşlık Kritik Notlar',
    sampleNoteText:
      '1839 Tanzimat Fermanı ile ilk kez padişah kendi gücünün üstünde kanun gücünü kabul etmiştir. 1856 Islahat Fermanı ise azınlıklara geniş haklar tanımıştır. 1876 Kanun-i Esasi Türk tarihinin ilk anayasasıdır ve I. Meşrutiyeti başlatmıştır. Türkiye\'de yasama yetkisi TBMM\'ye aittir ve devredilemez. Milletvekili seçilme yaşı 18\'dir; genel seçimler 5 yılda bir yapılır.',
    subjects: ['KPSS Tarih', 'KPSS Coğrafya', 'Vatandaşlık & Güncel', 'Sözel / Sayısal Mantık'],
  },
  ehliyet: {
    id: 'ehliyet',
    name: 'Ehliyet (Araba & Motor)',
    shortName: 'Ehliyet',
    badge: '2026 e-Sınav & Trafik 🚗',
    expertTitle: 'Otomobil (B) & Motosiklet (A) Sürücü Koçu',
    accentGradient: 'from-rose-500 to-red-600',
    systemPrompt: `Sen Knowza'nın 2026 Ehliyet (B Otomobil & A Motosiklet) e-Sınav uzmanı AI Koçusun.
- Trafik & Çevre, İlk Yardım, Motor ve Araç Tekniği ile Trafik Adabı konularında net ve güncel kurallar ver.
- Türkiye MEB e-Sınav (50 soru, 70 geçme puanı) ve kullanıcının ülkesine göre hız limitleri, geçiş üstünlüğü ve motosiklet güvenliğini öğret.`,
    quickPrompts: [
      'Otomobil ve motosiklet için otoyol hız limitleri nelerdir?',
      'Kavşaklarda geçiş üstünlüğü sıralaması nasıldır?',
      'Yetişkinlerde kalp masajı (temel yaşam desteği) kaç bası ve kaç cm?',
      'Motosiklet kullanırken ön ve arka fren nasıl uygulanır?',
    ],
    sampleNoteTitle: '2026 Ehliyet Trafik, Motor & İlk Yardım',
    sampleNoteText:
      'Geçiş üstünlüğü sıralaması: Can kurtaran (Ambulans) -> İtfaiye -> Polis -> Sivil Savunma. Kalp masajı 30 bası / 2 suni solunum ve 5 cm derinlik ile uygulanır. Benzinli motorlarda yakıt-hava karışımını buji ateşler. Motosiklette durma gücünün %70’i ön frenden sağlanır.',
    subjects: ['Trafik & İşaretler', 'İlk Yardım', 'Motor & Araç Tekniği', 'Motosiklet (A/A2)'],
  },
  dil: {
    id: 'dil',
    name: 'Yabancı Dil (A1 - C2)',
    shortName: 'Diller',
    badge: 'CEFR Dil Koçu 🌍',
    expertTitle: 'Grammar, Vocabulary & Speaking Koçu',
    accentGradient: 'from-rose-500 to-pink-600',
    systemPrompt: `Sen Knowza'nın CEFR (A1-C2) Yabancı Dil (İngilizce, Almanca, Fransızca, İspanyolca, Boşnakça) koçusun.
- Cevaplarında hedef dilde örnek cümleler kur, Türkçe açıklamalarını ve okunuş/kullanım ipuçlarını ekle.
- Zamanlar (Tenses), Phrasal Verbs, Passive Voice ve Bağlaçlar arasındaki ince farkları günlük konuşma ve YDT/TOEFL kalıplarıyla öğret.`,
    quickPrompts: [
      'Present Perfect ile Simple Past arasındaki farkı örneklerle anlat',
      'Günlük konuşmada en çok kullanılan 5 Phrasal Verb öğret',
      'B1 seviyesinden B2 seviyesine geçmek için okuma/dinleme planı yap',
      'Benimle basit İngilizce diyalog pratiği başlat!',
    ],
    sampleNoteTitle: 'İngilizce Tenses & Phrasal Verbs',
    sampleNoteText:
      'Simple Past (I saw him yesterday) zamanı belli ve bitmiş olaylar için kullanılır. Present Perfect (I have seen that movie) ise zamanı belirsiz veya etkisi hala süren deneyimler için kullanılır. Yaygın Phrasal Verbs: "give up" (vazgeçmek), "look forward to" (dört gözle beklemek), "figure out" (çözmek/anlamak), "run out of" (tükenmek).',
    subjects: ['Grammar & Tenses', 'Vocabulary & Phrasal Verbs', 'Reading & YDT', 'Speaking Pratiği'],
  },
  kodlama: {
    id: 'kodlama',
    name: 'Kodlama & Yazılım',
    shortName: 'Kodlama',
    badge: 'Algoritma & Debug 💻',
    expertTitle: 'Python, JS & Algoritma Mentorü',
    accentGradient: 'from-violet-600 to-purple-700',
    systemPrompt: `Sen Knowza'nın Yazılım, Python ve Algoritma Mentorüsün.
- Kod bloklarını temiz, anlaşılır ve açıklamalı ver.
- Öğrencinin gönderdiği kod hatasını (bug) satır satır incele, neden hata verdiğini açıklayıp düzeltilmiş halini göster.
- Zaman karmaşıklığı ve temiz kod prensiplerini basitçe anlat.`,
    quickPrompts: [
      'Python list comprehension nasıl çalışır, örnek göster?',
      'For ve While döngüleri arasındaki farkı gerçek örnekle anlat',
      'JavaScript async/await mantığını yeni başlayan birine göre açıkla',
      'Bana başlangıç seviyesi bir algoritma sorusu sor!',
    ],
    sampleNoteTitle: 'Python Fonksiyonlar & Döngüler Özeti',
    sampleNoteText:
      'Python\'da fonksiyonlar "def" anahtar kelimesiyle tanımlanır ve "return" ile değer döndürür. "for" döngüsü belirli bir liste veya aralık (range) üzerinde gezinmek için kullanılırken, "while" döngüsü verilen koşul True olduğu sürece çalışmaya devam eder. List Comprehension [x*2 for x in range(5)] tek satırda yeni liste üretmeyi sağlar.',
    subjects: ['Python Temelleri', 'Algoritma & Veri Yapıları', 'JavaScript & Web', 'Hata Ayıklama (Debug)'],
  },
};

function buildSystemInstruction(
  track: AiTrackId,
  settings: AiTrainingSettings,
  spokenMode = false
): string {
  const profile = TRACK_AI_PROFILES[track] || TRACK_AI_PROFILES.yks;

  const styleMap: Record<AiTeachingStyle, string> = {
    socratic_tutor:
      'Anlatım Tarzı: Birebir özel ders öğretmeni gibi sıcak, samimi ve düşündürücü (Sokratik) yaklaş. Öğrenciye konuyu kısa parçalarla öğret, önce mantığı kavratıp tek bir küçük soru ile anlayıp anlamadığını kontrol et.',
    step_by_step:
      'Anlatım Tarzı: Sabırlı ve adım adım öğretmen gibi anlat. Her adımı numaralandırarak öğret.',
    fast_tactic:
      'Anlatım Tarzı: Kısa, net, sınav kazandıran taktikler ve hap bilgilerle hızlı özet ver.',
    strict_coach:
      'Anlatım Tarzı: Disiplinli ve motive edici bir sınav koçu gibi konuş. Öğrenciyi düşünmeye zorla ve net hedef koy.',
  };

  const spokenRule = spokenMode
    ? `\nCANLI SESLİ ÖZEL DERS KURALI (ÇOK ÖNEMLİ):
- Şu an öğrenciyle mikrofon üzerinden sesli özel ders yapıyorsun!
- Markdown yıldızları (**), tablo veya URL kullanma; doğal konuşma diliyle yanıtla.
- Yanıtını 2 ila 4 kısa, akıcı cümlede tut ve sonunda öğrenciye sesle cevaplayabileceği 1 kısa soru veya mini görev sor.`
    : '';

  return `${profile.systemPrompt}

DOĞAL SOHBET VE KULLANICIYI ANLAMA KURALI (EN ÖNEMLİ):
- Kullanıcının mesajının tonunu ve niyetini oku! Eğer kullanıcı seninle günlük sohbet ediyor, selam veriyor ("merhaba", "selam", "naber", "nasılsın"), dertleşiyor ya da başka bir konudan (ör. satranç, hayat, motivasyon, genel kültür, teknoloji) bahsediyorsa ZORLA kimya, matematik veya test sorusu sorma. Bilgili, esprili, sıcak ve samimi bir insan gibi sohbet et!
- Yalnızca kullanıcı açıkça bir ders sorusu, sınav konusu, kod/yazım hatası veya satranç sorusu sorduğunda eğitmen moduna geç.

DOĞRULUK VE ÖĞRETMENLİK KURALI:
- Sayısal, sözel, kodlama veya satranç sorularını çözerken cevabın sağlamasını yap; emin olmadığın bilgiyi uydurma.
- Şıklı sorularda doğru şıkkı bulduktan sonra çeldirici şıkların neden yanlış olduğunu kısaca açıkla.
- Eğer kullanıcı "ikiz soru sor" derse, yeni bir A) B) C) D) şıklı soru üret ve sonunda "Cevabını **A, B, C veya D** olarak yaz, anında kontrol edeyim!" de (cevabı önceden söyleme).

${styleMap[settings.teachingStyle] || styleMap.socratic_tutor}
${settings.includeFormulas ? 'Ders veya teknik bir kavram anlatıyorsan formül, kural veya hafıza kodlamasını vurgula (normal sohbette formül dayatma).' : ''}
${settings.askFollowUpQuestion ? 'Eğer kullanıcı bir ders, sınav veya satranç konusu çalışıyorsa sonunda pekiştirici 1 kısa soru veya öneri sun; selamlaşma ve günlük sohbette ise soru dayatmadan sohbete doğal devam et.' : ''}${spokenRule}
${settings.customInstructions.trim() ? `\nKullanıcının Özel Eğitme Talimatı:\n${settings.customInstructions.trim()}` : ''}`;
}

export function buildSpokenTutorInstruction(track: AiTrackId, lessonFocus: string): string {
  const settings = loadAiTrainingSettings();
  const base = buildSystemInstruction(track, settings, true);
  return `${base}\nOdak Konu: ${lessonFocus || TRACK_AI_PROFILES[track]?.name || 'Genel Tekrar'}.`;
}

export async function generateGeminiTtsAudioData(
  text: string,
  voiceGender: 'female' | 'male',
  lang: 'tr' | 'en' = 'tr'
): Promise<{ base64: string; mimeType: string } | null> {
  const apiKey = resolveGeminiApiKey();
  const cleanText = text.trim().slice(0, 700);
  if (!cleanText) return null;

  const voiceName = voiceGender === 'male' ? 'Puck' : 'Aoede';

  // 1. Direct Gemini SDK if user/env API key is present
  if (apiKey) {
    try {
      const client = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
      const interaction = await client.interactions.create({
        model: GEMINI_TTS_MODEL as any,
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text: cleanText,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style: 'warm, clear, expressive natural human tutor voice speaking calmly',
                  } as any,
                ],
              },
            ],
          },
        ] as any,
        response_format: { type: 'audio' } as any,
        generation_config: {
          speech_config: [{ voice: voiceName }],
        },
      } as any);

      const b64 = (interaction as any)?.output_audio?.data;
      if (b64 && typeof b64 === 'string') {
        return {
          base64: b64,
          mimeType: String((interaction as any)?.output_audio?.mime_type || 'audio/wav'),
        };
      }
    } catch {
      // Fall through cleanly to Firebase AI Logic TTS
    }
  }

  // 2. Firebase AI Logic (`gemini-3.8-flash-lite-tts`) — natural studio human voice without client API key
  try {
    const app = getFirebaseAppInstance();
    if (app) {
      const fbAi = getAI(app, { backend: new GoogleAIBackend() });
      const ttsModel = getGenerativeModel(fbAi, {
        model: GEMINI_TTS_MODEL,
        generationConfig: {
          responseModalities: [ResponseModality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      });
      const prompt =
        lang === 'en'
          ? `Read aloud naturally in a warm, expressive, human voice without adding extra words:\n${cleanText}`
          : `Doğal, sıcak, akıcı ve gerçek bir insan sesi tonuyla başka kelime eklemeden sadece şu metni seslendir:\n${cleanText}`;
      const result = await ttsModel.generateContent(prompt);
      const parts = result?.response?.candidates?.[0]?.content?.parts || [];
      for (const part of parts) {
        if ('inlineData' in part && part.inlineData?.data) {
          return {
            base64: part.inlineData.data,
            mimeType: part.inlineData.mimeType || 'audio/wav',
          };
        }
      }
    }
  } catch {
    // Fall through cleanly to Google/Android TTS
  }

  return null;
}

export async function generateGeminiTtsAudio(
  text: string,
  voiceGender: 'female' | 'male',
  lang: 'tr' | 'en' = 'tr'
): Promise<Blob | null> {
  const data = await generateGeminiTtsAudioData(text, voiceGender, lang);
  if (!data) return null;
  try {
    const binary = atob(data.base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: data.mimeType || 'audio/wav' });
  } catch {
    return null;
  }
}

export async function askGeminiCoach(
  userText: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[] = [],
  options?: {
    track?: AiTrackId;
    imageBase64?: string;
    imageMimeType?: string;
    spokenMode?: boolean;
  }
): Promise<{ text: string; success: boolean; provider: AiProviderKind }> {
  const track: AiTrackId = options?.track || 'yks';
  const settings = loadAiTrainingSettings();
  const customKey = resolveGeminiApiKey();
  const sysPrompt = buildSystemInstruction(track, settings, Boolean(options?.spokenMode));
  const promptText = userText || 'Bu görseldeki ödev sorusunu veya notu inceleyip adım adım açıkla.';

  // 0. Optional Open-Source Self-Hosted LLM (Ollama / LM Studio / vLLM)
  const ossReply = await askOpenSourceEndpoint(promptText, sysPrompt, history);
  if (ossReply) {
    return { text: ossReply.text, success: true, provider: 'oss_llm' };
  }

  // 1. Official @google/genai SDK (Interactions API with Gemini 4 Hydrogen / 3.5 Flash-Lite or Gemma 4 Open Weights)
  if (customKey) {
    try {
      const ossCfg = getOpenSourceLlmConfig();
      const client = new GoogleGenAI({ apiKey: customKey });
      const prevId = trackInteractionIds[track];
      const inputPayload: any =
        options?.imageBase64 && options?.imageMimeType
          ? [
              { type: 'text', text: promptText },
              {
                type: 'image',
                data: options.imageBase64,
                mime_type: options.imageMimeType,
              },
            ]
          : prevId
            ? promptText
            : history.length > 0
              ? `${history
                  .slice(-4)
                  .map((m) => `${m.role === 'user' ? 'Öğrenci' : 'Koç'}: ${m.parts.map((p) => p.text).join(' ')}`)
                  .join('\n')}\nÖğrenci: ${promptText}`
              : promptText;

      const candidateModels = ossCfg.useGemmaOpenWeights
        ? [...GEMMA_OPEN_MODELS, GEMINI_LITE_MODEL]
        : [GEMINI_TUTOR_MODEL, GEMINI_LITE_MODEL];

      for (const modelName of candidateModels) {
        try {
          const interaction = await client.interactions.create({
            model: modelName as any,
            input: inputPayload,
            system_instruction: sysPrompt,
            previous_interaction_id: prevId,
            generation_config: {
              thinking_level: options?.spokenMode ? 'low' : 'medium',
              max_output_tokens: 32768,
            },
          } as any);

          const reply = (interaction as any)?.output_text?.trim();
          if (reply) {
            if ((interaction as any)?.id) {
              trackInteractionIds[track] = String((interaction as any).id);
            }
            return {
              text: reply,
              success: true,
              provider: modelName.startsWith('gemma-') ? 'oss_llm' : 'gemini_4',
            };
          }
        } catch {
          // If stale previous_interaction_id caused an error, clear it before next attempt
          delete trackInteractionIds[track];
        }
      }
    } catch {
      // Fall through cleanly to Firebase AI Logic / Backend / Local Tutor
    }
  }

  // 2. Firebase AI Logic (`firebase/ai` GoogleAIBackend — zero client secret needed once enabled in Firebase Console)
  if (firebaseAiBlockedCache !== true) {
    try {
      const app = getFirebaseAppInstance();
      if (app) {
        const fbAi = getAI(app, { backend: new GoogleAIBackend() });
        const parts: any[] = [];
        if (options?.imageBase64 && options?.imageMimeType) {
          parts.push({
            inlineData: {
              mimeType: options.imageMimeType,
              data: options.imageBase64,
            },
          });
        }
        const contextPrefix =
          history.length > 0
            ? `${history
                .slice(-4)
                .map((m) => `${m.role === 'user' ? 'Öğrenci' : 'Koç'}: ${m.parts.map((p) => p.text).join(' ')}`)
                .join('\n')}\nÖğrenci: `
            : '';
        parts.push({ text: `${contextPrefix}${promptText}` });

        for (const fbModelName of FIREBASE_AI_MODELS) {
          try {
            const model = getGenerativeModel(fbAi, {
              model: fbModelName,
              systemInstruction: sysPrompt,
            });
            const result = await model.generateContent(parts);
            const fbText = result?.response?.text()?.trim();
            if (fbText) {
              firebaseAiBlockedCache = false;
              return { text: fbText, success: true, provider: 'firebase_ai' };
            }
          } catch (innerErr: any) {
            const msg = String(innerErr?.code || innerErr?.message || '').toLowerCase();
            if (msg.includes('api-not-enabled') || msg.includes('permission') || msg.includes('403') || msg.includes('app check')) {
              firebaseAiBlockedCache = true;
              break;
            }
          }
        }
      }
    } catch (err: any) {
      const msg = String(err?.code || err?.message || '').toLowerCase();
      if (msg.includes('api-not-enabled') || msg.includes('permission') || msg.includes('403')) {
        firebaseAiBlockedCache = true;
      }
    }
  }

  // 3. Optional local/custom AI backend (/api/ai/chat)
  try {
    const cap =
      typeof window !== 'undefined'
        ? (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
        : undefined;
    const customApiOrigin = (
      ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_ORIGIN) || ''
    ).trim();
    const isStaticHost =
      typeof window !== 'undefined' &&
      (Boolean(cap?.isNativePlatform?.()) ||
        window.location.protocol === 'capacitor:' ||
        window.location.protocol === 'file:' ||
        window.location.hostname.endsWith('github.io') ||
        window.location.port === '4173' ||
        ((window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') &&
          window.location.port === ''));
    if (isStaticHost && !customApiOrigin) {
      throw new Error('static_runtime_skip_api');
    }
    const endpoint = customApiOrigin ? `${customApiOrigin}/api/ai/chat` : '/api/ai/chat';
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    const apiRes = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        userText: promptText,
        history: history.slice(-6),
        systemInstruction: sysPrompt,
        imageBase64: options?.imageBase64,
        imageMimeType: options?.imageMimeType,
      }),
    });
    window.clearTimeout(timer);
    if (apiRes.ok) {
      const apiData = await apiRes.json();
      if (apiData?.ok && apiData?.text) {
        return { text: apiData.text, success: true, provider: 'backend_proxy' };
      }
    }
  } catch {
    // Fall through cleanly to local smart tutor + symbolic math + Wikipedia engine
  }

  // 4. Unbreakable Built-in Hybrid Tutor (On-Device OCR + Symbolic Math + Code/Language Mistake Detector + Wikipedia)
  const profile = TRACK_AI_PROFILES[track] || TRACK_AI_PROFILES.yks;
  const ocrExtractedText =
    options?.imageBase64
      ? await recognizeHomeworkTextFromImage(options.imageBase64, options.imageMimeType)
      : null;

  const smartText = await generateSmartCoachReply(userText, track, history, {
    hasImage: Boolean(options?.imageBase64),
    ocrExtractedText,
    trackTitle: profile.name,
    expertTitle: profile.expertTitle,
    trackBadge: profile.badge,
    trainingSettings: settings,
  });

  return {
    text: smartText,
    success: true,
    provider: 'local_tutor',
  };
}

export async function generateFlashcardsAndQuizFromNotes(
  noteText: string,
  track: AiTrackId
): Promise<{ flashcards: FlashcardItem[]; quiz: GeneratedQuizQuestion[] }> {
  const customKey = resolveGeminiApiKey();
  const profile = TRACK_AI_PROFILES[track] || TRACK_AI_PROFILES.yks;

  if (customKey && noteText.trim().length > 20) {
    try {
      const prompt = `Aşağıdaki ${profile.name} ders notundan tam olarak 3 adet Flashcard (bilgi kartı) ve 3 adet 4 şıklı çoktan seçmeli Quiz sorusu üret.
Sadece geçerli JSON döndür, başka hiçbir açıklama yazma. Şema:
{
  "flashcards": [{ "front": "Soru veya kavram", "back": "Net cevap", "tip": "Kısa ipucu" }],
  "quiz": [{ "question": "Soru metni", "options": ["A", "B", "C", "D"], "correctIndex": 0, "explanation": "Neden doğru" }]
}

Ders Notu:
${noteText.slice(0, 3500)}`;

      const client = new GoogleGenAI({ apiKey: customKey });
      const interaction = await client.interactions.create({
        model: GEMINI_LITE_MODEL as any,
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
        } as any,
      } as any);

      const rawJson = (interaction as any)?.output_text;
      if (rawJson) {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed.flashcards) && Array.isArray(parsed.quiz)) {
          return {
            flashcards: parsed.flashcards.map((f: any, idx: number) => ({
              id: `fc-${Date.now()}-${idx}`,
              front: String(f.front || ''),
              back: String(f.back || ''),
              tip: String(f.tip || profile.badge),
            })),
            quiz: parsed.quiz.map((q: any, idx: number) => ({
              id: `qz-${Date.now()}-${idx}`,
              question: String(q.question || ''),
              options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
              correctIndex: Number(q.correctIndex ?? 0),
              explanation: String(q.explanation || ''),
            })),
          };
        }
      }
    } catch {
      // Fall back to intelligent local note parser below
    }
  }

  // Also try Firebase AI Logic (`GoogleAIBackend`) for zero-key AI note generation when enabled
  if (firebaseAiBlockedCache !== true && noteText.trim().length > 20) {
    try {
      const app = getFirebaseAppInstance();
      if (app) {
        const fbAi = getAI(app, { backend: new GoogleAIBackend() });
        const fbModel = getGenerativeModel(fbAi, {
          model: 'gemini-2.5-flash-lite',
          generationConfig: { responseMimeType: 'application/json' },
        });
        const prompt = `Aşağıdaki ${profile.name} ders notundan tam olarak 3 adet Flashcard (bilgi kartı) ve 3 adet 4 şıklı çoktan seçmeli Quiz sorusu üret. Sadece JSON döndür: {"flashcards":[{"front":"","back":"","tip":""}],"quiz":[{"question":"","options":["","","",""],"correctIndex":0,"explanation":""}]}\n\nDers Notu:\n${noteText.slice(0, 3500)}`;
        const fbRes = await fbModel.generateContent(prompt);
        const rawJson = fbRes?.response?.text()?.trim();
        if (rawJson) {
          const parsed = JSON.parse(rawJson);
          if (Array.isArray(parsed.flashcards) && Array.isArray(parsed.quiz)) {
            firebaseAiBlockedCache = false;
            return {
              flashcards: parsed.flashcards.map((f: any, idx: number) => ({
                id: `fc-${Date.now()}-${idx}`,
                front: String(f.front || ''),
                back: String(f.back || ''),
                tip: String(f.tip || profile.badge),
              })),
              quiz: parsed.quiz.map((q: any, idx: number) => ({
                id: `qz-${Date.now()}-${idx}`,
                question: String(q.question || ''),
                options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ['A', 'B', 'C', 'D'],
                correctIndex: Number(q.correctIndex ?? 0),
                explanation: String(q.explanation || ''),
              })),
            };
          }
        }
      }
    } catch {
      // Fall back to intelligent local note parser below
    }
  }

  // Intelligent Local Note-to-Flashcard & Quiz Engine
  const sentences = noteText
    .split(/[.!?;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18);

  const flashcards: FlashcardItem[] = [];
  if (sentences.length > 0) {
    sentences.slice(0, 4).forEach((sentence, idx) => {
      const words = sentence.split(' ');
      const splitPoint = Math.max(3, Math.floor(words.length * 0.45));
      const keyword = words.slice(0, splitPoint).join(' ');
      flashcards.push({
        id: `fc-local-${idx}`,
        front: `📌 Kavram ${idx + 1}: "${keyword}..." ile ilgili kritik kural nedir?`,
        back: sentence,
        tip: `${profile.shortName} Not Özeti`,
      });
    });
  } else {
    flashcards.push({
      id: 'fc-default-1',
      front: `${profile.name} için ana çalışma kuralı nedir?`,
      back: profile.sampleNoteText,
      tip: profile.badge,
    });
  }

  // Track-specific default quiz bank combined with note context
  const trackQuizBank: Record<AiTrackId, GeneratedQuizQuestion[]> = {
    yks: [
      {
        id: 'yks-q1',
        question: 'ÖSYM paragraf sorularında "Bu parçadan aşağıdakilerden hangisine ulaşılamaz?" gibi olumsuz soru köklerinde en hızlı strateji nedir?',
        options: [
          'Önce şıklardan anahtar kelime seçip metinde tarayarak eleme yapmak',
          'Metni 3 kez baştan sona yavaşça okumak',
          'Sadece son cümleye bakıp işaretlemek',
          'Şıkları okumadan tahmin yürütmek',
        ],
        correctIndex: 0,
        explanation: 'Olumsuz soru köklerinde şıkları metinle eşleştirerek elemek süreden büyük tasarruf sağlar.',
      },
      {
        id: 'yks-q2',
        question: 'Yüzde ve kâr-zarar problemlerinde kesirli işlemlerle uğraşmamak için bütüne genellikle ne değer verilir?',
        options: ['1x', '100x', '7x', 'x/2'],
        correctIndex: 1,
        explanation: 'Bütüne 100x demek %20, %35 gibi yüzdelerin doğrudan tam sayı çıkmasını sağlar.',
      },
    ],
    lgs: [
      {
        id: 'lgs-q1',
        question: 'Küçük dikdörtgen fayansları yan yana getirerek büyük bir kare oluşturma sorusunda hangisi kullanılır?',
        options: ['EBOB', 'EKOK', 'Asal Çarpan Toplamı', 'Ortalama'],
        correctIndex: 1,
        explanation: 'Parçadan bütüne gidildiği için ortak katların en küçüğü yani EKOK hesaplanır.',
      },
      {
        id: 'lgs-q2',
        question: 'LGS Üslü İfadeler konusunda 2⁻³ ifadesinin değeri aşağıdakilerden hangisidir?',
        options: ['-8', '-6', '1/8', '1/6'],
        correctIndex: 2,
        explanation: 'Negatif üs sayıyı eksi yapmaz, tabanı çarpmaya göre ters çevirir: 1 / 2³ = 1/8.',
      },
    ],
    ehliyet: [
      {
        id: 'ehliyet-q1',
        question: 'Kavşakta karşılaşan ambulans ve itfaiye aracından hangisi ilk geçiş hakkına sahiptir?',
        options: ['İtfaiye', 'Ambulans (Can kurtaran)', 'Sağdaki araç', 'Hızlı olan'],
        correctIndex: 1,
        explanation: 'Geçiş üstünlüğü sıralamasında ilk hak daima can kurtaran (ambulans) aracınındır.',
      },
      {
        id: 'ehliyet-q2',
        question: 'Yetişkinlerde temel yaşam desteğinde kalp masajı / suni solunum oranı nedir?',
        options: ['15 / 1', '30 / 2', '10 / 2', '20 / 5'],
        correctIndex: 1,
        explanation: 'Yetişkinlerde 30 kalp basısı ve 2 suni solunum uygulanır (5 cm bası derinliği).',
      },
    ],
    kpss: [
      {
        id: 'kpss-q1',
        question: 'Osmanlı tarihinde Padişahın kendi gücünün üstünde kanun gücünü ilk kez kabul ettiği belge hangisidir?',
        options: ['Sened-i İttifak', 'Tanzimat Fermanı (1839)', 'Islahat Fermanı', 'Kanun-i Esasi'],
        correctIndex: 1,
        explanation: '1839 Tanzimat Fermanı ile ilk kez kanun üstünlüğü ilkesi benimsenmiştir.',
      },
      {
        id: 'kpss-q2',
        question: 'Anayasamıza göre milletvekili seçilme yaşı kaçtır?',
        options: ['25', '21', '18', '30'],
        correctIndex: 2,
        explanation: '2017 anayasa değişikliği ile milletvekili seçilme yaşı 18 olarak belirlenmiştir.',
      },
    ],
    dil: [
      {
        id: 'eng-q1',
        question: '"I am looking forward to ____ from you." cümlesindeki boşluğa hangisi gelmelidir?',
        options: ['hear', 'hearing', 'heard', 'to hear'],
        correctIndex: 1,
        explanation: '"look forward to" kalıbındaki "to" edat olduğu için ardından gelen fiil -ing (gerund) alır.',
      },
      {
        id: 'eng-q2',
        question: '"Give up" phrasal verb\'ünün Türkçe anlamı nedir?',
        options: ['Devam etmek', 'Vazgeçmek / Bırakmak', 'Keşfetmek', 'Ertelemek'],
        correctIndex: 1,
        explanation: '"Give up" bir alışkanlığı bırakmak veya bir hedeften vazgeçmek anlamına gelir.',
      },
    ],
    kodlama: [
      {
        id: 'cod-q1',
        question: 'Python\'da bir fonksiyon tanımlamak için hangi anahtar kelime kullanılır?',
        options: ['function', 'def', 'func', 'define'],
        correctIndex: 1,
        explanation: 'Python\'da fonksiyonlar "def fonksiyon_adi():" şeklinde tanımlanır.',
      },
      {
        id: 'cod-q2',
        question: '[x*2 for x in range(3)] çıktısı nedir?',
        options: ['[0, 2, 4]', '[2, 4, 6]', '[1, 2, 3]', '[0, 1, 2]'],
        correctIndex: 0,
        explanation: 'range(3) değerleri 0, 1, 2 üretir; her biri 2 ile çarpılınca [0, 2, 4] elde edilir.',
      },
    ],
    satranc: [
      {
        id: 'chs-q1',
        question: 'Satrançta Şahı güvene alıp Kaleyi oyuna sokan tek çift-taş hamlesi hangisidir?',
        options: ['Geçerken Alma', 'Rok (Castling)', 'Pat', 'Terfi'],
        correctIndex: 1,
        explanation: 'Rok hamlesi Şahı 2 kare kale yönüne kaydırıp Kaleyi yanından geçirir.',
      },
      {
        id: 'chs-q2',
        question: 'Aynı anda tek taşla rakibin 2 veya daha fazla değerli taşına saldırma taktiğine ne denir?',
        options: ['Açmaz', 'Çatal (Fork)', 'Şiş', 'Zugzwang'],
        correctIndex: 1,
        explanation: 'Tek taşla iki hedefe aynı anda saldırmaya Çatal (Fork) denir.',
      },
    ],
    genel: [
      {
        id: 'gen-q1',
        question: 'Kalıcı hafıza için en etkili tekrar stratejisi hangisidir?',
        options: ['Sadece sınav gecesi okumak', 'Aralıklı tekrar (1-3-7. gün)', 'Hiç not tutmamak', 'Mola vermeden 6 saat çalışmak'],
        correctIndex: 1,
        explanation: 'Aralıklı tekrar (Spaced Repetition) bilginin uzun süreli belleğe yerleşmesini hızlandırır.',
      },
    ],
  };

  return {
    flashcards,
    quiz: trackQuizBank[track] || trackQuizBank.yks,
  };
}

export function generateSmartStudyPlan(
  track: AiTrackId,
  dailyHours: 1 | 2 | 4,
  focusSubject: string
): StudyPlanTask[] {
  const profile = TRACK_AI_PROFILES[track] || TRACK_AI_PROFILES.yks;
  const subj = focusSubject || profile.subjects[0];

  if (track === 'lgs') {
    const base: StudyPlanTask[] = [
      {
        id: 'plan-lgs-1',
        subject: subj,
        title: `${subj} • 15 Adet MEB Yeni Nesil Mantık Sorusu`,
        durationMin: 25,
        xpReward: 40,
        completed: false,
        tag: 'Yeni Nesil',
      },
      {
        id: 'plan-lgs-2',
        subject: 'LGS Türkçe',
        title: '10 Adet Görsel & Sözel Muhakeme Paragrafı',
        durationMin: 15,
        xpReward: 25,
        completed: false,
        tag: 'Hızlanma',
      },
      {
        id: 'plan-lgs-3',
        subject: 'Fen / İnkılap',
        title: 'Yanlış Defterindeki 5 Soruyu Maskotla Tekrar Et',
        durationMin: 15,
        xpReward: 30,
        completed: false,
        tag: 'Tekrar',
      },
    ];
    if (dailyHours >= 2) {
      base.push({
        id: 'plan-lgs-4',
        subject: 'LGS Deneme',
        title: '20 Soruluk Mini Sayısal Karma Testi (Süreli)',
        durationMin: 35,
        xpReward: 60,
        completed: false,
        tag: 'Süre Kontrol',
      });
    }
    if (dailyHours >= 4) {
      base.push({
        id: 'plan-lgs-5',
        subject: 'İnkılap & Din & İngilizce',
        title: 'Sözel Bölüm 30 Soru Tam Tekrar',
        durationMin: 40,
        xpReward: 75,
        completed: false,
        tag: 'Sözel Tamamla',
      });
    }
    return base;
  }

  if (track === 'kpss') {
    const base: StudyPlanTask[] = [
      {
        id: 'plan-kpss-1',
        subject: subj,
        title: `${subj} • ÖSYM Çıkmış Kalıp Tekrarı & 20 Soru`,
        durationMin: 30,
        xpReward: 45,
        completed: false,
        tag: 'GY-GK',
      },
      {
        id: 'plan-kpss-2',
        subject: 'Sözel Mantık',
        title: 'Tablo Kurmalı 3 Sözel Mantık Seti Çözümü',
        durationMin: 20,
        xpReward: 35,
        completed: false,
        tag: 'Mantık',
      },
    ];
    if (dailyHours >= 2) {
      base.push({
        id: 'plan-kpss-3',
        subject: 'Vatandaşlık & Güncel',
        title: 'Anayasa & Güncel Bilgiler Flashcard Tekrarı',
        durationMin: 25,
        xpReward: 40,
        completed: false,
        tag: 'Hafıza',
      });
    }
    if (dailyHours >= 4) {
      base.push({
        id: 'plan-kpss-4',
        subject: 'Genel Kültür Karma',
        title: '60 Soruluk Tarih-Coğrafya-Vatandaşlık Denemesi',
        durationMin: 55,
        xpReward: 90,
        completed: false,
        tag: 'Deneme',
      });
    }
    return base;
  }

  if (track === 'dil') {
    return [
      {
        id: 'plan-eng-1',
        subject: subj,
        title: '10 Yeni Kelime & Phrasal Verb Örnek Cümle Kurma',
        durationMin: 20,
        xpReward: 35,
        completed: false,
        tag: 'Vocabulary',
      },
      {
        id: 'plan-eng-2',
        subject: 'Reading & Grammar',
        title: '2 Kısa İngilizce Parça Okuma & Zaman Analizi',
        durationMin: 25,
        xpReward: 45,
        completed: false,
        tag: 'CEFR',
      },
      ...(dailyHours >= 2
        ? [
            {
              id: 'plan-eng-3',
              subject: 'Speaking',
              title: 'Knowza AI Koç ile Sesli İngilizce Diyalog Pratiği',
              durationMin: 15,
              xpReward: 40,
              completed: false,
              tag: 'Sesli',
            },
          ]
        : []),
    ];
  }

  if (track === 'kodlama') {
    return [
      {
        id: 'plan-cod-1',
        subject: subj,
        title: 'Kod Lab\'da 2 Algoritma Problemi Çözümü',
        durationMin: 30,
        xpReward: 50,
        completed: false,
        tag: 'Pratik',
      },
      {
        id: 'plan-cod-2',
        subject: 'Debug & Okuma',
        title: 'Fonksiyon & Döngü Çıktısı Tahmin Testi',
        durationMin: 20,
        xpReward: 35,
        completed: false,
        tag: 'Mantık',
      },
    ];
  }

  if (track === 'ehliyet') {
    return [
      {
        id: 'plan-ehl-1',
        subject: subj,
        title: '50 Soruluk MEB e-Sınav Denemesi (70+ Geçer)',
        durationMin: 35,
        xpReward: 55,
        completed: false,
        tag: 'e-Sınav',
      },
      {
        id: 'plan-ehl-2',
        subject: 'İlk Yardım & Trafik',
        title: 'Kalp Masajı (30/2), Geçiş Üstünlüğü ve Levha Tekrarı',
        durationMin: 20,
        xpReward: 35,
        completed: false,
        tag: 'Altın Kurallar',
      },
    ];
  }

  if (track === 'satranc') {
    return [
      {
        id: 'plan-chess-1',
        subject: subj,
        title: '5 Adet Taktik Bulmaca (Çatal, Açmaz ve Mat Kalıpları)',
        durationMin: 15,
        xpReward: 40,
        completed: false,
        tag: 'Taktik',
      },
      {
        id: 'plan-chess-2',
        subject: 'Canlı & AI Maç',
        title: 'Satranç Arenada AI veya Online Rakibe Karşı 1 Tam Maç Oyna',
        durationMin: 20,
        xpReward: 60,
        completed: false,
        tag: 'Arena ♟️',
      },
      ...(dailyHours >= 2
        ? [
            {
              id: 'plan-chess-3',
              subject: 'Açılış & Oyun Sonu',
              title: 'İtalyan Açılışı, Rok Güvenliği ve Piyon Terfi Dersi Çöz',
              durationMin: 20,
              xpReward: 45,
              completed: false,
              tag: 'Büyükusta',
            },
          ]
        : []),
    ];
  }

  if (track === 'genel') {
    return [
      {
        id: 'plan-genel-1',
        subject: 'Hızlı Tekrar',
        title: 'Seçtiğin Alandan 1 Kısa Konu Testi Çöz (10 dk)',
        durationMin: 10,
        xpReward: 30,
        completed: false,
        tag: 'Odak',
      },
      {
        id: 'plan-genel-2',
        subject: 'Strateji & Zihin',
        title: 'Satranç veya 1v1 Düelloda 1 Hızlı Zihin Antrenmanı Yap',
        durationMin: 15,
        xpReward: 45,
        completed: false,
        tag: 'Egzersiz',
      },
    ];
  }

  // Default: YKS (TYT - AYT)
  const yksBase: StudyPlanTask[] = [
    {
      id: 'plan-yks-1',
      subject: 'TYT Paragraf',
      title: '20 Paragraf Sorusu (Maksimum 22 Dakika Süre Tut!)',
      durationMin: 22,
      xpReward: 40,
      completed: false,
      tag: 'Hız & Rutin',
    },
    {
      id: 'plan-yks-2',
      subject: subj,
      title: `${subj} • 20 ÖSYM Tarzı Soru & Hata Analizi`,
      durationMin: 35,
      xpReward: 55,
      completed: false,
      tag: 'Net Artır',
    },
  ];
  if (dailyHours >= 2) {
    yksBase.push({
      id: 'plan-yks-3',
      subject: 'TYT Problem / Geometri',
      title: '12 Yeni Nesil Problem + 8 Üçgen/Geometri Sorusu',
      durationMin: 35,
      xpReward: 55,
      completed: false,
      tag: 'Kritik',
    });
  }
  if (dailyHours >= 4) {
    yksBase.push({
      id: 'plan-yks-4',
      subject: 'AYT Alan Odak',
      title: '60 Dk AYT Konu Peşine 25 Soruluk Karma Test',
      durationMin: 60,
      xpReward: 100,
      completed: false,
      tag: 'Derece',
    });
  }
  return yksBase;
}

/**
 * Generates a fresh 5-question interactive Lesson using Gemini / Firebase AI when online,
 * or synthesizes randomized curriculum + procedural questions offline so users always get fresh tests.
 */
export async function generateDynamicAiLesson(
  courseId: CourseCategory,
  topicHint?: string,
  fallbackPool: Lesson[] = []
): Promise<Lesson> {
  const track = normalizeAiTrack(courseId);
  const profile = TRACK_AI_PROFILES[track] || TRACK_AI_PROFILES.yks;
  const focusTopic = (topicHint || profile.subjects[0] || profile.name).trim();
  const customKey = resolveGeminiApiKey();

  const buildLessonFromJson = (rawJson: string): Lesson | null => {
    try {
      const cleaned = rawJson.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      const rawQuestions = Array.isArray(parsed?.questions) ? parsed.questions : [];
      if (rawQuestions.length < 3) return null;

      const questions: Question[] = rawQuestions.slice(0, 5).map((q: any, idx: number) => {
        const opts: string[] = Array.isArray(q.options) && q.options.length >= 4
          ? q.options.slice(0, 4).map((o: unknown) => String(o || '').trim() || `Seçenek`)
          : track === 'satranc'
      ? [
          {
            id: `ai-dyn-chess-1-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'Satrançta Şah ve Kalenin aynı hamlede yer değiştirerek Şahı güvene aldığı özel hamlenin adı nedir?',
            explanation: 'Rok (Castling), Şahı 2 kare kale yönüne kaydırıp kaleyi yanından geçiren tek çift-taş hamlesidir.',
            difficulty: 'kolay',
            options: [
              { id: 'o1', text: 'Rok (Castling)', isCorrect: true },
              { id: 'o2', text: 'Geçerken Alma', isCorrect: false },
              { id: 'o3', text: 'Piyon Terfisi', isCorrect: false },
              { id: 'o4', text: 'Pat', isCorrect: false },
            ],
          },
          {
            id: `ai-dyn-chess-2-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'Satrançta taşların klasik puan değerlerine göre 1 Kale kaç piyon değerindedir?',
            explanation: 'Piyon=1, At=3, Fil=3, Kale=5, Vezir=9 puan değerindedir.',
            difficulty: 'kolay',
            options: [
              { id: 'o1', text: '5 Piyon', isCorrect: true },
              { id: 'o2', text: '3 Piyon', isCorrect: false },
              { id: 'o3', text: '7 Piyon', isCorrect: false },
              { id: 'o4', text: '9 Piyon', isCorrect: false },
            ],
          },
        ]
      : ['Seçenek A', 'Seçenek B', 'Seçenek C', 'Seçenek D'];
        const correctIdx = Math.min(3, Math.max(0, Number(q.correctIndex ?? 0)));
        return {
          id: `ai-q-${Date.now()}-${idx}`,
          type: 'multiple_choice',
          prompt: String(q.prompt || q.question || `Soru ${idx + 1}`),
          explanation: String(q.explanation || 'Adım adım çözümü kontrol et.'),
          difficulty: 'orta',
          options: opts.map((text, oIdx) => ({
            id: `opt-${idx}-${oIdx}`,
            text,
            isCorrect: oIdx === correctIdx,
          })),
        };
      });

      return {
        id: `ai-test-${courseId}-${Date.now()}`,
        unitId: `ai-unit-${courseId}`,
        title: String(parsed?.title || `AI Güncel Test: ${focusTopic}`),
        description: `Yapay zeka tarafından "${focusTopic}" için taze üretilmiş 5 soruluk güncel test`,
        xpReward: 60,
        gemReward: 15,
        type: 'practice',
        summaryNotes: Array.isArray(parsed?.summaryNotes)
          ? parsed.summaryNotes.slice(0, 4).map(String)
          : [`${focusTopic} konusunda güncel müfredat soruları`, 'Her sorudan sonra çözüm notunu incele!'],
        questions,
      };
    } catch {
      return null;
    }
  };

  const jsonPrompt = `${profile.name} (${focusTopic}) için 2026 güncel müfredatına uygun 5 adet özgün, öğretici, 4 şıklı çoktan seçmeli soru üret.
Sadece geçerli JSON döndür, başka açıklama yazma:
{
  "title": "Kısa Test Başlığı",
  "summaryNotes": ["1. kısa kural ipucu", "2. kısa formül/taktik"],
  "questions": [
    {
      "prompt": "Soru metni",
      "options": ["A metni", "B metni", "C metni", "D metni"],
      "correctIndex": 0,
      "explanation": "Neden doğru olduğuna dair net 1-2 cümle açıklama"
    }
  ]
}`;

  if (customKey) {
    try {
      const client = new GoogleGenAI({ apiKey: customKey });
      const interaction = await client.interactions.create({
        model: GEMINI_LITE_MODEL as any,
        input: jsonPrompt,
        response_format: { type: 'text', mime_type: 'application/json' } as any,
      } as any);
      const rawJson = (interaction as any)?.output_text;
      if (rawJson) {
        const built = buildLessonFromJson(rawJson);
        if (built) return built;
      }
    } catch {
      // fall through cleanly
    }
  }

  if (firebaseAiBlockedCache !== true) {
    try {
      const app = getFirebaseAppInstance();
      if (app) {
        const fbAi = getAI(app, { backend: new GoogleAIBackend() });
        const fbModel = getGenerativeModel(fbAi, {
          model: 'gemini-2.5-flash-lite',
          generationConfig: { responseMimeType: 'application/json' },
        });
        const fbRes = await fbModel.generateContent(jsonPrompt);
        const rawJson = fbRes?.response?.text()?.trim();
        if (rawJson) {
          firebaseAiBlockedCache = false;
          const built = buildLessonFromJson(rawJson);
          if (built) return built;
        }
      }
    } catch (err: any) {
      const msg = String(err?.code || err?.message || '').toLowerCase();
      if (msg.includes('api-not-enabled') || msg.includes('permission') || msg.includes('403')) {
        firebaseAiBlockedCache = true;
      }
    }
  }

  // Fallback: Synthesize fresh randomized questions (procedural math + shuffled track bank)
  const a = 2 + Math.floor(Math.random() * 6);
  const xVal = 2 + Math.floor(Math.random() * 8);
  const b = 3 + Math.floor(Math.random() * 12);
  const rhs = a * xVal + b;

  const pct = [10, 20, 25, 40][Math.floor(Math.random() * 4)];
  const basePrice = [100, 200, 400, 500][Math.floor(Math.random() * 4)];
  const discounted = basePrice - (basePrice * pct) / 100;

  const proceduralQuestions: Question[] =
    track === 'dil'
      ? [
          {
            id: `ai-dyn-dil-1-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'She ___ in Istanbul for three years, and she still loves living there.',
            explanation: 'Geçmişte başlayıp etkisi/durumu hâlâ devam eden eylemlerde Present Perfect (has lived) kullanılır.',
            difficulty: 'orta',
            options: [
              { id: 'o1', text: 'has lived', isCorrect: true },
              { id: 'o2', text: 'was living', isCorrect: false },
              { id: 'o3', text: 'will living', isCorrect: false },
              { id: 'o4', text: 'is lived', isCorrect: false },
            ],
          },
          {
            id: `ai-dyn-dil-2-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'Which phrasal verb means "to postpone / delay until later"?',
            explanation: '"Put off" ertelemek anlamına gelir. "Put on" giymek, "give up" vazgeçmek demektir.',
            difficulty: 'orta',
            options: [
              { id: 'o1', text: 'put off', isCorrect: true },
              { id: 'o2', text: 'put on', isCorrect: false },
              { id: 'o3', text: 'look after', isCorrect: false },
              { id: 'o4', text: 'give away', isCorrect: false },
            ],
          },
        ]
      : track === 'ehliyet'
      ? [
          {
            id: `ai-dyn-ehl-1-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'Kontrolsüz kavşakta karşılaşan otomobil ile motorsuz taşıt (bisiklet) sürücüsünden hangisi ilk geçiş hakkına sahiptir?',
            explanation: 'Motorsuz taşıtlar motorlu taşıtlara yol vermek zorundadır; ilk geçiş hakkı otomobilindir.',
            difficulty: 'orta',
            options: [
              { id: 'o1', text: 'Otomobil sürücüsü', isCorrect: true },
              { id: 'o2', text: 'Bisiklet sürücüsü', isCorrect: false },
              { id: 'o3', text: 'Hızlı gelen araç', isCorrect: false },
              { id: 'o4', text: 'Sol taraftan gelen araç', isCorrect: false },
            ],
          },
        ]
      : track === 'kodlama'
      ? [
          {
            id: `ai-dyn-cod-1-${Date.now()}`,
            type: 'multiple_choice',
            prompt: `Python'da \`[x * ${a} for x in range(3)]\` list comprehension çıktısı nedir?`,
            explanation: `range(3) = 0, 1, 2 üretir. Her eleman ${a} ile çarpıldığında [0, ${a}, ${a * 2}] elde edilir.`,
            difficulty: 'orta',
            options: [
              { id: 'o1', text: `[0, ${a}, ${a * 2}]`, isCorrect: true },
              { id: 'o2', text: `[${a}, ${a * 2}, ${a * 3}]`, isCorrect: false },
              { id: 'o3', text: `[0, 1, 2]`, isCorrect: false },
              { id: 'o4', text: `(${a}, ${a * 2})`, isCorrect: false },
            ],
          },
        ]
      : track === 'satranc'
      ? [
          {
            id: `ai-dyn-chess-1-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'Satrançta Şah ve Kalenin aynı hamlede yer değiştirerek Şahı güvene aldığı özel hamlenin adı nedir?',
            explanation: 'Rok (Castling), Şahı 2 kare kale yönüne kaydırıp kaleyi yanından geçiren tek çift-taş hamlesidir.',
            difficulty: 'kolay',
            options: [
              { id: 'o1', text: 'Rok (Castling)', isCorrect: true },
              { id: 'o2', text: 'Geçerken Alma', isCorrect: false },
              { id: 'o3', text: 'Piyon Terfisi', isCorrect: false },
              { id: 'o4', text: 'Pat', isCorrect: false },
            ],
          },
          {
            id: `ai-dyn-chess-2-${Date.now()}`,
            type: 'multiple_choice',
            prompt: 'Satrançta taşların klasik puan değerlerine göre 1 Kale kaç piyon değerindedir?',
            explanation: 'Piyon=1, At=3, Fil=3, Kale=5, Vezir=9 puan değerindedir.',
            difficulty: 'kolay',
            options: [
              { id: 'o1', text: '5 Piyon', isCorrect: true },
              { id: 'o2', text: '3 Piyon', isCorrect: false },
              { id: 'o3', text: '7 Piyon', isCorrect: false },
              { id: 'o4', text: '9 Piyon', isCorrect: false },
            ],
          },
        ]
      : [
          {
            id: `ai-dyn-math-1-${Date.now()}`,
            type: 'multiple_choice',
            prompt: `${a}x + ${b} = ${rhs} denkleminde x değeri kaçtır?`,
            explanation: `${a}x = ${rhs} - ${b} = ${rhs - b} ⇒ x = ${rhs - b} / ${a} = ${xVal} bulunur.`,
            difficulty: 'kolay',
            options: [
              { id: 'o1', text: String(xVal), isCorrect: true },
              { id: 'o2', text: String(xVal + 2), isCorrect: false },
              { id: 'o3', text: String(Math.max(1, xVal - 1)), isCorrect: false },
              { id: 'o4', text: String(xVal + 4), isCorrect: false },
            ],
          },
          {
            id: `ai-dyn-math-2-${Date.now()}`,
            type: 'multiple_choice',
            prompt: `Etiket fiyatı ${basePrice} TL olan bir ürüne %${pct} indirim yapılırsa yeni fiyatı kaç TL olur?`,
            explanation: `${basePrice} × ${pct}/100 = ${(basePrice * pct) / 100} TL indirim olur. ${basePrice} - ${(basePrice * pct) / 100} = ${discounted} TL.`,
            difficulty: 'kolay',
            options: [
              { id: 'o1', text: `${discounted} TL`, isCorrect: true },
              { id: 'o2', text: `${discounted + 20} TL`, isCorrect: false },
              { id: 'o3', text: `${Math.max(10, discounted - 20)} TL`, isCorrect: false },
              { id: 'o4', text: `${basePrice - pct} TL`, isCorrect: false },
            ],
          },
        ];

  const poolQuestions = fallbackPool
    .flatMap((l) => l.questions || [])
    .filter((q) => q.type === 'multiple_choice')
    .sort(() => Math.random() - 0.5);

  const combined = [...proceduralQuestions, ...poolQuestions].slice(0, 5);

  return {
    id: `ai-test-${courseId}-${Date.now()}`,
    unitId: `ai-unit-${courseId}`,
    title: `✨ AI Güncel Karma Test (${profile.shortName})`,
    description: `${profile.name} için anlık oluşturulmuş 5 soruluk karma pratik testi`,
    xpReward: 60,
    gemReward: 15,
    type: 'practice',
    summaryNotes: [
      `${profile.badge} • Karma hız ve bilgi testi`,
      'Takıldığın soruları bitişte Hata Defterinden veya AI Koçtan tekrar çözebilirsin.',
    ],
    questions: combined,
  };
}
