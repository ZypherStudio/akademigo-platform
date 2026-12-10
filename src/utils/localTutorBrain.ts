// Deterministic Symbolic Math Solver & Guided Private-Lesson Curriculum Engine for Knowza
import type { AiTrackId } from './geminiService';

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function lcm(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return Math.abs(Math.round((a * b) / gcd(a, b)));
}

function formatNum(n: number): string {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(3)).toString();
}

/** Expand simple `k(ax+b)` terms and collect `(coeffX, constant)` for one side of a linear equation. */
function parseLinearSide(side: string): { x: number; c: number } | null {
  let s = side.replace(/\s+/g, '');
  if (!s) return null;

  // Expand single-level parentheses like 2(x+3) or -(2x-5)
  s = s.replace(/([+-]?\d*)?\(([^()]+)\)/g, (_, multRaw: string, inner: string) => {
    const mult =
      !multRaw || multRaw === '+'
        ? 1
        : multRaw === '-'
          ? -1
          : Number(multRaw);
    if (Number.isNaN(mult)) return `(${inner})`;
    const innerNormalized = inner.startsWith('+') || inner.startsWith('-') ? inner : `+${inner}`;
    const terms = innerNormalized.match(/[+-][^+-]+/g) || [];
    return terms
      .map((term) => {
        const parsed = parseLinearTerm(term);
        if (!parsed) return term;
        if (parsed.type === 'x') {
          const v = parsed.val * mult;
          return `${v >= 0 ? '+' : ''}${v}x`;
        }
        const v = parsed.val * mult;
        return `${v >= 0 ? '+' : ''}${v}`;
      })
      .join('');
  });

  const normalized = s.startsWith('+') || s.startsWith('-') ? s : `+${s}`;
  const tokens = normalized.match(/[+-][^+-]+/g);
  if (!tokens || tokens.join('') !== normalized) return null;

  let xSum = 0;
  let cSum = 0;
  for (const tok of tokens) {
    const parsed = parseLinearTerm(tok);
    if (!parsed) return null;
    if (parsed.type === 'x') xSum += parsed.val;
    else cSum += parsed.val;
  }
  return { x: xSum, c: cSum };
}

function parseLinearTerm(tok: string): { type: 'x' | 'c'; val: number } | null {
  if (/^[+-]?\d*(?:\.\d+)?x$/i.test(tok)) {
    const raw = tok.slice(0, -1);
    const val = raw === '' || raw === '+' ? 1 : raw === '-' ? -1 : Number(raw);
    return Number.isNaN(val) ? null : { type: 'x', val };
  }
  if (/^[+-]?\d+(?:\.\d+)?$/.test(tok)) {
    const val = Number(tok);
    return Number.isNaN(val) ? null : { type: 'c', val };
  }
  return null;
}

/** Step-by-step symbolic solver for Turkish math prompts (equations, quadratics, percentages, EBOB/EKOK, roots, arithmetic). */
export function solveMathStepByStep(raw: string): string | null {
  const normalizedRaw = raw.replace(/,/g, '.').trim();

  // 1. EBOB / EKOK (OBEB / OKEK)
  if (/\b(ebob|ekok|obeb|okek)\b/i.test(normalizedRaw)) {
    const nums = (normalizedRaw.match(/\d+/g) || [])
      .map(Number)
      .filter((n) => n > 0 && n <= 100000);
    if (nums.length >= 2) {
      const a = nums[0];
      const b = nums[1];
      const g = nums.slice(1).reduce((acc, n) => gcd(acc, n), a);
      const l = nums.slice(1).reduce((acc, n) => lcm(acc, n), a);
      return (
        `🔢 **Adım Adım EBOB & EKOK Çözümü:**\n\n` +
        `Sayılar: \`${nums.join(', ')}\`\n` +
        `1. **EBOB (En Büyük Ortak Bölen):** Tüm sayıları aynı anda bölebilen en büyük doğal sayı → **${g}**\n` +
        `2. **EKOK (En Küçük Ortak Kat):** Sayıların ortak katlarının en küçüğü${nums.length === 2 ? ` (\`${a} × ${b} / ${g}\`)` : ''} → **${l}**\n\n` +
        `✅ **Sonuç:** \`EBOB = ${g}\` • \`EKOK = ${l}\``
      );
    }
  }

  // 2. Percentages (including fazlası / eksiği / zammı / indirimi)
  const pctMatch =
    normalizedRaw.match(/(\d+(?:\.\d+)?)\s*(?:'?[uü]n|'?(?:i|ı|nın|nin|nun|nün|sayısının|tl|lira))?\s*%\s*(\d+(?:\.\d+)?)/i) ||
    normalizedRaw.match(/%\s*(\d+(?:\.\d+)?)\s*(?:i|ı|si|sı|of)?\s*(\d+(?:\.\d+)?)/i);
  if (pctMatch) {
    const base = Number(pctMatch[1]);
    const rate = Number(pctMatch[2]);
    if (!Number.isNaN(base) && !Number.isNaN(rate)) {
      const delta = (base * rate) / 100;
      const isIncrease = /(fazla|zam|artış|kâr|kar|ekle)/i.test(normalizedRaw);
      const isDecrease = /(eksiğ|eksik|indirim|azalış|zarar|düş)/i.test(normalizedRaw);
      if (isIncrease) {
        return (
          `🧮 **Adım Adım Yüzde Artışı Çözümü:**\n\n` +
          `1. Önce %${rate} tutarını bul: \`(${base} × ${rate}) / 100 = ${formatNum(delta)}\`\n` +
          `2. Ana sayıya ekle: \`${base} + ${formatNum(delta)} = ${formatNum(base + delta)}\`\n\n` +
          `✅ **Sonuç:** **${formatNum(base + delta)}**`
        );
      }
      if (isDecrease) {
        return (
          `🧮 **Adım Adım Yüzde İndirimi / Eksiği Çözümü:**\n\n` +
          `1. Önce %${rate} tutarını bul: \`(${base} × ${rate}) / 100 = ${formatNum(delta)}\`\n` +
          `2. Ana sayıdan çıkar: \`${base} - ${formatNum(delta)} = ${formatNum(base - delta)}\`\n\n` +
          `✅ **Sonuç:** **${formatNum(base - delta)}**`
        );
      }
      return (
        `🧮 **Adım Adım Yüzde Çözümü:**\n\n` +
        `1. Formül: \`(Sayı × Yüzde) / 100\`\n` +
        `2. İşlem: \`(${base} × ${rate}) / 100 = ${formatNum(delta)}\`\n\n` +
        `✅ **Sonuç:** **${formatNum(delta)}**`
      );
    }
  }

  // Extract pure math expression if user wrote prose around it (e.g., "2x + 5 = 17 çöz")
  const eqCandidate = normalizedRaw
    .replace(/\b(çöz|hesapla|nedir|kaçtır|bul|denklem(?:ini)?|denklemi|lütfen)\b/gi, ' ')
    .replace(/\s+/g, '')
    .replace(/x²/gi, 'x^2');

  // 3. Quadratic equations ax^2 + bx + c = 0 (supports left = 0 or left = const)
  const quadMatch = eqCandidate.match(/^(-?\d*(?:\.\d+)?)x\^2([+-]\d*(?:\.\d+)?x)?([+-]\d+(?:\.\d+)?)?=(-?\d+(?:\.\d+)?)$/);
  if (quadMatch) {
    const aRaw = quadMatch[1];
    const a = aRaw === '' || aRaw === '+' ? 1 : aRaw === '-' ? -1 : Number(aRaw);
    let b = 0;
    if (quadMatch[2]) {
      const bRaw = quadMatch[2].slice(0, -1);
      b = bRaw === '' || bRaw === '+' ? 1 : bRaw === '-' ? -1 : Number(bRaw);
    }
    const cLeft = quadMatch[3] ? Number(quadMatch[3]) : 0;
    const cRight = Number(quadMatch[4]);
    const c = cLeft - cRight;
    if (a !== 0 && [a, b, c].every((v) => !Number.isNaN(v))) {
      const delta = b * b - 4 * a * c;
      if (delta < 0) {
        return (
          `📐 **İkinci Dereceden Denklem (Diskriminant Analizi):**\n\n` +
          `Standart biçim: \`${a}x² ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`}x ${c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`} = 0\`\n` +
          `1. \`Δ = b² - 4ac = (${b})² - 4·(${a})·(${c}) = ${formatNum(delta)}\`\n` +
          `2. \`Δ < 0\` olduğu için denklemin **gerçel (reel) kökü yoktur** (Çözüm Kümesi = \`∅\`).`
        );
      }
      const sqrtD = Math.sqrt(delta);
      const x1 = (-b - sqrtD) / (2 * a);
      const x2 = (-b + sqrtD) / (2 * a);
      return (
        `📐 **Adım Adım İkinci Dereceden Denklem Çözümü:**\n\n` +
        `Standart biçim: \`${a}x² ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`}x ${c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`} = 0\`\n` +
        `1. Diskriminant: \`Δ = b² - 4ac = ${formatNum(delta)}\`\n` +
        `2. Kök formülü: \`x = (-b ± √Δ) / (2a)\`\n` +
        (delta === 0
          ? `\n✅ **Çakışık Tek Kök:** \`x₁ = x₂ = ${formatNum(x1)}\``
          : `\n✅ **Kökler:** \`x₁ = ${formatNum(x1)}\` ve \`x₂ = ${formatNum(x2)}\``)
      );
    }
  }

  // 4. General Linear Equation on both sides (e.g., 5x - 3 = 2x + 12, 2(x+3) = 14)
  if (eqCandidate.includes('=') && /x/i.test(eqCandidate)) {
    const parts = eqCandidate.split('=');
    if (parts.length === 2) {
      const left = parseLinearSide(parts[0]);
      const right = parseLinearSide(parts[1]);
      if (left && right) {
        const netX = left.x - right.x;
        const netC = right.c - left.c;
        if (netX === 0) {
          return netC === 0
            ? '📐 **Özdeşlik!** Her iki taraf birbirine tamamen eşit olduğu için tüm gerçel sayılar (`ℝ`) çözümüdür.'
            : '📐 **Çözümsüz Denklem!** `x` terimleri birbirini götürdü ve geriye eşit olmayan sayılar kaldı (`Ç.K = ∅`).';
        }
        const xVal = netC / netX;
        return (
          `📐 **Adım Adım Denklem Çözümü:**\n\n` +
          `Verilen: \`${parts[0]} = ${parts[1]}\`\n` +
          `1. \`x\` terimlerini sol tarafta, sabit sayıları sağ tarafta topla:\n` +
          `   \`${formatNum(netX)}x = ${formatNum(netC)}\`\n` +
          `2. Her iki tarafı \`${formatNum(netX)}\` ile böl:\n` +
          `   \`x = ${formatNum(netC)} / ${formatNum(netX)}\`\n\n` +
          `✅ **Sonuç:** \`x = ${formatNum(xVal)}\``
        );
      }
    }
  }

  // 5. Square Root
  const sqrtMatch = normalizedRaw.match(/(?:√|kök(?:ü)?\s*)(\d+)/i);
  if (sqrtMatch) {
    const n = Number(sqrtMatch[1]);
    if (n >= 0 && n <= 1000000) {
      const val = Math.sqrt(n);
      if (Number.isInteger(val)) {
        return `√ **Karekök Çözümü:**\n\n\`${n} = ${val} × ${val}\` olduğundan:\n✅ **√${n} = ${val}**`;
      }
      let outside = 1;
      let inside = n;
      for (let k = Math.floor(Math.sqrt(n)); k >= 2; k--) {
        if (n % (k * k) === 0) {
          outside = k;
          inside = n / (k * k);
          break;
        }
      }
      return `√ **Karekök Sadeleştirme:**\n\n${
        outside > 1
          ? `\`${n} = ${outside * outside} × ${inside}\` → **√${n} = ${outside}√${inside}** (yaklaşık \`${val.toFixed(2)}\`)`
          : `\`√${n}\` tam kare çarpan içermez, yaklaşık değeri **${val.toFixed(2)}** olur.`
      }`;
    }
  }

  // 6. Safe arithmetic expression
  const mathCleaned = normalizedRaw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/(\d)\s*x\s*(\d)/gi, '$1*$2');
  const mathExprMatch = mathCleaned.match(/([0-9]+(?:\.[0-9]+)?(?:\s*[\+\-\*\/\^]\s*[0-9\(\)\.]+)+)/);
  if (mathExprMatch) {
    const expr = mathExprMatch[1].replace(/\^/g, '**').trim();
    if (/^[0-9\+\-\*\/\.\(\)\s]+$/.test(expr) && expr.length <= 64) {
      try {
        const fn = new Function(`"use strict"; return (${expr});`);
        const res = fn();
        if (typeof res === 'number' && Number.isFinite(res)) {
          return (
            `🧮 **Adım Adım İşlem Önceliği:**\n\n` +
            `İfade: \`${mathExprMatch[1]}\`\n` +
            `• Sıra: Parantez → Üslü Sayılar → Çarpma/Bölme → Toplama/Çıkarma.\n\n` +
            `✅ **Sonuç:** **${formatNum(res)}**`
          );
        }
      } catch {
        // Ignore invalid syntax
      }
    }
  }

  return null;
}

export interface GuidedLessonPlan {
  id: string;
  track: AiTrackId;
  keywords: string[];
  title: string;
  step1Concept: string;
  step2Example: string;
  step3Question: string;
  options: [string, string, string, string];
  correctLetter: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export const GUIDED_LESSONS: GuidedLessonPlan[] = [
  {
    id: 'lesson_tyt_problem',
    track: 'yks',
    keywords: ['tyt matematik', 'matematik', 'problem', 'denklem', 'sayı', 'yüzde'],
    title: 'TYT Matematik: Denklem Kurma & Sayı Problemleri',
    step1Concept: 'Sözel bir problemi denkleme dökerken bilinmeyene `x` (yüzde sorularında `100x`) de. "Katının fazlası" ifadelerini soldan sağa sırayla yaz: örneğin "3 katının 5 eksiği" → `3x - 5` olur.',
    step2Example: 'Örnek: Bir sayının 2 katının 6 fazlası 24 ise: `2x + 6 = 24` → `2x = 18` → `x = 9` bulunur.',
    step3Question: 'Bir sayının 3 katının 4 eksiği aynı sayının 10 fazlasına eşitse bu sayı kaçtır?',
    options: ['5', '6', '7', '8'],
    correctLetter: 'C',
    explanation: '`3x - 4 = x + 10` denkleminden `2x = 14` ve `x = 7` bulunur (C).',
  },
  {
    id: 'lesson_turev',
    track: 'yks',
    keywords: ['türev', 'ekstremum', 'teğet eğimi'],
    title: 'AYT Matematik: Türev & Teğet Eğimi Özel Dersi',
    step1Concept: 'Bir fonksiyonun `x = a` noktasındaki türevi `f\'(a)`, o noktadan çizilen teğetin **eğimine** eşittir. Kuvvet kuralı: `f(x) = xⁿ` ise `f\'(x) = n·xⁿ⁻¹` olur; sabitin türevi daima `0`dır.',
    step2Example: 'Örnek: `f(x) = 3x² - 4x + 7` ise → `f\'(x) = 6x - 4` olur. `x = 2` noktasındaki teğetin eğimi `f\'(2) = 12 - 4 = 8` bulunur.',
    step3Question: '`f(x) = x³ - 5x + 4` fonksiyonunun `x = 2` noktasındaki türevi (`f\'(2)`) kaçtır?',
    options: ['5', '7', '9', '12'],
    correctLetter: 'B',
    explanation: '`f\'(x) = 3x² - 5` olur; `x = 2` yazılırsa `3·(4) - 5 = 7` bulunur (B).',
  },
  {
    id: 'lesson_ebob',
    track: 'lgs',
    keywords: ['ebob', 'ekok', 'çarpanlar', 'katlar'],
    title: 'LGS Matematik: EBOB vs EKOK Ayırma Dersi',
    step1Concept: '**Bütünden Parçaya** gidiyorsak (büyük çuvalları küçük torbalara bölme, kenarlara eşit aralıkla ağaç dikme) → **EBOB**.\n**Parçadan Bütüne** gidiyorsak (küçük fayanslardan büyük kare, aynı anda çalan ziller) → **EKOK** kullanılır.',
    step2Example: 'Örnek: Biri 24 dakikada, diğeri 36 dakikada çalan 2 zil birlikte çaldıktan sonra ilk kez ne zaman tekrar birlikte çalar? Parçadan bütüne gittiğimiz için `EKOK(24, 36) = 72 dakika` sonra!',
    step3Question: '30 kg pirinç ve 45 kg bulgur birbirine karıştırılmadan eşit büyüklükteki en büyük poşetlere doldurulacaktır. Bir poşet en fazla kaç kg olur?',
    options: ['5 kg', '10 kg', '15 kg', '30 kg'],
    correctLetter: 'C',
    explanation: 'Bütünden parçaya bölme olduğu için `EBOB(30, 45) = 15 kg` olur (C).',
  },
  {
    id: 'lesson_paragraf',
    track: 'yks',
    keywords: ['paragraf', 'ana fikir', 'türkçe', 'cümle'],
    title: 'TYT Türkçe: Paragrafta Hız & Doğruluk Dersi',
    step1Concept: 'ÖSYM paragrafında kural: **Önce soru kökünü oku**, altı çizili olumsuz ifadeyi (*değinilmemiştir / çıkarılamaz*) yuvarlak içine al. Sonra metni anlam bütünlüğüyle tek seferde oku.',
    step2Example: 'Taktiği uygula: "Asıl anlatılmak istenen" sorularında yazar genelde ilk cümlede konuyu açar, son cümlelerde ("Kısacası, Dolayısıyla, Bu yüzden") asıl mesajını bağlar.',
    step3Question: '"Bu parçada aşağıdakilerden hangisine DEĞİNİLMEMİŞTİR?" sorusunda en hızlı ve hatasız başlangıç adımı nedir?',
    options: ['Metni ezberlemeye çalışmak', 'Önce soru kökünü okuyup şıklardan anahtar kelime taramak', 'Sadece ilk cümleyi okuyup şık işaretlemek', 'Soruyu boş bırakmak'],
    correctLetter: 'B',
    explanation: 'Olumsuz köklü yardımcı düşünce sorularında soru kökünü okuduktan sonra anahtar kelimelerle şık elemek hem süreyi yarıya indirir hem yanlışı sıfırlar (B).',
  },
  {
    id: 'lesson_present_perfect',
    track: 'dil',
    keywords: ['present perfect', 'simple past', 'tense', 'grammar', 'speaking', 'diyalog'],
    title: 'İngilizce: Present Perfect vs Simple Past & Speaking',
    step1Concept: '**Simple Past (`V2`)**: Geçmişte net bir zamanda (*yesterday, in 2022, ago*) başlamış ve tamamen bitmiş eylemler için kullanılır.\n**Present Perfect (`have/has + V3`)**: Zamanı belirsiz deneyimler (*ever, never, already, yet*) veya etkisi şimdi de süren durumlar (*for, since*) içindir.',
    step2Example: 'Örnek:\n• `I visited İzmir in 2023.` (Zaman belli → Past)\n• `I have lived in Ankara since 2021.` (2021’den beri sürüyor → Present Perfect)',
    step3Question: 'Choose the grammatically correct sentence: "She ____ her homework yet."',
    options: ['didn\'t finish', 'hasn\'t finished', 'isn\'t finishing', 'wasn\'t finish'],
    correctLetter: 'B',
    explanation: 'Cümle sonunda "henüz" anlamına gelen `yet` bulunduğu için olumsuz Present Perfect (`hasn\'t finished`) kullanılır (B).',
  },
  {
    id: 'lesson_ehliyet_kavsak',
    track: 'ehliyet',
    keywords: ['kavşak', 'geçiş', 'hakkı', 'trafik', 'sözlü', 'ehliyet', 'fren', 'hız'],
    title: '2026 Ehliyet: Kavşaklar & Geçiş Hakkı Özel Dersi',
    step1Concept: '1) İşaret/ışık varsa daima polise/levhaya uyulur.\n2) Kontrolsüz kavşakta **dönüş yapan sürücü, düz giden araca yol verir**.\n3) Herkes düz gidiyorsa **soldaki sürücü sağdan gelene yol verir**; motorsuz araç daima motorluya yol verir.',
    step2Example: 'Örnek: Tali yoldan ana yola çıkan bir otomobil, üzerinde "Dur" veya "Yol Ver" levhası gördüğünde ana yoldaki tüm araçlara öncelik tanımak zorundadır.',
    step3Question: 'Kontrolsüz ve işaretsiz bir kavşakta karşılaşan aynı sınıf iki araçtan hangisi önce geçer?',
    options: ['Soldan gelen araç', 'Sağdan gelen araç', 'Korna çalan araç', 'Hızı yüksek olan araç'],
    correctLetter: 'B',
    explanation: 'Türkiye trafik kurallarına göre kontrolsüz kavşaklarda sağdan gelen araca geçiş hakkı verilir (B).',
  },
  {
    id: 'lesson_python',
    track: 'kodlama',
    keywords: ['python', 'döngü', 'fonksiyon', 'algoritma', 'javascript', 'async', 'kodlama'],
    title: 'Kodlama: Döngüler & Fonksiyon Mantığı Özel Dersi',
    step1Concept: 'Bir işi tekrarlamak için **döngü** kurarız: Sayısı veya listesi belliyse `for`, bir koşul sağlandığı sürece devam edecekse `while` kullanırız. Tekrar kullanılabilir kod bloklarını da `def` / `function` ile sararız.',
    step2Example: 'Örnek (Python):\n`toplam = 0\nfor i in range(1, 5): toplam += i`\nBurada `range(1, 5)` değerleri `1, 2, 3, 4` olduğu için `toplam = 10` olur (`5` dahil değildir!).',
    step3Question: 'Python\'da `for x in range(3):` döngüsü toplam kaç kez çalışır?',
    options: ['2 kez', '3 kez (0, 1, 2)', '4 kez', 'Sonsuz kez'],
    correctLetter: 'B',
    explanation: '`range(3)` sıfırdan başlar ve 3 hariç (`0, 1, 2`) tam 3 değer üretir (B).',
  },
  {
    id: 'lesson_kpss_anayasa',
    track: 'kpss',
    keywords: ['anayasa', 'vatandaşlık', 'yasama', 'yürütme', 'tarih', 'inkılap', 'ıslahat'],
    title: 'KPSS: Yasama – Yürütme – Yargı Özel Dersi',
    step1Concept: '1982 Anayasası’na göre güçler ayrılığı geçerlidir:\n• **Yasama (TBMM - 600 vekil):** Kanun yapar, seçimler 5 yılda birdir.\n• **Yürütme (Cumhurbaşkanı):** Devredilmez yetkidir, 40 yaş + yükseköğrenim şartı vardır.\n• **Yargı:** Bağımsız ve tarafsız mahkemelerce kullanılır.',
    step2Example: 'ÖSYM Tuzağı: Cumhurbaşkanı TBMM’de kabul edilen bir kanunu **15 gün** içinde yayımlar veya bir daha görüşülmek üzere Meclis’e geri gönderir.',
    step3Question: '1982 Anayasası’na göre milletvekili seçilebilmek için asgari yaş şartı kaçtır?',
    options: ['18', '21', '25', '30'],
    correctLetter: 'A',
    explanation: '2017 Anayasa değişikliği ile milletvekili seçilme yaşı 25\'ten 18\'e düşürülmüştür (A).',
  },
];

export function matchGuidedLesson(userText: string, track: AiTrackId): GuidedLessonPlan | null {
  const lower = userText.toLowerCase();
  const wantsPrivateLesson =
    /\b(özel\s*ders|sıfırdan\s*anlat|konu\s*anlat|sözlü|çalıştır|konuşmalı|ders\s*başlat|öğret)\b/i.test(lower);

  const prioritized = [
    ...GUIDED_LESSONS.filter((l) => l.track === track),
    ...GUIDED_LESSONS.filter((l) => l.track !== track),
  ];

  const byKeyword = prioritized.find((lesson) =>
    lesson.keywords.some((kw) => new RegExp(`(^|[^a-zçğıöşü0-9])${kw}(?=$|[^a-zçğıöşü0-9])`, 'i').test(lower))
  );
  if (byKeyword && (wantsPrivateLesson || lower.length < 90)) {
    return byKeyword;
  }

  if (wantsPrivateLesson) {
    return GUIDED_LESSONS.find((l) => l.track === track) || GUIDED_LESSONS[0];
  }
  return null;
}

export function formatGuidedLessonReply(lesson: GuidedLessonPlan, includeQuestion = true): string {
  if (!includeQuestion) {
    return (
      `🎓 **${lesson.title}**\n\n` +
      `1️⃣ **Mantık & Kural:**\n${lesson.step1Concept}\n\n` +
      `2️⃣ **Örnek Çözüm:**\n${lesson.step2Example}\n\n` +
      `💬 *Hazırsan **"sözlü soru sor"** veya **"anladım, devam et"** yaz!*`
    );
  }
  return (
    `🎓 **${lesson.title}**\n\n` +
    `1️⃣ **Mantık:** ${lesson.step1Concept}\n\n` +
    `2️⃣ **Örnek:** ${lesson.step2Example}\n\n` +
    `3️⃣ **Şimdi Sen Dene:**\n**${lesson.step3Question}**\n\n` +
    `A) ${lesson.options[0]}\nB) ${lesson.options[1]}\nC) ${lesson.options[2]}\nD) ${lesson.options[3]}\n\n` +
    `✍️ *Cevabını **A, B, C veya D** olarak söyle ya da yaz, anında kontrol edeyim!*`
  );
}
