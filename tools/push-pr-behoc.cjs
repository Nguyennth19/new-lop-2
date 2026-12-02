/* File: tools/push-pr-behoc.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');

const CODE_ROOT = 'F:/Projects/new-lop-2';
const WT_DIR = 'F:/Projects/new-lop-2-pr-tmp';

const commitRef = process.argv[2];
const prBranch = process.argv[3];

if (!commitRef || !prBranch) {
  console.error('Cách dùng: node tools/push-pr-behoc.cjs <mã-commit> <tên-nhánh-pr>');
  console.error('Ví dụ:    node tools/push-pr-behoc.cjs b3156ba feat/dynamic-roadmap-b22');
  process.exit(1);
}

const forbidden = new Set(['be-hoc', 'main', 'master', 'data-lessons']);
if (forbidden.has(prBranch.trim().toLowerCase())) {
  console.error('[CHẶN] Không được dùng tên nhánh bảo vệ làm nhánh PR: ' + prBranch);
  process.exit(1);
}

function runGit(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
}

function cleanupWorktree() {
  if (fs.existsSync(WT_DIR)) {
    try { runGit(CODE_ROOT, ['worktree', 'remove', '--force', WT_DIR]); } catch (_) {}
  }
}

try {
  cleanupWorktree();
  console.log('[1/5] Tải trạng thái mới nhất của origin/be-hoc...');
  runGit(CODE_ROOT, ['fetch', 'origin', 'be-hoc']);

  console.log('[2/5] Tạo worktree tạm sạch tại ' + WT_DIR + '...');
  runGit(CODE_ROOT, ['worktree', 'add', '--detach', WT_DIR, 'origin/be-hoc']);

  console.log('[3/5] Ghép riêng commit ' + commitRef + ' lên nền origin/be-hoc...');
  runGit(WT_DIR, ['cherry-pick', commitRef]);

  console.log('[4/5] Kiểm tra cú pháp các file runtime đã thay đổi...');
  const changed = runGit(WT_DIR, ['diff', '--name-only', 'origin/be-hoc..HEAD']).split(/\r?\n/).filter(Boolean);
  for (const rel of changed) {
    if (rel.endsWith('.gs') || rel.endsWith('.cjs') || rel.endsWith('.js')) {
      const full = path.join(WT_DIR, rel);
      if (fs.existsSync(full)) {
        const src = fs.readFileSync(full, 'utf8').replace(/^\uFEFF/, '');
        new vm.Script(src, { filename: rel });
      }
    }
  }
  console.log('      -> Đã kiểm tra ' + changed.length + ' file thay đổi: OK');

  console.log('[5/5] Đẩy lên nhánh PR origin/' + prBranch + '...');
  runGit(WT_DIR, ['push', '-u', 'origin', 'HEAD:refs/heads/' + prBranch]);

  console.log('\n[PASS] Đã đẩy nhánh PR thành công!');
  console.log('Mở link sau để tạo PR và Merge vào be-hoc:');
  console.log('https://github.com/Nguyennth19/new-lop-2/compare/be-hoc...' + prBranch + '?expand=1');
} catch (err) {
  console.error('[FAIL] ' + (err.stderr ? String(err.stderr).trim() : err.message));
  process.exitCode = 1;
} finally {
  cleanupWorktree();
}