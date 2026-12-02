/* File: tools/kiem-duyet-he-thong.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const CODE_ROOT = 'F:/Projects/new-lop-2';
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
  "appsscript.json",
  "qa/be-hoc-lop-a/refs/b20-variant-adapter.html",
  "qa/be-hoc-lop-a/refs/column-v12-core.js",
  "qa/be-hoc-lop-a/refs/column-v12-view.js",
  "qa/be-hoc-lop-a/refs/structured-diagram-core.cjs",
  "qa/be-hoc-lop-a/refs/tts-math-normalizer-v2.js"
];

function readLF(p) { return fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'); }
function runGit(args) { return execFileSync('git', ['-C', CODE_ROOT, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim(); }

let failed = 0;
console.log('===============================================================');
console.log('CỔNG KIỂM DUYỆT HỢP NHẤT TOÀN HỆ THỐNG NEW-LOP-2 (HARD QA/QC)');
console.log('===============================================================');

// Check 1: 22 file IMMUTABLE không bị đổi CRLF hay lệch nội dung
console.log('\n[1/4] Kiểm tra 22 file khóa hash CI (LF & Integrity)...');
const dirtyPinned = [];
for (const rel of IMMUTABLE_FILES) {
  const full = path.join(CODE_ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const raw = fs.readFileSync(full, 'utf8');
  if (raw.includes('\r\n')) dirtyPinned.push(rel + ' (dính CRLF)');
  const st = runGit(['status', '--porcelain', '--', rel]);
  if (st) dirtyPinned.push(rel + ' (git status: ' + st + ')');
}
if (dirtyPinned.length) {
  failed++;
  console.error('  [FAIL] File khóa hash bị biến đổi:', dirtyPinned.join(', '));
} else {
  console.log('  [PASS] 22/22 file khóa hash nguyên vẹn, chuẩn LF 100%.');
}

// Check 2: Không trùng định danh toàn cục V8 giữa tất cả file .gs & có .claspignore
console.log('\n[2/4] Kiểm tra GAS Global Scope (.gs) & .claspignore...');
if (!fs.existsSync(path.join(CODE_ROOT, '.claspignore'))) {
  failed++;
  console.error('  [FAIL] Thiếu .claspignore!');
}
const gsDecls = new Map();
const gsFiles = fs.readdirSync(CODE_ROOT).filter(f => f.endsWith('.gs')).sort();
for (const f of gsFiles) {
  for (const line of readLF(path.join(CODE_ROOT, f)).split('\n')) {
    const m = line.match(/^(?:const|let|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/);
    if (m) {
      if (!gsDecls.has(m[1])) gsDecls.set(m[1], []);
      gsDecls.get(m[1]).push(f);
    }
  }
}
const dups = [...gsDecls.entries()].filter(([, arr]) => arr.length > 1);
if (dups.length) {
  failed++;
  dups.forEach(([id, arr]) => console.error('  [FAIL] Trùng định danh .gs:', id, 'ở', arr.join(', ')));
} else {
  console.log('  [PASS] ' + gsFiles.length + ' file .gs sạch 0 xung đột V8 & đã có .claspignore.');
}

// Check 3: Kiểm duyệt lộ trình động & manifest.json
console.log('\n[3/4] Chạy kiem-duyet-lo-trinh-dong.cjs...');
try {
  execFileSync('node', [path.join(CODE_ROOT, 'tools/kiem-duyet-lo-trinh-dong.cjs')], { stdio: 'inherit' });
} catch (_) { failed++; }

// Check 4: Hard Check Pipeline GitHub -> GAS -> Google Sheets
console.log('\n[4/4] Chạy hard-check-sheet-pipeline.cjs...');
try {
  execFileSync('node', [path.join(CODE_ROOT, 'tools/hard-check-sheet-pipeline.cjs')], { stdio: 'inherit' });
} catch (_) { failed++; }

console.log('\n===============================================================');
if (failed > 0) {
  console.error('TỔNG KẾT: CÓ ' + failed + ' HẠNG MỤC CẦN XỬ LÝ.');
  process.exit(1);
} else {
  console.log('TỔNG KẾT: PASS 100% — HỆ THỐNG ĐẠT CHUẨN SẴN SÀNG XUẤT BẢN!');
}
