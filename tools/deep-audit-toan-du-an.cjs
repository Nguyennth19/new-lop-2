/* File: tools/deep-audit-toan-du-an.cjs */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const PROJECTS_ROOT = 'F:/Projects';
const CODE_ROOT = 'F:/Projects/new-lop-2';
const DATA_ROOT = 'F:/Projects/new-lop-2-data';

function readLF(fp) {
  return fs.readFileSync(fp, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
}

function safeGit(cwd, args) {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch (e) {
    return '(git error: ' + (e.message || '').split('\n')[0] + ')';
  }
}

function walkStats(dir, skipNames = new Set(['.git', 'node_modules'])) {
  let files = 0;
  let bytes = 0;
  if (!fs.existsSync(dir)) return { files, bytes };
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    let entries = [];
    try { entries = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const ent of entries) {
      if (skipNames.has(ent.name)) continue;
      const full = path.join(cur, ent.name);
      if (ent.isDirectory()) {
        stack.push(full);
      } else {
        files++;
        try { bytes += fs.statSync(full).size; } catch {}
      }
    }
  }
  return { files, bytes };
}

function fmtKB(bytes) {
  return (bytes / 1024).toFixed(1) + ' KB';
}

function main() {
  console.log('========================================================================');
  console.log('DEEP RE-CHECK & HARD QA/QC TOÀN BỘ DỰ ÁN NEW-LOP-2 (CHỈ ĐỌC 100%)');
  console.log('========================================================================');

  // 1. KIỂM KÊ THƯ MỤC F:\Projects & WORKTREES
  console.log('\n=== 1. KIỂM KÊ THƯ MỤC TRONG F:/Projects & GIT WORKTREES ===');
  if (fs.existsSync(PROJECTS_ROOT)) {
    for (const ent of fs.readdirSync(PROJECTS_ROOT, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!ent.isDirectory()) continue;
      const full = path.join(PROJECTS_ROOT, ent.name);
      const st = walkStats(full);
      const hasGit = fs.existsSync(path.join(full, '.git'));
      const branch = hasGit ? safeGit(full, ['rev-parse', '--abbrev-ref', 'HEAD']) : '-';
      console.log(`- ${ent.name.padEnd(22)} | git=${hasGit ? 'YES' : 'NO '} | branch=${branch.padEnd(20)} | files=${String(st.files).padStart(5)} | size=${fmtKB(st.bytes)}`);
    }
  }
  console.log('--- git worktree list (new-lop-2) ---');
  console.log(safeGit(CODE_ROOT, ['worktree', 'list']));

  // 2. CẤU TRÚC THƯ MỤC GỐC CỦA F:\Projects\new-lop-2
  console.log('\n=== 2. CẤU TRÚC THƯ MỤC & FILE CẤU HÌNH TẠI F:/Projects/new-lop-2 ===');
  const rootEntries = fs.readdirSync(CODE_ROOT, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const rootDirs = rootEntries.filter(e => e.isDirectory() && !['.git', 'node_modules'].includes(e.name));
  for (const d of rootDirs) {
    const st = walkStats(path.join(CODE_ROOT, d.name));
    console.log(`  [DIR ] ${d.name.padEnd(20)} | files=${String(st.files).padStart(5)} | size=${fmtKB(st.bytes)}`);
  }
  const configFiles = ['.clasp.json', '.claspignore', 'appsscript.json', 'package.json', '.gitignore', '.vscode/tasks.json'];
  console.log('--- Các file cấu hình trọng yếu ---');
  for (const cf of configFiles) {
    const full = path.join(CODE_ROOT, cf);
    if (!fs.existsSync(full)) {
      console.log(`  [MISSING] ${cf}`);
    } else {
      const txt = readLF(full).trim();
      console.log(`  [FOUND  ] ${cf} (${txt.split('\n').length} dòng):\n    ` + txt.replace(/\n/g, '\n    ').slice(0, 700));
    }
  }

  // 3. BẢN ĐỒ KHÓA HASH CI (IMMUTABLE FILES)
  console.log('\n=== 3. BẢN ĐỒ KHÓA HASH CI (IMMUTABLE FILES TRONG .github/workflows & qa/) ===');
  const pinnedFiles = new Set();
  const lockJsonPath = path.join(CODE_ROOT, 'qa/p1-4/P1_4_B_BE_HOC_TECHNICAL_SOURCE_LOCK_20261119.json');
  if (fs.existsSync(lockJsonPath)) {
    const lockObj = JSON.parse(readLF(lockJsonPath));
    for (const k of Object.keys(lockObj.pinnedCurrentBlobs || {})) pinnedFiles.add(k);
  }
  const wfDir = path.join(CODE_ROOT, '.github/workflows');
  const wfNames = fs.existsSync(wfDir) ? fs.readdirSync(wfDir).sort() : [];
  for (const wf of wfNames) {
    const src = readLF(path.join(wfDir, wf));
    for (const m of src.matchAll(/git\s+hash-object\s+([A-Za-z0-9_./-]+\.(?:gs|html|json|js|cjs))/g)) {
      pinnedFiles.add(m[1]);
    }
    for (const m of src.matchAll(/for\s+f\s+in\s+([^;]+);/g)) {
      for (const tok of m[1].trim().split(/\s+/)) {
        if (/\.(?:gs|html|json|js|cjs)$/.test(tok)) pinnedFiles.add(tok);
      }
    }
  }
  const pinnedList = [...pinnedFiles].sort();
  console.log(`Tổng số workflow CI: ${wfNames.length}`);
  console.log(`Tổng số file bị ghim hash trực tiếp (${pinnedList.length}):`);
  console.log('  ' + pinnedList.join(', '));

  // 4. HARD QA/QC TĨNH TOÀN BỘ FILE .GS TRONG REPO
  console.log('\n=== 4. HARD QA/QC TĨNH TOÀN BỘ FILE .GS (GLOBAL SCOPE, LOCK, BATCH I/O) ===');
  const allGs = [];
  (function findGs(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['.git', 'node_modules'].includes(ent.name)) continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) findGs(full);
      else if (ent.name.endsWith('.gs')) allGs.push(path.relative(CODE_ROOT, full).replace(/\\/g, '/'));
    }
  })(CODE_ROOT);
  allGs.sort();

  const globalDecls = new Map();
  const gsIssues = [];
  for (const rel of allGs) {
    const src = readLF(path.join(CODE_ROOT, rel));
    const lines = src.split('\n');
    const isPinned = pinnedFiles.has(rel);
    const hasLock = /LockService\.getScriptLock\(\)/.test(src);
    const hasWrite = /\.(setValues?|appendRow|clearContent|insertSheet|deleteSheet)\s*\(/.test(src);
    const hasLoopIo = /(for\s*\(|forEach\s*\(|\.map\s*\(|while\s*\()[\s\S]{0,350}?\.(getValue|setValue|appendRow)\s*\(/.test(src);
    const hasFetch = /UrlFetchApp\.fetch\s*\(/.test(src);
    const hasMute = /muteHttpExceptions\s*:\s*true/.test(src);

    console.log(
      `- ${rel.padEnd(28)} | ${String(lines.length).padStart(4)}L | lock=${isPinned ? 'IMMUTABLE' : 'EDITABLE '} | write=${hasWrite ? 'Y' : 'N'} | LockSvc=${hasLock ? 'Y' : 'N'} | loopIO=${hasLoopIo ? 'FAIL' : 'OK  '}`
    );

    if (hasWrite && !hasLock) gsIssues.push(`[${isPinned ? 'PINNED-' : ''}CRITICAL] ${rel}: Có thao tác ghi Sheet nhưng thiếu LockService.`);
    if (hasLoopIo) gsIssues.push(`[${isPinned ? 'PINNED-' : ''}CRITICAL] ${rel}: Phát hiện getValue/setValue/appendRow gần/trong vòng lặp.`);
    if (hasFetch && !hasMute) gsIssues.push(`[MAJOR] ${rel}: UrlFetchApp.fetch thiếu muteHttpExceptions: true.`);

    for (const line of lines) {
      const m = line.match(/^(?:const|let|function)\s+([A-Za-z_$][A-Za-z0-9_$]*)\b/);
      if (m) {
        const name = m[1];
        if (!globalDecls.has(name)) globalDecls.set(name, []);
        globalDecls.get(name).push(rel);
      }
    }
  }
  const dupGlobals = [...globalDecls.entries()].filter(([, list]) => list.length > 1);
  console.log(`Trùng định danh toàn cục (const/let/function) giữa các file .gs: ${dupGlobals.length}`);
  for (const [id, list] of dupGlobals) {
    console.log(`  [CRITICAL DUP_GLOBAL] "${id}" khai báo ở: ${list.join(', ')}`);
  }
  for (const iss of gsIssues) console.log('  ' + iss);

  // 5. HARD QA/QC TOÀN BỘ FILE .HTML Ở ROOT (ACTIVE INCLUDE VS ORPHAN VS TEST)
  console.log('\n=== 5. KIỂM TOÁN TOÀN BỘ FILE .HTML Ở THƯ MỤC GỐC ===');
  const rootHtml = rootEntries.filter(e => e.isFile() && e.name.endsWith('.html')).map(e => e.name).sort();
  const rootTextBlob = [
    ...allGs.map(rel => readLF(path.join(CODE_ROOT, rel))),
    ...rootHtml.map(f => readLF(path.join(CODE_ROOT, f)))
  ].join('\n');

  const activeHtml = [];
  const orphanHtml = [];
  const xssHotspots = [];

  for (const f of rootHtml) {
    const base = f.replace(/\.html$/i, '');
    const src = readLF(path.join(CODE_ROOT, f));
    const reInclude = new RegExp(`['"\`]${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.html)?['"\`]`);
    const isRef = f === 'GiaoDien.html' || reInclude.test(rootTextBlob.replace(src, ''));
    const isPinned = pinnedFiles.has(f);
    const innerHtmlCount = (src.match(/\.innerHTML\s*[+]?=/g) || []).length;
    if (innerHtmlCount > 0) xssHotspots.push(`${f}(${innerHtmlCount})`);
    const rec = { name: f, lines: src.split('\n').length, pinned: isPinned, testOnly: /TEST|Lab|Fixtures/i.test(f) };
    if (isRef) activeHtml.push(rec);
    else orphanHtml.push(rec);
  }
  console.log(`Tổng số file .html gốc: ${rootHtml.length} | Được tham chiếu: ${activeHtml.length} | Không thấy include/tham chiếu trực tiếp: ${orphanHtml.length}`);
  if (orphanHtml.length) {
    console.log('  [ORPHAN/UNREFERENCED HTML]: ' + orphanHtml.map(x => `${x.name}(${x.lines}L${x.pinned ? ',PINNED' : ''})`).join(', '));
  }
  const testHtml = activeHtml.filter(x => x.testOnly);
  if (testHtml.length) {
    console.log('  [TEST/LAB/FIXTURE HTML ĐANG INCLUDE]: ' + testHtml.map(x => `${x.name}(${x.lines}L)`).join(', '));
  }
  console.log(`  [INNERHTML HOTSPOTS (${xssHotspots.length} file)]: ` + xssHotspots.slice(0, 20).join(', '));

  // 6. PHÂN LOẠI THƯ MỤC tools/ & CÁC THƯ MỤC DỮ LIỆU / TÀI LIỆU
  console.log('\n=== 6. PHÂN LOẠI THƯ MỤC tools/ (LÕI FACTORY VS SCRIPT DÙNG 1 LẦN) ===');
  const toolsDir = path.join(CODE_ROOT, 'tools');
  const toolFiles = fs.existsSync(toolsDir) ? fs.readdirSync(toolsDir).sort() : [];
  const coreToolNames = new Set([
    'xuat-ban-bai-hoc.cjs', 'lesson-compiler.cjs', 'kiem-duyet-du-lieu-bai-hoc.cjs',
    'kiem-duyet-lo-trinh-dong.cjs', 'hard-check-sheet-pipeline.cjs', 'push-pr-behoc.cjs',
    'preflight-check.cjs', 'svg-asset-engine.cjs', 'hard-gate-v2-gia-lap-giaodien.cjs',
    'content-factory-studio.html', 'content-factory-studio.js', 'deep-audit-toan-du-an.cjs'
  ]);
  const coreFound = toolFiles.filter(f => coreToolNames.has(f));
  const adhocFound = toolFiles.filter(f => !coreToolNames.has(f));
  console.log(`Tổng số mục trong tools/: ${toolFiles.length} | Công cụ lõi (${coreFound.length}): ${coreFound.join(', ')}`);
  console.log(`Script ad-hoc / soi / vá dùng 1 lần (${adhocFound.length}):`);
  console.log('  ' + adhocFound.join(', '));

  console.log('\n--- Danh sách file Markdown (.md) ở thư mục gốc & docs/ ---');
  const rootMd = rootEntries.filter(e => e.isFile() && e.name.endsWith('.md')).map(e => e.name);
  const docsDir = path.join(CODE_ROOT, 'docs');
  const docsFiles = fs.existsSync(docsDir) ? fs.readdirSync(docsDir).sort() : [];
  console.log('  Root .md:', rootMd.join(', ') || '(none)');
  console.log('  docs/   :', docsFiles.slice(0, 25).join(', ') || '(none)');

  // 7. GIT HYGIENE & TRẠNG THÁI 2 KHO
  console.log('\n=== 7. GIT HYGIENE (new-lop-2 & new-lop-2-data) ===');
  const localBranches = safeGit(CODE_ROOT, ['branch', '--format=%(refname:short)']).split(/\r?\n/).filter(Boolean);
  const remoteBranches = safeGit(CODE_ROOT, ['branch', '-r']).split(/\r?\n/).filter(Boolean);
  const statusCode = safeGit(CODE_ROOT, ['status', '--short']).split(/\r?\n/).filter(Boolean);
  const statusData = safeGit(DATA_ROOT, ['status', '--short']).split(/\r?\n/).filter(Boolean);

  console.log(`new-lop-2      : HEAD=${safeGit(CODE_ROOT, ['rev-parse', '--abbrev-ref', 'HEAD'])} | local branches=${localBranches.length} | remote branches=${remoteBranches.length} | dirty/untracked=${statusCode.length}`);
  if (statusCode.length) {
    console.log('  Mẫu status new-lop-2 (25 dòng đầu):\n    ' + statusCode.slice(0, 25).join('\n    '));
  }
  console.log(`new-lop-2-data : HEAD=${safeGit(DATA_ROOT, ['rev-parse', '--abbrev-ref', 'HEAD'])} | dirty/untracked=${statusData.length}`);
  if (statusData.length) {
    console.log('  Status new-lop-2-data:\n    ' + statusData.join('\n    '));
  }
}

main();