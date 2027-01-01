/* File: tools/pool-sampler.cjs
 * Module phu tro sinh tham so tat dinh, thu hep bien param_override,
 * chuan hoa TTS va sinh phuong an D4 (2-3 lua chon, Zero-Leak) cho spec-to-authoring.cjs.
 * Zero external dependencies (Node.js >= 18).
 */
'use strict';

const vm = require('node:vm');

// ============================================================================
// 1. Deterministic PRNG (FNV-1a + Mulberry32) & Fisher-Yates
// ============================================================================
function hashStringToUint32(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function createRng(seedStr) {
  let a = hashStringToUint32(seedStr) || 0x9e3779b9;
  return function nextFloat() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng, min, max, step) {
  const s = step && step > 0 ? step : 1;
  const count = Math.floor((max - min) / s) + 1;
  if (count <= 1) return min;
  return min + Math.floor(rng() * count) * s;
}

function randChoice(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function fisherYatesCopy(arr, seedStr) {
  const copy = Array.isArray(arr) ? arr.slice() : [];
  const rng = createRng(seedStr || 'default_shuffle');
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

// ============================================================================
// 2. Sandboxed JS Evaluator & Template Interpolation
// ============================================================================
const BASE_VM_GLOBALS = Object.freeze({
  Math, Number, String, Boolean, Array, Object, JSON,
  parseInt, parseFloat, isNaN, isFinite
});
const SHARED_VM_CTX = vm.createContext(Object.assign(Object.create(null), BASE_VM_GLOBALS));
const SCRIPT_CACHE = new Map();

function evalSandboxedJs(expr, contextObj) {
  const key = String(expr).trim();
  let script = SCRIPT_CACHE.get(key);
  if (!script) {
    script = new vm.Script(`(${key})`);
    SCRIPT_CACHE.set(key, script);
  }
  const keys = contextObj ? Object.keys(contextObj) : [];
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    if (!Object.prototype.hasOwnProperty.call(BASE_VM_GLOBALS, k)) {
      SHARED_VM_CTX[k] = contextObj[k];
    }
  }
  try {
    return script.runInContext(SHARED_VM_CTX, { timeout: 100 });
  } finally {
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      if (!Object.prototype.hasOwnProperty.call(BASE_VM_GLOBALS, k)) {
        delete SHARED_VM_CTX[k];
      }
    }
  }
}

function formatFormulaValue(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (Number.isFinite(val) && Math.abs(val - Math.round(val)) < 1e-9) {
      return String(Math.round(val));
    }
    return String(val);
  }
  if (Array.isArray(val)) return val.join(',');
  return String(val).trim();
}

function interpolateTemplate(tpl, params, solution) {
  return String(tpl || '').replace(/\{([A-Za-z0-9_.]+)\}/g, (full, key) => {
    if (key.startsWith('solution.')) {
      const sk = key.slice('solution.'.length);
      return solution && Object.prototype.hasOwnProperty.call(solution, sk)
        ? String(solution[sk])
        : full;
    }
    if (params && Object.prototype.hasOwnProperty.call(params, key)) {
      return String(params[key]);
    }
    return full;
  });
}

// ============================================================================
// 3. Parameter Narrowing (Cam noi rong ngoai spec goc) & Sampling
// ============================================================================
function mergeParamSpecs(baseParams, paramOverride) {
  const merged = JSON.parse(JSON.stringify(baseParams || {}));
  if (!paramOverride || typeof paramOverride !== 'object') return merged;

  for (const [k, ov] of Object.entries(paramOverride)) {
    if (!Object.prototype.hasOwnProperty.call(merged, k)) continue;
    const orig = merged[k];

    if (orig && typeof orig === 'object' && !Array.isArray(orig) && 'min' in orig && 'max' in orig) {
      if (ov && typeof ov === 'object' && !Array.isArray(ov)) {
        if (typeof ov.min === 'number' && ov.min < orig.min) {
          throw new Error(`param_override.${k}.min (${ov.min}) mo rong duoi bien goc (${orig.min})`);
        }
        if (typeof ov.max === 'number' && ov.max > orig.max) {
          throw new Error(`param_override.${k}.max (${ov.max}) vuot qua bien goc (${orig.max})`);
        }
        const nextMin = typeof ov.min === 'number' ? ov.min : orig.min;
        const nextMax = typeof ov.max === 'number' ? ov.max : orig.max;
        if (nextMin > nextMax) {
          throw new Error(`param_override thu hep '${k}' thanh khoang rong [${nextMin}, ${nextMax}]`);
        }
        merged[k] = Object.assign({}, orig, {
          min: nextMin,
          max: nextMax,
          step: typeof ov.step === 'number' && ov.step > 0 ? ov.step : orig.step
        });
      } else if (Array.isArray(ov)) {
        const outside = ov.filter((x) => typeof x !== 'number' || x < orig.min || x > orig.max);
        if (outside.length) {
          throw new Error(`param_override.${k} chua gia tri ngoai bien goc [${orig.min}, ${orig.max}]`);
        }
        if (!ov.length) throw new Error(`param_override.${k} rong`);
        merged[k] = ov.slice();
      } else if (typeof ov === 'number') {
        if (ov < orig.min || ov > orig.max) {
          throw new Error(`param_override.${k}=${ov} nam ngoai bien goc [${orig.min}, ${orig.max}]`);
        }
        merged[k] = [ov];
      }
    } else if (Array.isArray(orig)) {
      const ovList = Array.isArray(ov) ? ov : [ov];
      const origSet = new Set(orig.map((x) => JSON.stringify(x)));
      const outside = ovList.filter((x) => !origSet.has(JSON.stringify(x)));
      if (outside.length) {
        throw new Error(`param_override.${k} chua phan tu ngoai tap goc: ${JSON.stringify(outside)}`);
      }
      if (!ovList.length) throw new Error(`param_override.${k} rong`);
      merged[k] = ovList.slice();
    }
  }
  return merged;
}

function sampleOneParamSet(paramSpecs, rng) {
  const params = {};
  const derivedEntries = [];

  for (const [k, def] of Object.entries(paramSpecs || {})) {
    if (def && typeof def === 'object' && !Array.isArray(def) && typeof def.derived === 'string') {
      derivedEntries.push([k, def.derived]);
      continue;
    }
    if (Array.isArray(def)) {
      params[k] = randChoice(rng, def);
    } else if (def && typeof def === 'object' && 'min' in def && 'max' in def) {
      params[k] = randInt(rng, def.min, def.max, def.step || 1);
    } else {
      params[k] = def;
    }
  }

  for (const [k, expr] of derivedEntries) {
    params[k] = evalSandboxedJs(expr, Object.assign({ params }, params));
  }
  return params;
}

function sampleDistinctPool({
  variant,
  subMode,
  semester,
  paramOverride,
  poolSize = 1,
  seed = 'KIDLEARN_2026_V1',
  maxAttempts
}) {
  const rng = createRng(seed);
  const gr = (variant && variant.generator_rules) || {};
  const mergedSpecs = mergeParamSpecs(
    Object.assign({}, gr.params || {}, (subMode && subMode.params) || {}),
    paramOverride
  );

  const allConstraints = (gr.constraints || []).filter((c) => typeof c === 'string' && c.trim());
  const preConstraints = allConstraints.filter((c) => !/\bsolution\./.test(c));
  const postConstraints = allConstraints.filter((c) => /\bsolution\./.test(c));

  const results = [];
  const seenKeys = new Set();
  const limit = maxAttempts || Math.min(1200, Math.max(300, poolSize * 100));
  let consecutiveMisses = 0;

  for (let attempt = 0; attempt < limit && results.length < poolSize && consecutiveMisses < 200; attempt += 1) {
    consecutiveMisses += 1;
    let params;
    try {
      params = sampleOneParamSet(mergedSpecs, rng);
    } catch (_err) {
      continue;
    }

    let ok = true;
    for (const c of preConstraints) {
      try {
        if (!evalSandboxedJs(c, { mode: subMode.mode_id, semester, params })) {
          ok = false;
          break;
        }
      } catch (_err) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    const paramKey = JSON.stringify(params);
    if (seenKeys.has(paramKey)) continue;

    let answerVal;
    try {
      answerVal = evalSandboxedJs(subMode.answer_formula, {
        mode: subMode.mode_id,
        semester,
        params
      });
    } catch (_err) {
      continue;
    }

    const answerText = formatFormulaValue(answerVal);
    if (postConstraints.length) {
      const solCtx = { answer: answerVal, text: answerText };
      let postOk = true;
      for (const c of postConstraints) {
        try {
          if (!evalSandboxedJs(c, { mode: subMode.mode_id, semester, params, solution: solCtx })) {
            postOk = false;
            break;
          }
        } catch (_err) {
          postOk = false;
          break;
        }
      }
      if (!postOk) continue;
    }

    seenKeys.add(paramKey);
    consecutiveMisses = 0;
    results.push({ params, answerRaw: answerVal, answerText });
  }

  return results;
}

// ============================================================================
// 4. TTS Sanitizer (Uu tien gio :00/:15/:30 -> tts_rules -> don vi co ranh gioi tu)
// ============================================================================
function sanitizeTts(rawText, ttsRules = []) {
  let s = String(rawText || '').replace(/\n+/g, ' ');
  s = s.replace(/\*\*([^*]+)\*\*/g, '$1')
       .replace(/==([^=]+)==/g, '$1')
       .replace(/\[\[([^\]]+)\]\]/g, '$1');

  // Priority 1: moc gio :00, :15, :30 TRUOC dau chia " : "
  s = s.replace(/(\d{1,2}):00\b/g, '$1 giờ đúng');
  s = s.replace(/(\d{1,2}):15\b/g, '$1 giờ mười lăm phút');
  s = s.replace(/(\d{1,2}):30\b/g, '$1 giờ rưỡi');

  // Priority 2: spec tts_rules (tu ky hieu dai nhat truoc, bo qua dau ':' tran)
  const rules = Array.isArray(ttsRules)
    ? [...ttsRules].sort((a, b) => String(b.symbol || '').length - String(a.symbol || '').length)
    : [];
  const singleLetterUnits = new Set(['m', 'l']);
  for (const r of rules) {
    if (!r || !r.symbol || !r.read_as || r.symbol === ':') continue;
    const sym = String(r.symbol);
    const readAs = String(r.read_as);
    if (singleLetterUnits.has(sym) || /^[A-Za-z]+$/.test(sym)) {
      const esc = sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?<=\\d\\s)${esc}(?![\\p{L}\\d])`, 'gu');
      s = s.replace(re, readAs);
    } else {
      s = s.split(sym).join(readAs);
    }
  }

  // Priority 3: chuan hoa don vi do sau chu so (khong lam hong "la", "lit")
  s = s.replace(/(\d+)\s*kg(?![\p{L}\d])/gu, '$1 ki-lô-gam');
  s = s.replace(/(\d+)\s*cm(?![\p{L}\d])/gu, '$1 xăng-ti-mét');
  s = s.replace(/(\d+)\s*dm(?![\p{L}\d])/gu, '$1 đề-xi-mét');
  s = s.replace(/(\d+)\s*km(?![\p{L}\d])/gu, '$1 ki-lô-mét');
  s = s.replace(/(\d+)\s*m(?![\p{L}\d])/gu, '$1 mét');
  s = s.replace(/(\d+)\s*l(?![\p{L}\d])/gu, '$1 lít');

  s = s.replace(/\s*,\s*/g, ', ').replace(/\s{2,}/g, ' ').trim();
  if (s.endsWith(':')) s = `${s.slice(0, -1)}.`;
  return s;
}

// ============================================================================
// 5. Dynamic D4 Option Builder (Khoa 2-3 lua chon cho lesson-compiler.cjs + Zero-Leak)
// ============================================================================
function buildDynamicD4Options({
  variant,
  subMode,
  params,
  answerText,
  seed = 'd4_opts',
  maxOptions = 3
}) {
  const cap = Math.max(2, Math.min(3, Number(maxOptions) || 3));
  const isNumericAns = /^-?\d+(\.\d+)?$/.test(String(answerText || '').trim());
  if (!isNumericAns) return null;

  const correctNum = Number(answerText);
  const unit = (params && params.unit) || (variant.grading_spec && variant.grading_spec.unit) || '';
  const unitSuffix = unit ? ` ${unit}` : '';
  const seenVals = new Set([correctNum]);
  const distractors = [];

  for (const eh of (variant.error_hooks || [])) {
    if (eh.mode_id && subMode && eh.mode_id !== subMode.mode_id) continue;
    if (!eh.distractor_formula) continue;
    try {
      const dv = Number(evalSandboxedJs(eh.distractor_formula, {
        mode: subMode ? subMode.mode_id : '',
        params: params || {}
      }));
      if (Number.isFinite(dv) && dv >= 0 && !seenVals.has(dv)) {
        seenVals.add(dv);
        distractors.push(dv);
      }
    } catch (_err) {
      // bo qua cong thuc nhieu khong hop le tai bien
    }
    if (distractors.length >= cap - 1) break;
  }

  for (const delta of [1, -1, 2, -2, 10, -10, 3, -3]) {
    if (distractors.length >= cap - 1) break;
    const cand = correctNum + delta;
    if (cand >= 0 && !seenVals.has(cand)) {
      seenVals.add(cand);
      distractors.push(cand);
    }
  }

  const allVals = fisherYatesCopy([correctNum, ...distractors.slice(0, cap - 1)], seed);
  const ids = ['A', 'B', 'C'];
  const optionVals = {};
  let answerId = '';
  const options = allVals.map((v, idx) => {
    const id = ids[idx];
    optionVals[id] = v;
    if (v === correctNum) answerId = id;
    return { id, text: `${v}${unitSuffix}` }; // Zero-Leak: khong bao gio gan 'val'
  });

  return { options, answer: answerId, optionVals };
}

// ============================================================================
// 6. Intra-Semester Lock Guard
// ============================================================================
function checkIntraSemesterLock({ lock, variantId, modeId, params, unit }) {
  const issues = [];
  if (!lock || typeof lock !== 'object') return issues;

  const scoped = variantId && modeId ? `${variantId}.${modeId}` : '';
  const forbiddenSet = new Set(lock.forbidden_sub_modes || []);
  if (scoped && forbiddenSet.has(scoped)) {
    issues.push(`Bi cam boi intra_semester_lock.forbidden_sub_modes: ${scoped}`);
  }

  if (typeof lock.max_number === 'number' && params && typeof params === 'object') {
    for (const [k, v] of Object.entries(params)) {
      if (typeof v === 'number' && v > lock.max_number) {
        issues.push(`Tham so ${k}=${v} vuot tran max_number=${lock.max_number}`);
      }
    }
  }

  if (unit && Array.isArray(lock.allowed_units) && lock.allowed_units.length) {
    const uNorm = String(unit).trim().toLowerCase();
    const allowedNorm = new Set(lock.allowed_units.map((u) => String(u).trim().toLowerCase()));
    const knownMeasUnits = new Set(['cm', 'dm', 'm', 'km', 'kg', 'l', 'giờ', 'phút', 'ngày', 'tuần', 'tháng', 'năm', 'đồng']);
    if (knownMeasUnits.has(uNorm) && !allowedNorm.has(uNorm)) {
      issues.push(`Don vi '${unit}' chua duoc mo o moc tien do nay (allowed: ${lock.allowed_units.join(', ')})`);
    }
  }

  return issues;
}

// ============================================================================
// 7. Self-Test
// ============================================================================
function runSelfTest() {
  // 1) PRNG deterministic
  const r1 = createRng('SEED_A');
  const r2 = createRng('SEED_A');
  for (let i = 0; i < 5; i++) {
    if (r1() !== r2()) throw new Error('PRNG khong tat dinh');
  }

  // 2) mergeParamSpecs: thu hep OK, noi rong PHAI throw
  const narrowed = mergeParamSpecs({ a: { min: 10, max: 50 }, u: ['cm', 'kg'] }, { a: { min: 20, max: 40 }, u: ['kg'] });
  if (narrowed.a.min !== 20 || narrowed.a.max !== 40 || narrowed.u.length !== 1) {
    throw new Error('mergeParamSpecs thu hep sai');
  }
  let threw = false;
  try {
    mergeParamSpecs({ a: { min: 10, max: 50 } }, { a: { max: 99 } });
  } catch (_e) {
    threw = true;
  }
  if (!threw) throw new Error('mergeParamSpecs khong chan noi rong bien!');

  // 3) sampleDistinctPool + post-constraint solution.answer
  const mockVariant = {
    variant_id: 'TEST_01',
    generator_rules: {
      constraints: ['params.a + params.b <= 100', 'solution.answer >= 30']
    },
    grading_spec: { unit: 'quả' },
    error_hooks: [{ mode_id: 'M1', distractor_formula: 'params.a + params.b - 10' }]
  };
  const mockSm = {
    mode_id: 'M1',
    params: { a: { min: 15, max: 45 }, b: { min: 15, max: 45 } },
    answer_formula: 'params.a + params.b'
  };
  const pool = sampleDistinctPool({ variant: mockVariant, subMode: mockSm, semester: 'HK1', poolSize: 5, seed: 'TEST_POOL' });
  if (pool.length !== 5) throw new Error(`Expected 5 samples, got ${pool.length}`);
  if (pool.some((x) => Number(x.answerText) < 30 || Number(x.answerText) > 100)) {
    throw new Error('sampleDistinctPool vi pham constraint');
  }

  // 4) sanitizeTts: clock truoc chia, khong hong "la" / "lit"
  const tts = sanitizeTts('Lúc 7:30 là 10 : 2 = 5 l và 3 kg, dài 4 m.', [{ symbol: ' : ', read_as: ' chia ' }]);
  if (!tts.includes('7 giờ rưỡi') || !tts.includes('10 chia 2') || !tts.includes('5 lít') || !tts.includes('là')) {
    throw new Error(`sanitizeTts sai: ${tts}`);
  }

  // 5) buildDynamicD4Options: dung 3 lua chon, Zero-Leak
  const d4 = buildDynamicD4Options({
    variant: mockVariant,
    subMode: mockSm,
    params: pool[0].params,
    answerText: pool[0].answerText,
    seed: 'D4_TEST'
  });
  if (!d4 || d4.options.length !== 3 || !['A', 'B', 'C'].includes(d4.answer)) {
    throw new Error(`buildDynamicD4Options sai: ${JSON.stringify(d4)}`);
  }
  if (d4.options.some((o) => Object.prototype.hasOwnProperty.call(o, 'val'))) {
    throw new Error('Zero-Leak fail trong buildDynamicD4Options');
  }

  // 6) checkIntraSemesterLock
  const lockIssues = checkIntraSemesterLock({
    lock: { max_number: 100, allowed_units: ['cm', 'kg'], forbidden_sub_modes: ['D03_09.SUB_2D_1D_BORROW_STD'] },
    variantId: 'D03_09',
    modeId: 'SUB_2D_1D_BORROW_STD',
    params: { a: 120 },
    unit: 'km'
  });
  if (lockIssues.length !== 3) {
    throw new Error(`checkIntraSemesterLock expected 3 issues, got ${lockIssues.length}`);
  }

  console.log('[SELF-TEST PASS] tools/pool-sampler.cjs: PRNG, param narrowing, distinct sampling (5/5), TTS clock/units, D4 3-option Zero-Leak, intra_semester_lock OK.');
}

if (require.main === module && process.argv.includes('--self-test')) {
  runSelfTest();
}

module.exports = {
  hashStringToUint32,
  createRng,
  randInt,
  randChoice,
  fisherYatesCopy,
  evalSandboxedJs,
  formatFormulaValue,
  interpolateTemplate,
  mergeParamSpecs,
  sampleOneParamSet,
  sampleDistinctPool,
  sanitizeTts,
  buildDynamicD4Options,
  checkIntraSemesterLock
};
