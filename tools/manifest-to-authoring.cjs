/* File: tools/manifest-to-authoring.cjs (v2.2)
 * Doc truc tiep schemas/specs/lessons_b01_b75_manifest.json -> sinh file .authoring.json
 * chuan dinh muc 24 cau (LV1=9, LV2=8, LV3=7), tuan thu intra_semester_lock, Zero-Leak va Gate 1-4.
 * Ket noi tools/pool-sampler.cjs + tools/spec-to-authoring.cjs + tools/lesson-compiler.cjs.
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadAllSpecs, buildAuthoringQuestion } = require('./spec-to-authoring.cjs');
const { compileLesson } = require('./lesson-compiler.cjs');
const { findForbiddenUiCopy, normPromptText } = require('./xuat-ban-bai-hoc.cjs');
const {
  sampleDistinctPool,
  sanitizeTts,
  buildDynamicD4Options,
  checkIntraSemesterLock,
  interpolateTemplate
} = require('./pool-sampler.cjs');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_MANIFEST = path.join(ROOT_DIR, 'schemas', 'specs', 'lessons_b01_b75_manifest.json');
const THEMES = ['pink', 'blue', 'yellow', 'green', 'purple', 'orange'];
const DEFAULT_LEVEL_TARGETS = Object.freeze({ LV1: 9, LV2: 8, LV3: 7 });

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'answer', 'answers', 'answerKey', 'correct', 'isCorrect', 'correctAnswer',
  'correctChoice', 'correctOptionId', 'correctIds', 'correctCount', 'correctDifference',
  'correctLength', 'correctTime', 'correctOrder', 'correctGroup', 'expectedAnswer',
  'expectedResult', 'expectedValue', 'expectedLength', 'expectedTime', 'gradingKey',
  'solution', 'solutionPrompt', 'leftValue', 'rightValue', 'isQuad', 'targetRot',
  'targetX', 'targetY', 'targetHour', 'targetMinute', 'targetLength', 'val'
]);

let _cachedCores = null;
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
  // Hash-Lock Guard: vertical_calc CHI duoc dung cho phep cong (+) 2 chu so.
  // Moi phep tru (-) hoac da chu so chuyen sang vertical_puzzle.
  if (q.archetype === 'vertical_calc') {
    const op = String(q.op || '').trim();
    const n1 = Number(q.n1);
    const n2 = Number(q.n2);
    if ((op && op !== '+') || (Number.isFinite(n1) && n1 >= 100) || (Number.isFinite(n2) && n2 >= 100)) {
      q.archetype = 'vertical_puzzle';
    }
  }
  // Duplicate Prompt Guard cho D4
  if (q.archetype === 'multiple_choice') {
    const np = normPromptText(q.prompt);
    const nc = normPromptText(q.choice_prompt);
    if (!nc || nc === np) {
      q.choice_prompt = 'Chọn đáp án đúng:';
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
  let op = p.op ? String(p.op).trim() : '';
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
  const expected = op === '+' ? (n1 + n2) : (n1 - n2);
  const ans = String(sample.answerText || '').trim();
  if (!/^\d+$/.test(ans) || Number(ans) !== expected || expected < 0) return null;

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
    solution_prompt: interpolateTemplate(
      (variant.grading_spec && variant.grading_spec.solution_prompt_template) || `${n1} ${op} ${n2} = ${ans}.`,
      sample.params,
      { answer: ans }
    ),
    metadata_json: {
      spec_source: `${spec.meta.group_id}:${variant.variant_id}`,
      spec_mode: sm.mode_id,
      spec_semester: opts.semester,
      spec_schema: spec.schema_version,
      spec_params: sample.params
    }
  };
}

function validateSingleQuestionCompiles(lessonId, q) {
  if (!q || !String(q.answer ?? '').trim()) return false;
  normalizeQuestionForGates(q);

  // Kiem nhanh Gate 1 cap cau hoi
  for (const fval of [q.prompt, q.summary, q.label, q.choice_prompt]) {
    if (findForbiddenUiCopy(fval).length > 0) return false;
  }
  if (q.archetype === 'vertical_calc' && q.op && String(q.op).trim() !== '+') return false;
  if (q.archetype === 'word_problem') {
    if (q.n1 === undefined || q.n1 === '' || !q.op || q.n2 === undefined || q.n2 === '') return false;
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

  // Bien dich & kiem Gate 4 that voi bo Cores cached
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

  // Nhanh 1: D1_MULTI_V1 (1 ca mau da qua compile + validPublic)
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

  // Nhanh 2: REUSE_LEGACY sinh tham so hoa da phien ban tu sub_modes
  const dynamicTypes = new Set(['mental', 'vertical', 'choice', 'word_problem']);
  if (strategy === 'REUSE_LEGACY' && dynamicTypes.has(qtype) && allowedSubModes.length > 0) {
    const smIdx = instanceIdx % allowedSubModes.length;
    const withinModeIdx = Math.floor(instanceIdx / allowedSubModes.length);
    const sm = allowedSubModes[smIdx];
    const pool = sampleDistinctPool({
      variant,
      subMode: sm,
      semester,
      paramOverride: slot.param_override,
      poolSize: Math.min(16, withinModeIdx + 5),
      seed: `${seed}|${lessonId}|${slot.slot_id}|${sm.mode_id}`
    });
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
              // fallback xuong nhanh tinh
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
            // fallback xuong nhanh tinh
          }
        }
      }
    }
  }

  // Nhanh 3: REUSE_LEGACY tinh tu public_payload_example (chi lay 1 ca tranh trung lap)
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
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entry = (manifest.lessons || []).find((l) => l.lesson_id === lessonId);
  if (!entry) {
    throw new Error(`Khong tim thay '${lessonId}' trong ${manifestPath}`);
  }

  const { variantIndex } = loadAllSpecs();
  const bp = entry.session_blueprint || {};
  const manifestSlots = [
    ...(bp.core_slots || []).map((s) => Object.assign({ _role: 'core' }, s)),
    ...(bp.review_slots || []).map((s) => Object.assign({ _role: 'review' }, s))
  ].map((slot) => ({ slot, wrap: variantIndex.get(slot.variant_id) })).filter((x) => Boolean(x.wrap));

  const seenVids = new Set(manifestSlots.map((x) => x.slot.variant_id));
  const fallbackSlots = buildSlotsForLessons([lessonId], entry, variantIndex, seenVids, 'auto');

  // Nguon on tap hop le tu bai tien quyet va cac bai truoc trong cung hoc ky (dung khi bai trai nghiem mong)
  const prereqs = ((entry.pedagogy && entry.pedagogy.prerequisite_lessons) || []).filter(Boolean);
  const earlierLessons = (manifest.lessons || [])
    .filter((l) => l.semester === entry.semester && l.order < entry.order && l.order >= Math.max(1, entry.order - 6))
    .map((l) => l.lesson_id);
  const reviewLessonIds = [...new Set([...prereqs, ...earlierLessons])];
  const reviewSlots = buildSlotsForLessons(reviewLessonIds, entry, variantIndex, seenVids, 'rev');

  const seenPrompts = new Set();
  const skippedNotes = [];
  const singleBlockCap = new Set(['matching_pairs', 'comparison_sign', 'drag_sort']);

  const lvBuckets = { LV1: [], LV2: [], LV3: [] };
  const lvSingleBlockUsed = { LV1: new Set(), LV2: new Set(), LV3: new Set() };
  const perSlotCursor = new Map();

  function fillLevelFromPool(lv, pool, maxPerSlot) {
    const target = Number(levelTargets[lv] || 0);
    if (lvBuckets[lv].length >= target || !pool.length) return;
    let guardLoop = 0;
    while (lvBuckets[lv].length < target && guardLoop < 40) {
      let addedInRound = 0;
      for (const { slot, wrap } of pool) {
        if (lvBuckets[lv].length >= target) break;
        const cur = perSlotCursor.get(slot.slot_id) || 0;
        if (cur >= maxPerSlot) continue;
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

        const normP = String(q.prompt || '').trim().toLowerCase();
        if (seenPrompts.has(normP)) continue;
        if (!validateSingleQuestionCompiles(lessonId, q)) {
          skippedNotes.push(`${slot.slot_id}(${wrap.variant.variant_id}): fail Gate1/Gate4`);
          continue;
        }

        seenPrompts.add(normP);
        if (singleBlockCap.has(q.archetype)) lvSingleBlockUsed[lv].add(q.archetype);
        lvBuckets[lv].push(q);
        addedInRound += 1;
      }
      if (addedInRound === 0) break;
      guardLoop += 1;
    }
  }

  // PHA 1: Uu tien bao ve dung cap do LV1/LV2/LV3 (tranh LV1/LV2 an mat bien the LV3)
  for (const lv of ['LV1', 'LV2', 'LV3']) {
    const mNative = manifestSlots.filter((x) => String(x.slot.level_override || x.wrap.variant.level).toUpperCase() === lv);
    const fNative = fallbackSlots.filter((x) => String(x.wrap.variant.level).toUpperCase() === lv);
    fillLevelFromPool(lv, mNative, 6);
    fillLevelFromPool(lv, fNative, 6);
  }

  // PHA 2: Bo sung cheo cap do trong cung bai hoc neu cap do nao con thieu
  const allOwnSlots = [...manifestSlots, ...fallbackSlots];
  for (const lv of ['LV1', 'LV2', 'LV3']) {
    fillLevelFromPool(lv, allOwnSlots, 6);
  }

  // PHA 3: Bo sung on tap tu prerequisite_lessons / bai truoc trong cung hoc ky (cho bai trai nghiem mong nhu B67)
  for (const lv of ['LV1', 'LV2', 'LV3']) {
    const rNative = reviewSlots.filter((x) => String(x.wrap.variant.level).toUpperCase() === lv);
    fillLevelFromPool(lv, rNative, 4);
    fillLevelFromPool(lv, reviewSlots, 4);
  }

  const collected = [...lvBuckets.LV1, ...lvBuckets.LV2, ...lvBuckets.LV3];

  // Gan section_id rieng biet theo (level, groupKey) & danh lai order/theme/question_id chuan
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
