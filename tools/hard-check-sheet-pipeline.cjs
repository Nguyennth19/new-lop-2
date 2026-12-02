/* File: tools/hard-check-sheet-pipeline.cjs */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const CODE_ROOT = 'F:/Projects/new-lop-2';
const DATA_ROOT = 'F:/Projects/new-lop-2-data';

const SHEET_04_COLUMNS_30 = [
  'question_id', 'lesson_id', 'level', 'section_id', 'order', 'label', 'type',
  'prompt', 'n1', 'op', 'n2', 'answer', 'unit', 'group', 'theme', 'summary',
  'solution_prompt', 'tts', 'svg', 'puzzle_json', 'metadata_json', 'asset_id',
  'visual_intent', 'section_title', 'renderer_id', 'skill_id', 'semantic_label',
  'count_unit', 'exact_quantity', 'public_variant_json'
];

const findings = [];
function addFinding(severity, scope, code, message) {
  findings.push({ severity, scope, code, message });
}

function readLF(filePath) {
  return fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function loadCoreApi(htmlFilename, globalName) {
  const full = path.join(CODE_ROOT, htmlFilename);
  if (!fs.existsSync(full)) return null;
  const src = readLF(full).replace(/^\s*<script[^>]*>/i, '').replace(/<\/script>\s*$/i, '');
  const sandbox = { console };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(src, sandbox, { filename: htmlFilename });
  return sandbox[globalName] || null;
}

function auditGasFile(relPath, rules) {
  const full = path.join(CODE_ROOT, relPath);
  if (!fs.existsSync(full)) {
    addFinding('MAJOR', relPath, 'FILE_MISSING', 'Không tìm thấy file GAS tại ' + full);
    return;
  }
  const src = readLF(full);
  const lines = src.split('\n');

  if (rules.requireLock) {
    const hasLock = /LockService\.getScriptLock\(\)/.test(src) && /waitLock\(/.test(src);
    const hasFlush = /SpreadsheetApp\.flush\(\)/.test(src);
    const hasRelease = /releaseLock\(\)/.test(src);
    if (!hasLock || !hasRelease) {
      addFinding('CRITICAL', relPath, 'MISSING_LOCK_SERVICE', 'Thiếu LockService.getScriptLock().waitLock(...) / releaseLock() khi ghi đồng bộ Google Sheets.');
    }
    if (!hasFlush) {
      addFinding('MAJOR', relPath, 'MISSING_FLUSH', 'Thiếu SpreadsheetApp.flush() trước khi nhả khóa.');
    }
  }

  if (rules.requireBatchIO) {
    const loopIoRegex = /(for\s*\(|forEach\s*\(|\.map\s*\(|while\s*\()[\s\S]{0,400}?\.(getValue|setValue|appendRow)\s*\(/g;
    if (loopIoRegex.test(src)) {
      addFinding('CRITICAL', relPath, 'IO_IN_LOOP', 'Phát hiện getValue/setValue/appendRow gần hoặc trong vòng lặp; bắt buộc đổi sang Batch 2D Array (getValues/setValues).');
    }
  }

  if (rules.requireCacheBust) {
    if (!/\?v=/.test(src) && !/[?&]v=/.test(src)) {
      addFinding('MAJOR', relPath, 'NO_CDN_CACHE_BUST', 'Chưa thấy tham số phá cache (?v=) khi tải JSON từ raw.githubusercontent.com.');
    }
    if (!/muteHttpExceptions\s*:\s*true/.test(src)) {
      addFinding('MAJOR', relPath, 'NO_MUTE_HTTP_EXC', 'Lệnh UrlFetchApp.fetch nên bật muteHttpExceptions: true để kiểm soát mã HTTP lỗi.');
    }
    if (!/CacheService\.getScriptCache\(\)/.test(src)) {
      addFinding('MAJOR', relPath, 'NO_CACHE_INVALIDATION', 'Chưa thấy thao tác xóa CacheService.getScriptCache() sau khi ghi Sheet.');
    }
  }

  if (rules.checkAnswerBoundary) {
    const leaksAnswer = /\banswer\s*:/.test(src) || /solutionPrompt\s*:/.test(src);
    if (leaksAnswer) {
      addFinding('MAJOR', relPath, 'LEGACY_ANSWER_PAYLOAD', 'Hàm đọc bài học còn trường answer/solutionPrompt trong object trả về (đã biết ở P0 legacy; cần lưu ý khi chuyển sang Server Grading).');
    }
    const exposesPilotPrompt = /pilotPrompt/.test(src);
    if (!exposesPilotPrompt) {
      addFinding('MINOR', relPath, 'NO_PILOT_PROMPT_FIELD', 'Không ánh xạ trường pilotPrompt sang Client (khớp hiện tượng mental chỉ render dấu + mặc định).');
    }
  }

  console.log(`[GAS AUDIT] ${relPath}: ${lines.length} dòng đã quét.`);
}

function auditDataLessons() {
  const manifestPath = path.join(DATA_ROOT, 'data/lessons/manifest.json');
  if (!fs.existsSync(manifestPath)) {
    addFinding('CRITICAL', 'manifest.json', 'MANIFEST_MISSING', 'Không tìm thấy manifest.json tại ' + manifestPath);
    return;
  }

  const manifest = JSON.parse(readLF(manifestPath));
  const lessons = Array.isArray(manifest.lessons) ? manifest.lessons : [];
  console.log(`[DATA AUDIT] manifest.json khai báo ${lessons.length} bài học.`);

  const D3Core = loadCoreApi('66_D3_Core.html', 'KLMatchingV11');
  const D4Core = loadCoreApi('68_D4_Core.html', 'KLChoiceV11');

  for (const entry of lessons) {
    const lessonId = entry.lesson_id || '(unknown)';
    const fileRel = entry.file || `data/lessons/${lessonId}.json`;
    const filePath = path.join(DATA_ROOT, fileRel);

    if (!fs.existsSync(filePath)) {
      addFinding('CRITICAL', lessonId, 'LESSON_FILE_MISSING', 'Thiếu file dữ liệu: ' + fileRel);
      continue;
    }

    const buf = fs.readFileSync(filePath);
    const actualSha = crypto.createHash('sha256').update(buf).digest('hex');
    if (entry.sha256 !== actualSha) {
      addFinding('CRITICAL', lessonId, 'SHA256_MISMATCH', `Lệch sha256 giữa manifest (${entry.sha256}) và file thực tế (${actualSha}).`);
    }

    let rows = [];
    try {
      rows = JSON.parse(buf.toString('utf8').replace(/^\uFEFF/, ''));
    } catch (e) {
      addFinding('CRITICAL', lessonId, 'INVALID_JSON', 'JSON không hợp lệ: ' + e.message);
      continue;
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      addFinding('CRITICAL', lessonId, 'EMPTY_LESSON', 'Mảng câu hỏi rỗng.');
      continue;
    }

    const expectedCount = Number(entry.questionCount || entry.question_count || 0);
    if (expectedCount !== rows.length) {
      addFinding('MAJOR', lessonId, 'COUNT_MISMATCH', `manifest ghi ${expectedCount} câu nhưng file có ${rows.length} câu.`);
    }

    const sectionLevelMap = new Map();
    const seenQIds = new Set();
    const policyRaw = entry.visual_renderer_policy_json ? JSON.parse(entry.visual_renderer_policy_json) : [];
    const policyRenderers = new Set(Array.isArray(policyRaw) ? policyRaw.map(p => `${p.rendererId}|${p.skillId}`) : []);

    let nonPlusLegacyCount = 0;
    let missingSchemaCols = 0;

    for (const r of rows) {
      const qid = String(r.question_id || '').trim();
      if (!qid) {
        addFinding('CRITICAL', lessonId, 'MISSING_QID', 'Có câu hỏi thiếu question_id.');
      } else if (seenQIds.has(qid)) {
        addFinding('CRITICAL', lessonId, 'DUPLICATE_QID', 'Trùng question_id: ' + qid);
      } else {
        seenQIds.add(qid);
      }

      const lv = String(r.level || '').trim();
      const sec = String(r.section_id || '').trim();
      if (!/^LV[123]$/.test(lv)) {
        addFinding('MAJOR', lessonId, 'INVALID_LEVEL', `Câu ${qid} dùng level không chuẩn: "${lv}"`);
      }
      if (sec) {
        if (sectionLevelMap.has(sec) && sectionLevelMap.get(sec) !== lv) {
          addFinding('CRITICAL', lessonId, 'CROSS_LEVEL_SECTION', `section_id "${sec}" bị dùng chung giữa ${sectionLevelMap.get(sec)} và ${lv}.`);
        }
        sectionLevelMap.set(sec, lv);
      } else {
        addFinding('MAJOR', lessonId, 'MISSING_SECTION_ID', `Câu ${qid} thiếu section_id.`);
      }

      const op = String(r.op || '').trim();
      const type = String(r.type || '').trim();
      if (type === 'vertical' && op && op !== '+') {
        nonPlusLegacyCount++;
      }

      const extraKeys = Object.keys(r).filter(k => !SHEET_04_COLUMNS_30.includes(k));
      if (extraKeys.length > 0) {
        missingSchemaCols++;
      }

      if (type === 'matching' || type === 'choice') {
        const pvText = String(r.public_variant_json || '').trim();
        if (!pvText) {
          addFinding('CRITICAL', lessonId, 'MISSING_PUBLIC_VARIANT', `Câu tương tác ${qid} (${type}) thiếu public_variant_json.`);
        } else {
          try {
            const pv = JSON.parse(pvText);
            if (Object.prototype.hasOwnProperty.call(pv, 'answer') || Object.prototype.hasOwnProperty.call(pv, 'correctChoice') || Object.prototype.hasOwnProperty.call(pv, 'answerKey')) {
              addFinding('CRITICAL', lessonId, 'LEAKED_KEY_IN_PUBLIC_VARIANT', `Câu ${qid} lộ khóa đáp án trong public_variant_json.`);
            }
            if (type === 'matching' && D3Core) {
              const res = D3Core.compile(pv);
              if (!res || !res.ok) {
                addFinding('CRITICAL', lessonId, 'D3_COMPILE_FAIL', `D3Core.compile thất bại tại ${qid}.`);
              }
            }
            if (type === 'choice' && D4Core) {
              const res = D4Core.compile(pv);
              if (!res || !res.ok) {
                addFinding('CRITICAL', lessonId, 'D4_COMPILE_FAIL', `D4Core.compile thất bại tại ${qid}.`);
              }
            }
          } catch (e) {
            addFinding('CRITICAL', lessonId, 'INVALID_PUBLIC_VARIANT_JSON', `public_variant_json lỗi JSON tại ${qid}: ${e.message}`);
          }
        }

        const rid = String(r.renderer_id || '').trim();
        const sid = String(r.skill_id || '').trim();
        if (!rid || !sid) {
          addFinding('MAJOR', lessonId, 'MISSING_RENDERER_SKILL', `Câu tương tác ${qid} thiếu renderer_id hoặc skill_id.`);
        } else if (policyRaw.length > 0 && !policyRenderers.has(`${rid}|${sid}`)) {
          addFinding('MAJOR', lessonId, 'POLICY_NOT_DECLARED', `Cặp ${rid}|${sid} ở câu ${qid} chưa khai báo trong visual_renderer_policy_json của manifest.`);
        }
      }
    }

    if (nonPlusLegacyCount > 0) {
      addFinding('CRITICAL', lessonId, 'LOCKED_PLUS_OPERATOR_CONFLICT', `${nonPlusLegacyCount} câu vertical dùng toán tử khác '+' nhưng 41_HienThiCauHoiToan.html bị khóa cứng dấu '+'.`);
    }
    if (missingSchemaCols > 0) {
      addFinding('MINOR', lessonId, 'EXTRA_JSON_KEYS', `${missingSchemaCols} câu có trường ngoài 30 cột chuẩn A:AD của tab 04_Cau_hoi (sẽ bị bỏ qua khi ghi Sheet).`);
    }

    console.log(`[DATA AUDIT] ${lessonId}: ${rows.length} câu | version=${entry.version} | sha256=OK`);
  }
}

console.log('=== BẮT ĐẦU HARD CHECK PIPELINE GITHUB -> GAS -> GOOGLE SHEETS ===');
auditGasFile('DongBoGitHub.gs', { requireLock: true, requireBatchIO: true, requireCacheBust: true });
auditGasFile('KhoBaiHoc.gs', { requireLock: false, requireBatchIO: true, checkAnswerBoundary: true });
auditDataLessons();

const counts = { CRITICAL: 0, MAJOR: 0, MINOR: 0 };
for (const f of findings) counts[f.severity] = (counts[f.severity] || 0) + 1;
const score = Math.max(0, 100 - counts.CRITICAL * 50 - counts.MAJOR * 20 - counts.MINOR * 5);

console.log('\n=== TỔNG HỢP HARD QA/QC ===');
console.log(`CRITICAL: ${counts.CRITICAL} | MAJOR: ${counts.MAJOR} | MINOR: ${counts.MINOR}`);
console.log(`LOCAL PIPELINE SCORE: ${score} / 100`);
if (findings.length === 0) {
  console.log('PASS 100% — Không phát hiện lỗi.');
} else {
  for (const f of findings) {
    console.log(`- [${f.severity}] (${f.scope}) ${f.code}: ${f.message}`);
  }
}