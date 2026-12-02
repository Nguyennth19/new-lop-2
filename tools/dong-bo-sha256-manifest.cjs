/* File: tools/dong-bo-sha256-manifest.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_ROOT = 'F:/Projects/new-lop-2-data';
const manifestPath = path.join(DATA_ROOT, 'data/lessons/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));

let updated = 0;
for (const l of (manifest.lessons || [])) {
  if (!l || !l.file) continue;
  const fpath = path.join(DATA_ROOT, l.file);
  if (!fs.existsSync(fpath)) continue;
  const realSha = crypto.createHash('sha256').update(fs.readFileSync(fpath)).digest('hex');
  if (l.sha256 !== realSha) {
    console.log(`[FIX SHA] ${l.lesson_id}: ${String(l.sha256 || '').slice(0, 10)} -> ${realSha.slice(0, 10)}`);
    l.sha256 = realSha;
    updated++;
  }
}

if (updated > 0) {
  fs.writeFileSync(manifestPath, (JSON.stringify(manifest, null, 2) + '\n').replace(/\r\n/g, '\n'), 'utf8');
  console.log(`[UPDATED OK] Đã chuẩn hóa sha256 cho ${updated} bài trong manifest.json`);
} else {
  console.log('[OK] Tất cả sha256 trong manifest.json đã khớp.');
}