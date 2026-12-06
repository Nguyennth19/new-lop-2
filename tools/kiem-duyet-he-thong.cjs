/* File: tools/kiem-duyet-he-thong.cjs */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const CODE_ROOT = path.resolve(__dirname, '..');
const DATA_ROOT = 'F:/Projects/new-lop-2-data';

const IMMUTABLE_FILES = [
  "19_KhongGianHocToan.html",
  "26_ChamCauHoiToan.html",
  "41_HienThiCauHoiToan.html",
  "43_CSS_ThanhPhanBaiToan.html",
  "44_G75_NormalizerToanV2.html",
  "47_D2V12_Core.html",
  "48_D2V12_View.html",
  "53_Geometry_Core.html",
  "54_Tangram_V12.html",
  "55_Pictograph_Core.html",
  "56_Pictograph_View.html",
  "D2ChamTinCayTest.gs",
  "GiaoDien.html",
  "KhoBaiHoc.gs",
  "MayChu.gs",
  "ThanhTichMayChu.gs",
  "qa/be-hoc-lop-a/refs/b20-variant-adapter.html",
  "qa/be-hoc-lop-a/refs/column-v12-core.js",
  "qa/be-hoc-lop-a/refs/column-v12-view.js",
  "qa/be-hoc-lop-a/refs/structured-diagram-core.cjs",
  "qa/be-hoc-lop-a/refs/tts-math-normalizer-v2.js"
];

const STRICT_UI_COPY_FILES = [
  'DuLieuToanSheet.gs',
  '39_DongBoTienDo.html'
];

const FORBIDDEN_UI_COPY = [
  { name: 'GOOGLE_SHEETS', re: /\bGoogle\s+Sheets?\b/i },
  { name: 'CHUA_CHAM', re: /chưa\s+chấm/i },
  { name: 'MO_PHONG', re: /mô\s+phỏng/i },
  { name: 'SOURCE_TAG', re: /[\(\[]\s*(?:SGK|VBT)\s*[\)\]]/i }
];

const PLACEHOLDER_CIRCLE_SVG_RE = /<circle[^>]*cx="38"[^>]*cy="40"[^>]*r="14"[^>]*fill="#fde68a"/i;

function stripJsComments(src) {
  return String(src || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function main() {
  console.log('===============================================================');
  console.log('CỔNG KIỂM DUYỆT HỢP NHẤT TOÀN HỆ THỐNG NEW-LOP-2 (HARD QA/QC)');
  console.log('===============================================================');

  let failures = 0;

  // [1/5] Kiểm tra 21 file khóa hash CI (LF & Integrity)
  console.log(`\n[1/5] Kiểm tra ${IMMUTABLE_FILES.length} file khóa hash CI (LF & Integrity)...`);
  const statusRaw = execFileSync('git', ['-C', CODE_ROOT, 'status', '--short'], { encoding: 'utf8' });
  const statusMap = new Map();
  for (const line of statusRaw.split(/\r?\n/).filter(Boolean)) {
    const code = line.slice(0, 2).trim();
    const rel = line.slice(3).trim().replace(/^"|"$/g, '');
    statusMap.set(rel, code);
  }
  let hashIssues = 0;
  for (const rel of IMMUTABLE_FILES) {
    const full = path.join(CODE_ROOT, rel);
    if (!fs.existsSync(full)) {
      console.error(`  [FAIL] Thiếu file khóa hash: ${rel}`);
      hashIssues++;
      continue;
    }
    if (statusMap.has(rel)) {
      console.error(`  [FAIL] File khóa hash bị biến đổi: ${rel} (git status: ${statusMap.get(rel)} ${rel})`);
      hashIssues++;
    }
    const raw = fs.readFileSync(full, 'utf8');
    if (/\r\n/.test(raw)) {
      console.error(`  [FAIL] File khóa hash bị CRLF: ${rel}`);
      hashIssues++;
    }
  }
  if (hashIssues === 0) {
    console.log(`  [PASS] ${IMMUTABLE_FILES.length}/${IMMUTABLE_FILES.length} file khóa hash nguyên vẹn, chuẩn LF 100%.`);
  } else {
    failures += hashIssues;
  }

  // [2/5] Kiểm tra GAS Global Scope (.gs) & .claspignore
  console.log('\n[2/5] Kiểm tra GAS Global Scope (.gs) & .claspignore...');
  const gsFiles = fs.readdirSync(CODE_ROOT).filter(f => f.endsWith('.gs')).sort();
  const decls = new Map();
  for (const f of gsFiles) {
    const src = fs.readFileSync(path.join(CODE_ROOT, f), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    for (const line of src.split('\n')) {
      const m = line.match(/^(?:const|let|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/);
      if (m) {
        if (!decls.has(m[1])) decls.set(m[1], []);
        decls.get(m[1]).push(f);
      }
    }
  }
  const dups = [...decls.entries()].filter(([, arr]) => arr.length > 1);
  if (dups.length > 0) {
    console.error('  [FAIL] Trùng định danh GAS V8:', dups.map(([k, v]) => `${k} @ ${v.join(',')}`).join(' | '));
    failures++;
  } else {
    const hasClaspIgnore = fs.existsSync(path.join(CODE_ROOT, '.claspignore'));
    console.log(`  [PASS] ${gsFiles.length} file .gs sạch 0 xung đột V8${hasClaspIgnore ? ' & đã có .claspignore.' : '.'}`);
  }

  // [3/5] Chạy kiem-duyet-lo-trinh-dong.cjs
  console.log('\n[3/5] Chạy kiem-duyet-lo-trinh-dong.cjs...');
  try {
    execFileSync(process.execPath, [path.join(CODE_ROOT, 'tools/kiem-duyet-lo-trinh-dong.cjs')], { stdio: 'inherit' });
  } catch (_) {
    failures++;
  }

  // [4/5] Chạy hard-check-sheet-pipeline.cjs
  console.log('\n[4/5] Chạy hard-check-sheet-pipeline.cjs...');
  try {
    execFileSync(process.execPath, [path.join(CODE_ROOT, 'tools/hard-check-sheet-pipeline.cjs')], { stdio: 'inherit' });
  } catch (_) {
    failures++;
  }

  // [5/5] UI Copy Guard (Editable Files) & Báo cáo Định mức Bài học
  console.log('\n[5/5] Chạy UI Copy Guard & Kiểm kê Định mức Bài học (Đợt A)...');
  let copyErrors = 0;
  for (const rel of STRICT_UI_COPY_FILES) {
    const full = path.join(CODE_ROOT, rel);
    if (!fs.existsSync(full)) continue;
    const codeNoComments = stripJsComments(fs.readFileSync(full, 'utf8'));
    for (const rule of FORBIDDEN_UI_COPY) {
      if (rule.re.test(codeNoComments)) {
        console.error(`  [FAIL UI COPY GUARD] ${rel} còn chứa chuỗi kỹ thuật bị cấm: ${rule.name}`);
        copyErrors++;
      }
    }
  }
  if (copyErrors === 0) {
    console.log(`  [PASS] UI Copy Guard sạch 100% trên ${STRICT_UI_COPY_FILES.join(', ')}.`);
  } else {
    failures += copyErrors;
  }

  // Báo cáo nhanh định mức & SVG giữ chỗ trên các file data bài học hiện có (phục vụ Đợt C, không chặn Đợt A)
  const lessonsDir = path.join(DATA_ROOT, 'data/lessons');
  if (fs.existsSync(lessonsDir)) {
    const lessonFiles = fs.readdirSync(lessonsDir).filter(f => /^toan_b\d+\.json$/i.test(f)).sort();
    for (const lf of lessonFiles) {
      try {
        const rows = JSON.parse(fs.readFileSync(path.join(lessonsDir, lf), 'utf8').replace(/^\uFEFF/, ''));
        const dist = { LV1: 0, LV2: 0, LV3: 0 };
        let placeholderSvg = 0;
        let inlineSvgNoAsset = 0;
        for (const r of rows) {
          if (dist[r.level] !== undefined) dist[r.level]++;
          if (r.svg && PLACEHOLDER_CIRCLE_SVG_RE.test(String(r.svg))) placeholderSvg++;
          else if (r.svg && !r.asset_id) inlineSvgNoAsset++;
        }
        const over12 = Object.entries(dist).filter(([, n]) => n > 12).map(([k, n]) => `${k}=${n}`);
        const notes = [];
        if (over12.length) notes.push('vượt 12 câu: ' + over12.join(', '));
        if (placeholderSvg) notes.push(`${placeholderSvg} SVG giữ chỗ`);
        if (inlineSvgNoAsset) notes.push(`${inlineSvgNoAsset} SVG inline chưa gắn asset_id`);
        console.log(`  [DATA BALANCE] ${lf.replace('.json', '')}: LV1=${dist.LV1}, LV2=${dist.LV2}, LV3=${dist.LV3}${notes.length ? ' -> [Lưu ý Đợt C: ' + notes.join(' | ') + ']' : ' -> Đạt chuẩn định mức!'}`);
      } catch (_) {}
    }
  }

  console.log('\n===============================================================');
  if (failures === 0) {
    console.log('TỔNG KẾT: PASS 100% — HỆ THỐNG ĐẠT CHUẨN SẴN SÀNG XUẤT BẢN!');
  } else {
    console.log(`TỔNG KẾT: CÓ ${failures} HẠNG MỤC CẦN XỬ LÝ.`);
    process.exit(1);
  }
}

main();
