/* File: tools/kiem-duyet-lo-trinh-dong.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');

const CODE_ROOT = 'F:/Projects/new-lop-2';
const DATA_ROOT = 'F:/Projects/new-lop-2-data';
const readLF = (p) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

const errors = [];

// 1. Kiểm tra cơ chế lộ trình động & hủy cache trong code
const checks = [
  { file: 'DuLieuToanSheet.gs', must: ['function layDanhSachLoTrinhTuSheet', 'kho_lo_trinh_v1'] },
  { file: 'DongBoGitHub.gs', must: ['kho_lo_trinh_v1'] },
  { file: '12_DuLieuLoTrinh.html', must: ['dongBoLoTrinhTuMayChu', 'layDanhSachLoTrinhTuSheet', 'mergeRoadmapItemsFromSheet'] }
];

for (const c of checks) {
  const p = path.join(CODE_ROOT, c.file);
  if (!fs.existsSync(p)) {
    errors.push('Thiếu file: ' + c.file);
    continue;
  }
  const src = readLF(p);
  try {
    new vm.Script(src, { filename: c.file });
  } catch (e) {
    errors.push('Lỗi cú pháp trong ' + c.file + ': ' + e.message);
  }
  for (const kw of c.must) {
    if (!src.includes(kw)) errors.push(c.file + ' thiếu thành phần bắt buộc: ' + kw);
  }
}

// 2. Kiểm tra schema manifest.json cho toàn bộ bài học trên data-lessons
const manifestPath = path.join(DATA_ROOT, 'data/lessons/manifest.json');
if (!fs.existsSync(manifestPath)) {
  errors.push('Không tìm thấy ' + manifestPath);
} else {
  const manifest = JSON.parse(readLF(manifestPath));
  const lessons = Array.isArray(manifest.lessons) ? manifest.lessons : [];
  const requiredFields = ['lesson_id', 'title', 'file', 'rawUrl', 'questionCount', 'question_count', 'version', 'sha256', 'updatedAt'];
  for (const l of lessons) {
    const lid = l && l.lesson_id ? l.lesson_id : '(no-id)';
    for (const f of requiredFields) {
      if (l[f] === undefined || l[f] === null || l[f] === '') {
        errors.push('[manifest:' + lid + '] Thiếu trường bắt buộc: ' + f);
      }
    }
    if (l.file) {
      const fpath = path.join(DATA_ROOT, l.file);
      if (!fs.existsSync(fpath)) {
        errors.push('[manifest:' + lid + '] Không tồn tại file bài học: ' + l.file);
      } else {
        const realSha = crypto.createHash('sha256').update(fs.readFileSync(fpath)).digest('hex');
        if (l.sha256 && l.sha256 !== realSha) {
          errors.push('[manifest:' + lid + '] Lệch sha256 (manifest=' + l.sha256.slice(0, 10) + ', file=' + realSha.slice(0, 10) + ')');
        }
      }
    }
  }
}

if (errors.length) {
  console.error('[FAIL KIỂM DUYỆT LỘ TRÌNH ĐỘNG] Phát hiện ' + errors.length + ' lỗi:');
  errors.forEach(e => console.error(' - ' + e));
  process.exitCode = 1;
} else {
  console.log('[PASS KIỂM DUYỆT LỘ TRÌNH ĐỘNG] 0 lỗi — Code lộ trình động, xóa cache & manifest.json đều đạt chuẩn 100%!');
}
