'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { execSync } = require('node:child_process');

const ROOT = process.cwd();
const htmlPath = path.join(ROOT, '21_LyThuyetToan.html');
const masterPath = path.join(ROOT, 'docs/specs/toan_b01_b75_master.json');

const errors = [];
const src = fs.readFileSync(htmlPath, 'utf8');
const master = JSON.parse(fs.readFileSync(masterPath, 'utf8'));

// 1. Cấm tuyệt đối raw.githubusercontent.com
if (/raw\.githubusercontent\.com/i.test(src)) {
  errors.push('Phát hiện URL raw.githubusercontent.com trong 21_LyThuyetToan.html (cấm dùng, phải dùng cdn.jsdelivr.net).');
}

// 2. Nạp toàn bộ script trong 21_LyThuyetToan.html vào VM
const scriptBlocks = [];
const reScript = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
let m;
while ((m = reScript.exec(src)) !== null) {
  scriptBlocks.push(m[1]);
}
if (!scriptBlocks.length) {
  console.error('[HARD-QC FAIL] Không tìm thấy thẻ <script> trong 21_LyThuyetToan.html');
  process.exit(1);
}

const sandbox = {
  console,
  Math,
  Date,
  JSON,
  Array,
  Object,
  String,
  Number,
  Boolean,
  RegExp,
  parseInt,
  parseFloat,
  isNaN,
  boDuLieuToan: null,
  muiIcon: (n) => `[icon:${n}]`,
  window: {},
  document: {
    addEventListener: () => {},
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => []
  }
};
sandbox.window = sandbox;
vm.createContext(sandbox);

try {
  vm.runInContext(scriptBlocks.join('\n;\n'), sandbox, { filename: '21_LyThuyetToan.html' });
} catch (err) {
  console.error('[HARD-QC FAIL] Lỗi cú pháp/runtime khi nạp 21_LyThuyetToan.html:', err.message);
  process.exit(1);
}

if (typeof sandbox.renderLyThuyetToan !== 'function') {
  console.error('[HARD-QC FAIL] Không tìm thấy hàm renderLyThuyetToan().');
  process.exit(1);
}

// 3. Kiểm tra đủ 49 bài (B01–B49)
const webpPaths = new Set();
const actNamesBatch3 = new Set();

for (let i = 1; i <= 49; i++) {
  const id = 'toan_b' + (i < 10 ? '0' + i : String(i));
  const item = master[i - 1] || {};
  const title = item.title || item.ten_bai || `Bài ${i}`;
  sandbox.boDuLieuToan = { lesson: { id, title } };

  let out = '';
  try {
    out = sandbox.renderLyThuyetToan();
  } catch (err) {
    errors.push(`${id}: Lỗi khi gọi renderLyThuyetToan() — ${err.message}`);
    continue;
  }

  if (typeof out !== 'string' || out.trim().length < 80) {
    errors.push(`${id}: HTML trả về quá ngắn hoặc rỗng.`);
    continue;
  }
  if (i !== 20 && out.includes('Bài 20: Phép cộng (có nhớ)')) {
    errors.push(`${id}: Bị rơi về bài mặc định Bài 20 (chưa được khai báo trong kho).`);
    continue;
  }
  if (i !== 20 && !out.includes('data-ml-tv-act=')) {
    errors.push(`${id}: Thiếu nút tương tác [data-ml-tv-act].`);
  }
  if (i >= 37 && !out.includes('mlTheoryStatus')) {
    errors.push(`${id}: Thiếu vùng kết luận #mlTheoryStatus.`);
  }
  if (i >= 37 && !/<strong>/i.test(out)) {
    errors.push(`${id}: Thiếu thẻ <strong> nhấn mạnh từ khóa.`);
  }

  // Gom các action của Đợt 3 để kiểm tra có nhánh xử lý trong xuLyTuongTacLyThuyet_
  if (i >= 37) {
    const reAct = /data-ml-tv-act=["']([^"']+)["']/g;
    let am;
    while ((am = reAct.exec(out)) !== null) {
      actNamesBatch3.add(am[1]);
    }
  }

  // Gom các đường dẫn ảnh .webp được sử dụng
  const reWebp = /(?:cdn\.jsdelivr\.net\/gh\/[^"'\s)]+?\/)(assets\/[^"'\s)]+\.webp)/gi;
  let wm;
  while ((wm = reWebp.exec(out)) !== null) {
    webpPaths.add(wm[1]);
  }
}

// Quét thêm đường dẫn assets/...webp khai báo tĩnh trong 21_LyThuyetToan.html
const reStaticWebp = /assets\/[A-Za-z0-9_./-]+\.webp/g;
let sm;
while ((sm = reStaticWebp.exec(src)) !== null) {
  webpPaths.add(sm[0]);
}

// 4. Xác minh 100% file WebP tồn tại trên đĩa
for (const rel of webpPaths) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) {
    errors.push(`Ảnh WebP không tồn tại trên đĩa: ${rel}`);
  }
}

// 5. Xác minh các action Đợt 3 xuất hiện trong phần xử lý tương tác
const handlerIdx = src.indexOf('xuLyTuongTacLyThuyet_');
if (handlerIdx === -1) {
  errors.push('Không tìm thấy hàm xuLyTuongTacLyThuyet_ trong 21_LyThuyetToan.html.');
} else {
  const handlerBody = src.slice(handlerIdx);
  for (const act of actNamesBatch3) {
    if (!handlerBody.includes(act)) {
      errors.push(`Action "${act}" (Đợt 3) chưa có nhánh xử lý trong xuLyTuongTacLyThuyet_.`);
    }
  }
}

// 6. Xác minh 0 tệp khóa hash bị chạm
const lockedPatterns = [/^MayChu\.gs$/i, /^qa\/p1-4\//i, /^manifest\.json$/i];
let touchedLocked = 0;
try {
  const changed = execSync('git status --porcelain', { encoding: 'utf8' })
    .split(/\r?\n/)
    .filter(Boolean)
    .map(l => l.slice(3).trim());
  for (const f of changed) {
    if (lockedPatterns.some(re => re.test(f))) {
      touchedLocked++;
      errors.push(`Phát hiện tệp khóa bị sửa: ${f}`);
    }
  }
} catch (_) {
  // Bỏ qua nếu môi trường không có git
}

if (errors.length) {
  console.error(`[HARD-QC FAIL] Phát hiện ${errors.length} lỗi:`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}

console.log(`[HARD-QC PASS] 49/49 bai, ${webpPaths.size} URL WebP ton tai tren dia, ${touchedLocked} file khoa bi cham.`);