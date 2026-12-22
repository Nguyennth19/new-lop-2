/* File: tools/kiem-duyet-du-lieu-bai-hoc.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const REPO_ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const targetArg = args.find(a => !a.startsWith('--'));
if (!targetArg) {
  console.error('CÁCH DÙNG: node tools/kiem-duyet-du-lieu-bai-hoc.cjs <file.json> [--ops=+,-] [--min=0] [--max=100] [--max-type-share=0.35] [--skip-empty-visual]');
  process.exit(2);
}
const getOpt = (flagName, fallback) => {
  const prefix = flagName + '=';
  const hit = args.find(a => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : fallback;
};
const allowedOps = new Set(getOpt('--ops', '+,-').split(',').map(s => s.trim()).filter(Boolean));
const minVal = Number(getOpt('--min', '0'));
const maxVal = Number(getOpt('--max', '100'));
const maxTypeShare = Number(getOpt('--max-type-share', '0.35'));
const skipEmptyVisual = args.includes('--skip-empty-visual');
const targetPath = path.resolve(targetArg);

function loadAssetCatalogs() {
  const webpMap = new Map();
  const f59 = path.join(REPO_ROOT, '59_Visual_Public_Assets.html');
  if (fs.existsSync(f59)) {
    const m = fs.readFileSync(f59, 'utf8').match(/const\s+catalog\s*=\s*(\[[\s\S]*?\]);/);
    if (m) {
      for (const item of JSON.parse(m[1])) {
        if (item && item.id) webpMap.set(item.id, item);
      }
    }
  }
  return { webpMap };
}

const LABEL_SYNONYMS = {
  'cân hai đĩa': ['cân', 'ki-lô-gam', 'kg', 'nặng', 'nhẹ'],
  'bát đựng bi màu': ['bi', 'viên bi'],
  'gấu bông': ['gấu'],
  'ong mật': ['ong'],
  'ô tô con': ['ô tô', 'xe'],
  'xe buýt': ['xe buýt', 'xe']
};

function escapeRegExp(str) {
  return String(str || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholeWord(text, phrase) {
  const esc = escapeRegExp(phrase);
  if (!esc) return false;
  return new RegExp('(?:^|[^\\p{L}\\p{N}])' + esc + '(?:$|[^\\p{L}\\p{N}])', 'iu').test(text);
}

function labelMatchesPrompt(label, promptText) {
  const p = String(promptText || '');
  const lb = String(label || '').toLowerCase().trim();
  if (!lb) return false;
  if (hasWholeWord(p, lb)) return true;
  if (LABEL_SYNONYMS[lb] && LABEL_SYNONYMS[lb].some(w => hasWholeWord(p, w))) return true;
  const stop = new Set(['con', 'quả', 'trái', 'chiếc', 'cái', 'màu', 'đồ', 'bộ', 'và', 'của', 'nhỏ', 'lớn', 'bông', 'mật', 'hai', 'đĩa', 'đựng']);
  return lb.split(/\s+/).filter(t => t.length >= 2 && !stop.has(t)).some(t => hasWholeWord(p, t));
}

function evalTerm(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return NaN;
  if (/^\d+$/.test(s)) return Number(s);
  const m = s.match(/^(\d+)\s*([+\-×x÷:])\s*(\d+)$/);
  if (m) {
    const a = Number(m[1]), b = Number(m[3]), op = m[2];
    if (op === '+') return a + b;
    if (op === '-') return a - b;
    if (op === '×' || op === 'x') return a * b;
    if ((op === ':' || op === '÷') && b !== 0) return a / b;
  }
  return NaN;
}

function computeBinary(a, op, b) {
  if (op === '+') return a + b;
  if (op === '-') return a - b;
  if (op === '×' || op === 'x') return a * b;
  if ((op === ':' || op === '÷') && b !== 0) return a / b;
  return NaN;
}

const { webpMap } = loadAssetCatalogs();
const { compileLesson } = require('./lesson-compiler.cjs');
const rawDoc = JSON.parse(fs.readFileSync(targetPath, 'utf8').replace(/^\uFEFF/, ''));
let rawAuthoring = null;
let questions = null;
if (Array.isArray(rawDoc)) {
  questions = rawDoc;
} else if (rawDoc && typeof rawDoc === 'object' && Array.isArray(rawDoc.questions)) {
  rawAuthoring = rawDoc;
  const compiled = compileLesson(rawDoc);
  questions = Array.isArray(compiled && compiled.rows) ? compiled.rows : [];
} else {
  console.error('INVALID_AUTHORING_SCHEMA: thiếu mảng questions trong ' + path.basename(targetPath));
  process.exit(2);
}
const criticals = [];
const majors = [];
const addIssue = (bucket, qid, code, msg) => bucket.push({ qid, code, msg });

const VALID_LEVELS = new Set(['LV1', 'LV2', 'LV3']);
const VALID_TYPES = new Set([
  'vertical', 'mental', 'word_problem', 'missing_digit',
  'matching', 'choice', 'geometry', 'drag_sort', 'comparison',
  'measurement', 'capacity', 'weight', 'pictograph'
]);
const STRUCTURED_TYPES = new Set([
  'matching', 'choice', 'geometry', 'drag_sort', 'comparison',
  'measurement', 'capacity', 'weight', 'pictograph'
]);
const VALID_THEMES = new Set(['pink', 'blue', 'yellow', 'green', 'purple', 'orange']);

const seenIds = new Set();
const typeCounts = new Map();
const lvStats = {
  LV1: { total: 0, nonWord: 0, themes: new Set() },
  LV2: { total: 0, nonWord: 0, themes: new Set() },
  LV3: { total: 0, nonWord: 0, themes: new Set() }
};

for (let i = 0; i < questions.length; i++) {
  const q = questions[i];
  const qid = String(q.question_id || 'ROW_' + (i + 1)).trim();
  if (seenIds.has(qid)) addIssue(criticals, qid, 'DUPLICATE_ID', 'Trùng question_id');
  seenIds.add(qid);

  const lv = String(q.level || '').trim().toUpperCase();
  const type = String(q.type || '').trim();
  const theme = String(q.theme || '').trim().toLowerCase();
  typeCounts.set(type, (typeCounts.get(type) || 0) + 1);

  if (!VALID_LEVELS.has(lv)) {
    addIssue(criticals, qid, 'INVALID_LEVEL', 'Sai level: ' + lv);
  } else {
    lvStats[lv].total++;
    if (type !== 'word_problem') lvStats[lv].nonWord++;
    if (theme) lvStats[lv].themes.add(theme);
  }
  if (!VALID_TYPES.has(type)) addIssue(criticals, qid, 'INVALID_TYPE', 'Sai type: ' + type);
  if (!VALID_THEMES.has(theme)) addIssue(majors, qid, 'INVALID_THEME', 'Sai theme: ' + theme);

  const secTitle = String(q.section_title || '').trim();
  if (!secTitle || /^toan_b\d+/i.test(secTitle) || /^bài\s+\d+\s+trang\s+\d+/i.test(secTitle) || /\((?:SGK|VBT|SBT)/i.test(secTitle)) {
    addIssue(criticals, qid, 'BAD_SECTION_TITLE', 'section_title thiếu hoặc chứa mã/nhãn SGK/VBT thô: "' + secTitle + '"');
  }

  const op = String(q.op || '').trim();
  if (op && !allowedOps.has(op)) addIssue(criticals, qid, 'OP_OUT_OF_SCOPE', 'Phép toán vượt phạm vi: ' + op);

  if (type === 'vertical' && op && op !== '+') {
    addIssue(criticals, qid, 'VERTICAL_NON_PLUS', 'Dạng vertical chỉ hỗ trợ phép cộng; phép trừ/khác phải dùng missing_digit (đặt tính dọc).');
  }

  if (STRUCTURED_TYPES.has(type)) {
    if (!q.renderer_id || !q.skill_id || !q.public_variant_json || !String(q.answer || '').trim()) {
      addIssue(criticals, qid, 'INCOMPLETE_10FORM', 'Thiếu renderer_id / skill_id / public_variant_json / answer cho dạng ' + type);
    }
  } else if (type === 'missing_digit') {
    if (!q.puzzle_json || !String(q.answer || '').trim()) {
      addIssue(criticals, qid, 'INVALID_PUZZLE', 'Câu missing_digit thiếu puzzle_json hoặc answer.');
    }
  } else {
    const n1Val = evalTerm(q.n1);
    const n2Val = evalTerm(q.n2);
    const ans = Number(q.answer);
    const expected = computeBinary(n1Val, op, n2Val);
    if (!Number.isFinite(n1Val) || !Number.isFinite(n2Val) || expected !== ans || ans < minVal || ans > maxVal) {
      addIssue(criticals, qid, 'MATH_MISMATCH', 'Sai toán học hoặc vượt miền: ' + q.n1 + ' ' + op + ' ' + q.n2 + ' != ' + q.answer);
    }
  }

  if (type === 'word_problem') {
    const sum = String(q.summary || '').trim();
    if (!sum || !sum.includes('|')) {
      addIssue(majors, qid, 'SUMMARY_FORMAT', 'summary của word_problem phải ngăn cách các dữ kiện bằng dấu "|".');
    }
  }

  const assetId = String(q.asset_id || '').trim();
  const svg = String(q.svg || '').trim();
  if (!skipEmptyVisual && type === 'word_problem' && !assetId && !svg) {
    addIssue(criticals, qid, 'WORD_PROBLEM_EMPTY_VISUAL', 'Bài lời văn rỗng cả asset_id lẫn svg.');
  }
  if (assetId && webpMap.size > 0 && !assetId.startsWith('KL2_') && !assetId.startsWith('FLUENT:')) {
    const item = webpMap.get(assetId);
    if (!item) {
      addIssue(criticals, qid, 'UNKNOWN_WEBP_ID', 'Không có asset_id: ' + assetId);
    } else if (!labelMatchesPrompt(item.label, [q.prompt, q.section_title, q.public_variant_json].filter(Boolean).join(' '))) {
      addIssue(criticals, qid, 'ASSET_SEMANTIC_MISMATCH', 'Ảnh ' + assetId + ' (' + item.label + ') không khớp đề.');
    }
  }
}

if (questions.length >= 10) {
  for (const [t, cnt] of typeCounts.entries()) {
    const share = cnt / questions.length;
    if (share > maxTypeShare + 1e-9) {
      addIssue(majors, 'BALANCE', 'MAX_TYPE_SHARE_EXCESS', `Dạng "${t}" chiếm ${cnt}/${questions.length} (${(share * 100).toFixed(1)}%), vượt trần ${(maxTypeShare * 100).toFixed(0)}%.`);
    }
  }
}

if (lvStats.LV1.themes.size < 4) addIssue(majors, 'THEME', 'LV1_MONOTONE', 'LV1 thiếu đa dạng màu.');
if (lvStats.LV2.themes.size < 4) addIssue(majors, 'THEME', 'LV2_MONOTONE', 'LV2 thiếu đa dạng màu.');
if (lvStats.LV3.total > 0 && lvStats.LV3.nonWord / lvStats.LV3.total < 0.65) {
  addIssue(majors, 'BALANCE', 'LV3_WORD_HEAVY', 'LV3 cần >= 65% dạng tính toán / D3 / D4 / D6 / D7.');
}

console.log('\n=== HARD GATE V2.5: ' + path.basename(targetPath) + ' (' + questions.length + ' câu) ===');
/* HARD_GATE_V25_AUTHORING_GUARD */
if (rawAuthoring) {
  const docTitle = String(rawAuthoring.title || '').trim();
  const docLessonId = String(rawAuthoring.lesson_id || '').trim();
  if (!docTitle) addIssue(majors, docLessonId || 'META', 'MISSING_TITLE', 'Thiếu tiêu đề bài học (title).');
  if (docLessonId === 'toan_b06' && /phép cộng \(qua 10\)/i.test(docTitle)) {
    addIssue(majors, docLessonId, 'DUP_TITLE_B07', 'Tiêu đề toan_b06 đang trùng mạch với toan_b07; cần đối chiếu mục lục SGK.');
  }
  const secLevelMap = new Map();
  for (const aq of rawAuthoring.questions) {
    const sid = String(aq && aq.section_id || '').trim();
    const lv = String(aq && aq.level || '').trim().toUpperCase();
    if (sid && lv) {
      if (secLevelMap.has(sid) && secLevelMap.get(sid) !== lv) {
        addIssue(criticals, aq.question_id || sid, 'CROSS_LEVEL_SECTION_ID', 'Trùng section_id "' + sid + '" giữa ' + secLevelMap.get(sid) + ' và ' + lv + '.');
      } else {
        secLevelMap.set(sid, lv);
      }
    }
    const arch = String(aq && (aq.archetype || aq.type) || '').toLowerCase();
    if (arch === 'matching_pairs' || arch === 'matching') {
      const left = Array.isArray(aq.left) ? aq.left : [];
      const right = Array.isArray(aq.right) ? aq.right : [];
      const n = Math.min(left.length, right.length);
      if (n >= 2) {
        const pairMap = new Map(String(aq.answer || '').split(',').map(p => p.trim().split(':')).filter(a => a.length === 2).map(([l, r]) => [l.trim(), r.trim()]));
        const sameIdx = Array.from({ length: n }, (_, i) => pairMap.get(String(left[i] && left[i].id || '').trim()) === String(right[i] && right[i].id || '').trim()).filter(Boolean).length;
        if (pairMap.size >= n && sameIdx === n) {
          addIssue(majors, aq.question_id || 'MATCHING', 'STRAIGHT_1TO1_PAIR', 'Đáp án nối cặp ở authoring đang xếp thẳng hàng 1-1 theo vị trí hiển thị.');
        }
      }
    }
  }
}
/* HARD_GATE_V3_GRID_AND_DEDUPE_START */
{
  const v3LessonId = String((questions[0] && questions[0].lesson_id) || '').trim();
  const v3IsLegacy = v3LessonId === 'toan_b20' || v3LessonId === 'toan_b21';
  const v3SingleBlockTypes = new Set(['matching', 'comparison', 'drag_sort']);
  const v3ByLvType = new Map();
  const v3BySec = new Map();

  for (const q of questions) {
    const lv = String(q.level || '').trim();
    const t = String(q.type || '').trim();
    const sid = String(q.section_id || '').trim();
    if (v3SingleBlockTypes.has(t)) {
      const k = lv + '|' + t;
      v3ByLvType.set(k, (v3ByLvType.get(k) || 0) + 1);
    }
    if (!v3BySec.has(sid)) v3BySec.set(sid, []);
    v3BySec.get(sid).push(q);
  }

  for (const [k, cnt] of v3ByLvType.entries()) {
    if (cnt > 1) {
      const [lv, t] = k.split('|');
      const msg = 'V3.0 ANTI-DUP: ' + lv + ' có ' + cnt + ' khối lớn dạng "' + t + '" (quy chuẩn tối đa 1 khối/LV; hãy gộp tăng bài con vào cùng 1 khối).';
      if (v3IsLegacy) console.log('  [INFO V3.0 Legacy] ' + msg);
      else addIssue(majors, 'V3_RULE', 'DUP_INTERACTIVE_BLOCK', msg);
    }
  }

  for (const [sid, list] of v3BySec.entries()) {
    const types = new Set(list.map(x => x.type));
    if (types.size === 1 && (types.has('vertical') || types.has('missing_digit'))) {
      if (list.length === 4 || list.length === 5) {
        const msg = 'V3.0 GRID: Nhóm "' + sid + '" có ' + list.length + ' câu đặt tính (lưới 3 cột bị rớt thẻ lẻ; chuẩn là 3 hoặc 6 câu).';
        if (v3IsLegacy) console.log('  [INFO V3.0 Legacy] ' + msg);
        else addIssue(majors, 'V3_GRID', 'ORPHAN_VERTICAL_GRID', msg);
      }
    }
    if (types.size === 1 && types.has('mental')) {
      const groups = new Set(list.map(x => String(x.group || '').trim()).filter(Boolean));
      if (groups.size === 3) {
        const msg = 'V3.0 GRID: Nhóm "' + sid + '" có 3 nhóm tính nhẩm (lưới 2 cột bị rớt hộp lẻ; chuẩn là 2 hoặc 4 nhóm).';
        if (v3IsLegacy) console.log('  [INFO V3.0 Legacy] ' + msg);
        else addIssue(majors, 'V3_GRID', 'ORPHAN_MENTAL_GRID', msg);
      }
    }
  }
}
/* HARD_GATE_V3_GRID_AND_DEDUPE_END */
console.log('LV1=' + lvStats.LV1.total + ' | LV2=' + lvStats.LV2.total + ' | LV3=' + lvStats.LV3.total + ' (tính/tương tác=' + lvStats.LV3.nonWord + ')');
console.log('CRITICAL: ' + criticals.length + ' | MAJOR: ' + majors.length);
criticals.forEach(x => console.log('  [CRITICAL] ' + x.qid + ': ' + x.msg));
majors.forEach(x => console.log('  [MAJOR]    ' + x.qid + ': ' + x.msg));
if (criticals.length || majors.length) process.exit(1);
console.log('[PASS] ĐẠT CHUẨN HARD GATE V2.5!');
