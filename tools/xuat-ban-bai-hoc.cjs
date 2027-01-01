/* File: tools/xuat-ban-bai-hoc.cjs */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { compileLesson } = require('./lesson-compiler.cjs');

const CODE_ROOT = 'F:/Projects/new-lop-2';
const DATA_ROOT = 'F:/Projects/new-lop-2-data';
const RAW_BASE = 'https://raw.githubusercontent.com/Nguyennth19/new-lop-2/data-lessons/';

const SHEET_04_COLUMNS_30 = [
  'question_id', 'lesson_id', 'level', 'section_id', 'order', 'label', 'type',
  'prompt', 'n1', 'op', 'n2', 'answer', 'unit', 'group', 'theme', 'summary',
  'solution_prompt', 'tts', 'svg', 'puzzle_json', 'metadata_json', 'asset_id',
  'visual_intent', 'section_title', 'renderer_id', 'skill_id', 'semantic_label',
  'count_unit', 'exact_quantity', 'public_variant_json'
];

const LEGACY_PLUS_ONLY_ARCHETYPES = new Set([
  'vertical', 'vertical_calc'
]);

const FORBIDDEN_PUBLIC_KEYS = new Set([
  'answer', 'answers', 'answerKey', 'correct', 'isCorrect', 'correctAnswer',
  'correctChoice', 'correctOptionId', 'correctIds', 'correctCount', 'correctDifference',
  'correctLength', 'correctTime', 'correctOrder', 'correctGroup', 'expectedAnswer',
  'expectedResult', 'expectedValue', 'expectedLength', 'expectedTime', 'gradingKey',
  'solution', 'solutionPrompt', 'leftValue', 'rightValue', 'isQuad', 'targetRot',
  'targetX', 'targetY', 'targetHour', 'targetMinute', 'targetLength'
]);

const FORBIDDEN_UI_COPY_RULES = [
  { name: 'GOOGLE_SHEETS', re: /\bGoogle\s+Sheets?\b/i },
  { name: 'CHUA_CHAM', re: /chưa\s+chấm/i },
  { name: 'MO_PHONG', re: /mô\s+phỏng/i },
  { name: 'SOURCE_TAG', re: /[\(\[]\s*(?:SGK|VBT)\s*[\)\]]/i },
  { name: 'PLACEHOLDER_TITLE', re: /chờ\s+cập\s+nhật\s+tên\s+bài/i }
];

const PLACEHOLDER_CIRCLE_SVG_RE = /<circle[^>]*cx="38"[^>]*cy="40"[^>]*r="14"[^>]*fill="#fde68a"/i;
const REPEAT_SENTENCE_RE = /^(.{12,}?)\s+\1$/i;

function readLF(filePath) {
  return fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function writeLF(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, String(content).replace(/\r\n/g, '\n'), 'utf8');
}

function normPromptText(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[\s\u00A0]+/g, ' ')
    .replace(/[:.?!…]+$/g, '')
    .trim();
}

function findForbiddenUiCopy(text) {
  const s = String(text || '');
  const hits = [];
  for (const rule of FORBIDDEN_UI_COPY_RULES) {
    if (rule.re.test(s)) hits.push(rule.name);
  }
  return hits;
}

function loadCoreApi(htmlFilename, globalName, requiredFn = 'compile') {
  const full = path.join(CODE_ROOT, htmlFilename);
  if (!fs.existsSync(full)) {
    throw new Error('Không tìm thấy file Core kiểm định: ' + full);
  }
  const src = readLF(full)
    .replace(/^\s*<script[^>]*>/i, '')
    .replace(/<\/script>\s*$/i, '');
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(src, sandbox, { filename: htmlFilename });
  const api = sandbox[globalName];
  if (!api || typeof api[requiredFn] !== 'function') {
    throw new Error('Không nạp được hàm compile() từ ' + htmlFilename);
  }
  return api;
}

function parseArgs(argv) {
  const opts = {
    inputPath: '',
    push: false,
    allowLegacyBalance: false,
    versionPrefix: 'v3.0'
  };
  for (const arg of argv) {
    if (arg === '--push') {
      opts.push = true;
    } else if (arg === '--allow-legacy-balance') {
      opts.allowLegacyBalance = true;
    } else if (arg.startsWith('--version-prefix=')) {
      opts.versionPrefix = arg.slice('--version-prefix='.length).trim() || 'v3.0';
    } else if (!arg.startsWith('--') && !opts.inputPath) {
      opts.inputPath = arg;
    }
  }
  return opts;
}

function validateAuthoringGate1(authoring, opts = {}) {
  const errors = [];
  const warnings = [];
  if (!authoring || typeof authoring !== 'object') {
    throw new Error('File authoring phải là JSON object hợp lệ.');
  }
  const lessonId = String(authoring.lesson_id || '').trim();
  const title = String(authoring.title || '').trim();
  if (!/^toan_b\d+$/i.test(lessonId)) {
    errors.push('lesson_id không đúng chuẩn toan_bXX: ' + lessonId);
  }
  if (!title) {
    errors.push('Thiếu title cho bài học.');
  } else {
    const titleHits = findForbiddenUiCopy(title);
    if (titleHits.length) errors.push(`UI COPY GUARD (title): chứa chuỗi cấm [${titleHits.join(', ')}] -> "${title}"`);
  }

  const sections = Array.isArray(authoring.sections) ? authoring.sections : [];
  const questions = Array.isArray(authoring.questions) ? authoring.questions : [];
  if (sections.length === 0) errors.push('Danh sách sections đang rỗng.');
  if (questions.length === 0) errors.push('Danh sách questions đang rỗng.');

  for (const s of sections) {
    const st = String(s && s.section_title || '').trim();
    const hits = findForbiddenUiCopy(st);
    if (hits.length) errors.push(`UI COPY GUARD (section ${s.section_id}): chứa chuỗi cấm [${hits.join(', ')}] -> "${st}"`);
  }

  const declaredSections = new Set(sections.map(s => String(s.section_id || '').trim()).filter(Boolean));
  const seenQIds = new Set();
  const sectionToLevel = new Map();
  const levelCounts = { LV1: 0, LV2: 0, LV3: 0 };

  for (const q of questions) {
    const qid = String(q.question_id || '').trim();
    const lv = String(q.level || '').trim();
    const sec = String(q.section_id || '').trim();
    const arch = String(q.archetype || '').trim();
    const op = String(q.op || '').trim();

    if (!qid) {
      errors.push('Có câu hỏi thiếu question_id.');
    } else if (seenQIds.has(qid)) {
      errors.push('Trùng question_id: ' + qid);
    } else {
      seenQIds.add(qid);
    }

    if (!/^LV[123]$/.test(lv)) {
      errors.push(`Câu ${qid}: level không hợp lệ ("${lv}"). Phải là LV1, LV2 hoặc LV3.`);
    } else {
      levelCounts[lv]++;
    }

    if (!sec) {
      errors.push(`Câu ${qid}: thiếu section_id.`);
    } else {
      if (!declaredSections.has(sec)) {
        errors.push(`Câu ${qid}: section_id "${sec}" chưa khai báo trong mảng sections.`);
      }
      if (sectionToLevel.has(sec) && sectionToLevel.get(sec) !== lv) {
        errors.push(`section_id "${sec}" bị dùng chung giữa ${sectionToLevel.get(sec)} và ${lv}.`);
      }
      sectionToLevel.set(sec, lv);
    }

    // UI Copy Guard trên các trường hiển thị cho học sinh
    for (const [fname, fval] of [['prompt', q.prompt], ['summary', q.summary], ['label', q.label], ['choice_prompt', q.choice_prompt]]) {
      const hits = findForbiddenUiCopy(fval);
      if (hits.length) {
        errors.push(`UI COPY GUARD (${qid}.${fname}): chứa chuỗi cấm [${hits.join(', ')}].`);
      }
    }

    // Chặn lặp câu liên tiếp ngay trong prompt
    const normP = normPromptText(q.prompt);
    if (normP && REPEAT_SENTENCE_RE.test(normP)) {
      errors.push(`DUPLICATE PROMPT GATE (${qid}): trường prompt bị lặp câu hai lần liên tiếp.`);
    }

    // Chặn lặp đề bài vỏ–ruột ở câu trắc nghiệm D4
    if (arch === 'multiple_choice' && q.choice_prompt && normPromptText(q.choice_prompt) === normP && normP.length > 0) {
      errors.push(`DUPLICATE PROMPT GATE (${qid}): choice_prompt trùng nguyên văn prompt vỏ thẻ. Hãy dùng câu nhắc ngắn như "Chọn đáp án đúng:".`);
    }

    // Chặn SVG giữ chỗ hình tròn cũ
    if (q.svg && PLACEHOLDER_CIRCLE_SVG_RE.test(String(q.svg))) {
      errors.push(`LEVEL BALANCE / VISUAL GATE (${qid}): phát hiện SVG tròn giữ chỗ (placeholder) bị cấm. Hãy dùng asset_id kho 288 WebP.`);
    }
    if (arch === 'word_problem' && q.svg && !q.asset_id && !q.visual_asset_id) {
      warnings.push(`[WARN Visual] ${qid}: câu word_problem còn dùng SVG inline thay vì asset_id kho 288 WebP.`);
    }

    if (LEGACY_PLUS_ONLY_ARCHETYPES.has(arch) && op && op !== '+') {
      errors.push(
        `CHẶN CỨNG HASH-LOCK (${qid}): archetype "${arch}" đang dùng op="${op}". Hãy dùng vertical_puzzle cho đặt tính dọc phép trừ/đa chữ số.`
      );
    }

    if (arch === 'word_problem') {
      if (q.n1 === undefined || q.n1 === '' || !op || q.n2 === undefined || q.n2 === '') {
        errors.push(`Câu ${qid} (word_problem): bắt buộc có đủ n1, op, n2 để bộ chấm điểm hoạt động.`);
      }
    }

    if (arch === 'multiple_choice') {
      const opts = Array.isArray(q.options) ? q.options : [];
      if (opts.length < 2 || opts.length > 3) {
        errors.push(`Câu ${qid} (multiple_choice): KLChoiceV11 yêu cầu 2-3 lựa chọn (hiện có ${opts.length}).`);
      }
    }

    if (arch === 'matching_pairs') {
      const left = Array.isArray(q.left) ? q.left : [];
      const right = Array.isArray(q.right) ? q.right : [];
      if (left.length < 2 || left.length !== right.length) {
        errors.push(`Câu ${qid} (matching_pairs): số mục cột trái (${left.length}) và phải (${right.length}) phải bằng nhau và >= 2.`);
      }
    }

    if (!String(q.answer ?? '').trim()) {
      errors.push(`Câu ${qid}: thiếu đáp án (answer).`);
    }
  }

  // Level Balance Gate (LV1: 8-10, LV2: 8-10, LV3: 6-8; cảnh báo > 12; chặn > 20)
  for (const lv of ['LV1', 'LV2', 'LV3']) {
    if (levelCounts[lv] === 0) {
      errors.push(`Thiếu câu hỏi ở cấp độ ${lv} (bài học chuẩn cần đủ cả LV1, LV2, LV3).`);
    } else if (levelCounts[lv] > 20 && !opts.allowLegacyBalance) {
      errors.push(`LEVEL BALANCE GATE: ${lv} có ${levelCounts[lv]} câu (vượt trần cứng 20 câu/LV; định mức chuẩn là 6-10 câu/LV).`);
    } else if (levelCounts[lv] > 12) {
      warnings.push(`[WARN Level Balance] ${lv} có ${levelCounts[lv]} câu (vượt định mức khuyến nghị <= 12 câu/LV).`);
    }
  }

  if (errors.length > 0) {
    throw new Error('GATE 1 THẤT BẠI:\n- ' + errors.join('\n- '));
  }
  return { lessonId, title, levelCounts, warnings };
}

function projectTo30Columns(rows) {
  return rows.map((row) => {
    const clean = {};
    for (const col of SHEET_04_COLUMNS_30) {
      const val = row[col];
      clean[col] = val === undefined || val === null ? '' : val;
    }
    return clean;
  });
}

function scanLeakedKeys(obj, trail = '') {
  const leaks = [];
  if (!obj || typeof obj !== 'object') return leaks;
  if (Array.isArray(obj)) {
    obj.forEach((item, idx) => leaks.push(...scanLeakedKeys(item, `${trail}[${idx}]`)));
    return leaks;
  }
  for (const [k, v] of Object.entries(obj)) {
    const nextPath = trail ? `${trail}.${k}` : k;
    if (FORBIDDEN_PUBLIC_KEYS.has(k)) {
      leaks.push(nextPath);
    }
    if (v && typeof v === 'object') {
      leaks.push(...scanLeakedKeys(v, nextPath));
    }
  }
  return leaks;
}

function validateCompiledGate4(rows, policies) {
  const D1Core = loadCoreApi('65_D1_Type1.html', 'G74Type1C2', 'validPublic');
  const D3Core = loadCoreApi('66_D3_Core.html', 'KLMatchingV11');
  const D4Core = loadCoreApi('68_D4_Core.html', 'KLChoiceV11');
  const D5Core = loadCoreApi('53_Geometry_Core.html', 'KLGeometryTangramV11');
  const D6Core = loadCoreApi('71_D6_Core.html', 'KLDragSortV11');
  const D7Core = loadCoreApi('73_D7_Core.html', 'KLComparisonV11');
  const D8Core = loadCoreApi('75_D8_Core.html', 'KLMeasurementV11');
  const D8ACore = loadCoreApi('77_D8A_Core.html', 'KLCapacityWeightV11');
  const D9Core = loadCoreApi('55_Pictograph_Core.html', 'KLPictographV11');

  const coreByType = {
    matching: D3Core,
    choice: D4Core,
    geometry: D5Core,
    drag_sort: D6Core,
    comparison: D7Core,
    measurement: D8Core,
    capacity: D8ACore,
    weight: D8ACore,
    pictograph: D9Core
  };

  const policyMap = new Map(
    (Array.isArray(policies) ? policies : []).map(p => [`${p.rendererId}|${p.skillId}`, p])
  );

  const duplicatePromptWarnings = [];

  for (const row of rows) {
    const qid = row.question_id;
    const keys = Object.keys(row);
    const extra = keys.filter(k => !SHEET_04_COLUMNS_30.includes(k));
    if (extra.length > 0 || keys.length !== SHEET_04_COLUMNS_30.length) {
      throw new Error(`GATE 3/4 THẤT BẠI (${qid}): không khớp đúng 30 cột A:AD.`);
    }

    if (row.type === 'vertical' && row.op && row.op !== '+') {
      throw new Error(`GATE 4 THẤT BẠI (${qid}): câu vertical có op="${row.op}" xung đột khóa dấu "+".`);
    }

    if (row.svg && PLACEHOLDER_CIRCLE_SVG_RE.test(String(row.svg))) {
      throw new Error(`GATE 4 THẤT BẠI (${qid}): chứa SVG tròn giữ chỗ (placeholder) bị cấm.`);
    }

    // UI Copy Guard sau biên dịch
    for (const [fname, fval] of [['prompt', row.prompt], ['section_title', row.section_title], ['summary', row.summary]]) {
      const hits = findForbiddenUiCopy(fval);
      if (hits.length) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}.${fname}): vi phạm UI Copy Guard [${hits.join(', ')}].`);
      }
    }

    const isD1 = String(row.renderer_id || '').toUpperCase() === 'D1';
    const core = isD1 ? D1Core : coreByType[row.type];
    if (core) {
      if (!row.public_variant_json) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}): thiếu public_variant_json.`);
      }
      const pvHits = findForbiddenUiCopy(row.public_variant_json);
      if (pvHits.length) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}): public_variant_json vi phạm UI Copy Guard [${pvHits.join(', ')}].`);
      }
      const pv = JSON.parse(row.public_variant_json);
      const allowDigitTrayLen = pv && pv.schema === 'D1_MULTI_V1' && pv.templateId === 'DIGIT_CARD_TRAY' && pv.data && (pv.data.targetLength === 2 || pv.data.targetLength === 3);
      const leaks = scanLeakedKeys(pv).filter(p => !(allowDigitTrayLen && p === 'data.targetLength'));
      if (leaks.length > 0) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}): lộ khóa đáp án trong public_variant_json (${leaks.join(', ')}).`);
      }

      // Duplicate Prompt Gate sau biên dịch
      const outerNorm = normPromptText(row.prompt);
      const innerPromptText = typeof pv.prompt === 'string'
        ? pv.prompt
        : (pv.prompt && typeof pv.prompt.text === 'string' ? pv.prompt.text : '');
      const innerNorm = normPromptText(innerPromptText);
      if (outerNorm && innerNorm && outerNorm === innerNorm) {
        if (row.type === 'choice') {
          throw new Error(`GATE 4 THẤT BẠI (${qid}): Duplicate Prompt Gate — nội dung choice_prompt trùng nguyên văn prompt vỏ thẻ.`);
        }
        duplicatePromptWarnings.push(qid);
      }

      const res = isD1 ? { ok: Boolean(core.validPublic(pv)), reason: 'INVALID_D1_PUBLIC' } : core.compile(pv);
      if (!res || res.ok !== true) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}): ${row.type} compile lỗi: ${JSON.stringify(res)}`);
      }
      const pair = `${row.renderer_id}|${row.skill_id}`;
      const policy = policyMap.get(pair);
      if (!policy) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}): cặp ${pair} thiếu trong renderer_policies.`);
      }
      if ((row.renderer_id === 'D5' || row.renderer_id === 'D9') && policy.e04Approved !== true) {
        throw new Error(`GATE 4 THẤT BẠI (${qid}): ${row.renderer_id} bắt buộc có e04Approved: true trong renderer_policies.`);
      }
    }
  }

  return { duplicatePromptWarnings };
}

function healAllManifestCounts(manifest) {
  const healed = [];
  const list = Array.isArray(manifest.lessons) ? manifest.lessons : [];
  for (const item of list) {
    if (!item || !item.file) continue;
    const fp = path.join(DATA_ROOT, item.file);
    if (!fs.existsSync(fp)) continue;
    const buf = fs.readFileSync(fp);
    const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
    const parsed = JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));
    const actualLen = Array.isArray(parsed) ? parsed.length : 0;
    if (item.questionCount !== actualLen || item.question_count !== actualLen || item.sha256 !== actualSha) {
      item.questionCount = actualLen;
      item.question_count = actualLen;
      item.sha256 = actualSha;
      healed.push(`${item.lesson_id}(count=${actualLen})`);
    }
  }
  return healed;
}

function main() {
  process.chdir(CODE_ROOT);
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.inputPath) {
    console.error('Cách dùng: node tools/xuat-ban-bai-hoc.cjs <duong-dan-file.authoring.json> [--push] [--version-prefix=v3.0] [--allow-legacy-balance]');
    process.exit(1);
  }

  const resolvedInput = path.resolve(CODE_ROOT, opts.inputPath);
  if (!fs.existsSync(resolvedInput)) {
    throw new Error('Không tìm thấy file authoring: ' + resolvedInput);
  }

  const authoring = JSON.parse(readLF(resolvedInput));

  console.log('=== [GATE 1] KIỂM TRA AUTHORING, UI COPY GUARD, LEVEL BALANCE & HASH-LOCK ===');
  const meta = validateAuthoringGate1(authoring, opts);
  console.log(`PASS Gate 1: ${meta.lessonId} | LV1=${meta.levelCounts.LV1}, LV2=${meta.levelCounts.LV2}, LV3=${meta.levelCounts.LV3}`);
  for (const w of meta.warnings) console.log('  ' + w);

  console.log('=== [GATE 2 & 3] BIÊN DỊCH & CHUẨN HÓA ĐÚNG 30 CỘT A:AD ===');
  const compiled = compileLesson(authoring);
  const cleanRows = projectTo30Columns(compiled.rows);
  const policies = Array.isArray(compiled.renderer_policies) ? compiled.renderer_policies : [];
  console.log(`PASS Gate 2 & 3: ${cleanRows.length} câu | ${policies.length} renderer policies`);

  console.log('=== [GATE 4] KIỂM ĐỊNH THẬT D3-D9, ZERO-LEAK & DUPLICATE PROMPT GATE ===');
  const g4 = validateCompiledGate4(cleanRows, policies);
  if (g4.duplicatePromptWarnings.length > 0) {
    console.log(`  [INFO Duplicate Prompt] ${g4.duplicatePromptWarnings.length} câu tương tác có prompt vỏ/ruột giống nhau (sẽ được 83_Visual_Orchestrator tự ẩn dòng lặp).`);
  }
  console.log('PASS Gate 4: 100% câu tương tác (D3-D9) và câu thường đạt chuẩn.');

  console.log('=== [GATE 4.5] CHẠY HARD GATE V2.5 PRE-WRITE TRÊN AUTHORING GỐC ===');
{
  const opsArg = Array.isArray(authoring.allowed_ops) && authoring.allowed_ops.length ? authoring.allowed_ops.join(',') : '+,-';
  const maxArg = String(authoring.max_value ?? 100);
  execFileSync('node', [path.join(CODE_ROOT, 'tools/kiem-duyet-du-lieu-bai-hoc.cjs'), resolvedInput, `--ops=${opsArg}`, `--max=${maxArg}`], { stdio: 'inherit' });
}
console.log('PASS Gate 4.5: Authoring gốc đạt Hard Gate V2.5 — cho phép ghi data-lessons.');
console.log('=== [GATE 5] GHI FILE DATA & CẬP NHẬT MANIFEST (TỰ SỬA LỆCH COUNT) ===');
  const lessonRel = `data/lessons/${meta.lessonId}.json`;
  const lessonPath = path.join(DATA_ROOT, lessonRel);
  const manifestPath = path.join(DATA_ROOT, 'data/lessons/manifest.json');

  writeLF(lessonPath, JSON.stringify(cleanRows, null, 2) + '\n');
  const sha256 = crypto.createHash('sha256').update(fs.readFileSync(lessonPath)).digest('hex');
  const nonce = Date.now().toString(36).slice(-4);
  const nowIso = new Date().toISOString();

  const manifest = JSON.parse(readLF(manifestPath));
  const lessons = Array.isArray(manifest.lessons) ? manifest.lessons : [];
  const version = `${opts.versionPrefix}.${sha256.slice(0, 10)}${nonce}`;
  const entry = {
    lesson_id: meta.lessonId,
    title: meta.title,
    file: lessonRel,
    rawUrl: `${RAW_BASE}${lessonRel}?v=${version}`,
    questionCount: cleanRows.length,
    version,
    sha256,
    updatedAt: nowIso,
    question_count: cleanRows.length,
    visual_renderer_policy_json: JSON.stringify(policies)
  };

  const idx = lessons.findIndex(x => x && x.lesson_id === meta.lessonId);
  if (idx >= 0) lessons[idx] = entry;
  else lessons.push(entry);
  manifest.lessons = lessons;
  manifest.updatedAt = nowIso;

  const healed = healAllManifestCounts(manifest);
  if (healed.length > 0) {
    console.log('[AUTO-HEAL MANIFEST] Đã đồng bộ lại metadata cho:', healed.join(', '));
  }
  writeLF(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`PASS Gate 5: ${lessonRel} | version=${entry.version} | sha256=${sha256.slice(0, 16)}...`);

  console.log('=== [GATE 6] HẬU KIỂM HARD GATE V2.5, LỘ TRÌNH ĐỘNG & HARD CHECK ===');
  const opsArg = Array.isArray(authoring.allowed_ops) && authoring.allowed_ops.length ? authoring.allowed_ops.join(',') : '+,-';
  const maxArg = String(authoring.max_value ?? 100);
  execFileSync('node', [path.join(CODE_ROOT, 'tools/kiem-duyet-du-lieu-bai-hoc.cjs'), lessonPath, `--ops=${opsArg}`, `--max=${maxArg}`], { stdio: 'inherit' });
  execFileSync('node', [path.join(CODE_ROOT, 'tools/kiem-duyet-lo-trinh-dong.cjs')], { stdio: 'inherit' });
  const hardCheckPath = path.join(CODE_ROOT, 'tools/hard-check-sheet-pipeline.cjs');
  if (fs.existsSync(hardCheckPath)) {
    execFileSync('node', [hardCheckPath], { stdio: 'inherit' });
  }

  if (opts.push) {
    console.log('=== [GIT PUSH] ĐẨY LÊN NHÁNH data-lessons (KHÔNG ĐỤNG be-hoc) ===');
    execFileSync('git', ['-C', DATA_ROOT, 'add', lessonRel, 'data/lessons/manifest.json'], { stdio: 'inherit' });
    const status = execFileSync('git', ['-C', DATA_ROOT, 'status', '--porcelain'], { encoding: 'utf8' }).trim();
    if (!status) {
      console.log('Không có thay đổi mới để commit trên data-lessons.');
    } else {
      execFileSync(
        'git',
        ['-C', DATA_ROOT, 'commit', '-m', `data(${meta.lessonId}): publish ${cleanRows.length} validated items (${entry.version})`],
        { stdio: 'inherit' }
      );
      execFileSync('git', ['-C', DATA_ROOT, 'push', 'origin', 'data-lessons'], { stdio: 'inherit' });
      console.log(`HOÀN TẤT XUẤT BẢN ${meta.lessonId} (${entry.version}) LÊN data-lessons!`);
    }
  } else {
    console.log('Chạy chế độ kiểm thử cục bộ (chưa push). Thêm --push để đẩy lên nhánh data-lessons.');
  }
}

if (require.main === module) {
  main();
} else {
  module.exports = { validateAuthoringGate1, validateCompiledGate4, projectTo30Columns, findForbiddenUiCopy, normPromptText };
}
