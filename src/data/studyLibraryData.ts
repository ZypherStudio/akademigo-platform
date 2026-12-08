import { CourseCategory, Lesson } from '../types';

export interface StudyTopicGuide {
  id: string;
  category: CourseCategory;
  subjectTag: string;
  title: string;
  readMinutes: number;
  coreSummary: string;
  goldenFormulas: string[];
  examTrap: string;
  solvedExample: {
    question: string;
    solution: string;
    answer: string;
  };
  practiceLesson: Lesson;
}

export interface StudyFlashcardItem {
  id: string;
  category: CourseCategory;
  subject: string;
  front: string;
  back: string;
  memoryTip: string;
}

export const STUDY_TOPIC_GUIDES: StudyTopicGuide[] = [
  // ================= YKS (TYT - AYT) =================
  {
    id: 'guide-yks-problemler',
    category: 'yks',
    subjectTag: 'TYT Matematik',
    title: 'Hız, Yüzde ve Karışım Problemleri',
    readMinutes: 4,
    coreSummary:
      'TYT Matematikte her yıl 10-12 soru gelen Problemler bölümünde denklem kurmanın anahtarı bilinmeyene kesir paydalarının EKOK katını (yüzde sorularında 100x) vermektir.',
    goldenFormulas: [
      'Yol = Hız × Zaman (x = v · t)',
      'Aynı mesafede gidiş-dönüş Ortalama Hız = (2 · v₁ · v₂) / (v₁ + v₂)',
      'Karışım Tuz Oranı: (m₁·y₁ + m₂·y₂) / (m₁ + m₂) = y_son',
      'Saf su eklenirse yüzde %0, saf tuz/şeker eklenirse yüzde %100 alınır!',
    ],
    examTrap:
      'ÖSYM Tuzağı: Gidiş-dönüş ortalama hız sorusunda hızların aritmetik ortalamasını ((v₁+v₂)/2) sakın alma! Şıklarda ilk sırada o tuzak şık durur.',
    solvedExample: {
      question: '%30’u tuz olan 40 gram tuzlu suya 10 gram saf su eklenirse yeni karışımın tuz oranı yüzde kaç olur?',
      solution: '40 · 30 + 10 · 0 = (40 + 10) · x  ➔  1200 = 50x  ➔  x = 24.',
      answer: '%24',
    },
    practiceLesson: {
      id: 'study-yks-prob-test',
      unitId: 'yks-u1',
      title: 'Hız, Yüzde & Karışım Pekiştirme Testi',
      description: 'Konu anlatımındaki formülleri 3 seçme soruyla kalıcılaştır.',
      xpReward: 35,
      gemReward: 8,
      type: 'practice',
      summaryNotes: [
        'Saf suyun tuz oranı %0, saf tuzun oranı %100 alınır.',
        'Eşit yolda ortalama hız: 2·v₁·v₂ / (v₁ + v₂).',
      ],
      questions: [
        {
          id: 'syp-1',
          type: 'multiple_choice',
          prompt: '%25’i şeker olan 60 gram şekerli suya 15 gram saf su eklenirse yeni şeker oranı yüzde kaç olur?',
          difficulty: 'orta',
          explanation: '60×25 + 15×0 = 75×x ➔ 1500 = 75x ➔ x = %20.',
          options: [
            { id: 'syp1_a', text: '%15', isCorrect: false },
            { id: 'syp1_b', text: '%20', isCorrect: true },
            { id: 'syp1_c', text: '%22', isCorrect: false },
            { id: 'syp1_d', text: '%24', isCorrect: false },
          ],
        },
        {
          id: 'syp-2',
          type: 'multiple_choice',
          prompt: 'Etiket fiyatı üzerinden %20 indirim yapılan bir ürüne kasada indirimli fiyat üzerinden %25 daha indirim yapılırsa toplam indirim yüzde kaçtır?',
          difficulty: 'orta',
          explanation: '100 TL ➔ %20 indirimle 80 TL ➔ 80 TL’nin %25’i (20 TL) düşünce 60 TL kalır. Toplam indirim: 100 - 60 = %40.',
          options: [
            { id: 'syp2_a', text: '%40', isCorrect: true },
            { id: 'syp2_b', text: '%45', isCorrect: false },
            { id: 'syp2_c', text: '%35', isCorrect: false },
            { id: 'syp2_d', text: '%50', isCorrect: false },
          ],
        },
        {
          id: 'syp-3',
          type: 'multiple_choice',
          prompt: 'Aralarında 420 km mesafe bulunan iki araç birbirine doğru 60 km/sa ve 80 km/sa hızlarla aynı anda yola çıkarsa kaç saat sonra karşılaşırlar?',
          difficulty: 'kolay',
          explanation: 'Zıt yönlü harekette hızlar toplanır: t = 420 / (60 + 80) = 420 / 140 = 3 saat.',
          options: [
            { id: 'syp3_a', text: '2,5 saat', isCorrect: false },
            { id: 'syp3_b', text: '3 saat', isCorrect: true },
            { id: 'syp3_c', text: '3,5 saat', isCorrect: false },
            { id: 'syp3_d', text: '4 saat', isCorrect: false },
          ],
        },
      ],
    },
  },
  {
    id: 'guide-yks-turkce',
    category: 'yks',
    subjectTag: 'TYT Türkçe',
    title: 'Paragraf Taktikleri & Yazım Kuralları',
    readMinutes: 3,
    coreSummary:
      'TYT Türkçede 40 sorunun ~26 tanesi anlam/paragraf, 4-5 tanesi ise yazım ve noktalamadır. Paragrafta önce soru kökünü okumak süreyi %35 kısaltır.',
    goldenFormulas: [
      '"Değildir / Ulaşılamaz" sorularında önce şıklardaki anahtar kelimelerin altını çiz, sonra metni tara.',
      'Somut yer bildirmeyen alt/üst/üzeri kelimeleri bitişik yazılır: bilinçaltı, akşamüstü, suçüstü.',
      '"Şey" kelimesi her zaman ayrı yazılır: her şey, bir şey, hiçbir şey.',
      'Bağlaç olan "ki" ayrı (duydum ki), zamir/sıfat yapan "-ki" bitişik yazılır (evdeki hesap). istisna: SOMBAHÇEMİ (sanki, oysaki, mademki, belki, halbuki, çünkü, eğerki değil meğerki, illaki).',
    ],
    examTrap:
      'ÖSYM Tuzağı: "Eğer ki" SOMBAHÇEMİ kodlamasındaki "E" ile karıştırılır! Doğrusu "Meğerki" bitişik, "Eğer ki" ise AYRI yazılır!',
    solvedExample: {
      question: 'Hangisinin yazımı doğrudur: "akşam üstü", "bilinç altı", "olağanüstü", "herşey"?',
      solution: 'Somut bir yer göstermeyen üst/alt sözcükleri bitişik yazılır, "şey" ise daima ayrı yazılır.',
      answer: 'olağanüstü',
    },
    practiceLesson: {
      id: 'study-yks-turkce-test',
      unitId: 'yks-u1',
      title: 'TYT Yazım Kuralları & Anlam Testi',
      description: 'ÖSYM’nin her yıl sorduğu bitişik/ayrı yazım tuzakları.',
      xpReward: 35,
      gemReward: 8,
      type: 'practice',
      questions: [
        {
          id: 'syt-1',
          type: 'multiple_choice',
          prompt: 'Aşağıdaki kelimelerden hangisinin yazımı DOĞRUDUR?',
          difficulty: 'orta',
          explanation: '"Her şey" ayrı, "birçok" ve "hiçbir" bitişik, "olağanüstü" somut yer bildirmediği için bitişik yazılır.',
          options: [
            { id: 'syt1_a', text: 'Herşey', isCorrect: false },
            { id: 'syt1_b', text: 'Bilinç altı', isCorrect: false },
            { id: 'syt1_c', text: 'Olağanüstü', isCorrect: true },
            { id: 'syt1_d', text: 'Hiç bir', isCorrect: false },
          ],
        },
        {
          id: 'syt-2',
          type: 'multiple_choice',
          prompt: 'SOMBAHÇEMİ kuralına göre kalıplaşmış olduğu için bitişik yazılan "ki" aşağıdakilerden hangisidir?',
          difficulty: 'kolay',
          explanation: 'Sanki, Oysaki, Mademki, Belki, Halbuki, Çünkü, Meğerki, İllaki bitişik yazılır.',
          options: [
            { id: 'syt2_a', text: 'Eğerki', isCorrect: false },
            { id: 'syt2_b', text: 'Mademki', isCorrect: true },
            { id: 'syt2_c', text: 'Anladımki', isCorrect: false },
            { id: 'syt2_d', text: 'Baktımki', isCorrect: false },
          ],
        },
        {
          id: 'syt-3',
          type: 'true_false',
          prompt: '"Suçüstü yakalanan şüpheli" ifadesinde "suçüstü" kelimesinin bitişik yazımı doğru mudur?',
          statement: 'Somut bir yer bildirmeyen "-altı, -üstü, -üzeri" sözcükleri bitişik yazıldığı için "suçüstü" yazımı doğrudur.',
          correctAnswer: true,
          explanation: 'Evet! Akşamüstü, ayaküstü, suçüstü, bilinçaltı bitişik yazılır.',
        },
      ],
    },
  },
  {
    id: 'guide-yks-fen',
    category: 'yks',
    subjectTag: 'TYT Fen Bilimleri',
    title: 'Newton Hareket Yasaları & Hücre Organelleri',
    readMinutes: 4,
    coreSummary:
      'TYT Fizik ve Biyolojinin en banko iki konusu Newton’un Temel Yasası (F_net = m·a) ve hücre zarından madde geçişleri ile organellerdir.',
    goldenFormulas: [
      'Eylemsizlik: Net kuvvet sıfırsa (F_net = 0) cisim duruyorsa durur, hareketliyse SABİT HIZLA gider.',
      'Temel Yasa: F_net = m · a (Net kuvvet ile ivme her zaman aynı yönlüdür).',
      'Zarsız organeller: Ribozom ve Sentrozom. Çift zarlılar: Mitokondri ve Plastitler (Kloroplast).',
      'Aktif Taşıma yalnızca CANLI hücrelerde gerçekleşir çünkü ATP harcanır!',
    ],
    examTrap:
      'ÖSYM Tuzağı: "Net kuvvet sıfırsa cisim kesinlikle duruyordur" ifadesi YANLIŞTIR! Cisim sabit hızlı hareketine de devam ediyor olabilir.',
    solvedExample: {
      question: 'Sürtünmesiz yatay düzlemde 4 kg kütleli cisme aynı yönde 12 N ve zıt yönde 4 N kuvvet uygulanırsa ivmesi kaç m/s² olur?',
      solution: 'F_net = 12 - 4 = 8 N. F_net = m · a ➔ 8 = 4 · a ➔ a = 2 m/s².',
      answer: '2 m/s²',
    },
    practiceLesson: {
      id: 'study-yks-fen-test',
      unitId: 'yks-u1',
      title: 'TYT Fizik & Biyoloji Banko Konu Testi',
      description: 'Newton yasaları ve hücre biyolojisi seçme sorular.',
      xpReward: 35,
      gemReward: 8,
      type: 'practice',
      questions: [
        {
          id: 'syf-1',
          type: 'multiple_choice',
          prompt: 'Sürtünmesiz yatay zeminde durmakta olan 5 kg kütleli cisme 20 N yatay kuvvet uygulanırsa ivmesi kaç m/s² olur?',
          difficulty: 'kolay',
          explanation: 'a = F_net / m = 20 / 5 = 4 m/s².',
          options: [
            { id: 'syf1_a', text: '2 m/s²', isCorrect: false },
            { id: 'syf1_b', text: '4 m/s²', isCorrect: true },
            { id: 'syf1_c', text: '5 m/s²', isCorrect: false },
            { id: 'syf1_d', text: '10 m/s²', isCorrect: false },
          ],
        },
        {
          id: 'syf-2',
          type: 'multiple_choice',
          prompt: 'Tüm canlı hücrelerde ortak olarak bulunan ve protein sentezinden sorumlu zarsız organel hangisidir?',
          difficulty: 'kolay',
          explanation: 'Ribozom prokaryot ve ökaryot tüm canlı hücrelerde ortak bulunan zarsız organeldir.',
          options: [
            { id: 'syf2_a', text: 'Ribozom', isCorrect: true },
            { id: 'syf2_b', text: 'Golgi Cisimciği', isCorrect: false },
            { id: 'syf2_c', text: 'Kloroplast', isCorrect: false },
            { id: 'syf2_d', text: 'Lizozom', isCorrect: false },
          ],
        },
        {
          id: 'syf-3',
          type: 'true_false',
          prompt: 'Üzerine etki eden net kuvvet sıfır olan bir araç sabit hızla hareket ediyor olabilir mi?',
          statement: 'F_net = 0 olduğunda ivme sıfırdır; hareket halindeki cisim sabit hızla hareketini sürdürür.',
          correctAnswer: true,
          explanation: 'Newton’un 1. Yasası (Eylemsizlik): Net kuvvet sıfırsa hız değişmez.',
        },
      ],
    },
  },

  // ================= LGS =================
  {
    id: 'guide-lgs-carpanlar',
    category: 'lgs',
    subjectTag: 'LGS Matematik & Fen',
    title: 'EBOB - EKOK, Üslü İfadeler & Basınç',
    readMinutes: 4,
    coreSummary:
      'LGS’de büyük parçadan küçük eş parçalara ayırma sorularında EBOB, küçük parçaları birleştirip ortak kat bulma (nöbet, zil, taksit) sorularında EKOK kullanılır.',
    goldenFormulas: [
      'Aralarında asal iki sayının EBOB’u = 1, EKOK’u = a × b’dir.',
      'İki doğal sayının çarpımı: a × b = EBOB(a,b) × EKOK(a,b).',
      'Katı Basıncı: P = G / S (Ağırlıkla doğru, temas yüzey alanıyla ters orantılı).',
      'Sıvı Basıncı: P = h · d · g (Derinlik ve yoğunluğa bağlıdır, kabın şekline BAĞLI DEĞİLDİR).',
    ],
    examTrap:
      'MEB Tuzağı: Katı bir cisim dikey olarak tam ortadan ikiye kesilirse hem ağırlığı (G) hem taban alanı (S) yarıya düştüğü için yere yaptığı katı basıncı DEĞİŞMEZ!',
    solvedExample: {
      question: '18 dakikada ve 24 dakikada bir çalan iki zil saat 09.00’da birlikte çaldıktan sonra tekrar saat kaçta birlikte çalar?',
      solution: 'EKOK(18, 24) = 72 dakika = 1 saat 12 dakika. 09.00 + 01.12 = 10.12.',
      answer: '10.12',
    },
    practiceLesson: {
      id: 'study-lgs-core-test',
      unitId: 'lgs-u1',
      title: 'LGS EBOB-EKOK & Basınç Testi',
      description: 'MEB yeni nesil mantık soruları.',
      xpReward: 35,
      gemReward: 8,
      type: 'practice',
      questions: [
        {
          id: 'slg-1',
          type: 'multiple_choice',
          prompt: '12 günde ve 15 günde bir nöbet tutan iki hemşire birlikte nöbet tuttuktan en az kaç gün sonra tekrar birlikte nöbet tutar?',
          difficulty: 'kolay',
          explanation: 'EKOK(12, 15) = 60 gün.',
          options: [
            { id: 'slg1_a', text: '30 gün', isCorrect: false },
            { id: 'slg1_b', text: '45 gün', isCorrect: false },
            { id: 'slg1_c', text: '60 gün', isCorrect: true },
            { id: 'slg1_d', text: '90 gün', isCorrect: false },
          ],
        },
        {
          id: 'slg-2',
          type: 'multiple_choice',
          prompt: 'Düzgün dikdörtgenler prizması şeklindeki bir tuğla, dikey olarak tam ortadan iki eş parçaya bölünürse bir parçanın yere yaptığı basınç nasıl değişir?',
          difficulty: 'orta',
          explanation: 'Ağırlık G/2 ve yüzey alanı S/2 olduğu için P = (G/2)/(S/2) = G/S kalır, yani değişmez!',
          options: [
            { id: 'slg2_a', text: 'Yarıya düşer', isCorrect: false },
            { id: 'slg2_b', text: 'İki katına çıkar', isCorrect: false },
            { id: 'slg2_c', text: 'Değişmez', isCorrect: true },
            { id: 'slg2_d', text: 'Dört katına çıkar', isCorrect: false },
          ],
        },
        {
          id: 'slg-3',
          type: 'multiple_choice',
          prompt: '2⁵ × 5⁵ işleminin sonucu kaç basamaklı bir doğal sayıdır?',
          difficulty: 'orta',
          explanation: '2⁵ × 5⁵ = (2 × 5)⁵ = 10⁵ = 100.000 (1’in yanında 5 sıfır ➔ 6 basamaklı).',
          options: [
            { id: 'slg3_a', text: '5 basamaklı', isCorrect: false },
            { id: 'slg3_b', text: '6 basamaklı', isCorrect: true },
            { id: 'slg3_c', text: '7 basamaklı', isCorrect: false },
            { id: 'slg3_d', text: '10 basamaklı', isCorrect: false },
          ],
        },
      ],
    },
  },

  // ================= KPSS =================
  {
    id: 'guide-kpss-tarih-anayasa',
    category: 'kpss',
    subjectTag: 'KPSS Tarih & Vatandaşlık',
    title: 'Milli Mücadele Kongreleri & 1982 Anayasası',
    readMinutes: 4,
    coreSummary:
      'KPSS Genel Kültürde Kurtuluş Savaşı Hazırlık Dönemi ile 1982 Anayasası (2017 değişiklikleri dahil) her yıl en az 8-10 doğrudan soru getirir.',
    goldenFormulas: [
      'Amasya Genelgesi: Milli Mücadele’nin gerekçesi, amacı ve YÖNTEMİ ilk kez açıklandı.',
      'Erzurum Kongresi: Toplanış bakımından bölgesel, aldığı kararlar bakımından ulusaldır; ilk kez milli sınırlardan bahsedildi.',
      'Sivas Kongresi: Tüm yararlı cemiyetler "Anadolu ve Rumeli Müdafaa-i Hukuk Cemiyeti" adı altında birleştirildi.',
      '1982 Anayasası: Yasama TBMM (600 milletvekili), Yürütme Cumhurbaşkanı, Yargı bağımsız ve tarafsız mahkemelerdir.',
    ],
    examTrap:
      'KPSS Tuzağı: Yüksek Seçim Kurulu (YSK) ve Hakimler ve Savcılar Kurulu (HSK) YÜKSEK MAHKEME DEĞİLDİR! Yüksek mahkemeler sadece 4 tanedir: Anayasa Mahkemesi, Yargıtay, Danıştay, Uyuşmazlık Mahkemesi.',
    solvedExample: {
      question: 'Manda ve himaye fikri İLK KEZ nerede, KESİN OLARAK nerede reddedilmiştir?',
      solution: 'İlk kez Erzurum Kongresi’nde, kesin olarak Sivas Kongresi’nde reddedilmiştir.',
      answer: 'İlk: Erzurum — Kesin: Sivas',
    },
    practiceLesson: {
      id: 'study-kpss-core-test',
      unitId: 'kpss-u1',
      title: 'KPSS Kongreler & Anayasa Nokta Atışı Test',
      description: 'ÖSYM KPSS formatında 3 banko soru.',
      xpReward: 35,
      gemReward: 8,
      type: 'practice',
      questions: [
        {
          id: 'skp-1',
          type: 'multiple_choice',
          prompt: 'Manda ve himaye fikri KESİN olarak hangi kongrede reddedilmiştir?',
          difficulty: 'kolay',
          explanation: 'Manda ve himaye ilk kez Erzurum’da, kesin olarak Sivas Kongresi’nde reddedilmiştir.',
          options: [
            { id: 'skp1_a', text: 'Erzurum Kongresi', isCorrect: false },
            { id: 'skp1_b', text: 'Sivas Kongresi', isCorrect: true },
            { id: 'skp1_c', text: 'Alaşehir Kongresi', isCorrect: false },
            { id: 'skp1_d', text: 'Balıkesir Kongresi', isCorrect: false },
          ],
        },
        {
          id: 'skp-2',
          type: 'multiple_choice',
          prompt: '1982 Anayasası’na göre TBMM kaç milletvekilinden oluşur?',
          difficulty: 'kolay',
          explanation: '2017 anayasa değişikliği ile TBMM üye tamsayısı 600 milletvekilidir.',
          options: [
            { id: 'skp2_a', text: '450', isCorrect: false },
            { id: 'skp2_b', text: '550', isCorrect: false },
            { id: 'skp2_c', text: '600', isCorrect: true },
            { id: 'skp2_d', text: '650', isCorrect: false },
          ],
        },
        {
          id: 'skp-3',
          type: 'multiple_choice',
          prompt: 'Türkiye’de bor rezervi ve çıkarımında dünyada ilk sırada yer almamızı sağlayan başlıca bor yatakları hangi bölgede yoğunlaşmıştır?',
          difficulty: 'orta',
          explanation: 'Susurluk, Bigadiç (Balıkesir), Mustafakemalpaşa (Bursa), Emet (Kütahya) ve Kırka (Eskişehir) ile Güney Marmara - İç Batı Anadolu kuşağı merkezdir.',
          options: [
            { id: 'skp3_a', text: 'Güney Marmara ve İç Batı Anadolu', isCorrect: true },
            { id: 'skp3_b', text: 'Doğu Karadeniz', isCorrect: false },
            { id: 'skp3_c', text: 'Güneydoğu Anadolu', isCorrect: false },
            { id: 'skp3_d', text: 'Hakkari Bölümü', isCorrect: false },
          ],
        },
      ],
    },
  },

  // ================= EHLİYET =================
  {
    id: 'guide-ehliyet-ilkyardim-trafik',
    category: 'ehliyet',
    subjectTag: 'MEB e-Sınav Ehliyet',
    title: 'İlk Yardım ABC, Geçiş Üstünlüğü & Hız Kuralları',
    readMinutes: 3,
    coreSummary:
      'MEB Ehliyet e-Sınavında 50 sorunun yaklaşık 12’si İlk Yardım, 23’ü Trafik ve Çevre, 9’u Araç Tekniği (Motor), 6’sı Trafik Adabıdır.',
    goldenFormulas: [
      'İlk Yardım ABC: A = Hava yolu açıklığı (Baş-Geri Çene-Yukarı), B = Solunum (Bak-Dinle-Hisset 10 sn), C = Dolaşım (30 kalp masajı / 2 nefes).',
      'Geçiş Üstünlüğü Sırası: 1. Ambulans (Cankurtaran) ➔ 2. İtfaiye ➔ 3. Polis ➔ 4. Sivil Savunma aracı.',
      'Takip Mesafesi = Hızın yarısı (metre) veya "88-89 kuralı" (2 saniye). Tehlikeli madde taşıyan araçlar yerleşim dışında en az 50 metre bırakır!',
      'Atardamar kanaması: Açık kırmızı renkli ve kalp atımıyla uyumlu fışkırır tarzda akar (en tehlikeli kanama!).',
    ],
    examTrap:
      'MEB Tuzağı: 70 km/sa hızla giden "Tehlikeli Madde Taşıyan Araç" için takip mesafesi 70/2 = 35 metre DEĞİL, yerleşim yeri dışında en az 50 metredir!',
    solvedExample: {
      question: 'Kavşakta görevli trafik polisi, ışıklı trafik cihazı ve trafik levhası aynı anda varsa sürücü ÖNCE hangisine uymalıdır?',
      solution: 'Öncelik sırası: 1. Trafik Polisi ➔ 2. Trafik Işıkları ➔ 3. Trafik Levhaları ➔ 4. Yer İşaretleri.',
      answer: 'Trafik Polisine',
    },
    practiceLesson: {
      id: 'study-ehliyet-core-test',
      unitId: 'ehliyet-tr-u1',
      title: 'Ehliyet e-Sınav Banko Kurallar Testi',
      description: 'Sınavda en sık karıştırılan 3 kritik kural.',
      xpReward: 35,
      gemReward: 8,
      type: 'practice',
      questions: [
        {
          id: 'seh-1',
          type: 'multiple_choice',
          prompt: 'Yerleşim yeri dışında 60 km/sa hızla seyreden tehlikeli madde taşıyan bir araç, öndeki araçla en az kaç metre takip mesafesi bırakmalıdır?',
          difficulty: 'orta',
          explanation: 'Tehlikeli madde taşıyan araçlar hızları ne olursa olsun yerleşim yeri dışında en az 50 metre mesafe bırakmak zorundadır.',
          options: [
            { id: 'seh1_a', text: '30 metre', isCorrect: false },
            { id: 'seh1_b', text: '40 metre', isCorrect: false },
            { id: 'seh1_c', text: '50 metre', isCorrect: true },
            { id: 'seh1_d', text: '60 metre', isCorrect: false },
          ],
        },
        {
          id: 'seh-2',
          type: 'multiple_choice',
          prompt: 'Kavşakta karşılaşan geçiş üstünlüğüne sahip araçların ilk geçiş hakkı sıralamasında en önde hangisi yer alır?',
          difficulty: 'kolay',
          explanation: 'Sıralama: Cankurtaran (Ambulans) > İtfaiye > Zabıta/Polis > Sivil Savunma.',
          options: [
            { id: 'seh2_a', text: 'İtfaiye', isCorrect: false },
            { id: 'seh2_b', text: 'Cankurtaran (Ambulans)', isCorrect: true },
            { id: 'seh2_c', text: 'Trafik Polisi', isCorrect: false },
            { id: 'seh2_d', text: 'Kar küreme aracı', isCorrect: false },
          ],
        },
        {
          id: 'seh-3',
          type: 'multiple_choice',
          prompt: 'Solunum değerlendirmesinde uygulanan "Bak - Dinle - Hisset" yöntemi kaç saniye süreyle yapılır?',
          difficulty: 'kolay',
          explanation: 'Solunum kontrolü Bak-Dinle-Hisset yöntemiyle tam 10 saniye süreyle yapılır.',
          options: [
            { id: 'seh3_a', text: '5 saniye', isCorrect: false },
            { id: 'seh3_b', text: '10 saniye', isCorrect: true },
            { id: 'seh3_c', text: '30 saniye', isCorrect: false },
            { id: 'seh3_d', text: '60 saniye', isCorrect: false },
          ],
        },
      ],
    },
  },

  // ================= YABANCI DİL (SESLİ TELAFFUZ DAHİL!) =================
  {
    id: 'guide-dil-tenses-speaking',
    category: 'dil',
    subjectTag: 'İngilizce A1-B2 + Sesli Telaffuz',
    title: 'İngilizce Zaman Uyumu, Edatlar & Sesli Okuma',
    readMinutes: 4,
    coreSummary:
      'İngilizcede geçmişle bugünü bağlayan olaylarda Present Perfect (have/has V3), net geçmiş zaman zarfı (yesterday, in 2020, ago) varsa Simple Past (V2) kullanılır.',
    goldenFormulas: [
      'Since + Başlangıç Noktası (since 2022) / For + Süreç (for 4 years) ➔ have/has V3 (veya been V-ing).',
      'Edatlardan (in, on, at, of, without, look forward to, used to [alışkın olmak: be used to]) sonra fiile "-ing" gelir!',
      'If Clause Type 2 (Hayali Şimdiki Zaman): If + V2 (were/had), ... would + V1.',
    ],
    examTrap:
      '"I used to wake up early" (Eskiden erken kalkardım ➔ V1) ile "I am used to waking up early" (Erken kalkmaya alışkınım ➔ V-ing) farkına çok dikkat et!',
    solvedExample: {
      question: '"She is accustomed to ___ (study) late at night." boşluğuna ne gelir?',
      solution: '"be accustomed to" (= be used to) kalıbındaki "to" yönelme edatıdır, fiil -ing alır.',
      answer: 'studying',
    },
    practiceLesson: {
      id: 'study-dil-speaking-test',
      unitId: 'dil-u1',
      title: 'İngilizce Gramer & Sesli Telaffuz Testi 🎙️',
      description: 'Hem gramer kurallarını hem de sesli okuma/kelime dizme pratiğini birleştiren özel ders!',
      xpReward: 40,
      gemReward: 10,
      type: 'lesson',
      questions: [
        {
          id: 'sdl-1',
          type: 'speaking',
          prompt: 'Aşağıdaki İngilizce cümleyi mikrofona yüksek sesle oku (veya sessiz modda kelimeleri diz):',
          targetSentence: 'I have been learning English for three years.',
          phoneticGuide: 'Ay hev biin lörning İngliş for trii yiırs.',
          translation: 'Üç yıldır İngilizce öğreniyorum.',
          langCode: 'en-US',
          wordBank: ['since', 'yesterday'],
          difficulty: 'kolay',
          explanation: 'Süreç bildirirken "for + süre" ile Present Perfect Continuous (have been V-ing) kullanılır.',
        },
        {
          id: 'sdl-2',
          type: 'multiple_choice',
          prompt: 'My brother is used to ___ up at 6 AM every morning.',
          difficulty: 'orta',
          explanation: '"be used to" (alışkın olmak) kalıbından sonra fiil -ing (waking) alır!',
          options: [
            { id: 'sdl2_a', text: 'wake', isCorrect: false },
            { id: 'sdl2_b', text: 'waking', isCorrect: true },
            { id: 'sdl2_c', text: 'woke', isCorrect: false },
            { id: 'sdl2_d', text: 'be woken', isCorrect: false },
          ],
        },
        {
          id: 'sdl-3',
          type: 'speaking',
          prompt: 'Bu günlük iletişim cümlesini doğru telaffuzla oku (veya kelimeleri sıraya diz):',
          targetSentence: 'Could you please help me with this question?',
          phoneticGuide: 'Kud yuu pliiz help mii vid dis kvesçın?',
          translation: 'Bu soruda bana yardımcı olabilir misiniz lütfen?',
          langCode: 'en-US',
          wordBank: ['never', 'going'],
          difficulty: 'orta',
          explanation: '"Could you please..." İngilizcede en kibar rica kalıbıdır.',
        },
      ],
    },
  },
  {
    id: 'guide-alm-speaking',
    category: 'dil_alm',
    subjectTag: 'Almanca A1-B1 + Sesli Telaffuz',
    title: 'Almanca Artikel (der/die/das), V2 Kuralı & Telaffuz',
    readMinutes: 3,
    coreSummary:
      'Almancada düz cümlede çekimli fiil HER ZAMAN 2. sırada (Position 2) durur! Cümle zaman zarfıyla başlasa bile fiil 2. sıradan kıpırdamaz (Heute lerne ich Deutsch).',
    goldenFormulas: [
      'Düz cümlede Fiil = 2. Sıra: "Ich lerne heute Deutsch" = "Heute lerne ich Deutsch".',
      '-ung, -heit, -keit, -schaft ile biten tüm isimlerin artikeli "die"dir (die Übung, die Freiheit).',
      'Modal fiillerde (können, müssen, wollen) esas fiil mastar halinde cümlenin EN SONUNA gider.',
    ],
    examTrap:
      '"Heute ich lerne Deutsch" YANLIŞTIR! Zaman zarfı başa gelince özne fiilin arkasına geçer: "Heute lerne ich Deutsch".',
    solvedExample: {
      question: '"Ich ___ morgen nach Berlin fahren." (Yarın Berlin’e gitmek istiyorum - wollen)',
      solution: 'Ich zamirine göre wollen çekimi "will"dir, fahren mastar olarak sonda kalır.',
      answer: 'will',
    },
    practiceLesson: {
      id: 'study-alm-speaking-test',
      unitId: 'dil_alm-u1',
      title: 'Almanca V2 Kuralı & Sesli Telaffuz Testi 🇩🇪',
      description: 'Almanca okunuş rehberli konuşma ve cümle sırası testi.',
      xpReward: 40,
      gemReward: 10,
      type: 'lesson',
      questions: [
        {
          id: 'sal-1',
          type: 'speaking',
          prompt: 'Almanca cümleyi sesli oku veya sessiz modda kelimeleri doğru sırayla diz:',
          targetSentence: 'Heute lerne ich jeden Tag Deutsch.',
          phoneticGuide: 'Hoyte lerne ih yedın taag Doyç.',
          translation: 'Bugün her gün Almanca öğreniyorum.',
          langCode: 'de-DE',
          wordBank: ['nicht', 'auto'],
          difficulty: 'kolay',
          explanation: 'Zaman zarfı (Heute) başta olduğunda çekimli fiil (lerne) yine 2. sırada kalır!',
        },
        {
          id: 'sal-2',
          type: 'multiple_choice',
          prompt: '"___ Zeitung" ve "___ Übung" kelimelerinin doğru artikeli hangisidir?',
          difficulty: 'kolay',
          explanation: '-ung ekiyle biten tüm Almanca isimlerin artikeli daima "die"dir!',
          options: [
            { id: 'sal2_a', text: 'der', isCorrect: false },
            { id: 'sal2_b', text: 'die', isCorrect: true },
            { id: 'sal2_c', text: 'das', isCorrect: false },
            { id: 'sal2_d', text: 'dem', isCorrect: false },
          ],
        },
      ],
    },
  },

  // ================= KODLAMA =================
  {
    id: 'guide-kodlama-python-sql',
    category: 'kodlama',
    subjectTag: 'Python, Algoritma & SQL',
    title: 'Python Veri Yapıları, Big-O & Temel SQL',
    readMinutes: 4,
    coreSummary:
      'Yazılım mülakatlarında ve algoritma derslerinde liste/sözlük karmaşıklığı (Big-O) ile SQL filtreleme/gruplama sırası en temel yapı taşlarıdır.',
    goldenFormulas: [
      'Python: list = [] (değiştirilebilir), tuple = () (değiştirilemez), set = {} (tekrarsız), dict = {k: v} (O(1) arama!).',
      'İkili Arama (Binary Search) sıralı dizide O(log n) zamanda çalışır.',
      'SQL Sorgu Sırası: SELECT ➔ FROM ➔ WHERE (gruplama öncesi filtre) ➔ GROUP BY ➔ HAVING (gruplama sonrası filtre) ➔ ORDER BY.',
    ],
    examTrap:
      'SQL Tuzağı: COUNT(*), SUM(), AVG() gibi toplama fonksiyonlarına koşul koyarken WHERE değil, mutlaka HAVING kullanılır!',
    solvedExample: {
      question: 'Python’da [x**2 for x in range(4) if x % 2 == 1] çıktısı nedir?',
      solution: 'range(4) = 0,1,2,3. Tek olanlar: 1 ve 3. Kareleri: [1, 9].',
      answer: '[1, 9]',
    },
    practiceLesson: {
      id: 'study-code-core-test',
      unitId: 'kodlama-u1',
      title: 'Python, Big-O & SQL Pekiştirme Testi',
      description: 'Algoritma ve veri tabanı mülakat soruları.',
      xpReward: 40,
      gemReward: 10,
      type: 'practice',
      questions: [
        {
          id: 'scd-1',
          type: 'multiple_choice',
          prompt: 'Sıralı 1024 elemanlı bir dizide İkili Arama (Binary Search) en kötü durumda en fazla yaklaşık kaç adımda hedefi bulur?',
          difficulty: 'orta',
          explanation: 'log₂(1024) = 10 adımda arama uzayı 1 elemana iner (O(log n)).',
          options: [
            { id: 'scd1_a', text: '10 adım', isCorrect: true },
            { id: 'scd1_b', text: '128 adım', isCorrect: false },
            { id: 'scd1_c', text: '512 adım', isCorrect: false },
            { id: 'scd1_d', text: '1024 adım', isCorrect: false },
          ],
        },
        {
          id: 'scd-2',
          type: 'code_fill',
          prompt: 'SQL’de gruplanmış veriler üzerinde COUNT(*) > 5 koşulunu filtrelemek için boşluğu doldurun:',
          codeSnippet: 'SELECT sehir, COUNT(*) FROM ogrenciler GROUP BY sehir ___ COUNT(*) > 5;',
          blankId: 'HAVING',
          options: ['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'],
          correctAnswer: 'HAVING',
          explanation: 'GROUP BY sonrasında aggregate (COUNT, SUM, AVG) filtrelemesi HAVING ile yapılır.',
        },
        {
          id: 'scd-3',
          type: 'multiple_choice',
          prompt: 'Python’da bir sözlükte (dict) anahtara göre değer aramanın ortalama zaman karmaşıklığı nedir?',
          difficulty: 'kolay',
          explanation: 'Python dict hash tablosu kullandığı için anahtarla erişim ortalama O(1) sabit zamandır.',
          options: [
            { id: 'scd3_a', text: 'O(1)', isCorrect: true },
            { id: 'scd3_b', text: 'O(n)', isCorrect: false },
            { id: 'scd3_c', text: 'O(n log n)', isCorrect: false },
            { id: 'scd3_d', text: 'O(n²)', isCorrect: false },
          ],
        },
      ],
    },
  },
];

export const STUDY_FLASHCARDS: StudyFlashcardItem[] = [
  {
    id: 'fc-yks-1',
    category: 'yks',
    subject: 'TYT Matematik',
    front: '1’den n’e kadar olan ardışık doğal sayıların toplam formülü (Gauss) nedir?',
    back: 'n · (n + 1) / 2  (Örn: 1..20 toplamı = 20·21/2 = 210)',
    memoryTip: 'Son sayı × Bir fazlası / 2',
  },
  {
    id: 'fc-yks-2',
    category: 'yks',
    subject: 'TYT Fizik',
    front: 'Eşit mesafede v₁ hızıyla gidip v₂ hızıyla dönen aracın ortalama hızı nedir?',
    back: 'V_ort = (2 · v₁ · v₂) / (v₁ + v₂) — Harmonik ortalama!',
    memoryTip: 'Aritmetik ortalama tuzağına düşme!',
  },
  {
    id: 'fc-yks-3',
    category: 'yks',
    subject: 'TYT Türkçe',
    front: 'Bitişik yazılan kalıplaşmış "-ki" bağlaçlarının kodlaması nedir?',
    back: 'SOMBAHÇEMİ: Sanki, Oysaki, Mademki, Belki, Halbuki, Çünkü, Meğerki, İllaki.',
    memoryTip: 'Dikkat: "Eğer ki" ayrı yazılır!',
  },
  {
    id: 'fc-yks-4',
    category: 'yks',
    subject: 'TYT Biyoloji',
    front: 'Hücrede zar bulundurmayan 2 organel hangileridir?',
    back: 'Ribozom (tüm canlılarda ortak) ve Sentrozom (hayvan hücrelerinde iğ ipliği üretir).',
    memoryTip: 'Ri-Sent = Zarsız ikili',
  },
  {
    id: 'fc-lgs-1',
    category: 'lgs',
    subject: 'LGS Fen',
    front: 'Sıvı basıncı formülü nedir ve kabın şekline bağlı mıdır?',
    back: 'P = h · d · g (Derinlik × Yoğunluk × Yerçekimi). Kabın şekline ve sıvı miktarına BAĞLI DEĞİLDİR!',
    memoryTip: 'Sadece derinlik ve cins önemli',
  },
  {
    id: 'fc-lgs-2',
    category: 'lgs',
    subject: 'LGS Matematik',
    front: 'Aralarında asal iki doğal sayının EBOB ve EKOK değerleri nedir?',
    back: 'EBOB = 1, EKOK = Sayıların çarpımı (a × b).',
    memoryTip: 'Ardışık sayılar her zaman aralarında asaldır',
  },
  {
    id: 'fc-kpss-1',
    category: 'kpss',
    subject: 'KPSS Tarih',
    front: 'Temsil Heyeti ilk kez nerede kuruldu, nerede tüm vatanı temsil eder hale geldi?',
    back: 'Erzurum Kongresi’nde 9 kişiyle kuruldu, Sivas Kongresi’nde tüm ulusu kapsayacak şekilde genişletildi.',
    memoryTip: 'Erzurum = Bölgesel kuruluş, Sivas = Ulusal yetki',
  },
  {
    id: 'fc-kpss-2',
    category: 'kpss',
    subject: 'KPSS Vatandaşlık',
    front: '1982 Anayasası’ndaki 4 Yüksek Mahkeme hangileridir?',
    back: '1. Anayasa Mahkemesi, 2. Yargıtay, 3. Danıştay, 4. Uyuşmazlık Mahkemesi. (YSK ve Sayıştay yüksek mahkeme değildir!)',
    memoryTip: 'AYDU kodlaması',
  },
  {
    id: 'fc-ehl-1',
    category: 'ehliyet',
    subject: 'İlk Yardım',
    front: 'Yetişkinlerde Temel Yaşam Desteği kalp masajı / suni solunum oranı ve derinliği nedir?',
    back: '30 kalp masajı / 2 suni solunum. Göğüs kemiği 5 cm aşağı inecek şekilde dakikada 100 bası hızıyla uygulanır.',
    memoryTip: '30 / 2 Hayat Kurtarır',
  },
  {
    id: 'fc-ehl-2',
    category: 'ehliyet',
    subject: 'Trafik Kuralları',
    front: 'Geçiş üstünlüğüne sahip araçların kavşakta geçiş önceliği sırası nasıldır?',
    back: '1. Cankurtaran (Ambulans) ➔ 2. İtfaiye ➔ 3. Polis / Zabıta ➔ 4. Sivil Savunma Aracı.',
    memoryTip: 'Önce insan canı (Ambulans)',
  },
  {
    id: 'fc-dil-1',
    category: 'dil',
    subject: 'İngilizce B1-B2',
    front: '"Look forward to" ve "Be used to" kalıplarından sonra gelen fiil hangi eki alır?',
    back: 'Her ikisinde de "to" edat (preposition) olduğu için fiil "-ing" (Gerund) alır! (looking forward to seeing you)',
    memoryTip: 'Preposition to + V-ing',
  },
  {
    id: 'fc-code-1',
    category: 'kodlama',
    subject: 'SQL & Veri Tabanı',
    front: 'SQL’de WHERE ile HAVING arasındaki temel fark nedir?',
    back: 'WHERE satırları GROUP BY öncesinde filtreler; HAVING ise gruplanmış verileri (COUNT, SUM, AVG) GROUP BY sonrasında filtreler.',
    memoryTip: 'GROUP BY varsa HAVING!',
  },
];
