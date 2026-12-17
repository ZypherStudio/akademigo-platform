import type { AiTrackId } from './geminiService';
import {
  formatGuidedLessonReply,
  GUIDED_LESSONS,
  matchGuidedLesson,
  solveMathStepByStep,
  tryTracePythonListComp,
} from './localTutorBrain';
import {
  detectAndExplainMistake,
  evaluateSymbolicWithMathJs,
  searchCurriculumBm25,
} from './openSourceAi';

interface HistoryMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

// ── 2. Knowledge Topics Bank ─────────────────────────────────────────────────
interface TopicRule {
  track?: AiTrackId;
  keywords: string[];
  reply: string;
}

const TOPIC_RULES: TopicRule[] = [
  // Chess / Satranç
  {
    track: 'satranc',
    keywords: ['satranç', 'santranç', 'santrac', 'satranc', 'açılış', 'italyan', 'sicilya', 'vezir gambiti', 'ruy lopez'],
    reply: `♟️ **Satranç Açılış & İlkeler Özeti:**\n• **3 Altın Kural:** 1) Merkezi (\`e4, d4, e5, d5\`) piyonlarla kontrol et. 2) Önce hafif taşları (**At ve Fil**) geliştir. 3) İlk 10 hamlede **Rok** atarak Şahı güvene al!\n• **Popüler Açılışlar:** İtalyan Açılışı (\`1.e4 e5 2.Af3 Ac6 3.Fc4\`), Vezir Gambiti (\`1.d4 d5 2.c4\`) ve keskin oyun için Sicilya Savunması (\`1.e4 c5\`).\n• İstersen **Satranç Arena**'ya geçip benimle veya online rakiple canlı maç da atabilirsin!`,
  },
  {
    track: 'satranc',
    keywords: ['çatal', 'şiş', 'açmaz', 'taktik', 'boğmaca', 'mat', 'çoban matı', 'vezir', 'kale', 'at', 'fil', 'piyon'],
    reply: `⚔️ **Satrançta Maç Kazandıran Temel Taktikler:**\n• **Çatal (Fork):** Tek taşla (özellikle **At** ile) aynı anda rakibin iki değerli taşına (ör. Şah + Vezir) saldırmak.\n• **Açmaz (Pin):** Değerli bir taşın (Şah/Vezir) önündeki taşı kıpırdayamaz hale getirmek (ör. Fil veya Kale ile).\n• **Şiş (Skewer):** Öndeki değerli taşa (Şah/Vezir) saldırıp kaçınca arkasındaki taşı almak.\n• **Taş Puanları:** Piyon \`1\`, At \`3\`, Fil \`3\`, Kale \`5\`, Vezir \`9\`.`,
  },
  {
    track: 'satranc',
    keywords: ['rok', 'geçerken', 'terfi', 'pat', 'opozisyon', 'oyun sonu'],
    reply: `👑 **Özel Kurallar & Oyun Sonu Altın Bilgileri:**\n• **Rok:** Şah ve kale hiç oynamadıysa, araları boşsa, Şah tehdit altında değilse ve geçeceği kareler tehdit görmüyorsa atılır.\n• **Geçerken Alma (En Passant):** Rakip piyon başlangıçtan 2 kare çıkıp yanına geldiğinde hemen bir sonraki hamlede çaprazdan alınabilir.\n• **Pat ≠ Mat:** Sıra gelen tarafın şahı tehdit altında değil ama oynayabileceği **hiç yasal hamlesi yoksa** oyun berabere (PAT) biter!`,
  },
  // Ehliyet / Traffic / Moto
  {
    track: 'ehliyet',
    keywords: ['hız', 'hiz', 'limit', 'otoyol', 'otoban', 'kamyonet', 'km/s', 'mph'],
    reply: `🚗 **Güncel Hız Limitleri Özeti (2026):**\n• **Otomobil (B):** Şehir içi \`50\`, Çift yön \`90\`, Bölünmüş yol \`110\`, Devlet otoyolu \`130\`, YİD otoyolu \`140 km/sa\`.\n• **Kamyonet / Panelvan:** Şehir içi \`50\`, Çift yön \`80\`, Bölünmüş \`85\`, Otoyol \`95 km/sa\`.\n• **Fransa / Almanya:** Fransa otoyol \`130\` (yağmur \`110\`), Almanya Autobahn önerilen \`130 km/h\`.`,
  },
  {
    track: 'ehliyet',
    keywords: ['kavşak', 'geçiş hakkı', 'geçiş üstünlüğü', 'üstünlük', 'ambulans', 'itfaiye', 'polis'],
    reply: `🚦 **Kavşak & Geçiş Üstünlüğü Sırası:**\n1. Görev halindeki araç sırası: **Can kurtaran (Ambulans) → İtfaiye → Polis → Sivil Savunma**.\n2. Kontrolsüz kavşakta **dönüş yapan araç düz giden araca**, herkes düz gidiyorsa **soldaki sürücü sağdan gelen araca** yol verir!`,
  },
  {
    track: 'ehliyet',
    keywords: ['motosiklet', 'fren', 'kask', 'buji', 'akü', 'radyatör', 'lastik'],
    reply: `🏍️ **Motor Tekniği & Motosiklet Güvenliği:**\n• **Frenleme:** Motosiklette durma gücünün ~**%70'i ön fren**, **%30'u arka fren** ile dengeli yapılır.\n• **Ateşleme:** Benzinli motorlarda karışımı **buji**, dizelde sıkıştırılan sıcak hava ateşler.`,
  },
  {
    track: 'ehliyet',
    keywords: ['ilk yardım', 'kalp masajı', 'turnike', 'koma', 'şok', 'heimlich'],
    reply: `🚑 **Ehliyet İlk Yardım Altın Rakamları:**\n• **Kalp Masajı (Yetişkin):** **30 bası / 2 suni solunum**, göğüs **5 cm** çökmeli, hız dakikada **100-120 bası**.\n• **Bilinci kapalı ama solunumu varsa:** **Koma (yarı yüzükoyun yan yatış)** pozisyonu verilir!`,
  },
  // Math & Science
  {
    track: 'yks',
    keywords: ['kloroplast', 'mitokondri', 'fotosentez', 'solunum'],
    reply: `🧬 **Mitokondri vs Kloroplast Karşılaştırması:**\n• **Mitokondri:** Tüm **ökaryot** canlılarda (bitki + hayvan) bulunur; oksijenli solunumla **ATP üretir**, O₂ tüketip CO₂ verir.\n• **Kloroplast:** Yalnızca **bitki ve fotosentetik alglerde** bulunur; ışık enerjisiyle **besin (glikoz) üretir**, CO₂ alıp O₂ verir.\n• **Ortak Yönleri:** Her ikisi de çift zarlıdır ve kendi DNA, RNA ile ribozomlarına sahiptir!`,
  },
  {
    track: 'yks',
    keywords: ['türev', 'integral', 'limit', 'ekstremum'],
    reply: `📈 **AYT Türev & İntegral Özeti:**\n• **Türev:** \`f(x) = xⁿ\` → \`f'(x) = n·xⁿ⁻¹\`. Sabitin türevi \`0\`dır.\n• **Ekstremum:** \`f'(x) = 0\` köklerinde işaret \`+\` → \`-\` ise **yerel maks**, \`-\` → \`+\` ise **yerel min** olur.\n• **İntegral:** \`∫ xⁿ dx = xⁿ⁺¹/(n+1) + C\`. Somut bir fonksiyon yazarsan türevini ve köklerini hesaplarım!`,
  },
  {
    track: 'yks',
    keywords: ['logaritma', 'ln', 'üstel'],
    reply: `🔢 **Logaritma Altın Kuralları:**\n• \`log_a(b·c) = log_a(b) + log_a(c)\` ve \`log_a(bⁿ) = n·log_a(b)\`\n• **ÖSYM Tuzağı:** Taban \`a > 0\`, \`a ≠ 1\` ve iç kısım \`b > 0\` olmak zorundadır!`,
  },
  {
    track: 'yks',
    keywords: ['üçgen', 'pisagor', 'geometri', 'trigonometri'],
    reply: `📐 **Geometri & Trigonometri Hap Bilgileri:**\n• **Pisagor Teoremi:** Dik üçgende hipotenüs \`c\` için **\`a² + b² = c²\`** geçerlidir.\n• **Özel Üçgenler:** \`3-4-5\`, \`5-12-13\`, \`8-15-17\`, \`7-24-25\` • **30-60-90:** \`a, a√3, 2a\`.\n• **Trigonometri:** \`sin²x + cos²x = 1\` ve \`tanx = sinx / cosx\`.`,
  },
  {
    track: 'yks',
    keywords: ['fizik', 'newton', 'kuvvet', 'ivme', 'enerji', 'elektrik', 'ohm'],
    reply: `⚛️ **Fizik Temel Formül Kutusu:**\n• \`F_net = m · a\` • \`E_k = ½ m v²\` • \`E_p = m g h\` • Ohm: \`V = I · R\`, Güç: \`P = V · I\`.`,
  },
  {
    track: 'yks',
    keywords: ['kimya', 'mol', 'atom', 'periyodik', 'asit', 'baz', 'ph'],
    reply: `🧪 **Kimya Kritik Notlar:**\n• **Mol:** \`n = m / M_A\`, NŞA \`1 mol gaz = 22,4 L\`.\n• **pH:** \`pH < 7\` Asit, \`pH = 7\` Nötr, \`pH > 7\` Baz.`,
  },
  {
    track: 'yks',
    keywords: ['biyoloji', 'hücre', 'mitoz', 'mayoz', 'ribozom', 'dna', 'rna'],
    reply: `🧬 **Hücre Bölünmesi (Mitoz vs Mayoz):**\n• **Mitoz:** Vücut hücrelerinde görülür, \`2n → 2n\` (kromozom sabit), 2 özdeş hücre oluşur.\n• **Mayoz:** Üreme ana hücrelerinde görülür, \`2n → n\`, 4 farklı hücre ve krossing-over ile kalıtsal çeşitlilik sağlar!`,
  },
  // English / Languages
  {
    track: 'dil',
    keywords: ['past perfect', 'present perfect', 'simple past', 'tense', 'grammar', 'phrasal', 'if clause', 'by the time'],
    reply: `🇬🇧 **Present Perfect vs Past Perfect & Grammar Özeti:**\n• **Present Perfect (\`have/has + V3\`):** Geçmişte başlayıp etkisi şimdi süren durumlar (\`for, since, already, yet\`) → *"I have lived here since 2021."*\n• **Past Perfect (\`had + V3\`):** Geçmişteki başka bir olaydan **daha önce** tamamlanmış eylem (\`By the time + V2, had + V3\`) → *"By the time she arrived, we had already finished eating."*\n• **If Clause Type 2 / 3:** Type 2 (\`If + V2, would V1\`), Type 3 (\`If + had V3, would have V3\`).`,
  },
  // Coding
  {
    track: 'kodlama',
    keywords: ['python', 'javascript', 'react', 'sql', 'algoritma', 'async', 'list comprehension', 'döngü'],
    reply: `💻 **Yazılım & Debug Özeti:**\n• **Python List Comprehension:** \`[expr for x in iterable if cond]\` yapısında önce \`for\` döner, varsa \`if\` filtrelenir, en son \`expr\` listeye eklenir.\n• **JS Async/Await:** \`async\` fonksiyon içinde \`await\` ile Promise beklenir, hata yakalama \`try / catch\` ile yapılır.`,
  },
  // History / Geography / KPSS
  {
    track: 'kpss',
    keywords: ['amasya', 'sivas', 'erzurum', 'kongre', 'genelge'],
    reply: `📜 **Amasya Genelgesi vs Erzurum & Sivas Kongreleri Farkı:**\n• **Amasya Genelgesi (22 Haziran 1919):** Kurtuluş Savaşı'nın **amacı, gerekçesi ve yöntemi** ilk kez açıklandı (*"Milletin bağımsızlığını yine milletin azim ve kararı kurtaracaktır"*).\n• **Erzurum Kongresi (Temmuz 1919):** Toplanış bakımından **bölgesel**, aldığı kararlar (*Manda ve himaye kabul edilemez*) bakımından **ulusaldır**.\n• **Sivas Kongresi (Eylül 1919):** Hem toplanış hem karar bakımından **tamamen ulusaldır**; tüm cemiyetler *Anadolu ve Rumeli Müdafaa-i Hukuk Cemiyeti* çatısında birleşti ve Temsil Heyeti tüm yurdu temsil eder hale geldi!`,
  },
  {
    track: 'kpss',
    keywords: ['tarih', 'inkılap', 'osmanlı', 'tanzimat', 'cumhuriyet', 'lozan'],
    reply: `📜 **Tarih & İnkılap Altın Başlıklar:**\n• **1839 Tanzimat Fermanı:** Padişah ilk kez kanun üstünlüğünü kabul etti.\n• **1923 Lozan Antlaşması:** Yeni Türk devletinin tam bağımsızlığı ve kapitülasyonların kalkışı dünyaya kabul ettirildi!`,
  },
  {
    track: 'kpss',
    keywords: ['coğrafya', 'iklim', 'dağ', 'akarsu', 'nüfus', 'enlem'],
    reply: `🗺️ **Coğrafya Kritik Kurallar:**\n• **Enlem Etkisi:** Türkiye \`36°-42° Kuzey\` paralelindedir; güneyden kuzeye güneş ışınlarının geliş açısı daralır.\n• **Kırık Dağlar:** Ege'de Horst-Graben (Kaz, Madra, Yunt, Boz, Aydın, Menteşe).`,
  },
  // Turkish Literature & Grammar (only matches explicit Turkish grammar words with word boundaries!)
  {
    track: 'yks',
    keywords: ['türkçe', 'paragraf', 'dil bilgisi', 'yazım yanlışı', 'noktalama', 'anlatım bozukluğu'],
    reply: `✍️ **Türkçe & Paragraf Taktikleri:**\n• **Paragrafta Hız:** Olumsuz köklü sorularda (*ulaşılamaz / değinilmemiştir*) önce soru kökünü okuyup şıklardan anahtar kelime tara.\n• **Yazım Tuzakları:** *"Her şey, bir şey, pek çok, birçok, hiçbir, sağ ol, hoşça kal"* daima ÖSYM favorisidir!`,
  },
  {
    track: 'yks',
    keywords: ['program', 'çalışma planı', 'kaç saat', 'motivasyon'],
    reply: `📅 **Yüksek Verimli Çalışma Taktiği:**\n1. **Pomodoro:** 45 dk odak + 10 dk mola. Her gün Paragraf + Problem rutinini aksatma.\n2. **Hata Defteri:** Yanlış yaptığın soruyu o akşam ve 3 gün sonra tekrar çöz!`,
  },
];

function ruleMatchesText(rule: TopicRule, lower: string): boolean {
  return rule.keywords.some((kw) =>
    new RegExp(`(^|[^a-zçğıöşü0-9])${kw}(?=$|[^a-zçğıöşü0-9])`, 'i').test(lower)
  );
}

interface MiniChatQuestion {
  tag: string;
  question: string;
  options: [string, string, string, string];
  correctLetter: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

const INTERACTIVE_QUESTION_BANK: Record<AiTrackId, MiniChatQuestion[]> = {
  genel: [
    {
      tag: 'Mantık & Genel Kültür',
      question: 'Satrançta aynı hamlede hem Şah hem Kalenin hareket ettiği tek özel kuralın adı nedir?',
      options: ['Geçerken Alma', 'Rok', 'Pat', 'Terfi'],
      correctLetter: 'B',
      explanation: 'Rok (Castling), Şahın güvenliği ve Kalenin oyuna girmesi için ikisinin aynı anda hareket ettiği tek hamledir (B).',
    },
    {
      tag: 'Strateji & Bilim',
      question: 'Verimli çalışma tekniği olan "Pomodoro" standart olarak kaç dakika odaklanma ve kaç dakika mola içerir?',
      options: ['25 dk odak / 5 dk mola', '10 dk odak / 20 dk mola', '60 dk odak / 30 dk mola', '90 dk odak / 5 dk mola'],
      correctLetter: 'A',
      explanation: 'Klasik Pomodoro tekniği 25 dakika kesintisiz odaklanma ve 5 dakika kısa mola döngüsüne dayanır (A).',
    },
  ],
  satranc: [
    {
      tag: 'Satranç Kuralları',
      question: 'Kral (Şah) tehdit altında değilken, sıradaki oyuncunun yapabileceği hiçbir yasal hamle kalmazsa sonuç ne olur?',
      options: ['Beyaz kazanır', 'Siyah kazanır', 'Pat (Berabere)', 'Rakibe 2 hamle hakkı verilir'],
      correctLetter: 'C',
      explanation: 'Şah çekilmediği halde yasal hamle kalmaması durumuna **Pat (Stalemate)** denir ve oyun berabere biter (C).',
    },
    {
      tag: 'Satranç Taktik',
      question: 'Tek bir taşla (çoğunlukla At veya Piyonla) aynı anda rakibin 2 veya daha fazla taşına saldırma taktiğine ne denir?',
      options: ['Açmaz (Pin)', 'Çatal (Fork)', 'Şiş (Skewer)', 'Rok'],
      correctLetter: 'B',
      explanation: 'Aynı anda iki hedefe yapılan saldırı **Çatal (Fork)** taktiğidir; özellikle At çatalı savunulması en zor taktiklerdendir (B).',
    },
    {
      tag: 'Satranç Puanlama',
      question: 'Klasik taş değerlerine göre 1 Kale + 1 Piyon toplam kaç puana eşittir?',
      options: ['4', '6', '8', '10'],
      correctLetter: 'B',
      explanation: 'Kale = 5 puan, Piyon = 1 puan olduğundan toplam 6 puan eder (B).',
    },
  ],
  yks: [
    {
      tag: 'TYT Matematik',
      question: 'Ardışık 3 çift tam sayının toplamı 48 olduğuna göre en büyük sayı kaçtır?',
      options: ['14', '16', '18', '20'],
      correctLetter: 'C',
      explanation: 'Ortadaki sayı `48 / 3 = 16` olur; ardışık çift sayılar `14, 16, 18` olduğundan en büyüğü `18`dir (C).',
    },
    {
      tag: 'TYT Türkçe',
      question: 'Aşağıdaki sözcüklerden hangisinin yazımı DOĞRUDUR?',
      options: ['Herkez', 'Yanlız', 'Her şey', 'Bir çok'],
      correctLetter: 'C',
      explanation: '"Her şey" ayrı yazılır (C). Doğruları: "Herkes", "Yalnız", "Birçok".',
    },
    {
      tag: 'AYT Tarih',
      question: 'Kurtuluş Savaşı’nda ilk kez "Milletin bağımsızlığını yine milletin azim ve kararı kurtaracaktır" maddesi nerede geçmiştir?',
      options: ['Erzurum Kongresi', 'Amasya Genelgesi', 'Sivas Kongresi', 'Havza Bildirisi'],
      correctLetter: 'B',
      explanation: 'Bu madde Amasya Genelgesi’nde (22 Haziran 1919) yer alarak mücadelenin yöntemini belirlemiştir (B).',
    },
  ],
  lgs: [
    {
      tag: 'LGS Matematik',
      question: 'Aralarında asal iki sayının EKOK\'u 60 ve sayılardan biri 12 ise diğeri kaçtır?',
      options: ['4', '5', '6', '10'],
      correctLetter: 'B',
      explanation: 'Aralarında asal sayıların EKOK\'u çarpımlarına eşittir: `60 / 12 = 5` (B).',
    },
    {
      tag: 'LGS Fen',
      question: '21 Haziran tarihinde Türkiye’de (Kuzey Yarım Küre) hangi olay yaşanır?',
      options: ['En uzun gece', 'En uzun gündüz', 'Gece-gündüz eşitliği', 'Kış başlangıcı'],
      correctLetter: 'B',
      explanation: '21 Haziran yaz gündönümünde Kuzey Yarım Küre\'de en uzun gündüz yaşanır (B).',
    },
  ],
  kpss: [
    {
      tag: 'KPSS Vatandaşlık',
      question: '1982 Anayasası’na göre TBMM seçimleri kaç yılda bir yapılır?',
      options: ['3', '4', '5', '6'],
      correctLetter: 'C',
      explanation: '2017 değişikliği ile TBMM ve Cumhurbaşkanlığı seçimleri 5 yılda bir birlikte yapılır (C).',
    },
    {
      tag: 'KPSS Tarih',
      question: 'Türk tarihinde kendi adına para bastıran ilk Osmanlı padişahı kimdir?',
      options: ['Osman Bey', 'Orhan Bey', 'I. Murat', 'Fatih Sultan Mehmet'],
      correctLetter: 'A',
      explanation: 'İlk Osmanlı bakır akçesi Osman Bey döneminde bastırılmıştır; ilk gümüş akçe ise Orhan Bey dönemindedir (A).',
    },
  ],
  ehliyet: [
    {
      tag: '2026 Ehliyet',
      question: 'Yerleşim yeri dışındaki bölünmüş karayollarında otomobil (B) cinsi araçların azami hız sınırı kaç km/sa\'tir?',
      options: ['90', '100', '110', '130'],
      correctLetter: 'C',
      explanation: 'Otomobiller şehir içi 50, çift yönlü yolda 90, bölünmüş yolda 110 km/sa hız limitine tabidir (C).',
    },
    {
      tag: 'İlk Yardım',
      question: 'Yetişkin bir kazazedeye uygulanan Temel Yaşam Desteği’nde kalp masajı / suni solunum oranı nedir?',
      options: ['15 / 1', '30 / 2', '20 / 2', '10 / 1'],
      correctLetter: 'B',
      explanation: 'Yetişkinlerde 30 kalp basısı ve 2 suni solunum uygulanır (B).',
    },
  ],
  dil: [
    {
      tag: 'İngilizce Grammar',
      question: 'Cümleyi tamamla: "She has been living in Ankara ____ 2021."',
      options: ['for', 'since', 'during', 'from'],
      correctLetter: 'B',
      explanation: 'Başlangıç yılı/noktası belli olduğunda ("2021\'den beri") **since** kullanılır (B).',
    },
    {
      tag: 'Phrasal Verbs',
      question: '"Postpone" fiilinin eş anlamlı phrasal verb karşılığı hangisidir?',
      options: ['Put off', 'Look after', 'Give in', 'Turn up'],
      correctLetter: 'A',
      explanation: '"Put off" = ertelemek (= postpone) demektir (A).',
    },
  ],
  kodlama: [
    {
      tag: 'Python',
      question: 'Python’da `print(len("Knowza"))` komutunun ekran çıktısı nedir?',
      options: ['5', '6', '7', 'Hata verir'],
      correctLetter: 'B',
      explanation: '"Knowza" kelimesi 6 karakterden oluştuğu için `len("Knowza") == 6` döner (B).',
    },
    {
      tag: 'JavaScript',
      question: 'JavaScript\'te `typeof []` ifadesinin döndürdüğü değer nedir?',
      options: ['"array"', '"list"', '"object"', '"undefined"'],
      correctLetter: 'C',
      explanation: 'JavaScript\'te diziler (Array) aslında özel birer nesne olduğu için `typeof []` `"object"` döner (C).',
    },
  ],
};

const GREETINGS_TR = [
  'Selam! İyiyim, sen nasılsın? 🐻✨ Bugün keyfin nasıl — biraz sohbet mi edelim, satranç/strateji mi konuşalım yoksa aklındaki bir konuyu mu çözelim?',
  'Merhaba! Hoş geldin 😊 Şu an tamamen serbest sohbet modundayım — ister günlük şeylerden konuş, ister satranç ya da teknoloji sor, ister ders veya ödev getir. Ne var ne yok?',
  'Aleykümselam / Merhaba! 🍯 Naber, günün nasıl geçiyor? Sadece sohbet etmek istersen de buradayım, zor bir soru getirmek istersen de!',
];

const ROTATING_PRACTICE_BY_TRACK: Record<AiTrackId, string[]> = {
  genel: [
    '💬 Ne hakkında konuşmak istersin? Bugünün nasıl geçtiğini anlatabilir, satrançta açılış konuşabilir, yazılım/iş fikri tartışabilir ya da aklındaki herhangi bir soruyu doğrudan sorabilirsin!',
    '🧠 Küçük bir sohbet önerisi: Bana günlük hedefini ya da merak ettiğin rastgele bir konuyu (uzay, satranç, psikoloji, kodlama, tarih...) yaz, üzerine keyifle konuşalım!',
    '♟️ Eğer kafa dağıtmak istersen **Satranç Arena**da benimle veya online arkadaşınla maç atabiliriz — ya da burada her konuda sohbet edebiliriz!',
  ],
  satranc: [
    '♟️ **Satranç Hızlı İpucu:** Açılışta aynı taşla üst üste gereksiz yere oynama; At ve Filleri çıkarıp erken Rok atmak pozisyonunu %80 güvenceye alır!',
    '⚔️ **Taktik Hatırlatma:** Her hamleden önce kendi kendine şu 3 soruyu sor: *1) Rakibim bana ne tehdit ediyor? 2) Şah çekme hamlem var mı? 3) Taş alma veya çatal fırsatım var mı?*',
    '👑 **Oyun Sonu Kuralı:** Oyun sonunda Şah artık saklanan değil, **savaşan** en güçlü taştır — merkeze yürümekten korkma!',
  ],
  yks: [
    '🔥 **Hızlı YKS Mini Sorusu:**\nBir sayının %20 fazlası ile %10 eksiğinin toplamı 210 olduğuna göre bu sayı kaçtır?\n*(İpucu: Sayıya 100x de -> 120x + 90x = 210x!)*',
    '📘 **TYT Türkçe Kritik Kural:**\nÖSYM cümlede anlatım bozukluğu veya yazım kurallarında **"şey"** kelimesinin her zaman **ayrı** yazıldığını (*her şey, bir şey*), **"pek çok"** ve **"birkaç"** kalıplarının farkını çok sık sorar!',
    '📐 **AYT Matematik İpucu:**\nİkinci dereceden \`ax² + bx + c = 0\` denkleminde kökler toplamı \`x₁ + x₂ = -b/a\`, kökler çarpımı \`x₁ · x₂ = c/a\` formülüyle kök bulmadan soruyu 10 saniyede çözdürür.',
  ],
  lgs: [
    '📘 **LGS Hızlı Mini Sorusu:**\nAralarında asal iki sayının EKOK\'u 72 ve bu sayılardan biri 8 ise diğeri kaçtır?\n*(İpucu: Aralarında asal iki sayının çarpımı = EKOK\'larıdır!)*',
    '⚡ **LGS Fen İpucu:**\n21 Haziran\'da Kuzey Yarım Küre\'de en uzun gündüz, 21 Aralık\'ta en uzun gece yaşanır. Eksen eğikliği olmasaydı mevsimler oluşmazdı!',
    '🎯 **LGS Paragraf Kuralı:**\n"Bu metinden aşağıdakilerden hangisine ulaşılabilir?" sorularında kendi yorumunu asla katma; sadece metinde yazanı ara!',
  ],
  kpss: [
    '🏛️ **KPSS Hızlı Mini Sorusu:**\nTBMM\'de yapılan seçimlerin ardından kanunları onaylayıp Resmî Gazete\'de yayımlama görevini yerine getiren makam hangisidir? (*Cumhurbaşkanı • 15 gün inceleme süresi!*)',
    '🗺️ **KPSS Coğrafya Şifresi:**\nTürkiye\'deki **Kırık Dağlar (Horst-Graben)** kodlaması: **K**az - **M**adra - **Y**unt - **B**oz - **A**ydın - **M**enteşe (**K**a**M**i**Y**on **B**ak **A**l **M**otor)!',
    '📜 **KPSS Tarih Notu:**\nMisak-ı Millî kararları **Son Osmanlı Mebusan Meclisi**\'nde kabul edilmiş, bunun üzerine İtilaf Devletleri 16 Mart 1920\'de İstanbul\'u resmen işgal etmiştir.',
  ],
  ehliyet: [
    '🚗 **2026 Ehliyet Mini Sorusu:**\nİki yönlü dar yolda aksine bir işaret yoksa hangi araç diğerine geçiş kolaylığı sağlamak zorundadır?\n*(Cevap: Otomobiller kamyona/otobüse, motorsuz araçlar motorlu araçlara, inen sürücü çıkan sürücüye yol verir!)*',
    '🏍️ **Motosiklet Sınav İpucu:**\nViraja girmeden önce hız mutlaka düşürülür ve vites küçültülür; viraj içinde ani ön fren yapmak tekerleğin kaymasına yol açar!',
    '🚑 **İlk Yardım Sorusu:**\nKırık veya çıkık tespitinde eklem bölgesi düzeltilmeye çalışılmadan bulunduğu pozisyonda atellenerek sabitlenir; turnike yalnızca uzuv kopması veya durdurulamayan atardamar kanamasında uygulanır.',
  ],
  dil: [
    '🇬🇧 **Mini Grammar Challenge:**\nWhich one is correct?\nA) *I have been knowing him for 5 years.*\nB) *I have known him for 5 years.*\n✅ Doğru cevap **B**! ("know" gibi stative fiiller *-ing* almaz.)',
    '💬 **Konuşma Kalıbı:**\nTürkçedeki "Boş ver / Sorun değil" yerine doğal İngilizcede **"Never mind"** veya **"No worries, it happens!"** kullanabilirsin.',
    '🌍 **Kelime Hafıza Kutu:**\n• *Compulsory* = Zorunlu (= Mandatory)\n• *Obstacles* = Engeller\n• *Crucial* = Çok kritik / hayati\nBunlardan biriyle kısa bir cümle yaz, kontrol edeyim!',
  ],
  kodlama: [
    '💻 **Python Mini Soru:**\n`nums = [10, 20, 30, 40]` listesinde `nums[-2:]` çıktısı ne olur?\n✅ Cevap: `[30, 40]` (Negatif indeks sondan sayar!)',
    '⚡ **JavaScript İpucu:**\n`===` hem değeri hem veri tipini karşılaştırır (`5 === "5"` → `false`), `==` ise tip dönüşümü yaptığı için bug çıkarabilir — her zaman `===` kullan!',
    '🧠 **Algoritma Sorusu:**\nSıralı bir dizide eleman ararken **Linear Search** `O(n)` sürede çalışırken **Binary Search** `O(log n)` sürede 1 milyon elemanlı diziyi en fazla ~20 adımda tarar!',
  ],
};

// ── 3. Live Wikipedia Lookup (Turkish / English) ─────────────────────────────
async function lookupWikipediaSummary(userText: string): Promise<string | null> {
  // Never query Wikipedia for math formulas, equations, code snippets, or pure symbol strings
  if (/[=+*/^;{}()[\]]/.test(userText)) {
    return null;
  }
  const cleanQuery = userText
    .replace(/\b(nedir|kimdir|ne demek|ne zaman|nerededir|hakkında bilgi ver|anlat|açıkla|özetle|what is|who is)\b/gi, '')
    .replace(/[?!.]/g, ' ')
    .trim();

  if (cleanQuery.length < 3 || cleanQuery.split(/\s+/).length > 7) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const searchUrl = `https://tr.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleanQuery
    )}&utf8=&format=json&srlimit=1&origin=*`;
    const searchRes = await fetch(searchUrl, { signal: controller.signal });
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const topTitle: string | undefined = searchData?.query?.search?.[0]?.title;
    if (!topTitle) return null;

    const summaryUrl = `https://tr.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topTitle)}`;
    const sumRes = await fetch(summaryUrl, { signal: controller.signal });
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    const extract: string | undefined = sumData?.extract;
    if (!extract || extract.length < 25) return null;

    const trimmedExtract = extract.length > 420 ? extract.slice(0, 417) + '...' : extract;
    return `📚 **${sumData.title || topTitle} Hakkında Net Özet:**\n\n${trimmedExtract}\n\n💡 *Bu konuyla ilgili bana örnek test sorusu hazırlamamı da isteyebilirsin!*`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── 4. Main Intelligent Fallback Coach with Anti-Repeat Protection ───────────
export async function generateSmartCoachReply(
  userText: string,
  track: AiTrackId,
  history: HistoryMessage[],
  options?: {
    hasImage?: boolean;
    ocrExtractedText?: string | null;
    trackTitle?: string;
    expertTitle?: string;
    trackBadge?: string;
    trainingSettings?: {
      teachingStyle?: string;
      includeFormulas?: boolean;
      askFollowUpQuestion?: boolean;
    };
  }
): Promise<string> {
  const withTrainingTone = (baseReply: string): string => {
    const st = options?.trainingSettings;
    if (!st) return baseReply;
    let out = baseReply;
    if (st.teachingStyle === 'strict_coach' && !out.includes('🎯') && out.length < 450) {
      out += '\n\n🔥 **Koç Hedefi:** Bu konuyu oturttuysan hemen **"yeni soru sor"** yaz, tek seferde doğru yapıp geçelim!';
    } else if (st.askFollowUpQuestion && !out.includes('Cevabını **A, B, C') && !out.includes('?') && out.length < 480) {
      out += '\n\n❓ *Kontrol Sorusu:* Mantığı net oturdu mu? İstersen hemen bir örnek soru çözüp test edelim!';
    }
    return out;
  };
  const recentReplies = new Set(
    history
      .filter((m) => m.role === 'model')
      .slice(-4)
      .map((m) => m.parts?.[0]?.text || '')
  );

  const pickNonRepeating = (candidates: string[]): string => {
    for (const c of candidates) {
      if (!recentReplies.has(c)) return c;
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  };

  if (options?.hasImage) {
    const extracted = (options.ocrExtractedText || '').trim();
    if (extracted.length >= 4) {
      const userCaption = userText
        .replace(/Görseldeki ödev sorusunu (?:çöz|veya notu inceleyip adım adım açıkla)\.?/i, '')
        .trim();
      const combinedPrompt = userCaption ? `${extracted}\n${userCaption}` : extracted;
      const solvedReply = await generateSmartCoachReply(combinedPrompt, track, history, {
        ...options,
        hasImage: false,
        ocrExtractedText: undefined,
      });
      const preview = extracted.length > 160 ? `${extracted.slice(0, 157)}...` : extracted;
      return `📸 **Fotoğraftaki Metin Okundu:**\n\`${preview.replace(/\n+/g, ' ')}\`\n\n${solvedReply}`;
    }
    return `📸 **${options.trackTitle || track.toUpperCase()} Görseli Alındı!**\n\nGörseldeki yazı net okunamadı (el yazısı, şekil veya düşük ışık olabilir). Sorudaki denklemi veya kısa metni (ör. \`3x + 5 = 20\`, \`%20 kar\`, \`kavşak sorusu\`) yazarsan **anında adım adım çözebilirim**!`;
  }

  const lower = userText.toLowerCase().trim();
  const lastModelMsg = [...history].reverse().find((m) => m.role === 'model')?.parts?.[0]?.text || '';
  const allBank = Object.values(INTERACTIVE_QUESTION_BANK).flat();

  // 0. Check if user answered an active A/B/C/D mini-question or guided-lesson question from last turn!
  const answerMatch = lower.replace(/[şıkkı\s.!)]/g, '').match(/^([abcd])$/);
  if (answerMatch && (lastModelMsg.includes('Cevabını **A, B, C veya D**') || lastModelMsg.includes('Şimdi Sen Dene'))) {
    const picked = answerMatch[1].toUpperCase();
    const matchedQ = allBank.find((q) => lastModelMsg.includes(q.question));
    if (matchedQ) {
      const isRight = picked === matchedQ.correctLetter;
      return isRight
        ? `🎉 **Harikasın, doğru cevap ${picked}!**\n\n✅ ${matchedQ.explanation}\n\n🔥 İstersen **"yeni soru sor"** yazarak bir sonrakine geçebilirsin!`
        : `💡 **Yaklaştın ama ${picked} değil!**\n\n✅ Doğru cevap **${matchedQ.correctLetter}** olacaktı:\n${matchedQ.explanation}\n\n🐻 Hemen telafi için **"yeni soru sor"** yaz!`;
    }
    const matchedLesson = GUIDED_LESSONS.find((l) => lastModelMsg.includes(l.step3Question));
    if (matchedLesson) {
      const isRight = picked === matchedLesson.correctLetter;
      return isRight
        ? `🎉 **Harikasın, doğru cevap ${picked}!**\n\n✅ ${matchedLesson.explanation}\n\n🔥 Başka bir konu için **"özel ders"** veya sıradaki test için **"yeni soru sor"** diyebilirsin!`
        : `💡 **Yaklaştın ama ${picked} değil!**\n\n✅ Doğru cevap **${matchedLesson.correctLetter}** olacaktı:\n${matchedLesson.explanation}\n\n🐻 İstersen **"yeni soru sor"** diyerek pekiştirelim!`;
    }
  }

  // 1. Mistake, Code Bug, Wrong Claim & Language Error Detector
  const mistakeFound = detectAndExplainMistake(userText, track);
  if (mistakeFound) {
    // If the student tested a wrong math answer on an equation, append the true step-by-step fix too!
    const followUpSolution = mistakeFound.includes('Yanlış Çözümü Yakaladım')
      ? solveMathStepByStep(userText)
      : null;
    const combined = followUpSolution ? `${mistakeFound}\n\n---\n\n${followUpSolution}` : mistakeFound;
    if (!recentReplies.has(combined)) {
      return combined;
    }
  }

  // 1a. Open-Source CAS Engine (`mathjs` symbolic derivatives, simplification, trig/sqrt/log evaluation)
  // Run BEFORE simple polynomial regexes so compound expressions like sin(x^2)+3x or sqrt(144)+2^5 aren't truncated!
  const casSolved = evaluateSymbolicWithMathJs(userText);
  if (casSolved && !recentReplies.has(casSolved)) {
    return casSolved;
  }

  // 1b. Symbolic Math, Equations, Quadratics & Word-Problem Solver
  const mathSolved = solveMathStepByStep(userText);
  if (mathSolved && !recentReplies.has(mathSolved)) {
    return mathSolved;
  }

  // 1c. Deterministic Python / List Comprehension Tracer
  const pySolved = tryTracePythonListComp(userText);
  if (pySolved && !recentReplies.has(pySolved)) {
    return pySolved;
  }

  // 1d. Guided Private Lesson Mode ("özel ders", "sıfırdan anlat", "sözlüye çek", "konuşmalı")
  const matchedLesson = matchGuidedLesson(userText, track);
  if (matchedLesson) {
    const formatted = formatGuidedLessonReply(matchedLesson, true);
    if (!recentReplies.has(formatted)) {
      return formatted;
    }
  }

  // 1b. Interactive quiz request ("soru sor", "quiz", "yeni soru", "test")
  const wantsQuiz = /\b(soru\s*sor|ikiz\s*soru|benzer\s*soru|pekiştir|yeni\s*soru|örnek\s*soru|quiz|test\s*çöz|deneme\s*soru|sor bakalım)\b/i.test(lower);
  if (wantsQuiz) {
    const pool = INTERACTIVE_QUESTION_BANK[track] || INTERACTIVE_QUESTION_BANK.yks;
    const candidates = pool.map(
      (q) =>
        `🎯 **${q.tag} İnteraktif Mini Soru:**\n\n**${q.question}**\n\n` +
        `A) ${q.options[0]}\nB) ${q.options[1]}\nC) ${q.options[2]}\nD) ${q.options[3]}\n\n` +
        `✍️ *Cevabını **A, B, C veya D** olarak yaz, anında kontrol edeyim!*`
    );
    return pickNonRepeating(candidates);
  }

  // 1b. Follow-up cues ("anlamadım", "örnek ver", "devam", "evet", "hayır", "tamam")
  if (/\b(anlamadım|tekrar anlat|basitleştir|açıklar mısın|örnek ver)\b/i.test(lower)) {
    return pickNonRepeating([
      `🪜 **Daha Basit Anlatalım:**\nBir konuyu ezberlemek yerine **neden-sonuç** sırasıyla 3 adıma böl:\n1️⃣ Temel tanımı tek cümleye indir.\n2️⃣ Bir tane kolay sayısal/günlük örnek çöz.\n3️⃣ Hemen arkasından karma soru dene.\n\n📌 Hangi kavramı sadeleştirmemi istersin? Adını yaz, sıfırdan örnekleyeyim!`,
      `🐻 **Somut Örnek Yöntemi:**\nTakıldığın başlığı ya da soruyu buraya kısa cümleyle yaz (örneğin \`%25 zam nedir\` veya \`if clause farkı\`), sana günlük hayattan 1 örnekle adım adım açayım!`,
    ]);
  }
  if (/^(evet|tamam|olur|devam|devam et|peki|haydi|başla|hadi)[!.\s]*$/i.test(lower)) {
    const pool = INTERACTIVE_QUESTION_BANK[track] || INTERACTIVE_QUESTION_BANK.yks;
    const q = pool[Math.floor(Math.random() * pool.length)];
    return (
      `🚀 **Harika, o zaman hemen uygulayalım!** (${q.tag})\n\n**${q.question}**\n\n` +
      `A) ${q.options[0]}\nB) ${q.options[1]}\nC) ${q.options[2]}\nD) ${q.options[3]}\n\n` +
      `✍️ *Cevabını **A, B, C veya D** olarak yaz, anında kontrol edeyim!*`
    );
  }

  // 2. Check natural greetings & casual conversation BEFORE curriculum / wiki matching
  const greetingWords = [
    'merhaba', 'selam', 'naber', 'nasılsın', 'nasilsin', 'sa', 'slm', 'hey', 'hi', 'hello',
    'günaydın', 'gunaydin', 'iyi akşamlar', 'iyi geceler', 'iyiyim', 'sen nasılsın', 'ne haber',
  ];
  const tokens = lower.replace(/[!?.,]/g, ' ').split(/\s+/).filter(Boolean);
  const startsWithGreeting = tokens.length > 0 && greetingWords.includes(tokens[0]);
  const isCasualConvo =
    /\b(sohbet|konuşalım|konusalim|kimsin|sen kimsin|adın ne|adin ne|ne yapıyorsun|neler biliyorsun|canım sık|canim sik|moralim|dertleş|dostum|kanka|abi|kardeşim|kimya değil|konuya bağlama)\b/i.test(lower);

  if ((startsWithGreeting && tokens.length <= 10 && !/[0-9=+*/]/.test(lower)) || isCasualConvo) {
    if (/\b(nasılsın|nasilsin|ne haber|naber)\b/i.test(lower)) {
      return pickNonRepeating([
        'Çok iyiyim, teşekkürler! 😊 Senin keyfin, günün nasıl gidiyor? Nelerden konuşalım bugün — sohbet mi edelim, satranç mı atalım yoksa başka bir konu mu var?',
        'Harikayım, enerjim yerinde! 🐻✨ Sen nasılsın? İstediğin her konuda sohbet edebiliriz; ders dayatmak yok, top sende!',
      ]);
    }
    if (/\b(kimsin|adın ne|adin ne|neler biliyorsun|ne yapıyorsun)\b/i.test(lower)) {
      return pickNonRepeating([
        'Ben **Knowza AI** 🐻✨ Seninle her konuda sohbet edebilen bilgili yol arkadaşınım! Günlük sohbetten satranç taktiklerine, yazılımdan sınav stratejilerine kadar istediğin her şeyi konuşabiliriz. Sen neden bahsetmek istersin?',
      ]);
    }
    if (/\b(canım sık|canim sik|moralim|sıkıldım|stres)\b/i.test(lower)) {
      return pickNonRepeating([
        'Hayrola, ne canını sıktı? Anlatmak istersen dinlerim 😊 İstersen kafanı dağıtmak için biraz sohbet edelim ya da kısa bir **Satranç Arena** maçı atalım, kafa açar!',
      ]);
    }
    if (/\b(sohbet|konuşalım|konusalim|kimya değil)\b/i.test(lower)) {
      return pickNonRepeating([
        'Tabii ki! 😄 Haklısın, robot gibi her şeye ders sokmaya gerek yok. Rahat rahat sohbet edelim — bugün gündeminde ne var? Spor, satranç, teknoloji, hayat, ne istersen konuşalım!',
      ]);
    }
    return pickNonRepeating(GREETINGS_TR);
  }

  if (lower.includes('teşekkür') || lower.includes('sağol') || lower.includes('eyvallah') || lower.includes('thanks')) {
    return pickNonRepeating([
      'Rica ederim şampiyon! 🐻💛 Takıldığın başka bir konu veya soru olursa hemen sor!',
      'Her zaman buradayım! 🍯 İstersen sıradaki soruya veya konu özetine geçelim.',
    ]);
  }

  // 3. Track-Prioritized Multi-Topic Keyword Matching (merges multi-part questions cleanly!)
  const orderedRules = [
    ...TOPIC_RULES.filter((r) => r.track === track),
    ...TOPIC_RULES.filter((r) => r.track !== track),
  ];
  const matchedRules = orderedRules.filter(
    (rule) => rule.reply && ruleMatchesText(rule, lower)
  );
  if (matchedRules.length > 0) {
    const freshReplies = matchedRules
      .map((r) => r.reply)
      .filter((r) => !recentReplies.has(r))
      .slice(0, 2);
    if (freshReplies.length > 0) {
      return withTrainingTone(freshReplies.join('\n\n---\n\n'));
    }
  }

  // 3b. Typo-Tolerant BM25 Curriculum Retriever over Knowza Study Guides & Flashcards
  const bm25Reply = searchCurriculumBm25(userText, track);
  if (bm25Reply && !recentReplies.has(bm25Reply)) {
    return withTrainingTone(bm25Reply);
  }

  // 4. Live Wikipedia Lookup for any factual question ("tanzimat", "mitokondri", "newton", etc.)
  const wikiAnswer = await lookupWikipediaSummary(userText);
  if (wikiAnswer && !recentReplies.has(wikiAnswer)) {
    return withTrainingTone(wikiAnswer);
  }

  // 5. Natural Conversational Fallback (friendly & non-robotic!)
  if (track === 'genel') {
    return pickNonRepeating([
      `Anladım! 😊 "${userText.slice(0, 60)}${userText.length > 60 ? '...' : ''}" üzerine biraz daha açar mısın? Düşünceni veya neyi merak ettiğini yaz, samimi ve detaylı şekilde konuşalım.`,
      `Güzel nokta! ✨ Bunu biraz daha detaylandıralım — bu konuda nasıl bir fikir veya çözüm arıyorsun?`,
    ]);
  }
  const trackPool = ROTATING_PRACTICE_BY_TRACK[track] || ROTATING_PRACTICE_BY_TRACK.genel;
  const tailoredEcho = `🐻 **"${userText.slice(0, 60)}${userText.length > 60 ? '...' : ''}" hakkında konuşalım:**\n\n` +
    pickNonRepeating(trackPool);

  if (!recentReplies.has(tailoredEcho)) {
    return tailoredEcho;
  }

  return pickNonRepeating(trackPool);
}
