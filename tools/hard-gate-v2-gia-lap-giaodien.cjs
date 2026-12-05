/* File: tools/hard-gate-v2-gia-lap-giaodien.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const CODE_ROOT = 'F:/Projects/new-lop-2';
const DATA_ROOT = 'F:/Projects/new-lop-2-data';

const SPOILER_RES = [
  /\(\s*(?:dài nhất|ngắn nhất|nhiều nhất|ít nhất|lớn nhất|bé nhất)\s*\)/i,
  /\(\s*dài\s+\d+[^)]*\)/i,
  /\b(?:correctAnswer|correctOptionIds|expectedAnswer)\b/i
];

function readLF(p) {
  return fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
}

function collectStrings(val, out = []) {
  if (val == null) return out;
  if (typeof val === 'string') {
    out.push(val);
    return out;
  }
  if (Array.isArray(val)) {
    for (const item of val) collectStrings(item, out);
    return out;
  }
  if (typeof val === 'object') {
    for (const v of Object.values(val)) collectStrings(v, out);
  }
  return out;
}

function auditConstitutionRules(rows, lessonId) {
  const errors = [];
  const warnings = [];
  const skillByRoute = new Map();

  for (const r of rows) {
    const qid = String(r.question_id || '(no-id)');
    const rendererId = String(r.renderer_id || '').trim();
    const skillId = String(r.skill_id || '').trim();

    if (rendererId && skillId) {
      const prev = skillByRoute.get(rendererId);
      if (prev && prev !== skillId) {
        errors.push(`[${qid}] Lệch skill_id cho cùng route ${rendererId}: "${prev}" vs "${skillId}"`);
      } else {
        skillByRoute.set(rendererId, skillId);
      }
    }

    let pub = null;
    if (r.public_variant_json) {
      try {
        pub = JSON.parse(String(r.public_variant_json));
      } catch (e) {
        errors.push(`[${qid}] public_variant_json lỗi JSON: ${e.message}`);
      }
    }

    if (pub && r.type === 'choice' && Array.isArray(pub.options) && pub.options.length > 3) {
      warnings.push(`[${qid}] Trắc nghiệm có ${pub.options.length} lựa chọn (chuẩn Hiến pháp: tối đa 3 lựa chọn)`);
    }

    const textBag = [
      r.prompt,
      r.summary,
      r.explanation,
      r.solution_prompt,
      ...(pub ? collectStrings(pub) : [])
    ];
    for (const txt of textBag) {
      const s = String(txt || '');
      for (const re of SPOILER_RES) {
        if (re.test(s)) {
          warnings.push(`[${qid}] Phát hiện cụm từ nghi lộ gợi ý/đáp án (${re.source}): "${s.slice(0, 90)}"`);
        }
      }
    }
  }

  return { lessonId, errors, warnings };
}

function simulateGiaoDienLoad(lessonFilePath, manifestPath) {
  const rawRows = JSON.parse(readLF(lessonFilePath));
  const lessonId = String(rawRows[0]?.lesson_id || path.basename(lessonFilePath, '.json'));
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(readLF(manifestPath)) : { lessons: [] };
  const lessonMeta = (manifest.lessons || []).find(x => x.lesson_id === lessonId) || {};

  const sandbox = {
    console,
    window: {},
    globalThis: {},
    document: {
      readyState: 'complete',
      addEventListener: () => {},
      querySelectorAll: () => [],
      querySelector: () => null,
      createElement: () => ({
        style: {},
        dataset: {},
        classList: { add: () => {}, remove: () => {}, toggle: () => {} },
        setAttribute: () => {},
        append: () => {},
        appendChild: () => {},
        addEventListener: () => {}
      })
    },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, removeAll: () => {} }) }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  for (const f of [
    'KhoBaiHoc.gs',
    '59_Visual_Public_Assets.html',
    '85_Fluent_Asset_46.html',
    '66_D3_Core.html',
    '67_D3_View.html',
    '68_D4_Core.html',
    '69_D4_View.html',
    '88_Visual_Semantic_Router.html',
    '83_Visual_Orchestrator.html'
  ]) {
    const full = path.join(CODE_ROOT, f);
    if (fs.existsSync(full)) {
      vm.runInContext(readLF(full), sandbox, { filename: f });
    }
  }

  const policies = typeof sandbox.khoRendererPolicies_ === 'function'
    ? sandbox.khoRendererPolicies_(lessonMeta)
    : {};

  const converted = rawRows.map(r => sandbox.khoChuyenCauHoi_(r));
  const crossRealm = vm.runInNewContext('JSON.parse(raw)', {
    raw: JSON.stringify({
      lesson: { id: lessonId, rendererPolicies: policies },
      questions: converted
    })
  });

  const orch = sandbox.BE_HOC_VISUAL_ORCHESTRATOR;
  let validCount = 0;
  let invalidIds = [];
  let visualReady = 0;
  let visualBlocked = [];

  for (const q of crossRealm.questions) {
    if (q && q.valid) validCount++;
    else invalidIds.push(q?.questionId || q?.id || '(unknown)');

    if (q && q.visualContract && orch && typeof orch.planQuestion === 'function') {
      const planned = orch.planQuestion(crossRealm, q);
      if (planned && planned.ok) {
        visualReady++;
      } else {
        visualBlocked.push(`${q.id}:${planned?.reason || 'PLAN_ERR'}`);
      }
    }
  }

  return {
    lessonId,
    totalQuestions: rawRows.length,
    validCount,
    invalidIds,
    visualReady,
    visualBlocked
  };
}

function main() {
  const targetLesson = process.argv[2] || path.join(DATA_ROOT, 'data/lessons/toan_b21.json');
  const gateScript = path.join(CODE_ROOT, 'tools/kiem-duyet-du-lieu-bai-hoc.cjs');
  const manifestPath = path.join(DATA_ROOT, 'data/lessons/manifest.json');

  if (fs.existsSync(gateScript)) {
    console.log('=== 1. CHẠY HARD GATE V1.3 HIỆN CÓ ===');
    console.log(execFileSync('node', [gateScript, targetLesson, '--ops=+', '--min=0', '--max=100'], { encoding: 'utf8' }).trim());
  }

  console.log('\n=== 2. KIỂM DUYỆT QUY TẮC HIẾN PHÁP (HARD GATE V2) ===');
  const rows = JSON.parse(readLF(targetLesson));
  const lessonId = String(rows[0]?.lesson_id || path.basename(targetLesson, '.json'));
  const audit = auditConstitutionRules(rows, lessonId);
  console.log(`Bài học: ${audit.lessonId} | Tổng câu: ${rows.length} | Lỗi cứng: ${audit.errors.length} | Cảnh báo chuẩn mới: ${audit.warnings.length}`);
  audit.errors.forEach(e => console.log('  [ERROR]', e));
  audit.warnings.forEach(w => console.log('  [WARN]', w));

  console.log('\n=== 3. GIẢ LẬP CHUỖI NẠP TỪ GIAODIEN.HTML (100% CÂU HỎI) ===');
  const sim = simulateGiaoDienLoad(targetLesson, manifestPath);
  console.log(JSON.stringify(sim, null, 2));

  if (audit.errors.length > 0 || sim.invalidIds.length > 0) {
    process.exitCode = 1;
  } else {
    console.log('\n[PASS BƯỚC 5] Hard Gate V2 & Giả lập GiaoDien.html hoàn tất.');
  }
}

main();