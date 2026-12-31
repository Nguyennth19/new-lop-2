/* File: tools/spec-to-authoring.cjs
 * Bridge v1.1: Chuyen doi bien the REUSE_LEGACY tu schemas/specs/d01..d12_spec.json
 * sang dinh dang authoring.json tuong thich 100% voi tools/lesson-compiler.cjs.
 * Ho tro ca public_payload_example lan sinh tham so hoa theo sub_modes[] (co kiem dinh constraints[] qua vm).
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { compileLesson } = require('./lesson-compiler.cjs');

const ROOT_DIR = path.resolve(__dirname, '..');
const SPECS_DIR = path.join(ROOT_DIR, 'schemas', 'specs');
const GUARDRAILS_PATH = path.join(SPECS_DIR, 'global_grade2_guardrails.json');

const LEGACY_ARCHETYPE_BY_ROUTE = Object.freeze({
  'mental': 'mental_blank',
  'vertical': 'vertical_calc',
  'missing_digit': 'missing_digit',
  'matching': 'matching_pairs',
  'choice': 'multiple_choice',
  'drag_sort': 'drag_sort',
  'comparison': 'comparison_sign',
  'word_problem': 'word_problem'
});

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function loadAllSpecs() {
  const guardrails = JSON.parse(fs.readFileSync(GUARDRAILS_PATH, 'utf8'));
  const specs = [];
  const variantIndex = new Map();
  for (let g = 1; g <= 12; g++) {
    const file = path.join(SPECS_DIR, `d${String(g).padStart(2, '0')}_spec.json`);
    if (!fs.existsSync(file)) continue;
    const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
    specs.push(spec);
    for (const v of (spec.variants || [])) {
      variantIndex.set(v.variant_id, { spec, variant: v });
    }
  }
  return { guardrails, specs, variantIndex };
}

function parseKvMap(str) {
  const out = {};
  for (const part of String(str || '').split(',')) {
    const idx = part.indexOf(':');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function buildTtsText(rawText, ttsRules = []) {
  let out = String(rawText || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const singleUnits = new Set(['m', 'l']);
  for (const rule of (Array.isArray(ttsRules) ? ttsRules : [])) {
    const sym = String(rule.symbol || '');
    const readAs = String(rule.read_as || '');
    if (!sym || !readAs) continue;
    if (singleUnits.has(sym) || /^[A-Za-z]+$/.test(sym)) {
      const re = new RegExp(`(?<=\\d\\s)${escapeRegExp(sym)}(?![\\p{L}\\d])`, 'gu');
      out = out.replace(re, readAs);
    } else {
      out = out.split(sym).join(` ${readAs} `);
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function parseBinaryExpr(expr) {
  const m = String(expr || '').match(/(\d+)\s*([+\-×*:/÷])\s*(\d+)/);
  if (!m) return null;
  const opRaw = m[2];
  const op = opRaw === '*' ? '×' : (opRaw === '/' || opRaw === '÷' ? ':' : opRaw);
  return { n1: Number(m[1]), op, n2: Number(m[3]) };
}

function parseEquationAnswer(ansStr) {
  const m = String(ansStr || '').match(/^\s*(\d+)\s*([+\-×*:/÷])\s*(\d+)\s*=\s*(\d+)\s*$/);
  if (!m) return null;
  const opRaw = m[2];
  const op = opRaw === '*' ? '×' : (opRaw === '/' || opRaw === '÷' ? ':' : opRaw);
  return { n1: Number(m[1]), op, n2: Number(m[3]), result: m[4] };
}

function evalJsExpr(expr, ctx) {
  const sandbox = Object.assign(
    { Number, String, Boolean, Math, Array, Object, parseInt, parseFloat, isNaN, isFinite },
    ctx || {}
  );
  return vm.runInNewContext(`(${expr})`, sandbox, { timeout: 500 });
}

function fillTemplate(tpl, params) {
  return String(tpl || '').replace(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (full, key) => {
    return Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : full;
  });
}

function resolveDerivedParams(paramSchema, inputParams) {
  const out = Object.assign({}, inputParams);
  if (!paramSchema || typeof paramSchema !== 'object') return out;
  for (const [k, def] of Object.entries(paramSchema)) {
    if (out[k] !== undefined) continue;
    if (def && typeof def === 'object' && !Array.isArray(def) && typeof def.derived === 'string') {
      out[k] = evalJsExpr(def.derived, out);
    } else if (Array.isArray(def) && def.length === 1) {
      out[k] = def[0];
    } else if (typeof def === 'number' || typeof def === 'string') {
      out[k] = def;
    }
  }
  return out;
}

function verifySubModeConstraints(spec, variant, subMode, params) {
  const gr = variant.generator_rules || {};
  const mode = subMode ? subMode.mode_id : '';
  const semester = (subMode && subMode.semester_lock)
    || gr.semester_lock
    || ((spec.meta && Array.isArray(spec.meta.semesters) && spec.meta.semesters.length === 1) ? spec.meta.semesters[0] : 'HK1');
  for (const c of (gr.constraints || [])) {
    const ok = Boolean(evalJsExpr(c, { mode, semester, params }));
    if (!ok) {
      throw new Error(`Vi pham constraint tai ${variant.variant_id}.${mode}: "${c}" voi params=${JSON.stringify(params)}`);
    }
  }
  return { mode, semester };
}

function buildFromSubMode(spec, variant, opts) {
  const rr = variant.renderer_routing || {};
  const archetype = LEGACY_ARCHETYPE_BY_ROUTE[rr.question_type];
  const gr = variant.generator_rules || {};
  const subModes = Array.isArray(gr.sub_modes) ? gr.sub_modes : [];
  const sm = subModes.find(s => s.mode_id === opts.modeId);
  if (!sm) {
    throw new Error(`Khong tim thay sub_mode '${opts.modeId}' trong ${variant.variant_id}`);
  }
  const mergedSchema = Object.assign({}, gr.params || {}, sm.params || {});
  const params = resolveDerivedParams(mergedSchema, opts.params || {});
  const { mode, semester } = verifySubModeConstraints(spec, variant, sm, params);
  const rawAnswer = String(evalJsExpr(sm.answer_formula, { mode, semester, params, solution: opts.solution || {} })).trim();
  const promptText = opts.promptOverride || fillTemplate(sm.prompt_template, params);
  const ttsRules = spec.tts_rules || [];
  const level = String(opts.level || variant.level || 'LV1').toUpperCase();
  const qid = opts.questionId || `${opts.lessonId || 'sample'}_${level.toLowerCase()}_${variant.variant_id.toLowerCase()}`;
  const sectionId = opts.sectionId || `${opts.lessonId || 'sample'}_${level.toLowerCase()}_sec1`;

  const base = {
    question_id: qid,
    level,
    section_id: sectionId,
    archetype,
    order: Number(opts.order || 1),
    label: opts.label !== undefined ? opts.label : '',
    theme: opts.theme || 'blue',
    prompt: promptText,
    tts: buildTtsText(promptText, ttsRules),
    solution_prompt: opts.solutionPrompt || String((variant.grading_spec || {}).solution_prompt_template || '').trim(),
    metadata_json: {
      spec_source: `${spec.meta.group_id}:${variant.variant_id}`,
      spec_mode: mode,
      spec_semester: semester,
      spec_schema: spec.schema_version,
      spec_params: params
    }
  };

  if (archetype === 'mental_blank') {
    const parsed = parseBinaryExpr(promptText) || (
      params.a !== undefined && params.b !== undefined && params.op
        ? { n1: Number(params.a), op: String(params.op), n2: Number(params.b) }
        : null
    );
    if (!parsed) throw new Error(`${variant.variant_id}.${mode}: khong tach duoc n1 op n2`);
    return {
      ...base,
      n1: parsed.n1,
      op: parsed.op,
      n2: parsed.n2,
      answer: rawAnswer,
      unit: String(params.unit || params.unit_label || opts.unit || ''),
      group: opts.group || 'Tính nhẩm'
    };
  }

  if (archetype === 'word_problem') {
    const eq = parseEquationAnswer(rawAnswer);
    if (!eq) throw new Error(`${variant.variant_id}.${mode}: answer_formula '${rawAnswer}' khong dung dang n1 op n2 = res`);
    const unit = String(params.unit || opts.unit || (variant.grading_spec || {}).unit || '');
    return {
      ...base,
      label: opts.label || 'Bài 1',
      summary: opts.summary || '',
      solution_prompt: opts.statementLabel || opts.solutionPrompt || 'Câu trả lời là:',
      n1: eq.n1,
      op: eq.op,
      n2: eq.n2,
      answer: eq.result,
      unit
    };
  }

  if (archetype === 'multiple_choice') {
    const rawOpts = Array.isArray(opts.options) ? opts.options : null;
    if (!rawOpts || rawOpts.length < 2 || rawOpts.length > 3) {
      throw new Error(`${variant.variant_id}.${mode}: sinh D4 theo sub_mode can truyen opts.options gom 2-3 lua chon`);
    }
    const cleanOpts = rawOpts.map((o, idx) => ({
      id: String(o.id || ['A', 'B', 'C'][idx]),
      text: String(o.text || o.label || '')
    }));
    const matchOpt = rawOpts.find(o => String(o.id) === rawAnswer || String(o.val) === rawAnswer || String(o.text || o.label) === rawAnswer);
    if (!matchOpt) {
      throw new Error(`${variant.variant_id}.${mode}: dap an '${rawAnswer}' khong khop options`);
    }
    const ansId = String(matchOpt.id || ['A', 'B', 'C'][rawOpts.indexOf(matchOpt)]);
    return {
      ...base,
      choice_prompt: opts.choicePrompt || 'Chọn đáp án đúng:',
      options: cleanOpts,
      answer: ansId
    };
  }

  throw new Error(`${variant.variant_id}.${mode}: chua ho tro sinh sub_mode cho archetype '${archetype}'`);
}


function buildD1MultiQuestion(spec, variant, opts = {}) {
  const rr = variant.renderer_routing || {};
  const pp = opts.publicVariantOverride || variant.public_payload_example;
  if (!pp || typeof pp !== 'object') {
    throw new Error(`${variant.variant_id}: thieu public_payload_example cho D1_MULTI_V1`);
  }
  const gs = variant.grading_spec || {};
  const ttsRules = spec.tts_rules || [];
  const level = String(opts.level || variant.level || 'LV1').toUpperCase();
  const lessonId = opts.lessonId || 'sample';
  const qid = opts.questionId || `${lessonId}_${level.toLowerCase()}_${variant.variant_id.toLowerCase()}`;
  const sectionId = opts.sectionId || `${lessonId}_${level.toLowerCase()}_sec1`;
  const promptText = String(opts.promptOverride || pp.prompt || variant.prompt_template || '').trim();
  const pv = JSON.parse(JSON.stringify(pp));
  if (!pv.schema) pv.schema = 'D1_MULTI_V1';
  if (!pv.templateId && rr.template_id) pv.templateId = rr.template_id;
  if (!pv.variantId) pv.variantId = variant.variant_id;
  pv.prompt = promptText;

  return {
    question_id: qid,
    level,
    section_id: sectionId,
    archetype: 'd1_multi',
    skill_id: opts.skillId || `${lessonId.toUpperCase()}_D1_${String(pv.templateId || 'MULTI').toUpperCase()}`,
    order: Number(opts.order || 1),
    label: opts.label !== undefined ? opts.label : '',
    theme: opts.theme || 'blue',
    prompt: promptText,
    tts: buildTtsText(promptText, ttsRules),
    answer: String(opts.answerOverride !== undefined ? opts.answerOverride : (gs.answer_example || '')).trim(),
    solution_prompt: String(opts.solutionPrompt || gs.solution_prompt_template || '').trim(),
    public_variant: pv,
    metadata_json: {
      spec_source: `${spec.meta.group_id}:${variant.variant_id}`,
      spec_strategy: rr.strategy,
      spec_template: pv.templateId,
      spec_mode: opts.modeId || variant.example_mode_id || (pv.data && pv.data.mode) || 'DEFAULT',
      spec_schema: spec.schema_version
    }
  };
}

function buildAuthoringQuestion(spec, variant, opts = {}) {
  const rr = variant.renderer_routing || {};
  if (rr.strategy === 'REUSE_D1' || rr.strategy === 'NEW_D1_WIDGET') {
    return buildD1MultiQuestion(spec, variant, opts);
  }
  if (rr.strategy !== 'REUSE_LEGACY') {
    throw new Error(`Bridge v1.2 chua ho tro strategy ${rr.strategy} tai ${variant.variant_id}`);
  }
  const qtype = rr.question_type;
  const archetype = LEGACY_ARCHETYPE_BY_ROUTE[qtype];
  if (!archetype) {
    throw new Error(`Chua ho tro question_type '${qtype}' tai ${variant.variant_id}`);
  }

  // Nhanh sinh tham so hoa theo sub_mode
  if (opts.modeId && opts.params) {
    return buildFromSubMode(spec, variant, opts);
  }

  const pp = variant.public_payload_example || {};
  const gs = variant.grading_spec || {};
  const ttsRules = spec.tts_rules || [];

  const level = String(opts.level || variant.level || 'LV1').toUpperCase();
  const qid = opts.questionId || `${opts.lessonId || 'sample'}_${level.toLowerCase()}_${variant.variant_id.toLowerCase()}`;
  const sectionId = opts.sectionId || `${opts.lessonId || 'sample'}_${level.toLowerCase()}_sec1`;
  const order = Number(opts.order || 1);
  const theme = opts.theme || 'blue';
  const basePrompt = String(pp.prompt || variant.prompt_template || '').trim();

  const base = {
    question_id: qid,
    level,
    section_id: sectionId,
    archetype,
    order,
    label: opts.label !== undefined ? opts.label : '',
    theme,
    prompt: basePrompt,
    tts: buildTtsText(basePrompt, ttsRules),
    solution_prompt: String(gs.solution_prompt_template || '').trim(),
    metadata_json: {
      spec_source: `${spec.meta.group_id}:${variant.variant_id}`,
      spec_mode: variant.example_mode_id || 'DEFAULT',
      spec_schema: spec.schema_version
    }
  };

  if (archetype === 'mental_blank') {
    const parsed = parseBinaryExpr(pp.expression || basePrompt);
    if (!parsed) throw new Error(`${variant.variant_id}: khong tach duoc n1 op n2 tu "${pp.expression || basePrompt}"`);
    return {
      ...base,
      n1: parsed.n1,
      op: parsed.op,
      n2: parsed.n2,
      answer: String(gs.answer_example || '').trim(),
      unit: String(pp.unit || gs.unit || ''),
      group: opts.group || 'Tính nhẩm'
    };
  }

  if (archetype === 'vertical_calc') {
    const items = Array.isArray(pp.items) ? pp.items : [];
    const idx = Number(opts.itemIndex || 0);
    const it = items[idx];
    if (!it || it.top === undefined || it.bottom === undefined) {
      throw new Error(`${variant.variant_id}: thieu items[${idx}] hop le cho vertical_calc`);
    }
    const ansMap = parseKvMap(gs.answer_example);
    const ansVal = ansMap[it.slotId] ?? String(it.op === '-' ? (it.top - it.bottom) : (it.top + it.bottom));
    const vPrompt = `Đặt tính rồi tính: ${it.top} ${it.op} ${it.bottom}`;
    return {
      ...base,
      prompt: vPrompt,
      tts: buildTtsText(vPrompt, ttsRules),
      n1: Number(it.top),
      op: String(it.op),
      n2: Number(it.bottom),
      answer: String(ansVal).trim()
    };
  }

  if (archetype === 'missing_digit') {
    const rows = Array.isArray(pp.rows) ? pp.rows : [];
    const blanks = Array.isArray(pp.blanks) ? pp.blanks : [];
    if (rows.length !== 3 || !blanks.length) {
      throw new Error(`${variant.variant_id}: missing_digit thieu rows(3) hoac blanks`);
    }
    const ansMap = parseKvMap(gs.answer_example);
    const blankByPos = new Map(blanks.map(b => [`${b.row}:${b.col}`, b]));
    const width = Math.max(...rows.map(r => String(r).length));
    const puzzle = rows.map((r, rIdx) => {
      const padded = String(r).padStart(width, ' ');
      const offset = width - String(r).length;
      return padded.split('').map((ch, cIdx) => {
        if (ch === ' ') return '';
        if (ch === '?') {
          const origCol = cIdx - offset;
          const b = blankByPos.get(`${rIdx}:${origCol}`);
          if (!b || ansMap[b.id] === undefined) {
            throw new Error(`${variant.variant_id}: thieu dap an cho blank tai (${rIdx},${origCol})`);
          }
          return { ans: Number(ansMap[b.id]) };
        }
        return ch;
      });
    });
    return { ...base, op: String(pp.op || '+'), puzzle, answer: String(gs.answer_example || '').trim() };
  }

  if (archetype === 'matching_pairs') {
    const leftItems = Array.isArray(pp.leftItems) ? pp.leftItems : [];
    const rightItems = Array.isArray(pp.rightItems) ? pp.rightItems : [];
    if (String(pp.mappingMode || 'ONE_TO_ONE') === 'MANY_TO_ONE') {
      throw new Error(`${variant.variant_id}: D3 runtime hien chi ho tro SINGLE_RELATION`);
    }
    return {
      ...base,
      relation_mode: 'SINGLE_RELATION',
      left: leftItems.map(it => ({ id: String(it.id), text: String(it.label || '') })),
      right: rightItems.map(it => ({ id: String(it.id), text: String(it.label || '') })),
      answer: String(gs.answer_example || '').trim()
    };
  }

  if (archetype === 'multiple_choice') {
    const rawOpts = Array.isArray(pp.options) ? pp.options : [];
    const ansId = String(gs.answer_example || '').trim();
    const correctOpt = rawOpts.find(o => String(o.id) === ansId);
    if (!correctOpt) throw new Error(`${variant.variant_id}: answer_example '${ansId}' khong khop options`);
    let kept = rawOpts.slice();
    if (kept.length > 3) {
      const distractors = rawOpts.filter(o => String(o.id) !== ansId).slice(0, 2);
      const keepSet = new Set([String(correctOpt.id), ...distractors.map(d => String(d.id))]);
      kept = rawOpts.filter(o => keepSet.has(String(o.id)));
    }
    const newIds = ['A', 'B', 'C'];
    let mappedAnswer = '';
    const options = kept.map((o, i) => {
      const nid = newIds[i] || String(o.id);
      if (String(o.id) === ansId) mappedAnswer = nid;
      return { id: nid, text: String(o.label || '') };
    });
    return { ...base, choice_prompt: opts.choicePrompt || 'Chọn đáp án đúng:', options, answer: mappedAnswer };
  }

  if (archetype === 'drag_sort') {
    const specMode = String(pp.mode || 'SORT_ORDER').toUpperCase();
    const items = (Array.isArray(pp.items) ? pp.items : []).map(it => ({
      id: String(it.id),
      label: String(it.label || '')
    }));
    if (specMode === 'SORT_ORDER') {
      return { ...base, mode: 'ORDER', items, answer: String(gs.answer_example || '').trim() };
    }
    if (specMode === 'CATEGORY_BUCKETS') {
      const buckets = Array.isArray(pp.buckets) ? pp.buckets : [];
      const groups = buckets.map(b => ({ id: String(b.id), label: String(b.label || '') }));
      const itemToBucket = parseKvMap(gs.answer_example);
      const byGroup = new Map(groups.map(g => [g.id, []]));
      for (const it of items) {
        const bId = itemToBucket[it.id];
        if (!bId || !byGroup.has(bId)) {
          throw new Error(`${variant.variant_id}: item '${it.id}' khong co bucket hop le`);
        }
        byGroup.get(bId).push(it.id);
      }
      return {
        ...base,
        mode: 'SORT',
        items,
        groups,
        answer: groups.map(g => `${g.id}:${byGroup.get(g.id).join('+')}`).join(',')
      };
    }
    throw new Error(`${variant.variant_id}: drag_sort mode '${specMode}' chua duoc ho tro`);
  }

  if (archetype === 'comparison_sign') {
    const rows = (Array.isArray(pp.rows) ? pp.rows : []).map(r => ({
      id: String(r.id),
      left: typeof r.left === 'object' ? r.left : { type: 'MATH', text: String(r.left ?? '') },
      right: typeof r.right === 'object' ? r.right : { type: 'MATH', text: String(r.right ?? '') }
    }));
    return { ...base, rows, answer: String(gs.answer_example || '').trim() };
  }

  if (archetype === 'word_problem') {
    const eq = parseEquationAnswer(gs.answer_example);
    if (!eq) throw new Error(`${variant.variant_id}: khong tach duoc phuong trinh tu '${gs.answer_example}'`);
    const story = String(pp.story || basePrompt).trim();
    const summary = Array.isArray(pp.summaryLines) ? pp.summaryLines.join(' | ') : String(pp.summary || '').trim();
    return {
      ...base,
      label: opts.label || 'Bài 1',
      prompt: story,
      tts: buildTtsText(story, ttsRules),
      summary,
      solution_prompt: String(pp.statementLabel || gs.solution_prompt_template || '').trim(),
      n1: eq.n1,
      op: eq.op,
      n2: eq.n2,
      answer: eq.result,
      unit: String(pp.unit || gs.unit || '')
    };
  }

  throw new Error(`Chua ho tro archetype '${archetype}'`);
}

function runSelfTest() {
  const { variantIndex } = loadAllSpecs();
  const sampleCases = [
    { id: 'D04_02', level: 'LV1', sec: 'test_lv1_s1', title: 'Tính nhẩm' },
    { id: 'D03_01', level: 'LV1', sec: 'test_lv1_s2', title: 'Đặt tính rồi tính' },
    { id: 'D05_13', level: 'LV1', sec: 'test_lv1_s3', title: 'Điền chữ số ẩn' },
    { id: 'D01_01', level: 'LV1', sec: 'test_lv1_s4', title: 'Nối cặp' },
    { id: 'D06_05', level: 'LV2', sec: 'test_lv2_s1', title: 'Trắc nghiệm' },
    { id: 'D02_22', level: 'LV2', sec: 'test_lv2_s2', title: 'Sắp xếp thứ tự' },
    { id: 'D02_30', level: 'LV2', sec: 'test_lv2_s3', title: 'Phân loại nhóm' },
    { id: 'D02_20', level: 'LV2', sec: 'test_lv2_s4', title: 'So sánh' },
    { id: 'D11_02', level: 'LV3', sec: 'test_lv3_s1', title: 'Giải toán có lời văn' },
    // 2 ca sinh tham so hoa theo sub_mode HK1 tu bien the 2 hoc ky
    {
      id: 'D09_04', level: 'LV2', sec: 'test_lv2_s5', title: 'Tính nhẩm kg (sub_mode HK1)',
      modeId: 'HK1_ADD_SUB_KG_L',
      params: { a: 18, b: 9, op: '+', unit: 'kg' }
    },
    {
      id: 'D11_06', level: 'LV2', sec: 'test_lv2_s6', title: 'So sánh cân nặng (sub_mode HK1)',
      modeId: 'COMPARE_MEAS_WEIGHT_HK1',
      params: { larger_entity: 'Bao gạo tẻ', smaller_entity: 'Bao gạo nếp', larger_val: 45, smaller_val: 28, unit: 'kg' },
      summary: 'Bao gạo tẻ: 45 kg | Bao gạo nếp: 28 kg | Nặng hơn: ... kg?',
      statementLabel: 'Bao gạo tẻ nặng hơn bao gạo nếp số ki-lô-gam là:'
    },
    { id: 'D02_01', level: 'LV1', sec: 'test_lv1_s5', title: 'Tia số (REUSE_D1)' },
    { id: 'D02_11', level: 'LV2', sec: 'test_lv2_s7', title: 'Bảng liền trước liền sau (NEW_D1_WIDGET)' }
  ];

  const sections = sampleCases.map(c => ({ section_id: c.sec, section_title: c.title }));
  const questions = sampleCases.map((c, idx) => {
    const entry = variantIndex.get(c.id);
    if (!entry) throw new Error(`Self-test khong tim thay variant ${c.id}`);
    return buildAuthoringQuestion(entry.spec, entry.variant, {
      lessonId: 'toan_bridge_test',
      level: c.level,
      sectionId: c.sec,
      order: idx + 1,
      modeId: c.modeId,
      params: c.params,
      summary: c.summary,
      statementLabel: c.statementLabel
    });
  });

  const compiled = compileLesson({
    lesson_id: 'toan_bridge_test',
    title: 'Bridge v1.1 Self-Test',
    sections,
    questions
  });

  if (compiled.rows.length !== sampleCases.length) {
    throw new Error(`Expected ${sampleCases.length} compiled rows, got ${compiled.rows.length}`);
  }
  const d4Row = compiled.rows.find(r => r.type === 'choice');
  if (!d4Row || /"val"\s*:/.test(d4Row.public_variant_json)) {
    throw new Error('Zero-Leak fail: D4 public_variant_json van chua truong val!');
  }
  const smMental = compiled.rows.find(r => r.question_id.includes('d09_04'));
  if (!smMental || smMental.answer !== '27' || smMental.unit !== 'kg') {
    throw new Error(`sub_mode D09_04 HK1 loi: ${JSON.stringify(smMental)}`);
  }
  const smWord = compiled.rows.find(r => r.question_id.includes('d11_06'));
  if (!smWord || smWord.answer !== '17' || smWord.op !== '-' || smWord.unit !== 'kg') {
    throw new Error(`sub_mode D11_06 HK1 loi: ${JSON.stringify(smWord)}`);
  }

  console.log(`[PASS] SPEC-TO-AUTHORING BRIDGE v1.2 SELF-TEST (${compiled.rows.length}/13 cases compiled clean, ${compiled.renderer_policies.length} policies):`);
  for (const r of compiled.rows) {
    console.log(`  - ${r.question_id} | type=${r.type} | renderer=${r.renderer_id || 'legacy'} | answer=${r.answer} ${r.unit || ''}`.trimEnd());
  }
}

function listVariants(args) {
  const { specs } = loadAllSpecs();
  const semFilter = args.semester ? String(args.semester).toUpperCase() : null;
  const lessonFilter = args.lesson ? String(args.lesson).trim() : null;
  let count = 0;
  for (const spec of specs) {
    if (semFilter && !(spec.meta.semesters || []).includes(semFilter)) continue;
    if (lessonFilter && !(spec.meta.lessons || []).includes(lessonFilter)) continue;
    for (const v of (spec.variants || [])) {
      const rr = v.renderer_routing || {};
      if (rr.strategy !== 'REUSE_LEGACY') continue;
      if (!LEGACY_ARCHETYPE_BY_ROUTE[rr.question_type]) continue;
      const gr = v.generator_rules || {};
      if (semFilter === 'HK1' && gr.semester_lock === 'HK2') continue;
      if (semFilter === 'HK2' && gr.semester_lock === 'HK1') continue;
      count++;
      console.log(`  ${v.variant_id} | ${v.level} | ${rr.renderer_id || rr.question_type} -> ${LEGACY_ARCHETYPE_BY_ROUTE[rr.question_type]} | ${v.name}`);
    }
  }
  console.log(`Tong bien the tuong thich Bridge v1.1: ${count}`);
}

function parseCliArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        out[k] = next;
        i++;
      } else {
        out[k] = true;
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

if (require.main === module) {
  const args = parseCliArgs(process.argv.slice(2));
  if (args['self-test']) {
    runSelfTest();
  } else if (args.list) {
    listVariants(args);
  } else if (args.emit) {
    const { variantIndex } = loadAllSpecs();
    const entry = variantIndex.get(args.emit);
    if (!entry) throw new Error(`Khong tim thay variant_id '${args.emit}'`);
    const q = buildAuthoringQuestion(entry.spec, entry.variant, {
      lessonId: args['lesson-id'] || 'toan_sample',
      questionId: args['question-id'],
      level: args.level,
      sectionId: args['section-id'],
      order: args.order,
      theme: args.theme,
      itemIndex: args['item-index'],
      modeId: args.mode,
      params: args.params ? JSON.parse(args.params) : undefined
    });
    console.log(JSON.stringify(q, null, 2));
  } else {
    console.log('Usage:');
    console.log('  node tools/spec-to-authoring.cjs --self-test');
    console.log('  node tools/spec-to-authoring.cjs --list [--semester HK1|HK2] [--lesson toan_b15]');
    console.log('  node tools/spec-to-authoring.cjs --emit <VARIANT_ID> [--mode <MODE_ID> --params <JSON>]');
  }
}

module.exports = {
  loadAllSpecs,
  buildAuthoringQuestion,
  buildTtsText
};
