/* File: tools/manifest-to-authoring.cjs (v2.4)
 * Doc truc tiep schemas/specs/lessons_b01_b75_manifest.json -> sinh file .authoring.json
 * chuan dinh muc 24 cau (LV1=9, LV2=8, LV3=7), dat tron Gate 1 + Gate 4 + Hard Gate V2.5:
 *   - Cache loadAllSpecs / manifest / 288 WebP assets (toc do build nhanh)
 *   - Khoa tran ty trong moi dang bien dich <= 8/24 (33.3% <= 35%)
 *   - Khoa kiem chung toan hoc chinh xac n1 op n2 === answer
 *   - Khop ngu nghia anh kho 288 WebP; fallback SVG so do thanh sach (0 circle, Zero-Leak)
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadAllSpecs, buildAuthoringQuestion } = require('./spec-to-authoring.cjs');
const { compileLesson, ARCHETYPE_MAP } = require('./lesson-compiler.cjs');
const { findForbiddenUiCopy, normPromptText } = require('./xuat-ban-bai-hoc.cjs');
const {
  sampleDistinctPool,
  sanitizeTts,
  buildDynamicD4Options,
  checkIntraSemesterLock
} = require('./pool-sampler.cjs');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_MANIFEST = path.join(ROOT_DIR, 'schemas', 'specs', 'lessons_b01_b75_manifest.json');
const THEMES = ['pink', 'blue', 'yellow', 'green', 'purple', 'orange'];
const DEFAULT_LEVEL_TARGETS = Object.freeze({ LV1: 9, LV2: 8, LV3: 7 });
const MAX_PER_COMPILED_TYPE = 8; // 8/24 = 33.3% <= tran 35% Hard Gate V2.5
const SOFT_PER_LEVEL_TYPE = 4;
const MAX_WORD_IN_LV3 = 2; // Bao dam LV3 co >= 5/7 (71.4% >= 65%) cau tinh toan / tuong tac

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'answer', 'answers', 'answerKey', 'correct', 'isCorrect', 'correctAnswer',
  'correctChoice', 'correctOptionId', 'correctIds', 'correctCount', 'correctDifference',
  'correctLength', 'correctTime', 'correctOrder', 'correctGroup', 'expectedAnswer',
  'expectedResult', 'expectedValue', 'expectedLength', 'expectedTime', 'gradingKey',
  'solution', 'solutionPrompt', 'leftValue', 'rightValue', 'isQuad', 'targetRot',
  'targetX', 'targetY', 'targetHour', 'targetMinute', 'targetLength', 'val'
]);

const MULTI_OP_EXPR_RE = /\d+\s*[+\-×*:/÷]\s*\d+\s*[+\-×*:/÷]\s*\d+/;
const ARITH_ARCHETYPES = new Set(['mental_blank', 'vertical_calc', 'vertical_puzzle', 'word_problem']);

let _cachedCores = null;
let _cachedSpecs = null;
const _cachedManifests = new Map();
let _cachedWebpAssets = null;
const _poolCache = new Map();

function loadHtmlCore(htmlFilename, globalName) {
  const full = path.join(ROOT_DIR, htmlFilename);
  const src = fs.readFileSync(full, 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/^\s*<script[^>]*>/i, '')
    .replace(/<\/script>\s*$/i, '');
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(src, sandbox, { filename: htmlFilename });
  return sandbox[globalName];
}

function getAllSpecsCached() {
  if (!_cachedSpecs) _cachedSpecs = loadAllSpecs();
  return _cachedSpecs;
}

function getManifestCached(manifestPath) {
  const abs = path.resolve(manifestPath);
  if (!_cachedManifests.has(abs)) {
    _cachedManifests.set(abs, JSON.parse(fs.readFileSync(abs, 'utf8')));
  }
  return _cachedManifests.get(abs);
}

function getWebpAssetsCached() {
  if (_cachedWebpAssets) return _cachedWebpAssets;
  const full = path.join(ROOT_DIR, '59_Visual_Public_Assets.html');
  const list = [];
  if (fs.existsSync(full)) {
    const src = fs.readFileSync(full, 'utf8').replace(/\r\n/g, '\n');
    const ids = [...new Set(src.match(/KL_[A-Z0-9]+_\d{3}/g) || [])];
    let api = null;
    try {
      api = loadHtmlCore('59_Visual_Public_Assets.html', 'BE_HOC_ASSETS_288');
    } catch (_e) {
      api = null;
    }
    for (const id of ids) {
      let label = '';
      if (api && typeof api.resolve === 'function') {
        try {
          const r = api.resolve(id);
          if (r && r.ok) label = String((r.asset && r.asset.label) || r.label || r.name || r.vi || r.alt || '').trim();
        } catch (_e) {}
      }
      if (!label) continue;
      const cleanLabel = label.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[^\p{L}\d\s-]+/gu, ' ').replace(/\s+/g, ' ').trim();
      const words = cleanLabel.split(' ').filter((w) => w.length >= 2);
      if (words.length > 0) {
        list.push({ id, label, cleanLabel, words });
      }
    }
    // Uu tien nhan cu the/dai hon truoc
    list.sort((a, b) => b.cleanLabel.length - a.cleanLabel.length);
  }
  _cachedWebpAssets = list;
  return _cachedWebpAssets;
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholeWord(textLower, word) {
  const re = new RegExp(`(?<![\\p{L}\\d])${escapeRegExp(word)}(?![\\p{L}\\d])`, 'u');
  return re.test(textLower);
}

function pickMatchedWebpAsset(promptText) {
  const textLower = String(promptText || '').toLowerCase();
  if (!textLower) return null;
  const assets = getWebpAssetsCached();
  for (const item of assets) {
    if (item.words.every((w) => hasWholeWord(textLower, w))) {
      return item.id;
    }
  }
  return null;
}

function xmlEsc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildBarModelSvg(q) {
  const unit = String(q.unit || '').trim();
  const u = unit ? ` ${unit}` : '';
  const n1Label = `${q.n1}${u}`;
  const n2Label = `${q.n2}${u}`;
  const op = normalizeOp(q.op);
  const opLabel = op === '+' ? 'Gộp thêm' : (op === '-' ? 'So sánh / bớt' : (op === '×' ? 'Nhân đều' : 'Chia đều'));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 88" role="img" aria-label="Sơ đồ tóm tắt dữ kiện">` +
    `<rect x="4" y="4" width="312" height="80" rx="12" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>` +
    `<rect x="16" y="16" width="128" height="28" rx="8" fill="#dbeafe" stroke="#3b82f6" stroke-width="1.5"/>` +
    `<text x="80" y="35" text-anchor="middle" font-family="Nunito,Segoe UI,sans-serif" font-size="13" font-weight="800" fill="#1e3a8a">${xmlEsc(n1Label)}</text>` +
    `<rect x="156" y="16" width="148" height="28" rx="8" fill="#fef3c7" stroke="#f59e0b" stroke-width="1.5"/>` +
    `<text x="230" y="35" text-anchor="middle" font-family="Nunito,Segoe UI,sans-serif" font-size="13" font-weight="800" fill="#92400e">${xmlEsc(n2Label)}</text>` +
    `<rect x="16" y="52" width="288" height="24" rx="8" fill="#ecfdf5" stroke="#10b981" stroke-width="1.5" stroke-dasharray="4 3"/>` +
    `<text x="160" y="68" text-anchor="middle" font-family="Nunito,Segoe UI,sans-serif" font-size="12" font-weight="800" fill="#065f46">${xmlEsc(opLabel)}: ?${xmlEsc(u)}</text>` +
    `</svg>`
  );
}

function getGate4Cores() {
  if (_cachedCores) return _cachedCores;
  const D8ACore = loadHtmlCore('77_D8A_Core.html', 'KLCapacityWeightV11');
  _cachedCores = {
    D1Core: loadHtmlCore('65_D1_Type1.html', 'G74Type1C2'),
    coreByType: {
      matching: loadHtmlCore('66_D3_Core.html', 'KLMatchingV11'),
      choice: loadHtmlCore('68_D4_Core.html', 'KLChoiceV11'),
      geometry: loadHtmlCore('53_Geometry_Core.html', 'KLGeometryTangramV11'),
      drag_sort: loadHtmlCore('71_D6_Core.html', 'KLDragSortV11'),
      comparison: loadHtmlCore('73_D7_Core.html', 'KLComparisonV11'),
      measurement: loadHtmlCore('75_D8_Core.html', 'KLMeasurementV11'),
      capacity: D8ACore,
      weight: D8ACore,
      pictograph: loadHtmlCore('55_Pictograph_Core.html', 'KLPictographV11')
    }
  };
  return _cachedCores;
}

function compiledTypeFor(archetype) {
  const info = ARCHETYPE_MAP[archetype];
  return info ? info.type : String(archetype || '');
}

function scanLeakedKeys(obj, trail = '') {
  const leaks = [];
  if (!obj || typeof obj !== 'object') return leaks;
  if (Array.isArray(obj)) {
    obj.forEach((it, idx) => leaks.push(...scanLeakedKeys(it, `${trail}[${idx}]`)));
    return leaks;
  }
  for (const [k, v] of Object.entries(obj)) {
    const nextPath = trail ? `${trail}.${k}` : k;
    if (FORBIDDEN_PUBLIC_KEYS.has(k)) leaks.push(nextPath);
    if (v && typeof v === 'object') leaks.push(...scanLeakedKeys(v, nextPath));
  }
  return leaks;
}

function normalizeOp(raw) {
  const s = String(raw || '').trim();
  if (s === '*' || s === 'x' || s === 'X') return '×';
  if (s === '/' || s === '÷') return ':';
  return s;
}

function evalBinary(n1, op, n2) {
  const a = Number(n1);
  const b = Number(n2);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const norm = normalizeOp(op);
  if (norm === '+') return a + b;
  if (norm === '-') return a - b;
  if (norm === '×') return a * b;
  if (norm === ':') return b !== 0 && a % b === 0 ? a / b : null;
  return null;
}

function buildPipeSummary(q) {
  const raw = String(q.summary || '').trim();
  if (raw && raw.includes('|')) return raw;
  const unit = String(q.unit || '').trim();
  const uSuffix = unit ? ` ${unit}` : '';
  const askUnit = unit || 'đơn vị';
  const prompt = String(q.prompt || '').replace(/\s+/g, ' ').trim();
  const parts = prompt.split(/(?<=[.?!])\s+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].replace(/[.?!]+$/, '');
    const ask = parts[parts.length - 1];
    return `${first} | Dữ kiện: ${q.n1}${uSuffix} và ${q.n2}${uSuffix} | ${ask}`;
  }
  return `Số thứ nhất: **${q.n1}${uSuffix}** | Số thứ hai: **${q.n2}${uSuffix}** | Hỏi kết quả: ... ${askUnit}?`;
}

function sectionGroupKey(archetype) {
  if (archetype === 'mental_blank') return 'mental';
  if (archetype === 'vertical_calc' || archetype === 'vertical_puzzle' || archetype === 'missing_digit') return 'vertical';
  if (archetype === 'word_problem') return 'word';
  return 'interactive';
}

function sectionTitleFor(level, groupKey) {
  if (groupKey === 'mental') return 'Tính nhẩm nhanh';
  if (groupKey === 'vertical') return 'Đặt tính rồi tính';
  if (groupKey === 'word') return 'Giải toán có lời văn';
  if (level === 'LV1') return 'Khởi động tương tác';
  if (level === 'LV2') return 'Luyện tập vận dụng';
  return 'Thử thách tư duy';
}

function normalizeQuestionForGates(q) {
  if (!q || typeof q !== 'object') return q;

  if (q.archetype === 'mental_blank' || q.archetype === 'word_problem') {
    const ansStr = String(q.answer ?? '').trim();
    const m = ansStr.match(/^(\d+)\s+([^\d].*)$/);
    if (m) {
      q.answer = m[1];
      if (!String(q.unit || '').trim()) q.unit = m[2].trim();
    }
  }

  if (q.archetype === 'vertical_calc') {
    const op = normalizeOp(q.op);
    const n1 = Number(q.n1);
    const n2 = Number(q.n2);
    if ((op && op !== '+') || (Number.isFinite(n1) && n1 >= 100) || (Number.isFinite(n2) && n2 >= 100)) {
      q.archetype = 'vertical_puzzle';
    }
  }

  if (q.archetype === 'multiple_choice') {
    const np = normPromptText(q.prompt);
    const nc = normPromptText(q.choice_prompt);
    if (!nc || nc === np) {
      q.choice_prompt = 'Chọn đáp án đúng:';
    }
  }

  if (q.archetype === 'word_problem') {
    const existingId = String(q.asset_id || q.visual_asset_id || '').trim();
    if (!existingId && !String(q.svg || '').trim()) {
      const matchedId = pickMatchedWebpAsset(q.prompt);
      if (matchedId) {
        q.asset_id = matchedId;
        q.visual_asset_id = matchedId;
      } else {
        q.svg = buildBarModelSvg(q);
      }
    }
    q.summary = buildPipeSummary(q);
  }

  if (q.archetype === 'mental_blank' && q.n1 !== '' && q.n2 !== '' && q.op) {
    const expected = evalBinary(q.n1, q.op, q.n2);
    if (expected !== null && String(expected) === String(q.answer).trim()) {
      const unit = String(q.unit || '').trim();
      q.solution_prompt = `${q.n1} ${normalizeOp(q.op)} ${q.n2} = ${q.answer}${unit ? ' ' + unit : ''}.`;
    }
  }

  return q;
}

function extractBinaryOperands(params, sm) {
  const p = params || {};
  const pairs = [
    ['a', 'b'], ['n1', 'n2'], ['x', 'y'],
    ['top', 'bottom'], ['addend1', 'addend2'], ['minuend', 'subtrahend'],
    ['num1', 'num2'], ['first', 'second']
  ];
  let n1, n2;
  for (const [k1, k2] of pairs) {
    if (typeof p[k1] === 'number' && typeof p[k2] === 'number') {
      n1 = p[k1];
      n2 = p[k2];
      break;
    }
  }
  if (n1 === undefined || n2 === undefined) {
    const numVals = Object.entries(p)
      .filter(([k, v]) => typeof v === 'number' && !/^(ans|res|sum|diff|total|step|carry|borrow)/i.test(k))
      .map(([, v]) => v);
    if (numVals.length >= 2) {
      n1 = numVals[0];
      n2 = numVals[1];
    }
  }
  if (n1 === undefined || n2 === undefined) return null;
  let op = p.op ? normalizeOp(p.op) : '';
  if (!op) {
    const mid = String((sm && sm.mode_id) || '');
    const formula = String((sm && sm.answer_formula) || '');
    if (/SUB|MINUS|DIFF|TRU/i.test(mid) || /\s-\s/.test(formula)) op = '-';
    else op = '+';
  }
  return { n1, op, n2 };
}

function tryBuildVerticalFromSample(spec, variant, sm, sample, opts) {
  const ops = extractBinaryOperands(sample.params, sm);
  if (!ops) return null;
  const { n1, op, n2 } = ops;
  if (op !== '+' && op !== '-') return null;
  const expected = evalBinary(n1, op, n2);
  const ans = String(sample.answerText || '').trim();
  if (expected === null || !/^\d+$/.test(ans) || Number(ans) !== expected || expected < 0) return null;

  const usePuzzle = op !== '+' || n1 >= 100 || n2 >= 100 || expected >= 100;
  const prompt = `Đặt tính rồi tính: ${n1} ${op} ${n2}`;
  return {
    question_id: opts.questionId,
    level: opts.level,
    section_id: opts.sectionId,
    archetype: usePuzzle ? 'vertical_puzzle' : 'vertical_calc',
    order: opts.order,
    label: opts.label || '',
    theme: opts.theme,
    prompt,
    tts: sanitizeTts(prompt, spec.tts_rules || []),
    n1,
    op,
    n2,
    answer: ans,
    solution_prompt: `${n1} ${op} ${n2} = ${ans}.`,
    metadata_json: {
      spec_source: `${spec.meta.group_id}:${variant.variant_id}`,
      spec_mode: sm.mode_id,
      spec_semester: opts.semester,
      spec_schema: spec.schema_version,
      spec_params: sample.params
    }
  };
}

function validateSingleQuestionCompiles(lessonId, q, lock) {
  if (!q || !String(q.answer ?? '').trim()) return false;
  normalizeQuestionForGates(q);

  for (const fval of [q.prompt, q.summary, q.label, q.choice_prompt]) {
    if (findForbiddenUiCopy(fval).length > 0) return false;
  }

  const maxNum = (lock && typeof lock.max_number === 'number') ? lock.max_number : 1000;
  const allowedOps = new Set(((lock && lock.allowed_operations) || ['+', '-', '×', ':']).map(normalizeOp));

  if (q.archetype === 'mental_blank' && MULTI_OP_EXPR_RE.test(String(q.prompt || ''))) {
    return false;
  }

  if (ARITH_ARCHETYPES.has(q.archetype)) {
    const op = normalizeOp(q.op);
    if (!op || !allowedOps.has(op)) return false;
    const expected = evalBinary(q.n1, op, q.n2);
    const ansNum = Number(String(q.answer).trim());
    if (expected === null || !Number.isFinite(ansNum) || expected !== ansNum) return false;
    const n1 = Number(q.n1);
    const n2 = Number(q.n2);
    if (n1 < 0 || n2 < 0 || expected < 0 || n1 > maxNum || n2 > maxNum || expected > maxNum) {
      return false;
    }
  }

  if (q.archetype === 'vertical_calc' && normalizeOp(q.op) !== '+') return false;
  if (q.archetype === 'word_problem') {
    if (q.n1 === undefined || q.n1 === '' || !q.op || q.n2 === undefined || q.n2 === '') return false;
    if (!String(q.asset_id || q.visual_asset_id || '').trim() && !String(q.svg || '').trim()) return false;
    if (!String(q.summary || '').includes('|')) return false;
  }
  if (q.archetype === 'multiple_choice') {
    const opts = Array.isArray(q.options) ? q.options : [];
    if (opts.length < 2 || opts.length > 3) return false;
  }
  if (q.archetype === 'matching_pairs') {
    const left = Array.isArray(q.left) ? q.left : [];
    const right = Array.isArray(q.right) ? q.right : [];
    if (left.length < 2 || left.length !== right.length) return false;
  }

  try {
    const res = compileLesson({
      lesson_id: lessonId,
      title: 'Check',
      sections: [{ section_id: q.section_id, section_title: 'Kiểm tra' }],
      questions: [q]
    });
    if (!Array.isArray(res.rows) || res.rows.length !== 1) return false;
    const row = res.rows[0];
    if (row.type === 'vertical' && row.op && row.op !== '+') return false;

    const { D1Core, coreByType } = getGate4Cores();
    const isD1 = String(row.renderer_id || '').toUpperCase() === 'D1';
    const core = isD1 ? D1Core : coreByType[row.type];
    if (core) {
      if (!row.public_variant_json) return false;
      if (findForbiddenUiCopy(row.public_variant_json).length > 0) return false;
      const pv = JSON.parse(row.public_variant_json);
      const allowDigitTrayLen = pv && pv.schema === 'D1_MULTI_V1' && pv.templateId === 'DIGIT_CARD_TRAY'
        && pv.data && (pv.data.targetLength === 2 || pv.data.targetLength === 3);
      const leaks = scanLeakedKeys(pv).filter((p) => !(allowDigitTrayLen && p === 'data.targetLength'));
      if (leaks.length > 0) return false;

      if (row.type === 'choice') {
        const outerNorm = normPromptText(row.prompt);
        const innerText = typeof pv.prompt === 'string' ? pv.prompt : (pv.prompt && pv.prompt.text) || '';
        if (outerNorm && normPromptText(innerText) === outerNorm) return false;
      }

      const check = isD1 ? { ok: Boolean(core.validPublic(pv)) } : core.compile(pv);
      if (!check || check.ok !== true) return false;
    }
    return true;
  } catch (_e) {
    return false;
  }
}

function resolveSemesterCompat(spec, variant, sm, lessonSem) {
  const gSems = (spec.meta && spec.meta.semesters) || ['HK1', 'HK2'];
  const vLock = variant.generator_rules && variant.generator_rules.semester_lock;
  const sLock = sm && sm.semester_lock;
  let eff = 'BOTH';
  if (sLock === 'HK1' || sLock === 'HK2') eff = sLock;
  else if (vLock === 'HK1' || vLock === 'HK2') eff = vLock;
  else if (gSems.length === 1) eff = gSems[0];
  if (eff === 'BOTH') return true;
  if (lessonSem === 'HK1') return eff === 'HK1';
  return eff === 'HK1' || eff === 'HK2';
}

function tryBuildQuestionFromSlot({
  spec,
  variant,
  slot,
  lessonId,
  semester,
  lock,
  level,
  instanceIdx,
  seed
}) {
  const rr = variant.renderer_routing || {};
  const strategy = rr.strategy || 'REUSE_LEGACY';
  const qtype = rr.question_type || '';
  const gr = variant.generator_rules || {};
  const allSubModes = Array.isArray(gr.sub_modes) ? gr.sub_modes : [];
  const forbiddenSet = new Set((lock && lock.forbidden_sub_modes) || []);

  const allowedSubModes = (Array.isArray(slot.sub_mode_ids) && slot.sub_mode_ids.length
    ? allSubModes.filter((sm) => slot.sub_mode_ids.includes(sm.mode_id))
    : allSubModes
  ).filter((sm) =>
    !forbiddenSet.has(`${variant.variant_id}.${sm.mode_id}`) &&
    resolveSemesterCompat(spec, variant, sm, semester)
  );

  const qid = `${lessonId}_${level.toLowerCase()}_${variant.variant_id.toLowerCase()}_${String(instanceIdx + 1).padStart(2, '0')}`;
  const tempSec = `${lessonId}_${level.toLowerCase()}_tmp`;
  const theme = THEMES[instanceIdx % THEMES.length];

  if (strategy === 'REUSE_D1' || strategy === 'NEW_D1_WIDGET') {
    if (instanceIdx > 0) return null;
    try {
      const q = buildAuthoringQuestion(spec, variant, {
        lessonId,
        questionId: qid,
        level,
        sectionId: tempSec,
        order: 1,
        theme
      });
      if (q.template_id === 'TF_STATEMENT_MATRIX' && q.data && typeof q.data === 'object') {
        q.data.shuffleStatements = true;
      }
      q.tts = sanitizeTts(q.prompt, spec.tts_rules || []);
      return normalizeQuestionForGates(q);
    } catch (_e) {
      return null;
    }
  }

  const dynamicTypes = new Set(['mental', 'vertical', 'choice', 'word_problem']);
  if (strategy === 'REUSE_LEGACY' && dynamicTypes.has(qtype) && allowedSubModes.length > 0) {
    const smIdx = instanceIdx % allowedSubModes.length;
    const withinModeIdx = Math.floor(instanceIdx / allowedSubModes.length);
    const sm = allowedSubModes[smIdx];
    const poolKey = `${seed}|${lessonId}|${slot.slot_id}|${sm.mode_id}`;
    let pool = _poolCache.get(poolKey);
    if (!pool) {
      pool = sampleDistinctPool({
        variant,
        subMode: sm,
        semester,
        paramOverride: slot.param_override,
        poolSize: 12,
        seed: poolKey
      });
      _poolCache.set(poolKey, pool);
    }
    const pick = pool[withinModeIdx];
    if (pick) {
      const unit = (pick.params && (pick.params.unit || pick.params.unit_label))
        || (variant.grading_spec && variant.grading_spec.unit)
        || '';
      const lockIssues = checkIntraSemesterLock({
        lock,
        variantId: variant.variant_id,
        modeId: sm.mode_id,
        params: pick.params,
        unit
      });
      if (lockIssues.length === 0) {
        if (qtype === 'vertical') {
          const vq = tryBuildVerticalFromSample(spec, variant, sm, pick, {
            questionId: qid,
            level,
            sectionId: tempSec,
            order: 1,
            theme,
            semester
          });
          if (vq) return normalizeQuestionForGates(vq);
        } else if (qtype === 'choice') {
          const d4 = buildDynamicD4Options({
            variant,
            subMode: sm,
            params: pick.params,
            answerText: pick.answerText,
            seed: `${seed}|${qid}|d4`,
            maxOptions: 3
          });
          if (d4) {
            try {
              const q = buildAuthoringQuestion(spec, variant, {
                lessonId,
                questionId: qid,
                level,
                sectionId: tempSec,
                order: 1,
                theme,
                modeId: sm.mode_id,
                params: pick.params,
                options: d4.options
              });
              q.answer = d4.answer;
              q.tts = sanitizeTts(q.prompt, spec.tts_rules || []);
              return normalizeQuestionForGates(q);
            } catch (_e) {
              // fallback
            }
          }
        } else if (qtype === 'mental' || qtype === 'word_problem') {
          try {
            const q = buildAuthoringQuestion(spec, variant, {
              lessonId,
              questionId: qid,
              level,
              sectionId: tempSec,
              order: 1,
              theme,
              modeId: sm.mode_id,
              params: pick.params
            });
            q.tts = sanitizeTts(q.prompt, spec.tts_rules || []);
            return normalizeQuestionForGates(q);
          } catch (_e) {
            // fallback
          }
        }
      }
    }
  }

  if (strategy === 'REUSE_LEGACY' && instanceIdx === 0) {
    try {
      const q = buildAuthoringQuestion(spec, variant, {
        lessonId,
        questionId: qid,
        level,
        sectionId: tempSec,
        order: 1,
        theme
      });
      q.tts = sanitizeTts(q.prompt, spec.tts_rules || []);
      return normalizeQuestionForGates(q);
    } catch (_e) {
      return null;
    }
  }

  return null;
}

function buildSlotsForLessons(lessonIds, entry, variantIndex, existingVariantIds, prefixTag) {
  const targetSet = new Set(lessonIds);
  const sem = entry.semester;
  const lock = entry.intra_semester_lock || {};
  const forbiddenSet = new Set(lock.forbidden_sub_modes || []);
  const extra = [];
  let idx = 0;

  for (const [vid, wrap] of variantIndex.entries()) {
    if (existingVariantIds.has(vid)) continue;
    const { spec, variant } = wrap;
    const gLessons = (spec.meta && spec.meta.lessons) || [];
    if (!gLessons.some((l) => targetSet.has(l))) continue;

    const gr = variant.generator_rules || {};
    const sms = Array.isArray(gr.sub_modes) ? gr.sub_modes : [];
    const eligibleSms = sms
      .filter((sm) => !forbiddenSet.has(`${vid}.${sm.mode_id}`) && resolveSemesterCompat(spec, variant, sm, sem))
      .map((sm) => sm.mode_id);
    if (sms.length > 0 && eligibleSms.length === 0) continue;
    if (sms.length === 0 && !resolveSemesterCompat(spec, variant, null, sem)) continue;

    idx += 1;
    existingVariantIds.add(vid);
    extra.push({
      slot: {
        slot_id: `${entry.lesson_id}_${prefixTag}_${String(idx).padStart(2, '0')}`,
        group_id: spec.meta.group_id,
        variant_id: vid,
        sub_mode_ids: eligibleSms,
        quota: { min: 1, max: 3 },
        _role: prefixTag
      },
      wrap
    });
  }
  return extra;
}

function buildLessonAuthoringFromManifest({
  lessonId,
  manifestPath = DEFAULT_MANIFEST,
  seed = 'KIDLEARN_2026_V1',
  levelTargets = DEFAULT_LEVEL_TARGETS
}) {
  const manifest = getManifestCached(manifestPath);
  const entry = (manifest.lessons || []).find((l) => l.lesson_id === lessonId);
  if (!entry) {
    throw new Error(`Khong tim thay '${lessonId}' trong ${manifestPath}`);
  }

  const { variantIndex } = getAllSpecsCached();
  const bp = entry.session_blueprint || {};
  const manifestSlots = [
    ...(bp.core_slots || []).map((s) => Object.assign({ _role: 'core' }, s)),
    ...(bp.review_slots || []).map((s) => Object.assign({ _role: 'review' }, s))
  ].map((slot) => ({ slot, wrap: variantIndex.get(slot.variant_id) })).filter((x) => Boolean(x.wrap));

  const seenVids = new Set(manifestSlots.map((x) => x.slot.variant_id));
  const fallbackSlots = buildSlotsForLessons([lessonId], entry, variantIndex, seenVids, 'auto');

  const prereqs = ((entry.pedagogy && entry.pedagogy.prerequisite_lessons) || []).filter(Boolean);
  const earlierLessons = (manifest.lessons || [])
    .filter((l) => l.semester === entry.semester && l.order < entry.order)
    .sort((a, b) => b.order - a.order)
    .map((l) => l.lesson_id);
  const reviewLessonIds = [...new Set([...prereqs, ...earlierLessons])];
  const reviewSlots = buildSlotsForLessons(reviewLessonIds, entry, variantIndex, seenVids, 'rev');

  const sameSemFallback = buildSlotsForLessons(
    (manifest.lessons || []).filter((l) => l.semester === entry.semester && l.order <= Math.min(entry.order + 5, 75)).map((l) => l.lesson_id),
    entry,
    variantIndex,
    seenVids,
    'bal'
  );

  const seenPrompts = new Set();
  const skippedNotes = [];
  const singleBlockCap = new Set(['matching_pairs', 'comparison_sign', 'drag_sort']);

  const lvBuckets = { LV1: [], LV2: [], LV3: [] };
  const lvSingleBlockUsed = { LV1: new Set(), LV2: new Set(), LV3: new Set() };
  const lvTypeCounts = { LV1: new Map(), LV2: new Map(), LV3: new Map() };
  const lessonTypeCounts = new Map();
  const perSlotCursor = new Map();

  function fillLevelFromPool(lv, pool, maxPerSlot, perLevelTypeCap) {
    const target = Number(levelTargets[lv] || 0);
    if (lvBuckets[lv].length >= target || !pool.length) return;
    let guardLoop = 0;
    while (lvBuckets[lv].length < target && guardLoop < 45) {
      let addedInRound = 0;
      for (const { slot, wrap } of pool) {
        if (lvBuckets[lv].length >= target) break;
        const cur = perSlotCursor.get(slot.slot_id) || 0;
        if (cur >= maxPerSlot) continue;
        const rrPre = (wrap.variant && wrap.variant.renderer_routing) || {};
        const stratPre = rrPre.strategy || "REUSE_LEGACY";
        if ((stratPre === "REUSE_D1" || stratPre === "NEW_D1_WIDGET") && cur > 0) continue;
        const estType = (stratPre === "REUSE_D1" || stratPre === "NEW_D1_WIDGET") ? "pictograph" : (rrPre.question_type || "");
        if (estType && estType !== "vertical") {
          if ((lessonTypeCounts.get(estType) || 0) >= MAX_PER_COMPILED_TYPE) continue;
          if (perLevelTypeCap && (lvTypeCounts[lv].get(estType) || 0) >= perLevelTypeCap) continue;
          if (lv === "LV3" && estType === "word_problem" && (lvTypeCounts[lv].get("word_problem") || 0) >= MAX_WORD_IN_LV3) continue;
        }
        perSlotCursor.set(slot.slot_id, cur + 1);

        const q = tryBuildQuestionFromSlot({
          spec: wrap.spec,
          variant: wrap.variant,
          slot,
          lessonId,
          semester: entry.semester,
          lock: entry.intra_semester_lock,
          level: lv,
          instanceIdx: cur,
          seed
        });
        if (!q) continue;

        if (singleBlockCap.has(q.archetype) && lvSingleBlockUsed[lv].has(q.archetype)) continue;

        const cType = compiledTypeFor(q.archetype);
        if ((lessonTypeCounts.get(cType) || 0) >= MAX_PER_COMPILED_TYPE) continue;
        if (perLevelTypeCap && (lvTypeCounts[lv].get(cType) || 0) >= perLevelTypeCap) continue;
        if (lv === 'LV3' && cType === 'word_problem' && (lvTypeCounts[lv].get(cType) || 0) >= MAX_WORD_IN_LV3) continue;

        const normP = String(q.prompt || '').trim().toLowerCase();
        if (seenPrompts.has(normP)) continue;
        if (!validateSingleQuestionCompiles(lessonId, q, entry.intra_semester_lock)) {
          skippedNotes.push(`${slot.slot_id}(${wrap.variant.variant_id}): fail Gate1/Gate4/V2.5`);
          continue;
        }

        seenPrompts.add(normP);
        if (singleBlockCap.has(q.archetype)) lvSingleBlockUsed[lv].add(q.archetype);
        lessonTypeCounts.set(cType, (lessonTypeCounts.get(cType) || 0) + 1);
        lvTypeCounts[lv].set(cType, (lvTypeCounts[lv].get(cType) || 0) + 1);
        lvBuckets[lv].push(q);
        addedInRound += 1;
      }
      if (addedInRound === 0) break;
      guardLoop += 1;
    }
  }

  for (const lv of ['LV1', 'LV2', 'LV3']) {
    const mNative = manifestSlots.filter((x) => String(x.slot.level_override || x.wrap.variant.level).toUpperCase() === lv);
    const fNative = fallbackSlots.filter((x) => String(x.wrap.variant.level).toUpperCase() === lv);
    fillLevelFromPool(lv, mNative, 6, SOFT_PER_LEVEL_TYPE);
    fillLevelFromPool(lv, fNative, 6, SOFT_PER_LEVEL_TYPE);
  }

  const allOwnSlots = [...manifestSlots, ...fallbackSlots];
  for (const lv of ['LV1', 'LV2', 'LV3']) {
    fillLevelFromPool(lv, allOwnSlots, 6, null);
  }

  for (const lv of ['LV1', 'LV2', 'LV3']) {
    const rNative = reviewSlots.filter((x) => String(x.wrap.variant.level).toUpperCase() === lv);
    fillLevelFromPool(lv, rNative, 4, null);
    fillLevelFromPool(lv, reviewSlots, 4, null);
  }

  for (const lv of ['LV1', 'LV2', 'LV3']) {
    fillLevelFromPool(lv, sameSemFallback, 4, null);
  }

  const collected = [...lvBuckets.LV1, ...lvBuckets.LV2, ...lvBuckets.LV3];

  const sections = [];
  const secIdMap = new Map();
  let orderCounter = 0;

  for (const lv of ['LV1', 'LV2', 'LV3']) {
    const lvItems = collected.filter((q) => q.level === lv);
    const rank = { mental: 1, vertical: 2, interactive: 3, word: 4 };
    lvItems.sort((a, b) => rank[sectionGroupKey(a.archetype)] - rank[sectionGroupKey(b.archetype)]);

    let secIdx = 0;
    lvItems.forEach((q, i) => {
      orderCounter += 1;
      const gk = sectionGroupKey(q.archetype);
      const mapKey = `${lv}|${gk}`;
      if (!secIdMap.has(mapKey)) {
        secIdx += 1;
        const sid = `${lessonId}_${lv.toLowerCase()}_sec${secIdx}`;
        secIdMap.set(mapKey, sid);
        sections.push({
          section_id: sid,
          section_title: sectionTitleFor(lv, gk)
        });
      }
      q.section_id = secIdMap.get(mapKey);
      q.order = orderCounter;
      q.theme = THEMES[(orderCounter - 1) % THEMES.length];
      q.question_id = `${lessonId}_${lv.toLowerCase()}_q${String(i + 1).padStart(2, '0')}`;
      if (!q.label) q.label = `Câu ${i + 1}`;
    });
  }

  const authoring = {
    lesson_id: lessonId,
    title: entry.title,
    semester: entry.semester,
    topic_id: entry.topic_id,
    allowed_ops: (entry.intra_semester_lock && entry.intra_semester_lock.allowed_operations) || ['+', '-'],
    max_value: (entry.intra_semester_lock && entry.intra_semester_lock.max_number) || 100,
    generated_from: 'schemas/specs/lessons_b01_b75_manifest.json',
    seed,
    sections,
    questions: collected
  };

  const compiled = compileLesson(authoring);
  return {
    authoring,
    compiled,
    stats: {
      total: collected.length,
      LV1: collected.filter((q) => q.level === 'LV1').length,
      LV2: collected.filter((q) => q.level === 'LV2').length,
      LV3: collected.filter((q) => q.level === 'LV3').length,
      sections: sections.length,
      policies: compiled.renderer_policies.length,
      d1Count: compiled.rows.filter((r) => r.renderer_id === 'D1').length,
      skippedNotes
    }
  };
}

function runSelfTest() {
  const { validateAuthoringGate1, validateCompiledGate4 } = require('./xuat-ban-bai-hoc.cjs');
  const testLessons = ['toan_b01', 'toan_b19', 'toan_b67'];
  for (const lid of testLessons) {
    const { authoring, compiled, stats } = buildLessonAuthoringFromManifest({
      lessonId: lid,
      seed: 'SELF_TEST_M2A_2026'
    });
    if (stats.LV1 !== 9 || stats.LV2 !== 8 || stats.LV3 !== 7 || stats.total !== 24) {
      throw new Error(`Self-test ${lid} khong dat dinh muc 9/8/7 (hien: LV1=${stats.LV1}, LV2=${stats.LV2}, LV3=${stats.LV3})`);
    }
    validateAuthoringGate1(authoring);
    validateCompiledGate4(compiled.rows, compiled.renderer_policies);
    console.log(
      `[SELF-TEST PASS] ${lid}: ${stats.total} cau (LV1=${stats.LV1}, LV2=${stats.LV2}, LV3=${stats.LV3}) | D1=${stats.d1Count} | ${stats.sections} sections | ${stats.policies} policies | Gate 1 + Gate 4 PASS`
    );
  }
}

function parseCli(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--self-test') out.selfTest = true;
    else if (a === '--lesson') out.lesson = argv[++i];
    else if (a === '--manifest') out.manifest = argv[++i];
    else if (a === '--seed') out.seed = argv[++i];
    else if (a === '--out') out.out = argv[++i];
  }
  return out;
}

if (require.main === module) {
  const args = parseCli(process.argv.slice(2));
  if (args.selfTest) {
    runSelfTest();
    process.exit(0);
  }
  if (!args.lesson) {
    console.log('Usage:');
    console.log('  node tools/manifest-to-authoring.cjs --self-test');
    console.log('  node tools/manifest-to-authoring.cjs --lesson toan_b19 [--manifest schemas/specs/lessons_b01_b75_manifest.json] [--seed KIDLEARN_2026_V1] [--out du-lieu/authoring/toan_b19.authoring.json]');
    process.exit(2);
  }
  const { authoring, stats } = buildLessonAuthoringFromManifest({
    lessonId: args.lesson,
    manifestPath: args.manifest || DEFAULT_MANIFEST,
    seed: args.seed || 'KIDLEARN_2026_V1'
  });
  if (args.out) {
    const outAbs = path.resolve(process.cwd(), args.out);
    fs.mkdirSync(path.dirname(outAbs), { recursive: true });
    fs.writeFileSync(outAbs, JSON.stringify(authoring, null, 2) + '\n', 'utf8');
    console.log(`[WRITTEN] ${args.out} | ${stats.total} cau (LV1=${stats.LV1}, LV2=${stats.LV2}, LV3=${stats.LV3}) | D1=${stats.d1Count} | ${stats.sections} sections | ${stats.policies} policies`);
  } else {
    console.log(`[DRY-RUN OK] ${args.lesson} | ${stats.total} cau (LV1=${stats.LV1}, LV2=${stats.LV2}, LV3=${stats.LV3}) | D1=${stats.d1Count} | ${stats.sections} sections | ${stats.policies} policies`);
  }
}

module.exports = {
  buildLessonAuthoringFromManifest
};
