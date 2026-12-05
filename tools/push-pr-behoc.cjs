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

  /* PREFLIGHT_CI_ALLOWLIST_GUARD_START */
  // Đối chiếu trực tiếp allowlist A/M và hash-object từ .github/workflows/be-hoc-layer-a-no-deploy.yml trước khi push
  {
    const wfFile = path.join(WT_DIR, '.github/workflows/be-hoc-layer-a-no-deploy.yml');
    if (fs.existsSync(wfFile)) {
      const wfText = fs.readFileSync(wfFile, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
      const baseMatch = wfText.match(/^\s*base=([0-9a-f]{40})\s*$/m);
      const addMatch = wfText.match(/A\)\n\s+case "\$filename" in\n\s+([^\n]+?)\)\s*;;/m);
      const modMatch = wfText.match(/M\)\n\s+case "\$filename" in\n\s+([^\n]+?)\)\s*;;/m);

      const globToRegExp = (pat) => {
        const escaped = pat.replace(/[.+^$()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
        return new RegExp('^' + escaped + '$');
      };

      if (baseMatch && addMatch && modMatch) {
        const baseSha = baseMatch[1];
        const addRes = addMatch[1].split('|').map(s => s.trim()).filter(Boolean).map(globToRegExp);
        const modRes = modMatch[1].split('|').map(s => s.trim()).filter(Boolean).map(globToRegExp);
        const diffLines = runGit(WT_DIR, ['diff', '--name-status', baseSha, 'HEAD']).split(/\r?\n/).filter(Boolean);
        const violations = [];

        for (const line of diffLines) {
          const parts = line.split('\t');
          const st = parts[0];
          const fn = parts[1];
          if (!fn) continue;
          if (st === 'A') {
            if (!addRes.some(r => r.test(fn))) violations.push('UNAPPROVED_ADD ' + fn);
          } else if (st === 'M') {
            if (!modRes.some(r => r.test(fn))) violations.push('UNAPPROVED_MODIFY ' + fn);
          } else {
            violations.push('UNAPPROVED_STATUS ' + st + ' ' + fn);
          }
        }

        // Kiểm tra các dòng khóa git hash-object cố định trong workflow
        const pinnedRe = /test "\$\(git hash-object ([^)]+)\)" = ([0-9a-f]{40})/g;
        let pm;
        while ((pm = pinnedRe.exec(wfText)) !== null) {
          const fTarget = pm[1].trim();
          const expectedHash = pm[2].trim();
          const actualHash = runGit(WT_DIR, ['hash-object', fTarget]);
          if (actualHash !== expectedHash) {
            violations.push('HASH_LOCK_MISMATCH ' + fTarget + ' (expected ' + expectedHash + ', got ' + actualHash + ')');
          }
        }

        if (violations.length > 0) {
          console.error('[CHẶN PRE-FLIGHT CI] PR sẽ đỏ trên be-hoc-layer-a-no-deploy.yml:');
          violations.forEach(v => console.error('  - ' + v));
          process.exit(1);
        }
        console.log('      -> Pre-flight CI Allowlist & Hash-Lock: PASS (0 vi phạm)');
      }
    }
  }
/* PREFLIGHT_CI_ALLOWLIST_GUARD_END */

  /* VISUAL_LOCK_GUARD_START */
  {
    const visWfFile = path.join(WT_DIR, '.github/workflows/be-hoc-visual-no-deploy.yml');
    if (fs.existsSync(visWfFile)) {
      const visText = fs.readFileSync(visWfFile, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
      const visRe = /test "\$\(git hash-object ([^)]+)\)" = ([0-9a-f]{40})/g;
      let vmMatch;
      const visErrs = [];
      while ((vmMatch = visRe.exec(visText)) !== null) {
        const fTarget = vmMatch[1].trim();
        const expected = vmMatch[2].trim();
        const actual = runGit(WT_DIR, ['hash-object', fTarget]);
        if (actual !== expected) {
          visErrs.push('VISUAL_HASH_MISMATCH ' + fTarget + ' (expected ' + expected + ', got ' + actual + ')');
        }
      }
      if (visErrs.length > 0) {
        console.error('[CHẶN PRE-FLIGHT VISUAL LOCK] PR sẽ đỏ trên be-hoc-visual-no-deploy.yml:');
        visErrs.forEach(e => console.error('  - ' + e));
        process.exit(1);
      }
      console.log('      -> Pre-flight Visual Workflow Hash-Lock: PASS');
    }
  }
/* VISUAL_LOCK_GUARD_END */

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