'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const gradingSchema = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'schemas/grading-contract.schema.json'), 'utf8').replace(/^\uFEFF/, '')
);

const ALLOWED_PRIMITIVES = gradingSchema.properties.primitive.enum;

// Bộ chấm đối chiếu thuần cho 6 cấu trúc đáp án gốc (đảm bảo cấm đảo vế cho phép trừ '-' và phép chia ':')
function gradeSample(primitive, key, submission) {
  switch (primitive) {
    case 'EXACT_VALUE':
      return String(submission).trim() === String(key).trim();
    case 'SLOT_MAP': {
      const kObj = key || {};
      const sObj = submission || {};
      const keys = Object.keys(kObj);
      return keys.length > 0 && keys.every(k => String(sObj[k] ?? '').trim() === String(kObj[k]).trim());
    }
    case 'EQUATION_ANSWER': {
      const allowCommutative = key.op === '+' || key.op === 'x' || key.op === '*';
      const sameOrder = Number(submission.n1) === Number(key.n1) && Number(submission.n2) === Number(key.n2);
      const swappedOrder = Number(submission.n1) === Number(key.n2) && Number(submission.n2) === Number(key.n1);
      const opMatch = String(submission.op) === String(key.op);
      const ansMatch = Number(submission.ans) === Number(key.ans);
      return opMatch && ansMatch && (sameOrder || (allowCommutative && swappedOrder));
    }
    case 'CHOICE_SET': {
      const a = [...(submission || [])].map(String).sort();
      const b = [...(key || [])].map(String).sort();
      return a.length === b.length && a.every((v, idx) => v === b[idx]);
    }
    case 'PAIR_MAP': {
      const kEntries = Object.entries(key || {}).sort();
      const sEntries = Object.entries(submission || {}).sort();
      return kEntries.length > 0 && JSON.stringify(kEntries) === JSON.stringify(sEntries);
    }
    case 'SEQUENCE_BUCKET_ROW_MAP':
      return JSON.stringify(submission) === JSON.stringify(key);
    default:
      throw new Error(`Primitive khong duoc ho tro: ${primitive}`);
  }
}


function verifyWorkspace19B2N2H2() {
  const s19 = fs.readFileSync(path.join(ROOT, '19_KhongGianHocToan.html'), 'utf8');
  const s83 = fs.readFileSync(path.join(ROOT, '83_Visual_Orchestrator.html'), 'utf8');
  assert.ok(s19.includes('function getUserInput(q)') && s19.includes('function destroyInteractiveWidgets'), '19_KhongGianHocToan.html phai co getUserInput va destroyInteractiveWidgets');
  assert.ok(s19.includes('function isQuestionAnswered(q)'), '19_KhongGianHocToan.html phai gom isQuestionAnswered tranh trung lap');
  assert.ok(s83.includes('function getUserInput(target)') && s83.includes('function destroy(target)'), '83_Visual_Orchestrator.html phai co getUserInput va destroy');
  assert.ok(s83.includes('mount:mountEnvelope') && s83.includes('getUserInput,destroy,cleanup'), '83_Visual_Orchestrator.html phai export mount/getUserInput/destroy');
  console.log('PASS Workspace 19 & Orchestrator 83 Lifecycle Check (B2.N2.H2).');
}


function verifyCssAndShellB2N3H1() {
  const css43 = fs.readFileSync(path.join(ROOT, '43_CSS_ThanhPhanBaiToan.html'), 'utf8');
  const css82 = fs.readFileSync(path.join(ROOT, '82_CSS_OrchestratorModules.html'), 'utf8');
  const gd = fs.readFileSync(path.join(ROOT, 'GiaoDien.html'), 'utf8');
  assert.strictEqual((css43.match(/!important/gi) || []).length, 0, '43_CSS_ThanhPhanBaiToan.html khong duoc con !important');
  assert.strictEqual((css82.match(/!important/gi) || []).length, 0, '82_CSS_OrchestratorModules.html khong duoc con !important thua');
  assert.ok(css43.includes('.ml-3digit'), '43_CSS_ThanhPhanBaiToan.html phai co quy tac .ml-3digit');
  const gateIdx = gd.indexOf('<? if (p13C2GASTestEnabled_()) { ?>');
  const gateEnd = gd.indexOf('<? } ?>', gateIdx);
  assert.ok(gateIdx > 0 && gateEnd > gateIdx, 'GiaoDien.html phai co lap TEST/Lab trong cong p13C2GASTestEnabled_()');
  const outsideGate = gd.slice(0, gateIdx) + gd.slice(gateEnd + 7);
  for (const lab of ['58_CSS_Visual_Lab', '60_Geometry_Fixtures', '61_Pictograph_Fixtures', '57_Visual_Lab_Host', '89_Asset_Unified_Resolver_TEST', '90_C2_Test_Integration_Bridge']) {
    assert.ok(!outsideGate.includes(lab), 'Khong duoc nap ' + lab + ' ngoai cong TEST/Lab');
  }
  console.log('PASS CSS 43/82 & GiaoDien TEST/Lab Isolation Check (B2.N3.H1).');
}

function runContractTests() {
  assert.equal(ALLOWED_PRIMITIVES.length, 6, 'Phai co du 6 cau truc dap an goc');

  assert.equal(gradeSample('EXACT_VALUE', '45', '45'), true);
  assert.equal(gradeSample('EXACT_VALUE', '45', '46'), false);

  assert.equal(gradeSample('SLOT_MAP', { tens: '5', ones: '2' }, { tens: '5', ones: '2' }), true);
  assert.equal(gradeSample('SLOT_MAP', { tens: '5', ones: '2' }, { tens: '2', ones: '5' }), false);

  // Cấm đảo vế với phép trừ '-'
  assert.equal(gradeSample('EQUATION_ANSWER', { n1: 52, op: '-', n2: 7, ans: 45 }, { n1: 52, op: '-', n2: 7, ans: 45 }), true);
  assert.equal(gradeSample('EQUATION_ANSWER', { n1: 52, op: '-', n2: 7, ans: 45 }, { n1: 7, op: '-', n2: 52, ans: 45 }), false);
  // Cho phép giao hoán với phép cộng '+'
  assert.equal(gradeSample('EQUATION_ANSWER', { n1: 24, op: '+', n2: 18, ans: 42 }, { n1: 18, op: '+', n2: 24, ans: 42 }), true);

  assert.equal(gradeSample('CHOICE_SET', ['A', 'C'], ['C', 'A']), true);
  assert.equal(gradeSample('PAIR_MAP', { p1: 'r1', p2: 'r2' }, { p2: 'r2', p1: 'r1' }), true);
  assert.equal(gradeSample('SEQUENCE_BUCKET_ROW_MAP', { r1: '>', r2: '=' }, { r1: '>', r2: '=' }), true);

  
function verifyNoAnswerLeakInKhoBaiHoc() {
  const full = path.join(ROOT, 'KhoBaiHoc.gs');
  if (!fs.existsSync(full)) return;
  const txt = fs.readFileSync(full, 'utf8');
  assert.ok(!/\banswer\s*:/i.test(txt), 'KhoBaiHoc.gs khong duoc tra truong answer trong payload Client');
  assert.ok(!/\bsolutionPrompt\s*:/i.test(txt), 'KhoBaiHoc.gs khong duoc tra truong solutionPrompt trong payload Client');
  console.log('PASS Zero-Leak Check on KhoBaiHoc.gs: khong con tra answer/solutionPrompt cho Client.');
}

verifyNoAnswerLeakInKhoBaiHoc();

function verifyNoSwapInThanhTichMayChu() {
  const full = path.join(ROOT, 'ThanhTichMayChu.gs');
  if (!fs.existsSync(full)) return;
  const txt = fs.readFileSync(full, 'utf8');
  assert.ok(txt.includes('orderOk'), 'ThanhTichMayChu.gs phai kiem tra orderOk cho word_problem');
  assert.ok(txt.includes("opVal==='+'||opVal==='×'||opVal==='*'"), 'ThanhTichMayChu.gs chi cho phep dao ve phep cong/nhan');
  console.log('PASS Order Guard Check on ThanhTichMayChu.gs: chan dao ve phep tru/chia.');
}

verifyNoSwapInThanhTichMayChu();

function verifyRenderer41B2N2H1() {
  const full = path.join(ROOT, '41_HienThiCauHoiToan.html');
  if (!fs.existsSync(full)) return;
  const txt = fs.readFileSync(full, 'utf8');
  assert.ok(txt.includes('normOp') || txt.includes('normOpView'), '41_HienThiCauHoiToan.html phai co chuan hoa toan tu normOp');
  assert.ok(txt.includes('hundreds') && txt.includes('is3Digit'), '41_HienThiCauHoiToan.html phai ho tro dat tinh 3 chu so');
  assert.ok(txt.includes('formatSummaryLine') && txt.includes('ml-summary-key'), '41_HienThiCauHoiToan.html phai giu dinh dang Rich-Text an toan');
  console.log('PASS Renderer 41_HienThiCauHoiToan.html Check (B2.N2.H1).');
}

verifyRenderer41B2N2H1();
console.log('PASS Contract 6 Primitives: tat ca 6 cau truc va luat chan dao ve phep tru/chia deu hop le.');
}

runContractTests();