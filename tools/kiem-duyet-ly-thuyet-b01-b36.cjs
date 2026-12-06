'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { execSync } = require('node:child_process');

const f21 = '21_LyThuyetToan.html';
const c21 = fs.readFileSync(f21, 'utf8');

// 1. Kiem tra cu phap JS
new vm.Script(c21, { filename: f21 });

// 2. Cam raw.githubusercontent.com & kiem tra moi anh cdn.jsdelivr.net ton tai tren dia
assert.ok(!c21.includes('raw.githubusercontent.com'), 'VI PHAM: 21_LyThuyetToan.html khong duoc dung raw.githubusercontent.com');
const cdnRe = /https:\/\/cdn\.jsdelivr\.net\/gh\/Nguyennth19\/new-lop-2@[0-9a-f]{40}\/([^'"\s)\\]+)/g;
let m, checkedUrls = 0;
while ((m = cdnRe.exec(c21)) !== null) {
  const rel = m[1];
  assert.ok(fs.existsSync(rel), 'ANH KHONG TON TAI TREN DIA: ' + rel);
  checkedUrls++;
}
assert.ok(checkedUrls >= 16, 'So anh WebP kho qua it: ' + checkedUrls);

// 3. Bao toan ham demo Bai 20
assert.ok(c21.includes('function renderLyThuyetBai20_'), 'VI PHAM: mat ham renderLyThuyetBai20_');

// 4. Kiem thu render toan bo 36 bai (toan_b01 -> toan_b36)
const ctx = vm.createContext({
  muiIcon: name => '<svg data-icon="' + name + '"></svg>',
  document: {
    addEventListener: () => {},
    getElementById: () => null,
    createElement: () => ({ id: '', textContent: '' }),
    head: { appendChild: () => {} }
  },
  location: { hash: '' },
  boDuLieuToan: null
});
vm.runInContext(c21, ctx);

const master = JSON.parse(fs.readFileSync('docs/specs/toan_b01_b75_master.json', 'utf8'));
const mustContain = {
  toan_b25: ['BC', 'b25-'],
  toan_b26: ['MNPQ', 'b26-'],
  toan_b27: ['b27-'],
  toan_b28: ['M', 'N', 'P', 'b28-'],
  toan_b29: ['<svg', '05:', 'b29-'],
  toan_b30: ['Tháng 11', '20', 'b30-'],
  toan_b31: ['14:00', '14:15', 'b31-'],
  toan_b32: ['Tháng 8', '21', 'b32-'],
  toan_b33: ['72', '45', '27', 'b33-'],
  toan_b34: ['AB', 'BC', 'b34-'],
  toan_b35: ['15', '10', 'b35-'],
  toan_b36: ['90', '97', 'b36-']
};

for (let n = 1; n <= 36; n++) {
  const lid = 'toan_b' + (n < 10 ? '0' + n : String(n));
  const spec = master[n - 1];
  ctx.boDuLieuToan = { lesson: { id: lid, title: spec.title } };
  const html = ctx.renderLyThuyetToan();
  assert.equal(typeof html, 'string', lid + ' khong tra ve chuoi HTML');
  assert.ok(html.includes('class="ml-theory-head"'), lid + ' thieu .ml-theory-head (vo TTS)');
  assert.ok(html.includes('<ol>'), lid + ' thieu danh sach <ol> (vo TTS)');
  assert.ok(!html.includes('undefined'), lid + ' bi dinh undefined');
  assert.ok(!html.includes('NaN'), lid + ' bi dinh NaN');
  const hasAction = html.includes('data-ml-tv-act=') || html.includes('data-ml-regroup');
  assert.ok(hasAction, lid + ' thieu nut tuong tac [data-ml-tv-act]');
  if (mustContain[lid]) {
    for (const token of mustContain[lid]) {
      assert.ok(html.includes(token), lid + ' thieu thanh phan bat buoc: ' + token);
    }
  }
}

// 5. Kiem tra khong dung file khoa hash
const locked = ['19_KhongGianHocToan.html', '41_HienThiCauHoiToan.html', '43_CSS_ThanhPhanBaiToan.html', 'GiaoDien.html', 'MayChu.gs', '26_ChamCauHoiToan.html'];
const changed = execSync('git diff --name-only origin/be-hoc', { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
for (const f of changed) {
  assert.ok(!locked.includes(f), 'VI PHAM KHOA HASH: khong duoc sua ' + f);
}

console.log('[HARD-QC PASS] 36/36 bai (toan_b01..toan_b36) hop le, ' + checkedUrls + ' URL WebP ton tai tren dia, 0 file khoa bi cham.');
