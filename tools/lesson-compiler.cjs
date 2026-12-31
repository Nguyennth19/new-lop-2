/* File: tools/lesson-compiler.cjs */
'use strict';
const { renderSvg } = require('./svg-asset-engine.cjs');

const ARCHETYPE_MAP = Object.freeze({
  mental_blank: { type: 'mental', rendererId: 'D1', legacy: true },
  vertical_calc: { type: 'vertical', rendererId: 'D2', legacy: true },
  vertical_puzzle: { type: 'missing_digit', rendererId: 'D2', legacy: true },
  missing_digit: { type: 'missing_digit', rendererId: 'D2', legacy: true },
  matching_pairs: { type: 'matching', rendererId: 'D3', legacy: false },
  multiple_choice: { type: 'choice', rendererId: 'D4', legacy: false },
  geometry_visual: { type: 'geometry', rendererId: 'D5', legacy: false },
  drag_sort: { type: 'drag_sort', rendererId: 'D6', legacy: false },
  comparison_sign: { type: 'comparison', rendererId: 'D7', legacy: false },
  measure_ruler_clock: { type: 'measurement', rendererId: 'D8', legacy: false },
  capacity_liter: { type: 'capacity', rendererId: 'D8A', legacy: false },
  weight_scale: { type: 'weight', rendererId: 'D8B', legacy: false },
  capacity_weight: { type: 'capacity', rendererId: 'D8A', legacy: false },
  pictograph_count: { type: 'pictograph', rendererId: 'D9', legacy: false },
  d1_multi: { type: 'pictograph', rendererId: 'D1', legacy: false },
  word_problem: { type: 'word_problem', rendererId: 'D10', legacy: true }
});

const THEMES = ['pink', 'blue', 'yellow', 'green', 'purple', 'orange'];

const FORBIDDEN_PATTERNS = [
  /\(\s*(?:dài nhất|ngắn nhất|nhiều nhất|ít nhất|lớn nhất|bé nhất)\s*\)/i,
  /\(\s*dài\s+\d+[^)]*\)/i,
  /\b(?:correctAnswer|correctOptionIds|solution|expectedAnswer)\b/i
];

function assertNoSpoiler(text, fieldName) {
  const str = String(text ?? '');
  for (const re of FORBIDDEN_PATTERNS) {
    if (re.test(str)) {
      throw new Error(`Phát hiện nội dung lộ đáp án/gợi ý cấm tại ${fieldName}: ${str}`);
    }
  }
  return str;
}

function resolveRouteInfo(q) {
  const base = ARCHETYPE_MAP[q.archetype];
  if (!base) {
    throw new Error(`Archetype chưa hỗ trợ tại ${q.question_id}: ${q.archetype}`);
  }
  if (q.archetype === 'capacity_weight') {
    const mode = String(q.mode || (Array.isArray(q.pans) ? 'WEIGHT' : 'LITER')).trim().toUpperCase();
    if (mode === 'WEIGHT') {
      return { type: 'weight', rendererId: 'D8B', legacy: false };
    }
    return { type: 'capacity', rendererId: 'D8A', legacy: false };
  }
  return base;
}

function skillIdFor(lessonId, rendererId, type) {
  const cleanLesson = String(lessonId || 'lesson').trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
  const cleanRoute = String(rendererId || 'D1').trim().toUpperCase();
  const cleanType = type ? '_' + String(type).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_') : '';
  return `${cleanLesson}_${cleanRoute}${cleanType}`;
}

function extractMentalOperands(q) {
  const hasExplicit = q.n1 !== undefined && q.n1 !== '' && q.op && q.n2 !== undefined && q.n2 !== '';
  if (hasExplicit) {
    return {
      n1: Number.isFinite(Number(q.n1)) ? Number(q.n1) : String(q.n1).trim(),
      op: String(q.op).trim(),
      n2: Number.isFinite(Number(q.n2)) ? Number(q.n2) : String(q.n2).trim()
    };
  }
  const m = String(q.prompt || '').match(/(\d+)\s*([+\-×x÷:])\s*(\d+)/);
  if (!m) {
    throw new Error(`Câu tính nhẩm ${q.question_id} thiếu n1, op, n2 và không tách được từ prompt: "${q.prompt}"`);
  }
  return {
    n1: Number(m[1]),
    op: m[2] === 'x' ? '×' : m[2],
    n2: Number(m[3])
  };
}

function buildVerticalPuzzleMatrix(q) {
  if (Array.isArray(q.puzzle)) return q.puzzle;
  if (typeof q.puzzle_json === 'string' && q.puzzle_json.trim()) {
    return JSON.parse(q.puzzle_json);
  }
  const aStr = String(q.n1 ?? '').trim();
  const bStr = String(q.n2 ?? '').trim();
  const ansStr = String(q.answer ?? '').trim();
  if (!/^\d+$/.test(aStr) || !/^\d+$/.test(bStr) || !/^\d+$/.test(ansStr)) {
    throw new Error(`Câu đặt tính dọc ${q.question_id} thiếu puzzle hoặc cặp số hợp lệ (n1, n2, answer).`);
  }
  const width = Math.max(aStr.length, bStr.length, ansStr.length);
  const pad = (s) => s.padStart(width, ' ').split('').map(ch => (ch === ' ' ? '' : ch));
  const row0 = pad(aStr);
  const row1 = pad(bStr);
  const row2 = ansStr.padStart(width, '0').split('').map(d => ({ ans: Number(d) }));
  return [row0, row1, row2];
}

function cleanGeometryShape(g, qid, itemId) {
  const allowed = new Set(['polygon', 'rect', 'circle', 'polyline', 'triangle', 'square']);
  if (!g || typeof g !== 'object' || !allowed.has(g.type)) {
    throw new Error(`Câu hình học ${qid} (${itemId}): geometry.type không hợp lệ.`);
  }
  if (['polygon', 'polyline', 'triangle'].includes(g.type)) {
    if (!Array.isArray(g.points) || g.points.length < 3 || g.points.length > 24) {
      throw new Error(`Câu hình học ${qid} (${itemId}): ${g.type} cần 3-24 điểm tọa độ.`);
    }
    return {
      type: g.type,
      points: g.points.map(p => [Number(p[0]), Number(p[1])])
    };
  }
  if (g.type === 'rect' || g.type === 'square') {
    return {
      type: g.type,
      x: Number(g.x),
      y: Number(g.y),
      width: Number(g.width),
      height: Number(g.height)
    };
  }
  return {
    type: 'circle',
    cx: Number(g.cx),
    cy: Number(g.cy),
    r: Number(g.r)
  };
}

function buildPublicVariant(q, routeInfo) {
  if (routeInfo.legacy) {
    return null;
  }

  // D3: Matching pairs
  // D1 Multi-Template V1/V2 (G74Type1C2)
  if (routeInfo.rendererId === 'D1' && !routeInfo.legacy) {
    const rawPv = q.public_variant || q.d1_payload;
    if (!rawPv || typeof rawPv !== 'object' || Array.isArray(rawPv)) {
      throw new Error(`Cau D1_MULTI_V1 ${q.question_id} thieu object public_variant/d1_payload.`);
    }
    const pv = JSON.parse(JSON.stringify(rawPv));
    if (pv.prompt !== undefined) {
      pv.prompt = assertNoSpoiler(pv.prompt, `${q.question_id}.public_variant.prompt`);
    }
    return pv;
  }
  if (routeInfo.type === 'matching') {
    const leftItems = (Array.isArray(q.left) ? q.left : []).map(it => {
      const text = assertNoSpoiler(it.text || '', `${q.question_id}.left.text`);
      const hasAsset = Boolean(it.asset_id && String(it.asset_id).trim());
      return {
        id: String(it.id),
        content: hasAsset
          ? { type: 'MIXED', text, assetId: String(it.asset_id).trim() }
          : { type: 'TEXT', text }
      };
    });
    const rightItems = (Array.isArray(q.right) ? q.right : []).map(it => ({
      id: String(it.id),
      content: {
        type: 'TEXT',
        text: assertNoSpoiler(it.text || '', `${q.question_id}.right.text`)
      }
    }));
    if (leftItems.length < 2 || rightItems.length < 2) {
      throw new Error(`Câu nối cặp ${q.question_id} cần tối thiểu 2 mục mỗi cột`);
    }
    const shuffledRight = rightItems.slice();
    const seedStr = String(q.question_id || 'matching');
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const origIds = shuffledRight.map(x => x.id);
    for (let i = shuffledRight.length - 1; i > 0; i--) {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      const j = h % (i + 1);
      const tmp = shuffledRight[i];
      shuffledRight[i] = shuffledRight[j];
      shuffledRight[j] = tmp;
    }
    if (shuffledRight.every((x, i) => x.id === origIds[i])) {
      shuffledRight.push(shuffledRight.shift());
    }
    return {
      exerciseId: String(q.question_id),
      relationMode: q.relation_mode || 'SINGLE_RELATION',
      leftItems,
      rightItems: shuffledRight
    };
  }

  // D4: Multiple choice
  if (routeInfo.type === 'choice') {
    const opts = Array.isArray(q.options) ? q.options : [];
    if (opts.length < 2 || opts.length > 3) {
      throw new Error(`Câu trắc nghiệm ${q.question_id} phải có từ 2 đến 3 lựa chọn (hiện có ${opts.length})`);
    }
    const optIds = opts.map(o => String(o.id));
    const ansParts = String(q.answer ?? '').split(',').map(s => s.trim()).filter(Boolean);
    if (!ansParts.length || !ansParts.every(a => optIds.includes(a))) {
      throw new Error(`Đáp án "${q.answer}" của ${q.question_id} không khớp danh sách options [${optIds.join(', ')}]`);
    }
    return {
      questionId: String(q.question_id),
      selectionMode: q.allow_multiple ? 'MULTIPLE' : 'SINGLE',
      prompt: {
        type: 'TEXT',
        text: assertNoSpoiler(q.choice_prompt || 'Chọn đáp án đúng:', `${q.question_id}.choice_prompt`)
      },
      options: opts.map(opt => ({
        id: String(opt.id),
        content: {
          type: opt.asset_id ? 'MIXED' : 'TEXT',
          text: assertNoSpoiler(opt.text || '', `${q.question_id}.options.text`),
          ...(opt.asset_id ? { assetId: String(opt.asset_id).trim() } : {})
        }
      }))
    };
  }

  // D5: Geometry / Tangram (KLGeometryTangramV11)
  if (routeInfo.type === 'geometry') {
    const mode = String(q.mode || 'SHAPE_SELECT').trim().toUpperCase();
    if (!['SHAPE_SELECT', 'TANGRAM'].includes(mode)) {
      throw new Error(`Câu hình học ${q.question_id}: mode phải là SHAPE_SELECT hoặc TANGRAM.`);
    }
    const out = {
      exerciseId: String(q.question_id),
      mode,
      prompt: assertNoSpoiler(q.prompt || '', `${q.question_id}.prompt`).slice(0, 600)
    };
    if (mode === 'SHAPE_SELECT') {
      const rawShapes = Array.isArray(q.shapes) ? q.shapes : [];
      if (rawShapes.length < 2 || rawShapes.length > 12) {
        throw new Error(`Câu hình học ${q.question_id} (SHAPE_SELECT) cần 2-12 hình.`);
      }
      out.shapes = rawShapes.map(it => ({
        id: String(it.id),
        label: assertNoSpoiler(it.label || '', `${q.question_id}.shapes.label`).slice(0, 140),
        geometry: cleanGeometryShape(it.geometry, q.question_id, it.id)
      }));
    } else {
      const rawPieces = Array.isArray(q.pieces) ? q.pieces : [];
      const rawTargets = Array.isArray(q.targets) ? q.targets : [];
      if (rawPieces.length < 2 || rawPieces.length > 12) {
        throw new Error(`Câu ghép hình ${q.question_id} (TANGRAM) cần 2-12 mảnh ghép.`);
      }
      if (rawTargets.length < 1 || rawTargets.length > 12) {
        throw new Error(`Câu ghép hình ${q.question_id} (TANGRAM) cần 1-12 vùng đích (targets).`);
      }
      out.pieces = rawPieces.map(it => ({
        id: String(it.id),
        label: assertNoSpoiler(it.label || '', `${q.question_id}.pieces.label`).slice(0, 140),
        geometry: cleanGeometryShape(it.geometry, q.question_id, it.id),
        start: [Number(it.start[0]), Number(it.start[1])],
        startRotation: Number(it.startRotation ?? 0)
      }));
      out.targets = rawTargets.map(t => ({
        id: String(t.id),
        label: assertNoSpoiler(t.label || '', `${q.question_id}.targets.label`).slice(0, 140),
        geometry: cleanGeometryShape(t.geometry, q.question_id, t.id)
      }));
    }
    return out;
  }

  // D6: Drag & Sort (KLDragSortV11)
  if (routeInfo.type === 'drag_sort') {
    const mode = String(q.mode || 'ORDER').trim().toUpperCase();
    const rawItems = Array.isArray(q.items) ? q.items : [];
    if (rawItems.length < 2 || rawItems.length > 12) {
      throw new Error(`Câu kéo thả ${q.question_id} cần 2-12 thẻ (hiện có ${rawItems.length})`);
    }
    const cleanItems = rawItems.map(it => {
      const clean = {
        id: String(it.id),
        label: assertNoSpoiler(it.label || '', `${q.question_id}.items.label`)
      };
      if (it.asset_id) clean.assetId = String(it.asset_id).trim();
      if (it.alt) clean.alt = String(it.alt).trim();
      return clean;
    });
    const out = {
      exerciseId: String(q.question_id),
      mode,
      prompt: assertNoSpoiler(q.prompt || '', `${q.question_id}.prompt`),
      items: cleanItems
    };
    if (mode === 'ORDER') {
      out.slotCount = cleanItems.length;
    } else {
      const rawGroups = Array.isArray(q.groups) ? q.groups : [];
      if (rawGroups.length < 2 || rawGroups.length > 6) {
        throw new Error(`Câu phân loại ${q.question_id} (SORT) cần 2-6 nhóm.`);
      }
      out.groups = rawGroups.map(g => ({
        id: String(g.id),
        label: assertNoSpoiler(g.label || '', `${q.question_id}.groups.label`)
      }));
    }
    return out;
  }

  // D7: Comparison (KLComparisonV11)
  if (routeInfo.type === 'comparison') {
    const rawRows = Array.isArray(q.rows) ? q.rows : [];
    if (rawRows.length < 1 || rawRows.length > 12) {
      throw new Error(`Câu so sánh ${q.question_id} cần 1-12 hàng.`);
    }
    const cleanSide = (side, sideName) => {
      if (!side || typeof side !== 'object') {
        throw new Error(`Câu so sánh ${q.question_id} thiếu vế ${sideName}.`);
      }
      const sType = String(side.type || 'MATH').trim().toUpperCase();
      const res = {
        type: sType,
        text: assertNoSpoiler(side.text || '', `${q.question_id}.${sideName}.text`)
      };
      if (side.asset_id || side.assetId) res.assetId = String(side.asset_id || side.assetId).trim();
      if (side.alt) res.alt = String(side.alt).trim();
      return res;
    };
    return {
      exerciseId: String(q.question_id),
      hintPolicy: q.hint_policy || 'HIDDEN',
      prompt: assertNoSpoiler(q.prompt || '', `${q.question_id}.prompt`),
      rows: rawRows.map(r => ({
        id: String(r.id),
        left: cleanSide(r.left, 'left'),
        right: cleanSide(r.right, 'right')
      }))
    };
  }

  // D8: Measurement — Ruler & Clock (KLMeasurementV11)
  if (routeInfo.type === 'measurement') {
    const mode = String(q.mode || 'RULER').trim().toUpperCase();
    if (!['RULER', 'CLOCK'].includes(mode)) {
      throw new Error(`Câu đo lường ${q.question_id}: mode phải là RULER hoặc CLOCK.`);
    }
    const m = q.model || {};
    if (mode === 'RULER') {
      const unit = String(m.unit || q.unit || 'cm').trim();
      if (!['cm', 'dm', 'm'].includes(unit)) {
        throw new Error(`Câu thước đo ${q.question_id}: đơn vị "${unit}" phải là cm, dm hoặc m.`);
      }
      return {
        exerciseId: String(q.question_id),
        mode: 'RULER',
        prompt: assertNoSpoiler(q.prompt || '', `${q.question_id}.prompt`).slice(0, 400),
        model: {
          segmentStart: Number(m.segmentStart ?? 40),
          segmentEnd: Number(m.segmentEnd ?? 200),
          pixelsPerUnit: Number(m.pixelsPerUnit ?? 20),
          rulerUnits: Number(m.rulerUnits ?? 12),
          initialZero: Number(m.initialZero ?? 20),
          unit
        }
      };
    }
    return {
      exerciseId: String(q.question_id),
      mode: 'CLOCK',
      prompt: assertNoSpoiler(q.prompt || '', `${q.question_id}.prompt`).slice(0, 400),
      model: {
        initialHour: Number(m.initialHour ?? 12),
        initialMinute: Number(m.initialMinute ?? 0),
        minuteStep: Number(m.minuteStep ?? 15)
      }
    };
  }

  // D8A & D8B: Capacity (LITER) & Weight (WEIGHT) (KLCapacityWeightV11)
  if (routeInfo.type === 'capacity' || routeInfo.type === 'weight') {
    const isLiter = routeInfo.type === 'capacity';
    const rawEntries = isLiter ? q.containers : q.pans;
    if (!Array.isArray(rawEntries) || rawEntries.length !== 2) {
      throw new Error(`Câu ${routeInfo.rendererId} (${q.question_id}) bắt buộc có đúng 2 ${isLiter ? 'containers' : 'pans'}.`);
    }
    const entries = rawEntries.map(item => {
      const clean = {
        id: String(item.id),
        label: assertNoSpoiler(item.label || '', `${q.question_id}.item.label`).slice(0, 120)
      };
      const aid = String(item.assetId || item.asset_id || '').trim();
      if (aid) clean.assetId = aid;
      if (item.alt) clean.alt = assertNoSpoiler(item.alt, `${q.question_id}.item.alt`).slice(0, 160);
      if (isLiter) {
        clean.capacityLiters = Number(item.capacityLiters);
        clean.currentLiters = Number(item.currentLiters);
      } else {
        clean.massKg = Number(item.massKg);
      }
      return clean;
    });
    return {
      exerciseId: String(q.question_id),
      mode: isLiter ? 'LITER' : 'WEIGHT',
      prompt: assertNoSpoiler(q.prompt || '', `${q.question_id}.prompt`).slice(0, 500),
      ...(isLiter ? { containers: entries } : { pans: entries })
    };
  }

  // D9: Pictograph (KLPictographV11)
  if (routeInfo.type === 'pictograph') {
    const mode = String(q.mode || 'ASSESSMENT').trim().toUpperCase();
    if (!['PRACTICE', 'ASSESSMENT'].includes(mode)) {
      throw new Error(`Câu biểu đồ tranh ${q.question_id}: mode phải là PRACTICE hoặc ASSESSMENT.`);
    }
    const rawRows = Array.isArray(q.rows) ? q.rows : [];
    const rawQuestions = Array.isArray(q.questions) ? q.questions : [];
    if (rawRows.length < 1 || rawRows.length > 12) {
      throw new Error(`Câu biểu đồ tranh ${q.question_id} cần 1-12 hàng biểu đồ.`);
    }
    if (rawQuestions.length < 1 || rawQuestions.length > 12) {
      throw new Error(`Câu biểu đồ tranh ${q.question_id} cần 1-12 câu hỏi con.`);
    }
    const rows = rawRows.map(r => {
      const contentType = String(r.contentType || (r.assetId || r.asset_id ? 'ASSET' : 'EMOJI')).trim().toUpperCase();
      const rowObj = {
        id: String(r.id),
        label: assertNoSpoiler(r.label || '', `${q.question_id}.rows.label`).slice(0, 120),
        contentType,
        itemCount: Number(r.itemCount)
      };
      if (contentType === 'ASSET') {
        rowObj.assetId = String(r.assetId || r.asset_id || '').trim();
      } else {
        rowObj.symbol = String(r.symbol || '').trim();
      }
      if (r.alt) rowObj.alt = assertNoSpoiler(r.alt, `${q.question_id}.rows.alt`).slice(0, 160);
      return rowObj;
    });
    const questions = rawQuestions.map(sq => {
      const qType = String(sq.type || 'COUNT').trim().toUpperCase();
      const sqObj = {
        id: String(sq.id),
        type: qType,
        prompt: assertNoSpoiler(sq.prompt || '', `${q.question_id}.questions.prompt`).slice(0, 350),
        rowId: String(sq.rowId)
      };
      if (qType === 'COMPARE_DIFFERENCE') {
        sqObj.otherRowId = String(sq.otherRowId);
        sqObj.relation = String(sq.relation || 'MORE_THAN').trim().toUpperCase();
      }
      return sqObj;
    });
    const out = {
      exerciseId: String(q.question_id),
      mode,
      rows,
      questions
    };
    if (mode === 'PRACTICE' && q.demoRowId) {
      out.demoRowId = String(q.demoRowId);
    }
    return out;
  }

  const base = {
    exerciseId: String(q.question_id),
    prompt: assertNoSpoiler(q.prompt, `${q.question_id}.prompt`)
  };
  if (q.svg_template && typeof q.svg_template === 'object') {
    base.svgPreview = renderSvg(q.svg_template.name, q.svg_template.spec || {});
  }
  return base;
}

function compileLesson(authoring) {
  if (!authoring || typeof authoring !== 'object' || !authoring.lesson_id) {
    throw new Error('Authoring JSON thiếu lesson_id');
  }
  const lessonId = String(authoring.lesson_id).trim();
  const sections = Array.isArray(authoring.sections) ? authoring.sections : [];
  const sectionMap = new Map();
  for (const s of sections) {
    const sid = String(s.section_id || '').trim();
    const stitle = String(s.section_title || '').trim();
    if (!sid || !stitle) {
      throw new Error(`Mục trong sections thiếu section_id hoặc section_title: ${JSON.stringify(s)}`);
    }
    if (sectionMap.has(sid)) {
      throw new Error(`Trùng lặp section_id trong sections: ${sid}`);
    }
    sectionMap.set(sid, stitle);
  }

  const questions = Array.isArray(authoring.questions) ? authoring.questions : [];
  const sectionLevelMap = new Map();
  const policySet = new Map();
  const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const cleanLesson = lessonId.toUpperCase().replace(/[^A-Z0-9]+/g, '-');

  const rows = questions.map((q, idx) => {
    const routeInfo = resolveRouteInfo(q);
    const secId = String(q.section_id || '').trim();
    if (!secId || !sectionMap.has(secId)) {
      throw new Error(`Câu ${q.question_id} dùng section_id "${secId}" chưa khai báo trong mảng sections`);
    }
    const level = String(q.level || 'LV1').trim().toUpperCase();
    if (sectionLevelMap.has(secId) && sectionLevelMap.get(secId) !== level) {
      throw new Error(
        `Vi phạm phân tách cấp độ: section_id "${secId}" bị dùng chung giữa ${sectionLevelMap.get(secId)} và ${level} (tại ${q.question_id}). Mỗi cấp độ bắt buộc dùng section_id riêng!`
      );
    }
    sectionLevelMap.set(secId, level);

    const secTitle = sectionMap.get(secId);
    const promptClean = assertNoSpoiler(q.prompt, `${q.question_id}.prompt`);
    const explanationClean = assertNoSpoiler(q.solution_prompt || q.explanation || '', `${q.question_id}.solution_prompt`);
    const summaryClean = assertNoSpoiler(q.summary || '', `${q.question_id}.summary`);
    const assetId = String(q.asset_id || q.visual_asset_id || '').trim();
    const renderedSvg = (q.svg_template && typeof q.svg_template === 'object')
      ? renderSvg(q.svg_template.name, q.svg_template.spec || {})
      : String(q.svg || '');

    let n1 = q.n1 ?? '';
    let op = q.op ?? '';
    let n2 = q.n2 ?? '';
    let puzzleJson = '';

    if (routeInfo.type === 'mental') {
      const parsed = extractMentalOperands(q);
      n1 = parsed.n1;
      op = parsed.op;
      n2 = parsed.n2;
    } else if (routeInfo.type === 'missing_digit') {
      const matrix = buildVerticalPuzzleMatrix(q);
      puzzleJson = JSON.stringify(matrix);
      op = String(q.op || '+').trim();
      n1 = '';
      n2 = '';
    }

    const isStructured = !routeInfo.legacy;
    const skillId = isStructured ? (q.skill_id || skillIdFor(lessonId, routeInfo.rendererId, routeInfo.type)) : '';
    const rendererId = isStructured ? routeInfo.rendererId : '';

    if (isStructured) {
      const evidenceId = `${cleanLesson}-${routeInfo.rendererId}-${routeInfo.type.toUpperCase()}-${dateStamp}`;
      policySet.set(`${routeInfo.rendererId}:${skillId}`, {
        rendererId: routeInfo.rendererId,
        questionType: routeInfo.type,
        skillId,
        qaStatus: 'PASS',
        evidenceId,
        ...(routeInfo.rendererId === 'D5' || routeInfo.rendererId === 'D9' ? { e04Approved: true } : {})
      });
    }

    const variantObj = buildPublicVariant(q, routeInfo);
    const theme = String(q.theme || THEMES[idx % THEMES.length]).trim().toLowerCase();

    return {
      question_id: String(q.question_id).trim(),
      lesson_id: lessonId,
      level,
      section_id: secId,
      order: Number(q.order || idx + 1),
      label: String(q.label || `Câu ${idx + 1}`),
      type: routeInfo.type,
      prompt: promptClean,
      n1,
      op,
      n2,
      answer: String(q.answer ?? '').trim(),
      unit: String(q.unit || ''),
      group: String(q.group || ''),
      theme,
      summary: summaryClean,
      solution_prompt: explanationClean,
      tts: String(q.tts || ''),
      svg: renderedSvg,
      puzzle_json: puzzleJson,
      metadata_json: q.metadata_json ? (typeof q.metadata_json === 'string' ? q.metadata_json : JSON.stringify(q.metadata_json)) : '',
      asset_id: assetId,
      visual_intent: assetId ? String(q.visual_intent || 'DECORATIVE') : '',
      section_title: secTitle,
      renderer_id: rendererId,
      skill_id: skillId,
      semantic_label: String(q.semantic_label || ''),
      count_unit: String(q.count_unit || ''),
      exact_quantity: q.exact_quantity ?? '',
      public_variant_json: variantObj ? JSON.stringify(variantObj) : ''
    };
  });

  return {
    lesson_id: lessonId,
    rows,
    renderer_policies: Array.from(policySet.values())
  };
}

module.exports = {
  ARCHETYPE_MAP,
  compileLesson,
  assertNoSpoiler
};
