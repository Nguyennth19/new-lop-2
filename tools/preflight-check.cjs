/* File: tools/preflight-check.cjs */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const CODE_ROOT = 'F:/Projects/new-lop-2';
const DATA_ROOT = 'F:/Projects/new-lop-2-data';

function gitSafe(cwd, args) {
  try { return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim(); }
  catch (e) { return '(lỗi: ' + e.message + ')'; }
}

const codeBranch = gitSafe(CODE_ROOT, ['rev-parse', '--abbrev-ref', 'HEAD']);
const dataBranch = gitSafe(DATA_ROOT, ['rev-parse', '--abbrev-ref', 'HEAD']);
const dirtyCount = gitSafe(CODE_ROOT, ['status', '-s']).split(/\r?\n/).filter(Boolean).length;
const hookActive = fs.existsSync(path.join(CODE_ROOT, '.git/hooks/pre-push'));

console.log('=== PREFLIGHT CHECK DỰ ÁN NEW-LOP-2 ===');
console.log('Code repo (' + CODE_ROOT + '): branch=' + codeBranch + ' | dirty_files=' + dirtyCount);
console.log('Data repo (' + DATA_ROOT + '): branch=' + dataBranch);
console.log('Git hook pre-push (chặn push thẳng be-hoc): ' + (hookActive ? 'ĐANG BẬT' : 'CHƯA CÀI'));
console.log('Luồng chuẩn:');
console.log(' - Code -> be-hoc      : node tools/push-pr-behoc.cjs <commit> <ten-nhanh-pr> (PR-ONLY)');
console.log(' - Data -> data-lessons: compiler -> hard-gate-v2 -> kiem-duyet-lo-trinh-dong -> push data-lessons');