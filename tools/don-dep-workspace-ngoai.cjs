/* File: tools/don-dep-workspace-ngoai.cjs */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PROJECTS_ROOT = 'F:/Projects';
const CODE_ROOT = 'F:/Projects/new-lop-2';
const ARCHIVE_OUTER = 'F:/Projects/_ARCHIVE_NEW_LOP_2/old-folders';

const APPLY = process.argv.includes('--apply');
const PRUNE_BRANCHES = process.argv.includes('--prune-branches');

const STALE_DIRS = [
  '_ai-index',
  'be-hoc',
  'docs',
  'handover',
  'integration',
  'lab',
  'main',
  'qa',
  'review'
];

const PROTECTED_BRANCHES = new Set([
  'be-hoc',
  'main',
  'master',
  'data-lessons',
  'feat/multi-lesson-b21'
]);

function safeGit(args) {
  return execFileSync('git', ['-C', CODE_ROOT, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
}

function main() {
  console.log('===============================================================');
  console.log('DỌN DẸP WORKSPACE F:/Projects & NHÁNH GIT LOCAL (' + (APPLY ? 'CHẾ ĐỘ THỰC THI' : 'CHẾ ĐỘ XEM TRƯỚC DRY-RUN') + ')');
  console.log('===============================================================');

  // 1. Kiểm tra các thư mục bản sao cũ ngoài 2 kho chính
  const foundDirs = STALE_DIRS.filter(d => {
    const full = path.join(PROJECTS_ROOT, d);
    return fs.existsSync(full) && !fs.existsSync(path.join(full, '.git'));
  });

  console.log(`\n[1/2] Thư mục bản sao cũ ngoài Git worktree cần gom vào Archive (${foundDirs.length}):`);
  for (const d of foundDirs) {
    const src = path.join(PROJECTS_ROOT, d);
    const dst = path.join(ARCHIVE_OUTER, d);
    if (APPLY) {
      fs.mkdirSync(ARCHIVE_OUTER, { recursive: true });
      fs.renameSync(src, dst);
      console.log(`  [MOVED] ${src} -> ${dst}`);
    } else {
      console.log(`  [PLAN ] ${src} -> ${dst}`);
    }
  }
  if (foundDirs.length === 0) {
    console.log('  Không còn thư mục bản sao cũ nào trong F:/Projects.');
  }

  // 2. Kiểm kê các nhánh local đã merge hoàn toàn vào origin/be-hoc
  const curBranch = safeGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  const mergedRaw = safeGit(['branch', '--merged', 'origin/be-hoc']);
  const deletableBranches = mergedRaw
    .split(/\r?\n/)
    .map(b => b.replace(/^\*?\s*/, '').trim())
    .filter(b => b && b !== curBranch && !PROTECTED_BRANCHES.has(b));

  console.log(`\n[2/2] Nhánh local đã merge 100% vào origin/be-hoc có thể dọn an toàn: ${deletableBranches.length} nhánh`);
  if (deletableBranches.length > 0) {
    console.log('  Mẫu 15 nhánh đầu:', deletableBranches.slice(0, 15).join(', '));
  }

  if (APPLY && PRUNE_BRANCHES) {
    let deleted = 0;
    for (const b of deletableBranches) {
      try {
        safeGit(['branch', '-d', b]);
        deleted++;
      } catch (_) {}
    }
    console.log(`  [PRUNED] Đã dọn an toàn ${deleted}/${deletableBranches.length} nhánh local đã merge.`);
  } else if (!APPLY) {
    console.log('\nChưa thay đổi gì trên ổ đĩa. Để thực thi thật, chạy:');
    console.log('  node tools/don-dep-workspace-ngoai.cjs --apply --prune-branches');
  }
}

main();