'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LEDGER_PATH = path.join(ROOT, 'docs/p2-ledger.json');
const MD_PATH = path.join(ROOT, 'docs/SO_CAI_TAI_CHUAN_HOA_P2.md');

function loadLedger() {
  if (!fs.existsSync(LEDGER_PATH)) {
    throw new Error('Không tìm thấy docs/p2-ledger.json');
  }
  return JSON.parse(fs.readFileSync(LEDGER_PATH, 'utf8').replace(/^\uFEFF/, ''));
}

function renderMarkdown(ledger) {
  const items = ledger.items || [];
  const total = items.length;
  const doneCount = items.filter(i => i.status === 'DONE').length;
  const inProg = items.filter(i => i.status === 'IN_PROGRESS').map(i => i.task_id);
  const blocked = items.filter(i => i.status === 'BLOCKED').map(i => i.task_id);

  const lines = [
    '# SỔ CÁI THỰC THI & TRUY VẾT TÁI CHUẨN HÓA (MỐC P2.0)',
    '',
    '> Tệp sinh tự động từ `docs/p2-ledger.json` — không chỉnh sửa tay trực tiếp.',
    '',
    '- **Cập nhật lần cuối:** ' + ledger.updated_at,
    '- **Tiến độ hoàn thành:** **' + doneCount + ' / ' + total + '** hạng mục',
    '- **Đang thực hiện (`IN_PROGRESS`):** ' + (inProg.length ? inProg.join(', ') : 'Không có'),
    '- **Đang vướng (`BLOCKED`):** ' + (blocked.length ? blocked.join(', ') : 'Không có'),
    ''
  ];

  if (ledger.deferred_backlog && ledger.deferred_backlog.length) {
    lines.push('## Mục Ghi Nhớ Làm Sau (Đúng Thời Điểm)', '');
    for (const d of ledger.deferred_backlog) {
      lines.push(
        '- **[' + d.id + '] ' + d.title + '** — Trạng thái: `' + d.status +
        '` | Thời điểm phù hợp: ' + d.trigger_when + ' | Ghi chú: ' + d.notes
      );
    }
    lines.push('');
  }

  lines.push(
    '## Bảng Chi Tiết Hạng Mục Theo Phân Cấp',
    '',
    '| Mã | Bước / Nhóm | Hạng mục | Trạng thái | Commit / Bằng chứng |',
    '| :--- | :--- | :--- | :---: | :--- |'
  );

  for (const it of items) {
    let proof = '-';
    if (it.commit_sha) {
      proof = '`' + it.commit_sha.slice(0, 8) + '`';
    } else if (it.verification_result && it.verification_result.summary) {
      proof = String(it.verification_result.summary).replace(/\|/g, '/').slice(0, 60);
    }
    lines.push('| **' + it.task_id + '** | ' + it.step + ' / ' + it.group + ' | ' + it.title + ' | `' + it.status + '` | ' + proof + ' |');
  }

  fs.writeFileSync(MD_PATH, lines.join('\n') + '\n', 'utf8');
}

function saveLedger(ledger) {
  ledger.updated_at = new Date().toISOString();
  fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger, null, 2) + '\n', 'utf8');
  renderMarkdown(ledger);
}

function canStart(ledger, item) {
  const byId = new Map((ledger.items || []).map(x => [x.task_id, x]));
  for (const dep of (item.depends_on || [])) {
    const d = byId.get(dep);
    if (!d || d.status !== 'DONE') {
      return { ok: false, missing: dep, currentStatus: d ? d.status : 'MISSING' };
    }
  }
  return { ok: true };
}

const [, , cmd, taskId, ...rest] = process.argv;
const ledger = loadLedger();

if (!cmd || cmd === 'status') {
  const items = ledger.items || [];
  const counts = { TODO: 0, IN_PROGRESS: 0, BLOCKED: 0, VERIFIED: 0, DONE: 0 };
  items.forEach(i => { counts[i.status] = (counts[i.status] || 0) + 1; });
  console.log('=== TRẠNG THÁI SỔ CÁI P2 ===');
  console.log('Tổng hạng mục:', items.length, '| Thống kê:', counts);
  const active = items.filter(i => i.status === 'IN_PROGRESS' || i.status === 'BLOCKED');
  if (active.length) {
    console.log('Đang mở / vướng:', active.map(a => a.task_id + ' (' + a.status + ')').join(', '));
  }
  const nextReady = items.find(i => i.status === 'TODO' && canStart(ledger, i).ok);
  console.log('Hạng mục tiếp theo đủ điều kiện làm:', nextReady ? (nextReady.task_id + ' - ' + nextReady.title) : 'Hết hoặc bị chặn phụ thuộc');
  if (ledger.deferred_backlog && ledger.deferred_backlog.length) {
    console.log('Ghi nhớ làm sau:', ledger.deferred_backlog.map(d => d.id + ' [' + d.trigger_when + ']').join('; '));
  }
} else if (cmd === 'render-md') {
  renderMarkdown(ledger);
  console.log('Đã cập nhật docs/SO_CAI_TAI_CHUAN_HOA_P2.md');
} else if (cmd === 'start') {
  const it = (ledger.items || []).find(x => x.task_id === taskId);
  if (!it) throw new Error('Không tìm thấy task_id: ' + taskId);
  const chk = canStart(ledger, it);
  if (!chk.ok) throw new Error('Chưa thể bắt đầu ' + taskId + ': phụ thuộc ' + chk.missing + ' hiện đang ở trạng thái ' + chk.currentStatus);
  it.status = 'IN_PROGRESS';
  it.started_at = it.started_at || new Date().toISOString();
  saveLedger(ledger);
  console.log('Bắt đầu IN_PROGRESS:', taskId);
} else if (cmd === 'done' || cmd === 'verify') {
  const it = (ledger.items || []).find(x => x.task_id === taskId);
  if (!it) throw new Error('Không tìm thấy task_id: ' + taskId);
  const note = rest.join(' ').trim();
  const shaMatch = note.match(/\b([0-9a-f]{40})\b/i);
  if (shaMatch) it.commit_sha = shaMatch[1];
  it.status = cmd === 'done' ? 'DONE' : 'VERIFIED';
  it.verification_result = { pass: true, summary: note || 'Đã xác nhận hoàn tất', checked_at: new Date().toISOString() };
  saveLedger(ledger);
  console.log('Đã cập nhật ' + taskId + ' -> ' + it.status);
} else if (cmd === 'block') {
  const it = (ledger.items || []).find(x => x.task_id === taskId);
  if (!it) throw new Error('Không tìm thấy task_id: ' + taskId);
  const reason = rest.join(' ').trim() || 'Gặp lỗi chưa rõ nguyên nhân';
  it.status = 'BLOCKED';
  it.error_log = reason;
  saveLedger(ledger);
  console.log('Đã đánh dấu BLOCKED:', taskId);
} else {
  throw new Error('Lệnh không hỗ trợ: ' + cmd);
}