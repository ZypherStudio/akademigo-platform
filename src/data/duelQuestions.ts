export type DuelDifficultyTier = 1 | 2 | 3 | 4;

export interface DuelQuestion {
  id: number;
  prompt: string;
  options: string[];
  correctAnswer: string;
  category: string;
  difficulty: DuelDifficultyTier;
}

export interface DuelDifficultyMeta {
  tier: DuelDifficultyTier;
  badgeTr: string;
  levelLabelTr: string;
  descriptionTr: string;
  roundSeconds: number;
}

export function getDuelDifficultyMeta(
  eloRating = 1000,
  leagueDivisionIndex = 0
): DuelDifficultyMeta {
  const safeElo = Number(eloRating || 1000);
  const safeDiv = Math.max(0, Number(leagueDivisionIndex || 0));

  let eloTier: DuelDifficultyTier = 1;
  if (safeElo >= 1600) eloTier = 4;
  else if (safeElo >= 1350) eloTier = 3;
  else if (safeElo >= 1150) eloTier = 2;

  const divTier: DuelDifficultyTier =
    safeDiv >= 4 ? 4 : safeDiv === 3 ? 3 : safeDiv >= 1 ? 2 : 1;

  const tier = Math.max(eloTier, divTier) as DuelDifficultyTier;

  if (tier === 4) {
    return {
      tier: 4,
      badgeTr: 'Seviye 4 • Şampiyon & Büyükusta',
      levelLabelTr: 'Usta ÖSYM / İleri Analiz',
      descriptionTr: 'Ligin ve ELO puanın en üst kademede: ileri matematik, AYT fen ve derin mantık soruları gelir.',
      roundSeconds: 12,
    };
  }
  if (tier === 3) {
    return {
      tier: 3,
      badgeTr: 'Seviye 3 • Altın & Elmas Ligi',
      levelLabelTr: 'Zor Sınav Seviyesi',
      descriptionTr: 'Lig yükseldiği için seçici TYT/KPSS, ileri İngilizce ve algoritma soruları aktif.',
      roundSeconds: 11,
    };
  }
  if (tier === 2) {
    return {
      tier: 2,
      badgeTr: 'Seviye 2 • Gümüş Kümesi',
      levelLabelTr: 'Orta Düzey Karma',
      descriptionTr: 'Gümüş lige çıktın! Temel soruların yerini çok adımlı orta seviye sorular aldı.',
      roundSeconds: 10,
    };
  }
  return {
    tier: 1,
    badgeTr: 'Seviye 1 • Bronz Kümesi',
    levelLabelTr: 'Temel Hız Soruları',
    descriptionTr: 'Başlangıç kümesi soruları. Lig ve ELO puanın yükseldikçe soru zorluğu otomatik artar.',
    roundSeconds: 10,
  };
}

export const DUEL_QUESTIONS: DuelQuestion[] = [
  // ==================== TIER 1 (BRONZ / TEMEL - 12 SORU) ====================
  {
    id: 1,
    prompt: '2³ + 3² işleminin sonucu kaçtır?',
    options: ['15', '17', '18', '19'],
    correctAnswer: '17',
    category: 'Matematik',
    difficulty: 1,
  },
  {
    id: 2,
    prompt: 'En küçük ve tek çift asal sayı kaçtır?',
    options: ['1', '2', '3', '0'],
    correctAnswer: '2',
    category: 'Matematik',
    difficulty: 1,
  },
  {
    id: 3,
    prompt: 'Hücrenin enerji santrali olarak bilinen organel hangisidir?',
    options: ['Mitokondri', 'Ribozom', 'Golgi', 'Koful'],
    correctAnswer: 'Mitokondri',
    category: 'Biyoloji',
    difficulty: 1,
  },
  {
    id: 4,
    prompt: '"Nice to meet you" diyen birine en kibar karşılık nedir?',
    options: ['Nice to meet you too', 'Yes, I do', 'Goodbye now', 'I am student'],
    correctAnswer: 'Nice to meet you too',
    category: 'İngilizce',
    difficulty: 1,
  },
  {
    id: 5,
    prompt: 'Python\'da listeye sonradan eleman eklemek için hangi metod kullanılır?',
    options: ['.append()', '.push()', '.add()', '.insertEnd()'],
    correctAnswer: '.append()',
    category: 'Kodlama',
    difficulty: 1,
  },
  {
    id: 6,
    prompt: 'Türkiye Cumhuriyeti\'nin ilk Başbakanı kimdir?',
    options: ['İsmet İnönü', 'Fevzi Çakmak', 'Kazım Karabekir', 'Celal Bayar'],
    correctAnswer: 'İsmet İnönü',
    category: 'Tarih',
    difficulty: 1,
  },
  {
    id: 7,
    prompt: 'Bir dik üçgende dik kenarlar 6 ve 8 cm ise hipotenüs kaç cm\'dir?',
    options: ['10', '12', '14', '16'],
    correctAnswer: '10',
    category: 'Geometri',
    difficulty: 1,
  },
  {
    id: 8,
    prompt: 'Periyodik tabloda sembolü "Au" olan element hangisidir?',
    options: ['Altın', 'Gümüş', 'Bakır', 'Demir'],
    correctAnswer: 'Altın',
    category: 'Kimya',
    difficulty: 1,
  },
  {
    id: 9,
    prompt: 'Türkçe yazım kurallarına göre hangi sözcük daima ayrı yazılır?',
    options: ['Şey', 'Biraz', 'Birkaç', 'Birtakım'],
    correctAnswer: 'Şey',
    category: 'Türkçe',
    difficulty: 1,
  },
  {
    id: 10,
    prompt: '1 Megabayt (MB) ikili sistemde kaç Kilobayttır (KB)?',
    options: ['1024 KB', '1000 KB', '512 KB', '2048 KB'],
    correctAnswer: '1024 KB',
    category: 'Bilgisayar',
    difficulty: 1,
  },
  {
    id: 11,
    prompt: 'Lozan Barış Antlaşması hangi yılda imzalanmıştır?',
    options: ['1923', '1920', '1922', '1924'],
    correctAnswer: '1923',
    category: 'Tarih',
    difficulty: 1,
  },
  {
    id: 12,
    prompt: 'Bir satranç tahtasında toplam kaç kare vardır?',
    options: ['64', '48', '81', '100'],
    correctAnswer: '64',
    category: 'Genel Kültür',
    difficulty: 1,
  },

  // ==================== TIER 2 (GÜMÜŞ / ORTA - 12 SORU) ====================
  {
    id: 13,
    prompt: 'x + y = 10 ve x - y = 4 ise x · y çarpımı kaçtır?',
    options: ['21', '18', '24', '20'],
    correctAnswer: '21',
    category: 'Matematik',
    difficulty: 2,
  },
  {
    id: 14,
    prompt: 'Kurtuluş Savaşı\'nda Doğu Cephesi hangi antlaşma ile kapanmıştır?',
    options: ['Gümrü Antlaşması', 'Lozan Barış', 'Mudanya Mütarekesi', 'Ankara Antlaşması'],
    correctAnswer: 'Gümrü Antlaşması',
    category: 'Tarih',
    difficulty: 2,
  },
  {
    id: 15,
    prompt: 'Python\'da bir sözlüğün anahtarlarını döndüren metod hangisidir?',
    options: ['.keys()', '.values()', '.items()', '.get()'],
    correctAnswer: '.keys()',
    category: 'Kodlama',
    difficulty: 2,
  },
  {
    id: 16,
    prompt: 'DNA molekülünde Guanin bazının karşısına hangi baz eşleşir?',
    options: ['Sitozin', 'Adenin', 'Timin', 'Urasil'],
    correctAnswer: 'Sitozin',
    category: 'Biyoloji',
    difficulty: 2,
  },
  {
    id: 17,
    prompt: '"Carry out" İngilizce phrasal verb\'ünün en yakın eş anlamlısı nedir?',
    options: ['Execute / Perform', 'Cancel', 'Delay', 'Forget'],
    correctAnswer: 'Execute / Perform',
    category: 'İngilizce',
    difficulty: 2,
  },
  {
    id: 18,
    prompt: 'UNESCO Dünya Mirası listesine 2023\'te giren Gordion Antik Kenti hangi ilimizdedir?',
    options: ['Ankara', 'Konya', 'Eskişehir', 'Nevşehir'],
    correctAnswer: 'Ankara',
    category: 'KPSS Genel Kültür',
    difficulty: 2,
  },
  {
    id: 19,
    prompt: 'Bir sayının %20 eksiği 64 ise bu sayının %25 fazlası kaçtır?',
    options: ['100', '96', '80', '110'],
    correctAnswer: '100',
    category: 'Matematik',
    difficulty: 2,
  },
  {
    id: 20,
    prompt: 'JavaScript\'te yeniden atama yapılamayan blok kapsamlı sabit nasıl tanımlanır?',
    options: ['const', 'let', 'var', 'static'],
    correctAnswer: 'const',
    category: 'Kodlama',
    difficulty: 2,
  },
  {
    id: 21,
    prompt: 'Işık yılı neyi ölçmek için kullanılan bir birimdir?',
    options: ['Mesafe (Uzunluk)', 'Zaman', 'Hız', 'Parlaklık'],
    correctAnswer: 'Mesafe (Uzunluk)',
    category: 'Fizik',
    difficulty: 2,
  },
  {
    id: 22,
    prompt: 'Bir mal %25 kârla 250 TL\'ye satılıyorsa maliyeti kaç TL\'dir?',
    options: ['200 TL', '187,5 TL', '210 TL', '175 TL'],
    correctAnswer: '200 TL',
    category: 'Matematik',
    difficulty: 2,
  },
  {
    id: 23,
    prompt: 'Maddenin 4. hali plazmaya günlük hayattan en net örnek hangisidir?',
    options: ['Yıldırım & Şimşek', 'Buz küpü', 'Su buharı', 'Kuru buz'],
    correctAnswer: 'Yıldırım & Şimşek',
    category: 'Fizik',
    difficulty: 2,
  },
  {
    id: 24,
    prompt: 'Türkiye\'nin ilk astronotu Alper Gezeravcı hangi uzay misyonuyla uçmuştur?',
    options: ['Ax-3', 'Apollo 11', 'Artemis 2', 'Crew Dragon 1'],
    correctAnswer: 'Ax-3',
    category: 'Güncel Bilgi',
    difficulty: 2,
  },

  // ==================== TIER 3 (ALTIN & ELMAS / ZOR - 12 SORU) ====================
  {
    id: 25,
    prompt: 'x² - 7x + 10 = 0 denkleminin köklerinin kareleri toplamı kaçtır?',
    options: ['29', '25', '21', '49'],
    correctAnswer: '29',
    category: 'AYT Matematik',
    difficulty: 3,
  },
  {
    id: 26,
    prompt: 'log₂(32) + log₃(27) - log₅(25) işleminin sonucu kaçtır?',
    options: ['6', '8', '5', '4'],
    correctAnswer: '6',
    category: 'AYT Matematik',
    difficulty: 3,
  },
  {
    id: 27,
    prompt: 'Bir dik üçgende hipotenüse ait kenarortay 7,5 cm ve dik kenarlardan biri 9 cm ise alan kaç cm²dir?',
    options: ['54', '60', '45', '108'],
    correctAnswer: '54',
    category: 'Geometri',
    difficulty: 3,
  },
  {
    id: 28,
    prompt: '"Scarcely had we arrived at the station ____ the train departed." boşluğa hangisi gelir?',
    options: ['when', 'than', 'that', 'while'],
    correctAnswer: 'when',
    category: 'İngilizce (YDT)',
    difficulty: 3,
  },
  {
    id: 29,
    prompt: 'İkili arama (Binary Search) algoritmasının n elemanlı sıralı dizideki en kötü durum zaman karmaşıklığı nedir?',
    options: ['O(log n)', 'O(n)', 'O(n log n)', 'O(1)'],
    correctAnswer: 'O(log n)',
    category: 'Algoritma',
    difficulty: 3,
  },
  {
    id: 30,
    prompt: 'Osmanlı Devleti\'nde ilk kâğıt para olan "Kaime" hangi padişah döneminde basılmıştır?',
    options: ['Abdülmecid', 'II. Mahmud', 'Abdülaziz', 'III. Selim'],
    correctAnswer: 'Abdülmecid',
    category: 'KPSS Tarih',
    difficulty: 3,
  },
  {
    id: 31,
    prompt: 'Sürtünmesiz ortamda serbest düşmeye bırakılan cisim 4. saniyenin sonunda yere çarpıyor. Yüksekliği kaç metredir? (g=10 m/s²)',
    options: ['80 m', '40 m', '160 m', '60 m'],
    correctAnswer: '80 m',
    category: 'AYT Fizik',
    difficulty: 3,
  },
  {
    id: 32,
    prompt: '25 °C\'de pH değeri 2 olan HCl sulu çözeltisindeki [OH⁻] derişimi kaç molardır?',
    options: ['10⁻¹² M', '10⁻² M', '10⁻⁷ M', '10⁻¹⁰ M'],
    correctAnswer: '10⁻¹² M',
    category: 'AYT Kimya',
    difficulty: 3,
  },
  {
    id: 33,
    prompt: 'Ökaryot bir hücrede oksijenli solunumun Krebs döngüsü reaksiyonları nerede gerçekleşir?',
    options: ['Mitokondri matriksi', 'Sitoplazma', 'Mitokondri kristası', 'Kloroplast stroması'],
    correctAnswer: 'Mitokondri matriksi',
    category: 'AYT Biyoloji',
    difficulty: 3,
  },
  {
    id: 34,
    prompt: '"Alışılagelmişin dışına çıkmak" anlamındaki Türkçedeki hangi sözcük doğru yazılmıştır?',
    options: ['Sıra dışı', 'Sıradışı', 'Önyargı', 'Haftasonu'],
    correctAnswer: 'Sıra dışı',
    category: 'TYT Türkçe',
    difficulty: 3,
  },
  {
    id: 35,
    prompt: '1982 Anayasası\'na göre Anayasa Mahkemesi toplam kaç üyeden oluşmaktadır?',
    options: ['15', '17', '11', '21'],
    correctAnswer: '15',
    category: 'KPSS Vatandaşlık',
    difficulty: 3,
  },
  {
    id: 36,
    prompt: 'Hızı 90 km/sa olan 150 m uzunluğundaki bir tren, 350 m uzunluğundaki bir tüneli kaç saniyede tamamen geçer?',
    options: ['20 sn', '14 sn', '18 sn', '25 sn'],
    correctAnswer: '20 sn',
    category: 'TYT Problemler',
    difficulty: 3,
  },

  // ==================== TIER 4 (ŞAMPİYON & BÜYÜKUSTA / USTA - 12 SORU) ====================
  {
    id: 37,
    prompt: 'f(x) = x³ - 3x² + 4 fonksiyonunun yerel minimum noktasının ordinatı (y değeri) kaçtır?',
    options: ['0', '4', '-2', '2'],
    correctAnswer: '0',
    category: 'AYT Türev',
    difficulty: 4,
  },
  {
    id: 38,
    prompt: '∫₀² (3x² + 2x) dx belirli integralinin değeri kaçtır?',
    options: ['12', '10', '14', '8'],
    correctAnswer: '12',
    category: 'AYT İntegral',
    difficulty: 4,
  },
  {
    id: 39,
    prompt: '6 farklı mektup 3 farklı posta kutusuna, her kutuya en az 1 mektup atılmak şartı OLMADAN kaç farklı şekilde atılabilir?',
    options: ['729', '216', '540', '120'],
    correctAnswer: '729',
    category: 'Permütasyon',
    difficulty: 4,
  },
  {
    id: 40,
    prompt: '"Notwithstanding the overwhelming evidence to the contrary..." cümlesinde "Notwithstanding" ne anlama gelir?',
    options: ['...e rağmen / ...e karşın', 'Bunun sonucunda', 'Varsayımına göre', 'Haricinde / Dışında'],
    correctAnswer: '...e rağmen / ...e karşın',
    category: 'Akademik İngilizce',
    difficulty: 4,
  },
  {
    id: 41,
    prompt: 'Dağıtık sistemlerde CAP teoremine göre bir sistem network partition (P) durumunda hangi ikisinden yalnızca birini garanti edebilir?',
    options: ['Consistency veya Availability', 'Concurrency veya Atomicity', 'Persistence veya Latency', 'Caching veya Sharding'],
    correctAnswer: 'Consistency veya Availability',
    category: 'Sistem Tasarımı',
    difficulty: 4,
  },
  {
    id: 42,
    prompt: 'sin²(x) - cos²(x) = 1/2 denklemini sağlayan dar açı x değeri kaç derecedir?',
    options: ['60°', '30°', '45°', '15°'],
    correctAnswer: '60°',
    category: 'Trigonometri',
    difficulty: 4,
  },
  {
    id: 43,
    prompt: 'Sabit hacimli kapta 27 °C\'de 2 atm basınç yapan ideal gazın sıcaklığı 327 °C\'ye çıkarılırsa yeni basıncı kaç atm olur?',
    options: ['4 atm', '6 atm', '3 atm', '24 atm'],
    correctAnswer: '4 atm',
    category: 'AYT Kimya',
    difficulty: 4,
  },
  {
    id: 44,
    prompt: 'Sığası C olan kondansatör V gerilimiyle yükleniyor. Gerilim 2V yapılırsa depolanan enerji kaç katına çıkar?',
    options: ['4 katına', '2 katına', '8 katına', 'Yarıya iner'],
    correctAnswer: '4 katına',
    category: 'AYT Fizik',
    difficulty: 4,
  },
  {
    id: 45,
    prompt: 'İki zar birlikte atıldığında üst yüze gelen sayıların toplamının 9 olma olasılığı kaçtır?',
    options: ['1/9', '1/6', '1/12', '5/36'],
    correctAnswer: '1/9',
    category: 'Olasılık',
    difficulty: 4,
  },
  {
    id: 46,
    prompt: 'Lozan Konferansı\'nda Türkiye adına Boğazlar, Kapitülasyonlar ve borçlar görüşmelerine başkanlık eden başdelege kimdir?',
    options: ['İsmet İnönü', 'Rıza Nur', 'Hasan Saka', 'Bekir Sami Bey'],
    correctAnswer: 'İsmet İnönü',
    category: 'KPSS Tarih',
    difficulty: 4,
  },
  {
    id: 47,
    prompt: 'Bir veri yapısında LIFO (Son Giren İlk Çıkar) prensibiyle çalışan ve DFS algoritmasında kullanılan yapı hangisidir?',
    options: ['Stack (Yığın)', 'Queue (Kuyruk)', 'Min-Heap', 'Trie'],
    correctAnswer: 'Stack (Yığın)',
    category: 'Algoritma',
    difficulty: 4,
  },
  {
    id: 48,
    prompt: '4x² + y² = 100 elipsinin büyük eksen uzunluğu kaç birimdir?',
    options: ['20', '10', '25', '15'],
    correctAnswer: '20',
    category: 'Analitik Geometri',
    difficulty: 4,
  },
];

function shuffleIndices(list: number[]): number[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks question indices matching the active League/ELO difficulty tier first,
 * falling back to adjacent tiers only if more questions are requested than exist in the tier.
 */
export function pickTieredDuelQuestionIndices(
  tier: DuelDifficultyTier,
  count = 5
): number[] {
  const exactTierIndices: number[] = [];
  const nearTierIndices: number[] = [];
  const remainingIndices: number[] = [];

  DUEL_QUESTIONS.forEach((q, idx) => {
    if (q.difficulty === tier) {
      exactTierIndices.push(idx);
    } else if (Math.abs(q.difficulty - tier) === 1) {
      nearTierIndices.push(idx);
    } else {
      remainingIndices.push(idx);
    }
  });

  const combined = [
    ...shuffleIndices(exactTierIndices),
    ...shuffleIndices(nearTierIndices),
    ...shuffleIndices(remainingIndices),
  ];

  return combined.slice(0, Math.min(count, DUEL_QUESTIONS.length));
}

export function pickTieredDuelQuestions(
  tier: DuelDifficultyTier,
  count = 5
): DuelQuestion[] {
  return pickTieredDuelQuestionIndices(tier, count).map((idx) => DUEL_QUESTIONS[idx]);
}
