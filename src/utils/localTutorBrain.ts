// Deterministic Symbolic Math, Calculus, Word-Problem & Guided Private-Lesson Engine for Knowza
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
  const rounded = Math.abs(n) < 1e-9 ? 0 : n;
  if (Number.isInteger(rounded)) return String(rounded);
  return Number(rounded.toFixed(3)).toString();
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

/** Expand single-level `k(ax+b)` terms and collect `(coeffX, constant)` for one side of a linear equation. */
function parseLinearSide(side: string): { x: number; c: number } | null {
  let s = side.replace(/\s+/g, '');
  if (!s) return null;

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

function formatPolyTerm(coeff: number, power: number, isFirst: boolean): string {
  if (Math.abs(coeff) < 1e-9) return '';
  const sign = coeff < 0 ? (isFirst ? '-' : ' - ') : isFirst ? '' : ' + ';
  const absVal = Math.abs(coeff);
  const coeffStr = power > 0 && absVal === 1 ? '' : formatNum(absVal);
  const varStr = power === 0 ? '' : power === 1 ? 'x' : `x^${power}`;
  return `${sign}${coeffStr}${varStr}`;
}

function formatPoly(terms: Array<{ coeff: number; power: number }>): string {
  const nonZero = terms
    .filter((t) => Math.abs(t.coeff) > 1e-9)
    .sort((a, b) => b.power - a.power);
  if (nonZero.length === 0) return '0';
  return nonZero.map((t, i) => formatPolyTerm(t.coeff, t.power, i === 0)).join('');
}

function evalPoly(terms: Array<{ coeff: number; power: number }>, x: number): number {
  return terms.reduce((acc, t) => acc + t.coeff * Math.pow(x, t.power), 0);
}

/** Solve polynomial derivatives & extremum points, e.g. `f(x) = x^3 - 6x^2 + 9x`. */
function trySolveDerivative(raw: string): string | null {
  if (!/(türev|ekstremum|f'\s*\(|d\/dx)/i.test(raw)) return null;
  const polyMatch = raw
    .replace(/x²/gi, 'x^2')
    .replace(/x³/gi, 'x^3')
    .replace(/\s+/g, '')
    .match(/(?:f\(x\)=|y=)?([+-]?(?:\d*(?:\.\d+)?)x(?:\^\d+)?(?:[+-]\d*(?:\.\d+)?x?(?:\^\d+)?)+|[+-]?\d*x\^\d+)/i);
  if (!polyMatch) return null;

  const expr = polyMatch[1];
  const normalized = expr.startsWith('+') || expr.startsWith('-') ? expr : `+${expr}`;
  const rawTerms = normalized.match(/[+-][^+-]+/g);
  if (!rawTerms) return null;

  const parsedTerms: Array<{ coeff: number; power: number }> = [];
  for (const tok of rawTerms) {
    const m = tok.match(/^([+-]?\d*(?:\.\d+)?)(?:x(?:\^(\d+))?)?$/i);
    if (!m) return null;
    const hasX = /x/i.test(tok);
    const cRaw = m[1];
    const coeff =
      hasX && (cRaw === '' || cRaw === '+')
        ? 1
        : hasX && cRaw === '-'
          ? -1
          : Number(cRaw);
    const power = hasX ? (m[2] ? Number(m[2]) : 1) : 0;
    if (Number.isNaN(coeff) || Number.isNaN(power)) return null;
    parsedTerms.push({ coeff, power });
  }

  const derivTerms = parsedTerms
    .filter((t) => t.power > 0)
    .map((t) => ({ coeff: t.coeff * t.power, power: t.power - 1 }));
  const secondDerivTerms = derivTerms
    .filter((t) => t.power > 0)
    .map((t) => ({ coeff: t.coeff * t.power, power: t.power - 1 }));

  const derivStr = formatPoly(derivTerms);
  const fStr = formatPoly(parsedTerms);

  let extraAnalysis = '';
  const evalXMatch = raw.match(/(?:x\s*=\s*|f'\(\s*)(-?\d+(?:\.\d+)?)/i);
  if (evalXMatch) {
    const xVal = Number(evalXMatch[1]);
    extraAnalysis = `\n3. \`x = ${formatNum(xVal)}\` noktasındaki türev: \`f'(${formatNum(xVal)}) = ${formatNum(evalPoly(derivTerms, xVal))}\``;
  } else {
    // Check quadratic or linear derivative roots for extremum analysis
    const a2 = derivTerms.find((t) => t.power === 2)?.coeff || 0;
    const b1 = derivTerms.find((t) => t.power === 1)?.coeff || 0;
    const c0 = derivTerms.find((t) => t.power === 0)?.coeff || 0;

    if (Math.abs(a2) > 1e-9) {
      const delta = b1 * b1 - 4 * a2 * c0;
      if (delta > 1e-9) {
        const r1 = (-b1 - Math.sqrt(delta)) / (2 * a2);
        const r2 = (-b1 + Math.sqrt(delta)) / (2 * a2);
        const roots = [r1, r2].sort((u, v) => u - v);
        const lines = roots.map((r) => {
          const f2 = evalPoly(secondDerivTerms, r);
          const kind = f2 < 0 ? 'Yerel Maksimum' : f2 > 0 ? 'Yerel Minimum' : 'Dönüm/Sabit';
          return `   • \`x = ${formatNum(r)}\` → **${kind}** (\`f(${formatNum(r)}) = ${formatNum(evalPoly(parsedTerms, r))}\`)`;
        });
        extraAnalysis = `\n3. **Ekstremum Noktaları** (\`f'(x) = 0\`):\n${lines.join('\n')}`;
      } else if (Math.abs(delta) <= 1e-9) {
        const r = -b1 / (2 * a2);
        extraAnalysis = `\n3. \`f'(x) = 0\` denkleminin çift katlı kökü \`x = ${formatNum(r)}\` işareti değiştirmediğinden yerel ekstremum yoktur.`;
      } else {
        extraAnalysis = `\n3. \`f'(x) = 0\` denkleminin gerçel kökü olmadığından (\`Δ < 0\`) fonksiyon daima monoton (ekstremumsuz) olur.`;
      }
    } else if (Math.abs(b1) > 1e-9) {
      const r = -c0 / b1;
      const kind = b1 > 0 ? 'Yerel Minimum' : 'Yerel Maksimum';
      extraAnalysis = `\n3. **Ekstremum Noktası (\`f'(x) = 0\`):** \`x = ${formatNum(r)}\` noktasında **${kind}** vardır (\`f(${formatNum(r)}) = ${formatNum(evalPoly(parsedTerms, r))}\`).`;
    }
  }

  return (
    `📈 **Adım Adım Türev & Ekstremum Çözümü:**\n\n` +
    `Fonksiyon: \`f(x) = ${fStr}\`\n` +
    `1. Kuvvet kuralını (\`xⁿ → n·xⁿ⁻¹\`) her terime uygula.\n` +
    `2. **Türev:** \`f'(x) = ${derivStr}\`` +
    extraAnalysis
  );
}

/** Parse classic Turkish linear word problems: "Bir sayının A katının B fazlası/eksiği, C fazlasına/eksiğine eşitse..." */
function trySolveTurkishWordProblem(raw: string): string | null {
  const m = raw.match(
    /bir\s+say[ıi]n[ıi]n\s+(\d+)\s*kat[ıi]n[ıi]n\s+(\d+)\s*(eksiği|eksigi|fazlas[ıi])[^0-9]+ayn[ıi]\s+say[ıi]n[ıi]n\s+(\d+)\s*(eksiği|eksigi|fazlas[ıi])/i
  );
  if (m) {
    const a = Number(m[1]);
    const b = /eksi/i.test(m[2 + 1]) ? -Number(m[2]) : Number(m[2]);
    const d = /eksi/i.test(m[5]) ? -Number(m[4]) : Number(m[4]);
    const netX = a - 1;
    if (netX !== 0) {
      const ans = (d - b) / netX;
      return (
        `🧮 **Adım Adım Sözel Sayı Problemi Çözümü:**\n\n` +
        `Sayıya \`x\` diyelim:\n` +
        `1. Denklemi kur: \`${a}x ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`} = x ${d >= 0 ? `+ ${d}` : `- ${Math.abs(d)}`}\`\n` +
        `2. \`x\`'leri sola, sayıları sağa topla: \`${netX}x = ${formatNum(d - b)}\`\n` +
        `3. Bölme: \`x = ${formatNum(d - b)} / ${netX}\`\n\n` +
        `✅ **Sonuç:** Bu sayı **${formatNum(ans)}** olur.`
      );
    }
  }

  const mConst = raw.match(
    /bir\s+say[ıi]n[ıi]n\s+(\d+)\s*kat[ıi]n[ıi]n\s+(\d+)\s*(eksiği|eksigi|fazlas[ıi])\s+(-?\d+)/i
  );
  if (mConst) {
    const a = Number(mConst[1]);
    const b = /eksi/i.test(mConst[3]) ? -Number(mConst[2]) : Number(mConst[2]);
    const rhs = Number(mConst[4]);
    if (a !== 0) {
      const ans = (rhs - b) / a;
      return (
        `🧮 **Adım Adım Sözel Problem Çözümü:**\n\n` +
        `1. Sayıya \`x\` de: \`${a}x ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`} = ${rhs}\`\n` +
        `2. \`${a}x = ${formatNum(rhs - b)}\` → \`x = ${formatNum(ans)}\`\n\n` +
        `✅ **Sonuç:** **${formatNum(ans)}**`
      );
    }
  }
  return null;
}

/** Sequential percentage changes ("800 TL'ye önce %20 zam sonra %20 indirim...") & single percentages. */
function trySolvePercentages(raw: string): string | null {
  const normalized = raw.replace(/,/g, '.');
  const sequentialOps = [...normalized.matchAll(/%\s*(\d+(?:\.\d+)?)\s*(zam|artış|artir|fazla|kâr|kar|indirim|eksik|eksiğ|zarar|azalış|düş)/gi)];
  const baseLead = normalized.match(/(\d+(?:\.\d+)?)\s*(?:tl|lira|₺|ürün|fiyat|sayı|puan)?/i);

  if (sequentialOps.length >= 2 && baseLead) {
    let cur = Number(baseLead[1]);
    if (!Number.isNaN(cur) && cur > 0) {
      const steps: string[] = [];
      sequentialOps.forEach((op, i) => {
        const rate = Number(op[1]);
        const isInc = /(zam|artış|artir|fazla|kâr|kar)/i.test(op[2]);
        const delta = (cur * rate) / 100;
        const prev = cur;
        cur = isInc ? cur + delta : cur - delta;
        steps.push(
          `${i + 1}. **%${formatNum(rate)} ${isInc ? 'Zam' : 'İndirim'}:** \`${formatNum(prev)} ${isInc ? '+' : '-'} ${formatNum(delta)} = ${formatNum(cur)}\``
        );
      });
      return (
        `🧮 **Adım Adım Zincirleme Yüzde Çözümü:**\n\n` +
        `Başlangıç değeri: \`${baseLead[1]}\` *(Dikkat: Yüzdeler birbirini doğrudan götürmez, ikinci yüzde yeni tutar üzerinden hesaplanır!)*\n` +
        `${steps.join('\n')}\n\n` +
        `✅ **Son Fiyat / Sonuç:** **${formatNum(cur)}**`
      );
    }
  }

  // Strictly match `Base %Rate` (e.g. `200 %20 fazlası`, `500'ün %15'i`) without ever splitting `%20` into `2` and `0`
  const singleBasePct = normalized.match(
    /(^|\s)(\d+(?:\.\d+)?)\s*(?:'?[uü]n|'?(?:i|ı|nın|nin|nun|nün|sayısının|tl|₺)?)\s*%\s*(\d+(?:\.\d+)?)/i
  );
  if (singleBasePct) {
    const base = Number(singleBasePct[2]);
    const rate = Number(singleBasePct[3]);
    if (!Number.isNaN(base) && !Number.isNaN(rate)) {
      const delta = (base * rate) / 100;
      if (/(fazla|zam|artış|kâr|kar|ekle)/i.test(normalized)) {
        return `🧮 **Adım Adım Yüzde Artışı:** \`(${formatNum(base)} × ${formatNum(rate)}) / 100 = ${formatNum(delta)}\` → \`${formatNum(base)} + ${formatNum(delta)} =\` ✅ **${formatNum(base + delta)}**`;
      }
      if (/(eksiğ|eksik|indirim|azalış|zarar|düş)/i.test(normalized)) {
        return `🧮 **Adım Adım Yüzde İndirimi:** \`(${formatNum(base)} × ${formatNum(rate)}) / 100 = ${formatNum(delta)}\` → \`${formatNum(base)} - ${formatNum(delta)} =\` ✅ **${formatNum(base - delta)}**`;
      }
      return `🧮 **Yüzde Hesabı:** \`(${formatNum(base)} × ${formatNum(rate)}) / 100 =\` ✅ **${formatNum(delta)}**`;
    }
  }

  return null;
}

/** Deterministic Python list comprehension tracer: e.g. `[x*2 for x in range(1, 5) if x % 2 == 0]` */
export function tryTracePythonListComp(raw: string): string | null {
  const m = raw.match(/\[([^[\]]+)\s+for\s+([a-zA-Z_]\w*)\s+in\s+range\(\s*(-?\d+)\s*(?:,\s*(-?\d+))?(?:\s*,\s*(-?\d+))?\s*\)(?:\s+if\s+([^[\]]+))?\]/);
  if (!m) return null;

  const exprRaw = m[1].trim();
  const varName = m[2].trim();
  const start = m[4] !== undefined ? Number(m[3]) : 0;
  const stop = m[4] !== undefined ? Number(m[4]) : Number(m[3]);
  const step = m[5] !== undefined ? Number(m[5]) : 1;
  const condRaw = m[6]?.trim() || '';

  if (step === 0 || Math.abs(stop - start) > 60) return null;
  const safeToken = new RegExp(`^[0-9+\\-*/%<>=!&|()\\s${varName}]+$`);
  if (!safeToken.test(exprRaw.replace(/\*\*/g, '*')) || (condRaw && !safeToken.test(condRaw))) {
    return null;
  }

  const values: number[] = [];
  const traceLines: string[] = [];
  for (let val = start; step > 0 ? val < stop : val > stop; val += step) {
    let passes = true;
    if (condRaw) {
      try {
        const condFn = new Function(varName, `"use strict"; return Boolean(${condRaw});`);
        passes = Boolean(condFn(val));
      } catch {
        return null;
      }
    }
    if (!passes) {
      traceLines.push(`• \`${varName} = ${val}\` → koşul sağlanmadı (atlandı)`);
      continue;
    }
    try {
      const exprFn = new Function(varName, `"use strict"; return (${exprRaw});`);
      const out = exprFn(val);
      values.push(out);
      traceLines.push(`• \`${varName} = ${val}\` → \`${exprRaw} = ${out}\``);
    } catch {
      return null;
    }
  }

  return (
    `💻 **Python List Comprehension Adım Adım Analizi:**\n\n` +
    `\`range(${m[3]}${m[4] !== undefined ? `, ${m[4]}` : ''}${m[5] !== undefined ? `, ${m[5]}` : ''})\` aralığı:\n` +
    `${traceLines.join('\n')}\n\n` +
    `✅ **Ekran Çıktısı:** \`[${values.join(', ')}]\``
  );
}

/** Step-by-step symbolic solver for Turkish math prompts (equations, quadratics, derivatives, percentages, word problems, EBOB/EKOK, roots, arithmetic). */
export function solveMathStepByStep(raw: string): string | null {
  const normalizedRaw = raw.replace(/,/g, '.').trim();

  // 0. Symbolic Derivative / Extremum (before equation extraction!)
  const derivSolved = trySolveDerivative(raw);
  if (derivSolved) return derivSolved;

  // 1. Word problem ("bir sayının 3 katının 5 eksiği...")
  const wordSolved = trySolveTurkishWordProblem(raw);
  if (wordSolved) return wordSolved;

  // 2. EBOB / EKOK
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
        `1. **EBOB (En Büyük Ortak Bölen):** Tüm sayıları aynı anda bölebilen en büyük sayı → **${g}**\n` +
        `2. **EKOK (En Küçük Ortak Kat):** Sayıların ortak katlarının en küçüğü${nums.length === 2 ? ` (\`${a} × ${b} / ${g}\`)` : ''} → **${l}**\n\n` +
        `✅ **Sonuç:** \`EBOB = ${g}\` • \`EKOK = ${l}\``
      );
    }
  }

  // 3. Percentages (chained or single)
  const pctSolved = trySolvePercentages(raw);
  if (pctSolved) return pctSolved;

  // Extract pure math equation token cleanly so surrounding Turkish words like "çöz", "denkleminin kökleri" never interfere!
  const eqMatch = raw
    .replace(/x²/gi, 'x^2')
    .replace(/,/g, '.')
    .match(/([0-9xX()+\-*/^.\s]+=+[0-9xX()+\-*/^.\s]+)/);

  if (eqMatch) {
    const eqCandidate = eqMatch[1].replace(/\s+/g, '');

    // 4a. Quadratic equation ax^2 + bx + c = rhs
    const quadMatch = eqCandidate.match(
      /^(-?\d*(?:\.\d+)?)x\^2([+-]\d*(?:\.\d+)?x)?([+-]\d+(?:\.\d+)?)?=(-?\d+(?:\.\d+)?)$/i
    );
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
            `2. \`Δ < 0\` olduğu için denklemin **gerçel (reel) kökü yoktur** (Reel Çözüm Kümesi = \`∅\`; karmaşık kökleri \`x = (${-b} ± i√${formatNum(-delta)}) / ${2 * a}\`).`
          );
        }
        const sqrtD = Math.sqrt(delta);
        const x1 = (-b - sqrtD) / (2 * a);
        const x2 = (-b + sqrtD) / (2 * a);
        return (
          `📐 **Adım Adım İkinci Dereceden Denklem Çözümü:**\n\n` +
          `Standart biçim: \`${a}x² ${b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`}x ${c >= 0 ? `+ ${c}` : `- ${Math.abs(c)}`} = 0\`\n` +
          `1. Diskriminant: \`Δ = b² - 4ac = (${b})² - 4·(${a})·(${c}) = ${formatNum(delta)}\`\n` +
          `2. Kök formülü: \`x = (-b ± √Δ) / (2a)\`\n` +
          (delta === 0
            ? `\n✅ **Çakışık Tek Kök:** \`x₁ = x₂ = ${formatNum(x1)}\``
            : `\n✅ **Kökler:** \`x₁ = ${formatNum(x1)}\` ve \`x₂ = ${formatNum(x2)}\``)
        );
      }
    }

    // 4b. General Linear Equation with parentheses & x on either/both sides
    if (/x/i.test(eqCandidate) && !/\^/.test(eqCandidate)) {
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
            `1. Parantezleri açıp \`x\` terimlerini sol tarafta, sabit sayıları sağ tarafta topla:\n` +
            `   \`${formatNum(netX)}x = ${formatNum(netC)}\`\n` +
            `2. Her iki tarafı \`${formatNum(netX)}\` ile böl:\n` +
            `   \`x = ${formatNum(netC)} / ${formatNum(netX)}\`\n\n` +
            `✅ **Sonuç:** \`x = ${formatNum(xVal)}\``
          );
        }
      }
    }
  }

  // 5. Square Root
  const sqrtMatch = normalizedRaw.match(/(?:√|kök(?:ü)?\s*)(\d+)/i);
  if (sqrtMatch && !/[x=]/i.test(normalizedRaw)) {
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

  // 6. Safe Pure Arithmetic Expression (NEVER run if string contains algebra `x`, `f(x)`, `=` or Python brackets!)
  if (!/[x=\[\]]/i.test(normalizedRaw)) {
    const mathCleaned = normalizedRaw.replace(/×/g, '*').replace(/÷/g, '/');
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
    keywords: ['present perfect', 'simple past', 'past perfect', 'tense', 'grammar', 'speaking', 'diyalog'],
    title: 'İngilizce: Present Perfect vs Past Perfect & Speaking',
    step1Concept: '**Present Perfect (`have/has + V3`)**: Geçmişte başlayıp etkisi şimdiye ulaşan durumlar (`for, since, yet, already`).\n**Past Perfect (`had + V3`)**: Geçmişteki başka bir olaydan **daha önce** tamamlanmış eylem (`By the time she arrived, we had finished`).',
    step2Example: 'Örnek:\n• `I have lived in Ankara since 2021.` (Hâlâ yaşıyorum → Present Perfect)\n• `By the time she arrived, we had already eaten.` (O gelmeden önce yemiştik → Past Perfect)',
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

  // Explicit lesson launch only — do not hijack direct comparison/factual/code questions unless requested
  if (!wantsPrivateLesson) return null;

  const prioritized = [
    ...GUIDED_LESSONS.filter((l) => l.track === track),
    ...GUIDED_LESSONS.filter((l) => l.track !== track),
  ];

  const byKeyword = prioritized.find((lesson) =>
    lesson.keywords.some((kw) => new RegExp(`(^|[^a-zçğıöşü0-9])${kw}(?=$|[^a-zçğıöşü0-9])`, 'i').test(lower))
  );
  if (byKeyword) return byKeyword;

  return GUIDED_LESSONS.find((l) => l.track === track) || GUIDED_LESSONS[0];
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
    `2️⃣ **Örnek:** ${lesson.step2Example.replace(/^Örnek\s*(?:\([^)]+\))?:\s*/i, '')}\n\n` +
    `3️⃣ **Şimdi Sen Dene:**\n**${lesson.step3Question}**\n\n` +
    `A) ${lesson.options[0]}\nB) ${lesson.options[1]}\nC) ${lesson.options[2]}\nD) ${lesson.options[3]}\n\n` +
    `✍️ *Cevabını **A, B, C veya D** olarak söyle ya da yaz, anında kontrol edeyim!*`
  );
}
